"""
Configuration module for AI Video Editing & Subtitle Pipeline.
Handles path resolutions, directory setup, and FFmpeg/FFprobe binary locating.
"""

import os
import sys
import json
import shutil
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
_HF_BUCKET = Path("/data") if Path("/data").is_dir() else None
if _HF_BUCKET is not None:
    os.environ.setdefault("HF_HOME", str(_HF_BUCKET / "hf_cache"))
    os.environ.setdefault("TORCH_HOME", str(_HF_BUCKET / "torch_cache"))

WORKSPACE_DIR = Path(os.getenv("WORKSPACE_DIR", str(_HF_BUCKET / "workspace" if _HF_BUCKET else BASE_DIR / "workspace")))
RAW_DIR = WORKSPACE_DIR / "raw"
BROLL_CACHE_DIR = WORKSPACE_DIR / "broll_cache"
OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", str(_HF_BUCKET / "output" if _HF_BUCKET else BASE_DIR / "output")))
TEMPLATES_DIR = BASE_DIR / "templates"
TEMPLATE_CONFIG_FILE = TEMPLATES_DIR / "subtitle_templates.json"
ASSETS_DIR = BASE_DIR / "assets"


def load_env():
    """Loads environment variables from .env if present without external dependencies."""
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip("'\""))


load_env()


def ensure_directories():
    """
    Ensure all required operational directories exist.
    Creates workspace, workspace/raw, workspace/broll_cache, and output folders.
    """
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    BROLL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TEMPLATES_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)


def get_ffmpeg_paths():
    """
    Locates FFmpeg and FFprobe executables.
    Checks system PATH, virtualenv Scripts directory, and static-ffmpeg package.
    
    Returns:
        tuple[str, str]: (ffmpeg_executable_path, ffprobe_executable_path)
    """
    ffmpeg_cmd = shutil.which("ffmpeg")
    ffprobe_cmd = shutil.which("ffprobe")

    if ffmpeg_cmd and ffprobe_cmd:
        return ffmpeg_cmd, ffprobe_cmd

    # Check .venv/Scripts
    venv_scripts = BASE_DIR / ".venv" / "Scripts"
    candidate_ffmpeg = venv_scripts / "ffmpeg.exe"
    candidate_ffprobe = venv_scripts / "ffprobe.exe"
    if candidate_ffmpeg.exists() and candidate_ffprobe.exists():
        os.environ["PATH"] = str(venv_scripts) + os.pathsep + os.environ.get("PATH", "")
        return str(candidate_ffmpeg), str(candidate_ffprobe)

    # Use static-ffmpeg
    try:
        import static_ffmpeg
        static_ffmpeg.add_paths()
        ffmpeg_cmd = shutil.which("ffmpeg")
        ffprobe_cmd = shutil.which("ffprobe")
        if ffmpeg_cmd and ffprobe_cmd:
            return ffmpeg_cmd, ffprobe_cmd
    except Exception:
        pass

    raise RuntimeError(
        "Could not find FFmpeg and FFprobe. Please ensure static-ffmpeg is installed "
        "or FFmpeg is added to your Windows PATH."
    )


def load_template_config(style_name: str) -> dict:
    """
    Loads subtitle style properties from the templates configuration file.
    
    Args:
        style_name: Identifier for the visual style (hormozi, minimal, cinema, karaoke).
        
    Returns:
        dict: Style configuration dictionary.
    """
    if not TEMPLATE_CONFIG_FILE.exists():
        raise FileNotFoundError(f"Template config missing: {TEMPLATE_CONFIG_FILE}")

    with open(TEMPLATE_CONFIG_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)

    templates = data.get("templates", {})
    if style_name not in templates:
        available = ", ".join(templates.keys())
        raise ValueError(f"Unknown style '{style_name}'. Available: {available}")

    return templates[style_name]


# Auto-ensure workspace folders on module import
ensure_directories()

try:
    FFMPEG_BIN, FFPROBE_BIN = get_ffmpeg_paths()
except Exception:
    FFMPEG_BIN, FFPROBE_BIN = "ffmpeg", "ffprobe"


def get_upload_destination() -> str:
    """
    Returns the active upload pipeline destination: 'youtube_api' or 'google_drive'.
    Reads from workspace/preferences.json, falling back to 'google_drive'.
    """
    prefs_file = WORKSPACE_DIR / "preferences.json"
    if prefs_file.exists():
        try:
            with open(prefs_file, "r", encoding="utf-8") as f:
                dest = json.load(f).get("uploadDestination")
                if dest in ("youtube_api", "google_drive"):
                    return dest
        except Exception:
            pass
    return os.environ.get("UPLOAD_DESTINATION", "google_drive")


def set_upload_destination(dest: str) -> str:
    """
    Updates the active upload destination in workspace/preferences.json.
    Valid choices: 'youtube_api', 'google_drive'.
    """
    if dest not in ("youtube_api", "google_drive"):
        raise ValueError(f"Invalid upload destination '{dest}'. Must be 'youtube_api' or 'google_drive'")
    prefs_file = WORKSPACE_DIR / "preferences.json"
    prefs = {}
    if prefs_file.exists():
        try:
            with open(prefs_file, "r", encoding="utf-8") as f:
                prefs = json.load(f)
        except Exception:
            prefs = {}
    prefs["uploadDestination"] = dest
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    with open(prefs_file, "w", encoding="utf-8") as f:
        json.dump(prefs, f, indent=2)
    return dest
