"""
Wan 2.2 Character-Consistent Animation Engine:
- 4n+1 Frame Rule (max 81 frames = ~5s @ 16fps) + multi-chunk extend chaining
- 5-Layer Prompt Formula (Camera/Lens -> Immutable Character Bible -> Start->Finish Action -> Env Physics -> Medium/Trajectory)
- ComfyUI-GGUF API workflow (QuantStack/Wan2.2-I2V-A14B-GGUF High/Low experts, CFG=1.0 low-noise tweak, RIFE VFI 32fps)
"""

from __future__ import annotations

import json
import os
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests


CHARACTER_ANCHOR_PROMPTS: Dict[str, str] = {
    "paper_billions_hero": "Round-headed 2D comedy creator wearing a bright emerald leather jacket, dark tousled hair, glasses, expressive brows & black ink outlines",
    "cel_anime_hero": "2D cel-shaded young protagonist with short silver bob hair, amber eyes, cropped navy utility jacket over white turtleneck, clean line art",
    "geoglobe_mascot": "Animated nation-silhouette mascot on matte olive-tan historical map with expressive cartoon eyes, gold crown, and white-gloved hands",
    "pixar_3d_inventor": "Stylized 3D animated character with warm subsurface skin, violet hoodie, bright cyan glowing lab goggles, bouncy squash-and-stretch pose",
}


def resolve_character_anchor_prompt(preset_id: Optional[str]) -> str:
    """Returns canonical immutable character block matching frontend AnimationRefSelector presets."""
    if not preset_id:
        return ""
    return CHARACTER_ANCHOR_PROMPTS.get(preset_id.strip(), "")


def enforce_4n_plus_1_frames(duration_seconds: float, fps: int = 16, cap: int = 81) -> int:
    """Clamps frame count strictly to 4n+1 <= 81 so Wan 2.2 3D VAE compresses temporal latents without artifacts."""
    target = max(17, min(cap, int(round(max(1.0, duration_seconds) * fps))))
    n = max(4, int(round((target - 1) / 4.0)))
    return min(cap, 4 * n + 1)


def split_scene_into_chunks(duration_seconds: float, max_chunk_sec: float = 5.0) -> List[float]:
    """Splits long scenes into <=5s chunks (<=81 frames @ 16fps) for chained last-frame extend generation."""
    total = max(2.0, float(duration_seconds))
    chunks: List[float] = []
    rem = total
    while rem > 0.25:
        c = min(max_chunk_sec, rem)
        if c < 1.5 and chunks:
            chunks[-1] = min(max_chunk_sec, chunks[-1] + c)
            break
        chunks.append(round(c, 2))
        rem -= c
    return chunks or [4.0]


def build_wan22_negative_prompt(style_id: str = "paper_billions_comedy") -> str:
    """Builds targeted negative prompt preventing temporal morphing, extra fingers, and medium drift."""
    base = "morphing face, inconsistent outfit, melting hands, extra fingers, flickering lighting, static frozen frame, blurry motion"
    is_2d = any(k in style_id for k in ("paper_billions", "geoglobe", "oversimplified", "2d_", "kurzgesagt", "vox_", "chalkboard", "manga", "risograph", "watercolor", "anime"))
    if is_2d:
        return f"{base}, 3D render, photorealistic, live action photography"
    return f"{base}, flat clipart, low-res artifacts"


