import { AccentDots } from "@/components/ui/AccentDots";
import { ChipLabel } from "@/components/ui/ChipLabel";
import { PageSection } from "@/components/ui/PageSection";
import { SocialLinks } from "@/components/ui/SocialLinks";
import { contactContent, SECTION_BY_ID } from "@/data";

const COPYRIGHT_YEAR = new Date().getFullYear();

export function Contact() {
  return (
    <PageSection
      {...SECTION_BY_ID.Contact}
    >
      <div className="relative z-10 max-w-5xl mx-auto">
        <div className="chip-card chip-card-quaternary rounded-lg px-6 sm:px-8 py-10 flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
          <div>
            <ChipLabel accent="quaternary">{contactContent.badge}</ChipLabel>
            <h3 className="text-2xl sm:text-3xl font-light mt-1 glow-quaternary text-quaternary-fg">
              {contactContent.heading}
            </h3>
            <p className="text-fg-muted text-sm mt-1.5">{contactContent.subtitle}</p>
          </div>
          <SocialLinks size="md" />
        </div>
        <footer className="mt-10 pt-6 border-t border-border-subtle flex flex-col md:flex-row items-center justify-between gap-2 text-sm text-fg-muted">
          <span className="text-quaternary-fg font-mono">
            &copy; {COPYRIGHT_YEAR} {contactContent.copyrightName}
          </span>
          <span className="flex gap-1.5 items-center">
            <AccentDots />
          </span>
          <span className="font-mono">{contactContent.colophon}</span>
        </footer>
      </div>
    </PageSection>
  );
}
