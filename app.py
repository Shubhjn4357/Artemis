"""
Hugging Face Spaces (Gradio SDK) entrypoint.
Mounts the FastAPI Artemis Studio backend on port 7860 with a minimal Gradio status landing page.
"""
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

if Path("/data").is_dir():
    os.environ.setdefault("HF_HOME", "/data/hf_cache")
    os.environ.setdefault("TORCH_HOME", "/data/torch_cache")
    os.environ.setdefault("WORKSPACE_DIR", "/data/workspace")
    os.environ.setdefault("OUTPUT_DIR", "/data/output")

import gradio as gr
import uvicorn
from src.web_studio.server import app

with gr.Blocks(title="Artemis Studio Backend") as status_ui:
    gr.Markdown("# Artemis Studio Backend\nFastAPI backend is running. Use `/api/status` or connect this Space URL in your frontend Settings.")

mounted_app = gr.mount_gradio_app(app, status_ui, path="/hf-ui")

if __name__ == "__main__":
    raw_port = os.environ.get("GRADIO_SERVER_PORT") or os.environ.get("PORT") or "7860"
    port = int(raw_port)
    print(f"[Artemis HF] Starting uvicorn on 0.0.0.0:{port} (GRADIO_SERVER_PORT={os.environ.get('GRADIO_SERVER_PORT')}, PORT={os.environ.get('PORT')})")
    uvicorn.run(mounted_app, host="0.0.0.0", port=port)
