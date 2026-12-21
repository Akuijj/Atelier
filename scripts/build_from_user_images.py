#!/usr/bin/env python3
"""Purge all existing buildings/floors and rebuild the entire store catalog
exclusively from the user's 48 unique photos in /home/kali/web_final_project/images.

- 4 Curated Architectural Buildings (4 distinct facade styles)
- 12 Floors (3 per building, showcasing ALL 12 distinct WebGL2 transition styles
  plus varied Motion Feel and Room Motion presets)
- 48 Unique Images (4 per floor, 0 duplicates, 100% of user's unique photos)
- Visually calibrated furniture hotspots matching the real furniture in every photo
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from psycopg.types.json import Jsonb
import db

IMAGES_DIR = ROOT_DIR / "images"
FLOORS_DIR = ROOT_DIR / "floors"


def load_unique_images() -> list[Path]:
    """Return the exact sorted, SHA-256 deduplicated list of user images (1-indexed via idx-1)."""
    seen = set()
    unique: list[Path] = []
    for p in sorted(IMAGES_DIR.iterdir()):
        if not p.is_file() or p.name.endswith(":Zone.Identifier"):
            continue
        if p.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        digest = hashlib.sha256(p.read_bytes()).hexdigest()
        if digest in seen:
            continue
        seen.add(digest)
        unique.append(p)
    return unique


# Exact 1-based visual index mapping from our contact sheet inspection (#01..#48)
CATALOG = [
    {
        "id": "solstice-living",
        "name": "Solstice Living Pavilion",
        "purpose": "Living Room",
        "description": "Sunlit organic salons uniting sculptural linen sectionals, honed travertine, and warm European oak.",
        "facadeStyle": "travertine_brass",
        "floors": [
            {
                "id": "solstice-f1",
                "label": "Floor 01 · Sunlit Organic Salons",
                "slug": "solstice_f1",
                "style": "portal_dolly",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "images": [43, 44, 38, 39],
                "focals": [[0.50, 0.56], [0.50, 0.58], [0.54, 0.56], [0.50, 0.58]],
                "hotspots": [
                    ("sol-f1-r1-table", 1, 43.0, 74.0, "Monolithic Travertine Block Coffee Table", 1680, "Honed natural Roman travertine", "130 × 80 × 34 cm", "Architectural raw-edge stone plinth anchoring sunlit organic living rooms."),
                    ("sol-f1-r1-sofa", 1, 24.0, 68.0, "Belgian Linen Deep Lounge Sofa", 3290, "Ivory washed flax linen & kiln-dried oak", "245 × 102 × 78 cm", "Generous slipcovered salon sofa tailored for effortless daylight lounging."),
                    ("sol-f1-r2-sofa", 2, 52.0, 68.0, "Gallery Ivory Tailored Sofa", 2890, "Performance oat bouclé & solid maple", "225 × 96 × 80 cm", "Crisp gallery silhouette balanced by twin sculptural ceramic table lamps."),
                    ("sol-f1-r2-drum", 2, 50.0, 82.0, "Charcoal Cast-Iron Drum Coffee Table", 840, "Sand-cast blackened iron", "78 × 78 × 36 cm", "Low monolithic center table grounding bright architectural salons."),
                    ("sol-f1-r3-sect", 3, 62.0, 67.0, "Dove Grey Chaise Sectional", 3650, "Woven stone linen & solid ash frame", "295 × 165 × 78 cm", "Spacious L-shaped lounge sectional crafted for calm open-plan living."),
                    ("sol-f1-r3-table", 3, 45.0, 76.0, "Turned Walnut Round Coffee Table", 920, "Oiled European walnut", "96 × 96 × 40 cm", "Warm circular timber table with slender architectural legs."),
                    ("sol-f1-r4-chair", 4, 24.0, 68.0, "Curved Ivory Bouclé Barrel Armchair", 1340, "Cream alpaca bouclé & birch plinth", "82 × 84 × 74 cm", "Embracing reading armchair paired with woven ottoman and rattan mirrors."),
                    ("sol-f1-r4-sofa", 4, 56.0, 68.0, "Scandinavian Tapered-Leg Sofa", 2450, "Natural oatmeal weave & white oak", "210 × 90 × 76 cm", "Airy Nordic living room sofa elevated on tapered solid oak legs."),
                ],
            },
            {
                "id": "solstice-f2",
                "label": "Floor 02 · Contemporary Open Living",
                "slug": "solstice_f2",
                "style": "spatial_depth",
                "config": {"intensity": "cinematic", "motionFeel": "gallery_calm", "dwellMotion": "crane_arc", "velocityReactive": True},
                "images": [1, 7, 23, 29],
                "focals": [[0.48, 0.56], [0.50, 0.56], [0.46, 0.58], [0.48, 0.60]],
                "hotspots": [
                    ("sol-f2-r1-sofa", 1, 72.0, 68.0, "Architectural Limestone Corner Sofa", 4120, "Sandstone Italian linen & brushed steel", "310 × 105 × 74 cm", "Low-profile salon sofa framing floor-to-ceiling garden views."),
                    ("sol-f2-r1-pouf", 1, 51.0, 82.0, "Ribbed Slate Velvet Ottoman", 580, "Channel-tufted cotton velvet", "58 × 58 × 42 cm", "Sculptural blue-slate accent pouf adding depth to neutral interiors."),
                    ("sol-f2-r2-table", 2, 50.0, 82.0, "Solid Teak Plinth Coffee Table", 1590, "Reclaimed solid Burmese teak", "150 × 90 × 34 cm", "Wide architectural timber slab table for open-plan living spaces."),
                    ("sol-f2-r2-sofa", 2, 50.0, 65.0, "Cloud Down-Filled Linen Sofa", 3480, "Feather-down cushions & unbleached linen", "250 × 108 × 80 cm", "Sink-in cloud silhouette facing warm floor-to-ceiling oak millwork."),
                    ("sol-f2-r3-sect", 3, 44.0, 74.0, "Waterfront Sculptural Modular Sofa", 4490, "Warm chalk bouclé & recessed timber base", "320 × 150 × 72 cm", "Fluid organic modular sofa designed for tranquil lakeside residences."),
                    ("sol-f2-r4-curved", 4, 42.0, 68.0, "Grand Curved Ivory Lounge Sectional", 5200, "Brushed ivory wool blend & solid beech", "360 × 140 × 78 cm", "Sweeping conversation crescent sofa under recessed architectural coves."),
                ],
            },
            {
                "id": "solstice-f3",
                "label": "Floor 03 · Sculptural Minimalist Lounges",
                "slug": "solstice_f3",
                "style": "daylight_veil",
                "config": {"intensity": "cinematic", "motionFeel": "cinema_dolly", "dwellMotion": "lateral_pan", "velocityReactive": True},
                "images": [32, 35, 36, 48],
                "focals": [[0.52, 0.58], [0.50, 0.60], [0.50, 0.58], [0.52, 0.62]],
                "hotspots": [
                    ("sol-f3-r1-sofa", 1, 50.0, 78.0, "Low Concrete-Loft Modular Sofa", 3890, "Stone heather wool & matte black steel", "310 × 112 × 68 cm", "Ultra-low architectural modular seating facing full-height garden glass."),
                    ("sol-f3-r2-table", 2, 48.0, 74.0, "Sculptural Triple-Pillar Coffee Table", 1420, "Smoked travertine & dark stained ash", "105 × 105 × 38 cm", "Brutalist-inspired pedestal coffee table with soft rounded geometry."),
                    ("sol-f3-r2-chair", 2, 74.0, 74.0, "Monolith Carved Stone Accent Chair", 1640, "Cast mineral composite & linen pad", "68 × 66 × 72 cm", "Gallery-grade sculptural lounge seat crafted as functional art."),
                    ("sol-f3-r3-lamp", 3, 62.0, 44.0, "Arched Satin Brass Floor Lamp", 980, "Solid brushed brass & travertine base", "175 × 38 × 210 cm", "Sweeping architectural arc lamp illuminating double-height living rooms."),
                    ("sol-f3-r3-table", 3, 51.0, 76.0, "Solid Oak Beam Coffee Table", 1290, "Quarter-sawn white oak", "140 × 78 × 36 cm", "Warm architectural coffee table paired with saddle-leather ottomans."),
                    ("sol-f3-r4-cred", 4, 62.0, 74.0, "Matte Sand Architectural Credenza", 1860, "Lacquered birch & concealed push-latch", "180 × 45 × 68 cm", "Minimalist monochrome sideboard blending seamlessly into warm plaster walls."),
                    ("sol-f3-r4-chair", 4, 24.0, 72.0, "Camel Mid-Century Accent Armchair", 1180, "Brushed camel suede & oiled walnut", "76 × 80 × 82 cm", "Refined angled silhouette bringing warm contrast to minimalist corners."),
                ],
            },
        ],
    },
    {
        "id": "atelier-loft",
        "name": "Atelier Loft & Studio",
        "purpose": "Loft & Editorial",
        "description": "Expressive gallery lofts pairing full-grain cognac leather, terracotta upholstery, and mid-century walnut.",
        "facadeStyle": "terracotta_plaster",
        "floors": [
            {
                "id": "atelier-f1",
                "label": "Floor 01 · Cognac & Botanical Lofts",
                "slug": "atelier_f1",
                "style": "corridor_turn",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "images": [9, 12, 37, 40],
                "focals": [[0.50, 0.56], [0.46, 0.58], [0.50, 0.58], [0.52, 0.60]],
                "hotspots": [
                    ("ate-f1-r1-sofa", 1, 50.0, 68.0, "Saddle Cognac Leather 3-Seat Sofa", 3150, "Full-grain aniline Italian leather & oak", "230 × 92 × 78 cm", "Supple cognac sofa developing a rich architectural patina over decades."),
                    ("ate-f1-r1-chand", 1, 50.0, 18.0, "Sputnik Brushed Brass Chandelier", 890, "Solid satin brass & frosted globe bulbs", "110 × 110 × 62 cm", "Sculptural mid-century ceiling centerpiece casting warm ambient light."),
                    ("ate-f1-r2-sofa", 2, 42.0, 62.0, "Loft Distressed Leather Sofa", 2940, "Top-grain cognac hide & blackened steel", "215 × 90 × 76 cm", "Brick-loft centerpiece sofa paired with a smoked glass steel table."),
                    ("ate-f1-r3-sofa", 3, 50.0, 70.0, "Tufted Camel Gallery Sofa", 2790, "Matte cognac leather & solid walnut", "220 × 94 × 78 cm", "Bold editorial sofa set against deep teal gallery walls."),
                    ("ate-f1-r4-sofa", 4, 52.0, 68.0, "Botanical Loft Cognac Sofa", 3240, "Vegetable-tanned leather & ash legs", "235 × 95 × 80 cm", "Warm cognac centerpiece framed by botanical prints and natural greenery."),
                    ("ate-f1-r4-otto", 4, 86.0, 78.0, "Ochre Velvet Square Ottoman", 490, "Mustard performance velvet & walnut", "64 × 64 × 42 cm", "Vibrant tailored footrest adding editorial warmth to loft lounges."),
                ],
            },
            {
                "id": "atelier-f2",
                "label": "Floor 02 · Mid-Century & Color Salons",
                "slug": "atelier_f2",
                "style": "fluted_glass",
                "config": {"intensity": "cinematic", "motionFeel": "snappy_editorial", "dwellMotion": "lateral_pan", "velocityReactive": True},
                "images": [41, 42, 24, 18],
                "focals": [[0.48, 0.58], [0.50, 0.58], [0.50, 0.62], [0.62, 0.56]],
                "hotspots": [
                    ("ate-f2-r1-sect", 1, 46.0, 72.0, "Terracotta Velvet Modular Sectional", 3580, "Burnt-sienna cotton velvet & beech", "265 × 160 × 76 cm", "Statement terracotta lounge sectional anchoring sage-green studio lofts."),
                    ("ate-f2-r1-chair", 1, 86.0, 72.0, "Sculpted Snow Bouclé Club Chair", 1260, "Heavyweight ivory bouclé & solid oak", "84 × 82 × 74 cm", "Textured architectural club chair balancing bold gallery color palettes."),
                    ("ate-f2-r2-chairs", 2, 22.0, 74.0, "Olive Velvet Mid-Century Armchair Pair", 1980, "Moss velvet & dark stained walnut", "78 × 82 × 80 cm", "Tailored deep-olive accent chairs pairing effortlessly with brass glass tables."),
                    ("ate-f2-r2-table", 2, 48.0, 78.0, "Brushed Brass & Glass Coffee Table", 890, "Satin brass frame & 12mm clear glass", "125 × 70 × 42 cm", "Airy geometric centerpiece preserving open-plan visual flow."),
                    ("ate-f2-r3-sofa", 3, 52.0, 68.0, "Sunlit Cognac Atelier 2-Seat Sofa", 2890, "Full-grain saddle leather & matte steel", "195 × 88 × 74 cm", "Razor-crisp architectural silhouette elevated on slim blackened steel legs."),
                    ("ate-f2-r4-love", 4, 65.0, 58.0, "Warm Suede Modular Loveseat", 2350, "Brushed taupe nubuck & powder-coated steel", "185 × 96 × 78 cm", "Plush modular two-seater designed for flexible studio living."),
                ],
            },
            {
                "id": "atelier-f3",
                "label": "Floor 03 · Modernist & Gallery Studies",
                "slug": "atelier_f3",
                "style": "louver_sweep",
                "config": {"intensity": "cinematic", "motionFeel": "gallery_calm", "dwellMotion": "crane_arc", "velocityReactive": True},
                "images": [16, 17, 30, 31],
                "focals": [[0.42, 0.62], [0.46, 0.58], [0.45, 0.62], [0.50, 0.54]],
                "hotspots": [
                    ("ate-f3-r1-chair", 1, 34.0, 66.0, "Tufted Slate Wingback & Ottoman", 1740, "Charcoal wool tweed & blackened oak", "82 × 88 × 102 cm", "High-back acoustic reading chair sculpted for moody architectural niches."),
                    ("ate-f3-r1-lamp", 1, 88.0, 48.0, "Minimalist Linear Brass Floor Lamp", 760, "Brushed solid brass & warm LED bar", "42 × 28 × 168 cm", "Architectural T-bar reading lamp casting warm directional light."),
                    ("ate-f3-r2-sofa", 2, 36.0, 58.0, "Sage Linen Low-Profile Sofa", 2680, "Washed sage linen & smoked oak", "225 × 95 × 76 cm", "Relaxed organic green sofa paired with a sculpted solid walnut coffee table."),
                    ("ate-f3-r2-table", 2, 58.0, 78.0, "Mid-Century Sculpted Walnut Table", 890, "Solid American black walnut", "115 × 62 × 40 cm", "Organic oval timber table with splayed architectural legs."),
                    ("ate-f3-r3-chair", 3, 30.0, 74.0, "Molded Bentwood Plywood Lounge Chair", 940, "Steam-bent walnut veneer plywood", "66 × 72 × 76 cm", "Iconic modernist reading chair crafted for sunlit botanical corners."),
                    ("ate-f3-r4-shelf", 4, 48.0, 66.0, "Floating Walnut & White Media System", 2150, "Solid oiled walnut & matte lacquered MDF", "240 × 36 × 160 cm", "Modular asymmetrical wall shelving and floating audio credenza."),
                ],
            },
        ],
    },
    {
        "id": "vespera-residence",
        "name": "Vespera Residence & Kitchens",
        "purpose": "Kitchen & Residence",
        "description": "Complete city residences spanning architectural kitchens, sunlit apartments, and serene bedroom suites.",
        "facadeStyle": "concrete_timber",
        "floors": [
            {
                "id": "vespera-f1",
                "label": "Floor 01 · Open-Plan Kitchens & Dining",
                "slug": "vespera_f1",
                "style": "doorway_iris",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "images": [4, 5, 26, 33],
                "focals": [[0.52, 0.58], [0.46, 0.56], [0.48, 0.58], [0.48, 0.54]],
                "hotspots": [
                    ("ves-f1-r1-sofa", 1, 68.0, 66.0, "Mist Linen Open-Plan Sectional", 3120, "Performance mist linen & blackened oak", "260 × 155 × 78 cm", "Tailored urban sofa bridging bright open kitchens and sunset views."),
                    ("ves-f1-r1-nest", 1, 45.0, 78.0, "Smoked Glass Nesting Coffee Tables", 780, "Tempered bronze glass & matte steel", "85 × 85 × 40 cm", "Dual-height circular nesting tables for flexible city entertaining."),
                    ("ves-f1-r2-island", 2, 34.0, 56.0, "Monolithic Sandstone Kitchen Island", 6400, "Honed limestone & rift-cut oak", "290 × 110 × 92 cm", "Architectural waterfall island illuminated by warm concealed cove light."),
                    ("ves-f1-r2-sofa", 2, 56.0, 76.0, "Evening Taupe Modular Sectional", 3790, "Warm mushroom wool & low timber plinth", "285 × 115 × 72 cm", "Deep evening lounge sofa facing open culinary and dining spaces."),
                    ("ves-f1-r3-sofa", 3, 46.0, 68.0, "Warm Sand City Apartment Sofa", 2590, "Textured sand weave & walnut trim", "215 × 90 × 80 cm", "Refined urban residence sofa paired with a dark walnut block coffee table."),
                    ("ves-f1-r4-dining", 4, 62.0, 78.0, "Carrara Marble Galley Dining Table", 1490, "Honed Carrara marble & white lacquered steel", "140 × 80 × 75 cm", "Compact architectural dining table designed for skyline city kitchens."),
                ],
            },
            {
                "id": "vespera-f2",
                "label": "Floor 02 · Urban Apartments & Suites",
                "slug": "vespera_f2",
                "style": "partition_wipe",
                "config": {"intensity": "cinematic", "motionFeel": "cinema_dolly", "dwellMotion": "lateral_pan", "velocityReactive": True},
                "images": [10, 11, 13, 14],
                "focals": [[0.50, 0.58], [0.52, 0.58], [0.46, 0.60], [0.54, 0.60]],
                "hotspots": [
                    ("ves-f2-r1-table", 1, 24.0, 74.0, "European Oak Studio Dining Table", 1280, "Solid natural oak & matte clear coat", "150 × 85 × 75 cm", "Clean-lined apartment dining table paired with sculptural acrylic chairs."),
                    ("ves-f2-r1-chair", 1, 56.0, 62.0, "Crimson Wool Accent Lounge Chair", 860, "Rich carmine wool felt & beech legs", "74 × 76 × 78 cm", "Playful architectural color accent anchoring bright studio flats."),
                    ("ves-f2-r2-chair", 2, 80.0, 72.0, "Peacock Teal Tufted Club Chair", 1190, "Deep teal linen blend & dark espresso legs", "82 × 84 × 86 cm", "Statement corner reading chair overlooking panoramic cityscape windows."),
                    ("ves-f2-r2-table", 2, 52.0, 74.0, "Industrial Elm & Steel Coffee Table", 740, "Brushed elm veneer & powder-coated iron", "120 × 65 × 44 cm", "Architectural open-frame coffee table suited for bright residences."),
                    ("ves-f2-r3-sofa", 3, 28.0, 74.0, "Warm Oat Balcony Corner Sofa", 2740, "Woven oat chenille & solid ash", "245 × 150 × 78 cm", "Inviting L-shaped apartment sofa framing sunlit high-rise balcony doors."),
                    ("ves-f2-r4-sofa", 4, 62.0, 62.0, "Nordic Tufted Chalk Lounge Sofa", 2180, "Soft ivory twill & solid beech legs", "205 × 88 × 78 cm", "Minimalist Scandinavian sofa paired with a modular white media table."),
                ],
            },
            {
                "id": "vespera-f3",
                "label": "Floor 03 · Private Bedrooms & Bath Suites",
                "slug": "vespera_f3",
                "style": "focus_pull",
                "config": {"intensity": "cinematic", "motionFeel": "gallery_calm", "dwellMotion": "still_crisp", "velocityReactive": True},
                "images": [6, 21, 46, 47],
                "focals": [[0.52, 0.56], [0.50, 0.56], [0.50, 0.56], [0.42, 0.62]],
                "hotspots": [
                    ("ves-f3-r1-night", 1, 66.0, 72.0, "Nordic White & Oak Bedside Nightstand", 540, "Matte white lacquer & solid oak drawer", "52 × 40 × 58 cm", "Clean Scandinavian bedside table crowned with a warm Edison desk lamp."),
                    ("ves-f3-r1-bed", 1, 24.0, 68.0, "Relaxed Linen Platform Bed", 2290, "Stonewashed white linen & European oak", "210 × 175 × 96 cm", "Tranquil minimalist bed dressed in crisp breathable natural bedding."),
                    ("ves-f3-r2-bed", 2, 30.0, 72.0, "Glass-Partition Studio Bed", 2450, "Solid pine plinth & organic cotton percale", "208 × 165 × 84 cm", "Serene bedroom retreat separated from the sunlit study by sliding glass."),
                    ("ves-f3-r2-desk", 2, 78.0, 74.0, "Minimalist Studio Desk & Wishbone Chair", 1380, "Matte white birch & steamed oak chair", "130 × 60 × 75 cm", "Sun-filled window workstation tailored for modern urban apartments."),
                    ("ves-f3-r3-vanity", 3, 72.0, 76.0, "Double-Sink Marble Bath Vanity", 3850, "Honed quartz top & white painted maple", "220 × 56 × 86 cm", "Architectural master bath cabinetry leading directly into the suite."),
                    ("ves-f3-r4-chair", 4, 42.0, 68.0, "Sky-Blue Upholstered Reading Armchair", 920, "Powder-blue woven wool & natural ash", "76 × 78 × 82 cm", "Crisp minimalist accent chair paired with a slender brass floor lamp."),
                ],
            },
        ],
    },
    {
        "id": "belvedere-showroom",
        "name": "Belvedere Showroom & Terrace",
        "purpose": "Hospitality & Workspace",
        "description": "Flagship furniture showrooms, coffered grand salons, collaborative workspaces, and teak courtyard terraces.",
        "facadeStyle": "charcoal_steel",
        "floors": [
            {
                "id": "belvedere-f1",
                "label": "Floor 01 · Design Flagship Showroom",
                "slug": "belvedere_f1",
                "style": "steadicam_pan",
                "config": {"intensity": "cinematic", "motionFeel": "snappy_editorial", "dwellMotion": "lateral_pan", "velocityReactive": True},
                "images": [2, 3, 15, 19],
                "focals": [[0.50, 0.58], [0.52, 0.58], [0.52, 0.62], [0.50, 0.56]],
                "hotspots": [
                    ("bel-f1-r1-chair", 1, 72.0, 72.0, "Sculptural Vermilion Lounge Chair", 1890, "Molded Italian terracotta leather & steel", "84 × 80 × 76 cm", "Flagship showroom centerpiece sculpted for boutique hotel lobbies."),
                    ("bel-f1-r1-sofa", 1, 24.0, 62.0, "Modular Saddle Leather Showroom Sofa", 4650, "Full-grain burnt-orange leather", "320 × 105 × 76 cm", "Grand architectural seating system crafted for flagship hospitality spaces."),
                    ("bel-f1-r2-sofa", 2, 64.0, 56.0, "Milano Burnt-Orange Chaise Sectional", 4890, "Supple aniline leather & blackened chrome", "310 × 165 × 74 cm", "Contemporary Italian flagship sectional paired with woven organic poufs."),
                    ("bel-f1-r2-pouf", 2, 46.0, 78.0, "Woven Terracotta & Sand Pouf Duo", 720, "Hand-loomed wool bouclé", "72 × 72 × 36 cm", "Oversized architectural floor cushions softening sleek leather vignettes."),
                    ("bel-f1-r3-sect", 3, 66.0, 68.0, "Espresso Executive Lounge Sectional", 3980, "Dark chocolate leather & walnut plinth", "330 × 180 × 76 cm", "Expansive hospitality lounge sofa framed by illuminated architectural shelving."),
                    ("bel-f1-r4-sofa", 4, 52.0, 62.0, "Graphite Drawing Room Twin Sofas", 3420, "Charcoal woven wool & espresso hardwood", "230 × 94 × 80 cm", "Balanced formal seating flanked by floor-to-ceiling blackened bookcases."),
                ],
            },
            {
                "id": "belvedere-f2",
                "label": "Floor 02 · Grand Salons & City Views",
                "slug": "belvedere_f2",
                "style": "horizon_glide",
                "config": {"intensity": "cinematic", "motionFeel": "cinema_dolly", "dwellMotion": "crane_arc", "velocityReactive": True},
                "images": [22, 20, 28, 34],
                "focals": [[0.50, 0.56], [0.50, 0.58], [0.50, 0.62], [0.46, 0.56]],
                "hotspots": [
                    ("bel-f2-r1-bench", 1, 46.0, 74.0, "Polished Chrome & Linen Salon Bench", 1340, "Mirror-polished steel & dove linen", "160 × 54 × 46 cm", "Refined center bench beneath classic coffered ceilings and marble hearth."),
                    ("bel-f2-r1-chair", 1, 76.0, 68.0, "Architectural Ivory Club Armchair", 1680, "Structured pearl linen & walnut feet", "86 × 88 × 82 cm", "Crisp formal salon chair tailored for luxury townhouse living rooms."),
                    ("bel-f2-r2-dining", 2, 46.0, 60.0, "Round Glass & Molded-Shell Dining Set", 1620, "Tempered glass, chrome & matte black shell", "115 × 115 × 74 cm", "Bright modern café-style dining ensemble for sunlit open-plan spaces."),
                    ("bel-f2-r3-sofa", 3, 50.0, 68.0, "Button-Tufted Dove Grey Classic Sofa", 2490, "Tailored grey linen & turned oak legs", "225 × 92 × 84 cm", "Timeless bay-window sofa accented with crisp turquoise cushions."),
                    ("bel-f2-r4-chair", 4, 24.0, 68.0, "Skyline Plum Velvet Lounge Armchair", 1590, "Deep aubergine velvet & dark walnut", "78 × 82 × 84 cm", "Panoramic river-view reading chair overlooking iconic city bridges."),
                ],
            },
            {
                "id": "belvedere-f3",
                "label": "Floor 03 · Studio Workspaces & Courtyard",
                "slug": "belvedere_f3",
                "style": "vertical_elevator",
                "config": {"intensity": "cinematic", "motionFeel": "architectural_flow", "dwellMotion": "forward_dolly", "velocityReactive": True},
                "images": [25, 27, 45, 8],
                "focals": [[0.44, 0.56], [0.50, 0.58], [0.48, 0.58], [0.50, 0.62]],
                "hotspots": [
                    ("bel-f3-r1-desk", 1, 30.0, 68.0, "Architectural Trestle Studio Desk", 1240, "White-washed ash & matte white steel", "165 × 76 × 75 cm", "Sunlit creative loft workstation designed for focused studio flow."),
                    ("bel-f3-r2-sofa", 2, 34.0, 56.0, "Industrial Brick-Loft Tufted Sofa", 2290, "Slate woven canvas & solid oak frame", "215 × 90 × 78 cm", "Durable collaborative lounge sofa tailored for modern studio spaces."),
                    ("bel-f3-r2-chair", 2, 74.0, 74.0, "Mid-Century Oak & Charcoal Lounge Chair", 780, "Solid white oak & charcoal felt", "70 × 74 × 78 cm", "Sculptural café and co-working chair with enveloping curved back."),
                    ("bel-f3-r3-lamp", 3, 56.0, 28.0, "Oversized Architectural Black Arc Lamp", 1120, "Matte blackened steel & weighted marble", "190 × 45 × 225 cm", "Dramatic studio floor lamp arching over glass-walled lounge zones."),
                    ("bel-f3-r4-sofa", 4, 50.0, 62.0, "Solid Teak Outdoor Courtyard Sofa", 2680, "Grade-A natural teak & weatherproof linen", "210 × 86 × 76 cm", "Sun-drenched terrace lounge sofa crafted for effortless indoor-outdoor living."),
                    ("bel-f3-r4-chair", 4, 22.0, 68.0, "Teak & Cream Outdoor Lounge Armchair", 1190, "Kiln-dried Burmese teak & Sunbrella fabric", "82 × 84 × 76 cm", "Architectural patio armchair paired with hand-woven natural ottomans."),
                ],
            },
        ],
    },
]


def encode_one_room(src: Path, slug: str, idx: int) -> None:
    """Encode 1 source photo into 2K desktop WebP, 1440px mobile WebP, and 480px facade thumb."""
    floor_root = FLOORS_DIR / slug
    rooms_dir = floor_root / "rooms"
    mobile_dir = floor_root / "rooms_mobile"
    thumbs_dir = floor_root / "thumbs"
    rooms_dir.mkdir(parents=True, exist_ok=True)
    mobile_dir.mkdir(parents=True, exist_ok=True)
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    fname = f"room_{idx:02d}.webp"
    tname = f"thumb_{idx:02d}.webp"

    jobs = [
        (rooms_dir / fname, "scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440", "86"),
        (mobile_dir / fname, "scale=1440:810:force_original_aspect_ratio=increase,crop=1440:810", "82"),
        (thumbs_dir / tname, "scale=480:270:force_original_aspect_ratio=increase,crop=480:270", "80"),
    ]
    for out_path, vf, quality in jobs:
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(src),
                "-vf", vf,
                "-c:v", "libwebp",
                "-quality", quality,
                "-compression_level", "4",
                "-frames:v", "1",
                str(out_path),
            ],
            check=True,
        )


def main() -> None:
    unique_imgs = load_unique_images()
    print(f"Found {len(unique_imgs)} strictly unique user images in {IMAGES_DIR}")
    if len(unique_imgs) < 48:
        raise RuntimeError(f"Expected at least 48 unique images, found {len(unique_imgs)}")

    # Verify zero duplicate image assignments across our entire catalog
    used_indices = []
    for b in CATALOG:
        for fl in b["floors"]:
            used_indices.extend(fl["images"])
    assert len(used_indices) == 48 and len(set(used_indices)) == 48, "Catalog must use all 48 unique images exactly once!"

    # 1. Clean out ALL old floor asset directories on disk
    if FLOORS_DIR.exists():
        shutil.rmtree(FLOORS_DIR)
    FLOORS_DIR.mkdir(parents=True, exist_ok=True)
    print("Cleaned old generated floor directories.")

    # 2. Encode all 48 images into 2K WebP + mobile WebP + facade thumbs in parallel
    tasks = []
    for b in CATALOG:
        for fl in b["floors"]:
            for r_idx, img_num in enumerate(fl["images"], start=1):
                tasks.append((unique_imgs[img_num - 1], fl["slug"], r_idx))

    print(f"Encoding {len(tasks)} rooms (2K WebP + Mobile WebP + Thumbs) across 6 workers...")
    done = 0
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(encode_one_room, src, slug, r_idx) for src, slug, r_idx in tasks]
        for f in as_completed(futs):
            f.result()
            done += 1
            if done % 12 == 0 or done == len(tasks):
                print(f"  Encoded {done}/{len(tasks)} rooms...")

    # 3. Purge ALL existing buildings/floors/hotspots in PostgreSQL & insert fresh catalog
    db.init_db()
    total_floors = 0
    total_items = 0

    with db.get_conn() as conn:
        with conn.cursor() as cur:
            # Clear active cart references & nullify historical order_items FK safely if needed
            cur.execute("DELETE FROM cart_items")
            cur.execute("UPDATE order_items SET furniture_id = NULL WHERE furniture_id IS NOT NULL")
            cur.execute("DELETE FROM furniture_items")
            cur.execute("DELETE FROM floor_media")
            cur.execute("DELETE FROM floors")
            cur.execute("DELETE FROM buildings")

            # Ensure initial_seed_completed remains true so legacy defaults never resurrect
            cur.execute(
                """
                INSERT INTO app_settings (key, value)
                VALUES ('initial_seed_completed', 'true')
                ON CONFLICT (key) DO UPDATE SET value = 'true'
                """
            )

            for b_order, b in enumerate(CATALOG, start=1):
                cur.execute(
                    """
                    INSERT INTO buildings (id, name, purpose, description, facade_style, display_order)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (b["id"], b["name"], b["purpose"], b["description"], b["facadeStyle"], b_order),
                )

                for f_order, fl in enumerate(b["floors"], start=1):
                    total_floors += 1
                    slug = fl["slug"]
                    room_dir = f"floors/{slug}/rooms"
                    mob_dir = f"floors/{slug}/rooms_mobile"
                    room_files = sorted(p.name for p in (FLOORS_DIR / slug / "rooms").glob("*.webp"))
                    thumb_files = sorted(p.name for p in (FLOORS_DIR / slug / "thumbs").glob("*.webp"))

                    cur.execute(
                        """
                        INSERT INTO floors (
                            id, building_id, label, display_order, mode, room_dir, mobile_room_dir,
                            frame_count, transition_style, transition_config, managed
                        )
                        VALUES (%s, %s, %s, %s, 'photos', %s, %s, %s, %s, %s, TRUE)
                        """,
                        (
                            fl["id"],
                            b["id"],
                            fl["label"],
                            f_order,
                            room_dir,
                            mob_dir,
                            len(room_files),
                            fl["style"],
                            Jsonb(db.sanitize_transition_config(fl["config"])),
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

        conn.commit()

    db.sync_snapshot_json()
    db.close_pool()
    print(f"SUCCESS: Built {len(CATALOG)} buildings, {total_floors} floors (all 12 transition styles), 48 unique rooms, and {total_items} curated furniture items!")


if __name__ == "__main__":
    main()
