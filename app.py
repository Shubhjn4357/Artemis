"""
Hugging Face Spaces (Gradio SDK) entrypoint.
Mounts the FastAPI Artemis Studio backend on port 7860 with a minimal Gradio status landing page.
"""
import inspect
import os
import socket
import subprocess
import sys
import threading
from pathlib import Path

_orig_excepthook = getattr(threading, "excepthook", None)


def _filter_start_rpc_timeout(args):
    if issubclass(args.exc_type, TimeoutError) and args.thread and "start_rpc" in (args.thread.name or ""):
        return
    if _orig_excepthook:
        _orig_excepthook(args)


threading.excepthook = _filter_start_rpc_timeout

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Disable Gradio 5+ Node SSR so it doesn't bind port 7860 and rewrite /api/* to /config?page=...
os.environ["GRADIO_SSR_MODE"] = "False"

if Path("/data").is_dir():
    os.environ.setdefault("HF_HOME", "/data/hf_cache")
    os.environ.setdefault("TORCH_HOME", "/data/torch_cache")
    os.environ.setdefault("WORKSPACE_DIR", "/data/workspace")
    os.environ.setdefault("OUTPUT_DIR", "/data/output")


def _ensure_playwright_chromium() -> None:
    """Install Playwright's headless Chromium shell when the Space image lacks it."""
    browser_cache = Path(os.environ.get("PLAYWRIGHT_BROWSERS_PATH") or (Path.home() / ".cache" / "ms-playwright"))
    if any(browser_cache.glob("chromium_headless_shell-*/chrome-headless-shell-*/*")):
        return
    print("Playwright Chromium headless shell is missing; installing the local browser runtime.", flush=True)
    try:
        install = subprocess.run(
            [sys.executable, "-m", "playwright", "install", "chromium", "--only-shell"],
            capture_output=True,
            text=True,
            timeout=240,
            check=False,
        )
        if install.returncode == 0 and any(browser_cache.glob("chromium_headless_shell-*/chrome-headless-shell-*/*")):
            print("Playwright Chromium headless shell is ready.", flush=True)
        else:
            detail = (install.stderr or install.stdout or "installer exited without a browser binary").strip()
            print(f"Playwright Chromium installation failed; 3D rendering will report the missing runtime: {detail[-1200:]}", flush=True)
    except Exception as exc:
        print(f"Playwright Chromium installation failed: {type(exc).__name__}: {exc}", flush=True)


if os.getenv("SPACE_ID") or os.getenv("ARTEMIS_INSTALL_PLAYWRIGHT_ON_STARTUP", "").lower() in {"1", "true", "yes"}:
    _ensure_playwright_chromium()

try:
    import spaces  # noqa: F401 - ZeroGPU requires early import
    try:
        import functools
        import spaces.zero.gradio as _sg  # type: ignore
        for _attr_name in dir(_sg):
            _obj = getattr(_sg, _attr_name, None)
            if isinstance(_obj, type) and hasattr(_obj, "start_rpc"):
                _orig_rpc = _obj.start_rpc

                @functools.wraps(_orig_rpc)
                def _safe_start_rpc(self, *args, __orig=_orig_rpc, **kwargs):
                    try:
                        return __orig(self, *args, **kwargs)
                    except TimeoutError:
                        return None

                _obj.start_rpc = _safe_start_rpc
    except Exception:
        pass
except ImportError:
    pass

import gradio as gr
import uvicorn
from src.web_studio.server import app

def _gpu_warmup(prompt: str = "ready") -> str:
    return f"Artemis ZeroGPU ready: {prompt}"

if "spaces" in globals() and hasattr(spaces, "GPU"):
    _gpu_warmup = spaces.GPU(_gpu_warmup)

with gr.Blocks(title="Artemis Studio Backend") as status_ui:
    gr.Markdown("# Artemis Studio Backend\nFastAPI backend is running. Use `/api/status` or connect this Space URL in your frontend Settings.")
    _ping_btn = gr.Button("Check GPU Worker", visible=False)
    _ping_out = gr.Textbox(visible=False)
    _ping_btn.click(_gpu_warmup, outputs=_ping_out)

mount_kwargs = {"path": "/hf-ui"}
if "ssr_mode" in inspect.signature(gr.mount_gradio_app).parameters:
    mount_kwargs["ssr_mode"] = False
mounted_app = gr.mount_gradio_app(app, status_ui, **mount_kwargs)

if __name__ == "__main__":
    raw_port = os.environ.get("GRADIO_SERVER_PORT") or os.environ.get("PORT") or "7860"
    port = int(raw_port)
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        if probe.connect_ex(("127.0.0.1", port)) == 0:
            print(f"[Artemis HF] WARNING: Port {port} is already in use before uvicorn start!")
            subprocess.run(
                ["sh", "-c", "ps aux; ss -tulpn 2>/dev/null || netstat -tulpn 2>/dev/null || cat /proc/net/tcp"],
                check=False,
            )
            port = 7861
    print(f"[Artemis HF] Starting uvicorn on 0.0.0.0:{port} (GRADIO_SERVER_PORT={os.environ.get('GRADIO_SERVER_PORT')}, PORT={os.environ.get('PORT')})")
    uvicorn.run(mounted_app, host="0.0.0.0", port=port)
