## TODO
- auth management
    - delete non admin users after 48 hours of registration if they're not granted admin by an admin

- content:
    - group should decide what the website text content is (current is generic place holder)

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


## Newsletter Architecture & Subscriber Management

The newsletter system relies on a zero-cost, serverless architecture utilizing **Google Apps Script (GAS)** as the backend engine and **Google Sheets** as the subscriber database.

### React Website Setup

Set `VITE_NEWSLETTER_SCRIPT_URL` to the deployed Apps Script web app URL ending in `/exec` before building the site. A starting point is provided in `.env.example`. The website sends JSON as a `text/plain` POST in `no-cors` mode to avoid a browser preflight request; the browser cannot read the GAS response, so the interface confirms that the request was handed off, not that background processing succeeded. Subscription confirmation or failure is sent by email.

The `/newsletter-broadcast` page is publicly reachable. The documented GAS endpoint does not authenticate broadcast requests, so anyone with access to the page can trigger a mailing. Restrict broadcast access or add server-side authorization before using this flow for a production subscriber list; a client-side password is not access control.

### Presentation PDF Viewer

The home page loads the presentation PDF from Google Drive through the Apps Script `presentationPdf` action, then renders it with PDF.js. The request starts only when the viewer approaches the viewport and does not block the rest of the page. If it is still loading after 10 seconds, a link opens the `#/presentation` route, which provides the Google Drive preview as a fallback.

Add `google_scripts/presentation.js` to the existing Apps Script project and update its `main.js` entry point. Deploy a new web app version with **Execute as: Me** and **Who has access: Anyone**. The account deploying the script needs access to the PDF. The project already reads `VITE_NEWSLETTER_SCRIPT_URL` for the newsletter/auth endpoint; configure it to this same deployment URL before building the site. Visitors do not need direct Drive access for the Apps Script PDF viewer. The endpoint itself is public and does not authenticate callers, so use it only for PDFs intended for public access. The separate Drive preview page does require the PDF to be shared as **Anyone with the link — Viewer**.

The PDF is returned as Base64 JSONP so the browser can read the cross-origin Apps Script response without CORS headers. Each viewer load reads and encodes the complete PDF; an 8 MB PDF produces roughly 10.7 MB of Base64 data, so slow connections or Apps Script response limits may cause a failure. The Google Drive preview remains available as a fallback.

### API & Endpoint Design

Because Google Apps Script Web Apps expose a single deployment endpoint (`/exec`), request routing relies on explicit action definitions and HTTP method separation based on client context:

| Endpoint Action | HTTP Method | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
| **Subscribe** | `POST` | `{ "action": "subscribe", "email": "..." }` | Registers a new email address asynchronously. |
| **Broadcast** | `POST` | `{ "action": "broadcast", "subject": "...", "body": "...", "isTest": false }` | Triggers a newsletter dispatch. The website sets `isTest` to `true` when the subject contains "test", case-insensitively. |
| **Unsubscribe** | `GET` | `?action=unsubscribe&token=<UUID>` | Validates token and updates subscriber status from email link clicks. |
| **Presentation PDF** | `GET` | `?action=presentationPdf&callback=<JSONP callback>` | Returns the PDF as Base64 for the home-page PDF.js viewer. |

---

### System Workflows

1. **Async Registration Flow**:
   - The React client issues a `POST` request to the GAS Web App URL.
   - GAS schedules a short-delayed background execution task via `ScriptApp.newTrigger` and returns an immediate `200 OK` response to prevent client timeouts.
   - The background worker appends `[Email, "Subscribed", UUID_Token]` to the Google Sheet and sends a success or failure notification email to the user.

