"""Unified Multi-Agent Film Director Orchestrator (Blueprint + Model Router + Revision Loop + Pipeline)."""

from __future__ import annotations

import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from src.autopilot.asset_manager import ensure_licensed_sfx
from src.autopilot.qa_and_metadata import build_ffmpeg_seo_metadata_args, generate_platform_metadata
from src.autopilot.store import get_autopilot_store
from src.config import OUTPUT_DIR, WORKSPACE_DIR, get_ffmpeg_paths
from src.video_engine.audience_analyst import analyze_audience_appeal
from src.video_engine.audio_timeline import (
    build_master_timeline,
    synthesize_aligned_scene_narration,
    write_synced_ass_and_subtitles,
)
from src.video_engine.characters import build_character_bible, paint_scene_keyframe
from src.video_engine.concept_validator import parse_story_intent
from src.video_engine.direction import plan_cinematic_shots
from src.video_engine.director_state import RetryPolicy, get_director_state_store, resolve_revision_plan
from src.video_engine.model_router import execute_shot_with_fallback, route_shot_provider
from src.video_engine.quality import run_full_quality_control
from src.video_engine.schemas import CharacterBible, StructuredShotPlan
from src.video_engine.story_intelligence import generate_validated_story
from src.video_engine.wan_adapter import audit_wan_capabilities
from src.web_studio.llm_script_writer import gather_live_research


def _resolve_dims(aspect_ratio: str = "16:9", quality: str = "standard") -> tuple[int, int]:
    ratio = (aspect_ratio or "16:9").strip()
    is_max = quality in ("high", "maximum")
    if ratio == "9:16":
        return (1080, 1920) if is_max else (720, 1280)
    if ratio == "1:1":
        return (1080, 1080) if is_max else (720, 720)
    return (1920, 1080) if is_max else (1280, 720)


def _workspace_media_url(path_str: Optional[str]) -> str:
    if not path_str:
        return ""
    p = Path(path_str)
    try:
        rel = p.resolve().relative_to(WORKSPACE_DIR.resolve()).as_posix()
        return f"/api/media/{rel}"
    except Exception:
        return f"/api/media/{p.name}"


