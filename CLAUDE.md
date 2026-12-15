# Stop Megaresort Santo Isidoro (stopmegaresort.org)

Campaign site against the Casal do Muxarro mega resort. React 19 + Vite, deployed to
GitHub Pages by `.github/workflows/deploy.yml` on push to `master`. Backend is Google Apps
Script (`google_scripts/`) with Google Sheets as the database. Architecture and API details:
`DOCS.md`. Known problems and planned fixes: `docs/REVIEW.md`.

## Commands

- `npm run dev` | `npm run build` | `npm run lint`
- `npm run deploy:dev`: builds the working tree and force-pushes it to the dev Pages repo
  (uses `.env.staging.local`). Never run it without being asked.
- Apps Script is deployed by hand from the Apps Script editor (no clasp yet). After editing
  `google_scripts/`, remind the user to paste the change and deploy a new web app version.

## Rules

- All user-facing text lives in `src/i18n/copy.jsx` and must exist in BOTH `pt` and `en`.
  Portuguese (pt-PT, not pt-BR) is the default and primary language.
- Never hard-code a colour, font or font size in CSS: use the tokens in `src/index.css`.
  If a token is missing, add it there first.
- Routing is `HashRouter`. In-page anchors (`#why`, `#action`, `#home`) only work because the
  catch-all `*` route renders `HomePage`; do not add routes with those names.
- The only env var is `VITE_NEWSLETTER_SCRIPT_URL`. It is public (it ships in the bundle).
  Never read or print `.env*.local` files.
- `google_scripts/*.js` share one global namespace: no imports, no npm packages. oxlint's
  "unused function" warnings there are false positives (functions are global entry points).
- Respect Apps Script quotas: Gmail 100 emails/day (shared by confirmations, admin mails and
  broadcasts), 20 triggers per script, 6 minutes per run, 9 KB per Script Property value.
- Server-side checks in Apps Script are the only access control. Client role checks are UI only.
- Do not commit `node_modules/`, `dist/` or `.env*.local`.

## Design tokens (`src/index.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--red` | `#e3242b` | stop signs, primary buttons, text selection |
| `--red-strong` | `#c41d23` | button hover |
| `--yellow` | `#ffd400` | highlights, focus outline |
| `--paper` / `--black` | `#2b2b2b` | page, header, footer (dark grey, never pure black) |
| `--surface` | `#383838` | cards, inputs |
| `--surface-border` | `#ffffff33` | card and input borders |
| `--ink` | `#f2f2f2` | body text |
| `--ink-soft` | `#c9c4b8` | secondary text |
| `--line` | `#ffffff24` | dividers |

- Fonts: `--display` is Anton (headings, numbers, stop signs; uppercase).
  `--ui` and `--body` are Inter 400/500/600/700.
- The site is dark only (`color-scheme: dark`).
- Motifs: red octagon stop sign with a white rim (`<Octagon>` in `SiteChrome.jsx`) and the
  drawn landscape SVG (`LandscapeDrawing.jsx`).
- Layout: `.wrap` max width 1180px plus `--gutter` (`clamp(20px, 7vw, 88px)`) each side.
  Breakpoints: 1100, 880, 640, 520px.
- Tone: direct, local, short sentences. Every figure in the copy must have a source in the
  `sources` list in `copy.jsx`.

## Before finishing a change

- `npm run lint` and `npm run build` pass.
- Check both languages and a 375px-wide viewport.
