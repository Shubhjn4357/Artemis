"""
Procedural 3D .cube LUT Generator.
Generates broadcast-standard 33x33x33 3D LUTs for FFmpeg lut3d filter:
- teal_orange: Blockbuster complementary split-toning (cool shadows, warm skin)
- moody_dark: Desaturated cinematic contrast with lifted darks
- vibrant_creator: Punchy YouTube/Reels pop with rich dynamic range
- clean_studio: Commercial neutral warmth with crisp midtones
"""

import numpy as np
from pathlib import Path


def generate_cube_lut(
    lut_size: int = 33,
    style: str = "vibrant_creator"
) -> str:
    """
    Generates a standard 3D .cube LUT string.
    
    Args:
        lut_size: Size of the 3D cube (typically 33).
        style: Grading style name.
        
    Returns:
        str: Valid Adobe .cube formatted text.
    """
    lines = [
        f'TITLE "{style}"',
        f'LUT_3D_SIZE {lut_size}',
        'DOMAIN_MIN 0.0 0.0 0.0',
        'DOMAIN_MAX 1.0 1.0 1.0',
    ]

    r_vals = np.linspace(0.0, 1.0, lut_size)
    g_vals = np.linspace(0.0, 1.0, lut_size)
    b_vals = np.linspace(0.0, 1.0, lut_size)

    for b in b_vals:
        for g in g_vals:
            for r in r_vals:
                r_out, g_out, b_out = apply_color_transform(r, g, b, style)
                r_out = float(np.clip(r_out, 0.0, 1.0))
                g_out = float(np.clip(g_out, 0.0, 1.0))
                b_out = float(np.clip(b_out, 0.0, 1.0))
                lines.append(f"{r_out:.6f} {g_out:.6f} {b_out:.6f}")

    return "\n".join(lines) + "\n"


def apply_color_transform(
    r: float, g: float, b: float, style: str
) -> tuple[float, float, float]:
    """
    Transforms individual RGB values according to the aesthetic grade style.
    
    Args:
        r, g, b: Normalized input color components (0.0 to 1.0).
        style: Style identifier.
        
    Returns:
        tuple[float, float, float]: Transformed (r, g, b) values.
    """
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    if style == "teal_orange":
        # Teal shadows (lum < 0.5), Orange highlights (lum >= 0.5)
        teal_weight = max(0.0, 1.0 - lum * 2.0)
        orange_weight = max(0.0, (lum - 0.3) * 1.4)

        r_out = r + orange_weight * 0.12 - teal_weight * 0.08
        g_out = g + teal_weight * 0.05 + orange_weight * 0.03
        b_out = b + teal_weight * 0.15 - orange_weight * 0.10

        # Contrast S-curve
        r_out = 0.5 + (r_out - 0.5) * 1.15
        g_out = 0.5 + (g_out - 0.5) * 1.12
        b_out = 0.5 + (b_out - 0.5) * 1.10

    elif style == "moody_dark":
        # Lifted blacks + high mid contrast + cool desaturation
        sat = 0.82
        r_sat = lum + (r - lum) * sat
        g_sat = lum + (g - lum) * sat
        b_sat = lum + (b - lum) * sat

        # Lift black point slightly
        r_out = 0.02 + 0.96 * (r_sat ** 1.25)
        g_out = 0.02 + 0.96 * (g_sat ** 1.25)
        b_out = 0.03 + 0.97 * (b_sat ** 1.20)

    elif style == "vibrant_creator":
        # Rich saturation (+25%), punchy midtones, clean bright whites
        sat = 1.28
        r_sat = max(0.0, lum + (r - lum) * sat)
        g_sat = max(0.0, lum + (g - lum) * sat)
        b_sat = max(0.0, lum + (b - lum) * sat)

        # S-curve with slight warm midtone pop
        r_out = r_sat ** 0.92
        g_out = g_sat ** 0.95
        b_out = b_sat ** 0.96

    elif style == "clean_studio":
        # Neutral commercial contrast, pleasing skin tone warmth
        r_out = r * 1.02
        g_out = g * 0.99
        b_out = b * 0.97
        # Gentle gamma curve
        r_out = 0.5 + (r_out - 0.5) * 1.08
        g_out = 0.5 + (g_out - 0.5) * 1.08
        b_out = 0.5 + (b_out - 0.5) * 1.08

    else:
        # Default bypass
        r_out, g_out, b_out = r, g, b

    return r_out, g_out, b_out


def ensure_all_luts(assets_lut_dir: Path) -> dict[str, Path]:
    """
    Creates all four essential .cube LUT files if they do not exist.
    
    Args:
        assets_lut_dir: Path to directory for saving LUTs.
        
    Returns:
        dict[str, Path]: Mapping of style name to LUT file path.
    """
    assets_lut_dir.mkdir(parents=True, exist_ok=True)
    styles = ["teal_orange", "moody_dark", "vibrant_creator", "clean_studio"]
    lut_paths = {}

    for style in styles:
        lut_file = assets_lut_dir / f"{style}.cube"
        if not lut_file.exists():
            print(f"[LUTGenerator] Generating 3D LUT '{style}.cube'...")
            cube_data = generate_cube_lut(lut_size=33, style=style)
            lut_file.write_text(cube_data, encoding="utf-8")
        lut_paths[style] = lut_file

    return lut_paths


if __name__ == "__main__":
    target = Path("assets/luts")
    ensure_all_luts(target)
    print("All 3D LUTs successfully generated in:", target.resolve())
