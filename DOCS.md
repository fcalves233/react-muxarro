## TODO

- figure out how to store state (newsletter subscriptions, associtaion partners, conitribution status, etc.)
    - DB (and do we need a backend to manage it?)
    - third parties?

- newsletter
    - add a capthac on subscribe before sending POST

- figure out if there is a way to set up payment through the website using MB way and card numbers/transfers
    - stripe?
    -direct MB way integration?
        - again, do we need a backend for this?

    ## Page Guides

    - [Home page](docs/pages/home.md)
    - [Newsletter subscribe page](docs/pages/newsletter-subscribe.md)
    - [Newsletter broadcast page](docs/pages/newsletter-broadcast.md)


## Newsletter Architecture & Subscriber Management

The newsletter system relies on a zero-cost, serverless architecture utilizing **Google Apps Script (GAS)** as the backend engine and **Google Sheets** as the subscriber database.

### React Website Setup

Set `VITE_NEWSLETTER_SCRIPT_URL` to the deployed Apps Script web app URL ending in `/exec` before building the site. A starting point is provided in `.env.example`. The website sends JSON as a `text/plain` POST in `no-cors` mode to avoid a browser preflight request; the browser cannot read the GAS response, so the interface confirms that the request was handed off, not that background processing succeeded. Subscription confirmation or failure is sent by email.

The `/newsletter-broadcast` page is publicly reachable. The documented GAS endpoint does not authenticate broadcast requests, so anyone with access to the page can trigger a mailing. Restrict broadcast access or add server-side authorization before using this flow for a production subscriber list; a client-side password is not access control.

### API & Endpoint Design

Because Google Apps Script Web Apps expose a single deployment endpoint (`/exec`), request routing relies on explicit action definitions and HTTP method separation based on client context:

| Endpoint Action | HTTP Method | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
| **Subscribe** | `POST` | `{ "action": "subscribe", "email": "..." }` | Registers a new email address asynchronously. |
| **Broadcast** | `POST` | `{ "action": "broadcast", "subject": "...", "body": "..." }` | Triggers a mass newsletter dispatch to active subscribers. |
| **Unsubscribe** | `GET` | `?action=unsubscribe&token=<UUID>` | Validates token and updates subscriber status from email link clicks. |

---

### System Workflows

1. **Async Registration Flow**:
   - The React client issues a `POST` request to the GAS Web App URL.
   - GAS schedules a short-delayed background execution task via `ScriptApp.newTrigger` and returns an immediate `200 OK` response to prevent client timeouts.
   - The background worker appends `[Email, "Subscribed", UUID_Token]` to the Google Sheet and sends a success or failure notification email to the user.

2. **Newsletter Dispatch Flow**:
   - Updates are composed in a Web App interface.
   - Clicking **Broadcast** dispatches a `POST` payload containing the subject and HTML body to GAS.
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

AKfycbw_VC5xwNpse5VW_aHq6V6F8GdiEAn9rbbIEGcsYvzcNyqcyR_3ZgXCgOB6u4SDsHkA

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