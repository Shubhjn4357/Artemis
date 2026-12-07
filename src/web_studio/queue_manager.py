"""
Background Task Worker Queue and Batch Job Processor.
Executes render jobs, pipeline runs, and multi-clip exports in sequence while enforcing
a strict <8GB RAM memory ceiling on Windows 11 CPU via ResourceGuard and real-time WebSockets.
"""

from __future__ import annotations

import json
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from queue import Empty, PriorityQueue
from typing import Any, Callable, Dict, List, Optional

from src.config import OUTPUT_DIR, WORKSPACE_DIR
from utils.resource_guard import ensure_safe_memory, reclaim_memory

QUEUE_FILE = WORKSPACE_DIR / "queue_jobs.json"


class BackgroundTaskQueue:
    """
    Thread-safe FIFO/Priority task queue managing background video processing jobs.
    Enforces concurrency=1 to guarantee system stays strictly within 8GB RAM profile.
    """

    def __init__(self, broadcaster: Optional[Any] = None, concurrency: int = 1, auto_start: bool = True):
        self.broadcaster = broadcaster
        self.concurrency = concurrency
        self._lock = threading.Lock()
        self._jobs: Dict[str, Dict[str, Any]] = {}
        self._queue: PriorityQueue = PriorityQueue()
        self._running = False
        self._paused = False
        self._worker_thread: Optional[threading.Thread] = None
        self._current_job_id: Optional[str] = None
        self._handlers: Dict[str, Callable] = {}
        self._load_jobs_store()
        if auto_start:
            self._start_worker()

    def start_workers(self):
        self._start_worker()

    def stop_workers(self):
        self._running = False
        if self._worker_thread and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=0.5)

    def set_broadcaster(self, broadcaster: Any):
        self.broadcaster = broadcaster

    def register_handler(self, job_type: str, handler: Callable):
        self._handlers[job_type] = handler

    def _load_jobs_store(self):
        """Loads persistent job records from workspace JSON, auto-cancelling interrupted runs."""
        if not QUEUE_FILE.exists():
            return
        try:
            with open(QUEUE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                jobs, changed = {}, False
                for j in data.get("jobs", []):
                    # Auto-cancel orphaned running or queued jobs after server restart
                    if j.get("status") in ("running", "queued", "pending", "processing"):
                        j["status"] = "cancelled"
                        j["error"] = j["message"] = "Auto-cancelled: server was closed or restarted"
                        j["completed_at"] = datetime.now().isoformat()
                        changed = True
                    jobs[j["id"]] = j
                self._jobs = jobs
                if changed:
                    self._save_jobs_store()
        except Exception:
            self._jobs = {}

    def _save_jobs_store(self):
        """Persists current state of all jobs into workspace JSON."""
        WORKSPACE_DIR.mkdir(parents=True, exist_ok=True)
        with open(QUEUE_FILE, "w", encoding="utf-8") as f:
            json.dump({
                "jobs": list(self._jobs.values())[-100:],  # keep last 100
                "updated_at": datetime.now().isoformat()
            }, f, indent=2)

    def _start_worker(self):
        """Launches dedicated background consumer thread."""
        if self._worker_thread and self._worker_thread.is_alive():
            return
        self._running = True
        self._worker_thread = threading.Thread(target=self._worker_loop, daemon=True)
        self._worker_thread.start()

    def _worker_loop(self):
        """Main consumer loop executing queued tasks one by one."""
        while self._running:
            if self._paused:
                time.sleep(0.2)
                continue
            try:
                priority, entry_time, job_id = self._queue.get(timeout=0.2)
            except Empty:
                continue

            if self._paused:
                self._queue.put((priority, entry_time, job_id))
                time.sleep(0.2)
                continue

            with self._lock:
                job = self._jobs.get(job_id)
                if not job or job.get("status") == "cancelled":
                    self._queue.task_done()
                    continue
                job["status"] = "running"
                job["started_at"] = datetime.now().isoformat()
                self._current_job_id = job_id
                self._save_jobs_store()

            self._broadcast_event("job_started", job)

            # Enforce safe physical RAM before processing
            ensure_safe_memory(target_recovery_mb=350.0)

            handler = self._handlers.get(job["type"])
            try:
                if not handler:
                    raise ValueError(f"No registered handler for job type '{job['type']}'")

                def _progress_cb(pct: float, msg: str):
                    with self._lock:
                        job["progress"], job["message"] = pct, msg
                    self._broadcast_event("job_progress", {"job_id": job_id, "progress": pct, "message": msg})

                try:
                    result = handler(job["params"], _progress_cb)
                except TypeError:
                    result = handler(job["params"])

                with self._lock:
                    job["status"], job["progress"] = "completed", 100.0
                    job["completed_at"], job["result"] = datetime.now().isoformat(), result
                    self._save_jobs_store()
                self._broadcast_event("job_completed", {"job_id": job_id, "result": result})

            except Exception as e:
                with self._lock:
                    job["status"], job["error"] = "failed", str(e)
                    job["completed_at"] = datetime.now().isoformat()
                    self._save_jobs_store()
                self._broadcast_event("job_failed", {"job_id": job_id, "error": str(e)})

            finally:
                with self._lock:
                    self._current_job_id = None
                self._queue.task_done()
                reclaim_memory()

    def _broadcast_event(self, event_type: str, data: Dict[str, Any]):
        if self.broadcaster:
            try:
                self.broadcaster.broadcast(event_type, data)
            except Exception:
                pass

    def enqueue_job(
        self,
        job_type: str,
        params: Dict[str, Any],
        priority: int = 5,
        title: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Submits a new job into the worker queue."""
        job_id = f"job_{uuid.uuid4().hex[:10]}"
        job = {
            "id": job_id, "type": job_type, "title": title or f"{job_type.title()} Task",
            "params": params, "priority": priority, "status": "queued", "progress": 0.0,
            "message": "Queued for processing...", "created_at": datetime.now().isoformat(),
            "started_at": None, "completed_at": None, "result": None, "error": None,
        }
        with self._lock:
            self._jobs[job_id] = job
            self._save_jobs_store()

        self._queue.put((priority, time.time(), job_id))
        self._broadcast_event("job_queued", job)
        return job

    def get_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves details and status of a single job."""
        with self._lock:
            return self._jobs.get(job_id)

    def list_jobs(self, status: Optional[str] = None) -> List[Dict[str, Any]]:
        """Lists active and past background jobs sorted by creation time."""
        with self._lock:
            all_jobs = list(self._jobs.values())
        if status:
            all_jobs = [j for j in all_jobs if j.get("status") == status]
        return sorted(all_jobs, key=lambda j: j.get("created_at", ""), reverse=True)

    def cancel_job(self, job_id: str) -> bool:
        """Cancels a queued or running job."""
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return False
            if job["status"] in ["completed", "failed", "cancelled"]:
                return False
            job["status"] = "cancelled"
            job["completed_at"] = datetime.now().isoformat()
            self._save_jobs_store()
        self._broadcast_event("job_cancelled", {"job_id": job_id})
        return True

    def pause(self) -> bool:
        self._paused = True
        self._broadcast_event("queue_paused", {"status": "paused"})
        return True

    def resume(self) -> bool:
        self._paused = False
        self._broadcast_event("queue_resumed", {"status": "running"})
        return True

    def is_paused(self) -> bool:
        return self._paused

    def retry_job(self, job_id: str) -> Optional[Dict[str, Any]]:
        """Re-enqueues a failed or cancelled job."""
        with self._lock:
            old = self._jobs.get(job_id)
            if not old:
                return None
            params = dict(old.get("params", {}))
            job_type = old["type"]
            title = old.get("title")
            priority = old.get("priority", 5)

        return self.enqueue_job(job_type, params, priority=priority, title=title)

    def clear_completed(self) -> int:
        """Removes all finished, failed, and cancelled jobs from persistence."""
        with self._lock:
            active = {k: v for k, v in self._jobs.items() if v["status"] in ["queued", "running"]}
            purged = len(self._jobs) - len(active)
            self._jobs = active
            self._save_jobs_store()
        return purged

    def auto_cancel_stale_jobs(self) -> int:
        """Auto-cancels any jobs marked running/queued that have no active worker thread."""
        with self._lock:
            cancelled = 0
            for j in self._jobs.values():
                if j.get("status") in ("running", "queued", "pending", "processing") and j["id"] != self._current_job_id:
                    j["status"], j["completed_at"] = "cancelled", datetime.now().isoformat()
                    j["error"] = j["message"] = "Auto-cancelled: server was closed or restarted"
                    cancelled += 1
            if cancelled:
                self._save_jobs_store()
            return cancelled

    def get_telemetry(self) -> Dict[str, Any]:
        """Provides full real-time telemetry on worker throughput and RAM headroom."""
        from utils.resource_guard import get_available_memory_mb, detect_pressure_tier
        with self._lock:
            all_jobs = list(self._jobs.values())
            running = [j for j in all_jobs if j["status"] == "running"]
            queued = [j for j in all_jobs if j["status"] == "queued"]
            completed = [j for j in all_jobs if j["status"] == "completed"]
            failed = [j for j in all_jobs if j["status"] == "failed"]

        tier_res = detect_pressure_tier()
        pressure_tier = tier_res[0] if isinstance(tier_res, tuple) else str(tier_res)

        mem_mb = round(get_available_memory_mb(), 1)
        st = "paused" if self._paused else "running"
        return {
            "status": st, "worker_status": st, "is_paused": self._paused,
            "concurrency_limit": 1, "concurrency": 1,
            "active_jobs_count": len(running), "running_jobs": len(running),
            "queued_jobs_count": len(queued), "queued_jobs": len(queued),
            "completed_jobs_count": len(completed), "completed_jobs": len(completed),
            "failed_jobs_count": len(failed), "failed_jobs": len(failed),
            "current_job": running[0] if running else None,
            "available_memory_mb": mem_mb, "pressure_tier": pressure_tier,
            "hardware": {"available_memory_mb": mem_mb, "pressure_tier": pressure_tier},
        }


# Global shared task queue instance
task_queue = BackgroundTaskQueue()
