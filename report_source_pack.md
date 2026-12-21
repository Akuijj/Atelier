# Atelier — Interactive Architectural Furniture Store: Academic Report Source Pack (BIC21203)

This source pack collects verified facts from the live codebase at `/home/kali/web_final_project` and its running PostgreSQL 18 database. Every file path, line range, table column, index, page weight, and test outcome was checked directly against the current repository.

---

## Section 1: Project overview, problem, objectives, and scope

### Project title and domain
- **Project name:** Atelier — Interactive Architectural Furniture Store
- **Domain:** E-Commerce and Interactive Architectural Web Application (BIC21203 Web Development, UTHM — UN SDG 9 Target 9.c)
- **Summary:** Atelier is a full-stack online furniture store built with vanilla HTML5, CSS3, ES6 JavaScript, WebGL2, Python 3.14, and PostgreSQL 18. Visitors browse a street of procedural 3D architectural buildings, zoom into any building cutaway to pick a floor, and scroll through room walkthroughs rendered on the GPU from compressed WebP photos. Circular glass hotspots sit directly over furniture pieces so shoppers can inspect dimensions, materials, and prices, then add items to a database-backed cart and finish checkout. The site also includes a lightweight text-first furniture catalog, persistent OKU accessibility controls, day and night themes, a public SDG 9.c feedback tracker, and a five-tab studio admin panel.

### Core problem statement
1. **Lack of spatial context in standard furniture stores:** Most online furniture stores arrange items in flat product grids. Shoppers see isolated cutouts without seeing how a sofa, coffee table, or floor lamp relates to room scale, natural light, or surrounding finishes.
2. **Exclusion caused by heavy 3D storefronts:** Existing 3D virtual showrooms often rely on large JavaScript engines, multi-megabyte mesh downloads, or autoplay video streams. Users on rural mobile connections, older phones, or assistive technologies frequently experience slow loads, broken keyboard navigation, or motion discomfort.

### Measurable objectives
1. Build an interactive multi-building storefront (`index.html`) and a 12-shader WebGL2 floor walkthrough (`floor.html`) that render smooth room transitions from compressed local WebP images without heavy frontend frameworks.
2. Implement a full-stack Python (`server.py`) and PostgreSQL 18 (`db.py`, `schema.sql`) backend with 14 normalized tables, role-based access control, persistent cart and transactional checkout, and full CRUD management for buildings, floors, room images, furniture hotspots, orders, customers, and feedback.
3. Enforce practical web security across all layers: `scrypt` password hashing, `HttpOnly` session cookies, 100% parameterized SQL queries, full HTML output escaping against XSS, double-submit CSRF tokens on all mutations, and standard HTTP security headers.
4. Meet WCAG 2.1 AA accessibility and UN SDG 9 (Target 9.c) goals through keyboard navigation, modal focus traps, persistent OKU display controls (high contrast, text scaling, reduced motion, low-bandwidth lite mode), adaptive mobile WebP delivery, a lightweight paginated catalog (`catalog.html`), and a public database-backed feedback tracker (`accessibility.html`).
5. Verify every page, API endpoint, security defense, and viewport (`390×844`, `768×1024`, `1280×800`) against the live local server with zero console errors and zero horizontal overflow.

### Project scope
- **User roles:**
  - **Guest:** Can browse buildings, enter floor walkthroughs, read furniture details, search the lightweight catalog, change day/night and OKU display settings, submit public accessibility or studio feedback, and look up tracking codes. Guests cannot add items to a cart or check out until they register or log in.
  - **Registered customer (`role = 'customer'`):** Has all guest capabilities plus persistent cart CRUD, delivery address management, PCI-safe masked card management, atomic order checkout, and personal order history on `account.html`.
  - **Administrator (`role = 'admin'`):** Has full access to the five-tab Studio Admin Panel (`admin.html`), covering building and floor CRUD, unlimited room image upload and deletion, WebGL2 transition and focal point settings, hotspot placement, sales analytics, order status updates, customer history inspection, SDG 9.c feedback moderation, and admin account creation.
- **Included pages (8 distinct HTML pages):** `index.html`, `floor.html`, `catalog.html`, `accessibility.html`, `about.html`, `contact.html`, `account.html`, and `admin.html`.
- **Explicit boundaries:** The application targets localhost and local Wi-Fi network deployment via Docker Compose and Python (`./start.sh 8080`). Online card payment is simulated with Luhn validation, card brand detection, last-4 masking, and a synthetic vault token (`tok_...`) written to `payment_transactions`; no live external banking gateway is charged.

### UN SDG 9 (Target 9.c) alignment summary
UN SDG 9 Target 9.c calls for universal and affordable access to information and communications technology and the Internet. Atelier addresses this target in four concrete ways:
1. **Low-bandwidth asset pipeline:** All room photos are converted locally to WebP (`14 KB` thumbnails, `120 KB` mobile rooms, `357 KB` 2K desktop rooms). On mobile viewports (`<= 768px`) or when Lite Mode is active, `js/floor.js` automatically loads `rooms_mobile/`, cutting room image transfer by **66.4%** (`1,429.3 KB` down to `480.2 KB`).
2. **Zero-framework frontend:** All 8 pages run on plain HTML, CSS, and JavaScript with no React, Vue, Three.js, or Bootstrap bundles. `accessibility.html` weighs `153.4 KB` total, and `catalog.html` drops from `333.8 KB` to `150.7 KB` in Lite Mode.
3. **OKU display and navigation accommodations:** A persistent floating Accessibility widget (`js/site-shell.js`) lets any visitor turn on High-Contrast Mode, increase text size to `115%` or `130%`, force Reduced Motion (which also switches WebGL2 shaders to calm static crossfades), or turn on Lite Mode.
4. **Public database-backed feedback portal:** `accessibility.html` lets OKU and rural visitors report connectivity or accessibility barriers without creating an account, issues a tracking code (`AT-XXXX`), and exposes status updates and studio replies managed in `admin.html`.

---

## Section 2: System uniqueness and technical differentiators

The table below gives factual points for comparing Atelier against mainstream furniture retailers (such as IKEA Web or Wayfair), Matterport 3D showrooms, and standard template e-commerce CMS platforms.

| Comparison dimension | Atelier (this project) | Standard grid stores (IKEA / Wayfair) | Heavy 3D showrooms (Matterport / WebGL) | Typical student CMS template |
| :--- | :--- | :--- | :--- | :--- |
| **Spatial presentation** | Procedural 3D architectural buildings + GPU FLIP cutaway zoom + 12 custom WebGL2 room shaders | Flat 2D product cards and photo carousels | Heavy 3D point-cloud or mesh viewers | Static HTML grids |
| **Frontend payload** | Vanilla HTML/CSS/JS; `415.8 KB` homepage, `150.7 KB` Lite catalog, `746.0 KB` mobile walkthrough | 2–5 MB+ JS bundles and tracking scripts | 15–50 MB+ 3D assets and viewer SDKs | 500 KB–2 MB (often Bootstrap/jQuery) |
| **Low-bandwidth optimization** | Local WebP compression, `loading="lazy"`, automatic `rooms_mobile/` downgrade (`66.4%` media savings), Lite Mode toggle | Generic CDN resizing; heavy scripts remain | Unusable on slow 3G/rural links | Usually unoptimized JPEG/PNG files |
| **Accessibility & OKU tools** | WCAG AA contrast, skip links, keyboard walkthrough, modal Tab focus trap, persistent High-Contrast / `115%–130%` text / Reduce Motion toolbar | Partial keyboard support; rare built-in OKU display bar | Canvas-locked controls; poor screen-reader support | Basic HTML forms; rare ARIA or focus management |
| **Dual browsing mode** | Visual WebGL2 walkthrough (`floor.html`) paired with a text-first paginated directory (`catalog.html`) | Grid only | 3D only | Grid only |
| **Public SDG 9.c portal** | Open `community_feedback` table with `AT-XXXX` tracking codes and Admin status/reply CRUD | Private contact tickets only | None | Usually static contact form |
| **Admin CMS & media pipeline** | Canvas-first 3-tab Studio (`admin.html`), unlimited room upload with parallel FFmpeg WebP encoding, drag-and-drop hotspot pins, Sales & Customer CRM | Proprietary enterprise backend | External SaaS subscription required | Basic text-only CRUD tables |
| **Security stack** | `scrypt` hashing, `HttpOnly` DB sessions, 100% parameterized SQL, full `escapeHtml()` XSS protection, double-submit CSRF (`403`), security headers, owner-scoped IDOR protection | Enterprise security | SaaS managed | Often missing CSRF, XSS escaping, or row locking |

---

## Section 3: Methodology, requirements, and tech stack

### Development methodology
The system was built using an iterative incremental model across six concrete stages reflected in the repository history and file layout:
1. **Planning and relational modeling:** Defined the multi-building, floor, media, hotspot, user, cart, order, payment, and feedback entities in `schema.sql` using 3NF with explicit foreign keys and `CHECK` constraints.
2. **Backend and media pipeline:** Built `db.py` (`ConnectionPool`, auth, CRUD, transactions) and `server.py` (REST router, multipart upload parser, parallel FFmpeg WebP transcoder, and `data/hotspots.json` snapshot sync).
3. **Storefront and WebGL2 walkthrough:** Implemented procedural 3D facades and GPU FLIP zoom in `js/building.js`, 12 GLSL ES 3.00 fragment shaders in `js/photo-gl.js`, and 2-stage virtual scroll physics, magnetic hotspot pauses, and 3-step checkout in `js/floor.js`.
4. **Admin Studio CMS and Customer Portal:** Created `account.html` (`js/account.js`) and the five-tab Canvas-First Studio Admin Panel (`admin.html`, `js/admin.js`) supporting unlimited room images, hotspot drag placement, sales KPIs, and customer history.
5. **Security, WCAG/OKU, Night Mode, and SDG 9.c expansion:** Added `js/site-shell.js` (`escapeHtml`, auto-CSRF fetch, shared header/footer, persistent OKU widget, Day/Night theme toggle), expanded to 8 pages (`catalog.html`, `accessibility.html`, `about.html`, `contact.html`), and hardened `server.py` with CSRF verification, security headers, and sanitized `500` errors.
6. **Live verification and bug fixing:** Executed automated Python API/security penetration scripts and multi-viewport headless browser tests (`390×844`, `768×1024`, `1280×800`), fixing mobile overflow, unescaped `.innerHTML` spots, and contrast edge cases before re-testing to 100% pass.

### Functional requirements (`FR-01` to `FR-16`)

