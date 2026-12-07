"""
Standardized Searchable Effect Registry across all 7 Cinematic & Motion Families:
Camera, 2.5D/3D, Transitions, Motion Graphics, Typography, Cinematic VFX, Subject-Aware AI.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List


@dataclass
class EffectDefinition:
    id: str
    name: str
    category: str
    description: str
    backend: str
    default_config: Dict[str, Any]
    capabilities: Dict[str, bool] = field(
        default_factory=lambda: {
            "gpu": False,
            "cpu_fallback": True,
            "ai_configurable": True,
            "keyframes": True,
            "masks": False,
            "export": True,
        }
    )
    version: int = 1

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def _e(id_: str, name: str, cat: str, desc: str, backend: str, cfg: Dict[str, Any], masks: bool = False) -> EffectDefinition:
    return EffectDefinition(
        id=id_,
        name=name,
        category=cat,
        description=desc,
        backend=backend,
        default_config=cfg,
        capabilities={"gpu": False, "cpu_fallback": True, "ai_configurable": True, "keyframes": True, "masks": masks, "export": True},
    )


EFFECT_REGISTRY: List[EffectDefinition] = [
    # A. Cinematic Camera Movements
    _e("ken_burns", "Ken Burns Pan & Zoom", "camera", "Gradual eased zoom and pan between two anchor points.", "opencv_cpu", {"start_scale": 1.0, "end_scale": 1.18, "start_x": 0.0, "end_x": 0.04, "start_y": 0.0, "end_y": -0.04, "easing": "ease_in_out"}),
    _e("slow_push_in", "Slow Push In", "camera", "Gradual camera push toward the focal subject.", "opencv_cpu", {"start_scale": 1.0, "end_scale": 1.12, "easing": "ease_in_out"}),
    _e("pull_out", "Pull Out", "camera", "Smooth camera retreat revealing surroundings.", "opencv_cpu", {"start_scale": 1.18, "end_scale": 1.0, "easing": "ease_out"}),
    _e("dolly_zoom", "Dolly Zoom / Vertigo", "camera", "Counteracting focal scale and perspective.", "opencv_cpu", {"start_scale": 1.0, "end_scale": 1.25, "easing": "ease_in_out"}),
    _e("truck_pan", "Truck / Pan Horizontal", "camera", "Smooth horizontal camera translation.", "opencv_cpu", {"start_x": -0.06, "end_x": 0.06, "scale": 1.12, "easing": "ease_in_out"}),
    _e("whip_pan", "Whip Pan", "camera", "High-velocity horizontal camera whip with directional blur.", "opencv_cpu", {"direction": "left", "blur_px": 24, "easing": "swiss_snap"}),
    _e("whip_tilt", "Whip Tilt", "camera", "Fast vertical camera whip with vertical motion blur.", "opencv_cpu", {"direction": "up", "blur_px": 24, "easing": "swiss_snap"}),
    _e("crash_zoom", "Crash / Snap Zoom", "camera", "Sudden emphasis zoom with immediate spring settle.", "opencv_cpu", {"start_scale": 1.0, "end_scale": 1.35, "easing": "spring"}),
    _e("handheld_shake", "Handheld Camera", "camera", "Seeded organic handheld micro-instability.", "opencv_cpu", {"intensity": 6.0, "frequency": 2.4, "seed": 42}),
    _e("dutch_angle", "Dutch Angle / Roll", "camera", "Rotational camera tilt around optical axis.", "opencv_cpu", {"start_deg": 0.0, "end_deg": 6.0, "easing": "ease_in_out"}),
    _e("rack_focus", "Rack Focus", "camera", "Simulated focus transition between depth planes.", "opencv_cpu", {"start_blur": 14.0, "end_blur": 0.0, "easing": "ease_in_out"}),
    _e("motion_blur_shutter", "Shutter Motion Blur", "camera", "180-degree shutter-angle directional motion blur.", "opencv_cpu", {"shutter_angle": 180.0, "samples": 4}),

    # B. 2.5D / 3D Effects
    _e("parallax_25d", "2.5D Depth Parallax", "depth_3d", "Separates foreground subject and background for virtual camera parallax.", "rembg_opencv", {"fg_scale": 1.08, "bg_scale": 1.01, "easing": "ease_in_out"}, masks=True),
    _e("depth_of_field", "Depth of Field / Bokeh", "depth_3d", "Subject-aware background defocus blur.", "rembg_opencv", {"blur_radius": 18, "easing": "ease_in_out"}, masks=True),
    _e("tilt_shift", "Tilt-Shift Miniature", "depth_3d", "Selective horizontal focus band with top/bottom blur.", "opencv_cpu", {"band_y": 0.5, "band_h": 0.28, "blur_radius": 15}),
    _e("card_flip_3d", "3D Card Flip", "depth_3d", "Perspective horizontal/vertical plane flip.", "canvas_2d", {"axis": "y", "easing": "spring"}),
    _e("cube_transition_3d", "3D Cube Transition", "depth_3d", "Perspective 3D cube face rotation between clips.", "canvas_2d", {"direction": "left", "easing": "ease_in_out"}),
    _e("portal_effect", "Depth Portal", "depth_3d", "Animated rounded portal opening into another scene.", "opencv_cpu", {"radius_end": 1.0, "easing": "spring"}, masks=True),

    # C. Professional Transitions
    _e("cross_dissolve", "Cross Dissolve", "transitions", "Smooth alpha blend between two clips.", "opencv_cpu", {"easing": "linear"}),
    _e("dip_to_black", "Dip to Black", "transitions", "Fades out to #000 then fades in next clip.", "opencv_cpu", {"easing": "ease_in_out"}),
    _e("dip_to_white", "Dip to White / Flash", "transitions", "Flash impact dip to #FFF.", "opencv_cpu", {"easing": "ease_out"}),
    _e("linear_wipe", "Linear Wipe", "transitions", "Hard-edged directional wipe across frame.", "opencv_cpu", {"direction": "left", "easing": "swiss_snap"}),
    _e("radial_wipe", "Radial / Clock Wipe", "transitions", "Angular clock-sweep reveal.", "opencv_cpu", {"easing": "ease_in_out"}),
    _e("circle_reveal", "Circle / Iris Reveal", "transitions", "Expanding circular iris mask reveal.", "opencv_cpu", {"easing": "spring"}),
    _e("rgb_split_transition", "RGB Split / Chromatic", "transitions", "Chromatic channel separation impact transition.", "opencv_cpu", {"shift_px": 14, "easing": "ease_out"}),
    _e("zoom_blur_transition", "Zoom Blur Impact", "transitions", "Radial zoom push with dissolve.", "opencv_cpu", {"scale": 1.25, "easing": "ease_in"}),
    _e("film_burn", "Film Burn / Light Leak", "transitions", "Warm amber additive flare sweep.", "opencv_cpu", {"color": [255, 160, 40], "intensity": 0.75}),
    _e("glitch_tear", "Digital Glitch Tear", "transitions", "Seeded horizontal slice displacement.", "opencv_cpu", {"slices": 10, "max_shift": 36, "seed": 7}),

    # D. Motion Graphics & Object Animation
    _e("rounded_frame_shrink", "Rounded 9:16 Frame Shrink", "motion_graphics", "Shrinks full 9:16 frame into a rounded floating card.", "canvas_2d_pil", {"target_width": 518, "target_height": 920, "radius": 36, "easing": "spring"}),
    _e("motion_graph_card", "Animated Motion Graph", "motion_graphics", "Growing performance bars, rolling counter, and Bezier trend line.", "canvas_2d", {"title": "LOCAL GPU • 8GB VRAM", "metric": 100, "suffix": "% LOCAL"}),
    _e("popup_draw_cards", "Popup Stroke-Draw Cards", "motion_graphics", "3-step popup cards with animated perimeter stroke drawing.", "canvas_2d", {"steps": ["Prompt", "8GB GPU", "Export"], "easing": "spring"}),
    _e("data_comparison_bars", "Data Story Comparison Bars", "motion_graphics", "Editorial horizontal bar comparison with ease-out growth.", "canvas_2d", {"baseline_label": "Cloud AI Video APIs", "hero_label": "FreeVideo Local Studio"}),
    _e("shape_stagger", "Shape Stagger Reveal", "motion_graphics", "Sequential staggered entrance for UI pills/cards.", "canvas_2d", {"stagger_frames": 3, "easing": "overshoot"}),
    _e("trim_path", "Trim Path / Line Draw", "motion_graphics", "Progressive SVG/Canvas stroke drawing along path.", "canvas_2d", {"speed_px_s": 800, "easing": "linear"}),
    _e("motion_trails", "Echo / Motion Trails", "motion_graphics", "Translucent trailing ghost frames behind moving elements.", "opencv_cpu", {"echoes": 3, "decay": 0.55}),
    _e("particle_burst", "Seeded Particle Burst", "motion_graphics", "Deterministic physics particles with gravity and drag.", "canvas_2d", {"count": 40, "seed": 11}),

    # E. Typography & Shaders
    _e("swiss_grid_callout", "Swiss Grid Kinetic Callout", "typography", "12-column Swiss grid with clip-mask wipes.", "canvas_2d", {"kicker": "01 / ZERO CLOUD COST", "headline": "NO SUBSCRIPTIONS.", "easing": "swiss_snap"}),
    _e("dark_keynote_metric", "Dark Tech Keynote Metric", "typography", "Near-black stage with giant counted-up hero metric.", "canvas_2d", {"value": 8, "unit": "GB", "label": "MINIMUM VRAM REQUIRED", "easing": "keynote"}),
    _e("typewriter_reveal", "Typewriter / Letter Stagger", "typography", "Character-by-character reveal with cursor.", "canvas_2d", {"cps": 22}),
    _e("word_by_word_highlight", "Word-by-Word Highlight", "typography", "Speech-aligned word highlight captions.", "pil_caption", {"highlight_color": "#FACC15", "stroke_px": 8}),
    _e("chromatic_text", "Chromatic / RGB Text", "typography", "Offset cyan/magenta/white typography pass.", "canvas_2d", {"offset_px": 3}),
    _e("metallic_sweep", "Metallic Light Sweep", "typography", "Animated specular highlight sweep across text.", "canvas_2d", {"speed": 1.2}),

    # F. Cinematic Visual Effects
    _e("terminal_lock_on", "HUD Terminal Lock-On", "vfx", "Monospace glyph scramble settling to locked status.", "canvas_2d", {"label": "100% PRIVATE", "accent": "#38e8ff"}),
    _e("film_grain", "Seeded Film Grain", "vfx", "Deterministic per-frame 35mm analog grain.", "opencv_cpu", {"strength": 14.0, "seed": 101}),
    _e("vhs_crt_pass", "VHS / CRT Scanlines", "vfx", "Scanlines, 2-3px chroma shift, and seeded tracking line.", "opencv_cpu", {"chroma_px": 3, "scanline_alpha": 0.14}),
    _e("halation_bloom", "Halation / Soft Bloom", "vfx", "Warm highlight glow around bright areas.", "opencv_cpu", {"threshold": 200, "radius": 21, "strength": 0.35}),
    _e("vignette_lens", "Optical Lens Vignette", "vfx", "Smooth radial edge falloff framing the center.", "opencv_cpu", {"strength": 0.45}),
    _e("duotone_grade", "Duotone Color Grade", "vfx", "Two-tone shadow/highlight color mapping.", "opencv_cpu", {"shadow": [11, 15, 23], "highlight": [250, 204, 21]}),

    # G. Subject-Aware & AI Effects
    _e("text_behind_subject", "Text Behind Subject", "subject_aware", "3-layer composite: raw video -> wide text -> refined human cutout.", "rembg_pil", {"top_word": "FREE LOCAL", "bot_word": "AI VIDEO", "easing": "spring"}, masks=True),
    _e("face_tracked_reframe", "Face-Tracked Aspect Reframe", "subject_aware", "MediaPipe BlazeFace EMA-smoothed aspect-locked crop.", "mediapipe_opencv", {"max_face_ratio": 0.38}, masks=True),
    _e("background_blur_bokeh", "AI Background Bokeh", "subject_aware", "Keeps segmented speaker sharp while blurring background.", "rembg_opencv", {"blur_radius": 21}, masks=True),
    _e("dynamic_broll_pip", "Contextual B-Roll PiP", "subject_aware", "Places downloaded context asset in rounded PiP corner.", "opencv_pil", {"radius": 24, "size": 180}),
]
