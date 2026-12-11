import {
  FaArchive,
  FaBolt,
  FaBox,
  FaBuilding,
  FaChartBar,
  FaChartLine,
  FaCode,
  FaCss3,
  FaCube,
  FaDatabase,
  FaDiceD6,
  FaFigma,
  FaFileExcel,
  FaFilePowerpoint,
  FaFileWord,
  FaFilm,
  FaGitAlt,
  FaHtml5,
  FaJava,
  FaJs,
  FaMicrochip,
  FaMicrosoft,
  FaMusic,
  FaNodeJs,
  FaPalette,
  FaPenNib,
  FaPlay,
  FaProjectDiagram,
  FaPython,
  FaReact,
  FaSalesforce,
  FaSlidersH,
  FaUsb,
  FaWaveSquare,
  FaWind,
} from "react-icons/fa";
import { SiTypescript } from "react-icons/si";
import type { Accent, TechGroup, Technology } from "./types";

export const techGroupMeta: Record<TechGroup, { label: string; accent: Accent; order: number }> = {
  "coding-languages": { label: "LANGUAGES", accent: "primary", order: 1 },
  "coding-frameworks": { label: "FRAMEWORKS", accent: "primary", order: 2 },
  "coding-cloud": { label: "CLOUD & VERSION CONTROL", accent: "primary", order: 3 },
  hardware: { label: "HARDWARE", accent: "secondary", order: 4 },
  "enterprise-microsoft": { label: "MICROSOFT APPS", accent: "secondary", order: 5 },
  "enterprise-erp": { label: "ERP & CRM", accent: "secondary", order: 6 },
  "enterprise-general": { label: "GENERAL ENTERPRISE", accent: "secondary", order: 7 },
  "media-autodesk": { label: "AUTODESK SUITE", accent: "tertiary", order: 8 },
  "media-adobe": { label: "ADOBE SUITE", accent: "tertiary", order: 9 },
  "media-video": { label: "VIDEO & ANIMATION", accent: "tertiary", order: 10 },
  "media-music": { label: "MUSIC PRODUCTION", accent: "tertiary", order: 11 },
};

export const techGroupOrder: TechGroup[] = (
  Object.entries(techGroupMeta) as [TechGroup, (typeof techGroupMeta)[TechGroup]][]
)
  .sort((a, b) => a[1].order - b[1].order)
  .map(([key]) => key);

