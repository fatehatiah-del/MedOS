"use client";

import { Badge, Button, Notice, Surface } from "@medos/ui";
import { CircleAlert, CircleCheck, FileJson, TriangleAlert } from "lucide-react";
import { type ChangeEvent, useId, useState } from "react";

import { type CheckReport, MAX_FILE_BYTES, checkDeckText, excerpt } from "./check";
import { EXAMPLE_DECK } from "./deck-schema";

/**
 * Paste or choose a deck file, see every problem by line, and preview what an
 * import would add. Everything happens in this browser; nothing is uploaded
 * or saved.
 */
export function ImportCheckPanel() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [report, setReport] = useState<CheckReport | null>(null);
  const [checkedText, setCheckedText] = useState("");
  const textId = useId();

  const run = (value: string) => {
    setReport(checkDeckText(value));
    setCheckedText(value);
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (file.size > MAX_FILE_BYTES) {
      setText("");
      setReport({
        findings: [
          {
            severity: "error",
            line: 1,
            column: 1,
            path: "",
            message: `The file is ${(file.size / 1_000_000).toFixed(1)} MB; the limit is ${MAX_FILE_BYTES / 1_000_000} MB. Split it into smaller decks.`,
          },
        ],
        omitted: 0,
        errors: 1,
        warnings: 0,
        preview: null,
      });
      return;
    }
    const content = await file.text();
    setText(content);
    run(content);
  };

  return (
    <div className="space-y-6">
      <Notice title="Dry run.">
        Checking a file reads it in this browser only. Nothing is uploaded, saved or imported.
      </Notice>

      <Surface padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-[13.5px] font-medium text-fg hover:bg-subtle">
            <FileJson aria-hidden="true" className="size-4" />
            Choose a .json file
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={onFile}
            />
          </label>
          {fileName ? <span className="text-[13px] text-fg-subtle">{fileName}</span> : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              const example = JSON.stringify(EXAMPLE_DECK, null, 2);
              setText(example);
              setFileName(null);
              setReport(null);
            }}
          >
            Insert example
          </Button>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={textId} className="text-[13px] font-medium text-fg">
            Or paste the contents of the file
          </label>
          <textarea
            id={textId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            spellCheck={false}
            rows={12}
            className="block w-full rounded-lg border border-border bg-canvas p-3 font-mono text-[12.5px] leading-relaxed text-fg"
          />
        </div>
        <Button variant="primary" onClick={() => run(text)} disabled={text.trim() === ""}>
          Check file
        </Button>
      </Surface>

      {report ? <Report report={report} text={checkedText} /> : null}
    </div>
  );
}

function Report({ report, text }: { report: CheckReport; text: string }) {
  return (
    <section aria-label="Check result" className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="status">
        {report.errors === 0 ? (
          <Badge tone="success">
            <CircleCheck aria-hidden="true" className="size-3.5" /> Ready to import
          </Badge>
        ) : (
          <Badge tone="danger">
            <CircleAlert aria-hidden="true" className="size-3.5" /> {report.errors}{" "}
            {report.errors === 1 ? "error" : "errors"}
          </Badge>
        )}
        {report.warnings > 0 ? (
          <Badge tone="warning">
            <TriangleAlert aria-hidden="true" className="size-3.5" /> {report.warnings}{" "}
            {report.warnings === 1 ? "warning" : "warnings"}
          </Badge>
        ) : null}
      </div>

      {report.findings.length > 0 ? (
        <ol className="space-y-3">
          {report.findings.map((finding, i) => {
            const line = excerpt(text, finding.line, finding.column);
            return (
              <li
                key={`${finding.line}:${finding.column}:${i}`}
                className="space-y-1.5 rounded-lg border border-border bg-surface p-3"
              >
                <p className="text-[13.5px] text-fg">
                  <span
                    className={
                      finding.severity === "error"
                        ? "font-semibold text-danger"
                        : "font-semibold text-warning"
                    }
                  >
                    {finding.severity === "error" ? "Error" : "Warning"}
                  </span>{" "}
                  <span className="font-medium">
                    line {finding.line}, column {finding.column}
                  </span>
                  {finding.path ? (
                    <>
                      {" "}
                      · <code className="text-[12.5px]">{finding.path}</code>
                    </>
                  ) : null}
                  : {finding.message}
                </p>
                {line.text ? (
                  <pre className="overflow-x-auto rounded-md bg-subtle px-2.5 py-1.5 font-mono text-[12px] leading-snug text-fg-muted">
                    <span className="mr-3 text-fg-subtle select-none">{finding.line}</span>
                    {line.text}
                    {"\n"}
                    <span className="mr-3 select-none">
                      {" ".repeat(String(finding.line).length)}
                    </span>
                    {" ".repeat(Math.max(0, line.caret))}^
                  </pre>
                ) : null}
                {finding.hint ? (
                  <p className="text-[12.5px] text-fg-subtle">{finding.hint}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      {report.omitted > 0 ? (
        <p className="text-[13px] text-fg-subtle">
          {report.omitted} more not listed. Fix the ones above and check again.
        </p>
      ) : null}

      {report.preview ? (
        <Surface padding="md" className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-[15px] font-semibold text-fg">Preview: what an import would add</h2>
            <p className="text-[13.5px] text-fg-muted">
              Deck <span className="font-medium text-fg">{report.preview.name}</span>
              {report.preview.course ? ` · course ${report.preview.course}` : ""}
              {report.preview.language ? ` · ${report.preview.language.toUpperCase()}` : ""}
              <br />
              Source: {report.preview.source}
            </p>
            <p className="text-[13.5px] text-fg">
              {report.preview.flashcardCount}{" "}
              {report.preview.flashcardCount === 1 ? "flashcard" : "flashcards"},{" "}
              {report.preview.mcqCount} multiple-choice{" "}
              {report.preview.mcqCount === 1 ? "question" : "questions"}
            </p>
          </div>
          {report.preview.flashcards.length > 0 ? (
            <div className="space-y-1.5">
              <h3 className="text-[13px] font-semibold text-fg-subtle">First flashcards</h3>
              <ul className="space-y-1.5 text-[13.5px]">
                {report.preview.flashcards.map((card, i) => (
                  <li key={i} className="rounded-md bg-subtle/60 px-2.5 py-1.5">
                    <span className="font-medium text-fg">{card.front}</span>
                    <span className="text-fg-muted"> → {card.back}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {report.preview.mcqs.length > 0 ? (
            <div className="space-y-1.5">
              <h3 className="text-[13px] font-semibold text-fg-subtle">First questions</h3>
              <ul className="space-y-2 text-[13.5px]">
                {report.preview.mcqs.map((mcq, i) => (
                  <li key={i} className="space-y-1 rounded-md bg-subtle/60 px-2.5 py-1.5">
                    <p className="font-medium text-fg">{mcq.stem}</p>
                    <ol className="space-y-0.5 text-fg-muted">
                      {mcq.options.map((option, j) => {
                        const letter = String.fromCharCode(65 + j);
                        return (
                          <li
                            key={letter}
                            className={
                              letter === mcq.answer ? "font-medium text-success" : undefined
                            }
                          >
                            {letter}. {option}
                            {letter === mcq.answer ? " (answer)" : ""}
                          </li>
                        );
                      })}
                    </ol>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-[12.5px] text-fg-subtle">
            This is a preview only. Importing into a deck is not part of this check yet.
          </p>
        </Surface>
      ) : null}
    </section>
  );
}
