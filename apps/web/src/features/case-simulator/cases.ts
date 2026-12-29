import { type Bilingual, bi } from "../clinical-reasoning/bilingual";
import type { SimCase, SimOption, SimSpecialty } from "./types";

/*
 * Six seed cases for the simulator. They were written by Claude for MedOS and
 * are not taken from the user's lectures (CLAUDE.md §31 and §48: the UI labels
 * them as such). They have NOT been checked against a source or by a
 * clinician, so each case is marked "unverified", no citation is attached, and
 * every figure in the teaching text (a dose, a threshold, a time window)
 * carries [VERIFY]. The German text is Claude's translation and has not been
 * reviewed by a native speaker. None of these repeats a DDx trainer vignette.
 */

interface OptionExtras {
  harmful?: boolean;
  next?: string;
}

function opt(
  id: string,
  points: number,
  text: Bilingual,
  feedback: Bilingual,
  extras: OptionExtras = {},
): SimOption {
  return { id, points, text, feedback, ...extras };
}

export const SIM_SPECIALTY_LABELS: Readonly<Record<SimSpecialty, Bilingual>> = {
  endocrinology: bi("Endocrinology", "Endokrinologie"),
  "infectious-disease": bi("Infectious disease", "Infektiologie"),
  emergency: bi("Emergency medicine", "Notfallmedizin"),
  "acute-surgery": bi("Acute surgery", "Akutchirurgie"),
  haematology: bi("Haematology", "Hämatologie"),
  toxicology: bi("Toxicology", "Toxikologie"),
};

const dka: SimCase = {
  id: "sim-dka-vomiting",
  specialty: "endocrinology",
  title: bi(
    "Vomiting and drowsy with type 1 diabetes",
    "Erbrechen und Somnolenz bei Typ-1-Diabetes",
  ),
  stem: bi(
    "A 19-year-old woman with type 1 diabetes has vomited for two days and has diffuse abdominal pain. She stopped her insulin because she was not eating. Her flatmate brought her in because she has become drowsy.",
    "Eine 19-jährige Frau mit Typ-1-Diabetes erbricht seit zwei Tagen und hat diffuse Bauchschmerzen. Sie hat ihr Insulin abgesetzt, weil sie nichts gegessen hat. Ihre Mitbewohnerin bringt sie, weil sie zunehmend schläfrig ist.",
  ),
  vitals: bi(
    "HR 118/min, BP 98/60 mmHg, RR 30/min with deep breaths, SpO₂ 98 % on air, T 37.2 °C, GCS 14",
    "HF 118/min, RR 98/60 mmHg, AF 30/min mit tiefen Atemzügen, SpO₂ 98 % unter Raumluft, T 37,2 °C, GCS 14",
  ),
  start: "dka-first",
  steps: [
    {
      id: "dka-first",
      stage: "presenting",
      prompt: bi("What do you do first?", "Was tust du zuerst?"),
      select: "single",
      options: [
        opt(
          "abcde",
          3,
          bi(
            "ABCDE assessment, IV access, bedside capillary glucose and blood ketones",
            "ABCDE-Untersuchung, venöser Zugang, kapilläre Glukose und Blutketone am Bett",
          ),
          bi(
            "Right. A drowsy, tachypnoeic patient with type 1 diabetes needs a structured assessment and bedside glucose and ketones within minutes.",
            "Richtig. Eine somnolente, tachypnoeische Patientin mit Typ-1-Diabetes braucht eine strukturierte Untersuchung und innerhalb von Minuten Glukose und Ketone am Bett.",
          ),
        ),
        opt(
          "home",
          -2,
          bi(
            "Give an antiemetic and send her home if she keeps fluids down",
            "Antiemetikum geben und nach Hause schicken, wenn sie Flüssigkeit behält",
          ),
          bi(
            "Unsafe. Vomiting with stopped insulin in type 1 diabetes is ketoacidosis until shown otherwise.",
            "Gefährlich. Erbrechen nach abgesetztem Insulin bei Typ-1-Diabetes ist eine Ketoazidose, bis das Gegenteil bewiesen ist.",
          ),
          { harmful: true },
        ),
        opt(
          "ct",
          0,
          bi(
            "Request an abdominal CT to explain the pain",
            "Abdomen-CT zur Abklärung der Schmerzen anfordern",
          ),
          bi(
            "Not first. Abdominal pain is common in ketoacidosis; imaging comes later, if at all, once she is assessed and treatment has started.",
            "Nicht als Erstes. Bauchschmerzen sind bei Ketoazidose häufig; Bildgebung kommt, wenn überhaupt, erst nach Untersuchung und Therapiebeginn.",
          ),
        ),
        opt(
          "sc-insulin",
          -1,
          bi(
            "Give a subcutaneous insulin dose and recheck later",
            "Subkutan Insulin geben und später nachkontrollieren",
          ),
          bi(
            "Not yet. Insulin without assessment, fluids and a potassium level can cause dangerous hypokalaemia, and subcutaneous absorption is unreliable when she is dehydrated.",
            "Noch nicht. Insulin ohne Untersuchung, Flüssigkeit und Kaliumwert kann eine gefährliche Hypokaliämie auslösen, und die subkutane Aufnahme ist bei Exsikkose unzuverlässig.",
          ),
          { harmful: true },
        ),
      ],
      next: "dka-history",
      teaching: bi(
        "Suspect diabetic ketoacidosis in anyone with type 1 diabetes who is vomiting, has abdominal pain or is breathing deeply, especially after missed insulin.",
        "An eine diabetische Ketoazidose denken bei jeder Person mit Typ-1-Diabetes, die erbricht, Bauchschmerzen hat oder vertieft atmet, besonders nach ausgelassenem Insulin.",
      ),
    },
    {
      id: "dka-history",
      stage: "history",
      prompt: bi(
        "Which three history points matter most?",
        "Welche drei anamnestischen Punkte sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "insulin",
          2,
          bi(
            "Which insulin doses were missed, and when",
            "Welche Insulindosen wann ausgelassen wurden",
          ),
          bi(
            "Essential: missed insulin is a common trigger.",
            "Wesentlich: ausgelassenes Insulin ist ein häufiger Auslöser.",
          ),
        ),
        opt(
          "trigger",
          2,
          bi(
            "Symptoms of an infection or other trigger",
            "Zeichen einer Infektion oder eines anderen Auslösers",
          ),
          bi(
            "Essential: an infection often starts the decompensation and needs treating too.",
            "Wesentlich: Eine Infektion stößt die Entgleisung oft an und muss mitbehandelt werden.",
          ),
        ),
        opt(
          "osmotic",
          1,
          bi(
            "Thirst, passing more urine and weight loss",
            "Durst, vermehrtes Wasserlassen und Gewichtsverlust",
          ),
          bi(
            "Useful: these show how long the hyperglycaemia has been building.",
            "Hilfreich: zeigt, wie lange sich die Hyperglykämie aufgebaut hat.",
          ),
        ),
        opt(
          "pregnancy",
          1,
          bi("Could she be pregnant?", "Könnte sie schwanger sein?"),
          bi(
            "Useful: pregnancy changes management and can itself precipitate ketoacidosis.",
            "Hilfreich: Eine Schwangerschaft ändert die Behandlung und kann selbst eine Ketoazidose begünstigen.",
          ),
        ),
        opt(
          "thyroid-fh",
          0,
          bi("Family history of thyroid disease", "Familienanamnese für Schilddrüsenerkrankungen"),
          bi("Not urgent today.", "Heute nicht dringend."),
        ),
      ],
      next: "dka-exam",
      teaching: bi(
        "Look for the cause as well as the state: missed insulin, infection, a new diagnosis, pregnancy or another acute illness.",
        "Nicht nur den Zustand, auch die Ursache suchen: ausgelassenes Insulin, Infektion, Erstmanifestation, Schwangerschaft oder eine andere akute Erkrankung.",
      ),
    },
    {
      id: "dka-exam",
      stage: "examination",
      prompt: bi(
        "Which three findings do you look for first?",
        "Auf welche drei Befunde achtest du zuerst?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "dehydration",
          2,
          bi(
            "Dehydration: mucous membranes, capillary refill, skin turgor",
            "Exsikkose: Schleimhäute, Rekapillarisierung, Hautturgor",
          ),
          bi("Yes: it guides fluid resuscitation.", "Ja: leitet die Volumentherapie."),
        ),
        opt(
          "kussmaul",
          2,
          bi(
            "Deep, sighing (Kussmaul) breathing and a ketotic smell",
            "Tiefe Kussmaul-Atmung und Ketongeruch",
          ),
          bi(
            "Yes: respiratory compensation for metabolic acidosis.",
            "Ja: respiratorische Kompensation der metabolischen Azidose.",
          ),
        ),
        opt(
          "gcs",
          1,
          bi("Conscious level (GCS)", "Bewusstseinslage (GCS)"),
          bi(
            "Yes: a falling GCS is a sign of severity and needs senior help.",
            "Ja: eine sinkende GCS zeigt Schwere an und erfordert erfahrene Hilfe.",
          ),
        ),
        opt(
          "source",
          1,
          bi("A source of infection (chest, urine, skin)", "Infektfokus (Lunge, Harnwege, Haut)"),
          bi(
            "Useful: treat a trigger if you find one.",
            "Hilfreich: einen gefundenen Auslöser mitbehandeln.",
          ),
        ),
        opt(
          "fundi",
          0,
          bi("Fundoscopy for retinopathy", "Fundoskopie auf Retinopathie"),
          bi("Not relevant to the acute problem.", "Für das akute Problem nicht relevant."),
        ),
      ],
      next: "dka-tests",
      teaching: bi(
        "Abdominal tenderness is common in ketoacidosis and usually settles with treatment; pain that persists needs a surgical cause ruled out.",
        "Abdominelle Druckschmerzhaftigkeit ist bei Ketoazidose häufig und bessert sich meist unter Therapie; anhaltende Schmerzen brauchen den Ausschluss einer chirurgischen Ursache.",
      ),
    },
    {
      id: "dka-tests",
      stage: "investigations",
      prompt: bi(
        "Choose up to four first investigations.",
        "Wähle bis zu vier erste Untersuchungen.",
      ),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "vbg",
          2,
          bi("Venous blood gas: pH and bicarbonate", "Venöse Blutgasanalyse: pH und Bikarbonat"),
          bi(
            "Yes: confirms acidosis and grades severity.",
            "Ja: bestätigt die Azidose und stuft die Schwere ein.",
          ),
        ),
        opt(
          "ketones",
          2,
          bi("Blood ketones (beta-hydroxybutyrate)", "Blutketone (Beta-Hydroxybutyrat)"),
          bi(
            "Yes: needed for the diagnosis and to track recovery.",
            "Ja: nötig für die Diagnose und zur Verlaufskontrolle.",
          ),
        ),
        opt(
          "ue",
          2,
          bi(
            "Urea, creatinine and electrolytes, including potassium",
            "Harnstoff, Kreatinin und Elektrolyte einschließlich Kalium",
          ),
          bi(
            "Yes: potassium decides how insulin and fluids are given.",
            "Ja: Das Kalium bestimmt, wie Insulin und Flüssigkeit gegeben werden.",
          ),
        ),
        opt(
          "fbc-cultures",
          1,
          bi(
            "Blood count, CRP and cultures if infection is suspected",
            "Blutbild, CRP und Kulturen bei Infektverdacht",
          ),
          bi(
            "Useful, though the white count often rises in ketoacidosis without infection.",
            "Hilfreich, wobei die Leukozyten bei Ketoazidose auch ohne Infektion oft steigen.",
          ),
        ),
        opt(
          "hba1c",
          0,
          bi("HbA1c, urgently", "HbA1c, dringend"),
          bi(
            "Not urgent: it reflects the past months, not today.",
            "Nicht dringend: Es spiegelt die letzten Monate, nicht heute.",
          ),
        ),
        opt(
          "axr",
          0,
          bi("Abdominal X-ray", "Abdomen-Röntgen"),
          bi("Rarely helpful here.", "Hier selten hilfreich."),
        ),
      ],
      next: "dka-ddx",
      teaching: bi(
        "The diagnosis rests on three findings together: raised ketones, raised glucose (or known diabetes) and a metabolic acidosis. Check the diagnostic cut-offs your guideline uses [VERIFY].",
        "Die Diagnose beruht auf drei Befunden zusammen: erhöhte Ketone, erhöhte Glukose (oder bekannter Diabetes) und eine metabolische Azidose. Die Grenzwerte der verwendeten Leitlinie prüfen [VERIFY].",
      ),
    },
    {
      id: "dka-ddx",
      stage: "differential",
      info: bi(
        "Venous pH 7.08, bicarbonate 9 mmol/L, glucose 28 mmol/L, blood ketones 5.8 mmol/L, potassium 5.6 mmol/L, sodium 131 mmol/L, urea and creatinine raised.",
        "Venöser pH 7,08, Bikarbonat 9 mmol/l, Glukose 28 mmol/l (≈ 504 mg/dl), Blutketone 5,8 mmol/l, Kalium 5,6 mmol/l, Natrium 131 mmol/l, Harnstoff und Kreatinin erhöht.",
      ),
      prompt: bi(
        "Which three belong on your differential?",
        "Welche drei gehören in deine Differenzialdiagnose?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "dka",
          2,
          bi("Diabetic ketoacidosis", "Diabetische Ketoazidose"),
          bi("The leading diagnosis.", "Die führende Diagnose."),
        ),
        opt(
          "hhs",
          1,
          bi("Hyperosmolar hyperglycaemic state", "Hyperosmolares hyperglykämisches Syndrom"),
          bi(
            "Reasonable to consider, though marked ketosis and acidosis point away from it.",
            "Zu bedenken, auch wenn deutliche Ketose und Azidose dagegen sprechen.",
          ),
        ),
        opt(
          "surgical",
          1,
          bi("A surgical abdomen as the trigger", "Akutes Abdomen als Auslöser"),
          bi(
            "Reasonable: keep it in mind if the pain does not settle.",
            "Sinnvoll: im Blick behalten, falls der Schmerz nicht nachlässt.",
          ),
        ),
        opt(
          "starvation",
          1,
          bi("Starvation ketoacidosis", "Hungerketoazidose"),
          bi(
            "Reasonable to name, but it does not explain a glucose this high.",
            "Darf genannt werden, erklärt aber eine so hohe Glukose nicht.",
          ),
        ),
        opt(
          "migraine",
          0,
          bi("Abdominal migraine", "Abdominelle Migräne"),
          bi("Does not explain the acidosis.", "Erklärt die Azidose nicht."),
        ),
      ],
      next: "dka-dx",
      teaching: bi(
        "Euglycaemic ketoacidosis exists too, for example with SGLT2 inhibitors or in pregnancy, so a normal glucose does not rule ketoacidosis out.",
        "Es gibt auch eine euglykämische Ketoazidose, etwa unter SGLT2-Hemmern oder in der Schwangerschaft; eine normale Glukose schließt sie daher nicht aus.",
      ),
    },
    {
      id: "dka-dx",
      stage: "diagnosis",
      prompt: bi("What is the diagnosis?", "Wie lautet die Diagnose?"),
      select: "single",
      options: [
        opt(
          "severe-dka",
          3,
          bi(
            "Severe diabetic ketoacidosis after missed insulin",
            "Schwere diabetische Ketoazidose nach ausgelassenem Insulin",
          ),
          bi(
            "Correct. The pH and bicarbonate put her in the severe range on most grading schemes [VERIFY].",
            "Richtig. pH und Bikarbonat liegen nach den meisten Einteilungen im schweren Bereich [VERIFY].",
          ),
        ),
        opt(
          "hhs",
          0,
          bi("Hyperosmolar hyperglycaemic state", "Hyperosmolares hyperglykämisches Syndrom"),
          bi(
            "No: the ketones and acidosis make this ketoacidosis.",
            "Nein: Ketone und Azidose sprechen für eine Ketoazidose.",
          ),
        ),
        opt(
          "gastro",
          0,
          bi("Gastroenteritis with dehydration", "Gastroenteritis mit Exsikkose"),
          bi(
            "No: gastroenteritis may be the trigger, but it is not the diagnosis.",
            "Nein: Eine Gastroenteritis kann Auslöser sein, ist aber nicht die Diagnose.",
          ),
        ),
      ],
      next: "dka-treat",
      teaching: bi(
        "Severity guides where she is treated: severe ketoacidosis or a reduced conscious level needs a high-dependency setting.",
        "Die Schwere bestimmt den Behandlungsort: schwere Ketoazidose oder Bewusstseinsminderung gehören auf eine Überwachungsstation.",
      ),
    },
    {
      id: "dka-treat",
      stage: "management",
      prompt: bi("How do you start treatment?", "Wie beginnst du die Behandlung?"),
      select: "single",
      options: [
        opt(
          "protocol",
          3,
          bi(
            "IV crystalloid first, then a fixed-rate IV insulin infusion by weight, with potassium added to the fluids as the levels require",
            "Zuerst IV-Kristalloid, dann eine gewichtsadaptierte IV-Insulininfusion mit fester Rate, Kalium in die Infusion je nach Spiegel",
          ),
          bi(
            "Correct. Follow your local protocol for the fluid volumes and the insulin rate (often quoted as 0.1 units/kg/h [VERIFY]).",
            "Richtig. Flüssigkeitsmengen und Insulinrate nach lokalem Protokoll (oft genannt: 0,1 IE/kg/h [VERIFY]).",
          ),
        ),
        opt(
          "insulin-first",
          -2,
          bi(
            "An IV insulin bolus straight away, before fluids or a potassium plan",
            "Sofort ein IV-Insulinbolus, noch vor Flüssigkeit oder Kaliumplan",
          ),
          bi(
            "Harmful. Insulin drives potassium into the cells; without fluids and replacement her potassium can fall dangerously.",
            "Schädlich. Insulin verschiebt Kalium in die Zellen; ohne Flüssigkeit und Substitution kann das Kalium gefährlich fallen.",
          ),
          { harmful: true, next: "dka-potassium" },
        ),
        opt(
          "bicarbonate",
          -1,
          bi("IV sodium bicarbonate to correct the pH", "IV-Natriumbikarbonat zur pH-Korrektur"),
          bi(
            "Not routine. Fluids and insulin correct the acidosis; bicarbonate is not recommended in routine care.",
            "Nicht routinemäßig. Flüssigkeit und Insulin korrigieren die Azidose; Bikarbonat wird routinemäßig nicht empfohlen.",
          ),
          { harmful: true },
        ),
      ],
      next: "dka-ongoing",
      teaching: bi(
        "Order of priorities: fluids, then insulin, with potassium replacement guided by frequent levels.",
        "Reihenfolge: Flüssigkeit, dann Insulin, Kaliumsubstitution nach engmaschigen Spiegeln.",
      ),
    },
    {
      id: "dka-potassium",
      stage: "management",
      info: bi(
        "Two hours later she says her legs feel weak. Potassium is now 2.9 mmol/L and the monitor shows flattened T waves.",
        "Zwei Stunden später klagt sie über schwache Beine. Das Kalium liegt jetzt bei 2,9 mmol/l, der Monitor zeigt abgeflachte T-Wellen.",
      ),
      prompt: bi("What now?", "Was jetzt?"),
      select: "single",
      options: [
        opt(
          "replace",
          3,
          bi(
            "Replace potassium IV per protocol on a cardiac monitor, keep the insulin running and recheck potassium closely",
            "Kalium IV nach Protokoll unter Monitoring ersetzen, Insulin weiterlaufen lassen, Kalium engmaschig kontrollieren",
          ),
          bi(
            "Correct. Stopping insulin would let the ketoacidosis worsen; replace potassium instead.",
            "Richtig. Ein Insulinstopp würde die Ketoazidose verschlimmern; stattdessen Kalium ersetzen.",
          ),
        ),
        opt(
          "stop-insulin",
          -1,
          bi("Stop the insulin altogether", "Insulin komplett stoppen"),
          bi(
            "No. Ketone production restarts without insulin; your protocol may pause or reduce it only at very low potassium [VERIFY].",
            "Nein. Ohne Insulin steigt die Ketonbildung wieder; das Protokoll sieht ein Pausieren oder Reduzieren nur bei sehr niedrigem Kalium vor [VERIFY].",
          ),
          { harmful: true },
        ),
        opt(
          "oral-k",
          -2,
          bi("Oral potassium and discharge", "Orales Kalium und Entlassung"),
          bi(
            "Unsafe: she is still acidotic and has dangerous hypokalaemia.",
            "Gefährlich: Sie ist weiter azidotisch und gefährlich hypokaliämisch.",
          ),
          { harmful: true },
        ),
      ],
      next: "dka-ongoing",
      teaching: bi(
        "Total body potassium is low in ketoacidosis even when the first level is normal or high.",
        "Das Gesamtkörperkalium ist bei Ketoazidose erniedrigt, auch wenn der erste Wert normal oder hoch ist.",
      ),
    },
    {
      id: "dka-ongoing",
      stage: "management",
      prompt: bi(
        "Pick three parts of her ongoing care.",
        "Wähle drei Bestandteile der weiteren Behandlung.",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "monitor",
          2,
          bi(
            "Hourly glucose and ketones, regular blood gases and potassium",
            "Stündlich Glukose und Ketone, regelmäßige Blutgase und Kalium",
          ),
          bi("Yes: treatment is titrated to these.", "Ja: Danach wird die Therapie gesteuert."),
        ),
        opt(
          "dextrose",
          2,
          bi(
            "Add glucose to the fluids as the blood glucose falls, and keep the insulin running",
            "Bei sinkender Blutglukose Glukose zur Infusion geben und Insulin weiterlaufen lassen",
          ),
          bi(
            "Yes: the insulin is needed to clear ketones; check the glucose level at which your protocol adds glucose [VERIFY].",
            "Ja: Insulin wird zum Abbau der Ketone gebraucht; den Glukosewert, ab dem das Protokoll Glukose zugibt, prüfen [VERIFY].",
          ),
        ),
        opt(
          "switch",
          2,
          bi(
            "Switch to subcutaneous insulin once the ketoacidosis has resolved and she is eating, overlapping with the infusion",
            "Auf subkutanes Insulin umstellen, wenn die Ketoazidose behoben ist und sie isst, überlappend mit der Infusion",
          ),
          bi(
            "Yes: the overlap prevents rebound ketosis.",
            "Ja: Die Überlappung verhindert eine erneute Ketose.",
          ),
        ),
        opt(
          "sick-day",
          1,
          bi(
            "Diabetes team review and sick-day rules before discharge",
            "Vorstellung beim Diabetesteam und Krankheitstagsregeln vor Entlassung",
          ),
          bi(
            "Good: never stopping basal insulin when ill is the key lesson.",
            "Gut: Die wichtigste Lektion ist, das Basalinsulin bei Krankheit nie abzusetzen.",
          ),
        ),
        opt(
          "stop-normal",
          -2,
          bi(
            "Stop the insulin infusion as soon as the glucose is normal",
            "Insulininfusion stoppen, sobald die Glukose normal ist",
          ),
          bi(
            "Harmful: glucose normalises before ketones clear; stopping early restarts the ketoacidosis.",
            "Schädlich: Die Glukose normalisiert sich vor den Ketonen; ein früher Stopp lässt die Ketoazidose wieder aufflammen.",
          ),
          { harmful: true },
        ),
      ],
      next: null,
      teaching: bi(
        "Resolution is judged on ketones and pH, not on glucose alone.",
        "Die Auflösung wird an Ketonen und pH beurteilt, nicht allein an der Glukose.",
      ),
    },
  ],
  finalDiagnosis: bi(
    "Severe diabetic ketoacidosis triggered by omitted insulin during a vomiting illness",
    "Schwere diabetische Ketoazidose nach ausgelassenem Insulin während einer Brechdurchfall-Erkrankung",
  ),
  keyPoints: [
    bi(
      "Fluids first, then a fixed-rate insulin infusion.",
      "Erst Flüssigkeit, dann Insulininfusion mit fester Rate.",
    ),
    bi(
      "Potassium falls with treatment: monitor and replace it.",
      "Kalium fällt unter Therapie: überwachen und ersetzen.",
    ),
    bi(
      "Keep insulin going until ketones clear, adding glucose as needed.",
      "Insulin bis zum Abbau der Ketone fortführen, bei Bedarf Glukose zugeben.",
    ),
  ],
  review: "unverified",
};

