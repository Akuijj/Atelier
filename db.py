#!/usr/bin/env python3
"""PostgreSQL 18 database access layer for the interactive furniture store.

Uses psycopg v3 + ConnectionPool, scrypt password hashing, SHA-256 session
tokens, PCI-safe card tokenization, and ACID checkout transactions.
"""

import datetime
import hashlib
import hmac
import json
import os
import re
import secrets
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
SCHEMA_FILE = os.path.join(ROOT_DIR, "schema.sql")
LEGACY_JSON_FILE = os.path.join(ROOT_DIR, "data", "hotspots.json")

DEFAULT_DATABASE_URL = "postgresql://furniture_user:furniture_pass@127.0.0.1:5432/furniture_store"
DATABASE_URL = os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)

SESSION_TTL_DAYS = 7
DEFAULT_ADMIN_EMAIL = os.environ.get("DEFAULT_ADMIN_EMAIL", "admin@store.local")
DEFAULT_ADMIN_PASSWORD = os.environ.get("DEFAULT_ADMIN_PASSWORD", "Admin123!")

_POOL = None


def get_pool() -> ConnectionPool:
    global _POOL
    if _POOL is None:
        _POOL = ConnectionPool(
            conninfo=DATABASE_URL,
            min_size=1,
            max_size=12,
            kwargs={"row_factory": dict_row},
        )
    return _POOL


@contextmanager
def get_conn():
    with get_pool().connection() as conn:
        yield conn


def close_pool():
    global _POOL
    if _POOL is not None:
        _POOL.close()
        _POOL = None