| ID | Module | Requirement description | Implementing files / endpoints |
| :--- | :--- | :--- | :--- |
| `FR-01` | Storefront | Display multi-building architectural facades with live search, category filtering, Street/Skyline density toggle, and GPU FLIP cutaway zoom. | `index.html`, `js/building.js`, `GET /api/buildings`, `GET /api/buildings/<id>` |
| `FR-02` | Walkthrough | Render smooth WebGL2 photo room transitions (12 selectable styles, 4 motion feels, 4 dwell motions) with keyboard, wheel, and touch scroll support. | `floor.html`, `js/photo-gl.js`, `js/floor.js`, `GET /api/floors/<id>` |
| `FR-03` | Hotspots | Pause automatically at rooms containing furniture hotspots, show hover price tooltips, allow scroll-through release, and display item specs in a modal. | `js/floor.js:1163–1295`, `floor.html:46–61` |
| `FR-04` | Auth & RBAC | Support customer registration, login, logout, persistent `HttpOnly` sessions, and strict role separation (`customer` vs. `admin`). | `server.py:500–528`, `db.py:1394–1490`, `account.html`, `admin.html` |
| `FR-05` | Auth-Gated Cart | Block guests (`401`) from adding items; allow signed-in users to add, update quantity, and remove cart items persisted in PostgreSQL. | `server.py:529, 645, 723`, `db.py:1506–1612`, `js/floor.js`, `js/catalog.js` |
| `FR-06` | Addresses & Cards | Allow customers to create, view, and delete delivery addresses and PCI-safe masked payment cards (`last4` + vault token only). | `server.py:382–395, 538–555, 732–749`, `db.py:1613–1766`, `account.html` |
| `FR-07` | Atomic Checkout | Place orders inside a single DB transaction using row locking (`FOR UPDATE`), decrement stock, record `payment_transactions`, and clear cart. | `server.py:556`, `db.py:1769–1909`, `floor.html:103–264` |
| `FR-08` | Order History | Allow customers to view immutable past order receipts and admins to filter and update order statuses (`pending` to `delivered`/`cancelled`). | `GET /api/account/orders`, `GET /api/admin/orders`, `PATCH /api/admin/orders/<id>` |
| `FR-09` | Lightweight Catalog | Provide a searchable, filterable, sortable, paginated furniture directory with direct cart add and links into the 3D walkthrough room. | `catalog.html`, `js/catalog.js`, `GET /api/catalog`, `db.py:2177–2301` |
| `FR-10` | SDG 9.c Feedback | Allow public users to submit accessibility or studio reports (receiving `AT-XXXX` codes) and track status/studio replies without logging in. | `accessibility.html`, `contact.html`, `js/accessibility.js`, `GET/POST /api/feedback` |
| `FR-11` | Feedback Admin CRUD | Allow admins to filter, update status (`open`/`in_review`/`resolved`), post public responses, and delete feedback reports. | `admin.html:342–356`, `js/admin.js:1372–1468`, `GET/PATCH/DELETE /api/admin/feedback/*` |
| `FR-12` | Building & Floor CMS | Allow admins to create, edit, reorder, and delete buildings (with 5 facade themes) and floors (photo or video mode). | `admin.html`, `js/admin.js`, `POST/PATCH/DELETE /api/buildings*`, `/api/floors*` |
| `FR-13` | Unlimited Room Media | Allow admins to upload unlimited room images to new or existing floors (parallel FFmpeg WebP encoding) and delete individual rooms with automatic hotspot re-indexing. | `server.py:825–988, 765–795`, `db.py:1216–1391`, `js/admin.js:480–586` |
| `FR-14` | Hotspot & Style Editor | Allow admins to click-to-place and drag furniture pins on room previews, aim doorway focal points, and save WebGL2 transition presets. | `admin.html:72–302`, `js/admin.js:630–1035`, `PATCH /api/floors/<id>/navigation`, `POST /api/config` |
| `FR-15` | Sales & CRM Analytics | Display live revenue, order count, units sold, customer count, top-selling furniture breakdown, and per-customer history drawer. | `admin.html:305–340`, `js/admin.js:1147–1368`, `db.py:1959–2158` |
| `FR-16` | Themes & OKU Bar | Persist Day/Night theme (`atelier_theme`) and OKU settings (`High-Contrast`, `100%/115%/130%` text, `Reduce Motion`, `Lite Mode`) across all 8 pages. | `js/site-shell.js:76–395`, `css/app.css:4450–5170` |

### Non-functional requirements (`NFR-01` to `NFR-10`)

| ID | Category | Measurable requirement | Verified proof in codebase |
| :--- | :--- | :--- | :--- |
| `NFR-01` | Low-Bandwidth | Keep core text/catalog pages under 450 KB and cut mobile walkthrough media transfer by at least 50%. | `accessibility.html`: `153.4 KB`; `catalog.html` Lite Mode: `150.7 KB`; `index.html`: `415.8 KB`; `floor.html` mobile rooms save `66.4%` (`480.2 KB` vs `1,429.3 KB`). |
| `NFR-02` | Rendering Speed | Deliver smooth 60/120fps room transitions without storing hundreds of raster video frames. | Single-pass GLSL ES 3.00 shaders in `js/photo-gl.js` using 4 WebP textures per floor + `Cache-Control: public, max-age=86400, immutable` (`server.py:210`). |
| `NFR-03` | Password Security | Hash all passwords with a memory-hard KDF and constant-time comparison. | `hashlib.scrypt(n=16384, r=8, p=1, dklen=32)` + 16-byte random salt + `hmac.compare_digest` (`db.py:64–86`). |
| `NFR-04` | Injection & XSS Defense | Prevent SQL injection and stored/reflected XSS across 100% of queries and DOM outputs. | 100% `%s` parameterized `psycopg` queries; `AtelierShell.escapeHtml()` on every dynamic `.innerHTML` output (live `<img src=x onerror=...>` test rendered 0 injected tags). |
| `NFR-05` | CSRF & Header Hardening | Reject forged or missing CSRF tokens on all mutations and emit standard browser security headers. | Double-submit `atelier_csrf` cookie + `X-CSRF-Token` check returns `HTTP 403`; `nosniff`, `DENY`, `strict-origin-when-cross-origin` on all responses (`server.py:203–244`). |
| `NFR-06` | Access Control | Prevent privilege escalation and cross-user IDOR. | `_require_auth()` (`401`), `_require_admin()` (`403`), and `WHERE user_id = %s` scoping on all customer cart/address/card/order queries. |
| `NFR-07` | WCAG 2.1 AA Accessibility | Maintain >= 4.5:1 text contrast, semantic landmarks, keyboard navigation, modal Tab focus traps, and `aria-live` alerts. | Light primary `#141311`/`#ffffff` (`18.7:1`), muted `#5d574e`/`#ffffff` (`7.2:1`), dark primary `#f5f2eb`/`#191714` (`15.8:1`); skip links, 1 `<h1>` per page, `handleFocusTrap()`. |
| `NFR-08` | Responsiveness | Zero horizontal page overflow (`scrollWidth <= innerWidth`) and `>= 44×44px` mobile touch targets across viewports. | Verified `wheelX = 0` across all 8 pages at `390×844`, `768×1024`, and `1280×800`; `44×44px` hamburger, OKU FAB, cart qty, room delete, and `52×52px` hotspots. |
| `NFR-09` | ACID Data Integrity | Multi-step writes must commit atomically or roll back completely without connection leaks. | `psycopg_pool.ConnectionPool(min_size=2, max_size=12)` (`db.py:37–46`) with context-managed transactions and `FOR UPDATE` row locking in `checkout_cart()`. |
| `NFR-10` | Portability & Maintainability | Deploy cleanly on any fresh localhost machine with zero hardcoded host paths and clear documentation. | Relative `ROOT_DIR`, `docker-compose.yml`, `start.sh`, `README.md`; verified zero hardcoded executable paths. |

### Exact hardware and software specifications
- **Development and test OS:** Linux WSL2 (`Linux-6.18.33.2-microsoft-standard-WSL2-x86_64`, glibc 2.43)
- **Backend runtime:** Python `3.14.7` (`http.server.ThreadingHTTPServer` standard library)
- **Database driver:** `psycopg 3.3.10` and `psycopg_pool 3.3.4`
- **Database engine:** PostgreSQL `18.7` running in Docker (`postgres:18-alpine`, GCC 15.2.0, 64-bit)
- **Container tooling:** Docker Compose `2.40.3-3`
- **Media transcoding:** FFmpeg `8.1.2` (`libwebp` encoder)
- **Frontend standards:** HTML5, CSS3, ES6+ JavaScript, WebGL2 (GLSL ES 3.00), Canvas 2D fallback, WebCodecs `VideoDecoder`, `IntersectionObserver`, `localStorage`
- **Minimum client requirements:** Any modern desktop or mobile browser (Chrome, Edge, Firefox, Safari) on a 3G+ connection (`~150 KB` for Lite catalog, `~415 KB` for storefront). WebGL2 falls back cleanly to Canvas 2D if a GPU context is unavailable.

### Technology justification
- **Vanilla HTML/CSS/JS over React or Bootstrap:** Eliminates hundreds of kilobytes of framework runtime and build tooling, directly supporting SDG 9.c low-bandwidth access while keeping full control over WebGL2 and CSS layout.
- **Python `ThreadingHTTPServer` + `psycopg_pool`:** Provides multithreaded REST handling, streaming multipart uploads, and pooled PostgreSQL connections using only two installed Python packages (`psycopg[binary]`, `psycopg_pool`).
- **PostgreSQL 18 via Docker Compose:** Guarantees identical database behavior on any grading machine (`docker compose up -d --wait`) while supporting both strict 3NF relational integrity (`FOREIGN KEY`, `CHECK`, partial indexes) and `JSONB` for immutable order snapshots and shader configs.
- **Compressed WebP + WebGL2 shaders over MP4 video loops:** Four WebP room photos (`480 KB` on mobile) replace multi-megabyte video downloads while letting the GPU render smooth 60/120fps scroll-driven camera motion at native display resolution.

---

## Section 4: System analysis and design blueprints

### 4.1 System architecture

```mermaid
flowchart LR
    subgraph Client["Client Layer (Vanilla HTML5 / CSS3 / ES6+)"]
        Pages["8 HTML Pages\nindex, floor, catalog, accessibility,\nabout, contact, account, admin"]
        Shell["js/site-shell.js\nShared Nav/Footer, escapeHtml,\nAuto X-CSRF-Token, OKU & Night Mode"]
        Render["js/building.js + js/photo-gl.js + js/floor.js\n3D Procedural Facades, FLIP Zoom,\n12 WebGL2 Shaders, WebCodecs Fallback"]
        Modules["js/catalog.js, js/accessibility.js,\njs/account.js, js/admin.js"]
    end

    subgraph Backend["Application Layer (Python 3.14.7)"]
        Srv["server.py (ThreadingHTTPServer)\nREST Router, Security Headers,\nDouble-Submit CSRF, RBAC Guards,\nMultipart Upload Parser"]
        Enc["FFmpeg 8.1.2 (ThreadPoolExecutor)\n2K Desktop + 1440px Mobile +\n480px Thumb WebP Encoder"]
        DAL["db.py (psycopg 3.3.10 + ConnectionPool)\nscrypt Hashing, Sessions,\nACID Transactions & Analytics SQL"]
    end

    subgraph Persistence["Data & Media Layer"]
        PG[("PostgreSQL 18.7 (Docker)\n14 Normalized Tables (3NF)\n39 Indexes, 16 Foreign Keys")]
        Media[("Local WebP Storage\nfloors/<slug>/rooms,\nrooms_mobile, thumbs")]
        Snap[("Atomic JSON Snapshot\ndata/hotspots.json")]
    end

    Client <-->|"HTTP/JSON + HttpOnly Cookie + X-CSRF-Token"| Srv
    Srv --> DAL
    Srv --> Enc
    Enc --> Media
    DAL <--> PG
    DAL --> Snap
```

### 4.2 UML use case specification

#### Actors and inheritance
- **Guest:** Unauthenticated visitor.
- **Registered Customer** *(inherits from Guest)*: Authenticated user with `role = 'customer'`.
- **Administrator** *(inherits from Registered Customer)*: Authenticated store manager with `role = 'admin'`.

