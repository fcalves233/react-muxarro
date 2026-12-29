## TODO

- content:
    - integrate the letter and e-signatures

- newsletter
    - add a captcha on subscribe before sending POST

- figure out if there is a way to set up payment through the website using MB way and card numbers/transfers for free
    - stripe?
    - direct MB way integration?
        - again, do we need a backend for this?
    - maybe just a "referencia de pagamento" page


## Page Guides

- [Home page](docs/pages/home.md)
- [Newsletter subscribe page](docs/pages/newsletter-subscribe.md)
- [Newsletter broadcast page](docs/pages/newsletter-broadcast.md)


## Testing and CI

`npm test` runs Vitest in two projects. Neither uses the network or the real backend, so the results are the same on every run.

- **frontend** (`src/**/*.test.{js,jsx}`, jsdom, Testing Library). `src/test/setup.js` makes any unmocked `fetch` fail. `mockApi()` in `src/test/mockApi.js` fakes the Apps Script API per action and records what was sent. `renderApp(path)` in `src/test/renderApp.jsx` renders the whole app at a route and reports the current path.
- **apps-script** (`tests/apps-script/*.test.js`, Node). `tests/apps-script/harness.js` loads every `google_scripts/*.js` file into one `vm` context (the same shared namespace Apps Script uses) with in-memory fakes of the sheet, Script Properties, cache, locks, triggers, Gmail with a daily quota, `Utilities` and a clock you can move. Tests call the real `doPost`/`doGet` and run triggers by name. The fakes follow Google's documented behaviour, but they are not Google: quotas, real cell types and delivery still need checking after a deploy.

On Windows, start the tests from a folder written with a capital drive letter (`C:\Users\...`). From `c:\Users\...`, which some editors and shells use, Vitest loads itself twice and every file fails with "Vitest failed to find the runner". `cd C:\path\to\repo` in PowerShell or cmd fixes it.

`npm run lint` runs oxlint with `--deny-warnings` (config in `.oxlintrc.json`), so a warning fails it too, and then `scripts/check-apps-script.mjs`. That script fails when a top-level name is defined in two Apps Script files, or when the joined files use a name nothing defines. The copy test (`src/i18n/copy.test.jsx`) fails when `pt` and `en` differ in keys or types, or when an error code has no translation.

`npm run dev:mock` runs the site against `scripts/mock-api.mjs` instead of the real backend (`.env.mock` overrides `.env.local`). The mock's header comment lists the inputs that trigger each error path.

The workflow `.github/workflows/deploy.yml` runs `npm ci`, lint, tests and build on every pull request and on push to `master`. Building for Pages and deploying run only on `master`, after the checks pass, and fail if the `VITE_NEWSLETTER_SCRIPT_URL` repository variable is empty. The "Branch protection" ruleset (Settings > Rules > Rulesets) requires a pull request and a passing `Lint, test and build` check on `master`.


## Newsletter Architecture & Subscriber Management

The newsletter system relies on a zero-cost, serverless architecture utilizing **Google Apps Script (GAS)** as the backend engine and **Google Sheets** as the subscriber database.

### React Website Setup

Set `VITE_NEWSLETTER_SCRIPT_URL` to the deployed Apps Script web app URL ending in `/exec` before building the site. A starting point is provided in `.env.example`. To work on the UI without the real backend, use `npm run dev:mock` (see Testing and CI).

Every call goes through `callApi(action, payload)` in `src/api.js`. It sends JSON as a `text/plain` POST, which avoids a browser preflight request, and reads the JSON reply after Apps Script's redirect, so forms show the server's real result. Error replies carry a stable `code` (`{ status: "error", code, message }`, built by `errorJSON` in `google_scripts/helpers.js`). The frontend shows the translated text for that code from `copy[language].errors`; `message` stays in English for logs and Postman. Add any new code to both languages.

The `/newsletter-broadcast` page is behind an admin-only route, and GAS checks the admin session token on every broadcast. A `session-invalid` code signs the user out (see `callWithSession` in `AuthContext.jsx`).

