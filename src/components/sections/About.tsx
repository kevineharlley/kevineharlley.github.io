"use client";

import Image from "next/image";
import { isSubModuleActive } from "@/components/ui/HardwareCalloutOverlay";
import { PageSection } from "@/components/ui/PageSection";
import { SocialLinks } from "@/components/ui/SocialLinks";
import { aboutContent, SECTION_BY_ID } from "@/data/profile";
import { ACCENT_TEXT } from "@/lib/accent";
import { setHoveredSubModule, useBrainDiveUi } from "@/lib/brainDiveStore";

export function About() {
  const { activeSubModule, hoveredSubModule } = useBrainDiveUi();

  return (
    <PageSection {...SECTION_BY_ID.About}>
      <div className="relative space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-center md:items-start">
          <div
            data-ui-surface
            data-sub-module="thalamus:0"
            data-sub-active={
              isSubModuleActive("thalamus", 0, activeSubModule, hoveredSubModule)
                ? "true"
                : undefined
            }
            onMouseEnter={() =>
              setHoveredSubModule({ regionId: "thalamus", index: 0, source: "2d" })
            }
            onMouseLeave={() => setHoveredSubModule(null)}
            className="pointer-events-auto md:col-span-7 chip-card rounded-xl p-6 sm:p-8 space-y-4 text-sm sm:text-base"
          >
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
            <div className="pt-2">
              <SocialLinks size="sm" />
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col items-center">
            <div
              data-ui-surface
              className="pointer-events-auto relative w-full max-w-[15.5rem] sm:max-w-[17rem] aspect-square mx-auto drop-shadow-xl"
            >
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
              {/* Octagonal wafer/interposer SVG bezel harmonized with sleet-steel and gold */}
              <svg
                viewBox="0 0 200 200"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <polygon
                  points="40,3 160,3 197,40 197,160 160,197 40,197 3,160 3,40"
                  className="fill-none stroke-quaternary/45"
                  strokeWidth="1.25"
                />
                <polygon
                  points="43,11 157,11 189,43 189,157 157,189 43,189 11,157 11,43"
                  className="fill-none stroke-primary/80"
                  strokeWidth="2.5"
                />
                <line x1="100" y1="1" x2="100" y2="8" className="stroke-primary" strokeWidth="1.5" />
                <line x1="100" y1="192" x2="100" y2="199" className="stroke-primary" strokeWidth="1.5" />
                <line x1="1" y1="100" x2="8" y2="100" className="stroke-primary" strokeWidth="1.5" />
                <line x1="192" y1="100" x2="199" y2="100" className="stroke-primary" strokeWidth="1.5" />
              </svg>
            </div>
          </div>
        </div>

        {aboutContent.operatingModes.length > 0 && (
          <div
            data-ui-surface
            className="pointer-events-auto chip-card rounded-xl divide-y divide-border-subtle overflow-hidden"
            aria-label="Core architectural operating modes"
          >
            {aboutContent.operatingModes.map((mode, idx) => {
              const subIdx = idx + 1;
              const active = isSubModuleActive(
                "thalamus",
                subIdx,
                activeSubModule,
                hoveredSubModule
              );
              return (
                <div
                  key={mode.id}
                  data-sub-module={`thalamus:${subIdx}`}
                  data-sub-accent={mode.accent}
                  data-sub-active={active ? "true" : undefined}
                  onMouseEnter={() =>
                    setHoveredSubModule({ regionId: "thalamus", index: subIdx, source: "2d" })
                  }
                  onMouseLeave={() => setHoveredSubModule(null)}
                  className="px-6 py-5 sm:px-8 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-5"
                >
                  <div className="sm:w-56 shrink-0 flex items-baseline gap-2.5">
                    <span
                      className={`font-mono text-[11px] tracking-[0.14em] uppercase ${ACCENT_TEXT[mode.accent]}`}
                    >
                      {mode.code}
                    </span>
                    <h3 className="text-sm sm:text-[15px] font-semibold text-fg-strong leading-snug">
                      {mode.title}
                    </h3>
                  </div>
                  <p className="text-sm sm:text-[15px] text-fg leading-relaxed">{mode.summary}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageSection>
  );
}
