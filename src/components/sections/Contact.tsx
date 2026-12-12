"use client";

import { useEffect, useRef, useState } from "react";
import { FaCheck, FaRegCopy } from "react-icons/fa6";
import { AccentDots } from "@/components/ui/AccentDots";
import { PageSection } from "@/components/ui/PageSection";
import { SocialLinks } from "@/components/ui/SocialLinks";
import { contactContent, contactInfo, SECTION_BY_ID } from "@/data/profile";
import { navigateToDorsalCortex } from "@/lib/brainDiveStore";

const COPYRIGHT_YEAR = new Date().getFullYear();

export function Contact() {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  async function handleCopyEmail() {
    let didCopy = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(contactInfo.email);
        didCopy = true;
      }
    } catch {
      didCopy = false;
    }

    if (!didCopy && typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = contactInfo.email;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        didCopy = document.execCommand("copy");
      } catch {
        didCopy = false;
      }
      document.body.removeChild(textarea);
    }

    if (didCopy) {
      setCopied(true);
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = setTimeout(() => {
        setCopied(false);
        resetTimerRef.current = null;
      }, 2400);
    }
  }

  return (
    <PageSection {...SECTION_BY_ID.Contact}>
      <div className="relative z-10 max-w-5xl mx-auto">
        <div className="chip-card rounded-xl px-6 sm:px-8 py-8 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 text-center lg:text-left">
          <div className="space-y-3 max-w-xl mx-auto lg:mx-0">
            <h3 className="text-2xl sm:text-3xl font-light text-primary-fg glow-primary">
              {contactContent.heading}
            </h3>
            <p className="text-fg-muted text-sm leading-relaxed">
              {contactContent.subtitle}
            </p>

            {contactContent.engagementTags.length > 0 && (
              <div className="flex flex-wrap justify-center lg:justify-start gap-2 pt-1">
                {contactContent.engagementTags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-mono tracking-wide px-2.5 py-1 rounded-full border border-border-subtle bg-surface-inset/60 text-fg"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center lg:items-end gap-4 shrink-0">
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-border-subtle bg-surface-inset/50 px-3.5 py-2">
              <a
                href={`mailto:${contactInfo.email}`}
                className="text-sm font-mono text-fg-strong hover:text-primary-fg transition-colors"
              >
                {contactInfo.email}
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className={`inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-md text-xs font-mono tracking-wider uppercase border transition-colors cursor-pointer ${
                  copied
                    ? "border-tertiary bg-tertiary-soft text-tertiary-fg"
                    : "border-primary/45 bg-primary-soft text-primary-fg hover:border-primary"
                }`}
              >
                {copied ? (
                  <>
                    <FaCheck aria-hidden="true" className="text-xs" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <FaRegCopy aria-hidden="true" className="text-xs" />
                    <span>Copy Email</span>
                  </>
                )}
              </button>
            </div>

            <span className="sr-only" aria-live="polite">
              {copied ? `${contactInfo.email} copied to clipboard.` : ""}
            </span>

            <SocialLinks size="md" />
          </div>
        </div>

        <footer className="mt-10 pt-6 border-t border-border-subtle flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-fg-muted">
          <span className="text-fg-strong font-mono">
            &copy; {COPYRIGHT_YEAR} {contactContent.copyrightName}
          </span>
          <span className="flex gap-1.5 items-center">
            <AccentDots />
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <span className="font-mono">{contactContent.colophon}</span>
            <button
              type="button"
              onClick={() => navigateToDorsalCortex()}
              className="inline-flex items-center min-h-9 px-3.5 py-1.5 rounded-full text-xs font-mono tracking-wider uppercase border border-border-subtle bg-surface-inset/60 text-fg-strong hover:border-primary hover:text-primary-fg transition-colors cursor-pointer"
            >
              {contactContent.returnLabel}
            </button>
          </div>
        </footer>
      </div>
    </PageSection>
  );
}
