import type { Accent } from "@/lib/accent";
import type {
  AboutContent,
  BrainDomainId,
  BrainRegionId,
  BrainRegionSpec,
  ContactContent,
  ContactInfo,
  HeroContent,
  HeroStratumDomain,
  SectionId,
  SectionMeta,
} from "./types";

export type {
  BrainDomainId,
  BrainRegionId,
  BrainRegionSpec,
  HeroContent,
  HeroStratumDomain,
  SectionId,
  SectionMeta,
};

export const contactInfo: ContactInfo = {
  email: "kharlley24@gmail.com",
  linkedin: "https://www.linkedin.com/in/kevin-harlley-07400a10a/",
  github: "https://github.com/kevineharlley",
  website: "https://kevineharlley.github.io/",
};

export const heroContent: HeroContent = {
  name: "Kevin Eyram Harlley",
  tagline: "Full-Stack Systems & Spatial HCI Architect",
  thesis:
    "Bridging neural signal pipelines and high-level silicon synthesis with mission-critical enterprise platforms and spatial 3D interfaces.",
  defaultTelemetry: "Systems Architecture · Enterprise Platforms · Spatial Interfaces",
  scrollPrompt: "Explore",
  primaryCta: {
    label: "View Portfolio",
    targetRegionId: "occipital",
  },
  secondaryCta: {
    label: "Get in Touch",
    targetRegionId: "brainstem",
  },
  proofAnchors: [
    "$20M+ CTO Architecture",
    ">88% Platform Cost Cut",
    "Google XLS HLS",
    "CS · CompE · M.Eng.",
  ],
  domains: {
    frontal: {
      id: "frontal",
      label: "Career & Enterprise Delivery",
      shortLabel: "Experience",
      stratum: "Experience",
      waveformLabel: "$20M+ CTO · >88% CUT",
      targetSection: "Experience",
      accent: "secondary" as Accent,
    },
    parietal: {
      id: "parietal",
      label: "Degrees, Research & Leadership",
      shortLabel: "Education",
      stratum: "Education",
      waveformLabel: "CS · COMPE · M.ENG",
      targetSection: "Education",
      accent: "tertiary" as Accent,
    },
    temporal: {
      id: "temporal",
      label: "Languages, Hardware & Tools",
      shortLabel: "Skills",
      stratum: "Skills",
      waveformLabel: "WEBGL · HLS · ERP · CAD",
      targetSection: "Skills",
      accent: "primary" as Accent,
    },
    occipital: {
      id: "occipital",
      label: "Case Studies & Blueprints",
      shortLabel: "Portfolio",
      stratum: "Portfolio",
      waveformLabel: "8 RFC CASE STUDIES",
      targetSection: "Portfolio",
      accent: "secondary" as Accent,
    },
    hub: {
      id: "hub",
      label: "Background & Overview",
      shortLabel: "About",
      stratum: "About",
      waveformLabel: "SIGNALS -> SYSTEMS",
      targetSection: "About",
      accent: "primary" as Accent,
    },
  },
};

