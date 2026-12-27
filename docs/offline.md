# Offline use

MedOS can be installed as an app and keeps working without a connection for what was opened
while online. `CLAUDE.md` §43 (provider-independent hosting) still holds: everything here is a
standard web app manifest and service worker, with no host features.

## What works offline

- Pages opened while online (Study Guides, lecture pages, Today, …) show their last copy.
- The exam simulation of a course whose page was opened online: setting up, taking and marking
  exams, results and drills (see `exam-simulation.md`).
- Question and figure images already seen.

What does not: anything that saves to the server (flashcard reviews, MCQ sessions, notes,
uploads, sync) and pages never opened. A page never opened shows `/offline.html`. The offline
indicator at the bottom of the screen says when the connection is lost and when it returns.

## The pieces

| File                                         | Does                                                                    |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| `src/app/manifest.ts`                        | `/manifest.webmanifest`: name, icons, `start_url` `/today`, standalone. |
| `public/sw.js`                               | The service worker (plain JavaScript, no build step).                   |
| `public/offline.html`                        | The page shown offline for a page never opened.                         |
| `src/components/pwa/service-worker.tsx`      | Registers `/sw.js`, in production builds only.                          |
| `src/components/pwa/offline-indicator.tsx`   | The online/offline status.                                              |
| `src/features/offline/clear-offline-data.ts` | Deletes the private offline copies; called when signing out.            |

The manifest, `/sw.js` and `/offline.html` are public (`src/server/auth/routes.ts`): none holds
study content, the browser fetches the manifest without cookies, and the worker installs before
sign-in.

## Caching strategy

| Requests                                                                          | Strategy                                                   | Cache          |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------- |
| `/_next/static/*` (hashed), `/brand/*`, `/offline.html`                           | Cache first                                                | `medos-static` |
| `/api/study-decks/<course>`                                                       | Network first; last copy offline; 503 JSON with no copy    | `medos-decks`  |
| `/api/resources/<id>/media/<sha256>` (content-addressed)                          | Cache first                                                | `medos-media`  |
| Page navigations                                                                  | Network first; last copy of the page; then `/offline.html` | `medos-pages`  |
| Everything else (POSTs, Server Functions, `/api/auth`, other APIs, other origins) | Not handled: straight to the network                       | —              |

Only complete same-origin `200` responses that are not redirects are kept, so a visit while
signed out (a redirect to the login page) never replaces a page. `/login` and `/signup` are never
kept. A `401`, `403` or `404` for a deck deletes its copy. Each cache keeps a bounded number of
entries, dropping the oldest. A new version of `sw.js` (bump `VERSION`) deletes the caches of the
previous one when it activates.

## Privacy

HTTP responses stay `Cache-Control: private, no-store`; the offline copies live in the service
worker's Cache Storage and in `localStorage` (exam simulations), in this browser profile only.
**Signing out deletes them** (pages, decks, images and saved simulations). Build assets and icons
are kept. A session that simply expires leaves the copies until the next sign-out; anyone with
access to the unlocked browser profile can read them, as with the browser's own history.

## Testing

`src/pwa/service-worker.test.ts` loads `public/sw.js` into a sandbox with an in-memory Cache
Storage and a scripted network and checks routing, install and update, every strategy, the
offline fallbacks and what is never kept. A real install, offline reload and "Add to Home Screen"
need a browser: see the manual checks in the pull request.
