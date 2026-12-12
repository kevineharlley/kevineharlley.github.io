import { BRAIN_REGION_BY_ID } from "@/data/profile";
import type { BrainRegionId } from "@/data/types";

interface SynapticTransitProps {
  regionId: BrainRegionId;
}

export function SynapticTransit({ regionId }: SynapticTransitProps) {
  const region = BRAIN_REGION_BY_ID[regionId];

  return (
    <div
      data-synaptic-transit={region.stopIndex}
      data-region-index={region.stopIndex - 1}
      aria-hidden="true"
      className="relative w-full h-[24svh] min-h-[9.5rem] motion-reduce:h-12 motion-reduce:min-h-0 pointer-events-none"
    />
  );
}
