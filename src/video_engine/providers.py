"""Model-Agnostic Video Generation Provider Interfaces, Capability Registry & Provider Adapters."""

from __future__ import annotations

import logging
import os
import uuid
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

import requests
from pydantic import BaseModel, Field

from src.config import get_ffmpeg_paths
from src.video_engine.scene_composer import render_character_shot_mp4
from src.video_engine.schemas import CharacterBible, StructuredShotPlan
from src.video_studio.wan_animator import (
    build_wan22_negative_prompt,
    enforce_4n_plus_1_frames,
    is_comfyui_available,
    queue_comfyui_wan22_i2v,
)

logger = logging.getLogger("artemis.providers")

FailureCategory = Literal[
    "auth",
    "quota",
    "timeout",
    "invalid_request",
    "unsupported",
    "moderation",
    "infrastructure",
    "quality",
]


class ModelCapabilities(BaseModel):
    model_id: str
    provider: str
    display_name: str
    text_to_video: bool = False
    image_to_video: bool = False
    first_frame_conditioning: bool = False
    first_last_frame_conditioning: bool = False
    image_references: bool = False
    video_references: bool = False
    audio_references: bool = False
    character_element_references: bool = False
    multi_shot_support: bool = False
    native_audio_generation: bool = False
    video_extension: bool = False
    video_editing: bool = False
    resolution_options: List[str] = Field(default_factory=list)
    aspect_ratios: List[str] = Field(default_factory=lambda: ["16:9", "9:16", "1:1"])
    min_duration_sec: float = 2.0
    max_duration_sec: float = 5.0
    draft_mode: bool = False
    seed_support: bool = True
    camera_control: bool = False
    keyframe_control: bool = False
    api_available: bool = False
    availability_reason: str = ""
    regional_restrictions: str = "Verify provider terms"
    cost_per_5s_usd: float = 0.0
    known_limitations: List[str] = Field(default_factory=list)
    last_verified_date: str = "2026-12-09"


class VideoGenerationRequest(BaseModel):
    shot_id: str
    prompt: str
    negative_prompt: str = ""
    aspect_ratio: str = "16:9"
    resolution: str = "1280x720"
    duration_sec: float = 5.0
    seed: int = 42
    draft_mode: bool = False
    first_frame_path: Optional[str] = None
    last_frame_path: Optional[str] = None
    reference_image_paths: List[str] = Field(default_factory=list)
    out_path: str


class ValidationResult(BaseModel):
    valid: bool
    warnings: List[str] = Field(default_factory=list)
    errors: List[str] = Field(default_factory=list)


class GenerationEstimate(BaseModel):
    estimated_cost_usd: float
    estimated_latency_sec: float
    draft_supported: bool = False


class GenerationJob(BaseModel):
    job_id: str
    provider_id: str
    model_id: str
    status: Literal["queued", "running", "completed", "failed", "cancelled"] = "completed"
    output_path: Optional[str] = None
    draft: bool = False
    error: Optional[str] = None
    failure_category: Optional[FailureCategory] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class GenerationStatus(BaseModel):
    job_id: str
    status: Literal["queued", "running", "completed", "failed", "cancelled"]
    progress: float = 1.0
    output_path: Optional[str] = None
    error: Optional[str] = None


def classify_provider_error(exc_or_msg: Any) -> FailureCategory:
    low = str(exc_or_msg or "").lower()
    if any(k in low for k in ("401", "403", "api_key", "unauthorized", "credential", "token")):
        return "auth"
    if any(k in low for k in ("429", "quota", "rate limit", "credit", "insufficient")):
        return "quota"
    if any(k in low for k in ("timeout", "timed out", "read timed out")):
        return "timeout"
    if any(k in low for k in ("moderation", "safety", "policy", "blocked")):
        return "moderation"
    if any(k in low for k in ("unsupported", "not implemented", "not cached")):
        return "unsupported"
    if any(k in low for k in ("400", "invalid", "validation")):
        return "invalid_request"
    if any(k in low for k in ("continuity", "black frame", "quality")):
        return "quality"
    return "infrastructure"


