# Repo review: open items

Updated 2026-12-29 from the review of 2026-12-15. This file lists only what still needs doing; fixed
items are removed, and the git history records how they were fixed.

Each item gives where the problem is, why it matters and the fix. Items are grouped by when to do
them.

## Later

### Apps Script backend

- **Captcha on subscribe** (`handleSubscribe` in `newsletter_handlers.js`). Only validation and a
  site-wide cap of 30 signups an hour stop abuse, so a script can use up the cap and block real
  signups for the hour. Add a captcha such as Cloudflare Turnstile: site key in the frontend, secret
  in Script Properties, verified with `UrlFetchApp`.
- **Sheet columns are magic numbers** (`rows[i][3]`, `getRange(i + 1, 4)`) across the files; one
  added column breaks auth and broadcast. Define a column map per sheet (the layout is in
  `google_scripts/CLAUDE.md`).
- **One session per user.** Logging in on a phone logs out the laptop, because `createSession`
  overwrites the single token column. Store several session hashes per user if this matters.
- **`WEB_APP_URL` in `main.js` is no longer used** (email links use `SITE_URL`). Delete it.
- **No `List-Unsubscribe` header.** `GmailApp` cannot set headers; adding one-click unsubscribe means
  sending through the Gmail advanced service with raw MIME and handling the one-click POST.
- **The email limit is a fixed 10 per run.** Reading the real quota needs a `MailApp` permission the
  owner cannot grant at the moment. Until then a broadcast to 200 people takes 20 days, and
  confirmation emails are lost once Gmail's daily limit is spent. When it can be granted, restore the
  call in `remainingEmailQuota`, push it, run any function in the Apps Script editor to accept the
  permission, and only then deploy.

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

- **`scripts/deploy-dev.mjs` puts the branch name in a shell string**
  (``git commit -q -m "${message}"``), so a branch name with a quote breaks it. Use `execFileSync`
  with an argument array.

### Accessibility, SEO and performance

- **No `og:image` or Twitter card.** Links shared on WhatsApp and Instagram show no picture. Add a
  1200 x 630 image plus `og:image`, `og:locale` (`pt_PT`) and `twitter:card` in `index.html`.
- **Pages have addresses but not their own preview.** The build writes `learn-more.html` and the
  others as copies of `index.html`, so each has the home page's title, description and canonical
  URL until React runs. Write per-page tags in `scripts/github-pages.mjs` and add the public pages
  to `public/sitemap.xml`.
- **Only Portuguese is indexable.** The served HTML holds an empty `<div id="root">`, and English
  exists only after a click. Pre-render the home page (for example with `vite-plugin-ssg`).
- **`PresentationPage` loads the Drive iframe with `loading="eager"`** and has no language switch.
