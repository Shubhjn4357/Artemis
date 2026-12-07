"""
Unit tests for ArtemisStudio Inbuilt Queue Engine, Worker, and Optimization Endpoints.
"""

from __future__ import annotations

import time
import pytest
from starlette.testclient import TestClient

from src.web_studio.queue_manager import BackgroundTaskQueue, task_queue
from src.web_studio.server import app


@pytest.fixture
def client():
    return TestClient(app)


def test_queue_status_and_telemetry(client):
    res = client.get("/api/queue/status")
    assert res.status_code == 200
    data = res.json()
    assert "status" in data
    assert "concurrency" in data
    assert "queued_jobs" in data
    assert "running_jobs" in data
    assert "completed_jobs" in data
    assert "hardware" in data
    assert "recent_jobs" in data


def test_queue_pause_and_resume_lifecycle(client):
    # Pause queue
    p_res = client.post("/api/queue/pause")
    assert p_res.status_code == 200
    assert p_res.json()["status"] == "paused"

    # Status reflects paused
    s_res = client.get("/api/queue/status")
    assert s_res.status_code == 200
    assert s_res.json()["status"] == "paused"

    # Resume queue
    r_res = client.post("/api/queue/resume")
    assert r_res.status_code == 200
    assert r_res.json()["status"] == "running"

    # Status reflects running
    s_res2 = client.get("/api/queue/status")
    assert s_res2.status_code == 200
    assert s_res2.json()["status"] == "running"


def test_custom_job_enqueue_cancel_and_retry(client):
    # Pause queue first so job remains queued for cancellation test
    client.post("/api/queue/pause")

    # Enqueue a custom dummy job
    payload = {
        "job_type": "custom_transcode",
        "params": {"file": "sample.mp4", "codec": "h264"},
        "priority": 8,
        "title": "Optimized Transcode Test",
    }
    res = client.post("/api/queue/jobs", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "enqueued"
    job_id = data["job"]["id"]

    # Verify retrieval
    get_res = client.get(f"/api/queue/jobs/{job_id}")
    assert get_res.status_code == 200
    job_data = get_res.json()
    assert job_data["id"] == job_id
    assert job_data["type"] == "custom_transcode"

    # Cancel job while it is queued
    c_res = client.post(f"/api/queue/jobs/{job_id}/cancel")
    assert c_res.status_code == 200
    assert c_res.json()["status"] == "cancelled"

    # Retry job
    rt_res = client.post(f"/api/queue/jobs/{job_id}/retry")
    assert rt_res.status_code == 200
    assert rt_res.json()["status"] == "re-enqueued"
    new_job_id = rt_res.json()["job"]["id"]
    assert new_job_id != job_id

    # Verify job listing
    list_res = client.get("/api/queue/jobs")
    assert list_res.status_code == 200
    jobs = list_res.json()["jobs"]
    job_ids = [j["id"] for j in jobs]
    assert new_job_id in job_ids

    # Resume queue
    client.post("/api/queue/resume")


def test_queue_clear_completed(client):
    res = client.post("/api/queue/clear")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "cleared"
    assert "purged_count" in data


def test_isolated_queue_worker_execution():
    """Validates worker concurrency and handler execution using an isolated queue instance."""
    executed = []

    def mock_handler(params):
        executed.append(params.get("val"))
        time.sleep(0.05)
        return {"result": params.get("val") * 2}

    test_q = BackgroundTaskQueue(concurrency=1)
    test_q.register_handler("math_doubler", mock_handler)
    test_q.start_workers()

    j1 = test_q.enqueue_job("math_doubler", {"val": 5}, priority=5)
    j2 = test_q.enqueue_job("math_doubler", {"val": 10}, priority=1)  # higher priority

    # Wait for completion
    timeout = 6.0
    start = time.time()
    while time.time() - start < timeout:
        job1 = test_q.get_job(j1["id"])
        job2 = test_q.get_job(j2["id"])
        if job1 and job1["status"] == "completed" and job2 and job2["status"] == "completed":
            break
        time.sleep(0.05)

    test_q.stop_workers()

    assert 10 in executed
    assert 5 in executed
