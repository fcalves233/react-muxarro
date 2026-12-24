# Repo review: problems, bad patterns and tech debt

Reviewed 2026-12-15.

## Summary

The site works and the React code is small and readable (about 2,900 lines), but the repo has three urgent problems: `node_modules/` (614 files) and `.env.local` are committed, user passwords are stored as unsalted SHA-256, and two email links (admin approval, unsubscribe) act on a plain GET that email link scanners can trigger.

After those, the biggest costs are a broadcast "test mode" that fires on ordinary Portuguese words, newsletter forms that always report success, a language choice that resets on every page, and no tests or lint in CI.

Scope: every tracked file outside `node_modules/`, a local `oxlint` run and a production build. The Apps Script backend was read but not run against the live sheet.

## Bugs and security problems

Twelve problems that cause wrong behaviour today or leave a security hole, highest severity first.

| # | Severity | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| 1 | Critical | `google_scripts/login.js:45`, `helpers.js:6` | Passwords are stored as unsalted, single-round SHA-256. A leaked or shared Users sheet can be cracked with lookup tables in minutes. | Store a random salt per user and hash many rounds (for example 10,000 rounds of HMAC-SHA-256 with `Utilities.computeHmacSha256Signature`). Rehash on next login. |
| 2 | Critical | `main.js:51`, `auth_management.js:160` | Admin approval runs on a GET link. Email security scanners (Outlook Safe Links, corporate gateways) fetch links on arrival, so a request can be approved with no human click. | Make the GET page show a "Confirm" button that POSTs, and require that the approver is a logged-in admin. |
| 3 | High | `newsletter_handlers.js:20` | Unsubscribe also acts on GET, so link scanners can unsubscribe people silently. | Same pattern: GET shows a confirm form; also send a `List-Unsubscribe` header. |
| 4 | High | `NewsletterBroadcastPage.jsx:17` | `isTest = /test/i.test(subject)` sends a test-only broadcast when the subject contains "test". "Contestação" and "Protesto" both contain it, so a real campaign email can silently reach only test users. | Add an explicit "Send as test" checkbox and drop the regex. |
| 5 | High | `useNewsletterSubmission.js:16` | Subscribe and broadcast use `mode: 'no-cors'`, so the UI shows "sent" even when the server rejects the request (expired admin session, bad input, quota). | Use the same `text/plain` POST without `no-cors`, as `AuthContext` already does: Apps Script responses are readable after its redirect. Show the server's real status. |
| 6 | High | `newsletter_handlers.js:1` | Subscribe has no email validation, duplicate check, rate limit or captcha, and every call creates a new time trigger. A script posting in a loop hits the 20-trigger quota, fills Script Properties and spends the 100 emails/day Gmail quota on confirmation mails. | Validate and dedupe on the server, reuse one trigger, add a captcha (already in the DOCS.md TODO list) and a per-hour cap. |
| 7 | High | `auth_management.js:28` | Any logged-in user can request admin access repeatedly. Each request emails every admin, which also spends the shared Gmail quota. | Allow one pending request per user and refuse repeats for 24 hours. |
| 8 | Medium | `newsletter_handlers.js:53` | Starting a broadcast while one is still running resets `LAST_PROCESSED_ROW` and overwrites the subject and body, so the first one silently stops partway. Script Properties also cap a value at 9 KB, so long HTML bodies fail. | Refuse a new broadcast while `BROADCAST_ACTIVE` is true; store the body in a sheet cell or Drive file. |
| 9 | Medium | `newsletter_jobs.js:74` | `processSignupBackground` takes no lock. Two overlapping runs can append the same subscriber twice, who then gets every broadcast twice. | Take a `LockService` lock and skip emails already in the sheet. |
| 10 | Medium | `AuthContext.jsx:136` | `isAuthenticated` is `Boolean(session?.token)` and never re-checks `expiresAt`. A tab left open past the 12-hour expiry still shows admin pages; requests then fail with raw server errors. | Derive `isAuthenticated` from `expiresAt > Date.now()` and log out on expiry or on an auth error from the server. |
| 11 | Medium | `AuthPage.jsx:40`, `AccountPage.jsx:38` | Server messages (English only) and internal codes such as `invalid-response` are shown to users as-is, so Portuguese visitors see English or code words. | Map server error codes to keys in `copy.jsx`. |
| 12 | Low | `HomePage.jsx:36` | Share falls back to `navigator.clipboard.writeText`, which is missing on non-HTTPS and some in-app browsers and throws an unhandled rejection. | Wrap it in `try` and show the URL to copy by hand on failure. |

