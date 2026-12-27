import { type Bilingual, bi } from "./bilingual";
import type { DiagnosisOption, Finding, Specialty, Vignette, WorkupOption } from "./ddx-types";

/*
 * Twelve practice vignettes, two per specialty. They were written by Claude
 * for this trainer and are not from the user's lectures (CLAUDE.md §31: the UI
 * labels them as such). Each teaching point rests on the sources listed with
 * the vignette; every figure in the teaching text carries [VERIFY]. The German
 * text is Claude's translation and has not been reviewed by a native speaker.
 */

function finding(id: string, text: Bilingual, redFlag: boolean, why: Bilingual): Finding {
  return { id, text, redFlag, why };
}

function dx(id: string, name: Bilingual, mustNotMiss = false): DiagnosisOption {
  return mustNotMiss ? { id, name, mustNotMiss } : { id, name };
}

function test(id: string, name: Bilingual, rationale: Bilingual): WorkupOption {
  return { id, name, rationale };
}

export const SPECIALTY_LABELS: Readonly<Record<Specialty, Bilingual>> = {
  cardiology: bi("Cardiology", "Kardiologie"),
  neurology: bi("Neurology", "Neurologie"),
  gastroenterology: bi("Gastroenterology", "Gastroenterologie"),
  pulmonology: bi("Pulmonology", "Pneumologie"),
  nephrology: bi("Nephrology", "Nephrologie"),
  "acute-surgery": bi("Acute surgery", "Akutchirurgie"),
};

export const SPECIALTY_ORDER: readonly Specialty[] = [
  "cardiology",
  "neurology",
  "gastroenterology",
  "pulmonology",
  "nephrology",
  "acute-surgery",
];

