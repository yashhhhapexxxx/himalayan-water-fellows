import { Icon } from "@/components/ui/icons";
import type { UiText } from "@/content/ui-text/en";

export const EVIDENCE = [
  { id: "observed", icon: "check" },
  { id: "inferred", icon: "inferred" },
  { id: "unknown", icon: "unknown" },
] as const;

/** The small legend shown beside every scene. */
export function EvidenceLegend({ ui }: { ui: UiText }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-base">
      <p className="font-semibold">{ui.evidence.title}</p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {EVIDENCE.map(({ id, icon }) => (
          <li key={id} className="flex items-center gap-2">
            <span className={`ev-${id} h-4 w-8 rounded-[3px]`} />
            <Icon name={icon} size={17} />
            {ui.evidence[id]}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DraftBanner({ ui }: { ui: UiText }) {
  return (
    <p className="flex items-center justify-center gap-2 bg-ochre-pale px-4 py-1.5 text-center text-base font-semibold">
      <Icon name="limit" size={18} /> {ui.draft}
      {ui.hindiDraft && <span className="hidden font-normal lg:inline">{ui.hindiDraft}</span>}
    </p>
  );
}
