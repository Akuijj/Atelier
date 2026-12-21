# Atelier — BIC21203 Mermaid Diagrams (Strict UML 2.5, DFD & ERD Standards)

## 1. System Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["Presentation Tier (Client Browser — Vanilla HTML5 / CSS3 / ES6+)"]
        Pages["8 HTML Pages\nindex, floor, catalog, accessibility,\nabout, contact, account, admin"]
        Shell["js/site-shell.js\nShared Nav/Footer, escapeHtml,\nAuto X-CSRF-Token, OKU & Night Mode"]
        Engine["3D & WebGL2 Engine\nbuilding.js, photo-gl.js, floor.js\n(12 GLSL Shaders + WebCodecs/2D Fallback)"]
        Views["Page Controllers\ncatalog.js, accessibility.js,\naccount.js, admin.js"]
    end

    subgraph Server["Application Tier (Python 3.14.7)"]
        API["server.py\nThreadingHTTPServer\nREST Router, Security Headers,\nDouble-Submit CSRF, RBAC Guards"]
        Media["FFmpeg 8.1.2 Worker\nThreadPoolExecutor\n2K / 1440px Mobile / 480px Thumb WebP"]
        DAL["db.py\npsycopg 3.3.10 + ConnectionPool\nscrypt Auth, Sessions, ACID Queries"]
    end

    subgraph Storage["Data & Media Tier"]
        PG[("PostgreSQL 18.7 (Docker)\n14 Tables (3NF), 16 FKs, 39 Indexes")]
        FS[("Local WebP Storage\nfloors/<slug>/rooms,\nrooms_mobile, thumbs")]
        JSON[("Atomic JSON Snapshot\ndata/hotspots.json")]
    end

    Pages --> Shell
    Pages --> Engine
    Pages --> Views
    Client -->|"HTTP/JSON + Cookies + X-CSRF-Token"| API
    API -->|"JSON / HTML / WebP + Security Headers"| Client
    API -->|"Function Calls"| DAL
    API -->|"Subprocess Image Batch"| Media
    Media -->|"Write Encoded WebPs"| FS
    FS -->|"Serve Static WebPs"| API
    DAL -->|"Parameterized SQL"| PG
    PG -->|"Result Rows"| DAL
    DAL -->|"Sync Backup"| JSON
```

## 2. UML Use Case Diagram

```mermaid
flowchart LR
    Guest["«actor»\nGuest"]
    Customer["«actor»\nRegistered Customer"]
    Admin["«actor»\nAdministrator"]

    Customer -->|"generalizes"| Guest
    Admin -->|"generalizes"| Customer

    subgraph Boundary["Atelier Architectural Furniture Store"]
        UC1(["Browse Buildings & Cutaways"])
        UC2(["Explore Floor Walkthrough"])
        UC3(["Search Furniture Catalog"])
        UC4(["Adjust Theme & OKU Settings"])
        UC5(["Submit SDG 9.c Feedback"])
        UC6(["Track Feedback Status"])
        UC7(["Register Account"])
        UC8(["Log In"])

        UC9(["Manage Shopping Cart"])
        UC10(["Manage Delivery Addresses"])
        UC11(["Manage Payment Cards"])
        UC12(["Checkout & Place Order"])
        UC13(["Validate & Decrement Stock"])
        UC14(["Record Payment Transaction"])
        UC15(["View Order History"])
        UC16(["Log Out"])

        UC17(["Manage Buildings & Floors"])
        UC18(["Manage Floor Room Images"])
        UC19(["Encode Adaptive WebP Media"])
        UC20(["Configure Hotspots & Shaders"])
        UC21(["Manage Orders & Sales KPIs"])
        UC22(["Inspect Customer History"])
        UC23(["Moderate SDG 9.c Feedback"])
        UC24(["Create Admin Account"])
    end

    Guest --- UC1
    Guest --- UC2
    Guest --- UC3
    Guest --- UC4
    Guest --- UC5
    Guest --- UC6
    Guest --- UC7
    Guest --- UC8

    Customer --- UC9
    Customer --- UC10
    Customer --- UC11
    Customer --- UC12
    Customer --- UC15
    Customer --- UC16

    Admin --- UC17
    Admin --- UC18
    Admin --- UC20
    Admin --- UC21
    Admin --- UC22
    Admin --- UC23
    Admin --- UC24

    UC7 -. "«extend» [if guest]" .-> UC9
    UC8 -. "«extend» [if guest]" .-> UC9
    UC12 -. "«include»" .-> UC13
    UC12 -. "«include»" .-> UC14
    UC18 -. "«include»" .-> UC19

    classDef actorBox fill:#f4f2ec,stroke:#141311,stroke-width:1.5px,color:#141311
    class Guest,Customer,Admin actorBox
