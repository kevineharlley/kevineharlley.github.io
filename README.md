# Kevin Eyram Harlley — Personal Portfolio

Static Next.js 16 portfolio site for **Kevin Eyram Harlley** (*Solutions Engineer & Creative Technologist*), deployed to [kevineharlley.github.io](https://kevineharlley.github.io).

## Tech Stack

- **Framework**: Next.js 16 (`output: "export"` static site generation to `out/`) + React 19 + TypeScript 7.
- **Styling & Theme**: Tailwind CSS v4 (`@tailwindcss/postcss`), `next-themes` (`[data-theme="dark" | "light"]`), zero-overhead native OS sans/mono font stacks, and WCAG AA (`>= 4.5:1`) 5-accent Crystal palette (`primary`, `secondary`, `tertiary`, `quaternary`, `quinary`).
- **3D Cyber Brain v2 & Multi-Plane Parallax Hero**: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, and `maath` (`src/components/circuit/*`, `ssr: false`) staged inside a `145svh` pinned 5-plane `nano-banana-parallax` Hero featuring a `62° -> 40°` scroll-driven camera pitch morph, domain-reactive `<EegHorizonWave />` oscilloscope beam, and clickable lobe-to-section navigation.
- **Asset & Tooling Pipeline**: `oxlint` (fast Rust linter across TypeScript, React, Next.js, JSX a11y, and imports), `sharp` (WebP/PNG/ICO optimization), and `@google/genai` (Nano Banana 3 brain-silicon layer generation).

## Commands

```bash
pnpm dev             # Start Next.js 16 local dev server (Turbopack default)
pnpm lint            # Run oxlint across the repository
pnpm typecheck       # Generate Next.js route types and run TypeScript 7 (tsc --noEmit)
pnpm build           # Build static export into out/ (next build --webpack)
pnpm generate:brain  # Run Nano Banana 3 brain-silicon layer generator script
```

## Project Structure

- `src/app/` — Root layout, global theme CSS (`globals.css`), single-page composition (`page.tsx`), static SEO routes (`robots.ts`, `sitemap.ts`), and app icons/OpenGraph card (`favicon.ico`, `icon.png`, `apple-icon.png`, `opengraph-image.png`).
- `src/components/circuit/` — Interactive 3D WebGL / React Three Fiber Cyber Brain v2 hero scene & EEG horizon waveform (`ClientChipScene.tsx`, `ChipScene.tsx`, `BrainSiliconStack.tsx`, `EegHorizonWave.tsx`, `brainContours.ts`, `brainShaders.ts`, `types.ts`).
- `src/components/sections/` — Page sections (`Navbar`, `Hero` — `145svh` pinned 5-plane `nano-banana-parallax` scroll stage with glass HUD & lobe-to-section navigation, `About`, `WorkExperience`, `CoreCompetencies`, `SkillSection`, `SkillsGrid`, `Portfolio`, `Education`, `Leadership`, `Contact`).
- `src/components/ui/` — Reusable UI primitives (`PageSection`, `SectionHeading`, `ChipLabel`, `CategoryLabel`, `AccentDots`, `NavigationWrapper`, `ThemeToggle`, `SocialLinks`, `Reveal`, `TraceRule`, cards, and badges).
- `src/data/` — Strongly typed structured portfolio data (profile, work experience, competencies, technologies, projects, education, leadership, awards).
- `src/lib/` — Shared `Accent` union type and Tailwind CSS utility lookup maps (`accent.ts`) plus array chunking utility (`chunkArray.ts`).
- `public/` — `public/brain/` (`cyber-cortex-albedo.webp`, `cortical-masks.webp`, `cortical-normal.webp`, `cloud-canopy.webp`, `hero-fallback.avif`, `hero-fallback.webp`) and `public/images/` (`headshot.webp`, `projects/*.webp`, `logos/*.webp`).
- `scripts/generate-brain-layers.ts` & `docs/nano-banana-3-prompts.md` — Dual-mode Gemini Nano Banana 3 (`gemini-nano-banana-3`) / deterministic `sharp` lithography asset pipeline and prompts.
