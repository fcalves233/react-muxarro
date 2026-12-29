---
name: new-page
description: Add a new page (route) to the campaign site, with its GitHub Pages file, copy in both languages, styles, test and docs. Use when asked to create a page, screen or route, or to rename or remove one.
---

# Add a page

Read the rules in `CLAUDE.md` first. Before starting, settle these from the request:

- **Path**: lowercase English words with hyphens (`/learn-more`), no trailing slash.
- **Who sees it**: everyone, signed-in users, or admins.
- **Layout**: a form or a short message uses `NewsletterPageLayout`; anything else builds on
  `SiteHeader`, `HeaderTools` and `SiteFooter` from `src/components/SiteChrome.jsx`
  (`LearnMorePage.jsx` is the example).

## Steps

1. **Copy**, in `src/i18n/copy.jsx`, under one key in BOTH `pt` and `en`: at least `title`,
   `description`, `eyebrow`, `heading` and `intro`. Write pt-PT first; it is the main language. Tab
   titles end in `| Muxarro`.
   - Plain strings only, no JSX. Longer texts can use `**bold**`, `*accent*`, `==highlight==` and `\n`,
     but only where the component shows them with `<RichText>`. `NewsletterPageLayout` does so for
     `heading` only.
   - `\u00a0` goes between a number and its noun. Every figure needs a source in `sources`.
2. **Page component**, `src/pages/<Name>Page.jsx`:

   ```jsx
   import NewsletterPageLayout from '../components/NewsletterPageLayout.jsx'
   import { copy } from '../i18n/copy.jsx'
   import { useLanguage } from '../i18n/useLanguage.js'

   function ExamplePage() {
     const { language } = useLanguage()
     const t = copy[language]
     const page = t.examplePage

     return (
       <NewsletterPageLayout
         title={page.title}
         description={page.description}
         eyebrow={page.eyebrow}
         heading={page.heading}
         intro={page.intro}
         backHome={t.newsletterPages.backHome}
       >
         {/* content */}
       </NewsletterPageLayout>
     )
   }

   export default ExamplePage
   ```

   `NewsletterPageLayout` calls `useDocumentMeta` and shows the language switch. A page with its own
   layout must do both itself.
3. **Route**, in two places (`src/routes.test.jsx` fails if they differ):
   - `src/App.jsx`: a `<Route>` above the `*` route, which must stay last. Restricted pages go inside
     `<ProtectedRoute>` or `<ProtectedRoute requiredRole="admin">`. That only hides the page: Apps
     Script must check the session for any data or action.
   - `src/routes.js`: the same path without the leading slash. The build writes `<path>.html` from
     this list. Without it GitHub Pages answers a direct visit with status 404.
4. **Links to it**: `<Link to="/path">`, never `<a href="/path">`, which ignores the `/muxarro-dev/`
   base on the dev site and reloads the page. `<a href="#id">` is only for sections of the same page.
   A page that is opened from a long page may need to scroll to the top (see `LearnMorePage.jsx`).
5. **Styles**, only if the shared ones are not enough: a CSS file next to the component, imported by
   it, with its own media queries. Colours, fonts and font sizes come from tokens in `src/index.css`
   (`src/styles.test.js` checks). `App.css` is for styles every page shares. Turn off animations under
   `prefers-reduced-motion`.
6. **Forms and data**: `useRequest` with `callApi`, or a method on `useAuth()` when the session token
   is needed; `errorMessage(language, error)` for errors. Never act on page load, since email scanners
   open links: show a button that POSTs. A new action also needs a handler in `scripts/mock-api.mjs`.
7. **Test**, `src/pages/<Name>Page.test.jsx`: `renderApp('/path')`, then query by the text in
   `copy.jsx`. Cover what the page does, the English version, and who is turned away if it is
   restricted.
8. **Docs**: `docs/pages/<path>.md` (route, component, styles, what it does), linked from "Page
   Guides" in `DOCS.md`.
9. **Sitemap**: leave `public/sitemap.xml` alone for now. Every page file is a copy of `index.html`,
   whose canonical URL is the home page, so search engines would ignore the entry. If
   `docs/REVIEW.md` no longer lists per-page tags as open, add public pages there; never add account,
   admin or email-link pages.

## Emails that link to the page

`google_scripts/main.js` builds links as `SITE_URL + "#/path?token=…"`, which `LegacyHashRedirect`
sends to the real page. A new link can use `SITE_URL + "path?token=…"` directly, once the page is
live. Remind the user to run `npm run deploy:gas` once it is on `master`.

## Renaming or removing a page

Update every step above. If the old address was public or is in sent emails, keep its entry in
`src/routes.js` and make its route `<Navigate to="/new-path" replace />`. `Navigate` drops the query
string, so pass it on if the old link carried a token.

## Check

- `npm run lint`, `npm test` and `npm run build` pass, and the build wrote `dist/<path>.html`.
- With `npm run dev:mock`: open the address directly, reload, go back; both languages, at 375px and
  desktop width, with no sideways scrolling.
- `npm run deploy:dev` tests it on real GitHub Pages, but ask first. The dev site needs a real
  `VITE_NEWSLETTER_SCRIPT_URL` in `.env.staging.local` for forms and the PDF; that file is the user's
  to edit.