export const VIGNETTES: readonly Vignette[] = [
  {
    id: "cardio-rest-chest-pain",
    specialty: "cardiology",
    title: bi("Chest pain at rest", "Brustschmerz in Ruhe"),
    stem: bi(
      "A 58-year-old man who smokes and has type 2 diabetes has had central, crushing chest pain for 40 minutes. It started while he was watching television, spreads to his left arm and has not eased. He is sweaty and nauseated.",
      "Ein 58-jähriger Raucher mit Typ-2-Diabetes hat seit 40 Minuten zentrale, drückende Brustschmerzen. Sie begannen beim Fernsehen, strahlen in den linken Arm aus und lassen nicht nach. Er ist schweißig und hat Übelkeit.",
    ),
    vitals: bi(
      "HR 104/min, BP 146/88 mmHg (right) and 144/86 mmHg (left), RR 20/min, SpO₂ 96 % on air, T 36.8 °C",
      "HF 104/min, RR 146/88 mmHg (rechts) und 144/86 mmHg (links), AF 20/min, SpO₂ 96 % unter Raumluft, T 36,8 °C",
    ),
    findings: [
      finding(
        "rest-pain",
        bi("Ongoing pain that began at rest", "Anhaltender Schmerz, der in Ruhe begann"),
        true,
        bi(
          "Ischaemic pain at rest that does not settle is the pattern of an acute coronary syndrome, not stable angina.",
          "Ischämischer Ruheschmerz, der nicht nachlässt, ist das Muster eines akuten Koronarsyndroms, nicht einer stabilen Angina.",
        ),
      ),
      finding(
        "autonomic",
        bi("Sweating and nausea", "Schwitzen und Übelkeit"),
        true,
        bi(
          "Autonomic features with chest pain point to a serious cause and should speed up the assessment.",
          "Vegetative Begleitsymptome bei Brustschmerz sprechen für eine ernste Ursache und sollten die Abklärung beschleunigen.",
        ),
      ),
      finding(
        "risk-factors",
        bi("Smoker with type 2 diabetes", "Raucher mit Typ-2-Diabetes"),
        false,
        bi(
          "Risk factors raise the pre-test probability, but they are background, not an alarm sign.",
          "Risikofaktoren erhöhen die Vortestwahrscheinlichkeit, sind aber Hintergrund und kein Warnzeichen.",
        ),
      ),
      finding(
        "equal-arm-bp",
        bi("Similar blood pressure in both arms", "Ähnlicher Blutdruck an beiden Armen"),
        false,
        bi(
          "A reassuring finding: a large difference between the arms would raise concern for aortic dissection.",
          "Ein beruhigender Befund: Ein großer Seitenunterschied würde an eine Aortendissektion denken lassen.",
        ),
      ),
      finding(
        "normal-sats",
        bi("Oxygen saturation 96 % on air", "Sauerstoffsättigung 96 % unter Raumluft"),
        false,
        bi(
          "Normal oxygenation; it neither supports nor excludes the main diagnosis.",
          "Normale Oxygenierung; sie stützt die Hauptdiagnose weder noch schließt sie sie aus.",
        ),
      ),
    ],
    diagnoses: [
      dx("acs", bi("Acute coronary syndrome", "Akutes Koronarsyndrom"), true),
      dx("aortic-dissection", bi("Acute aortic dissection", "Akute Aortendissektion"), true),
      dx("pulmonary-embolism", bi("Pulmonary embolism", "Lungenembolie"), true),
      dx("pericarditis", bi("Acute pericarditis", "Akute Perikarditis")),
      dx("gord", bi("Gastro-oesophageal reflux", "Gastroösophageale Refluxkrankheit")),
      dx(
        "chest-wall",
        bi("Musculoskeletal chest wall pain", "Muskuloskelettaler Thoraxwandschmerz"),
      ),
    ],
    topThree: ["acs", "aortic-dissection", "pulmonary-embolism"],
    workup: [
      test(
        "ecg-now",
        bi("12-lead ECG straight away", "12-Kanal-EKG sofort"),
        bi(
          "The ECG should be recorded as soon as possible, within 10 minutes [VERIFY] of presentation: it separates ST-elevation myocardial infarction, which needs immediate reperfusion, from other presentations.",
          "Das EKG sollte so früh wie möglich, innerhalb von 10 Minuten [VERIFY] nach Vorstellung, geschrieben werden: Es trennt den ST-Hebungsinfarkt, der sofort reperfundiert werden muss, von anderen Bildern.",
        ),
      ),
      test(
        "troponin-only",
        bi("Troponin first, ECG once the result is back", "Erst Troponin, EKG nach dem Befund"),
        bi(
          "Troponin matters, but waiting for it delays the ECG and with it the decision on reperfusion.",
          "Troponin ist wichtig, aber das Warten darauf verzögert das EKG und damit die Entscheidung über eine Reperfusion.",
        ),
      ),
      test(
        "ct-aorta",
        bi("CT angiography of the aorta first", "Zuerst CT-Angiographie der Aorta"),
        bi(
          "Nothing here points to dissection first; the ECG is quicker and changes management at once.",
          "Hier spricht nichts vorrangig für eine Dissektion; das EKG ist schneller und ändert das Vorgehen sofort.",
        ),
      ),
      test(
        "exercise-test",
        bi("Exercise ECG", "Belastungs-EKG"),
        bi(
          "Stress testing has no place while ischaemic pain is ongoing.",
          "Ein Belastungstest hat bei anhaltendem ischämischem Schmerz keinen Platz.",
        ),
      ),
    ],
    firstLineWorkupId: "ecg-now",
    explanation: bi(
      "Pain that starts at rest, lasts and comes with sweating is an acute coronary syndrome until proven otherwise. Aortic dissection and pulmonary embolism are the other chest-pain diagnoses that must not be missed.",
      "Schmerz, der in Ruhe beginnt, anhält und mit Schwitzen einhergeht, ist bis zum Beweis des Gegenteils ein akutes Koronarsyndrom. Aortendissektion und Lungenembolie sind die anderen Brustschmerz-Diagnosen, die man nicht übersehen darf.",
    ),
    pearls: [
      bi(
        "A normal ECG recorded while the patient is pain-free does not exclude unstable angina: repeat the ECG and the troponin.",
        "Ein normales EKG im schmerzfreien Intervall schließt eine instabile Angina nicht aus: EKG und Troponin wiederholen.",
      ),
      bi(
        "High-sensitivity troponin is measured on arrival and again 1–2 hours [VERIFY] later.",
        "Hochsensitives Troponin wird bei Aufnahme und erneut nach 1–2 Stunden [VERIFY] bestimmt.",
      ),
    ],
    sourceIds: ["msd-acs"],
  },
  {
    id: "cardio-tearing-pain",
    specialty: "cardiology",
    title: bi("Tearing chest pain", "Reißender Brustschmerz"),
    stem: bi(
      "A 64-year-old man with long-standing, poorly controlled hypertension had sudden, severe 'tearing' chest pain that was worst at onset and now goes through to between his shoulder blades.",
      "Ein 64-jähriger Mann mit langjähriger, schlecht eingestellter Hypertonie hatte plötzlich starke, 'reißende' Brustschmerzen, die zu Beginn am stärksten waren und jetzt zwischen die Schulterblätter ziehen.",
    ),
    vitals: bi(
      "HR 98/min, BP 178/96 mmHg (right arm) and 142/84 mmHg (left arm), RR 22/min, SpO₂ 97 % on air. ECG: sinus rhythm, no ST elevation",
      "HF 98/min, RR 178/96 mmHg (rechter Arm) und 142/84 mmHg (linker Arm), AF 22/min, SpO₂ 97 % unter Raumluft. EKG: Sinusrhythmus, keine ST-Hebung",
    ),
    findings: [
      finding(
        "abrupt-tearing",
        bi(
          "Abrupt, tearing pain, worst at onset, radiating to the back",
          "Abrupter, reißender Schmerz, initial maximal, Ausstrahlung in den Rücken",
        ),
        true,
        bi(
          "Maximal-at-onset pain going through to the back is the classic description of aortic dissection.",
          "Initial maximaler Schmerz mit Ausstrahlung in den Rücken ist die klassische Beschreibung der Aortendissektion.",
        ),
      ),
      finding(
        "arm-bp-difference",
        bi(
          "Systolic pressure 36 mmHg higher in the right arm",
          "Systolischer Druck rechts 36 mmHg höher",
        ),
        true,
        bi(
          "A difference of more than 20 mmHg [VERIFY] between the arms is a red flag for dissection.",
          "Ein Seitenunterschied von mehr als 20 mmHg [VERIFY] ist ein Warnzeichen für eine Dissektion.",
        ),
      ),
      finding(
        "diastolic-murmur",
        bi(
          "New early diastolic murmur at the left sternal edge",
          "Neues frühdiastolisches Geräusch am linken Sternalrand",
        ),
        true,
        bi(
          "A new diastolic murmur suggests aortic regurgitation from a proximal dissection.",
          "Ein neues diastolisches Geräusch spricht für eine Aorteninsuffizienz bei proximaler Dissektion.",
        ),
      ),
      finding(
        "hypertension",
        bi("Long-standing hypertension", "Langjährige Hypertonie"),
        false,
        bi(
          "The main risk factor, but background rather than an alarm sign.",
          "Der wichtigste Risikofaktor, aber Hintergrund und kein Warnzeichen.",
        ),
      ),
      finding(
        "no-st-elevation",
        bi("ECG without ST elevation", "EKG ohne ST-Hebung"),
        false,
        bi(
          "Not reassuring: a normal or non-diagnostic ECG does not exclude dissection.",
          "Nicht beruhigend: Ein normales oder unspezifisches EKG schließt eine Dissektion nicht aus.",
        ),
      ),
    ],
    diagnoses: [
      dx("aortic-dissection", bi("Acute aortic dissection", "Akute Aortendissektion"), true),
      dx("acs", bi("Acute coronary syndrome", "Akutes Koronarsyndrom"), true),
      dx("pulmonary-embolism", bi("Pulmonary embolism", "Lungenembolie"), true),
      dx(
        "boerhaave",
        bi("Oesophageal rupture (Boerhaave syndrome)", "Ösophagusruptur (Boerhaave-Syndrom)"),
      ),
      dx("pneumothorax", bi("Spontaneous pneumothorax", "Spontanpneumothorax")),
      dx(
        "chest-wall",
        bi("Musculoskeletal chest wall pain", "Muskuloskelettaler Thoraxwandschmerz"),
      ),
    ],
    topThree: ["aortic-dissection", "acs", "pulmonary-embolism"],
    workup: [
      test(
        "ct-angiography",
        bi("CT angiography of the aorta", "CT-Angiographie der Aorta"),
        bi(
          "CT angiography is the first-line imaging test in most cases. In a haemodynamically unstable patient, transoesophageal echocardiography is preferred.",
          "Die CT-Angiographie ist in den meisten Fällen die bildgebende Methode der ersten Wahl. Bei hämodynamisch instabilen Patienten wird die transösophageale Echokardiographie bevorzugt.",
        ),
      ),
      test(
        "thrombolysis",
        bi(
          "Thrombolysis for presumed myocardial infarction",
          "Thrombolyse bei vermutetem Myokardinfarkt",
        ),
        bi(
          "Dangerous: the ECG shows no ST elevation, and lysis in a dissection can be fatal.",
          "Gefährlich: Das EKG zeigt keine ST-Hebung, und eine Lyse bei Dissektion kann tödlich sein.",
        ),
      ),
      test(
        "cxr-discharge",
        bi(
          "Chest X-ray, discharge if the mediastinum looks normal",
          "Röntgen-Thorax, Entlassung bei normalem Mediastinum",
        ),
        bi(
          "A normal chest film does not exclude dissection.",
          "Ein normales Röntgenbild schließt eine Dissektion nicht aus.",
        ),
      ),
      test(
        "exercise-test",
        bi("Exercise ECG", "Belastungs-EKG"),
        bi("Never in acute, severe chest pain.", "Niemals bei akutem, starkem Brustschmerz."),
      ),
    ],
    firstLineWorkupId: "ct-angiography",
    explanation: bi(
      "Tearing pain maximal at onset, a pulse or pressure difference between the arms and a new diastolic murmur make aortic dissection the leading diagnosis. Acute coronary syndrome and pulmonary embolism remain on the list.",
      "Reißender, initial maximaler Schmerz, ein Puls- oder Druckunterschied zwischen den Armen und ein neues diastolisches Geräusch machen die Aortendissektion zur führenden Diagnose. Akutes Koronarsyndrom und Lungenembolie bleiben auf der Liste.",
    ),
    pearls: [
      bi(
        "Classic signs such as a pulse deficit are found in fewer than 50 % [VERIFY] of confirmed dissections, so their absence does not exclude it.",
        "Klassische Zeichen wie ein Pulsdefizit finden sich bei weniger als 50 % [VERIFY] der gesicherten Dissektionen; ihr Fehlen schließt sie also nicht aus.",
      ),
      bi(
        "Transoesophageal echocardiography is the imaging of choice when the patient is haemodynamically unstable.",
        "Bei hämodynamischer Instabilität ist die transösophageale Echokardiographie die Bildgebung der Wahl.",
      ),
    ],
    sourceIds: ["statpearls-aortic-dissection"],
  },
  {
    id: "neuro-sudden-weakness",
    specialty: "neurology",
    title: bi("Sudden one-sided weakness", "Plötzliche Halbseitenschwäche"),
    stem: bi(
      "A 71-year-old woman with atrial fibrillation who is not anticoagulated was found by her husband at breakfast with a drooping right side of her face, a weak right arm and slurred speech. She was well when he last saw her 70 minutes ago.",
      "Eine 71-jährige Frau mit Vorhofflimmern ohne Antikoagulation wurde von ihrem Mann beim Frühstück mit hängendem rechten Mundwinkel, schwachem rechten Arm und verwaschener Sprache gefunden. Vor 70 Minuten hatte er sie zuletzt gesund gesehen.",
    ),
    vitals: bi(
      "HR 112/min irregular, BP 168/94 mmHg, RR 18/min, SpO₂ 96 % on air. No headache, no vomiting. Capillary glucose not yet checked",
      "HF 112/min unregelmäßig, RR 168/94 mmHg, AF 18/min, SpO₂ 96 % unter Raumluft. Keine Kopfschmerzen, kein Erbrechen. Kapillärer Blutzucker noch nicht gemessen",
    ),
    findings: [
      finding(
        "focal-deficit",
        bi(
          "Sudden facial droop, arm weakness and slurred speech",
          "Plötzliche Fazialisparese, Armschwäche und verwaschene Sprache",
        ),
        true,
        bi(
          "A sudden focal deficit is a stroke until proven otherwise.",
          "Ein plötzliches fokales Defizit ist bis zum Beweis des Gegenteils ein Schlaganfall.",
        ),
      ),
      finding(
        "last-known-well",
        bi("Last known well 70 minutes ago", "Zuletzt gesund gesehen vor 70 Minuten"),
        true,
        bi(
          "The time she was last known well decides whether reperfusion is possible; every minute counts.",
          "Der Zeitpunkt 'zuletzt gesund gesehen' entscheidet, ob eine Reperfusion möglich ist; jede Minute zählt.",
        ),
      ),
      finding(
        "irregular-pulse",
        bi(
          "Irregular pulse, known atrial fibrillation",
          "Unregelmäßiger Puls, bekanntes Vorhofflimmern",
        ),
        false,
        bi(
          "Explains a likely embolic cause, but does not change the first step.",
          "Erklärt eine wahrscheinlich embolische Ursache, ändert aber den ersten Schritt nicht.",
        ),
      ),
      finding(
        "raised-bp",
        bi("Blood pressure 168/94 mmHg", "Blutdruck 168/94 mmHg"),
        false,
        bi(
          "Common in acute stroke and not an alarm sign by itself.",
          "Beim akuten Schlaganfall häufig und für sich allein kein Warnzeichen.",
        ),
      ),
      finding(
        "no-headache",
        bi("No headache or vomiting", "Keine Kopfschmerzen, kein Erbrechen"),
        false,
        bi(
          "Makes haemorrhage less likely, but only imaging can exclude it.",
          "Macht eine Blutung weniger wahrscheinlich, ausschließen kann sie aber nur die Bildgebung.",
        ),
      ),
    ],
    diagnoses: [
      dx(
        "ischaemic-stroke",
        bi("Acute ischaemic stroke", "Akuter ischämischer Schlaganfall"),
        true,
      ),
      dx(
        "intracerebral-haemorrhage",
        bi("Intracerebral haemorrhage", "Intrazerebrale Blutung"),
        true,
      ),
      dx("hypoglycaemia", bi("Hypoglycaemia (stroke mimic)", "Hypoglykämie (Stroke Mimic)"), true),
      dx("todd-paresis", bi("Post-ictal (Todd) paresis", "Postiktale Parese (Todd-Parese)")),
      dx("bell-palsy", bi("Bell palsy", "Idiopathische Fazialisparese")),
      dx("migraine-aura", bi("Migraine with aura", "Migräne mit Aura")),
    ],
    topThree: ["ischaemic-stroke", "intracerebral-haemorrhage", "hypoglycaemia"],
    workup: [
      test(
        "glucose-then-ct",
        bi(
          "Capillary glucose, then non-contrast CT head immediately",
          "Kapillärer Blutzucker, dann sofort natives CT des Schädels",
        ),
        bi(
          "Hypoglycaemia must be excluded as the cause, and a non-enhanced CT done immediately to exclude haemorrhage before thrombolysis.",
          "Eine Hypoglykämie muss als Ursache ausgeschlossen und sofort ein natives CT gemacht werden, um vor einer Lyse eine Blutung auszuschließen.",
        ),
      ),
      test(
        "aspirin-first",
        bi("Aspirin before imaging", "Aspirin vor der Bildgebung"),
        bi("Haemorrhage has not been excluded yet.", "Eine Blutung ist noch nicht ausgeschlossen."),
      ),
      test(
        "mri-routine",
        bi("MRI brain on the next routine list", "MRT des Schädels im nächsten Routineprogramm"),
        bi(
          "Too slow: the treatment window closes while she waits.",
          "Zu langsam: Das Behandlungsfenster schließt sich, während sie wartet.",
        ),
      ),
      test(
        "lumbar-puncture",
        bi("Lumbar puncture", "Lumbalpunktion"),
        bi(
          "Does not answer the question and delays imaging.",
          "Beantwortet die Frage nicht und verzögert die Bildgebung.",
        ),
      ),
    ],
    firstLineWorkupId: "glucose-then-ct",
    explanation: bi(
      "A sudden focal deficit in a patient with untreated atrial fibrillation is most likely an embolic ischaemic stroke. Haemorrhage looks the same at the bedside, and hypoglycaemia is the mimic you must exclude first.",
      "Ein plötzliches fokales Defizit bei unbehandeltem Vorhofflimmern ist am ehesten ein embolischer ischämischer Schlaganfall. Eine Blutung sieht am Bett gleich aus, und die Hypoglykämie ist der Mimic, den man zuerst ausschließen muss.",
    ),
    pearls: [
      bi(
        "Alteplase is started as soon as possible within 4.5 hours [VERIFY] of symptom onset.",
        "Alteplase wird so früh wie möglich innerhalb von 4,5 Stunden [VERIFY] nach Symptombeginn gegeben.",
      ),
      bi(
        "Thrombectomy for a proximal anterior circulation occlusion: within 6 hours [VERIFY], and between 6 and 24 hours [VERIFY] when imaging shows salvageable brain.",
        "Thrombektomie bei proximalem Verschluss im vorderen Stromgebiet: innerhalb von 6 Stunden [VERIFY], zwischen 6 und 24 Stunden [VERIFY], wenn die Bildgebung rettbares Hirngewebe zeigt.",
      ),
    ],
    sourceIds: ["nice-ng128"],
  },
  {
    id: "neuro-thunderclap",
    specialty: "neurology",
    title: bi("The worst headache of her life", "Der schlimmste Kopfschmerz ihres Lebens"),
    stem: bi(
      "A 46-year-old woman had a sudden, severe headache while lifting a heavy box. It reached full intensity within a minute. She has vomited twice and light hurts her eyes. She has migraines, but says this is completely different. She arrives 3 hours after onset.",
      "Eine 46-jährige Frau bekam beim Heben einer schweren Kiste plötzlich starke Kopfschmerzen, die innerhalb einer Minute ihr Maximum erreichten. Sie hat zweimal erbrochen und ist lichtempfindlich. Sie hat Migräne, sagt aber, dies sei völlig anders. Sie kommt 3 Stunden nach Beginn.",
    ),
    vitals: bi(
      "HR 88/min, BP 158/92 mmHg, T 36.9 °C, GCS 15. Pain and resistance on neck flexion",
      "HF 88/min, RR 158/92 mmHg, T 36,9 °C, GCS 15. Schmerz und Widerstand bei Nackenbeugung",
    ),
    findings: [
      finding(
        "thunderclap",
        bi(
          "Sudden onset, peak intensity within a minute",
          "Plötzlicher Beginn, Maximum innerhalb einer Minute",
        ),
        true,
        bi(
          "A thunderclap headache is the key red flag for subarachnoid haemorrhage.",
          "Ein Donnerschlagkopfschmerz ist das zentrale Warnzeichen für eine Subarachnoidalblutung.",
        ),
      ),
      finding(
        "neck-stiffness",
        bi("Painful, limited neck flexion", "Schmerzhafte, eingeschränkte Nackenbeugung"),
        true,
        bi(
          "Meningism points to blood or infection in the subarachnoid space.",
          "Meningismus spricht für Blut oder Infektion im Subarachnoidalraum.",
        ),
      ),
      finding(
        "different-from-usual",
        bi("Different from her usual migraine", "Anders als ihre übliche Migräne"),
        true,
        bi(
          "A new pattern in someone with a known headache disorder must not be put down to the old diagnosis.",
          "Ein neues Muster bei bekannter Kopfschmerzerkrankung darf nicht der alten Diagnose zugeschrieben werden.",
        ),
      ),
      finding(
        "afebrile",
        bi("Temperature 36.9 °C", "Temperatur 36,9 °C"),
        false,
        bi(
          "Makes meningitis less likely, but does not exclude it.",
          "Macht eine Meningitis weniger wahrscheinlich, schließt sie aber nicht aus.",
        ),
      ),
      finding(
        "gcs-15",
        bi("Fully alert, GCS 15", "Wach und orientiert, GCS 15"),
        false,
        bi(
          "A normal conscious level does not exclude a bleed.",
          "Eine normale Bewusstseinslage schließt eine Blutung nicht aus.",
        ),
      ),
    ],
    diagnoses: [
      dx("sah", bi("Subarachnoid haemorrhage", "Subarachnoidalblutung"), true),
      dx("bacterial-meningitis", bi("Bacterial meningitis", "Bakterielle Meningitis"), true),
      dx(
        "intracerebral-haemorrhage",
        bi("Intracerebral haemorrhage", "Intrazerebrale Blutung"),
        true,
      ),
      dx("migraine", bi("Migraine attack", "Migräneattacke")),
      dx("tension-headache", bi("Tension-type headache", "Spannungskopfschmerz")),
      dx("sinusitis", bi("Acute sinusitis", "Akute Sinusitis")),
    ],
    topThree: ["sah", "bacterial-meningitis", "intracerebral-haemorrhage"],
    workup: [
      test(
        "ct-head",
        bi("Urgent non-contrast CT head", "Dringendes natives CT des Schädels"),
        bi(
          "CT is most accurate within 6 hours [VERIFY] of onset; she is inside that window.",
          "Das CT ist innerhalb von 6 Stunden [VERIFY] nach Beginn am genauesten; sie liegt in diesem Zeitfenster.",
        ),
      ),
      test(
        "lp-now",
        bi("Lumbar puncture now", "Lumbalpunktion jetzt"),
        bi(
          "Too early and the wrong first test: a lumbar puncture for subarachnoid haemorrhage is done at least 12 hours [VERIFY] after onset, and only if CT does not answer the question.",
          "Zu früh und der falsche erste Test: Eine Lumbalpunktion zur Diagnose einer SAB erfolgt frühestens 12 Stunden [VERIFY] nach Beginn und nur, wenn das CT die Frage nicht beantwortet.",
        ),
      ),
      test(
        "triptan-discharge",
        bi("Triptan and discharge as a migraine", "Triptan und Entlassung als Migräne"),
        bi(
          "She has said this is not her usual migraine; treating it as one risks a fatal rebleed.",
          "Sie sagt, dies sei nicht ihre übliche Migräne; sie so zu behandeln riskiert eine tödliche Nachblutung.",
        ),
      ),
      test(
        "mri-tomorrow",
        bi("Contrast MRI tomorrow", "Kontrast-MRT morgen"),
        bi("Delays the diagnosis.", "Verzögert die Diagnose."),
      ),
    ],
    firstLineWorkupId: "ct-head",
    explanation: bi(
      "A thunderclap headache with meningism is a subarachnoid haemorrhage until imaging says otherwise. Bacterial meningitis and intracerebral haemorrhage are the other diagnoses that must not be missed.",
      "Ein Donnerschlagkopfschmerz mit Meningismus ist eine Subarachnoidalblutung, bis die Bildgebung etwas anderes zeigt. Bakterielle Meningitis und intrazerebrale Blutung sind die anderen Diagnosen, die man nicht übersehen darf.",
    ),
    pearls: [
      bi(
        "A thunderclap headache typically peaks within 1 to 5 minutes [VERIFY].",
        "Ein Donnerschlagkopfschmerz erreicht sein Maximum typischerweise innerhalb von 1 bis 5 Minuten [VERIFY].",
      ),
      bi(
        "If a CT done within 6 hours [VERIFY] and reported by a radiologist shows no bleed, a lumbar puncture is not routinely offered; after 6 hours [VERIFY], consider one, looking for xanthochromia on spectrophotometry.",
        "Zeigt ein innerhalb von 6 Stunden [VERIFY] gemachtes und radiologisch befundetes CT keine Blutung, wird nicht routinemäßig punktiert; nach 6 Stunden [VERIFY] eine Lumbalpunktion erwägen und spektrophotometrisch auf Xanthochromie untersuchen.",
      ),
    ],
    sourceIds: ["nice-ng228"],
  },
  {
    id: "gi-haematemesis",
    specialty: "gastroenterology",
    title: bi("Vomiting blood", "Bluterbrechen"),
    stem: bi(
      "A 62-year-old man with alcohol-related liver disease has vomited fresh blood twice this morning and passed black, tarry stool. He feels dizzy when he stands up. He takes ibuprofen for back pain.",
      "Ein 62-jähriger Mann mit alkoholbedingter Lebererkrankung hat heute Morgen zweimal frisches Blut erbrochen und schwarzen, teerartigen Stuhl abgesetzt. Beim Aufstehen ist ihm schwindelig. Er nimmt Ibuprofen gegen Rückenschmerzen.",
    ),
    vitals: bi(
      "HR 118/min, BP 92/58 mmHg, RR 22/min, SpO₂ 97 % on air. Ascites, spider naevi, palpable spleen",
      "HF 118/min, RR 92/58 mmHg, AF 22/min, SpO₂ 97 % unter Raumluft. Aszites, Spider-Nävi, tastbare Milz",
    ),
    findings: [
      finding(
        "shock",
        bi("Tachycardia and low blood pressure", "Tachykardie und niedriger Blutdruck"),
        true,
        bi(
          "Signs of significant blood loss: resuscitate before anything else.",
          "Zeichen eines relevanten Blutverlusts: zuerst stabilisieren.",
        ),
      ),
      finding(
        "fresh-blood-melaena",
        bi("Fresh haematemesis and melaena", "Frische Hämatemesis und Meläna"),
        true,
        bi("Active upper gastrointestinal bleeding.", "Aktive obere gastrointestinale Blutung."),
      ),
      finding(
        "chronic-liver-disease",
        bi("Ascites, spider naevi and splenomegaly", "Aszites, Spider-Nävi und Splenomegalie"),
        true,
        bi(
          "Signs of portal hypertension: a variceal bleed is likely and changes the immediate drugs.",
          "Zeichen der portalen Hypertension: Eine Varizenblutung ist wahrscheinlich und ändert die sofortige Medikation.",
        ),
      ),
      finding(
        "nsaid",
        bi("Takes ibuprofen", "Nimmt Ibuprofen"),
        false,
        bi(
          "A clue to a peptic ulcer, not an alarm sign by itself.",
          "Ein Hinweis auf ein peptisches Ulkus, für sich allein kein Warnzeichen.",
        ),
      ),
      finding(
        "normal-sats",
        bi("Oxygen saturation 97 % on air", "Sauerstoffsättigung 97 % unter Raumluft"),
        false,
        bi("Normal; not a red flag.", "Normal; kein Warnzeichen."),
      ),
    ],
    diagnoses: [
      dx("variceal-bleed", bi("Oesophageal variceal bleeding", "Ösophagusvarizenblutung"), true),
      dx("peptic-ulcer-bleed", bi("Bleeding peptic ulcer", "Blutendes peptisches Ulkus"), true),
      dx("mallory-weiss", bi("Mallory-Weiss tear", "Mallory-Weiss-Syndrom")),
      dx("oesophagitis", bi("Erosive oesophagitis", "Erosive Ösophagitis")),
      dx("gastric-cancer", bi("Gastric cancer", "Magenkarzinom")),
      dx(
        "boerhaave",
        bi("Oesophageal rupture (Boerhaave syndrome)", "Ösophagusruptur (Boerhaave-Syndrom)"),
      ),
    ],
    topThree: ["variceal-bleed", "peptic-ulcer-bleed", "mallory-weiss"],
    workup: [
      test(
        "endoscopy-after-resus",
        bi(
          "Resuscitate, then endoscopy immediately after resuscitation",
          "Stabilisieren, dann Endoskopie unmittelbar nach der Stabilisierung",
        ),
        bi(
          "An unstable patient with a severe bleed is offered endoscopy immediately after resuscitation.",
          "Instabilen Patienten mit schwerer Blutung wird die Endoskopie unmittelbar nach der Stabilisierung angeboten.",
        ),
      ),
      test(
        "endoscopy-24h",
        bi(
          "Endoscopy within 24 hours [VERIFY] of admission",
          "Endoskopie innerhalb von 24 Stunden [VERIFY] nach Aufnahme",
        ),
        bi(
          "This is the timing for stable patients; he is not stable.",
          "Das ist der Zeitrahmen für stabile Patienten; er ist nicht stabil.",
        ),
      ),
      test(
        "ct-abdomen",
        bi("CT abdomen first", "Zuerst CT des Abdomens"),
        bi(
          "Does not treat the source and delays endoscopy.",
          "Behandelt die Blutungsquelle nicht und verzögert die Endoskopie.",
        ),
      ),
      test(
        "ppi-observe",
        bi("Proton pump inhibitor and observe", "Protonenpumpenhemmer und beobachten"),
        bi(
          "Acid suppression is not offered before endoscopy for suspected non-variceal bleeding, and it does not replace endoscopy.",
          "Vor der Endoskopie wird bei Verdacht auf nicht-variköse Blutung keine Säuresuppression gegeben, und sie ersetzt die Endoskopie nicht.",
        ),
      ),
    ],
    firstLineWorkupId: "endoscopy-after-resus",
    explanation: bi(
      "A shocked patient with liver disease and signs of portal hypertension is bleeding from varices until endoscopy shows otherwise. A peptic ulcer (he takes NSAIDs) and a Mallory-Weiss tear are the next possibilities.",
      "Ein Patient im Schock mit Lebererkrankung und Zeichen der portalen Hypertension blutet aus Varizen, bis die Endoskopie etwas anderes zeigt. Ein peptisches Ulkus (er nimmt NSAR) und ein Mallory-Weiss-Riss sind die nächsten Möglichkeiten.",
    ),
    pearls: [
      bi(
        "Use the Blatchford score at first assessment and the full Rockall score after endoscopy.",
        "Den Blatchford-Score bei der Erstbeurteilung und den vollständigen Rockall-Score nach der Endoskopie verwenden.",
      ),
      bi(
        "Suspected variceal bleeding: terlipressin and prophylactic antibiotics at presentation.",
        "Verdacht auf Varizenblutung: Terlipressin und prophylaktische Antibiotika bereits bei Aufnahme.",
      ),
    ],
    sourceIds: ["nice-cg141"],
  },
  {
    id: "gi-fever-jaundice",
    specialty: "gastroenterology",
    title: bi("Fever, jaundice and confusion", "Fieber, Ikterus und Verwirrtheit"),
    stem: bi(
      "A 74-year-old woman with known gallstones has had right upper quadrant pain for two days, with fevers, shaking chills and yellow eyes. Today her daughter finds her drowsy and muddled. Her urine is dark and her stools are pale.",
      "Eine 74-jährige Frau mit bekannten Gallensteinen hat seit zwei Tagen Schmerzen im rechten Oberbauch, Fieber mit Schüttelfrost und gelbe Augen. Heute findet ihre Tochter sie schläfrig und verwirrt. Der Urin ist dunkel, der Stuhl hell.",
    ),
    vitals: bi(
      "T 39.1 °C, HR 116/min, BP 86/50 mmHg, RR 24/min, SpO₂ 95 % on air. Jaundiced, tender right upper quadrant",
      "T 39,1 °C, HF 116/min, RR 86/50 mmHg, AF 24/min, SpO₂ 95 % unter Raumluft. Ikterisch, Druckschmerz im rechten Oberbauch",
    ),
    findings: [
      finding(
        "charcot",
        bi(
          "Right upper quadrant pain, fever with rigors and jaundice",
          "Rechtsseitiger Oberbauchschmerz, Fieber mit Schüttelfrost und Ikterus",
        ),
        true,
        bi(
          "Charcot's triad: specific for cholangitis, though not sensitive.",
          "Charcot-Trias: spezifisch für eine Cholangitis, aber nicht sensitiv.",
        ),
      ),
      finding(
        "confusion",
        bi("New drowsiness and confusion", "Neue Schläfrigkeit und Verwirrtheit"),
        true,
        bi(
          "Confusion and hypotension added to Charcot's triad make Reynolds' pentad: severe cholangitis with sepsis.",
          "Verwirrtheit und Hypotonie zusätzlich zur Charcot-Trias ergeben die Reynolds-Pentade: schwere Cholangitis mit Sepsis.",
        ),
      ),
      finding(
        "hypotension",
        bi("Blood pressure 86/50 mmHg", "Blutdruck 86/50 mmHg"),
        true,
        bi(
          "Septic shock: organ dysfunction that needs aggressive support and urgent drainage.",
          "Septischer Schock: Organdysfunktion, die aggressive Unterstützung und dringende Drainage erfordert.",
        ),
      ),
      finding(
        "gallstones",
        bi("Known gallstones", "Bekannte Gallensteine"),
        false,
        bi(
          "The likely cause, but background rather than an alarm sign.",
          "Die wahrscheinliche Ursache, aber Hintergrund und kein Warnzeichen.",
        ),
      ),
      finding(
        "dark-urine",
        bi("Dark urine and pale stools", "Dunkler Urin und heller Stuhl"),
        false,
        bi(
          "Shows cholestasis; expected here, not a sign of instability.",
          "Zeigt eine Cholestase; hier zu erwarten, kein Zeichen der Instabilität.",
        ),
      ),
    ],
    diagnoses: [
      dx("cholangitis", bi("Acute cholangitis", "Akute Cholangitis"), true),
      dx("cholecystitis", bi("Acute cholecystitis", "Akute Cholezystitis")),
      dx("pancreatitis", bi("Acute gallstone pancreatitis", "Akute biliäre Pankreatitis"), true),
      dx("liver-abscess", bi("Pyogenic liver abscess", "Pyogener Leberabszess")),
      dx("viral-hepatitis", bi("Acute viral hepatitis", "Akute Virushepatitis")),
      dx("pyelonephritis", bi("Right pyelonephritis", "Rechtsseitige Pyelonephritis")),
    ],
    topThree: ["cholangitis", "cholecystitis", "pancreatitis"],
    workup: [
      test(
        "cultures-us",
        bi(
          "Blood cultures, start antibiotics, abdominal ultrasound",
          "Blutkulturen, Antibiotika beginnen, Abdomen-Sonographie",
        ),
        bi(
          "Blood cultures and antibiotics come first, with fluid support. Ultrasound is the first imaging test, MRCP if it is inconclusive, and the bile duct is then drained urgently, usually by ERCP.",
          "Blutkulturen und Antibiotika kommen zuerst, zusammen mit Volumengabe. Die Sonographie ist die erste Bildgebung, bei unklarem Befund MRCP, danach wird der Gallengang dringend drainiert, meist per ERCP.",
        ),
      ),
      test(
        "mrcp-first",
        bi("MRCP as the first test", "MRCP als erster Test"),
        bi(
          "MRCP is the second step when ultrasound is inconclusive, and it must not delay antibiotics.",
          "Die MRCP ist der zweite Schritt bei unklarer Sonographie und darf die Antibiotikagabe nicht verzögern.",
        ),
      ),
      test(
        "elective-cholecystectomy",
        bi("List for elective cholecystectomy", "Für eine elektive Cholezystektomie einplanen"),
        bi(
          "Cholecystectomy follows once the acute illness has settled; it does not treat septic cholangitis.",
          "Die Cholezystektomie folgt nach Abklingen der akuten Erkrankung; sie behandelt keine septische Cholangitis.",
        ),
      ),
      test(
        "hida",
        bi("Hepatobiliary scintigraphy (HIDA)", "Hepatobiliäre Szintigraphie (HIDA)"),
        bi(
          "Not the first test in a septic, jaundiced patient.",
          "Nicht der erste Test bei septischen, ikterischen Patienten.",
        ),
      ),
    ],
    firstLineWorkupId: "cultures-us",
    explanation: bi(
      "Charcot's triad with confusion and hypotension (Reynolds' pentad) means severe acute cholangitis. She needs antibiotics, fluids and urgent biliary drainage. Cholecystitis and gallstone pancreatitis are the closest alternatives.",
      "Charcot-Trias mit Verwirrtheit und Hypotonie (Reynolds-Pentade) bedeutet eine schwere akute Cholangitis. Sie braucht Antibiotika, Volumen und eine dringende Gallengangsdrainage. Cholezystitis und biliäre Pankreatitis sind die nächsten Alternativen.",
    ),
    pearls: [
      bi(
        "Tokyo Guidelines 2018: moderate (grade II) cholangitis needs drainage within 48 hours [VERIFY] of admission; severe (grade III) as soon as the patient is haemodynamically stable.",
        "Tokyo Guidelines 2018: Bei mittelschwerer Cholangitis (Grad II) Drainage innerhalb von 48 Stunden [VERIFY] nach Aufnahme; bei schwerer (Grad III), sobald die Patientin hämodynamisch stabil ist.",
      ),
      bi(
        "Gallstones are removed by cholecystectomy after the acute illness has resolved.",
        "Gallensteine werden nach Abklingen der akuten Erkrankung durch Cholezystektomie entfernt.",
      ),
    ],
    sourceIds: ["msd-cholangitis", "mdcalc-tg18"],
  },
  {
    id: "pulm-pleuritic-pain",
    specialty: "pulmonology",
    title: bi("Breathless after a long flight", "Atemnot nach einem Langstreckenflug"),
    stem: bi(
      "A 34-year-old woman on the combined oral contraceptive pill developed sudden right-sided chest pain that is worse on breathing in, and breathlessness, two days after a 12-hour flight. Her right calf is swollen and tender.",
      "Eine 34-jährige Frau, die die kombinierte Pille nimmt, bekam zwei Tage nach einem 12-stündigen Flug plötzlich rechtsseitige, atemabhängige Brustschmerzen und Atemnot. Ihre rechte Wade ist geschwollen und druckschmerzhaft.",
    ),
    vitals: bi(
      "HR 112/min, BP 122/78 mmHg, RR 26/min, SpO₂ 91 % on air, T 37.4 °C. Chest clear",
      "HF 112/min, RR 122/78 mmHg, AF 26/min, SpO₂ 91 % unter Raumluft, T 37,4 °C. Lunge auskultatorisch frei",
    ),
    findings: [
      finding(
        "hypoxia-tachycardia",
        bi(
          "Low oxygen saturation with tachycardia",
          "Niedrige Sauerstoffsättigung mit Tachykardie",
        ),
        true,
        bi(
          "Hypoxia with a clear chest is typical of pulmonary embolism.",
          "Hypoxie bei freier Lunge ist typisch für eine Lungenembolie.",
        ),
      ),
      finding(
        "calf-swelling",
        bi("Swollen, tender right calf", "Geschwollene, druckschmerzhafte rechte Wade"),
        true,
        bi(
          "Clinical signs of deep vein thrombosis: the source of the embolus.",
          "Klinische Zeichen einer tiefen Venenthrombose: die Emboliequelle.",
        ),
      ),
      finding(
        "sudden-dyspnoea",
        bi(
          "Sudden pleuritic pain and breathlessness",
          "Plötzlicher atemabhängiger Schmerz und Atemnot",
        ),
        true,
        bi(
          "A sudden onset points to a vascular or mechanical cause rather than infection.",
          "Ein plötzlicher Beginn spricht eher für eine vaskuläre oder mechanische Ursache als für eine Infektion.",
        ),
      ),
      finding(
        "risk-factors",
        bi("Oral contraceptive pill and a long flight", "Pille und Langstreckenflug"),
        false,
        bi(
          "Risk factors that raise suspicion; not alarm signs by themselves.",
          "Risikofaktoren, die den Verdacht erhöhen; für sich allein keine Warnzeichen.",
        ),
      ),
      finding(
        "normal-bp",
        bi("Normal blood pressure", "Normaler Blutdruck"),
        false,
        bi(
          "Reassuring: haemodynamic instability would change management to consider thrombolysis.",
          "Beruhigend: Hämodynamische Instabilität würde das Vorgehen ändern und eine Thrombolyse in Betracht ziehen lassen.",
        ),
      ),
    ],
    diagnoses: [
      dx("pulmonary-embolism", bi("Pulmonary embolism", "Lungenembolie"), true),
      dx("pneumothorax", bi("Spontaneous pneumothorax", "Spontanpneumothorax"), true),
      dx("pneumonia", bi("Community-acquired pneumonia", "Ambulant erworbene Pneumonie")),
      dx("acs", bi("Acute coronary syndrome", "Akutes Koronarsyndrom"), true),
      dx("pericarditis", bi("Acute pericarditis", "Akute Perikarditis")),
      dx(
        "chest-wall",
        bi("Musculoskeletal chest wall pain", "Muskuloskelettaler Thoraxwandschmerz"),
      ),
    ],
    topThree: ["pulmonary-embolism", "pneumothorax", "pneumonia"],
    workup: [
      test(
        "wells-ctpa",
        bi(
          "Two-level Wells score; if PE likely, CT pulmonary angiography straight away",
          "Zweistufiger Wells-Score; bei wahrscheinlicher LE sofort CT-Pulmonalisangiographie",
        ),
        bi(
          "With signs of DVT, PE as the most likely diagnosis and a heart rate over 100, the Wells score is well above 4 [VERIFY]: offer CTPA immediately, and interim anticoagulation if it is delayed.",
          "Mit TVT-Zeichen, LE als wahrscheinlichster Diagnose und einer Herzfrequenz über 100 liegt der Wells-Score deutlich über 4 [VERIFY]: sofort CTPA anbieten, bei Verzögerung überbrückend antikoagulieren.",
        ),
      ),
      test(
        "d-dimer-first",
        bi("D-dimer first", "Zuerst D-Dimer"),
        bi(
          "D-dimer is for patients in whom PE is unlikely (Wells 4 or less [VERIFY]); here it only delays the scan.",
          "D-Dimer ist für Patienten mit unwahrscheinlicher LE (Wells 4 oder weniger [VERIFY]); hier verzögert er nur die Bildgebung.",
        ),
      ),
      test(
        "cxr-only",
        bi("Chest X-ray only", "Nur Röntgen-Thorax"),
        bi(
          "Useful to look for a pneumothorax or pneumonia, but a normal film does not exclude PE.",
          "Hilfreich, um einen Pneumothorax oder eine Pneumonie zu suchen, aber ein normales Bild schließt eine LE nicht aus.",
        ),
      ),
      test(
        "antibiotics",
        bi("Antibiotics for pneumonia", "Antibiotika gegen Pneumonie"),
        bi(
          "Nothing here points to infection first.",
          "Hier spricht nichts vorrangig für eine Infektion.",
        ),
      ),
    ],
    firstLineWorkupId: "wells-ctpa",
    explanation: bi(
      "Sudden pleuritic pain, hypoxia with a clear chest and signs of DVT make pulmonary embolism the leading diagnosis. Pneumothorax is the other sudden cause; pneumonia is less likely without fever or chest signs.",
      "Plötzlicher atemabhängiger Schmerz, Hypoxie bei freier Lunge und TVT-Zeichen machen die Lungenembolie zur führenden Diagnose. Der Pneumothorax ist die andere plötzliche Ursache; eine Pneumonie ist ohne Fieber und Auskultationsbefund weniger wahrscheinlich.",
    ),
    pearls: [
      bi(
        "Wells score more than 4 [VERIFY]: CTPA. 4 or less [VERIFY]: D-dimer, with the result ideally within 4 hours [VERIFY].",
        "Wells-Score über 4 [VERIFY]: CTPA. 4 oder weniger [VERIFY]: D-Dimer, mit Ergebnis möglichst innerhalb von 4 Stunden [VERIFY].",
      ),
      bi(
        "PE with haemodynamic instability: consider systemic thrombolysis.",
        "LE mit hämodynamischer Instabilität: systemische Thrombolyse erwägen.",
      ),
    ],
    sourceIds: ["nice-ng158"],
  },
  {
    id: "pulm-trauma-dyspnoea",
    specialty: "pulmonology",
    title: bi("Breathless after a motorbike crash", "Atemnot nach Motorradunfall"),
    stem: bi(
      "A 23-year-old motorcyclist is brought in after a collision. He is increasingly breathless and agitated. There are abrasions over the left chest wall.",
      "Ein 23-jähriger Motorradfahrer wird nach einem Unfall gebracht. Er wird zunehmend luftnötig und unruhig. Über der linken Thoraxwand finden sich Schürfwunden.",
    ),
    vitals: bi(
      "HR 134/min, BP 78/40 mmHg, RR 34/min, SpO₂ 84 % on oxygen. Left side: no breath sounds, hyper-resonant. Trachea deviated to the right, neck veins distended",
      "HF 134/min, RR 78/40 mmHg, AF 34/min, SpO₂ 84 % unter Sauerstoff. Links: kein Atemgeräusch, hypersonorer Klopfschall. Trachea nach rechts verlagert, Halsvenen gestaut",
    ),
    findings: [
      finding(
        "shock-hypoxia",
        bi("Hypotension and hypoxia", "Hypotonie und Hypoxie"),
        true,
        bi(
          "Obstructive shock: he will arrest unless the cause is relieved.",
          "Obstruktiver Schock: Ohne Behebung der Ursache droht ein Kreislaufstillstand.",
        ),
      ),
      finding(
        "absent-breath-sounds",
        bi(
          "No breath sounds and hyper-resonance on the left",
          "Links kein Atemgeräusch und hypersonorer Klopfschall",
        ),
        true,
        bi(
          "Air under tension in the left pleural space.",
          "Luft unter Spannung im linken Pleuraraum.",
        ),
      ),
      finding(
        "tracheal-deviation",
        bi(
          "Trachea pushed to the right, distended neck veins",
          "Trachea nach rechts verdrängt, gestaute Halsvenen",
        ),
        true,
        bi(
          "Mediastinal shift with impaired venous return.",
          "Mediastinalverschiebung mit gestörtem venösen Rückstrom.",
        ),
      ),
      finding(
        "abrasions",
        bi("Abrasions over the left chest wall", "Schürfwunden an der linken Thoraxwand"),
        false,
        bi(
          "Shows the mechanism, but is not a sign of instability.",
          "Zeigt den Mechanismus, ist aber kein Zeichen der Instabilität.",
        ),
      ),
      finding(
        "agitation",
        bi("Agitated but talking", "Unruhig, aber ansprechbar"),
        false,
        bi(
          "Talking means the airway is open for now; agitation follows from the hypoxia above.",
          "Sprechen heißt, dass der Atemweg vorerst frei ist; die Unruhe folgt aus der Hypoxie.",
        ),
      ),
    ],
    diagnoses: [
      dx("tension-pneumothorax", bi("Tension pneumothorax", "Spannungspneumothorax"), true),
      dx("massive-haemothorax", bi("Massive haemothorax", "Massiver Hämatothorax"), true),
      dx("cardiac-tamponade", bi("Cardiac tamponade", "Perikardtamponade"), true),
      dx("simple-pneumothorax", bi("Simple pneumothorax", "Einfacher Pneumothorax")),
      dx("flail-chest", bi("Flail chest", "Instabiler Thorax")),
      dx("pulmonary-contusion", bi("Pulmonary contusion", "Lungenkontusion")),
    ],
    topThree: ["tension-pneumothorax", "massive-haemothorax", "cardiac-tamponade"],
    workup: [
      test(
        "decompress",
        bi(
          "Decompress immediately, without waiting for imaging, then chest drain",
          "Sofort entlasten, ohne auf Bildgebung zu warten, danach Thoraxdrainage",
        ),
        bi(
          "Tension pneumothorax is a clinical diagnosis. Needle or finger decompression in the 4th or 5th intercostal space in the midaxillary line [VERIFY], then a chest tube, because decompression leaves a simple pneumothorax.",
          "Der Spannungspneumothorax ist eine klinische Diagnose. Nadel- oder Fingerentlastung im 4. oder 5. Interkostalraum in der mittleren Axillarlinie [VERIFY], danach eine Thoraxdrainage, weil nach der Entlastung ein einfacher Pneumothorax bleibt.",
        ),
      ),
      test(
        "cxr-first",
        bi("Chest X-ray to confirm first", "Zuerst Röntgen-Thorax zur Bestätigung"),
        bi(
          "Treatment must not wait for radiographic confirmation.",
          "Die Behandlung darf nicht auf die radiologische Bestätigung warten.",
        ),
      ),
      test(
        "ct-chest",
        bi("CT chest", "CT des Thorax"),
        bi(
          "Never send an unstable patient to the scanner first.",
          "Instabile Patienten nie zuerst in den Scanner schicken.",
        ),
      ),
      test(
        "echo-first",
        bi(
          "Bedside echocardiography before any intervention",
          "Echokardiographie am Bett vor jeder Intervention",
        ),
        bi(
          "Tamponade is on the list, but one-sided absent breath sounds and hyper-resonance already point to the chest.",
          "Eine Tamponade steht auf der Liste, aber einseitig fehlendes Atemgeräusch und hypersonorer Klopfschall weisen bereits auf den Thorax.",
        ),
      ),
    ],
    firstLineWorkupId: "decompress",
    explanation: bi(
      "Shock, hypoxia, one-sided absent breath sounds with hyper-resonance, tracheal deviation and distended neck veins after chest trauma are a tension pneumothorax. A massive haemothorax would be dull to percussion; tamponade also causes shock and distended neck veins, but breath sounds are heard on both sides.",
      "Schock, Hypoxie, einseitig fehlendes Atemgeräusch mit hypersonorem Klopfschall, Trachealverlagerung und gestaute Halsvenen nach Thoraxtrauma sind ein Spannungspneumothorax. Ein massiver Hämatothorax wäre gedämpft; eine Tamponade verursacht ebenfalls Schock und gestaute Halsvenen, aber das Atemgeräusch ist beidseits hörbar.",
    ),
    pearls: [
      bi(
        "Never delay treatment of a suspected tension pneumothorax for an X-ray.",
        "Die Behandlung eines vermuteten Spannungspneumothorax nie für ein Röntgenbild aufschieben.",
      ),
      bi(
        "One-sided absent breath sounds and hyper-resonance separate tension pneumothorax from cardiac tamponade at the bedside.",
        "Einseitig fehlendes Atemgeräusch und hypersonorer Klopfschall unterscheiden am Bett den Spannungspneumothorax von der Perikardtamponade.",
      ),
    ],
    sourceIds: ["msd-tension-pneumothorax"],
  },
  {
    id: "neph-weakness-potassium",
    specialty: "nephrology",
    title: bi(
      "Weakness on ramipril and spironolactone",
      "Schwäche unter Ramipril und Spironolacton",
    ),
    stem: bi(
      "A 69-year-old man with heart failure and chronic kidney disease takes ramipril and spironolactone. He has had diarrhoea and vomiting for three days and now feels generally weak. Potassium is 7.1 mmol/L; creatinine 310 µmol/L (baseline 140). The laboratory reports no haemolysis.",
      "Ein 69-jähriger Mann mit Herzinsuffizienz und chronischer Nierenerkrankung nimmt Ramipril und Spironolacton. Seit drei Tagen hat er Durchfall und Erbrechen und fühlt sich jetzt allgemein schwach. Kalium 7,1 mmol/l; Kreatinin 310 µmol/l (Ausgangswert 140). Das Labor meldet keine Hämolyse.",
    ),
    vitals: bi(
      "HR 48/min, BP 108/64 mmHg, RR 18/min, SpO₂ 96 % on air. ECG: tall peaked T waves, broad QRS complexes",
      "HF 48/min, RR 108/64 mmHg, AF 18/min, SpO₂ 96 % unter Raumluft. EKG: hohe, spitze T-Wellen, verbreiterte QRS-Komplexe",
    ),
    findings: [
      finding(
        "potassium-7",
        bi("Potassium 7.1 mmol/L", "Kalium 7,1 mmol/l"),
        true,
        bi(
          "Severe hyperkalaemia is a potassium of 6.5 mmol/L or more [VERIFY].",
          "Eine schwere Hyperkaliämie liegt bei einem Kalium von 6,5 mmol/l oder mehr [VERIFY] vor.",
        ),
      ),
      finding(
        "ecg-changes",
        bi("Peaked T waves and broad QRS on the ECG", "Spitze T-Wellen und breiter QRS im EKG"),
        true,
        bi(
          "ECG changes mean the heart is affected: give IV calcium now.",
          "EKG-Veränderungen bedeuten, dass das Herz betroffen ist: jetzt i.v. Calcium geben.",
        ),
      ),
      finding(
        "bradycardia",
        bi("Heart rate 48/min", "Herzfrequenz 48/min"),
        true,
        bi(
          "Bradycardia in hyperkalaemia can progress to cardiac arrest.",
          "Eine Bradykardie bei Hyperkaliämie kann in einen Herzstillstand übergehen.",
        ),
      ),
      finding(
        "raasi",
        bi("Takes ramipril and spironolactone", "Nimmt Ramipril und Spironolacton"),
        false,
        bi(
          "The likely cause, together with the kidney injury: withhold both, but this is not itself an alarm sign.",
          "Zusammen mit der Nierenschädigung die wahrscheinliche Ursache: beide pausieren, aber für sich kein Warnzeichen.",
        ),
      ),
      finding(
        "no-haemolysis",
        bi("No haemolysis reported", "Keine Hämolyse gemeldet"),
        false,
        bi(
          "Makes a false result less likely; with ECG changes, treat it as real.",
          "Macht ein falsches Ergebnis weniger wahrscheinlich; bei EKG-Veränderungen als echt behandeln.",
        ),
      ),
    ],
    diagnoses: [
      dx(
        "drug-aki-hyperkalaemia",
        bi(
          "Hyperkalaemia from RAAS inhibitors and acute kidney injury",
          "Hyperkaliämie durch RAAS-Hemmer und akute Nierenschädigung",
        ),
        true,
      ),
      dx(
        "pseudohyperkalaemia",
        bi(
          "Pseudohyperkalaemia (haemolysed or delayed sample)",
          "Pseudohyperkaliämie (hämolysierte oder verzögerte Probe)",
        ),
      ),
      dx("rhabdomyolysis", bi("Rhabdomyolysis", "Rhabdomyolyse"), true),
      dx("adrenal-insufficiency", bi("Adrenal insufficiency", "Nebenniereninsuffizienz")),
      dx("dka", bi("Diabetic ketoacidosis", "Diabetische Ketoazidose")),
      dx("tumour-lysis", bi("Tumour lysis syndrome", "Tumorlysesyndrom")),
    ],
    topThree: ["drug-aki-hyperkalaemia", "pseudohyperkalaemia", "rhabdomyolysis"],
    workup: [
      test(
        "ecg-calcium",
        bi(
          "12-lead ECG and cardiac monitoring now; IV calcium for ECG changes",
          "12-Kanal-EKG und Monitoring sofort; i.v. Calcium bei EKG-Veränderungen",
        ),
        bi(
          "Everyone in hospital with potassium of 6.0 mmol/L or more [VERIFY] gets an urgent 12-lead ECG. With ECG changes, IV calcium (for example 30 mL of 10 % calcium gluconate [VERIFY]) protects the heart, then insulin-glucose shifts potassium into cells.",
          "Alle stationären Patienten mit Kalium ab 6,0 mmol/l [VERIFY] erhalten dringend ein 12-Kanal-EKG. Bei EKG-Veränderungen schützt i.v. Calcium (zum Beispiel 30 ml Calciumgluconat 10 % [VERIFY]) das Herz, danach verschiebt Insulin-Glukose das Kalium in die Zellen.",
        ),
      ),
      test(
        "repeat-sample",
        bi(
          "Repeat the sample and wait for the result",
          "Probe wiederholen und das Ergebnis abwarten",
        ),
        bi(
          "Repeating an unexpected result is sensible, but not while the ECG shows changes.",
          "Ein unerwartetes Ergebnis zu wiederholen ist sinnvoll, aber nicht, solange das EKG Veränderungen zeigt.",
        ),
      ),
      test(
        "renal-us",
        bi("Renal ultrasound first", "Zuerst Nierensonographie"),
        bi(
          "Useful later to exclude obstruction; it does nothing for the heart now.",
          "Später sinnvoll, um eine Obstruktion auszuschließen; für das Herz bringt sie jetzt nichts.",
        ),
      ),
      test(
        "oral-binder",
        bi(
          "Oral potassium binder and recheck tomorrow",
          "Oraler Kaliumbinder und Kontrolle morgen",
        ),
        bi(
          "Far too slow for severe hyperkalaemia with ECG changes.",
          "Viel zu langsam für eine schwere Hyperkaliämie mit EKG-Veränderungen.",
        ),
      ),
    ],
    firstLineWorkupId: "ecg-calcium",
    explanation: bi(
      "Severe hyperkalaemia with ECG changes and bradycardia is an emergency. Volume loss has caused an acute kidney injury in a man on two drugs that raise potassium. A false result is unlikely with no haemolysis and a changed ECG; rhabdomyolysis is worth excluding.",
      "Eine schwere Hyperkaliämie mit EKG-Veränderungen und Bradykardie ist ein Notfall. Der Volumenverlust hat bei einem Mann unter zwei kaliumsteigernden Medikamenten eine akute Nierenschädigung ausgelöst. Ein falsches Ergebnis ist ohne Hämolyse und mit verändertem EKG unwahrscheinlich; eine Rhabdomyolyse sollte ausgeschlossen werden.",
    ),
    pearls: [
      bi(
        "Severity bands: mild 5.5–5.9, moderate 6.0–6.4, severe 6.5 mmol/L or more [VERIFY].",
        "Schweregrade: leicht 5,5–5,9, mittel 6,0–6,4, schwer ab 6,5 mmol/l [VERIFY].",
      ),
      bi(
        "Calcium stabilises the myocardium but does not lower potassium; insulin-glucose (10 units soluble insulin in 25 g glucose [VERIFY]) does.",
        "Calcium stabilisiert das Myokard, senkt das Kalium aber nicht; Insulin-Glukose (10 IE Normalinsulin in 25 g Glukose [VERIFY]) tut es.",
      ),
      bi(
        "Withhold RAAS inhibitors during acute illness with hyperkalaemia.",
        "RAAS-Hemmer bei akuter Erkrankung mit Hyperkaliämie pausieren.",
      ),
    ],
    sourceIds: ["ukka-hyperkalaemia"],
  },
  {
    id: "neph-haemoptysis-haematuria",
    specialty: "nephrology",
    title: bi("Coughing blood, passing dark urine", "Bluthusten und dunkler Urin"),
    stem: bi(
      "A 27-year-old man who smokes has coughed up blood for four days and then noticed cola-coloured urine. He feels tired. His creatinine was normal six months ago and is now 412 µmol/L. Urine dipstick: blood 3+, protein 2+.",
      "Ein 27-jähriger Raucher hustet seit vier Tagen Blut und bemerkte dann colafarbenen Urin. Er ist müde. Sein Kreatinin war vor sechs Monaten normal und liegt jetzt bei 412 µmol/l. Urinstix: Blut 3+, Eiweiß 2+.",
    ),
    vitals: bi(
      "HR 96/min, BP 162/96 mmHg, RR 22/min, SpO₂ 93 % on air, T 37.2 °C",
      "HF 96/min, RR 162/96 mmHg, AF 22/min, SpO₂ 93 % unter Raumluft, T 37,2 °C",
    ),
    findings: [
      finding(
        "pulmonary-renal",
        bi("Haemoptysis together with haematuria", "Hämoptysen zusammen mit Hämaturie"),
        true,
        bi(
          "Lung bleeding plus glomerular bleeding is a pulmonary-renal syndrome.",
          "Lungenblutung plus glomeruläre Blutung ist ein pulmorenales Syndrom.",
        ),
      ),
      finding(
        "rising-creatinine",
        bi(
          "Creatinine normal six months ago, now markedly raised",
          "Kreatinin vor sechs Monaten normal, jetzt deutlich erhöht",
        ),
        true,
        bi(
          "Rapidly falling kidney function: rapidly progressive glomerulonephritis needs early treatment.",
          "Rasch abnehmende Nierenfunktion: Eine rapid progressive Glomerulonephritis muss früh behandelt werden.",
        ),
      ),
      finding(
        "hypoxia",
        bi("Oxygen saturation 93 % on air", "Sauerstoffsättigung 93 % unter Raumluft"),
        true,
        bi(
          "Suggests diffuse alveolar haemorrhage, which can be life-threatening.",
          "Spricht für eine diffuse alveoläre Hämorrhagie, die lebensbedrohlich sein kann.",
        ),
      ),
      finding(
        "smoker",
        bi("Smoker", "Raucher"),
        false,
        bi("Background, not an alarm sign.", "Hintergrund, kein Warnzeichen."),
      ),
      finding(
        "low-grade-temp",
        bi("Temperature 37.2 °C", "Temperatur 37,2 °C"),
        false,
        bi(
          "No clear fever; it does not point to pneumonia.",
          "Kein eindeutiges Fieber; spricht nicht für eine Pneumonie.",
        ),
      ),
    ],
    diagnoses: [
      dx(
        "anti-gbm",
        bi("Anti-GBM disease (Goodpasture syndrome)", "Anti-GBM-Erkrankung (Goodpasture-Syndrom)"),
        true,
      ),
      dx("anca-vasculitis", bi("ANCA-associated vasculitis", "ANCA-assoziierte Vaskulitis"), true),
      dx(
        "lupus-nephritis",
        bi(
          "Systemic lupus erythematosus with nephritis",
          "Systemischer Lupus erythematodes mit Nephritis",
        ),
      ),
      dx(
        "post-strep",
        bi("Post-streptococcal glomerulonephritis", "Poststreptokokken-Glomerulonephritis"),
      ),
      dx("iga-nephropathy", bi("IgA nephropathy", "IgA-Nephropathie")),
      dx(
        "pneumonia-prerenal",
        bi("Pneumonia with pre-renal kidney injury", "Pneumonie mit prärenaler Nierenschädigung"),
      ),
    ],
    topThree: ["anti-gbm", "anca-vasculitis", "lupus-nephritis"],
    workup: [
      test(
        "urine-serology",
        bi(
          "Urine microscopy for red cell casts, urgent anti-GBM, ANCA and complement, same-day renal referral",
          "Urinmikroskopie auf Erythrozytenzylinder, dringend Anti-GBM, ANCA und Komplement, Vorstellung in der Nephrologie am selben Tag",
        ),
        bi(
          "Haematuria is always present and red cell casts usually are. Serology separates the causes, and early renal biopsy and early treatment protect kidney function.",
          "Eine Hämaturie ist immer vorhanden, Erythrozytenzylinder meistens. Die Serologie trennt die Ursachen; frühe Nierenbiopsie und frühe Therapie erhalten die Nierenfunktion.",
        ),
      ),
      test(
        "recheck-week",
        bi(
          "Renal ultrasound and recheck creatinine in a week",
          "Nierensonographie und Kreatinin-Kontrolle in einer Woche",
        ),
        bi("Waiting a week can cost the kidneys.", "Eine Woche zu warten kann die Nieren kosten."),
      ),
      test(
        "24h-urine",
        bi("24-hour urine protein collection", "24-Stunden-Sammelurin auf Eiweiß"),
        bi("Slow, and does not identify the cause.", "Langsam und klärt die Ursache nicht."),
      ),
      test(
        "antibiotics",
        bi("Antibiotics for pneumonia", "Antibiotika gegen Pneumonie"),
        bi(
          "Does not explain the haematuria and kidney failure.",
          "Erklärt die Hämaturie und das Nierenversagen nicht.",
        ),
      ),
    ],
    firstLineWorkupId: "urine-serology",
    explanation: bi(
      "Haemoptysis with haematuria and rapidly rising creatinine is a pulmonary-renal syndrome. Anti-GBM disease and ANCA vasculitis are the main causes, with lupus next. This is an emergency for the kidneys and the lungs.",
      "Hämoptysen mit Hämaturie und rasch steigendem Kreatinin sind ein pulmorenales Syndrom. Anti-GBM-Erkrankung und ANCA-Vaskulitis sind die Hauptursachen, danach der Lupus. Das ist ein Notfall für Nieren und Lunge.",
    ),
    pearls: [
      bi(
        "Anti-GBM disease can cause pulmonary haemorrhage that shows only as diffuse infiltrates on imaging.",
        "Die Anti-GBM-Erkrankung kann eine Lungenblutung verursachen, die sich nur als diffuse Infiltrate in der Bildgebung zeigt.",
      ),
      bi(
        "Early renal biopsy is essential, and treatment should start early.",
        "Eine frühe Nierenbiopsie ist entscheidend, und die Therapie sollte früh beginnen.",
      ),
    ],
    sourceIds: ["msd-rpgn"],
  },
  {
    id: "surg-pelvic-pain-shoulder",
    specialty: "acute-surgery",
    title: bi("Lower abdominal and shoulder-tip pain", "Unterbauch- und Schulterspitzenschmerz"),
    stem: bi(
      "A 24-year-old woman has had left lower abdominal pain for six hours and now also pain at the tip of her left shoulder. Her last period was seven weeks ago, and she has light vaginal spotting. She lost her appetite this morning.",
      "Eine 24-jährige Frau hat seit sechs Stunden Schmerzen im linken Unterbauch und jetzt auch an der linken Schulterspitze. Ihre letzte Periode war vor sieben Wochen, sie hat eine leichte vaginale Schmierblutung. Seit heute Morgen hat sie keinen Appetit.",
    ),
    vitals: bi(
      "HR 118/min, BP 94/60 mmHg, RR 20/min, T 37.2 °C. Tender left iliac fossa with guarding",
      "HF 118/min, RR 94/60 mmHg, AF 20/min, T 37,2 °C. Druckschmerz und Abwehrspannung im linken Unterbauch",
    ),
    findings: [
      finding(
        "missed-period",
        bi(
          "Period seven weeks ago and vaginal spotting",
          "Periode vor sieben Wochen und Schmierblutung",
        ),
        true,
        bi(
          "She may be pregnant: ectopic pregnancy must be excluded.",
          "Sie könnte schwanger sein: Eine Extrauteringravidität muss ausgeschlossen werden.",
        ),
      ),
      finding(
        "shoulder-tip",
        bi("Pain at the tip of the shoulder", "Schmerz an der Schulterspitze"),
        true,
        bi(
          "Referred pain from blood irritating the diaphragm.",
          "Fortgeleiteter Schmerz durch Blut, das das Zwerchfell reizt.",
        ),
      ),
      finding(
        "tachycardia-hypotension",
        bi("Tachycardia and low blood pressure", "Tachykardie und niedriger Blutdruck"),
        true,
        bi(
          "Signs of intra-abdominal bleeding: haemodynamically unstable patients go straight to emergency care.",
          "Zeichen einer intraabdominellen Blutung: Hämodynamisch instabile Patientinnen gehören sofort in die Notaufnahme.",
        ),
      ),
      finding(
        "anorexia",
        bi("Loss of appetite", "Appetitlosigkeit"),
        false,
        bi(
          "Non-specific; common in appendicitis and many other causes.",
          "Unspezifisch; häufig bei Appendizitis und vielen anderen Ursachen.",
        ),
      ),
      finding(
        "low-grade-temp",
        bi("Temperature 37.2 °C", "Temperatur 37,2 °C"),
        false,
        bi(
          "No clear fever; not a red flag here.",
          "Kein eindeutiges Fieber; hier kein Warnzeichen.",
        ),
      ),
    ],
    diagnoses: [
      dx("ectopic", bi("Ruptured ectopic pregnancy", "Rupturierte Extrauteringravidität"), true),
      dx(
        "ruptured-cyst",
        bi("Ruptured haemorrhagic ovarian cyst", "Rupturierte hämorrhagische Ovarialzyste"),
      ),
      dx("ovarian-torsion", bi("Ovarian torsion", "Ovarialtorsion"), true),
      dx("appendicitis", bi("Acute appendicitis", "Akute Appendizitis"), true),
      dx("pid", bi("Pelvic inflammatory disease", "Entzündliche Beckenerkrankung (PID)")),
      dx("uti", bi("Urinary tract infection", "Harnwegsinfektion")),
    ],
    topThree: ["ectopic", "ruptured-cyst", "ovarian-torsion"],
    workup: [
      test(
        "pregnancy-test",
        bi(
          "Pregnancy test straight away (urine or serum hCG)",
          "Sofort Schwangerschaftstest (Urin oder Serum-hCG)",
        ),
        bi(
          "Offer a pregnancy test to any woman of reproductive age with these symptoms, even when they are non-specific. With her blood pressure, she needs emergency gynaecological care at the same time.",
          "Jeder Frau im gebärfähigen Alter mit diesen Symptomen einen Schwangerschaftstest anbieten, auch wenn sie unspezifisch sind. Bei ihrem Blutdruck braucht sie gleichzeitig eine gynäkologische Notfallversorgung.",
        ),
      ),
      test(
        "ct-first",
        bi("CT abdomen and pelvis first", "Zuerst CT von Abdomen und Becken"),
        bi(
          "Radiation in a possible pregnancy, and it delays the simplest decisive test.",
          "Strahlung bei möglicher Schwangerschaft, und es verzögert den einfachsten entscheidenden Test.",
        ),
      ),
      test(
        "urine-dip-only",
        bi("Urine dipstick for infection only", "Nur Urinstix auf Infektion"),
        bi("Misses the dangerous diagnosis.", "Übersieht die gefährliche Diagnose."),
      ),
      test(
        "observe-appendicitis",
        bi(
          "Admit under surgery to observe for appendicitis",
          "Chirurgische Aufnahme zur Beobachtung auf Appendizitis",
        ),
        bi(
          "Ectopic pregnancy can look like a gastrointestinal problem; observation without a pregnancy test is unsafe.",
          "Eine Extrauteringravidität kann wie eine gastrointestinale Erkrankung aussehen; Beobachtung ohne Schwangerschaftstest ist unsicher.",
        ),
      ),
    ],
    firstLineWorkupId: "pregnancy-test",
    explanation: bi(
      "A missed period, spotting, one-sided pelvic pain, shoulder-tip pain and shock make a ruptured ectopic pregnancy the leading diagnosis. A ruptured ovarian cyst and ovarian torsion are the other gynaecological emergencies on the list.",
      "Ausgebliebene Periode, Schmierblutung, einseitiger Beckenschmerz, Schulterspitzenschmerz und Schock machen die rupturierte Extrauteringravidität zur führenden Diagnose. Rupturierte Ovarialzyste und Ovarialtorsion sind die anderen gynäkologischen Notfälle auf der Liste.",
    ),
    pearls: [
      bi(
        "Ectopic pregnancy can resemble gastrointestinal conditions or a urinary tract infection.",
        "Eine Extrauteringravidität kann einer gastrointestinalen Erkrankung oder einer Harnwegsinfektion ähneln.",
      ),
      bi(
        "Shoulder-tip pain is less common than abdominal pain, amenorrhoea and bleeding, but it is reported and should raise concern.",
        "Schulterspitzenschmerz ist seltener als Bauchschmerz, Amenorrhoe und Blutung, wird aber beschrieben und sollte aufhorchen lassen.",
      ),
    ],
    sourceIds: ["nice-ng126"],
  },
  {
    id: "surg-pain-out-of-proportion",
    specialty: "acute-surgery",
    title: bi("Severe pain, soft abdomen", "Starker Schmerz, weicher Bauch"),
    stem: bi(
      "A 78-year-old woman with atrial fibrillation stopped her anticoagulant two weeks ago. Four hours ago she developed sudden, severe central abdominal pain. She has vomited and had one loose stool. She is writhing in pain.",
      "Eine 78-jährige Frau mit Vorhofflimmern hat ihr Antikoagulans vor zwei Wochen abgesetzt. Vor vier Stunden bekam sie plötzlich starke zentrale Bauchschmerzen. Sie hat erbrochen und einmal dünnen Stuhl gehabt. Sie windet sich vor Schmerzen.",
    ),
    vitals: bi(
      "HR 124/min irregular, BP 104/66 mmHg, T 37.3 °C. Abdomen soft with only mild tenderness. Lactate at the upper limit of normal",
      "HF 124/min unregelmäßig, RR 104/66 mmHg, T 37,3 °C. Abdomen weich, nur leichter Druckschmerz. Laktat an der oberen Normgrenze",
    ),
    findings: [
      finding(
        "pain-out-of-proportion",
        bi(
          "Severe pain with a soft, barely tender abdomen",
          "Starker Schmerz bei weichem, kaum druckschmerzhaftem Bauch",
        ),
        true,
        bi(
          "Pain out of proportion to the examination is the early hallmark of acute mesenteric ischaemia.",
          "Schmerz, der in keinem Verhältnis zum Untersuchungsbefund steht, ist das frühe Kennzeichen der akuten Mesenterialischämie.",
        ),
      ),
      finding(
        "af-off-anticoagulation",
        bi("Atrial fibrillation, anticoagulant stopped", "Vorhofflimmern, Antikoagulans abgesetzt"),
        true,
        bi(
          "An embolic source: the heart in atrial fibrillation.",
          "Eine Emboliequelle: das Herz bei Vorhofflimmern.",
        ),
      ),
      finding(
        "sudden-onset",
        bi("Sudden onset of severe pain", "Plötzlicher Beginn starker Schmerzen"),
        true,
        bi(
          "Sudden severe abdominal pain suggests a vascular catastrophe or perforation.",
          "Plötzlicher starker Bauchschmerz spricht für eine vaskuläre Katastrophe oder Perforation.",
        ),
      ),
      finding(
        "normal-lactate",
        bi("Lactate at the upper limit of normal", "Laktat an der oberen Normgrenze"),
        false,
        bi(
          "Not reassuring: lactate rises late and is non-specific, so a normal value does not exclude ischaemia.",
          "Nicht beruhigend: Laktat steigt spät und unspezifisch an; ein normaler Wert schließt eine Ischämie nicht aus.",
        ),
      ),
      finding(
        "loose-stool",
        bi("One loose stool", "Einmal dünner Stuhl"),
        false,
        bi(
          "Can happen early in mesenteric ischaemia and invites a wrong diagnosis of gastroenteritis.",
          "Kann früh bei Mesenterialischämie auftreten und zur Fehldiagnose Gastroenteritis verleiten.",
        ),
      ),
    ],
    diagnoses: [
      dx(
        "mesenteric-ischaemia",
        bi("Acute mesenteric ischaemia", "Akute Mesenterialischämie"),
        true,
      ),
      dx(
        "ruptured-aaa",
        bi("Ruptured abdominal aortic aneurysm", "Rupturiertes Bauchaortenaneurysma"),
        true,
      ),
      dx("perforated-ulcer", bi("Perforated peptic ulcer", "Perforiertes peptisches Ulkus"), true),
      dx("pancreatitis", bi("Acute pancreatitis", "Akute Pankreatitis")),
      dx("gastroenteritis", bi("Gastroenteritis", "Gastroenteritis")),
      dx("bowel-obstruction", bi("Small bowel obstruction", "Dünndarmileus")),
    ],
    topThree: ["mesenteric-ischaemia", "ruptured-aaa", "perforated-ulcer"],
    workup: [
      test(
        "ct-angiography",
        bi(
          "CT angiography of the abdomen without delay",
          "CT-Angiographie des Abdomens ohne Verzögerung",
        ),
        bi(
          "CT angiography (or selective angiography) is the diagnostic procedure of choice; prompt use is a key point of the emergency surgery guidelines.",
          "Die CT-Angiographie (oder selektive Angiographie) ist das diagnostische Verfahren der Wahl; ihr rascher Einsatz ist ein Kernpunkt der notfallchirurgischen Leitlinien.",
        ),
      ),
      test(
        "wait-lactate",
        bi("Repeat lactate and image if it rises", "Laktat wiederholen und bei Anstieg Bildgebung"),
        bi(
          "By the time lactate rises, bowel may already be dead.",
          "Wenn das Laktat steigt, kann der Darm bereits nekrotisch sein.",
        ),
      ),
      test(
        "plain-axr",
        bi("Plain abdominal X-ray only", "Nur Abdomenübersicht"),
        bi(
          "Mainly useful to look for other causes such as perforation; it cannot show the vessels.",
          "Vor allem nützlich, um andere Ursachen wie eine Perforation zu suchen; die Gefäße zeigt sie nicht.",
        ),
      ),
      test(
        "endoscopy",
        bi("Upper GI endoscopy", "Ösophagogastroduodenoskopie"),
        bi("Does not answer the question.", "Beantwortet die Frage nicht."),
      ),
    ],
    firstLineWorkupId: "ct-angiography",
    explanation: bi(
      "Sudden severe pain with a soft abdomen in an older patient with atrial fibrillation off anticoagulation is acute mesenteric ischaemia until proven otherwise. A ruptured aortic aneurysm and a perforated ulcer are the other catastrophes to exclude.",
      "Plötzlicher starker Schmerz bei weichem Bauch bei einer älteren Patientin mit Vorhofflimmern ohne Antikoagulation ist bis zum Beweis des Gegenteils eine akute Mesenterialischämie. Rupturiertes Aortenaneurysma und perforiertes Ulkus sind die anderen Katastrophen, die auszuschließen sind.",
    ),
    pearls: [
      bi(
        "Early in mesenteric ischaemia the abdomen is often soft; peritonism comes with infarction.",
        "Früh bei der Mesenterialischämie ist der Bauch oft weich; der Peritonismus kommt mit dem Infarkt.",
      ),
      bi(
        "Serum markers such as lactate rise late, so they help least early on, when the diagnosis matters most.",
        "Serummarker wie Laktat steigen spät an und helfen daher früh, wenn die Diagnose am wichtigsten ist, am wenigsten.",
      ),
    ],
    sourceIds: ["msd-mesenteric-ischemia", "wses-mesenteric-ischemia"],
  },
];

export function vignetteById(id: string): Vignette | undefined {
  return VIGNETTES.find((vignette) => vignette.id === id);
}