**No GET request changes state.** Email security scanners fetch links when a message arrives, so the unsubscribe and admin-approval links in emails open pages on the site (`/unsubscribe?token=…` and `/admin/approve?token=…`; emails use the older `/#/…` form, which the site redirects), and only a button on those pages sends the POST that acts. The GAS `doGet` handlers for `unsubscribe` and `approveAdmin` remain only for links in emails sent before this change: they show a link to the site page and change nothing. `SITE_URL` in `google_scripts/main.js` sets the site address used in emails.

### Presentation PDF Viewer

The home page loads the presentation PDF from Google Drive through the Apps Script `presentationPdf` action, then renders it with PDF.js. The request starts only when the viewer approaches the viewport and does not block the rest of the page. If it is still loading after 10 seconds, a link opens the `/presentation` route, which provides the Google Drive preview as a fallback.

Add `google_scripts/presentation.js` to the existing Apps Script project and update its `main.js` entry point. Deploy a new web app version with **Execute as: Me** and **Who has access: Anyone**. The account deploying the script needs access to the PDF. The project already reads `VITE_NEWSLETTER_SCRIPT_URL` for the newsletter/auth endpoint; configure it to this same deployment URL before building the site. Visitors do not need direct Drive access for the Apps Script PDF viewer. The endpoint itself is public and does not authenticate callers, so use it only for PDFs intended for public access. The separate Drive preview page does require the PDF to be shared as **Anyone with the link — Viewer**.

The PDF is returned as Base64 JSONP so the browser can read the cross-origin Apps Script response without CORS headers. Each viewer load reads and encodes the complete PDF; an 8 MB PDF produces roughly 10.7 MB of Base64 data, so slow connections or Apps Script response limits may cause a failure. The Google Drive preview remains available as a fallback.

### API & Endpoint Design

Because Google Apps Script Web Apps expose a single deployment endpoint (`/exec`), request routing relies on explicit action definitions and HTTP method separation based on client context:

| Endpoint Action | HTTP Method | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
| **Subscribe** | `POST` | `{ "action": "subscribe", "email": "..." }` | Validates and queues an email address. Duplicates get the same success reply. Capped at 30 signups an hour for the whole site. |
| **Unsubscribe** | `POST` | `{ "action": "unsubscribe", "unsubscribeToken": "<UUID>" }` | Sent by the site's `/unsubscribe` page after the person confirms. |
| **Broadcast** | `POST` | `{ "action": "broadcast", "token": "...", "subject": "...", "body": "...", "isTest": false }` | Admin only. Starts a newsletter dispatch. `isTest` comes from the "Send to test subscribers only" checkbox. Refused with `broadcast-active` while another broadcast is still sending. |
| **Request admin access** | `POST` | `{ "action": "requestAdminAccess", "token": "..." }` | Emails the admins. One request per user per 24 hours (`request-pending`). |
| **Read admin approval** | `POST` | `{ "action": "getAdminApproval", "token": "...", "approvalToken": "..." }` | Admin only. Returns the requester's email and the link expiry for the approval page. |
| **Approve admin** | `POST` | `{ "action": "approveAdmin", "token": "...", "approvalToken": "..." }` | Admin only. Gives the requester the admin role. |
| **Legacy email links** | `GET` | `?action=unsubscribe&token=…`, `?action=approveAdmin&token=…` | Read-only page that links to the matching site page. |
| **Presentation PDF** | `GET` | `?action=presentationPdf&callback=<JSONP callback>` | Returns the PDF as Base64 for the home-page PDF.js viewer. |

---

### System Workflows

1. **Async Registration Flow**:
   - The React client issues a `POST` request to the GAS Web App URL.
   - GAS validates the email, ignores it if it is already subscribed or queued, applies the hourly cap, stores it as `PENDING_SIGNUP_<hash of email>` in Script Properties and creates the background trigger only if none is waiting. It replies at once to prevent client timeouts.
   - The background worker takes the script lock, appends `[Email, "Subscribed", UUID_Token]` for new addresses (or sets an unsubscribed row back to `Subscribed`), skips addresses already subscribed, and only then removes the queue entries. Confirmation emails are sent after the lock is released. When the day's email quota is spent, the remaining signups stay queued and a trigger retries an hour later.

