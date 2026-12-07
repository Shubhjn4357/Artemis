"""
Viral Video Studio Launcher.
Runs the local Web Studio FastAPI server with Intel Quick Sync and resilient keep-alive sockets.
"""

from __future__ import annotations

import sys
import webbrowser
import uvicorn


def main():
    """Starts the FastAPI backend with scoped file watching and stable keep-alive."""
    port = 8000
    host = "127.0.0.1"
    url = f"http://127.0.0.1:{port}/"
    print("=" * 64)
    print("  🎬 VIRAL VIDEO STUDIO — LOCAL AI PRODUCTION SUITE")
    print(f"  🌐 Local Studio: {url}")
    print("  ⚡ Hardware: Intel Quick Sync (h264_qsv) + DirectML Enabled")
    print("=" * 64 + "\n")
    try:
        webbrowser.open(url)
    except Exception:
        pass

    uvicorn.run(
        "src.web_studio.server:app",
        host=host,
        port=port,
        reload=True,
        reload_dirs=["src"],
        reload_includes=["*.py"],
        reload_excludes=["workspace/*", "output/*", "assets/*", "*.mp4", "*.json", "*.log"],
        timeout_keep_alive=75,
    )


if __name__ == "__main__":
    main()
