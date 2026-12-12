// ── Shared Types for the Cyber-Brain v2 5-Plane Parallax & R3F Engine ──────

import type { BrainRegionId } from "@/data/types";
import type { Accent } from "@/lib/accent";
import type { BrainContourDomainId } from "./brainContours";

export type BrainDomainId = BrainContourDomainId;
export type { BrainRegionId };

export interface BrainSceneProps {
  /** Externally previewed/focused macro domain from the Glass HUD switcher. */
  activeDomainId?: BrainDomainId | null;
  /** Externally previewed/focused interior brain region. */
  activeRegionId?: BrainRegionId | null;
  /** Fired on pointer hover/unhover over one of the 10 cortical/brainstem silicon dies. */
  onDomainChange?: (domain: BrainDomainId | null) => void;
  /** Fired when a user clicks a 3D lobe die to navigate to its target portfolio section. */
  onDomainSelect?: (domain: BrainDomainId, regionId?: BrainRegionId) => void;
  /** Fired once WebGL mounts and all 4 Cyber-Brain WebP maps finish uploading. */
  onReady?: () => void;
}

export interface ResolvedThemePalette {
  primary: string;
  secondary: string;
  tertiary: string;
  quaternary: string;
  quinary: string;
  voidColor: string;
  surfaceColor: string;
  boardColor: string;
  isLight: boolean;
}

export const DOMAIN_ACCENT_MAP: Record<BrainDomainId, Accent> = {
  frontal: "secondary",
  parietal: "tertiary",
  temporal: "primary",
  occipital: "secondary",
  hub: "primary",
};

export const ACCENT_INDEX_MAP: Record<Accent, 0 | 1 | 2 | 3 | 4> = {
  primary: 0,
  secondary: 1,
  tertiary: 2,
  quaternary: 3,
  quinary: 4,
};

export const DOMAIN_INDEX_MAP: Record<BrainDomainId, 0 | 1 | 2 | 3 | 4> = {
  frontal: 0,
  parietal: 1,
  temporal: 2,
  occipital: 3,
  hub: 4,
};

export const REGION_INDEX_MAP: Record<BrainRegionId, 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7> = {
  thalamus: 0,
  frontal: 1,
  parietal: 2,
  temporal: 3,
  occipital: 4,
  hippocampus: 5,
  cerebellum: 6,
  brainstem: 7,
};

export const MACRO_TO_DEFAULT_REGION: Record<BrainDomainId, BrainRegionId> = {
  hub: "thalamus",
  frontal: "frontal",
  parietal: "parietal",
  temporal: "temporal",
  occipital: "occipital",
};