def prepare_production_blueprint(
    *,
    project_id: str,
    prompt: str,
    aspect_ratio: str = "16:9",
    style_id: str = "realistic_3d_animation",
    language: str = "English",
    duration_sec: float = 36.0,
    quality: str = "standard",
    voice_id: str = "en-US-AndrewMultilingualNeural",
    caption_style_id: str = "kinetic_yellow_pop",
    video_model: str = "auto",
    character_preset: str = "paper_billions_hero",
    character_guidance: str = "",
    negative_prompt: str = "",
    animation_mode: str = "auto_character_first",
    render_keyframes: bool = True,
    variation_seed: int = 0,
    interactive_chat: bool = False,
    story_mode: str = "auto",
    research_context: Optional[Dict[str, Any]] = None,
    reference_style: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Executes Creative Production Intelligence before rendering:
    Executive Producer -> Researcher -> Creative Director -> Scriptwriter -> Character Director ->
    Storyboard & Cinematographer -> Model Supervisor -> Audience Analyst -> Versioned ProductionBible.
    """
    d_store = get_director_state_store()
    plan_job_id = f"plan-{project_id[:8]}"
    d_store.upsert_run(job_id=plan_job_id, project_id=project_id, state="RESEARCHING", active_agent="Research Director")

    intent = parse_story_intent(
        prompt=prompt,
        style_id=style_id,
        language=language,
        duration_sec=duration_sec,
        aspect_ratio=aspect_ratio,
    )
    research = gather_live_research(intent.clean_topic)
    context = research_context if isinstance(research_context, dict) else {}
    evidence_rows = context.get("evidence") if isinstance(context.get("evidence"), list) else []
    evidence_facts: List[str] = []
    evidence_urls: List[str] = []
    for item in evidence_rows[:8]:
        if not isinstance(item, dict):
            continue
        title = " ".join(str(item.get("title") or "").split())
        detail = " ".join(str(item.get("description") or item.get("summary") or item.get("snippet") or "").split())
        fact = f"{title}: {detail}".strip(": ") if detail else title
        if 24 <= len(fact) <= 300 and fact not in evidence_facts:
            evidence_facts.append(fact)
        url = str(item.get("url") or "").strip()
        if url and url not in evidence_urls:
            evidence_urls.append(url)
    research["facts"] = (evidence_facts + [f for f in research.get("facts", []) if f not in evidence_facts])[:8]
    research["sources"] = list(dict.fromkeys([*evidence_urls, *research.get("sources", [])]))[:8]
    d_store.log_agent_event(
        project_id=project_id,
        job_id=plan_job_id,
        agent="Research Director",
        state="RESEARCHING",
        summary=f"Verified {len(research.get('facts', []))} candidate facts across {len(research.get('sources', []))} sources.",
    )

    d_store.upsert_run(job_id=plan_job_id, project_id=project_id, state="CHARACTER_DESIGN", active_agent="Character Director")
    bible = build_character_bible(
        intent,
        project_id=project_id,
        seed=42 + variation_seed,
        character_guidance=character_guidance,
    )

    d_store.upsert_run(job_id=plan_job_id, project_id=project_id, state="CREATIVE_DEVELOPMENT", active_agent="Creative Director")
    story = generate_validated_story(
        intent=intent,
        character_block=bible.canonical_prompt_block,
        raw_research=research,
        variation_seed=variation_seed,
        interactive_chat=interactive_chat,
        story_mode=story_mode,
        story_direction=str(context.get("story_direction") or ""),
    )
    d_store.log_agent_event(
        project_id=project_id,
        job_id=plan_job_id,
        agent="Creative Director",
        state="SCRIPT_REVIEW",
        summary=f"Approved '{intent.core_concept}' treatment via {story['generation_backend']} ({len(story['scenes'])} scenes).",
    )

    d_store.upsert_run(job_id=plan_job_id, project_id=project_id, state="STORYBOARD_CREATION", active_agent="Storyboard Director")
    width, height = _resolve_dims(intent.aspect_ratio, quality)
    reference_style = reference_style if isinstance(reference_style, dict) else {}
    reference_direction = str(reference_style.get("style_direction") or "").strip()
    shots = plan_cinematic_shots(
        project_id=project_id,
        intent=intent,
        bible=bible,
        raw_scenes=story["scenes"],
        width=width,
        height=height,
        render_keyframes=render_keyframes,
        reference_style_direction=reference_direction,
        reference_camera_cycle=reference_style.get("camera_cycle") if isinstance(reference_style.get("camera_cycle"), list) else None,
    )
    d_store.log_agent_event(
        project_id=project_id,
        job_id=plan_job_id,
        agent="Character Director",
        state="CHARACTER_DESIGN",
        summary=f"Generated {len(bible.reference_pack)} character views for '{bible.name}' and {len(shots)} scene keyframes.",
    )

    d_store.upsert_run(job_id=plan_job_id, project_id=project_id, state="MODEL_SELECTION", active_agent="Model Supervisor")
    model_plan: List[Dict[str, Any]] = []
    scene_dicts: List[Dict[str, Any]] = []
    t_cur = 0.0
    for s in shots:
        routing = route_shot_provider(s, preferred_model=video_model, require_i2v=True)
        model_plan.append(routing.model_dump())
        d = round(s.duration_target, 2)
        scene_dicts.append({
            "scene_index": s.scene_index,
            "scene_id": s.scene_id,
            "start_sec": round(t_cur, 2),
            "duration_sec": d,
            "purpose": s.story_purpose,
            "narration": s.narration,
            "visual_direction": s.visual_direction,
            "action": s.character.action,
            "location": s.environment.location,
            "visibility_state": s.character.visibility_state,
            "keyframe_path": s.keyframe_path,
            "keyframe_url": _workspace_media_url(s.keyframe_path),
            "caption_text": s.narration,
            "camera": s.camera.model_dump(),
            "delivery": s.delivery.model_dump(),
            "character": s.character.model_dump(),
            "environment": s.environment.model_dump(),
            "animation": s.animation.model_dump(),
            "continuity": s.continuity.model_dump(),
            "transition": s.transition.model_dump(),
            "model_routing": routing.model_dump(),
            "sfx_cue": "cinematic_hit" if s.scene_index == 1 else "whoosh",
        })
        t_cur += d

    d_store.log_agent_event(
        project_id=project_id,
        job_id=plan_job_id,
        agent="Model Supervisor",
        state="MODEL_SELECTION",
        summary=f"Routed {len(model_plan)} shots per-shot across configured providers.",
    )

    platform = "youtube_shorts" if intent.aspect_ratio == "9:16" else "youtube"
    audience = analyze_audience_appeal(intent=intent, shots=shots, platform=platform)
    d_store.upsert_run(
        job_id=plan_job_id,
        project_id=project_id,
        state="PRODUCTION_REVIEW",
        active_agent="Executive Producer",
        estimated_cost_usd=round(sum(m["expected_cost_usd"] for m in model_plan), 4),
    )

    ref_urls = {k: _workspace_media_url(v) for k, v in bible.reference_pack.items()}
    production_bible = {
        "creativeBrief": {"prompt": prompt, "cleanTopic": intent.clean_topic, "format": intent.story_format, "storyMode": story_mode, "aspectRatio": intent.aspect_ratio, "targetDurationSec": intent.target_duration_sec},
        "research": {"facts": story["facts"], "sources": research.get("sources", [])},
        "storyTreatment": story["concept_truth"],
        "script": {"hook": story["hook"], "language": intent.language, "backend": story["generation_backend"]},
        "characterBible": bible.model_dump(),
        "environmentBible": {"locations": [s.environment.location for s in shots]},
        "artDirection": {"style": style_id, "visualStyle": bible.visual_style, "referenceStyle": reference_style.get("style_bible")},
        "shotList": scene_dicts,
        "continuityRules": bible.continuity_rules,
        "audioPlan": {"voice_id": voice_id, "language": intent.language, "caption_style_id": caption_style_id},
        "modelPlan": model_plan,
        "qualityCriteria": {"concept_truth": True, "av_sync_tolerance_sec": 0.35, "character_threshold": 0.38},
        "audienceStrategy": audience.model_dump(),
    }

    return {
        "id": f"plan-{uuid.uuid4().hex[:8]}",
        "opportunity_id": project_id,
        "title": story["title_variants"][0] if story.get("title_variants") else intent.clean_topic,
        "topic": intent.clean_topic,
        "raw_prompt": prompt,
        "story_mode": story_mode,
        "niche_name": style_id.replace("_", " ").title(),
        "format_type": style_id,
        "visual_style": style_id,
        "reference_style_profile_id": reference_style.get("source_profile_id"),
        "reference_style": reference_style if reference_style else None,
        "aspect_ratio": intent.aspect_ratio,
        "quality": quality,
        "language": intent.language,
        "voice_id": voice_id,
        "caption_style_id": caption_style_id,
        "animation_mode": animation_mode,
        "video_model": video_model,
        "character_preset": character_preset,
        "negative_prompt": negative_prompt,
        "winning_hook": story["hook"],
        "hook_score": audience.hook_strength_score.score,
        "production_mode": intent.production_mode,
        "intent": story["intent"],
        "story_truth": story["concept_truth"],
        "character_bible": bible.model_dump(),
        "character_reference_urls": ref_urls,
        "character_profile": bible.canonical_prompt_block,
        "environment_context": shots[0].environment.location if shots else "",
        "generation_backend": story["generation_backend"],
        "research_sources": research.get("sources", []),
        "script_validation": story["quality_validation"],
        "audience_analysis": audience.model_dump(),
        "model_plan": model_plan,
        "agent_events": d_store.list_agent_events(project_id),
        "production_bible": production_bible,
        "wan_capabilities": audit_wan_capabilities(),
        "total_duration_sec": round(t_cur, 2),
        "scenes": scene_dicts,
    }


def _hydrate_shots_from_plan(
    project_id: str,
    plan: Dict[str, Any],
    bible: CharacterBible,
    width: int,
    height: int,
) -> List[StructuredShotPlan]:
    raw_scenes = plan.get("scenes") or []
    shots: List[StructuredShotPlan] = []
    kf_dir = WORKSPACE_DIR / "studio_keyframes" / project_id
    for idx, sc in enumerate(raw_scenes):
        if isinstance(sc.get("character"), dict) and isinstance(sc.get("environment"), dict) and isinstance(sc.get("camera"), dict):
            shot = StructuredShotPlan(
                scene_id=str(sc.get("scene_id") or f"scene_{idx + 1:02d}"),
                scene_index=int(sc.get("scene_index") or idx + 1),
                story_purpose=str(sc.get("purpose") or f"beat_{idx + 1}"),
                narration=str(sc.get("narration") or sc.get("caption_text") or "").strip(),
                duration_target=float(sc.get("duration_sec") or 4.0),
                character=sc["character"],
                environment=sc["environment"],
                camera=sc["camera"],
                animation=sc.get("animation") or {"primary_action": str(sc.get("visual_direction") or "moves purposefully")},
                continuity=sc.get("continuity") or {},
                transition=sc.get("transition") or {},
                delivery=sc.get("delivery") or {},
                keyframe_path=sc.get("keyframe_path"),
                visual_direction=str(sc.get("visual_direction") or ""),
            )
            if not shot.keyframe_path or not Path(shot.keyframe_path).exists():
                kp = paint_scene_keyframe(bible, shot, kf_dir / f"{shot.scene_id}_keyframe.png", width=min(960, width), height=min(540, height))
                shot.keyframe_path = str(kp)
            shots.append(shot)
    if shots:
        return shots

    intent = parse_story_intent(
        prompt=str(plan.get("raw_prompt") or plan.get("topic") or "story"),
        style_id=str(plan.get("format_type") or "realistic_3d_animation"),
        language=str(plan.get("language") or "English"),
        duration_sec=float(plan.get("total_duration_sec") or 30.0),
        aspect_ratio=str(plan.get("aspect_ratio") or "16:9"),
    )
    return plan_cinematic_shots(project_id=project_id, intent=intent, bible=bible, raw_scenes=raw_scenes, width=width, height=height, render_keyframes=True)


def execute_production_timeline(
    *,
    project_id: str,
    plan: Dict[str, Any],
    job_id: str,
    prior_version_clips: Optional[Dict[str, str]] = None,
    regenerate_scene_num: Optional[int] = None,
    scope: str = "full_video",
    draft_mode: bool = False,
    script_db_path: Optional[Path] = None,
    progress_callback: Optional[Callable[[Dict[str, Any]], None]] = None,
) -> Dict[str, Any]:
    """
    Production Intelligence & Revision State Machine:
    AUDIO_PRODUCTION -> EDITING -> MODEL_SELECTION -> DRAFT/FINAL_GENERATION -> SHOT_QA -> FINAL_RENDER -> EXPORT_QA -> AUDIENCE_ANALYSIS.
    """
    d_store = get_director_state_store()
    policy = RetryPolicy()
    if scope == "full_video" and not draft_mode:
        from src.animation_studio.script_tracker import (
            SCRIPT_DB_PATH,
            is_repetitive,
            seed_from_published_records,
        )

        tracker_path = script_db_path or SCRIPT_DB_PATH
        seed_from_published_records(tracker_path)
        lines = [
            str(scene.get("narration") or "").strip()
            for scene in (plan.get("scenes") or [])
            if isinstance(scene, dict) and str(scene.get("narration") or "").strip()
        ]
        topic = str(plan.get("raw_prompt") or plan.get("topic") or "").strip()
        repeated, reason = is_repetitive(topic, lines, db_path=tracker_path)
        if repeated:
            raise RuntimeError(f"Duplicate protection blocked this story before rendering: {reason}")

    aspect_ratio = str(plan.get("aspect_ratio") or "16:9")
    quality = "low" if draft_mode else str(plan.get("quality") or "standard")
    width, height = (854, 480) if (draft_mode and aspect_ratio == "16:9") else ((480, 854) if draft_mode else _resolve_dims(aspect_ratio, quality))
    language = str(plan.get("language") or "English")
    voice_id = str(plan.get("voice_id") or "en-US-AndrewMultilingualNeural")
    caption_style_id = str(plan.get("caption_style_id") or "kinetic_yellow_pop")
    video_model = str(plan.get("video_model") or "auto")
    style_id = str(plan.get("format_type") or "realistic_3d_animation")
    subs_enabled = plan.get("subtitles_enabled", True) is not False
    music_enabled = plan.get("music_enabled", True) is not False

    intent = parse_story_intent(
        prompt=str(plan.get("raw_prompt") or plan.get("topic") or ""),
        style_id=style_id,
        language=language,
        duration_sec=float(plan.get("total_duration_sec") or 30.0),
        aspect_ratio=aspect_ratio,
    )
    if isinstance(plan.get("character_bible"), dict) and plan["character_bible"].get("canonical_prompt_block"):
        bible = CharacterBible.model_validate(plan["character_bible"])
    else:
        bible = build_character_bible(intent, project_id=project_id, character_guidance=str(plan.get("character_profile") or ""))

    shots = _hydrate_shots_from_plan(project_id, plan, bible, width, height)
    work_dir = WORKSPACE_DIR / "nexus_tmp" / job_id
    approved_dir = WORKSPACE_DIR / "director_shots" / project_id
    work_dir.mkdir(parents=True, exist_ok=True)
    approved_dir.mkdir(parents=True, exist_ok=True)

    d_store.upsert_run(job_id=job_id, project_id=project_id, state="AUDIO_PRODUCTION", active_agent="Audio Director", bible=plan.get("production_bible"))
    audio_spec = synthesize_aligned_scene_narration(shots=shots, voice_id=voice_id, language=language, work_dir=work_dir)
    ass_path, cap_entries = write_synced_ass_and_subtitles(
        audio_spec=audio_spec,
        out_ass=work_dir / f"{job_id}_captions.ass",
        play_res_x=width,
        play_res_y=height,
        caption_style_id=caption_style_id,
    )

    d_store.upsert_run(job_id=job_id, project_id=project_id, state="EDITING", active_agent="Film Editor")
    timeline = build_master_timeline(
        project_id=project_id,
        shots=shots,
        audio_spec=audio_spec,
        width=width,
        height=height,
        fps=30,
        caption_entries=cap_entries,
    )

    # Check persistent locked/approved shots on disk so partial revisions preserve unaffected scenes!
    if str(video_model or "auto").strip().lower() in {"auto", "cpp3d", ""} and (
        scope == "full_video" or str(style_id or "").strip().lower().startswith("cpp_")
    ):
        from src.universal_studio.engines.cpp3d_timeline import render_timeline_with_cpp3d

        cpp_res = render_timeline_with_cpp3d(
            project_id=project_id,
            job_id=job_id,
            plan=plan,
            shots=shots,
            timeline=timeline,
            audio_spec=audio_spec,
            ass_path=ass_path,
            intent=intent,
            bible=bible,
            width=width,
            height=height,
            aspect_ratio=aspect_ratio,
            language=language,
            subs_enabled=subs_enabled,
            draft_mode=draft_mode,
            scope=scope,
            d_store=d_store,
            script_db_path=script_db_path,
            progress_callback=progress_callback,
        )
        if cpp_res is not None:
            shutil.rmtree(work_dir, ignore_errors=True)
            return cpp_res

    existing_shots = {r["scene_id"]: r for r in d_store.get_project_shots(project_id)}
    gen_state = "DRAFT_GENERATION" if draft_mode else "FINAL_GENERATION"
    d_store.upsert_run(job_id=job_id, project_id=project_id, state=gen_state, active_agent="Generation Supervisor")

    ffmpeg_cmd, _ = get_ffmpeg_paths()
    scene_mp4s: List[Path] = []
    clip_records: List[Dict[str, Any]] = []
    model_history: List[Dict[str, Any]] = []

    for idx, shot in enumerate(shots):
        if progress_callback is not None:
            try:
                progress_callback({
                    "completed_scenes": idx,
                    "total_scenes": len(shots),
                    "current_scene_id": shot.scene_id,
                    "status": "rendering_scene",
                })
            except Exception:
                pass
        v_entry = timeline.video_track[idx]
        n_entry = timeline.narration_track[idx] if idx < len(timeline.narration_track) else None
        prior_row = existing_shots.get(shot.scene_id)
        prior_clip = (prior_version_clips or {}).get(shot.scene_id) or (prior_row["clip_path"] if prior_row else None)
        is_locked = bool(prior_row and prior_row.get("locked"))

        can_reuse = (
            prior_clip
            and Path(prior_clip).exists()
            and (
                (scope == "single_scene" and (regenerate_scene_num or 1) != (idx + 1))
                or (scope in ("voice_only", "audio_mix", "script_only"))
                or (is_locked and scope != "full_video")
            )
        )

        norm_clip_p = approved_dir / f"{shot.scene_id}_{job_id}.mp4"
        routing = route_shot_provider(shot, preferred_model=video_model, require_i2v=True, max_budget_remaining_usd=policy.max_budget_usd)

        if can_reuse:
            src_clip = Path(str(prior_clip))
            clip_info = {
                "ok": True,
                "scene_id": shot.scene_id,
                "clip_path": str(src_clip),
                "engine_used": "preserved_approved_shot",
                "model_id": (prior_row or {}).get("model_id", "preserved"),
                "visibility_state": shot.character.visibility_state,
            }
        else:
            kf = Path(shot.keyframe_path) if shot.keyframe_path else (work_dir / f"{shot.scene_id}_kf.png")
            if not kf.exists():
                kf = paint_scene_keyframe(bible, shot, kf, width=min(960, width), height=min(540, height))
            raw_clip_p = work_dir / f"shot_{idx + 1:02d}_raw.mp4"
            clip_info = execute_shot_with_fallback(
                shot=shot,
                bible=bible,
                keyframe_png=kf,
                routing=routing,
                aspect_ratio=aspect_ratio,
                width=width,
                height=height,
                out_mp4=raw_clip_p,
                voice_wav=Path(audio_spec.narration_wav_path),
                audio_start_sec=n_entry.start_sec if n_entry else v_entry.start_sec,
                draft_mode=draft_mode,
                style_id=style_id,
                negative_prompt=str(plan.get("negative_prompt") or ""),
            )
            src_clip = Path(clip_info["clip_path"])

        subprocess.run(
            [
                ffmpeg_cmd, "-y", "-stream_loop", "-1", "-i", str(src_clip), "-t", f"{v_entry.duration_sec:.3f}",
                "-vf", f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},setsar=1,fps=30",
                "-an", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", str(norm_clip_p),
            ],
            capture_output=True, check=True, timeout=90,
        )
        scene_mp4s.append(norm_clip_p)
        clip_records.append({**clip_info, "clip_path": str(norm_clip_p)})
        model_history.append({
            "scene_id": shot.scene_id,
            "requested_provider": routing.selected_provider,
            "actual_engine": clip_info.get("engine_used"),
            "fallback_history": clip_info.get("fallback_history", []),
        })
        d_store.upsert_shot_state(
            job_id=job_id,
            project_id=project_id,
            scene_id=shot.scene_id,
            provider_id=str(clip_info.get("engine_used") or routing.selected_provider),
            model_id=str(clip_info.get("model_id") or routing.selected_model),
            status="completed" if clip_info.get("ok") else "failed",
            locked=is_locked,
            clip_path=str(norm_clip_p),
            keyframe_path=shot.keyframe_path,
        )
        if progress_callback is not None:
            try:
                progress_callback({
                    "completed_scenes": idx + 1,
                    "total_scenes": len(shots),
                    "current_scene_id": shot.scene_id,
                    "status": "rendering",
                    "scene_engine": {
                        "scene_id": shot.scene_id,
                        "actual_engine": str(clip_info.get("engine_used") or routing.selected_provider),
                        "model_id": str(clip_info.get("model_id") or routing.selected_model),
                        "requested_provider": routing.selected_provider,
                        "fallback_history": clip_info.get("fallback_history", []),
                        "status": "rendered" if clip_info.get("ok") else "failed",
                    },
                })
            except Exception as exc:
                d_store.log_agent_event(project_id=project_id, job_id=job_id, agent="Telemetry", state="TELEMETRY_WARNING", summary=f"Live render progress callback failed: {exc}")

    d_store.upsert_run(job_id=job_id, project_id=project_id, state="FINAL_RENDER", active_agent="Film Editor")
    concat_txt = work_dir / "video_concat.txt"
    concat_txt.write_text("".join(f"file '{p.resolve().as_posix()}'\n" for p in scene_mp4s), encoding="utf-8")
    visual_track_mp4 = work_dir / "video_track.mp4"
    subprocess.run(
        [ffmpeg_cmd, "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(visual_track_mp4)],
        capture_output=True, check=True, timeout=90,
    )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    suffix = "_draft.mp4" if draft_mode else ".mp4"
    out_mp4 = OUTPUT_DIR / f"nexus_{job_id}{suffix}"
    ap_store = get_autopilot_store()
    ambient = ensure_licensed_sfx(ap_store, "ambient_fade")
    ass_esc = str(ass_path.resolve()).replace("\\", "/").replace(":", "\\:")
    total_d = timeline.total_duration_sec

    v_filter = f"[0:v]fps=30,setsar=1,subtitles='{ass_esc}'[vout]" if subs_enabled else "[0:v]fps=30,setsar=1[vout]"
    if music_enabled:
        a_filter = (
            f"[1:a]atrim=0:{total_d:.3f},asetpts=PTS-STARTPTS,volume=1.0[voice];"
            f"[2:a]aloop=loop=-1:size=44100,atrim=0:{total_d:.3f},asetpts=PTS-STARTPTS,volume=0.06[bgm];"
            f"[voice][bgm]amix=inputs=2:duration=first:normalize=0[aout]"
        )
        cmd = [
            ffmpeg_cmd, "-y", "-i", str(visual_track_mp4), "-i", audio_spec.narration_wav_path, "-i", ambient["local_path"],
            "-filter_complex", f"{v_filter};{a_filter}", "-map", "[vout]", "-map", "[aout]", "-t", f"{total_d:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
            *build_ffmpeg_seo_metadata_args(generate_platform_metadata(plan).get("youtube")), str(out_mp4),
        ]
    else:
        cmd = [
            ffmpeg_cmd, "-y", "-i", str(visual_track_mp4), "-i", audio_spec.narration_wav_path,
            "-filter_complex", f"{v_filter};[1:a]atrim=0:{total_d:.3f},asetpts=PTS-STARTPTS,volume=1.0[aout]",
            "-map", "[vout]", "-map", "[aout]", "-t", f"{total_d:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
            *build_ffmpeg_seo_metadata_args(generate_platform_metadata(plan).get("youtube")), str(out_mp4),
        ]
    subprocess.run(cmd, capture_output=True, check=True, timeout=180)

    d_store.upsert_run(job_id=job_id, project_id=project_id, state="EXPORT_QA", active_agent="Quality Director")
    qc = run_full_quality_control(
        mp4_path=out_mp4,
        timeline=timeline,
        intent=intent,
        shots=shots,
        bible=bible,
        clip_records=clip_records,
        audio_spec=audio_spec,
    )

    revision_route = None
    if not qc.passed:
        ftype = "audio_sync" if not qc.audio_sync_passed else ("story_failure" if not qc.concept_truth_passed else ("character_inconsistency" if not qc.character_continuity_passed else "export_failure"))
        revision_route = resolve_revision_plan(ftype, reason="; ".join(qc.failures))
        d_store.upsert_run(job_id=job_id, project_id=project_id, state="REVISION_REQUIRED", active_agent="Quality Director", error_detail="; ".join(qc.failures))
        d_store.log_agent_event(project_id=project_id, job_id=job_id, agent="Quality Director", state="REVISION_REQUIRED", summary="; ".join(qc.failures), evidence=revision_route)
    else:
        d_store.upsert_run(job_id=job_id, project_id=project_id, state="COMPLETED", active_agent="Executive Producer")
        d_store.log_agent_event(project_id=project_id, job_id=job_id, agent="Quality Director", state="EXPORT_QA", summary=f"Passed all QC gates (AV delta={qc.duration_delta_sec}s, continuity={qc.character_continuity_score}).")
        if scope == "full_video" and not draft_mode:
            from src.animation_studio.script_tracker import SCRIPT_DB_PATH, record_script

            tracker_path = script_db_path or SCRIPT_DB_PATH
            record_script(
                project_id,
                ",".join(sorted({str(row.get("actual_engine") or "model_router") for row in model_history})),
                str(plan.get("topic") or intent.clean_topic),
                [shot.narration for shot in shots],
                db_path=tracker_path,
            )

    platform = "youtube_shorts" if aspect_ratio == "9:16" else "youtube"
    audience = analyze_audience_appeal(
        intent=intent,
        shots=shots,
        platform=platform,
        character_continuity_score=qc.character_continuity_score,
        audio_sync_passed=qc.audio_sync_passed,
        duration_delta_sec=qc.duration_delta_sec,
    )

    updated_scenes = []
    for idx, s in enumerate(shots):
        orig = dict(plan.get("scenes", [])[idx]) if idx < len(plan.get("scenes", [])) else {}
        vt = timeline.video_track[idx]
        seg = audio_spec.segments[idx] if idx < len(audio_spec.segments) else None
        updated_scenes.append({
            **orig,
            "scene_index": s.scene_index,
            "scene_id": s.scene_id,
            "start_sec": vt.start_sec,
            "duration_sec": vt.duration_sec,
            "narration": s.narration,
            "caption_text": s.narration,
            "audio_start": seg.audio_start if seg else vt.start_sec,
            "audio_end": seg.audio_end if seg else vt.end_sec,
            "aligned_words": [w.model_dump() for w in seg.words] if seg else [],
            "engine_used": clip_records[idx].get("engine_used"),
            "clip_path": clip_records[idx].get("clip_path"),
        })

    shutil.rmtree(work_dir, ignore_errors=True)
    return {
        "ok": qc.passed,
        "draft": draft_mode,
        "file_path": str(out_mp4),
        "duration_seconds": timeline.total_duration_sec,
        "width": width,
        "height": height,
        "asset_ids": [ambient["asset_id"]],
        "master_timeline": timeline.model_dump(),
        "audio_timeline": audio_spec.model_dump(),
        "quality_control": qc.model_dump(),
        "audience_analysis": audience.model_dump(),
        "model_history": model_history,
        "revision_route": revision_route,
        "agent_events": d_store.list_agent_events(project_id),
        "scenes": updated_scenes,
    }