**Status (24 December 2026):** #2 to #12 are fixed on branch `tech_debt_and_bugs_report_resolve`. #1 (password hashing) is still open. The #6 captcha and the #3 `List-Unsubscribe` header were left out on purpose; the hourly signup cap and the server-side checks cover the abuse case for now. The Apps Script changes take effect only once they are pasted into the editor and deployed as a new version.

**Status, tests and CI:** `node_modules/` is no longer tracked. Vitest tests cover the frontend fixes and the Apps Script rules (run in Node with faked Google services). `npm run lint` also checks the Apps Script files for duplicate and undefined names. CI runs lint, tests and build on every pull request. Two findings along the way: `_oxlintrc.json` was never loaded by oxlint (renamed to `.oxlintrc.json`, so the project rules apply for the first time), and a broadcast started with less than a full batch of email quota left could stay "active" forever with no trigger (fixed). Six existing lint warnings in `PresentationPdfViewer`, `VoteResult`, `SiteChrome` and `AuthContext` remain and do not fail CI.

The vote is on 16 December 2026. After 19:30 that day the countdown switches to "The vote took place", but the hero, intro and event block still invite people to attend. The post-vote copy needs writing.

## Bad patterns and code quality

These do not break anything yet but make each change slower and riskier.

### Frontend

- **Language is local state on every page.** Five pages each call `useState('pt')`, so switching to English resets on the next page. `LearnMorePage` and `PresentationPage` read `document.documentElement.lang` instead, and they compare it differently (`'en'` vs `'pt-PT'`). Move it to a `LanguageProvider` saved in `localStorage`, defaulting from `navigator.language`.
- **Document title and meta are set by hand in three places** (`HomePage`, `LearnMorePage`, `NewsletterPageLayout`), each also setting `<html lang>`. One `useDocumentMeta({ title, description })` hook would cover them.
- **Three copies of the same fetch logic** in `AuthContext.jsx` (`authenticate`, `requestAdminAccess`, `cleanupUsers`), plus a fourth variant in `useNewsletterSubmission.js`, and three files each read `VITE_NEWSLETTER_SCRIPT_URL`. Make one `src/api.js` with `callApi(action, payload)`.
- **Repeated error mapping** in `AccountPage.jsx` (lines 33-39 and 56-62 are identical).
- **The auth context value is a new object each render**, so every consumer re-renders whenever the provider does. Wrap it in `useMemo` (or turn on the React Compiler).
- **Role checks repeat `user.role.toLowerCase() === 'admin'`** in four places. Add `isAdmin` to the context.
- **In-page anchors inside a `HashRouter`.** `href="#why"` turns the route into `/why`. It only works because the catch-all `*` route renders `HomePage`. Any new route named `why`, `action` or `home` would break the nav.
- **`Countdown` rebuilds its interval every tick** because `parts` is in the effect's dependencies. Depend on `target` only and stop the timer when time is up.
- **`PresentationPdfViewer.jsx` is 244 lines with 9 state variables** and a hand-written JSONP loader. `pageNumber` is never reset if the document changes. Moving the loader into a `usePresentationPdf` hook would make it testable.
- **`copy.jsx` mixes strings and JSX** (bold spans, `className="hl"`), so non-developers can't edit the copy and nothing can check it for missing keys. Nothing verifies that `en` and `pt` have the same keys.
- **Stale references:** `LandscapeDrawing.jsx:1` and `App.css:3` point at `mockups/` files deleted in commit 5d67108.

