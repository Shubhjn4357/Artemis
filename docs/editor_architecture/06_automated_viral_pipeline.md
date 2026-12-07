# 06. Automated Viral Reels Pipeline (Script -> Animate -> Design -> Rank -> Publish)

## End-to-End Automated Pipeline
1. **Script Writer (`virality_ranker.py`)**: Generates 3–5 hook variations + body beats + CTA from a topic, URL, or uploaded video transcript.
2. **Virality Hook Ranker & Scorer**: Scores every hook & full script on 5 dimensions (`0–100`):
   - `hook_strength` (pattern interrupt, curiosity gap, specificity)
   - `pacing_score` (cut density & beat cadence)
   - `visual_density` (motion/B-roll/caption synergy)
   - `retention_score` (open-loop payoff structure)
   - `cta_score` (comment/share/follow trigger)
   Ranks variants and auto-selects the top winner.
3. **Animator & Designer**: Maps winning script to timed `shots[]`, motion templates, LUT color preset, and captions.
4. **Custom Upload + Auto-Edit**: Users can drop any custom `.mp4/.mov/.webm` reel, auto-apply LUT + captions + keyframes, tweak any shot, and render.
5. **Auto-Publish**: One-click queue or publish to YouTube Shorts, Instagram Reels, TikTok, or Google Drive via `/api/social-hub/publish` and `/api/scheduler`.