2. **Newsletter Dispatch Flow**:
   - Updates are composed in a Web App interface.
   - Clicking **Broadcast** dispatches a `POST` payload containing the admin token, subject, HTML body and `isTest` to GAS. `isTest` is the "Send to test subscribers only" checkbox; a send to everyone asks for confirmation first.
   - For a test broadcast (`isTest: true`), only subscribed rows with the **TestEnabled** flag (column F) set are eligible. Otherwise the broadcast goes to all subscribed rows.
   - GAS refuses a new broadcast while `BROADCAST_ACTIVE` is `true`. It stores the subject and body as JSON in cell A1 of the `Broadcast` sheet (created automatically; a cell holds up to 50,000 characters, unlike the 9 KB Script Property limit) and clears it when the broadcast finishes.
   - GAS sends up to 90 emails per day (fewer when confirmation and admin emails have used part of the daily quota), starting at once and then from a daily 9:00 trigger. The trigger is created before the first batch, so a failed first batch still resumes the next day. Each email ends with a link to the site's unsubscribe page (`#/unsubscribe?token=<UUID>`).

3. **Unsubscribe Processing**:
   - The email link opens the site's `#/unsubscribe?token=<UUID>` page, which changes nothing on its own.
   - The person presses **Unsubscribe**; the page POSTs `{ action: "unsubscribe", unsubscribeToken }`.
   - GAS matches the token against Column C, sets `Status` to `"Unsubscribed"` and clears the pending flag, so a running broadcast skips them.

---

### Operational Limits & Constraints

- **Daily Dispatch Ceiling**: Free `@gmail.com` accounts are capped at **100 recipients per 24 hours** via the `GmailApp` API.
- **Privacy & Security**: Tokens are generated using standard 128-bit UUIDs (`Utilities.getUuid()`) to prevent subscriber record enumeration.

### WEB APP DETAILS

The deployment the live site uses (checked 2026-12-29):

https://script.google.com/macros/s/AKfycbwjxCUyxx3HQzAnHS5F9N3zo61WtNWy80diF1u06O67d1v01OqHKjiEWE1Gdn4MsfJG/exec

The `VITE_NEWSLETTER_SCRIPT_URL` repository variable (Settings > Secrets and variables > Actions > Variables) decides which one the site is built with. Update this section, and `DEPLOYMENT_ID` in `scripts/deploy-gas.mjs`, when a new deployment changes the address.

### Deploying the backend

