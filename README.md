<div align="center">

<br />

# A T E L I E R

### Interactive Architectural Furniture Store · WebGL2 Walkthroughs · UN SDG 9.c Inclusive Design

*Explore procedural 3D architectural buildings, glide through 12 custom WebGL2 room shaders, shop via glowing glass hotspots, and experience a zero-framework store engineered for WCAG 2.1 AA accessibility and low-bandwidth networks.*

<br />

![Vanilla Stack](https://img.shields.io/badge/Frontend-HTML5_%C2%B7_CSS3_%C2%B7_ES6%2B-141311?style=for-the-badge)
![WebGL2](https://img.shields.io/badge/WebGL2-12_GLSL_Shaders-A16207?style=for-the-badge)
![Python](https://img.shields.io/badge/Backend-Python_3.14-2E2A24?style=for-the-badge)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_18-14_Tables_(3NF)-141311?style=for-the-badge)
![WCAG](https://img.shields.io/badge/WCAG_2.1_AA-OKU_Ready-A16207?style=for-the-badge)
![SDG 9.c](https://img.shields.io/badge/UN_SDG_9-Target_9.c-5D574E?style=for-the-badge)

<br />

[Interface Gallery](#interface-gallery) ·
[Highlights](#highlights) ·
[Architecture](#system-architecture) ·
[Pages](#all-8-connected-pages) ·
[WebGL2 Engine](#webgl2-walkthrough-engine) ·
[SDG 9.c & OKU](#sdg-9c-and-oku-inclusion) ·
[Security](#security-defense-in-depth) ·
[Database](#postgresql-18-database) ·
[Quick Start](#quick-start)

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/01_storefront_day.webp" alt="Atelier 3D Architectural Boulevard — Day Mode" width="100%" />
      <sub><strong>3D Architectural Boulevard</strong> · Day Mode</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/02_storefront_night.webp" alt="Atelier 3D Architectural Boulevard — Night Mode" width="100%" />
      <sub><strong>3D Architectural Boulevard</strong> · Night Mode</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/03_building_cutaway.webp" alt="Solstice Living Pavilion — GPU FLIP Building Cutaway" width="100%" />
      <sub><strong>GPU FLIP Building Cutaway</strong> · Solstice Living Pavilion</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/04_walkthrough_hotspots.webp" alt="WebGL2 Room Walkthrough with Glowing Glass Hotspots and Price Tooltip" width="100%" />
      <sub><strong>WebGL2 Room Walkthrough</strong> · Glass Hotspots &amp; Price Tooltip</sub>
    </td>
  </tr>
</table>

</div>

<br />

---

## At a Glance

| Metric | Verified Live Result |
| :--- | :--- |
| **Frontend Architecture** | **100% Vanilla** HTML5, CSS3 (`5,731` lines), ES6+ JS (`8` modules) — **zero** frontend framework bundles |
| **Connected Pages** | **8 distinct pages** with shared auth-aware header/footer, zero orphan routes, zero dead links |
| **WebGL2 Visual Engine** | **12 single-pass GLSL ES 3.00 shaders**, `4` motion feels, `4` dwell motions, Canvas 2D & WebCodecs fallbacks |
| **Mobile Bandwidth Savings** | **65.7%–75.7%** room media reduction (`66.4%` on Solstice Floor 1) via adaptive `1440×810` WebP delivery |
| **Low-Bandwidth Footprint** | **150.7 KB** Lite Mode Catalog · **153.4 KB** SDG 9.c Hub · **415.8 KB** Full 3D Storefront |
| **Database Layer** | **PostgreSQL 18.7** (Docker) · **14 normalized tables (3NF)** · **16 FKs** · **39 indexes** · ACID `FOR UPDATE` checkout |
| **Responsive & Accessible** | **0 px** horizontal overflow across `390px`, `768px`, and `1280px` · `>= 44×44 px` mobile touch targets · Day & Night themes |

---

## Interface Gallery

Every page, theme, interactive overlay, Studio Admin workspace tab, and mobile viewport captured live on `http://localhost:8080/` (**35 UI views total**, encoded as crisp WebP under [`docs/screenshots/`](docs/screenshots/)).

### 1. Storefront Accessibility Modes & Walkthrough Overlays (`index.html`, `floor.html`)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/05_storefront_oku_panel.webp" alt="Storefront with OKU Accessibility Panel Open" width="100%" />
      <sub><strong>Persistent OKU Toolbar</strong> · Text Scale, Night, High-Contrast, Motion &amp; Lite Mode</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/06_storefront_high_contrast.webp" alt="Storefront in WCAG AAA High-Contrast Mode" width="100%" />
      <sub><strong>High-Contrast Mode</strong> · Enhanced Borders &amp; Maximum Legibility</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/07_walkthrough_product_modal.webp" alt="Curated Furniture Detail Modal" width="100%" />
      <sub><strong>Furniture Detail Modal</strong> · Material, Dimensions, Price &amp; Add to Cart</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/08_walkthrough_cart_overlay.webp" alt="End-of-Floor 3-Step Cart and Checkout Overlay" width="100%" />
      <sub><strong>End-of-Floor 3-Step Checkout</strong> · 01 Cart → 02 Checkout → 03 Confirmed</sub>
    </td>
  </tr>
</table>

### 2. Lightweight Catalog & UN SDG 9.c Digital Inclusion (`catalog.html`, `accessibility.html`)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/09_catalog_day.webp" alt="Curated Furniture Catalog — Day Mode" width="100%" />
      <sub><strong>Curated Furniture Catalog (Day)</strong> · Live Search, Building Filter, Sort &amp; Pagination</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/10_catalog_night.webp" alt="Curated Furniture Catalog — Night Mode" width="100%" />
      <sub><strong>Curated Furniture Catalog (Night)</strong> · Obsidian Cards &amp; Warm Brass Accents</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/11_catalog_lite_mode.webp" alt="Catalog in Low-Bandwidth Lite Mode" width="100%" />
      <sub><strong>Low-Bandwidth Lite Mode</strong> · 150.7 KB Text-First Directory (54.9% Smaller)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/12_accessibility_day.webp" alt="UN SDG 9.c Accessibility and Low-Bandwidth Hub — Day Mode" width="100%" />
      <sub><strong>SDG 9.c Accessibility Hub (Day)</strong> · Inline OKU Controls &amp; AT-9001 Public Tracker</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/13_accessibility_night.webp" alt="UN SDG 9.c Accessibility and Low-Bandwidth Hub — Night Mode" width="65%" />
      <br />
      <sub><strong>SDG 9.c Accessibility Hub (Night)</strong> · Persistent Dark Theme &amp; Community Feedback Portal</sub>
    </td>
  </tr>
</table>

### 3. Editorial Pages & Customer Portal (`about.html`, `contact.html`, `account.html`)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/14_about_day.webp" alt="About Atelier Architecture and Materials" width="100%" />
      <sub><strong>About Atelier</strong> · Architectural Philosophy, Material Swatches &amp; SDG 9.c Mission</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/15_contact_day.webp" alt="Contact Atelier Studio and Flagship Showrooms" width="100%" />
      <sub><strong>Contact &amp; Showrooms</strong> · Step-Free OKU Access Notes &amp; DB-Backed Inquiry Form</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/16_account_day.webp" alt="Customer Account Portal — Day Mode" width="100%" />
      <sub><strong>Customer Portal (Day)</strong> · Order History, Delivery Addresses &amp; Masked Cards</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/17_account_night.webp" alt="Customer Account Portal — Night Mode" width="100%" />
      <sub><strong>Customer Portal (Night)</strong> · Persistent Dark Theme Across Account Views</sub>
    </td>
  </tr>
</table>

### 4. Studio Admin Control Panel (`admin.html` — All 5 Tabs, 3 Inspector Modes & Modals)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/18_admin_login_gate.webp" alt="Admin RBAC Sign-In Gate" width="100%" />
      <sub><strong>Admin Sign-In Gate</strong> · Server-Side Role Guard (HTTP 401 / 403)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/19_admin_studio_hotspots_day.webp" alt="Studio Admin Canvas-First Hotspots Workspace — Day Mode" width="100%" />
      <sub><strong>Studio Workspace (Day)</strong> · Draggable Hotspot Pins &amp; Hotspots Inspector</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/20_admin_studio_night.webp" alt="Studio Admin Canvas-First Hotspots Workspace — Night Mode" width="100%" />
      <sub><strong>Studio Workspace (Night)</strong> · High-Contrast Dark Editorial CMS</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/21_admin_room_gallery.webp" alt="Unlimited Floor Plan Images Gallery" width="100%" />
      <sub><strong>Floor Plan Images Gallery</strong> · Unlimited Photo Uploads &amp; Safe Single-Room Removal</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/22_admin_inspector_floor_style.webp" alt="Floor and Style Inspector Tab" width="100%" />
      <sub><strong>Floor &amp; Style Inspector</strong> · 12 WebGL2 Shaders, Motion Feel, Dwell &amp; Focal Target</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/23_admin_inspector_building.webp" alt="Building Settings Inspector Tab" width="100%" />
      <sub><strong>Building Inspector</strong> · Facade Style, Category, Reorder &amp; Cascade Delete</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/24_admin_modal_new_building.webp" alt="Create New Building Modal" width="100%" />
      <sub><strong>Create New Building Modal</strong> · 5 Architectural Facade Styles</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/25_admin_modal_new_floor.webp" alt="Create New Floor Modal" width="100%" />
      <sub><strong>Create New Floor Modal</strong> · Unlimited Room Photos or Video Upload</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/26_admin_tab_sales_orders.webp" alt="Admin Sales KPIs and Orders Tab" width="100%" />
      <sub><strong>Sales &amp; Orders Tab</strong> · Live Revenue KPIs, Order Status Filter &amp; Sold Breakdown</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/27_admin_tab_customers.webp" alt="Admin Customers CRM Tab" width="100%" />
      <sub><strong>Customers CRM Tab</strong> · Searchable Directory &amp; Per-Customer History Drawer</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/28_admin_tab_sdg9_feedback.webp" alt="Admin SDG 9 Feedback Moderation Tab" width="100%" />
      <sub><strong>SDG 9 Feedback Tab</strong> · Public Accessibility Report Queue &amp; Official Replies</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/29_admin_tab_admins.webp" alt="Admin Accounts Management Tab" width="100%" />
      <sub><strong>Admins Tab</strong> · Administrator Roster &amp; New Admin Creation</sub>
    </td>
  </tr>
</table>

### 5. Mobile Responsive Views (`390×844 px` · 0 px Horizontal Overflow)

<table>
  <tr>
    <td width="33.3%" align="center">
      <img src="docs/screenshots/30_mobile_storefront.webp" alt="Mobile Storefront at 390x844" width="100%" />
      <sub><strong>Mobile Storefront</strong></sub>
    </td>
    <td width="33.3%" align="center">
      <img src="docs/screenshots/31_mobile_hamburger_menu.webp" alt="Mobile Hamburger Navigation Menu" width="100%" />
      <sub><strong>Collapsible Menu (44×44 px)</strong></sub>
    </td>
    <td width="33.3%" align="center">
      <img src="docs/screenshots/32_mobile_walkthrough.webp" alt="Adaptive Mobile WebGL2 Walkthrough" width="100%" />
      <sub><strong>Mobile Walkthrough (1440px)</strong></sub>
    </td>
  </tr>
  <tr>
    <td width="33.3%" align="center">
      <img src="docs/screenshots/33_mobile_catalog.webp" alt="Mobile Furniture Catalog" width="100%" />
      <sub><strong>Mobile Catalog</strong></sub>
    </td>
    <td width="33.3%" align="center">
      <img src="docs/screenshots/34_mobile_accessibility.webp" alt="Mobile UN SDG 9.c Accessibility Hub" width="100%" />
      <sub><strong>Mobile SDG 9.c Hub</strong></sub>
    </td>
    <td width="33.3%" align="center">
      <img src="docs/screenshots/35_mobile_admin.webp" alt="Mobile Studio Admin Panel" width="100%" />
      <sub><strong>Mobile Admin CMS</strong></sub>
    </td>
  </tr>
</table>

---

## Highlights

Most online furniture stores force an uncomfortable trade-off: **flat 2D product grids** strip away spatial scale and lighting, while **heavy 3D mesh showrooms** ship multi-megabyte bundles that fail on rural connections and lock out persons with disabilities (OKU).

**Atelier solves both at once:**

- **Procedural 3D Architectural Boulevard (`index.html`):** Browse multi-building facades rendered purely in CSS3 across `5` architectural styles (`concrete_timber`, `travertine_brass`, `charcoal_steel`, `terracotta_plaster`, `nordic_chalk`), complete with live search, category filter pills, `Street` / `Skyline` density toggle, and GPU-accelerated FLIP zoom into floor cutaways.
- **Cinematic WebGL2 Room Walkthrough (`floor.html`):** Scroll smoothly through high-resolution local WebP rooms with `12` custom GLSL shaders. Reaching a curated frame automatically pauses scroll motion, illuminates shimmering glass hotspots with hover price tooltips, and lets shoppers open specs, add to cart, and complete a 3-step transactional checkout at the end of the floor.
- **Full-Stack Canvas-First Studio Admin (`admin.html`):** Manage buildings, floors, unlimited room photo uploads (parallel FFmpeg WebP encoding into `2560×1440` 2K, `1440×810` mobile, and `480×270` thumbs), single-room deletion with automatic hotspot re-indexing, drag-and-drop hotspot placement, live WebGL2 style editing, sales KPIs, customer CRM history, SDG 9.c feedback moderation, and admin accounts.
- **Dual-Mode Inclusion (UN SDG 9 · Target 9.c):** Every page includes a persistent **OKU Accessibility Toolbar** (High-Contrast, `115%` / `130%` text scaling, Reduced Motion, Low-Bandwidth Lite Mode) and **Day / Night** theme toggle, backed by a lightweight paginated text-first catalog (`catalog.html`) and a public database-backed feedback portal (`accessibility.html`) with instant `AT-XXXX` tracking codes.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Client Browser (Vanilla HTML5 · CSS3 · ES6+)"]
        Pages["8 HTML5 Pages\nindex · floor · catalog · accessibility\nabout · contact · account · admin"]
        Shell["js/site-shell.js\nShared Nav/Footer · escapeHtml()\nAuto X-CSRF-Token · Day/Night · OKU"]
        Engine["3D & WebGL2 Engine\nbuilding.js · photo-gl.js · floor.js\n12 GLSL Shaders + WebCodecs / 2D"]
        Pages --- Shell
        Pages --- Engine
    end

    subgraph Backend["Python 3.14 Backend"]
        Server["server.py\nThreadingHTTPServer · REST API\nDouble-Submit CSRF · RBAC · Headers"]
        DBMod["db.py\npsycopg 3.3 + ConnectionPool (2–12)\nscrypt Auth · ACID Transactions"]
        FFmpeg["FFmpeg 8.1.2 (libwebp)\nParallel 2K / 1440px Mobile /\n480px Thumbnail Encoder"]
        Server <--> DBMod
        Server --> FFmpeg
    end

    subgraph Persistence["Persistence Layer"]
        PG[("PostgreSQL 18.7 (Docker)\n14 Tables (3NF) · 16 FKs · 39 Indexes")]
        WebP[("Local WebP Storage\nfloors/*/rooms, rooms_mobile, thumbs")]
        Snap[("Atomic JSON Snapshot\ndata/hotspots.json")]
    end

    Client <-->|"HTTP/JSON · HttpOnly Cookie · X-CSRF-Token"| Server
    DBMod <--> PG
    DBMod --> Snap
    FFmpeg --> WebP
    WebP -.->|"Immutable Cache (86400s)"| Client
```

---

## All 8 Connected Pages

Every public page shares a consistent, keyboard-accessible header and footer injected by [`js/site-shell.js`](js/site-shell.js) with `aria-current="page"`, auth-aware links (`Log In` → `My Account` → `Admin`), Day/Night theme toggle, and floating OKU controls.

| # | Page & Clean Route | Purpose | Access Role |
| :-: | :--- | :--- | :--- |
| **1** | [`index.html`](index.html) (`/`) | Procedural 3D Architectural Boulevard, live search, category pills, Street/Skyline toggle & FLIP cutaway zoom | All users |
| **2** | [`floor.html`](floor.html) (`/floor.html?floor=<id>`) | Fullscreen WebGL2 walkthrough (`12` shaders), auto-pausing glass hotspots, detail modal & 3-step checkout | All *(cart/checkout require login)* |
| **3** | [`catalog.html`](catalog.html) (`/catalog`) | Low-bandwidth, screen-reader-friendly furniture directory with debounced search, building filter, sort & pagination | All users |
| **4** | [`accessibility.html`](accessibility.html) (`/accessibility`) | UN SDG 9.c Digital Inclusion Hub, inline OKU presets, public issue submission & live `AT-XXXX` tracker | All users |
| **5** | [`about.html`](about.html) (`/about`) | Architectural philosophy, natural material craftsmanship, and digital inclusion mission | All users |
| **6** | [`contact.html`](contact.html) (`/contact`) | Flagship showroom locations with step-free OKU access notes and database-backed studio inquiry form | All users |
| **7** | [`account.html`](account.html) (`/account`) | Guest Sign Up / Log In; authenticated Order History, Delivery Addresses & PCI-safe Masked Payment Cards | Guest / Customer / Admin |
| **8** | [`admin.html`](admin.html) (`/admin`) | 5-tab Canvas-First Studio CMS: `Floors & Hotspots`, `Sales & Orders`, `Customers`, `SDG 9 Feedback`, `Admins` | Admin only (`401`/`403` guard) |

---

## WebGL2 Walkthrough Engine

Instead of downloading multi-megabyte videos, [`js/photo-gl.js`](js/photo-gl.js) uploads room WebP textures to the GPU and renders **12 single-pass GLSL ES 3.00 fragment shaders** synchronized with damped virtual scroll physics in [`js/floor.js`](js/floor.js):

| Spatial & Camera | Architectural Surfaces | Optical & Light |
| :--- | :--- | :--- |
| `portal_dolly` — Architectural zoom portal | `fluted_glass` — Ribbed glass refraction | `focus_pull` — Cinema rack focus blur |
| `doorway_iris` — Framing iris reveal | `partition_wipe` — Sliding screen partition | `daylight_veil` — Soft sunlit crossfade *(auto Reduced-Motion mode)* |
| `corridor_turn` — Angled room turn | `louver_sweep` — Rotating architectural louvers | |
| `spatial_depth` — 2.5D pointer parallax | `horizon_glide` — Lateral panoramic glide | |
| `steadicam_pan` — Continuous camera pan | `vertical_elevator` — Vertical floor rise | |

- **Motion Customization:** Combine any shader with `4` motion feels (`architectural_flow`, `gallery_calm`, `cinema_dolly`, `snappy_editorial`), `4` dwell motions (`forward_dolly`, `lateral_pan`, `crane_arc`, `still_crisp`), `3` intensities (`subtle`, `cinematic`, `dramatic`), and optional scroll-velocity reactivity.
- **Automatic Graceful Fallbacks:** Automatically uses Canvas 2D when WebGL2 is unavailable, switches to `daylight_veil` + `still_crisp` under `prefers-reduced-motion` or OKU Reduced Motion, and switches to `1440×810` `rooms_mobile/` WebPs on mobile viewports (`<= 768px`) or Lite Mode.

---

## SDG 9.c and OKU Inclusion

Atelier directly implements **UN Sustainable Development Goal 9, Target 9.c** (*universal, affordable, and inclusive access to ICT and the Internet*):

- **Adaptive Low-Bandwidth Media:** Every uploaded room photo is encoded in parallel by FFmpeg (`libwebp`) into three tiers (`2560×1440` desktop 2K, `1440×810` mobile, and `480×270` preview thumbnails), cutting mobile room payloads by **65.7%–75.7%** and caching images immutably (`Cache-Control: public, max-age=86400, immutable`).
- **Text-First Lite Mode:** Enabling **Lite Mode** hides catalog thumbnails (`catalog.html` drops from `333.8 KB` to **`150.7 KB`**) and forces `rooms_mobile/` assets inside walkthroughs.
- **Persistent OKU Toolbar (`js/site-shell.js`):** Available from every page via the floating Accessibility button or inline on `accessibility.html`—persists **High-Contrast Mode**, **Text Size (`100%` / `115%` / `130%`)**, **Reduced Motion**, and **Lite Mode** in `localStorage`.
- **WCAG 2.1 AA Compliance:** Skip-to-main-content links on all 8 pages, strict single `<h1>` landmarks, explicit `<label for>`, `role="alert" aria-live="assertive"` validation feedback, visible `:focus-visible` outlines, modal Tab focus trapping (`handleFocusTrap()`), and `>= 44×44 px` mobile touch targets.
- **Public Community Feedback & Issue Tracker:** Visitors can report accessibility or connectivity barriers on `accessibility.html` (or studio inquiries on `contact.html`) **without creating an account**, receive an instant `AT-XXXX` tracking code, and publicly track Admin status updates (`open` → `in_review` → `resolved`) and official studio responses.

### Day & Night Editorial Palette

| Mode | Background | Card Surface | Primary Ink (Contrast) | Muted Ink (Contrast) | Burnished Brass (Contrast) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Day Mode** | `#eeede8` | `#ffffff` / `#f4f2ec` | `#141311` (`18.57:1`) | `#5d574e` (`7.15:1`) | `#a16207` (`4.92:1` on `#fff`) |
| **Night Mode** | `#12110f` | `#191714` / `#1d1b18` | `#f5f2eb` (`16.00:1`) | `#b8b0a3` (`8.33:1`) | `#d8b27c` (`9.01:1` on card) |

---

## Security Defense-in-Depth

| Layer | Implementation in Codebase |
| :--- | :--- |
| **Password Hashing** | Memory-hard `hashlib.scrypt(n=16384, r=8, p=1, dklen=32)` with 16-byte random salts & `hmac.compare_digest()` ([`db.py`](db.py)) |
| **Session Cookies** | 256-bit random tokens stored as **SHA-256 hashes** in `sessions` (14-day TTL), delivered via `HttpOnly; SameSite=Lax` cookies |
| **SQL Injection Defense** | **100% parameterized `%s` queries** via `psycopg` 3—zero SQL string interpolation across the entire backend |
| **XSS Defense** | Shared `AtelierShell.escapeHtml()` applied to 100% of dynamic/database strings before DOM insertion ([`js/site-shell.js`](js/site-shell.js)) |
| **CSRF Protection** | Double-Submit Cookie (`atelier_csrf` + auto-injected `X-CSRF-Token` header) verified with `hmac.compare_digest()` (`HTTP 403` on fail) |
| **RBAC & IDOR Protection** | `_require_auth()` (`401`), `_require_admin()` (`403`), and `WHERE user_id = %s` ownership checks on all cart, address, card, and order queries |
| **PCI-Safe Card Handling** | Local Luhn, expiry, and CVV validation; stores only `card_brand`, `last4`, and `tok_...` in `payment_methods` + `pay_...` in `payment_transactions` (never raw PAN/CVV) |
| **HTTP Headers & Errors** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, safe `realpath` upload deletion, and sanitized `500` responses |

---

## PostgreSQL 18 Database

The schema in [`schema.sql`](schema.sql) defines **14 normalized tables (3NF)** with **16 foreign keys**, **39 indexes** (`20` PK/Unique + `19` performance indexes including partial index `idx_furniture_floor_frame WHERE is_active = TRUE`), and strict `CHECK` constraints.

<details>
<summary><strong>View All 14 Database Tables &amp; Referential Rules</strong></summary>

<br />

| # | Table | Keys & Referential Integrity | Purpose |
| :-: | :--- | :--- | :--- |
| 1 | `buildings` | `PK id` | Multi-building catalog, architectural purpose & facade style |
| 2 | `floors` | `PK id`, `FK building_id -> buildings (CASCADE)` | Floor metadata, photo/video mode, `room_dir`, `mobile_room_dir`, WebGL2 JSONB config |
| 3 | `floor_media` | `PK id`, `FK floor_id -> floors (CASCADE)` | Ordered room WebPs, facade thumbnails & doorway focal coordinates |
| 4 | `furniture_items` | `PK id`, `FK floor_id -> floors (CASCADE)` | Shoppable glass hotspots, coordinates (`0..100`), price in cents & live stock |
| 5 | `users` | `PK id`, `UNIQUE LOWER(email)` | Registered customers & administrators with `scrypt` hashes |
| 6 | `sessions` | `PK token_hash`, `FK user_id -> users (CASCADE)` | SHA-256 hashes of active 14-day `HttpOnly` session tokens |
| 7 | `addresses` | `PK id`, `FK user_id -> users (CASCADE)` | Customer delivery addresses |
| 8 | `payment_methods` | `PK id`, `FK user_id -> users (CASCADE)`, `UQ payment_token` | PCI-safe masked card summaries (`brand`, `last4`, `tok_...`) |
| 9 | `cart_items` | `PK id`, `FK user_id/furniture_id (CASCADE)`, `UQ(user_id, furniture_id)` | Persistent signed-in customer shopping cart |
| 10 | `orders` | `PK id`, `UQ order_number`, `FK user_id (RESTRICT)`, `addr/pm (SET NULL)` | Immutable orders with JSONB `shipping_snapshot` & `payment_snapshot` |
| 11 | `order_items` | `PK id`, `FK order_id (CASCADE)`, `furniture_id (SET NULL)` | Frozen line-item name, floor label, unit price & subtotal snapshots |
| 12 | `payment_transactions` | `PK id`, `UQ provider_ref`, `FK order_id (CASCADE)`, `user_id (RESTRICT)` | Settlement audit records (`pay_...`, `USD`, `succeeded`/`failed`/`refunded`) |
| 13 | `community_feedback` | `PK id`, `UQ tracking_code`, `FK user_id (SET NULL)` | Public SDG 9.c accessibility reports, studio inquiries & admin replies |
| 14 | `app_settings` | `PK key` | One-time migration/seed flags so admin deletions persist across restarts |

</details>

<details>
<summary><strong>View Complete REST API Reference (server.py)</strong></summary>

<br />

| Area | Endpoints |
| :--- | :--- |
| **Public Storefront & Catalog** | `GET /api/health`, `GET /api/csrf`, `GET /api/config`, `GET /api/buildings`, `GET /api/buildings/<id>`, `GET /api/floors/<id>`, `GET /api/catalog` |
| **Authentication** | `GET /api/auth/me`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` |
| **Customer Cart & Checkout** | `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/<id>`, `DELETE /api/cart/items/<id>`, `POST /api/checkout` |
| **Customer Account Vault** | `GET/POST/DELETE /api/account/addresses`, `GET/POST/DELETE /api/account/cards`, `GET /api/account/orders` |
| **SDG 9.c Public Feedback** | `GET /api/feedback?code=AT-XXXX&category=...`, `POST /api/feedback` |
| **Admin CMS & Media** | `POST /api/config`, `POST/PATCH/DELETE /api/buildings*`, `POST /api/buildings/reorder`, `POST/DELETE /api/floors*`, `PATCH /api/floors/<id>/navigation`, `POST/DELETE /api/floors/<id>/rooms*`, `GET /api/jobs/<id>` |
| **Admin Sales, CRM & Moderation** | `GET /api/admin/overview`, `GET/PATCH /api/admin/orders*`, `GET /api/admin/customers*`, `GET/POST /api/admin/admins`, `GET/PATCH/DELETE /api/admin/feedback*` |

</details>

---

## Quick Start

### Prerequisites
- **Docker & Docker Compose** *(runs PostgreSQL 18 Alpine with persistent volume)*
- **Python 3.10+** *(tested on Python 3.14.7)*
- **FFmpeg** with `libwebp` *(for encoding newly uploaded room images in Admin CMS)*

### Run Locally in 3 Steps

```bash
# 1. Clone the repository
git clone https://github.com/Akuijj/Atelier.git
cd Atelier

# 2. Create a Python virtual environment & install PostgreSQL driver
python3 -m venv .venv
.venv/bin/pip install "psycopg[binary]" psycopg_pool

# 3. Launch PostgreSQL 18 + Atelier web server (auto-applies schema.sql & seeds catalog/admin)
./start.sh 8080
```

> [!NOTE]
> On first boot, `db.init_db()` automatically executes [`schema.sql`](schema.sql), seeds all **5 buildings, 14 floors, and 90 furniture items** from [`data/hotspots.json`](data/hotspots.json), seeds sample SDG 9.c reports (`AT-9001`, `AT-9002`), and creates the default administrator account.

### Local URLs
- **Storefront (3D Boulevard):** `http://localhost:8080/`
- **Lightweight Catalog:** `http://localhost:8080/catalog.html`
- **SDG 9.c & Accessibility Hub:** `http://localhost:8080/accessibility.html`
- **Customer Account Portal:** `http://localhost:8080/account.html`
- **Studio Admin Control Panel:** `http://localhost:8080/admin.html`

> [!TIP]
> **Default Test Credentials**
> - **Administrator:** `admin@store.local` / `Admin123!` *(auto-seeded on first boot)*
> - **Customer:** Register any new customer account on `account.html` or directly inside the `floor.html` Add-to-Cart modal.
> - **Testing on Android / LAN Devices (WSL2):** Run `scripts/expose_lan.ps1` from an elevated PowerShell prompt on Windows to forward port `8080` to your local Wi-Fi IP.

---

## Project Structure

```text
Atelier/
├── index.html, floor.html, catalog.html, accessibility.html,
│   about.html, contact.html, account.html, admin.html
├── css/
│   └── app.css                  # Master Atelier design system, Day/Night themes & OKU modes (5,731 lines)
├── js/
│   ├── site-shell.js            # Shared header/footer, escapeHtml(), auto X-CSRF-Token, Day/Night & OKU bar
│   ├── building.js              # Procedural 3D building facades, search/filter & GPU FLIP cutaway zoom
│   ├── photo-gl.js              # 12 single-pass GLSL ES 3.00 WebGL2 room transition shaders
│   ├── floor.js                 # Virtual scroll physics, hotspots, detail modal & 3-step checkout overlay
│   ├── catalog.js               # Paginated low-bandwidth furniture directory
│   ├── accessibility.js         # Public SDG 9.c feedback submission & AT-XXXX live tracker
│   ├── account.js               # Customer authentication, order history, addresses & masked cards
│   └── admin.js                 # 5-tab Canvas-First Studio CMS, media uploader, CRM & feedback moderation
├── docs/
│   └── screenshots/             # 35 verified live UI screenshots (Desktop, Night Mode, OKU, Admin & Mobile)
├── server.py                    # Python ThreadingHTTPServer, CSRF/RBAC guards, headers & FFmpeg worker
├── db.py                        # psycopg ConnectionPool, scrypt auth, ACID checkout & complex SQL analytics
├── schema.sql                   # 14-table PostgreSQL 18 DDL (3NF, 16 FKs, 39 indexes)
├── data/hotspots.json           # Atomic catalog seed & backup snapshot (5 buildings, 14 floors, 90 items)
├── floors/                      # Pre-encoded 2K desktop, 1440px mobile & 480px thumbnail WebP interiors
├── scripts/                     # Catalog builders, frame generators & WSL2 LAN port-forwarding helper
├── docker-compose.yml           # PostgreSQL 18 Alpine container definition
└── start.sh                     # One-command database health wait & server launcher
```

---

<div align="center">

<sub>Built for <strong>BIC21203 Web Development</strong> · Faculty of Computer Science and Information Technology (FSKTM), Universiti Tun Hussein Onn Malaysia (UTHM) · Aligned with <strong>UN SDG 9 (Target 9.c)</strong></sub>

</div>
