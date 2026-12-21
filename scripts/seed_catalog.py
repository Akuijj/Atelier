#!/usr/bin/env python3
"""Bulk Architectural Catalog Generator for the Interactive Furniture Store.

Generates N unique purpose-driven buildings (default 100), each with 1 to 10
floors and distinct shoppable furniture pieces, reusing verified high-res media
folders already on disk (0 extra disk space, managed=False so deleting a demo
building never deletes real media folders).

Usage:
  .venv/bin/python scripts/seed_catalog.py                  # Generate 100 demo buildings
  .venv/bin/python scripts/seed_catalog.py --count 100 --min-floors 1 --max-floors 10
  .venv/bin/python scripts/seed_catalog.py --clear          # Remove all demo-* buildings cleanly
"""

import argparse
import os
import random
import sys
import time

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from psycopg.types.json import Jsonb
import db

# -----------------------------------------------------------------------------
# CURATED ARCHITECTURAL TAXONOMY & FURNITURE CATALOG (8 PURPOSES)
# -----------------------------------------------------------------------------
ARCH_PREFIXES = [
    "Aurelia", "Verona", "Kanso", "Sora", "Brera", "Solstice", "Kyoto", "Alabaster",
    "Monolith", "Vespera", "Lumina", "Copenhagen", "Amalfi", "Palma", "Belvedere",
    "Opaline", "Carrara", "Nordic", "Atrium", "Arden", "Velluto", "Bespoke",
    "Cinder", "Ciel", "Dune", "Elysian", "Forma", "Grove", "Haven", "Idyll",
    "Jura", "Kova", "Linden", "Marais", "Nori", "Orchard", "Pietra", "Quarry",
    "Riva", "Sable", "Tallow", "Umbra", "Vesper", "Wren", "Yara", "Zenn",
    "Calma", "Lumen", "Hearth", "Solana", "Mirage", "Kestrel", "Tierra", "Vela",
]

