# Newsletter Subscribe Page

- Route: `/newsletter-subscribe` (relative to the Vite base path)
- Component: `src/pages/NewsletterSubscribePage.jsx`
- Shared layout: `src/components/NewsletterPageLayout.jsx`
- Submission state: `src/hooks/useNewsletterSubmission.js`
- Styles: `src/components/newsletter.css`

The form validates an email address in the browser and submits `{ action: "subscribe", email }` to the configured Apps Script URL. In `no-cors` mode, the page can report that the browser handed off the request but cannot confirm the HTTP result. See the [newsletter architecture](../../DOCS.md#newsletter-architecture--subscriber-management) for endpoint setup and flow details.
