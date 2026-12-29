# Apps Script backend

These files are uploaded to one Apps Script project with `npm run deploy:gas` and deployed as a web app
(**Execute as: Me**, **Who has access: Anyone**). They are not built or bundled. API and flows:
`DOCS.md`.

## How the code runs

- Every `.js` file shares one global namespace: no `import`, no `export`, no npm packages, and no
  name defined twice (`npm run lint` fails on a duplicate or on a name no file defines).
- Entry points are `doPost` (JSON body, routed on `action` in `main.js`), `doGet`, and functions
  run by triggers (`processSignupBackground`, `processBroadcastBatch`). New POST actions go in the
  `doPost` switch.
- After any change, remind the user to run `npm run deploy:gas` once it is on `master`. Merging alone
  changes nothing live. A newly used Google service also needs authorising again: run any function
  once in the Apps Script editor.
- Never edit code in the Apps Script editor: the next deploy overwrites it.

## Rules

- Replies are JSON from `responseJSON`. Errors use `errorJSON(code, message)`: `code` is a short
  kebab-case key the site translates (`copy.*.errors` in `src/i18n/copy.jsx`, both languages;
  `src/i18n/copy.test.jsx` fails on a missing one). `message` is English, for logs and Postman.
- `session-invalid` signs the user out on the site. Use `findSessionUser(token)` /
  `requireAdmin(token)` for every action that needs a login; these server checks are the only
  access control.
- `doGet` must never change state: email scanners fetch links on arrival. Email links point to
  site pages built from `SITE_URL` (`unsubscribePageUrl`, `adminApprovalPageUrl`), and only the
  page's button POSTs the action.
- Take `LockService.getScriptLock()` around read-then-write sheet work, release it in `finally`,
  and send email after releasing it.
- A one-off `.after()` trigger stays in `getProjectTriggers()` after it fires. Delete it at the
  start of the run, and create one only when none is waiting (`ensureSignupTrigger`).
- Write a row's cells in one `setValues` call where possible: each sheet call is slow.

## Quotas

- Gmail: 100 emails a day, shared by signup confirmations, admin request emails and broadcasts.
  Never plan to send more than `remainingEmailQuota()`; broadcasts send at most 90 a day.
  For now it returns a fixed 10 per run: do not use `MailApp` until the owner can grant its permission.
- 20 triggers per script, 6 minutes per run, 9 KB per Script Property value, 50,000 characters per
  sheet cell.

## Data

| Where | Layout |
| --- | --- |
| `NewsletterSubscribers` sheet | A Email, B Status (`Subscribed`/`Unsubscribed`), C unsubscribe token, D pending for the current broadcast, E last sent, F TestEnabled |
| `Users` sheet | A Email, B password hash (`pbkdf2$<rounds>$<salt>$<hash>`), C role (`user`/`admin`), D session token hash, E session expiry (ms) |
| `Broadcast` sheet | A1: the running broadcast as JSON `{ subject, body }`, cleared when it finishes |
| Script Properties | `PENDING_SIGNUP_<hash>` queued emails, `ADMIN_APPROVAL_<hash>` pending approvals, `ADMIN_REQUEST_AT_<hash>` last request time, `BROADCAST_ACTIVE`, `LAST_PROCESSED_ROW` |
| Script cache | `SUBSCRIBE_COUNT_<hour>` signups this hour (cap 30) |

Columns are read by index (`rows[i][3]`), so adding or moving a column means updating every file
that reads that sheet, and the tests.

## Tests

`tests/apps-script/` runs these files unchanged in Node, with in-memory fakes of the Google
services (`tests/apps-script/harness.js`). Every server rule has a test there: add one for any new
action or rule, and one that fails without the fix for any bug. If the code starts using a Google
service or method the harness does not fake, add it to the harness and, for a new service, to
`GOOGLE_GLOBALS` in `scripts/check-apps-script.mjs`. The fakes are not Google: after a deploy,
check real behaviour against the live sheet.
