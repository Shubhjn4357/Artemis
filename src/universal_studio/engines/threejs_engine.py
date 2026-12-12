"""
ThreeJsEngine Adapter: Real-time WebGL 3D procedural worlds, characters & camera choreography.
Reuses `src/animation_studio/hybrid_renderer/viewer.html` + Three.js pipeline.
"""

from __future__ import annotations

import json
import re
import shutil
import tempfile
from pathlib import Path
from typing import Any, Dict, List

from src.universal_studio.engines.base import BaseVideoEngine
from src.universal_studio.schemas import (
    CreativeBrief,
    EngineRenderResult,
    UniversalStoryboard,
    VisualIdentity,
)

THREEJS_VIEWER_HTML = (
    Path(__file__).resolve().parents[2]
    / "animation_studio"
    / "hybrid_renderer"
    / "viewer.html"
)


def _camera_options(camera_plan: Dict[str, Any]) -> tuple[str, str]:
    shot = str(camera_plan.get("shot_type") or camera_plan.get("shot") or "").lower()
    shot = {"medium_wide": "wide", "medium shot": "medium", "full shot": "full_body"}.get(shot, shot)
    valid = {"extreme_close_up", "close_up", "medium_close_up", "medium", "full_body", "wide", "establishing", "over_shoulder", "two_shot", "low_angle", "high_angle", "side_profile", "pov"}
    preset = shot if shot in valid else "medium"
    movement = str(camera_plan.get("movement") or "gentle_pan").lower()
    return preset, movement