export const technologies: Technology[] = [
  // Coding — Languages
  { id: "typescript", name: "TypeScript", icon: SiTypescript, level: 4, accent: "primary", group: "coding-languages", brandTone: "blue" },
  { id: "javascript", name: "JavaScript", icon: FaJs, level: 4, accent: "primary", group: "coding-languages", brandTone: "yellow" },
  { id: "html", name: "HTML", icon: FaHtml5, level: 4, accent: "primary", group: "coding-languages", brandTone: "orange" },
  { id: "css", name: "CSS", icon: FaCss3, level: 4, accent: "primary", group: "coding-languages", brandTone: "blue" },
  { id: "sql", name: "SQL", icon: FaDatabase, level: 4, accent: "primary", group: "coding-languages", brandTone: "cyan" },
  { id: "python", name: "Python", icon: FaPython, level: 3, accent: "primary", group: "coding-languages", brandTone: "blue" },
  { id: "java", name: "Java", icon: FaJava, level: 3, accent: "primary", group: "coding-languages", brandTone: "orange" },
  { id: "cpp", name: "C++", icon: FaCode, level: 3, accent: "primary", group: "coding-languages", brandTone: "blue" },

  // Coding — Frameworks
  { id: "react", name: "React", icon: FaReact, level: 4, accent: "primary", group: "coding-frameworks", brandTone: "cyan" },
  { id: "nextjs", name: "Next.js", icon: FaDiceD6, level: 4, accent: "primary", group: "coding-frameworks", brandTone: "neutral" },
  { id: "tailwind", name: "Tailwind CSS", icon: FaWind, level: 4, accent: "primary", group: "coding-frameworks", brandTone: "teal" },
  { id: "nodejs", name: "Node.js", icon: FaNodeJs, level: 4, accent: "primary", group: "coding-frameworks", brandTone: "green" },
  { id: "r3f", name: "React Three Fiber", icon: FaCube, level: 3, accent: "primary", group: "coding-frameworks" },
  { id: "threejs", name: "Three.js", icon: FaCube, level: 3, accent: "primary", group: "coding-frameworks", brandTone: "neutral" },
  { id: "graphql", name: "GraphQL", icon: FaProjectDiagram, level: 3, accent: "primary", group: "coding-frameworks", brandTone: "pink" },
  { id: "matlab", name: "MATLAB", icon: FaChartLine, level: 2, accent: "primary", group: "coding-frameworks", brandTone: "red" },
  { id: "erlang", name: "Erlang", icon: FaMicrochip, level: 2, accent: "primary", group: "coding-frameworks", brandTone: "red" },

  // Coding — Cloud & Version Control
  { id: "git", name: "Git", icon: FaGitAlt, level: 4, accent: "primary", group: "coding-cloud", brandTone: "orange" },
  { id: "vercel", name: "Vercel", icon: FaPlay, level: 3, accent: "primary", group: "coding-cloud", brandTone: "neutral" },
  { id: "supabase", name: "Supabase", icon: FaBolt, level: 3, accent: "primary", group: "coding-cloud", brandTone: "green" },

  // Hardware
  { id: "vhdl", name: "VHDL", icon: FaMicrochip, level: 3, accent: "secondary", group: "hardware" },
  { id: "arduino", name: "Arduino", icon: FaUsb, level: 3, accent: "secondary", group: "hardware", brandTone: "teal" },
  { id: "vivado", name: "Vivado", icon: FaMicrochip, level: 3, accent: "secondary", group: "hardware" },

  // Media — Autodesk Suite
  { id: "inventor", name: "Inventor", icon: FaBox, level: 3, accent: "tertiary", group: "media-autodesk", brandTone: "yellow" },
  { id: "fusion", name: "Fusion 360", icon: FaBox, level: 3, accent: "tertiary", group: "media-autodesk", brandTone: "orange" },
  { id: "vault", name: "Vault", icon: FaArchive, level: 3, accent: "tertiary", group: "media-autodesk" },
  { id: "autocad", name: "AutoCAD", icon: FaPenNib, level: 2, accent: "tertiary", group: "media-autodesk", brandTone: "red" },

  // Media — Adobe Suite
  { id: "photoshop", name: "Photoshop", icon: FaPalette, level: 3, accent: "tertiary", group: "media-adobe", brandTone: "blue" },
  { id: "after-effects", name: "After Effects", icon: FaPalette, level: 2, accent: "tertiary", group: "media-adobe", brandTone: "purple" },
  { id: "illustrator", name: "Illustrator", icon: FaPalette, level: 2, accent: "tertiary", group: "media-adobe", brandTone: "orange" },

  // Media — Video & Animation
  { id: "imovie", name: "iMovie", icon: FaFilm, level: 3, accent: "tertiary", group: "media-video", brandTone: "purple" },
  { id: "final-cut-pro", name: "Final Cut Pro", icon: FaFilm, level: 3, accent: "tertiary", group: "media-video" },
  { id: "blender", name: "Blender", icon: FaCube, level: 2, accent: "tertiary", group: "media-video", brandTone: "orange" },

  // Media — Music Production
  { id: "ableton", name: "Ableton", icon: FaMusic, level: 4, accent: "tertiary", group: "media-music" },
  { id: "audacity", name: "Audacity", icon: FaWaveSquare, level: 3, accent: "tertiary", group: "media-music", brandTone: "blue" },
  { id: "maxforlive", name: "Max for Live", icon: FaSlidersH, level: 2, accent: "tertiary", group: "media-music" },

  // Enterprise — Microsoft Apps
  { id: "microsoft365", name: "Microsoft 365", icon: FaMicrosoft, level: 5, accent: "secondary", group: "enterprise-microsoft", brandTone: "neutral" },
  { id: "word", name: "Word", icon: FaFileWord, level: 5, accent: "secondary", group: "enterprise-microsoft", brandTone: "blue" },
  { id: "powerpoint", name: "PowerPoint", icon: FaFilePowerpoint, level: 5, accent: "secondary", group: "enterprise-microsoft", brandTone: "orange" },
  { id: "excel", name: "Excel", icon: FaFileExcel, level: 5, accent: "secondary", group: "enterprise-microsoft", brandTone: "green" },
  { id: "powerbi", name: "Power BI", icon: FaChartBar, level: 3, accent: "secondary", group: "enterprise-microsoft", brandTone: "yellow" },
  { id: "access", name: "Access", icon: FaDatabase, level: 3, accent: "secondary", group: "enterprise-microsoft", brandTone: "red" },

  // Enterprise — ERP & CRM
  { id: "configure-one", name: "Configure One CPQ", icon: FaBuilding, level: 4, accent: "secondary", group: "enterprise-erp" },
  { id: "sap", name: "SAP", icon: FaBuilding, level: 3, accent: "secondary", group: "enterprise-erp", brandTone: "cyan" },
  { id: "salesforce", name: "Salesforce", icon: FaSalesforce, level: 2, accent: "secondary", group: "enterprise-erp", brandTone: "blue" },

  // Enterprise — General
  { id: "tableau", name: "Tableau", icon: FaChartBar, level: 3, accent: "secondary", group: "enterprise-general", brandTone: "orange" },
  { id: "figma", name: "Figma", icon: FaFigma, level: 3, accent: "secondary", group: "enterprise-general", brandTone: "purple" },
];
