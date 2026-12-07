"""
Local Studio Launcher with Cloudflare Quick Tunnel.

Starts the FastAPI backend (uvicorn) and, if `cloudflared` is installed,
opens a free Cloudflare Quick Tunnel (`trycloudflare.com`), prints the
generated public URL prominently for copy-paste into `/settings`, and
persists tunnel status to `workspace/tunnel_status.json` for `/api/tunnel/status`.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = ROOT_DIR / "workspace"
TUNNEL_STATUS_FILE = WORKSPACE_DIR / "tunnel_status.json"
TRYCLOUDFLARE_RE = re.compile(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com")


def write_tunnel_status(status: str, url: str | None = None, error: str | None = None) -> None:
    WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
    payload = {
        "status": status,
        "url": url,
        "error": error,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        TUNNEL_STATUS_FILE.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    except Exception:
        pass


def print_tunnel_banner(url: str) -> None:
    border = "=" * 68
    print(f"\n{border}")
    print("  CLOUDFLARE QUICK TUNNEL ACTIVE")
    print(f"  Copy & paste this Backend URL into /settings -> Backend Connection:")
    print(f"\n    {url}\n")
    print(f"{border}\n", flush=True)


def print_missing_cloudflared_notice() -> None:
    border = "-" * 68
    print(f"\n{border}")
    print("  [INFO] `cloudflared` is not installed. Running local-only on:")
    print("         http://127.0.0.1:8000")
    print("")
    print("  To enable a free Cloudflare Quick Tunnel, install cloudflared:")
    print("    winget install Cloudflare.cloudflared")
    print(f"{border}\n", flush=True)


def stream_cloudflared_output(proc: subprocess.Popen[str], stop_event: threading.Event) -> None:
    announced = False
    assert proc.stdout is not None
    for line in proc.stdout:
        if stop_event.is_set():
            break
        match = TRYCLOUDFLARE_RE.search(line)
        if match and not announced:
            announced = True
            url = match.group(0)
            write_tunnel_status("active", url=url)
            print_tunnel_banner(url)


def main() -> int:
    os.chdir(ROOT_DIR)
    write_tunnel_status("starting", url=None)

    uvicorn_cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "src.web_studio.server:app",
        "--host",
        "127.0.0.1",
        "--port",
        "8000",
    ]
    print("[Studio] Starting FastAPI backend on http://127.0.0.1:8000 ...", flush=True)
    backend_proc = subprocess.Popen(uvicorn_cmd, cwd=str(ROOT_DIR))

    cloudflared_bin = shutil.which("cloudflared")
    tunnel_proc: subprocess.Popen[str] | None = None
    stop_event = threading.Event()

    if cloudflared_bin:
        print("[Studio] Starting Cloudflare Quick Tunnel ...", flush=True)
        tunnel_proc = subprocess.Popen(
            [cloudflared_bin, "tunnel", "--url", "http://127.0.0.1:8000"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        t = threading.Thread(
            target=stream_cloudflared_output,
            args=(tunnel_proc, stop_event),
            daemon=True,
        )
        t.start()
    else:
        write_tunnel_status("unavailable", url=None, error="cloudflared not installed")
        print_missing_cloudflared_notice()

    def shutdown(*_args: object) -> None:
        stop_event.set()
        write_tunnel_status("inactive", url=None)
        for p in (tunnel_proc, backend_proc):
            if p and p.poll() is None:
                p.terminate()
        for p in (tunnel_proc, backend_proc):
            if p and p.poll() is None:
                try:
                    p.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    p.kill()

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    try:
        while backend_proc.poll() is None:
            time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    finally:
        shutdown()

    return backend_proc.returncode or 0


if __name__ == "__main__":
    raise SystemExit(main())
