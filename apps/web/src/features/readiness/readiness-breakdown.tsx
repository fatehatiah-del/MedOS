import { READINESS_RULES, type Readiness, readinessBand } from "@medos/study-engine";
import { Progress, cn } from "@medos/ui";

/*
 * A readiness index and the components it is the average of. Every component
 * shows its counts; one without enough data says so and is left out of the
 * average rather than counted as zero.
 */

const BAND: Record<"low" | "building" | "strong", { label: string; className: string }> = {
  low: { label: "Low", className: "bg-danger-soft text-danger" },
  building: { label: "Building", className: "bg-warning-soft text-warning" },
  strong: { label: "Strong", className: "bg-success-soft text-success" },
};

export function ReadinessIndex({ readiness }: { readiness: Readiness }) {
  const band = readinessBand(readiness.index);
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      {readiness.index === null ? (
        <p className="text-sm text-fg-muted">
          Not enough data yet: the index needs at least {READINESS_RULES.minComponents} measured
          components ({readiness.measured} so far).
        </p>
      ) : (
        <>
          <p className="text-4xl font-medium text-fg tabular-nums">
            {readiness.index}
            <span className="text-lg text-fg-subtle">/100</span>
          </p>
          {band ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[12px] font-medium",
                BAND[band].className,
              )}
            >
              {BAND[band].label}
            </span>
          ) : null}
          <p className="w-full text-[12px] text-fg-subtle">
            Average of {readiness.measured} measured components below. A summary of your recorded
            study, not a prediction of an exam result.
          </p>
        </>
      )}
    </div>
  );
}

export function ReadinessBreakdown({ readiness }: { readiness: Readiness }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
      {readiness.components.map((component) => (
        <li key={component.key} className="space-y-1.5 px-4 py-3">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-[14px] font-medium text-fg">{component.label}</p>
            <p className="text-[14px] text-fg tabular-nums">
              {component.value === null ? (
                <span className="text-fg-subtle">Not enough data</span>
              ) : (
                `${component.value}%`
              )}
            </p>
          </div>
          {component.value === null ? null : (
            <Progress
              value={component.value}
              label={component.label}
              valueText={`${component.value}%: ${component.evidence}`}
            />
          )}
          <p className="text-[12.5px] text-fg-muted">{component.evidence}</p>
          <p className="text-[12px] text-fg-subtle">{component.rule}</p>
        </li>
      ))}
    </ul>
  );
}
