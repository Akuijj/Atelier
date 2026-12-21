#!/usr/bin/env python3
"""Seed 4 bespoke architectural buildings with 14 unique 2K AI interior photos
and visually calibrated furniture hotspots (zero reused images).

Clears any `demo-*` buildings (which reused existing assets) while preserving
`Main Residence` and all user-created buildings untouched.
"""

import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from psycopg.types.json import Jsonb
import db

BESPOKE_CATALOG = [
    {
        "id": "bespoke-living",
        "name": "Aurelia Living Pavilion",
        "purpose": "Living Room",
        "description": "Sunlit minimalist salons uniting bouclé upholstery, honed travertine, and fluted European oak.",
        "facadeStyle": "concrete_timber",
        "floors": [
            {
                "id": "bespoke-living-f1",
                "label": "Floor 01 · Open Salon",
                "slug": "bespoke_living_f1",
                "style": "fluted_glass",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "focals": [[0.50, 0.50], [0.38, 0.50]],
                "hotspots": [
                    ("bl-f1-sofa", 1, 25.0, 72.0, "Modular Bouclé Sectional Sofa", 3450, "Ivory wool bouclé & kiln-dried white oak", "310 × 105 × 76 cm", "Deep architectural lounge sectional resting on a recessed timber plinth."),
                    ("bl-f1-table", 1, 52.0, 74.0, "Monolithic Travertine Coffee Table", 1680, "Honed Roman travertine stone", "140 × 85 × 34 cm", "Carved hollow-core natural stone plinth with soft matte chamfered edges."),
                    ("bl-f1-lamp", 1, 70.0, 56.0, "Sculptural Plaster Floor Lamp", 790, "Hand-troweled lime plaster & warm LED", "34 × 34 × 158 cm", "Organic column diffuser casting an even 2700K architectural gallery glow."),
                    ("bl-f1-chair", 2, 20.0, 78.0, "Cognac Saddle Leather Armchair", 1890, "Full-grain Italian leather & smoked oak", "78 × 82 × 74 cm", "Sculptural lounge chair hand-stitched for an enduring warm patina."),
                    ("bl-f1-side", 2, 9.5, 84.0, "Brushed Brass Drum Side Table", 640, "Aged satin brass over spun steel", "46 × 46 × 52 cm", "Minimalist cylindrical accent table with softly hand-burnished top."),
                    ("bl-f1-cred", 2, 68.0, 72.0, "Fluted White Oak Credenza", 2340, "Quarter-sawn white oak & solid brass", "210 × 48 × 72 cm", "Rhythmic tambour-door media console concealing cable-managed storage."),
                ],
            },
            {
                "id": "bespoke-living-f2",
                "label": "Floor 02 · Fireside & Audio Lounge",
                "slug": "bespoke_living_f2",
                "style": "daylight_veil",
                "config": {"intensity": "cinematic", "motionFeel": "gallery_calm", "dwellMotion": "lateral_pan", "velocityReactive": True},
                "focals": [[0.50, 0.55], [0.52, 0.52]],
                "hotspots": [
                    ("bl-f2-daybed", 1, 28.0, 76.0, "Belgian Linen Daybed Chaise", 2150, "Heavyweight flax linen & natural oak", "200 × 86 × 44 cm", "Clean-lined fireside daybed engineered for open-plan architectural salons."),
                    ("bl-f2-console", 1, 74.0, 76.0, "Smoked Bronze Glass Console Table", 1420, "15mm bronze tempered glass & blackened stone", "160 × 40 × 78 cm", "Translucent floating console table catching golden afternoon light."),
                    ("bl-f2-hearth", 1, 49.0, 62.0, "Architectural Limestone Hearth Bench", 3200, "Honed Portuguese limestone", "240 × 52 × 42 cm", "Monolithic fireplace plinth anchoring tranquil evening conversation rooms."),
                    ("bl-f2-armchair", 2, 28.0, 74.0, "Curved Ivory Bouclé Accent Chair", 1490, "Oatmeal wool bouclé & solid ash", "76 × 80 × 74 cm", "Low embracing reading chair sculpted for listening and study alcoves."),
                    ("bl-f2-vinyl", 2, 51.0, 68.0, "Walnut Vinyl & Audio Cabinet", 2580, "American black walnut & woven linen grille", "180 × 50 × 68 cm", "Acoustically transparent hi-fi cabinet with dedicated vinyl record dividers."),
                    ("bl-f2-shelf", 2, 14.0, 38.0, "Architectural White Oak Library Wall", 3100, "Solid European white oak", "240 × 38 × 260 cm", "Modular floor-to-ceiling shelving framing art objects and monographs."),
                ],
            },
        ],
    },
    {
        "id": "bespoke-bedroom",
        "name": "Kyoto Sleep Sanctuary",
        "purpose": "Bedroom",
        "description": "Restorative Japandi sleep architecture crafted from pale ash, organic linen, and fluted glass.",
        "facadeStyle": "nordic_chalk",
        "floors": [
            {
                "id": "bespoke-bedroom-f1",
                "label": "Floor 01 · Primary Sanctuary",
                "slug": "bespoke_bedroom_f1",
                "style": "doorway_iris",
                "config": {"intensity": "cinematic", "motionFeel": "gallery_calm", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "focals": [[0.50, 0.52], [0.50, 0.52]],
                "hotspots": [
                    ("bb-f1-bed", 1, 54.0, 74.0, "Low-Profile White Oak Platform Bed", 2890, "Solid European white oak & organic linen", "215 × 195 × 82 cm", "Floating Japandi timber frame with wide architectural perimeter ledge."),
                    ("bb-f1-night", 1, 83.0, 77.0, "Fluted Bleached Ash Nightstand", 760, "Bleached ash wood & honed marble top", "56 × 44 × 52 cm", "Soft-close fluted bedside chest crowned with cool natural stone."),
                    ("bb-f1-sconce", 1, 84.0, 48.0, "Unlacquered Brass Bedside Sconce", 420, "Solid brushed brass & warm diffuser", "14 × 18 × 32 cm", "Minimalist warm-dim reading light crafted to patina softly over time."),
                    ("bb-f1-bouclebed", 2, 50.0, 65.0, "Upholstered Bouclé Headboard Bed", 3250, "Ivory alpaca bouclé & solid maple", "220 × 200 × 104 cm", "Softly curved wrap-around headboard beneath natural cedar ceilings."),
                    ("bb-f1-bench", 2, 51.0, 86.0, "Curved Walnut & Shearling Dressing Bench", 940, "American walnut & cream wool shearling", "145 × 46 × 45 cm", "End-of-bed bench pairing tactile warmth with sculptural solid timber legs."),
                    ("bb-f1-rattan", 2, 18.0, 74.0, "Woven Cane Rattan Accent Chair", 890, "Natural cane webbing & oiled teak", "68 × 74 × 76 cm", "Airy corner reading chair crafted with traditional mortise-and-tenon joinery."),
                ],
            },
            {
                "id": "bespoke-bedroom-f2",
                "label": "Floor 02 · Dressing & Canopy Retreat",
                "slug": "bespoke_bedroom_f2",
                "style": "focus_pull",
                "config": {"intensity": "cinematic", "motionFeel": "cinema_dolly", "dwellMotion": "crane_arc", "velocityReactive": True},
                "focals": [[0.55, 0.55], [0.52, 0.50]],
                "hotspots": [
                    ("bb-f2-wardrobe", 1, 22.0, 52.0, "Smoked Oak & Fluted Glass Wardrobe", 4480, "Fumed oak & vertical reeded bronze glass", "260 × 62 × 245 cm", "Floor-to-ceiling architectural closet with warm sensor interior lighting."),
                    ("bb-f2-vanity", 1, 82.0, 64.0, "Honed Travertine Floating Vanity & Mirror", 1680, "Vein-cut beige travertine & silvered glass", "140 × 34 × 210 cm", "Full-height dressing mirror anchored by a floating natural stone shelf."),
                    ("bb-f2-canopy", 2, 58.0, 72.0, "Blackened Oak Four-Poster Canopy Bed", 3690, "Matte blackened oak & sheer Belgian linen", "218 × 190 × 215 cm", "Slender architectural canopy frame overlooking tranquil garden greenery."),
                    ("bb-f2-travside", 2, 82.0, 84.0, "Sculpted Travertine Bedside Table", 720, "Solid honed Roman travertine", "45 × 45 × 50 cm", "Turned natural stone pedestal side table with soft organic veining."),
                    ("bb-f2-opalamp", 2, 83.0, 68.0, "Hand-Blown Opaline Table Lamp", 520, "Acid-etched triplex opaline glass", "28 × 28 × 34 cm", "Luminous bedside orb casting an inviting dusk glow across chalk walls."),
                ],
            },
        ],
    },
    {
        "id": "bespoke-kitchen",
        "name": "Brera Culinary House",
        "purpose": "Kitchen & Dining",
        "description": "Italian-inspired culinary halls featuring monolithic travertine tables, fluted oak islands, and brass lighting.",
        "facadeStyle": "travertine_brass",
        "floors": [
            {
                "id": "bespoke-kitchen-f1",
                "label": "Floor 01 · Chef's Kitchen & Wine Salon",
                "slug": "bespoke_kitchen_f1",
                "style": "louver_sweep",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "lateral_pan", "velocityReactive": True},
                "focals": [[0.50, 0.52], [0.42, 0.52]],
                "hotspots": [
                    ("bk-f1-island", 1, 50.0, 60.0, "Fluted Oak & Quartzite Kitchen Island", 5900, "Rift-cut white oak & Taj Mahal quartzite", "280 × 110 × 92 cm", "Freestanding waterfall stone culinary island with concealed storage."),
                    ("bk-f1-stool", 1, 32.0, 75.0, "Bouclé Counter Height Bar Stool", 690, "Performance cream bouclé & matte black steel", "48 × 50 × 94 cm", "Supportive curved-back island stool designed for effortless entertaining."),
                    ("bk-f1-pendant", 1, 51.0, 29.0, "Linear Brushed Brass Dining Pendant", 1140, "Solid machined brass & warm opal diffuser", "165 × 8 × 12 cm", "Razor-thin architectural suspension beam providing glare-free island light."),
                    ("bk-f1-wine", 2, 66.0, 56.0, "Fluted Glass Wine & Glassware Cabinet", 3180, "Blackened ash & vertical reeded glass", "150 × 46 × 235 cm", "Illuminated floor-to-ceiling vitrine displaying vintages behind warm glass."),
                    ("bk-f1-sideboard", 2, 26.0, 74.0, "Smoked Oak & Limestone Sideboard Buffet", 2790, "Fumed European oak & honed limestone", "200 × 48 × 82 cm", "Generous tableware credenza topped with natural stone for serving."),
                ],
            },
            {
                "id": "bespoke-kitchen-f2",
                "label": "Floor 02 · Formal Travertine Dining",
                "slug": "bespoke_kitchen_f2",
                "style": "portal_dolly",
                "config": {"intensity": "cinematic", "motionFeel": "cinema_dolly", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "focals": [[0.50, 0.48], [0.65, 0.50]],
                "hotspots": [
                    ("bk-f2-travtable", 1, 47.0, 72.0, "Monolithic Vein-Cut Travertine Dining Table", 4650, "Vein-cut Italian Roman travertine", "260 × 105 × 75 cm", "Double-pedestal architectural dining monument sealed for daily dining."),
                    ("bk-f2-wishbone", 1, 65.0, 78.0, "Sculpted Ash Wishbone Dining Chair", 580, "Steam-bent solid ash & hand-woven cord", "55 × 52 × 76 cm", "Timeless curved dining chair crafted for multi-hour evening gatherings."),
                    ("bk-f2-chandelier", 1, 48.0, 32.0, "Architectural Linear Brass Chandelier", 1640, "Brushed solid brass & warm LED bar", "180 × 12 × 65 cm", "Suspended sculptural luminaire centered beneath vaulted limestone arches."),
                    ("bk-f2-walnuttable", 2, 61.0, 66.0, "Solid Walnut Trestle Dining Table", 3490, "FSC-certified American black walnut", "240 × 100 × 75 cm", "Bevel-edge plank dining table anchored by angled architectural legs."),
                    ("bk-f2-bistrostool", 2, 24.0, 82.0, "Cognac Saddle Leather Counter Stool", 740, "Vegetable-tanned leather & blackened steel", "44 × 46 × 66 cm", "Clean backless breakfast stool tucking effortlessly under stone counters."),
                ],
            },
        ],
    },
    {
        "id": "bespoke-workspace",
        "name": "Monolith Studio Loft",
        "purpose": "Workspace",
        "description": "Precision architectural boardrooms and walnut studio libraries crafted for quiet focus.",
        "facadeStyle": "charcoal_steel",
        "floors": [
            {
                "id": "bespoke-workspace-f1",
                "label": "Floor 01 · Boardroom & Architectural Library",
                "slug": "bespoke_workspace_f1",
                "style": "steadicam_pan",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "focals": [[0.48, 0.52], [0.50, 0.52]],
                "hotspots": [
                    ("bw-f1-conf", 1, 50.0, 70.0, "Minimalist Smoked Ash Conference Table", 4850, "Smoked ash slab & cast concrete monoliths", "340 × 120 × 74 cm", "Long-span architectural boardroom table with flush concealed power."),
                    ("bw-f1-chair", 1, 68.0, 78.0, "Cantilever Brushed Steel & Leather Chair", 860, "Espresso full-grain leather & brushed steel", "58 × 60 × 80 cm", "Responsive modernist cantilever studio chair built for all-day comfort."),
                    ("bw-f1-bookcase", 2, 80.0, 48.0, "Floor-to-Ceiling Walnut Library Bookcase", 3850, "American black walnut & rolling steel ladder", "320 × 40 × 275 cm", "Monumental studio library shelving housing monographs and design prototypes."),
                    ("bw-f1-readchair", 2, 37.0, 76.0, "Cognac Leather & Smoked Oak Reading Chair", 1690, "Aniline cognac leather & solid fumed oak", "78 × 84 × 76 cm", "Tailored architectural club chair positioned by tall steel casement windows."),
                    ("bw-f1-sidetable", 2, 49.0, 79.0, "Minimalist Bronze Studio Side Table", 590, "Patinated bronze steel & honed stone", "48 × 48 × 54 cm", "Slender architectural coffee and monograph table for quiet reading nooks."),
                ],
            },
        ],
    },
]


def main():
    db.init_db()
    with db.get_conn() as conn:
        with conn.cursor() as cur:
            # Remove all reused-image demo-* buildings AND prior bespoke-* rows cleanly
            cur.execute("DELETE FROM buildings WHERE id LIKE 'demo-%' OR id LIKE 'bespoke-%'")

            cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM buildings")
            b_order = cur.fetchone()["mx"]
            cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM floors")
            f_order = cur.fetchone()["mx"]

            total_floors = 0
            total_items = 0

            for b in BESPOKE_CATALOG:
                b_order += 1
                cur.execute(
                    """
                    INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
                    VALUES (%s, %s, %s, %s, %s, %s, TRUE)
                    """,
                    (b["id"], b["name"], b["purpose"], b["description"], b["facadeStyle"], b_order),
                )

                for fl in b["floors"]:
                    f_order += 1
                    total_floors += 1
                    slug = fl["slug"]
                    room_dir = f"floors/{slug}/rooms"
                    mob_dir = f"floors/{slug}/rooms_mobile"
                    thumbs_dir = os.path.join(ROOT_DIR, "floors", slug, "thumbs")
                    thumb_files = sorted(f for f in os.listdir(thumbs_dir) if f.endswith(".webp"))
                    rooms_dir_abs = os.path.join(ROOT_DIR, room_dir)
                    room_files = sorted(f for f in os.listdir(rooms_dir_abs) if f.endswith(".webp"))

                    cur.execute(
                        """
                        INSERT INTO floors (
                            id, building_id, label, display_order, mode, room_dir, mobile_room_dir,
                            frame_count, transition_style, transition_config, managed
                        )
                        VALUES (%s, %s, %s, %s, 'photos', %s, %s, %s, %s, %s, TRUE)
                        """,
                        (
                            fl["id"], b["id"], fl["label"], f_order, room_dir, mob_dir,
                            len(room_files), fl["style"], Jsonb(db.sanitize_transition_config(fl["config"])),
                        ),
                    )

                    for idx, rf in enumerate(room_files, start=1):
                        focal = fl["focals"][idx - 1] if idx - 1 < len(fl["focals"]) else [0.5, 0.5]
                        cur.execute(
                            """
                            INSERT INTO floor_media (floor_id, media_type, sort_order, file_path, focal_x, focal_y)
                            VALUES (%s, 'room', %s, %s, %s, %s)
                            """,
                            (fl["id"], idx, rf, float(focal[0]), float(focal[1])),
                        )

                    for idx, tf in enumerate(thumb_files, start=1):
                        cur.execute(
                            """
                            INSERT INTO floor_media (floor_id, media_type, sort_order, file_path)
                            VALUES (%s, 'thumb', %s, %s)
                            """,
                            (fl["id"], idx, f"floors/{slug}/thumbs/{tf}"),
                        )

                    for h in fl["hotspots"]:
                        total_items += 1
                        hid, frame_n, px, py, name, price, mat, dims, desc = h
                        cur.execute(
                            """
                            INSERT INTO furniture_items (
                                id, floor_id, frame_number, pos_x, pos_y, name, price_cents,
                                material, dimensions, description, stock_qty, is_active
                            )
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 18, TRUE)
                            """,
                            (hid, fl["id"], frame_n, px, py, name, int(price * 100), mat, dims, desc),
                        )

            # Re-pack building display_order cleanly
            cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC")
            for idx, r in enumerate(cur.fetchall(), start=1):
                cur.execute("UPDATE buildings SET display_order = %s WHERE id = %s", (idx, r["id"]))

        conn.commit()

    db.sync_snapshot_json()
    print(f"Seeded {len(BESPOKE_CATALOG)} bespoke buildings, {total_floors} unique floors, and {total_items} visually calibrated products!")
    db.close_pool()


if __name__ == "__main__":
    main()
