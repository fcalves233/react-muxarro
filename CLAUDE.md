# Stop Megaresort Santo Isidoro (stopmegaresort.org)

Campaign site against the Casal do Muxarro mega resort. React 19 + Vite, deployed to
GitHub Pages by `.github/workflows/deploy.yml` on push to `master`. Backend is Google Apps
Script (`google_scripts/`) with Google Sheets as the database. Architecture, API and testing
details: `DOCS.md`. Known problems and planned fixes: `docs/REVIEW.md`. Apps Script rules:
`google_scripts/CLAUDE.md`.

## Commands

- `npm run dev` | `npm run build`
- `npm run dev:mock`: the site against a fake API (`scripts/mock-api.mjs`). Use it to click through
  forms and take screenshots; plain `npm run dev` talks to the real backend and sends real email.
- `npm run lint`: oxlint, then `scripts/check-apps-script.mjs` (duplicate or undefined names across
  `google_scripts/`).
- `npm test`: Vitest, no network. `frontend` project: `src/**/*.test.{js,jsx}` in jsdom.
  `apps-script` project: `tests/apps-script/`, the real backend files run in Node against faked
  Google services (`tests/apps-script/harness.js`). `npm run test:watch` while working.
  "Vitest failed to find the runner" in every file means the folder was opened as `c:\`, not `C:\`:
  run it from PowerShell, or `cmd //c "cd /d C:\\path\\to\\repo && npm test"` in Git Bash.
- `npm run deploy:dev`: builds the working tree and force-pushes it to the dev Pages repo
  (uses `.env.staging.local`). Never run it without being asked.
- `npm run deploy:gas`: uploads `google_scripts/` with clasp and updates the live backend. Never run it
  without being asked. After editing `google_scripts/`, remind the user to run it once the change is on
  `master`. `npm run deploy:gas -- --check` only compares and changes nothing.

## Rules

- All user-facing text lives in `src/i18n/copy.jsx` and must exist in BOTH `pt` and `en`.
  Portuguese (pt-PT, not pt-BR) is the default and primary language.
- Copy is plain strings, no JSX. Longer texts may use `**bold**`, `*accent*`, `==highlight==` and `\n`,
  shown with `<RichText>`.
- Read the language with `useLanguage()` (`src/i18n/useLanguage.js`), never local state, and set the
  page title and description with `useDocumentMeta({ title, description })`.
- `npm run lint` fails on warnings too (`oxlint --deny-warnings`).
- Never hard-code a colour, font or font size in CSS: use the tokens in `src/index.css`.
  If a token is missing, add it there first (`src/styles.test.js` fails otherwise).
- Styles shared by every page go in `src/App.css`; a page's or component's own styles go in a CSS file
  next to it, imported by it.
- Routing is `BrowserRouter` with `basename={import.meta.env.BASE_URL}`. GitHub Pages has no rewrite
  rules, so the build writes one HTML file per page plus `404.html` (`scripts/github-pages.mjs`). A new
  route also goes in `src/routes.js` (`src/routes.test.jsx` fails otherwise).
- To add, rename or remove a page, follow the `new-page` skill (`.claude/skills/new-page/SKILL.md`).
- Old links use `/#/path?token=…` (sent emails, and `google_scripts/main.js` still builds them).
  `LegacyHashRedirect` must keep sending them to the real page.
- The only env var is `VITE_NEWSLETTER_SCRIPT_URL`. It is public (it ships in the bundle).
  Never read or print `.env*.local` files.
- `google_scripts/*.js` share one global namespace: no imports, no npm packages. See
  `google_scripts/CLAUDE.md`.
- Respect Apps Script quotas: Gmail 100 emails/day (shared by confirmations, admin mails and
  broadcasts), 20 triggers per script, 6 minutes per run, 9 KB per Script Property value.
- Server-side checks in Apps Script are the only access control. Client role checks are UI only.
- API calls go through `callApi` in `src/api.js` (or `callWithSession` in `AuthContext` when they
  need the token). Never `fetch` the backend directly or use `mode: 'no-cors'`.
- Show errors with `errorMessage(language, error)` from `src/i18n/errors.js`, never `error.message`:
  server messages are English only. A new error code needs an entry in `copy.*.errors` in both
  languages (`src/i18n/copy.test.jsx` fails otherwise).
- A GET link must never change state (email scanners open links). Links in emails open a site page
  with a button that POSTs.
- To merge without deploying, put `[skip-deploy]` in the commit message that lands on `master`. Never
  use `[skip ci]` or `[ci skip]`: the required check then never runs and the pull request stays blocked.
- Do not commit `node_modules/`, `dist/` or `.env*.local`.

## Design tokens (`src/index.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--red` | `#e3242b` | stop signs, primary buttons, text selection |
| `--red-strong` | `#c41d23` | button hover |
| `--yellow` | `#ffd400` | highlights, focus outline |
| `--black` | `#2b2b2b` | header, footer, text on yellow (dark grey, never pure black) |
| `--paper` | `var(--black)` | page background |
| `--surface` | `#383838` | cards, inputs |
| `--surface-border` | `#ffffff33` | card and input borders |
| `--ink` | `#f2f2f2` | body text |
| `--ink-soft` | `#c9c4b8` | secondary text |
| `--line` | `#ffffff24` | dividers |
| `--line-strong` | `#ffffff80` | outlined controls, ticket divider |

Font sizes: `--text-2xs` to `--text-lg` (12 to 19px) for Inter, one named token per Anton heading.

- Fonts: `--display` is Anton (headings, numbers, stop signs; uppercase).
  `--ui` and `--body` are Inter (variable). Both are self-hosted from `@fontsource`; Anton is preloaded
  in `index.html`.
- The site is dark only (`color-scheme: dark`).
- Reference picture of the home page: `docs/design/home.png`. Replace it when the design changes.
- Motifs: red octagon stop sign with a white rim (`<Octagon>` in `SiteChrome.jsx`) and the
  drawn landscape SVG (`LandscapeDrawing.jsx`).
- Layout: `.wrap` max width 1180px plus `--gutter` (`clamp(20px, 7vw, 88px)`) each side.
  Breakpoints: 1100, 880, 640, 520px.
- Tone: direct, local, short sentences. Every figure in the copy must have a source in the
  `sources` list in `copy.jsx`.

## Tests

- A bug fix comes with a test that fails without the fix. New server behaviour gets a test in
  `tests/apps-script/`; new UI behaviour gets one next to the component.
- Frontend tests: `mockApi({ action: (payload) => reply })` from `src/test/mockApi.js` for the
  backend, `storeSession()` for a logged-in user, `renderApp(path)` to render a route. Query by the
  text in `copy.jsx` (for example `copy.pt.errors['rate-limited']`), not by hard-coded strings.
- Apps Script tests: `createBackend()`, then `backend.post({ action, ... })`, `backend.get(params)`,
  `backend.run('triggerName')`, `backend.advance(ms)` or `backend.nextDay()`. If the backend starts
  using a new Google service, fake it in `harness.js` and add it to `GOOGLE_GLOBALS` in
  `scripts/check-apps-script.mjs`.

## Before finishing a change

- `npm run lint`, `npm test` and `npm run build` pass (CI runs the same on every pull request).
- Check both languages and a 375px-wide viewport, with `npm run dev:mock` when forms are involved.