export const BRAIN_REGIONS: readonly BrainRegionSpec[] = [
  {
    id: "thalamus",
    stopIndex: 1,
    sectionId: "About",
    macroDomainId: "hub",
    displayTitle: "About",
    anatomicalName: "Systems Translator",
    shortLabel: "ABOUT",
    stratumCode: "About",
    hardwareArchetype: "Background & Operating Modes",
    textureFamily: "photonic-switch",
    waveformLabel: "SIGNALS -> SYSTEMS",
    transitSummary: "",
    accent: "primary",
    framingMode: "split-right",
    anchor3D: [0.0, -0.82, -0.35],
    vantageOffset3D: [-0.45, 0.88, 2.12],
    mapNode2D: [50, 47],
    callouts: {
      soma: {
        id: "thalamus-soma",
        partRole: "soma",
        roleBadge: "CORE",
        partName: "Cross-Domain Translation Core",
        specTag: "CS · CompE · M.Eng. Synthesis",
      },
      memory: {
        id: "thalamus-memory",
        partRole: "memory",
        roleBadge: "MEMORY",
        partName: "Dual-Degree Knowledge Store",
        specTag: "DePauw & WashU Foundations",
      },
      dendrite: {
        id: "thalamus-dendrite",
        partRole: "dendrite",
        roleBadge: "BUS",
        partName: "Stakeholder & Engineering Bus",
        specTag: "Product · Security · Ops Alignment",
      },
      axon: {
        id: "thalamus-axon",
        partRole: "axon",
        roleBadge: "UPLINK",
        partName: "End-to-End Delivery Trunk",
        specTag: "Research -> Cloud Production",
      },
    },
  },
  {
    id: "occipital",
    stopIndex: 2,
    sectionId: "Portfolio",
    macroDomainId: "occipital",
    displayTitle: "Portfolio",
    anatomicalName: "Visual Pipeline",
    shortLabel: "PORTFOLIO",
    stratumCode: "Portfolio",
    hardwareArchetype: "Selected Systems & Case Studies",
    textureFamily: "rt-vcache",
    waveformLabel: "5 FLAGSHIP RFCS",
    transitSummary: "",
    accent: "secondary",
    framingMode: "split-left",
    anchor3D: [1.35, -1.05, 0.75],
    vantageOffset3D: [-0.72, 0.98, 2.28],
    mapNode2D: [64, 71],
    callouts: {
      soma: {
        id: "occipital-soma",
        partRole: "soma",
        roleBadge: "CORE",
        partName: "Spatial Shader & Topology Core",
        specTag: "React Three Fiber · Custom GLSL",
      },
      memory: {
        id: "occipital-memory",
        partRole: "memory",
        roleBadge: "MEMORY",
        partName: "RFC Blueprint Archive",
        specTag: "Enterprise · Silicon · Spatial",
      },
      dendrite: {
        id: "occipital-dendrite",
        partRole: "dendrite",
        roleBadge: "BUS",
        partName: "Architecture Decision Bus",
        specTag: "Problem -> Decisions -> Outcome",
      },
      axon: {
        id: "occipital-axon",
        partRole: "axon",
        roleBadge: "UPLINK",
        partName: "Live Production Showcase Link",
        specTag: "Static Export · GitHub · Shipped Apps",
      },
    },
  },
  {
    id: "frontal",
    stopIndex: 3,
    sectionId: "Experience",
    macroDomainId: "frontal",
    displayTitle: "Experience",
    anatomicalName: "Executive Systems",
    shortLabel: "EXPERIENCE",
    stratumCode: "Experience",
    hardwareArchetype: "Career Timeline & Impact",
    textureFamily: "cowos-accelerator",
    waveformLabel: "$20M+ CTO · >88% CUT",
    transitSummary: "",
    accent: "secondary",
    framingMode: "split-right",
    anchor3D: [-1.30, -1.28, 1.65],
    vantageOffset3D: [0.76, 0.98, 2.22],
    mapNode2D: [65, 22],
    callouts: {
      soma: {
        id: "frontal-soma",
        partRole: "soma",
        roleBadge: "CORE",
        partName: "Constraint & CPQ Execution Core",
        specTag: "$20M+ Annual CTO Throughput",
      },
      memory: {
        id: "frontal-memory",
        partRole: "memory",
        roleBadge: "MEMORY",
        partName: "Enterprise Variant State Store",
        specTag: "Configure One · SAP · Oracle CPQ",
      },
      dendrite: {
        id: "frontal-dendrite",
        partRole: "dendrite",
        roleBadge: "BUS",
        partName: "Cross-Functional Delivery Bus",
        specTag: "3,000+ Users · >90% Accuracy",
      },
      axon: {
        id: "frontal-axon",
        partRole: "axon",
        roleBadge: "UPLINK",
        partName: "Global Production Pipeline",
        specTag: ">88% Consolidation · <6 mo Recovery",
      },
    },
  },
  {
    id: "temporal",
    stopIndex: 4,
    sectionId: "Skills",
    macroDomainId: "temporal",
    displayTitle: "Skills",
    anatomicalName: "Toolchain Matrix",
    shortLabel: "SKILLS",
    stratumCode: "Skills",
    hardwareArchetype: "Software, Hardware, Enterprise & 3D",
    textureFamily: "npu-signal",
    waveformLabel: "WEBGL · HLS · ERP · CAD",
    transitSummary: "",
    accent: "primary",
    framingMode: "split-left",
    anchor3D: [-2.15, -1.52, 2.65],
    vantageOffset3D: [0.92, 0.96, 2.18],
    mapNode2D: [18, 48],
    callouts: {
      soma: {
        id: "temporal-soma",
        partRole: "soma",
        roleBadge: "CORE",
        partName: "Software & WebGL Runtime Core",
        specTag: "TypeScript · React · R3F · C++",
      },
      memory: {
        id: "temporal-memory",
        partRole: "memory",
        roleBadge: "MEMORY",
        partName: "Silicon & Enterprise Registry",
        specTag: "Google XLS · VHDL · SAP · CPQ",
      },
      dendrite: {
        id: "temporal-dendrite",
        partRole: "dendrite",
        roleBadge: "BUS",
        partName: "Spatial CAD & Media Signal Bus",
        specTag: "Inventor · Blender · Ableton Live",
      },
      axon: {
        id: "temporal-axon",
        partRole: "axon",
        roleBadge: "UPLINK",
        partName: "Cloud & Analytics Telemetry",
        specTag: "Next.js · SQL · Power BI",
      },
    },
  },
  {
    id: "hippocampus",
    stopIndex: 5,
    sectionId: "Education",
    macroDomainId: "parietal",
    displayTitle: "Education",
    anatomicalName: "Research & Leadership",
    shortLabel: "EDUCATION",
    stratumCode: "Education",
    hardwareArchetype: "Degrees, Honors & Leadership",
    textureFamily: "rt-vcache",
    waveformLabel: "CS · COMPE · M.ENG",
    transitSummary: "",
    accent: "tertiary",
    framingMode: "split-right",
    anchor3D: [1.05, -1.80, 3.55],
    vantageOffset3D: [-0.68, 0.92, 2.18],
    mapNode2D: [40, 60],
    callouts: {
      soma: {
        id: "hippocampus-soma",
        partRole: "soma",
        roleBadge: "CORE",
        partName: "Dual-Degree Engineering Core",
        specTag: "B.A. CS · B.S. CompE · M.Eng.",
      },
      memory: {
        id: "hippocampus-memory",
        partRole: "memory",
        roleBadge: "MEMORY",
        partName: "EEG & Academic Honors Archive",
        specTag: "Skandalaris · President's Award",
      },
      dendrite: {
        id: "hippocampus-dendrite",
        partRole: "dendrite",
        roleBadge: "BUS",
        partName: "Organization & Outreach Bus",
        specTag: "ASA President (200%+) · TEIMS",
      },
      axon: {
        id: "hippocampus-axon",
        partRole: "axon",
        roleBadge: "UPLINK",
        partName: "Data Analytics & Community Link",
        specTag: "Engineering Management Focus",
      },
    },
  },
  {
    id: "brainstem",
    stopIndex: 6,
    sectionId: "Contact",
    macroDomainId: "occipital",
    displayTitle: "Contact",
    anatomicalName: "Contact",
    shortLabel: "CONTACT",
    stratumCode: "Contact",
    hardwareArchetype: "Direct Email & Social Profiles",
    textureFamily: "photonic-switch",
    waveformLabel: "CONTACT",
    transitSummary: "",
    accent: "primary",
    framingMode: "terminal-dock",
    anchor3D: [0.0, -2.15, 4.62],
    vantageOffset3D: [0.0, 0.74, 2.15],
    mapNode2D: [50, 93],
    callouts: {
      soma: {
        id: "brainstem-soma",
        partRole: "soma",
        roleBadge: "CORE",
        partName: "Direct Engagement Router",
        specTag: "Systems · CPQ/ERP · Spatial HCI",
      },
      memory: {
        id: "brainstem-memory",
        partRole: "memory",
        roleBadge: "MEMORY",
        partName: "One-Click Dispatch Buffer",
        specTag: "kharlley24@gmail.com",
      },
      dendrite: {
        id: "brainstem-dendrite",
        partRole: "dendrite",
        roleBadge: "BUS",
        partName: "Verified External Channel Bus",
        specTag: "LinkedIn · GitHub · Portfolio",
      },
      axon: {
        id: "brainstem-axon",
        partRole: "axon",
        roleBadge: "UPLINK",
        partName: "Dorsal Cortex Return Conduit",
        specTag: "Full-Stack Interactive Loop",
      },
    },
  },
];

