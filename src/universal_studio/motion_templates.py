"""
Customizable Motion Graphics Template Registry & Renderer.
Converts all 17 AwesomeClaude motion-graphics styles into parameter-driven,
pure renderAt(t, config) templates that can be customized via API or Python.
"""

from __future__ import annotations

import base64
import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List

import cv2
import numpy as np
from playwright.sync_api import sync_playwright

from src.config import FFMPEG_BIN, OUTPUT_DIR

TEMPLATES_HTML = (
    Path(__file__).resolve().parents[1]
    / "animation_studio"
    / "hybrid_renderer"
    / "awesomeclaude_templates.html"
)

AWESOMECLAUDE_STYLES: List[Dict[str, Any]] = [
    {
        "id": "swiss_grid",
        "name": "Swiss Grid & Kinetic Type",
        "subtitle": "Modular 12-column grid, one grotesk typeface, single signal colour snaps.",
        "tags": ["Brand identity", "Event openers", "Conference titles"],
        "render_tech": "Canvas 2D or SVG",
        "palette": {"bg": "#f5f2ea", "ink": "#111111", "accent": "#e63323"},
        "easing": "cubic-bezier(.7,0,.2,1)",
        "fps": 30,
        "rules": [
            "One easing curve for snaps: cubic-bezier(.7,0,.2,1); linear for line draws.",
            "Entrances are wipes or clip reveals, never fades; exits are hard cuts.",
            "Exactly one element carries the signal colour per shot.",
            "12-column grid with 4% margins.",
        ],
        "avoid": ["Overshoot", "springs", "drop shadows", "multiple typefaces"],
        "prompt": "Style: Swiss International motion design. Off-white #f5f2ea, black #111, one signal red #e63323 used on a single element per shot. One grotesk typeface in two weights. A visible 12-column grid with 4% margins; every element snaps to it. Snaps use cubic-bezier(.7,0,.2,1), lines draw at linear speed. Entrances are wipes and clip reveals, never fades; exits are hard cuts on the beat. No overshoot, no shadows, no gradients.",
    },
    {
        "id": "flat_vector",
        "name": "Flat Vector Explainer",
        "subtitle": "Geometric shapes and simple characters with springy overshoot.",
        "tags": ["SaaS promos", "Onboarding", "Science explainers"],
        "render_tech": "SVG + GSAP / Canvas",
        "palette": {"bg": "#fdf6ec", "ink": "#2b2d42", "accent": "#ff6b35", "secondary": "#4ecdc4", "extra": "#ffd23f"},
        "easing": "cubic-bezier(0.34,1.56,0.64,1)",
        "fps": 30,
        "rules": [
            "Entrances overshoot with cubic-bezier(0.34,1.56,0.64,1) and settle within 12 frames.",
            "Stagger groups by 2 to 4 frames.",
            "Transitions carried by a shape growing to fill the frame.",
            "4-5 flat colours, no gradients, outlines >= 3px at 1080p.",
        ],
        "avoid": ["Tiny-head stock illustrations", "gradients", "crossfades"],
        "prompt": "Style: flat vector explainer. Palette #fdf6ec background, #2b2d42 ink, accents #ff6b35, #4ecdc4, #ffd23f. Geometric shapes and simple characters built from circles and rounded rectangles, no gradients. Entrances overshoot with cubic-bezier(0.34,1.56,0.64,1) and settle within 12 frames, groups stagger by 3 frames. Scene changes are carried by a shape that grows to fill the frame and becomes the next background. No crossfades.",
    },
    {
        "id": "shape_morph",
        "name": "Shape Morph & Liquid",
        "subtitle": "Continuous shape transformation and metaball blending with zero cuts.",
        "tags": ["Music videos", "Brand stories", "Transitions"],
        "render_tech": "SVG path morphing / WebGL metaballs",
        "palette": {"bg": "#0d1b2a", "ink": "#ffffff", "accent": "#f72585", "secondary": "#7209b7", "extra": "#4cc9f0"},
        "easing": "ease-in-out",
        "fps": 30,
        "rules": [
            "No cuts: every new idea grows out of the previous shape.",
            "Morph takes 18 to 30 frames through a readable in-between shape.",
            "Hold each finished shape at least 1 second.",
            "Smooth-min metaball blending for liquid joins.",
        ],
        "avoid": ["Shapeless blob intermediates", "constant motion with no holds"],
        "prompt": "Style: continuous shape morph. Dark #0d1b2a field, shapes in #f72585, #7209b7, #4cc9f0. No cuts: each idea grows out of the previous shape through a readable in-between form over 18 to 30 frames, then holds for at least 1 second. Liquid moments use metaball blending so drops merge smoothly. Camera stays still; the shapes do the moving.",
    },
    {
        "id": "single_line",
        "name": "Single Line & Live Drawing",
        "subtitle": "One continuous ink line draws itself while the camera follows the pen.",
        "tags": ["Minimal ads", "Luxury brands", "Whiteboard explainers"],
        "render_tech": "SVG stroke-dashoffset / Canvas path sampling",
        "palette": {"bg": "#faf7f0", "ink": "#1a1a1a", "accent": "#c1121f"},
        "easing": "linear",
        "fps": 30,
        "rules": [
            "Draws at steady linear speed (~800px/s at 1080p) and never lifts.",
            "Camera pans to keep pen tip in the middle third.",
            "One closed-shape colour flood on a beat.",
            "Constant 4px stroke width, round caps.",
        ],
        "avoid": ["Many lines drawing at once", "fades", "letter-by-letter typing"],
        "prompt": "Style: single continuous line drawing. Warm paper #faf7f0, ink #1a1a1a, one accent #c1121f. One line, round caps, constant 4px width, draws itself at a steady linear speed of about 800px/s and never lifts; each picture becomes the next by continuing the line. The camera pans to keep the pen tip in the middle third. One moment where a closed shape floods with the accent colour on a beat.",
    },
    {
        "id": "data_story",
        "name": "Data Story",
        "subtitle": "Real numbers drawn mark by mark with one editorial annotation.",
        "tags": ["Reports", "Data journalism", "Investor updates"],
        "render_tech": "Canvas 2D / SVG + d3 scales",
        "palette": {"bg": "#fffdf7", "ink": "#222222", "accent": "#d62828", "secondary": "#457b9d"},
        "easing": "ease-out",
        "fps": 30,
        "rules": [
            "One reading per screen; never two charts at once.",
            "Bars/lines grow from baseline in 20 frames; counters roll and stop dead.",
            "Use only real data provided; labels >= 28px at 1080p.",
        ],
        "avoid": ["3D charts", "rainbow palettes", "decorative gridlines", "invented numbers"],
        "prompt": "Style: editorial data storytelling. Cream #fffdf7, ink #222, one highlight red #d62828 for the series that matters, muted blue #457b9d for the rest. One reading per screen. Bars and lines grow from the baseline over 20 frames with ease-out, counters roll to the exact value and stop dead. One handwritten-style annotation per chart says why the change matters. Labels at least 28px. Use only numbers from the data provided.",
    },
    {
        "id": "isometric_world",
        "name": "Isometric Miniature World",
        "subtitle": "Orthographic 3-tone isometric diorama that builds block by block.",
        "tags": ["Architecture diagrams", "Supply chains", "App feature demos"],
        "render_tech": "Three.js orthographic / Canvas iso projection",
        "palette": {"bg": "#eef2f3", "ink": "#2d3142", "accent": "#ef8354", "secondary": "#4f5d75", "extra": "#bfc0c0"},
        "easing": "spring-drop",
        "fps": 30,
        "rules": [
            "True orthographic isometric angles; camera slides, never perspective-rotates.",
            "Drop in from 40px above with small bounce, 3-frame stagger.",
            "Three tones per material: top light, left mid, right dark.",
            "Open roofs to show internals instead of cutting.",
        ],
        "avoid": ["Perspective cameras", "realistic textures", "floating labels without leader lines"],
        "prompt": "Style: isometric miniature world. Orthographic camera at true isometric angles; it slides but never rotates into perspective. Background #eef2f3, ink #2d3142, accent #ef8354, shades #4f5d75 and #bfc0c0. Every block has three flat tones: light top, mid left, dark right. Pieces drop in from 40px above with a small bounce, staggered by 3 frames. To explain a step, lift the roof off a building and show the process inside. Labels use thin leader lines.",
    },
    {
        "id": "dark_keynote",
        "name": "Dark Tech Keynote",
        "subtitle": "Near-black stage, hairline grid, soft light sweep, one giant number.",
        "tags": ["Product launches", "AI and SaaS", "Feature reveals"],
        "render_tech": "Canvas 2D / Three.js",
        "palette": {"bg": "#0a0a0a", "ink": "#f5f5f5", "secondary": "#8b8b8b", "accent": "#ff5a1f"},
        "easing": "cubic-bezier(.16,1,.3,1)",
        "fps": 30,
        "rules": [
            "Slow long-tail easing cubic-bezier(.16,1,.3,1), 30-45 frames/move.",
            "One giant number at 30% frame height counted up to exact value.",
            "Soft light sweep reveals objects instead of fades.",
            "Accent colour on one element only.",
        ],
        "avoid": ["Lens flares", "neon glow", "particle bursts", "multiple accent colours"],
        "prompt": "Style: dark tech keynote. Near-black #0a0a0a stage with a faint hairline grid, white #f5f5f5 type, grey #8b8b8b secondary, one accent #ff5a1f on a single element. Slow long-tail easing cubic-bezier(.16,1,.3,1), 30 to 45 frames per move. Objects are revealed by a soft light sweep rather than fades. One giant number at 30% of frame height counts up to its exact value. No lens flares, no glow, no particles.",
    },
    {
        "id": "living_screencast",
        "name": "Living UI Screencast",
        "subtitle": "Rebuilt HTML/Canvas UI with eased cursor, click ripples, and 1.6x zoom.",
        "tags": ["Product tutorials", "Feature launches", "Changelogs"],
        "render_tech": "HTML + CSS + SVG timeline",
        "palette": {"bg": "#ffffff", "secondary": "#f3f4f6", "ink": "#111827", "accent": "#2563eb"},
        "easing": "ease-in-out",
        "fps": 30,
        "rules": [
            "Rebuild real UI with real copy and colours; never screenshots.",
            "Cursor moves on eased curves (20-30 frames), pauses 8 frames, clicks with ripple.",
            "Zoom 1.6x on detail that matters, then pull back.",
            "One action every 3-4 seconds.",
        ],
        "avoid": ["Fake features", "cursor teleporting", "lorem ipsum", "zooming on nothing"],
        "prompt": "Style: living screencast. Rebuild the interface in HTML and CSS with its real copy, fonts and colours; no screenshots. A cursor moves on eased curves over 20 to 30 frames, pauses 8 frames, clicks with a small ripple. The camera zooms to 1.6x on each detail that matters, then pulls back. One action every 3 to 4 seconds. Do not show any feature that the product does not have.",
    },
    {
        "id": "hud_terminal",
        "name": "HUD & Terminal",
        "subtitle": "Monospace glyph grid, scrambling numbers, 3-step lock-on brackets.",
        "tags": ["Developer tools", "Spec walkthroughs", "Sci-fi and AI demos"],
        "render_tech": "Canvas 2D glyph grid / SVG",
        "palette": {"bg": "#050b0f", "ink": "#38e8ff", "accent": "#ffb000", "secondary": "#1d3540"},
        "easing": "stepped-lock",
        "fps": 30,
        "rules": [
            "All text monospace on a character grid.",
            "Numbers scramble 6-10 frames before locking to true value.",
            "Target brackets lock in 3 steps with a tick.",
            "Thin 1.5px lines, two colours max + dim grid.",
        ],
        "avoid": ["Heavy bloom", "glitch tearing", "unreadable tiny text"],
        "prompt": "Style: technical HUD. Dark #050b0f field, cyan #38e8ff primary, amber #ffb000 for warnings, dim #1d3540 grid. All type monospace on a character grid. Numbers scramble through glyphs for 6 to 10 frames then lock to the true value. Target brackets lock in three steps with a tick. Thin 1.5px lines, no bloom, no glitch tearing, every label readable at 1080p.",
    },
    {
        "id": "watercolour_ink",
        "name": "Watercolour & Ink",
        "subtitle": "Seeded brush strokes on textured paper with bleeding washes.",
        "tags": ["Storytelling", "Travel and nature", "Cultural brands"],
        "render_tech": "Canvas brush engine / p5.brush",
        "palette": {"bg": "#f4efe6", "ink": "#2f3e46", "accent": "#bc4749", "secondary": "#6a994e", "extra": "#a7c4d2"},
        "easing": "on-twos-12fps",
        "fps": 24,
        "rules": [
            "Paint every element with brush strokes, never plain vector shapes.",
            "Washes spread over 15-25 frames and bleed 4-8px past ink.",
            "Linework wobbles on twos (re-seeded 12x/sec).",
            "Visible paper grain; no pure white or pure black.",
        ],
        "avoid": ["Perfect geometric shapes", "digital gradients", "text labels everywhere"],
        "prompt": "Style: watercolour and ink on paper. Warm paper #f4efe6 with visible grain, ink #2f3e46, washes in #bc4749, #6a994e, #a7c4d2. Paint every element with brush strokes, never plain shapes. Washes spread over 15 to 25 frames and bleed slightly past the ink. Linework wobbles on twos (re-seeded 12 times per second from a fixed seed). No pure white, no pure black, very little text.",
    },
    {
        "id": "risograph_print",
        "name": "Risograph & Halftone Print",
        "subtitle": "Overprinted spot inks, halftone dots, 2-4px misregistration at 12fps.",
        "tags": ["Indie brands", "Zines", "Event posters"],
        "render_tech": "Canvas 2D / WebGL print shader",
        "palette": {"bg": "#f3ede2", "ink": "#0078bf", "accent": "#ff48b0", "extra": "#ffe800"},
        "easing": "stepped-12fps",
        "fps": 24,
        "rules": [
            "2-3 spot inks only, overprinted with multiply blending.",
            "Each plate offset 2-4px from the others.",
            "All tones are halftone dots, no smooth gradients.",
            "Animation steps at 12fps while camera stays smooth.",
        ],
        "avoid": ["Fourth ink", "perfect registration", "glossy highlights"],
        "prompt": "Style: risograph print. Warm paper #f3ede2. Two spot inks, fluorescent pink #ff48b0 and blue #0078bf (optional yellow #ffe800), overprinted with multiply blending. Each ink plate is misregistered 2 to 4px and stays offset. All tones are halftone dots, never smooth gradients. Animation steps at 12fps while the camera stays smooth.",
    },
    {
        "id": "paper_collage",
        "name": "Paper Cut-Out & Collage",
        "subtitle": "Layered card cut-outs with white scissor edges and 12fps stop-motion.",
        "tags": ["Music and fashion", "Kids stories", "Editorial pieces"],
        "render_tech": "Canvas or DOM parallax layers",
        "palette": {"bg": "#e9e3d5", "ink": "#1b1b1b", "accent": "#e76f51", "secondary": "#2a9d8f", "extra": "#f4a261"},
        "easing": "stop-motion-12fps",
        "fps": 24,
        "rules": [
            "White scissor-cut edge + small hard shadow on layer below.",
            "Characters step at 12fps with split-pin joints; camera moves smoothly.",
            "3 to 6 parallax layers for depth.",
        ],
        "avoid": ["Soft blurred shadows", "smooth 60fps character motion", "vector-perfect edges"],
        "prompt": "Style: paper cut-out collage. Card colours #e9e3d5, #e76f51, #2a9d8f, #f4a261 with black #1b1b1b details. Every piece has a slightly rough white cut edge and a small hard shadow on the layer below. Characters move in stop-motion steps at 12fps with split-pin joints; the camera drifts smoothly across 3 to 6 parallax layers.",
    },
    {
        "id": "line_boil",
        "name": "Hand-Drawn Line Boil",
        "subtitle": "24fps on twos with 3-variant line boil, anticipation, and smear frames.",
        "tags": ["Character shorts", "Playful brands", "Social clips"],
        "render_tech": "Canvas 2D variable-width strokes",
        "palette": {"bg": "#fffaf0", "ink": "#1c1c1c", "accent": "#ff595e", "secondary": "#1982c4", "extra": "#ffca3a"},
        "easing": "on-twos-24fps",
        "fps": 24,
        "rules": [
            "Animate on twos at 24fps.",
            "Cycle 3 seeded jitter variants of every line.",
            "Fast moves get a smear frame; 4-6 frames anticipation before big actions.",
        ],
        "avoid": ["60fps tweened vectors", "perfect circles", "text standing in for acting"],
        "prompt": "Style: hand-drawn cartoon with line boil. Off-white #fffaf0, ink #1c1c1c, flat fills #ff595e, #1982c4, #ffca3a. 24fps animated on twos. Every line has 3 jitter variants cycled so it boils. Fast moves use a smear frame, every big action gets 4 to 6 frames of anticipation, faces act. Variable-width ink lines, no perfect geometric shapes, almost no text.",
    },
    {
        "id": "pixel_art",
        "name": "Pixel Art & Retro Game",
        "subtitle": "320x180 nearest-neighbour canvas, Bayer dithering, dialogue boxes.",
        "tags": ["Game trailers", "Nostalgia marketing", "Year-in-review"],
        "render_tech": "Canvas 320x180 scaled 6x nearest-neighbour",
        "palette": {"bg": "#1a1c2c", "ink": "#ffcd75", "accent": "#ef7d57", "secondary": "#41a6f6", "extra": "#a7f070"},
        "easing": "stepped-10fps",
        "fps": 30,
        "rules": [
            "Draw at 320x180 and scale up with imageSmoothingEnabled = false.",
            "Fixed 16-32 colour palette; shading by dithering only.",
            "Sprites at 8-12fps; camera snaps to whole pixels; pixel font dialogue boxes.",
        ],
        "avoid": ["Mixed pixel sizes", "blurry scaling", "anti-aliased edges", "sub-pixel motion"],
        "prompt": "Style: 16-bit pixel art. Render to a 320x180 canvas and scale 6x with imageSmoothingEnabled = false. Use one fixed palette (#1a1c2c, #5d275d, #b13e53, #ef7d57, #ffcd75, #a7f070, #38b764, #41a6f6 plus greys). Shading by dithering only. Sprites animate at 8 to 12fps, camera moves in whole pixels, dialogue in a pixel font that types out in a bordered box.",
    },
    {
        "id": "vhs_crt",
        "name": "VHS, Film & CRT Eras",
        "subtitle": "Seeded scanlines, 2-3px chroma shift, tracking lines, chrome title.",
        "tags": ["Music videos", "Throwback campaigns", "Mystery teasers"],
        "render_tech": "Canvas / Three.js + seeded post pass",
        "palette": {"bg": "#120f1d", "ink": "#ffffff", "accent": "#ff3fa4", "secondary": "#00e5ff", "extra": "#ffd166"},
        "easing": "linear-seeded",
        "fps": 30,
        "rules": [
            "Pick one era (1920s film / 1980s VHS / 1990s camcorder).",
            "Seed grain/noise by frame index so renders are deterministic.",
            "2-3px chroma shift for tape; keep underlying composition legible.",
        ],
        "avoid": ["Stacking all retro effects at once", "glitch tearing over key text"],
        "prompt": "Style: 1980s VHS tape. Scene in deep #120f1d with neon accents #ff3fa4, #00e5ff and warm #ffd166. Post pass: scanlines, 2 to 3px chroma shift, slight tape noise and an occasional tracking line, all seeded by frame index so the render is deterministic. A chrome title moment. Keep the composition clear underneath; the tape texture never covers key text.",
    },
    {
        "id": "toy_3d",
        "name": "Toy & Material 3D",
        "subtitle": "Soft studio-lit matte/clay 3D objects with contact shadows and weight.",
        "tags": ["Product films", "Brand idents", "Playful explainers"],
        "render_tech": "Three.js physical materials + env map",
        "palette": {"bg": "#f6e6e4", "ink": "#2d3142", "accent": "#ff8fab", "secondary": "#7bdff2", "extra": "#fcbf49"},
        "easing": "weighted-settle",
        "fps": 30,
        "rules": [
            "Soft studio key + fill light; matte or soft-gloss materials.",
            "Shallow DOF on hero object; fixed random seeds.",
            "Objects land with weight (fast in, 2 small settles) + contact shadow.",
        ],
        "avoid": ["Chrome everything", "hard black shadows", "floating without contact shadows"],
        "prompt": "Style: toy-like 3D. Three.js, soft studio lighting with one large key and a fill, pastel background #f6e6e4, matte and soft-gloss materials in #ff8fab, #7bdff2, #b2f7ef, #fcbf49. Shallow depth of field on the hero object. Objects land with weight and two small settles, always with a contact shadow. Fixed seeds for any procedural geometry.",
    },
    {
        "id": "vertical_captions",
        "name": "Vertical Social Captions",
        "subtitle": "9:16 middle-80% bold 1-4 word beat pops with 6-frame overshoot.",
        "tags": ["Reels, Shorts, TikTok", "Founder clips", "Tips and listicles"],
        "render_tech": "HTML + CSS / Canvas 1080x1920",
        "palette": {"bg": "#000000", "ink": "#ffffff", "accent": "#ffe600", "secondary": "#ff2e63"},
        "easing": "6-frame-overshoot",
        "fps": 30,
        "rules": [
            "1080x1920, all content inside middle 80% safe zone.",
            "1-4 word chunky captions popping on each beat with 6-frame scale overshoot.",
            "Highlight 1 word per caption in accent colour; hook sound-off in first second.",
        ],
        "avoid": ["Long sentences", "text in bottom 15%", "small type"],
        "prompt": "Style: vertical social captions. 1080x1920, all content inside the middle 80% of the frame. Black #000 and white #fff with yellow #ffe600 for the one highlighted word per caption and pink #ff2e63 for emphasis stamps. Captions are 1 to 4 words, chunky with a thick outline, popping in on each beat with a 6 frame scale overshoot. The first second must work with the sound off.",
    },
]