# -----------------------------------------------------------------------------
# PASSWORD & SESSION SECURITY
# -----------------------------------------------------------------------------
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt$16384$8$1${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        parts = stored.split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        _, n_s, r_s, p_s, salt_hex, hash_hex = parts
        dk = hashlib.scrypt(
            password.encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=int(n_s),
            r=int(r_s),
            p=int(p_s),
            dklen=32,
        )
        return hmac.compare_digest(dk.hex(), hash_hex)
    except Exception:
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


# -----------------------------------------------------------------------------
# PCI-SAFE CARD VALIDATION & TOKENIZATION
# -----------------------------------------------------------------------------
def luhn_valid(digits: str) -> bool:
    if not digits.isdigit() or not (13 <= len(digits) <= 19):
        return False
    total = 0
    reverse = digits[::-1]
    for i, ch in enumerate(reverse):
        n = int(ch)
        if i % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def detect_card_brand(digits: str) -> str:
    if digits.startswith("4"):
        return "Visa"
    if re.match(r"^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)", digits):
        return "Mastercard"
    if re.match(r"^3[47]", digits):
        return "Amex"
    if re.match(r"^(6011|65|64[4-9])", digits):
        return "Discover"
    return "Card"


def validate_and_mask_card(card_number: str, exp_month: int, exp_year: int, cvv: str):
    digits = re.sub(r"[\s-]+", "", str(card_number or ""))
    if not luhn_valid(digits):
        raise ValueError("Invalid card number.")
    cvv_clean = re.sub(r"\s+", "", str(cvv or ""))
    if not cvv_clean.isdigit() or not (3 <= len(cvv_clean) <= 4):
        raise ValueError("Invalid CVV (3–4 digits required).")

    exp_m = int(exp_month)
    exp_y = int(exp_year)
    if exp_y < 100:
        exp_y += 2000
    if not (1 <= exp_m <= 12):
        raise ValueError("Invalid expiration month.")
    now = datetime.datetime.now(datetime.timezone.utc)
    if exp_y < now.year or (exp_y == now.year and exp_m < now.month):
        raise ValueError("Card is expired.")

    return {
        "brand": detect_card_brand(digits),
        "last4": digits[-4:],
        "exp_month": exp_m,
        "exp_year": exp_y,
        "token": f"tok_{secrets.token_hex(16)}",
    }


def iso_or_none(dt):
    return dt.isoformat() if isinstance(dt, datetime.datetime) else dt


# -----------------------------------------------------------------------------
# SCHEMA INIT, LEGACY JSON MIGRATION & DEFAULT ADMIN SEED
# -----------------------------------------------------------------------------
VALID_TRANSITION_STYLES = (
    # Spatial & Camera
    "portal_dolly",
    "doorway_iris",
    "corridor_turn",
    "spatial_depth",
    "steadicam_pan",
    # Architectural Surfaces
    "fluted_glass",
    "partition_wipe",
    "louver_sweep",
    "horizon_glide",
    "vertical_elevator",
    # Optical & Light
    "focus_pull",
    "daylight_veil",
)

VALID_INTENSITIES = ("subtle", "cinematic", "dramatic")
VALID_MOTION_FEELS = ("architectural_flow", "gallery_calm", "cinema_dolly", "snappy_editorial")
VALID_DWELL_MOTIONS = ("forward_dolly", "lateral_pan", "crane_arc", "still_crisp")
VALID_FACADE_STYLES = (
    "concrete_timber",
    "travertine_brass",
    "charcoal_steel",
    "terracotta_plaster",
    "nordic_chalk",
)


def sanitize_transition_config(raw) -> dict:
    cfg = raw if isinstance(raw, dict) else {}
    intensity = cfg.get("intensity", "cinematic")
    if intensity not in VALID_INTENSITIES:
        intensity = "cinematic"
    motion_feel = cfg.get("motionFeel", "architectural_flow")
    if motion_feel not in VALID_MOTION_FEELS:
        motion_feel = "architectural_flow"
    dwell_motion = cfg.get("dwellMotion", "forward_dolly")
    if dwell_motion not in VALID_DWELL_MOTIONS:
        dwell_motion = "forward_dolly"
    vel_raw = cfg.get("velocityReactive", True)
    if isinstance(vel_raw, str):
        vel_reactive = vel_raw.strip().lower() not in ("0", "false", "no", "off")
    else:
        vel_reactive = bool(vel_raw)
    return {
        "intensity": intensity,
        "motionFeel": motion_feel,
        "dwellMotion": dwell_motion,
        "velocityReactive": vel_reactive,
    }


def _floor_media_exists(fl: dict) -> bool:
    """Return True if a floor's backing room/frame directory exists on disk."""
    rel = fl.get("roomDir") if fl.get("mode") == "photos" else fl.get("frameDir")
    if not rel:
        return False
    return os.path.isdir(os.path.join(ROOT_DIR, rel))


def sync_snapshot_json(cfg: dict = None) -> None:
    """Atomically mirror the live PostgreSQL building catalog into data/hotspots.json.

    Keeps the JSON snapshot aligned with every create/edit/delete so deleted
    floors can never reappear even if the Docker volume is recreated.
    """
    try:
        snapshot = cfg if cfg is not None else get_store_config()
        os.makedirs(os.path.dirname(LEGACY_JSON_FILE), exist_ok=True)
        tmp_path = LEGACY_JSON_FILE + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as jf:
            json.dump(snapshot, jf, indent=2, ensure_ascii=False)
        os.replace(tmp_path, LEGACY_JSON_FILE)
    except Exception as exc:
        print(f"[warn] Could not sync snapshot JSON: {exc}", flush=True)


def init_db():
    with open(SCHEMA_FILE, "r", encoding="utf-8") as f:
        schema_sql = f.read()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(schema_sql)
            # Idempotent column/table upgrades for existing databases
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS buildings (
                    id             TEXT PRIMARY KEY,
                    name           TEXT NOT NULL,
                    purpose        TEXT NOT NULL DEFAULT '',
                    description    TEXT NOT NULL DEFAULT '',
                    facade_style   TEXT NOT NULL DEFAULT 'concrete_timber',
                    display_order  INTEGER NOT NULL,
                    is_published   BOOLEAN NOT NULL DEFAULT TRUE,
                    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute("ALTER TABLE floors ADD COLUMN IF NOT EXISTS building_id TEXT REFERENCES buildings(id) ON DELETE CASCADE")
            cur.execute("ALTER TABLE floors ADD COLUMN IF NOT EXISTS mobile_room_dir TEXT")
            cur.execute("ALTER TABLE floors ADD COLUMN IF NOT EXISTS transition_style TEXT NOT NULL DEFAULT 'portal_dolly'")
            cur.execute("ALTER TABLE floors ADD COLUMN IF NOT EXISTS transition_config JSONB NOT NULL DEFAULT '{}'::jsonb")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_floors_building_order ON floors (building_id, display_order)")
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS app_settings (
                    key        TEXT PRIMARY KEY,
                    value      TEXT NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )

            # Seed default admin if no admin exists yet
            cur.execute("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
            if cur.fetchone()["cnt"] == 0:
                cur.execute(
                    """
                    INSERT INTO users (full_name, email, phone, password_hash, role)
                    VALUES (%s, %s, %s, %s, 'admin')
                    """,
                    ("Store Administrator", DEFAULT_ADMIN_EMAIL, "", hash_password(DEFAULT_ADMIN_PASSWORD)),
                )

            # One-time migration from data/hotspots.json ONLY on a brand-new database
            # (never re-imports once initial_seed_completed is recorded!)
            cur.execute("SELECT value FROM app_settings WHERE key = 'initial_seed_completed'")
            already_seeded = cur.fetchone() is not None
            cur.execute("SELECT COUNT(*) AS cnt FROM floors")
            floor_cnt = cur.fetchone()["cnt"]
            cur.execute("SELECT COUNT(*) AS cnt FROM buildings")
            bldg_cnt = cur.fetchone()["cnt"]

            if not already_seeded and floor_cnt == 0 and bldg_cnt == 0 and os.path.isfile(LEGACY_JSON_FILE):
                with open(LEGACY_JSON_FILE, "r", encoding="utf-8") as jf:
                    legacy = json.load(jf)
                raw_floors = legacy.get("floors") or {}
                valid_floors = {fid: fl for fid, fl in raw_floors.items() if _floor_media_exists(fl)}
                valid_order = [fid for fid in (legacy.get("floorOrder") or []) if fid in valid_floors]
                seed_payload = {
                    "buildingOrder": legacy.get("buildingOrder") or [],
                    "buildings": legacy.get("buildings") or {},
                    "floorOrder": valid_order,
                    "floors": valid_floors,
                }
                if valid_floors or seed_payload["buildings"]:
                    _import_config_dict(cur, seed_payload, allow_insert=True)

            # Guarantee at least one building exists and every existing floor belongs to a building
            cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC LIMIT 1")
            first_b = cur.fetchone()
            if not first_b:
                cur.execute(
                    """
                    INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
                    VALUES ('1', 'Main Residence', 'Residence', 'Curated architectural showroom', 'concrete_timber', 1, TRUE)
                    ON CONFLICT (id) DO NOTHING
                    """
                )
                default_bid = "1"
            else:
                default_bid = str(first_b["id"])

            cur.execute("UPDATE floors SET building_id = %s WHERE building_id IS NULL", (default_bid,))

            if not already_seeded:
                cur.execute(
                    """
                    INSERT INTO app_settings (key, value, updated_at)
                    VALUES ('initial_seed_completed', 'true', NOW())
                    ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = NOW()
                    """
                )

        conn.commit()


def _import_config_dict(cur, data: dict, allow_insert: bool = True):
    # 1. Sync buildings first so floors FK always resolves cleanly
    raw_buildings = data.get("buildings") or {}
    if raw_buildings:
        b_order = data.get("buildingOrder") or sorted(
            raw_buildings.keys(), key=lambda k: (int(k) if str(k).isdigit() else 9999, str(k))
        )
        b_order = [bid for bid in b_order if bid in raw_buildings] + [bid for bid in raw_buildings if bid not in b_order]
        if not allow_insert:
            cur.execute("SELECT id FROM buildings")
            existing_bids = {str(r["id"]) for r in cur.fetchall()}
            b_order = [bid for bid in b_order if str(bid) in existing_bids]
        for b_idx, bid in enumerate(b_order, start=1):
            b = raw_buildings[bid]
            f_style = b.get("facadeStyle") or "concrete_timber"
            if f_style not in VALID_FACADE_STYLES:
                f_style = "concrete_timber"
            if allow_insert:
                cur.execute(
                    """
                    INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO UPDATE SET
                        name = EXCLUDED.name,
                        purpose = EXCLUDED.purpose,
                        description = EXCLUDED.description,
                        facade_style = EXCLUDED.facade_style,
                        display_order = EXCLUDED.display_order,
                        is_published = EXCLUDED.is_published,
                        updated_at = NOW()
                    """,
                    (
                        str(bid),
                        (b.get("name") or f"Building {b_idx:02d}").strip(),
                        (b.get("purpose") or "").strip(),
                        (b.get("description") or "").strip(),
                        f_style,
                        b_idx,
                        bool(b.get("isPublished", True)),
                    ),
                )
            else:
                cur.execute(
                    """
                    UPDATE buildings
                    SET name = %s,
                        purpose = %s,
                        description = %s,
                        facade_style = %s,
                        display_order = %s,
                        is_published = %s,
                        updated_at = NOW()
                    WHERE id = %s
                    """,
                    (
                        (b.get("name") or f"Building {b_idx:02d}").strip(),
                        (b.get("purpose") or "").strip(),
                        (b.get("description") or "").strip(),
                        f_style,
                        b_idx,
                        bool(b.get("isPublished", True)),
                        str(bid),
                    ),
                )

    cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC")
    all_b_ids = [str(r["id"]) for r in cur.fetchall()]
    if not all_b_ids:
        cur.execute(
            """
            INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
            VALUES ('1', 'Main Residence', 'Residence', 'Curated architectural showroom', 'concrete_timber', 1, TRUE)
            ON CONFLICT (id) DO NOTHING
            """
        )
        all_b_ids = ["1"]
    default_bid = all_b_ids[0]
    valid_b_set = set(all_b_ids)

    floors = data.get("floors", {})
    order = data.get("floorOrder") or sorted(
        floors.keys(), key=lambda k: (int(k) if str(k).isdigit() else 9999, str(k))
    )
    order = [fid for fid in order if fid in floors] + [fid for fid in floors if fid not in order]

    existing_ids = None
    if not allow_insert:
        cur.execute("SELECT id FROM floors")
        existing_ids = {str(r["id"]) for r in cur.fetchall()}
        order = [fid for fid in order if str(fid) in existing_ids]

    for display_idx, fid in enumerate(order, start=1):
        fl = floors[fid]
        bid = str(fl.get("buildingId") or default_bid)
        if bid not in valid_b_set:
            bid = default_bid
        mode = "photos" if fl.get("mode") == "photos" else "video"
        frame_count = int(fl.get("frameCount") or (len(fl.get("rooms") or []) if mode == "photos" else 1))
        t_style = fl.get("transitionStyle") or "portal_dolly"
        if t_style not in VALID_TRANSITION_STYLES:
            t_style = "portal_dolly"
        t_cfg = sanitize_transition_config(fl.get("transitionConfig"))
        if allow_insert:
            cur.execute(
                """
                INSERT INTO floors (
                    id, building_id, label, display_order, mode, frame_dir, video_src, room_dir, mobile_room_dir,
                    frame_count, transition_style, transition_config, managed
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    building_id = EXCLUDED.building_id,
                    label = EXCLUDED.label,
                    display_order = EXCLUDED.display_order,
                    mode = EXCLUDED.mode,
                    frame_dir = EXCLUDED.frame_dir,
                    video_src = EXCLUDED.video_src,
                    room_dir = EXCLUDED.room_dir,
                    mobile_room_dir = COALESCE(EXCLUDED.mobile_room_dir, floors.mobile_room_dir),
                    frame_count = EXCLUDED.frame_count,
                    transition_style = EXCLUDED.transition_style,
                    transition_config = EXCLUDED.transition_config,
                    managed = EXCLUDED.managed,
                    updated_at = NOW()
                """,
                (
                    str(fid),
                    bid,
                    fl.get("label") or f"Floor {display_idx:02d}",
                    display_idx,
                    mode,
                    fl.get("frameDir"),
                    fl.get("videoSrc"),
                    fl.get("roomDir"),
                    fl.get("mobileRoomDir"),
                    max(1, frame_count),
                    t_style,
                    Jsonb(t_cfg),
                    bool(fl.get("managed", False)),
                ),
            )
        else:
            cur.execute(
                """
                UPDATE floors
                SET building_id = %s,
                    label = %s,
                    display_order = %s,
                    mode = %s,
                    frame_dir = %s,
                    video_src = %s,
                    room_dir = %s,
                    mobile_room_dir = COALESCE(%s, mobile_room_dir),
                    frame_count = %s,
                    transition_style = %s,
                    transition_config = %s,
                    managed = %s,
                    updated_at = NOW()
                WHERE id = %s
                """,
                (
                    bid,
                    fl.get("label") or f"Floor {display_idx:02d}",
                    display_idx,
                    mode,
                    fl.get("frameDir"),
                    fl.get("videoSrc"),
                    fl.get("roomDir"),
                    fl.get("mobileRoomDir"),
                    max(1, frame_count),
                    t_style,
                    Jsonb(t_cfg),
                    bool(fl.get("managed", False)),
                    str(fid),
                ),
            )

        # Replace floor_media rows cleanly
        cur.execute("DELETE FROM floor_media WHERE floor_id = %s", (str(fid),))
        for idx, room in enumerate(fl.get("rooms") or [], start=1):
            focal = room.get("focal") or [0.5, 0.5]
            cur.execute(
                """
                INSERT INTO floor_media (floor_id, media_type, sort_order, file_path, focal_x, focal_y)
                VALUES (%s, 'room', %s, %s, %s, %s)
                """,
                (str(fid), idx, room.get("filename"), float(focal[0]), float(focal[1])),
            )
        for idx, thumb in enumerate(fl.get("thumbs") or [], start=1):
            cur.execute(
                """
                INSERT INTO floor_media (floor_id, media_type, sort_order, file_path)
                VALUES (%s, 'thumb', %s, %s)
                """,
                (str(fid), idx, thumb),
            )
        for idx, pf in enumerate(fl.get("previewFrames") or [], start=1):
            cur.execute(
                """
                INSERT INTO floor_media (floor_id, media_type, sort_order, frame_number)
                VALUES (%s, 'preview_frame', %s, %s)
                """,
                (str(fid), idx, int(pf)),
            )

        # Sync furniture_items (soft-deactivate removed items so order_items snapshots stay intact)
        incoming_ids = []
        for h in fl.get("hotspots") or []:
            hid = str(h["id"])
            incoming_ids.append(hid)
            price_cents = int(round(float(h.get("price") or 0) * 100))
            stock_qty = int(h.get("stockQty", 20)) if h.get("stockQty") is not None else 20
            cur.execute(
                """
                INSERT INTO furniture_items (
                    id, floor_id, frame_number, pos_x, pos_y, name, price_cents,
                    material, dimensions, description, stock_qty, is_active, updated_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, TRUE, NOW())
                ON CONFLICT (id) DO UPDATE SET
                    floor_id = EXCLUDED.floor_id,
                    frame_number = EXCLUDED.frame_number,
                    pos_x = EXCLUDED.pos_x,
                    pos_y = EXCLUDED.pos_y,
                    name = EXCLUDED.name,
                    price_cents = EXCLUDED.price_cents,
                    material = EXCLUDED.material,
                    dimensions = EXCLUDED.dimensions,
                    description = EXCLUDED.description,
                    stock_qty = EXCLUDED.stock_qty,
                    is_active = TRUE,
                    updated_at = NOW()
                """,
                (
                    hid,
                    str(fid),
                    max(1, int(h.get("frame", 1))),
                    max(0.0, min(100.0, float(h.get("x", 50)))),
                    max(0.0, min(100.0, float(h.get("y", 50)))),
                    (h.get("name") or "Furniture Item").strip(),
                    max(0, price_cents),
                    (h.get("material") or "").strip(),
                    (h.get("dimensions") or "").strip(),
                    (h.get("description") or "").strip(),
                    max(0, stock_qty),
                ),
            )

        if incoming_ids:
            cur.execute(
                "UPDATE furniture_items SET is_active = FALSE, updated_at = NOW() WHERE floor_id = %s AND NOT (id = ANY(%s))",
                (str(fid), incoming_ids),
            )
        else:
            cur.execute(
                "UPDATE furniture_items SET is_active = FALSE, updated_at = NOW() WHERE floor_id = %s",
                (str(fid),),
            )


# -----------------------------------------------------------------------------
# CATALOG QUERIES (Multi-Building Two-Tier API + Full /api/config Compatibility)
# -----------------------------------------------------------------------------
def _serialize_building_row(row: dict, floor_ids: list = None, preview_thumbs: list = None) -> dict:
    return {
        "id": str(row["id"]),
        "name": row["name"],
        "purpose": row.get("purpose") or "",
        "description": row.get("description") or "",
        "facadeStyle": row.get("facade_style") or "concrete_timber",
        "displayOrder": row["display_order"],
        "isPublished": bool(row.get("is_published", True)),
        "floorCount": len(floor_ids) if floor_ids is not None else int(row.get("floor_count") or 0),
        "floorIds": floor_ids if floor_ids is not None else [],
        "previewThumbs": preview_thumbs if preview_thumbs is not None else [],
    }


def _first_thumb_for_floor(row: dict, medias: list) -> str:
    thumbs = [m["file_path"] for m in medias if m["media_type"] == "thumb" and m.get("file_path")]
    if thumbs:
        return thumbs[0]
    if row["mode"] == "photos":
        rooms = [m["file_path"] for m in medias if m["media_type"] == "room" and m.get("file_path")]
        if rooms and row.get("room_dir"):
            return f"{row['room_dir']}/{rooms[0]}"
    elif row.get("frame_dir"):
        return f"{row['frame_dir']}/frame_0001.webp"
    return ""


def _serialize_floor_row(row: dict, medias: list, items: list, building_name: str = "", facade_style: str = "concrete_timber") -> dict:
    fid = str(row["id"])
    rooms = [
        {"index": m["sort_order"], "filename": m["file_path"], "focal": [m["focal_x"], m["focal_y"]]}
        for m in medias
        if m["media_type"] == "room"
    ]
    thumbs = [m["file_path"] for m in medias if m["media_type"] == "thumb"]
    preview_frames = [m["frame_number"] for m in medias if m["media_type"] == "preview_frame"]

    hotspots = [
        {
            "id": it["id"],
            "frame": it["frame_number"],
            "x": it["pos_x"],
            "y": it["pos_y"],
            "name": it["name"],
            "price": round(it["price_cents"] / 100.0, 2) if it["price_cents"] % 100 else it["price_cents"] // 100,
            "material": it["material"],
            "dimensions": it["dimensions"],
            "description": it["description"],
            "stockQty": it["stock_qty"],
        }
        for it in items
    ]
    pause_frames = sorted(set(h["frame"] for h in hotspots))

    fl_obj = {
        "id": fid,
        "buildingId": str(row.get("building_id") or "1"),
        "buildingName": building_name,
        "facadeStyle": facade_style,
        "label": row["label"],
        "mode": row["mode"],
        "frameCount": row["frame_count"],
        "transitionStyle": row.get("transition_style") or "portal_dolly",
        "transitionConfig": row.get("transition_config") or {},
        "pauseFrames": pause_frames,
        "thumbs": thumbs,
        "hotspots": hotspots,
        "managed": bool(row["managed"]),
    }
    if row["mode"] == "photos":
        fl_obj["roomDir"] = row["room_dir"]
        if row.get("mobile_room_dir"):
            fl_obj["mobileRoomDir"] = row["mobile_room_dir"]
        fl_obj["rooms"] = rooms
    else:
        fl_obj["frameDir"] = row["frame_dir"]
        if row["video_src"]:
            fl_obj["videoSrc"] = row["video_src"]
        fl_obj["previewFrames"] = preview_frames or [1]
    return fl_obj


def list_buildings_summary(include_empty: bool = False, purpose: str = None, query: str = None) -> dict:
    """Fast lightweight building catalog for the landing page (scales cleanly to 100+ buildings)."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM buildings ORDER BY display_order ASC, id ASC")
            b_rows = cur.fetchall()

            cur.execute(
                "SELECT id, building_id, label, mode, room_dir, frame_dir, display_order FROM floors ORDER BY display_order ASC, id ASC"
            )
            f_rows = cur.fetchall()

            cur.execute(
                """
                SELECT DISTINCT ON (floor_id, media_type) floor_id, media_type, file_path
                FROM floor_media
                WHERE media_type IN ('thumb', 'room') AND file_path IS NOT NULL
                ORDER BY floor_id, media_type, sort_order ASC
                """
            )
            m_rows = cur.fetchall()

    media_by_floor = {}
    for m in m_rows:
        media_by_floor.setdefault(m["floor_id"], []).append(m)

    floors_by_bldg = {}
    for f in f_rows:
        bid = str(f.get("building_id") or "1")
        floors_by_bldg.setdefault(bid, []).append(f)

    all_summaries = []
    purpose_counts = {}

    for b in b_rows:
        bid = str(b["id"])
        flist = floors_by_bldg.get(bid, [])
        if not include_empty and (not b.get("is_published", True) or len(flist) == 0):
            continue

        # Pick up to 3 representative floor thumbnails (top -> bottom) for miniature exterior window glow
        thumbs = []
        if flist:
            indices = (
                list(range(len(flist) - 1, -1, -1))
                if len(flist) <= 3
                else [len(flist) - 1, len(flist) // 2, 0]
            )
            for idx in indices:
                t = _first_thumb_for_floor(flist[idx], media_by_floor.get(flist[idx]["id"], []))
                if t:
                    thumbs.append(t)

        summary = _serialize_building_row(b, [str(f["id"]) for f in flist], thumbs)
        all_summaries.append(summary)
        p_label = summary["purpose"].strip()
        if p_label:
            purpose_counts[p_label] = purpose_counts.get(p_label, 0) + 1

    filtered = all_summaries
    if purpose and purpose.strip().lower() != "all":
        p_norm = purpose.strip().lower()
        filtered = [b for b in filtered if b["purpose"].strip().lower() == p_norm]
    if query and query.strip():
        q = query.strip().lower()
        filtered = [
            b for b in filtered
            if q in b["name"].lower() or q in b["purpose"].lower() or q in b["description"].lower()
        ]

    purposes = [
        {"name": name, "count": cnt}
        for name, cnt in sorted(purpose_counts.items(), key=lambda kv: (-kv[1], kv[0].lower()))
    ]
    return {
        "buildings": filtered,
        "purposes": purposes,
        "totalBuildings": len(all_summaries),
    }


def get_building_detail(building_id: str) -> dict:
    """Single-building cutaway payload (fast on-demand fetch for FLIP zoom-in)."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM buildings WHERE id = %s", (str(building_id),))
            b_row = cur.fetchone()
            if not b_row:
                return None

            cur.execute(
                "SELECT * FROM floors WHERE building_id = %s ORDER BY display_order ASC, id ASC",
                (str(building_id),),
            )
            floor_rows = cur.fetchall()
            fids = [str(r["id"]) for r in floor_rows]

            media_rows = []
            if fids:
                cur.execute(
                    "SELECT * FROM floor_media WHERE floor_id = ANY(%s) ORDER BY sort_order ASC",
                    (fids,),
                )
                media_rows = cur.fetchall()

    media_by_floor = {}
    for m in media_rows:
        media_by_floor.setdefault(m["floor_id"], []).append(m)

    floor_order = []
    floors_dict = {}
    b_name = b_row["name"]
    f_style = b_row.get("facade_style") or "concrete_timber"

    for row in floor_rows:
        fid = str(row["id"])
        floor_order.append(fid)
        floors_dict[fid] = _serialize_floor_row(row, media_by_floor.get(fid, []), [], b_name, f_style)

    return {
        "building": _serialize_building_row(b_row, floor_order, []),
        "floorOrder": floor_order,
        "floors": floors_dict,
    }


def get_floor_detail(floor_id: str) -> dict:
    """Fast single-floor payload for floor.html (avoids loading all 500+ floors)."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT f.*, b.name AS building_name, b.facade_style AS building_facade
                FROM floors f
                LEFT JOIN buildings b ON b.id = f.building_id
                WHERE f.id = %s
                """,
                (str(floor_id),),
            )
            row = cur.fetchone()
            if not row:
                return None

            cur.execute("SELECT * FROM floor_media WHERE floor_id = %s ORDER BY sort_order ASC", (str(floor_id),))
            medias = cur.fetchall()

            cur.execute(
                """
                SELECT * FROM furniture_items
                WHERE floor_id = %s AND is_active = TRUE
                ORDER BY frame_number ASC, created_at ASC, id ASC
                """,
                (str(floor_id),),
            )
            items = cur.fetchall()

    return _serialize_floor_row(
        row,
        medias,
        items,
        row.get("building_name") or "",
        row.get("building_facade") or "concrete_timber",
    )


def get_store_config() -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM buildings ORDER BY display_order ASC, id ASC")
            building_rows = cur.fetchall()

            cur.execute("SELECT * FROM floors ORDER BY display_order ASC, id ASC")
            floor_rows = cur.fetchall()

            cur.execute("SELECT * FROM floor_media ORDER BY sort_order ASC")
            media_rows = cur.fetchall()

            cur.execute(
                "SELECT * FROM furniture_items WHERE is_active = TRUE ORDER BY frame_number ASC, created_at ASC, id ASC"
            )
            item_rows = cur.fetchall()

    media_by_floor = {}
    for m in media_rows:
        media_by_floor.setdefault(m["floor_id"], []).append(m)

    items_by_floor = {}
    for it in item_rows:
        items_by_floor.setdefault(it["floor_id"], []).append(it)

    b_lookup = {str(b["id"]): b for b in building_rows}
    building_order = [str(b["id"]) for b in building_rows]
    floors_by_bldg = {bid: [] for bid in building_order}

    floor_order = []
    floors_dict = {}

    for row in floor_rows:
        fid = str(row["id"])
        bid = str(row.get("building_id") or (building_order[0] if building_order else "1"))
        b_info = b_lookup.get(bid, {})
        floor_order.append(fid)
        floors_by_bldg.setdefault(bid, []).append(fid)
        floors_dict[fid] = _serialize_floor_row(
            row,
            media_by_floor.get(fid, []),
            items_by_floor.get(fid, []),
            b_info.get("name", ""),
            b_info.get("facade_style") or "concrete_timber",
        )

    buildings_dict = {}
    for b in building_rows:
        bid = str(b["id"])
        fids = floors_by_bldg.get(bid, [])
        thumbs = []
        for fid in reversed(fids):
            fl = floors_dict.get(fid)
            if fl and fl.get("thumbs"):
                thumbs.append(fl["thumbs"][0])
                if len(thumbs) >= 3:
                    break
        buildings_dict[bid] = _serialize_building_row(b, fids, thumbs)

    return {
        "buildingOrder": building_order,
        "buildings": buildings_dict,
        "floorOrder": floor_order,
        "floors": floors_dict,
    }


def next_building_id() -> str:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM buildings")
            rows = cur.fetchall()
    nums = [int(r["id"]) for r in rows if str(r["id"]).isdigit()]
    return str((max(nums) if nums else 0) + 1)


def create_building(
    name: str,
    purpose: str = "",
    description: str = "",
    facade_style: str = "concrete_timber",
    is_published: bool = True,
) -> dict:
    clean_name = (name or "").strip()
    if not clean_name:
        raise ValueError("Building name is required.")
    clean_purpose = (purpose or "").strip()
    clean_desc = (description or "").strip()
    f_style = facade_style if facade_style in VALID_FACADE_STYLES else "concrete_timber"
    bid = next_building_id()

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM buildings")
            next_order = cur.fetchone()["mx"] + 1
            cur.execute(
                """
                INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING *
                """,
                (bid, clean_name, clean_purpose, clean_desc, f_style, next_order, bool(is_published)),
            )
            row = cur.fetchone()
        conn.commit()
    sync_snapshot_json()
    return _serialize_building_row(row, [], [])


def update_building(building_id: str, payload: dict) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM buildings WHERE id = %s", (str(building_id),))
            existing = cur.fetchone()
            if not existing:
                return None

            name = (payload.get("name") if "name" in payload else existing["name"] or "").strip()
            if not name:
                raise ValueError("Building name cannot be empty.")
            purpose = (payload.get("purpose") if "purpose" in payload else existing["purpose"] or "").strip()
            description = (
                payload.get("description") if "description" in payload else existing["description"] or ""
            ).strip()
            f_style = payload.get("facadeStyle", existing["facade_style"])
            if f_style not in VALID_FACADE_STYLES:
                f_style = existing["facade_style"] or "concrete_timber"
            is_pub = bool(payload.get("isPublished", existing["is_published"]))

            cur.execute(
                """
                UPDATE buildings
                SET name = %s,
                    purpose = %s,
                    description = %s,
                    facade_style = %s,
                    is_published = %s,
                    updated_at = NOW()
                WHERE id = %s
                RETURNING *
                """,
                (name, purpose, description, f_style, is_pub, str(building_id)),
            )
            row = cur.fetchone()
            cur.execute(
                "SELECT id FROM floors WHERE building_id = %s ORDER BY display_order ASC, id ASC",
                (str(building_id),),
            )
            fids = [str(r["id"]) for r in cur.fetchall()]
        conn.commit()
    sync_snapshot_json()
    return _serialize_building_row(row, fids, [])


def reorder_buildings(building_order: list) -> None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC")
            existing = [str(r["id"]) for r in cur.fetchall()]
            clean_order = [str(bid) for bid in (building_order or []) if str(bid) in existing]
            clean_order += [bid for bid in existing if bid not in clean_order]
            for idx, bid in enumerate(clean_order, start=1):
                cur.execute("UPDATE buildings SET display_order = %s, updated_at = NOW() WHERE id = %s", (idx, bid))
        conn.commit()
    sync_snapshot_json()


def delete_building_record(building_id: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM buildings")
            if cur.fetchone()["cnt"] <= 1:
                raise ValueError("Cannot delete the last remaining building.")
            cur.execute("SELECT id, name FROM buildings WHERE id = %s", (str(building_id),))
            b_row = cur.fetchone()
            if not b_row:
                return None
            cur.execute("SELECT id FROM floors WHERE building_id = %s AND managed = TRUE", (str(building_id),))
            managed_fids = [str(r["id"]) for r in cur.fetchall()]

            cur.execute("DELETE FROM buildings WHERE id = %s", (str(building_id),))
            # Re-pack building display_order cleanly
            cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC")
            for idx, r in enumerate(cur.fetchall(), start=1):
                cur.execute("UPDATE buildings SET display_order = %s WHERE id = %s", (idx, r["id"]))
            cur.execute(
                """
                INSERT INTO app_settings (key, value, updated_at)
                VALUES ('initial_seed_completed', 'true', NOW())
                ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = NOW()
                """
            )
        conn.commit()
    sync_snapshot_json()
    return {"id": str(b_row["id"]), "name": b_row["name"], "managedFloorIds": managed_fids}


def save_store_config(data: dict) -> None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            _import_config_dict(cur, data, allow_insert=False)
        conn.commit()
    sync_snapshot_json()


def next_floor_id() -> str:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM floors")
            rows = cur.fetchall()
    nums = [int(r["id"]) for r in rows if str(r["id"]).isdigit()]
    return str((max(nums) if nums else 0) + 1)


def create_floor_record(new_floor: dict) -> None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            bid = new_floor.get("buildingId")
            if bid:
                cur.execute("SELECT id FROM buildings WHERE id = %s", (str(bid),))
                if not cur.fetchone():
                    bid = None
            if not bid:
                cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC LIMIT 1")
                first_b = cur.fetchone()
                bid = str(first_b["id"]) if first_b else "1"

            cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM floors")
            next_order = cur.fetchone()["mx"] + 1
            fid = str(new_floor["id"])
            mode = new_floor.get("mode", "photos")
            t_style = new_floor.get("transitionStyle") or "portal_dolly"
            if t_style not in VALID_TRANSITION_STYLES:
                t_style = "portal_dolly"
            t_cfg = sanitize_transition_config(new_floor.get("transitionConfig"))
            cur.execute(
                """
                INSERT INTO floors (
                    id, building_id, label, display_order, mode, frame_dir, video_src, room_dir, mobile_room_dir,
                    frame_count, transition_style, transition_config, managed
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    fid,
                    str(bid),
                    new_floor["label"],
                    next_order,
                    mode,
                    new_floor.get("frameDir"),
                    new_floor.get("videoSrc"),
                    new_floor.get("roomDir"),
                    new_floor.get("mobileRoomDir"),
                    int(new_floor.get("frameCount", 1)),
                    t_style,
                    Jsonb(t_cfg),
                    bool(new_floor.get("managed", True)),
                ),
            )
            for idx, room in enumerate(new_floor.get("rooms") or [], start=1):
                focal = room.get("focal") or [0.5, 0.5]
                cur.execute(
                    """
                    INSERT INTO floor_media (floor_id, media_type, sort_order, file_path, focal_x, focal_y)
                    VALUES (%s, 'room', %s, %s, %s, %s)
                    """,
                    (fid, idx, room["filename"], float(focal[0]), float(focal[1])),
                )
            for idx, thumb in enumerate(new_floor.get("thumbs") or [], start=1):
                cur.execute(
                    """
                    INSERT INTO floor_media (floor_id, media_type, sort_order, file_path)
                    VALUES (%s, 'thumb', %s, %s)
                    """,
                    (fid, idx, thumb),
                )
            for idx, pf in enumerate(new_floor.get("previewFrames") or [], start=1):
                cur.execute(
                    """
                    INSERT INTO floor_media (floor_id, media_type, sort_order, frame_number)
                    VALUES (%s, 'preview_frame', %s, %s)
                    """,
                    (fid, idx, int(pf)),
                )
        conn.commit()
    sync_snapshot_json()


def update_floor_navigation(
    floor_id: str,
    transition_style: str,
    transition_config: dict = None,
    rooms: list = None,
) -> dict:
    style = (transition_style or "").strip()
    if style not in VALID_TRANSITION_STYLES:
        raise ValueError(f"Unsupported navigation style: {style}")

    clean_cfg = sanitize_transition_config(transition_config)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE floors
                SET transition_style = %s,
                    transition_config = %s,
                    updated_at = NOW()
                WHERE id = %s
                RETURNING id, label, mode, transition_style, transition_config
                """,
                (style, Jsonb(clean_cfg), str(floor_id)),
            )
            row = cur.fetchone()
            if not row:
                return None

            if isinstance(rooms, list):
                for idx, room in enumerate(rooms, start=1):
                    focal = room.get("focal") if isinstance(room, dict) else None
                    if isinstance(focal, (list, tuple)) and len(focal) >= 2:
                        fx = max(0.0, min(1.0, float(focal[0])))
                        fy = max(0.0, min(1.0, float(focal[1])))
                        cur.execute(
                            """
                            UPDATE floor_media
                            SET focal_x = %s, focal_y = %s
                            WHERE floor_id = %s AND media_type = 'room' AND sort_order = %s
                            """,
                            (fx, fy, str(floor_id), idx),
                        )
        conn.commit()
    sync_snapshot_json()

    return {
        "id": row["id"],
        "label": row["label"],
        "mode": row["mode"],
        "transitionStyle": row["transition_style"],
        "transitionConfig": row["transition_config"] or {},
    }


def delete_floor_record(floor_id: str):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, managed FROM floors WHERE id = %s", (str(floor_id),))
            row = cur.fetchone()
            if not row:
                return None
            cur.execute("DELETE FROM floors WHERE id = %s", (str(floor_id),))
            # Re-pack display_order cleanly
            cur.execute("SELECT id FROM floors ORDER BY display_order ASC, id ASC")
            for idx, r in enumerate(cur.fetchall(), start=1):
                cur.execute("UPDATE floors SET display_order = %s WHERE id = %s", (idx, r["id"]))
            cur.execute(
                """
                INSERT INTO app_settings (key, value, updated_at)
                VALUES ('initial_seed_completed', 'true', NOW())
                ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = NOW()
                """
            )
        conn.commit()
    sync_snapshot_json()
    return row


def delete_floor_room(floor_id: str, room_index: int) -> dict:
    """Remove a single room image (1-based index) from a photo floor, re-indexing
    remaining rooms, thumbnails, and furniture hotspots atomically."""
    fid = str(floor_id)
    idx = int(room_index)
    removed_files = []

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, mode, room_dir, mobile_room_dir FROM floors WHERE id = %s",
                (fid,),
            )
            fl = cur.fetchone()
            if not fl:
                raise KeyError("Floor not found.")
            if fl["mode"] != "photos":
                raise ValueError("Individual image removal is only supported for photo-based floors.")

            cur.execute(
                """
                SELECT id, sort_order, file_path
                FROM floor_media
                WHERE floor_id = %s AND media_type = 'room'
                ORDER BY sort_order ASC, id ASC
                """,
                (fid,),
            )
            rooms = cur.fetchall()
            if len(rooms) <= 1:
                raise ValueError("A floor must keep at least 1 image. Delete the entire floor instead.")
            if idx < 1 or idx > len(rooms):
                raise ValueError(f"Room index {idx} is out of range (1..{len(rooms)}).")

            target_room = rooms[idx - 1]
            fname = target_room["file_path"]
            if fl.get("room_dir") and fname:
                removed_files.append(f"{fl['room_dir']}/{fname}")
            if fl.get("mobile_room_dir") and fname:
                removed_files.append(f"{fl['mobile_room_dir']}/{fname}")

            cur.execute("DELETE FROM floor_media WHERE id = %s", (target_room["id"],))

            # Re-pack remaining room sort_order cleanly (1..N-1)
            remaining_rooms = [r for i, r in enumerate(rooms, start=1) if i != idx]
            for new_order, r in enumerate(remaining_rooms, start=1):
                cur.execute(
                    "UPDATE floor_media SET sort_order = %s WHERE id = %s",
                    (new_order, r["id"]),
                )

            # Remove matching thumbnail if present & re-pack remaining thumbs
            cur.execute(
                """
                SELECT id, sort_order, file_path
                FROM floor_media
                WHERE floor_id = %s AND media_type = 'thumb'
                ORDER BY sort_order ASC, id ASC
                """,
                (fid,),
            )
            thumbs = cur.fetchall()
            if len(thumbs) >= idx and len(thumbs) > 1:
                target_thumb = thumbs[idx - 1]
                if target_thumb.get("file_path"):
                    removed_files.append(target_thumb["file_path"])
                cur.execute("DELETE FROM floor_media WHERE id = %s", (target_thumb["id"],))
                rem_thumbs = [t for i, t in enumerate(thumbs, start=1) if i != idx]
                for new_order, t in enumerate(rem_thumbs, start=1):
                    cur.execute(
                        "UPDATE floor_media SET sort_order = %s WHERE id = %s",
                        (new_order, t["id"]),
                    )

            # Remove hotspots on the deleted room (preserving historical order_items cleanly)
            cur.execute(
                """
                UPDATE order_items
                SET furniture_id = NULL
                WHERE furniture_id IN (
                    SELECT id FROM furniture_items
                    WHERE floor_id = %s AND frame_number = %s
                )
                """,
                (fid, idx),
            )
            cur.execute(
                "DELETE FROM furniture_items WHERE floor_id = %s AND frame_number = %s",
                (fid, idx),
            )
            # Shift hotspots on subsequent rooms down by 1 so they stay locked to their rooms
            cur.execute(
                """
                UPDATE furniture_items
                SET frame_number = frame_number - 1
                WHERE floor_id = %s AND frame_number > %s
                """,
                (fid, idx),
            )

            cur.execute(
                "UPDATE floors SET frame_count = %s, updated_at = NOW() WHERE id = %s",
                (len(remaining_rooms), fid),
            )
        conn.commit()

    sync_snapshot_json()
    return {
        "floor": get_floor_detail(fid),
        "removedFiles": removed_files,
    }


def append_floor_rooms(floor_id: str, new_entries: list) -> dict:
    """Append 1 or more newly encoded room images (and matching thumbs) to an existing photo floor."""
    fid = str(floor_id)
    if not new_entries:
        raise ValueError("No room images provided.")

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, mode FROM floors WHERE id = %s", (fid,))
            fl = cur.fetchone()
            if not fl:
                raise KeyError("Floor not found.")
            if fl["mode"] != "photos":
                raise ValueError("Adding room images is only supported for photo-based floors.")

            cur.execute(
                "SELECT COALESCE(MAX(sort_order), 0) AS mx FROM floor_media WHERE floor_id = %s AND media_type = 'room'",
                (fid,),
            )
            room_order = int(cur.fetchone()["mx"] or 0)

            cur.execute(
                "SELECT COALESCE(MAX(sort_order), 0) AS mx FROM floor_media WHERE floor_id = %s AND media_type = 'thumb'",
                (fid,),
            )
            thumb_order = int(cur.fetchone()["mx"] or 0)

            for entry in new_entries:
                room_order += 1
                focal = entry.get("focal") or [0.5, 0.5]
                cur.execute(
                    """
                    INSERT INTO floor_media (floor_id, media_type, sort_order, file_path, focal_x, focal_y)
                    VALUES (%s, 'room', %s, %s, %s, %s)
                    """,
                    (fid, room_order, entry["filename"], float(focal[0]), float(focal[1])),
                )
                if entry.get("thumbRelPath"):
                    thumb_order += 1
                    cur.execute(
                        """
                        INSERT INTO floor_media (floor_id, media_type, sort_order, file_path)
                        VALUES (%s, 'thumb', %s, %s)
                        """,
                        (fid, thumb_order, entry["thumbRelPath"]),
                    )

            cur.execute(
                "SELECT COUNT(*) AS cnt FROM floor_media WHERE floor_id = %s AND media_type = 'room'",
                (fid,),
            )
            total_rooms = int(cur.fetchone()["cnt"] or 0)
            cur.execute(
                "UPDATE floors SET frame_count = %s, updated_at = NOW() WHERE id = %s",
                (total_rooms, fid),
            )
        conn.commit()

    sync_snapshot_json()
    return get_floor_detail(fid)


# -----------------------------------------------------------------------------
# AUTHENTICATION & SESSIONS
# -----------------------------------------------------------------------------
def register_user(full_name: str, email: str, password: str, phone: str = "", role: str = "customer") -> dict:
    full_name = (full_name or "").strip()
    email = (email or "").strip().lower()
    phone = (phone or "").strip()
    if len(full_name) < 2:
        raise ValueError("Please enter your full name.")
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        raise ValueError("Please enter a valid email address.")
    if len(password or "") < 6:
        raise ValueError("Password must be at least 6 characters.")
    if role not in ("customer", "admin"):
        raise ValueError("Invalid role.")

    pw_hash = hash_password(password)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE LOWER(email) = LOWER(%s)", (email,))
            if cur.fetchone():
                raise ValueError("An account with this email already exists.")
            cur.execute(
                """
                INSERT INTO users (full_name, email, phone, password_hash, role, last_login_at)
                VALUES (%s, %s, %s, %s, %s, NOW())
                RETURNING id, full_name, email, phone, role, created_at, last_login_at
                """,
                (full_name, email, phone, pw_hash, role),
            )
            user = cur.fetchone()
        conn.commit()
    return serialize_user(user)


def authenticate_user(email: str, password: str):
    email = (email or "").strip().lower()
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, full_name, email, phone, password_hash, role, is_active, created_at, last_login_at
                FROM users WHERE LOWER(email) = LOWER(%s)
                """,
                (email,),
            )
            row = cur.fetchone()
            if not row or not row["is_active"] or not verify_password(password or "", row["password_hash"]):
                return None
            cur.execute("UPDATE users SET last_login_at = NOW() WHERE id = %s", (row["id"],))
        conn.commit()
    return serialize_user(row)


def create_session(user_id: int, user_agent: str = "") -> str:
    raw_token = secrets.token_urlsafe(32)
    token_h = hash_token(raw_token)
    expires = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=SESSION_TTL_DAYS)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO sessions (token_hash, user_id, expires_at, user_agent)
                VALUES (%s, %s, %s, %s)
                """,
                (token_h, user_id, expires, (user_agent or "")[:240]),
            )
        conn.commit()
    return raw_token


