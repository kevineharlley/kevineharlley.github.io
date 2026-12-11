import Image from "next/image";
import { PageSection } from "@/components/ui/PageSection";
import { SocialLinks } from "@/components/ui/SocialLinks";
import { aboutContent, SECTION_BY_ID } from "@/data";
import { ACCENT_TEXT } from "@/lib/accent";

export function About() {
  return (
    <PageSection
      {...SECTION_BY_ID.About}
    >
      <div className="relative max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 items-center md:items-start">
          <div className="md:col-span-3 chip-card rounded-lg p-6 sm:p-8 space-y-4 max-w-prose mx-auto text-base">
            <p className="text-fg-strong leading-relaxed">
              {aboutContent.leadSegments.map((segment, index) =>
                segment.accent ? (
                  <span key={index} className={`font-medium ${ACCENT_TEXT[segment.accent]}`}>
                    {segment.text}
                  </span>
                ) : (
                  <span key={index}>{segment.text}</span>
                )
              )}
            </p>
            {aboutContent.paragraphs.map((paragraph, index) => (
              <p key={index} className="text-fg leading-relaxed">
                {paragraph}
              </p>
            ))}
            <div className="pt-3">
              <SocialLinks size="sm" />
            </div>
          </div>

          <div className="md:col-span-2 flex flex-col items-center">
            <div className="relative w-full max-w-[20rem] aspect-square mx-auto drop-shadow-xl">
              <div className="absolute inset-[5.5%] overflow-hidden [clip-path:polygon(20.5%_0%,79.5%_0%,100%_20.5%,100%_79.5%,79.5%_100%,20.5%_100%,0%_79.5%,0%_20.5%)] bg-surface">
                <Image
                  src={aboutContent.headshotSrc}
                  alt={aboutContent.headshotAlt}
                  width={336}
                  height={336}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              </div>
              {/* Octagonal wafer/interposer SVG bezel with uniform stroke around all 8 chamfered edges */}
              <svg
                viewBox="0 0 200 200"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <polygon
                  points="40,3 160,3 197,40 197,160 160,197 40,197 3,160 3,40"
                  className="fill-none stroke-primary/35"
                  strokeWidth="1.25"
                />
                <polygon
                  points="43,11 157,11 189,43 189,157 157,189 43,189 11,157 11,43"
                  className="fill-none stroke-quaternary"
                  strokeWidth="3"
                />
                <line x1="100" y1="1" x2="100" y2="8" className="stroke-primary" strokeWidth="1.5" />
                <line x1="100" y1="192" x2="100" y2="199" className="stroke-primary" strokeWidth="1.5" />
                <line x1="1" y1="100" x2="8" y2="100" className="stroke-primary" strokeWidth="1.5" />
                <line x1="192" y1="100" x2="199" y2="100" className="stroke-primary" strokeWidth="1.5" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </PageSection>
  );
}
