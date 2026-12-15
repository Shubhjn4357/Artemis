"""FastAPI Routes for the Chat-to-Video Studio (Projects, Chat, Previews, Revisions, Voices, Styles, Exports)."""

from __future__ import annotations

import asyncio
import os
import random
import tempfile
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Header, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from src.reference_engine.reference_profile import build_and_save_reference_profile
from src.reference_engine.template_generator import generate_reusable_template
from src.video_studio.generation_and_export import (
    build_preview_storyboard,
    execute_project_version_render,
    run_independent_export,
)
from src.video_studio.intent_and_config import (
    STYLE_TEMPLATES,
    get_model_capability_registry,
    parse_chat_intent,
    recommend_styles_for_prompt,
)
from src.video_studio.registries import CAPTION_STYLES, VOICE_REGISTRY
from src.video_studio.schemas import AttachmentRef, RevisionScope, VideoProductionConfig
from src.video_studio.store import get_video_studio_store

studio_router = APIRouter(prefix="/api", tags=["video-studio"])


def _actor_id(x_user_id: Optional[str]) -> str:
    return (x_user_id or "local_creator").strip() or "local_creator"


class CreateProjectRequest(BaseModel):
    prompt: str
    title: Optional[str] = None
    config: Optional[VideoProductionConfig] = None


class ChatMessageRequest(BaseModel):
    content: str
    attachments: List[AttachmentRef] = []


class UpdateSettingsRequest(BaseModel):
    config: VideoProductionConfig
    preview_plan: Optional[Dict[str, Any]] = None


class GenerateRequest(BaseModel):
    revision_note: str = "Approved plan generation"
    story_plan: Optional[Dict[str, Any]] = None


class RevisionRequest(BaseModel):
    instruction: str
    scope: Optional[RevisionScope] = None
    scene_num: Optional[int] = None


class ExportRequest(BaseModel):
    version_id: str
    format: str = "mp4"
    resolution: str = "1080p"
    fps: int = 30