def get_user_by_session(raw_token: str):
    if not raw_token:
        return None
    token_h = hash_token(raw_token)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.created_at, u.last_login_at
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = %s AND s.expires_at > NOW() AND u.is_active = TRUE
                """,
                (token_h,),
            )
            row = cur.fetchone()
    return serialize_user(row) if row else None


def delete_session(raw_token: str):
    if not raw_token:
        return
    token_h = hash_token(raw_token)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM sessions WHERE token_hash = %s", (token_h,))
        conn.commit()


def serialize_user(row: dict) -> dict:
    return {
        "id": row["id"],
        "fullName": row["full_name"],
        "email": row["email"],
        "phone": row.get("phone", ""),
        "role": row["role"],
        "createdAt": iso_or_none(row.get("created_at")),
        "lastLoginAt": iso_or_none(row.get("last_login_at")),
    }


# -----------------------------------------------------------------------------
# AUTHENTICATED CART
# -----------------------------------------------------------------------------
def get_user_cart(user_id: int) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT c.id AS cart_item_id, c.quantity, c.added_at,
                       f.id AS furniture_id, f.name, f.price_cents, f.material, f.dimensions, f.stock_qty,
                       fl.id AS floor_id, fl.label AS floor_label
                FROM cart_items c
                JOIN furniture_items f ON f.id = c.furniture_id AND f.is_active = TRUE
                JOIN floors fl ON fl.id = f.floor_id
                WHERE c.user_id = %s
                ORDER BY c.added_at ASC, c.id ASC
                """,
                (user_id,),
            )
            rows = cur.fetchall()

    items = []
    subtotal_cents = 0
    total_qty = 0
    for r in rows:
        line_cents = r["price_cents"] * r["quantity"]
        subtotal_cents += line_cents
        total_qty += r["quantity"]
        items.append({
            "cartItemId": r["cart_item_id"],
            "furnitureId": r["furniture_id"],
            "name": r["name"],
            "floorId": r["floor_id"],
            "floorLabel": r["floor_label"],
            "unitPrice": round(r["price_cents"] / 100.0, 2),
            "lineTotal": round(line_cents / 100.0, 2),
            "quantity": r["quantity"],
            "stockQty": r["stock_qty"],
        })

    return {
        "items": items,
        "totalCount": total_qty,
        "subtotal": round(subtotal_cents / 100.0, 2),
        "subtotalCents": subtotal_cents,
    }


