import type { IconType } from "react-icons";
import { ACCENT_BG_SOFT, ACCENT_BORDER, ACCENT_PULSE_VAR, ACCENT_TEXT, type Accent } from "@/lib/accent";

export function ExperienceNode({
  icon: Icon,
  title,
  subtitle,
  description,
  details,
  accent = "primary",
}: {
  icon: IconType;
  title: string;
  subtitle?: string;
  description: string;
  details?: string[];
  accent?: Accent;
}) {
  return (
    <div className="flex gap-5">
      <div className="flex flex-col items-center">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 pulse-node ${ACCENT_PULSE_VAR[accent]} border ${ACCENT_BORDER[accent]} ${ACCENT_BG_SOFT[accent]}`}
        >
          {Icon && <Icon aria-hidden="true" className={`text-sm ${ACCENT_TEXT[accent]}`} />}
        </div>
        <div className={`flex-1 w-px mt-2 min-h-6 ${ACCENT_BG_SOFT[accent]}`} />
      </div>
      <div className="pb-8">
        <h3 className="font-semibold text-fg-strong text-base leading-tight">{title}</h3>
        {subtitle && <span className="text-sm text-fg-muted mt-0.5 block">{subtitle}</span>}
        <p className="text-fg text-sm mt-2 leading-relaxed max-w-sm">{description}</p>

        {details && details.length > 0 && (
          <details className="group mt-3">
            <summary
              className={`list-none [&::-webkit-details-marker]:hidden inline-flex items-center min-h-9 text-sm font-medium underline underline-offset-4 hover:opacity-80 transition-opacity cursor-pointer ${ACCENT_TEXT[accent]}`}
            >
              <span className="group-open:hidden">View Details ↓</span>
              <span className="hidden group-open:inline">Collapse ↑</span>
            </summary>
            <div className="mt-3 pl-3 border-l-2 border-border-subtle">
              <ul className="space-y-1.5">
                {details.map((item, i) => (
                  <li key={i} className="text-fg text-sm leading-relaxed flex gap-2">
                    <span aria-hidden="true" className={ACCENT_TEXT[accent]}>▸</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}