```

## 3. UML Activity Diagram (Customer Shopping & 3-Step Checkout)

```mermaid
flowchart TD
    subgraph CustomerLane["Customer (Browser)"]
        Start((" "))
        A1("Browse Building Cutaway or Catalog")
        A2("Inspect Furniture Specs & Price")
        A3("Click Add to Cart")
        A4("Open Sign Up / Log In Form")
        A5("Submit Credentials")
        A6("Display Inline Validation Alert")
        A7("Step 1: Review Cart & Quantities")
        A8("Step 2: Select or Add Address & Masked Card")
        A9("Click Pay & Place Order")
        A10("Display Stock Error Notice")
        A11("Step 3: View ORD-YYYYMMDD-XXXXXX Receipt")
        End(((" ")))
    end

    subgraph ServerLane["Application Server (server.py)"]
        S1{"[Valid CSRF &\nAuthenticated?]"}
        S2{"[Credentials\nValid?]"}
        S3("Issue HttpOnly Session Cookie")
        S4("Invoke Transactional Checkout")
    end

    subgraph DBLane["PostgreSQL Database (db.py)"]
        D1("Upsert cart_items Row")
        D2("BEGIN TX: Verify Ownership & FOR UPDATE Lock")
        D3{"[stock_qty >=\nquantity?]"}
        D4("ROLLBACK Transaction")
        D5("Insert orders, order_items, payment_transactions;\nDecrement stock_qty; Clear cart_items; COMMIT")
    end

    Start --> A1 --> A2 --> A3 --> S1
    S1 -- "[Unauthenticated (401)]" --> A4 --> A5 --> S2
    S2 -- "[Invalid]" --> A6 --> A4
    S2 -- "[Valid]" --> S3 --> D1
    S1 -- "[Authenticated]" --> D1
    D1 --> A7 --> A8 --> A9 --> S4 --> D2 --> D3
    D3 -- "[Insufficient Stock]" --> D4 --> A10 --> A7
    D3 -- "[Stock Sufficient]" --> D5 --> A11 --> End

    style Start fill:#141311,stroke:#141311
    style End fill:#141311,stroke:#141311,stroke-width:3px
```

## 4. Context Diagram (DFD Top-Level)

```mermaid
flowchart LR
    Guest["Guest"]
    Customer["Registered Customer"]
    Admin["Administrator"]
    System(("0\nAtelier Interactive\nFurniture Store\nSystem"))

    Guest -->|"Browse & Search Queries"| System
    Guest -->|"Registration Data"| System
    Guest -->|"Theme & OKU Preferences"| System
    Guest -->|"Public SDG 9.c Feedback & Code Lookup"| System
    System -->|"3D Facades, WebGL2 Walkthrough & Catalog"| Guest
    System -->|"AT-XXXX Tracking Status & Replies"| Guest

    Customer -->|"Login Credentials"| System
    Customer -->|"Cart, Address, Masked Card & Checkout Requests"| System
    System -->|"Authenticated Session & Cart State"| Customer
    System -->|"Order Confirmation & Order History"| Customer

    Admin -->|"Admin Credentials"| System
    Admin -->|"Building, Floor, Room Media & Hotspot Updates"| System
    Admin -->|"Order Status & SDG 9.c Feedback Replies"| System
    System -->|"Studio CMS Workspace & Sales KPIs"| Admin
    System -->|"Customer History & Feedback Queue"| Admin
