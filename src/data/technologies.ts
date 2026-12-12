import {
  FaBox,
  FaBuilding,
  FaChartBar,
  FaChartLine,
  FaCode,
  FaCube,
  FaDatabase,
  FaDiceD6,
  FaMicrochip,
  FaMusic,
  FaPython,
  FaReact,
  FaSalesforce,
  FaSlidersH,
} from "react-icons/fa";
import { SiTypescript } from "react-icons/si";
import type { Accent, TechGroup, Technology } from "./types";

export const techGroupMeta: Record<
  TechGroup,
  { label: string; subtitle: string; accent: Accent; order: number }
> = {
  "software-webgl": {
    label: "SOFTWARE & WEBGL",
    subtitle: "Full-stack web, spatial 3D shaders, and systems programming",
    accent: "primary",
    order: 1,
  },
  "silicon-hardware": {
    label: "SILICON & HARDWARE",
    subtitle: "High-level hardware synthesis, RTL verification, and signal pipelines",
    accent: "tertiary",
    order: 2,
  },
  "enterprise-data": {
    label: "ENTERPRISE & DATA",
    subtitle: "Configure-to-Order CPQ/ERP platforms, CRM, and analytics",
    accent: "secondary",
    order: 3,
  },
  "spatial-cad-audio": {
    label: "3D, CAD & AUDIO",
    subtitle: "Mechanical CAD, real-time 3D assets, broadcast media, and DSP audio",
    accent: "tertiary",
    order: 4,
  },
};

export const techGroupOrder: TechGroup[] = (
  Object.entries(techGroupMeta) as [TechGroup, (typeof techGroupMeta)[TechGroup]][]
)
  .sort((a, b) => a[1].order - b[1].order)
  .map(([key]) => key);

export const technologies: Technology[] = [
  // Software & WebGL (6)
  {
    id: "typescript",
    name: "TypeScript",
    icon: SiTypescript,
    applicationBadge: "ARCHITECTURE",
    accent: "primary",
    group: "software-webgl",
    brandTone: "blue",
  },
  {
    id: "react",
    name: "React",
    icon: FaReact,
    applicationBadge: "ARCHITECTURE",
    accent: "primary",
    group: "software-webgl",
    brandTone: "cyan",
  },
  {
    id: "nextjs",
    name: "Next.js",
    icon: FaDiceD6,
    applicationBadge: "ARCHITECTURE",
    accent: "primary",
    group: "software-webgl",
    brandTone: "neutral",
  },
  {
    id: "r3f",
    name: "React Three Fiber",
    icon: FaCube,
    applicationBadge: "ARCHITECTURE",
    accent: "primary",
    group: "software-webgl",
    brandTone: "cyan",
  },
  {
    id: "python",
    name: "Python",
    icon: FaPython,
    applicationBadge: "SYNTHESIS / R&D",
    accent: "primary",
    group: "software-webgl",
    brandTone: "blue",
  },
  {
    id: "cpp",
    name: "C++",
    icon: FaCode,
    applicationBadge: "SYNTHESIS / R&D",
    accent: "primary",
    group: "software-webgl",
    brandTone: "blue",
  },

  // Silicon & Hardware (4)
  {
    id: "google-xls",
    name: "Google XLS / HLS",
    icon: FaMicrochip,
    applicationBadge: "SYNTHESIS / R&D",
    accent: "tertiary",
    group: "silicon-hardware",
    brandTone: "cyan",
  },
  {
    id: "vhdl",
    name: "VHDL",
    icon: FaMicrochip,
    applicationBadge: "SYNTHESIS / R&D",
    accent: "tertiary",
    group: "silicon-hardware",
    brandTone: "teal",
  },
  {
    id: "vivado",
    name: "Vivado",
    icon: FaMicrochip,
    applicationBadge: "SYNTHESIS / R&D",
    accent: "tertiary",
    group: "silicon-hardware",
    brandTone: "purple",
  },
  {
    id: "matlab",
    name: "MATLAB",
    icon: FaChartLine,
    applicationBadge: "SYNTHESIS / R&D",
    accent: "tertiary",
    group: "silicon-hardware",
    brandTone: "red",
  },

  // Enterprise & Data (5)
  {
    id: "configure-one",
    name: "Configure One CPQ",
    icon: FaBuilding,
    applicationBadge: "ARCHITECTURE",
    accent: "secondary",
    group: "enterprise-data",
    brandTone: "blue",
  },
  {
    id: "sap",
    name: "SAP Variant Article",
    icon: FaBuilding,
    applicationBadge: "PRODUCTION",
    accent: "secondary",
    group: "enterprise-data",
    brandTone: "cyan",
  },
  {
    id: "salesforce",
    name: "Salesforce",
    icon: FaSalesforce,
    applicationBadge: "PRODUCTION",
    accent: "secondary",
    group: "enterprise-data",
    brandTone: "blue",
  },
  {
    id: "sql",
    name: "SQL",
    icon: FaDatabase,
    applicationBadge: "PRODUCTION",
    accent: "secondary",
    group: "enterprise-data",
    brandTone: "cyan",
  },
  {
    id: "powerbi",
    name: "Power BI",
    icon: FaChartBar,
    applicationBadge: "PRODUCTION",
    accent: "secondary",
    group: "enterprise-data",
    brandTone: "yellow",
  },

  // 3D, CAD & Audio (5)
  {
    id: "inventor",
    name: "Autodesk Inventor",
    icon: FaBox,
    applicationBadge: "PRODUCTION",
    accent: "tertiary",
    group: "spatial-cad-audio",
    brandTone: "yellow",
  },
  {
    id: "fusion",
    name: "Fusion 360",
    icon: FaBox,
    applicationBadge: "PRODUCTION",
    accent: "tertiary",
    group: "spatial-cad-audio",
    brandTone: "orange",
  },
  {
    id: "blender",
    name: "Blender",
    icon: FaCube,
    applicationBadge: "CREATIVE STUDIO",
    accent: "tertiary",
    group: "spatial-cad-audio",
    brandTone: "orange",
  },
  {
    id: "ableton",
    name: "Ableton Live",
    icon: FaMusic,
    applicationBadge: "CREATIVE STUDIO",
    accent: "tertiary",
    group: "spatial-cad-audio",
    brandTone: "neutral",
  },
  {
    id: "maxforlive",
    name: "Max for Live",
    icon: FaSlidersH,
    applicationBadge: "CREATIVE STUDIO",
    accent: "tertiary",
    group: "spatial-cad-audio",
    brandTone: "cyan",
  },
];
