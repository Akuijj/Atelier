# Atelier — Interactive Architectural Furniture Store

An interactive, PostgreSQL-backed architectural furniture store built with **100% vanilla HTML5, CSS3, ES6+ JavaScript, WebGL2**, and **Python 3 + PostgreSQL 18 (Docker)** — designed for **BIC21203 Web Development (UTHM)** with full **UN SDG 9 (Target 9.c)** low-bandwidth and OKU accessibility compliance.

---

## Key Features
- **8 Distinct Connected Pages:**
  1. `index.html` — Multi-Building 3D Procedural Architectural Boulevard/District & FLIP Zoom Cutaway
  2. `floor.html` — Fullscreen WebGL2 2K/Mobile Interactive Scroll Walkthrough (12 GLSL transition styles, magnetic glass hotspots, 3-step checkout)
  3. `catalog.html` — Lightweight, Low-Bandwidth & Screen-Reader-Friendly Searchable Furniture Directory (paginated)
  4. `accessibility.html` — **UN SDG 9.c & Digital Inclusion Hub** (OKU display controls + public PostgreSQL-backed Accessibility & Feedback Portal with instant tracking codes)
  5. `about.html` — Atelier Architectural Philosophy, Materials & SDG 9.c Mission
  6. `contact.html` — Showrooms & Working Database-Backed Studio Inquiry Form
  7. `account.html` — Customer Portal (Sign Up / Log In, Order History, Delivery Addresses, PCI-safe Masked Payment Cards)
  8. `admin.html` — Administrator Control Panel (Buildings/Floors/Room Image Gallery CRUD, Interactive Hotspot Placement, 12 WebGL2 Styles, Sales KPIs & Order Management, Customer CRM, SDG 9 Feedback CRUD, Admin Users)
- **Database (PostgreSQL 18):** 14 normalized tables (3NF) with strict FK constraints, indexes, transactions, and atomic JSON snapshot sync (`schema.sql`, `db.py`).
- **Security:** `scrypt` password hashing, `HttpOnly; SameSite=Lax` session cookies, Double-Submit CSRF protection (`X-CSRF-Token`), 100% parameterized SQL queries, 100% XSS HTML escaping (`AtelierShell.escapeHtml`), RBAC guards, and security HTTP headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **SDG 9.c & OKU Accessibility:** <300 KB storefront, compressed WebP assets (`14 KB` thumbs, adaptive `120 KB` mobile rooms), persistent OKU toolbar (High-Contrast, 115%/130% Text Size, Reduced Motion, Low-Bandwidth Lite Mode), keyboard navigation, modal focus traps, and `aria-live` alerts.

---

## Prerequisites
- **Docker & Docker Compose** (for PostgreSQL 18)
- **Python 3.10+**
- **FFmpeg** (`ffmpeg` with `libwebp` support, for encoding uploaded room images)

---

## Fresh Localhost Setup (Step-by-Step)

```bash
# 1. Enter project directory
cd web_final_project

# 2. Create Python virtual environment & install PostgreSQL driver
python3 -m venv .venv
.venv/bin/pip install "psycopg[binary]" psycopg_pool

# 3. Start PostgreSQL 18 container (persists data in Docker volume)
docker compose up -d --wait

# 4. (Optional) Rebuild the 4 curated buildings & 12 floors from images/
.venv/bin/python scripts/build_from_user_images.py

# 5. Start the web server (auto-applies schema.sql & seeds default admin on first boot)
./start.sh 8080
```

Open in your browser:
- **Storefront:** `http://localhost:8080/`
- **Lightweight Catalog:** `http://localhost:8080/catalog.html`
- **SDG 9.c & Accessibility Hub:** `http://localhost:8080/accessibility.html`
- **Customer Account:** `http://localhost:8080/account.html`
- **Admin Control Panel:** `http://localhost:8080/admin.html`

---

## Default Test Credentials
- **Administrator Account** *(auto-seeded on first boot)*:
  - **Email:** `admin@store.local`
  - **Password:** `Admin123!`
- **Customer Account:** Register any new customer account via `account.html` or the `floor.html` checkout modal.

---

## Project Structure
```text
web_final_project/
├── index.html, floor.html, catalog.html, accessibility.html,
│   about.html, contact.html, account.html, admin.html
├── css/app.css                 # Master Atelier design system + OKU modes
├── js/
│   ├── site-shell.js           # Shared header/footer, XSS escapeHtml, CSRF fetch, OKU toolbar
│   ├── building.js             # Multi-building facades & GPU FLIP zoom
│   ├── photo-gl.js             # 12 WebGL2 GLSL room transition shaders
│   ├── floor.js                # Walkthrough physics, hotspots, cart & 3-step checkout
│   ├── catalog.js              # Paginated low-bandwidth furniture directory
│   ├── accessibility.js        # Public SDG 9.c feedback form & live tracker
│   ├── account.js              # Customer orders, addresses & payment cards
│   └── admin.js                # Full Admin CMS, CRM & SDG 9 feedback CRUD
├── server.py                   # Python ThreadingHTTPServer, CSRF, security headers, APIs
├── db.py                       # PostgreSQL ConnectionPool, scrypt auth, transactions, CRUD
├── schema.sql                  # 14-table PostgreSQL 18 DDL
├── docker-compose.yml          # PostgreSQL 18 Alpine service
└── start.sh                    # One-command launcher
```