```

## 5. Level 0 Data Flow Diagram (DFD)

```mermaid
flowchart TB
    Guest["Guest"]
    Customer["Registered Customer"]
    Admin["Administrator"]

    P1(("1.0\nAuthenticate\nUsers & Roles"))
    P2(("2.0\nServe Storefront,\nCatalog & Walkthrough"))
    P3(("3.0\nProcess Cart &\nCheckout"))
    P4(("4.0\nManage SDG 9.c\nFeedback & Tracking"))
    P5(("5.0\nManage CMS &\nEncode Media"))
    P6(("6.0\nGenerate Sales &\nCRM Reports"))

    D1[("D1: PostgreSQL 18\n(14 Tables)")]
    D2[("D2: Local WebP\nMedia Storage")]
    D3[("D3: JSON Snapshot\n(hotspots.json)")]

    Guest -->|"Registration Data"| P1
    Customer -->|"Login Credentials"| P1
    Admin -->|"Admin Credentials"| P1
    P1 -->|"Session Cookie & Profile"| Customer
    P1 -->|"Admin Session"| Admin
    P1 -->|"User & Session Writes"| D1
    D1 -->|"Credential & Session Records"| P1

    Guest -->|"Browse, Search & OKU Prefs"| P2
    P2 -->|"3D Facades, WebGL2 & Catalog"| Guest
    D1 -->|"Buildings, Floors, Media & Items"| P2
    D2 -->|"2K / Mobile / Thumb WebPs"| P2

    Customer -->|"Cart, Address, Card & Checkout Data"| P3
    P3 -->|"Cart State & Order Receipt"| Customer
    P3 -->|"Orders, Stock Updates & Transactions"| D1
    D1 -->|"Cart, Stock & Order History"| P3

    Guest -->|"SDG 9.c Feedback & Code Lookup"| P4
    P4 -->|"AT-XXXX Status & Studio Replies"| Guest
    Admin -->|"Feedback Status & Replies"| P4
    P4 -->|"Feedback Queue"| Admin
    P4 -->|"Feedback & Seed Flag Writes"| D1
    D1 -->|"Feedback Records"| P4

    Admin -->|"Buildings, Floors, Room Images & Hotspots"| P5
    P5 -->|"Studio CMS State"| Admin
    P5 -->|"Catalog, Media & Settings Writes"| D1
    D1 -->|"Existing Floor & Media Metadata"| P5
    P5 -->|"Encoded 2K / Mobile / Thumb WebPs"| D2
    P5 -->|"Atomic Catalog Backup"| D3

    Admin -->|"Order Status Updates & CRM Filter"| P6
    P6 -->|"Sales KPIs & Customer History"| Admin
    P6 -->|"Order Status Updates"| D1
    D1 -->|"Aggregated Orders, Items & Users"| P6
```

## 6. Sitemap & Navigation Diagram

```mermaid
flowchart TD
    Root["1.0 index.html\nStorefront (Boulevard / District)"]

    subgraph Level1["Primary Navigation Pages (Shared Header & Footer)"]
        P2["2.0 catalog.html\nLightweight Furniture Catalog"]
        P3["3.0 about.html\nArchitecture & Materials"]
        P4["4.0 accessibility.html\nSDG 9.c Hub & Feedback Tracker"]
        P5["5.0 contact.html\nShowrooms & Inquiries"]
        P6["6.0 account.html\nCustomer Portal (Auth / Orders / Cards)"]
        P7["7.0 admin.html\nStudio Admin Panel (Role: Admin)"]
    end

    subgraph Level2["Child Views & Sub-Panels"]
        C1["1.1 /?building=id\n3D Cutaway Building View"]
        C2["8.0 floor.html?floor=id\nWebGL2 Walkthrough + 3-Step Checkout"]
        C3["7.1 Floors & Hotspots\n(3-Tab Studio Inspector)"]
        C4["7.2 Sales & Orders\n7.3 Customers | 7.4 SDG 9 Feedback | 7.5 Admins"]
    end

    Root --> P2
    Root --> P3
    Root --> P4
    Root --> P5
    Root --> P6
    Root -.->|"If role=admin"| P7

    Root --> C1
    C1 -->|"Select Floor"| C2
    P2 -.->|"View in 3D Room"| C2
    P2 -.->|"Guest Add to Cart"| P6
    C2 -.->|"Order History"| P6
    C2 -.->|"Top Nav Pill"| P4
    P5 -.->|"Track Inquiry"| P4

    P7 --> C3
    P7 --> C4
    C3 -.->|"Preview Floor"| C2