class ThreeJsEngine(BaseVideoEngine):
    """Adapter for WebGL Three.js 3D scenes, characters, and camera motion."""

    name = "threejs"
    display_name = "Three.js WebGL 3D Engine"

    def is_available(self) -> bool:
        """Check the in-repo WebGL viewer, FFmpeg, and Playwright runtime."""
        try:
            from playwright.sync_api import sync_playwright  # noqa: F401
            playwright_ok = True
        except Exception:
            playwright_ok = False
        return THREEJS_VIEWER_HTML.exists() and shutil.which("ffmpeg") is not None and playwright_ok

    def capabilities(self) -> List[str]:
        """Supported Three.js 3D capabilities."""
        return [
            "stylized_3d_characters",
            "procedural_3d_environments",
            "camera_orbit_and_dolly",
            "particle_and_physics_fx",
            "webgl_headless_capture",
        ]

    def missing_dependencies(self) -> List[str]:
        """Report missing Three.js viewer or FFmpeg."""
        missing: List[str] = []
        if not THREEJS_VIEWER_HTML.exists():
            missing.append(str(THREEJS_VIEWER_HTML))
        if shutil.which("ffmpeg") is None:
            missing.append("ffmpeg")
        try:
            from playwright.sync_api import sync_playwright  # noqa: F401
        except Exception:
            missing.append("playwright (Python package and Chromium runtime)")
        return missing

    def prepare_project(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> Dict[str, Any]:
        """Write Three.js scene & camera keyframes config into project_dir."""
        cfg_path = project_dir / "animation" / "threejs_scene_plan.json"
        cfg_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "engine": self.name,
            "viewer_html": str(THREEJS_VIEWER_HTML),
            "lighting_model": visual_identity.lighting_model,
            "camera_language": visual_identity.camera_language,
            "palette": visual_identity.color_tokens,
            "scenes": [
                {
                    "id": s.id,
                    "start_frame": s.start_frame(brief.fps),
                    "end_frame": s.end_frame(brief.fps),
                    "camera": s.camera,
                    "camera_preset": _camera_options(s.camera)[0],
                    "camera_movement": _camera_options(s.camera)[1],
                    "visual": s.visual,
                    "animation": s.animation,
                }
                for s in storyboard.scenes
            ],
        }
        cfg_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return {"threejs_scene_plan": str(cfg_path)}

    def render(
        self,
        project_dir: Path,
        brief: CreativeBrief,
        visual_identity: VisualIdentity,
        storyboard: UniversalStoryboard,
    ) -> EngineRenderResult:
        """Render dynamic storyboard scenes with the in-repo Three.js/WebGL stage.

        Forma exports one topic-relevant GLB into this project's asset folder; the
        Three.js stage animates it with the character, camera, and environment.
        """
        prep = self.prepare_project(project_dir, brief, visual_identity, storyboard)
        if not self.is_available():
            return EngineRenderResult(
                engine_name=self.name,
                status="blocked",
                missing_dependency=", ".join(self.missing_dependencies()),
                metadata=prep,
            )
        try:
            from src.animation_studio.blocktoon_dna import load_character_dna_library
            from src.animation_studio.blocktoon_story_gen import render_blocktoon_episode

            cast = load_character_dna_library()
            cast_by_id = {str(char.get("id")): char for char in cast}
            actor_ids = [key for key in ("leo", "maya", "sam", "chloe") if key in cast_by_id] or list(cast_by_id)
            context = " ".join([brief.title, brief.genre, *[s.narration for s in storyboard.scenes]])
            chosen_prop = _choose_forma_prop(context)
            forma_asset: Dict[str, str] | None = None
            forma_note = "Native Three.js scene props selected because no relevant Forma asset matched this story."
            try:
                from src.reusable_studio.forma_characters import PROP_SCRIPTS, run_forma_export

                if shutil.which("node") and chosen_prop in PROP_SCRIPTS:
                    forma_asset = run_forma_export(chosen_prop, PROP_SCRIPTS[chosen_prop], project_dir / "assets" / "forma")
                    forma_note = "Forma generated a strict-validated project-local GLB prop."
            except Exception as forma_exc:
                forma_note = f"Forma prop export failed; native Three.js geometry will render instead ({type(forma_exc).__name__})."

            from src.reusable_studio.world_catalog import reusable_world_plan

            hybrid_paper_cast = visual_identity.art_direction.lower().replace(" ", "_") == "hybrid_2d_3d_story"
            episode_scenes = []
            for index, scene in enumerate(storyboard.scenes):
                # Story reels represent one protagonist throughout the timeline.
                # Cycling the cast per scene made the same character visibly change
                # face, hair, and wardrobe at every cut.
                actor_id = actor_ids[0]
                narration = scene.narration.strip()
                visual_text = " ".join(str(scene.visual.get(key) or "") for key in ("environment", "subject", "prompt_context"))
                context_text = f"{scene.purpose} {visual_text}".lower()
                camera_preset, camera_movement = _camera_options(scene.camera or {})
                if hybrid_paper_cast:
                    # Compose the world before cutting closer to story clues;
                    # the generic planner's close-up defaults otherwise crop
                    # the environment and make character/prop collisions look worse.
                    purpose = str(scene.purpose or "").lower()
                    if any(key in purpose for key in ("hook", "opening", "premise")):
                        camera_preset = "establishing"
                    elif any(key in purpose for key in ("context", "establish", "journey", "consequence", "payoff", "ending")):
                        camera_preset = "wide"
                    elif any(key in purpose for key in ("reveal", "detail", "clue", "turn")):
                        camera_preset = "medium_close_up"
                    else:
                        camera_preset = "medium"
                environment_id = _choose_environment(f"{context_text} {context}")
                world_plan = reusable_world_plan(brief.project_id, environment_id)
                action_text = str(scene.visual.get("action") or "").lower()
                clip = "walk" if any(k in action_text for k in ("walk", "cross", "travel", "run")) else "point" if any(k in f"{context_text} {action_text}" for k in ("reveal", "discover", "show", "explain", "point", "hold")) else "think" if any(k in context_text for k in ("mystery", "question", "wonder")) else "gesture"
                emotion = str(scene.visual.get("emotion") or "").lower() or ("surprised" if any(k in context_text for k in ("reveal", "twist", "shock")) else "curious" if any(k in context_text for k in ("mystery", "discover", "question")) else "happy")
                prop_map = (
                    ("station_sign", ("platform sign", "station sign", "arrival board", "platform number")),
                    ("timetable_board", ("timetable", "schedule", "departure board")),
                    ("signal_light", ("signal", "rail signal", "warning light")),
                    ("parcel_box", ("parcel", "package", "box")),
                    ("paper_letter", ("letter", "document", "page", "note")),
                    ("hardcover_book", ("book", "notebook", "journal")),
                    ("photo_frame", ("photo", "picture", "portrait", "frame")),
                    ("coffee_mug", ("mug", "cup", "coffee", "tea")),
                    ("phone_screen", ("phone", "mobile", "smartphone", "screen")),
                    ("clock_face", ("clock", "watch", "timer", "chronometer")),
                )
                prop_labels = scene.visual.get("props") if isinstance(scene.visual.get("props"), list) else []
                story_props = []
                for prop_index, label in enumerate(prop_labels[:2]):
                    label_low = str(label).lower()
                    prop_type = next((kind for kind, terms in prop_map if any(term in label_low for term in terms)), "paper_letter" if any(term in label_low for term in ("paper", "letter", "document", "page", "note")) else "clock_face")
                    action_kind = "stop" if any(k in action_text for k in ("stop", "freeze", "halt")) else "start" if any(k in action_text for k in ("wind", "start", "set moving")) else "open" if any(k in action_text for k in ("open", "unlock", "lift")) else "light" if any(k in action_text for k in ("light", "illuminate", "switch on")) else "compare" if any(k in action_text for k in ("compare", "check", "read")) else "reveal"
                    prop_event = "light" if prop_type == "signal_light" else "open" if prop_type == "parcel_box" else action_kind
                    story_props.append({"type": prop_type, "pos": [-0.62 + prop_index * 0.92, 0.0, -0.95], "scale": 0.52, "emphasis": prop_event, "event_kind": prop_event})
                glb_assets = []
                if forma_asset:
                    glb_assets.append({
                        "url": f"forma://{brief.project_id}/{Path(forma_asset['glb']).name}",
                        "local_path": forma_asset["glb"],
                        "pos": [0.82, 0.0, 0.15], "to_pos": [0.68, 0.0, 0.15],
                        "rot_x": 1.5707963, "rot_y": 0.15, "userScale": 0.2, "clip": "idle",
                    })
                episode_scenes.append({
                    "id": scene.id,
                    # Keep a story's shared location and protagonist consistent
                    # even when an individual fallback beat omits the setting.
                    "env": environment_id,
                    **({"world": world_plan} if world_plan else {}),
                    "mood": "blocktoon_dusk" if visual_identity.lighting_model.startswith("dramatic") else "blocktoon_daylight",
                    "flat_character": hybrid_paper_cast,
                    "camera_preset": camera_preset,
                    "camera_movement": camera_movement,
                    "focus": [round(sum(p["pos"][0] for p in story_props) / (2 * len(story_props)), 3), 0.0, -0.42] if story_props else [0.0, 0.0, 0.0],
                    "action": action_text,
                    "dur": max(1.5, round(scene.end - scene.start, 2)),
                    "actors": [{"char": actor_id, "pos": [0.0, 0.0, 0.0], "clip": clip, "emotion": emotion}],
                    "dialogue": [{"char": actor_id, "text": narration, "at": 0.2}],
                    "voice": cast_by_id[actor_id].get("voice", {}),
                    "glb_assets": glb_assets,
                    "vehicles": [], "story_props": story_props,
                    "sub_config": {"style": "tech_lime", "yRatio": 0.76, "maxWordsPerLine": 3, "sizeRatio": 0.027},
                })

            sync_manifest_path = project_dir / "output" / "scene_audio_sync.json"
            episode = {"episode_id": brief.project_id, "title": brief.title, "preset": "BLOCKTOON STORYTIME 3D", "scenes": episode_scenes, "sync_manifest_path": str(sync_manifest_path)}
            out_mp4 = project_dir / "output" / f"{brief.project_id}_3d.mp4"
            preview_path = project_dir / "output" / "preview_3d.png"
            with tempfile.TemporaryDirectory(prefix="uavs-3d-", dir=str(project_dir)) as scratch:
                rendered_path = render_blocktoon_episode(
                    episode, width=brief.width, height=brief.height, fps=brief.fps,
                    output_path=out_mp4, work_dir=Path(scratch), preview_path=preview_path,
                )
            if not rendered_path.is_file() or rendered_path.stat().st_size < 4096:
                raise RuntimeError("Three.js returned without a usable MP4.")
            sync_manifest = json.loads(sync_manifest_path.read_text(encoding="utf-8")) if sync_manifest_path.is_file() else {}
            return EngineRenderResult(
                engine_name=self.name, status="rendered", output_path=str(rendered_path),
                cover_path=str(preview_path) if preview_path.is_file() else "",
                width=brief.width, height=brief.height, fps=brief.fps,
                duration_sec=float(sum(scene["dur"] for scene in episode_scenes)),
                metadata={**prep, "viewer_html": str(THREEJS_VIEWER_HTML), "renderer": "threejs_webgl_playwright_ffmpeg", "character_rendering": "flat-shaded thin paper-cutout rig" if hybrid_paper_cast else "stylized 3D rig", "forma_asset": forma_asset or {}, "forma_status": forma_note, "model_usage": "none", "preview_path": str(preview_path), "scene_audio_sync": sync_manifest},
            )
        except Exception as exc:
            debug: Dict[str, Any] = {
                "attempted": True,
                "stage": "threejs_render",
                "exception": type(exc).__name__,
                "source": "render_exception",
            }
            try:
                from src.web_studio.hf_gpu_service import diagnose_render_failure

                debug["local_model"] = diagnose_render_failure(
                    str(exc),
                    {"engine": self.name, "project_id": brief.project_id, "scene_count": len(storyboard.scenes)},
                )
            except Exception as debug_exc:
                debug["local_model"] = {"ok": False, "error": f"Local debugger unavailable: {type(debug_exc).__name__}: {debug_exc}"}
            return EngineRenderResult(
                engine_name=self.name, status="error", width=brief.width, height=brief.height, fps=brief.fps,
                metadata={**prep, "renderer": "threejs_webgl_playwright_ffmpeg", "auto_debug": debug},
                error=f"Three.js rendering failed: {type(exc).__name__}: {exc}",
            )


