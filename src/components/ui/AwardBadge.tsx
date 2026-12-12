import { FaAward } from "react-icons/fa";
import { ACCENT_CHIP_BORDER, ACCENT_TEXT } from "@/lib/accent";
import type { Award } from "@/data/types";

export function AwardBadge({ title, organization, accent, icon: Icon }: Award) {
  return (
    <div
      data-ui-surface
      className={`pointer-events-auto chip-card ${ACCENT_CHIP_BORDER[accent]} rounded-lg px-4 py-3 flex items-center gap-3`}
    >
      {Icon ? (
        <Icon aria-hidden="true" className={`text-lg shrink-0 ${ACCENT_TEXT[accent]}`} />
      ) : (
        <FaAward aria-hidden="true" className={`text-lg shrink-0 ${ACCENT_TEXT[accent]}`} />
      )}
      <div>
        <span className="text-sm font-medium text-fg-strong block leading-tight">{title}</span>
        {organization && <span className="text-sm text-fg-muted">{organization}</span>}
      </div>
    </div>
  );
}