### CSS

- `App.css` is 1,074 lines covering every page; the home-page, presentation and PDF styles all sit in one file. Split it by page or use CSS modules.
- About 25 raw hex colours sit outside the tokens in `index.css` (`#bbb`, `#ddd`, `#999`, `#7a7a7a`, `#6d6d6d`, `#e9e4d8` and eight alpha whites). Font sizes are hard-coded pixel values (14, 15, 16, 17, 19 px) with no type scale.
- `--black`, `--night`, `--paper` and `--share-bg` are all `#2b2b2b`, so the names no longer mean anything distinct.
- Fonts load from Google Fonts with a CSS `@import`, which blocks rendering and sends every visitor's IP to Google. Self-host Anton and Inter (for example with `@fontsource`).

### Apps Script backend

- Sheet columns are magic numbers (`rows[i][3]`, `getRange(i + 1, 4)`) across five files; one added column breaks auth and broadcast. Define a column map per sheet.
- `hashAuthSessionToken` and `computeSha256` are the same function.
- `WEB_APP_URL` is hard-coded and must be edited on each new deployment. `ScriptApp.getService().getUrl()` returns it.
- Each user has a single session: logging in on a phone logs out the laptop.
- The broadcast loop writes two cells per email, one at a time. At 90 emails that is 180 sheet calls and risks the 6-minute execution limit. Batch the writes.

## Tech debt: dependencies, tooling and build

| Item | Today | Change |
| --- | --- | --- |
| Package identity | `package.json` is still named `vite-react-starter`, version `0.0.0`. | Rename it (for example `stopmegaresort`). |
| README | Unchanged Vite template text; says nothing about the campaign, env vars, scripts or deploy. Real docs are in `DOCS.md`. | Replace with a short project README; link to `DOCS.md`. |
| Tests | None. No test runner installed. | Add Vitest + Testing Library; start with `Countdown`, `AuthContext`, `copy.jsx` key parity and the broadcast form. |
| Types | Plain JS, `checkJs` off. | Turn on `// @ts-check` or `checkJs` with JSDoc first; full TypeScript is optional for a site this size. |
| Lint | `oxlint` reports 15 false "unused function" warnings, all in `google_scripts/`, because Apps Script functions are global entry points. Lint is not run in CI. | Ignore or override `google_scripts/` in `_oxlintrc.json`, then add `npm run lint` to the workflow. |
| Formatting | No Prettier or editor config; style is consistent only by habit. | Add Prettier (or `oxfmt`) and a `format` script. |
| Bundle size | Main JS chunk is 305 kB (95 kB gzipped), with every route loaded up front. The PDF viewer adds a 630 kB chunk and a 1.27 MB worker. | Lazy-load routes with `React.lazy`. Consider replacing `react-pdf` with a plain PDF file in `public/` opened in the browser's own viewer. |
| PDF delivery | Every visit makes Apps Script read the PDF from Drive and return it as Base64 JSONP (about 33% larger than the file). DOCS.md already warns about size limits. | Commit the PDF to `public/` (or a release asset) and link to it directly. This also removes `presentation.js` and the JSONP code. |
| Apps Script deploy | Code lives in `google_scripts/` but is copied into the Apps Script editor by hand; nothing ties the deployed version to a commit. | Use `clasp` with a committed `.clasp.json` and `appsscript.json`, and a `npm run deploy:gas` script. |
| Postman | Requests hard-code the production `/exec` URL, and the broadcast requests send no `token`, so they no longer match the API. | Use a Postman variable for the URL; update or delete the broadcast requests. |
| Docs drift | `DOCS.md` says broadcast is unauthenticated and the PDF viewer is on the home page; neither is still true. `docs/pages/` has no pages for login, account or learn-more. | Update DOCS.md; one page file per route or drop the folder. |
| Hard-coded IDs | The Drive file ID is copied in `src/presentation.js` and `google_scripts/presentation.js`; the Instagram URL carries tracking parameters (`xtok`, `utm_source=qr`). | One source of truth per value; clean the Instagram URL. |

