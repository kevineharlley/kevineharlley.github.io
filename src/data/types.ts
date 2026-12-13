import type { IconType } from "react-icons";
import type { Accent } from "@/lib/accent";

export type { Accent } from "@/lib/accent";

export type BrainDomainId = "frontal" | "parietal" | "temporal" | "occipital" | "hub";

export type BrainRegionId =
  | "thalamus"
  | "occipital"
  | "frontal"
  | "temporal"
  | "hippocampus"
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
  | "rt-vcache"
  | "ouroboros-cpu";

export interface SubModuleCallout {
  index: number;
  anchorId: string;
  badge: string;
  title: string;
  specTag: string;
  focusOffset: readonly [number, number, number];
}

export interface HardwareComponentCallout {
  id: string;
  partRole: NeuralPartRole;
  roleBadge: string;
  partName: string;
  specTag: string;
}

export interface BrainRegionSpec {
  id: BrainRegionId;
  stopIndex: 1 | 2 | 3 | 4 | 5 | 6;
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
  subModules: readonly SubModuleCallout[];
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

export interface HeroCtaSpec {
  label: string;
  targetRegionId: BrainRegionId;
}

export interface HeroContent {
  name: string;
  tagline: string;
  thesis: string;
  defaultTelemetry: string;
  scrollPrompt: string;
  primaryCta: HeroCtaSpec;
  secondaryCta: HeroCtaSpec;
  proofAnchors: readonly string[];
  domains: Record<BrainDomainId, HeroStratumDomain>;
}

export type SectionId =
  | "About"
  | "Portfolio"
  | "Experience"
  | "Skills"
  | "Education"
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
  | "software-webgl"
  | "silicon-hardware"
  | "enterprise-data"
  | "spatial-cad-audio"
  | "consulting-governance";

export type TechApplicationBadge =
  | "ARCHITECTURE"
  | "PRODUCTION"
  | "SYNTHESIS / R&D"
  | "CREATIVE STUDIO";

export interface Technology {
  id: string;
  name: string;
  icon: IconType;
  tier: "primary" | "secondary";
  applicationBadge: TechApplicationBadge;
  accent: Accent;
  group: TechGroup;
  brandTone?: BrandTone;
}

export type CompetencyArea = "leadership" | "product" | "consulting" | "itops" | "research" | "media";

export interface CompetencyProofLink {
  label: string;
  targetRegionId: BrainRegionId;
}

export interface CompetencyPillar {
  id: CompetencyArea;
  code: string;
  title: string;
  accent: Accent;
  summary: string;
  capabilities: readonly string[];
  architecturalEvidence: readonly string[];
  proofLinks: readonly CompetencyProofLink[];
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

export interface AboutOperatingMode {
  id: string;
  code: string;
  title: string;
  summary: string;
  accent: Accent;
}

export interface AboutContent {
  leadSegments: AboutTextSegment[];
  paragraphs: string[];
  operatingModes: readonly AboutOperatingMode[];
  headshotSrc: string;
  headshotAlt: string;
}

export interface ContactContent {
  badge: string;
  heading: string;
  subtitle: string;
  engagementTags: readonly string[];
  returnLabel: string;
  copyrightName: string;
  colophon: string;
}

export interface ExperienceKpiItem {
  id: string;
  value: string;
  label: string;
  accent: Accent;
}

export interface WorkExperience {
  id: string;
  company: string;
  role: string;
  dateRange?: string;
  tier: "primary" | "foundation";
  kpis?: readonly string[];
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

export type ProjectDomain = "enterprise-cloud" | "silicon-signals" | "web-spatial";

export type ProjectBlueprintId =
  | "hafele-cto"
  | "deloitte-erp"
  | "google-xls"
  | "depauw-eeg"
  | "brain-silicon"
  | "qstodian-iot"
  | "depauw-vendor"
  | "ai-energy";

export interface Project {
  id: string;
  blueprintId: ProjectBlueprintId;
  tier: "flagship" | "supporting";
  domain: ProjectDomain;
  domainLabel: string;
  code: string;
  title: string;
  contextTag: string;
  headlineMetric: string;
  problemConstraints: string;
  decisions: readonly string[];
  outcome: string;
  stack: readonly string[];
  linkHref?: string;
  linkText?: string;
  accent: Accent;
}

export type SymphonyPresetId =
  | "beethoven-5"
  | "bach-brandenburg-3"
  | "dvorak-9"
  | "poly-3-4-5"
  | "bell-12-8"
  | "euclidean-5-8-7-12";

export type HardwareVoiceTier = "backbone" | "collateralA" | "collateralB" | "dendrite";

export interface MusicalNoteStep {
  /** 0 = musical rest (empty dark gap on linkage); 0.35..1.0 = pulse size & HDR intensity */
  velocity: number;
  /** MIDI note number for optional Web Audio synthesis */
  midi: number;
  /** 0.25..1.8 relative sustain / soliton tail length multiplier */
  gate: number;
}

export interface VoiceSequenceSpec {
  /** Physical step-rings etched per linkage segment for this voice */
  stepsPerLink: number;
  /** Musical step ticks per bar cycle */
  subdivisionsPerBar: number;
  /** Repeating multi-bar or single-bar note/rest sequence */
  pattern: readonly MusicalNoteStep[];
}

export interface SymphonyPreset {
  id: SymphonyPresetId;
  category: "symphony" | "polyrhythm";
  title: string;
  shortTitle: string;
  subtitle: string;
  meterBadge: string;
  baseBpm: number;
  beatsPerBar: number;
  accent: Accent;
  /** Harmonic frequency multipliers locking EegHorizonWave to the active score */
  eegHarmonics: readonly [number, number, number];
  /** Chord tones (MIDI) triggered on beat-quantized 3D chip click flourishes */
  flourishChordMidi: readonly number[];
  voices: Record<HardwareVoiceTier, VoiceSequenceSpec>;
}
