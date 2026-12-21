#!/usr/bin/env python3
"""Unsplash Multi-Building Architectural Catalog Importer.

Fetches 6 unique, building-name-matched landscape interior photos per floor
(at least 3 floors per building) via the Unsplash API, optimizes every floor
into 2K desktop + 1440px mobile WebP + building thumbnails using
scripts/generate_frames.py, and inserts buildings, floors, and purpose-matched
furniture products into PostgreSQL 18.

Rate-limit friendly for Unsplash Demo (50 req/hr):
  - Each search query fetches per_page=30 unique landscape photos (1 API call),
    enough for up to 5 floors of 6 unique images.
  - Downloading images from images.unsplash.com does not consume API requests.
  - Tracks used photo IDs globally so NO photo is ever repeated across floors
    or buildings.

Usage (run in your terminal with internet access):
  export UNSPLASH_ACCESS_KEY="your_access_key"
  .venv/bin/python scripts/import_unsplash_buildings.py --count 8 --min-floors 3

  # Clear all unsplash-* buildings & folders cleanly:
  .venv/bin/python scripts/import_unsplash_buildings.py --clear
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
import random
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from psycopg.types.json import Jsonb
import db
from scripts.seed_catalog import FINISH_VARIANTS, HOTSPOT_SLOTS, PURPOSE_CATALOG

GENERATOR_SCRIPT = os.path.join(ROOT_DIR, "scripts", "generate_frames.py")
USED_IDS_FILE = os.path.join(ROOT_DIR, "data", "unsplash_used_ids.json")
APP_UTM_SOURCE = "interactive_architectural_furniture_store"

# 10 curated architectural buildings, each with targeted Unsplash search queries
# directly related to the building's name & purpose (3 to 4 floors × 6 unique photos)
BUILDING_BLUEPRINTS = [
    {
        "id": "unsplash-b01",
        "slug": "amalfi_terrace",
        "name": "Amalfi Terrace Villa",
        "purpose": "Outdoor",
        "facadeStyle": "terracotta_plaster",
        "floors": 3,
        "description": "Sun-drenched Mediterranean stone terraces, teak loungers, and pergola dining courtyards.",
        "queries": ["luxury mediterranean patio terrace", "modern villa infinity pool lounger", "outdoor garden pergola dining"],
    },
    {
        "id": "unsplash-b02",
        "slug": "belvedere_hotel",
        "name": "Belvedere Hotel Lounge",
        "purpose": "Hospitality",
        "facadeStyle": "travertine_brass",
        "floors": 4,
        "description": "Boutique hotel atriums, sculptural lobby seating, and intimate cocktail salons.",
        "queries": ["luxury boutique hotel lobby interior", "modern hotel lounge bar interior", "luxury hotel suite interior"],
    },
    {
        "id": "unsplash-b03",
        "slug": "vespera_residence",
        "name": "Vespera Urban Residence",
        "purpose": "Residence",
        "facadeStyle": "concrete_timber",
        "floors": 4,
        "description": "Cohesive multi-level architectural apartments blending warm concrete, oak, and daylight.",
        "queries": ["modern minimalist apartment interior", "luxury penthouse living room interior", "modern architectural hallway interior"],
    },
    {
        "id": "unsplash-b04",
        "slug": "lumen_gallery",
        "name": "Lumen Lighting Gallery",
        "purpose": "Lighting & Decor",
        "facadeStyle": "charcoal_steel",
        "floors": 3,
        "description": "Sculptural chandeliers, warm architectural lamps, and minimalist ceramic & stone objects.",
        "queries": ["modern pendant lamp chandelier interior", "minimalist interior lighting lamp decor", "luxury ceramic vase minimalist interior"],
    },
    {
        "id": "unsplash-b05",
        "slug": "verona_lounge",
        "name": "Verona Lounge House",
        "purpose": "Living Room",
        "facadeStyle": "travertine_brass",
        "floors": 3,
        "description": "Editorial living salons with low modular sofas, travertine plinths, and fireside warmth.",
        "queries": ["luxury minimalist living room sofa", "modern living room fireplace interior", "contemporary lounge armchair interior"],
    },
    {
        "id": "unsplash-b06",
        "slug": "sora_bedroom",
        "name": "Sora Bedroom Pavilion",
        "purpose": "Bedroom",
        "facadeStyle": "nordic_chalk",
        "floors": 3,
        "description": "Serene Scandinavian and Japandi sleep sanctuaries in pale ash and organic linen.",
        "queries": ["scandinavian minimalist luxury bedroom", "modern wooden platform bed interior", "minimalist master bedroom linen"],
    },
    {
        "id": "unsplash-b07",
        "slug": "carrara_dining",
        "name": "Carrara Dining Gallery",
        "purpose": "Kitchen & Dining",
        "facadeStyle": "concrete_timber",
        "floors": 3,
        "description": "Monolithic stone kitchen islands, solid timber dining tables, and warm culinary studios.",
        "queries": ["luxury marble kitchen island interior", "modern minimalist dining room table", "contemporary wooden dining chairs interior"],
    },
    {
        "id": "unsplash-b08",
        "slug": "bauhaus_workspace",
        "name": "Bauhaus Design Annex",
        "purpose": "Workspace",
        "facadeStyle": "charcoal_steel",
        "floors": 3,
        "description": "Focused architectural offices, solid walnut desks, and floor-to-ceiling studio libraries.",
        "queries": ["modern minimalist home office desk", "architectural design studio workspace", "modern wooden library bookshelf interior"],
    },
    {
        "id": "unsplash-b09",
        "slug": "palma_courtyard",
        "name": "Palma Courtyard Home",
        "purpose": "Outdoor",
        "facadeStyle": "terracotta_plaster",
        "floors": 3,
        "description": "Minimalist courtyard architecture, cast concrete garden tables, and shaded verandas.",
        "queries": ["modern courtyard architecture garden", "minimalist outdoor patio lounge", "luxury backyard terrace architecture"],
    },
    {
        "id": "unsplash-b10",
        "slug": "opaline_penthouse",
        "name": "Opaline Penthouse Tower",
        "purpose": "Residence",
        "facadeStyle": "nordic_chalk",
        "floors": 4,
        "description": "Sun-washed Nordic penthouses with floor-to-ceiling glazing and serene pale timber.",
        "queries": ["nordic minimalist apartment living", "luxury modern loft interior architecture", "minimalist open plan apartment interior"],
    },
]


def load_used_ids() -> set:
    if not os.path.isfile(USED_IDS_FILE):
        return set()
    try:
        with open(USED_IDS_FILE, "r", encoding="utf-8") as f:
            return set(json.load(f))
    except Exception:
        return set()


def save_used_ids(used: set) -> None:
    os.makedirs(os.path.dirname(USED_IDS_FILE), exist_ok=True)
    with open(USED_IDS_FILE, "w", encoding="utf-8") as f:
        json.dump(sorted(used), f, indent=2)


def unsplash_search(access_key: str, query: str, page: int = 1, per_page: int = 30) -> tuple:
    params = urllib.parse.urlencode({
        "query": query,
        "orientation": "landscape",
        "content_filter": "high",
        "per_page": per_page,
        "page": page,
    })
    url = f"https://api.unsplash.com/search/photos?{params}"
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Client-ID {access_key}",
            "Accept-Version": "v1",
            "User-Agent": "ArchitecturalFurnitureStore/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        remaining = resp.headers.get("X-Ratelimit-Remaining", "?")
        data = json.loads(resp.read().decode("utf-8"))
        return data.get("results", []), remaining


def download_photo(photo: dict, dest_path: str) -> None:
    urls = photo.get("urls") or {}
    raw_url = urls.get("raw")
    if raw_url:
        sep = "&" if "?" in raw_url else "?"
        dl_url = f"{raw_url}{sep}w=2560&q=82&fm=jpg&fit=max"
    else:
        dl_url = urls.get("regular") or urls.get("full")
    if not dl_url:
        raise RuntimeError(f"Photo {photo.get('id')} has no downloadable URL")

    last_err = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(dl_url, headers={"User-Agent": "ArchitecturalFurnitureStore/1.0"})
            with urllib.request.urlopen(req, timeout=25) as resp:
                payload = resp.read()
            with open(dest_path, "wb") as f:
                f.write(payload)
            return
        except Exception as exc:
            last_err = exc
            time.sleep(0.5 * (attempt + 1))
    raise RuntimeError(f"Failed downloading {photo.get('id')}: {last_err}")


def trigger_unsplash_download(access_key: str, photo: dict) -> None:
    dl_loc = (photo.get("links") or {}).get("download_location")
    if not dl_loc:
        return
    req = urllib.request.Request(
        dl_loc,
        headers={"Authorization": f"Client-ID {access_key}", "Accept-Version": "v1"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            resp.read()
    except Exception:
        pass


def collect_unique_photos(access_key: str, queries: list, needed: int, used_ids: set) -> list:
    """Gather `needed` strictly unique landscape photos across building-themed queries."""
    picked = []
    for q in queries:
        if len(picked) >= needed:
            break
        for page in (1, 2):
            if len(picked) >= needed:
                break
            results, rem = unsplash_search(access_key, q, page=page, per_page=30)
            print(f"    [Unsplash] query='{q}' p{page} -> {len(results)} results (rate remaining: {rem})", flush=True)
            for p in results:
                pid = p.get("id")
                w = int(p.get("width") or 0)
                h = int(p.get("height") or 1)
                if not pid or pid in used_ids:
                    continue
                # Enforce crisp horizontal interior framing
                if w < 1200 or (w / max(1, h)) < 1.15:
                    continue
                used_ids.add(pid)
                picked.append(p)
                if len(picked) >= needed:
                    break
            if len(results) < 25:
                break
            time.sleep(0.15)
    return picked


def clear_unsplash_buildings() -> int:
    db.init_db()
    with db.get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM buildings WHERE id LIKE 'unsplash-%'")
            removed = cur.rowcount
            cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC")
            for idx, r in enumerate(cur.fetchall(), start=1):
                cur.execute("UPDATE buildings SET display_order = %s WHERE id = %s", (idx, r["id"]))
        conn.commit()
    db.sync_snapshot_json()

    floors_root = os.path.join(ROOT_DIR, "floors")
    if os.path.isdir(floors_root):
        for name in os.listdir(floors_root):
            if name.startswith("unsplash_"):
                shutil.rmtree(os.path.join(floors_root, name), ignore_errors=True)
    if os.path.isfile(USED_IDS_FILE):
        os.remove(USED_IDS_FILE)
    return removed


def import_buildings(access_key: str, count: int, min_floors: int, images_per_floor: int, trigger_dl: bool, dry_run: bool):
    selected = BUILDING_BLUEPRINTS[: min(count, len(BUILDING_BLUEPRINTS))]
    if dry_run:
        total_floors = sum(max(min_floors, b["floors"]) for b in selected)
        total_imgs = total_floors * images_per_floor
        print(f"[DRY RUN] Would import {len(selected)} buildings, {total_floors} floors, {total_imgs} unique Unsplash photos:")
        for b in selected:
            nf = max(min_floors, b["floors"])
            print(f"  - {b['name']} ({b['purpose']}, {b['facadeStyle']}): {nf} floors × {images_per_floor} unique photos = {nf * images_per_floor}")
        return

    if not access_key:
        raise ValueError("Missing Unsplash Access Key. Pass --access-key or set UNSPLASH_ACCESS_KEY.")

    db.init_db()
    used_ids = load_used_ids()
    rng = random.Random(2026)
    styles = list(db.VALID_TRANSITION_STYLES)
    feels = list(db.VALID_MOTION_FEELS)
    dwells = list(db.VALID_DWELL_MOTIONS)

    py_exe = sys.executable
    imported_buildings = 0
    imported_floors = 0
    imported_photos = 0
    imported_items = 0

    for b_idx, bp in enumerate(selected, start=1):
        n_floors = max(min_floors, bp["floors"])
        needed = n_floors * images_per_floor
        print(f"\n[{b_idx}/{len(selected)}] {bp['name']} ({bp['purpose']}) — fetching {needed} unique photos for {n_floors} floors...", flush=True)

        photos = collect_unique_photos(access_key, bp["queries"], needed, used_ids)
        if len(photos) < needed:
            print(f"  [warn] Only found {len(photos)}/{needed} unique photos; adjusting floor count.", flush=True)
            n_floors = len(photos) // images_per_floor
            if n_floors == 0:
                print(f"  [skip] Not enough unique photos for {bp['name']}.", flush=True)
                continue

        p_data = PURPOSE_CATALOG.get(bp["purpose"], PURPOSE_CATALOG["Residence"])
        floor_records = []

        for fl_num in range(1, n_floors + 1):
            batch = photos[(fl_num - 1) * images_per_floor : fl_num * images_per_floor]
            fl_slug = f"unsplash_{bp['slug']}_f{fl_num}"
            fl_root = os.path.join(ROOT_DIR, "floors", fl_slug)
            src_dir = os.path.join(fl_root, "source")
            if os.path.isdir(fl_root):
                shutil.rmtree(fl_root, ignore_errors=True)
            os.makedirs(src_dir, exist_ok=True)

            # Download all 6 unique photos for this floor concurrently
            dl_jobs = []
            credits = []
            for img_i, photo in enumerate(batch, start=1):
                dst = os.path.join(src_dir, f"{img_i:02d}_{photo['id']}.jpg")
                dl_jobs.append((photo, dst))
                user = photo.get("user") or {}
                credits.append({
                    "roomIndex": img_i,
                    "photoId": photo["id"],
                    "photographer": user.get("name", "Unsplash Photographer"),
                    "username": user.get("username", ""),
                    "profileUrl": f"https://unsplash.com/@{user.get('username', '')}?utm_source={APP_UTM_SOURCE}&utm_medium=referral",
                    "photoUrl": f"{(photo.get('links') or {}).get('html', 'https://unsplash.com')}?utm_source={APP_UTM_SOURCE}&utm_medium=referral",
                })

            print(f"    Floor {fl_num:02d}/{n_floors:02d}: downloading {len(dl_jobs)} unique 2K photos in parallel...", flush=True)
            def _fetch_one(pair):
                ph, dest = pair
                download_photo(ph, dest)
                if trigger_dl:
                    trigger_unsplash_download(access_key, ph)
                return dest

            with ThreadPoolExecutor(max_workers=6) as pool:
                src_paths = list(pool.map(_fetch_one, dl_jobs))
            imported_photos += len(src_paths)

            with open(os.path.join(fl_root, "credits.json"), "w", encoding="utf-8") as cf:
                json.dump(credits, cf, indent=2, ensure_ascii=False)

            # Optimize all 6 unique photos into 2K desktop + 1440px mobile WebP + thumbs
            print(f"    Optimizing Floor {fl_num:02d}/{n_floors:02d} ({len(src_paths)} unique rooms -> 2K + mobile WebP)...", flush=True)
            proc = subprocess.run(
                [py_exe, GENERATOR_SCRIPT, "--mode", "photos", "--out", fl_root, *src_paths],
                capture_output=True, text=True, check=True,
            )
            result_lines = [ln for ln in proc.stdout.splitlines() if ln.startswith("RESULT ")]
            if not result_lines:
                raise RuntimeError(f"generate_frames.py returned no RESULT for {fl_slug}")
            gen = json.loads(result_lines[-1][len("RESULT "):])

            theme = p_data["floor_themes"][(fl_num - 1 + b_idx) % len(p_data["floor_themes"])]
            t_style = styles[(b_idx * 2 + fl_num) % len(styles)]
            t_cfg = {
                "intensity": "cinematic",
                "motionFeel": feels[(b_idx + fl_num) % len(feels)],
                "dwellMotion": dwells[(b_idx + fl_num) % len(dwells)],
                "velocityReactive": True,
            }

            # Assign 4 purpose-matched distinct products spread across the 6 unique rooms
            chosen_items = rng.sample(p_data["items"], k=min(4, len(p_data["items"])))
            chosen_slots = rng.sample(HOTSPOT_SLOTS, k=len(chosen_items))
            room_stops = [1, 2, 4, 5]

            hotspots = []
            for it_i, (base_item, (px, py)) in enumerate(zip(chosen_items, chosen_slots), start=1):
                item_name, base_price, mat, dims, item_desc = base_item
                edition = FINISH_VARIANTS[(b_idx + fl_num + it_i) % len(FINISH_VARIANTS)]
                final_price = int(round((base_price * (0.92 + ((b_idx * 7 + fl_num * 5 + it_i) % 18) / 100.0)) / 10.0) * 10)
                hotspots.append({
                    "id": f"uns-{bp['slug']}-f{fl_num}-i{it_i}",
                    "frame": room_stops[(it_i - 1) % len(room_stops)],
                    "x": px,
                    "y": py,
                    "name": f"{item_name} — {edition}",
                    "price": final_price,
                    "material": mat,
                    "dimensions": dims,
                    "description": item_desc,
                })

            floor_records.append({
                "id": f"{bp['id']}-f{fl_num:02d}",
                "label": f"Floor {fl_num:02d} · {theme}",
                "roomDir": f"floors/{fl_slug}/rooms",
                "mobileRoomDir": f"floors/{fl_slug}/rooms_mobile",
                "rooms": gen["rooms"],
                "thumbs": [f"floors/{fl_slug}/thumbs/{t}" for t in gen.get("thumbFiles", [])],
                "style": t_style,
                "config": t_cfg,
                "hotspots": hotspots,
            })

        # Persist this building + all its floors atomically into PostgreSQL
        with db.get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM buildings WHERE id = %s", (bp["id"],))
                cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM buildings")
                next_b_ord = cur.fetchone()["mx"] + 1
                cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM floors")
                next_f_ord = cur.fetchone()["mx"]

                cur.execute(
                    """
                    INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
                    VALUES (%s, %s, %s, %s, %s, %s, TRUE)
                    """,
                    (bp["id"], bp["name"], bp["purpose"], bp["description"], bp["facadeStyle"], next_b_ord),
                )

                for fl in floor_records:
                    next_f_ord += 1
                    imported_floors += 1
                    cur.execute(
                        """
                        INSERT INTO floors (
                            id, building_id, label, display_order, mode, room_dir, mobile_room_dir,
                            frame_count, transition_style, transition_config, managed
                        )
                        VALUES (%s, %s, %s, %s, 'photos', %s, %s, %s, %s, %s, TRUE)
                        """,
                        (
                            fl["id"], bp["id"], fl["label"], next_f_ord,
                            fl["roomDir"], fl["mobileRoomDir"], len(fl["rooms"]),
                            fl["style"], Jsonb(db.sanitize_transition_config(fl["config"])),
                        ),
                    )
                    for r_idx, room in enumerate(fl["rooms"], start=1):
                        focal = room.get("focal") or [0.5, 0.5]
                        cur.execute(
                            """
                            INSERT INTO floor_media (floor_id, media_type, sort_order, file_path, focal_x, focal_y)
                            VALUES (%s, 'room', %s, %s, %s, %s)
                            """,
                            (fl["id"], r_idx, room["filename"], float(focal[0]), float(focal[1])),
                        )
                    for t_idx, thumb in enumerate(fl["thumbs"], start=1):
                        cur.execute(
                            """
                            INSERT INTO floor_media (floor_id, media_type, sort_order, file_path)
                            VALUES (%s, 'thumb', %s, %s)
                            """,
                            (fl["id"], t_idx, thumb),
                        )
                    for h in fl["hotspots"]:
                        imported_items += 1
                        cur.execute(
                            """
                            INSERT INTO furniture_items (
                                id, floor_id, frame_number, pos_x, pos_y, name, price_cents,
                                material, dimensions, description, stock_qty, is_active
                            )
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 18, TRUE)
                            """,
                            (
                                h["id"], fl["id"], h["frame"], h["x"], h["y"], h["name"],
                                int(h["price"] * 100), h["material"], h["dimensions"], h["description"],
                            ),
                        )
            conn.commit()

        imported_buildings += 1
        save_used_ids(used_ids)
        db.sync_snapshot_json()
        print(f"  ✓ Saved {bp['name']} ({len(floor_records)} floors, {len(floor_records)*images_per_floor} unique photos) to PostgreSQL!", flush=True)

    print(
        f"\nDONE! Imported {imported_buildings} buildings, {imported_floors} floors, "
        f"{imported_photos} unique 2K+mobile Unsplash photos, and {imported_items} products!"
    )


def main():
    parser = argparse.ArgumentParser(description="Import unique multi-floor architectural buildings from Unsplash.")
    parser.add_argument("--access-key", default=os.environ.get("UNSPLASH_ACCESS_KEY", ""), help="Unsplash Access Key (or env UNSPLASH_ACCESS_KEY)")
    parser.add_argument("--count", type=int, default=8, help="Number of buildings to import (1..10, default: 8)")
    parser.add_argument("--min-floors", type=int, default=3, help="Minimum floors per building (default: 3)")
    parser.add_argument("--images-per-floor", type=int, default=6, help="Unique images per floor (default: 6)")
    parser.add_argument("--trigger-download", action="store_true", help="Ping Unsplash download_location endpoint per photo (uses 1 API req/photo)")
    parser.add_argument("--clear", action="store_true", help="Remove all unsplash-* buildings & disk folders cleanly")
    parser.add_argument("--dry-run", action="store_true", help="Preview plan without calling Unsplash API")
    args = parser.parse_args()

    try:
        if args.clear:
            removed = clear_unsplash_buildings()
            print(f"Cleared {removed} Unsplash buildings and their folders cleanly.")
        else:
            import_buildings(
                args.access_key.strip(),
                max(1, args.count),
                max(1, args.min_floors),
                max(2, min(6, args.images_per_floor)),
                args.trigger_download,
                args.dry_run,
            )
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:300]
        print(f"Unsplash API HTTP {exc.code}: {body}", file=sys.stderr)
        sys.exit(1)
    finally:
        db.close_pool()


if __name__ == "__main__":
    main()
