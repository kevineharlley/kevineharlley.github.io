import type { BrainRegionId, SectionFramingMode } from "@/data/types";
import { ACCENT_BG, ACCENT_GLOW_TEXT, ACCENT_TEXT, type Accent } from "@/lib/accent";

type SectionHeadingProps = {
  title: string;
  accent: Accent;
  stratum?: string;
  regionId?: BrainRegionId;
  framingMode?: SectionFramingMode;
};

export function SectionHeading({
  title,
  accent,
  framingMode = "crown-wide",
}: SectionHeadingProps) {
  const isCentered = framingMode === "terminal-dock" || framingMode === "crown-wide";

  return (
    <div
      className={`mb-9 flex flex-col ${
        isCentered ? "items-center text-center" : "items-start text-left"
      }`}
    >
      <h2
        className={`text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight ${ACCENT_TEXT[accent]} ${ACCENT_GLOW_TEXT[accent]}`}
      >
        {title}
      </h2>
      <span
        aria-hidden="true"
        className={`mt-3 block h-0.5 w-12 rounded-full ${ACCENT_BG[accent]} opacity-70`}
      />
    </div>
  );
}
