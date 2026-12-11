import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { SectionFramingMode } from "@/data/types";
import type { Accent } from "@/lib/accent";

type PageSectionProps = {
  id: string;
  title: string;
  accent: Accent;
  stratum?: string;
  framingMode?: SectionFramingMode;
  className?: string;
  children: ReactNode;
};

const FRAMING_SHELL_CLASSES: Record<SectionFramingMode, string> = {
  "split-right":
    "lg:ml-auto lg:w-[60%] max-w-3xl neural-section-shell rounded-2xl p-6 sm:p-8",
  "split-left":
    "lg:mr-auto lg:w-[60%] max-w-3xl neural-section-shell rounded-2xl p-6 sm:p-8",
  "crown-wide":
    "max-w-6xl mx-auto neural-section-shell rounded-2xl p-5 sm:p-8 md:p-10",
  "terminal-dock":
    "max-w-5xl mx-auto neural-section-shell rounded-2xl p-6 sm:p-8",
};

export function PageSection({
  id,
  title,
  accent,
  stratum,
  framingMode = "crown-wide",
  className = "",
  children,
}: PageSectionProps) {
  const paddingTop =
    framingMode === "terminal-dock" ? "pt-14 sm:pt-20 pb-16 sm:pb-24" : "py-10 sm:py-16";

  return (
    <section
      id={id}
      className={`scroll-mt-20 ${paddingTop} pointer-events-none ${className}`.trim()}
    >
      <div className="container mx-auto px-4 sm:px-8">
        <div
          data-ui-surface
          className={`pointer-events-auto ${FRAMING_SHELL_CLASSES[framingMode]}`}
        >
          <SectionHeading title={title} accent={accent} stratum={stratum} />
          {children}
        </div>
      </div>
    </section>
  );
}
