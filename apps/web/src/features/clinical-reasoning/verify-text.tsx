import { Badge } from "@medos/ui";

import { type Language, splitVerify } from "./bilingual";

const VERIFY_TITLE = {
  en: "Check this figure against your local guideline",
  de: "Diesen Wert mit der lokalen Leitlinie abgleichen",
};

/** Renders text with each [VERIFY] marker shown as a small warning badge. */
export function VerifyText({ text, language }: { text: string; language: Language }) {
  return (
    <>
      {splitVerify(text).map((part, index) =>
        part.kind === "text" ? (
          <span key={index}>{part.text}</span>
        ) : (
          <Badge
            key={index}
            tone="warning"
            title={VERIFY_TITLE[language]}
            className="mx-0.5 align-baseline text-[10px]"
          >
            VERIFY
          </Badge>
        ),
      )}
    </>
  );
}
