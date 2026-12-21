#!/usr/bin/env python3
"""PostgreSQL-backed HTTP server for the interactive building furniture store.

Runs on Python's stdlib ThreadingHTTPServer + psycopg3 (db.py) with:
- HttpOnly session cookies & role-based access control (customer / admin)
- Auth-gated persistent cart, delivery addresses, PCI-safe cards & atomic checkout
- Admin floor manager (instant photo mode & WebCodecs video mode) + Sales & Customer CRM APIs
"""

import hmac
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import traceback
import uuid
from email.parser import BytesParser
from email.policy import default as email_policy
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

import db

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
GENERATOR_SCRIPT = os.path.join(ROOT_DIR, "scripts", "generate_frames.py")
MANAGED_FLOORS_DIR = os.path.join(ROOT_DIR, "floors")

SESSION_COOKIE_NAME = "store_session"
CSRF_COOKIE_NAME = "atelier_csrf"
SESSION_MAX_AGE = db.SESSION_TTL_DAYS * 86400

JOBS_LOCK = threading.Lock()
JOBS = {}


def find_opencv_python() -> str:
    candidates = [
        os.environ.get("OPENCV_PYTHON", ""),
        os.path.join(ROOT_DIR, ".venv", "bin", "python"),
        sys.executable,
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return sys.executable


def sanitize_filename(name: str, fallback: str) -> str:
    base = os.path.basename(name or fallback)
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or fallback


def parse_multipart(content_type: str, body: bytes):
    raw_msg = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8") + body
    msg = BytesParser(policy=email_policy).parsebytes(raw_msg)
    fields = {}
    files = []
    if not msg.is_multipart():
        return fields, files

    for part in msg.iter_parts():
        cd = part.get("Content-Disposition", "")
        if not cd:
            continue
        name = part.get_param("name", header="content-disposition")
        filename = part.get_param("filename", header="content-disposition")
        payload = part.get_payload(decode=True) or b""
        if filename:
            files.append((name, filename, payload))
        elif name:
            fields[name] = payload.decode("utf-8", errors="replace").strip()
    return fields, files


def run_generation_job(
    job_id: str,
    floor_id: str,
    label: str,
    mode: str,
    input_paths: list,
    floor_root: str,
    transition_style: str = "portal_dolly",
    transition_config: dict = None,
    building_id: str = None,
):
    py_exe = find_opencv_python()
    gen_mode = "photos" if mode in ("images", "photos") else "video"
    cmd = [py_exe, GENERATOR_SCRIPT, "--mode", gen_mode, "--out", floor_root, *input_paths]

    with JOBS_LOCK:
        JOBS[job_id]["status"] = "running"
        JOBS[job_id]["message"] = "Optimizing room photos..." if gen_mode == "photos" else "Extracting video frames..."

    try:
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
        result_payload = None
        assert proc.stdout is not None
        for line in proc.stdout:
            line = line.strip()
            if line.startswith("PROGRESS "):
                parts = line.split()
                if len(parts) >= 3:
                    cur = int(parts[1])
                    tot = max(1, int(parts[2]))
                    pct = min(99, int(round((cur / tot) * 100)))
                    unit = "room" if gen_mode == "photos" else "frame"
                    with JOBS_LOCK:
                        JOBS[job_id].update({
                            "current": cur,
                            "total": tot,
                            "percent": pct,
                            "message": f"Processing {unit} {cur} / {tot}...",
                        })
            elif line.startswith("RESULT "):
                result_payload = json.loads(line[len("RESULT "):])

        stderr_out = proc.stderr.read().strip() if proc.stderr else ""
        ret = proc.wait()
        if ret != 0 or not result_payload:
            raise RuntimeError(stderr_out or f"Generator exited with code {ret}")

        rel_root = os.path.relpath(floor_root, ROOT_DIR).replace(os.sep, "/")
        thumbs = [f"{rel_root}/thumbs/{t}" for t in result_payload.get("thumbFiles", [])]

        if result_payload.get("mode") == "photos":
            new_floor = {
                "id": floor_id,
                "buildingId": building_id,
                "label": label,
                "mode": "photos",
                "roomDir": f"{rel_root}/rooms",
                "mobileRoomDir": f"{rel_root}/rooms_mobile",
                "rooms": result_payload["rooms"],
                "frameCount": result_payload["roomCount"],
                "transitionStyle": transition_style,
                "transitionConfig": transition_config or {"intensity": "cinematic"},
                "pauseFrames": [],
                "thumbs": thumbs,
                "hotspots": [],
                "managed": True,
            }
            total_units = result_payload["roomCount"]
        else:
            new_floor = {
                "id": floor_id,
                "buildingId": building_id,
                "label": label,
                "mode": "video",
                "frameDir": f"{rel_root}/frames",
                "frameCount": result_payload["frameCount"],
                "previewFrames": result_payload.get("previewFrames", [1]),
                "pauseFrames": [],
                "thumbs": thumbs,
                "hotspots": [],
                "managed": True,
            }
            if result_payload.get("videoFile"):
                new_floor["videoSrc"] = f"{rel_root}/{result_payload['videoFile']}"
            total_units = result_payload["frameCount"]

        db.create_floor_record(new_floor)

        with JOBS_LOCK:
            JOBS[job_id].update({
                "status": "done",
                "percent": 100,
                "current": total_units,
                "total": total_units,
                "message": "Floor created successfully.",
                "floor": new_floor,
            })
    except Exception as exc:
        with JOBS_LOCK:
            JOBS[job_id].update({"status": "error", "message": str(exc)})


class StoreHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webp": "image/webp",
        ".mp4": "video/mp4",
        ".svg": "image/svg+xml",
        ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def end_headers(self):
        parsed_path = urlparse(self.path).path
        # Security HTTP headers on every response (API + static)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        if parsed_path.endswith((".webp", ".jpg", ".jpeg", ".png", ".mp4")):
            self.send_header("Cache-Control", "public, max-age=86400, immutable")
        else:
            self.send_header("Cache-Control", "no-store")
        # Issue double-submit CSRF cookie automatically if visitor does not have one yet
        if not self._get_cookie(CSRF_COOKIE_NAME) and not getattr(self, "_csrf_cookie_sent", False):
            token = secrets.token_urlsafe(24)
            self._csrf_cookie_sent = True
            self.send_header("Set-Cookie", f"{CSRF_COOKIE_NAME}={token}; Path=/; SameSite=Lax; Max-Age={SESSION_MAX_AGE}")
        super().end_headers()

    # -------------------------------------------------------------------------
    # AUTH / CSRF / REQUEST HELPERS
    # -------------------------------------------------------------------------
    def _get_cookie(self, name: str) -> str:
        raw_cookie = self.headers.get("Cookie", "")
        if not raw_cookie:
            return ""
        cookie = SimpleCookie()
        try:
            cookie.load(raw_cookie)
        except Exception:
            return ""
        morsel = cookie.get(name)
        return morsel.value if morsel else ""

    def _get_session_token(self) -> str:
        return self._get_cookie(SESSION_COOKIE_NAME)

    def _verify_csrf(self) -> bool:
        cookie_tok = self._get_cookie(CSRF_COOKIE_NAME)
        header_tok = (self.headers.get("X-CSRF-Token") or "").strip()
        if not cookie_tok or not header_tok or not hmac.compare_digest(cookie_tok, header_tok):
            self._send_json(403, {"ok": False, "error": "Invalid or missing CSRF token. Please refresh and try again."})
            return False
        return True

    def _handle_internal_error(self, exc: Exception):
        print(f"[SERVER ERROR] {self.command} {self.path}: {exc}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
        self._send_json(500, {"ok": False, "error": "An internal server error occurred."})

    def _current_user(self):
        return db.get_user_by_session(self._get_session_token())

    def _require_auth(self):
        user = self._current_user()
        if not user:
            self._send_json(401, {"ok": False, "error": "Please sign up or log in to continue."})
            return None
        return user

    def _require_admin(self):
        user = self._current_user()
        if not user:
            self._send_json(401, {"ok": False, "error": "Admin authentication required."})
            return None
        if user["role"] != "admin":
            self._send_json(403, {"ok": False, "error": "Admin privileges required."})
            return None
        return user

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def _send_json(self, status: int, data: dict, extra_headers: list = None):
        payload = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        for k, v in (extra_headers or []):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(payload)

    def _session_cookie_header(self, token: str, clear: bool = False):
        if clear:
            return ("Set-Cookie", f"{SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
        return ("Set-Cookie", f"{SESSION_COOKIE_NAME}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_MAX_AGE}")

    # -------------------------------------------------------------------------
    # GET ROUTER
    # -------------------------------------------------------------------------
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        try:
            if path == "/api/health":
                self._send_json(200, {"ok": True})
                return

            if path == "/api/csrf":
                tok = self._get_cookie(CSRF_COOKIE_NAME) or secrets.token_urlsafe(24)
                extra = []
                if not self._get_cookie(CSRF_COOKIE_NAME):
                    self._csrf_cookie_sent = True
                    extra.append(("Set-Cookie", f"{CSRF_COOKIE_NAME}={tok}; Path=/; SameSite=Lax; Max-Age={SESSION_MAX_AGE}"))
                self._send_json(200, {"ok": True, "csrfToken": tok}, extra)
                return

            if path == "/api/catalog":
                qs = parse_qs(parsed.query)
                res = db.list_catalog_furniture(
                    q=(qs.get("q") or [""])[0],
                    building_id=(qs.get("building") or [""])[0],
                    purpose=(qs.get("purpose") or [""])[0],
                    sort=(qs.get("sort") or ["featured"])[0],
                    page=int((qs.get("page") or ["1"])[0]),
                    per_page=int((qs.get("perPage") or ["12"])[0]),
                )
                self._send_json(200, {"ok": True, **res})
                return

            if path == "/api/feedback":
                qs = parse_qs(parsed.query)
                code = (qs.get("code") or [""])[0]
                cat = (qs.get("category") or [""])[0]
                self._send_json(200, {"ok": True, "items": db.list_public_feedback(code, cat)})
                return

            if path == "/api/config":
                self._send_json(200, db.get_store_config())
                return

            if path == "/api/buildings":
                qs = parse_qs(parsed.query)
                include_empty = qs.get("includeEmpty", ["0"])[0] in ("1", "true")
                if include_empty:
                    u = self._current_user()
                    include_empty = bool(u and u["role"] == "admin")
                purpose = qs.get("purpose", [None])[0]
                q = qs.get("q", [None])[0]
                self._send_json(
                    200,
                    db.list_buildings_summary(include_empty=include_empty, purpose=purpose, query=q),
                )
                return

            if path.startswith("/api/buildings/"):
                bid = unquote(path[len("/api/buildings/"):].strip("/"))
                detail = db.get_building_detail(bid)
                if not detail:
                    self._send_json(404, {"ok": False, "error": "Building not found"})
                    return
                self._send_json(200, detail)
                return

            if path.startswith("/api/floors/"):
                fid = unquote(path[len("/api/floors/"):].strip("/"))
                fl = db.get_floor_detail(fid)
                if not fl:
                    self._send_json(404, {"ok": False, "error": "Floor not found"})
                    return
                self._send_json(200, {"ok": True, "floor": fl})
                return

            if path == "/api/auth/me":
                user = self._current_user()
                self._send_json(200, {"ok": True, "authenticated": bool(user), "user": user})
                return

            if path == "/api/cart":
                user = self._require_auth()
                if not user:
                    return
                self._send_json(200, {"ok": True, "cart": db.get_user_cart(user["id"])})
                return

            if path == "/api/account/addresses":
                user = self._require_auth()
                if not user:
                    return
                self._send_json(200, {"ok": True, "addresses": db.list_addresses(user["id"])})
                return

            if path == "/api/account/cards":
                user = self._require_auth()
                if not user:
                    return
                self._send_json(200, {"ok": True, "cards": db.list_cards(user["id"])})
                return

            if path == "/api/account/orders":
                user = self._require_auth()
                if not user:
                    return
                self._send_json(200, {"ok": True, "orders": db.list_user_orders(user["id"])})
                return

            if path.startswith("/api/jobs/"):
                admin = self._require_admin()
                if not admin:
                    return
                job_id = path[len("/api/jobs/"):].strip("/")
                with JOBS_LOCK:
                    job = dict(JOBS[job_id]) if job_id in JOBS else None
                if not job:
                    self._send_json(404, {"ok": False, "error": "Job not found"})
                    return
                self._send_json(200, job)
                return

            if path == "/api/admin/overview":
                if not self._require_admin():
                    return
                self._send_json(200, {"ok": True, "overview": db.admin_sales_overview()})
                return

            if path == "/api/admin/orders":
                if not self._require_admin():
                    return
                qs = parse_qs(parsed.query)
                status_filter = (qs.get("status") or ["all"])[0]
                self._send_json(200, {"ok": True, "orders": db.admin_list_orders(status_filter)})
                return

            if path == "/api/admin/customers":
                if not self._require_admin():
                    return
                self._send_json(200, {"ok": True, "customers": db.admin_list_customers()})
                return

            if path.startswith("/api/admin/customers/"):
                if not self._require_admin():
                    return
                cid = int(path[len("/api/admin/customers/"):].strip("/"))
                detail = db.admin_customer_detail(cid)
                if not detail:
                    self._send_json(404, {"ok": False, "error": "Customer not found"})
                    return
                self._send_json(200, {"ok": True, **detail})
                return

            if path == "/api/admin/admins":
                if not self._require_admin():
                    return
                self._send_json(200, {"ok": True, "admins": db.admin_list_admins()})
                return

            if path == "/api/admin/feedback":
                if not self._require_admin():
                    return
                qs = parse_qs(parsed.query)
                status_filter = (qs.get("status") or [""])[0]
                self._send_json(200, {"ok": True, "items": db.admin_list_feedback(status_filter)})
                return

            if path in ("/admin", "/admin/"):
                self.path = "/admin.html"
            elif path in ("/account", "/account/"):
                self.path = "/account.html"
            elif path in ("/catalog", "/catalog/"):
                self.path = "/catalog.html"
            elif path in ("/accessibility", "/accessibility/"):
                self.path = "/accessibility.html"
            elif path in ("/about", "/about/"):
                self.path = "/about.html"
            elif path in ("/contact", "/contact/"):
                self.path = "/contact.html"

            super().do_GET()
        except ValueError as exc:
            self._send_json(400, {"ok": False, "error": str(exc)})
        except Exception as exc:
            self._handle_internal_error(exc)

    # -------------------------------------------------------------------------
    # POST ROUTER
    # -------------------------------------------------------------------------
    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if not self._verify_csrf():
            return

        try:
            # --- Public SDG 9.c Accessibility & Community Feedback / Contact Inquiry ---
            if path == "/api/feedback":
                body = self._read_json_body()
                user = self._current_user()
                item = db.create_feedback_report(body, user_id=user["id"] if user else None)
                self._send_json(201, {"ok": True, "item": item})
                return

            # --- Auth ---
            if path == "/api/auth/register":
                body = self._read_json_body()
                user = db.register_user(
                    body.get("fullName"),
                    body.get("email"),
                    body.get("password"),
                    body.get("phone", ""),
                    role="customer",
                )
                token = db.create_session(user["id"], self.headers.get("User-Agent", ""))
                self._send_json(201, {"ok": True, "user": user}, [self._session_cookie_header(token)])
                return

            if path == "/api/auth/login":
                body = self._read_json_body()
                user = db.authenticate_user(body.get("email"), body.get("password"))
                if not user:
                    self._send_json(401, {"ok": False, "error": "Invalid email or password."})
                    return
                token = db.create_session(user["id"], self.headers.get("User-Agent", ""))
                self._send_json(200, {"ok": True, "user": user}, [self._session_cookie_header(token)])
                return

            if path == "/api/auth/logout":
                db.delete_session(self._get_session_token())
                self._send_json(200, {"ok": True}, [self._session_cookie_header("", clear=True)])
                return

            # --- Customer Cart & Account ---
            if path == "/api/cart/items":
                user = self._require_auth()
                if not user:
                    return
                body = self._read_json_body()
                cart = db.add_cart_item(user["id"], body.get("furnitureId"), body.get("quantity", 1))
                self._send_json(200, {"ok": True, "cart": cart})
                return

            if path == "/api/account/addresses":
                user = self._require_auth()
                if not user:
                    return
                body = self._read_json_body()
                addr = db.add_address(user["id"], body)
                self._send_json(201, {"ok": True, "address": addr, "addresses": db.list_addresses(user["id"])})
                return

            if path == "/api/account/cards":
                user = self._require_auth()
                if not user:
                    return
                body = self._read_json_body()
                card = db.add_card(user["id"], body)
                self._send_json(201, {"ok": True, "card": card, "cards": db.list_cards(user["id"])})
                return

            if path == "/api/checkout":
                user = self._require_auth()
                if not user:
                    return
                body = self._read_json_body()
                order = db.checkout_cart(user["id"], int(body["addressId"]), int(body["paymentMethodId"]))
                self._send_json(201, {"ok": True, "order": order})
                return

            # --- Admin Catalog & Users ---
            if path == "/api/config":
                if not self._require_admin():
                    return
                body = self._read_json_body()
                if not isinstance(body, dict) or "floors" not in body:
                    self._send_json(400, {"ok": False, "error": "Invalid config structure"})
                    return
                db.save_store_config(body)
                self._send_json(200, {"ok": True})
                return

            if path == "/api/buildings":
                if not self._require_admin():
                    return
                body = self._read_json_body()
                created = db.create_building(
                    body.get("name"),
                    body.get("purpose", ""),
                    body.get("description", ""),
                    body.get("facadeStyle", "concrete_timber"),
                    body.get("isPublished", True),
                )
                self._send_json(201, {"ok": True, "building": created})
                return

            if path == "/api/buildings/reorder":
                if not self._require_admin():
                    return
                body = self._read_json_body()
                db.reorder_buildings(body.get("buildingOrder") or [])
                self._send_json(200, {"ok": True})
                return

            if path == "/api/floors":
                if not self._require_admin():
                    return
                self._create_floor()
                return

            if path.startswith("/api/floors/") and path.endswith("/rooms"):
                if not self._require_admin():
                    return
                raw_id = path[len("/api/floors/"):-len("/rooms")].strip("/")
                self._append_floor_rooms(unquote(raw_id))
                return

            if path == "/api/admin/admins":
                if not self._require_admin():
                    return
                body = self._read_json_body()
                admin_user = db.register_user(
                    body.get("fullName"),
                    body.get("email"),
                    body.get("password"),
                    body.get("phone", ""),
                    role="admin",
                )
                self._send_json(201, {"ok": True, "admin": admin_user, "admins": db.admin_list_admins()})
                return

            self._send_json(404, {"ok": False, "error": "Not Found"})
        except KeyError as exc:
            self._send_json(400, {"ok": False, "error": f"Missing required field: {exc}"})
        except (ValueError, json.JSONDecodeError) as exc:
            self._send_json(400, {"ok": False, "error": str(exc)})
        except Exception as exc:
            self._handle_internal_error(exc)

    # -------------------------------------------------------------------------
    # PATCH ROUTER
    # -------------------------------------------------------------------------
    def do_PATCH(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if not self._verify_csrf():
            return

        try:
            if path.startswith("/api/cart/items/"):
                user = self._require_auth()
                if not user:
                    return
                fid = unquote(path[len("/api/cart/items/"):].strip("/"))
                body = self._read_json_body()
                cart = db.update_cart_item(user["id"], fid, int(body.get("quantity", 0)))
                self._send_json(200, {"ok": True, "cart": cart})
                return

            if path.startswith("/api/buildings/"):
                if not self._require_admin():
                    return
                bid = unquote(path[len("/api/buildings/"):].strip("/"))
                body = self._read_json_body()
                updated = db.update_building(bid, body)
                if not updated:
                    self._send_json(404, {"ok": False, "error": "Building not found"})
                    return
                self._send_json(200, {"ok": True, "building": updated})
                return

            if path.startswith("/api/floors/") and path.endswith("/navigation"):
                if not self._require_admin():
                    return
                raw_id = path[len("/api/floors/"):-len("/navigation")].strip("/")
                floor_id = unquote(raw_id)
                body = self._read_json_body()
                updated = db.update_floor_navigation(
                    floor_id,
                    body.get("transitionStyle", "portal_dolly"),
                    body.get("transitionConfig") or {},
                    body.get("rooms"),
                )
                if not updated:
                    self._send_json(404, {"ok": False, "error": "Floor not found"})
                    return
                self._send_json(200, {"ok": True, "floor": updated})
                return

            if path.startswith("/api/admin/orders/"):
                if not self._require_admin():
                    return
                oid = int(path[len("/api/admin/orders/"):].strip("/"))
                body = self._read_json_body()
                updated = db.admin_update_order_status(oid, body.get("status", ""))
                self._send_json(200, {"ok": True, "order": updated})
                return

            if path.startswith("/api/admin/feedback/"):
                if not self._require_admin():
                    return
                fid = int(path[len("/api/admin/feedback/"):].strip("/"))
                body = self._read_json_body()
                updated = db.admin_update_feedback(fid, body.get("status", ""), body.get("adminResponse", ""))
                if not updated:
                    self._send_json(404, {"ok": False, "error": "Feedback record not found"})
                    return
                self._send_json(200, {"ok": True, "item": updated})
                return

            self._send_json(404, {"ok": False, "error": "Not Found"})
        except (ValueError, json.JSONDecodeError) as exc:
            self._send_json(400, {"ok": False, "error": str(exc)})
        except Exception as exc:
            self._handle_internal_error(exc)

    # -------------------------------------------------------------------------
    # DELETE ROUTER
    # -------------------------------------------------------------------------
    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if not self._verify_csrf():
            return

        try:
            if path.startswith("/api/cart/items/"):
                user = self._require_auth()
                if not user:
                    return
                fid = unquote(path[len("/api/cart/items/"):].strip("/"))
                cart = db.remove_cart_item(user["id"], fid)
                self._send_json(200, {"ok": True, "cart": cart})
                return

            if path.startswith("/api/account/addresses/"):
                user = self._require_auth()
                if not user:
                    return
                aid = int(path[len("/api/account/addresses/"):].strip("/"))
                db.delete_address(user["id"], aid)
                self._send_json(200, {"ok": True, "addresses": db.list_addresses(user["id"])})
                return

            if path.startswith("/api/account/cards/"):
                user = self._require_auth()
                if not user:
                    return
                cid = int(path[len("/api/account/cards/"):].strip("/"))
                db.delete_card(user["id"], cid)
                self._send_json(200, {"ok": True, "cards": db.list_cards(user["id"])})
                return

            if path.startswith("/api/buildings/"):
                if not self._require_admin():
                    return
                bid = unquote(path[len("/api/buildings/"):].strip("/"))
                deleted = db.delete_building_record(bid)
                if not deleted:
                    self._send_json(404, {"ok": False, "error": "Building not found"})
                    return
                for fid in deleted.get("managedFloorIds") or []:
                    managed_path = os.path.join(MANAGED_FLOORS_DIR, f"floor_{fid}")
                    if os.path.isdir(managed_path):
                        shutil.rmtree(managed_path, ignore_errors=True)
                self._send_json(200, {"ok": True, "deleted": deleted})
                return

            if path.startswith("/api/floors/"):
                if not self._require_admin():
                    return
                rest = path[len("/api/floors/"):].strip("/")
                parts = rest.split("/")
                if len(parts) == 3 and parts[1] == "rooms":
                    floor_id = unquote(parts[0])
                    try:
                        room_idx = int(parts[2])
                    except ValueError:
                        self._send_json(400, {"ok": False, "error": "Invalid room index"})
                        return
                    try:
                        result = db.delete_floor_room(floor_id, room_idx)
                    except KeyError as exc:
                        self._send_json(404, {"ok": False, "error": str(exc)})
                        return
                    # Remove orphaned room/mobile/thumb files safely within floors/
                    floors_root = os.path.realpath(MANAGED_FLOORS_DIR)
                    for rel_path in result.get("removedFiles") or []:
                        abs_path = os.path.realpath(os.path.join(ROOT_DIR, rel_path))
                        if abs_path.startswith(floors_root + os.sep) and os.path.isfile(abs_path):
                            try:
                                os.remove(abs_path)
                            except OSError:
                                pass
                    self._send_json(200, {"ok": True, "floor": result["floor"]})
                    return

                floor_id = unquote(rest)
                deleted = db.delete_floor_record(floor_id)
                if not deleted:
                    self._send_json(404, {"ok": False, "error": "Floor not found"})
                    return
                if deleted["managed"]:
                    managed_path = os.path.join(MANAGED_FLOORS_DIR, f"floor_{floor_id}")
                    if os.path.isdir(managed_path):
                        shutil.rmtree(managed_path, ignore_errors=True)
                self._send_json(200, {"ok": True})
                return

            if path.startswith("/api/admin/feedback/"):
                if not self._require_admin():
                    return
                fid = int(path[len("/api/admin/feedback/"):].strip("/"))
                if not db.admin_delete_feedback(fid):
                    self._send_json(404, {"ok": False, "error": "Feedback record not found"})
                    return
                self._send_json(200, {"ok": True})
                return

            self._send_json(404, {"ok": False, "error": "Not Found"})
        except ValueError as exc:
            self._send_json(400, {"ok": False, "error": str(exc)})
        except Exception as exc:
            self._handle_internal_error(exc)

    # -------------------------------------------------------------------------
    # FLOOR CREATION UPLOAD HANDLER (ADMIN ONLY)
    # -------------------------------------------------------------------------
    def _create_floor(self):
        content_type = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in content_type:
            self._send_json(400, {"ok": False, "error": "Expected multipart/form-data"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 320 * 1024 * 1024:
            self._send_json(400, {"ok": False, "error": "Upload size invalid (max 320MB)"})
            return

        body = self.rfile.read(length)
        fields, files = parse_multipart(content_type, body)

        mode = fields.get("mode", "images")
        if mode not in ("images", "photos", "video"):
            self._send_json(400, {"ok": False, "error": "Invalid mode"})
            return
        if mode in ("images", "photos") and len(files) < 1:
            self._send_json(400, {"ok": False, "error": "Please upload at least 1 room image."})
            return
        if mode == "video" and len(files) != 1:
            self._send_json(400, {"ok": False, "error": "Please upload 1 video file."})
            return

        cfg = db.get_store_config()
        building_id = fields.get("buildingId") or (cfg["buildingOrder"][0] if cfg.get("buildingOrder") else "1")
        if building_id not in cfg.get("buildings", {}):
            building_id = cfg["buildingOrder"][0] if cfg.get("buildingOrder") else "1"
        floor_id = db.next_floor_id()
        b_floor_count = len((cfg.get("buildings", {}).get(building_id) or {}).get("floorIds") or [])
        num_display = str(b_floor_count + 1).zfill(2)
        label = fields.get("label") or f"Floor {num_display}"

        floor_root = os.path.join(MANAGED_FLOORS_DIR, f"floor_{floor_id}")
        source_dir = os.path.join(floor_root, "source")
        os.makedirs(source_dir, exist_ok=True)

        saved_paths = []
        for idx, (_, filename, payload) in enumerate(files, start=1):
            safe = sanitize_filename(filename, f"upload_{idx}.jpg")
            dest = os.path.join(source_dir, f"{idx:02d}_{safe}")
            with open(dest, "wb") as f:
                f.write(payload)
            saved_paths.append(dest)

        job_id = uuid.uuid4().hex[:12]
        with JOBS_LOCK:
            JOBS[job_id] = {
                "jobId": job_id,
                "floorId": floor_id,
                "status": "queued",
                "current": 0,
                "total": len(saved_paths),
                "percent": 0,
                "message": "Queued media optimization...",
            }

        transition_style = fields.get("transitionStyle") or "portal_dolly"
        transition_config = db.sanitize_transition_config({
            "intensity": fields.get("intensity") or "cinematic",
            "motionFeel": fields.get("motionFeel") or "architectural_flow",
            "dwellMotion": fields.get("dwellMotion") or "forward_dolly",
            "velocityReactive": fields.get("velocityReactive", "true"),
        })

        worker = threading.Thread(
            target=run_generation_job,
            args=(job_id, floor_id, label, mode, saved_paths, floor_root, transition_style, transition_config, building_id),
            daemon=True,
        )
        worker.start()
        self._send_json(202, {"ok": True, "jobId": job_id, "floorId": floor_id})

    # -------------------------------------------------------------------------
    # APPEND ROOM IMAGES TO AN EXISTING PHOTO FLOOR (ADMIN ONLY, UNLIMITED)
    # -------------------------------------------------------------------------
    def _append_floor_rooms(self, floor_id: str):
        content_type = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in content_type:
            self._send_json(400, {"ok": False, "error": "Expected multipart/form-data"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 320 * 1024 * 1024:
            self._send_json(400, {"ok": False, "error": "Upload size invalid (max 320MB)"})
            return

        fl = db.get_floor_detail(floor_id)
        if not fl:
            self._send_json(404, {"ok": False, "error": "Floor not found"})
            return
        if fl.get("mode") != "photos":
            self._send_json(400, {"ok": False, "error": "Adding images is only supported for photo-based floors."})
            return

        body = self.rfile.read(length)
        _, files = parse_multipart(content_type, body)
        if not files:
            self._send_json(400, {"ok": False, "error": "Please select at least 1 image to add."})
            return

        room_dir_rel = fl.get("roomDir") or f"floors/floor_{floor_id}/rooms"
        mob_dir_rel = fl.get("mobileRoomDir") or f"{os.path.dirname(room_dir_rel)}/rooms_mobile"
        floor_base_rel = os.path.dirname(room_dir_rel)
        thumbs_dir_rel = f"{floor_base_rel}/thumbs"

        room_dir_abs = os.path.join(ROOT_DIR, room_dir_rel)
        mob_dir_abs = os.path.join(ROOT_DIR, mob_dir_rel)
        thumbs_dir_abs = os.path.join(ROOT_DIR, thumbs_dir_rel)
        tmp_dir_abs = os.path.join(ROOT_DIR, floor_base_rel, "_tmp_append")
        os.makedirs(room_dir_abs, exist_ok=True)
        os.makedirs(mob_dir_abs, exist_ok=True)
        os.makedirs(thumbs_dir_abs, exist_ok=True)
        os.makedirs(tmp_dir_abs, exist_ok=True)

        stamp = uuid.uuid4().hex[:8]
        saved_jobs = []
        try:
            for idx, (_, filename, payload) in enumerate(files, start=1):
                safe = sanitize_filename(filename, f"add_{idx}.jpg")
                src_path = os.path.join(tmp_dir_abs, f"{stamp}_{idx:02d}_{safe}")
                with open(src_path, "wb") as f:
                    f.write(payload)
                out_name = f"room_{stamp}_{idx:02d}.webp"
                thumb_name = f"thumb_{stamp}_{idx:02d}.webp"
                saved_jobs.append((src_path, out_name, thumb_name))

            def encode_job(job):
                src_path, out_name, thumb_name = job
                specs = [
                    (os.path.join(room_dir_abs, out_name), "scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440", "86"),
                    (os.path.join(mob_dir_abs, out_name), "scale=1440:810:force_original_aspect_ratio=increase,crop=1440:810", "82"),
                    (os.path.join(thumbs_dir_abs, thumb_name), "scale=480:270:force_original_aspect_ratio=increase,crop=480:270", "80"),
                ]
                for out_p, vf, q in specs:
                    subprocess.run(
                        [
                            "ffmpeg", "-y", "-v", "error",
                            "-i", src_path,
                            "-vf", vf,
                            "-c:v", "libwebp",
                            "-quality", q,
                            "-compression_level", "4",
                            "-frames:v", "1",
                            out_p,
                        ],
                        check=True,
                    )
                return {
                    "filename": out_name,
                    "thumbRelPath": f"{thumbs_dir_rel}/{thumb_name}",
                    "focal": [0.5, 0.5],
                }

            from concurrent.futures import ThreadPoolExecutor
            with ThreadPoolExecutor(max_workers=min(4, len(saved_jobs))) as pool:
                new_entries = list(pool.map(encode_job, saved_jobs))

            updated_floor = db.append_floor_rooms(floor_id, new_entries)
            self._send_json(200, {"ok": True, "floor": updated_floor, "addedCount": len(new_entries)})
        finally:
            shutil.rmtree(tmp_dir_abs, ignore_errors=True)


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


def detect_lan_ips() -> list:
    """Return non-loopback, non-Docker IPv4 addresses bound on this host."""
    ips = []
    try:
        out = subprocess.check_output(["ip", "-4", "-o", "addr", "show"], text=True, stderr=subprocess.DEVNULL)
        for line in out.splitlines():
            parts = line.split()
            if len(parts) < 4:
                continue
            iface = parts[1]
            addr = parts[3].split("/")[0]
            if iface == "lo" or iface.startswith(("docker", "br-", "veth")) or addr.startswith("127."):
                continue
            if addr not in ips:
                ips.append(addr)
    except Exception:
        pass

    if not ips:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect(("8.8.8.8", 80))
                ip = s.getsockname()[0]
                if ip and not ip.startswith("127."):
                    ips.append(ip)
        except Exception:
            pass
    return ips


def is_wsl() -> bool:
    try:
        with open("/proc/version", "r", encoding="utf-8") as f:
            return "microsoft" in f.read().lower()
    except Exception:
        return False


def main():
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8080"))
    db.init_db()
    server = None
    try:
        server = ReusableThreadingHTTPServer((host, port), StoreHandler)
        lan_ips = detect_lan_ips()
        print("\nFurniture Store Server Ready (PostgreSQL 18):", flush=True)
        print(f"  Local:   http://localhost:{port}/", flush=True)
        for ip in lan_ips:
            print(f"  Network: http://{ip}:{port}/", flush=True)
        print(f"  Admin:   http://localhost:{port}/admin.html", flush=True)
        if is_wsl() and lan_ips and lan_ips[0].startswith("172."):
            print(
                f"\n  [WSL2 NAT detected ({lan_ips[0]})] To reach from Android/phones on your Wi-Fi,\n"
                f"  run once in Windows PowerShell (Run as Administrator):\n"
                f"    netsh interface portproxy delete v4tov4 listenport={port} listenaddress=0.0.0.0\n"
                f"    netsh interface portproxy add v4tov4 listenport={port} listenaddress=0.0.0.0 connectport={port} connectaddress={lan_ips[0]}\n"
                f"    New-NetFirewallRule -DisplayName 'Furniture Store LAN {port}' -Direction Inbound -LocalPort {port} -Protocol TCP -Profile Any -Action Allow\n"
                f"  Then open http://<YOUR_WINDOWS_WIFI_IP>:{port}/ on your Android phone (run 'ipconfig' in PowerShell to see your Wi-Fi IPv4).\n",
                flush=True,
            )
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if server is not None:
            server.server_close()
        db.close_pool()


if __name__ == "__main__":
    main()