## CI, deployment and repo hygiene

The GitHub Pages workflow is sound; the problems are in what the repo tracks and what CI does not check.

- **`node_modules/` is committed: 614 files, including Windows-only native binaries** (`@oxlint/binding-win32-x64-msvc`, `lightningcss-win32-x64-msvc`, `rolldown-binding.win32-x64-msvc.node`) and Vite's `.vite/deps` cache. It was added in the first commit, before `.gitignore`. CI runs `npm ci`, so the copy is never used. Fix: `git rm -r --cached node_modules`, commit. The history still carries it; rewriting history is optional.
- **`.env.local` is committed** despite the `*.local` ignore rule (also added in the first commit). It holds the production Apps Script URL. That URL already ships in the public JS bundle, so the exposure is small, but the pattern invites real secrets later. Fix: `git rm --cached .env.local`.
- **CI only builds.** No lint, no tests, no check that `VITE_NEWSLETTER_SCRIPT_URL` is set. If the repo variable is missing, the site deploys with every form disabled. Add `npm run lint`, `npm test` and a step that fails when the variable is empty.
- **Three different skip markers** are in use: `[skip-deploy]` (workflow), `[ci skip]` and `[skip ci]` (recent commit messages). Only `[skip ci]`/`[ci skip]` are GitHub built-ins; document one convention.
- **No pull-request checks.** The workflow runs on push to `master` only, so a PR is never built before merge. Add a `pull_request` trigger for the build and lint job (without deploy).
- **`scripts/deploy-dev.mjs` builds with `--base=./`** and force-pushes to a separate dev repo. It interpolates the branch name into a shell command (`git commit -m "..."`); a branch name containing a quote breaks it. Use `execFileSync` with an argument array.
- **Hash routing vs SEO.** `index.html` declares a canonical URL and the sitemap lists only `/`. With `HashRouter`, `/#/learn-more` can never be indexed or shared with its own preview. GitHub Pages can serve a `BrowserRouter` app if the build copies `index.html` to `404.html`.
- **Undocumented Google file.** `public/googlebed2ff1394dc94a9.html` is a Search Console token; harmless, but note in the README what it is so nobody deletes it.
- **Branch hygiene.** Work lands as direct commits on `master` (for example 5d67108, 50f2bbc) as well as PRs. Branch protection with the PR check above would stop untested pushes.

## Accessibility, SEO and performance

Accessibility basics are good: labelled forms, `aria-live` status messages, visible focus outlines, reduced-motion support and decorative SVG hidden from screen readers. The gaps are mostly in sharing and loading.

- **No `og:image` or Twitter card.** For a campaign that spreads by WhatsApp and Instagram, links show no picture. Add a 1200 x 630 image plus `og:image`, `og:locale` (`pt_PT`) and `twitter:card`.
- **Unused export:** `logoSrc` in `SiteChrome.jsx` is exported but never imported.
- **Fonts block first paint** (Google Fonts via CSS `@import`, see Bad patterns). Self-hosting with `font-display: swap` and a preload for Anton would speed up first paint on mobile data.
- **Every route ships on first load** (305 kB JS). Login, account, broadcast and the PDF viewer are needed by few visitors; lazy-load them.
- **`PresentationPage` uses `loading="eager"` on a Drive iframe** and has no language switch, so a visitor who switched to English gets whatever `<html lang>` held at the time.
- **`role="timer"` on the countdown** updates every 15 seconds; some screen readers announce timer changes. Add `aria-live="off"` or announce only on load.
- **Language and SEO.** The HTML the server sends holds only an empty `<div id="root">`, and English copy exists only after a click, so search engines see one Portuguese title and description. Pre-rendering the home page (for example `vite-plugin-ssg` or a build-time render) would make the copy indexable.

