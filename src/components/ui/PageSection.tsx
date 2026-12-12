import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { BrainRegionId, SectionFramingMode } from "@/data/types";
import type { Accent } from "@/lib/accent";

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
  "split-right":
    "lg:ml-auto lg:w-[63%] max-w-4xl neural-section-shell rounded-2xl p-5 sm:p-8",
  "split-left":
    "lg:mr-auto lg:w-[63%] max-w-4xl neural-section-shell rounded-2xl p-5 sm:p-8",
  "crown-wide":
    "max-w-5xl mx-auto neural-section-shell rounded-2xl p-5 sm:p-8",
  "terminal-dock":
    "max-w-5xl mx-auto neural-section-shell rounded-2xl p-6 sm:p-8",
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
  const paddingTop =
    framingMode === "terminal-dock" ? "pt-14 sm:pt-20 pb-16 sm:pb-24" : "py-10 sm:py-16";

  return (
    <section
      id={id}
      tabIndex={-1}
      className={`scroll-mt-20 focus:outline-none ${paddingTop} pointer-events-none ${className}`.trim()}
    >
      <div className="container mx-auto px-4 sm:px-8">
        <div
          data-ui-surface
          className={`pointer-events-auto ${FRAMING_SHELL_CLASSES[framingMode]}`}
        >
          <SectionHeading
            title={title}
            accent={accent}
            stratum={stratum}
            regionId={regionId}
            framingMode={framingMode}
          />
          {children}
        </div>
      </div>
    </section>
  );
}
