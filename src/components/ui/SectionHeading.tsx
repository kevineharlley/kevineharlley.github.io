import { ChipLabel } from "@/components/ui/ChipLabel";
import { ACCENT_GLOW_TEXT, ACCENT_TEXT, type Accent } from "@/lib/accent";

export function SectionHeading({
  title,
  accent,
  stratum,
}: {
  title: string;
  accent: Accent;
  stratum?: string;
}) {
  return (
    <div className="text-center mb-12 flex flex-col items-center">
      {stratum && <ChipLabel accent={accent}>{stratum}</ChipLabel>}
      <h2 className={`text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight ${ACCENT_TEXT[accent]} ${ACCENT_GLOW_TEXT[accent]}`}>
        {title}
      </h2>
    </div>
  );
}