`npm run deploy:gas` (`scripts/deploy-gas.mjs`) uploads `google_scripts/` with [clasp](https://github.com/google/clasp) and updates the deployment above, so its address stays the same. It stops if there are uncommitted changes, if the commit is not on `origin/master`, or if lint or tests fail. After uploading, it downloads the project again and deploys only if it matches the commit. The commit hash and title become the deployment's description: `npx clasp list-deployments` shows which commit is live.

`npm run deploy:gas -- --check` compares `google_scripts/` with the Apps Script project and changes nothing.

To roll back, find the version number with `npx clasp list-versions` and run `npx clasp update-deployment <deployment id> -V <version> -d "Roll back to version <version>"`.

Setup on a new computer: `npm ci`, turn on the Apps Script API at https://script.google.com/home/usersettings, then `npx clasp login` with the account that owns the script. The login is saved in `.clasprc.json` in your home folder; never commit it. `.clasp.json` (which project to upload to) and `google_scripts/appsscript.json` (the project's settings) are committed.


### Diagram


```mermaid

sequenceDiagram
    autonumber
    actor User as Supporter (Browser)
    participant React as React App (GitHub Pages)
    participant GAS as Apps Script (Web App)
    participant Worker as GAS Background Task
    participant Sheet as Google Sheet DB
    actor Admin as Campaign Manager (Web UI)

    %% ASYNC SIGNUP FLOW
    rect rgb(235, 245, 255)
    note over User, Worker: 1. Async Signup Flow
    User->>React: Submit email form
    React->>GAS: POST /exec { action: "subscribe", email: "..." }
    alt Invalid email or hourly cap reached
        GAS-->>React: { status: "error", code }
        React-->>User: Show translated error
    else Valid
        GAS->>GAS: Queue email unless already subscribed or queued
        GAS->>Worker: Create trigger (~100ms) if none is waiting
        GAS-->>React: { status: "success" }
        React-->>User: Display submission confirmation
        Worker->>Sheet: Under lock: append new rows, skip duplicates
        Worker->>User: Send "Subscription Confirmed" Email
    end
    end

    %% HTTP BROADCAST FLOW
    rect rgb(235, 255, 235)
    note over Admin, User: 2. Broadcast Flow (via Web Interface)
    Admin->>Admin: Draft subject & HTML email content
    Admin->>GAS: POST /exec { action: "broadcast", token, subject, body, isTest }
    alt Not an admin session, or a broadcast is still running
        GAS-->>Admin: { status: "error", code }
    end
    GAS->>Sheet: Mark pending rows, store subject and body in Broadcast sheet
    loop For each subscriber row (up to 90 a day)
        alt status === "Subscribed"
            GAS->>GAS: Attach personalized Unsubscribe link
            GAS->>User: Send email via GmailApp API
        else status === "Unsubscribed"
            GAS->>GAS: Skip row
        end
    end
    GAS-->>Admin: { status: "success", sent, recipients }
    end

    %% UNSUBSCRIBE FLOW
    rect rgb(255, 240, 240)
    note over User, Sheet: 3. Unsubscribe Flow
    User->>React: Open email link (#/unsubscribe?token=XYZ)
    React-->>User: Show confirm button (nothing changed yet)
    User->>React: Press "Unsubscribe"
    React->>GAS: POST /exec { action: "unsubscribe", unsubscribeToken: "XYZ" }
    GAS->>Sheet: Search Column C for token match
    GAS->>Sheet: Update Column B status to "Unsubscribed"
    GAS-->>React: { status: "success" }
    React-->>User: Show confirmation
    end

```

## User Auth Architecture

### Google Apps Script Code with Structured Logging

In Google Apps Script (GAS), using `console.warn()` and `console.error()` records structured execution logs in the Google Apps Script **Executions** tab.

### Implementation Architecture Documentation

The `Users` sheet stores one header row (`Email`, `Password Hash`, `Role`, `Session Token Hash`, `Session Expires At`) followed by one account per row. The login endpoint accepts `{"action":"login","email":"…","password":"…"}`; registration accepts `{"action":"signup","email":"…","password":"…"}`. New accounts are assigned the `user` role and are signed in immediately after registration. Passwords are stored as `pbkdf2$<rounds>$<salt>$<hash>`: PBKDF2-HMAC-SHA256 over the SHA-256 of the password, with a random salt per account. Sessions expire after 12 hours; only the token hash and expiry are stored in the sheet. Login, signup, admin-access requests, newsletter subscription, and broadcast actions are handled by the same Apps Script web app. An authenticated user can request administrator access; GAS verifies their session and emails all configured admin accounts. The email contains a one-time approval link, valid for 24 hours, that changes the requesting user's role to `admin`. Configure `VITE_NEWSLETTER_SCRIPT_URL` with its deployed web app URL. The auth and newsletter handlers must use the same spreadsheet.

#### System Architecture Overview

The system provides client-side authentication and session routing for a React Single Page Application (SPA) hosted on GitHub Pages, backed by a Google Apps Script (GAS) Web App reading from a Google Sheets database.

```
       ┌────────────────────────────────────────────────────────┐
       │             Browser Client (GitHub Pages)              │
       │                                                        │
       │   ┌────────────────┐            ┌──────────────────┐   │
       │   │   AuthContext  │───────────►│  BrowserRouter   │   │
       │   └───────┬────────┘            │ (Route Guards)   │   │
       │           │                     └──────────────────┘   │
       └───────────┼────────────────────────────────────────────┘
                   │ 
                   │  1. Simple POST Request
                   │     Content-Type: text/plain;charset=utf-8
                   ▼ 
       ┌────────────────────────────────────────────────────────┐
       │            Google Infrastructure / GAS App             │
       │                                                        │
       │   ┌────────────────┐            ┌──────────────────┐   │
       │   │ script.google  │───────────►│ script.google    │   │
       │   │  (302 Redir)   │            │ usercontent.com  │   │
       │   └────────────────┘            └────────┬─────────┘   │
       │                                          │             │
       │                                 2. Runs doPost()       │
       │                                          │             │
       │                                          ▼             │
       │                                 ┌──────────────────┐   │
       │                                 │ Google Apps      │   │
       │                                 │ Script Web App   │   │
       │                                 └────────┬─────────┘   │
       └──────────────────────────────────────────┼─────────────┘
                                                  │
                                                  │ 3. Read & Verify
                                                  ▼
                                       ┌──────────────────────┐
                                       │  Google Sheets DB    │
                                       │    ("Users" Tab)     │
                                       └──────────────────────┘

```

#### Key Technical Considerations & Constraints

1. **BrowserRouter and Single-Page App (SPA) Routing:**
* **Constraint:** GitHub Pages serves static files and returns `404 Not Found` errors when directly reloading deep URL paths (e.g., `[domain.com/dashboard](https://domain.com/dashboard)`) because no server exists to map client-side routes.
* **Implementation:** The build copies `index.html` to one file per page (`learn-more.html`, `admin/approve.html`), which Pages serves for `/learn-more` and `/admin/approve` with status 200, and to `404.html`, which it serves for any other address (`scripts/github-pages.mjs`, page list in `src/routes.js`). `BrowserRouter` then reads the path. Its `basename` is Vite's `base`: `/` in production and `/muxarro-dev/` on the dev site.
* **Old links:** Until December 2026 the site used `HashRouter`. `LegacyHashRedirect` sends `/#/unsubscribe?token=…` and similar addresses to the real page, so links in emails already sent keep working.


2. **CORS Protocol Handling & Preflight Avoidance:**
* **Constraint:** Google Apps Script Web Apps handle cross-origin execution via HTTP `302 Redirects` to `script.googleusercontent.com`. However, GAS cannot respond to HTTP `OPTIONS` preflight checks. Attempting `Content-Type: application/json` triggers a preflight check and breaks the request.
* **Implementation:** Pass `headers: { 'Content-Type': 'text/plain;charset=utf-8' }` in the React `fetch()` call. This satisfies the browser's "Simple Request" rules, bypassing preflight `OPTIONS` calls while allowing stringified JSON (`JSON.stringify()`) to be passed to and parsed by GAS.


3. **Session Persistence & Route Guarding:**
* **Language:** `LanguageProvider` (`src/i18n/LanguageProvider.jsx`) holds the site language for every page and saves it in `localStorage` (`muxarro.language`). A first visit starts in English only when `navigator.language` is English; otherwise Portuguese. The provider sets `<html lang>`; pages read the language with `useLanguage()` and set their title and description with `useDocumentMeta({ title, description })`.
* **Authentication State:** Managed via `AuthContext` in React (`useAuth()` lives in `src/auth/useAuth.js`) and backed up to `localStorage` (persisting user role and session token). `isAuthenticated` requires `expiresAt` to be in the future; a timer signs the user out when the 12-hour session expires, and so does any `session-invalid` reply from GAS. The login page then says the session expired and returns the user to the page they came from, query string included.
* **Security Boundary:** Client-side route guards (`ProtectedRoute`) block unauthorized UI access in the client browser. However, **all restricted data read/write calls must execute back to GAS for server-side verification** before accessing Google Sheets resources.



---

### Sequence & Interaction Flow (Mermaid Diagram)

```mermaid

sequenceDiagram
    autonumber
    actor User
    participant App as React App
    participant Auth as AuthContext
    participant GAS as Apps Script Web App
    participant Sheet as Google Sheets

    User->>App: Navigates to protected route
    App->>Auth: Evaluate auth state
    alt User token absent in localStorage
        Auth-->>App: Return Unauthenticated
        App-->>User: Redirect to login route
    end

    User->>App: Enters email and password
    App->>Auth: Submit credentials
    Auth->>GAS: POST exec request with text plain header
    Note over Auth,GAS: Bypasses preflight and sends JSON string

    GAS->>Sheet: Query Users tab for matching email
    GAS->>GAS: Hash password with the stored salt and compare
    
    alt Credentials match
        Sheet-->>GAS: Return matching user row
        GAS->>GAS: Generate token and log success
        GAS-->>Auth: Return success with token and user object
        Auth->>Auth: Save token and user to localStorage
        Auth-->>App: Update state to authenticated
        App-->>User: Navigate to protected page
    else Invalid credentials
        Sheet-->>GAS: Return no match or empty row
        GAS->>GAS: Log login failure warning
        GAS-->>Auth: Return error message
        Auth-->>App: Return failure status
        App-->>User: Render error UI message
    end

```

#### Admin Access Request & Approval Flow

The account page only offers an admin-access request to users whose current account role is not `admin`. The client sends `{ "action": "requestAdminAccess", "token": "<session-token>" }` to the shared GAS web app. GAS hashes the session token and matches it against the `Users` sheet, requiring that the session has not expired and that the requester is not already an admin. A user can send one request per 24 hours: GAS stores the time of the last request in Script Properties (`ADMIN_REQUEST_AT_<hash of email>`) and refuses repeats with `request-pending`, which also protects the shared Gmail quota. It gathers the configured admin email addresses from the `Users` sheet.

GAS generates a separate approval token, stores the requester email and a 24-hour expiry in Script Properties under a key derived from the token's hash, and emails all admins a link to the site's `#/admin/approve?token=…` page. That page is behind an admin-only route, so an admin who is not signed in is sent to the login page and returned there afterwards. Opening the page only reads the request (`getAdminApproval`) to show who is asking. The role changes when the admin presses **Approve**, which POSTs `approveAdmin` with both the approval token and the admin's session token. GAS checks the admin session, acquires a script lock, checks that the request exists and has not expired, and changes the matching user's role in the `Users` sheet to `admin`. It then deletes the request property so the link cannot be used again. Invalid, expired, missing-user, and already-used links do not change any account role, and neither does a link scanner opening the page.

Admins can also run user cleanup from the account page. The client sends `{ "action": "cleanupUsers", "token": "<session-token>" }`; GAS verifies the active admin session and removes non-admin rows from the `Users` sheet. Accounts with a session expiry later than 24 hours ago are preserved, including active sessions and sessions that expired within the last 24 hours. Admin accounts are never removed. Non-admin rows with a missing or invalid session expiry are removed.

```mermaid
sequenceDiagram
    autonumber
    actor User
    actor Admin
    participant App as React Account Page
    participant GAS as Apps Script Web App
    participant Props as Script Properties
    participant Mail as Gmail
    participant Sheet as Users Sheet

    User->>App: Selects "Request administrator access"
    App->>GAS: POST {action: requestAdminAccess, token}
    GAS->>Sheet: Hash token and find active user session
    alt Missing, invalid, expired, or already-admin session, or a request in the last 24 hours
        GAS-->>App: Return error code without sending email
    else Valid non-admin session
        GAS->>Sheet: Read configured admin accounts
        alt No admin accounts configured
            GAS-->>App: Return configuration error
        else Admin recipients found
            GAS->>Props: Store requester email and 24-hour expiry under hashed approval-token key
            GAS->>Mail: Email all admins a link to #/admin/approve?token=...
            Mail-->>Admin: Admin access request and review link
            GAS-->>App: Return request sent
            Admin->>App: Open link, sign in as admin if needed
            App->>GAS: POST {action: getAdminApproval, token, approvalToken}
            GAS-->>App: Requester email and expiry
            Admin->>App: Press "Approve admin access"
            App->>GAS: POST {action: approveAdmin, token, approvalToken}
            GAS->>GAS: Check admin session, acquire script lock, hash approval token
            GAS->>Props: Find pending approval and verify expiry
            alt Token missing, expired, or already used
                GAS-->>App: Return approval-invalid or approval-expired
            else Valid pending approval
                GAS->>Sheet: Find requester and set role to admin
                GAS->>Props: Delete pending approval
                GAS-->>App: Return success; page shows confirmation
            end
        end
    end
```