#### Use case inventory and relationships
- **Guest:** Browse Building Boulevard/District (`index.html`), Search/Filter Buildings, Zoom into Building Cutaway, Experience WebGL2 Floor Walkthrough (`floor.html`), Inspect Furniture Hotspots, Browse/Search/Paginate Lightweight Catalog (`catalog.html`), Configure Day/Night Theme & OKU Settings, Submit & Track SDG 9.c Feedback (`accessibility.html`, `contact.html`), Register Account, Log In.
- **Registered Customer:** Add/Update/Remove Cart Items (`<<extend>>` Authenticate User when guest attempts cart action), Manage Delivery Addresses, Manage PCI-Safe Payment Cards, Complete 3-Step Checkout (`<<include>>` Validate Stock & Decrement Inventory, `<<include>>` Record Payment Transaction), View Order History, Log Out.
- **Administrator:** Manage Buildings (Create/Edit/Reorder/Delete), Manage Floors (Create/Edit/Reorder/Delete), Upload Unlimited Room Images (`<<include>>` Parallel FFmpeg WebP Transcoding), Remove Room Image (`<<include>>` Re-index Hotspots & Cleanup Orphan Files), Configure 12 WebGL2 Styles & Focal Points, Place/Drag/Edit/Delete Hotspots, View Sales KPIs & Update Order Statuses, Inspect Customer History, Moderate SDG 9.c Feedback (Update Status/Reply/Delete), Create Admin Accounts.

#### Six structured use case description tables

##### UC-01: Explore Architectural District and WebGL2 Floor Walkthrough
| Field | Specification |
| :--- | :--- |
| **ID & Name** | `UC-01` — Explore Architectural District and WebGL2 Floor Walkthrough |
| **Primary Actor** | Guest (inherited by Customer and Administrator) |
| **Preconditions** | At least one published building with one floor exists in PostgreSQL. |
| **Main Flow** | 1. Visitor opens `index.html`; `js/building.js` fetches `GET /api/buildings` and renders procedural 3D facades.<br>2. Visitor optionally filters by category pill, types a search query, or toggles Street/Skyline density.<br>3. Visitor clicks a building; browser executes 2-stage GPU FLIP zoom into its 3-floor cutaway (`GET /api/buildings/<id>`).<br>4. Visitor clicks a floor slice to open `floor.html?floor=<id>`.<br>5. `js/floor.js` fetches `GET /api/floors/<id>`, selects desktop 2K or mobile `1440px` WebP rooms, uploads textures to WebGL2 (`js/photo-gl.js`), and renders smooth scroll transitions.<br>6. At rooms with hotspots, scroll pauses magnetically, glass buttons shimmer with hover tooltips, and clicking a button opens the furniture detail modal. |
| **Alternative / Error Flows** | - **WebGL2 unavailable:** Automatically falls back to Canvas 2D renderer.<br>- **Reduced Motion enabled:** Automatically switches shader to `daylight_veil` + `still_crisp` with zero zoom.<br>- **Invalid floor ID:** Redirects safely to `index.html`. |
| **Postconditions** | Visitor views room interiors and furniture details or continues scrolling to the end-of-floor cart overlay. |

##### UC-02: User Registration and Authentication
| Field | Specification |
| :--- | :--- |
| **ID & Name** | `UC-02` — User Registration and Authentication |
| **Primary Actor** | Guest / Customer / Administrator |
| **Preconditions** | Browser accepts cookies (`atelier_csrf` and `store_session`). |
| **Main Flow** | 1. User opens `account.html`, `admin.html`, or the auth modal in `floor.html`.<br>2. For registration, user enters full name, email, phone, and password (`>= 6` chars) and submits `POST /api/auth/register`.<br>3. `server.py` validates `X-CSRF-Token`, `db.register_user()` validates inputs and hashes the password with `scrypt`, inserts the row in `users`, and creates a 14-day SHA-256 session in `sessions`.<br>4. Server returns `201` with `Set-Cookie: store_session=<token>; HttpOnly; SameSite=Lax`.<br>5. For login, `POST /api/auth/login` verifies password via `hmac.compare_digest` and updates `last_login_at`. |
| **Alternative / Error Flows** | - **Duplicate email / weak password / invalid format:** Returns `400` and announces error via `role="alert" aria-live="assertive"`.<br>- **Wrong credentials or SQLi payload (`' OR '1'='1`):** Returns `401 Invalid email or password`.<br>- **Customer opens `admin.html`:** Blocked with `"This account does not have administrator privileges."` (`403` on admin APIs). |
| **Postconditions** | Active session exists in PostgreSQL and navigation updates to `My Account` or `Admin`. |

##### UC-03: Shopping Cart and 3-Step Transactional Checkout
| Field | Specification |
| :--- | :--- |
| **ID & Name** | `UC-03` — Shopping Cart and 3-Step Transactional Checkout |
| **Primary Actor** | Registered Customer |
| **Preconditions** | Customer is signed in; selected furniture item is active with `stock_qty > 0`. |
| **Main Flow** | 1. Customer clicks `Add to Cart` on a hotspot modal (`floor.html`) or catalog card (`catalog.html`), sending `POST /api/cart/items`.<br>2. At the end of a walkthrough, Step 1 (`01 Cart`) lists items with `−`/`+` controls (`PATCH /api/cart/items/<id>`).<br>3. Customer clicks `Proceed to Checkout` to enter Step 2 (`02 Checkout`), selecting or creating a delivery address (`POST /api/account/addresses`) and a masked card (`POST /api/account/cards`).<br>4. Customer clicks `Pay & Place Order` (`POST /api/checkout`).<br>5. Inside one PostgreSQL transaction (`db.checkout_cart`), the server verifies address/card ownership, locks `furniture_items` rows (`FOR UPDATE OF f`), checks stock, inserts `orders` (with JSONB snapshots), `order_items`, and `payment_transactions`, decrements `stock_qty`, and clears `cart_items`.<br>6. Step 3 (`03 Confirmed`) displays the generated `ORD-YYYYMMDD-XXXXXX` number. |
| **Alternative / Error Flows** | - **Guest clicks Add to Cart:** Server returns `401`; UI opens inline Sign Up/Log In modal and resumes add-to-cart automatically after login.<br>- **Insufficient stock:** Transaction rolls back and returns `400` with exact remaining stock.<br>- **Invalid card / expired date:** Rejected by Luhn and expiry checks before storage. |
| **Postconditions** | Immutable order and transaction audit records persist in PostgreSQL; stock is decremented and cart is empty. |

##### UC-04: Lightweight Catalog Search, Filter, and Pagination (Low-Bandwidth)
| Field | Specification |
| :--- | :--- |
| **ID & Name** | `UC-04` — Lightweight Catalog Search, Filter, and Pagination |
| **Primary Actor** | Guest / Registered Customer (especially OKU or low-bandwidth users) |
| **Preconditions** | Active furniture records exist in `furniture_items`. |
| **Main Flow** | 1. User opens `catalog.html`; `js/catalog.js` calls `GET /api/catalog?page=1&perPage=12`.<br>2. User enters a search term (debounced 220ms), picks a building, or changes sort order (`featured`, `price_asc`, `price_desc`, `name_asc`).<br>3. `db.list_catalog_furniture()` runs a parameterized `JOIN` + `ILIKE` + `LIMIT/OFFSET` query and returns paginated JSON.<br>4. User clicks `Next →` / `← Previous`, clicks `Add to Cart`, or jumps directly into the 3D room (`floor.html?floor=<id>`). |
| **Alternative / Error Flows** | - **Lite Mode active:** `html[data-oku-lite="on"]` hides card images so page transfer drops to `150.7 KB`.<br>- **No matches:** Displays an accessible empty-state notice and disables pagination. |
| **Postconditions** | User locates desired furniture quickly on any network speed or screen reader. |

##### UC-05: Submit and Track SDG 9.c Accessibility / Community Feedback
| Field | Specification |
| :--- | :--- |
| **ID & Name** | `UC-05` — Submit and Track SDG 9.c Accessibility / Community Feedback |
| **Primary Actor** | Guest / Registered Customer / OKU User |
| **Preconditions** | `community_feedback` table is initialized; CSRF cookie is present. |
| **Main Flow** | 1. User opens `accessibility.html` (or `contact.html`) and fills in name, email, category (`accessibility`, `low_bandwidth`, `furniture_inquiry`, `general`), optional page URL, subject, and message.<br>2. Form submits `POST /api/feedback` with `X-CSRF-Token`.<br>3. `db.create_feedback_report()` validates lengths and email format, generates a unique tracking code (`AT-XXXX`), inserts the record with status `'open'`, and returns `201`.<br>4. UI displays the tracking code inside `#fb-success` (`role="status"`) and refreshes the public Community Issue Tracker (`GET /api/feedback`), escaping every field via `escapeHtml()`.<br>5. Visitor can look up their report anytime by entering `AT-XXXX` into `#fb-track-input`. |
| **Alternative / Error Flows** | - **Missing/invalid field:** Returns `400` with exact validation reason.<br>- **XSS payload in subject/name:** Stored safely and escaped to literal plain text on render.<br>- **Unknown tracking code:** Displays `"No report found matching tracking code..."`. |
| **Postconditions** | Report persists in `community_feedback` and appears immediately in the Admin Panel's `SDG 9 Feedback` tab. |

##### UC-06: Admin CMS Management (Buildings, Floors, Unlimited Room Images, Hotspots, and Feedback)
| Field | Specification |
| :--- | :--- |
| **ID & Name** | `UC-06` — Admin CMS Management |
| **Primary Actor** | Administrator |
| **Preconditions** | Administrator is signed in (`role = 'admin'`) on `admin.html`. |
| **Main Flow** | 1. Admin selects a building and floor in the Studio Context Bar; the room canvas opens above the fold beside the 3-tab Right Inspector (`Hotspots`, `Floor & Style`, `Building`).<br>2. Admin clicks on the room image to place a hotspot pin, drags pins to position, edits item fields, and clicks `Save Hotspot` (`POST /api/config`).<br>3. Under **Floor Plan Images**, admin clicks `+ Add Images` to upload any number of photos (`POST /api/floors/<id>/rooms`), which FFmpeg encodes in parallel into 2K, mobile, and thumb WebPs, or clicks `×` to remove a room (`DELETE /api/floors/<id>/rooms/<idx>`), shifting remaining hotspots automatically.<br>4. Under `Floor & Style` and `Building` tabs, admin updates WebGL2 styles (`PATCH /api/floors/<id>/navigation`) or building metadata/order (`PATCH /api/buildings/<id>`).<br>5. Under `SDG 9 Feedback`, admin updates report status (`open` → `in_review` → `resolved`), writes a public Studio Response (`PATCH /api/admin/feedback/<id>`), or deletes spam (`DELETE /api/admin/feedback/<id>`). |
| **Alternative / Error Flows** | - **Attempting to delete the last image on a floor:** Blocked (`400`) with instruction to delete the entire floor instead.<br>- **Missing CSRF or non-admin session:** Rejected with `403` / `401`. |
| **Postconditions** | All PostgreSQL records, local WebP files, and `data/hotspots.json` remain synchronized across restarts. |

### 4.3 UML activity diagrams