def build_wan22_5layer_prompt(
    *,
    topic: str,
    style_id: str,
    character_profile: str,
    environment_context: str,
    narration: str,
    purpose: str = "beat",
    camera_movement: str = "dolly_in",
    scene_idx: int = 1,
    is_continuation: bool = False,
) -> Tuple[str, str]:
    """
    Constructs an 80-120 word 5-Layer Prompt Formula for Wan 2.2 / ComfyUI GGUF character consistency:
    1) Camera Framing & Lens -> 2) Immutable Subject Block -> 3) Sequential Action (Start -> Finish)
    -> 4) Environment & Secondary Physics -> 5) Medium & Camera Trajectory.
    """
    framings = {
        "hook": "Medium close-up shot, eye-level 35mm lens",
        "setup": "Medium wide shot, eye-level 28mm lens",
        "mechanism": "Medium two-shot cutaway framing, 35mm lens",
        "twist": "Dynamic low-angle shot, wide 24mm lens",
        "escalation": "Over-the-shoulder kinetic framing, 35mm lens",
        "payoff": "Clean chest-up portrait shot, eye-level 50mm lens",
    }
    lens_block = framings.get(purpose, "Medium wide shot, eye-level angle, 35mm lens")

    actions = [
        f"steps forward briskly, raises right hand to gesture toward glowing diagrams explaining '{narration[:65]}', eyes widening with expressive brow lift and natural lip-sync mouth motion",
        f"turns head toward camera with an animated half-smile, both hands moving mid-explanation while torso leans slightly forward and legs balance naturally",
        f"reacts sharply to the unfolding reveal about '{topic[:45]}', shoulders rising, pupils tracking across floating props while speaking clearly on beat",
        f"points decisively with extended fingers before glancing back to the viewer with confident posture, nodding smoothly as key visuals lock into place",
    ]
    action_block = actions[(scene_idx - 1) % len(actions)]
    if is_continuation:
        action_block = f"continuing smoothly from the exact pose of the previous frame, {action_block}"

    style_medium = (
        "2D cel-shaded vector animation, clean crisp ink outlines, expressive animated characters"
        if any(k in style_id for k in ("paper_billions", "oversimplified", "2d_", "kurzgesagt", "risograph", "anime", "chalkboard"))
        else f"{style_id.replace('_', ' ')} animated cinema look, volumetric rim lighting, sharp anatomical detail"
    )
    traj = camera_movement.replace("_", " ") if camera_movement else "smooth slow dolly-in"

    prompt = (
        f"{lens_block} of {character_profile}; "
        f"{action_block}; "
        f"set inside {environment_context}, with ambient background motion, subtle flickering highlights, "
        f"and loose clothing fabric reacting naturally in the air; "
        f"{style_medium}, {traj} camera movement, fluid 24fps continuous animation."
    )
    neg = build_wan22_negative_prompt(style_id)
    return prompt, neg


def build_comfyui_wan22_workflow(
    *,
    prompt: str,
    negative_prompt: str,
    image_filename: str,
    width: int = 832,
    height: int = 480,
    num_frames: int = 81,
    seed: int = 42,
    low_noise_cfg: float = 1.0,
    steps: int = 8,
    use_rife_vfi: bool = True,
) -> Dict[str, Any]:
    """
    Constructs a ComfyUI API graph using ComfyUI-GGUF (UnetLoaderGGUF) High-Noise + Low-Noise
    Wan 2.2 I2V-A14B experts, 4n+1 frames, low-noise CFG=1.0 speedup, and optional RIFE VFI 32fps.
    """
    high_gguf = os.getenv("WAN22_HIGH_GGUF", "wan2.2_i2v_high_noise_14B_Q4_K_M.gguf")
    low_gguf = os.getenv("WAN22_LOW_GGUF", "wan2.2_i2v_low_noise_14B_Q4_K_M.gguf")
    steps_high = max(2, steps // 2)

    graph: Dict[str, Any] = {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": high_gguf}},
        "2": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": low_gguf}},
        "3": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan"}},
        "4": {"class_type": "VAELoader", "inputs": {"vae_name": "wan_2.1_vae.safetensors"}},
        "5": {"class_type": "LoadImage", "inputs": {"image": image_filename}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["3", 0], "text": prompt}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["3", 0], "text": negative_prompt}},
        "8": {
            "class_type": "WanImageToVideo",
            "inputs": {
                "positive": ["6", 0],
                "negative": ["7", 0],
                "vae": ["4", 0],
                "start_image": ["5", 0],
                "width": width,
                "height": height,
                "length": enforce_4n_plus_1_frames(num_frames / 16.0),
                "batch_size": 1,
            },
        },
        "9": {
            "class_type": "KSamplerAdvanced",
            "inputs": {
                "model": ["1", 0],
                "add_noise": "enable",
                "noise_seed": seed,
                "steps": steps,
                "cfg": 3.5,
                "sampler_name": "uni_pc",
                "scheduler": "simple",
                "positive": ["8", 0],
                "negative": ["8", 1],
                "latent_image": ["8", 2],
                "start_at_step": 0,
                "end_at_step": steps_high,
                "return_with_leftover_noise": "enable",
            },
        },
        "10": {
            "class_type": "KSamplerAdvanced",
            "inputs": {
                "model": ["2", 0],
                "add_noise": "disable",
                "noise_seed": seed,
                "steps": steps,
                "cfg": low_noise_cfg,
                "sampler_name": "uni_pc",
                "scheduler": "simple",
                "positive": ["8", 0],
                "negative": ["8", 1],
                "latent_image": ["9", 0],
                "start_at_step": steps_high,
                "end_at_step": 10000,
                "return_with_leftover_noise": "disable",
            },
        },
        "11": {"class_type": "VAEDecode", "inputs": {"samples": ["10", 0], "vae": ["4", 0]}},
    }
    if use_rife_vfi:
        graph["12"] = {
            "class_type": "RIFE VFI",
            "inputs": {"frames": ["11", 0], "ckpt_name": "rife47.pth", "multiplier": 2, "fast_mode": True},
        }
        img_out = ["12", 0]
        fps_out = 32
    else:
        img_out = ["11", 0]
        fps_out = 16

    graph["13"] = {
        "class_type": "SaveAnimatedWEBP",
        "inputs": {"images": img_out, "filename_prefix": f"wan22_chunk_{seed}", "fps": fps_out, "lossless": False, "quality": 90, "method": "default"},
    }
    return graph


