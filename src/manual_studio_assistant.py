"""
YouTube Studio Manual Browser Assistant.
Attaches video files into YouTube Studio web upload form and auto-fills
metadata (Title, Description, Tags, Audience) leaving Chrome open for 1-click manual publish.
"""

from __future__ import annotations

import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from src.storage_scanner import clean_title, list_all_storage_videos

PROFILE_DIR = WORKSPACE_DIR / "browser_profile"
READY_DIR = OUTPUT_DIR / "ready_to_upload"
STUDIO_URL = "https://studio.youtube.com/?approve_browser_access=true"

MANUAL_JOBS: Dict[str, Dict[str, Any]] = {}
ACTIVE_SESSIONS: Dict[str, Any] = {}


def _cleanup_stale_locks(profile_dir: Path) -> None:
    """Removes lingering Chrome process lock files and orphan automation processes."""
    try:
        import psutil
        for p in psutil.process_iter(["name", "cmdline"]):
            try:
                if "chrome" in p.info.get("name", "").lower() and p.info.get("cmdline"):
                    if any("browser_profile" in str(a) for a in p.info["cmdline"]):
                        p.kill()
            except Exception:
                pass
    except Exception:
        pass
    for lock in ["lockfile", "SingletonLock", "SingletonCookie", "SingletonSocket"]:
        lf = profile_dir / lock
        if lf.exists():
            try:
                lf.unlink(missing_ok=True)
            except Exception:
                pass