export const BRAIN_REGION_BY_ID: Record<BrainRegionId, BrainRegionSpec> = {
  thalamus: BRAIN_REGIONS[0],
  occipital: BRAIN_REGIONS[1],
  frontal: BRAIN_REGIONS[2],
  temporal: BRAIN_REGIONS[3],
  hippocampus: BRAIN_REGIONS[4],
  brainstem: BRAIN_REGIONS[5],
};

export const BRAIN_REGION_BY_SECTION: Record<SectionId, BrainRegionSpec> = {
  About: BRAIN_REGIONS[0],
  Portfolio: BRAIN_REGIONS[1],
  Experience: BRAIN_REGIONS[2],
  Skills: BRAIN_REGIONS[3],
  Education: BRAIN_REGIONS[4],
  Contact: BRAIN_REGIONS[5],
};

const SECTION_TITLES: Record<SectionId, string> = {
  About: "About Me",
  Portfolio: "Portfolio",
  Experience: "Work Experience",
  Skills: "Skills & Technologies",
  Education: "Education, Honors & Leadership",
  Contact: "Get In Touch",
};

export const SECTIONS_META: readonly SectionMeta[] = BRAIN_REGIONS.map((region) => ({
  id: region.sectionId,
  regionId: region.id,
  framingMode: region.framingMode,
  navLabel: region.shortLabel,
  title: SECTION_TITLES[region.sectionId],
  stratum: region.stratumCode,
  accent: region.accent,
}));

