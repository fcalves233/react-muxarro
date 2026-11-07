# Newsletter Broadcast Page

- Route: `/newsletter-broadcast` (relative to the Vite base path)
- Component: `src/pages/NewsletterBroadcastPage.jsx`
- Shared layout: `src/components/NewsletterPageLayout.jsx`
- Submission state: `src/hooks/useNewsletterSubmission.js`
- Styles: `src/components/newsletter.css`

The form submits `{ action: "broadcast", subject, body }` to the configured Apps Script URL. The body accepts HTML, and Apps Script appends each subscriber's unsubscribe link.

**Access warning:** this route is public, and the documented Apps Script handler does not authenticate broadcast requests. Restrict access or add server-side authorization before using it with a production subscriber list. See the [newsletter architecture](../../DOCS.md#newsletter-architecture--subscriber-management).