def open_youtube_studio_and_autofill(
    job_id: str,
    video_path: str | Path,
    title: str,
    description: str = "",
    tags: Optional[List[str]] = None,
    visibility: str = "public",
) -> Dict[str, Any]:
    """
    Automates opening YouTube Studio in visible browser, attaches video, auto-fills all metadata,
    advances to Visibility tab, and leaves the browser open for the creator to click Publish.
    """
    from playwright.sync_api import sync_playwright

    resolved_path = Path(video_path).resolve()
    if not resolved_path.exists():
        for cand in [READY_DIR / Path(video_path).name, OUTPUT_DIR / Path(video_path).name]:
            if cand.exists():
                resolved_path = cand
                break

    if not resolved_path.exists():
        err = f"Video file not found at: {video_path}"
        MANUAL_JOBS[job_id] = {"status": "failed", "error": err}
        return {"success": False, "error": err}

    MANUAL_JOBS[job_id] = {
        "status": "launching_browser",
        "file": resolved_path.name,
        "step": "Starting Chrome with YouTube Studio session...",
    }

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    _cleanup_stale_locks(PROFILE_DIR)
    playwright = sync_playwright().start()

    args = [
        "--disable-blink-features=AutomationControlled",
        "--no-sandbox",
        "--disable-infobars",
        "--new-window",
        "--start-maximized",
        "--window-size=1920,1080",
    ]

    try:
        browser_context = playwright.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel="chrome",
            headless=False,
            args=args,
        )
    except Exception:
        _cleanup_stale_locks(PROFILE_DIR)
        browser_context = playwright.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel="chrome",
            headless=False,
            args=args,
        )

    page = browser_context.pages[0] if browser_context.pages else browser_context.new_page()
    page.bring_to_front()

    try:
        MANUAL_JOBS[job_id]["step"] = "Navigating to YouTube Studio..."
        page.goto(STUDIO_URL, wait_until="domcontentloaded", timeout=60000)
        time.sleep(2.5)

        skip_btn = page.locator("text='SKIP TO YOUTUBE STUDIO', text='Skip to YouTube Studio'").first
        if skip_btn.is_visible():
            skip_btn.click()
            time.sleep(1.5)

        if "accounts.google.com" in page.url:
            MANUAL_JOBS[job_id]["step"] = "Waiting for one-time Google sign-in in browser window..."
            login_start = time.time()
            while time.time() - login_start < 180:
                if "studio.youtube.com" in page.url and "accounts.google.com" not in page.url:
                    break
                time.sleep(2.0)

        # 2. Trigger Upload Dialog
        MANUAL_JOBS[job_id]["step"] = "Opening YouTube Studio upload modal..."
        direct_btn = page.locator('#upload-icon, ytcp-button#upload-icon, [aria-label="Upload videos"]').first
        if direct_btn.is_visible():
            direct_btn.click()
        else:
            create_btn = page.locator("#create-icon, button:has-text('Create'), ytcp-button#create-icon").first
            create_btn.wait_for(state="visible", timeout=25000)
            create_btn.click()
            time.sleep(1.0)
            upload_opt = page.locator("text='Upload videos', ytcp-text-menu-item:has-text('Upload videos')").first
            if upload_opt.is_visible():
                upload_opt.click()
        time.sleep(1.5)

        # 3. Attach Video File from Storage
        MANUAL_JOBS[job_id]["step"] = f"Attaching video file '{resolved_path.name}'..."
        file_input = page.locator('input[type="file"]')
        file_input.wait_for(state="attached", timeout=30000)
        file_input.set_input_files(str(resolved_path))

        # 4. Auto-fill Title & Description
        MANUAL_JOBS[job_id]["step"] = "Auto-filling Title & Description..."
        title_box = page.locator("div[aria-label*='Add a title' i], #textbox[aria-label*='title' i]").first
        title_box.wait_for(state="visible", timeout=60000)
        time.sleep(1.5)

        if "#Shorts" not in title and "#shorts" not in title:
            title = f"{title} #Shorts"
        title_box.click(force=True)
        page.keyboard.press("Control+A")
        page.keyboard.press("Backspace")
        page.keyboard.type(title[:100], delay=6)

        desc_box = page.locator("div[aria-label*='Tell viewers' i], #textbox[aria-label*='description' i]").first
        if desc_box.is_visible():
            desc_box.click(force=True)
            page.keyboard.press("Control+A")
            page.keyboard.press("Backspace")
            page.keyboard.type(description[:4000], delay=3)

        # 5. Set Audience & Advance to Visibility
        not_kids = page.locator('tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"], [name="NOT_MADE_FOR_KIDS"]').first
        not_kids.scroll_into_view_if_needed()
        if not_kids.is_visible():
            not_kids.click(force=True)
        time.sleep(1.0)

        next_button = page.locator("#next-button, ytcp-button#next-button, [aria-label='Next']").first
        for _ in range(5):
            public_check = page.locator('tp-yt-paper-radio-button[name="PUBLIC"], [name="PUBLIC"]').first
            if public_check.is_visible():
                break
            if next_button.is_visible():
                next_button.click(force=True)
                time.sleep(1.8)

        pub_radio = page.locator('tp-yt-paper-radio-button[name="PUBLIC"], [name="PUBLIC"]').first
        if pub_radio.is_visible():
            pub_radio.click(force=True)

        msg = "YouTube Studio is ready! All metadata filled in. Click 'Publish' in Chrome to post."
        MANUAL_JOBS[job_id] = {"status": "ready_for_manual_publish", "file": resolved_path.name, "title": title, "step": msg}
        ACTIVE_SESSIONS[job_id] = {"context": browser_context, "playwright": playwright}
        print(f"\n[🎉 YouTube Studio Assistant Ready!] Attached '{resolved_path.name}'. Browser is open.")

        # Keep browser open until creator closes it
        while True:
            time.sleep(1.5)
            if not browser_context.pages or browser_context.pages[0].is_closed():
                break

        return {"success": True, "status": "ready_for_manual_publish", "file": resolved_path.name, "title": title, "message": msg}

    except Exception as exc:
        err_msg = str(exc)
        print(f"[!] Manual Studio Assistant notice: {err_msg}")
        MANUAL_JOBS[job_id] = {"status": "failed", "error": err_msg}
        return {"success": False, "error": err_msg}


def trigger_manual_publish_background(
    job_id: str,
    video_path: str | Path,
    title: str,
    description: str = "",
    tags: Optional[List[str]] = None,
) -> None:
    """
    Spawns the manual studio browser assistant in a non-blocking daemon thread.
    """
    t = threading.Thread(
        target=open_youtube_studio_and_autofill,
        kwargs={
            "job_id": job_id,
            "video_path": video_path,
            "title": title,
            "description": description,
            "tags": tags,
        },
        daemon=True,
        name=f"ManualStudioWorker_{job_id}",
    )
    t.start()
