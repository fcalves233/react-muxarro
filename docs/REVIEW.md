# Repo review: open items

Updated 2026-12-24 from the review of 2026-12-15. This file lists only what still needs doing; fixed
items are removed, and the git history records how they were fixed.

Each item gives where the problem is, why it matters and the fix. Items are grouped by when to do
them.

## Now

- **Passwords are stored as unsalted, single-round SHA-256** (`google_scripts/login.js`,
  `computeSha256` in `helpers.js`). A leaked or shared Users sheet can be cracked with lookup tables
  in minutes. Store a random salt per user and hash many rounds (for example 10,000 rounds of
  HMAC-SHA-256 with `Utilities.computeHmacSha256Signature`), then rehash each password on its next
  successful login.
- **`.env.local` is committed** despite the `*.local` ignore rule. It holds only the Apps Script URL,
  which already ships in the public bundle, but the pattern invites real secrets later.
  `git rm --cached .env.local`.
- **Require the CI check on `master`** (GitHub Settings > Branches). CI runs on every pull request, but
  direct pushes and merges are not blocked when "Lint, test and build" fails.

## Next

- **Captcha on subscribe** (`handleSubscribe` in `newsletter_handlers.js`). Only validation and a
  site-wide cap of 30 signups an hour stop abuse, so a script can use up the cap and block real
  signups for the hour. Add a captcha such as Cloudflare Turnstile: site key in the frontend, secret
  in Script Properties, verified with `UrlFetchApp`.
- **Language is local state on every page.** Seven pages and components call `useState('pt')`, so
  English resets on the next page. `LearnMorePage` and `PresentationPage` read
  `document.documentElement.lang` and compare it differently (`'en'` vs `'pt-PT'`). Add a
  `LanguageProvider` saved in `localStorage`, defaulting from `navigator.language`.
- **Document title and meta are set by hand in four places** (`HomePage`, `LearnMorePage`,
  `PresentationPage`, `NewsletterPageLayout`), each also setting `<html lang>`. Add one
  `useDocumentMeta({ title, description })` hook.
- **Six oxlint warnings** fail nothing today: `PresentationPdfViewer.jsx` (3), `VoteResult.jsx`,
  `SiteChrome.jsx` (the unused `logoSrc` export) and `AuthContext.jsx` (`useAuth` exported next to
  the provider; move it to its own file). Fix them, then run `oxlint --deny-warnings` in
  `npm run lint`.
- **Role check outside the context.** `AdminBroadcastLink.jsx` repeats
  `user.role.toLowerCase() !== 'admin'`; use `isAdmin` from `useAuth()`.
- **Claude Code permissions and hook.** Add `.claude/settings.json`: allow `npm run lint`,
  `npm test`, `npm run build`, `npm run dev:mock` and `git status/diff/log`; deny reading
  `.env*.local`; run `oxlint` on edited files after each edit. `/fewer-permission-prompts` can
  generate the allow list.

## Later

### Frontend

- **In-page anchors inside a `HashRouter`.** `href="#why"` turns the route into `/why` and only works
  because the catch-all `*` route renders `HomePage`. A route named `why`, `action` or `home` would
  break the nav. Scroll with an `onClick` handler, or move to `BrowserRouter` (see SEO below).
- **`PresentationPdfViewer.jsx` has 9 state variables and a hand-written JSONP loader**, and
  `pageNumber` is never reset when the document changes. Move the loader into a `usePresentationPdf`
  hook, or remove it with the static PDF below.
- **`copy.jsx` mixes strings and JSX** (bold spans, `className="hl"`), so only developers can edit the
  copy. A test now keeps `pt` and `en` in step; moving the markup to small components or markdown
  would let others edit the text.
- **Stale design references.** `LandscapeDrawing.jsx:1` and `App.css:3` cite `mockups/` files that
  are no longer on `master`. Keep one reference image or HTML file in `docs/design/` and point to it,
  so changes can be compared against the design.

### CSS

- **`App.css` is 1,169 lines for every page.** Split it by page or use CSS modules.
- **26 raw hex colours** in `App.css` and `newsletter.css` sit outside the tokens, and font sizes are
  hard-coded pixels (14 to 19 px) with only a partial type scale. Move them to tokens in
  `index.css`.
- **Duplicate tokens.** `--black`, `--night`, `--paper` and `--share-bg` are all `#2b2b2b`. Fold them
  into the tokens documented in `CLAUDE.md`.