def is_comfyui_available() -> Optional[str]:
    """Returns configured/reachable ComfyUI server URL if active, else None."""
    base = (os.getenv("COMFYUI_URL") or "").strip().rstrip("/")
    if not base:
        return None
    try:
        r = requests.get(f"{base}/system_stats", timeout=2.0)
        if r.ok:
            return base
    except Exception:
        pass
    return None


def queue_comfyui_wan22_i2v(
    comfy_url: str,
    anchor_image: Path,
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    duration_sec: float,
    seed: int,
    out_path: Path,
) -> Optional[Path]:
    """Uploads character anchor frame to ComfyUI and executes 4n+1 Wan 2.2 GGUF workflow."""
    if not anchor_image.exists():
        return None
    try:
        with open(anchor_image, "rb") as f:
            up = requests.post(f"{comfy_url}/upload/image", files={"image": (anchor_image.name, f, "image/png")}, timeout=15)
        if not up.ok:
            return None
        img_name = up.json().get("name", anchor_image.name)
        num_frames = enforce_4n_plus_1_frames(duration_sec, fps=16, cap=81)
        w = 480 if height > width else 832
        h = 832 if height > width else 480
        wf = build_comfyui_wan22_workflow(
            prompt=prompt, negative_prompt=negative_prompt, image_filename=img_name,
            width=w, height=h, num_frames=num_frames, seed=seed,
        )
        res = requests.post(f"{comfy_url}/prompt", json={"prompt": wf}, timeout=15)
        if not res.ok:
            return None
        pid = res.json().get("prompt_id")
        if not pid:
            return None
        for _ in range(90):
            time.sleep(2.0)
            hist = requests.get(f"{comfy_url}/history/{urllib.parse.quote(str(pid))}", timeout=10)
            if not hist.ok:
                continue
            item = hist.json().get(pid)
            if not item:
                continue
            outputs = item.get("outputs", {}).get("13", {}).get("images", [])
            if outputs:
                fname = outputs[0]["filename"]
                sub = outputs[0].get("subfolder", "")
                dl = requests.get(f"{comfy_url}/view", params={"filename": fname, "subfolder": sub, "type": "output"}, timeout=30)
                if dl.ok:
                    out_path.write_bytes(dl.content)
                    return out_path
            if item.get("status", {}).get("status_str") == "error":
                return None
    except Exception:
        return None
    return None
