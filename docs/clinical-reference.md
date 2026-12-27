# Clinical reference: lab values and DE ↔ EN glossary

A drawer for quick lookups during study, on every signed-in page. Open it with **Reference** in the
top bar or **Alt+L** (Option+L on a Mac); **Esc** closes it. It searches as you type.

## Lab values

High-yield normal values with both of the source's unit columns (conventional and SI), grouped as
the source groups them: serum chemistry, hepatic, lipids, iron studies, endocrine, immunoglobulins,
other serum, arterial blood gases, cerebrospinal fluid, complete blood count, coagulation, other
hematologic and urine.

- **Source:** National Board of Medical Examiners, "Laboratory Values" sheet used in USMLE
  examinations: <https://nbme.org/sites/default/files/2024-12/Laboratory_Reference_Values.pdf>,
  checked 25 December 2026. Every value is copied as the sheet prints it, with its units; none is
  rounded, converted or added.
- These are exam reference ranges. A hospital laboratory reports its own ranges, and those apply
  on the ward.
- Left out of the sheet to keep the list high-yield: FSH, LH, growth hormone, T3 resin uptake,
  thyroidal iodine uptake, 17-hydroxycorticosteroids, 17-ketosteroids, plasma and red cell volume,
  and BMI. They can be added from the same sheet.
- Search also matches common abbreviations (for example Hb, BUN, TSH) and a few German lab names
  (Natrium, Kalium, GOT, GPT). These are search words only, never values.

## Glossary German ↔ English

- **Source of the shipped terms:** Carl von Ossietzky Universität Oldenburg, International Office,
  "Medizinisches Vokabular Deutsch-Englisch" (Stand 05/2020):
  <https://uol.de/fileadmin/io/Incoming/gut-zu-wissen/uni-oldenburg-medizinisches-vokabular-de-en.pdf>,
  checked 25 December 2026. Pairs are copied as the list gives them; exact repeats are kept once.
- Two pairs are left out because the list's English does not match how the German word is usually
  used in clinics: "das Betäubungsmittel" (anaesthetic) and "der Reizhusten" (nervous cough).
- Search works in both languages and with umlauts typed any way (Übelkeit, Uebelkeit, Ubelkeit).
- **Your own terms:** add a German and English pair under the list. They are kept in this browser
  only (`localStorage`), marked "Yours", and can be removed. MedOS never adds translations itself.

## Keyboard

Alt+L is not used anywhere else in MedOS (Alt+Q is Ask AI, Alt+A the selection toolbar, Alt+N the
notebook, Ctrl+K search) and the keyboard study session (PR #5) never uses Alt. While you type in a
field on the page, Alt+L is left alone, because on some layouts it types a character (Option+L is
"@" on a German Mac keyboard); Ctrl+Alt (AltGr) is left alone for the same reason.

## Code

`apps/web/src/features/clinical-reference/`: `lab-values.ts` and `glossary.ts` (data),
`sources.ts` (where each comes from), `logic.ts` (search, own terms, shortcut) and
`clinical-reference.tsx` (the drawer).
