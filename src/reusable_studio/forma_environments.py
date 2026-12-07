"""Forma 3D Environments, Mountains & Furniture Generator (Watertight .glb + .png)."""
from __future__ import annotations

from typing import Dict, List
from src.reusable_studio.forma_characters import run_forma_export

ENV_AND_FURNITURE_SCRIPTS: Dict[str, str] = {
    "env_mountain_3d": """
units("m")
ground = box(8.0, 5.0, 0.2) | move(0, 1.5, -0.1) | mat("valley", color=(0.14, 0.28, 0.22), roughness=0.85)
peak_center = cone(1.8, 0.08, 2.4, segs=8) | move(0, 2.6, 1.2) | mat("rock", color=(0.28, 0.34, 0.44), roughness=0.75)
snow_cap = cone(0.65, 0.04, 0.85, segs=8) | move(0, 2.6, 2.02) | mat("snow", color=(0.95, 0.97, 1.0), roughness=0.4)
peak_left = cone(1.5, 0.1, 1.9, segs=7) | move(-2.2, 2.9, 0.95) | mat("rock2", color=(0.22, 0.28, 0.38), roughness=0.8)
peak_right = cone(1.6, 0.1, 2.1, segs=7) | move(2.3, 2.8, 1.05) | mat("rock2", color=(0.24, 0.30, 0.40), roughness=0.8)
""",
    "furniture_desk_3d": """
units("m")
top = box(1.5, 0.72, 0.06) | bevel(all, 0.015) | move(0, 0, 0.75) | mat("oak", color=(0.55, 0.36, 0.20), roughness=0.45)
leg_l = box(0.06, 0.62, 0.72) | move(-0.66, 0, 0.36) | mat("steel", color=(0.15, 0.18, 0.24), metallic=0.7, roughness=0.3)
leg_r = box(0.06, 0.62, 0.72) | move(0.66, 0, 0.36) | mat("steel", color=(0.15, 0.18, 0.24), metallic=0.7, roughness=0.3)
monitor = box(0.72, 0.04, 0.42) | bevel(all, 0.01) | move(0, 0.14, 1.12) | mat("frame", color=(0.08, 0.10, 0.15), roughness=0.25)
screen = box(0.66, 0.01, 0.36) | move(0, 0.115, 1.12) | mat("glow", color=(0.22, 0.74, 0.97), roughness=0.1)
stand = cyl(0.04, 0.18) | move(0, 0.14, 0.87) | mat("steel", color=(0.2, 0.24, 0.3), metallic=0.8, roughness=0.25)
""",
    "furniture_sofa_3d": """
units("m")
base = box(1.9, 0.82, 0.28) | bevel(all, 0.04) | move(0, 0, 0.22) | mat("fabric", color=(0.24, 0.38, 0.32), roughness=0.7)
back = box(1.9, 0.22, 0.56) | bevel(all, 0.04) | move(0, 0.30, 0.54) | mat("fabric", color=(0.22, 0.35, 0.29), roughness=0.7)
arm_l = box(0.20, 0.82, 0.44) | bevel(all, 0.035) | move(-0.85, 0, 0.40) | mat("fabric", color=(0.20, 0.32, 0.27), roughness=0.7)
arm_r = box(0.20, 0.82, 0.44) | bevel(all, 0.035) | move(0.85, 0, 0.40) | mat("fabric", color=(0.20, 0.32, 0.27), roughness=0.7)
pillow = box(0.32, 0.16, 0.30) | bevel(all, 0.04) | rot(0, 15, 0) | move(-0.56, 0.10, 0.48) | mat("accent", color=(0.95, 0.65, 0.22), roughness=0.6)
""",
    "prop_plant_3d": """
units("m")
pot = cone(0.14, 0.20, 0.30) | bevel(top_rim, 0.015) | move(0, 0, 0.15) | mat("terracotta", color=(0.76, 0.36, 0.22), roughness=0.6)
stem = cyl(0.025, 0.36) | move(0, 0, 0.42) | mat("leaf", color=(0.14, 0.54, 0.28), roughness=0.5)
crown = sphere(0.22) | scale(1.1, 1.1, 0.8) | move(0, 0, 0.64) | mat("leaf", color=(0.18, 0.65, 0.34), roughness=0.5)
""",
}


def build_forma_environments() -> List[Dict[str, str]]:
    """Export 3D mountain & furniture .glb + .png assets via Forma."""
    return [run_forma_export(name, script) for name, script in ENV_AND_FURNITURE_SCRIPTS.items()]
