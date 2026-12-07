"""Reusable 1,000+ 2D+3D Component & Asset Registry."""
from __future__ import annotations

from typing import Any, Dict, List


def _expand(category: str, kind: str, bases: List[str], variants: List[str], extra: Dict[str, Any] | None = None) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for b in bases:
        for v in variants:
            label = f"{b} — {v}" if v else b
            slug = label.lower().replace(" ", "_").replace("-", "_").replace("/", "_").replace("—", "").strip("_")
            out.append({"id": f"{category}_{slug}", "category": category, "kind": kind, "label": label, **(extra or {})})
    return out


def build_asset_registry() -> List[Dict[str, Any]]:
    """Return 1,000+ separate reusable 2D, 3D, 2.5D, B-Roll, Physics, Face/Hand/Hair, and Sound assets."""
    items: List[Dict[str, Any]] = []

    # 1. Characters (2 Forma 3D styles x 8 personas x 5 outfits = 80)
    personas = ["Rohan", "Bunty", "Mummy", "Papa", "Priya", "Sharmaji", "Chintu", "Dadi"]
    outfits = ["Casual", "Formal Blazer", "Shaadi Sherwani", "Creator Hoodie", "Tech Streetwear"]
    items += _expand("char3d_stickman", "3D", [f"Stickman3D {p}" for p in personas], outfits, {"glb": "char_style1_stickman.glb"})
    items += _expand("char3d_editorial", "3D", [f"Editorial3D {p}" for p in personas], outfits, {"glb": "char_style2_editorial.glb"})

    # 2. Hair Styles & Hair Physics (10 styles x 6 physics/color states = 60)
    hairs = ["Spiky", "Side Part", "Mummy Bun", "Curly Afro", "Long Ponytail", "Slick Back", "Cap Forward", "Cap Backwards", "Bald Shine", "Messy Fringe"]
    hair_fx = ["Idle", "Wind Sway", "Jump Bounce", "SlowMo Float", "Jet Black", "Warm Brown"]
    items += _expand("hair_physics", "2D+3D", hairs, hair_fx)

    # 3. Face Movements, Eye Gaze & Plosive Lip-Sync Visemes (15 x 6 = 90)
    faces = [
        "Eye Blink", "Eye Gaze Left", "Eye Gaze Right", "Eye Gaze Up", "Eye Gaze Down",
        "Eye Diagonal", "Brow Furrow Angry", "Brow Raise Curious", "Shock Wide Eyes",
        "Wince XC", "Plosive P-B-M", "Plosive T-D-N", "Open Vowel A", "Round Vowel O", "Smile Teeth",
    ]
    face_tones = ["Normal", "Shock Pale", "Angry Red", "Awkward Blue", "Happy Warm", "2.5D Shaded"]
    items += _expand("face_motion", "2D+3D", faces, face_tones)

    # 4. Hand Gestures & Body Animation Poses (16 x 5 = 80)
    hands_poses = [
        "Point Right", "Point Up", "Open Palm Explain", "Fist Pump", "Facepalm",
        "Thumbs Up", "Wave Hello", "Hold Phone", "Hold Chai Cup", "Type Keyboard",
        "Walk Cycle", "Sprint Run", "High Kick", "Punch Lunge", "Tug Fight", "SlowMo Leap",
    ]
    pose_speeds = ["1.0x Normal", "0.5x Half", "0.25x SlowMo", "Spring Overshoot", "Smear Trail"]
    items += _expand("hand_body_motion", "2D+3D", hands_poses, pose_speeds)

    # 5. Furniture (3D Forma + 2.5D Layered = 80)
    furn = ["Studio Desk", "Lounge Sofa", "Executive Chair", "Coffee Table", "Bookshelf", "Floor Lamp", "Potted Plant", "Shaadi Stage Sofa", "Dining Table", "TV Console"]
    furn_styles = ["3D Forma Oak", "3D Forma Matte", "2.5D Warm", "2.5D Dark Noir", "2.5D Vox Paper", "2.5D Crayon", "Shadow Cast", "Bloom Rim"]
    items += _expand("furniture_2d3d", "2.5D+3D", furn, furn_styles)

    # 6. Mountains & Outdoor Environments (12 x 6 = 72)
    mtns = ["Snowy Alpine Peak", "Himalayan Valley", "Sunset Ridge", "Misty Pine Forest", "Desert Dunes", "Coastal Cliff", "Volcanic Crater", "City Skyline", "Night Terrace", "Starfield Horizon", "Cloud Layer", "River Bend"]
    mtn_modes = ["3D Forma Mesh", "2.5D 3-Layer Parallax", "Fog Depth", "Golden Hour Bloom", "Noir Vignette", "Speed Ramp Drift"]
    items += _expand("mountain_env", "2.5D+3D", mtns, mtn_modes)

    # 7. Interior & Creator Backgrounds (12 x 6 = 72)
    bgs = ["Vox Editorial Grid", "Johnny Harris Map Desk", "Magnates Noir Office", "Iman Luxury Loft", "Ali Abdaal Desk", "Imperial Obsidian Stage", "Maximize Neon Void", "Devin UI Studio", "Arsacre Glass Room", "Kurzgesagt Cosmos", "Living Room", "Wedding Mandap"]
    bg_layers = ["Wide Shot", "Speaker Blur", "2.5D Parallax", "Bloom Glow", "Film Grain", "Warm Grade"]
    items += _expand("background_2d3d", "2.5D+3D", bgs, bg_layers)

    # 8. B-Roll Cutaways (Product, Screen, Data, Lifestyle = 120)
    brolls = [
        "Product Hero Spin", "Smartphone App Scroll", "Laptop Dashboard", "Analytics Chart Surge",
        "Money Counter Roll", "Newspaper Headline Zoom", "Map Pin Drop", "Studio Mic Close-Up",
        "Coffee Pour SlowMo", "Typing Hands Close-Up", "City Traffic Timelapse", "Server Rack Blink",
        "AI Avatar Wireframe", "Waveform Voice Sync", "Timeline Edit Scrub", "Social Feed Scroll",
        "Notification Pop Burst", "Trophy Spotlight", "Briefcase Open", "Camera Shutter Flash",
    ]
    broll_fx = ["Clean Cut", "Ken Burns Push", "0.35x SlowMo", "2.5D Tilt", "Whip Pan In", "Bloom Highlight", "Warm Grade"]
    items += _expand("broll_cutaway", "2D+3D", brolls, broll_fx)

    # 9. Physics, Collision & Bloom FX (14 x 8 = 112)
    phys = [
        "Gravity Drop Bounce", "Floor Collision Squash", "Elastic Spring Overshoot", "Pendulum Sway",
        "Orbital Ring Float", "Particle Burst", "Soft Bloom Halation", "Chromatic Aberration",
        "2-4 Frame Line Boil", "Action Speed Lines", "Dutch Angle Tilt", "Dolly Zoom",
        "Speed Ramp 0.25x", "35mm Organic Grain",
    ]
    phys_strength = ["Subtle", "Medium", "Strong", "Slow-Mo", "Beat-Locked", "Cinematic", "0.25x Ramp", "Collided"]
    items += _expand("physics_bloom_fx", "FX", phys, phys_strength)

    # 10. UI Widgets & Kinetic Typography (16 x 6 = 96)
    ui_typo = [
        "Bar Chart", "Line Graph", "KPI Counter", "Toggle Switch", "Progress Ring", "Browser Card",
        "Toast Alert", "Map Route", "Vox Marker", "Iman Word Slam", "Devin Deep Glow",
        "Ali Sticky Note", "Magnates Typewriter", "LEMMINO Minimal", "Karaoke Pill", "3D Title",
    ]
    ui_themes = ["Light Editorial", "Dark Luxury", "Neon Cyber", "Warm Paper", "Glassmorphism", "Comic Pop"]
    items += _expand("ui_typography", "2D+3D", ui_typo, ui_themes)

    # 11. Natural Ambient & Transition Sounds (18 x 7 = 126)
    sounds = [
        "Studio Room Tone Hum", "Office Ambience Soft", "Mountain Wind Breeze", "Cafe Murmur",
        "Rain Window Soft", "Vinyl Warm Crackle", "Whoosh Fast", "Whoosh Paper", "Whoosh Deep",
        "SlowMo Time Warp", "Riser Tension", "Pop UI Click", "Camera Shutter", "Boing Comic",
        "Record Scratch", "Bass Boom Drop", "Chime Reveal", "Typewriter Tick",
    ]
    snd_mix = ["Dry", "Warm Room", "12% Bed", "Beat-Synced", "Stereo Wide", "Punchy", "Natural Reverb"]
    items += _expand("sound_natural_sfx", "Audio", sounds, snd_mix)

    return items


ASSET_REGISTRY = build_asset_registry()