const meningitis: SimCase = {
  id: "sim-meningitis-student",
  specialty: "infectious-disease",
  title: bi(
    "Fever, headache and confusion in a student",
    "Fieber, Kopfschmerz und Verwirrtheit bei einem Studenten",
  ),
  stem: bi(
    "A 20-year-old university student living in halls has had a headache, fever and vomiting for 12 hours. Light hurts his eyes and his friends say he has become muddled.",
    "Ein 20-jähriger Student aus dem Wohnheim hat seit 12 Stunden Kopfschmerzen, Fieber und Erbrechen. Licht ist ihm unangenehm, und seine Freunde sagen, er sei zunehmend verwirrt.",
  ),
  vitals: bi(
    "HR 122/min, BP 92/54 mmHg, RR 24/min, SpO₂ 96 % on air, T 39.4 °C, GCS 13, capillary refill 4 s",
    "HF 122/min, RR 92/54 mmHg, AF 24/min, SpO₂ 96 % unter Raumluft, T 39,4 °C, GCS 13, Rekapillarisierung 4 s",
  ),
  start: "men-first",
  steps: [
    {
      id: "men-first",
      stage: "presenting",
      prompt: bi("What do you do first?", "Was tust du zuerst?"),
      select: "single",
      options: [
        opt(
          "antibiotics-now",
          3,
          bi(
            "ABCDE, blood cultures, then IV antibiotics at once (for example a third-generation cephalosporin per local protocol) without waiting for a lumbar puncture",
            "ABCDE, Blutkulturen, dann sofort IV-Antibiotika (z. B. ein Cephalosporin der dritten Generation nach lokalem Protokoll), ohne auf eine Lumbalpunktion zu warten",
          ),
          bi(
            "Correct. Suspected bacterial meningitis with signs of shock is treated before any imaging or lumbar puncture.",
            "Richtig. Verdacht auf bakterielle Meningitis mit Schockzeichen wird vor jeder Bildgebung oder Lumbalpunktion behandelt.",
          ),
        ),
        opt(
          "ct-first",
          -2,
          bi(
            "CT head and a lumbar puncture first, then antibiotics once the CSF result is back",
            "Erst CT-Kopf und Lumbalpunktion, Antibiotika nach dem Liquorbefund",
          ),
          bi(
            "Harmful delay. Investigations must never hold up antibiotics in a sick patient.",
            "Schädliche Verzögerung. Diagnostik darf Antibiotika bei einem kranken Patienten nie aufhalten.",
          ),
          { harmful: true, next: "men-delay" },
        ),
        opt(
          "paracetamol",
          -2,
          bi("Paracetamol and observe for an hour", "Paracetamol und eine Stunde beobachten"),
          bi("Unsafe: he is shocked and confused.", "Gefährlich: Er ist im Schock und verwirrt."),
          { harmful: true },
        ),
        opt(
          "oral",
          -1,
          bi("Oral antibiotics and review tomorrow", "Orale Antibiotika und Kontrolle morgen"),
          bi(
            "No: this needs IV treatment in hospital now.",
            "Nein: Das erfordert jetzt eine IV-Therapie im Krankenhaus.",
          ),
          { harmful: true },
        ),
      ],
      next: "men-history",
      teaching: bi(
        "Fever, headache, confusion and shock in a young adult: treat as bacterial meningitis or meningococcal sepsis until proven otherwise.",
        "Fieber, Kopfschmerz, Verwirrtheit und Schock beim jungen Erwachsenen: wie bakterielle Meningitis oder Meningokokkensepsis behandeln, bis das Gegenteil bewiesen ist.",
      ),
    },
    {
      id: "men-delay",
      stage: "presenting",
      info: bi(
        "Ninety minutes later he is still waiting for CT. A non-blanching purpuric rash has appeared on his legs, BP is 84/50 mmHg and GCS 10.",
        "Neunzig Minuten später wartet er noch auf das CT. An den Beinen ist ein nicht wegdrückbarer, purpurischer Ausschlag aufgetreten, RR 84/50 mmHg, GCS 10.",
      ),
      prompt: bi("What now?", "Was jetzt?"),
      select: "single",
      options: [
        opt(
          "rescue",
          3,
          bi(
            "IV antibiotics immediately, fluid resuscitation and an urgent intensive care review",
            "Sofort IV-Antibiotika, Volumentherapie und dringende intensivmedizinische Vorstellung",
          ),
          bi("Correct, and long overdue.", "Richtig, und längst überfällig."),
        ),
        opt(
          "wait-ct",
          -2,
          bi(
            "Keep waiting for the CT so the lumbar puncture can be done",
            "Weiter auf das CT warten, damit punktiert werden kann",
          ),
          bi(
            "Harmful: he now has signs of meningococcal sepsis.",
            "Schädlich: Er zeigt jetzt Zeichen einer Meningokokkensepsis.",
          ),
          { harmful: true },
        ),
        opt(
          "steroid-only",
          0,
          bi(
            "Give dexamethasone and wait for the antibiotics to be prescribed later",
            "Dexamethason geben und Antibiotika später verordnen",
          ),
          bi(
            "No: steroids never replace or delay antibiotics.",
            "Nein: Steroide ersetzen oder verzögern Antibiotika nie.",
          ),
        ),
      ],
      next: "men-history",
      teaching: bi(
        "A non-blanching rash with fever is meningococcal disease until proven otherwise and is an emergency.",
        "Ein nicht wegdrückbarer Ausschlag mit Fieber ist eine Meningokokkenerkrankung, bis das Gegenteil bewiesen ist, und ein Notfall.",
      ),
    },
    {
      id: "men-history",
      stage: "history",
      info: bi(
        "He has had antibiotics and is being resuscitated.",
        "Er hat Antibiotika erhalten und wird stabilisiert.",
      ),
      prompt: bi(
        "Which three history points matter most?",
        "Welche drei anamnestischen Punkte sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "allergy",
          2,
          bi(
            "Drug allergies, especially to penicillins or cephalosporins",
            "Arzneimittelallergien, besonders gegen Penicilline oder Cephalosporine",
          ),
          bi(
            "Essential before more antibiotic doses.",
            "Wesentlich vor weiteren Antibiotikagaben.",
          ),
        ),
        opt(
          "timeline",
          2,
          bi(
            "How quickly the symptoms developed",
            "Wie schnell sich die Symptome entwickelt haben",
          ),
          bi(
            "Essential: rapid progression points to a bacterial cause.",
            "Wesentlich: rascher Verlauf spricht für eine bakterielle Ursache.",
          ),
        ),
        opt(
          "contacts",
          1,
          bi(
            "Close contacts: flatmates, partner, people in his halls",
            "Enge Kontaktpersonen: Mitbewohner, Partner, Wohnheim",
          ),
          bi(
            "Useful: public health will need these for prophylaxis.",
            "Hilfreich: Das Gesundheitsamt braucht sie für die Prophylaxe.",
          ),
        ),
        opt(
          "vaccines",
          1,
          bi(
            "Vaccination history, including meningococcal vaccines",
            "Impfanamnese, einschließlich Meningokokken-Impfungen",
          ),
          bi("Useful context.", "Hilfreicher Kontext."),
        ),
        opt(
          "risk",
          1,
          bi(
            "Immunosuppression, recent ear infection or head surgery",
            "Immunsuppression, kürzliche Otitis oder Schädeloperation",
          ),
          bi(
            "Useful: these change the likely organisms.",
            "Hilfreich: Das verändert das Erregerspektrum.",
          ),
        ),
        opt(
          "diet",
          0,
          bi("Diet and exercise habits", "Ernährung und Sport"),
          bi("Not relevant now.", "Jetzt nicht relevant."),
        ),
      ],
      next: "men-exam",
      teaching: bi(
        "Ask about allergies before giving more antibiotics, and collect contacts early for public health.",
        "Vor weiteren Antibiotikagaben nach Allergien fragen und Kontaktpersonen früh für das Gesundheitsamt erfassen.",
      ),
    },
    {
      id: "men-exam",
      stage: "examination",
      prompt: bi("Which three findings matter most?", "Welche drei Befunde sind am wichtigsten?"),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "skin",
          2,
          bi(
            "Examine all the skin for a non-blanching rash",
            "Gesamte Haut auf nicht wegdrückbaren Ausschlag untersuchen",
          ),
          bi(
            "Yes: the rash can start small and anywhere.",
            "Ja: Der Ausschlag kann klein und überall beginnen.",
          ),
        ),
        opt(
          "neuro",
          2,
          bi(
            "Conscious level, pupils and focal neurological signs",
            "Bewusstsein, Pupillen und fokale neurologische Zeichen",
          ),
          bi(
            "Yes: these decide whether imaging is needed before a lumbar puncture.",
            "Ja: Davon hängt ab, ob vor einer Lumbalpunktion eine Bildgebung nötig ist.",
          ),
        ),
        opt(
          "shock",
          2,
          bi(
            "Signs of shock: perfusion, blood pressure, urine output",
            "Schockzeichen: Perfusion, Blutdruck, Urinausscheidung",
          ),
          bi("Yes: they guide resuscitation.", "Ja: Sie leiten die Stabilisierung."),
        ),
        opt(
          "neck",
          1,
          bi("Neck stiffness and Kernig's sign", "Nackensteife und Kernig-Zeichen"),
          bi(
            "Worth checking, but their absence does not rule meningitis out.",
            "Sinnvoll, aber ihr Fehlen schließt eine Meningitis nicht aus.",
          ),
        ),
        opt(
          "hearing",
          0,
          bi("Rinne and Weber tests", "Rinne- und Weber-Versuch"),
          bi("Not now.", "Nicht jetzt."),
        ),
      ],
      next: "men-tests",
      teaching: bi(
        "Classic meningeal signs are often missing; do not let a supple neck reassure you.",
        "Klassische Meningismuszeichen fehlen oft; ein weicher Nacken darf nicht beruhigen.",
      ),
    },
    {
      id: "men-tests",
      stage: "investigations",
      prompt: bi("Choose up to four investigations.", "Wähle bis zu vier Untersuchungen."),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "cultures",
          2,
          bi("Blood cultures", "Blutkulturen"),
          bi("Yes, ideally before the first dose.", "Ja, idealerweise vor der ersten Gabe."),
        ),
        opt(
          "lp",
          2,
          bi(
            "Lumbar puncture when safe: CSF cell count, glucose with a paired blood glucose, protein, Gram stain, culture and PCR",
            "Lumbalpunktion, sobald sicher: Liquorzellzahl, Glukose mit gleichzeitiger Blutglukose, Eiweiß, Gramfärbung, Kultur und PCR",
          ),
          bi(
            "Yes: it confirms the diagnosis and the organism.",
            "Ja: bestätigt Diagnose und Erreger.",
          ),
        ),
        opt(
          "pcr",
          1,
          bi(
            "Meningococcal and pneumococcal PCR on blood",
            "Meningokokken- und Pneumokokken-PCR aus Blut",
          ),
          bi(
            "Useful: stays positive after antibiotics have started.",
            "Hilfreich: bleibt auch nach Antibiotikabeginn positiv.",
          ),
        ),
        opt(
          "bloods",
          1,
          bi("Blood count, CRP, lactate and clotting", "Blutbild, CRP, Laktat und Gerinnung"),
          bi(
            "Useful: sepsis and coagulopathy affect management.",
            "Hilfreich: Sepsis und Gerinnungsstörung beeinflussen die Behandlung.",
          ),
        ),
        opt(
          "ct-selective",
          1,
          bi(
            "CT head before the lumbar puncture only if there are signs of raised pressure, focal signs or a markedly reduced conscious level",
            "CT-Kopf vor der Lumbalpunktion nur bei Hirndruckzeichen, fokalen Zeichen oder deutlich reduziertem Bewusstsein",
          ),
          bi(
            "Right approach: imaging is selective, not routine.",
            "Richtiger Ansatz: Bildgebung gezielt, nicht routinemäßig.",
          ),
        ),
        opt(
          "eeg",
          0,
          bi("EEG", "EEG"),
          bi("Not indicated without seizures.", "Ohne Anfälle nicht indiziert."),
        ),
      ],
      next: "men-ddx",
      teaching: bi(
        "A lumbar puncture is delayed, not abandoned, when it is unsafe; antibiotics come first either way.",
        "Eine Lumbalpunktion wird bei Kontraindikation verschoben, nicht gestrichen; Antibiotika kommen in jedem Fall zuerst.",
      ),
    },
    {
      id: "men-ddx",
      stage: "differential",
      prompt: bi(
        "Which three belong on your differential?",
        "Welche drei gehören in deine Differenzialdiagnose?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "bacterial",
          2,
          bi(
            "Bacterial meningitis with meningococcal sepsis",
            "Bakterielle Meningitis mit Meningokokkensepsis",
          ),
          bi("The leading diagnosis.", "Die führende Diagnose."),
        ),
        opt(
          "hsv",
          1,
          bi("Herpes simplex encephalitis", "Herpes-simplex-Enzephalitis"),
          bi(
            "Reasonable with confusion; many protocols add aciclovir when encephalitis is possible.",
            "Bei Verwirrtheit sinnvoll; viele Protokolle ergänzen Aciclovir, wenn eine Enzephalitis möglich ist.",
          ),
        ),
        opt(
          "viral",
          1,
          bi("Viral meningitis", "Virale Meningitis"),
          bi(
            "Reasonable, though shock argues against it.",
            "Möglich, der Schock spricht aber dagegen.",
          ),
        ),
        opt(
          "sah",
          1,
          bi("Subarachnoid haemorrhage", "Subarachnoidalblutung"),
          bi(
            "Reasonable for headache and meningism, though fever points elsewhere.",
            "Bei Kopfschmerz und Meningismus denkbar, Fieber spricht aber dagegen.",
          ),
        ),
        opt(
          "tension",
          0,
          bi("Tension-type headache", "Spannungskopfschmerz"),
          bi("Does not fit.", "Passt nicht."),
        ),
      ],
      next: "men-dx",
      teaching: bi(
        "Keep encephalitis in mind when confusion or seizures dominate.",
        "An eine Enzephalitis denken, wenn Verwirrtheit oder Anfälle im Vordergrund stehen.",
      ),
    },
    {
      id: "men-dx",
      stage: "diagnosis",
      info: bi(
        "CSF (taken once he was stable): turbid, neutrophils raised, glucose low relative to blood, protein raised; Gram stain shows Gram-negative diplococci.",
        "Liquor (nach Stabilisierung): trüb, Neutrophile erhöht, Glukose im Verhältnis zum Blut erniedrigt, Eiweiß erhöht; Gramfärbung: gramnegative Diplokokken.",
      ),
      prompt: bi("What is the diagnosis?", "Wie lautet die Diagnose?"),
      select: "single",
      options: [
        opt(
          "meningococcal",
          3,
          bi("Meningococcal meningitis with septicaemia", "Meningokokkenmeningitis mit Sepsis"),
          bi(
            "Correct: Gram-negative diplococci are Neisseria meningitidis.",
            "Richtig: Gramnegative Diplokokken sind Neisseria meningitidis.",
          ),
        ),
        opt(
          "pneumococcal",
          0,
          bi("Pneumococcal meningitis", "Pneumokokkenmeningitis"),
          bi(
            "No: pneumococci are Gram-positive diplococci.",
            "Nein: Pneumokokken sind grampositive Diplokokken.",
          ),
        ),
        opt(
          "viral",
          0,
          bi("Viral meningitis", "Virale Meningitis"),
          bi("No: this CSF is bacterial.", "Nein: Dieser Liquor ist bakteriell."),
        ),
        opt(
          "tb",
          0,
          bi("Tuberculous meningitis", "Tuberkulöse Meningitis"),
          bi(
            "No: TB meningitis is usually subacute with lymphocytes.",
            "Nein: Tuberkulöse Meningitis verläuft meist subakut mit Lymphozyten.",
          ),
        ),
      ],
      next: "men-treat",
      teaching: bi(
        "Typical bacterial CSF: neutrophils, low glucose ratio, high protein.",
        "Typischer bakterieller Liquor: Neutrophile, niedriger Glukosequotient, hohes Eiweiß.",
      ),
    },
    {
      id: "men-treat",
      stage: "management",
      prompt: bi("Pick four parts of his management.", "Wähle vier Bestandteile der Behandlung."),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "continue-abx",
          2,
          bi(
            "Continue IV antibiotics for the course your protocol sets",
            "IV-Antibiotika für die im Protokoll festgelegte Dauer fortführen",
          ),
          bi(
            "Yes; check the course length locally [VERIFY].",
            "Ja; Therapiedauer lokal prüfen [VERIFY].",
          ),
        ),
        opt(
          "icu",
          2,
          bi(
            "Fluids and intensive care support for septic shock",
            "Volumentherapie und intensivmedizinische Versorgung des septischen Schocks",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "notify",
          2,
          bi(
            "Notify public health (in Germany, the Gesundheitsamt)",
            "Meldung an das Gesundheitsamt",
          ),
          bi(
            "Yes: meningococcal disease is notifiable.",
            "Ja: Meningokokkenerkrankungen sind meldepflichtig.",
          ),
        ),
        opt(
          "prophylaxis",
          2,
          bi(
            "Antibiotic prophylaxis for close contacts as public health advises",
            "Antibiotikaprophylaxe für enge Kontaktpersonen nach Vorgabe des Gesundheitsamts",
          ),
          bi(
            "Yes: the agent and dose depend on national guidance [VERIFY].",
            "Ja: Wirkstoff und Dosis nach nationaler Empfehlung [VERIFY].",
          ),
        ),
        opt(
          "hearing",
          1,
          bi("Hearing assessment after recovery", "Hörtest nach Genesung"),
          bi(
            "Good: hearing loss is a common complication.",
            "Gut: Hörverlust ist eine häufige Komplikation.",
          ),
        ),
        opt(
          "whole-campus",
          -1,
          bi("Antibiotics for everyone on campus", "Antibiotika für den gesamten Campus"),
          bi(
            "No: prophylaxis is for close contacts only.",
            "Nein: Prophylaxe nur für enge Kontaktpersonen.",
          ),
          { harmful: true },
        ),
      ],
      next: null,
      teaching: bi(
        "Treatment covers the patient, the contacts and the follow-up.",
        "Die Behandlung umfasst Patient, Kontaktpersonen und Nachsorge.",
      ),
    },
  ],
  finalDiagnosis: bi(
    "Meningococcal meningitis with septicaemia",
    "Meningokokkenmeningitis mit Sepsis",
  ),
  keyPoints: [
    bi(
      "Antibiotics first; never wait for CT or lumbar puncture.",
      "Antibiotika zuerst; nie auf CT oder Lumbalpunktion warten.",
    ),
    bi(
      "Look over all the skin for a non-blanching rash.",
      "Die gesamte Haut auf nicht wegdrückbaren Ausschlag untersuchen.",
    ),
    bi(
      "Notify public health and arrange contact prophylaxis.",
      "Gesundheitsamt informieren und Kontaktprophylaxe veranlassen.",
    ),
  ],
  review: "unverified",
};