PURPOSE_CATALOG = {
    "Living Room": {
        "nouns": ["Living Pavilion", "Lounge House", "Salon Residence", "Living Gallery", "Parlor Annex"],
        "facades": ["concrete_timber", "travertine_brass", "nordic_chalk"],
        "floor_themes": [
            "Open Lounge", "Fireside Salon", "Media Suite", "Reading Gallery", "Sunlit Parlor",
            "Atelier Lounge", "Corner Terrace Living", "Conversation Pit", "Penthouse Salon", "Velvet Study",
        ],
        "descriptions": [
            "Curated low-slung seating, architectural coffee tables, and warm indirect lighting.",
            "Sculptural living ensembles pairing solid oak, travertine, and tactile bouclé upholstery.",
        ],
        "items": [
            ("Modular Bouclé Sectional Sofa", 3450, "Ivory wool bouclé & kiln-dried white oak", "310 × 105 × 76 cm", "Deep architectural lounge sectional with hand-tufted cushions and recessed timber plinth."),
            ("Monolithic Travertine Coffee Table", 1680, "Honed Roman travertine stone", "140 × 85 × 34 cm", "Carved hollow-core natural stone plinth with subtle matte chamfered edges."),
            ("Saddle Leather Lounge Armchair", 1890, "Full-grain cognac leather & smoked walnut", "78 × 82 × 74 cm", "Cantilevered sculptural lounge chair stitched by hand for enduring patina."),
            ("Fluted White Oak Credenza", 2340, "Quarter-sawn white oak & brushed brass", "210 × 48 × 72 cm", "Rhythmic vertical tambour doors concealing adjustable cable-managed media storage."),
            ("Hand-Knotted Moroccan Wool Rug", 1290, "100% undyed Atlas highland wool", "300 × 240 cm", "Plush architectural pile woven on traditional looms with subtle tonal geometry."),
            ("Sculptural Plaster Floor Lamp", 790, "Hand-troweled lime plaster & warm LED", "34 × 34 × 158 cm", "Organic column diffuser casting an even 2700K architectural gallery wash."),
            ("Brushed Brass Drum Side Table", 640, "Aged satin brass over spun steel", "46 × 46 × 52 cm", "Minimalist cylindrical accent table with softly hand-burnished top."),
            ("Linen Daybed Chaise", 2150, "Belgian heavyweight linen & natural ash", "200 × 86 × 44 cm", "Clean-lined architectural daybed ideal for open-plan window bays."),
            ("Smoked Glass Entry Console", 1420, "15mm bronze tempered glass & blackened steel", "160 × 40 × 78 cm", "Floating translucent console table catching natural daylight across the room."),
            ("Walnut Vinyl & Audio Cabinet", 2580, "American black walnut & woven linen grille", "180 × 50 × 68 cm", "Acoustically transparent console designed for hi-fi listening rooms."),
        ],
    },
    "Bedroom": {
        "nouns": ["Bedroom Villa", "Sleep Sanctuary", "Suite House", "Rest Pavilion", "Chamber Residence"],
        "facades": ["nordic_chalk", "terracotta_plaster", "travertine_brass"],
        "floor_themes": [
            "Primary Sanctuary", "Guest Linen Suite", "Garden Bedroom", "Loft Sleep Deck", "Canopy Chamber",
            "Minimalist Tatami Suite", "Dressing & Wardrobe Wing", "Evening Retreat", "Terrace Bedroom", "Penthouse Suite",
        ],
        "descriptions": [
            "Restorative sleep architecture crafted from natural ash, organic linen, and diffused light.",
            "Serene private suites combining low platform beds, acoustic textiles, and warm bedside cabinetry.",
        ],
        "items": [
            ("Low-Profile White Oak Platform Bed", 2890, "Solid European white oak & slatted beech", "215 × 195 × 82 cm", "Japanese-inspired floating timber frame with integrated perimeter shelf."),
            ("Upholstered Bouclé Headboard Bed", 3250, "Oatmeal alpaca bouclé & solid maple", "220 × 200 × 104 cm", "Softly curved wrap-around headboard engineered for effortless evening reading."),
            ("Fluted Ash Bedside Nightstand", 760, "Bleached ash wood & honed marble top", "56 × 44 × 52 cm", "Soft-close fluted drawer chest topped with cool natural stone."),
            ("Architectural Sliding Door Wardrobe", 4480, "Smoked oak veneer & reeded bronze glass", "240 × 62 × 235 cm", "Built-in closet system with translucent fluted panels and interior sensor lighting."),
            ("Curved Walnut Dressing Bench", 940, "Solid walnut & cream shearling cushion", "145 × 46 × 45 cm", "End-of-bed bench balancing tactile softness with sculpted timber legs."),
            ("Brushed Brass Bedside Wall Sconce", 420, "Unlacquered solid brass & frosted glass", "14 × 18 × 32 cm", "Articulated warm-dim reading sconce with tactile rotary switch."),
            ("Linen Canopy Four-Poster Bed", 3690, "Matte blackened oak & sheer Belgian linen", "218 × 190 × 215 cm", "Slender architectural frame creating an intimate room-within-a-room."),
            ("Travertine Vanity Mirror & Shelf", 1180, "Honed beige travertine & silvered glass", "88 × 24 × 172 cm", "Full-height dressing mirror anchored by a floating natural stone ledge."),
            ("Woven Rattan Bedroom Accent Chair", 890, "Natural cane webbing & oiled teak", "68 × 74 × 76 cm", "Airy corner reading chair crafted with traditional mortise-and-tenon joinery."),
            ("Organic Cashmere Throw & Pillow Set", 540, "Grade-A Mongolian cashmere & stonewashed linen", "180 × 140 cm", "Layered neutral bedding ensemble woven for year-round breathable warmth."),
        ],
    },
    "Kitchen & Dining": {
        "nouns": ["Dining House", "Culinary Pavilion", "Kitchen Studio", "Table Gallery", "Bistro Residence"],
        "facades": ["travertine_brass", "concrete_timber", "terracotta_plaster"],
        "floor_themes": [
            "Chef's Kitchen", "Formal Dining Hall", "Breakfast Conservatory", "Wine & Tasting Room", "Pantry & Island Bar",
            "Banquette Alcove", "Marble Bistro Loft", "Open Culinary Studio", "Entertaining Gallery", "Rooftop Dining Salon",
        ],
        "descriptions": [
            "Architectural dining tables, sculptural seating, and monolithic stone islands built for gathering.",
            "Warm culinary interiors uniting honed limestone, solid walnut, and hand-finished metalwork.",
        ],
        "items": [
            ("Monolithic Travertine 8-Seat Dining Table", 4650, "Vein-cut Italian travertine", "260 × 105 × 75 cm", "Double-pedestal architectural dining table sealed for everyday dining."),
            ("Solid Walnut Architectural Dining Table", 3490, "FSC-certified American walnut", "240 × 100 × 75 cm", "Bevel-edge plank tabletop resting on sculpted trestle architecture."),
            ("Sculpted Ash Wishbone Dining Chair", 580, "Steam-bent ash & hand-woven paper cord", "55 × 52 × 76 cm", "Ergonomic curved backrest crafted for multi-hour dining comfort."),
            ("Bouclé Counter Height Bar Stool", 690, "Performance cream bouclé & blackened steel", "48 × 50 × 94 cm", "Minimalist island stool with supportive wrap-around lumbar curve."),
            ("Fluted Oak Architectural Kitchen Island", 5900, "Rift-cut white oak & Taj Mahal quartzite", "280 × 110 × 92 cm", "Freestanding culinary centerpiece with waterfall stone slab and concealed drawers."),
            ("Linear Brushed Brass Dining Pendant", 1140, "Solid machined brass & opal diffuser", "165 × 8 × 12 cm", "Razor-thin dimmable suspension bar engineered for glare-free table illumination."),
            ("Smoked Oak Sideboard Buffet", 2790, "Fumed European oak & honed limestone", "200 × 48 × 82 cm", "Generous tableware storage credenza with inset natural stone serving top."),
            ("Saddle Leather Bistro Counter Stool", 740, "Vegetable-tanned leather & solid oak", "44 × 46 × 66 cm", "Backless architectural stool tucking cleanly beneath island overhangs."),
            ("Fluted Glass Wine & Glassware Cabinet", 3180, "Blackened ash & vertical reeded glass", "110 × 46 × 195 cm", "Illuminated bar vitrine showcasing decanters and stemware behind soft refraction."),
            ("Artisan Stoneware 16-Piece Dining Set", 390, "Kiln-fired matte speckled stoneware", "Service for 4", "Hand-glazed architectural dinnerware finished in warm chalk and sand tones."),
        ],
    },
    "Workspace": {
        "nouns": ["Workspace Loft", "Design Studio", "Atelier Tower", "Office Annex", "Library House"],
        "facades": ["charcoal_steel", "concrete_timber", "nordic_chalk"],
        "floor_themes": [
            "Executive Study", "Architectural Drafting Loft", "Quiet Library", "Boardroom Gallery", "Creative Studio",
            "Focus Pod Floor", "Material Sample Lab", "Private Office Wing", "Acoustic Lounge", "Founder's Penthouse",
        ],
        "descriptions": [
            "Focused architectural workspaces combining solid hardwood desks, acoustic serenity, and task lighting.",
            "Precision-engineered studio environments designed for clarity, craft, and ergonomic longevity.",
        ],
        "items": [
            ("Solid Walnut Executive Architect Desk", 2950, "Oiled black walnut & matte gunmetal steel", "200 × 90 × 74 cm", "Concealed cable trough and leather-lined utility drawer built into a floating slab."),
            ("Full-Grain Leather Ergonomic Task Chair", 1590, "Aniline black leather & cast aluminum", "66 × 64 × 102 cm", "Synchronized tilt mechanism veiled inside a tailored architectural silhouette."),
            ("Modular Matte Steel Shelving System", 2180, "Powder-coated architectural steel & oak", "240 × 36 × 210 cm", "Open wall-mounted library system for monographs, prototypes, and objects."),
            ("Acoustic Oak Slat Partition Screen", 1320, "White oak battens & recycled wool felt", "160 × 42 × 185 cm", "Freestanding sound-absorbing room divider softening open-plan reverberation."),
            ("Machined Aluminum Architect Task Lamp", 480, "Anodized charcoal aluminum & high-CRI LED", "48 × 16 × 54 cm", "Counterweighted precision arm delivering crisp 97-CRI daylight onto work surfaces."),
            ("Minimalist 10-Seat Conference Table", 4850, "Smoked ash veneer & architectural concrete legs", "320 × 120 × 74 cm", "Integrated flush power hatches for seamless studio presentations."),
            ("Leather-Inlay Studio Writing Desk", 1840, "Natural ash & dove-grey saddle leather", "145 × 70 × 75 cm", "Compact home-office desk with soft-touch writing surface and brass pulls."),
            ("Cantilever Chrome & Leather Visitor Chair", 860, "Tubular brushed steel & espresso leather", "58 × 60 × 80 cm", "Responsive spring-steel guest seating inspired by modernist studio icons."),
            ("Rolling White Oak File Pedestal", 790, "Solid white oak & soft-roll concealed casters", "44 × 54 × 60 cm", "Clean-fronted under-desk drawer tower with lockable top tray."),
            ("Floor-to-Ceiling Walnut Library Bookcase", 3420, "American walnut & blackened brass uprights", "180 × 38 × 240 cm", "Architectural display shelving anchoring quiet reading and study rooms."),
        ],
    },
    "Outdoor": {
        "nouns": ["Terrace Villa", "Courtyard Pavilion", "Garden House", "Veranda Residence", "Patio Retreat"],
        "facades": ["terracotta_plaster", "travertine_brass", "concrete_timber"],
        "floor_themes": [
            "Poolside Terrace", "Olive Courtyard", "Pergola Dining Deck", "Rooftop Sun Lounge", "Botanical Veranda",
            "Firepit Garden", "Coastal Pavilion", "Stone Loggia", "Solarium Terrace", "Sky Garden",
        ],
        "descriptions": [
            "Weather-engineered teak, cast stone, and marine-grade woven lounge collections for open-air living.",
            "Mediterranean and architectural courtyard settings designed for effortless indoor-outdoor flow.",
        ],
        "items": [
            ("Grade-A Teak Modular Outdoor Sectional", 4120, "Unfinished plantation teak & Sunbrella linen", "290 × 100 × 72 cm", "Quick-dry reticulated foam cushions resting on a slatted architectural teak frame."),
            ("Woven Marine-Rope Courtyard Armchair", 1140, "UV-stabilized olefin rope & oiled teak", "76 × 80 × 75 cm", "Breathable hand-woven backrest paired with weatherproof stone-colored cushions."),
            ("Cast Architectural Concrete Garden Table", 2890, "Fiber-reinforced sealed stone concrete", "240 × 105 × 75 cm", "Sculptural monolithic outdoor dining table impervious to sun and rain."),
            ("Teak Resort Poolside Sun Lounger", 1380, "Solid marine teak & sand performance weave", "205 × 74 × 32 cm", "Five-position reclining daybed with recessed solid brass wheels."),
            ("Cast Stone Architectural Fire Bowl", 1460, "Hand-cast volcanic concrete & stainless burner", "105 × 105 × 38 cm", "Low sculptural centerpiece anchoring evening terrace gatherings."),
            ("Powder-Coated Pergola Canopy Daybed", 3580, "Textured warm-taupe aluminum & sheer outdoor drapes", "210 × 190 × 210 cm", "Architectural shade pavilion built for tranquil garden afternoons."),
            ("Terrazzo & Teak Outdoor Bistro Table", 980, "Honed Venetian terrazzo & solid teak", "90 × 90 × 74 cm", "Speckled natural aggregate tabletop sized for balconies and morning espresso."),
            ("Solar Matte Brass Pathway Lantern", 320, "Weatherproof bronze-brass & warm frosted glass", "22 × 22 × 54 cm", "Cordless architectural outdoor lantern providing 12 hours of dusk glow."),
            ("Slatted Teak Architectural Garden Bench", 1090, "Kiln-dried solid teak", "180 × 48 × 44 cm", "Timeless minimalist bench weathering gracefully to silver-grey patina."),
            ("Sculpted Clay Planter Vessel Trio", 560, "Frost-resistant raw terracotta ceramic", "Set of 3 (40–65 cm)", "Hand-thrown matte architectural planters for olive trees and evergreens."),
        ],
    },
    "Hospitality": {
        "nouns": ["Boutique Lobby", "Hotel Suite", "Lounge Annex", "Club House", "Palazzo Residence"],
        "facades": ["travertine_brass", "charcoal_steel", "terracotta_plaster"],
        "floor_themes": [
            "Grand Lobby", "Concierge Lounge", "Cocktail Salon", "VIP Suite", "Gallery Bar",
            "Check-In Atrium", "Library Bar", "Private Dining Club", "Spa Waiting Room", "Sky Lounge",
        ],
        "descriptions": [
            "Contract-grade boutique hotel lobbies, sculptural velvet seating, and statement stone bars.",
            "Inviting hospitality spaces crafted with durable luxury finishes and atmospheric lighting.",
        ],
        "items": [
            ("Grand Curved Velvet Lobby Sofa", 5450, "Contract mohair velvet & solid walnut plinth", "360 × 135 × 78 cm", "Sweeping sculptural centerpiece engineered for boutique hotel atriums."),
            ("Monolithic Marble Concierge Desk", 6850, "Honed Rosso Levanto & travertine stone", "240 × 85 × 106 cm", "Architectural reception monolith with recessed warm LED toe-kick."),
            ("Aged Brass & Nero Marquina Cocktail Table", 1290, "Honed black marble & antique solid brass", "70 × 70 × 46 cm", "Weighted café and lounge table balancing slender stem with rich stone veining."),
            ("Tufted Cognac Leather Club Armchair", 2240, "Full-grain Italian leather & dark oak", "84 × 88 × 78 cm", "Generously proportioned hospitality lounge chair designed for lasting comfort."),
            ("Double-Height Brass Pendant Cluster", 2890, "Hand-blown smoked glass & brushed brass", "110 × 110 × 180 cm", "Cascading nine-globe chandelier tailored for tall architectural foyers."),
            ("Walnut & Brass Luggage Valet Bench", 1180, "Solid walnut slats & saddle leather straps", "125 × 50 × 46 cm", "Boutique guestroom bench combining refined joinery with scuff protection."),
            ("Bespoke Rolling Brass Bar Cart", 1540, "Brushed satin brass & fluted tempered glass", "92 × 46 × 82 cm", "Two-tier cocktail service trolley gliding quietly on rubberized casters."),
            ("Upholstered Channel-Tuft Banquette", 3890, "Stain-resistant wool bouclé & smoked oak", "260 × 74 × 88 cm", "Modular restaurant and lounge seating built to commercial durability specs."),
            ("Sculptural Limestone Display Pedestal", 1420, "Chiseled French limestone", "45 × 45 × 105 cm", "Architectural gallery plinth elevating floral sculptures and art books."),
            ("Arched Bronze Lobby Statement Mirror", 1690, "Patina bronze frame & tinted architectural mirror", "120 × 4 × 220 cm", "Floor-leaning monumental mirror expanding light and spatial depth."),
        ],
    },
    "Residence": {
        "nouns": ["Urban Residence", "Penthouse Tower", "Duplex House", "Townhouse Villa", "Courtyard Home"],
        "facades": ["concrete_timber", "nordic_chalk", "charcoal_steel"],
        "floor_themes": [
            "Ground Entry & Living", "Open Family Level", "Mezzanine Gallery", "Private Bedroom Floor", "Kitchen & Terrace",
            "Library & Study Level", "Guest Quarters", "Garden Duplex", "Upper Salon", "Penthouse Observatory",
        ],
        "descriptions": [
            "Complete multi-room architectural residences uniting living, dining, and serene private quarters.",
            "Cohesive whole-home furniture collections designed around timeless natural materials.",
        ],
        "items": [
            ("Signature Open-Plan Corner Sectional", 4250, "Natural linen-cotton weave & solid oak", "330 × 210 × 76 cm", "Generous family centerpiece linking open-plan living and dining zones."),
            ("White Oak Entryway Console & Bench", 1740, "Solid European oak & honed stone tray", "165 × 42 × 78 cm", "Welcoming architectural foyer ensemble with integrated key and shoe shelf."),
            ("Hand-Blown Murano Glass Chandelier", 2680, "Opaline Murano glass & satin bronze", "95 × 95 × 62 cm", "Luminous multi-arm centerpiece diffusing warm glow across dining and living areas."),
            ("Walnut Reading Nook Lounge Chair", 1620, "Sculpted American walnut & wool bouclé", "74 × 80 × 76 cm", "Quiet architectural accent chair proportioned for sunlit corners."),
            ("Modular Hallway Storage Credenza", 2490, "Matte lacquer putty & natural ash", "220 × 45 × 76 cm", "Minimalist push-latch storage keeping residence corridors clutter-free."),
            ("Cast Bronze Sculptural Accent Stool", 890, "Sand-cast patinated bronze", "36 × 36 × 45 cm", "Heirloom side table or extra seat with subtle hand-hammered texture."),
            ("Minimalist Limestone Hearth Bench", 1980, "Honed Portuguese limestone", "190 × 46 × 42 cm", "Clean architectural stone bench framing modern fireplaces or window walls."),
            ("Floor-to-Ceiling Belgian Linen Drapery", 1120, "100% heavy-weave Belgian flax linen", "300 × 280 cm pair", "Weighted architectural curtains filtering daylight into a soft studio haze."),
            ("Solid Oak Round Family Dining Table", 2640, "Solid white oak with fluted drum base", "150 × 150 × 75 cm", "Circular conversation table crafted for intimate multi-generational meals."),
            ("Hand-Tufted Tonal Wool Runner Rug", 680, "100% New Zealand virgin wool", "320 × 85 cm", "Quiet geometric hallway runner softening acoustics between rooms."),
        ],
    },
    "Lighting & Decor": {
        "nouns": ["Lighting Gallery", "Object House", "Atelier Pavilion", "Luminaire Studio", "Design Vault"],
        "facades": ["nordic_chalk", "charcoal_steel", "travertine_brass"],
        "floor_themes": [
            "Sculptural Chandeliers", "Table & Desk Lamps", "Wall Sconce Gallery", "Ceramic & Stone Objects", "Mirrors & Glass",
            "Textile & Rug Salon", "Alabaster Light Room", "Bronze Castings", "Minimalist Pendants", "Collector's Showcase",
        ],
        "descriptions": [
            "Architectural luminaires, hand-carved alabaster lamps, mirrors, and sculptural home objects.",
            "Tactile finishing accents designed to elevate light, shadow, and material warmth across every room.",
        ],
        "items": [
            ("Carved Alabaster Disc Suspension Lamp", 1480, "Natural translucent Spanish alabaster & brass", "58 × 58 × 14 cm", "Floating stone luminaire revealing organic veining when illuminated."),
            ("Hand-Blown Opaline Mushroom Table Lamp", 520, "Acid-etched triplex opaline glass", "30 × 30 × 42 cm", "Warm architectural bedside or credenza glow with touch dimming."),
            ("Architectural Linear Brass Chandelier", 2190, "Solid brushed brass & hand-blown diffusers", "180 × 26 × 48 cm", "Balanced geometric suspension fixture spanning dining tables and islands."),
            ("Sculptural Travertine Totem Floor Lamp", 1340, "Stacked honed travertine & raw silk shade", "38 × 38 × 162 cm", "Monolithic architectural light column anchoring quiet living corners."),
            ("Cast Bronze Architectural Wall Sconce Pair", 840, "Lost-wax cast bronze & warm LED", "12 × 9 × 38 cm (pair)", "Up-and-down grazing wall lights sculpting plaster and timber wall textures."),
            ("Frameless Arched Full-Length Floor Mirror", 1090, "Low-iron distortion-free glass & brass cleat", "95 × 3 × 205 cm", "Minimalist beveled arch mirror amplifying natural light across any apartment."),
            ("Hand-Thrown Stoneware Architectural Vessels", 360, "Unglazed raw stoneware clay", "Set of 3 (24–46 cm)", "Matte mineral-textured sculptural vases crafted for minimalist shelving."),
            ("Woven Acoustic Wool Wall Tapestry", 980, "Hand-loomed undyed merino wool & oak dowel", "120 × 170 cm", "Textural relief wall artwork softening modern concrete and glass rooms."),
            ("Smoked Glass Dome Pendant Light", 690, "Mouth-blown smoked borosilicate glass", "42 × 42 × 36 cm", "Warm amber filament glow suspended cleanly above kitchen counters or nooks."),
            ("Brushed Steel Minimalist Candelabra", 260, "CNC-milled solid stainless steel", "32 × 12 × 24 cm", "Precision-weighted sculptural dining centerpiece for taper candles."),
        ],
    },
}