```

## 7. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    buildings {
        text id PK
        text name
        text purpose
        text description
        text facade_style
        integer display_order
        boolean is_published
        timestamptz created_at
        timestamptz updated_at
    }

    floors {
        text id PK
        text building_id FK
        text label
        integer display_order
        text mode
        text frame_dir
        text video_src
        text room_dir
        text mobile_room_dir
        integer frame_count
        text transition_style
        jsonb transition_config
        boolean managed
        timestamptz created_at
        timestamptz updated_at
    }

    floor_media {
        bigserial id PK
        text floor_id FK
        text media_type
        integer sort_order
        text file_path
        integer frame_number
        double_precision focal_x
        double_precision focal_y
    }

    furniture_items {
        text id PK
        text floor_id FK
        integer frame_number
        double_precision pos_x
        double_precision pos_y
        text name
        integer price_cents
        text material
        text dimensions
        text description
        integer stock_qty
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    users {
        bigserial id PK
        text full_name
        text email UK
        text phone
        text password_hash
        text role
        boolean is_active
        timestamptz created_at
        timestamptz last_login_at
    }

    sessions {
        text token_hash PK
        bigint user_id FK
        timestamptz expires_at
        timestamptz created_at
        text user_agent
    }

    addresses {
        bigserial id PK
        bigint user_id FK
        text label
        text recipient_name
        text phone
        text street_line1
        text street_line2
        text city
        text state_region
        text postal_code
        text country
        text delivery_notes
        boolean is_default
        timestamptz created_at
    }

    payment_methods {
        bigserial id PK
        bigint user_id FK
        text cardholder_name
        text card_brand
        char_4 last4
        smallint exp_month
        smallint exp_year
        text payment_token UK
        boolean is_default
        timestamptz created_at
    }

    cart_items {
        bigserial id PK
        bigint user_id FK
        text furniture_id FK
        integer quantity
        timestamptz added_at
    }

    orders {
        bigserial id PK
        text order_number UK
        bigint user_id FK
        bigint address_id FK
        bigint payment_method_id FK
        jsonb shipping_snapshot
        jsonb payment_snapshot
        integer subtotal_cents
        integer shipping_cents
        integer total_cents
        text status
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        bigserial id PK
        bigint order_id FK
        text furniture_id FK
        text floor_label_snapshot
        text item_name_snapshot
        integer unit_price_cents
        integer quantity
        integer line_total_cents
    }

    payment_transactions {
        bigserial id PK
        bigint order_id FK
        bigint user_id FK
        integer amount_cents
        char_3 currency
        text card_brand
        char_4 card_last4
        text provider_ref UK
        text status
        timestamptz created_at
    }

    community_feedback {
        bigserial id PK
        text tracking_code UK
        bigint user_id FK
        text category
        text reporter_name
        text reporter_email
        text page_url
        text subject
        text message
        text status
        text admin_response
        timestamptz created_at
        timestamptz updated_at
    }

    app_settings {
        text key PK
        text value
        timestamptz updated_at
    }

    buildings |o--o{ floors : "contains"
    floors ||--o{ floor_media : "stores"
    floors ||--o{ furniture_items : "displays"
    users ||--o{ sessions : "maintains"
    users ||--o{ addresses : "saves"
    users ||--o{ payment_methods : "vaults"
    users ||--o{ cart_items : "holds"
    furniture_items ||--o{ cart_items : "appears in"
    users ||--o{ orders : "places"
    addresses |o--o{ orders : "receives"
    payment_methods |o--o{ orders : "pays for"
    orders ||--o{ order_items : "consists of"
    furniture_items |o--o{ order_items : "referenced by"
    orders ||--o{ payment_transactions : "settled by"
    users ||--o{ payment_transactions : "billed in"
    users |o--o{ community_feedback : "submits"
```