#### Activity 1: Customer shopping and 3-step transactional checkout
```mermaid
flowchart TD
    Start(["Start on Storefront / Catalog"]) --> Browse["Browse Building Cutaway or Catalog"]
    Browse --> Inspect["Open Furniture Modal / Card"]
    Inspect --> AddClick["Click Add to Cart (POST /api/cart/items)"]
    AddClick --> AuthCheck{"Authenticated\nsession?"}
    AuthCheck -- "No (401)" --> AuthModal["Open Sign Up / Log In Modal"]
    AuthModal --> AuthSubmit["Submit Credentials + CSRF"]
    AuthSubmit --> AuthOK{"Valid?"}
    AuthOK -- "No" --> AuthErr["Show role=alert Error"] --> AuthModal
    AuthOK -- "Yes" --> SaveCart
    AuthCheck -- "Yes" --> SaveCart["Upsert Row in cart_items"]
    SaveCart --> Step1["Step 1: Review Cart & Quantities"]
    Step1 --> Step2["Step 2: Select/Add Delivery Address & Masked Card"]
    Step2 --> Place["Click Pay & Place Order (POST /api/checkout)"]
    Place --> Lock["BEGIN TX: Verify Ownership & FOR UPDATE Stock Lock"]
    Lock --> StockCheck{"stock_qty >=\nquantity?"}
    StockCheck -- "No" --> Rollback["ROLLBACK & Return 400 Stock Error"] --> Step1
    StockCheck -- "Yes" --> WriteOrder["Insert orders, order_items, payment_transactions;\nDecrement stock_qty; Clear cart_items; COMMIT"]
    WriteOrder --> Step3["Step 3: Show ORD-YYYYMMDD-XXXXXX Receipt"] --> End(["End"])
```

#### Activity 2: Admin floor/room image upload and parallel FFmpeg encoding
```mermaid
flowchart TD
    A(["Admin clicks + Floor or + Add Images"]) --> B["Select 1..N Image Files (No 6-Image Cap)"]
    B --> C["POST Multipart Form + X-CSRF-Token"]
    C --> D{"Admin Role &\nCSRF Valid?"}
    D -- "No" --> E["Return 401 / 403"]
    D -- "Yes" --> F["Sanitize Filenames & Write Temp Files"]
    F --> G["ThreadPoolExecutor: Parallel FFmpeg libwebp"]
    G --> G1["Encode 2560x1440 (q=86) -> rooms/"]
    G --> G2["Encode 1440x810 (q=82) -> rooms_mobile/"]
    G --> G3["Encode 480x270 (q=80) -> thumbs/"]
    G1 & G2 & G3 --> H["BEGIN TX: Insert floor_media & Update frame_count; COMMIT"]
    H --> I["Sync data/hotspots.json & Delete Temp Folder"]
    I --> J["Return Updated Floor JSON & Jump Stage to New Room"] --> K(["End"])
```

#### Activity 3: SDG 9.c public feedback submission, tracking, and resolution
```mermaid
flowchart TD
    S(["Visitor opens accessibility.html or contact.html"]) --> F["Fill Feedback/Inquiry Form"]
    F --> P["POST /api/feedback + X-CSRF-Token"]
    P --> V{"Server Validation\n(Length, Email, Category)"}
    V -- "Invalid" --> Err["Return 400 & Announce via aria-live"] --> F
    V -- "Valid" --> Ins["Generate Unique AT-XXXX; Insert status='open'"]
    Ins --> Show["Display Tracking Code & Escaped Card in Public Tracker"]
    Show --> Admin["Admin Opens SDG 9 Feedback Tab in admin.html"]
    Admin --> Action{"Admin Action"}
    Action -- "Update" --> Upd["PATCH /api/admin/feedback/<id> (status + Studio Response)"]
    Upd --> Live["Visitor Sees Resolved Badge & Response via GET /api/feedback?code=AT-XXXX"]
    Action -- "Delete" --> Del["Confirm & DELETE /api/admin/feedback/<id>"]
    Live & Del --> Done(["End"])
```

### 4.4 Data flow diagrams (Context and Level 0)

#### Context diagram
```mermaid
flowchart LR
    Guest["Guest / Customer"]
    Admin["Administrator"]
    Sys(("0\nAtelier Architectural\nFurniture Store System"))

    Guest -->|"Browse requests, Search/Filter,\nRegister/Login, Cart/Checkout,\nDelivery/Card info, SDG 9.c Feedback"| Sys
    Sys -->|"3D Facades, WebGL2 Rooms, Catalog,\nOrder Receipts, AT-XXXX Status,\nOKU & Night Theme UI"| Guest

    Admin -->|"Admin Login, Building/Floor/Room Uploads,\nHotspots & Shader Config,\nOrder Status, Feedback Replies"| Sys
    Sys -->|"Studio CMS Data, Sales KPIs,\nCustomer History, Feedback Queue"| Admin
```

#### Level 0 DFD (decomposed processes)
```mermaid
flowchart TB
    Guest["Guest / Customer"]
    Admin["Administrator"]

    P1(("P1\nAuthentication &\nSession Guard"))
    P2(("P2\nCatalog, 3D Facades &\nWebGL2 Delivery"))
    P3(("P3\nCart, Addresses, Cards\n& Transactional Checkout"))
    P4(("P4\nSDG 9.c Feedback &\nIssue Tracking"))
    P5(("P5\nAdmin CMS &\nFFmpeg Media Pipeline"))
    P6(("P6\nSales Analytics &\nCustomer CRM"))

    D1[("D1: PostgreSQL 18\n(14 Tables)")]
    D2[("D2: Local WebP Media\n(floors/)")]
    D3[("D3: JSON Snapshot\n(data/hotspots.json)")]

    Guest <--> P1
    Admin <--> P1
    P1 <-->|"users, sessions"| D1

    Guest <--> P2
    P2 <-->|"buildings, floors, floor_media, furniture_items"| D1
    D2 -->|"2K / mobile / thumb WebPs"| P2

    Guest <--> P3
    P3 <-->|"cart_items, addresses, payment_methods,\norders, order_items, payment_transactions"| D1

    Guest <--> P4
    Admin <--> P4
    P4 <-->|"community_feedback"| D1

    Admin <--> P5
    P5 <-->|"buildings, floors, floor_media, furniture_items"| D1
    P5 -->|"Encoded WebP files"| D2
    P5 -->|"Atomic backup"| D3

    Admin <--> P6
    D1 -->|"Aggregated orders, items, users"| P6
```

### 4.5 Sitemap and navigation structure (all 8 pages)

```mermaid
flowchart TD
    Home["index.html\n(/) Multi-Building Storefront"]
    Floor["floor.html\n(/floor.html?floor=id) WebGL2 Walkthrough"]
    Catalog["catalog.html\n(/catalog) Lightweight Directory"]
    Access["accessibility.html\n(/accessibility) SDG 9.c Hub & Tracker"]
    About["about.html\n(/about) Architecture & Materials"]
    Contact["contact.html\n(/contact) Showrooms & Inquiries"]
    Account["account.html\n(/account) Customer Portal"]
    Admin["admin.html\n(/admin) 5-Tab Studio Admin"]

    Home --> Floor
    Home <--> Catalog
    Home <--> About
    Home <--> Access
    Home <--> Contact
    Home <--> Account
    Catalog --> Floor
    Floor --> Home
    Floor --> Catalog
    Floor --> Access
    Floor --> Account
    Admin --> Home
    Admin --> Floor
```

| Page file | URL route(s) | Purpose | Roles | Shared header / footer |
| :--- | :--- | :--- | :--- | :--- |
| `index.html` | `/`, `/index.html`, `/?building=<id>` | Architectural Boulevard/District & 3D Cutaway | All | Shared header (`Buildings` active), footer, OKU widget |
| `floor.html` | `/floor.html?floor=<id>` | Fullscreen WebGL2 walkthrough, hotspots & 3-step checkout | All (cart/checkout require auth) | Whisper-quiet top-left nav pill (`Buildings`, `Catalog`, `SDG 9.c`) + OKU widget |
| `catalog.html` | `/catalog`, `/catalog.html` | Low-bandwidth paginated searchable furniture directory | All | Shared header (`Catalog` active), footer, OKU widget |
| `accessibility.html` | `/accessibility`, `/accessibility.html` | UN SDG 9.c hub, OKU controls, public feedback form & tracker | All | Shared header (`Accessibility` active), footer, OKU widget |
| `about.html` | `/about`, `/about.html` | Architectural concept, material swatches, SDG 9.c commitment | All | Shared header (`About` active), footer, OKU widget |
| `contact.html` | `/contact`, `/contact.html` | Showrooms, OKU access hours, database-backed inquiry form | All | Shared header (`Contact` active), footer, OKU widget |
| `account.html` | `/account`, `/account.html` | Guest Log In/Sign Up; Customer Orders, Addresses & Masked Cards | Guest / Customer / Admin | Account topbar (`Buildings`, `Catalog`, `Accessibility`, `Contact`, `Night/Day`, `Log Out`), footer, OKU widget |
| `admin.html` | `/admin`, `/admin.html` | 5-tab Studio CMS, Sales KPIs, Customer CRM, SDG 9 Feedback, Admins | Admin only (login gate for others) | Single-row `58px` Studio topbar + footer + bottom-right OKU widget |

### 4.6 Entity-Relationship Diagram (all 14 tables)

```mermaid
erDiagram
    buildings ||--o{ floors : "building_id (ON DELETE CASCADE)"
    floors ||--o{ floor_media : "floor_id (ON DELETE CASCADE)"
    floors ||--o{ furniture_items : "floor_id (ON DELETE CASCADE)"
    users ||--o{ sessions : "user_id (ON DELETE CASCADE)"
    users ||--o{ addresses : "user_id (ON DELETE CASCADE)"
    users ||--o{ payment_methods : "user_id (ON DELETE CASCADE)"
    users ||--o{ cart_items : "user_id (ON DELETE CASCADE)"
    furniture_items ||--o{ cart_items : "furniture_id (ON DELETE CASCADE)"
    users ||--o{ orders : "user_id (ON DELETE RESTRICT)"
    addresses ||--o{ orders : "address_id (ON DELETE SET NULL)"
    payment_methods ||--o{ orders : "payment_method_id (ON DELETE SET NULL)"
    orders ||--o{ order_items : "order_id (ON DELETE CASCADE)"
    furniture_items ||--o{ order_items : "furniture_id (ON DELETE SET NULL)"
    orders ||--o{ payment_transactions : "order_id (ON DELETE CASCADE)"
    users ||--o{ payment_transactions : "user_id (ON DELETE RESTRICT)"
    users ||--o{ community_feedback : "user_id (ON DELETE SET NULL)"
```

*(Note: `app_settings` is a standalone key-value configuration table storing one-time seed flags `initial_seed_completed` and `feedback_seed_completed`.)*

### 4.7 Complete Data Dictionary (all 14 tables from `schema.sql`)

