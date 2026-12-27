# Image occlusion and the EN/DE interface

## Image occlusion

`/flashcards/image-occlusion` (linked from the Flashcards page) turns a diagram
into flashcards by covering its labels.

- **Sets.** A set is one image plus its masks. Each mask is one card.
- **Images.** Start from a bundled diagram or upload a PNG, JPEG, WebP, GIF or
  SVG of up to 1.5 MB. Uploads are shown through `<img>`, so an SVG's scripts
  never run. Only `data:image/…;base64` URLs of those types are accepted back
  from storage.
- **Masks.** Drag on the image to draw a mask, or press _Add mask_. A selected
  mask moves with the arrow keys; Shift and the arrow keys resize it. Masks are
  stored as fractions of the image, so they follow it at any size.
- **Card modes.** _Hide one, guess one_ covers only the label being asked.
  _Hide all, guess one_ covers every label and highlights the one asked.
- **Scheduling.** Every mask has its own schedule from `@medos/fsrs`, the same
  FSRS scheduler and settings as the other flashcards (`review`, `previewDue`,
  `intervalLabel`). Again / Hard / Good / Easy work as in deck review, with
  keys Space then 1–4. A card due again within 20 minutes comes back in the
  same session.
- **Storage.** Sets are kept in this browser's `localStorage`
  (`medos-image-occlusion-v1`), validated with Zod on every read. They are not
  synced to the account, not exported, and not part of course review sessions,
  so review never mixes courses. Moving them to the database is a follow-up
  (a new table and migration).

### Bundled diagrams

Five original schematic drawings, made for MedOS as data
(`apps/web/src/features/image-occlusion/diagrams/`) and drawn as inline SVG:

| Diagram                   | View                         | Notes                                                                        |
| ------------------------- | ---------------------------- | ---------------------------------------------------------------------------- |
| Brachial plexus           | Right side, roots → branches | Posterior divisions dashed; long thoracic and dorsal scapular nerves omitted |
| Circle of Willis          | Inferior view                | MCA, SCA, AICA, PICA shown as branches                                       |
| Cranial nerve nuclei      | Brainstem, dorsal            | Motor nuclei left, sensory right, by functional column; extents approximate  |
| Heart chambers and valves | Frontal                      | Pulmonary trunk in front of the aorta; shapes simplified                     |
| Lumbar spine levels       | Lateral                      | Conus, cauda equina, Tuffier's line, lumbar puncture interspaces             |

Labels follow standard anatomical teaching but were **not checked against a
specific atlas page**. [VERIFY] all labels against the course atlas before
relying on them. Labels whose level varies between people are marked
`verify` and show **[VERIFY]** in the app: conus medullaris (≈ L1–L2),
lumbar puncture (L3–L4 or L4–L5) and Tuffier's line (≈ L4–L5).

German labels use Latin anatomical terms or common German clinical terms.
They are Claude's own translation and have not been reviewed by a native
speaker.

## EN/DE interface language

- `apps/web/src/i18n/catalog.ts` holds every interface string in English and
  German, with `{name}` placeholders and `.one` / `.other` plurals. Tests check
  that both languages have the same keys and placeholders.
- `locale.ts` keeps the choice in `localStorage` (`medos-ui-language`) with the
  same preference store as the theme, and sets `<html lang>`. The server always
  renders English; the choice applies after hydration.
- The EN | DE toggle sits beside Settings at the bottom of the sidebar (hidden
  when the sidebar is collapsed to icons; the mobile menu shows it).
- Translated so far: the main navigation, flashcard review, Question Bank
  recall and image occlusion. Imported study material is never translated.
- Navigation labels are looked up by `href` (`NAV_LABEL_KEYS`), so
  `config/navigation.ts` is unchanged. A destination without a key keeps its
  English label.
- The German strings are Claude's own working translation, not reviewed by a
  native speaker.
