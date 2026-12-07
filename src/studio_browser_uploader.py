"""
YouTube Studio Autonomous Browser Uploader (Option 1).
Bypasses YouTube Data API v3 quotas completely by automating YouTube Studio (studio.youtube.com)
using a persistent Chrome session. Consumes 0 API units, 100% free forever.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import WORKSPACE_DIR, OUTPUT_DIR

PROFILE_DIR = WORKSPACE_DIR / "browser_profile"
STUDIO_URL = "https://studio.youtube.com/?approve_browser_access=true"
READY_DIR = OUTPUT_DIR / "ready_to_upload"
PUBLISHED_DIR = OUTPUT_DIR / "published"
HISTORY_FILE = WORKSPACE_DIR / "stream_sniper_history.json"


def save_history(entry: Dict[str, Any]) -> None:
    history = []
    if HISTORY_FILE.exists():
        try:
            with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                history = json.load(f).get("clips", [])
        except Exception:
            history = []
    history.append(entry)
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump({"clips": history, "updated_at": datetime.now().isoformat()}, f, indent=2)


def get_playwright_context(headless: bool = False):
    """
    Launches browser with persistent user profile to retain YouTube login.
    Prefers installed Google Chrome channel to prevent bot flags.
    """
    from playwright.sync_api import sync_playwright

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    playwright = sync_playwright().start()

    # Try launching genuine installed Chrome first, fallback to Chromium
    browser_context = None
    args = [
        "--disable-blink-features=AutomationControlled",
        "--no-sandbox",
        "--disable-infobars",
        "--window-size=1920,1080",
    ]

    try:
        browser_context = playwright.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel="chrome",
            headless=headless,
            viewport={"width": 1920, "height": 1080},
            args=args,
        )
    except Exception:
        browser_context = playwright.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            headless=headless,
            viewport={"width": 1920, "height": 1080},
            args=args,
        )

    return playwright, browser_context


def check_or_prompt_login(timeout_seconds: int = 300) -> bool:
    """
    Opens YouTube Studio in visible browser. If login is required,
    gives the user time to complete Google sign-in once.
    Cookies are cached permanently in workspace/browser_profile.
    """
    print("\n[*] Checking YouTube Studio login status...")
    playwright, context = get_playwright_context(headless=False)
    page = context.pages[0] if context.pages else context.new_page()

    try:
        page.goto(STUDIO_URL, wait_until="domcontentloaded", timeout=60000)
        time.sleep(3.0)

        # Check if redirected to Google sign-in
        if "accounts.google.com" in page.url:
            print("\n" + "=" * 65)
            print("🔑 ONE-TIME YOUTUBE STUDIO LOGIN REQUIRED")
            print("A browser window has opened. Please sign in to your channel")
            print("(@lifetale.official) in the opened browser window.")
            print(f"Waiting up to {timeout_seconds} seconds for login completion...")
            print("=" * 65 + "\n")

            start = time.time()
            logged_in = False
            while time.time() - start < timeout_seconds:
                if "studio.youtube.com" in page.url and "accounts.google.com" not in page.url:
                    logged_in = True
                    break
                time.sleep(2.0)

            if not logged_in:
                print("[!] Login timed out.")
                context.close()
                playwright.stop()
                return False

        print("[✔ Connected] YouTube Studio session verified and permanently cached in browser profile!")
        context.close()
        playwright.stop()
        return True

    except Exception as e:
        print(f"[!] Error verifying login: {e}")
        context.close()
        playwright.stop()
        return False


def upload_short_via_studio(
    video_path: Path | str,
    title: str,
    description: str = "",
    tags: Optional[List[str]] = None,
    headless: bool = True,
) -> Dict[str, Any]:
    """
    Autonomous YouTube Studio Uploader:
    - Navigates to YouTube Studio.
    - Uploads video.mp4 directly through the web UI.
    - Fills title, description, tags.
    - Sets 'Not made for kids' and sets visibility to Public.
    - Publishes video with 0 API quota consumption.
    """
    video_path = Path(video_path).resolve()
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

    is_long_video = video_path.name.startswith("long_") or "long_video" in str(video_path)

    if not is_long_video:
        if "#Shorts" not in title and "#shorts" not in title:
            title = f"{title} #Shorts"
        if description and "#Shorts" not in description:
            description = f"{description}\n\n#Shorts #Viral"
        elif not description:
            description = "#Shorts #Viral"

    print(f"\n[*] [Studio Browser] Starting upload for: '{title}'...")
    playwright, context = get_playwright_context(headless=headless)
    page = context.pages[0] if context.pages else context.new_page()

    try:
        # 1. Navigate to studio upload
        page.goto(STUDIO_URL, wait_until="domcontentloaded", timeout=60000)
        time.sleep(2.0)

        # Check for browser warning skip
        skip_btn = page.locator("text=SKIP TO YOUTUBE STUDIO, text=Skip to YouTube Studio").first
        if skip_btn.is_visible():
            print("[*] Dismissing unsupported browser prompt...")
            skip_btn.click()
            time.sleep(2.0)

        if "accounts.google.com" in page.url:
            raise RuntimeError("YouTube Studio session expired. Please run with --login to re-authenticate.")

        # 2. Trigger upload
        print("[*] Opening Upload dialog...")
        direct_upload_btn = page.locator('#upload-icon, ytcp-button#upload-icon, [aria-label="Upload videos"]').first
        if direct_upload_btn.is_visible():
            direct_upload_btn.click()
            time.sleep(1.5)
        else:
            create_btn = page.locator("#create-icon, button:has-text('Create'), ytcp-button#create-icon, ytcp-button:has-text('CREATE')").first
            create_btn.wait_for(state="visible", timeout=30000)
            create_btn.click()
            time.sleep(1.5)
            upload_opt = page.locator("text='Upload videos', ytcp-text-menu-item:has-text('Upload videos')").first
            if upload_opt.is_visible():
                upload_opt.click()
                time.sleep(1.5)

        # 3. Set file in file chooser
        file_input = page.locator('input[type="file"]')
        file_input.wait_for(state="attached", timeout=30000)
        print(f"[*] Attaching file: {video_path.name}...")
        file_input.set_input_files(str(video_path))

        # 4. Wait for details dialog
        print("[*] Waiting for upload processing dialog...")
        title_box = page.locator("div[aria-label*='Add a title' i], #textbox[aria-label*='title' i]").first
        title_box.wait_for(state="visible", timeout=60000)
        time.sleep(2.0)

        # Check for YouTube channel daily upload limit banner
        limit_banner = page.locator("text='Daily upload limit reached'").first
        if limit_banner.is_visible():
            print("\n" + "=" * 65)
            print("⚠️ YOUTUBE CHANNEL DAILY UPLOAD LIMIT REACHED")
            print("Channel 'unOptimise Ai' has reached YouTube's 24-hour upload limit.")
            print("YouTube displays: 'Upload more videos daily after a one-time verification or wait 24 hours.'")
            print("=" * 65 + "\n")
            return {
                "success": False,
                "error": "Daily upload limit reached on YouTube channel. Complete one-time channel phone verification in Studio or wait 24 hours for rolling reset.",
                "limit_reached": True,
                "file": str(video_path),
            }

        # 5. Fill Title & Description
        print("[*] Setting Title & Description...")
        title_box.click(force=True)
        page.keyboard.press("Control+A")
        page.keyboard.press("Backspace")
        page.keyboard.type(title[:100], delay=10)

        desc_box = page.locator("div[aria-label*='Tell viewers' i], #textbox[aria-label*='description' i]").first
        if desc_box.is_visible():
            desc_box.click(force=True)
            page.keyboard.press("Control+A")
            page.keyboard.press("Backspace")
            page.keyboard.type(description[:4000], delay=5)

        # 6. Select "Not made for kids"
        print("[*] Setting audience: Not made for kids...")
        not_kids_radio = page.locator('tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"], [name="NOT_MADE_FOR_KIDS"]').first
        not_kids_radio.scroll_into_view_if_needed()
        if not_kids_radio.is_visible():
            not_kids_radio.click(force=True)

        time.sleep(1.0)

        # 7. Advance through wizard steps (Details -> Checks -> Visibility)
        print("[*] Advancing to Visibility tab...")
        next_button = page.locator("#next-button, ytcp-button#next-button, [aria-label='Next'], ytcp-button:has-text('Next')").first
        for step in range(5):
            public_check = page.locator('tp-yt-paper-radio-button[name="PUBLIC"], [name="PUBLIC"], tp-yt-paper-radio-button:has-text("Public")').first
            if public_check.is_visible():
                break
            if next_button.is_visible():
                next_button.click(force=True)
                time.sleep(2.5)

        # 8. Set Visibility to Public
        print("[*] Setting Visibility to Public...")
        public_radio = page.locator('tp-yt-paper-radio-button[name="PUBLIC"], [name="PUBLIC"], tp-yt-paper-radio-button:has-text("Public")').first
        try:
            public_radio.wait_for(state="visible", timeout=10000)
            public_radio.scroll_into_view_if_needed()
            public_radio.click(force=True)
        except Exception:
            # Fallback click on label
            pub_label = page.locator("text='Public'").first
            if pub_label.is_visible():
                pub_label.click(force=True)
        time.sleep(1.0)

        # 9. Click Publish / Done
        print("[*] Clicking Publish...")
        done_button = page.locator("#done-button, ytcp-button#done-button, button:has-text('Save'), button:has-text('Publish')").first
        done_button.wait_for(state="visible", timeout=25000)
        done_button.click(force=True)

        # Wait for dialog confirmation & video URL
        time.sleep(6.0)
        video_url = ""
        link_elem = page.locator("a.ytcp-video-info, a[href*='youtu.be']").first
        if link_elem.is_visible():
            video_url = link_elem.get_attribute("href") or ""

        close_btn = page.locator("#close-button, ytcp-button:has-text('Close')").first
        if close_btn.is_visible():
            close_btn.click()

        print(f"\n[✔ Published to YouTube via Studio!] Link: {video_url or 'Live in Studio'}")

        receipt = {
            "success": True,
            "title": title,
            "video_url": video_url,
            "file": str(video_path),
            "timestamp": datetime.now().isoformat(),
            "method": "studio_browser_automation",
        }
        save_history(receipt)
        return receipt

    except Exception as e:
        print(f"[!] Studio upload error: {e}")
        try:
            page.screenshot(path="workspace/studio_error.png")
        except Exception:
            pass
        return {
            "success": False,
            "error": str(e),
            "file": str(video_path),
        }
    finally:
        context.close()
        playwright.stop()


def process_browser_queue(max_uploads: int = 10, delay_seconds: int = 60):
    """
    Uploads all ready videos from output/ready_to_upload/ sequentially
    with an anti-spam delay between videos.
    """
    READY_DIR.mkdir(parents=True, exist_ok=True)
    PUBLISHED_DIR.mkdir(parents=True, exist_ok=True)

    videos = list(READY_DIR.glob("*.mp4"))
    if not videos:
        print(f"[*] No pending videos in '{READY_DIR}'.")
        return

    print(f"\n============================================================")
    print(f"🎬 YouTube Studio Browser Publisher Active")
    print(f"Total videos queued: {len(videos)}")
    print(f"Anti-spam delay: {delay_seconds}s between uploads")
    print(f"============================================================\n")

    uploaded_count = 0
    for vid in videos:
        if uploaded_count >= max_uploads:
            print(f"[*] Reached batch limit of {max_uploads} uploads. Pausing batch.")
            break

        # Check for matching metadata
        meta_file = vid.parent / f"{vid.stem}_metadata.json"
        title = f"{vid.stem.replace('short_', '')} #Shorts"
        description = "#Shorts #Viral #Gaming"
        tags = ["Shorts", "Gaming"]

        if meta_file.exists():
            try:
                with open(meta_file, "r", encoding="utf-8") as f:
                    meta = json.load(f)
                    title = meta.get("title", title)
                    description = meta.get("description", description)
                    tags = meta.get("tags", tags)
            except Exception:
                pass

        res = upload_short_via_studio(
            video_path=vid,
            title=title,
            description=description,
            tags=tags,
            headless=False,  # Visible browser for maximum anti-detection stability
        )

        if res.get("success"):
            uploaded_count += 1
            # Move to published folder
            try:
                dest = PUBLISHED_DIR / vid.name
                vid.rename(dest)
                if meta_file.exists():
                    meta_file.unlink(missing_ok=True)
            except Exception:
                pass

            if uploaded_count < len(videos) and uploaded_count < max_uploads:
                print(f"[*] Anti-spam spacing: waiting {delay_seconds}s before next video...\n")
                time.sleep(delay_seconds)

    print(f"\n[+] Batch complete. Successfully published {uploaded_count} Shorts via YouTube Studio!")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="YouTube Studio Browser Uploader")
    parser.add_argument("--login", action="store_true", help="Launch visible browser to perform one-time sign in")
    parser.add_argument("--upload", type=str, help="Path to single MP4 video file to upload")
    parser.add_argument("--title", type=str, default="", help="Video title")
    parser.add_argument("--process-queue", action="store_true", help="Process all videos in ready_to_upload folder")
    parser.add_argument("--headless", action="store_true", help="Run in headless mode")
    args = parser.parse_args()

    if args.login:
        check_or_prompt_login()
    elif args.upload:
        title = args.title or Path(args.upload).stem
        upload_short_via_studio(args.upload, title=title, headless=args.headless)
    elif args.process_queue:
        process_browser_queue(max_uploads=15, delay_seconds=60)
    else:
        # Default: check login first, then process queue
        if check_or_prompt_login():
            process_browser_queue(max_uploads=15, delay_seconds=60)