#### 1. `buildings` (Live count: 5 rows)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `TEXT` | PK | NOT NULL | Unique building slug/ID |
| `name` | `TEXT` | — | NOT NULL | Building display title |
| `purpose` | `TEXT` | — | NOT NULL DEFAULT `''` | Architectural category (e.g., `Living Room`) |
| `description` | `TEXT` | — | NOT NULL DEFAULT `''` | Short architectural summary |
| `facade_style` | `TEXT` | — | NOT NULL DEFAULT `'concrete_timber'` | Procedural facade theme token |
| `display_order` | `INTEGER` | — | NOT NULL | Display ordering across boulevard/district |
| `is_published` | `BOOLEAN` | — | NOT NULL DEFAULT `TRUE` | Public visibility flag |
| `created_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Last update timestamp |

#### 2. `floors` (Live count: 14 rows)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `TEXT` | PK | NOT NULL | Unique floor ID |
| `building_id` | `TEXT` | FK | REFERENCES `buildings(id)` ON DELETE CASCADE | Parent building |
| `label` | `TEXT` | — | NOT NULL | Floor label (e.g., `Floor 01 · Sunlit Organic Salons`) |
| `display_order` | `INTEGER` | — | NOT NULL | Vertical stacking order (bottom to top) |
| `mode` | `TEXT` | — | NOT NULL CHECK (`mode IN ('video', 'photos')`) | Walkthrough rendering mode |
| `frame_dir` | `TEXT` | — | NULL | Frame directory for legacy/video mode |
| `video_src` | `TEXT` | — | NULL | All-Intra MP4 source path for WebCodecs mode |
| `room_dir` | `TEXT` | — | NULL | 2K desktop WebP room directory |
| `mobile_room_dir` | `TEXT` | — | NULL | Adaptive `1440px` mobile WebP room directory |
| `frame_count` | `INTEGER` | — | NOT NULL DEFAULT `1` CHECK (`frame_count >= 1`) | Total rooms (photos) or frames (video) |
| `transition_style` | `TEXT` | — | NOT NULL DEFAULT `'portal_dolly'` | Active WebGL2 shader style |
| `transition_config` | `JSONB` | — | NOT NULL DEFAULT `'{}'::jsonb` | Motion feel, dwell motion, intensity, velocity flag |
| `managed` | `BOOLEAN` | — | NOT NULL DEFAULT `FALSE` | Indicates managed asset folder under `floors/` |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Timestamps |

#### 3. `floor_media` (Live count: 113 rows)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Auto-increment media ID |
| `floor_id` | `TEXT` | FK | NOT NULL REFERENCES `floors(id)` ON DELETE CASCADE | Parent floor |
| `media_type` | `TEXT` | — | NOT NULL CHECK (`media_type IN ('room', 'thumb', 'preview_frame')`) | Asset role |
| `sort_order` | `INTEGER` | — | NOT NULL | 1-based display sequence |
| `file_path` | `TEXT` | — | NULL | Filename or relative WebP path |
| `frame_number` | `INTEGER` | — | NULL | Preview frame index (video mode) |
| `focal_x`, `focal_y` | `DOUBLE PRECISION` | — | NOT NULL DEFAULT `0.5` | Normalized `[0..1]` camera doorway focal target |

#### 4. `furniture_items` (Live count: 90 rows)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `TEXT` | PK | NOT NULL | Unique furniture hotspot ID |
| `floor_id` | `TEXT` | FK | NOT NULL REFERENCES `floors(id)` ON DELETE CASCADE | Floor containing the item |
| `frame_number` | `INTEGER` | — | NOT NULL CHECK (`frame_number >= 1`) | Room index (photo mode) or frame index (video mode) |
| `pos_x`, `pos_y` | `DOUBLE PRECISION` | — | NOT NULL CHECK (`>= 0 AND <= 100`) | Percentage pin coordinates on room image |
| `name` | `TEXT` | — | NOT NULL | Product name |
| `price_cents` | `INTEGER` | — | NOT NULL CHECK (`price_cents >= 0`) | Price stored in integer cents |
| `material` | `TEXT` | — | NOT NULL DEFAULT `''` | Material and finish specification |
| `dimensions` | `TEXT` | — | NOT NULL DEFAULT `''` | Width × Depth × Height specification |
| `description` | `TEXT` | — | NOT NULL DEFAULT `''` | Product modal description |
| `stock_qty` | `INTEGER` | — | NOT NULL DEFAULT `20` CHECK (`stock_qty >= 0`) | Available inventory count |
| `is_active` | `BOOLEAN` | — | NOT NULL DEFAULT `TRUE` | Active catalog visibility |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Timestamps |

#### 5. `users` (Live count: 1 seeded admin)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Auto-increment user ID |
| `full_name` | `TEXT` | — | NOT NULL | Full name |
| `email` | `TEXT` | UNIQUE | NOT NULL (unique index on `LOWER(email)`) | Login email address |
| `phone` | `TEXT` | — | NOT NULL DEFAULT `''` | Contact phone number |
| `password_hash` | `TEXT` | — | NOT NULL | `scrypt$16384$8$1$<salt>$<hash>` |
| `role` | `TEXT` | — | NOT NULL DEFAULT `'customer'` CHECK (`role IN ('customer', 'admin')`) | RBAC role |
| `is_active` | `BOOLEAN` | — | NOT NULL DEFAULT `TRUE` | Account status |
| `created_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Registration time |
| `last_login_at` | `TIMESTAMPTZ` | — | NULL | Most recent login timestamp |

#### 6. `sessions`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `token_hash` | `TEXT` | PK | NOT NULL | SHA-256 hash of cookie token |
| `user_id` | `BIGINT` | FK | NOT NULL REFERENCES `users(id)` ON DELETE CASCADE | Session owner |
| `expires_at` | `TIMESTAMPTZ` | — | NOT NULL | Expiration timestamp (14 days) |
| `created_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Creation timestamp |
| `user_agent` | `TEXT` | — | NOT NULL DEFAULT `''` | Client User-Agent metadata |

#### 7. `addresses`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Address ID |
| `user_id` | `BIGINT` | FK | NOT NULL REFERENCES `users(id)` ON DELETE CASCADE | Owner user |
| `label` | `TEXT` | — | NOT NULL DEFAULT `'Home'` | Address label |
| `recipient_name`, `phone` | `TEXT` | — | NOT NULL | Recipient contact info |
| `street_line1`, `street_line2` | `TEXT` | — | `line1` NOT NULL; `line2` DEFAULT `''` | Street lines |
| `city`, `state_region`, `postal_code`, `country` | `TEXT` | — | `city`/`country` NOT NULL; others DEFAULT `''` | Location fields |
| `delivery_notes` | `TEXT` | — | NOT NULL DEFAULT `''` | Optional courier notes |
| `is_default` | `BOOLEAN` | — | NOT NULL DEFAULT `FALSE` | Default selection flag |
| `created_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Creation timestamp |

#### 8. `payment_methods`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Card record ID |
| `user_id` | `BIGINT` | FK | NOT NULL REFERENCES `users(id)` ON DELETE CASCADE | Owner user |
| `cardholder_name`, `card_brand` | `TEXT` | — | NOT NULL | Name on card & detected brand (`Visa`, `Mastercard`, etc.) |
| `last4` | `CHAR(4)` | — | NOT NULL | Last 4 digits only (PCI-safe) |
| `exp_month` | `SMALLINT` | — | NOT NULL CHECK (`exp_month BETWEEN 1 AND 12`) | Expiry month |
| `exp_year` | `SMALLINT` | — | NOT NULL CHECK (`exp_year >= 2024`) | Expiry year |
| `payment_token` | `TEXT` | UNIQUE | NOT NULL | Synthetic vault token (`tok_...`) |
| `is_default`, `created_at` | `BOOLEAN` / `TIMESTAMPTZ` | — | DEFAULT `FALSE` / `NOW()` | Default flag & timestamp |

#### 9. `cart_items`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Cart row ID |
| `user_id` | `BIGINT` | FK | NOT NULL REFERENCES `users(id)` ON DELETE CASCADE | Cart owner |
| `furniture_id` | `TEXT` | FK | NOT NULL REFERENCES `furniture_items(id)` ON DELETE CASCADE | Selected furniture item |
| `quantity` | `INTEGER` | — | NOT NULL CHECK (`quantity > 0`) | Requested quantity |
| `added_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Timestamp; `UNIQUE (user_id, furniture_id)` |

#### 10. `orders`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Internal order ID |
| `order_number` | `TEXT` | UNIQUE | NOT NULL | Public receipt code (`ORD-YYYYMMDD-XXXXXX`) |
| `user_id` | `BIGINT` | FK | NOT NULL REFERENCES `users(id)` ON DELETE RESTRICT | Customer who placed order |
| `address_id`, `payment_method_id` | `BIGINT` | FK | NULL REFERENCES `addresses`/`payment_methods` ON DELETE SET NULL | Optional source references |
| `shipping_snapshot`, `payment_snapshot` | `JSONB` | — | NOT NULL | Immutable shipping and masked card snapshots |
| `subtotal_cents`, `shipping_cents`, `total_cents` | `INTEGER` | — | NOT NULL CHECK (`>= 0`) | Order monetary amounts in cents |
| `status` | `TEXT` | — | NOT NULL DEFAULT `'paid'` CHECK (`pending`,`paid`,`processing`,`shipped`,`delivered`,`cancelled`) | Fulfillment workflow state |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Timestamps |

#### 11. `order_items`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Line item ID |
| `order_id` | `BIGINT` | FK | NOT NULL REFERENCES `orders(id)` ON DELETE CASCADE | Parent order |
| `furniture_id` | `TEXT` | FK | NULL REFERENCES `furniture_items(id)` ON DELETE SET NULL | Original furniture reference |
| `floor_label_snapshot`, `item_name_snapshot` | `TEXT` | — | NOT NULL | Immutable labels at purchase time |
| `unit_price_cents`, `line_total_cents` | `INTEGER` | — | NOT NULL CHECK (`>= 0`) | Frozen prices in cents |
| `quantity` | `INTEGER` | — | NOT NULL CHECK (`quantity > 0`) | Purchased quantity |

#### 12. `payment_transactions`
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Audit row ID |
| `order_id` | `BIGINT` | FK | NOT NULL REFERENCES `orders(id)` ON DELETE CASCADE | Associated order |
| `user_id` | `BIGINT` | FK | NOT NULL REFERENCES `users(id)` ON DELETE RESTRICT | Payer user |
| `amount_cents` | `INTEGER` | — | NOT NULL CHECK (`amount_cents >= 0`) | Charged amount |
| `currency` | `CHAR(3)` | — | NOT NULL DEFAULT `'USD'` | ISO currency code |
| `card_brand`, `card_last4` | `TEXT` / `CHAR(4)` | — | NOT NULL | Masked card details |
| `provider_ref` | `TEXT` | UNIQUE | NOT NULL | Simulated payment reference (`pay_...`) |
| `status` | `TEXT` | — | NOT NULL CHECK (`status IN ('succeeded', 'failed', 'refunded')`) | Settlement result |
| `created_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Timestamp |