_STYLE_MAP: Dict[str, Dict[str, Any]] = {s["id"]: s for s in AWESOMECLAUDE_STYLES}


def list_motion_templates() -> List[Dict[str, Any]]:
    """Return all 17 AwesomeClaude styles with their default customizable schema."""
    return [
        {
            **s,
            "customizable_props": {
                "title": "Free Local AI",
                "subtitle": "8GB VRAM Studio",
                "kicker": "OPEN SOURCE",
                "highlight_word": "AI",
                "metric_value": 100,
                "metric_suffix": "%",
                "bg_color": s["palette"]["bg"],
                "ink_color": s["palette"]["ink"],
                "accent_color": s["palette"]["accent"],
                "duration_sec": 4.0,
                "fps": s["fps"],
                "width": 1080,
                "height": 1920,
                "items": ["Fast", "Local", "Private", "Free"],
            },
        }
        for s in AWESOMECLAUDE_STYLES
    ]


def get_motion_template(style_id: str) -> Dict[str, Any]:
    """Lookup one of the 17 AwesomeClaude styles by id (defaults to swiss_grid)."""
    return _STYLE_MAP.get(style_id, AWESOMECLAUDE_STYLES[0])


def render_custom_template_video(
    style_id: str,
    config: Dict[str, Any],
    out_mp4: Path,
) -> Path:
    """Render any of the 17 customizable AwesomeClaude templates to an H.264 MP4."""
    preset = get_motion_template(style_id)
    merged = {
        "style": preset["id"],
        "title": config.get("title", "Free Local AI"),
        "subtitle": config.get("subtitle", "8GB VRAM Studio"),
        "kicker": config.get("kicker", "OPEN SOURCE"),
        "highlight_word": config.get("highlight_word", "AI"),
        "metric_value": config.get("metric_value", 100),
        "metric_suffix": config.get("metric_suffix", "%"),
        "bg_color": config.get("bg_color", preset["palette"]["bg"]),
        "ink_color": config.get("ink_color", preset["palette"]["ink"]),
        "accent_color": config.get("accent_color", preset["palette"]["accent"]),
        "secondary_color": config.get("secondary_color", preset["palette"].get("secondary", "#4ecdc4")),
        "duration_sec": float(config.get("duration_sec", 4.0)),
        "fps": int(config.get("fps", preset["fps"])),
        "width": int(config.get("width", 1080)),
        "height": int(config.get("height", 1920)),
        "items": config.get("items", ["Fast", "Local", "Private", "Free"]),
    }
    W, H, FPS = merged["width"], merged["height"], merged["fps"]
    n_frames = max(1, int(round(merged["duration_sec"] * FPS)))
    out_mp4.parent.mkdir(parents=True, exist_ok=True)

    proc = subprocess.Popen(
        [
            str(FFMPEG_BIN), "-y",
            "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{W}x{H}",
            "-pix_fmt", "rgb24", "-r", str(FPS), "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(FPS), "-movflags", "+faststart",
            str(out_mp4),
        ],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": W, "height": H})
            page.goto(TEMPLATES_HTML.resolve().as_uri())
            page.evaluate("async () => { await document.fonts.ready; }")
            cfg_json = json.dumps(merged)
            page.evaluate(f"() => window.setTemplateConfig({cfg_json})")
            for idx in range(n_frames):
                durl = page.evaluate("(t) => window.renderAtDataUrl(t)", idx / float(FPS))
                raw = base64.b64decode(durl.split(",", 1)[1])
                arr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
                rgb = cv2.cvtColor(arr, cv2.COLOR_BGR2RGB)
                proc.stdin.write(rgb.tobytes())
            browser.close()
    finally:
        if proc.stdin:
            proc.stdin.close()
        proc.wait()
    return out_mp4
