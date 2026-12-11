# Gemini Nano Banana 3 (`gemini-nano-banana-3`) Cyber-Brain v2 & `nano-banana-parallax` Pipeline

This document records the reproducible **Google AI Studio / Google Flow (`gemini-nano-banana-3`)** prompts and **`sharp` RGBA slicing pipeline** (`scripts/generate-brain-layers.ts`) powering the 5-plane Cyber-Brain Hero stage.

---

## 1. Master Source Plate & `sharp` RGBA Slicing Architecture

The master orthographic plate ([`scripts/assets/cyber-cortex-source.webp`](../scripts/assets/cyber-cortex-source.webp)) depicts a **90-degree dorsal dark-obsidian Cyber Brain** with sculpted outer cortical gyri folds morphing inward into 45° copper-gold/cyan/violet PCB arteries, an open twin-rail longitudinal medial fissure, a glowing rotated diamond Thalamus Nexus, pinpoint trace-vertex sparks, and a symmetric posterior-inferior striated cerebellum + tapered brainstem trunk.

Running `pnpm generate:brain` (`node --experimental-strip-types scripts/generate-brain-layers.ts`) performs deterministic bounding-box registration and polygon alpha-matting against [`src/components/circuit/brainContours.ts`](../src/components/circuit/brainContours.ts) (`[-5.0, +5.0]²` UV space across all **10 beveled silicon chiplets**, including `brainstem-uplink`) to emit:

| Output Asset | Dimensions | Cap | Role in 5-Plane Stack |
| :--- | :--- | :--- | :--- |
| `public/brain/cyber-cortex-albedo.webp` | `1024×1024` RGBA | `< 95 KB` | Sculpted dark-obsidian outer gyri morphing into metallic copper-gold & cyan relief, matted cleanly to the 10 chiplets. |
| `public/brain/cortical-masks.webp` | `1024×1024` RGB | `< 105 KB` | `R`: multi-weight (`2.6px` + `1.1px`) 45°/90° PCB arteries & outer gyri; `G`: split-hemisphere interposer buses & twin medial trunk rails (`x = ±0.22`); `B`: pinpoint `1.8–2.8px` star-sparks + diamond thalamus core. |
| `public/brain/cortical-normal.webp` | `1024×1024` RGB | `< 90 KB` | Multi-scale Sobel tangent-space normal map fusing deep source-plate gyral folds with micro-etched PCB grooves. |
| `public/brain/cloud-canopy.webp` | `1024×1024` RGBA | `< 75 KB` | High-contrast split-hemisphere (`|sx| >= 0.215`) gossamer gyri filament mask keeping the midline fissure crystal clear. |
| `public/brain/hero-fallback.{avif,webp}` | `1280×800` | `< 55 KB` | Instant zero-CLS `62°` dorsal Cyber-Brain backdrop with oscillograph grid, 1,800-node fiery-to-cyan gyri cloud, and horizontal EEG horizon beam. |
| `public/images/projects/brain_silicon_hero.webp` | `800×500` | `< 55 KB` | Flagship portfolio project preview card. |

---

## 2. Reproducible `gemini-nano-banana-3` Prompts

### Pass 1 — Master 90° Orthographic Obsidian Cyber-Brain Source Plate
- **Model**: `gemini-nano-banana-3`
- **Config**: `imageConfig: { imageSize: "1024x1024", background: "OPAQUE" }`
- **Prompt**:
  > Strict 90-degree orthographic top-down dorsal dark-obsidian Cyber Brain centered symmetrically over a pure `#000000` black background. Outer perimeter features sculpted anatomical cerebral gyri folds and deep Sylvian, Central, and Pre-occipital sulcal indentations in matte dark obsidian (`#0d0d1e` to `#1c2638`), morphing seamlessly inward into razor-sharp 45-degree micro-etched PCB arteries in sunlit gold (`#f8ab1c`), electric cyan (`#2be8c9`), and moonlight purple (`#8c2cfb`). Wide open central longitudinal fissure flanked by twin vertical medial trunk rails leading into a radiant 45-degree rotated diamond Thalamus Nexus core (`#ff005d`, `#75f6e1`, white-hot center). Pinpoint 2px star-sparks strictly at trace bend vertices (no large round dots). Symmetric posterior-inferior striated cerebellum wings tapering into a central brainstem trunk at the bottom. Zero perspective tilt, zero cast drop shadow outside silhouette.

### Pass 2 — Split-Hemisphere Volumetric Gyri Filament Layer (`background="TRANSPARENT"`)
- **Model**: `gemini-nano-banana-3`
- **Config**: `imageConfig: { imageSize: "1024x1024", background: "TRANSPARENT" }`
- **Prompt**:
  > Strict 90-degree orthographic top-down split-hemisphere holographic cortical gyri point-cloud and gossamer optical filaments over a 100% transparent RGBA background (`background="TRANSPARENT"`). Keep the central longitudinal midline fissure completely clear and transparent. Dense contour-following pinpoint nodes transitioning radially from white-hot coral-gold (`#ff639c`, `#ffb830`) near the central diamond thalamus core through electric violet (`#a855f7`) mid-gyri out to icy cyan (`#2be8c9`) along the scalloped outer cortical ridges.

### Pass 3 — Dense Perception Tangent-Space Normal Map
- **Model**: `gemini-nano-banana-3`
- **Config**: `imageConfig: { imageSize: "1024x1024", background: "OPAQUE" }`
- **Prompt**:
  > Dense perception OpenGL tangent-space `surface_normals` map (`1024x1024`, flat Z=`#8080ff`) aligned 1:1 to the dorsal Cyber Brain plate: smooth high-relief rounded outer cortical gyri ridges, deep sulcal valleys, open central longitudinal fissure canyon, faceted diamond central core, striated cerebellar folia, and finely recessed 45-degree inner PCB trace grooves.