class BaseVideoProvider(ABC):
    id: str = "base"

    @abstractmethod
    def get_capabilities(self) -> ModelCapabilities:
        raise NotImplementedError

    def validate_request(self, request: VideoGenerationRequest) -> ValidationResult:
        caps = self.get_capabilities()
        errs: List[str] = []
        warns: List[str] = []
        if not caps.api_available:
            errs.append(caps.availability_reason or f"Provider '{self.id}' unavailable on current runtime")
        if request.duration_sec > caps.max_duration_sec:
            warns.append(f"Requested {request.duration_sec}s exceeds single-shot cap {caps.max_duration_sec}s; will clamp/chunk.")
        if request.first_frame_path and not caps.image_to_video:
            warns.append(f"Provider '{self.id}' does not accept I2V image conditioning; prompt-only fallback.")
        return ValidationResult(valid=len(errs) == 0, warnings=warns, errors=errs)

    def estimate_cost(self, request: VideoGenerationRequest) -> GenerationEstimate:
        caps = self.get_capabilities()
        units = max(1.0, request.duration_sec / 5.0)
        disc = 0.35 if (request.draft_mode and caps.draft_mode) else 1.0
        return GenerationEstimate(
            estimated_cost_usd=round(caps.cost_per_5s_usd * units * disc, 4),
            estimated_latency_sec=round((8.0 if request.draft_mode else 28.0) * units, 1),
            draft_supported=caps.draft_mode,
        )

    @abstractmethod
    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        raise NotImplementedError

    def get_status(self, job_id: str) -> GenerationStatus:
        return GenerationStatus(job_id=job_id, status="completed", progress=1.0)


