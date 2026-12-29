/**
 * Every page with its own address, without the leading slash. The build writes
 * an HTML file for each one, so GitHub Pages can answer a direct visit
 * (see scripts/github-pages.mjs). `src/routes.test.jsx` keeps it in step with App.jsx.
 */
export const pagePaths = [
  'login',
  'signup',
  'account',
  'newsletter-broadcast',
  'newsletter-subscribe',
  'unsubscribe',
  'admin/approve',
  'learn-more',
  'presentation',
]
