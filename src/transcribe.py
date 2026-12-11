"""
Multilingual & Hinglish Transcription Engine.
Uses native CTranslate2 int8 models optimized for 8GB RAM Intel Core i5-1135G7 (4 cores, CPU-only).
Releases model weights immediately via gc.collect() to prevent RAM pressure.
"""

import gc
import json
from pathlib import Path
from typing import Optional

# Compatibility fix: PyAV 14+ removed 'metadata_errors' which faster-whisper passes
try:
    import av
    _orig_av_open = av.open
    def _safe_av_open(*args, **kwargs):
        kwargs.pop("metadata_errors", None)
        return _orig_av_open(*args, **kwargs)
    av.open = _safe_av_open
except Exception:
    pass

from faster_whisper import WhisperModel
from src.config import WORKSPACE_DIR
from src.hinglish_utils import clean_hinglish_text


# CTranslate2 int8 Model Mapping
MODEL_MAP = {
    "hinglish": ("MSpider3/whisper-hindi2hinglish-swift-ct2", "en"),
    "en": ("Systran/faster-whisper-small", "en"),
    "hi": ("collabora/faster-whisper-small-hindi", "hi"),
    "auto": ("Systran/faster-whisper-small", None),
}


def resolve_cached_whisper_model(model_id: str) -> str:
    """Resolve a CTranslate2 model to a complete local snapshot; never download on inference."""
    candidate = Path(model_id).expanduser()
    if candidate.is_dir():
        return str(candidate.resolve())
    aliases = {
        "tiny": "Systran/faster-whisper-tiny",
        "base": "Systran/faster-whisper-base",
        "small": "Systran/faster-whisper-small",
        "medium": "Systran/faster-whisper-medium",
        "large-v3": "Systran/faster-whisper-large-v3",
    }
    repo_id = aliases.get(model_id, model_id)
    from src.web_studio.hf_gpu_service import inspect_cached_model
    integrity = inspect_cached_model(repo_id)
    if not integrity["complete"]:
        missing = ", ".join(integrity.get("missing") or ["model snapshot"])
        raise RuntimeError(f"Whisper model {repo_id} is not fully cached ({missing}); inference did not download files.")
    return str(integrity["path"])