def add_cart_item(user_id: int, furniture_id: str, quantity: int = 1) -> dict:
    qty = max(1, int(quantity or 1))
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, stock_qty FROM furniture_items WHERE id = %s AND is_active = TRUE",
                (str(furniture_id),),
            )
            item = cur.fetchone()
            if not item:
                raise ValueError("Furniture item not found.")
            if item["stock_qty"] <= 0:
                raise ValueError("This item is currently out of stock.")

            cur.execute(
                """
                INSERT INTO cart_items (user_id, furniture_id, quantity)
                VALUES (%s, %s, %s)
                ON CONFLICT (user_id, furniture_id)
                DO UPDATE SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, %s)
                """,
                (user_id, str(furniture_id), min(qty, item["stock_qty"]), item["stock_qty"]),
            )
        conn.commit()
    return get_user_cart(user_id)


def update_cart_item(user_id: int, furniture_id: str, quantity: int) -> dict:
    qty = int(quantity)
    with get_conn() as conn:
        with conn.cursor() as cur:
            if qty <= 0:
                cur.execute(
                    "DELETE FROM cart_items WHERE user_id = %s AND furniture_id = %s",
                    (user_id, str(furniture_id)),
                )
            else:
                cur.execute(
                    "SELECT stock_qty FROM furniture_items WHERE id = %s AND is_active = TRUE",
                    (str(furniture_id),),
                )
                item = cur.fetchone()
                if not item:
                    raise ValueError("Furniture item not found.")
                cur.execute(
                    """
                    UPDATE cart_items SET quantity = %s
                    WHERE user_id = %s AND furniture_id = %s
                    """,
                    (min(qty, max(1, item["stock_qty"])), user_id, str(furniture_id)),
                )
        conn.commit()
    return get_user_cart(user_id)


