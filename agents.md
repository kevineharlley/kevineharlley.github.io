# Project Guidelines

Personal portfolio site for Kevin Eyram Harlley, built as a single scrolling page ([src/app/page.tsx](src/app/page.tsx)) of stacked `<section>` components.

## Tech Stack

- **Framework**: Next.js 16 (App Router, static export via `output: "export"` in [next.config.ts](next.config.ts)) — no server runtime, everything renders to static HTML/JS in `out/`.

- **UI & Typography**: React 19, TypeScript 7 (`strict` mode), Tailwind CSS v4 (via `@tailwindcss/postcss`, no `tailwind.config.js` — theme is defined in [src/app/globals.css](src/app/globals.css)), `next-themes` (`[data-theme="dark" | "light"]`), and zero-overhead native OS font stacks (`--font-sans`, `--font-mono`).

- **3D/animation**: `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, and `maath` for the interactive 3D hero scene under `src/components/circuit/` ([src/components/circuit/ChipScene.tsx](src/components/circuit/ChipScene.tsx), loaded via [src/components/circuit/ClientChipScene.tsx](src/components/circuit/ClientChipScene.tsx)). Client components using these must be dynamically imported with `ssr: false`.

- **Icons**: Use the `react-icons` npm package for UI elements and brand logos (e.g. `FaReact`, `FaHtml5`).
  > **Note**: To keep builds fast and prevent memory exhaustion (OOM) on GitHub Actions Linux runners, `react-icons` and `@react-three/drei` are configured in `experimental.optimizePackageImports` in `next.config.ts`. Do not use CDN `<link>` tags for icons.

- **Package manager**: pnpm (see `pnpm-lock.yaml`). Use `pnpm`, not `npm`/`yarn`.

- **Dev/build/lint**: `pnpm dev` (Turbopack default in Next.js 16), `pnpm build` (`next build --webpack` for Node 26 PostCSS worker stability), `pnpm lint` (`oxlint` configured via [.oxlintrc.json](.oxlintrc.json)), `pnpm typecheck` (`next typegen && tsc --noEmit`), and `pnpm generate:brain` (`node --experimental-strip-types scripts/generate-brain-layers.ts`).

## Architecture

- `src/app/` — root layout ([src/app/layout.tsx](src/app/layout.tsx)), global CSS ([src/app/globals.css](src/app/globals.css)), single page composing sections ([src/app/page.tsx](src/app/page.tsx)), static SEO handlers ([src/app/robots.ts](src/app/robots.ts), [src/app/sitemap.ts](src/app/sitemap.ts)), and app icons/OG image (`favicon.ico`, `icon.png`, `apple-icon.png`, `opengraph-image.png`).
- `src/components/circuit/` — 3D WebGL / React Three Fiber Cyber-Brain & 8-Region Silicon-Neuron engine (`ClientChipScene.tsx`, `ChipScene.tsx`, `BrainSiliconStack.tsx`, `SiliconNeuronNetwork.tsx`, `neuronShaders.ts`, `neurons/*`, `EegHorizonWave.tsx`, `brainContours.ts`, `brainShaders.ts`, `types.ts`): 3D-domed 4-stratum dorsal cortex transitioning down the Central Longitudinal Fissure into an 8-region `CatmullRomCurve3` optical-axon spline with lazy-streamed high-craft silicon-neuron assemblies (`stop01About.ts`..`stop08Contact.ts`, `public/brain/neurons/*.webp`), instanced SMD/BGA micro-parts, curved organic fiber-optic dendrites, and region-reactive EEG horizon waves.
- `src/components/sections/` — persistent full-viewport 5-plane `nano-banana-parallax` stage ([BrainDiveStage.tsx](src/components/sections/BrainDiveStage.tsx)) behind one component per page section (`Navbar`, `Hero` — `135svh` glass HUD & 8-region switcher, `About`, `WorkExperience`, `CoreCompetencies`, `SkillSection`, `SkillsGrid`, `Portfolio`, `Education`, `Leadership`, `Contact`), wired together in [src/app/page.tsx](src/app/page.tsx) and separated by unobstructed `~52svh` `<SynapticTransit />` axon fly-through corridors.
- `src/components/ui/` — small reusable presentational pieces used by sections (`PageSection` with adaptive `.neural-section-shell` framing, `SynapticTransit`, `NeuralLocatorHud`, `SectionHeading`, `ChipLabel`, `CategoryLabel`, `AccentDots`, `NavigationWrapper`, `ThemeToggle`, `SocialLinks`, `Reveal`, `TraceRule`, `ProjectCard`, `SkillChip`, `CompetencyCard`, `ExperienceCard`, `ExperienceNode`, `EducationCard`, `AwardBadge`).
- `src/data/` — strongly typed static content (`index.ts`, `types.ts`, `profile.ts` with `BRAIN_REGIONS`, `workExperience.ts`, `coreCompetencies.ts`, `technologies.ts`, `projects.tsx`, `education.ts`, `otherExperience.ts`, `awards.ts`). Add new site copy/content here rather than inline in components.
- `src/hooks/` — custom React hooks (`useActiveSectionObserver.ts`).
- `src/lib/` — shared 5-accent type and Tailwind class lookup maps ([src/lib/accent.ts](src/lib/accent.ts); see Conventions below), array chunking helper ([src/lib/chunkArray.ts](src/lib/chunkArray.ts)), and the zero-re-render full-page scroll/dive store ([src/lib/brainDiveStore.ts](src/lib/brainDiveStore.ts)).
- `public/` — `public/brain/` (`cyber-cortex-albedo.webp`, `cortical-masks.webp`, `cortical-normal.webp`, `cloud-canopy.webp`, `hero-fallback.avif`, `hero-fallback.webp`) and `public/images/` (`headshot.webp`, `projects/*.webp`, `logos/*.webp`), generated/maintained alongside [scripts/generate-brain-layers.ts](scripts/generate-brain-layers.ts) and [docs/nano-banana-3-prompts.md](docs/nano-banana-3-prompts.md). Never store private notes or uncompressed multi-megabyte originals in `public/`.

## Conventions

**Theme colors**: the 5-accent Crystal palette (`primary`, `secondary`, `tertiary`, `quaternary`, `quinary`) plus WCAG AA (`>= 4.5:1`) foreground tokens (`--color-primary-fg` .. `--color-quinary-fg`, `--color-fg-strong`, `--color-fg`, `--color-fg-muted`) and surfaces (`--color-void`, `--color-bg`, `--color-surface`, `--color-surface-2`, `--color-border-subtle`, `--color-surface-inset`) are defined in the `@theme` block of [globals.css](src/app/globals.css) with light-mode overrides under `[data-theme="light"]`.

- Always reach for the generated Tailwind utility classes (`text-fg`, `text-fg-strong`, `text-fg-muted`, `text-primary-fg`, `border-border-subtle`, `bg-surface-inset`, etc.), or the shared maps in [src/lib/accent.ts](src/lib/accent.ts) when an accent needs to be selected dynamically from a component prop.

- Components that accept a dynamic accent color should type it as `Accent` (`"primary" | "secondary" | "tertiary" | "quaternary" | "quinary"`) from `@/lib/accent`, and look up classes via `ACCENT_TEXT`, `ACCENT_BORDER`, `ACCENT_BORDER_SOFT`, `ACCENT_BG`, `ACCENT_BG_SOFT`, `ACCENT_CHIP_BORDER`, `ACCENT_GLOW`, `ACCENT_HOVER_BG`, `ACCENT_GLOW_TEXT`, or `ACCENT_PULSE_VAR` rather than building `style={{ color: ... }}` objects.

- Do not add unlayered `[data-theme="light"] .text-slate-*` overrides in `globals.css`; use semantic foreground/surface tokens (`text-fg-strong`, `text-fg`, `text-fg-muted`, `border-border-subtle`, `bg-surface-inset`) so dark and light themes stay contrast-safe automatically.

- Raw `rgb(from var(--color-x) r g b / alpha)` syntax is only for CSS files (`globals.css`) where a class-based approach isn't possible (keyframes, pseudo-elements like `::-webkit-scrollbar-thumb`).

- The `chip-card` class (plus `chip-card-secondary`, `chip-card-tertiary`, `chip-card-quaternary`, `chip-card-quinary` variants via `ACCENT_CHIP_BORDER`) is the standard card/border treatment used across sections — reuse it for cards instead of writing custom border/glass styles.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
