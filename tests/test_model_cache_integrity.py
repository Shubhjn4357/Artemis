import json
from pathlib import Path

from src.web_studio.hf_gpu_service import inspect_cached_model
from src.transcribe import resolve_cached_whisper_model


def _make_snapshot(cache_root: Path, model_id: str = "Example/Story") -> Path:
    repo = cache_root / "hub" / f"models--{model_id.replace('/', '--')}"
    snapshot = repo / "snapshots" / "rev-1"
    (repo / "refs").mkdir(parents=True)
    (repo / "refs" / "main").write_text("rev-1", encoding="utf-8")
    snapshot.mkdir(parents=True)
    (snapshot / "config.json").write_text("{}", encoding="utf-8")
    (snapshot / "tokenizer_config.json").write_text("{}", encoding="utf-8")
    (snapshot / "tokenizer.json").write_text("{}", encoding="utf-8")
    (snapshot / "model.safetensors.index.json").write_text(
        json.dumps({"weight_map": {"layer.weight": "model-00001-of-00002.safetensors", "next.weight": "model-00002-of-00002.safetensors"}}),
        encoding="utf-8",
    )
    (snapshot / "model-00001-of-00002.safetensors").write_bytes(b"weights-1")
    return snapshot


def test_cache_is_complete_only_when_every_indexed_weight_shard_exists(tmp_path: Path):
    snapshot = _make_snapshot(tmp_path)

    incomplete = inspect_cached_model("Example/Story", tmp_path)
    assert incomplete["cached"] is True
    assert incomplete["complete"] is False
    assert any("model-00002-of-00002.safetensors" in item for item in incomplete["missing"])

    (snapshot / "model-00002-of-00002.safetensors").write_bytes(b"weights-2")
    complete = inspect_cached_model("Example/Story", tmp_path)
    assert complete["complete"] is True
    assert complete["file_count"] == 6
    assert complete["size_bytes"] > 0


def test_uncached_model_is_not_reported_as_downloaded(tmp_path: Path):
    result = inspect_cached_model("Example/Missing", tmp_path)
    assert result["cached"] is False
    assert result["complete"] is False
    assert result["missing"] == ["snapshot"]


def test_whisper_resolver_uses_verified_cache_and_refuses_missing_models(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("HF_HOME", str(tmp_path))
    repo = tmp_path / "hub" / "models--Systran--faster-whisper-base"
    snapshot = repo / "snapshots" / "rev-whisper"
    (repo / "refs").mkdir(parents=True)
    (repo / "refs" / "main").write_text("rev-whisper", encoding="utf-8")
    snapshot.mkdir(parents=True)
    (snapshot / "model.bin").write_bytes(b"local-model")
    (snapshot / "config.json").write_text("{}", encoding="utf-8")
    (snapshot / "tokenizer.json").write_text("{}", encoding="utf-8")
    (snapshot / "vocabulary.txt").write_text("token", encoding="utf-8")

    assert resolve_cached_whisper_model("base") == str(snapshot)
    try:
        resolve_cached_whisper_model("small")
    except RuntimeError as exc:
        assert "did not download" in str(exc)
    else:
        raise AssertionError("Missing Whisper model should fail without trying a network download")


def test_download_cache_dir_layout_and_hindi_vocabulary_json_are_verified(tmp_path: Path):
    repo = tmp_path / "models--collabora--faster-whisper-small-hindi"
    snapshot = repo / "snapshots" / "rev-hindi"
    (repo / "refs").mkdir(parents=True)
    (repo / "refs" / "main").write_text("rev-hindi", encoding="utf-8")
    snapshot.mkdir(parents=True)
    (snapshot / "model.bin").write_bytes(b"local-model")
    (snapshot / "config.json").write_text("{}", encoding="utf-8")
    (snapshot / "tokenizer.json").write_text("{}", encoding="utf-8")
    (snapshot / "vocabulary.json").write_text("{}", encoding="utf-8")
    (repo / "blobs").mkdir()
    (repo / "blobs" / "stale-optional-file.incomplete").write_bytes(b"")

    result = inspect_cached_model("collabora/faster-whisper-small-hindi", tmp_path)

    assert result["complete"] is True
    assert result["path"] == str(snapshot)
    assert result["file_count"] == 4
    assert result["incomplete_download_count"] == 1
