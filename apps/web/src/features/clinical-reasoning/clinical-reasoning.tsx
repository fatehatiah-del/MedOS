"use client";

import { SegmentedControl, Tabs, TabsContent, TabsList, TabsTrigger } from "@medos/ui";
import { useState } from "react";

import { LANGUAGE_OPTIONS, type Language, bi } from "./bilingual";
import { DdxTrainer } from "./ddx-trainer";
import { OsceTrainer } from "./osce-trainer";
import { type ReasoningTool, isReasoningTool } from "./tools";

const UI = {
  language: bi("Language", "Sprache"),
  tools: bi("Tools", "Werkzeuge"),
  ddx: bi("Differential diagnosis trainer", "Differenzialdiagnose-Training"),
  osce: bi("OSCE station timer and grader", "OSCE-Stationstimer und Bewertung"),
  disclaimer: bi(
    "For learning only. This does not replace clinical judgement or your local guidelines.",
    "Nur zum Lernen. Ersetzt weder die klinische Beurteilung noch die lokalen Leitlinien.",
  ),
};

/** The two clinical reasoning tools behind one page, with a shared English/German switch. */
export function ClinicalReasoning({ initialTool = "ddx" }: { initialTool?: ReasoningTool }) {
  const [language, setLanguage] = useState<Language>("en");
  const [tool, setTool] = useState<ReasoningTool>(initialTool);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg-muted">{UI.disclaimer[language]}</p>
        <SegmentedControl<Language>
          legend={UI.language[language]}
          options={LANGUAGE_OPTIONS}
          value={language}
          onValueChange={setLanguage}
        />
      </div>
      <Tabs
        value={tool}
        onValueChange={(value) => {
          if (isReasoningTool(value)) setTool(value);
        }}
        className="space-y-6"
      >
        <TabsList aria-label={UI.tools[language]}>
          <TabsTrigger value="ddx">{UI.ddx[language]}</TabsTrigger>
          <TabsTrigger value="osce">{UI.osce[language]}</TabsTrigger>
        </TabsList>
        <TabsContent value="ddx" forceMount hidden={tool !== "ddx"}>
          <DdxTrainer language={language} />
        </TabsContent>
        <TabsContent value="osce" forceMount hidden={tool !== "osce"}>
          <OsceTrainer language={language} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