@studio_router.post("/video-projects")
async def create_video_project(req: CreateProjectRequest, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    uid = _actor_id(x_user_id)
    base_cfg = req.config or VideoProductionConfig()
    rec_styles = recommend_styles_for_prompt(req.prompt)
    if req.config is None:
        parsed_cfg, _, summary, _ = parse_chat_intent(req.prompt, base_cfg, is_revision=False)
        parsed_cfg.visual_style.template_id = rec_styles[0]
    else:
        parsed_cfg = base_cfg.model_copy(deep=True)
        summary = f"{parsed_cfg.aspect_ratio}, {int(parsed_cfg.duration.seconds or 30)}s, {parsed_cfg.visual_style.template_id}"

    proj = store.create_project(req.prompt, parsed_cfg, user_id=uid, title=req.title)
    store.add_message(proj.id, "user", req.prompt)
    preview = await asyncio.to_thread(build_preview_storyboard, proj, 0, True)
    proj = store.update_project(proj.id, status="preview_ready", preview_plan=preview) or proj
    store.add_message(
        proj.id,
        "assistant",
        f"Prepared your production plan ({summary}). Style: {parsed_cfg.visual_style.template_id}, Voice: {parsed_cfg.voice.voice_id}. Review the script and storyboard below, or ask for edits before generating.",
    )
    return {
        "ok": True,
        "project": proj.model_dump(),
        "messages": [m.model_dump() for m in store.list_messages(proj.id)],
        "recommended_styles": rec_styles,
    }


@studio_router.get("/video-projects")
async def list_video_projects(x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    projs = store.list_projects(user_id=_actor_id(x_user_id))
    return {"ok": True, "projects": [p.model_dump() for p in projs]}


@studio_router.get("/video-projects/{project_id}")
async def get_video_project(project_id: str, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")
    return {
        "ok": True,
        "project": proj.model_dump(),
        "messages": [m.model_dump() for m in store.list_messages(project_id)],
        "versions": [v.model_dump() for v in store.list_versions(project_id)],
    }


@studio_router.delete("/video-projects/{project_id}")
async def delete_video_project(project_id: str, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    ok = store.delete_project(project_id, user_id=_actor_id(x_user_id))
    if not ok:
        raise HTTPException(status_code=404, detail="Video project not found")
    return {"ok": True, "deleted": project_id}


@studio_router.post("/video-projects/{project_id}/messages")
async def post_project_message(
    project_id: str,
    req: ChatMessageRequest,
    background_tasks: BackgroundTasks,
    x_user_id: Optional[str] = Header(default=None),
):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")

    is_rev = bool(proj.active_version_id)
    new_cfg, scope, summary, scene_num = parse_chat_intent(req.content, proj.config, is_revision=is_rev)
    store.add_message(project_id, "user", req.content, attachments=req.attachments, revision_scope=scope if is_rev else None)
    all_refs = [*proj.references, *req.attachments]

    if is_rev and proj.active_version_id and scope != "export_only":
        active_ver = store.get_version(proj.active_version_id)
        base_plan = dict(active_ver.story_plan) if active_ver else dict(proj.preview_plan)
        ver = store.create_version(project_id, new_cfg, base_plan, revision_note=req.content[:90], revision_scope=scope)
        store.update_project(project_id, config=new_cfg, references=all_refs, status="generating")
        background_tasks.add_task(execute_project_version_render, store, project_id, ver.id, scope, req.content, scene_num)
        reply = f"Creating Version {ver.version_number} ({scope.replace('_', ' ')}: {summary}). Previous versions remain saved."
        store.add_message(project_id, "assistant", reply, revision_scope=scope)
        return {"ok": True, "project": store.get_project(project_id).model_dump(), "version": ver.model_dump(), "messages": [m.model_dump() for m in store.list_messages(project_id)]}

    updated = store.update_project(project_id, config=new_cfg, references=all_refs) or proj
    preview = await asyncio.to_thread(build_preview_storyboard, updated, 0, True)
    updated = store.update_project(project_id, status="preview_ready", preview_plan=preview) or updated
    reply = f"Updated production configuration ({summary}) and refreshed the storyboard preview."
    store.add_message(project_id, "assistant", reply)
    return {"ok": True, "project": updated.model_dump(), "messages": [m.model_dump() for m in store.list_messages(project_id)]}


@studio_router.patch("/video-projects/{project_id}/settings")
async def patch_project_settings(project_id: str, req: UpdateSettingsRequest, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")
    reference_profile_id = req.config.visual_style.reference_profile_id
    if reference_profile_id and not any(ref.reference_profile_id == reference_profile_id for ref in proj.references):
        raise HTTPException(status_code=400, detail="Selected style reference must be attached to this project.")
    dur_changed = req.config.duration.model_dump() != proj.config.duration.model_dump()
    style_changed = req.config.visual_style.template_id != proj.config.visual_style.template_id
    reference_style_changed = req.config.visual_style.reference_profile_id != proj.config.visual_style.reference_profile_id
    lang_changed = req.config.voice.language != proj.config.voice.language
    updated = store.update_project(project_id, config=req.config, preview_plan=req.preview_plan) or proj
    if req.preview_plan is None:
        if not proj.preview_plan or dur_changed or style_changed or reference_style_changed or lang_changed:
            preview = await asyncio.to_thread(build_preview_storyboard, updated, 0, True)
        else:
            preview = dict(proj.preview_plan)
            preview["aspect_ratio"] = req.config.aspect_ratio
            preview["voice_id"] = req.config.voice.voice_id
            preview["caption_style_id"] = req.config.subtitles.caption_style_id
        updated = store.update_project(project_id, preview_plan=preview, status="preview_ready") or updated
    return {"ok": True, "project": updated.model_dump()}


@studio_router.post("/video-projects/{project_id}/preview")
async def regenerate_project_preview(project_id: str, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")
    preview = await asyncio.to_thread(build_preview_storyboard, proj, random.randint(1, 999), True)
    updated = store.update_project(project_id, status="preview_ready", preview_plan=preview) or proj
    return {"ok": True, "project": updated.model_dump()}


@studio_router.post("/video-projects/{project_id}/references")
async def upload_project_reference(
    project_id: str,
    url: Optional[str] = Form(default=None),
    apply_mode: str = Form(default="full_profile"),
    file: Optional[UploadFile] = File(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")

    if file:
        suffix = Path(file.filename or "ref.bin").suffix
        ref_dir = Path("/data/studio_refs") if Path("/data").is_dir() else Path(tempfile.gettempdir()) / "studio_refs"
        ref_dir.mkdir(parents=True, exist_ok=True)
        dest = ref_dir / f"ref_{uuid.uuid4().hex[:8]}{suffix}"
        dest.write_bytes(await file.read())
        prof = build_and_save_reference_profile(str(dest), authorized_local_file=True)
        kind = "video" if suffix.lower() in (".mp4", ".mov", ".webm") else ("audio" if suffix.lower() in (".wav", ".mp3") else "image")
        att = AttachmentRef(id=f"att-{uuid.uuid4().hex[:8]}", kind=kind, name=file.filename or dest.name, local_path=str(dest), reference_profile_id=prof.profile_id, apply_mode=apply_mode)  # type: ignore[arg-type]
    elif url:
        prof = build_and_save_reference_profile(url)
        att = AttachmentRef(id=f"att-{uuid.uuid4().hex[:8]}", kind="url", name=prof.source_label[:64], source_url=url, reference_profile_id=prof.profile_id, apply_mode=apply_mode)  # type: ignore[arg-type]
    else:
        raise HTTPException(status_code=400, detail="Provide a reference file or URL")

    apply_visual_style = apply_mode in {"full_profile", "visual_only"}
    updated_config = proj.config.model_copy(deep=True)
    reusable_template = generate_reusable_template(prof)
    att.reference_style_direction = reusable_template.get("style_direction")
    att.reference_style_confidence = (reusable_template.get("style_bible") or {}).get("confidence", "limited")
    if apply_visual_style:
        updated_config.visual_style.reference_profile_id = prof.profile_id
    updated = store.update_project(
        project_id,
        config=updated_config,
        references=[*proj.references, att],
    ) or proj
    if apply_visual_style:
        preview = await asyncio.to_thread(build_preview_storyboard, updated, 0, True)
        updated = store.update_project(project_id, status="preview_ready", preview_plan=preview) or updated
    store.add_message(project_id, "system", f"Analyzed reference '{att.name}' ({apply_mode}).", attachments=[att])
    return {"ok": True, "attachment": att.model_dump(), "profile": prof.model_dump(), "reusable_style": reusable_template, "project": updated.model_dump()}


@studio_router.post("/video-projects/{project_id}/generate")
async def approve_and_generate(
    project_id: str,
    req: GenerateRequest,
    background_tasks: BackgroundTasks,
    x_user_id: Optional[str] = Header(default=None),
):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")
    if not req.story_plan:
        raise HTTPException(status_code=409, detail="Storyboard approval is required. Review the preview, then submit the approved story_plan.")
    plan = req.story_plan
    ver = store.create_version(project_id, proj.config, plan, revision_note=req.revision_note, revision_scope="full_video")
    store.update_project(project_id, status="generating", preview_plan=plan)
    background_tasks.add_task(execute_project_version_render, store, project_id, ver.id, "full_video", req.revision_note, None)
    return {"ok": True, "version": ver.model_dump(), "job_id": ver.job_id}


@studio_router.post("/video-projects/{project_id}/draft")
async def generate_draft_checkpoint(
    project_id: str,
    req: GenerateRequest,
    background_tasks: BackgroundTasks,
    x_user_id: Optional[str] = Header(default=None),
):
    """Generates a fast 480p Draft video checkpoint for visual & audio inspection before final high-res render."""
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")
    if not req.story_plan:
        raise HTTPException(status_code=409, detail="Storyboard approval is required before creating a draft. Submit the reviewed story_plan.")
    plan = req.story_plan
    ver = store.create_version(project_id, proj.config, plan, revision_note="480p Draft checkpoint", revision_scope="full_video")
    store.update_project(project_id, status="generating", preview_plan=plan)
    background_tasks.add_task(execute_project_version_render, store, project_id, ver.id, "full_video", "Draft generation", None, True)
    return {"ok": True, "draft": True, "version": ver.model_dump(), "job_id": ver.job_id}


@studio_router.get("/video-projects/{project_id}/versions/{version_id}/stream")
async def stream_project_version(
    project_id: str,
    version_id: str,
    x_user_id: Optional[str] = Header(default=None),
):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    ver = store.get_version(version_id)
    if not proj or not ver or ver.project_id != project_id:
        raise HTTPException(status_code=404, detail="Version not found")
    if ver.asset_deleted or not ver.artifact_path or not Path(ver.artifact_path).exists():
        raise HTTPException(
            status_code=410,
            detail=ver.asset_deleted_reason or "This video was deleted after the 48-hour storage cleanup policy. Use Regenerate to rebuild it from your saved script.",
        )
    return FileResponse(path=str(ver.artifact_path), media_type="video/mp4")


@studio_router.post("/video-projects/{project_id}/versions/{version_id}/restore")
async def restore_project_version(project_id: str, version_id: str, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    ver = store.get_version(version_id)
    if not proj or not ver or ver.project_id != project_id:
        raise HTTPException(status_code=404, detail="Version not found")
    updated = store.update_project(project_id, active_version_id=ver.id, config=ver.config, preview_plan=ver.story_plan, status="completed" if ver.status == "completed" else proj.status)
    return {"ok": True, "project": updated.model_dump(), "restored_version": ver.model_dump()}


@studio_router.post("/video-projects/{project_id}/exports")
async def start_project_export(
    project_id: str,
    req: ExportRequest,
    background_tasks: BackgroundTasks,
    x_user_id: Optional[str] = Header(default=None),
):
    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    ver = store.get_version(req.version_id)
    if not proj or not ver or ver.project_id != project_id:
        raise HTTPException(status_code=404, detail="Project or version not found")
    exp = store.create_export_job(project_id, req.version_id, req.format, req.resolution, req.fps)
    background_tasks.add_task(run_independent_export, store, exp.id)
    return {"ok": True, "export_job": exp.model_dump()}


@studio_router.get("/export-jobs/{export_id}")
async def get_export_status(export_id: str, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    exp = store.get_export_job(export_id)
    if not exp or not store.get_project(exp.project_id, user_id=_actor_id(x_user_id)):
        raise HTTPException(status_code=404, detail="Export job not found")
    return {"ok": True, "export_job": exp.model_dump()}


@studio_router.get("/export-jobs/{export_id}/download")
async def download_exported_file(export_id: str, x_user_id: Optional[str] = Header(default=None)):
    store = get_video_studio_store()
    exp = store.get_export_job(export_id)
    if not exp or not store.get_project(exp.project_id, user_id=_actor_id(x_user_id)):
        raise HTTPException(status_code=404, detail="Export job not found")
    if exp.asset_deleted or not exp.output_path or not Path(exp.output_path).exists():
        raise HTTPException(
            status_code=410,
            detail="Exported file expired and was automatically deleted after 48 hours for storage cleanup.",
        )
    p = Path(exp.output_path)
    return FileResponse(path=str(p), filename=p.name, media_type="application/octet-stream")


@studio_router.get("/voices/registry")
async def list_voices_registry():
    return {"ok": True, "voices": VOICE_REGISTRY, "capabilities": get_model_capability_registry()}


@studio_router.get("/styles/registry")
async def list_styles_registry():
    return {"ok": True, "styles": STYLE_TEMPLATES, "capabilities": get_model_capability_registry()}


@studio_router.get("/video-models")
async def list_video_models():
    import asyncio
    from src.video_engine.model_router import get_full_capability_matrix
    from src.video_studio.remote_video_spaces import VIDEO_MODEL_OPTIONS

    caps = await asyncio.to_thread(get_full_capability_matrix)
    return {"ok": True, "models": VIDEO_MODEL_OPTIONS, "capabilities": caps}


@studio_router.post("/video-projects/{project_id}/save-autopilot-profile")
async def save_project_as_autopilot_profile(project_id: str, x_user_id: Optional[str] = Header(default=None)):
    """Exports project production preferences to Autopilot without changing auto_publish permissions."""
    from src.autopilot.store import get_autopilot_store

    store = get_video_studio_store()
    proj = store.get_project(project_id, user_id=_actor_id(x_user_id))
    if not proj:
        raise HTTPException(status_code=404, detail="Video project not found")

    ap = get_autopilot_store()
    updated_cfg = ap.update_config({
        "video_format": proj.config.aspect_ratio,
        "languages": [proj.config.voice.language],
    })
    return {"ok": True, "autopilot_config": updated_cfg}


@studio_router.get("/captions/registry")
async def list_captions_registry():
    return {"ok": True, "captions": CAPTION_STYLES}


@studio_router.get("/lumreels/templates")
async def list_lumreels_templates_route(q: str = "", category: str = ""):
    from src.video_studio.lumreels_catalog import list_lumreels_templates
    items = list_lumreels_templates(q=q, category=category)
    return {"ok": True, "count": len(items), "templates": items}


@studio_router.get("/lumreels/templates/{template_id}")
async def get_lumreels_template_route(template_id: str):
    from src.video_studio.lumreels_catalog import get_lumreels_guidance, list_lumreels_templates
    items = [item for item in list_lumreels_templates() if item.get("id") == template_id]
    if not items:
        raise HTTPException(status_code=404, detail="LumReels template not found")
    return {"ok": True, "template": items[0], "guidance": get_lumreels_guidance(template_id)}


@studio_router.post("/lumreels/rewrite")
async def rewrite_lumreels_script_route(payload: Dict[str, Any]):
    from src.universal_studio.lumreels import rewrite_script_for_template
    script_text = str(payload.get("script") or "").strip()
    template_id = str(payload.get("template_id") or "009").strip()
    if not script_text:
        raise HTTPException(status_code=400, detail="script is required")
    return {"ok": True, **rewrite_script_for_template(script_text, template_id)}


@studio_router.post("/lumreels/swap-audio")
async def swap_lumreels_audio_route(payload: Dict[str, Any]):
    from pathlib import Path
    from src.video_engine.lumreels_audio import swap_video_audio
    video = Path(str(payload.get("video_path") or ""))
    out = Path(str(payload.get("output_path") or str(video.with_name(f"{video.stem}_remux.mp4"))))
    voice = Path(str(payload["voice_path"])) if payload.get("voice_path") else None
    music = Path(str(payload["music_path"])) if payload.get("music_path") else None
    return swap_video_audio(video, out, voice_path=voice, music_path=music)


@studio_router.get("/lumreels/edit-styles")
async def list_lumreels_edit_styles_route():
    from src.viral.lumreels_edit import get_edit_runtime_status, list_edit_styles
    return {"ok": True, "status": get_edit_runtime_status(), "edit_styles": list_edit_styles()}
