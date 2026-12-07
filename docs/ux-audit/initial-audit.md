# Artemis Studio — Initial UX/UI & Anti-AI-Slop Audit

**Scope:** `d:\Video-genartor\web` (37 `page.tsx` routes, 22 component folders)

## 1. Key Findings Summary

| Category | Severity | Affected Modules | Root Cause & Remediation |
| :--- | :---: | :--- | :--- |
| **Hardcoded Dark Hex Colors in 3D Studio** | **Critical** | `components/studio3d/*.tsx` (`UniversalStudioWorkspace`, `AssetDiscoveryDrawer`, `AssetPreviewCard`, `CameraRigControls`, `ReelCameraOverlay`) | Used `bg-[#0e0f14]`, `bg-[#14161f]`, `bg-[#0b0c11]`, `bg-[#101219]`, `border-white/10` instead of semantic theme tokens (`bg-background`, `bg-card`, `border-border`, `text-foreground`). Breaks light mode and theme switching. |
| **Mobile Viewport Crushing in 3D Studio** | **Critical** | `UniversalStudioWorkspace.tsx` | Fixed-width sidebars (`w-64`, `w-72`, `w-96`) rendered side-by-side on `< md` viewports, shrinking the 3D viewport to unusable width. Fix: overlay/drawer panels on `< lg` and collapsible docked panels on `>= lg`. |
| **Native HTML Controls in 3D Studio** | **High** | `UniversalStudioWorkspace.tsx` | Native `<button>`, `<input>`, `<select>` used instead of `@/components/ui/button`, `@/components/ui/input`, `@/components/ui/select`. |
| **Navigation & Route Duplication** | **High** | `components/app/app-shell.tsx`, `app/settings/social/page.tsx`, `components/social/social-page-content.tsx` | 10-item `NAV` with duplicate Social/Schedule & Settings entries; mock `SocialHandlesPanel` duplicated real `SocialConnectHub`. Consolidated to 6 primary destinations and unified `/social` + `/schedule`. |
| **Touch Target & Scroll-Padding Gaps** | **High** | `app/globals.css`, `components/app/app-shell.tsx` | Missing `scroll-padding-bottom` for fixed mobile bottom nav (`WCAG 2.4.11`) and `(pointer: coarse)` `44px` touch-target minimum (`WCAG 2.5.5`). |
| **AI-Slop Prose & Missing Live Previews** | **Medium** | `components/home-app.tsx`, `app/settings/page.tsx` | Hardcoded `@unoptimiseai` badge, verbose technical descriptions, and text-only framing options. Replaced with `StudioPageFrame`, `LivePreviewCard`, and plain human copy. |
| **Zero `window.alert`/`window.confirm` & Zero Editor Hex Leaks** | **Pass** | `components/editor/*.tsx`, `components/home/*.tsx`, `components/social/*.tsx` | Verified clean of `window.alert`/`window.confirm` and `bg-[#` / `text-[#` hardcoded hex colors. |
