import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import type { Accent } from "@/lib/accent";

export type { Accent } from "@/lib/accent";

export type BrainDomainId = "frontal" | "parietal" | "temporal" | "occipital" | "hub";

export type BrainRegionId =
  | "thalamus"
  | "frontal"
  | "parietal"
  | "temporal"
  | "occipital"
  | "hippocampus"
  | "cerebellum"
  | "brainstem";

export type SectionFramingMode =
  | "split-left"
  | "split-right"
  | "crown-wide"
  | "terminal-dock";

export type NeuralPartRole = "soma" | "memory" | "dendrite" | "axon";

export type NeuronTextureFamily =
  | "photonic-switch"
  | "cowos-accelerator"
  | "npu-signal"
  | "rt-vcache";

export interface HardwareComponentCallout {
  id: string;
  partRole: NeuralPartRole;
  roleBadge: string;
  partName: string;
  specTag: string;
}

export interface BrainRegionSpec {
  id: BrainRegionId;
  stopIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  sectionId: SectionId;
  macroDomainId: BrainDomainId;
  displayTitle: string;
  anatomicalName: string;
  shortLabel: string;
  stratumCode: string;
  hardwareArchetype: string;
  textureFamily: NeuronTextureFamily;
  waveformLabel: string;
  transitSummary: string;
  accent: Accent;
  framingMode: SectionFramingMode;
  anchor3D: readonly [number, number, number];
  vantageOffset3D: readonly [number, number, number];
  mapNode2D: readonly [number, number];
  callouts: Record<NeuralPartRole, HardwareComponentCallout>;
}

export interface HeroStratumDomain {
  id: BrainDomainId;
  label: string;
  shortLabel: string;
  stratum: string;
  waveformLabel: string;
  targetSection: SectionId;
  accent: Accent;
}

export interface HeroContent {
  name: string;
  tagline: string;
  defaultTelemetry: string;
  scrollPrompt: string;
  domains: Record<BrainDomainId, HeroStratumDomain>;
}

export type SectionId =
  | "About"
  | "Experience"
  | "Competencies"
  | "Skills"
  | "Portfolio"
  | "Education"
  | "Leadership"
  | "Contact";

export interface SectionMeta {
  id: SectionId;
  regionId: BrainRegionId;
  framingMode: SectionFramingMode;
  navLabel: string;
  title: string;
  stratum: string;
  accent: Accent;
}

export type BrandTone =
  | "neutral"
  | "orange"
  | "blue"
  | "yellow"
  | "cyan"
  | "green"
  | "pink"
  | "red"
  | "purple"
  | "teal";

export type TechGroup =
  | "coding-languages"
  | "coding-frameworks"
  | "coding-cloud"
  | "hardware"
  | "media-autodesk"
  | "media-adobe"
  | "media-video"
  | "media-music"
  | "enterprise-microsoft"
  | "enterprise-erp"
  | "enterprise-general";

export interface Technology {
  id: string;
  name: string;
  icon: IconType;
  level: number;
  accent: Accent;
  group: TechGroup;
  brandTone?: BrandTone;
}

export type CompetencyArea = "leadership" | "product" | "consulting" | "itops" | "research" | "media";

export interface CoreCompetency {
  id: string;
  name: string;
  level: number;
  area: CompetencyArea;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  focus?: string;
  graduationYear: string;
  accent: Accent;
  icon?: IconType;
}

export interface Award {
  id: string;
  title: string;
  organization?: string;
  accent: Accent;
  icon?: IconType;
}

export interface ContactInfo {
  email: string;
  linkedin: string;
  github: string;
  website: string;
}

export interface AboutTextSegment {
  text: string;
  accent?: Accent;
}

export interface AboutContent {
  leadSegments: AboutTextSegment[];
  paragraphs: string[];
  headshotSrc: string;
  headshotAlt: string;
}

export interface ContactContent {
  badge: string;
  heading: string;
  subtitle: string;
  copyrightName: string;
  colophon: string;
}

export interface WorkExperience {
  id: string;
  company: string;
  role: string;
  dateRange?: string;
  summary: string;
  details: string[];
  logo?: string;
  icon?: IconType;
  accent: Accent;
}

export interface OtherExperience {
  id: string;
  category: "leadership";
  title: string;
  subtitle?: string;
  description: string;
  details: string[];
  icon: IconType;
  accent: Accent;
}

export interface Project {
  id: string;
  title: string;
  description: ReactNode;
  image: string;
  linkHref?: string;
  linkText?: string;
  accent: Accent;
  details?: string[];
}