const anaphylaxis: SimCase = {
  id: "sim-anaphylaxis-ward",
  specialty: "emergency",
  title: bi(
    "Sudden breathlessness during an infusion",
    "Plötzliche Atemnot während einer Infusion",
  ),
  stem: bi(
    "A 34-year-old woman on the ward started an IV antibiotic five minutes ago. She now says her throat feels tight, she is wheezy, has an itchy raised rash and feels faint.",
    "Bei einer 34-jährigen Patientin auf Station läuft seit fünf Minuten ein IV-Antibiotikum. Sie klagt über Engegefühl im Hals, pfeifende Atmung, einen juckenden, erhabenen Ausschlag und Schwindel.",
  ),
  vitals: bi(
    "HR 128/min, BP 82/48 mmHg, RR 28/min, SpO₂ 91 % on air, T 36.9 °C, audible wheeze",
    "HF 128/min, RR 82/48 mmHg, AF 28/min, SpO₂ 91 % unter Raumluft, T 36,9 °C, hörbares Giemen",
  ),
  start: "ana-first",
  steps: [
    {
      id: "ana-first",
      stage: "presenting",
      prompt: bi("What do you do first?", "Was tust du zuerst?"),
      select: "single",
      options: [
        opt(
          "adrenaline",
          3,
          bi(
            "Stop the infusion, call for help, give IM adrenaline into the outer thigh, high-flow oxygen and lay her flat",
            "Infusion stoppen, Hilfe rufen, Adrenalin i. m. in den lateralen Oberschenkel, hochdosiert Sauerstoff, flach lagern",
          ),
          bi(
            "Correct. IM adrenaline is the first drug; check the adult dose in your guideline (commonly 0.5 mg [VERIFY]).",
            "Richtig. Adrenalin i. m. ist das erste Medikament; Erwachsenendosis in der Leitlinie prüfen (häufig 0,5 mg [VERIFY]).",
          ),
        ),
        opt(
          "antihistamine",
          -2,
          bi(
            "IV antihistamine and hydrocortisone first; adrenaline only if she gets worse",
            "Zuerst IV-Antihistaminikum und Hydrocortison; Adrenalin nur bei Verschlechterung",
          ),
          bi(
            "Harmful delay. Antihistamines and steroids do not treat airway swelling or shock.",
            "Schädliche Verzögerung. Antihistaminika und Steroide behandeln weder Atemwegsschwellung noch Schock.",
          ),
          { harmful: true, next: "ana-delay" },
        ),
        opt(
          "salbutamol",
          -1,
          bi("A salbutamol nebuliser on its own", "Nur ein Salbutamol-Vernebler"),
          bi(
            "Not enough: it helps wheeze but not shock or airway swelling.",
            "Nicht ausreichend: hilft gegen Giemen, aber nicht gegen Schock oder Schwellung.",
          ),
          { harmful: true },
        ),
        opt(
          "walk",
          -2,
          bi(
            "Sit her up and walk her to the treatment room",
            "Aufsetzen und ins Behandlungszimmer gehen lassen",
          ),
          bi(
            "Harmful: standing up in anaphylactic shock can cause cardiac arrest.",
            "Schädlich: Aufrichten im anaphylaktischen Schock kann zum Herzstillstand führen.",
          ),
          { harmful: true },
        ),
      ],
      next: "ana-history",
      teaching: bi(
        "Airway, breathing or circulation problems with a likely trigger: give IM adrenaline without delay.",
        "Probleme mit Atemweg, Atmung oder Kreislauf nach wahrscheinlichem Auslöser: sofort Adrenalin i. m.",
      ),
    },
    {
      id: "ana-delay",
      stage: "presenting",
      info: bi(
        "Five minutes later she has stridor, BP 70/40 mmHg and SpO₂ 86 %.",
        "Fünf Minuten später hat sie einen Stridor, RR 70/40 mmHg und SpO₂ 86 %.",
      ),
      prompt: bi("What now?", "Was jetzt?"),
      select: "single",
      options: [
        opt(
          "rescue",
          3,
          bi(
            "IM adrenaline now, repeated if there is no improvement, an IV fluid bolus and urgent airway help",
            "Jetzt Adrenalin i. m., bei fehlender Besserung wiederholen, IV-Flüssigkeitsbolus und dringende Atemwegshilfe",
          ),
          bi(
            "Correct. Check the repeat interval your guideline gives (often 5 minutes [VERIFY]).",
            "Richtig. Wiederholungsintervall laut Leitlinie prüfen (oft 5 Minuten [VERIFY]).",
          ),
        ),
        opt(
          "second-antihistamine",
          -2,
          bi("A second dose of antihistamine", "Eine zweite Dosis Antihistaminikum"),
          bi("Harmful: she needs adrenaline.", "Schädlich: Sie braucht Adrenalin."),
          { harmful: true },
        ),
        opt(
          "wait-steroid",
          -2,
          bi("Wait for the hydrocortisone to work", "Auf die Wirkung des Hydrocortisons warten"),
          bi(
            "Harmful: steroids take hours to act.",
            "Schädlich: Steroide wirken erst nach Stunden.",
          ),
          { harmful: true },
        ),
      ],
      next: "ana-history",
      teaching: bi(
        "If in doubt, give adrenaline: the risk of a delay is far greater than the risk of the drug.",
        "Im Zweifel Adrenalin geben: Das Risiko der Verzögerung ist viel größer als das des Medikaments.",
      ),
    },
    {
      id: "ana-history",
      stage: "history",
      info: bi(
        "After treatment her breathing and blood pressure improve.",
        "Nach der Behandlung bessern sich Atmung und Blutdruck.",
      ),
      prompt: bi(
        "Which three history points matter most?",
        "Welche drei anamnestischen Punkte sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "timing",
          2,
          bi(
            "Exactly when the symptoms began relative to the infusion",
            "Genauer zeitlicher Bezug der Symptome zur Infusion",
          ),
          bi(
            "Essential: it links the reaction to the trigger.",
            "Wesentlich: verknüpft die Reaktion mit dem Auslöser.",
          ),
        ),
        opt(
          "previous",
          2,
          bi(
            "Previous reactions to antibiotics or other allergens",
            "Frühere Reaktionen auf Antibiotika oder andere Allergene",
          ),
          bi("Essential.", "Wesentlich."),
        ),
        opt(
          "asthma",
          1,
          bi("Asthma", "Asthma"),
          bi(
            "Useful: asthma is a risk factor for severe reactions.",
            "Hilfreich: Asthma ist ein Risikofaktor für schwere Reaktionen.",
          ),
        ),
        opt(
          "betablocker",
          1,
          bi("Beta-blocker use", "Einnahme von Betablockern"),
          bi(
            "Useful: beta-blockers can blunt the response to adrenaline.",
            "Hilfreich: Betablocker können die Adrenalinwirkung abschwächen.",
          ),
        ),
        opt(
          "cofactors",
          1,
          bi(
            "Other exposures at the same time (latex, food, chlorhexidine)",
            "Andere gleichzeitige Expositionen (Latex, Nahrung, Chlorhexidin)",
          ),
          bi(
            "Useful: the antibiotic may not be the only suspect.",
            "Hilfreich: Das Antibiotikum ist evtl. nicht der einzige Verdächtige.",
          ),
        ),
        opt(
          "hayfever",
          0,
          bi("Family history of hay fever", "Familienanamnese für Heuschnupfen"),
          bi("Not useful now.", "Jetzt nicht hilfreich."),
        ),
      ],
      next: "ana-exam",
      teaching: bi(
        "Record every possible trigger so the allergy clinic can test the right ones.",
        "Alle möglichen Auslöser dokumentieren, damit die Allergieambulanz gezielt testen kann.",
      ),
    },
    {
      id: "ana-exam",
      stage: "examination",
      prompt: bi("Which three things do you reassess?", "Welche drei Dinge beurteilst du erneut?"),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "airway",
          2,
          bi(
            "Airway: voice, stridor, tongue and lip swelling",
            "Atemweg: Stimme, Stridor, Zungen- und Lippenschwellung",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "breathing",
          2,
          bi("Breathing: wheeze, SpO₂, respiratory rate", "Atmung: Giemen, SpO₂, Atemfrequenz"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "circulation",
          2,
          bi(
            "Circulation: blood pressure, heart rate, capillary refill",
            "Kreislauf: Blutdruck, Herzfrequenz, Rekapillarisierung",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "skin",
          1,
          bi("Skin: urticaria and angioedema", "Haut: Urtikaria und Angioödem"),
          bi(
            "Useful, though skin signs can be absent in anaphylaxis.",
            "Hilfreich, wobei Hautzeichen bei Anaphylaxie fehlen können.",
          ),
        ),
        opt(
          "liver",
          0,
          bi("Palpate for hepatomegaly", "Leber auf Vergrößerung tasten"),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "ana-tests",
      teaching: bi(
        "Reassess ABC repeatedly: anaphylaxis can recur after it seems to settle.",
        "ABC wiederholt beurteilen: Eine Anaphylaxie kann nach scheinbarer Besserung wiederkehren.",
      ),
    },
    {
      id: "ana-tests",
      stage: "investigations",
      prompt: bi("Choose up to two investigations.", "Wähle bis zu zwei Untersuchungen."),
      select: "multiple",
      maxPicks: 2,
      options: [
        opt(
          "tryptase",
          2,
          bi("Timed mast cell tryptase samples", "Zeitlich gestaffelte Mastzelltryptase-Proben"),
          bi(
            "Yes: take the first sample soon after resuscitation starts and follow your guideline for the later ones [VERIFY].",
            "Ja: erste Probe bald nach Beginn der Behandlung, weitere nach Leitlinie [VERIFY].",
          ),
        ),
        opt(
          "allergy-later",
          1,
          bi(
            "Specific IgE or skin testing later, in the allergy clinic",
            "Spezifisches IgE oder Hauttests später in der Allergieambulanz",
          ),
          bi(
            "Right timing: testing is done after recovery.",
            "Richtiger Zeitpunkt: Testung nach Erholung.",
          ),
        ),
        opt(
          "ige-now",
          -1,
          bi(
            "Specific IgE now, before treating further",
            "Spezifisches IgE jetzt, vor weiterer Behandlung",
          ),
          bi(
            "No: tests never delay treatment.",
            "Nein: Tests dürfen die Behandlung nie verzögern.",
          ),
          { harmful: true },
        ),
        opt(
          "cxr",
          0,
          bi("Routine chest X-ray", "Routinemäßiges Röntgen-Thorax"),
          bi("Not routinely needed.", "Routinemäßig nicht nötig."),
        ),
      ],
      next: "ana-ddx",
      teaching: bi(
        "Tryptase supports the diagnosis afterwards; the diagnosis itself is clinical.",
        "Die Tryptase stützt die Diagnose im Nachhinein; die Diagnose selbst ist klinisch.",
      ),
    },
    {
      id: "ana-ddx",
      stage: "differential",
      prompt: bi(
        "Which three belong on your differential?",
        "Welche drei gehören in deine Differenzialdiagnose?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "anaphylaxis",
          2,
          bi("Anaphylaxis", "Anaphylaxie"),
          bi("The leading diagnosis.", "Die führende Diagnose."),
        ),
        opt(
          "asthma",
          1,
          bi("Acute severe asthma", "Akuter schwerer Asthmaanfall"),
          bi(
            "Reasonable, but it does not explain the rash and shock.",
            "Denkbar, erklärt aber Ausschlag und Schock nicht.",
          ),
        ),
        opt(
          "ace",
          1,
          bi("ACE inhibitor angioedema", "ACE-Hemmer-Angioödem"),
          bi("Reasonable to consider; it has no urticaria.", "Zu bedenken; ohne Urtikaria."),
        ),
        opt(
          "vasovagal",
          1,
          bi("Vasovagal reaction", "Vasovagale Reaktion"),
          bi(
            "Reasonable to name: it causes bradycardia, not tachycardia and wheeze.",
            "Nennbar: verursacht Bradykardie, nicht Tachykardie und Giemen.",
          ),
        ),
        opt(
          "panic",
          0,
          bi("Panic attack", "Panikattacke"),
          bi("Does not explain the hypotension.", "Erklärt die Hypotonie nicht."),
        ),
      ],
      next: "ana-dx",
      teaching: bi(
        "Angioedema without urticaria should make you think of bradykinin causes such as ACE inhibitors.",
        "Angioödem ohne Urtikaria lässt an bradykininvermittelte Ursachen wie ACE-Hemmer denken.",
      ),
    },
    {
      id: "ana-dx",
      stage: "diagnosis",
      prompt: bi("What is the diagnosis?", "Wie lautet die Diagnose?"),
      select: "single",
      options: [
        opt(
          "drug-anaphylaxis",
          3,
          bi("Anaphylaxis to the IV antibiotic", "Anaphylaxie auf das IV-Antibiotikum"),
          bi("Correct.", "Richtig."),
        ),
        opt(
          "infusion-reaction",
          0,
          bi("A rate-related infusion reaction", "Infusionsgeschwindigkeitsbedingte Reaktion"),
          bi(
            "No: airway swelling and shock make this anaphylaxis.",
            "Nein: Atemwegsschwellung und Schock sprechen für Anaphylaxie.",
          ),
        ),
        opt(
          "ace",
          0,
          bi("ACE inhibitor angioedema", "ACE-Hemmer-Angioödem"),
          bi(
            "No: urticaria, wheeze and a clear trigger fit anaphylaxis.",
            "Nein: Urtikaria, Giemen und klarer Auslöser passen zur Anaphylaxie.",
          ),
        ),
      ],
      next: "ana-after",
      teaching: bi(
        "Anaphylaxis is a clinical diagnosis: sudden airway, breathing or circulation problems, usually with skin changes, after a trigger.",
        "Anaphylaxie ist eine klinische Diagnose: plötzliche Atemweg-, Atmungs- oder Kreislaufprobleme, meist mit Hautveränderungen, nach einem Auslöser.",
      ),
    },
    {
      id: "ana-after",
      stage: "management",
      prompt: bi("Pick four parts of her aftercare.", "Wähle vier Bestandteile der Nachsorge."),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "observe",
          2,
          bi(
            "Observe on a monitor for a biphasic reaction",
            "Monitorüberwachung wegen möglicher biphasischer Reaktion",
          ),
          bi(
            "Yes; the observation time depends on your guideline [VERIFY].",
            "Ja; die Überwachungsdauer richtet sich nach der Leitlinie [VERIFY].",
          ),
        ),
        opt(
          "document",
          2,
          bi(
            "Record the allergy clearly in her notes and on an allergy band",
            "Allergie deutlich in der Akte und am Allergiearmband vermerken",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "autoinjector",
          2,
          bi(
            "Adrenaline auto-injectors with training before discharge",
            "Adrenalin-Autoinjektoren mit Schulung vor Entlassung",
          ),
          bi(
            "Yes; check how many your guideline recommends [VERIFY].",
            "Ja; empfohlene Anzahl laut Leitlinie prüfen [VERIFY].",
          ),
        ),
        opt(
          "refer",
          2,
          bi("Refer to an allergy clinic", "Überweisung an eine Allergieambulanz"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "antihistamine",
          1,
          bi(
            "Oral antihistamine for remaining itch",
            "Orales Antihistaminikum gegen verbleibenden Juckreiz",
          ),
          bi("Fine for symptoms.", "Symptomatisch in Ordnung."),
        ),
        opt(
          "no-antibiotics",
          -1,
          bi(
            "Tell her to avoid all antibiotics for life",
            "Ihr raten, lebenslang alle Antibiotika zu meiden",
          ),
          bi(
            "No: avoid the culprit class; the allergy clinic clarifies the rest.",
            "Nein: die auslösende Klasse meiden; den Rest klärt die Allergieambulanz.",
          ),
          { harmful: true },
        ),
      ],
      next: null,
      teaching: bi(
        "Every anaphylaxis episode needs observation, documentation, an emergency plan and specialist follow-up.",
        "Jede Anaphylaxie braucht Überwachung, Dokumentation, einen Notfallplan und fachärztliche Nachsorge.",
      ),
    },
  ],
  finalDiagnosis: bi("Anaphylaxis to an IV antibiotic", "Anaphylaxie auf ein IV-Antibiotikum"),
  keyPoints: [
    bi(
      "IM adrenaline first; antihistamines and steroids are not first-line.",
      "Zuerst Adrenalin i. m.; Antihistaminika und Steroide sind nicht erste Wahl.",
    ),
    bi(
      "Lay the patient flat; do not let them stand.",
      "Patientin flach lagern; nicht aufstehen lassen.",
    ),
    bi(
      "Observe, document, prescribe auto-injectors and refer.",
      "Überwachen, dokumentieren, Autoinjektoren verordnen und überweisen.",
    ),
  ],
  review: "unverified",
};

const appendicitis: SimCase = {
  id: "sim-appendicitis-rif",
  specialty: "acute-surgery",
  title: bi("Abdominal pain that moved", "Wandernder Bauchschmerz"),
  stem: bi(
    "A 24-year-old man has had abdominal pain for 18 hours. It started around the navel and has moved to the right lower abdomen. He has no appetite, feels sick and vomited once.",
    "Ein 24-jähriger Mann hat seit 18 Stunden Bauchschmerzen. Sie begannen um den Nabel und sind in den rechten Unterbauch gewandert. Er hat keinen Appetit, ihm ist übel, und er hat einmal erbrochen.",
  ),
  vitals: bi(
    "HR 102/min, BP 124/78 mmHg, RR 18/min, SpO₂ 99 % on air, T 38.1 °C",
    "HF 102/min, RR 124/78 mmHg, AF 18/min, SpO₂ 99 % unter Raumluft, T 38,1 °C",
  ),
  start: "app-first",
  steps: [
    {
      id: "app-first",
      stage: "presenting",
      prompt: bi("What do you do first?", "Was tust du zuerst?"),
      select: "single",
      options: [
        opt(
          "assess",
          3,
          bi(
            "Assess him, give adequate IV analgesia, keep him nil by mouth and ask for a surgical review",
            "Untersuchen, ausreichende IV-Analgesie geben, nüchtern lassen und chirurgisches Konsil anfordern",
          ),
          bi("Correct.", "Richtig."),
        ),
        opt(
          "no-analgesia",
          -1,
          bi(
            "Hold back pain relief until the surgeon has examined him",
            "Schmerzmittel bis zur chirurgischen Untersuchung zurückhalten",
          ),
          bi(
            "No: analgesia does not hide the signs of peritonitis enough to justify leaving him in pain.",
            "Nein: Analgesie verschleiert Peritonitiszeichen nicht so sehr, dass Schmerzen gerechtfertigt wären.",
          ),
          { harmful: true },
        ),
        opt(
          "laxative",
          -2,
          bi("Discharge with a laxative", "Mit einem Abführmittel entlassen"),
          bi(
            "Unsafe: migrating pain with fever needs surgical assessment.",
            "Gefährlich: wandernder Schmerz mit Fieber gehört chirurgisch abgeklärt.",
          ),
          { harmful: true },
        ),
      ],
      next: "app-history",
      teaching: bi(
        "Pain that starts centrally and settles in the right iliac fossa is the classic story of appendicitis.",
        "Schmerz, der periumbilikal beginnt und in den rechten Unterbauch wandert, ist die klassische Anamnese der Appendizitis.",
      ),
    },
    {
      id: "app-history",
      stage: "history",
      prompt: bi(
        "Which three history points help most?",
        "Welche drei anamnestischen Punkte helfen am meisten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "migration",
          2,
          bi("Migration of the pain", "Wanderung des Schmerzes"),
          bi("Yes: a strong pointer.", "Ja: ein starker Hinweis."),
        ),
        opt(
          "testes",
          1,
          bi("Testicular pain or swelling", "Hodenschmerz oder -schwellung"),
          bi(
            "Useful: torsion can present with lower abdominal pain.",
            "Hilfreich: Eine Torsion kann sich mit Unterbauchschmerz zeigen.",
          ),
        ),
        opt(
          "anorexia",
          1,
          bi("Loss of appetite", "Appetitlosigkeit"),
          bi("Useful: common in appendicitis.", "Hilfreich: häufig bei Appendizitis."),
        ),
        opt(
          "bowel",
          1,
          bi(
            "Bowel habit, diarrhoea, blood in the stool",
            "Stuhlgewohnheiten, Durchfall, Blut im Stuhl",
          ),
          bi(
            "Useful: points to other causes such as inflammatory bowel disease.",
            "Hilfreich: weist auf andere Ursachen wie CED hin.",
          ),
        ),
        opt(
          "urinary",
          1,
          bi("Urinary symptoms", "Miktionsbeschwerden"),
          bi(
            "Useful: think of urinary tract infection or a stone.",
            "Hilfreich: an Harnwegsinfekt oder Stein denken.",
          ),
        ),
        opt(
          "dentist",
          0,
          bi("Last dental check", "Letzte Zahnkontrolle"),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "app-exam",
      teaching: bi(
        "In men, always ask about and examine the testes with lower abdominal pain.",
        "Bei Männern mit Unterbauchschmerz immer nach den Hoden fragen und sie untersuchen.",
      ),
    },
    {
      id: "app-exam",
      stage: "examination",
      prompt: bi(
        "Which three examination findings matter most?",
        "Welche drei Untersuchungsbefunde sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "mcburney",
          2,
          bi("Tenderness at McBurney's point", "Druckschmerz am McBurney-Punkt"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "peritonism",
          2,
          bi(
            "Guarding, rebound or percussion tenderness",
            "Abwehrspannung, Loslass- oder Klopfschmerz",
          ),
          bi("Yes: signs of local peritonitis.", "Ja: Zeichen einer lokalen Peritonitis."),
        ),
        opt(
          "signs",
          1,
          bi("Rovsing's and psoas signs", "Rovsing- und Psoaszeichen"),
          bi(
            "Supportive, though not reliable on their own.",
            "Unterstützend, allein aber nicht zuverlässig.",
          ),
        ),
        opt(
          "genitals",
          1,
          bi("Examine the external genitalia", "Äußeres Genitale untersuchen"),
          bi("Yes: rule out torsion.", "Ja: Torsion ausschließen."),
        ),
        opt(
          "romberg",
          0,
          bi("Romberg test", "Romberg-Versuch"),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "app-tests",
      teaching: bi(
        "No single sign is decisive; the whole picture and its change over time count.",
        "Kein einzelnes Zeichen ist entscheidend; es zählt das Gesamtbild und sein Verlauf.",
      ),
    },
    {
      id: "app-tests",
      stage: "investigations",
      prompt: bi("Choose up to three investigations.", "Wähle bis zu drei Untersuchungen."),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt("fbc-crp", 2, bi("Blood count and CRP", "Blutbild und CRP"), bi("Yes.", "Ja.")),
        opt(
          "urine",
          1,
          bi("Urine dipstick", "Urinstix"),
          bi(
            "Useful, though an inflamed appendix can cause a few white cells in the urine.",
            "Hilfreich, wobei eine entzündete Appendix einzelne Leukozyten im Urin verursachen kann.",
          ),
        ),
        opt(
          "ultrasound",
          1,
          bi(
            "Abdominal ultrasound, with CT if it stays unclear",
            "Abdomen-Sonografie, bei Unklarheit CT",
          ),
          bi(
            "Yes: imaging policy varies between hospitals.",
            "Ja: Das Vorgehen bei der Bildgebung variiert zwischen Kliniken.",
          ),
        ),
        opt(
          "lipase",
          1,
          bi("Lipase to exclude pancreatitis", "Lipase zum Ausschluss einer Pankreatitis"),
          bi("Reasonable.", "Sinnvoll."),
        ),
        opt(
          "axr",
          0,
          bi("Abdominal X-ray", "Abdomen-Röntgen"),
          bi("Not useful for appendicitis.", "Bei Appendizitis nicht hilfreich."),
        ),
      ],
      next: "app-ddx",
      teaching: bi(
        "Clinical scores such as the Alvarado score help sort risk; check how your department uses them [VERIFY].",
        "Klinische Scores wie der Alvarado-Score helfen bei der Risikoeinschätzung; prüfen, wie die Abteilung sie nutzt [VERIFY].",
      ),
    },
    {
      id: "app-ddx",
      stage: "differential",
      prompt: bi(
        "Which three belong on your differential?",
        "Welche drei gehören in deine Differenzialdiagnose?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "appendicitis",
          2,
          bi("Acute appendicitis", "Akute Appendizitis"),
          bi("The leading diagnosis.", "Die führende Diagnose."),
        ),
        opt(
          "adenitis",
          1,
          bi("Mesenteric adenitis", "Lymphadenitis mesenterialis"),
          bi("Reasonable.", "Sinnvoll."),
        ),
        opt(
          "ileitis",
          1,
          bi("Terminal ileitis (Crohn's disease)", "Ileitis terminalis (Morbus Crohn)"),
          bi("Reasonable.", "Sinnvoll."),
        ),
        opt(
          "torsion",
          1,
          bi("Testicular torsion", "Hodentorsion"),
          bi("Reasonable: must not be missed.", "Sinnvoll: darf nicht übersehen werden."),
        ),
        opt(
          "colic",
          1,
          bi("Right ureteric colic", "Rechtsseitige Harnleiterkolik"),
          bi("Reasonable.", "Sinnvoll."),
        ),
        opt(
          "gastritis",
          0,
          bi("Gastritis", "Gastritis"),
          bi("Does not fit the site.", "Passt nicht zur Lokalisation."),
        ),
      ],
      next: "app-dx",
      teaching: bi(
        "In women, also think of ectopic pregnancy and ovarian causes, and always do a pregnancy test.",
        "Bei Frauen zusätzlich an Extrauteringravidität und ovarielle Ursachen denken und immer einen Schwangerschaftstest machen.",
      ),
    },
    {
      id: "app-dx",
      stage: "diagnosis",
      info: bi(
        "White cells and CRP are raised, the urine dipstick is clear and ultrasound shows a non-compressible, thickened appendix with surrounding fluid.",
        "Leukozyten und CRP sind erhöht, der Urinstix ist unauffällig, die Sonografie zeigt eine nicht komprimierbare, verdickte Appendix mit umgebender Flüssigkeit.",
      ),
      prompt: bi("What is the diagnosis?", "Wie lautet die Diagnose?"),
      select: "single",
      options: [
        opt(
          "appendicitis",
          3,
          bi("Acute appendicitis", "Akute Appendizitis"),
          bi("Correct.", "Richtig."),
        ),
        opt(
          "adenitis",
          0,
          bi("Mesenteric adenitis", "Lymphadenitis mesenterialis"),
          bi(
            "No: the ultrasound shows the appendix itself is inflamed.",
            "Nein: Die Sonografie zeigt die entzündete Appendix selbst.",
          ),
        ),
        opt(
          "ileitis",
          0,
          bi("Terminal ileitis", "Ileitis terminalis"),
          bi(
            "No: the findings are in the appendix, not the ileum.",
            "Nein: Die Befunde liegen an der Appendix, nicht am Ileum.",
          ),
        ),
      ],
      next: "app-treat",
      teaching: bi(
        "Imaging confirms what the clinical picture suggested.",
        "Die Bildgebung bestätigt, was das klinische Bild nahelegte.",
      ),
    },
    {
      id: "app-treat",
      stage: "management",
      prompt: bi("What is the plan?", "Wie ist das Vorgehen?"),
      select: "single",
      options: [
        opt(
          "surgery",
          3,
          bi(
            "Laparoscopic appendicectomy, with IV antibiotics before surgery per local protocol",
            "Laparoskopische Appendektomie mit präoperativen IV-Antibiotika nach lokalem Protokoll",
          ),
          bi(
            "Correct. Some centres offer antibiotics alone for selected uncomplicated cases; know your local policy [VERIFY].",
            "Richtig. Manche Zentren bieten ausgewählten unkomplizierten Fällen eine alleinige Antibiotikatherapie an; lokales Vorgehen kennen [VERIFY].",
          ),
        ),
        opt(
          "discharge",
          -2,
          bi(
            "Discharge with oral antibiotics and no follow-up",
            "Entlassung mit oralen Antibiotika ohne Nachkontrolle",
          ),
          bi(
            "Harmful: no plan for failure or perforation.",
            "Schädlich: kein Plan für Versagen oder Perforation.",
          ),
          { harmful: true, next: "app-perforation" },
        ),
        opt(
          "wait",
          -1,
          bi(
            "Keep him nil by mouth for two days without antibiotics or review",
            "Zwei Tage nüchtern ohne Antibiotika oder Kontrolle",
          ),
          bi(
            "No: untreated appendicitis can perforate.",
            "Nein: Eine unbehandelte Appendizitis kann perforieren.",
          ),
          { harmful: true },
        ),
      ],
      next: "app-after",
      teaching: bi(
        "Appendicectomy remains the standard treatment for acute appendicitis.",
        "Die Appendektomie bleibt die Standardtherapie der akuten Appendizitis.",
      ),
    },
    {
      id: "app-perforation",
      stage: "management",
      info: bi(
        "He returns 36 hours later with pain across the whole abdomen, a rigid abdomen, T 39.2 °C, HR 124/min and BP 96/58 mmHg.",
        "Er kommt 36 Stunden später mit Schmerzen im ganzen Bauch, brettharten Bauchdecken, T 39,2 °C, HF 124/min und RR 96/58 mmHg wieder.",
      ),
      prompt: bi("What now?", "Was jetzt?"),
      select: "single",
      options: [
        opt(
          "resus-surgery",
          3,
          bi(
            "Resuscitate with IV fluids, give IV broad-spectrum antibiotics and arrange urgent surgery",
            "Volumentherapie, IV-Breitbandantibiotika und dringende Operation",
          ),
          bi(
            "Correct: this is generalised peritonitis, likely from perforation.",
            "Richtig: generalisierte Peritonitis, wahrscheinlich nach Perforation.",
          ),
        ),
        opt(
          "more-oral",
          -2,
          bi("Another course of oral antibiotics", "Eine weitere orale Antibiotikatherapie"),
          bi(
            "Harmful: he is septic with peritonitis.",
            "Schädlich: Er ist septisch mit Peritonitis.",
          ),
          { harmful: true },
        ),
        opt(
          "ct-tomorrow",
          -1,
          bi("Book a CT for tomorrow", "CT für morgen planen"),
          bi(
            "No: resuscitation and source control cannot wait.",
            "Nein: Stabilisierung und Fokussanierung können nicht warten.",
          ),
          { harmful: true },
        ),
      ],
      next: "app-after",
      teaching: bi(
        "Peritonitis with sepsis needs resuscitation, antibiotics and source control together.",
        "Peritonitis mit Sepsis braucht gleichzeitig Stabilisierung, Antibiotika und Fokussanierung.",
      ),
    },
    {
      id: "app-after",
      stage: "management",
      prompt: bi(
        "Pick three parts of his care after surgery.",
        "Wähle drei Bestandteile der postoperativen Versorgung.",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "vte",
          2,
          bi(
            "Venous thromboembolism risk assessment and prophylaxis as indicated",
            "VTE-Risikoeinschätzung und Prophylaxe nach Indikation",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "histology",
          2,
          bi("Check the histology of the appendix", "Histologie der Appendix nachverfolgen"),
          bi(
            "Yes: occasionally it shows an unexpected tumour.",
            "Ja: Gelegentlich zeigt sie einen unerwarteten Tumor.",
          ),
        ),
        opt(
          "advice",
          2,
          bi(
            "Wound care advice and when to come back",
            "Wundpflegehinweise und Wiedervorstellungsgründe",
          ),
          bi(
            "Yes: intra-abdominal abscess is a known complication.",
            "Ja: Ein intraabdomineller Abszess ist eine bekannte Komplikation.",
          ),
        ),
        opt(
          "mobilise",
          1,
          bi("Early mobilisation and analgesia", "Frühmobilisation und Analgesie"),
          bi("Good.", "Gut."),
        ),
        opt(
          "colonoscopy",
          -1,
          bi(
            "Routine colonoscopy for every young patient",
            "Routinemäßige Koloskopie bei allen jungen Patienten",
          ),
          bi("No: not indicated routinely.", "Nein: routinemäßig nicht indiziert."),
          { harmful: true },
        ),
      ],
      next: null,
      teaching: bi(
        "Follow-up closes the loop: histology, complications and safety-netting.",
        "Die Nachsorge schließt den Kreis: Histologie, Komplikationen und Sicherheitshinweise.",
      ),
    },
  ],
  finalDiagnosis: bi("Acute appendicitis", "Akute Appendizitis"),
  keyPoints: [
    bi(
      "Migrating pain, anorexia and right iliac fossa tenderness: think appendicitis.",
      "Wandernder Schmerz, Appetitlosigkeit und Druckschmerz rechts unten: an Appendizitis denken.",
    ),
    bi(
      "Give analgesia; it does not hide the diagnosis.",
      "Analgesie geben; sie verschleiert die Diagnose nicht.",
    ),
    bi(
      "Examine the testes in men and test for pregnancy in women.",
      "Bei Männern die Hoden untersuchen, bei Frauen einen Schwangerschaftstest machen.",
    ),
  ],
  review: "unverified",
};

const ida: SimCase = {
  id: "sim-iron-deficiency-older-man",
  specialty: "haematology",
  title: bi("Tired and breathless on exertion", "Müdigkeit und Belastungsdyspnoe"),
  stem: bi(
    "A 68-year-old man has felt increasingly tired for three months and gets breathless climbing stairs. He has lost about 5 kg without trying.",
    "Ein 68-jähriger Mann fühlt sich seit drei Monaten zunehmend müde und wird beim Treppensteigen kurzatmig. Er hat ungewollt etwa 5 kg abgenommen.",
  ),
  vitals: bi(
    "HR 96/min, BP 132/76 mmHg, RR 18/min, SpO₂ 97 % on air, T 36.7 °C",
    "HF 96/min, RR 132/76 mmHg, AF 18/min, SpO₂ 97 % unter Raumluft, T 36,7 °C",
  ),
  start: "ida-first",
  steps: [
    {
      id: "ida-first",
      stage: "presenting",
      prompt: bi(
        "How do you approach this first visit?",
        "Wie gehst du bei diesem ersten Termin vor?",
      ),
      select: "single",
      options: [
        opt(
          "assess",
          3,
          bi(
            "Take a full history and examination for anaemia and red flags, and arrange blood tests promptly",
            "Ausführliche Anamnese und Untersuchung auf Anämie und Warnzeichen, zeitnah Blutuntersuchungen",
          ),
          bi(
            "Correct: weight loss at this age is a red flag.",
            "Richtig: Gewichtsverlust in diesem Alter ist ein Warnzeichen.",
          ),
        ),
        opt(
          "empirical-iron",
          -1,
          bi(
            "Start iron tablets without tests and review in three months",
            "Ohne Diagnostik Eisentabletten beginnen, Kontrolle in drei Monaten",
          ),
          bi(
            "No: iron without finding the cause can hide a bleeding cancer.",
            "Nein: Eisen ohne Ursachensuche kann eine blutende Krebserkrankung verschleiern.",
          ),
          { harmful: true, next: "ida-return" },
        ),
        opt(
          "tonic",
          -2,
          bi(
            "Suggest a vitamin supplement and review in six months",
            "Vitaminpräparat empfehlen, Kontrolle in sechs Monaten",
          ),
          bi(
            "Unsafe: unexplained weight loss needs investigation now.",
            "Gefährlich: ungeklärter Gewichtsverlust muss jetzt abgeklärt werden.",
          ),
          { harmful: true },
        ),
        opt(
          "sleep",
          0,
          bi("Refer to a sleep clinic", "Überweisung ins Schlaflabor"),
          bi(
            "Not first: tiredness with weight loss needs a medical cause ruled out.",
            "Nicht zuerst: Müdigkeit mit Gewichtsverlust erfordert den Ausschluss einer organischen Ursache.",
          ),
        ),
      ],
      next: "ida-history",
      teaching: bi(
        "Tiredness is non-specific; weight loss and age turn it into a red-flag presentation.",
        "Müdigkeit ist unspezifisch; Gewichtsverlust und Alter machen daraus eine Warnzeichen-Konstellation.",
      ),
    },
    {
      id: "ida-return",
      stage: "presenting",
      info: bi(
        "He returns three months later. His haemoglobin has barely risen and he has noticed dark red blood mixed with his stool.",
        "Er kommt drei Monate später wieder. Sein Hämoglobin ist kaum gestiegen, und er hat dunkelrotes Blut im Stuhl bemerkt.",
      ),
      prompt: bi("What now?", "Was jetzt?"),
      select: "single",
      options: [
        opt(
          "urgent-referral",
          3,
          bi(
            "Urgent referral for suspected colorectal cancer",
            "Dringende Überweisung bei Verdacht auf kolorektales Karzinom",
          ),
          bi(
            "Correct, and three months later than it could have been.",
            "Richtig, und drei Monate später als möglich.",
          ),
        ),
        opt(
          "more-iron",
          -2,
          bi("Increase the iron dose", "Eisendosis erhöhen"),
          bi(
            "Harmful: the bleeding source is still uninvestigated.",
            "Schädlich: Die Blutungsquelle ist weiter ungeklärt.",
          ),
          { harmful: true },
        ),
        opt(
          "dietitian",
          -1,
          bi("Refer to a dietitian", "Überweisung an eine Ernährungsberatung"),
          bi(
            "No: diet does not explain blood in the stool.",
            "Nein: Ernährung erklärt kein Blut im Stuhl.",
          ),
          { harmful: true },
        ),
      ],
      next: "ida-history",
      teaching: bi(
        "Iron deficiency in an older adult is gastrointestinal blood loss until proven otherwise.",
        "Eisenmangel beim älteren Menschen ist gastrointestinaler Blutverlust, bis das Gegenteil bewiesen ist.",
      ),
    },
    {
      id: "ida-history",
      stage: "history",
      prompt: bi(
        "Which three history points matter most?",
        "Welche drei anamnestischen Punkte sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "bowel",
          2,
          bi(
            "Change in bowel habit, rectal bleeding or black stools",
            "Veränderte Stuhlgewohnheiten, rektale Blutung oder Teerstuhl",
          ),
          bi("Essential.", "Wesentlich."),
        ),
        opt(
          "drugs",
          2,
          bi(
            "NSAIDs, anticoagulants or antiplatelet drugs",
            "NSAR, Antikoagulanzien oder Thrombozytenaggregationshemmer",
          ),
          bi(
            "Essential: these raise the risk of GI bleeding.",
            "Wesentlich: Sie erhöhen das Risiko gastrointestinaler Blutungen.",
          ),
        ),
        opt(
          "family",
          1,
          bi("Family history of bowel cancer", "Familienanamnese für Darmkrebs"),
          bi("Useful.", "Hilfreich."),
        ),
        opt(
          "diet",
          1,
          bi("Diet, including meat intake", "Ernährung, einschließlich Fleischkonsum"),
          bi(
            "Useful, but rarely the whole answer at his age.",
            "Hilfreich, in seinem Alter aber selten die ganze Erklärung.",
          ),
        ),
        opt(
          "sport",
          0,
          bi(
            "Which sports he played as a young man",
            "Welche Sportarten er in jungen Jahren betrieb",
          ),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "ida-exam",
      teaching: bi(
        "Right-sided colon cancers often bleed slowly and present with anaemia rather than visible blood.",
        "Rechtsseitige Kolonkarzinome bluten oft langsam und zeigen sich eher als Anämie denn als sichtbares Blut.",
      ),
    },
    {
      id: "ida-exam",
      stage: "examination",
      prompt: bi(
        "Which three examination findings matter most?",
        "Welche drei Untersuchungsbefunde sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "abdomen",
          2,
          bi("Abdominal examination for a mass", "Abdominelle Untersuchung auf eine Raumforderung"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "dre",
          2,
          bi("Digital rectal examination", "Digital-rektale Untersuchung"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "pallor",
          1,
          bi("Pallor, angular cheilitis, koilonychia", "Blässe, Mundwinkelrhagaden, Koilonychie"),
          bi("Supportive signs of iron deficiency.", "Unterstützende Zeichen eines Eisenmangels."),
        ),
        opt(
          "nodes",
          1,
          bi("Lymph nodes and liver edge", "Lymphknoten und Leberrand"),
          bi("Useful: signs of spread.", "Hilfreich: Zeichen einer Ausbreitung."),
        ),
        opt(
          "romberg",
          0,
          bi("Romberg test", "Romberg-Versuch"),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "ida-tests",
      teaching: bi(
        "A normal examination does not rule out a colorectal cancer.",
        "Eine unauffällige Untersuchung schließt ein kolorektales Karzinom nicht aus.",
      ),
    },
    {
      id: "ida-tests",
      stage: "investigations",
      prompt: bi("Choose up to four investigations.", "Wähle bis zu vier Untersuchungen."),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "fbc",
          2,
          bi("Full blood count with red cell indices", "Blutbild mit Erythrozytenindizes"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "ferritin",
          2,
          bi("Ferritin and iron studies", "Ferritin und Eisenstatus"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "endoscopy",
          2,
          bi("Upper GI endoscopy and colonoscopy", "Ösophagogastroduodenoskopie und Koloskopie"),
          bi(
            "Yes: both ends are usually looked at in iron deficiency at his age; check your referral pathway [VERIFY].",
            "Ja: Bei Eisenmangel in seinem Alter werden meist beide Seiten untersucht; Überweisungsweg prüfen [VERIFY].",
          ),
        ),
        opt(
          "coeliac",
          1,
          bi("Coeliac serology", "Zöliakie-Serologie"),
          bi(
            "Useful: coeliac disease causes iron deficiency at any age.",
            "Hilfreich: Zöliakie verursacht in jedem Alter Eisenmangel.",
          ),
        ),
        opt(
          "renal-liver",
          1,
          bi("Renal and liver function", "Nieren- und Leberwerte"),
          bi("Useful baseline.", "Sinnvoller Ausgangswert."),
        ),
        opt(
          "marrow",
          -1,
          bi("Bone marrow biopsy", "Knochenmarkbiopsie"),
          bi(
            "No: not needed for a simple iron deficiency.",
            "Nein: bei einfachem Eisenmangel nicht nötig.",
          ),
          { harmful: true },
        ),
      ],
      next: "ida-ddx",
      teaching: bi(
        "Low ferritin confirms iron deficiency; the next question is always where the iron went.",
        "Ein niedriges Ferritin bestätigt den Eisenmangel; die nächste Frage ist immer, wohin das Eisen verloren ging.",
      ),
    },
    {
      id: "ida-ddx",
      stage: "differential",
      info: bi(
        "Haemoglobin 92 g/L, MCV 71 fL, ferritin 8 µg/L, platelets slightly raised.",
        "Hämoglobin 9,2 g/dl, MCV 71 fl, Ferritin 8 µg/l, Thrombozyten leicht erhöht.",
      ),
      prompt: bi(
        "Which three causes are most likely?",
        "Welche drei Ursachen sind am wahrscheinlichsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt("colorectal", 2, bi("Colorectal cancer", "Kolorektales Karzinom"), bi("Yes.", "Ja.")),
        opt(
          "upper-gi",
          2,
          bi(
            "Upper GI source: peptic ulcer or gastric cancer",
            "Obere GI-Quelle: Ulkus oder Magenkarzinom",
          ),
          bi("Yes.", "Ja."),
        ),
        opt("coeliac", 1, bi("Coeliac disease", "Zöliakie"), bi("Reasonable.", "Sinnvoll.")),
        opt(
          "thalassaemia",
          0,
          bi("Thalassaemia trait", "Thalassaemia minor"),
          bi(
            "No: a low ferritin shows true iron deficiency.",
            "Nein: Ein niedriges Ferritin zeigt echten Eisenmangel.",
          ),
        ),
        opt(
          "chronic",
          0,
          bi("Anaemia of chronic disease", "Anämie der chronischen Erkrankung"),
          bi(
            "No: ferritin is usually normal or high in that.",
            "Nein: Dabei ist das Ferritin meist normal oder hoch.",
          ),
        ),
      ],
      next: "ida-dx",
      teaching: bi(
        "Microcytosis with low ferritin means iron deficiency; ferritin can be falsely normal in inflammation.",
        "Mikrozytose mit niedrigem Ferritin bedeutet Eisenmangel; bei Entzündung kann das Ferritin falsch normal sein.",
      ),
    },
    {
      id: "ida-dx",
      stage: "diagnosis",
      info: bi(
        "Upper GI endoscopy is normal. Colonoscopy shows an ulcerating tumour in the caecum; biopsy shows adenocarcinoma.",
        "Die ÖGD ist unauffällig. Die Koloskopie zeigt einen ulzerierenden Tumor im Zäkum; Histologie: Adenokarzinom.",
      ),
      prompt: bi("What is the diagnosis?", "Wie lautet die Diagnose?"),
      select: "single",
      options: [
        opt(
          "caecal",
          3,
          bi(
            "Iron deficiency anaemia from a caecal adenocarcinoma",
            "Eisenmangelanämie bei Adenokarzinom des Zäkums",
          ),
          bi("Correct.", "Richtig."),
        ),
        opt(
          "dietary",
          0,
          bi("Dietary iron deficiency", "Alimentärer Eisenmangel"),
          bi(
            "No: the colonoscopy found the cause.",
            "Nein: Die Koloskopie hat die Ursache gefunden.",
          ),
        ),
        opt(
          "chronic",
          0,
          bi("Anaemia of chronic disease", "Anämie der chronischen Erkrankung"),
          bi(
            "No: the ferritin shows true iron deficiency.",
            "Nein: Das Ferritin zeigt echten Eisenmangel.",
          ),
        ),
      ],
      next: "ida-treat",
      teaching: bi(
        "Name both the anaemia and its cause in the diagnosis.",
        "In der Diagnose sowohl die Anämie als auch ihre Ursache nennen.",
      ),
    },
    {
      id: "ida-treat",
      stage: "management",
      prompt: bi("Pick four parts of his management.", "Wähle vier Bestandteile der Behandlung."),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "mdt",
          2,
          bi(
            "Refer to the colorectal multidisciplinary team for staging",
            "Vorstellung im kolorektalen Tumorboard zum Staging",
          ),
          bi("Yes: staging decides the treatment.", "Ja: Das Staging bestimmt die Therapie."),
        ),
        opt(
          "iron",
          2,
          bi(
            "Replace iron, orally or IV, to correct the anaemia",
            "Eisen oral oder IV substituieren",
          ),
          bi(
            "Yes: correcting anaemia before surgery is good practice.",
            "Ja: Die Anämie vor der Operation zu korrigieren ist gute Praxis.",
          ),
        ),
        opt(
          "surgery",
          2,
          bi(
            "Surgical resection if the MDT recommends it",
            "Chirurgische Resektion auf Empfehlung des Tumorboards",
          ),
          bi(
            "Yes: often a right hemicolectomy for a caecal cancer.",
            "Ja: beim Zäkumkarzinom oft eine Hemikolektomie rechts.",
          ),
        ),
        opt(
          "support",
          2,
          bi(
            "Break the news well and involve a cancer nurse specialist",
            "Die Diagnose einfühlsam überbringen und eine onkologische Fachpflegekraft einbinden",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "chemo-now",
          -1,
          bi("Start chemotherapy before staging", "Chemotherapie vor dem Staging beginnen"),
          bi(
            "No: treatment follows staging and the MDT plan.",
            "Nein: Die Therapie folgt dem Staging und dem Tumorboard-Beschluss.",
          ),
          { harmful: true },
        ),
        opt(
          "transfuse",
          -1,
          bi(
            "Transfuse to a normal haemoglobin routinely",
            "Routinemäßig bis zum normalen Hämoglobin transfundieren",
          ),
          bi(
            "No: transfusion is for symptomatic or severe anaemia; check the thresholds you are taught [VERIFY].",
            "Nein: Transfusion bei symptomatischer oder schwerer Anämie; die gelehrten Grenzwerte prüfen [VERIFY].",
          ),
          { harmful: true },
        ),
      ],
      next: null,
      teaching: bi(
        "Treat the anaemia and the cause, and support the patient through the diagnosis.",
        "Anämie und Ursache behandeln und den Patienten durch die Diagnose begleiten.",
      ),
    },
  ],
  finalDiagnosis: bi(
    "Iron deficiency anaemia from a caecal adenocarcinoma",
    "Eisenmangelanämie bei Adenokarzinom des Zäkums",
  ),
  keyPoints: [
    bi(
      "Iron deficiency in an older adult needs the cause found, usually with endoscopy.",
      "Eisenmangel beim älteren Menschen erfordert Ursachensuche, meist endoskopisch.",
    ),
    bi(
      "Never let iron tablets replace investigation.",
      "Eisentabletten nie als Ersatz für Diagnostik.",
    ),
    bi(
      "Right colon cancers often present with anaemia alone.",
      "Rechtsseitige Kolonkarzinome zeigen sich oft nur durch eine Anämie.",
    ),
  ],
  review: "unverified",
};

const paracetamol: SimCase = {
  id: "sim-paracetamol-overdose",
  specialty: "toxicology",
  title: bi("Overdose of tablets after an argument", "Tablettenüberdosis nach einem Streit"),
  stem: bi(
    "A 22-year-old woman says she took a large number of paracetamol tablets about six hours ago after an argument. She feels a little nauseated but otherwise well.",
    "Eine 22-jährige Frau gibt an, vor etwa sechs Stunden nach einem Streit eine große Zahl Paracetamol-Tabletten eingenommen zu haben. Ihr ist etwas übel, sonst fühlt sie sich gut.",
  ),
  vitals: bi(
    "HR 96/min, BP 118/72 mmHg, RR 16/min, SpO₂ 99 % on air, T 36.8 °C, GCS 15",
    "HF 96/min, RR 118/72 mmHg, AF 16/min, SpO₂ 99 % unter Raumluft, T 36,8 °C, GCS 15",
  ),
  start: "pod-first",
  steps: [
    {
      id: "pod-first",
      stage: "presenting",
      prompt: bi("What do you do first?", "Was tust du zuerst?"),
      select: "single",
      options: [
        opt(
          "serious",
          3,
          bi(
            "ABCDE, treat it as a potentially serious overdose, keep her safe and observed, and start the overdose pathway",
            "ABCDE, als potenziell schwere Vergiftung behandeln, für Sicherheit und Beobachtung sorgen und den Vergiftungspfad beginnen",
          ),
          bi("Correct.", "Richtig."),
        ),
        opt(
          "discharge",
          -2,
          bi(
            "She looks well, so reassure her and discharge her",
            "Sie wirkt gesund, also beruhigen und entlassen",
          ),
          bi(
            "Harmful: paracetamol poisoning often looks mild early on while liver damage develops.",
            "Schädlich: Eine Paracetamolvergiftung wirkt anfangs oft harmlos, während sich der Leberschaden entwickelt.",
          ),
          { harmful: true },
        ),
        opt(
          "charcoal",
          0,
          bi("Give activated charcoal", "Aktivkohle geben"),
          bi(
            "Unlikely to help this late; it is considered only soon after ingestion [VERIFY].",
            "So spät wahrscheinlich nutzlos; nur kurz nach der Einnahme zu erwägen [VERIFY].",
          ),
        ),
        opt(
          "psych-first",
          -1,
          bi(
            "Wait for the psychiatry review before any blood tests",
            "Vor jeder Blutentnahme auf das psychiatrische Konsil warten",
          ),
          bi(
            "No: medical assessment runs alongside, not after.",
            "Nein: Die medizinische Abklärung läuft parallel, nicht danach.",
          ),
          { harmful: true },
        ),
      ],
      next: "pod-history",
      teaching: bi(
        "Early paracetamol poisoning may have no symptoms; the timing and the level decide treatment.",
        "Eine frühe Paracetamolvergiftung kann symptomlos sein; Zeitpunkt und Spiegel entscheiden über die Therapie.",
      ),
    },
    {
      id: "pod-history",
      stage: "history",
      prompt: bi(
        "Which three history points matter most?",
        "Welche drei anamnestischen Punkte sind am wichtigsten?",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "timing",
          2,
          bi(
            "The exact time of ingestion, and whether it was all at once or over hours",
            "Genauer Einnahmezeitpunkt, auf einmal oder über Stunden verteilt",
          ),
          bi(
            "Essential: a staggered overdose is assessed differently.",
            "Wesentlich: Eine verteilte Einnahme wird anders bewertet.",
          ),
        ),
        opt(
          "amount",
          2,
          bi(
            "How much she took, and her body weight",
            "Wie viel sie genommen hat und ihr Körpergewicht",
          ),
          bi(
            "Essential: the dose per kilogram matters.",
            "Wesentlich: Es zählt die Dosis pro Kilogramm.",
          ),
        ),
        opt(
          "intent",
          2,
          bi("Her current intent and safety", "Ihre aktuelle Absicht und Sicherheit"),
          bi("Essential: keep her safe now.", "Wesentlich: jetzt für ihre Sicherheit sorgen."),
        ),
        opt(
          "coingest",
          1,
          bi("Other drugs or alcohol taken as well", "Weitere Medikamente oder Alkohol"),
          bi("Useful.", "Hilfreich."),
        ),
        opt(
          "food",
          0,
          bi("Her favourite foods", "Ihre Lieblingsspeisen"),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "pod-exam",
      teaching: bi(
        "Ask about intent with care and without judgement; it is part of the medical assessment.",
        "Nach der Absicht behutsam und wertfrei fragen; das gehört zur medizinischen Abklärung.",
      ),
    },
    {
      id: "pod-exam",
      stage: "examination",
      prompt: bi("Which three do you check?", "Was überprüfst du (drei)?"),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "weight",
          2,
          bi("Weigh her", "Gewicht messen"),
          bi(
            "Yes: acetylcysteine is dosed by weight.",
            "Ja: Acetylcystein wird nach Gewicht dosiert.",
          ),
        ),
        opt(
          "liver",
          1,
          bi(
            "Right upper quadrant tenderness and jaundice",
            "Druckschmerz im rechten Oberbauch und Ikterus",
          ),
          bi(
            "Useful: signs of established liver injury.",
            "Hilfreich: Zeichen eines manifesten Leberschadens.",
          ),
        ),
        opt(
          "co-ingestants",
          1,
          bi(
            "Conscious level and signs of other drugs",
            "Bewusstseinslage und Zeichen anderer Substanzen",
          ),
          bi("Useful.", "Hilfreich."),
        ),
        opt(
          "mental-state",
          1,
          bi("Mental state", "Psychischer Befund"),
          bi("Useful for the risk assessment.", "Hilfreich für die Risikoeinschätzung."),
        ),
        opt(
          "reflexes",
          0,
          bi("Ankle reflexes", "Achillessehnenreflexe"),
          bi("Not relevant.", "Nicht relevant."),
        ),
      ],
      next: "pod-tests",
      teaching: bi(
        "Examination is often normal early; that does not mean she is safe.",
        "Die Untersuchung ist anfangs oft unauffällig; das heißt nicht, dass sie sicher ist.",
      ),
    },
    {
      id: "pod-tests",
      stage: "investigations",
      prompt: bi("Choose up to four investigations.", "Wähle bis zu vier Untersuchungen."),
      select: "multiple",
      maxPicks: 4,
      options: [
        opt(
          "level",
          2,
          bi(
            "Paracetamol level, timed after ingestion",
            "Paracetamolspiegel, zeitlich passend nach Einnahme",
          ),
          bi(
            "Yes: levels taken too early cannot be interpreted; check the minimum interval [VERIFY].",
            "Ja: Zu früh gemessene Spiegel sind nicht interpretierbar; Mindestabstand prüfen [VERIFY].",
          ),
        ),
        opt("lft", 2, bi("Liver function tests (ALT)", "Leberwerte (ALT)"), bi("Yes.", "Ja.")),
        opt(
          "inr",
          1,
          bi("INR", "INR"),
          bi("Yes: a marker of liver synthetic function.", "Ja: Marker der Lebersyntheseleistung."),
        ),
        opt(
          "renal",
          1,
          bi("Creatinine and electrolytes", "Kreatinin und Elektrolyte"),
          bi("Yes.", "Ja."),
        ),
        opt(
          "salicylate",
          1,
          bi("Salicylate level", "Salicylatspiegel"),
          bi(
            "Useful: co-ingestion is common and not always admitted.",
            "Hilfreich: Mischintoxikationen sind häufig und werden nicht immer angegeben.",
          ),
        ),
        opt(
          "ct-head",
          -1,
          bi("CT head", "CT-Kopf"),
          bi(
            "No: nothing here suggests a head injury.",
            "Nein: Nichts spricht für eine Kopfverletzung.",
          ),
          { harmful: true },
        ),
      ],
      next: "pod-ddx",
      teaching: bi(
        "The timed level guides treatment after a single acute ingestion; staggered or uncertain timing usually means treating anyway.",
        "Nach einmaliger akuter Einnahme steuert der zeitgerechte Spiegel die Therapie; bei verteilter oder unklarer Einnahme wird meist ohnehin behandelt.",
      ),
    },
    {
      id: "pod-ddx",
      stage: "differential",
      prompt: bi(
        "What else must you consider? Pick three.",
        "Woran musst du noch denken? Wähle drei.",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "single",
          2,
          bi("A single acute paracetamol overdose", "Einmalige akute Paracetamolüberdosis"),
          bi("The working diagnosis.", "Die Arbeitsdiagnose."),
        ),
        opt(
          "staggered",
          1,
          bi("A staggered overdose over several hours", "Über mehrere Stunden verteilte Überdosis"),
          bi(
            "Reasonable: it changes how the level is used.",
            "Sinnvoll: verändert die Bewertung des Spiegels.",
          ),
        ),
        opt(
          "mixed",
          1,
          bi(
            "Co-ingestion of other drugs, such as salicylates or opioids",
            "Mischintoxikation, etwa mit Salicylaten oder Opioiden",
          ),
          bi("Reasonable.", "Sinnvoll."),
        ),
        opt(
          "viral",
          0,
          bi("Viral hepatitis", "Virushepatitis"),
          bi(
            "Not with normal liver tests and a clear history.",
            "Nicht bei normalen Leberwerten und klarer Anamnese.",
          ),
        ),
      ],
      next: "pod-dx",
      teaching: bi(
        "Assume another substance may be involved until the tests say otherwise.",
        "Bis zum Gegenbeweis annehmen, dass weitere Substanzen beteiligt sein könnten.",
      ),
    },
    {
      id: "pod-dx",
      stage: "diagnosis",
      info: bi(
        "The paracetamol level, taken six hours after ingestion, lies above the treatment line on the nomogram. ALT and INR are normal.",
        "Der Paracetamolspiegel sechs Stunden nach Einnahme liegt im Nomogramm über der Behandlungslinie. ALT und INR sind normal.",
      ),
      prompt: bi("What is the diagnosis?", "Wie lautet die Diagnose?"),
      select: "single",
      options: [
        opt(
          "above-line",
          3,
          bi(
            "Acute paracetamol overdose needing treatment",
            "Akute behandlungsbedürftige Paracetamolvergiftung",
          ),
          bi(
            "Correct. Check which treatment line your guideline uses [VERIFY].",
            "Richtig. Prüfen, welche Behandlungslinie die Leitlinie verwendet [VERIFY].",
          ),
        ),
        opt(
          "below-line",
          0,
          bi("Overdose below the treatment threshold", "Überdosis unter der Behandlungsschwelle"),
          bi("No: the level is above the line.", "Nein: Der Spiegel liegt über der Linie."),
        ),
        opt(
          "liver-failure",
          0,
          bi("Established acute liver failure", "Manifestes akutes Leberversagen"),
          bi("No: the liver tests are still normal.", "Nein: Die Leberwerte sind noch normal."),
        ),
      ],
      next: "pod-treat",
      teaching: bi(
        "Normal liver tests early on do not rule out later liver injury.",
        "Anfangs normale Leberwerte schließen einen späteren Leberschaden nicht aus.",
      ),
    },
    {
      id: "pod-treat",
      stage: "management",
      prompt: bi("How do you treat her?", "Wie behandelst du sie?"),
      select: "single",
      options: [
        opt(
          "nac",
          3,
          bi(
            "Start IV acetylcysteine by weight using your local regimen, and watch for reactions",
            "IV-Acetylcystein gewichtsadaptiert nach lokalem Schema beginnen und auf Reaktionen achten",
          ),
          bi(
            "Correct. Regimens differ between countries; check the one you are taught [VERIFY].",
            "Richtig. Die Schemata unterscheiden sich je nach Land; das gelehrte Schema prüfen [VERIFY].",
          ),
        ),
        opt(
          "wait-lft",
          -2,
          bi(
            "Wait until the liver tests rise before treating",
            "Mit der Behandlung warten, bis die Leberwerte steigen",
          ),
          bi(
            "Harmful: acetylcysteine works best before liver injury shows.",
            "Schädlich: Acetylcystein wirkt am besten, bevor sich ein Leberschaden zeigt.",
          ),
          { harmful: true, next: "pod-late" },
        ),
        opt(
          "oral-only",
          0,
          bi("Oral methionine on its own", "Nur orales Methionin"),
          bi(
            "Not the standard where IV acetylcysteine is available.",
            "Nicht Standard, wenn IV-Acetylcystein verfügbar ist.",
          ),
        ),
      ],
      next: "pod-after",
      teaching: bi(
        "Acetylcysteine replenishes glutathione and protects the liver best when started early.",
        "Acetylcystein füllt Glutathion auf und schützt die Leber am besten bei frühem Beginn.",
      ),
    },
    {
      id: "pod-late",
      stage: "management",
      info: bi(
        "The next day her ALT is markedly raised, INR 2.4 and her venous pH is falling.",
        "Am nächsten Tag ist ihre ALT deutlich erhöht, INR 2,4, und der venöse pH fällt.",
      ),
      prompt: bi("What now?", "Was jetzt?"),
      select: "single",
      options: [
        opt(
          "nac-liver-unit",
          3,
          bi(
            "Start acetylcysteine now and discuss her with a liver unit",
            "Jetzt Acetylcystein beginnen und Rücksprache mit einem Leberzentrum halten",
          ),
          bi(
            "Correct: it still helps late. Transplant criteria differ by centre [VERIFY].",
            "Richtig: Es hilft auch spät noch. Transplantationskriterien unterscheiden sich je nach Zentrum [VERIFY].",
          ),
        ),
        opt(
          "vitamin-k",
          -1,
          bi("Give vitamin K to correct the INR", "Vitamin K zur INR-Korrektur geben"),
          bi(
            "No: the INR is a prognostic marker; correcting it without a reason hides the trend.",
            "Nein: Der INR ist ein Prognosemarker; eine Korrektur ohne Grund verschleiert den Verlauf.",
          ),
          { harmful: true },
        ),
        opt(
          "discharge",
          -2,
          bi("Discharge with follow-up bloods", "Entlassung mit Laborkontrolle"),
          bi(
            "Harmful: she has evolving liver failure.",
            "Schädlich: Sie entwickelt ein Leberversagen.",
          ),
          { harmful: true },
        ),
      ],
      next: "pod-after",
      teaching: bi(
        "Rising INR, acidosis, renal failure or encephalopathy after paracetamol poisoning mean early contact with a liver unit.",
        "Steigender INR, Azidose, Nierenversagen oder Enzephalopathie nach Paracetamolvergiftung bedeuten frühe Rücksprache mit einem Leberzentrum.",
      ),
    },
    {
      id: "pod-after",
      stage: "management",
      prompt: bi(
        "Pick three parts of the rest of her care.",
        "Wähle drei Bestandteile der weiteren Versorgung.",
      ),
      select: "multiple",
      maxPicks: 3,
      options: [
        opt(
          "psych",
          2,
          bi(
            "A psychosocial assessment before discharge",
            "Psychosoziale Beurteilung vor der Entlassung",
          ),
          bi(
            "Yes: every self-harm presentation needs one.",
            "Ja: Jede Selbstverletzung erfordert sie.",
          ),
        ),
        opt(
          "repeat-bloods",
          2,
          bi(
            "Repeat liver tests, INR and creatinine at the end of treatment",
            "Leberwerte, INR und Kreatinin am Therapieende kontrollieren",
          ),
          bi(
            "Yes: they decide whether treatment can stop.",
            "Ja: Danach entscheidet sich, ob die Therapie enden kann.",
          ),
        ),
        opt(
          "safety-plan",
          2,
          bi(
            "A safety plan with her and her supports",
            "Einen Sicherheitsplan mit ihr und ihrem Umfeld",
          ),
          bi("Yes.", "Ja."),
        ),
        opt(
          "reaction",
          1,
          bi(
            "If a rash or wheeze appears, pause the infusion, treat it and restart",
            "Bei Ausschlag oder Giemen Infusion pausieren, behandeln und fortsetzen",
          ),
          bi(
            "Good: reactions to acetylcysteine are usually not allergic and rarely stop treatment.",
            "Gut: Reaktionen auf Acetylcystein sind meist nicht allergisch und beenden die Therapie selten.",
          ),
        ),
        opt(
          "discharge-early",
          -2,
          bi(
            "Discharge once she feels well, without repeat bloods",
            "Entlassen, sobald sie sich gut fühlt, ohne Laborkontrolle",
          ),
          bi(
            "Harmful: liver injury can still develop.",
            "Schädlich: Ein Leberschaden kann sich noch entwickeln.",
          ),
          { harmful: true },
        ),
      ],
      next: null,
      teaching: bi(
        "Medical and mental health care go together in every overdose.",
        "Medizinische und psychische Versorgung gehören bei jeder Vergiftung zusammen.",
      ),
    },
  ],
  finalDiagnosis: bi(
    "Acute paracetamol overdose above the treatment line",
    "Akute Paracetamolvergiftung über der Behandlungslinie",
  ),
  keyPoints: [
    bi(
      "Early paracetamol poisoning can look harmless.",
      "Eine frühe Paracetamolvergiftung kann harmlos wirken.",
    ),
    bi(
      "Treat by timed level, or straight away if the timing is unclear.",
      "Nach zeitgerechtem Spiegel behandeln, bei unklarem Zeitpunkt sofort.",
    ),
    bi(
      "Every overdose needs a psychosocial assessment.",
      "Jede Vergiftung braucht eine psychosoziale Beurteilung.",
    ),
  ],
  review: "unverified",
};

export const SIM_CASES: readonly SimCase[] = [
  dka,
  meningitis,
  anaphylaxis,
  appendicitis,
  ida,
  paracetamol,
];
