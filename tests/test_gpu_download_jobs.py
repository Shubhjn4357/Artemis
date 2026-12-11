import time

from fastapi.testclient import TestClient

from src.web_studio import routes_gpu
from src.web_studio.server import app


def test_model_download_is_queued_and_status_is_pollable(monkeypatch):
    monkeypatch.setattr(routes_gpu, "download_model_runtime", lambda model_id: {
        "ok": True,
        "integrity": {"complete": True, "file_count": 5},
        "elapsed_sec": 0.01,
    })
    monkeypatch.setattr(
        "src.web_studio.hf_gpu_service.is_persistent_model_storage_mounted",
        lambda: True,
    )

    client = TestClient(app)
    started = client.post("/api/gpu/download", json={"model_id": "Qwen/Qwen2.5-1.5B-Instruct"})
    assert started.status_code == 200
    job_id = started.json()["job_id"]
    deadline = time.time() + 2
    status = None
    while time.time() < deadline:
        status = client.get(f"/api/gpu/download/{job_id}")
        if status.json().get("status") == "completed":
            break
        time.sleep(0.01)

    assert status is not None
    assert status.json()["status"] == "completed"
    assert status.json()["integrity"]["complete"] is True


def test_models_without_runtime_support_are_rejected(monkeypatch):
    monkeypatch.setattr(
        "src.web_studio.hf_gpu_service.is_persistent_model_storage_mounted",
        lambda: True,
    )
    response = TestClient(app).post("/api/gpu/download", json={"model_id": "sand-ai/MAGI-2-preview"})
    assert response.status_code == 400
    assert "No compatible Magi-2 model loader" in response.json()["detail"]
