import { AccentDots } from "@/components/ui/AccentDots";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { SectionMeta } from "@/data/types";

type NavbarProps = {
  sections: readonly SectionMeta[];
  activeSection: string | null;
};

export function Navbar({ sections, activeSection }: NavbarProps) {
  return (
    <nav
      data-ui-surface
      aria-label="Main Navigation"
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-2 py-2 px-3 sm:px-6 bg-surface/85 backdrop-blur-lg border-b border-primary/15"
    >
      <div className="hidden md:flex items-center gap-1.5 shrink-0">
        <AccentDots dotClassName="opacity-75" />
      </div>
      <ul className="flex md:flex-wrap items-center justify-start md:justify-center gap-1 flex-1 min-w-0 overflow-x-auto scroll-h px-1">
        {sections.map((section) => {
          const isActive = activeSection === section.id;
          const activeClass = isActive
            ? "text-quinary-fg glow-quinary font-semibold"
            : "text-quaternary-fg";
          return (
            <li key={section.id} className="shrink-0">
              <a
                href={`#${section.id}`}
                aria-current={isActive ? "location" : undefined}
                className={`min-h-11 px-3 sm:px-3.5 rounded text-xs sm:text-sm tracking-widest flex items-center whitespace-nowrap hover:text-quinary-fg transition-colors duration-200 ${activeClass}`}
              >
                {section.navLabel}
              </a>
            </li>
          );
        })}
      </ul>
      <div className="shrink-0 pl-1">
        <ThemeToggle />
      </div>
    </nav>
  );
}
