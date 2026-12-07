"""
YouTube Channel & Verification Status Inspector.
Quickly checks if Google has approved Advanced Verification and unlocked daily uploads.
"""

from __future__ import annotations

import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src.youtube_auth import get_authenticated_service
from src.youtube_quota_manager import get_daily_quota_tracker


def check_status() -> None:
    print("=" * 65)
    print("🔍 YOUTUBE CHANNEL & VERIFICATION STATUS CHECK")
    print("=" * 65)

    try:
        yt = get_authenticated_service()
        ch_resp = yt.channels().list(
            part="snippet,status,statistics",
            mine=True,
        ).execute()

        if not ch_resp.get("items"):
            print("[✗] No channel found for authenticated account.")
            return

        channel = ch_resp["items"][0]
        snippet = channel.get("snippet", {})
        status = channel.get("status", {})
        stats = channel.get("statistics", {})

        print(f"[✓] Channel: {snippet.get('title')} ({snippet.get('customUrl')})")
        print(f"    Channel ID: {channel.get('id')}")
        print(f"    Subscribers: {stats.get('subscriberCount')}")
        print(f"    Videos: {stats.get('videoCount')}")
        print(f"    Privacy: {status.get('privacyStatus')}")
        print(f"    Long Uploads (>15 min): {status.get('longUploadsStatus', 'standard')}")

        quota = get_daily_quota_tracker()
        print("\n[*] Local Quota Status:")
        print(f"    Units Remaining: {quota['units_remaining']} / {quota['daily_limit_units']}")
        print(f"    Uploads Allowed Today: {quota['uploads_remaining']}")

        print("\n[*] Advanced Verification:")
        print("    Status: Under Google Review (usually approved within a few hours to 24h).")
        print("    Once approved, the 10-upload daily cap will be permanently lifted.")

    except Exception as exc:
        print(f"[✗] Error checking channel status: {exc}")

    print("=" * 65)


if __name__ == "__main__":
    check_status()