2. **Newsletter Dispatch Flow**:
   - Updates are composed in a Web App interface.
   - Clicking **Broadcast** dispatches a `POST` payload containing the subject and HTML body to GAS. The website automatically sets `isTest: true` if the subject contains "test" in any capitalization (for example, "Test Newsletter").
   - For a test broadcast (`isTest: true`), only subscribed rows with the **TestEnabled** flag enabled are eligible. Without a test subject, the broadcast goes to all subscribed rows.
   - GAS iterates through rows where `Status === "Subscribed"`, appends a dynamic unsubscribe link (`?action=unsubscribe&token=<UUID>`), and dispatches the email via `GmailApp`.

3. **Unsubscribe Processing**:
   - Native email client link clicks trigger an HTTP `GET` request.
   - GAS matches the unique `token` against Column C in the Google Sheet, updates the corresponding `Status` column to `"Unsubscribed"`, and returns a clean HTML confirmation page.

---

### Operational Limits & Constraints

- **Daily Dispatch Ceiling**: Free `@gmail.com` accounts are capped at **100 recipients per 24 hours** via the `GmailApp` API.
- **Privacy & Security**: Tokens are generated using standard 128-bit UUIDs (`Utilities.getUuid()`) to prevent subscriber record enumeration.

### WEB APP DETAILS

https://script.google.com/macros/s/AKfycbw_VC5xwNpse5VW_aHq6V6F8GdiEAn9rbbIEGcsYvzcNyqcyR_3ZgXCgOB6u4SDsHkA/exec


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
    GAS->>Worker: Schedule background execution (~100ms)
    GAS-->>React: Return immediate 200 OK JSON
    React-->>User: Display immediate submission confirmation
    Worker->>Sheet: Append row [email, "Subscribed", token]
    alt Append Success
        Worker->>User: Send "Subscription Confirmed" Email
    else Append Failure
        Worker->>User: Send "Subscription Error" Email
    end
    end

    %% HTTP BROADCAST FLOW
    rect rgb(235, 255, 235)
    note over Admin, User: 2. Broadcast Flow (via Web Interface)
    Admin->>Admin: Draft subject & HTML email content
    Admin->>GAS: POST /exec { action: "broadcast", subject: "...", body: "..." }
    GAS->>Sheet: Read all subscriber rows
    loop For each subscriber row
        alt status === "Subscribed"
            GAS->>GAS: Attach personalized Unsubscribe link
            GAS->>User: Send email via GmailApp API
        else status === "Unsubscribed"
            GAS->>GAS: Skip row
        end
    end
    GAS-->>Admin: Return 200 OK JSON ("Broadcast sent to N subscribers")
    end

    %% UNSUBSCRIBE FLOW
    rect rgb(255, 240, 240)
    note over User, Sheet: 3. Unsubscribe Flow
    User->>GAS: Click email link (GET /exec?action=unsubscribe&token=XYZ)
    GAS->>Sheet: Search Column C for token match
    GAS->>Sheet: Update Column B status to "Unsubscribed"
    GAS-->>User: Render HTML confirmation page
    end

```

## User Auth Architecture

### Google Apps Script Code with Structured Logging

In Google Apps Script (GAS), using `console.warn()` and `console.error()` records structured execution logs in the Google Apps Script **Executions** tab.

### Implementation Architecture Documentation

The `Users` sheet stores one header row (`Email`, `Password Hash`, `Role`, `Session Token Hash`, `Session Expires At`) followed by one account per row. The login endpoint accepts `{"action":"login","email":"…","password":"…"}`; registration accepts `{"action":"signup","email":"…","password":"…"}`. New accounts are assigned the `user` role and are signed in immediately after registration. Sessions expire after 12 hours; only the token hash and expiry are stored in the sheet. Login, signup, admin-access requests, newsletter subscription, and broadcast actions are handled by the same Apps Script web app. An authenticated user can request administrator access; GAS verifies their session and emails all configured admin accounts. The email contains a one-time approval link, valid for 24 hours, that changes the requesting user's role to `admin`. Configure `VITE_NEWSLETTER_SCRIPT_URL` with its deployed web app URL. The auth and newsletter handlers must use the same spreadsheet.

#### System Architecture Overview

The system provides client-side authentication and session routing for a React Single Page Application (SPA) hosted on GitHub Pages, backed by a Google Apps Script (GAS) Web App reading from a Google Sheets database.

```
       ┌────────────────────────────────────────────────────────┐
       │             Browser Client (GitHub Pages)              │
       │                                                        │
       │   ┌────────────────┐            ┌──────────────────┐   │
       │   │   AuthContext  │───────────►│   HashRouter     │   │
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

