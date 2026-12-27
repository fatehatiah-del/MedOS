"use client";

import { Badge, Button, EmptyState, Notice } from "@medos/ui";
import { Stethoscope } from "lucide-react";
import { useCallback, useId, useState, useSyncExternalStore } from "react";

import { type ClinicalCase, STAGE_LABELS, parseCaseFileText, rubricTotal } from "./case-file";
import { CaseRunner } from "./case-runner";
import type { RunMode, RunSummary } from "./engine";
import { type CaseStore, caseStore } from "./storage";

/*
 * The user's imported cases on this device: import a case file, start a case
 * as practice or as a timed OSCE station, and see the latest attempt.
 */

export function CaseLibrary({ store = caseStore }: { store?: CaseStore }) {
  const library = useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
  const [running, setRunning] = useState<{ clinicalCase: ClinicalCase; mode: RunMode } | null>(
    null,
  );
  const [message, setMessage] = useState<{ tone: "neutral" | "danger"; lines: string[] } | null>(
    null,
  );
  const inputId = useId();

  const record = useCallback((summary: RunSummary) => store.recordAttempt(summary), [store]);

  if (running) {
    return (
      <CaseRunner
        key={`${running.clinicalCase.id}-${running.mode}`}
        clinicalCase={running.clinicalCase}
        mode={running.mode}
        onExit={() => setRunning(null)}
        onComplete={record}
      />
    );
  }

  async function importFile(file: File) {
    const result = parseCaseFileText(await file.text());
    if (!result.ok) {
      setMessage({ tone: "danger", lines: ["This case file was not imported.", ...result.errors] });
      return;
    }
    const { added, replaced } = store.importCases(result.cases);
    setMessage({
      tone: "neutral",
      lines: [
        `Imported ${result.cases.length} ${result.cases.length === 1 ? "case" : "cases"}` +
          (replaced > 0 ? ` (${added} new, ${replaced} updated).` : "."),
      ],
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <label htmlFor={inputId} className="block text-sm font-medium text-fg">
          Import a case file (JSON)
        </label>
        <input
          id={inputId}
          type="file"
          accept="application/json,.json"
          className="block text-sm text-fg-muted file:mr-3 file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-fg"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void importFile(file);
          }}
        />
        <p className="text-[12.5px] text-fg-subtle">
          Cases come from your own handouts and station sheets. The format is described in
          docs/clinical-cases.md. Cases stay on this device.
        </p>
      </div>

      {message ? (
        <div role={message.tone === "danger" ? "alert" : "status"}>
          <Notice tone={message.tone} title={message.lines[0]}>
            {message.lines.length > 1 ? (
              <ul className="mt-1 list-disc pl-5">
                {message.lines.slice(1).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
          </Notice>
        </div>
      ) : null}

      {library.cases.length === 0 ? (
        <EmptyState
          icon={<Stethoscope />}
          title="No cases yet"
          description="Import a case file to practise a clinical case stage by stage, or run it as a timed OSCE station."
        />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
          {library.cases.map((clinicalCase) => {
            const latest = library.attempts.find((attempt) => attempt.caseId === clinicalCase.id);
            return (
              <li key={clinicalCase.id} className="space-y-3 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-[15px] font-semibold text-fg">{clinicalCase.title}</h3>
                    <p className="text-[13px] text-fg-muted">{clinicalCase.source}</p>
                    <p className="text-[12.5px] text-fg-subtle">
                      {clinicalCase.stages.map((stage) => STAGE_LABELS[stage.kind]).join(" → ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {clinicalCase.osce ? (
                      <Badge tone="accent">
                        OSCE · {clinicalCase.osce.minutes} min · {rubricTotal(clinicalCase.osce)}{" "}
                        points
                      </Badge>
                    ) : null}
                    {latest ? (
                      <Badge tone="outline">
                        Last:{" "}
                        {latest.score
                          ? `${latest.score.percent}%`
                          : latest.mode === "osce"
                            ? "station"
                            : "practice"}
                      </Badge>
                    ) : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setRunning({ clinicalCase, mode: "practice" })}
                    aria-label={`Practise ${clinicalCase.title}`}
                  >
                    Practise
                  </Button>
                  {clinicalCase.osce ? (
                    <Button
                      size="sm"
                      onClick={() => setRunning({ clinicalCase, mode: "osce" })}
                      aria-label={`Run ${clinicalCase.title} as an OSCE station`}
                    >
                      Run as OSCE station
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm(`Remove "${clinicalCase.title}" from this device?`)) {
                        store.removeCase(clinicalCase.id);
                      }
                    }}
                    aria-label={`Remove ${clinicalCase.title}`}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
