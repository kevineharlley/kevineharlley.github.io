import type { Project } from "./types";

export type { Project } from "./types";

export const projects: Project[] = [
  {
    id: "brain-silicon-portfolio",
    title: "Brain-Silicon 3D Interactive Portfolio",
    image: "/images/projects/brain_silicon_hero.webp",
    description:
      "Next.js 16 + React Three Fiber architectural portfolio transforming silicon die lithography into an interactive 4-stratum cortical-chiplet-to-cloud 3D stack.",
    linkHref: "https://github.com/kevineharlley/kevineharlley.github.io",
    linkText: "View Source",
    accent: "quaternary",
    details: [
      "Engineered a 4-stratum 3D React Three Fiber scene uniting 9 beveled cortical silicon chiplets, dual Fresnel glass interposers, ~220 instanced vertical TSV waveguides, and an animated photonic brain-cloud canopy.",
      "Authored custom theme-reactive GLSL shaders synchronized live to CSS custom property uniforms across dark obsidian and frosted-quartz light themes without alpha haloing.",
      "Built a dual Gemini Nano Banana 3 (gemini-nano-banana-3) + deterministic Sharp asset synthesis pipeline outputting channel-packed RGB cortical circuit masks, Sobel surface normals, and instant AVIF/WebP SSR fallbacks.",
      "Delivered a zero-runtime Next.js 16 static export meeting strict WCAG 2.2 AA contrast ratios, reduced-motion accessibility, and zero-overhead native font typography.",
    ],
  },
  {
    id: "google",
    title: "Google XLS Toolchain",
    image: "/images/projects/google_macbook.webp",
    description: (
      <>
        Assisted in coding Google&apos;s XLS toolchain — a high-level language synthesis toolchain for synthesizable
        hardware design.{" "}
        <a
          href="https://github.com/google/xls"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-fg underline underline-offset-4 hover:opacity-80"
        >
          GitHub →
        </a>
      </>
    ),
    linkHref: "https://github.com/google/xls",
    linkText: "View on GitHub",
    accent: "primary",
    details: [
      "Wrote Python code for the C++ frontend of the Google XLS high-level synthesis toolchain.",
      "Contributed to synthesis passes translating flexible high-level functional descriptions into synthesizable hardware designs.",
      "Implemented frontend support for translating C++ classes, structs, and related language operations.",
      "Validated regressions and presented synthesis benchmarks and findings to the Google XLS engineering team.",
    ],
  },
  {
    id: "aiEnergy",
    title: "AI Energy Website",
    image: "/images/projects/ai_macbook.webp",
    description: (
      <>
        Redesigned the layout, navigation, and digital presence of the{" "}
        <a
          href="https://www.aienergygroup.com.gh/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-secondary-fg underline underline-offset-4 hover:opacity-80"
        >
          AI Energy Group website
        </a>{" "}
        to modernize customer and partner engagement.
      </>
    ),
    linkHref: "https://www.aienergygroup.com.gh/",
    linkText: "Visit Site",
    accent: "secondary",
    details: [
      "Refreshed the corporate web architecture and visual hierarchy using HTML, CSS, and WordPress to streamline service discovery.",
      "Integrated live social media feeds and newsroom updates to keep stakeholder communications current.",
      "Improved responsive page layouts and content delivery workflows for non-technical editorial staff.",
    ],
  },
  {
    id: "vendor-tracking",
    title: "DePauw Senior Project",
    image: "/images/projects/miihor_macbook.webp",
    description: "Full-stack vendor and procurement tracking platform built as my Computer Science senior capstone at DePauw University.",
    linkHref: "https://github.com/kevineharlley/Vendor-Tracking",
    linkText: "View on GitHub",
    accent: "tertiary",
    details: [
      "Designed a relational database schema modeling vendor profiles, contract statuses, and procurement histories.",
      "Implemented searchable CRUD dashboards and role-aligned workflows for tracking vendor deliverables and renewals.",
      "Delivered full technical documentation, testing, and live capstone presentation for the Computer Science department.",
    ],
  },
  {
    id: "qstodian",
    title: "Qstodian Website",
    image: "/images/projects/qstodian_macbook.webp",
    description: (
      <>
        Developed the public launch website and product showcase for Qstodian&apos;s 2019 smart-facility debut.{" "}
        <a
          href="https://www.qstodian.co/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-fg underline underline-offset-4 hover:opacity-80"
        >
          qstodian.co →
        </a>
      </>
    ),
    linkHref: "https://www.qstodian.co/",
    linkText: "Visit Site",
    accent: "primary",
    details: [
      "Designed and developed the public company website in WordPress in close collaboration with the lead graphic designer.",
      "Translated brand guidelines and QTotal product positioning into responsive landing pages and pilot inquiry flows.",
      "Coordinated digital launch readiness alongside product collateral for Qstodian's initial commercial rollout.",
    ],
  },
];
