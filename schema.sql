-- =============================================================================
-- Interactive Architectural Furniture Store — PostgreSQL 18 Schema
-- =============================================================================

-- 0. Buildings (Multi-Building Architectural Catalog)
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
);

CREATE INDEX IF NOT EXISTS idx_buildings_display_order ON buildings (display_order);

-- 1. Floors (Dynamic Building Floors)
CREATE TABLE IF NOT EXISTS floors (
    id                TEXT PRIMARY KEY,
    building_id       TEXT REFERENCES buildings(id) ON DELETE CASCADE,
    label             TEXT NOT NULL,
    display_order     INTEGER NOT NULL,
    mode              TEXT NOT NULL CHECK (mode IN ('video', 'photos')),
    frame_dir         TEXT,
    video_src         TEXT,
    room_dir          TEXT,
    mobile_room_dir   TEXT,
    frame_count       INTEGER NOT NULL DEFAULT 1 CHECK (frame_count >= 1),
    transition_style  TEXT NOT NULL DEFAULT 'portal_dolly',
    transition_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    managed           BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_floors_display_order ON floors (display_order);

-- 2. Floor Media (Normalized room photos, building thumbs, preview frames)
CREATE TABLE IF NOT EXISTS floor_media (
    id              BIGSERIAL PRIMARY KEY,
    floor_id        TEXT NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    media_type      TEXT NOT NULL CHECK (media_type IN ('room', 'thumb', 'preview_frame')),
    sort_order      INTEGER NOT NULL,
    file_path       TEXT,
    frame_number    INTEGER,
    focal_x         DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    focal_y         DOUBLE PRECISION NOT NULL DEFAULT 0.5
);

CREATE INDEX IF NOT EXISTS idx_floor_media_lookup ON floor_media (floor_id, media_type, sort_order);

-- 3. Furniture Items (Shoppable circular glass hotspots placed on frames/rooms)
CREATE TABLE IF NOT EXISTS furniture_items (
    id              TEXT PRIMARY KEY,
    floor_id        TEXT NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    frame_number    INTEGER NOT NULL CHECK (frame_number >= 1),
    pos_x           DOUBLE PRECISION NOT NULL CHECK (pos_x >= 0 AND pos_x <= 100),
    pos_y           DOUBLE PRECISION NOT NULL CHECK (pos_y >= 0 AND pos_y <= 100),
    name            TEXT NOT NULL,
    price_cents     INTEGER NOT NULL CHECK (price_cents >= 0),
    material        TEXT NOT NULL DEFAULT '',
    dimensions      TEXT NOT NULL DEFAULT '',
    description     TEXT NOT NULL DEFAULT '',
    stock_qty       INTEGER NOT NULL DEFAULT 20 CHECK (stock_qty >= 0),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_furniture_floor_frame ON furniture_items (floor_id, frame_number) WHERE is_active = TRUE;

-- 4. Users (Both Customers & Administrators)
CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    full_name       TEXT NOT NULL,
    email           TEXT NOT NULL,
    phone           TEXT NOT NULL DEFAULT '',
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at   TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- 5. Sessions (HttpOnly cookie token hashes)
CREATE TABLE IF NOT EXISTS sessions (
    token_hash      TEXT PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at      TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_agent      TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);

-- 6. Delivery Addresses
CREATE TABLE IF NOT EXISTS addresses (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label           TEXT NOT NULL DEFAULT 'Home',
    recipient_name  TEXT NOT NULL,
    phone           TEXT NOT NULL,
    street_line1    TEXT NOT NULL,
    street_line2    TEXT NOT NULL DEFAULT '',
    city            TEXT NOT NULL,
    state_region    TEXT NOT NULL DEFAULT '',
    postal_code     TEXT NOT NULL DEFAULT '',
    country         TEXT NOT NULL,
    delivery_notes  TEXT NOT NULL DEFAULT '',
    is_default      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses (user_id);

-- 7. Payment Methods (PCI-Safe: masked metadata + vault token only, NEVER raw PAN/CVV)
CREATE TABLE IF NOT EXISTS payment_methods (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cardholder_name TEXT NOT NULL,
    card_brand      TEXT NOT NULL,
    last4           CHAR(4) NOT NULL,
    exp_month       SMALLINT NOT NULL CHECK (exp_month BETWEEN 1 AND 12),
    exp_year        SMALLINT NOT NULL CHECK (exp_year >= 2024),
    payment_token   TEXT NOT NULL UNIQUE,
    is_default      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_methods_user ON payment_methods (user_id);

-- 8. Persistent Authenticated Shopping Cart
CREATE TABLE IF NOT EXISTS cart_items (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    furniture_id    TEXT NOT NULL REFERENCES furniture_items(id) ON DELETE CASCADE,
    quantity        INTEGER NOT NULL CHECK (quantity > 0),
    added_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, furniture_id)
);

CREATE INDEX IF NOT EXISTS idx_cart_items_user ON cart_items (user_id);

-- 9. Orders (Immutable shipping & payment JSONB snapshots)
CREATE TABLE IF NOT EXISTS orders (
    id                  BIGSERIAL PRIMARY KEY,
    order_number        TEXT NOT NULL UNIQUE,
    user_id             BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    address_id          BIGINT REFERENCES addresses(id) ON DELETE SET NULL,
    payment_method_id   BIGINT REFERENCES payment_methods(id) ON DELETE SET NULL,
    shipping_snapshot   JSONB NOT NULL,
    payment_snapshot    JSONB NOT NULL,
    subtotal_cents      INTEGER NOT NULL CHECK (subtotal_cents >= 0),
    shipping_cents      INTEGER NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0),
    total_cents         INTEGER NOT NULL CHECK (total_cents >= 0),
    status              TEXT NOT NULL DEFAULT 'paid'
                        CHECK (status IN ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status, created_at DESC);

-- 10. Order Line Items (Immutable product/price snapshots)
CREATE TABLE IF NOT EXISTS order_items (
    id                    BIGSERIAL PRIMARY KEY,
    order_id              BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    furniture_id          TEXT REFERENCES furniture_items(id) ON DELETE SET NULL,
    floor_label_snapshot  TEXT NOT NULL,
    item_name_snapshot    TEXT NOT NULL,
    unit_price_cents      INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    quantity              INTEGER NOT NULL CHECK (quantity > 0),
    line_total_cents      INTEGER NOT NULL CHECK (line_total_cents >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_furniture ON order_items (furniture_id);

-- 11. Payment Transactions Audit Log
CREATE TABLE IF NOT EXISTS payment_transactions (
    id              BIGSERIAL PRIMARY KEY,
    order_id        BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount_cents    INTEGER NOT NULL CHECK (amount_cents >= 0),
    currency        CHAR(3) NOT NULL DEFAULT 'USD',
    card_brand      TEXT NOT NULL,
    card_last4      CHAR(4) NOT NULL,
    provider_ref    TEXT NOT NULL UNIQUE,
    status          TEXT NOT NULL CHECK (status IN ('succeeded', 'failed', 'refunded')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON payment_transactions (order_id);
CREATE INDEX IF NOT EXISTS idx_payment_tx_user ON payment_transactions (user_id, created_at DESC);

-- 12. Application Settings (Tracks one-time migrations so deleted data is never re-seeded)
CREATE TABLE IF NOT EXISTS app_settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Community & Accessibility Feedback (SDG 9.c Digital Inclusion & Studio Inquiries)
CREATE TABLE IF NOT EXISTS community_feedback (
    id              BIGSERIAL PRIMARY KEY,
    tracking_code   TEXT NOT NULL UNIQUE,
    user_id         BIGINT REFERENCES users(id) ON DELETE SET NULL,
    category        TEXT NOT NULL DEFAULT 'accessibility'
                    CHECK (category IN ('accessibility', 'low_bandwidth', 'furniture_inquiry', 'general')),
    reporter_name   TEXT NOT NULL,
    reporter_email  TEXT NOT NULL,
    page_url        TEXT NOT NULL DEFAULT '',
    subject         TEXT NOT NULL,
    message         TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'in_review', 'resolved')),
    admin_response  TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_status ON community_feedback (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_category ON community_feedback (category, created_at DESC);
