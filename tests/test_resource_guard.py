"""
Unit Tests for Windows 11 Memory & Thermal Guard Utility.
Tests physical RAM reading, tier detection, working set reclamation, and stage telemetry.
"""

import unittest
from utils.resource_guard import (
    ResourceGuard,
    get_available_memory_mb,
    get_thermal_load_status,
    detect_pressure_tier,
    reclaim_memory,
    ensure_safe_memory,
    TIER_NORMAL,
    TIER_TIGHT,
    TIER_CRITICAL
)


class TestResourceGuard(unittest.TestCase):
    """Test suite for ResourceGuard memory and thermal telemetry."""

    def test_get_available_memory(self):
        """Verifies available physical RAM is read accurately as positive float in MB."""
        free_mb = get_available_memory_mb()
        self.assertIsInstance(free_mb, float)
        self.assertGreater(free_mb, 100.0)

    def test_thermal_load_status(self):
        """Verifies CPU and clock frequency tracking for throttling detection."""
        status = get_thermal_load_status()
        self.assertIn("cpu_percent", status)
        self.assertIn("current_freq_mhz", status)
        self.assertIn("max_freq_mhz", status)
        self.assertIn("throttled", status)
        self.assertIsInstance(status["throttled"], bool)

    def test_pressure_tier_thresholds(self):
        """Verifies NORMAL, TIGHT, and CRITICAL tier classifications and recommendations."""
        # NORMAL tier (>= 800 MB)
        tier, rec = detect_pressure_tier(1000.0)
        self.assertEqual(tier, TIER_NORMAL)
        self.assertEqual(rec["concurrency"], 2)
        self.assertEqual(rec["cpu_threads"], 4)
        self.assertEqual(rec["beam_size"], 3)

        # TIGHT tier (300 - 800 MB)
        tier, rec = detect_pressure_tier(500.0)
        self.assertEqual(tier, TIER_TIGHT)
        self.assertEqual(rec["concurrency"], 1)
        self.assertEqual(rec["cpu_threads"], 3)
        self.assertEqual(rec["beam_size"], 2)

        # CRITICAL tier (< 300 MB)
        tier, rec = detect_pressure_tier(200.0)
        self.assertEqual(tier, TIER_CRITICAL)
        self.assertEqual(rec["concurrency"], 1)
        self.assertEqual(rec["cpu_threads"], 2)
        self.assertEqual(rec["beam_size"], 1)

    def test_reclaim_memory_execution(self):
        """Verifies multi-gen GC and Win32 EmptyWorkingSet execute without errors."""
        res = reclaim_memory()
        self.assertIn("pre_mb", res)
        self.assertIn("post_mb", res)
        self.assertIn("freed_mb", res)
        self.assertGreaterEqual(res["freed_mb"], 0.0)

    def test_stage_context_manager(self):
        """Verifies ResourceGuard.stage context manager yields profile and reclaims on exit."""
        executed = False
        with ResourceGuard.stage("test_stage", watchdog_interval=1.0, ensure_safe=False) as profile:
            self.assertEqual(profile["stage"], "test_stage")
            self.assertIn(profile["tier"], [TIER_NORMAL, TIER_TIGHT, TIER_CRITICAL])
            self.assertIn(profile["concurrency"], [1, 2])
            executed = True

        self.assertTrue(executed)

    def test_guard_stage_decorator(self):
        """Verifies @ResourceGuard.guard_stage decorator functionality."""
        @ResourceGuard.guard_stage("decorated_test", ensure_safe=False)
        def sample_worker(val: int) -> int:
            return val * 2

        result = sample_worker(21)
        self.assertEqual(result, 42)


if __name__ == "__main__":
    unittest.main()
