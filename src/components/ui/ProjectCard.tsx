"use client";

import { useId, useState } from "react";
import Image from "next/image";
import {
  ACCENT_BG,
  ACCENT_BG_SOFT,
  ACCENT_BORDER,
  ACCENT_CHIP_BORDER,
  ACCENT_GLOW,
  ACCENT_HOVER_BG,
  ACCENT_TEXT,
  type Accent,
} from "@/lib/accent";

export function ProjectCard({
  image,
  title,
  description,
  linkHref,
  linkText,
  details,
  accent = "primary",
}: {
  image: string;
  title: string;
  description: React.ReactNode;
  linkHref?: string;
  linkText?: string;
  details?: string[];
  accent?: Accent;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const hasDetails = Boolean(details && details.length > 0);

  return (
    <div
      className={`chip-card ${ACCENT_CHIP_BORDER[accent]} ${ACCENT_GLOW[accent]} rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-0 transition-all duration-300 h-full`}
    >
      <div className={`flex items-center justify-center p-6 ${ACCENT_BG_SOFT[accent]}`}>
        <Image
          src={image}
          alt={`${title} preview`}
          width={420}
          height={240}
          className="max-w-full max-h-56 object-contain drop-shadow-lg rounded"
          unoptimized
        />
      </div>
      <div className="flex flex-col gap-4 p-6 sm:p-8">
        <div className={`w-8 h-px ${ACCENT_BG[accent]}`} aria-hidden="true" />
        <h3 className={`text-2xl font-light ${ACCENT_TEXT[accent]}`}>{title}</h3>
        <p className="text-fg text-sm leading-relaxed">{description}</p>

        {isOpen && hasDetails && details && (
          <section
            id={detailsId}
            aria-label={`${title} details`}
            className="mt-2 pt-3 border-t border-border-subtle"
          >
            <ul className="space-y-2">
              {details.map((item, i) => (
                <li key={i} className="text-fg text-sm leading-relaxed flex gap-2">
                  <span aria-hidden="true" className={ACCENT_TEXT[accent]}>▸</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex flex-wrap gap-3 mt-auto justify-end pt-4">
          {hasDetails && (
            <button
              type="button"
              onClick={() => setIsOpen((o) => !o)}
              aria-expanded={isOpen}
              aria-controls={detailsId}
              className={`inline-flex items-center min-h-10 px-5 py-2 rounded-full text-sm font-semibold border cursor-pointer ${ACCENT_TEXT[accent]} ${ACCENT_BORDER[accent]} ${ACCENT_HOVER_BG[accent]} hover:text-surface transition-colors duration-200`}
            >
              {isOpen ? "Collapse ↑" : "View Details ↓"}
            </button>
          )}
          {linkHref && (
            <a
              href={linkHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center min-h-10 px-5 py-2 rounded-full text-sm font-semibold border ${ACCENT_TEXT[accent]} ${ACCENT_BORDER[accent]} ${ACCENT_HOVER_BG[accent]} hover:text-surface transition-colors duration-200`}
            >
              {linkText ?? "View Project"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