def remove_cart_item(user_id: int, furniture_id: str) -> dict:
    return update_cart_item(user_id, furniture_id, 0)


# -----------------------------------------------------------------------------
# CUSTOMER DELIVERY ADDRESSES & PCI-SAFE CARDS
# -----------------------------------------------------------------------------
def list_addresses(user_id: int) -> list:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM addresses WHERE user_id = %s ORDER BY is_default DESC, id DESC",
                (user_id,),
            )
            rows = cur.fetchall()
    return [serialize_address(r) for r in rows]


def serialize_address(r: dict) -> dict:
    return {
        "id": r["id"],
        "label": r["label"],
        "recipientName": r["recipient_name"],
        "phone": r["phone"],
        "streetLine1": r["street_line1"],
        "streetLine2": r["street_line2"],
        "city": r["city"],
        "stateRegion": r["state_region"],
        "postalCode": r["postal_code"],
        "country": r["country"],
        "deliveryNotes": r["delivery_notes"],
        "isDefault": bool(r["is_default"]),
    }


def add_address(user_id: int, payload: dict) -> dict:
    recipient = (payload.get("recipientName") or "").strip()
    phone = (payload.get("phone") or "").strip()
    line1 = (payload.get("streetLine1") or "").strip()
    city = (payload.get("city") or "").strip()
    country = (payload.get("country") or "").strip()
    if not (recipient and phone and line1 and city and country):
        raise ValueError("Recipient name, phone, street address, city, and country are required.")

    is_default = bool(payload.get("isDefault", True))
    with get_conn() as conn:
        with conn.cursor() as cur:
            if is_default:
                cur.execute("UPDATE addresses SET is_default = FALSE WHERE user_id = %s", (user_id,))
            cur.execute(
                """
                INSERT INTO addresses (
                    user_id, label, recipient_name, phone, street_line1, street_line2,
                    city, state_region, postal_code, country, delivery_notes, is_default
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING *
                """,
                (
                    user_id,
                    (payload.get("label") or "Home").strip(),
                    recipient,
                    phone,
                    line1,
                    (payload.get("streetLine2") or "").strip(),
                    city,
                    (payload.get("stateRegion") or "").strip(),
                    (payload.get("postalCode") or "").strip(),
                    country,
                    (payload.get("deliveryNotes") or "").strip(),
                    is_default,
                ),
            )
            row = cur.fetchone()
        conn.commit()
    return serialize_address(row)