class Seedance25Provider(BaseVideoProvider):
    id = "seedance_2_5"

    def get_capabilities(self) -> ModelCapabilities:
        api_key = (os.getenv("ARK_API_KEY") or os.getenv("SEEDANCE_API_KEY") or "").strip()
        return ModelCapabilities(
            model_id="seedance-2.5",
            provider="byteplus_ark",
            display_name="Seedance 2.5 (BytePlus)",
            text_to_video=True,
            image_to_video=True,
            first_frame_conditioning=True,
            first_last_frame_conditioning=True,
            image_references=True,
            video_references=True,
            audio_references=True,
            character_element_references=True,
            multi_shot_support=True,
            native_audio_generation=True,
            video_extension=True,
            video_editing=True,
            resolution_options=["480p (draft)", "720p", "1080p", "4K"],
            max_duration_sec=30.0,
            draft_mode=True,
            camera_control=True,
            keyframe_control=True,
            api_available=bool(api_key),
            availability_reason="" if api_key else "Set ARK_API_KEY / SEEDANCE_API_KEY to enable BytePlus Seedance 2.5",
            cost_per_5s_usd=0.18,
            known_limitations=["Requires BytePlus ModelArk account credentials & regional endpoint access"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        api_key = (os.getenv("ARK_API_KEY") or os.getenv("SEEDANCE_API_KEY") or "").strip()
        if not api_key:
            return GenerationJob(
                job_id=f"sd-{uuid.uuid4().hex[:8]}",
                provider_id=self.id,
                model_id="seedance-2.5",
                status="failed",
                error="Missing ARK_API_KEY / SEEDANCE_API_KEY",
                failure_category="auth",
            )
        endpoint = os.getenv("SEEDANCE_API_BASE", "https://ark.ap-southeast.bytepluses.com/api/v3").rstrip("/")
        model_name = os.getenv("SEEDANCE_MODEL_ID", "seedance-2-5-260128")
        try:
            content: List[Dict[str, Any]] = [{"type": "text", "text": request.prompt}]
            if request.first_frame_path and Path(request.first_frame_path).exists():
                import base64
                b64 = base64.b64encode(Path(request.first_frame_path).read_bytes()).decode("ascii")
                content.append({"type": "image_url", "image_url": {"url": f"data:image/png;base64,{b64}"}, "role": "first_frame"})
            resp = requests.post(
                f"{endpoint}/contents/generations/tasks",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model_name,
                    "content": content,
                    "draft": bool(request.draft_mode),
                    "resolution": "480p" if request.draft_mode else "720p",
                    "ratio": request.aspect_ratio,
                    "duration": int(max(4, min(30, round(request.duration_sec)))),
                    "seed": request.seed,
                },
                timeout=30,
            )
            if resp.status_code >= 400:
                return GenerationJob(
                    job_id=f"sd-{uuid.uuid4().hex[:8]}",
                    provider_id=self.id,
                    model_id=model_name,
                    status="failed",
                    error=f"Seedance HTTP {resp.status_code}: {resp.text[:160]}",
                    failure_category=classify_provider_error(f"{resp.status_code} {resp.text}"),
                )
            data = resp.json()
            task_id = str(data.get("id") or data.get("task_id") or f"sd-{uuid.uuid4().hex[:8]}")
            return GenerationJob(
                job_id=task_id,
                provider_id=self.id,
                model_id=model_name,
                status="queued",
                draft=request.draft_mode,
                metadata={"raw_task": data},
            )
        except Exception as exc:
            return GenerationJob(
                job_id=f"sd-{uuid.uuid4().hex[:8]}",
                provider_id=self.id,
                model_id=model_name,
                status="failed",
                error=str(exc),
                failure_category=classify_provider_error(exc),
            )


class MiniMaxHailuoProvider(BaseVideoProvider):
    def __init__(self, variant: str = "minimax_h3"):
        self.id = variant

    def get_capabilities(self) -> ModelCapabilities:
        is_fast = self.id == "pi_h3"
        has_api = bool((os.getenv("MINIMAX_API_KEY") or "").strip())
        # ZeroGPU community Spaces can still respond unauthenticated within free-tier daily quota
        space_name = "Lakonik/pi-H3" if is_fast else "multimodalart/minimax-h3"
        return ModelCapabilities(
            model_id=space_name,
            provider="minimax_hailuo_space",
            display_name="pi-H3 Fast (2-4 Steps)" if is_fast else "MiniMax H3 (Best Quality + Audio)",
            text_to_video=True,
            image_to_video=not is_fast,
            first_frame_conditioning=not is_fast,
            first_last_frame_conditioning=False,
            image_references=not is_fast,
            native_audio_generation=(not is_fast) or has_api,
            resolution_options=["544x960", "960x544", "544x544"],
            max_duration_sec=6.0,
            draft_mode=is_fast,
            api_available=True,
            availability_reason="HF ZeroGPU Space (subject to free-tier GPU queue/quota)" if not has_api else "Official MiniMax API",
            cost_per_5s_usd=0.0 if not has_api else 0.14,
            known_limitations=["HF ZeroGPU H3 allows ~1-2 clips/day on free quota", "Short clip duration <=6s per generation"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        from src.video_studio.remote_video_spaces import call_hf_video_space

        res = call_hf_video_space(
            self.id,
            prompt=request.prompt,
            aspect_ratio=request.aspect_ratio,
            duration_sec=min(5.0, request.duration_sec),
            negative_prompt=request.negative_prompt,
            seed=request.seed,
            out_path=Path(request.out_path),
            image_path=Path(request.first_frame_path) if request.first_frame_path else None,
        )
        if res.get("ok") and Path(request.out_path).exists():
            return GenerationJob(
                job_id=f"mm-{uuid.uuid4().hex[:8]}",
                provider_id=self.id,
                model_id=str(res.get("engine_id") or self.id),
                status="completed",
                output_path=request.out_path,
                metadata={"host": res.get("host"), "conditioned": res.get("conditioned", False)},
            )
        err = str(res.get("error") or "MiniMax Space generation failed")
        return GenerationJob(
            job_id=f"mm-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id=self.id,
            status="failed",
            error=err,
            failure_category=classify_provider_error(err),
        )


class Kling40Provider(BaseVideoProvider):
    id = "kling_4_0"

    def get_capabilities(self) -> ModelCapabilities:
        has_key = bool((os.getenv("KLING_ACCESS_KEY") or "").strip() and (os.getenv("KLING_SECRET_KEY") or "").strip())
        return ModelCapabilities(
            model_id="kling-v4-omni",
            provider="kling_api",
            display_name="Kling 4.0 / Omni (Optional)",
            text_to_video=True,
            image_to_video=True,
            first_frame_conditioning=True,
            first_last_frame_conditioning=True,
            image_references=True,
            video_references=True,
            audio_references=True,
            character_element_references=True,
            multi_shot_support=True,
            native_audio_generation=True,
            resolution_options=["720p", "1080p"],
            max_duration_sec=30.0,
            camera_control=True,
            keyframe_control=True,
            api_available=has_key,
            availability_reason="" if has_key else "Set KLING_ACCESS_KEY and KLING_SECRET_KEY to enable Kling 4.0 Omni",
            cost_per_5s_usd=0.22,
            known_limitations=["Requires paid Kling developer API keys"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        return GenerationJob(
            job_id=f"kl-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id="kling-v4-omni",
            status="failed",
            error="Kling API credentials not configured (KLING_ACCESS_KEY / KLING_SECRET_KEY).",
            failure_category="auth",
        )


class Wan22Provider(BaseVideoProvider):
    id = "wan_2_2"

    def get_capabilities(self) -> ModelCapabilities:
        from src.web_studio.hf_gpu_service import HAS_ZEROGPU
        from utils.hw_accel import fast_cuda_probe

        comfy_url = is_comfyui_available()
        cache_dir = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
        cached22 = (cache_dir / "Wan-AI--Wan2.2-TI2V-5B-Diffusers").exists() or (cache_dir / "hub" / "models--Wan-AI--Wan2.2-TI2V-5B-Diffusers").exists() or (cache_dir / "models--Wan-AI--Wan2.2-TI2V-5B-Diffusers").exists()
        cached21 = (cache_dir / "Wan-AI--Wan2.1-T2V-1.3B-Diffusers").exists() or (cache_dir / "hub" / "models--Wan-AI--Wan2.1-T2V-1.3B-Diffusers").exists() or (cache_dir / "models--Wan-AI--Wan2.1-T2V-1.3B-Diffusers").exists()
        cuda_ok, _ = fast_cuda_probe()
        avail = bool(comfy_url) or ((cuda_ok or HAS_ZEROGPU) and (cached22 or cached21))
        return ModelCapabilities(
            model_id="Wan-AI/Wan2.2-TI2V-5B-Diffusers" if cached22 or not cached21 else "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
            provider="local_wan_or_comfyui",
            display_name="Wan 2.2 I2V / ComfyUI GGUF",
            text_to_video=True,
            image_to_video=bool(comfy_url or cached22),
            first_frame_conditioning=bool(comfy_url or cached22),
            resolution_options=["832x480", "480x832", "1280x720"],
            max_duration_sec=5.0,
            seed_support=True,
            api_available=avail,
            availability_reason="" if avail else "Requires ComfyUI Wan 2.2 GGUF or CUDA GPU with cached HF /data checkpoint",
            cost_per_5s_usd=0.0,
            known_limitations=["Max 81 frames (4n+1) per chunk (~5s at 16fps)", "Identity requires I2V anchor conditioning"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        comfy_url = is_comfyui_available()
        if comfy_url and request.first_frame_path and Path(request.first_frame_path).exists():
            w, h = [int(x) for x in request.resolution.split("x")] if "x" in request.resolution else (832, 480)
            frames = enforce_4n_plus_1_frames(request.duration_sec, fps=16, cap=81)
            res_p = queue_comfyui_wan22_i2v(
                comfy_url=comfy_url,
                anchor_image=Path(request.first_frame_path),
                prompt=request.prompt,
                negative_prompt=request.negative_prompt or build_wan22_negative_prompt("realistic_3d_animation"),
                width=w,
                height=h,
                duration_sec=frames / 16.0,
                seed=request.seed,
                out_path=Path(request.out_path).with_suffix(".webp"),
            )
            if res_p and res_p.exists():
                return GenerationJob(job_id=f"wan-{uuid.uuid4().hex[:8]}", provider_id=self.id, model_id="QuantStack/Wan2.2-I2V-A14B-GGUF", status="completed", output_path=str(res_p))
        return GenerationJob(
            job_id=f"wan-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id="wan_2_2",
            status="failed",
            error="Wan 2.2 ComfyUI / CUDA GPU endpoint unavailable on current host",
            failure_category="unsupported",
        )


class LtxSpaceProvider(BaseVideoProvider):
    def __init__(self, variant: str = "ltx_distilled"):
        self.id = variant

    def get_capabilities(self) -> ModelCapabilities:
        is_25 = self.id == "ltx_25"
        return ModelCapabilities(
            model_id="Lightricks/LTX-2.5" if is_25 else "Lightricks/ltx-video-distilled",
            provider="huggingface_zerogpu",
            display_name="LTX-2.5 (Audio+Video)" if is_25 else "LTX-Video Distilled (<60s)",
            text_to_video=True,
            image_to_video=is_25,
            first_frame_conditioning=is_25,
            native_audio_generation=is_25,
            resolution_options=["1280x720", "768x1344"] if is_25 else ["704x512", "512x704"],
            max_duration_sec=5.0,
            draft_mode=not is_25,
            api_available=True,
            availability_reason="Public HF ZeroGPU Space (shared queue)",
            cost_per_5s_usd=0.0,
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        from src.video_studio.remote_video_spaces import call_hf_video_space

        res = call_hf_video_space(
            self.id,
            prompt=request.prompt,
            aspect_ratio=request.aspect_ratio,
            duration_sec=min(5.0, request.duration_sec),
            negative_prompt=request.negative_prompt,
            seed=request.seed,
            out_path=Path(request.out_path),
            image_path=Path(request.first_frame_path) if request.first_frame_path else None,
        )
        if res.get("ok") and Path(request.out_path).exists():
            return GenerationJob(job_id=f"ltx-{uuid.uuid4().hex[:8]}", provider_id=self.id, model_id=str(res.get("engine_id")), status="completed", output_path=request.out_path)
        err = str(res.get("error") or "LTX Space generation failed")
        return GenerationJob(job_id=f"ltx-{uuid.uuid4().hex[:8]}", provider_id=self.id, model_id=self.id, status="failed", error=err, failure_category=classify_provider_error(err))


class CharacterAnimatorProvider(BaseVideoProvider):
    id = "character_keyframe_animator"

    def get_capabilities(self) -> ModelCapabilities:
        ffmpeg_cmd, _ = get_ffmpeg_paths()
        return ModelCapabilities(
            model_id="artemis/character-keyframe-animator-v2",
            provider="local_deterministic",
            display_name="Character Keyframe Animator (Local Fallback)",
            text_to_video=True,
            image_to_video=True,
            first_frame_conditioning=True,
            character_element_references=True,
            resolution_options=["1280x720", "1920x1080", "1080x1920", "1080x1080"],
            max_duration_sec=60.0,
            draft_mode=True,
            camera_control=True,
            keyframe_control=True,
            api_available=bool(ffmpeg_cmd),
            availability_reason="Always available on CPU / HF Docker",
            cost_per_5s_usd=0.0,
            known_limitations=["Procedural 2D/stylized 3D keyframe animation rather than photorealistic diffusion"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        return GenerationJob(
            job_id=f"char-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id="artemis/character-keyframe-animator-v2",
            status="failed",
            error="Use generate_shot() with Shot & CharacterBible context.",
            failure_category="invalid_request",
        )

    def generate_shot(
        self,
        *,
        shot: StructuredShotPlan,
        bible: CharacterBible,
        out_path: Path,
        width: int,
        height: int,
        voice_wav: Optional[Path] = None,
        audio_start_sec: float = 0.0,
    ) -> GenerationJob:
        rendered = render_character_shot_mp4(
            shot=shot,
            bible=bible,
            out_mp4=out_path,
            width=width,
            height=height,
            fps=16,
            voice_wav=voice_wav,
            audio_start_sec=audio_start_sec,
        )
        return GenerationJob(
            job_id=f"char-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id="artemis/character-keyframe-animator-v2",
            status="completed" if rendered.exists() else "failed",
            output_path=str(rendered),
        )


class Magi2Provider(BaseVideoProvider):
    """Primary Sand-AI Magi-2 (114B/6B MoE) Audio-Video T2V/I2V Provider."""

    id = "magi_2"

    def get_capabilities(self) -> ModelCapabilities:
        from src.web_studio.hf_gpu_service import HAS_ZEROGPU
        from utils.hw_accel import fast_cuda_probe

        cache_dir = Path(os.environ.get("HF_HOME", "/data/hf_cache"))
        cached = (
            (cache_dir / "sand-ai--MAGI-2-preview").exists()
            or (cache_dir / "hub" / "models--sand-ai--MAGI-2-preview").exists()
            or (cache_dir / "models--sand-ai--MAGI-2-preview").exists()
        )
        api_url = (os.getenv("MAGI2_API_URL") or "").strip()
        cuda_ok, _ = fast_cuda_probe()
        avail = bool(api_url) or ((cuda_ok or HAS_ZEROGPU) and cached)
        return ModelCapabilities(
            model_id="sand-ai/MAGI-2-preview",
            provider="sand_ai_magi2",
            display_name="Magi-2 Preview (Primary Audio-Video T2V/I2V)",
            text_to_video=True,
            image_to_video=True,
            first_frame_conditioning=True,
            native_audio_generation=True,
            resolution_options=["1280x720", "1080x1920", "1920x1080", "1080x1080"],
            max_duration_sec=10.0,
            seed_support=True,
            camera_control=True,
            keyframe_control=True,
            api_available=avail,
            availability_reason="" if avail else "Set MAGI2_API_URL or cache sand-ai/MAGI-2-preview on CUDA/ZeroGPU host",
            cost_per_5s_usd=0.0,
            known_limitations=["114B/6B MoE requires >=80GB VRAM, CPU/NVMe offload, or MAGI2_API_URL endpoint"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        from src.web_studio.hf_gpu_service import generate_video_with_wan_or_magi2

        mode = "i2v" if request.first_frame_path else "t2v"
        res = generate_video_with_wan_or_magi2(
            prompt=request.prompt,
            model_id="sand-ai/MAGI-2-preview",
            character_seed=request.seed,
            duration_seconds=request.duration_sec,
            output_path=request.out_path,
            negative_prompt=request.negative_prompt,
        )
        if res.get("ok") and res.get("video_path"):
            return GenerationJob(
                job_id=f"magi2-{mode}-{uuid.uuid4().hex[:8]}",
                provider_id=self.id,
                model_id="sand-ai/MAGI-2-preview",
                status="completed",
                output_path=str(res["video_path"]),
                metadata={"mode": mode, "native_audio": True, "used_gpu_pipeline": bool(res.get("used_gpu_pipeline"))},
            )
        return GenerationJob(
            job_id=f"magi2-{mode}-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id="sand-ai/MAGI-2-preview",
            status="failed",
            error=str(res.get("error") or "Magi-2 runtime unavailable"),
            failure_category="infrastructure",
        )


class RaeaEngineProvider(BaseVideoProvider):
    """RAEA (github.com/shinyobjectz/raea) Rust/Bevy + React/TS deterministic 2D/3D & audio render engine."""

    id = "raea_engine"

    def get_capabilities(self) -> ModelCapabilities:
        import shutil

        raea_bin = shutil.which("raea")
        return ModelCapabilities(
            model_id="shinyobjectz/raea",
            provider="raea_local_bevy",
            display_name="RAEA (2D/3D Deterministic Render Engine)",
            text_to_video=True,
            image_to_video=True,
            first_frame_conditioning=True,
            native_audio_generation=True,
            resolution_options=["1080x1920", "1920x1080", "1080x1080", "1280x720"],
            max_duration_sec=120.0,
            draft_mode=True,
            camera_control=True,
            keyframe_control=True,
            api_available=bool(raea_bin),
            availability_reason="" if raea_bin else "Install RAEA CLI (https://github.com/shinyobjectz/raea.git) for native Bevy 2D/3D rendering",
            cost_per_5s_usd=0.0,
            known_limitations=["Deterministic 2D/3D React+Bevy engine; use Magi-2 for photorealistic hyper-render"],
        )

    def generate(self, request: VideoGenerationRequest) -> GenerationJob:
        import shutil
        import subprocess

        raea_bin = shutil.which("raea")
        if not raea_bin:
            return GenerationJob(
                job_id=f"raea-{uuid.uuid4().hex[:8]}",
                provider_id=self.id,
                model_id="shinyobjectz/raea",
                status="failed",
                error="RAEA CLI not installed on PATH (github.com/shinyobjectz/raea.git).",
                failure_category="infrastructure",
            )
        out_path = Path(request.out_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        cmd = [raea_bin, "render", "--out", str(out_path), "--duration", f"{request.duration_sec:.2f}"]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
        if proc.returncode == 0 and out_path.exists():
            return GenerationJob(
                job_id=f"raea-{uuid.uuid4().hex[:8]}",
                provider_id=self.id,
                model_id="shinyobjectz/raea",
                status="completed",
                output_path=str(out_path),
                metadata={"engine": "raea", "deterministic_2d_3d": True, "native_audio": True},
            )
        return GenerationJob(
            job_id=f"raea-{uuid.uuid4().hex[:8]}",
            provider_id=self.id,
            model_id="shinyobjectz/raea",
            status="failed",
            error=(proc.stderr or proc.stdout or "RAEA render failed")[-300:],
            failure_category="infrastructure",
        )


def list_all_providers() -> Dict[str, BaseVideoProvider]:
    return {
        "magi_2": Magi2Provider(),
        "raea_engine": RaeaEngineProvider(),
        "seedance_2_5": Seedance25Provider(),
        "minimax_h3": MiniMaxHailuoProvider("minimax_h3"),
        "pi_h3": MiniMaxHailuoProvider("pi_h3"),
        "kling_4_0": Kling40Provider(),
        "wan_2_2": Wan22Provider(),
        "ltx_25": LtxSpaceProvider("ltx_25"),
        "ltx_distilled": LtxSpaceProvider("ltx_distilled"),
        "character_keyframe_animator": CharacterAnimatorProvider(),
    }
