"""Forma 3D Character & Prop Generator (2 Distinct 3D Character Styles + Reusable Props)."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Dict, List

STUDIO_ASSETS_DIR = Path("export/forma/studio_assets")
FORMA_BIN = Path("vendor/forma/bin/forma.mjs")

# Style 1: 3D Stylized Stickman / Clay-Ink Character (articulated capsule limbs, spherical joints, expressive head)
STYLE_1_STICKMAN_FORMA = """
units("m")
head = sphere(0.21) | move(0, 0, 1.54) | mat("cream", color=(0.99, 0.89, 0.62), roughness=0.32)
neck = cyl(0.045, 0.10, segs=16) | move(0, 0, 1.32) | mat("cream", color=(0.99, 0.89, 0.62), roughness=0.35)
eye_l = sphere(0.032) | move(-0.072, -0.185, 1.57) | mat("ink", color=(0.06, 0.09, 0.16), roughness=0.15)
eye_r = sphere(0.032) | move(0.072, -0.185, 1.57) | mat("ink", color=(0.06, 0.09, 0.16), roughness=0.15)
brow_l = box(0.065, 0.02, 0.02) | rot(0, -10, 0) | move(-0.072, -0.195, 1.62) | mat("hair", color=(0.08, 0.10, 0.16), roughness=0.4)
brow_r = box(0.065, 0.02, 0.02) | rot(0, 10, 0) | move(0.072, -0.195, 1.62) | mat("hair", color=(0.08, 0.10, 0.16), roughness=0.4)
mouth = box(0.085, 0.02, 0.025) | bevel(all, 0.008) | move(0, -0.195, 1.47) | mat("lip", color=(0.75, 0.22, 0.25), roughness=0.3)
hair_base = sphere(0.20) | scale(1.05, 1.05, 0.65) | move(0, 0.03, 1.69) | mat("hair", color=(0.09, 0.12, 0.20), roughness=0.45)
hair_tuft = cone(0.11, 0.02, 0.16, segs=12) | rot(-25, 0, 12) | move(0.04, -0.08, 1.79) | mat("hair", color=(0.09, 0.12, 0.20), roughness=0.45)
torso = cyl(0.11, 0.50, segs=24) | move(0, 0, 1.04) | mat("shirt", color=(0.18, 0.42, 0.96), roughness=0.4)
collar = torus(0.09, 0.025) | move(0, 0, 1.28) | mat("accent", color=(0.98, 0.80, 0.08), roughness=0.35)
arm_l = cyl(0.040, 0.44, segs=16) | rot(0, 26, 0) | move(-0.23, 0, 1.07) | mat("limb", color=(0.10, 0.13, 0.20), roughness=0.4)
arm_r = cyl(0.040, 0.44, segs=16) | rot(0, -34, 0) | move(0.24, -0.03, 1.10) | mat("limb", color=(0.10, 0.13, 0.20), roughness=0.4)
hand_l = sphere(0.056) | move(-0.34, 0, 0.88) | mat("cream", color=(0.99, 0.89, 0.62), roughness=0.32)
hand_r = sphere(0.056) | move(0.36, -0.05, 0.92) | mat("cream", color=(0.99, 0.89, 0.62), roughness=0.32)
leg_l = cyl(0.048, 0.56, segs=16) | move(-0.095, 0, 0.46) | mat("limb", color=(0.10, 0.13, 0.20), roughness=0.4)
leg_r = cyl(0.048, 0.56, segs=16) | move(0.095, 0, 0.46) | mat("limb", color=(0.10, 0.13, 0.20), roughness=0.4)
shoe_l = box(0.11, 0.21, 0.09) | bevel(all, 0.025) | move(-0.095, -0.04, 0.14) | mat("shoe", color=(0.94, 0.27, 0.27), roughness=0.3)
shoe_r = box(0.11, 0.21, 0.09) | bevel(all, 0.025) | move(0.095, -0.04, 0.14) | mat("shoe", color=(0.94, 0.27, 0.27), roughness=0.3)
"""

# Style 2: Refined 3D Editorial Character (sculpted head, sleek glasses, layered hoodie/blazer, expressive hands, studio sneakers)
STYLE_2_EDITORIAL_FORMA = """
units("m")
head = box(0.32, 0.30, 0.34) | bevel(all, 0.08, segs=3) | move(0, 0, 1.56) | mat("skin", color=(0.98, 0.76, 0.52), roughness=0.35)
neck = cyl(0.06, 0.10, segs=16) | move(0, 0, 1.34) | mat("skin", color=(0.98, 0.76, 0.52), roughness=0.35)
eye_l = sphere(0.028) | move(-0.068, -0.148, 1.58) | mat("ink", color=(0.06, 0.09, 0.16), roughness=0.15)
eye_r = sphere(0.028) | move(0.068, -0.148, 1.58) | mat("ink", color=(0.06, 0.09, 0.16), roughness=0.15)
glasses = box(0.28, 0.03, 0.075) | bevel(all, 0.012) | move(0, -0.162, 1.58) | mat("visor", color=(0.22, 0.74, 0.97), roughness=0.12, metallic=0.7)
hair = box(0.35, 0.34, 0.13) | bevel(all, 0.05, segs=2) | move(0, 0.02, 1.75) | mat("hair", color=(0.07, 0.09, 0.16), roughness=0.5)
jacket = box(0.40, 0.24, 0.52) | bevel(all, 0.05, segs=2) | move(0, 0, 1.06) | mat("jacket", color=(0.45, 0.24, 0.92), roughness=0.38)
shirt_v = box(0.12, 0.03, 0.38) | bevel(all, 0.01) | move(0, -0.125, 1.12) | mat("shirt", color=(0.98, 0.98, 0.99), roughness=0.3)
tie = box(0.055, 0.035, 0.28) | move(0, -0.135, 1.08) | mat("accent", color=(0.98, 0.80, 0.08), roughness=0.25)
arm_l = box(0.11, 0.11, 0.44) | bevel(all, 0.035) | rot(0, 14, 0) | move(-0.28, 0, 1.06) | mat("jacket2", color=(0.40, 0.20, 0.84), roughness=0.38)
arm_r = box(0.11, 0.11, 0.44) | bevel(all, 0.035) | rot(-22, -16, 0) | move(0.28, -0.07, 1.09) | mat("jacket2", color=(0.40, 0.20, 0.84), roughness=0.38)
hand_l = sphere(0.052) | move(-0.33, 0, 0.83) | mat("skin", color=(0.98, 0.76, 0.52), roughness=0.35)
hand_r = sphere(0.052) | move(0.34, -0.14, 0.87) | mat("skin", color=(0.98, 0.76, 0.52), roughness=0.35)
leg_l = box(0.14, 0.15, 0.52) | bevel(all, 0.035) | move(-0.105, 0, 0.50) | mat("pants", color=(0.11, 0.15, 0.22), roughness=0.55)
leg_r = box(0.14, 0.15, 0.52) | bevel(all, 0.035) | move(0.105, 0, 0.50) | mat("pants", color=(0.11, 0.15, 0.22), roughness=0.55)
boot_l = box(0.16, 0.24, 0.11) | bevel(all, 0.03) | move(-0.105, -0.03, 0.18) | mat("boot", color=(0.97, 0.98, 0.99), roughness=0.25)
boot_r = box(0.16, 0.24, 0.11) | bevel(all, 0.03) | move(0.105, -0.03, 0.18) | mat("boot", color=(0.97, 0.98, 0.99), roughness=0.25)
"""

PROP_SCRIPTS: Dict[str, str] = {
    "smartphone_3d": 'body = box(0.16, 0.02, 0.30) | bevel(all, 0.015) | mat("dark", color=(0.06, 0.09, 0.16), metallic=0.7, roughness=0.2)\nscreen = box(0.14, 0.008, 0.26) | move(0, -0.011, 0) | mat("glow", color=(0.22, 0.74, 0.97), roughness=0.1)',
    "clock_3d": 'case = cyl(0.36, 0.09, axis=y, segs=48) | mat("brass", color=(0.86, 0.57, 0.18), metallic=0.78, roughness=0.24)\ndial = cyl(0.29, 0.018, axis=y, segs=48) | move(0, -0.055, 0) | mat("ivory", color=(0.97, 0.91, 0.72), roughness=0.42)\nhour = box(0.025, 0.018, 0.15) | move(0.035, -0.071, 0.035) | rot(0, 0, -35) | mat("ink", color=(0.08, 0.12, 0.18), metallic=0.35)\nminute = box(0.018, 0.014, 0.22) | move(-0.025, -0.073, 0.035) | rot(0, 0, 30) | mat("ink", color=(0.08, 0.12, 0.18), metallic=0.35)',
    "chai_cup_3d": 'cup = cone(0.08, 0.11, 0.16) | shell(0.012, open_top=true) | mat("clay", color=(0.85, 0.47, 0.02), roughness=0.5)\nsaucer = cyl(0.14, 0.02) | move(0, 0, -0.09) | mat("ceramic", color=(0.97, 0.98, 0.99), roughness=0.25)',
    "briefcase_3d": 'case = box(0.42, 0.14, 0.30) | bevel(all, 0.02) | mat("leather", color=(0.47, 0.21, 0.06), roughness=0.45)\nhandle = arc_tube(center=(0,0,0.16), rx=0.09, rz=0.05, start=0, end=180, r=0.018) | mat("gold", color=(0.98, 0.80, 0.08), metallic=0.85, roughness=0.2)',
    "trophy_3d": 'base = cyl(0.10, 0.06) | mat("wood", color=(0.27, 0.10, 0.01), roughness=0.5)\ncup = cone(0.05, 0.14, 0.22) | move(0, 0, 0.15) | mat("gold", color=(0.98, 0.80, 0.08), metallic=0.9, roughness=0.15)',
    "mic_3d": 'stand = cyl(0.018, 0.28) | mat("metal", color=(0.20, 0.25, 0.33), metallic=0.8, roughness=0.25)\nhead = sphere(0.065) | move(0, 0, 0.18) | mat("silver", color=(0.89, 0.91, 0.94), metallic=0.9, roughness=0.2)',
}


def run_forma_export(name: str, script: str, out_dir: Path = STUDIO_ASSETS_DIR) -> Dict[str, str]:
    """Evaluate Forma-Pipe script into watertight .glb + studio .png preview."""
    out_dir.mkdir(parents=True, exist_ok=True)
    forma_file = out_dir / f"{name}.forma"
    glb_file = out_dir / f"{name}.glb"
    png_file = out_dir / f"{name}.png"
    forma_file.write_text(script.strip(), encoding="utf-8")
    cmd = [
        "node", str(FORMA_BIN), "eval", "--strict", "--scene",
        "--out", str(glb_file),
        "--render", str(png_file),
        "--view", "iso",
        str(forma_file),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=45, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Forma failed for {name}: {proc.stderr or proc.stdout}")
    return {"name": name, "glb": str(glb_file), "png": str(png_file), "log": proc.stdout.strip()}


def build_all_forma_assets() -> List[Dict[str, str]]:
    """Build both 3D character styles and all 3D studio props."""
    results = [
        run_forma_export("char_style1_stickman", STYLE_1_STICKMAN_FORMA),
        run_forma_export("char_style2_editorial", STYLE_2_EDITORIAL_FORMA),
    ]
    for pname, pscript in PROP_SCRIPTS.items():
        results.append(run_forma_export(pname, pscript))
    (STUDIO_ASSETS_DIR / "manifest.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results
