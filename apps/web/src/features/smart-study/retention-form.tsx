"use client";

import { Button, Field, Input, fieldHintId } from "@medos/ui";
import { useId, useState, useTransition } from "react";

import { saveDesiredRetention } from "./actions";
import { RETENTION_PERCENT } from "./logic";

/** The desired retention, in whole percent, editable. */
export function RetentionForm({ percent }: { percent: number }) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const value = Number(new FormData(event.currentTarget).get("percent"));
        setSaved(false);
        setError(null);
        startTransition(async () => {
          try {
            const result = await saveDesiredRetention({ percent: value });
            if (result.ok) setSaved(true);
            else setError(result.error);
          } catch {
            setError("Med OS could not be reached. Check your connection and try again.");
          }
        });
      }}
    >
      <Field
        label="Target recall (%)"
        htmlFor={`${id}-percent`}
        hint={`${RETENTION_PERCENT.min}–${RETENTION_PERCENT.max}%. Higher means more reviews; 90% is the FSRS default.`}
      >
        <Input
          id={`${id}-percent`}
          name="percent"
          type="number"
          min={RETENTION_PERCENT.min}
          max={RETENTION_PERCENT.max}
          step={1}
          required
          defaultValue={percent}
          aria-describedby={fieldHintId(`${id}-percent`)}
          className="max-w-32"
        />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>
          Save target
        </Button>
        {saved ? (
          <p role="status" className="text-[13px] text-fg-muted">
            Saved. Each card is spaced for the new target the next time you rate it.
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