#### 13. `app_settings` (Live count: 2 rows)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `key` | `TEXT` | PK | NOT NULL | Setting name (`initial_seed_completed`, `feedback_seed_completed`) |
| `value` | `TEXT` | — | NOT NULL | Setting value (`'true'`) |
| `updated_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Last modified timestamp |

#### 14. `community_feedback` (Live count: 2 seeded reports: `AT-9001`, `AT-9002`)
| Column | Data Type | Key | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | PK | NOT NULL | Feedback record ID |
| `tracking_code` | `TEXT` | UNIQUE | NOT NULL | Public lookup code (`AT-XXXX`) |
| `user_id` | `BIGINT` | FK | NULL REFERENCES `users(id)` ON DELETE SET NULL | Optional signed-in submitter |
| `category` | `TEXT` | — | NOT NULL DEFAULT `'accessibility'` CHECK (`accessibility`,`low_bandwidth`,`furniture_inquiry`,`general`) | Report classification |
| `reporter_name`, `reporter_email` | `TEXT` | — | NOT NULL | Reporter name and contact email (email hidden on public GET) |
| `page_url` | `TEXT` | — | NOT NULL DEFAULT `''` | Optional affected page path |
| `subject`, `message` | `TEXT` | — | NOT NULL | Report title and body |
| `status` | `TEXT` | — | NOT NULL DEFAULT `'open'` CHECK (`open`,`in_review`,`resolved`) | Moderation status |
| `admin_response` | `TEXT` | — | NOT NULL DEFAULT `''` | Public studio reply displayed on tracker |
| `created_at`, `updated_at` | `TIMESTAMPTZ` | — | NOT NULL DEFAULT `NOW()` | Timestamps |

#### Complete index list (39 indexes verified via `pg_indexes`)
- **Primary & unique indexes (20):** `*_pkey` on all 14 tables, `cart_items_user_id_furniture_id_key`, `community_feedback_tracking_code_key`, `orders_order_number_key`, `payment_methods_payment_token_key`, `payment_transactions_provider_ref_key`, and `idx_users_email_lower` (`UNIQUE` on `LOWER(email)`).
- **Explicit performance indexes (19):** `idx_addresses_user`, `idx_buildings_display_order`, `idx_cart_items_user`, `idx_feedback_category`, `idx_feedback_status`, `idx_floor_media_lookup` (`floor_id, media_type, sort_order`), `idx_floors_building_order` (`building_id, display_order`), `idx_floors_display_order`, `idx_furniture_floor_frame` (partial index `WHERE is_active = TRUE`), `idx_order_items_furniture`, `idx_order_items_order`, `idx_orders_status` (`status, created_at DESC`), `idx_orders_user` (`user_id, created_at DESC`), `idx_payment_methods_user`, `idx_payment_tx_order`, `idx_payment_tx_user`, `idx_sessions_expires`, `idx_sessions_user`, `idx_users_role`.

### 4.8 User interface design system and layout specifications
- **Day theme palette (`css/app.css:5–21`):**
  - Studio paper background: `#eeede8` / `#f4f2ec`
  - Card surface: `#ffffff`
  - Primary dark ink: `#141311` (**18.7:1** on `#ffffff`, **16.7:1** on `#f4f2ec`)
  - Muted ink: `#5d574e` (**7.2:1** on `#ffffff`, **6.4:1** on `#f4f2ec`)
  - Burnished brass accent: `#c8a274` (on dark obsidian: **8.1:1**); strong brass for light mode: `#a16207` (**5.0:1** on `#ffffff`)
  - Walkthrough obsidian background: `#12110f` with alabaster ink `#f8f6f2` (**16:1**)
- **Night theme palette (`html[data-theme="dark"]`, `css/app.css:4902–5170`):**
  - Obsidian studio backdrop: `#23201b → #151310 → #0c0b09`
  - Card surface: `#1b1916` / secondary `#23201c`
  - Alabaster primary ink: `#f5f2eb` (**15.8:1** on `#1b1916`)
  - Warm stone muted ink: `#b8b0a3` (**8.3:1** on `#1b1916`)
  - Luminous brass accent: `#d8b27c` (**8.9:1** on `#1b1916`)
- **Typography scale (`css/app.css:23–26`):** `Cinzel` (brand marks and district headings), `Cormorant Garamond` (display titles and KPI numerals), `Plus Jakarta Sans` (body UI, base `1rem`, `1.65` line height), and `JetBrains Mono` (tabular floor badges, prices, tracking codes).
- **Responsive breakpoints (`css/app.css`):** `max-width: 1024px` (Studio Admin 2-col to 1-col stack), `max-width: 980px` (Editorial/Catalog/KPI/CRM grids collapse to 1 column), `max-width: 820px` (Header switches to `44×44px` hamburger menu), `max-width: 768px` & `pointer: coarse` (Modal full-width sheets, `16px` input font size, `44×44px` touch buttons, `52×52px` hotspots, `form-grid-2` stacks), `max-width: 720px` (Hides flanking SVG tree/lamp to maximize building width on narrow phones).
- **Key view wireframes:**
  - `index.html`: Sticky translucent header (`58px`) → floating glass index bar (category tabs, search, Street/Skyline) → responsive street rows of 3D maquettes → footer.
  - `floor.html`: Fullscreen `100vw × 100vh` WebGL2 canvas → top-left 3-pill nav → circular hotspots with hover tooltips → bottom-center `Continue ↓` → bottom-right `ROOM 01 / 04` + 2px gold progress rail.
  - `admin.html`: Single-row `58px` topbar (5 views) → 2-column Studio workspace (`1.55fr` left canvas panel above the `800px` fold + `330–400px` sticky 3-tab right inspector: `Hotspots` | `Floor & Style` | `Building`).

### 4.9 WCAG 2.1 AA and SDG 9.c accessibility design matrix

| WCAG principle | Criterion / goal | Concrete implementation in Atelier |
| :--- | :--- | :--- |
| **Perceivable** | Text contrast (`>= 4.5:1`), `alt` text, resize to 200%, High-Contrast | Primary contrast `18.7:1` (Day) & `15.8:1` (Night); `alt` attribute on 100% of `<img>` tags (`alt=""` on decorative thumbs); `rem` typography + OKU `115%`/`130%` text scaling + `data-oku-contrast="high"` black-on-white override. |
| **Operable** | Keyboard navigation, skip link, focus visible, focus trap, reduced motion, touch targets | `.skip-link` on all 8 pages; full keyboard walkthrough (`Arrow`/`Page`/`Space`/`Escape`); `:focus-visible` brass outline; `AtelierShell.handleFocusTrap()` in modals; `prefers-reduced-motion` + OKU Reduce Motion switching WebGL2 to static crossfades; `>= 44×44px` mobile touch targets. |
| **Understandable** | Semantic structure, labels, error alerts | Strictly 1 `<h1>` per page; `<header>`, `<nav>`, `<main>`, `<footer>` landmarks; explicit `<label for="...">` on every input; `role="alert" aria-live="assertive"` on all form error containers; `aria-current="page"` on active nav links. |
| **Robust** | Valid ARIA states & low-bandwidth resilience | `role="dialog" aria-modal="true"`, `aria-expanded` / `aria-controls`, `aria-pressed`; adaptive `rooms_mobile/` WebP delivery + `catalog.html` text-first Lite Mode (`150.7 KB`). |

---

## Section 5: Implementation evidence, key code, and live test results

### 5.1 Localhost deployment walkthrough
Run the commands below on any fresh Linux/macOS/WSL2 machine with Docker, Python 3.10+, and FFmpeg installed:
```bash
cd /path/to/web_final_project
python3 -m venv .venv
.venv/bin/pip install "psycopg[binary]" psycopg_pool
docker compose up -d --wait
./start.sh 8080
```
Observed clean startup output from `./start.sh 8080`:
```text
[+] Running 1/1
 ✔ Container furniture_store_postgres  Healthy                             0.5s

Furniture Store Server Ready (PostgreSQL 18):
  Local:   http://localhost:8080/
  Network: http://172.24.238.127:8080/
  Admin:   http://localhost:8080/admin.html
```
Default seeded admin credentials: `admin@store.local` / `Admin123!` (documented in `README.md`).

### 5.2 Complete REST API summary table