- **Fonts load from Google Fonts with a CSS `@import`**, which blocks first paint and sends each
  visitor's IP to Google. Self-host Anton and Inter (for example with `@fontsource`), with
  `font-display: swap` and a preload for Anton.

### Apps Script backend

- **Sheet columns are magic numbers** (`rows[i][3]`, `getRange(i + 1, 4)`) across the files; one
  added column breaks auth and broadcast. Define a column map per sheet (the layout is in
  `google_scripts/CLAUDE.md`).
- **One session per user.** Logging in on a phone logs out the laptop, because `createSession`
  overwrites the single token column. Store several session hashes per user if this matters.
- **`WEB_APP_URL` in `main.js` is no longer used** (email links use `SITE_URL`). Delete it.
- **No `List-Unsubscribe` header.** `GmailApp` cannot set headers; adding one-click unsubscribe means
  sending through the Gmail advanced service with raw MIME and handling the one-click POST.
- **Deploys are copied by hand** into the Apps Script editor, so nothing ties the live version to a
  commit. Use `clasp` with a committed `.clasp.json` and `appsscript.json`, and a
  `npm run deploy:gas` script.

### Tooling, build and docs

| Item | Today | Change |
| --- | --- | --- |
| Package identity | `package.json` is named `vite-react-starter`, version `0.0.0`. | Rename it (for example `stopmegaresort`). |
| README | Unchanged Vite template text. | Short project README linking to `DOCS.md`. Note that `public/googlebed2ff1394dc94a9.html` is the Search Console token, so nobody deletes it. |
| Types | Plain JS, `checkJs` off. | `// @ts-check` or `checkJs` with JSDoc first; full TypeScript is optional. |
| Formatting | No Prettier or editor config. | Add Prettier (or `oxfmt`) and a `format` script. |
| Bundle size | Main JS chunk about 314 kB with every route loaded up front; the PDF viewer adds a 630 kB chunk and a 1.27 MB worker. | Lazy-load routes with `React.lazy`; see the PDF row. |
| PDF delivery | Each visit makes Apps Script read the PDF from Drive and return Base64 JSONP (about 33% larger). | Put the PDF in `public/` and link to it. This removes `presentation.js`, the JSONP code and `react-pdf`. |
| Postman | Every request hard-codes the production `/exec` URL. | Use a collection variable for the URL. |
| Docs drift | `DOCS.md` says the PDF viewer is on the home page (it is on `/learn-more`). `docs/pages/` has no pages for login, account, learn-more, unsubscribe or admin approval. | Fix DOCS.md; add the missing page files or drop the folder. |
| Hard-coded values | The Drive file ID is copied in `src/presentation.js` and `google_scripts/presentation.js`; the Instagram URL in `campaign.js` carries tracking parameters (`xtok`, `utm_source=qr`). | One source of truth per value; clean the Instagram URL. |

### CI, deployment and repo hygiene

- **Three skip markers** are in use: `[skip-deploy]` (workflow) and the GitHub built-ins `[ci skip]`
  and `[skip ci]` (commit messages). Document one convention in `CLAUDE.md`.
- **`scripts/deploy-dev.mjs` puts the branch name in a shell string**
  (``git commit -q -m "${message}"``), so a branch name with a quote breaks it. Use `execFileSync`
  with an argument array.

### Accessibility, SEO and performance

- **No `og:image` or Twitter card.** Links shared on WhatsApp and Instagram show no picture. Add a
  1200 x 630 image plus `og:image`, `og:locale` (`pt_PT`) and `twitter:card` in `index.html`.
- **Hash routing hides pages from search.** With `HashRouter`, `/#/learn-more` cannot be indexed or
  shared with its own preview. GitHub Pages can serve a `BrowserRouter` app if the build copies
  `index.html` to `404.html`.
- **Only Portuguese is indexable.** The served HTML holds an empty `<div id="root">`, and English
  exists only after a click. Pre-render the home page (for example with `vite-plugin-ssg`).
- **`PresentationPage` loads the Drive iframe with `loading="eager"`** and has no language switch.

### Claude Code setup

- **A "new page" skill** (`.claude/skills/new-page/SKILL.md`): add the route to `App.jsx`, copy in
  both languages, `useDocumentMeta`, a `docs/pages/*.md` file, the sitemap and a test.