## Claude Code setup

`CLAUDE.md` at the repo root now holds the project rules and design tokens (colours, fonts, layout, tone). Keep it under about 100 lines and link to `DOCS.md` for depth. Before relying on its token table, tidy `index.css`: fold `--night`, `--share-bg` and the duplicate greys into the documented tokens, and add a type scale (`--fs-sm`, `--fs-md` ...) for the scattered pixel sizes.

Other setup worth adding:

| What | Where | Why |
| --- | --- | --- |
| A nested CLAUDE.md for the backend | `google_scripts/CLAUDE.md` | Apps Script rules (global namespace, quotas, sheet column map, "redeploy a new version after edits") load only when working there. |
| Project permissions | `.claude/settings.json` | Pre-allow `npm run lint`, `npm run build`, `npm run dev`, `git status/diff/log`; deny reading `.env*.local`. That means fewer prompts, and secrets stay out of context. `/fewer-permission-prompts` can generate the list from past sessions. |
| A post-edit hook | `.claude/settings.json` hooks | Run `oxlint` on edited files after each edit so Claude sees lint errors at once. |
| A copy-parity check | `scripts/check-copy.mjs` + a hook or CI step | Fails when a key exists in `pt` but not `en`, giving Claude and people a fast, objective check. |
| A "new page" skill | `.claude/skills/new-page/SKILL.md` | Steps for a route: add to `App.jsx`, copy keys in both languages, `useDocumentMeta`, `docs/pages/*.md`, sitemap. |
| A "run the site" recipe | CLAUDE.md or a skill | Lets `/run` start Vite and screenshot pages so visual changes are checked, not guessed. |
| `/code-review` before merging | habit | The `isTest` regex and the no-cors success message are the kind of bug a review pass flags. |
| Design reference | `docs/design/` | The mockups were deleted from `master` (5d67108) but are still cited in code. Keep one reference image or HTML file so Claude can compare against it. |

## Action plan

Do the first group before the next broadcast; each item is small. Numbers in brackets refer to the Bugs table.

### Now (under an hour each)

- [x] Untrack `node_modules/`.
- [ ] Untrack `.env.local` (`git rm --cached`), commit.
- [x] Replace the subject regex with a "Send as test" checkbox [4].
- [x] Add a confirm step to the admin-approval and unsubscribe GET links [2, 3].
- [ ] Write post-vote copy for 17 December onward.
- [x] Add `CLAUDE.md` with the rules and design tokens.

### Next (this month)

- [ ] Salted, iterated password hashing with rehash on login [1].
- [x] Drop `no-cors` and show the server's real result [5].
- [x] Server-side email validation, dedupe, one trigger and an hourly cap for subscribe [6, 9]. Captcha still to do.
- [x] Rate-limit admin requests; block overlapping broadcasts [7, 8].
- [x] One `api.js` client, expiry-aware auth, translated server errors [10, 11].
- [ ] `LanguageProvider`, `useDocumentMeta`.
- [x] CI: lint, build on PRs, fail on missing env var; ignore `google_scripts/` in oxlint.
- [ ] `.claude/settings.json` permissions and a post-edit lint hook.

### Later

- [ ] Serve the PDF as a static file and remove the JSONP path and `react-pdf`.
- [ ] Lazy-load routes; self-host fonts; add `og:image`.
- [ ] `clasp` for Apps Script deploys; sheet column maps.
- [x] Vitest with first tests; copy-parity check.
- [ ] Fix the six remaining oxlint warnings, then make CI fail on warnings (`oxlint --deny-warnings`).
- [ ] Split `App.css`; replace raw hex values and pixel font sizes with tokens.
- [ ] Rewrite README, update DOCS.md and Postman.
- [ ] Consider `BrowserRouter` + `404.html` and pre-rendering for SEO.