| Method | Route | Guard | `server.py` line | `db.py` function (line) | Purpose |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/health` | Public | `301` | — | Server healthcheck |
| `GET` | `/api/csrf` | Public | `305` | — | Return / set `atelier_csrf` cookie |
| `GET` | `/api/catalog` | Public | `314` | `list_catalog_furniture` (`2177`) | Searchable, sortable, paginated furniture directory |
| `GET` | `/api/feedback` | Public | `327` | `list_public_feedback` (`2429`) | Public SDG 9.c tracker & `AT-XXXX` lookup |
| `POST` | `/api/feedback` | Public + CSRF | `492` | `create_feedback_report` (`2384`) | Submit public accessibility report or studio inquiry |
| `GET` | `/api/config` | Public | `334` | `get_store_config` (`849`) | Full storefront & admin configuration JSON |
| `GET` | `/api/buildings` | Public | `338` | `list_buildings_summary` (`684`) | Lightweight building catalog & purpose counts |
| `GET` | `/api/buildings/<id>` | Public | `352` | `get_building_detail` (`765`) | Building cutaway detail & floor list |
| `GET` | `/api/floors/<id>` | Public | `361` | `get_floor_detail` (`810`) | Single-floor rooms, transition config & hotspots |
| `GET` | `/api/auth/me` | Public | `370` | `get_user_by_session` (`1462`) | Current authenticated user profile |
| `POST` | `/api/auth/register` | Public + CSRF | `500` | `register_user` (`1394`) | Register customer (`scrypt`) & set `HttpOnly` cookie |
| `POST` | `/api/auth/login` | Public + CSRF | `513` | `authenticate_user` (`1426`) | Verify credentials & issue session cookie |
| `POST` | `/api/auth/logout` | Public + CSRF | `523` | `delete_session` (`1481`) | Delete DB session & clear cookie |
| `GET` | `/api/cart` | Auth | `375` | `get_user_cart` (`1506`) | Read customer's persistent cart |
| `POST` | `/api/cart/items` | Auth + CSRF | `529` | `add_cart_item` (`1551`) | Add or increment cart item |
| `PATCH` | `/api/cart/items/<id>` | Auth + CSRF | `645` | `update_cart_item` (`1578`) | Update quantity (or remove if `0`) |
| `DELETE` | `/api/cart/items/<id>` | Auth + CSRF | `723` | `remove_cart_item` (`1606`) | Remove cart item |
| `GET/POST/DELETE` | `/api/account/addresses[/<id>]` | Auth (+CSRF) | `382, 538, 732` | `list/add/delete_address` (`1613–1690`) | Customer delivery addresses CRUD |
| `GET/POST/DELETE` | `/api/account/cards[/<id>]` | Auth (+CSRF) | `389, 547, 741` | `list/add/delete_card` (`1693–1765`) | PCI-safe masked payment cards CRUD |
| `GET` | `/api/account/orders` | Auth | `396` | `list_user_orders` (`1911`) | Customer order history |
| `POST` | `/api/checkout` | Auth + CSRF | `556` | `checkout_cart` (`1769`) | Transactional order placement & stock decrement |
| `POST` | `/api/config` | Admin + CSRF | `566` | `save_store_config` (`1046`) | Persist hotspot coordinates, details & floor labels |
| `POST/PATCH/DELETE` | `/api/buildings[/<id>\|/reorder]` | Admin + CSRF | `577, 591, 655, 750` | `create/update/reorder/delete_building` (`925–1044`) | Full Building CMS CRUD |
| `POST/DELETE` | `/api/floors[/<id>]` | Admin + CSRF | `599, 765, 825` | `create/delete_floor_record` (`1063, 1192`) | Create floor (unlimited images/video) & delete floor |
| `PATCH` | `/api/floors/<id>/navigation` | Admin + CSRF | `667` | `update_floor_navigation` (`1137`) | Save 12 WebGL2 styles, feel, dwell & focal points |
| `POST/DELETE` | `/api/floors/<id>/rooms[/<idx>]` | Admin + CSRF | `605, 765, 902` | `append_floor_rooms` (`1329`), `delete_floor_room` (`1216`) | Append unlimited room images or remove 1 room + re-index |
| `GET` | `/api/jobs/<job_id>` | Admin | `403` | — | Poll background FFmpeg encoding job status |
| `GET` | `/api/admin/overview` | Admin | `416` | `admin_sales_overview` (`1959`) | Revenue, orders, units sold & top-selling items |
| `GET/PATCH` | `/api/admin/orders[/<id>]` | Admin (+CSRF) | `422, 685` | `admin_list/update_order_status` (`2020, 2083`) | Filter orders & update fulfillment status |
| `GET` | `/api/admin/customers[/<id>]` | Admin | `430, 436` | `admin_list_customers` (`2109`), `admin_customer_detail` (`2141`) | Customer directory & full history drawer |
| `GET/PATCH/DELETE` | `/api/admin/feedback[/<id>]` | Admin (+CSRF) | `453, 694, 806` | `admin_list/update/delete_feedback` (`2452–2495`) | Full SDG 9.c feedback moderation CRUD |
| `GET/POST` | `/api/admin/admins` | Admin (+CSRF) | `447, 612` | `admin_list_admins` (`2160`), `register_user` (`1394`) | List and create admin accounts |

### 5.3 Eight verbatim key code segments

#### Code 1 — Password hashing and constant-time verification (`db.py:64–86`)
```python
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
```
Every account password is salted with 16 random bytes from `secrets.token_bytes` and stretched with `hashlib.scrypt` (`n=16384, r=8, p=1`) before saving to `users.password_hash`. Storing the parameters alongside the salt lets `verify_password` re-derive the exact key even if cost parameters are raised later. Comparison uses `hmac.compare_digest` so response timing does not leak matching prefixes.

#### Code 2 — Server-side RBAC and `HttpOnly` session cookie guard (`server.py:251–291`)
```python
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

    def _session_cookie_header(self, token: str, clear: bool = False):
        if clear:
            return ("Set-Cookie", f"{SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
        return ("Set-Cookie", f"{SESSION_COOKIE_NAME}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_MAX_AGE}")
```
Protected customer endpoints call `_require_auth()`, which hashes the incoming `store_session` cookie and checks `sessions` in PostgreSQL for a non-expired match. Admin endpoints call `_require_admin()`, returning `401` for guests and `403` for authenticated customers whose role is not `'admin'`. Setting `HttpOnly` and `SameSite=Lax` keeps session tokens out of `document.cookie` and blocks cross-site credential reuse.

#### Code 3 — Double-submit CSRF validation, security headers, and auto-CSRF client (`server.py:203–244` & `js/site-shell.js:36–62`)
```python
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

    def _verify_csrf(self) -> bool:
        cookie_tok = self._get_cookie(CSRF_COOKIE_NAME)
        header_tok = (self.headers.get("X-CSRF-Token") or "").strip()
        if not cookie_tok or not header_tok or not hmac.compare_digest(cookie_tok, header_tok):
            self._send_json(403, {"ok": False, "error": "Invalid or missing CSRF token. Please refresh and try again."})
            return False
        return True
```
```javascript
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function patchedFetch(input, init = {}) {
    const method = String((init && init.method) || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const urlStr = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const isSameOrigin = urlStr.startsWith('/') || urlStr.startsWith(window.location.origin);

    if (isSameOrigin && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      let token = getCsrfToken();
      if (!token) {
        try {
          const r = await nativeFetch('/api/csrf', { credentials: 'same-origin' });
          const d = await r.json().catch(() => ({}));
          token = d.csrfToken || getCsrfToken();
        } catch {
          // ignore
        }
      }
      const nextInit = { ...init };
      const headers = new Headers(nextInit.headers || (input instanceof Request ? input.headers : undefined));
      if (token && !headers.has('X-CSRF-Token')) {
        headers.set('X-CSRF-Token', token);
      }
      nextInit.headers = headers;
      return nativeFetch(input, nextInit);
    }
    return nativeFetch(input, init);
  };
```
`end_headers()` attaches clickjacking and MIME-sniffing protections to every static and API response while issuing a random `atelier_csrf` cookie on first visit. Every `POST`, `PATCH`, and `DELETE` handler executes `_verify_csrf()`, comparing the `X-CSRF-Token` header against the cookie in constant time and rejecting mismatches with `403`. On the client, `js/site-shell.js` wraps same-origin `fetch()` calls so every page automatically sends `X-CSRF-Token` without duplicating token logic.

#### Code 4 — XSS output escaping utility and safe DOM rendering (`js/site-shell.js:7–15` & `js/accessibility.js:51–71`)
```javascript
  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
```
```javascript
      listEl.innerHTML = items
        .map((it) => {
          const dateStr = it.createdAt ? new Date(it.createdAt).toLocaleDateString() : '';
          return `
            <article class="feedback-card">
              <div class="feedback-card-head">
                <span class="feedback-code">${esc(it.trackingCode)}</span>
                <span class="status-badge status-${esc(it.status)}">${esc(it.status.replace('_', ' '))}</span>
              </div>
              <h3 class="feedback-subject">${esc(it.subject)}</h3>
              <div class="feedback-meta">${esc(CATEGORY_LABELS[it.category] || it.category)} · By ${esc(it.reporterName)}${dateStr ? ' · ' + esc(dateStr) : ''}</div>
              <p class="feedback-msg">${esc(it.message)}</p>
              ${
                it.adminResponse
                  ? `<div class="feedback-reply"><strong>Studio Response:</strong> ${esc(it.adminResponse)}</div>`
                  : ''
              }
            </article>
          `;
        })
        .join('');
```
`escapeHtml` replaces the five HTML-significant characters (`&`, `<`, `>`, `"`, `'`) with safe character entities before any database string enters `.innerHTML`. Every module (`accessibility.js`, `catalog.js`, `account.js`, `floor.js`, and `admin.js`) aliases `window.AtelierShell.escapeHtml` as `esc()` and applies it to all user-supplied fields, turning injected markup such as `<img src=x onerror=...>` into harmless plain text.

#### Code 5 — Atomic transactional order checkout with row locking (`db.py:1769–1894`, core excerpt)
```python
def checkout_cart(user_id: int, address_id: int, payment_method_id: int) -> dict:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM addresses WHERE id = %s AND user_id = %s", (address_id, user_id))
            addr = cur.fetchone()
            if not addr:
                raise ValueError("Please select a valid delivery address.")

            cur.execute("SELECT * FROM payment_methods WHERE id = %s AND user_id = %s", (payment_method_id, user_id))
            card = cur.fetchone()
            if not card:
                raise ValueError("Please select a valid payment card.")

            cur.execute(
                """
                SELECT c.furniture_id, c.quantity,
                       f.name, f.price_cents, f.stock_qty, fl.label AS floor_label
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
            for r in cart_rows:
                if r["stock_qty"] < r["quantity"]:
                    raise ValueError(f"Insufficient stock for {r['name']} (only {r['stock_qty']} left).")
            # ... inserts orders (with JSONB shipping/payment snapshots), order_items,
            # updates furniture_items.stock_qty = stock_qty - quantity,
            # logs payment_transactions, and clears cart_items ...
            cur.execute("DELETE FROM cart_items WHERE user_id = %s", (user_id,))
        conn.commit()
```
`checkout_cart` wraps the entire purchase sequence inside a single PostgreSQL transaction. First it confirms that both the chosen address and payment card belong to the authenticated `user_id` to stop IDOR tampering. Next, `FOR UPDATE OF f` locks the involved `furniture_items` rows so concurrent checkouts cannot oversell inventory. If any check fails, the context manager rolls back automatically, leaving stock and cart untouched.

#### Code 6 — Complex SQL analytics query (`db.py:1959–2000`)
```python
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
```
This query powers the four KPI cards and the Sold Furniture Breakdown table in `admin.html`. Using PostgreSQL `FILTER (WHERE status <> 'cancelled')` excludes cancelled orders cleanly inside the database instead of fetching every row into Python. Grouping on `item_name_snapshot` and `floor_label_snapshot` guarantees revenue figures stay accurate even if an admin renames or deletes a furniture item later.

#### Code 7 — SDG 9.c public feedback validation and `AT-XXXX` creation (`db.py:2384–2426`)
```python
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
```
Both `accessibility.html` and `contact.html` post to this function so public visitors can report accessibility barriers or ask studio questions without an account. Server-side length checks, email regex validation, and a strict category whitelist guard the database against malformed inputs. Serializing with `include_email=False` keeps reporter email addresses private on the public tracker while exposing them only inside the authenticated Admin Panel.

#### Code 8 — Low-bandwidth adaptive WebP and reduced-motion WebGL2 engine (`js/floor.js:1769–1813`)
```javascript
      const isMobile = window.innerWidth <= 768;
      const rooms = floorConfig.rooms || [];
      const n = rooms.length;
      photoRoomCount = n;

      const savedCfg = floorConfig.transitionConfig || {};
      const okuPrefs = window.AtelierShell ? window.AtelierShell.getOkuPrefs() : {};
      const prefersReduced =
        Boolean(okuPrefs.reducedMotion) ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);

      let activeStyle = styleOverride || floorConfig.transitionStyle || 'portal_dolly';
      const motionFeelKey = feelOverride || savedCfg.motionFeel || 'architectural_flow';
      const feelPreset = MOTION_FEEL_PRESETS[motionFeelKey] || MOTION_FEEL_PRESETS.architectural_flow;
      let activeDwell = dwellOverride || savedCfg.dwellMotion || 'forward_dolly';
      let activeIntensity = intensityOverride || savedCfg.intensity || 'cinematic';

      if (prefersReduced && !styleOverride) {
        activeStyle = 'daylight_veil';
        activeDwell = 'still_crisp';
        activeIntensity = 'subtle';
        activeVelReactive = false;
      }

      const useMobileAssets = Boolean((isMobile || okuPrefs.liteMode) && floorConfig.mobileRoomDir);
      const activeRoomDir = useMobileAssets ? floorConfig.mobileRoomDir : floorConfig.roomDir;
      document.documentElement.dataset.photoResolution = useMobileAssets ? 'mobile-1440' : 'desktop-2k';
```
Before fetching any room photo, `boot()` checks viewport width, the user's persisted OKU `liteMode` toggle, and both OS and OKU `reducedMotion` preferences. When on a mobile screen or in Lite Mode, it loads `rooms_mobile/` instead of 2K desktop images, reducing image transfer by 66.4%. When reduced motion is active, it switches the WebGL2 shader to `daylight_veil` and `still_crisp` so visitors sensitive to zoom or parallax see gentle crossfades instead.

---

### 5.4 Comprehensive testing results (live verified on `http://localhost:8080/`)

#### Table A — Functional testing (14 verified test cases)

| ID | Feature | Input / action | Expected output | Observed output | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `FT-01` | All 8 pages load | `GET` all 8 HTML routes | HTTP `200`, 0 console errors, 0 broken images | All 8 returned `200`, `0` console errors, `0` failed requests | PASS |
| `FT-02` | Building search & filter | Type query & toggle Street/Skyline on `index.html` | Matching buildings shown; layout switches density | Filtered cleanly; Skyline density rendered compact rows | PASS |
| `FT-03` | FLIP zoom & cutaway | Click *Solstice Living Pavilion* (`index.html`) | Zooms to `?building=solstice-living` showing 3 floors | Smooth zoom; all 3 floors and room thumbs visible | PASS |
| `FT-04` | WebGL2 walkthrough | Scroll `floor.html?floor=solstice-f1` (`portal_dolly`) | Smooth shader motion, `ROOM 01 / 04` HUD, magnetic hotspot pause | Canvas `1280×800`, paused on hotspot, tooltip & modal opened | PASS |
| `FT-05` | Guest cart gate | Unauthenticated `POST /api/cart/items` | Blocked with HTTP `401` | Returned `401`; UI prompted Sign Up/Log In modal | PASS |
| `FT-06` | Registration & login | `POST /api/auth/register` then `login` | `201` created, `scrypt` stored, `HttpOnly` cookie set | `201` & `200`; `store_session` cookie active | PASS |
| `FT-07` | Cart & 3-step checkout | Add qty `2` of `sol-f1-r1-sofa`, add address & `4242` card, `POST /api/checkout` | `201`, `ORD-...` generated, stock decrements `18 -> 16`, cart cleared | `201`, stock verified `18 -> 16` in PostgreSQL, cart empty | PASS |
| `FT-08` | Building CMS CRUD | Admin `POST`, `PATCH`, `DELETE /api/buildings` | Creates, renames, and deletes building cleanly | `201`, `200` updated name, `200` deleted | PASS |
| `FT-09` | Unlimited room images (>6) | Append 7 images to a 1-room floor (`db.append_floor_rooms`) | Floor accepts 8 total rooms (6-image cap removed) | `frameCount == 8`, `len(rooms) == 8`, `len(thumbs) == 8` | PASS |
| `FT-10` | Room delete & re-index | Delete Room 1 on 2-room floor with hotspots on R1 & R2 | R1 hotspot removed, R2 hotspot shifts to R1; deleting last room blocked (`ValueError`) | R2 shifted to `frame=1`; deleting last room raised `ValueError` | PASS |
| `FT-11` | Studio Admin 3-tab UI | Open `admin.html` (`1280×800`) & switch `Hotspots`, `Floor & Style`, `Building` | Topbar single-row `58px`, canvas above `800px` fold, all 3 tabs work | Topbar `58px`, `#admin-stage` `y=273.8..700.4px`, all 3 tabs pass | PASS |
| `FT-12` | Catalog filter & pagination | Search, building filter, `price_asc` sort, `Next →` on `catalog.html` | Live filtered counts, sorted ascending from `$450`, 8 pages for 90 pieces | Search `3/3`, building `12/18`, `$450` first, pagination worked | PASS |
| `FT-13` | SDG 9.c feedback CRUD | Public `POST /api/feedback` → `GET ?code=` → Admin `PATCH` → Admin `DELETE` | `201` with `AT-XXXX`, tracked publicly, updated to `resolved`, deleted | `201`, `200`, `200`, `200`; `AT-9001`/`AT-9002` remain persisted | PASS |
| `FT-14` | Day / Night theme toggle | Click `Night` on `index.html`, visit `catalog.html` & `admin.html`, click `Day` | `data-theme="dark"` persists via `localStorage`, restores cleanly to `"light"` | Persisted across all pages; Day inputs & buttons restored cleanly | PASS |

#### Table B — Security penetration testing (10 verified test cases)

| ID | Threat vector | Payload / attack test | Expected response | Observed response | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `ST-01` | SQLi (Login) | `email: "' OR '1'='1"` to `POST /api/auth/login` | Parameterized query rejects with `401` | Returned `HTTP 401` | PASS |
| `ST-02` | SQLi (Search/Tracker) | `?q=' OR '1'='1` on `/api/catalog` & `/api/feedback` | Safe literal search, no SQL error or dump | `HTTP 200`, 0 unauthorized rows | PASS |
| `ST-03` | Stored XSS (Feedback) | `<img src=x onerror=window.__xss=1> Audit` submitted to `/api/feedback` | Rendered as literal plain text on `accessibility.html` & `admin.html` | `injectedImgCount: 0`, `0` requests to `/x`, literal text shown | PASS |
| `ST-04` | Missing CSRF token | `POST /api/feedback`, `PATCH /api/admin/orders/1`, `DELETE /api/buildings/x` with no `X-CSRF-Token` | Blocked with `HTTP 403` | All 3 returned `HTTP 403` | PASS |
| `ST-05` | Forged CSRF token | Same 3 requests with `X-CSRF-Token: forged_token_123` | Blocked with `HTTP 403` | All 3 returned `HTTP 403` | PASS |
| `ST-06` | Guest → Admin RBAC | Unauthenticated `GET /api/admin/overview` | Blocked with `HTTP 401` | Returned `HTTP 401` | PASS |
| `ST-07` | Customer → Admin RBAC | Customer cookie on `/api/admin/overview`, `/api/admin/feedback`, `POST /api/buildings`, `DELETE /api/floors/solstice-f1` | Blocked with `HTTP 403` | All 4 returned `HTTP 403` | PASS |
| `ST-08` | Cross-user IDOR | Customer B calls `DELETE` on Customer A's address & card IDs | Customer A's records untouched | Both records remained intact in Customer A's `GET` response | PASS |
| `ST-09` | HTTP security headers | Inspect response headers on all 8 HTML pages | `nosniff`, `DENY`, `strict-origin-when-cross-origin` present | All 3 headers verified on 8/8 pages | PASS |
| `ST-10` | Path traversal & 500 safety | Room file unlink containment (`os.path.realpath`) & `_handle_internal_error` | Unlinks only inside `floors/`; `500` hides tracebacks | Verified in `server.py:246–249, 709–716` | PASS |

#### Table C — Accessibility, responsive, and low-bandwidth performance testing

| Check | Measured result | Target | Status |
| :--- | :--- | :--- | :---: |
| **Homepage weight (`index.html`)** | `415.8 KB` (`8.1 KB` HTML + `123.8 KB` CSS + `45.5 KB` JS + `238.4 KB` for 15 WebP thumbs) | `< 500 KB`, zero frameworks | PASS |
| **Catalog weight (`catalog.html`)** | `333.8 KB` normal (`12` WebP thumbs); **`150.7 KB`** in Lite Mode (`54.9%` saved) | Ultra-lightweight text option | PASS |
| **Accessibility Hub weight (`accessibility.html`)** | **`153.4 KB`** total (`0` images) | Fast on 3G / rural links | PASS |
| **Walkthrough adaptive WebP (`solstice_f1`, 4 rooms)** | Desktop 2K: `1,695.2 KB` (`1,429.3 KB` media) vs. Mobile `1440px`: **`746.0 KB`** (`480.2 KB` media) — **`66.4%` media saved (`56.0%` total)** | `>= 50%` mobile image savings | PASS |
| **Desktop (`1280×800`) horizontal overflow** | `0px` (`wheelX = 0`) on **8/8 pages** | `0px` | PASS |
| **Tablet (`768×1024`) horizontal overflow** | `0px` (`wheelX = 0`) on **8/8 pages** | `0px` | PASS |
| **Mobile (`390×844`) horizontal overflow** | `0px` (`wheelX = 0`) on **8/8 pages** (including `account.html` and `admin.html` after wrap fix) | `0px` | PASS |
| **Mobile touch targets & hamburger menu** | `#site-menu-toggle` (`44×44px`, `aria-expanded` flips cleanly), `#oku-fab-btn` (`44×44px`), `.hotspot-btn` (`52×52px`), `.cart-qty-btn` & `.room-thumb-delete` (`44×44px`) | `>= 44×44px` | PASS |
| **WCAG AA contrast ratios** | Day `#141311`/`#ffffff` = `18.7:1`, muted = `7.2:1`; Night `#f5f2eb`/`#1b1916` = `15.8:1`, muted = `8.3:1`; brass on dark = `8.9:1` | `>= 4.5:1` | PASS |
| **OKU persistence & landmarks** | High-Contrast (`data-oku-contrast="high"`) and `115%` text persisted across reload; Reset restored defaults; `.skip-link`, `1` `<h1>`, `0` missing `alt`, modal Tab focus trap verified | Full WCAG AA & OKU control | PASS |

---

## Section 6: Key achievements, honest limitations, future work, and figure assets

### Key achievements
- Built a 19,240-line, zero-framework full-stack application connecting 8 pages, 14 PostgreSQL 18 tables, 39 indexes, and 12 custom WebGL2 room shaders.
- Verified zero console errors, zero broken images, and zero horizontal overflow across all 8 pages and all 3 viewports (`390×844`, `768×1024`, `1280×800`).
- Cut mobile room image transfer by 66.4% through adaptive WebP encoding and added a persistent OKU Accessibility widget, Day/Night themes, a `150.7 KB` Lite Mode catalog, and a live database-backed SDG 9.c Community Feedback Tracker.

### Honest technical limitations
1. **Simulated online payment gateway:** Card checkout validates Luhn digits and expiry dates, stores masked metadata (`last4` + `tok_...`), and records `payment_transactions`, without calling an external payment processor such as Stripe.
2. **Uncompressed static text responses:** `server.py` serves `css/app.css` (`123.8 KB`) and `js/*.js` without HTTP `gzip`/`brotli` compression or build-time minification. Putting Nginx or a gzip handler in front would cut CSS/JS transfer by roughly 75%.
3. **No login rate limiting or account lockout:** Failed logins are rejected cleanly with `401`, and `scrypt` slows brute-force attempts, but per-IP rate limiting is not implemented in `server.py`.
4. **Admin table pagination:** `catalog.html` uses SQL `LIMIT/OFFSET` pagination (`12/page`), whereas the Admin `Orders` and `Customers` tables load all rows at once.
5. **Visual audio/transcript layer:** Walkthrough rooms have keyboard navigation, reduced-motion fallbacks, and the text-first `catalog.html` alternative, but individual rooms do not yet store spoken audio descriptions.

### Future enhancements
1. Add transparent HTTP `gzip` response compression and CSS/JS minification to shrink initial page transfer even further on 2G/3G networks.
2. Connect `POST /api/checkout` to a real sandbox payment webhook (Stripe or FPX) with automated invoice emails.
3. Add per-IP rate limiting on `/api/auth/login` and `/api/feedback`, plus SQL pagination on Admin order and customer tables.
4. Allow admins to record per-room text descriptions or audio narration tracks for blind visitors inside `floor_media`.

### Verified screenshot assets for report figures (`screenshot/`)
All 38 live-captured PNG figures are stored in `/home/kali/web_final_project/screenshot/` and indexed in `screenshot/INDEX.md`:
- **Storefront (`01`–`06`):** `01_storefront_day_boulevard.png`, `02_storefront_night_boulevard.png`, `03_storefront_skyline_view.png`, `04_storefront_building_cutaway.png`, `05_storefront_oku_panel_open.png`, `06_storefront_high_contrast.png`
- **WebGL2 Walkthrough (`07`–`10`):** `07_walkthrough_room_view.png`, `08_walkthrough_hotspot_tooltip.png`, `09_walkthrough_product_modal.png`, `10_walkthrough_end_cart_overlay.png`
- **Catalog (`11`–`13`):** `11_catalog_day.png`, `12_catalog_night.png`, `13_catalog_lite_mode.png`
- **SDG 9.c Accessibility Hub (`14`–`16`):** `14_accessibility_sdg9_day.png`, `15_accessibility_feedback_tracker.png`, `16_accessibility_night.png`
- **About, Contact & Account (`17`–`20`):** `17_about_day.png`, `18_contact_day.png`, `19_account_day.png`, `20_account_night.png`
- **Studio Admin Panel (`20b`, `21`–`31`):** `20b_admin_login_gate.png`, `21_admin_studio_hotspots_day.png`, `22_admin_studio_room_gallery.png`, `23_admin_inspector_floor_style.png`, `24_admin_inspector_building.png`, `25_admin_studio_night.png`, `26_admin_modal_new_building.png`, `27_admin_modal_new_floor.png`, `28_admin_tab_sales_orders.png`, `29_admin_tab_customers.png`, `30_admin_tab_sdg9_feedback.png`, `31_admin_tab_admins.png`
- **Mobile Responsive `390×844` (`32`–`37`):** `32_mobile_storefront.png`, `33_mobile_hamburger_menu.png`, `34_mobile_walkthrough.png`, `35_mobile_catalog.png`, `36_mobile_accessibility.png`, `37_mobile_admin.png`
