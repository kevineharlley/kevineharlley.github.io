"use client";

import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { BrainRegionId, SectionFramingMode } from "@/data/types";
import type { Accent } from "@/lib/accent";
import { useBrainDiveUi } from "@/lib/brainDiveStore";

type PageSectionProps = {
  id: string;
  title: string;
  accent: Accent;
  stratum?: string;
  regionId?: BrainRegionId;
  framingMode?: SectionFramingMode;
  className?: string;
  children: ReactNode;
};

const FRAMING_SHELL_CLASSES: Record<SectionFramingMode, string> = {
  "split-right": "lg:ml-auto lg:w-[62%] xl:w-[60%] max-w-4xl",
  "split-left": "lg:mr-auto lg:w-[62%] xl:w-[60%] max-w-4xl",
  "crown-wide": "max-w-5xl mx-auto",
  "terminal-dock": "max-w-5xl mx-auto",
};

export function PageSection({
  id,
  title,
  accent,
  stratum,
  regionId,
  framingMode = "crown-wide",
  className = "",
  children,
}: PageSectionProps) {
  const { inspect3dActive } = useBrainDiveUi();
  const paddingTop =
    framingMode === "terminal-dock" ? "pt-14 sm:pt-20 pb-16 sm:pb-24" : "py-10 sm:py-16";

  return (
    <section
      id={id}
      tabIndex={-1}
      className={`scroll-mt-20 focus:outline-none ${paddingTop} pointer-events-none ${className}`.trim()}
    >
      <div className="container mx-auto px-4 sm:px-8 pointer-events-none">
        <div className={`pointer-events-none ${FRAMING_SHELL_CLASSES[framingMode]}`}>
          <SectionHeading
            title={title}
            accent={accent}
            stratum={stratum}
            regionId={regionId}
            framingMode={framingMode}
          />
          <div
            inert={inspect3dActive || undefined}
            className={
              inspect3dActive
                ? "opacity-15 pointer-events-none [&_*]:!pointer-events-none transition-opacity duration-200"
                : "transition-opacity duration-200"
            }
          >
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
