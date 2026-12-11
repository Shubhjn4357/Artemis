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


def test_durable_local_dir_cache_and_hindi_vocabulary_json_are_verified(tmp_path: Path):
    repo = tmp_path / "models" / "collabora--faster-whisper-small-hindi"
    snapshot = repo
    snapshot.mkdir(parents=True)
    (snapshot / "model.bin").write_bytes(b"local-model")
    (snapshot / "config.json").write_text("{}", encoding="utf-8")
    (snapshot / "tokenizer.json").write_text("{}", encoding="utf-8")
    (snapshot / "vocabulary.json").write_text("{}", encoding="utf-8")
    (repo / ".cache" / "huggingface" / "download").mkdir(parents=True)
    (repo / ".cache" / "huggingface" / "download" / "stale-optional-file.incomplete").write_bytes(b"")

    result = inspect_cached_model("collabora/faster-whisper-small-hindi", tmp_path)

    assert result["complete"] is True
    assert result["path"] == str(snapshot)
    assert result["file_count"] == 5
    assert result["incomplete_download_count"] == 1


def test_durable_model_is_in_cache_inventory(tmp_path: Path, monkeypatch):
    import src.web_studio.hf_gpu_service as gpu

    repo = tmp_path / "models" / "collabora--faster-whisper-small-hindi"
    snapshot = repo
    snapshot.mkdir(parents=True)
    for filename, content in {
        "model.bin": "weights",
        "config.json": "{}",
        "tokenizer.json": "{}",
        "vocabulary.json": "{}",
    }.items():
        (snapshot / filename).write_text(content, encoding="utf-8")
    monkeypatch.setattr(gpu, "get_hf_cache_dir", lambda: tmp_path)

    status = gpu.get_storage_bucket_info()

    assert "collabora/faster-whisper-small-hindi" in status["cached_models"]
    installed = {row["model_id"]: row for row in status["installed_model_inventory"]}
    assert installed["collabora/faster-whisper-small-hindi"]["complete"] is True


def test_selected_model_setting_is_read_from_configured_workspace(tmp_path: Path, monkeypatch):
    import src.web_studio.hf_gpu_service as gpu

    monkeypatch.setattr(gpu, "WORKSPACE_DIR", tmp_path)
    (tmp_path / "local_models_config.json").write_text(
        json.dumps({"category_models": {"speech": "collabora/faster-whisper-small-hindi"}}),
        encoding="utf-8",
    )

    assert gpu.get_configured_local_model("speech") == "collabora/faster-whisper-small-hindi"


def test_model_download_writes_plain_files_to_durable_local_dir(tmp_path: Path, monkeypatch):
    import huggingface_hub
    import src.web_studio.hf_gpu_service as gpu

    def fake_snapshot_download(*, repo_id: str, local_dir: str):
        dest = Path(local_dir)
        dest.mkdir(parents=True, exist_ok=True)
        for filename, content in {
            "model.bin": "weights",
            "config.json": "{}",
            "tokenizer.json": "{}",
            "vocabulary.json": "{}",
        }.items():
            (dest / filename).write_text(content, encoding="utf-8")
        return str(dest)

    monkeypatch.setattr(gpu, "get_hf_cache_dir", lambda: tmp_path)
    monkeypatch.setattr(gpu, "is_persistent_model_storage_mounted", lambda: True)
    monkeypatch.setattr(huggingface_hub, "snapshot_download", fake_snapshot_download)

    result = gpu.download_model_runtime("collabora/faster-whisper-small-hindi")

    assert result["ok"] is True
    assert result["integrity"]["complete"] is True
    assert result["local_path"] == str(tmp_path / "models" / "collabora--faster-whisper-small-hindi")
    assert "collabora/faster-whisper-small-hindi" in result["storage"]["cached_models"]
