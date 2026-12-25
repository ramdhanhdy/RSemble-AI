import type { Effort } from "../../shared/types.ts";

const EFFORTS: Record<Effort, string> = { default: "Default", low: "Low", medium: "Medium", high: "High" };

export function EffortSelect({ label, value, onChange }: { label: string; value: Effort; onChange: (effort: Effort) => void }) {
  return (
    <label className="small soft">
      Effort{" "}
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value as Effort)}>
        {Object.entries(EFFORTS).map(([effort, name]) => (
          <option key={effort} value={effort}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