def _choose_environment(context: str) -> str:
    if any(_contains_term(context, word) for word in ("station", "platform", "railway", "train", "passenger")):
        return "train_station"
    choices = {
        "classroom": ("class", "school", "teacher", "student", "exam"),
        "playground": ("playground", "outside", "garden"),
        "house_interior": ("house", "home", "family", "living room"),
        "bedroom": ("bedroom", "dream", "sleep"),
        "kitchen": ("kitchen", "cook", "food", "recipe"),
        "city_street": ("city", "street", "traffic", "urban"),
        "restaurant": ("restaurant", "cafe", "dining"),
        "park": ("forest", "field", "meadow", "nature"),
        "office": ("office", "lab", "laboratory", "studio", "workshop", "technology", "computer", "server"),
    }
    return next((env for env, words in choices.items() if any(_contains_term(context, word) for word in words)), "office")


def _choose_forma_prop(context: str) -> str:
    choices = {
        "clock_3d": ("clock", "watch", "hour", "minute", "time travel"),
        "smartphone_3d": ("phone", "mobile", "smartphone", "screen", "app", "qr", "code"),
        "mic_3d": ("voice", "singer", "speaker", "podcast", "microphone", "audio"),
        "trophy_3d": ("award", "win", "champion", "prize", "trophy"),
        "briefcase_3d": ("business", "money", "company", "bank", "briefcase"),
        "chai_cup_3d": ("chai", "tea", "coffee", "cup", "drink"),
    }
    return next((prop for prop, words in choices.items() if any(_contains_term(context, word) for word in words)), "")


def _contains_term(context: str, term: str) -> bool:
    """Match topic words as tokens so 'time' cannot match 'sometimes' or 'app' match 'appear'."""
    return re.search(rf"(?<![a-z0-9]){re.escape(term.lower())}(?![a-z0-9])", context.lower()) is not None