FINISH_VARIANTS = [
    "No. 01", "Atelier Edition", "Studio Series", "Gallery Spec", "Reserve Finish",
    "Natural Tone", "Warm Stone", "Smoked Edition", "Monolith Line", "Signature",
]

# Balanced natural hotspot positions across room views (avoids edges & overlaps)
HOTSPOT_SLOTS = [
    (28.5, 58.0), (52.0, 62.5), (73.5, 55.0), (38.0, 44.0), (64.5, 42.0),
    (22.0, 68.0), (78.0, 66.0), (47.0, 34.0), (60.0, 72.0), (34.0, 70.0),
]


def discover_media_templates():
    """Scan disk for real verified photo and video asset directories."""
    photo_candidates = [
        "Floor_3", "floors/floor_7", "floors/floor_8", "floors/floor_9",
        "floors/floor_10", "floors/floor_11", "floors/floor_12",
    ]
    video_candidates = ["floor_1", "floor_2"]

    photo_templates = []
    for rel in photo_candidates:
        rooms_dir = os.path.join(ROOT_DIR, rel, "rooms")
        if not os.path.isdir(rooms_dir):
            continue
        room_files = sorted(f for f in os.listdir(rooms_dir) if f.endswith((".webp", ".jpg", ".png")))
        if len(room_files) < 2:
            continue
        mob_dir = f"{rel}/rooms_mobile" if os.path.isdir(os.path.join(ROOT_DIR, rel, "rooms_mobile")) else None
        thumbs_dir = os.path.join(ROOT_DIR, rel, "thumbs")
        thumbs = []
        if os.path.isdir(thumbs_dir):
            thumbs = [f"{rel}/thumbs/{t}" for t in sorted(os.listdir(thumbs_dir)) if t.endswith((".webp", ".jpg", ".png"))][:3]
        if not thumbs:
            thumbs = [f"{rel}/rooms/{rf}" for rf in room_files[:3]]
        photo_templates.append({
            "mode": "photos",
            "roomDir": f"{rel}/rooms",
            "mobileRoomDir": mob_dir,
            "rooms": room_files,
            "thumbs": thumbs,
        })

    video_templates = []
    for rel in video_candidates:
        frames_dir = os.path.join(ROOT_DIR, rel, "frames")
        if not os.path.isdir(frames_dir):
            continue
        frame_files = sorted(f for f in os.listdir(frames_dir) if f.endswith(".webp"))
        if not frame_files:
            continue
        mp4_rel = f"{rel}/walkthrough.mp4" if os.path.isfile(os.path.join(ROOT_DIR, rel, "walkthrough.mp4")) else None
        thumbs_dir = os.path.join(ROOT_DIR, rel, "thumbs")
        thumbs = []
        if os.path.isdir(thumbs_dir):
            thumbs = [f"{rel}/thumbs/{t}" for t in sorted(os.listdir(thumbs_dir)) if t.endswith((".webp", ".jpg", ".png"))][:3]
        n_frames = len(frame_files)
        video_templates.append({
            "mode": "video",
            "frameDir": f"{rel}/frames",
            "videoSrc": mp4_rel,
            "frameCount": n_frames,
            "previewFrames": [1, max(1, n_frames // 2), n_frames],
            "thumbs": thumbs,
        })

    if not photo_templates and not video_templates:
        raise RuntimeError("No valid media template directories found on disk.")
    return photo_templates, video_templates


def clear_demo_buildings() -> int:
    db.init_db()
    with db.get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM buildings WHERE id LIKE 'demo-%'")
            removed = cur.rowcount
            cur.execute("SELECT id FROM buildings ORDER BY display_order ASC, id ASC")
            for idx, r in enumerate(cur.fetchall(), start=1):
                cur.execute("UPDATE buildings SET display_order = %s WHERE id = %s", (idx, r["id"]))
        conn.commit()
    db.sync_snapshot_json()
    return removed


def seed_buildings(count: int, min_floors: int, max_floors: int, seed: int):
    t0 = time.perf_counter()
    rng = random.Random(seed)
    db.init_db()

    photo_templates, video_templates = discover_media_templates()
    purposes = list(PURPOSE_CATALOG.keys())
    styles = list(db.VALID_TRANSITION_STYLES)
    feels = list(db.VALID_MOTION_FEELS)
    dwells = list(db.VALID_DWELL_MOTIONS)
    intensities = list(db.VALID_INTENSITIES)

    # Clear any prior demo-* rows first so re-running is cleanly idempotent
    with db.get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM buildings WHERE id LIKE 'demo-%'")
            cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM buildings")
            base_b_order = cur.fetchone()["mx"]
            cur.execute("SELECT COALESCE(MAX(display_order), 0) AS mx FROM floors")
            base_f_order = cur.fetchone()["mx"]

            used_names = set()
            building_rows = []
            floor_rows = []
            media_rows = []
            item_rows = []

            f_order_cursor = base_f_order
            total_floors = 0
            total_items = 0

            for b_idx in range(1, count + 1):
                bid = f"demo-b{b_idx:03d}"
                purpose = purposes[(b_idx - 1) % len(purposes)]
                p_data = PURPOSE_CATALOG[purpose]

                # Guarantee 100 unique tasteful architectural building names
                prefix = ARCH_PREFIXES[(b_idx - 1) % len(ARCH_PREFIXES)]
                noun = p_data["nouns"][((b_idx - 1) // len(purposes)) % len(p_data["nouns"])]
                name = f"{prefix} {noun}"
                if name in used_names:
                    suffix_num = (b_idx % 9) + 1
                    name = f"{prefix} {noun} {suffix_num:02d}"
                used_names.add(name)

                facade = p_data["facades"][b_idx % len(p_data["facades"])]
                desc = p_data["descriptions"][b_idx % len(p_data["descriptions"])]

                building_rows.append((
                    bid,
                    name,
                    purpose,
                    desc,
                    facade,
                    base_b_order + b_idx,
                    True,
                ))

                # Balanced 1..10 floor distribution across all 100 buildings
                span = max(1, max_floors - min_floors + 1)
                n_floors = min_floors + ((b_idx * 7 + rng.randint(0, span - 1)) % span)

                for fl_num in range(1, n_floors + 1):
                    f_order_cursor += 1
                    total_floors += 1
                    fid = f"demo-f{b_idx:03d}-{fl_num:02d}"
                    theme = p_data["floor_themes"][(fl_num - 1 + b_idx) % len(p_data["floor_themes"])]
                    fl_label = f"Floor {fl_num:02d} · {theme}"

                    # ~82% WebGL2 photo floors, ~18% WebCodecs video floors
                    use_video = bool(video_templates) and ((b_idx + fl_num) % 6 == 0)
                    if use_video:
                        tpl = video_templates[(b_idx + fl_num) % len(video_templates)]
                        floor_rows.append((
                            fid, bid, fl_label, f_order_cursor, "video",
                            tpl["frameDir"], tpl["videoSrc"], None, None,
                            tpl["frameCount"], "portal_dolly", Jsonb(db.sanitize_transition_config({})), False,
                        ))
                        for t_idx, t_path in enumerate(tpl["thumbs"], start=1):
                            media_rows.append((fid, "thumb", t_idx, t_path, None, 0.5, 0.5))
                        for p_idx, pf in enumerate(tpl["previewFrames"], start=1):
                            media_rows.append((fid, "preview_frame", p_idx, None, pf, 0.5, 0.5))
                        stop_pool = [
                            max(1, int(tpl["frameCount"] * 0.22)),
                            max(1, int(tpl["frameCount"] * 0.52)),
                            max(1, int(tpl["frameCount"] * 0.78)),
                        ]
                    else:
                        tpl = photo_templates[(b_idx * 3 + fl_num) % len(photo_templates)]
                        t_style = styles[(b_idx + fl_num) % len(styles)]
                        t_cfg = {
                            "intensity": intensities[(b_idx + fl_num) % len(intensities)],
                            "motionFeel": feels[(b_idx + fl_num) % len(feels)],
                            "dwellMotion": dwells[(b_idx * 2 + fl_num) % len(dwells)],
                            "velocityReactive": True,
                        }
                        n_rooms = len(tpl["rooms"])
                        floor_rows.append((
                            fid, bid, fl_label, f_order_cursor, "photos",
                            None, None, tpl["roomDir"], tpl["mobileRoomDir"],
                            n_rooms, t_style, Jsonb(t_cfg), False,
                        ))
                        for r_idx, rf in enumerate(tpl["rooms"], start=1):
                            fx = round(0.42 + ((b_idx + r_idx) % 5) * 0.04, 3)
                            fy = round(0.46 + ((fl_num + r_idx) % 3) * 0.04, 3)
                            media_rows.append((fid, "room", r_idx, rf, None, fx, fy))
                        for t_idx, t_path in enumerate(tpl["thumbs"], start=1):
                            media_rows.append((fid, "thumb", t_idx, t_path, None, 0.5, 0.5))
                        stop_pool = list(range(1, n_rooms + 1))

                    # 3 to 5 distinct purpose-matched furniture items per floor
                    n_items = 3 + ((b_idx + fl_num) % 3)
                    chosen_items = rng.sample(p_data["items"], k=min(n_items, len(p_data["items"])))
                    chosen_slots = rng.sample(HOTSPOT_SLOTS, k=len(chosen_items))

                    for it_idx, (base_item, (px, py)) in enumerate(zip(chosen_items, chosen_slots), start=1):
                        total_items += 1
                        item_name, base_price, mat, dims, item_desc = base_item
                        edition = FINISH_VARIANTS[(b_idx + fl_num + it_idx) % len(FINISH_VARIANTS)]
                        full_name = f"{item_name} — {edition}"
                        # Slight curated price variation (+/- up to 15%, rounded cleanly to $10)
                        price_mult = 0.90 + ((b_idx * 13 + fl_num * 7 + it_idx * 5) % 26) / 100.0
                        final_price = int(round((base_price * price_mult) / 10.0) * 10)
                        stock = 5 + ((b_idx + fl_num * 3 + it_idx) % 26)
                        stop_num = stop_pool[(it_idx - 1) % len(stop_pool)]
                        iid = f"demo-i{b_idx:03d}-{fl_num:02d}-{it_idx}"

                        item_rows.append((
                            iid, fid, stop_num, px, py, full_name, final_price * 100,
                            mat, dims, item_desc, stock, True,
                        ))

            # High-speed bulk SQL inserts
            cur.executemany(
                """
                INSERT INTO buildings (id, name, purpose, description, facade_style, display_order, is_published)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                building_rows,
            )
            cur.executemany(
                """
                INSERT INTO floors (
                    id, building_id, label, display_order, mode, frame_dir, video_src,
                    room_dir, mobile_room_dir, frame_count, transition_style, transition_config, managed
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                floor_rows,
            )
            cur.executemany(
                """
                INSERT INTO floor_media (floor_id, media_type, sort_order, file_path, frame_number, focal_x, focal_y)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                media_rows,
            )
            cur.executemany(
                """
                INSERT INTO furniture_items (
                    id, floor_id, frame_number, pos_x, pos_y, name, price_cents,
                    material, dimensions, description, stock_qty, is_active
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                item_rows,
            )
        conn.commit()

    db.sync_snapshot_json()
    elapsed = time.perf_counter() - t0
    print(
        f"Seeded {len(building_rows)} buildings, {total_floors} floors ({min_floors}-{max_floors}/building), "
        f"and {total_items} distinct shoppable furniture items in {elapsed:.2f}s!"
    )


def main():
    parser = argparse.ArgumentParser(description="Generate or clear bulk demo architectural buildings.")
    parser.add_argument("--count", type=int, default=100, help="Number of buildings to generate (default: 100)")
    parser.add_argument("--min-floors", type=int, default=1, help="Minimum floors per building (default: 1)")
    parser.add_argument("--max-floors", type=int, default=10, help="Maximum floors per building (default: 10)")
    parser.add_argument("--seed", type=int, default=42, help="Deterministic random seed")
    parser.add_argument("--clear", action="store_true", help="Delete all demo-* buildings while keeping real buildings")
    args = parser.parse_args()

    try:
        if args.clear:
            removed = clear_demo_buildings()
            print(f"Cleared {removed} demo buildings cleanly (all user buildings preserved).")
        else:
            seed_buildings(
                max(1, args.count),
                max(1, args.min_floors),
                max(args.min_floors, args.max_floors),
                args.seed,
            )
    finally:
        db.close_pool()


if __name__ == "__main__":
    main()
