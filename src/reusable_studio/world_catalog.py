"""Reusable, deterministic world recipes for story scenes.

World recipes describe shared locations; renderers build/cache the geometry once
per episode and reuse it for every shot assigned to the same location.
"""
from __future__ import annotations

import hashlib
from typing import Any, Dict


WORLD_RECIPES: Dict[str, Dict[str, Any]] = {
    "city_street": {"world_id": "world:city-core", "biome": "city", "buildings": 16, "trees": 5, "weather": "clear"},
    "suburban_street": {"world_id": "world:suburban-block", "biome": "suburbs", "buildings": 9, "trees": 18, "weather": "clear"},
    "park": {"world_id": "world:woodland-park", "biome": "forest", "buildings": 2, "trees": 34, "weather": "clear"},
    "mountain_valley": {"world_id": "world:highland-valley", "biome": "snowy_peaks", "buildings": 0, "trees": 14, "weather": "snow"},
    # The existing authored station set is kept as the location; its platform
    # geometry is more useful than replacing it with generic procedural buildings.
    "train_station": None,
}


def reusable_world_plan(project_id: str, environment_id: str) -> Dict[str, Any] | None:
    """Return a repeatable per-project variation of a reusable location recipe."""
    recipe = WORLD_RECIPES.get(environment_id)
    if not recipe:
        return None
    digest = hashlib.sha256(f"{project_id}:{recipe['world_id']}".encode("utf-8")).digest()
    seed = int.from_bytes(digest[:4], "big") % 2_000_000_000 + 1
    return {"enabled": True, **recipe, "seed": seed, "variation": int.from_bytes(digest[4:6], "big")}
