# Clinical calculators

`/calculators` is a workbench of bedside scores. Pick a calculator, fill in the form and the result
updates as you type: the score or value, its band in English or German, red flags, the arithmetic
with your numbers substituted, the source's caveats, and the sources the cut-offs come from.

It is for learning. Nothing is stored or sent anywhere, and no AI is involved.

## Calculators

| Calculator                  | Source of formula and cut-offs                                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Wells DVT                   | MSD Manual table (adapted from Wells et al., JAMA 2006)                                                                         |
| Wells PE                    | Wells et al., Thromb Haemost 2000 (abstract)                                                                                    |
| CHA2DS2-VASc                | Lip et al., Chest 2010; MDCalc calculator 801 for points and thresholds                                                         |
| HAS-BLED                    | Pisters et al., Chest 2010; MDCalc 807 for definitions; ≥ 3 from the 2020 ESC guideline via Chao et al., Eur Heart J Suppl 2020 |
| CURB-65                     | Lim et al., Thorax 2003 (mortality by score); NICE CG191 (risk groups, care setting)                                            |
| qSOFA                       | Sepsis-3, Singer et al., JAMA 2016                                                                                              |
| Child-Pugh                  | MSD Manual Child-Turcotte-Pugh table                                                                                            |
| MELD, MELD-Na, MELD 3.0     | Kim et al., Gastroenterology 2021 (formulas, bounds, rounding; Table 4 cases are the test vectors)                              |
| Anion gap, Winter's formula | MSD Manual, Acid-Base Disorders                                                                                                 |
| Corrected sodium            | Katz 1973 and Hillier 1999, formulas as given by MDCalc; hyponatremia < 136 from the MSD Manual                                 |
| Corrected calcium           | MSD Manual (0.8 mg/dL per g/dL albumin, reference 4.0 g/dL); Payne 1973                                                         |
| Glasgow Coma Scale          | StatPearls, NCBI Bookshelf NBK513298                                                                                            |

Every source has an entry in `apps/web/src/features/clinical-calculators/sources.ts` with its link,
what was taken from it and the date it was checked. The German texts are MedOS's own translation
of these English sources.

Left out because no checked source gave them: an albumin adjustment of the anion gap, mortality
bands for MELD (the MELD result is shown without a risk tone), and any intubation threshold for
the GCS. CHA2DS2-VA (the 2024 ESC variant without sex) is not included.

## Code

- `types.ts`: the result shape (`value`, bilingual `display` and `band`, `redFlags`, `steps`,
  `notes`) and input helpers. Invalid input throws `CalculatorInputError` with a bilingual message.
- One module per area (`thrombosis.ts`, `atrial-fibrillation.ts`, `infection.ts`, `liver.ts`,
  `acid-base.ts`, `neurology.ts`), each a set of pure typed functions.
- `registry.ts` adapts every function to a generic form definition; `workbench.tsx` renders it.

Adding a calculator: write the pure function with its source in the header comment, add the source
to `sources.ts`, register it, and add tests whose expected values come from that source.
