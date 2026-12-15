"""C++20 Procedural 3D Software-Rasterizer Source Template."""

from __future__ import annotations

from typing import Dict, Tuple


def render_procedural_cpp_source(
    *,
    style_number: int,
    style_name: str,
    c0: Tuple[float, float, float],
    c1: Tuple[float, float, float],
    c2: Tuple[float, float, float],
    c3: Tuple[float, float, float],
    c4: Tuple[float, float, float],
    flags: Dict[str, float],
    beat_ends_cpp: str,
    beat_modes_cpp: str,
    num_beats: int,
    width: int,
    height: int,
    fps: int,
    total_frames: int,
) -> str:
    """Render the self-contained C++20 SDF ray-marched scene source string."""
    safe_name = style_name.replace("*/", "").replace("\n", " ")[:80]
    return f"""// Auto-generated C++20 3D scene for Style #{style_number}: {safe_name}
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

namespace {{
constexpr float PI = 3.14159265359f;
struct Vec3 {{
  float x, y, z;
  Vec3 operator+(Vec3 o) const {{ return {{x + o.x, y + o.y, z + o.z}}; }}
  Vec3 operator-(Vec3 o) const {{ return {{x - o.x, y - o.y, z - o.z}}; }}
  Vec3 operator*(float s) const {{ return {{x * s, y * s, z * s}}; }}
}};
inline float dot(Vec3 a, Vec3 b) {{ return a.x * b.x + a.y * b.y + a.z * b.z; }}
inline Vec3 cross(Vec3 a, Vec3 b) {{
  return {{a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}};
}}
inline Vec3 norm(Vec3 v) {{
  float l = std::sqrt(std::max(1e-12f, dot(v, v)));
  return v * (1.0f / l);
}}
inline float sat(float v) {{ return std::clamp(v, 0.0f, 1.0f); }}
inline Vec3 mix3(Vec3 a, Vec3 b, float t) {{ t = sat(t); return a * (1.0f - t) + b * t; }}
inline float hash2(float x, float y) {{
  float s = std::sin(x * 127.1f + y * 311.7f) * 43758.5453f;
  return s - std::floor(s);
}}

constexpr Vec3 PAL0{{{c0[0]:.4f}f, {c0[1]:.4f}f, {c0[2]:.4f}f}};
constexpr Vec3 PAL1{{{c1[0]:.4f}f, {c1[1]:.4f}f, {c1[2]:.4f}f}};
constexpr Vec3 PAL2{{{c2[0]:.4f}f, {c2[1]:.4f}f, {c2[2]:.4f}f}};
constexpr Vec3 PAL3{{{c3[0]:.4f}f, {c3[1]:.4f}f, {c3[2]:.4f}f}};
constexpr Vec3 PAL4{{{c4[0]:.4f}f, {c4[1]:.4f}f, {c4[2]:.4f}f}};

constexpr float WET_FLOOR = {flags["wet_floor"]:.3f}f;
constexpr float FOG_DENSITY = {flags["fog_density"]:.4f}f;
constexpr float RIM_BOOST = {flags["rim_boost"]:.3f}f;
constexpr float CAM_ORBIT = {flags["cam_orbit"]:.3f}f;
constexpr float CAM_PUSH = {flags["cam_push"]:.3f}f;
constexpr float IS_COSMIC = {flags["is_cosmic"]:.1f}f;

const float BEAT_ENDS[] = {{{beat_ends_cpp}}};
const int BEAT_MODES[] = {{{beat_modes_cpp}}};
constexpr int NUM_BEATS = {num_beats};

int current_beat_index(float t) {{
  for (int i = 0; i < NUM_BEATS; ++i) {{
    if (t <= BEAT_ENDS[i]) return i;
  }}
  return NUM_BEATS - 1;
}}

float sd_box(Vec3 p, Vec3 b) {{
  Vec3 q{{std::fabs(p.x) - b.x, std::fabs(p.y) - b.y, std::fabs(p.z) - b.z}};
  Vec3 mp{{std::max(q.x, 0.0f), std::max(q.y, 0.0f), std::max(q.z, 0.0f)}};
  return std::sqrt(dot(mp, mp)) + std::min(std::max(q.x, std::max(q.y, q.z)), 0.0f);
}}

struct Hit {{
  float d;
  int mat;
}};

Hit map_scene(Vec3 p, float t, int beat_mode) {{
  Hit best{{1e6f, 0}};
  if (IS_COSMIC < 0.5f) {{
    float ripple = 0.015f * std::sin(p.x * 3.2f + t * 2.1f) * std::cos(p.z * 2.8f - t * 1.7f);
    float ground = p.y + 1.25f + ripple * WET_FLOOR * 0.35f;
    best = {{ground, 1}};
  }}

  float pulse = 0.25f * std::sin(t * 1.6f + beat_mode * 1.1f);
  Vec3 hero_pos{{std::sin(t * 0.55f) * 0.55f, -0.15f + 0.18f * std::sin(t * 1.4f), std::cos(t * 0.45f) * 0.4f}};
  Vec3 hp = p - hero_pos;
  float ang = t * (0.45f + 0.2f * beat_mode);
  float ca = std::cos(ang), sa = std::sin(ang);
  Vec3 hr{{hp.x * ca - hp.z * sa, hp.y, hp.x * sa + hp.z * ca}};

  float monolith = sd_box(hr, {{0.62f, 1.05f + pulse * 0.15f, 0.62f}}) - 0.08f;
  if (monolith < best.d) best = {{monolith, 2}};

  float ring_r = 1.45f + 0.15f * std::sin(t * 1.2f);
  float qx = std::sqrt(hp.x * hp.x + hp.z * hp.z) - ring_r;
  float ring = std::sqrt(qx * qx + (hp.y - 0.2f * std::sin(t * 1.8f)) * (hp.y - 0.2f * std::sin(t * 1.8f))) - 0.09f;
  if (ring < best.d) best = {{ring, 3}};

  for (int k = 0; k < 6; ++k) {{
    float fi = static_cast<float>(k);
    float orbit_a = fi * (PI * 2.0f / 6.0f) + t * (0.35f + 0.05f * fi);
    float rad = 2.65f + 0.35f * std::sin(t * 0.9f + fi);
    Vec3 cp{{std::cos(orbit_a) * rad, -0.45f + 0.55f * std::sin(fi * 1.7f + t * 0.8f), std::sin(orbit_a) * rad}};
    float col = sd_box(p - cp, {{0.36f, 0.78f + 0.28f * std::sin(fi + t), 0.36f}}) - 0.04f;
    if (col < best.d) best = {{col, (k % 2 == 0) ? 4 : 5}};
  }}
  return best;
}}

Vec3 calc_normal(Vec3 p, float t, int beat_mode) {{
  const float e = 0.004f;
  Vec3 dx{{e, 0, 0}}, dy{{0, e, 0}}, dz{{0, 0, e}};
  return norm({{
      map_scene(p + dx, t, beat_mode).d - map_scene(p - dx, t, beat_mode).d,
      map_scene(p + dy, t, beat_mode).d - map_scene(p - dy, t, beat_mode).d,
      map_scene(p + dz, t, beat_mode).d - map_scene(p - dz, t, beat_mode).d,
  }});
}}

Vec3 sky_color(Vec3 rd, float t, int beat_mode) {{
  float h = sat(rd.y * 0.65f + 0.35f);
  Vec3 base = mix3(PAL0, PAL1, h);
  Vec3 glow = (beat_mode >= 2) ? PAL3 : PAL2;
  float horizon = std::exp(-std::fabs(rd.y) * 5.2f);
  base = base + glow * (0.38f * horizon);
  float star = hash2(std::floor(rd.x * 160.0f), std::floor(rd.y * 160.0f + t * 0.5f));
  if (star > 0.992f && rd.y > 0.05f) base = base + PAL4 * 0.8f;
  return base;
}}

Vec3 shade_pixel(int px, int py, int w, int h, float t, int beat_idx) {{
  int beat_mode = BEAT_MODES[beat_idx];
  float aspect = static_cast<float>(w) / static_cast<float>(h);
  float u = (2.0f * (px + 0.5f) / w - 1.0f) * aspect;
  float v = 1.0f - 2.0f * (py + 0.5f) / h;

  float cam_ang = t * (0.32f * CAM_ORBIT) + beat_idx * 0.72f;
  float dist = 5.4f - 0.85f * CAM_PUSH * (0.5f + 0.5f * std::sin(t * 0.7f));
  Vec3 ro{{std::sin(cam_ang) * dist, 1.05f + 0.38f * std::sin(t * 0.55f), std::cos(cam_ang) * dist}};
  Vec3 target{{0.0f, 0.05f + 0.12f * std::cos(t * 0.6f), 0.0f}};
  Vec3 fwd = norm(target - ro);
  Vec3 right = norm(cross(fwd, {{0.0f, 1.0f, 0.0f}}));
  Vec3 up = cross(right, fwd);
  Vec3 rd = norm(fwd * 1.45f + right * u + up * v);

  float td = 0.0f;
  int mat = 0;
  for (int step = 0; step < 36; ++step) {{
    Hit hit = map_scene(ro + rd * td, t, beat_mode);
    if (hit.d < 0.015f) {{ mat = hit.mat; break; }}
    td += hit.d * 0.9f;
    if (td > 22.0f) break;
  }}

  Vec3 col = sky_color(rd, t, beat_mode);
  if (mat > 0) {{
    Vec3 p = ro + rd * td;
    Vec3 n = calc_normal(p, t, beat_mode);
    Vec3 light_dir = norm({{0.58f * std::cos(t * 0.35f), 0.76f, 0.52f * std::sin(t * 0.35f)}});
    float diff = std::max(0.0f, dot(n, light_dir));
    float fres = std::pow(1.0f - std::max(0.0f, dot(n, rd * -1.0f)), 3.0f);

    Vec3 albedo = PAL1;
    if (mat == 1) {{
      float stripe = 0.5f + 0.5f * std::sin(p.x * 2.5f) * std::sin(p.z * 2.5f);
      albedo = mix3(PAL0, PAL1, stripe * 0.5f);
    }} else if (mat == 2) {{ albedo = (beat_mode >= 2) ? PAL3 : PAL2; }}
    else if (mat == 3) {{ albedo = PAL4; }}
    else if (mat == 4) {{ albedo = PAL2 * 0.85f; }}
    else if (mat == 5) {{ albedo = PAL3 * 0.85f; }}

    Vec3 refl_dir = rd - n * (2.0f * dot(rd, n));
    Vec3 env = sky_color(refl_dir, t, beat_mode);
    float spec = std::pow(std::max(0.0f, dot(refl_dir, light_dir)), 22.0f);
    Vec3 lit = albedo * (0.22f + 0.85f * diff)
      + env * (0.25f + fres * 0.65f * (mat == 1 ? WET_FLOOR : 1.0f))
      + PAL4 * (spec * 0.65f);
    lit = lit + ((beat_mode >= 2) ? PAL3 : PAL2) * (fres * 0.35f * RIM_BOOST);
    float fog = 1.0f - std::exp(-td * td * FOG_DENSITY);
    col = mix3(lit, sky_color(rd, t, beat_mode), sat(fog));
  }}

  col.x = std::pow(sat(col.x), 0.88f);
  col.y = std::pow(sat(col.y), 0.88f);
  col.z = std::pow(sat(col.z), 0.88f);
  return col;
}}
}}  // namespace

int main(int argc, char** argv) {{
#ifdef _WIN32
  _setmode(_fileno(stdout), _O_BINARY);
#endif
  int w = (argc > 1) ? std::atoi(argv[1]) : {width};
  int h = (argc > 2) ? std::atoi(argv[2]) : {height};
  int first = (argc > 3) ? std::atoi(argv[3]) : 0;
  int count = (argc > 4) ? std::atoi(argv[4]) : {total_frames};
  std::vector<uint8_t> buf(static_cast<size_t>(w) * h * 3);
  int workers = std::max(1u, std::min(8u, std::thread::hardware_concurrency()));

  for (int f = 0; f < count; ++f) {{
    float t = static_cast<float>(first + f) / {float(fps):.2f}f;
    int beat_idx = current_beat_index(t);
    std::vector<std::thread> pool;
    pool.reserve(workers);
    for (int tid = 0; tid < workers; ++tid) {{
      pool.emplace_back([&, tid]() {{
        for (int py = tid; py < h; py += workers) {{
          uint8_t* row = buf.data() + static_cast<size_t>(py) * w * 3;
          for (int px = 0; px < w; ++px) {{
            Vec3 c = shade_pixel(px, py, w, h, t, beat_idx);
            row[px * 3 + 0] = static_cast<uint8_t>(sat(c.x) * 255.0f);
            row[px * 3 + 1] = static_cast<uint8_t>(sat(c.y) * 255.0f);
            row[px * 3 + 2] = static_cast<uint8_t>(sat(c.z) * 255.0f);
          }}
        }}
      }});
    }}
    for (auto& th : pool) th.join();
    std::fwrite(buf.data(), 1, buf.size(), stdout);
  }}
  return 0;
}}
"""
