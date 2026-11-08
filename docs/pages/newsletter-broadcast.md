# Newsletter Broadcast Page

- Route: `/newsletter-broadcast` (relative to the Vite base path)
- Component: `src/pages/NewsletterBroadcastPage.jsx`
- Shared layout: `src/components/NewsletterPageLayout.jsx`
- Submission state: `src/hooks/useNewsletterSubmission.js`
- Styles: `src/components/newsletter.css`

The form submits `{ action: "broadcast", subject, body, token }` to the configured Apps Script URL. The body accepts HTML, and Apps Script appends each subscriber's unsubscribe link. The server verifies that the session belongs to an administrator with an unexpired session before sending.

New accounts receive the `user` role. Promote trusted administrators by changing their role in the `Users` sheet. Login, signup, newsletter subscription, and broadcast actions are routed through the same Apps Script deployment and spreadsheet.
