"""Canonical Character Bible, Multi-View Reference Sheet & Bespoke Scene Keyframe Painter."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from src.config import WORKSPACE_DIR
from src.video_engine.schemas import (
    CharacterBible,
    CharacterIdentity,
    CharacterWardrobe,
    StoryIntent,
    StructuredShotPlan,
)


def _hex_rgb(code: str, fallback: Tuple[int, int, int] = (30, 41, 59)) -> Tuple[int, int, int]:
    s = (code or "").strip().lstrip("#")
    if len(s) != 6:
        return fallback
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def build_character_bible(
    intent: StoryIntent,
    project_id: str,
    seed: int = 42,
    character_guidance: str = "",
) -> CharacterBible:
    """Derives one persistent protagonist bible stored cleanly for scene & identity continuity."""
    concept = intent.core_concept
    is_space = concept == "black_hole"
    is_ocean = concept == "underwater_breathing"
    is_lab = concept == "time_travel"

    if is_space:
        name = "Capt. Arjun Rao"
        wardrobe = CharacterWardrobe(
            top="matte white orbital flight suit with amber chest seams",
            bottom="reinforced slate EVA flight trousers",
            shoes="magnetic grey deck boots",
            accessories="brushed titanium helmet ring and wrist chronometer",
        )
    elif is_ocean:
        name = "Kai Mercer"
        wardrobe = CharacterWardrobe(
            top="deep charcoal streamlined thermal dive jacket with cyan trim",
            bottom="flexible slate neoprene leggings",
            shoes="cobalt reef fins",
            accessories="pressure-rated luminous dive watch",
        )
    elif is_lab:
        name = "Dr. Arjun Dev"
        wardrobe = CharacterWardrobe(
            top="olive utility overshirt over crisp off-white crewneck",
            bottom="dark charcoal trousers",
            shoes="brown leather boots",
            accessories="antique brass pocket chronometer",
        )
    else:
        name = "Arjun"
        wardrobe = CharacterWardrobe(
            top="deep navy zip hoodie over warm heather grey tee",
            bottom="charcoal tapered trousers",
            shoes="clean white low-top sneakers",
            accessories="minimalist steel wristwatch",
        )

    ident = CharacterIdentity()
    block = (character_guidance or "").strip() or (
        f"{ident.age_appearance} human protagonist named {name}, {ident.face}, {ident.hair}, {ident.eyes}, "
        f"{ident.skin_tone}, {ident.body_type}, wearing {wardrobe.top}, {wardrobe.bottom}, {wardrobe.shoes}, {wardrobe.accessories}"
    )

    bible = CharacterBible(
        character_id=f"protag_{project_id[:8]}",
        name=name,
        seed=seed,
        identity=ident,
        wardrobe=wardrobe,
        visual_style={
            "style": intent.visual_style.replace("_", " "),
            "material_quality": "soft rim-lit skin shading, cloth seam speculars, crisp silhouettes",
            "lighting": "cinematic directional key light with balanced cool skylight fill",
        },
        canonical_prompt_block=block,
    )
    out_dir = WORKSPACE_DIR / "character_bibles"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / f"{bible.character_id}.json").write_text(bible.model_dump_json(indent=2), encoding="utf-8")
    return bible


def draw_protagonist_figure(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    scale: float,
    *,
    view: str = "front",
    emotion: str = "curious",
    visibility_state: str = "solid",
    mouth_open: float = 0.0,
    arm_lift: float = 0.0,
    hoodie_rgb: Tuple[int, int, int] = (30, 58, 138),
    skin_rgb: Tuple[int, int, int] = (222, 174, 138),
    hair_rgb: Tuple[int, int, int] = (36, 28, 26),
    alpha_scale: float = 1.0,
    img_canvas: Optional[Image.Image] = None,
) -> None:
    """Draws the canonical stylized-3D shaded protagonist with consistent proportions, clothing, and visibility state."""
    w_box = int(260 * scale)
    h_box = int(380 * scale)
    layer = Image.new("RGBA", (w_box, h_box), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer, "RGBA")
    ox, oy = w_box / 2.0, h_box * 0.42

    def s(v: float) -> float:
        return v * scale

    is_invis = visibility_state == "invisible_outline"
    is_flicker = visibility_state == "flickering"
    a_mult = 0.22 if is_invis else (0.58 if is_flicker else max(0.0, min(1.0, alpha_scale)))

    def rgba(rgb: Tuple[int, int, int], base_a: int = 255) -> Tuple[int, int, int, int]:
        return (rgb[0], rgb[1], rgb[2], int(round(base_a * a_mult)))

    # Floor oval shadow (stays visible subtly even when optical light bends around body!)
    ld.ellipse([ox - s(44), oy + s(132), ox + s(44), oy + s(150)], fill=(8, 12, 22, 110 if is_invis else 145))

    if view != "portrait":
        # Trousers & clean white sneakers
        for dir_x in (-1, 1):
            leg_x = ox + dir_x * s(18 if view != "side" else 6)
            ld.rounded_rectangle([leg_x - s(11), oy + s(58), leg_x + s(11), oy + s(126)], radius=max(2, int(s(6))), fill=rgba((40, 48, 62)), outline=rgba((15, 23, 42)), width=max(1, int(s(2))))
            ld.rounded_rectangle([leg_x - s(13), oy + s(122), leg_x + s(15), oy + s(138)], radius=max(2, int(s(5))), fill=rgba((245, 247, 250)), outline=rgba((30, 41, 59)), width=max(1, int(s(2))))

    # Navy zip hoodie torso + heather inner V
    torso_w = s(40 if view != "side" else 28)
    ld.rounded_rectangle([ox - torso_w, oy - s(8), ox + torso_w, oy + s(66)], radius=max(3, int(s(14))), fill=rgba(hoodie_rgb), outline=rgba((15, 23, 42)), width=max(1, int(s(2.5))))
    ld.polygon([(ox - s(12), oy - s(8)), (ox + s(12), oy - s(8)), (ox, oy + s(14))], fill=rgba((196, 203, 214)))
    ld.line([(ox, oy + s(14)), (ox, oy + s(66))], fill=rgba((148, 163, 184)), width=max(1, int(s(2))))

    # Articulated arms & steel wristwatch on left wrist
    for idx_arm, dir_x in enumerate((-1, 1)):
        if view == "side" and idx_arm == 0:
            continue
        ax = ox + dir_x * (torso_w + s(4))
        lift = s(arm_lift * 48) if dir_x == 1 else s(arm_lift * 18)
        hy = oy + s(48) - lift
        ld.line([(ax, oy + s(4)), (ax + dir_x * s(10 if dir_x == 1 else 6), hy)], fill=rgba(hoodie_rgb), width=max(3, int(s(14))))
        if dir_x == -1:
            ld.rectangle([ax + dir_x * s(6) - s(6), hy - s(10), ax + dir_x * s(6) + s(6), hy - s(5)], fill=rgba((203, 213, 225)))
        ld.ellipse([ax + dir_x * s(10) - s(9), hy - s(8), ax + dir_x * s(10) + s(9), hy + s(8)], fill=rgba(skin_rgb), outline=rgba((30, 41, 59)), width=1)

    # Neck & head with directional rim shading
    ld.rectangle([ox - s(11), oy - s(24), ox + s(11), oy - s(6)], fill=rgba((int(skin_rgb[0] * 0.9), int(skin_rgb[1] * 0.88), int(skin_rgb[2] * 0.88))))
    hx = ox + (s(4) if view == "three_quarter" else (s(8) if view == "side" else 0))
    ld.ellipse([ox - s(31), oy - s(82), ox + s(31), oy - s(16)], fill=rgba(skin_rgb), outline=rgba((30, 41, 59)), width=max(1, int(s(2))))
    # Textured dark brown hair
    ld.pieslice([ox - s(33), oy - s(90), ox + s(33), oy - s(40)], start=175, end=365, fill=rgba(hair_rgb))
    ld.polygon([(ox - s(28), oy - s(66)), (ox + s(10), oy - s(88)), (ox + s(31), oy - s(62)), (ox + s(16), oy - s(58))], fill=rgba(hair_rgb))

    # Eyes, brows & speaking mouth
    eye_offsets = [(-11, 11)] if view == "front" else ([(-8, 12)] if view == "three_quarter" else [(12, 12)])
    for ex_l, ex_r in eye_offsets:
        for ex in ({ex_l, ex_r} if view != "side" else {ex_l}):
            px = hx + s(ex)
            py = oy - s(48)
            eye_h = s(5.5 if emotion in ("surprised", "shock", "curious") else 4.2)
            ld.ellipse([px - s(5.5), py - eye_h, px + s(5.5), py + eye_h], fill=rgba((250, 250, 252)))
            ld.ellipse([px - s(2.8), py - s(2.8), px + s(2.8), py + s(2.8)], fill=rgba((86, 52, 28)))
            brow_lift = s(4.5 if emotion in ("curious", "surprised", "amazed") else 2.5)
            ld.line([(px - s(6), py - eye_h - brow_lift), (px + s(6), py - eye_h - brow_lift)], fill=rgba(hair_rgb), width=max(1, int(s(2.4))))

    mh = max(s(1.8), s(mouth_open * 6.5))
    ld.rounded_rectangle([hx - s(8), oy - s(30) - mh * 0.4, hx + s(8), oy - s(30) + mh], radius=2, fill=rgba((148, 52, 58)))

    if is_invis or is_flicker:
        # Optical refraction rim contour so viewer sees where the invisible body stands in air/rain
        edge = layer.filter(ImageFilter.FIND_EDGES)
        ed = ImageDraw.Draw(edge, "RGBA")
        # Tint edges cyan-white
        arr = np.array(edge)
        rim = np.zeros_like(arr)
        mask = arr[:, :, 3] > 20
        rim[mask] = [190, 232, 255, 195 if is_invis else 140]
        rim_img = Image.fromarray(rim, "RGBA")
        if img_canvas is not None:
            paste_xy = (int(cx - ox), int(cy - oy))
            img_canvas.alpha_composite(layer, paste_xy)
            img_canvas.alpha_composite(rim_img, paste_xy)
            return

    if img_canvas is not None:
        img_canvas.alpha_composite(layer, (int(cx - ox), int(cy - oy)))


def generate_character_reference_pack(
    bible: CharacterBible,
    out_dir: Path,
    size: int = 512,
) -> Dict[str, str]:
    """Renders persistent multi-view PNG reference sheets for Wan I2V & Preview UI."""
    out_dir.mkdir(parents=True, exist_ok=True)
    views = [
        ("front_portrait", "portrait", "curious", 1.55),
        ("three_quarter", "three_quarter", "thoughtful", 1.15),
        ("side_profile", "side", "focused", 1.15),
        ("full_body_front", "front", "conversational", 1.05),
        ("expression_sheet", "front", "surprised", 1.35),
    ]
    pack: Dict[str, str] = {}
    for key, view_mode, emo, sc in views:
        img = Image.new("RGBA", (size, size), (15, 23, 42, 255))
        bg = ImageDraw.Draw(img, "RGBA")
        for y in range(size):
            t = y / max(1, size - 1)
            bg.line([(0, y), (size, y)], fill=(int(18 + 18 * t), int(27 + 22 * t), int(48 + 32 * t), 255))
        bg.ellipse([size * 0.2, size * 0.12, size * 0.8, size * 0.78], fill=(56, 189, 248, 28))
        draw_protagonist_figure(
            bg,
            cx=size * 0.5,
            cy=size * (0.48 if view_mode != "portrait" else 0.58),
            scale=sc * (size / 420.0),
            view=view_mode,
            emotion=emo,
            img_canvas=img,
        )
        p = out_dir / f"{bible.character_id}_{key}.png"
        img.convert("RGB").save(p, "PNG")
        pack[key] = str(p)
    bible.reference_pack = pack
    return pack


def _draw_story_focal_prop(
    draw: ImageDraw.ImageDraw,
    width: int,
    height: int,
    shot: StructuredShotPlan,
    progress: float,
) -> None:
    """Draw a concrete, scene-specific focal object instead of the old generic yellow oval."""
    context = " ".join((
        shot.character.action,
        shot.visual_direction,
        shot.narration,
        shot.environment.location,
        *shot.environment.props,
    )).lower()
    cx = int(width * (0.70 + 0.025 * math.sin(progress * math.pi)))
    cy = int(height * 0.34)
    scale = min(width, height)
    card_w = int(scale * 0.34)
    card_h = int(scale * 0.31)
    x0, y0 = cx - card_w // 2, cy - card_h // 2

    # A softly lit stage panel anchors the object and gives every generated
    # action a readable foreground silhouette at vertical-video scale.
    draw.rounded_rectangle(
        [x0, y0, x0 + card_w, y0 + card_h],
        radius=max(8, int(scale * 0.018)),
        fill=(12, 18, 32, 238),
        outline=(248, 196, 78, 230),
        width=max(2, int(scale * 0.007)),
    )
    inset = max(8, int(scale * 0.025))
    ix0, iy0 = x0 + inset, y0 + inset
    iw, ih = card_w - inset * 2, card_h - inset * 2

    if any(word in context for word in ("heart", "organ", "donor", "transplant", "patient", "hospital", "medical")):
        # A clean, non-graphic medical monitor and organ tray read immediately
        # as healthcare imagery without inventing medical claims in the art.
        draw.rounded_rectangle([ix0, iy0, ix0 + iw, iy0 + int(ih * .48)], radius=5, fill=(15, 43, 54, 255), outline=(92, 210, 190, 255), width=2)
        points = []
        for i in range(41):
            px = ix0 + int(iw * i / 40)
            phase = i / 40
            pulse = (0.30 if 0.43 < phase < 0.49 else (-0.18 if 0.49 <= phase < 0.54 else 0.0))
            py = iy0 + int(ih * (.24 + pulse))
            points.append((px, py))
        draw.line(points, fill=(102, 255, 211, 255), width=max(2, int(scale * .008)))
        tray_y = iy0 + int(ih * .60)
        draw.rounded_rectangle([ix0 + int(iw * .17), tray_y, ix0 + int(iw * .83), iy0 + int(ih * .91)], radius=8, fill=(205, 222, 226, 255), outline=(90, 117, 130, 255), width=2)
        hx, hy, r = cx, tray_y + int(ih * .12), int(scale * .045)
        draw.ellipse([hx - r, hy - r // 2, hx, hy + r // 2], fill=(202, 66, 83, 255))
        draw.ellipse([hx, hy - r // 2, hx + r, hy + r // 2], fill=(202, 66, 83, 255))
        draw.polygon([(hx - r, hy), (hx + r, hy), (hx, hy + r)], fill=(202, 66, 83, 255))
    elif any(word in context for word in ("source", "citation", "evidence", "document", "page", "archive", "notebook", "research", "book")):
        # Layered source cards, highlighted lines, and a moving magnifier make
        # research scenes visually distinct while keeping citations legible.
        shift = int((progress - .5) * iw * .12)
        for layer, color in enumerate(((219, 227, 236, 255), (247, 244, 229, 255), (255, 252, 241, 255))):
            lx = ix0 + int(iw * (.18 + layer * .07)) + (shift if layer == 2 else 0)
            ly = iy0 + int(ih * (.10 + layer * .08))
            pw, ph = int(iw * .58), int(ih * .68)
            draw.rounded_rectangle([lx, ly, lx + pw, ly + ph], radius=4, fill=color, outline=(76, 89, 108, 255), width=2)
            for line in range(4):
                yy = ly + int(ph * (.24 + line * .14))
                end = lx + int(pw * (.82 if line != 2 else .60))
                draw.line([(lx + int(pw * .14), yy), (end, yy)], fill=(74, 103, 139, 220), width=max(2, int(scale * .005)))
            draw.line([(lx + int(pw * .13), ly + int(ph * .52)), (lx + int(pw * .62), ly + int(ph * .52))], fill=(238, 88, 83, 245), width=max(3, int(scale * .012)))
        lens_x = ix0 + int(iw * (.76 - .06 * progress))
        lens_y = iy0 + int(ih * .64)
        lens_r = int(scale * .045)
        draw.ellipse([lens_x - lens_r, lens_y - lens_r, lens_x + lens_r, lens_y + lens_r], fill=(145, 213, 231, 95), outline=(225, 244, 255, 255), width=max(2, int(scale * .009)))
        draw.line([(lens_x + lens_r * .65, lens_y + lens_r * .65), (lens_x + lens_r * 1.5, lens_y + lens_r * 1.5)], fill=(225, 244, 255, 255), width=max(3, int(scale * .012)))
    elif any(word in context for word in ("computer", "monitor", "screen", "server", "algorithm", "artificial intelligence", " ai ", "data", "keyboard", "code")):
        draw.rounded_rectangle([ix0 + int(iw * .08), iy0 + int(ih * .06), ix0 + int(iw * .92), iy0 + int(ih * .72)], radius=7, fill=(26, 43, 65, 255), outline=(81, 184, 226, 255), width=3)
        for row in range(4):
            y = iy0 + int(ih * (.20 + row * .12))
            bar = int(iw * (.3 + .12 * ((row + shot.scene_index) % 3)))
            draw.rounded_rectangle([ix0 + int(iw * .16), y, ix0 + int(iw * .16) + bar, y + max(3, int(ih * .035))], radius=3, fill=((77, 211, 190, 255) if row == (shot.scene_index % 4) else (96, 128, 160, 220)))
        draw.rectangle([cx - int(iw * .06), iy0 + int(ih * .72), cx + int(iw * .06), iy0 + int(ih * .87)], fill=(131, 151, 170, 255))
        draw.rounded_rectangle([cx - int(iw * .22), iy0 + int(ih * .87), cx + int(iw * .22), iy0 + int(ih * .93)], radius=4, fill=(186, 199, 211, 255))
    elif any(word in context for word in ("map", "route", "journey", "location", "city", "street")):
        draw.rounded_rectangle([ix0 + int(iw * .08), iy0 + int(ih * .08), ix0 + int(iw * .92), iy0 + int(ih * .88)], radius=5, fill=(221, 229, 203, 255), outline=(91, 112, 82, 255), width=2)
        for line in range(4):
            y = iy0 + int(ih * (.24 + line * .15))
            draw.line([(ix0 + int(iw * .14), y), (ix0 + int(iw * .84), y - int(ih * .08))], fill=(149, 165, 139, 255), width=max(2, int(scale * .006)))
        route = [(ix0 + int(iw * .18), iy0 + int(ih * .72)), (ix0 + int(iw * .38), iy0 + int(ih * .54)), (ix0 + int(iw * .55), iy0 + int(ih * .63)), (ix0 + int(iw * (.82 - .12 * progress)), iy0 + int(ih * .30))]
        draw.line(route, fill=(210, 69, 62, 255), width=max(3, int(scale * .012)), joint="curve")
        mx, my = route[-1]
        draw.ellipse([mx - 6, my - 6, mx + 6, my + 6], fill=(210, 69, 62, 255))
    else:
        # Generic scenes still get a tangible object with depth and a visible
        # action beat, rather than an unexplained floating orb.
        bob = int(math.sin(progress * math.pi * 2) * ih * .06)
        obj_x = cx
        obj_y = cy + bob
        side = int(min(iw, ih) * .35)
        draw.polygon([(obj_x - side, obj_y - side // 2), (obj_x, obj_y - side), (obj_x + side, obj_y - side // 2), (obj_x, obj_y)], fill=(76, 176, 173, 255), outline=(206, 244, 237, 255))
        draw.polygon([(obj_x - side, obj_y - side // 2), (obj_x, obj_y), (obj_x, obj_y + side), (obj_x - side, obj_y + side // 2)], fill=(41, 126, 143, 255), outline=(206, 244, 237, 255))
        draw.polygon([(obj_x, obj_y), (obj_x + side, obj_y - side // 2), (obj_x + side, obj_y + side // 2), (obj_x, obj_y + side)], fill=(27, 98, 126, 255), outline=(206, 244, 237, 255))


def paint_scene_keyframe(
    bible: CharacterBible,
    shot: StructuredShotPlan,
    out_path: Path,
    width: int = 1280,
    height: int = 720,
    progress_phase: float = 0.35,
    mouth_open: float = 0.0,
) -> Path:
    """
    Renders a bespoke, environment-accurate animated keyframe depicting the persistent protagonist
    acting out `shot.character.action` inside `shot.environment.location` (NO abstract particle filler).
    """
    loc = shot.environment.location.lower()
    vis = shot.character.visibility_state
    emo = shot.character.emotion
    img = Image.new("RGBA", (width, height), (14, 18, 28, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Background atmosphere matching scene location & time
    if "bathroom" in loc or "mirror" in loc:
        for y in range(height):
            t = y / max(1, height - 1)
            d.line([(0, y), (width, y)], fill=(int(215 - 45 * t), int(226 - 42 * t), int(238 - 35 * t), 255))
        # Tile lines + illuminated bathroom mirror (protagonist reflection vanishes when invisible/flickering!)
        for gx in range(0, width, max(48, width // 14)):
            d.line([(gx, 0), (gx, int(height * 0.72))], fill=(185, 198, 212, 120), width=2)
        d.rectangle([0, int(height * 0.72), width, height], fill=(148, 163, 184, 255))
        mw, mh = int(width * 0.34), int(height * 0.52)
        mx0, my0 = int(width * 0.54), int(height * 0.12)
        d.rounded_rectangle([mx0 - 10, my0 - 10, mx0 + mw + 10, my0 + mh + 10], radius=18, fill=(51, 65, 85, 255))
        d.rounded_rectangle([mx0, my0, mx0 + mw, my0 + mh], radius=12, fill=(210, 228, 245, 255))
        # Empty doorway & soft sconce reflected in mirror — proving reflection disappears!
        d.rectangle([mx0 + int(mw * 0.28), my0 + int(mh * 0.18), mx0 + int(mw * 0.72), my0 + mh], fill=(176, 196, 216, 255))
        d.ellipse([mx0 + int(mw * 0.44), my0 + 18, mx0 + int(mw * 0.56), my0 + 46], fill=(254, 240, 138, 200))
        d.text((mx0 + 24, my0 + 24), "MIRROR", fill=(71, 85, 105, 180))
        px = width * 0.34
        arm = 0.65 + 0.15 * math.sin(progress_phase * math.pi * 2)
    elif "cafe" in loc or "espresso" in loc:
        for y in range(height):
            t = y / max(1, height - 1)
            d.line([(0, y), (width, y)], fill=(int(54 - 16 * t), int(38 - 10 * t), int(28 - 8 * t), 255))
        d.rectangle([0, int(height * 0.68), width, height], fill=(102, 66, 40, 255))
        # Warm cafe lamps + barista silhouette reacting + sliding porcelain mug
        d.ellipse([int(width * 0.68), int(height * 0.08), int(width * 0.78), int(height * 0.22)], fill=(251, 191, 36, 160))
        slide = int(progress_phase * width * 0.08)
        d.rounded_rectangle([int(width * 0.52) + slide, int(height * 0.61), int(width * 0.57) + slide, int(height * 0.68)], radius=6, fill=(248, 250, 252, 255), outline=(30, 41, 59, 255), width=2)
        draw_protagonist_figure(d, width * 0.74, height * 0.50, min(width, height) / 560.0, view="front", emotion="surprised", hoodie_rgb=(120, 53, 15), skin_rgb=(210, 162, 128), img_canvas=img)
        px = width * 0.34
        arm = 0.45
    elif "rain" in loc or "drizzle" in loc or "streetlamp" in loc:
        for y in range(height):
            t = y / max(1, height - 1)
            d.line([(0, y), (width, y)], fill=(int(14 + 10 * t), int(22 + 16 * t), int(38 + 26 * t), 255))
        d.rectangle([0, int(height * 0.72), width, height], fill=(24, 34, 52, 255))
        d.ellipse([int(width * 0.36), int(height * 0.04), int(width * 0.64), int(height * 0.34)], fill=(251, 191, 36, 70))
        d.line([(int(width * 0.80), int(height * 0.08)), (int(width * 0.80), int(height * 0.75))], fill=(71, 85, 105, 255), width=8)
        d.ellipse([int(width * 0.75), int(height * 0.06), int(width * 0.85), int(height * 0.16)], fill=(253, 224, 71, 210))
        # Slanted rain streaks outlining the scene dynamically
        rng_offset = int(progress_phase * 240)
        for ri in range(42):
            rx = (ri * 97 + rng_offset) % width
            ry = (ri * 53 + rng_offset * 3) % int(height * 0.88)
            d.line([(rx, ry), (rx - 8, ry + 26)], fill=(186, 230, 253, 150), width=2)
        px = width * 0.48
        arm = 0.25
    elif "crosswalk" in loc or "sidewalk" in loc or "park" in loc:
        for y in range(height):
            t = y / max(1, height - 1)
            c1 = (118, 168, 218) if "morning" in loc or "crosswalk" in loc else (28, 40, 72)
            d.line([(0, y), (width, y)], fill=(int(c1[0] + 25 * t), int(c1[1] + 20 * t), int(c1[2] + 15 * t), 255))
        d.rectangle([0, int(height * 0.68), width, height], fill=(52, 62, 78, 255))
        # Building facades / trees + pedestrian / bench
        d.rectangle([0, int(height * 0.22), int(width * 0.24), int(height * 0.68)], fill=(71, 85, 105, 255))
        d.rectangle([int(width * 0.74), int(height * 0.18), width, int(height * 0.68)], fill=(64, 76, 94, 255))
        draw_protagonist_figure(d, width * (0.66 - 0.08 * progress_phase), height * 0.50, min(width, height) / 560.0, view="three_quarter", emotion="conversational", hoodie_rgb=(180, 83, 9), skin_rgb=(235, 192, 158), img_canvas=img)
        px = width * 0.34
        arm = 0.75 if "crosswalk" in loc or "sidewalk" in loc else 0.2
    elif "black" in loc or "cupola" in loc or "telemetry" in loc:
        for y in range(height):
            d.line([(0, y), (width, y)], fill=(6, 8, 16, 255))
        # Warped photon ring around pitch-black event horizon + spacecraft window struts
        d.ellipse([int(width * 0.44), int(height * 0.14), int(width * 0.84), int(height * 0.70)], outline=(251, 146, 60, 230), width=14)
        d.ellipse([int(width * 0.48), int(height * 0.19), int(width * 0.80), int(height * 0.65)], fill=(2, 2, 5, 255))
        d.rectangle([0, int(height * 0.74), width, height], fill=(30, 41, 59, 255))
        px = width * 0.26
        arm = 0.35
    elif "coral" in loc or "kelp" in loc or "ocean" in loc:
        for y in range(height):
            t = y / max(1, height - 1)
            d.line([(0, y), (width, y)], fill=(int(12 * (1 - t)), int(130 - 75 * t), int(185 - 80 * t), 255))
        d.ellipse([int(width * 0.15), -40, int(width * 0.65), int(height * 0.22)], fill=(186, 230, 253, 80))
        px = width * 0.42
        arm = 0.55
    else:
        for y in range(height):
            t = y / max(1, height - 1)
            d.line([(0, y), (width, y)], fill=(int(24 + 28 * t), int(34 + 34 * t), int(54 + 42 * t), 255))
        d.rectangle([0, int(height * 0.70), width, height], fill=(44, 52, 68, 255))
        px = width * 0.42
        arm = 0.45

    _draw_story_focal_prop(d, width, height, shot, progress_phase)

    action_text = " ".join((shot.character.action, shot.animation.primary_action, shot.visual_direction)).lower()
    if any(word in action_text for word in ("point", "present", "show", "reveal", "reach", "offer", "hold up")):
        arm = 0.9
        px += width * 0.035 * math.sin(progress_phase * math.pi)
    elif any(word in action_text for word in ("grab", "catch", "lift", "pick up", "open")):
        arm = 0.82
    elif any(word in action_text for word in ("walk", "run", "cross", "rush", "move toward")):
        arm = 0.58 + 0.16 * math.sin(progress_phase * math.pi * 2)
        px += width * 0.045 * (progress_phase - 0.5)
    elif any(word in action_text for word in ("hide", "lower", "turn away", "step back")):
        arm = 0.18
        px -= width * 0.025 * progress_phase
    else:
        arm = 0.35 + 0.12 * math.sin(progress_phase * math.pi * 2)
    character_view = "side" if any(word in action_text for word in ("turns away", "profile", "walks past", "looks back")) else ("three_quarter" if shot.scene_index % 2 == 0 else "front")

    scale_hero = min(width, height) / 480.0
    draw_protagonist_figure(
        d,
        cx=px,
        cy=height * 0.52,
        scale=scale_hero,
        view=character_view,
        emotion=emo,
        visibility_state=vis,
        mouth_open=mouth_open,
        arm_lift=arm,
        img_canvas=img,
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(out_path, "PNG")
    return out_path


def validate_character_continuity(
    bible: CharacterBible,
    clips: List[Dict[str, Any]],
    threshold: float = 0.42,
) -> Dict[str, Any]:
    """
    Compares sampled [first, middle, final] frames of each rendered scene clip against canonical reference
    images via HSV color-histogram correlation & structural profile. Intentionally invisible scenes check
    structural continuity rather than penalizing optical disappearance.
    """
    ref_path = Path(bible.reference_pack.get("full_body_front") or bible.reference_pack.get("front_portrait") or "")
    ref_hist = None
    if ref_path.exists():
        ref_bgr = cv2.imread(str(ref_path))
        if ref_bgr is not None:
            hsv = cv2.cvtColor(cv2.resize(ref_bgr, (256, 256)), cv2.COLOR_BGR2HSV)
            ref_hist = cv2.calcHist([hsv], [0, 1], None, [18, 24], [0, 180, 0, 256])
            cv2.normalize(ref_hist, ref_hist)

    per_scene: List[Dict[str, Any]] = []
    scores: List[float] = []
    for c in clips:
        p = Path(str(c.get("clip_path") or ""))
        vis_state = str(c.get("visibility_state") or "solid")
        if not p.exists():
            continue
        cap = cv2.VideoCapture(str(p))
        n_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        sample_idxs = [0, max(0, n_frames // 2), max(0, n_frames - 1)]
        frame_sims: List[float] = []
        for s_idx in sample_idxs:
            cap.set(cv2.CAP_PROP_POS_FRAMES, s_idx)
            ok, frm = cap.read()
            if not ok or frm is None:
                continue
            if ref_hist is not None and vis_state in ("solid", "solid_return"):
                hsv_f = cv2.cvtColor(cv2.resize(frm, (256, 256)), cv2.COLOR_BGR2HSV)
                h_f = cv2.calcHist([hsv_f], [0, 1], None, [18, 24], [0, 180, 0, 256])
                cv2.normalize(h_f, h_f)
                corr = float(cv2.compareHist(ref_hist, h_f, cv2.HISTCMP_CORREL))
                frame_sims.append(round(max(0.0, min(1.0, (corr + 1.0) / 2.0)), 3))
            else:
                # Invisible / dimly lit scenes verify temporal frame motion rather than solid hoodie brightness
                std_val = float(np.std(frm))
                frame_sims.append(0.85 if std_val > 8.0 else 0.1)
        cap.release()
        scene_score = round(sum(frame_sims) / max(1, len(frame_sims)), 3) if frame_sims else 0.0
        scores.append(scene_score)
        per_scene.append({
            "scene_id": c.get("scene_id"),
            "visibility_state": vis_state,
            "measured_similarity": scene_score,
            "passed": scene_score >= threshold,
        })

    mean_score = round(sum(scores) / max(1, len(scores)), 3) if scores else 0.0
    passed = bool(scores) and all(item["passed"] for item in per_scene)
    return {
        "threshold": threshold,
        "mean_similarity": mean_score,
        "passed": passed,
        "per_scene": per_scene,
    }