def delete_address(user_id: int, address_id: int) -> bool:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM addresses WHERE id = %s AND user_id = %s", (address_id, user_id))
            deleted = cur.rowcount > 0
        conn.commit()
    return deleted


def list_cards(user_id: int) -> list:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM payment_methods WHERE user_id = %s ORDER BY is_default DESC, id DESC",
                (user_id,),
            )
            rows = cur.fetchall()
    return [serialize_card(r) for r in rows]


def serialize_card(r: dict) -> dict:
    return {
        "id": r["id"],
        "cardholderName": r["cardholder_name"],
        "brand": r["card_brand"],
        "last4": r["last4"].strip(),
        "expMonth": r["exp_month"],
        "expYear": r["exp_year"],
        "isDefault": bool(r["is_default"]),
    }


def add_card(user_id: int, payload: dict) -> dict:
    holder = (payload.get("cardholderName") or "").strip()
    if len(holder) < 2:
        raise ValueError("Cardholder name is required.")

    masked = validate_and_mask_card(
        payload.get("cardNumber"),
        payload.get("expMonth"),
        payload.get("expYear"),
        payload.get("cvv"),
    )
    is_default = bool(payload.get("isDefault", True))

    with get_conn() as conn:
        with conn.cursor() as cur:
            if is_default:
                cur.execute("UPDATE payment_methods SET is_default = FALSE WHERE user_id = %s", (user_id,))
            cur.execute(
                """
                INSERT INTO payment_methods (
                    user_id, cardholder_name, card_brand, last4, exp_month, exp_year, payment_token, is_default
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING *
                """,
                (
                    user_id,
                    holder,
                    masked["brand"],
                    masked["last4"],
                    masked["exp_month"],
                    masked["exp_year"],
                    masked["token"],
                    is_default,
                ),
            )
            row = cur.fetchone()
        conn.commit()
    return serialize_card(row)


def delete_card(user_id: int, card_id: int) -> bool:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM payment_methods WHERE id = %s AND user_id = %s", (card_id, user_id))
            deleted = cur.rowcount > 0
        conn.commit()
    return deleted