export const SECTION_BY_ID: Record<SectionId, SectionMeta> = {
  About: SECTIONS_META[0],
  Portfolio: SECTIONS_META[1],
  Experience: SECTIONS_META[2],
  Skills: SECTIONS_META[3],
  Education: SECTIONS_META[4],
  Contact: SECTIONS_META[5],
};

export const narrative =
  "My career has been defined by translating complex technical and operational requirements into resilient production systems — from EEG brainwave biometrics research at DePauw and silicon synthesis tooling on Google's XLS compiler to global enterprise cloud ERP and Configure-to-Order platforms at Deloitte and Häfele. Across every layer of the stack, I operate as a systems architect, cross-functional translator, and builder connecting people, engineering constraints, and spatial interfaces to deliver measurable business value.";

export const aboutContent: AboutContent = {
  leadSegments: [
    { text: "Hello — I am " },
    { text: "Kevin Eyram Harlley", accent: "primary" },
    { text: ", a " },
    { text: "Full-Stack Systems & Spatial HCI Architect", accent: "secondary" },
    { text: " building across neural signals, silicon synthesis, and global enterprise platforms." },
  ],
  paragraphs: [
    "Trained across a dual-degree engineering and liberal arts track at DePauw University and Washington University in St. Louis (B.A. Computer Science, B.S. Computer Engineering, M.Eng. Engineering Management with a Data Analytics focus), I operate as a cross-functional translator between hard engineering constraints and human-centered execution.",
    "Across enterprise cyber-recovery, Google XLS compiler synthesis, EEG biometric research, and custom React Three Fiber shader engines, my focus stays constant: clarity under ambiguity, measurable business leverage, and durable architecture.",
  ],
  operatingModes: [
    {
      id: "mode-cpq-erp",
      code: "MODE 01",
      title: "Enterprise CPQ & ERP Architecture",
      summary:
        "Configure-to-Order constraint engines, SAP/Oracle variant pricing, global consolidation, and post-incident system recovery.",
      accent: "secondary",
    },
    {
      id: "mode-compilers-signals",
      code: "MODE 02",
      title: "Compilers, Full-Stack & Applied Signals",
      summary:
        "TypeScript/React platforms, C++ high-level silicon synthesis tooling, relational data modeling, and EEG signal pipelines.",
      accent: "primary",
    },
    {
      id: "mode-spatial-delivery",
      code: "MODE 03",
      title: "Spatial 3D HCI & Technical Delivery",
      summary:
        "Hardware-inspired WebGL/GLSL interfaces, mechanical CAD & DSP workflows, and discovery-to-hypercare Agile execution.",
      accent: "tertiary",
    },
  ],
  headshotSrc: "/images/headshot.webp",
  headshotAlt: "Portrait of Kevin Eyram Harlley",
};

export const contactContent: ContactContent = {
  badge: "",
  heading: "Start a Conversation",
  subtitle:
    "Open to senior systems architecture, enterprise CPQ/ERP leadership, and spatial HCI engineering engagements.",
  engagementTags: [
    "Enterprise CPQ & ERP Architecture",
    "Full-Stack & Spatial WebGL Systems",
    "Technical Advisory & Recovery",
  ],
  returnLabel: "Return to Home ↑",
  copyrightName: "Kevin Eyram Harlley",
  colophon: "Built with Next.js · React Three Fiber",
};

export const educationSectionLabels = {
  awardsCategory: "AWARDS & HONORS",
  leadershipCategory: "LEADERSHIP & COMMUNITY",
} as const;

export const skillsSectionLabels = {
  allFilter: "ALL",
} as const;