def format_srt_timestamp(seconds: float) -> str:
    """
    Formats seconds into standard SRT timestamp format (HH:MM:SS,mmm).
    
    Args:
        seconds: Time offset in seconds.
        
    Returns:
        str: Formatted SRT timestamp string.
    """
    hrs = int(seconds // 3600)
    mins = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    msecs = int(round((seconds - int(seconds)) * 1000))
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{msecs:03d}"


def transcribe_video(
    video_or_audio_path: Path,
    lang_mode: str = "hinglish",
    model_size: Optional[str] = None
) -> tuple[dict, Path, Path]:
    """
    Performs speech transcription with word-level timestamps using native CTranslate2 int8.
    Strictly optimized for 8GB RAM & 4-core CPU without PyTorch transformers overhead.
    
    Args:
        video_or_audio_path: Media file to transcribe.
        lang_mode: Language mode ('auto', 'en', 'hi', 'hinglish').
        model_size: Optional override for model ID / size.
        
    Returns:
        tuple[dict, Path, Path]: (transcript_data, json_path, srt_path)
    """
    lang_key = (lang_mode or "hinglish").lower().strip()
    if lang_key not in MODEL_MAP:
        lang_key = "hinglish"

    default_model_id, lang_code = MODEL_MAP[lang_key]
    model_id = model_size if model_size else default_model_id
    if model_size is None:
        try:
            from src.web_studio.hf_gpu_service import get_configured_local_model, inspect_cached_model
            selected_speech_model = get_configured_local_model("speech")
            if selected_speech_model and inspect_cached_model(selected_speech_model).get("complete"):
                model_id = selected_speech_model
                if "hindi" in selected_speech_model.lower():
                    lang_code = "hi"
        except Exception:
            pass

    local_model_path = resolve_cached_whisper_model(model_id)
    print(f"[Transcribe] Loading verified local CTranslate2 int8: '{model_id}' (cpu_threads=4, num_workers=1)...")
    print(f"[Transcribe] Mode: '{lang_key}' | Inference language: {lang_code}")

    hinglish_prompt = (
        "Main tumhare liye ek super AI tool leke aaya hoon jo free mein locally 8GB RAM mein chalega, "
        "internet par GitHub, FreeVideo, Python, software, RTX GPU."
    )

    model = WhisperModel(
        local_model_path,
        device="cpu",
        compute_type="int8",
        cpu_threads=4,
        num_workers=1
    )

    try:
        segments_iter, info = model.transcribe(
            str(video_or_audio_path),
            language=lang_code,
            beam_size=5,
            temperature=0.0,
            word_timestamps=True,
            vad_filter=True,
            vad_parameters=dict(min_silence_duration_ms=400),
            condition_on_previous_text=False,
            initial_prompt=hinglish_prompt if lang_key == "hinglish" else None,
        )
        segments = list(segments_iter)
        detected_lang = getattr(info, "language", lang_code or "auto")
        print(f"[Transcribe] Detected spoken language: {detected_lang}")

        # Prioritize Hinglish: if auto mode detects Hindi/Urdu, re-run with Hinglish CT2 model
        if lang_key == "auto" and detected_lang in ("hi", "ur") and not model_size:
            del model
            gc.collect()
            lang_key = "hinglish"
            hi_model_id, hi_code = MODEL_MAP["hinglish"]
            print(f"[Transcribe] Prioritizing Hinglish CT2 model '{hi_model_id}' for '{detected_lang}' speech...")
            hi_model_path = resolve_cached_whisper_model(hi_model_id)
            model = WhisperModel(hi_model_path, device="cpu", compute_type="int8", cpu_threads=4, num_workers=1)
            segments_iter, info = model.transcribe(
                str(video_or_audio_path),
                language=hi_code,
                beam_size=5,
                temperature=0.0,
                word_timestamps=True,
                vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=400),
                condition_on_previous_text=False,
                initial_prompt=hinglish_prompt,
            )
            segments = list(segments_iter)

        word_items = []
        segment_items = []
        srt_lines = []
        srt_idx = 1

        for seg in segments:
            seg_text = seg.text.strip()
            if lang_key == "hinglish":
                seg_text = clean_hinglish_text(seg_text)

            seg_words = []
            if seg.words:
                for w in seg.words:
                    w_text = w.word.strip()
                    if lang_key == "hinglish":
                        w_text = clean_hinglish_text(w_text)

                    if w_text:
                        w_dict = {
                            "word": w_text,
                            "start": round(w.start, 3),
                            "end": round(w.end, 3),
                            "probability": round(getattr(w, "probability", 1.0), 3)
                        }
                        seg_words.append(w_dict)
                        word_items.append(w_dict)

            segment_items.append({
                "id": seg.id,
                "start": round(seg.start, 3),
                "end": round(seg.end, 3),
                "text": seg_text,
                "words": seg_words
            })

            # Generate SRT block
            start_ts = format_srt_timestamp(seg.start)
            end_ts = format_srt_timestamp(seg.end)
            srt_lines.append(f"{srt_idx}\n{start_ts} --> {end_ts}\n{seg_text}\n")
            srt_idx += 1

        transcript_data = {
            "language_mode": lang_key,
            "detected_language": detected_lang,
            "duration": round(getattr(info, "duration", 0.0), 2),
            "segments": segment_items,
            "words": word_items
        }

        # Save JSON
        json_path = WORKSPACE_DIR / "transcription.json"
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(transcript_data, f, ensure_ascii=False, indent=2)

        # Save SRT
        srt_path = WORKSPACE_DIR / "transcription.srt"
        with open(srt_path, "w", encoding="utf-8") as f:
            f.write("\n".join(srt_lines))

        print(f"[Transcribe] Exported {len(word_items)} words to {json_path.name} & {srt_path.name}")
        return transcript_data, json_path, srt_path

    finally:
        # Immediate memory release for 8GB RAM profile
        del model
        gc.collect()
