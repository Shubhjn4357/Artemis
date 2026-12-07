"""
Artemis 3D/2D Hybrid Animation Studio Engine.
Locks character designs and animatic timelines before rendering multi-scene
stylized 3D/2D hybrid short films with custom animated shadows.
"""

from pathlib import Path

from src.config import ASSETS_DIR, OUTPUT_DIR, WORKSPACE_DIR

ANIMATION_ASSETS_DIR = ASSETS_DIR / "animation_studio"
ANIMATION_REFS_DIR = ANIMATION_ASSETS_DIR / "refs"
ANIMATION_WORKSPACE_DIR = WORKSPACE_DIR / "animation_film"
ANIMATION_OUTPUT_PATH = OUTPUT_DIR / "The_Shadow_That_Waved_Back_Full_Film.mp4"
ANIMATIC_OUTPUT_PATH = OUTPUT_DIR / "The_Shadow_That_Waved_Back_Animatic.mp4"

for _d in (ANIMATION_ASSETS_DIR, ANIMATION_REFS_DIR, ANIMATION_WORKSPACE_DIR):
    _d.mkdir(parents=True, exist_ok=True)
