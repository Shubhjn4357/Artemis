---
name: edit
description: Edit videos, create 3D scenes, motion graphics, and editable designs using Tesseract by Mirage (v0.8.0) and its 6 official skills, keeping the editable .tsrct project and source assets with the finished render.
---

# `/edit` — Tesseract by Mirage Studio Skill

## Runtime & Tools
- **CLI Binary:** `d:\Video-genartor\tools\tesseract\bin\tesseract-0.8.0-windows-x86_64\bin\tsrct.exe` (`v0.8.0`, `fxSchemaVersion: 92`)
- **Installed Companion Skills:**
  - `tesseract-video` — footage editing, cuts, dialogue, sound design, and overlays
  - `tesseract-motion` — 2D motion graphics, typography, diagrams, lower thirds
  - `tesseract-3d` — editable 3D scenes, cameras, lights, meshes, glTF/Blender imports
  - `tesseract-design` — static visual designs (posters, thumbnails, social graphics)
  - `tesseract-audio` — audio mixing, tempo detection, noise reduction
  - `tesseract-editor` — custom browser editor for `.tsrct` projects

## Workflow
1. **Ask Before Building:** Confirm what the user wants to make, target aspect ratio (`9:16`, `16:9`, `1:1`), and which brand references or source assets (clips, logos, fonts, colors) they have.
2. **Create & Package:** Use `tsrct.exe project create`, `import-video`, `import-asset`, `import-font`, and `project apply` to build an editable `.tsrct` project.
3. **Preview & Iterate:** Render preview frames (`tsrct.exe preview` / `filmstrip`) and inspect them before full export (`tsrct.exe export`).
4. **Deliverables:** Always keep the editable `.tsrct` project and source assets alongside the finished render.