1. **HashRouter and Single-Page App (SPA) Routing:**
* **Constraint:** GitHub Pages serves static files and returns `404 Not Found` errors when directly reloading deep URL paths (e.g., `[domain.com/dashboard](https://domain.com/dashboard)`) because no server exists to map client-side routes.
* **Implementation:** `HashRouter` formats all internal paths behind the URL hash symbol (e.g., `[domain.com/#/dashboard](https://domain.com/#/dashboard)`). Browsers evaluate everything after `#` locally without sending request paths to the GitHub server, making route transitions and page refreshes work smoothly.


2. **CORS Protocol Handling & Preflight Avoidance:**
* **Constraint:** Google Apps Script Web Apps handle cross-origin execution via HTTP `302 Redirects` to `script.googleusercontent.com`. However, GAS cannot respond to HTTP `OPTIONS` preflight checks. Attempting `Content-Type: application/json` triggers a preflight check and breaks the request.
* **Implementation:** Pass `headers: { 'Content-Type': 'text/plain;charset=utf-8' }` in the React `fetch()` call. This satisfies the browser's "Simple Request" rules, bypassing preflight `OPTIONS` calls while allowing stringified JSON (`JSON.stringify()`) to be passed to and parsed by GAS.


3. **Session Persistence & Route Guarding:**
* **Authentication State:** Managed via `AuthContext` in React and backed up to `localStorage` (persisting user role and session token).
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

    GAS->>GAS: Parse JSON string and hash password
    GAS->>Sheet: Query Users tab for matching email
    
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

The account page only offers an admin-access request to users whose current account role is not `admin`. The client sends `{ "action": "requestAdminAccess", "token": "<session-token>" }` to the shared GAS web app. GAS hashes the session token and matches it against the `Users` sheet, requiring that the session has not expired and that the requester is not already an admin. It gathers the configured admin email addresses from that same sheet.

GAS generates a separate approval token, stores the requester email and a 24-hour expiry in Script Properties under a key derived from the token's hash, and emails all admins an approval button (with a plain-text link as a fallback). The approval URL calls `doGet` with `action=approveAdmin` and the token. GAS hashes the supplied token to locate the stored request, acquires a script lock, checks that the request exists and has not expired, and changes the matching user's role in the `Users` sheet to `admin`. It then deletes the request property so the link cannot be used again. Invalid, expired, missing-user, and already-used links do not change any account role.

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
    alt Missing, invalid, expired, or already-admin session
        GAS-->>App: Return error without sending email
    else Valid non-admin session
        GAS->>Sheet: Read configured admin accounts
        alt No admin accounts configured
            GAS-->>App: Return configuration error
        else Admin recipients found
            GAS->>Props: Store requester email and 24-hour expiry under hashed approval-token key
            GAS->>Mail: Email all admins with one-time approval link
            Mail-->>Admin: Admin access request and approval button
            GAS-->>App: Return request sent
            Admin->>GAS: GET ?action=approveAdmin&token=...
            GAS->>GAS: Acquire script lock and hash approval token
            GAS->>Props: Find pending approval and verify expiry
            alt Token missing, expired, or already used
                GAS-->>Admin: Render invalid/expired link response
            else Valid pending approval
                GAS->>Sheet: Find requester and set role to admin
                GAS->>Props: Delete pending approval
                GAS-->>Admin: Render approval confirmation
            end
        end
    end
```