# -----------------------------------------------------------------------------
# ATOMIC CHECKOUT & CUSTOMER ORDERS
# -----------------------------------------------------------------------------
def checkout_cart(user_id: int, address_id: int, payment_method_id: int) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            # Verify delivery address belongs to user
            cur.execute("SELECT * FROM addresses WHERE id = %s AND user_id = %s", (address_id, user_id))
            addr = cur.fetchone()
            if not addr:
                raise ValueError("Please select a valid delivery address.")

            # Verify payment card belongs to user
            cur.execute("SELECT * FROM payment_methods WHERE id = %s AND user_id = %s", (payment_method_id, user_id))
            card = cur.fetchone()
            if not card:
                raise ValueError("Please select a valid payment card.")

            # Lock cart items & corresponding furniture stock rows for atomic checkout
            cur.execute(
                """
                SELECT c.furniture_id, c.quantity,
                       f.name, f.price_cents, f.stock_qty,
                       fl.label AS floor_label
                FROM cart_items c
                JOIN furniture_items f ON f.id = c.furniture_id AND f.is_active = TRUE
                JOIN floors fl ON fl.id = f.floor_id
                WHERE c.user_id = %s
                FOR UPDATE OF f
                """,
                (user_id,),
            )
            cart_rows = cur.fetchall()
            if not cart_rows:
                raise ValueError("Your cart is empty.")

            subtotal_cents = 0
            for r in cart_rows:
                if r["stock_qty"] < r["quantity"]:
                    raise ValueError(f"Insufficient stock for {r['name']} (only {r['stock_qty']} left).")
                subtotal_cents += r["price_cents"] * r["quantity"]

            shipping_cents = 0
            total_cents = subtotal_cents + shipping_cents

            today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d")
            order_number = f"ORD-{today}-{secrets.token_hex(3).upper()}"
            shipping_snap = serialize_address(addr)
            payment_snap = serialize_card(card)

            cur.execute(
                """
                INSERT INTO orders (
                    order_number, user_id, address_id, payment_method_id,
                    shipping_snapshot, payment_snapshot,
                    subtotal_cents, shipping_cents, total_cents, status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'paid')
                RETURNING *
                """,
                (
                    order_number,
                    user_id,
                    addr["id"],
                    card["id"],
                    Jsonb(shipping_snap),
                    Jsonb(payment_snap),
                    subtotal_cents,
                    shipping_cents,
                    total_cents,
                ),
            )
            order = cur.fetchone()

            order_lines = []
            for r in cart_rows:
                line_cents = r["price_cents"] * r["quantity"]
                cur.execute(
                    """
                    INSERT INTO order_items (
                        order_id, furniture_id, floor_label_snapshot, item_name_snapshot,
                        unit_price_cents, quantity, line_total_cents
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        order["id"],
                        r["furniture_id"],
                        r["floor_label"],
                        r["name"],
                        r["price_cents"],
                        r["quantity"],
                        line_cents,
                    ),
                )
                cur.execute(
                    "UPDATE furniture_items SET stock_qty = stock_qty - %s, updated_at = NOW() WHERE id = %s",
                    (r["quantity"], r["furniture_id"]),
                )
                order_lines.append({
                    "furnitureId": r["furniture_id"],
                    "floorLabel": r["floor_label"],
                    "name": r["name"],
                    "unitPrice": round(r["price_cents"] / 100.0, 2),
                    "quantity": r["quantity"],
                    "lineTotal": round(line_cents / 100.0, 2),
                })

            provider_ref = f"pay_{secrets.token_hex(10)}"
            cur.execute(
                """
                INSERT INTO payment_transactions (
                    order_id, user_id, amount_cents, currency, card_brand, card_last4, provider_ref, status
                )
                VALUES (%s, %s, %s, 'USD', %s, %s, %s, 'succeeded')
                """,
                (
                    order["id"],
                    user_id,
                    total_cents,
                    card["card_brand"],
                    card["last4"].strip(),
                    provider_ref,
                ),
            )

            # Clear cart atomically
            cur.execute("DELETE FROM cart_items WHERE user_id = %s", (user_id,))
        conn.commit()

    return {
        "id": order["id"],
        "orderNumber": order["order_number"],
        "status": order["status"],
        "subtotal": round(order["subtotal_cents"] / 100.0, 2),
        "shipping": round(order["shipping_cents"] / 100.0, 2),
        "total": round(order["total_cents"] / 100.0, 2),
        "shippingAddress": shipping_snap,
        "paymentMethod": payment_snap,
        "paymentRef": provider_ref,
        "items": order_lines,
        "createdAt": iso_or_none(order["created_at"]),
    }


def list_user_orders(user_id: int) -> list:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM orders WHERE user_id = %s ORDER BY created_at DESC",
                (user_id,),
            )
            orders = cur.fetchall()
            if not orders:
                return []
            order_ids = [o["id"] for o in orders]
            cur.execute(
                "SELECT * FROM order_items WHERE order_id = ANY(%s) ORDER BY id ASC",
                (order_ids,),
            )
            lines = cur.fetchall()

    lines_by_order = {}
    for ln in lines:
        lines_by_order.setdefault(ln["order_id"], []).append({
            "furnitureId": ln["furniture_id"],
            "floorLabel": ln["floor_label_snapshot"],
            "name": ln["item_name_snapshot"],
            "unitPrice": round(ln["unit_price_cents"] / 100.0, 2),
            "quantity": ln["quantity"],
            "lineTotal": round(ln["line_total_cents"] / 100.0, 2),
        })

    return [
        {
            "id": o["id"],
            "orderNumber": o["order_number"],
            "status": o["status"],
            "subtotal": round(o["subtotal_cents"] / 100.0, 2),
            "shipping": round(o["shipping_cents"] / 100.0, 2),
            "total": round(o["total_cents"] / 100.0, 2),
            "shippingAddress": o["shipping_snapshot"],
            "paymentMethod": o["payment_snapshot"],
            "items": lines_by_order.get(o["id"], []),
            "createdAt": iso_or_none(o["created_at"]),
        }
        for o in orders
    ]


# -----------------------------------------------------------------------------
# ADMIN ANALYTICS, SALES, ORDERS & CUSTOMER HISTORY
# -----------------------------------------------------------------------------
def admin_sales_overview() -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    COUNT(*) FILTER (WHERE status <> 'cancelled') AS order_count,
                    COALESCE(SUM(total_cents) FILTER (WHERE status <> 'cancelled'), 0) AS revenue_cents
                FROM orders
                """
            )
            kpi = cur.fetchone()

            cur.execute(
                """
                SELECT COALESCE(SUM(oi.quantity), 0) AS units_sold
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                WHERE o.status <> 'cancelled'
                """
            )
            units = cur.fetchone()["units_sold"]

            cur.execute("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'")
            customers_count = cur.fetchone()["cnt"]

            # Top-selling furniture items
            cur.execute(
                """
                SELECT
                    oi.item_name_snapshot AS name,
                    oi.floor_label_snapshot AS floor_label,
                    SUM(oi.quantity) AS units_sold,
                    SUM(oi.line_total_cents) AS revenue_cents
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                WHERE o.status <> 'cancelled'
                GROUP BY oi.item_name_snapshot, oi.floor_label_snapshot
                ORDER BY revenue_cents DESC, units_sold DESC
                LIMIT 20
                """
            )
            top_items = [
                {
                    "name": r["name"],
                    "floorLabel": r["floor_label"],
                    "unitsSold": int(r["units_sold"]),
                    "revenue": round(int(r["revenue_cents"]) / 100.0, 2),
                }
                for r in cur.fetchall()
            ]

    return {
        "totalRevenue": round(int(kpi["revenue_cents"]) / 100.0, 2),
        "totalOrders": int(kpi["order_count"]),
        "totalUnitsSold": int(units),
        "totalCustomers": int(customers_count),
        "topItems": top_items,
    }


def admin_list_orders(status_filter: str = "") -> list:
    with get_conn() as conn:
        with conn.cursor() as cur:
            if status_filter and status_filter != "all":
                cur.execute(
                    """
                    SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
                    FROM orders o
                    JOIN users u ON u.id = o.user_id
                    WHERE o.status = %s
                    ORDER BY o.created_at DESC
                    """,
                    (status_filter,),
                )
            else:
                cur.execute(
                    """
                    SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
                    FROM orders o
                    JOIN users u ON u.id = o.user_id
                    ORDER BY o.created_at DESC
                    """
                )
            orders = cur.fetchall()
            if not orders:
                return []

            order_ids = [o["id"] for o in orders]
            cur.execute(
                "SELECT * FROM order_items WHERE order_id = ANY(%s) ORDER BY id ASC",
                (order_ids,),
            )
            lines = cur.fetchall()

    lines_by_order = {}
    for ln in lines:
        lines_by_order.setdefault(ln["order_id"], []).append({
            "furnitureId": ln["furniture_id"],
            "floorLabel": ln["floor_label_snapshot"],
            "name": ln["item_name_snapshot"],
            "unitPrice": round(ln["unit_price_cents"] / 100.0, 2),
            "quantity": ln["quantity"],
            "lineTotal": round(ln["line_total_cents"] / 100.0, 2),
        })

    return [
        {
            "id": o["id"],
            "orderNumber": o["order_number"],
            "customerId": o["user_id"],
            "customerName": o["customer_name"],
            "customerEmail": o["customer_email"],
            "status": o["status"],
            "total": round(o["total_cents"] / 100.0, 2),
            "shippingAddress": o["shipping_snapshot"],
            "paymentMethod": o["payment_snapshot"],
            "items": lines_by_order.get(o["id"], []),
            "createdAt": iso_or_none(o["created_at"]),
        }
        for o in orders
    ]


def admin_update_order_status(order_id: int, new_status: str) -> dict:
    valid = ("pending", "paid", "processing", "shipped", "delivered", "cancelled")
    if new_status not in valid:
        raise ValueError("Invalid order status.")
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE orders SET status = %s, updated_at = NOW()
                WHERE id = %s
                RETURNING id, order_number, status, updated_at
                """,
                (new_status, order_id),
            )
            row = cur.fetchone()
            if not row:
                raise ValueError("Order not found.")
        conn.commit()
    return {
        "id": row["id"],
        "orderNumber": row["order_number"],
        "status": row["status"],
        "updatedAt": iso_or_none(row["updated_at"]),
    }


def admin_list_customers() -> list:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    u.id, u.full_name, u.email, u.phone, u.created_at, u.last_login_at,
                    COUNT(DISTINCT o.id) FILTER (WHERE o.status <> 'cancelled') AS order_count,
                    COALESCE(SUM(o.total_cents) FILTER (WHERE o.status <> 'cancelled'), 0) AS total_spent_cents
                FROM users u
                LEFT JOIN orders o ON o.user_id = u.id
                WHERE u.role = 'customer'
                GROUP BY u.id
                ORDER BY total_spent_cents DESC, u.created_at DESC
                """
            )
            rows = cur.fetchall()
    return [
        {
            "id": r["id"],
            "fullName": r["full_name"],
            "email": r["email"],
            "phone": r["phone"],
            "createdAt": iso_or_none(r["created_at"]),
            "lastLoginAt": iso_or_none(r["last_login_at"]),
            "orderCount": int(r["order_count"]),
            "totalSpent": round(int(r["total_spent_cents"]) / 100.0, 2),
        }
        for r in rows
    ]


def admin_customer_detail(customer_id: int):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, full_name, email, phone, role, created_at, last_login_at FROM users WHERE id = %s",
                (customer_id,),
            )
            user = cur.fetchone()
    if not user:
        return None
    return {
        "customer": serialize_user(user),
        "addresses": list_addresses(customer_id),
        "cards": list_cards(customer_id),
        "cart": get_user_cart(customer_id),
        "orders": list_user_orders(customer_id),
    }


def admin_list_admins() -> list:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, full_name, email, phone, role, created_at, last_login_at
                FROM users WHERE role = 'admin'
                ORDER BY id ASC
                """
            )
            rows = cur.fetchall()
    return [serialize_user(r) for r in rows]


# -----------------------------------------------------------------------------
# LIGHTWEIGHT FURNITURE DIRECTORY (CATALOG.HTML — LOW-BANDWIDTH & ACCESSIBLE)
# -----------------------------------------------------------------------------
def list_catalog_furniture(
    q: str = "",
    building_id: str = "",
    purpose: str = "",
    sort: str = "featured",
    page: int = 1,
    per_page: int = 12,
) -> dict:
    q_clean = (q or "").strip()
    bid_clean = (building_id or "").strip()
    purpose_clean = (purpose or "").strip()
    page = max(1, int(page or 1))
    per_page = max(1, min(48, int(per_page or 12)))
    offset = (page - 1) * per_page

    order_map = {
        "featured": "b.display_order ASC, fl.display_order ASC, f.frame_number ASC, f.id ASC",
        "price_asc": "f.price_cents ASC, f.name ASC",
        "price_desc": "f.price_cents DESC, f.name ASC",
        "name_asc": "LOWER(f.name) ASC",
    }
    order_sql = order_map.get(sort, order_map["featured"])

    where = ["f.is_active = TRUE", "COALESCE(b.is_published, TRUE) = TRUE"]
    params = []

    if q_clean:
        like = f"%{q_clean}%"
        where.append(
            "(f.name ILIKE %s OR f.material ILIKE %s OR f.description ILIKE %s OR b.name ILIKE %s OR fl.label ILIKE %s)"
        )
        params.extend([like, like, like, like, like])
    if bid_clean and bid_clean != "all":
        where.append("fl.building_id = %s")
        params.append(bid_clean)
    if purpose_clean and purpose_clean != "all":
        where.append("LOWER(COALESCE(b.purpose, '')) = LOWER(%s)")
        params.append(purpose_clean)

    where_sql = " AND ".join(where)

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT COUNT(*) AS cnt
                FROM furniture_items f
                JOIN floors fl ON fl.id = f.floor_id
                LEFT JOIN buildings b ON b.id = fl.building_id
                WHERE {where_sql}
                """,
                tuple(params),
            )
            total = int(cur.fetchone()["cnt"] or 0)

            cur.execute(
                f"""
                SELECT
                    f.id, f.floor_id, f.frame_number, f.name, f.price_cents,
                    f.material, f.dimensions, f.description, f.stock_qty,
                    fl.label AS floor_label, fl.room_dir, fl.mobile_room_dir,
                    b.id AS building_id, b.name AS building_name, b.purpose AS building_purpose,
                    (
                        SELECT fm.file_path
                        FROM floor_media fm
                        WHERE fm.floor_id = f.floor_id AND fm.media_type = 'thumb'
                        ORDER BY ABS(fm.sort_order - f.frame_number) ASC, fm.sort_order ASC
                        LIMIT 1
                    ) AS thumb_path
                FROM furniture_items f
                JOIN floors fl ON fl.id = f.floor_id
                LEFT JOIN buildings b ON b.id = fl.building_id
                WHERE {where_sql}
                ORDER BY {order_sql}
                LIMIT %s OFFSET %s
                """,
                tuple(params + [per_page, offset]),
            )
            rows = cur.fetchall()

            cur.execute(
                """
                SELECT id, name, purpose
                FROM buildings
                WHERE is_published = TRUE
                ORDER BY display_order ASC, id ASC
                """
            )
            buildings_list = [
                {"id": r["id"], "name": r["name"], "purpose": r["purpose"] or ""}
                for r in cur.fetchall()
            ]

    items = []
    for r in rows:
        items.append(
            {
                "id": r["id"],
                "floorId": r["floor_id"],
                "floorLabel": r["floor_label"],
                "frameNumber": int(r["frame_number"]),
                "buildingId": r["building_id"] or "",
                "buildingName": r["building_name"] or "Atelier",
                "buildingPurpose": r["building_purpose"] or "",
                "name": r["name"],
                "price": round(r["price_cents"] / 100.0, 2),
                "material": r["material"] or "",
                "dimensions": r["dimensions"] or "",
                "description": r["description"] or "",
                "stockQty": int(r["stock_qty"]),
                "thumb": r["thumb_path"] or "",
            }
        )

    total_pages = max(1, (total + per_page - 1) // per_page)
    return {
        "items": items,
        "total": total,
        "page": page,
        "perPage": per_page,
        "totalPages": total_pages,
        "buildings": buildings_list,
    }


# -----------------------------------------------------------------------------
# SDG 9.c COMMUNITY & ACCESSIBILITY FEEDBACK PORTAL (FULL CRUD)
# -----------------------------------------------------------------------------
VALID_FEEDBACK_CATEGORIES = ("accessibility", "low_bandwidth", "furniture_inquiry", "general")
VALID_FEEDBACK_STATUSES = ("open", "in_review", "resolved")


def _serialize_feedback(row: dict, include_email: bool = False) -> dict:
    out = {
        "id": int(row["id"]),
        "trackingCode": row["tracking_code"],
        "userId": int(row["user_id"]) if row.get("user_id") is not None else None,
        "category": row["category"],
        "reporterName": row["reporter_name"],
        "pageUrl": row.get("page_url") or "",
        "subject": row["subject"],
        "message": row["message"],
        "status": row["status"],
        "adminResponse": row.get("admin_response") or "",
        "createdAt": row["created_at"].isoformat() if row.get("created_at") else None,
        "updatedAt": row["updated_at"].isoformat() if row.get("updated_at") else None,
    }
    if include_email:
        out["reporterEmail"] = row["reporter_email"]
    return out


def ensure_sample_feedback():
    """Seed two realistic SDG 9.c sample reports once (never re-seeded if deleted)."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT value FROM app_settings WHERE key = 'feedback_seed_completed'")
            if cur.fetchone():
                return
            cur.execute("SELECT COUNT(*) AS cnt FROM community_feedback")
            if int(cur.fetchone()["cnt"] or 0) == 0:
                samples = [
                    (
                        "AT-9001",
                        "accessibility",
                        "Nurul Aina",
                        "aina.oku@example.org",
                        "/floor.html",
                        "Keyboard focus & reduced-motion support on walkthrough",
                        "Thank you for adding keyboard arrow scrolling and reduced-motion crossfades. A persistent high-contrast toggle would also help low-vision shoppers.",
                        "resolved",
                        "Implemented! You can now activate High-Contrast, larger text (A+), and Lite Mode from the Accessibility toolbar on every page.",
                    ),
                    (
                        "AT-9002",
                        "low_bandwidth",
                        "Hafiz Rahman",
                        "hafiz.rural@example.my",
                        "/catalog.html",
                        "Text-first catalog option for rural 3G connections",
                        "When browsing on a slow mobile connection outside town, a lightweight searchable furniture directory without loading full-viewport shaders saves a lot of data.",
                        "resolved",
                        "Our Lightweight Furniture Directory (/catalog.html) now serves compressed 14 KB WebP thumbnails and paginated text specs alongside Lite Mode.",
                    ),
                ]
                for s in samples:
                    cur.execute(
                        """
                        INSERT INTO community_feedback (
                            tracking_code, category, reporter_name, reporter_email,
                            page_url, subject, message, status, admin_response
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                        ON CONFLICT (tracking_code) DO NOTHING
                        """,
                        s,
                    )
            cur.execute(
                """
                INSERT INTO app_settings (key, value, updated_at)
                VALUES ('feedback_seed_completed', 'true', NOW())
                ON CONFLICT (key) DO UPDATE SET value = 'true', updated_at = NOW()
                """
            )
        conn.commit()


def create_feedback_report(payload: dict, user_id=None) -> dict:
    name = (payload.get("reporterName") or "").strip()
    email = (payload.get("reporterEmail") or "").strip().lower()
    category = (payload.get("category") or "accessibility").strip().lower()
    page_url = (payload.get("pageUrl") or "").strip()[:200]
    subject = (payload.get("subject") or "").strip()
    message = (payload.get("message") or "").strip()

    if len(name) < 2 or len(name) > 120:
        raise ValueError("Please enter your name (2–120 characters).")
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        raise ValueError("Please enter a valid email address.")
    if category not in VALID_FEEDBACK_CATEGORIES:
        raise ValueError("Please choose a valid feedback category.")
    if len(subject) < 3 or len(subject) > 160:
        raise ValueError("Please enter a subject (3–160 characters).")
    if len(message) < 10 or len(message) > 2000:
        raise ValueError("Please enter a message (10–2000 characters).")

    tracking_code = f"AT-{secrets.token_hex(2).upper()}"
    with get_conn() as conn:
        with conn.cursor() as cur:
            # Ensure tracking code uniqueness
            for _ in range(5):
                cur.execute("SELECT 1 FROM community_feedback WHERE tracking_code = %s", (tracking_code,))
                if not cur.fetchone():
                    break
                tracking_code = f"AT-{secrets.token_hex(3).upper()}"

            cur.execute(
                """
                INSERT INTO community_feedback (
                    tracking_code, user_id, category, reporter_name, reporter_email,
                    page_url, subject, message, status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'open')
                RETURNING *
                """,
                (tracking_code, user_id, category, name, email, page_url, subject, message),
            )
            row = cur.fetchone()
        conn.commit()
    return _serialize_feedback(row, include_email=False)


def list_public_feedback(tracking_code: str = "", category: str = "") -> list:
    ensure_sample_feedback()
    code = (tracking_code or "").strip().upper()
    cat = (category or "").strip().lower()

    with get_conn() as conn:
        with conn.cursor() as cur:
            if code:
                cur.execute(
                    "SELECT * FROM community_feedback WHERE UPPER(tracking_code) = %s ORDER BY created_at DESC",
                    (code,),
                )
            elif cat and cat in VALID_FEEDBACK_CATEGORIES:
                cur.execute(
                    "SELECT * FROM community_feedback WHERE category = %s ORDER BY created_at DESC LIMIT 30",
                    (cat,),
                )
            else:
                cur.execute("SELECT * FROM community_feedback ORDER BY created_at DESC LIMIT 30")
            rows = cur.fetchall()
    return [_serialize_feedback(r, include_email=False) for r in rows]


def admin_list_feedback(status: str = "") -> list:
    ensure_sample_feedback()
    st = (status or "").strip().lower()
    with get_conn() as conn:
        with conn.cursor() as cur:
            if st and st in VALID_FEEDBACK_STATUSES:
                cur.execute(
                    "SELECT * FROM community_feedback WHERE status = %s ORDER BY created_at DESC",
                    (st,),
                )
            else:
                cur.execute("SELECT * FROM community_feedback ORDER BY created_at DESC")
            rows = cur.fetchall()
    return [_serialize_feedback(r, include_email=True) for r in rows]


def admin_update_feedback(feedback_id: int, status: str, admin_response: str = ""):
    st = (status or "").strip().lower()
    if st not in VALID_FEEDBACK_STATUSES:
        raise ValueError(f"Invalid status. Choose one of: {', '.join(VALID_FEEDBACK_STATUSES)}.")
    resp_text = (admin_response or "").strip()[:2000]
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE community_feedback
                SET status = %s, admin_response = %s, updated_at = NOW()
                WHERE id = %s
                RETURNING *
                """,
                (st, resp_text, int(feedback_id)),
            )
            row = cur.fetchone()
        conn.commit()
    return _serialize_feedback(row, include_email=True) if row else None


def admin_delete_feedback(feedback_id: int) -> bool:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM community_feedback WHERE id = %s RETURNING id", (int(feedback_id),))
            deleted = cur.fetchone() is not None
        conn.commit()
    return deleted
