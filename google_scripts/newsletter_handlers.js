const BROADCAST_SHEET = "Broadcast";
// A sheet cell holds at most 50,000 characters; the subject and body share one cell as JSON.
const BROADCAST_MAX_CHARS = 45000;
const SUBSCRIBE_HOURLY_CAP = 30;

/**
 * Queues a newsletter signup. Duplicates get the same success reply, so the
 * form cannot be used to find out who is on the list.
 */
function handleSubscribe(email) {
  const sanitizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!isValidEmail(sanitizedEmail)) {
    return errorJSON("invalid-email", "Enter a valid email address.");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return errorJSON("busy", "Signup is busy. Please try again.");
  }

  try {
    const success = responseJSON({ status: "success", message: "Subscription request received successfully" });
    const props = PropertiesService.getScriptProperties();
    const pendingKey = "PENDING_SIGNUP_" + computeSha256(sanitizedEmail);
    if (props.getProperty(pendingKey)) return success;

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toLowerCase() === sanitizedEmail && rows[i][1] === "Subscribed") {
        return success;
      }
    }

    // Apps Script cannot see the visitor's IP, so this caps the whole site.
    const cache = CacheService.getScriptCache();
    const counterKey = "SUBSCRIBE_COUNT_" + Math.floor(Date.now() / 3600000);
    const count = Number(cache.get(counterKey)) || 0;
    if (count >= SUBSCRIBE_HOURLY_CAP) {
      console.warn("[SUBSCRIBE WARNING] Hourly signup cap reached.");
      return errorJSON("rate-limited", "Too many signups right now. Please try again in an hour.");
    }
    cache.put(counterKey, String(count + 1), 3600);

    props.setProperty(pendingKey, sanitizedEmail);
    ensureSignupTrigger(100);
    return success;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Called by POST from the site's unsubscribe page after the person confirms.
 */
function handleUnsubscribe(token) {
  if (typeof token !== "string" || !token) {
    return errorJSON("unsubscribe-invalid", "Invalid or expired unsubscribe link.");
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][2] === token) {
      if (data[i][1] !== "Unsubscribed") {
        sheet.getRange(i + 1, 2).setValue("Unsubscribed");
        sheet.getRange(i + 1, 4).setValue(false);
      }
      return responseJSON({ status: "success", message: "Unsubscribed." });
    }
  }

  return errorJSON("unsubscribe-invalid", "Invalid or expired unsubscribe link.");
}

function handleBroadcast(subject, bodyHtml, token, isTest) {
  const authError = requireAdmin(token);
  if (authError) {
    console.warn("[BROADCAST FAILURE] Unauthorized broadcast request.");
    return authError;
  }

  const cleanSubject = typeof subject === "string" ? subject.trim() : "";
  const cleanBody = typeof bodyHtml === "string" ? bodyHtml.trim() : "";
  if (!cleanSubject || !cleanBody) {
    return errorJSON("missing-fields", "Subject and body required");
  }

  const stored = JSON.stringify({ subject: cleanSubject, body: cleanBody });
  if (cleanSubject.length > 200 || stored.length > BROADCAST_MAX_CHARS) {
    return errorJSON("body-too-large", "The email is too long.");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return errorJSON("busy", "Broadcast is busy. Please try again.");
  }

  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty("BROADCAST_ACTIVE") === "true") {
      console.warn("[BROADCAST FAILURE] A broadcast is already running.");
      return errorJSON("broadcast-active", "A broadcast is still being sent. Wait until it finishes.");
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
    const data = sheet.getDataRange().getValues();
    const testOnly = isTest === true;

    const pendingFlags = [];
    let recipients = 0;
    for (let i = 1; i < data.length; i++) {
      const testEnabled = data[i][5] === true;
      const pending = data[i][1] === "Subscribed" && (!testOnly || testEnabled);
      if (pending) recipients++;
      pendingFlags.push([pending]);
    }

    if (recipients === 0) {
      return errorJSON("no-recipients", "No subscribers match this broadcast.");
    }

    sheet.getRange(2, 4, pendingFlags.length, 1).setValues(pendingFlags);
    getBroadcastSheet().getRange(1, 1).setValue(stored);
    props.deleteProperty("BROADCAST_SUBJECT");
    props.deleteProperty("BROADCAST_BODY");
    props.setProperty("BROADCAST_ACTIVE", "true");
    props.setProperty("LAST_PROCESSED_ROW", "1");

    // Create the daily trigger first: if the first batch fails, the broadcast still resumes.
    ensureDailyTrigger();
    const processed = processBroadcastBatch();

    console.info("[BROADCAST] Started for " + recipients + " recipients (test only: " + testOnly + ").");
    return responseJSON({
      status: "success",
      sent: processed,
      recipients: recipients,
      message: "Broadcast initiated. First batch of " + processed + " of " + recipients + " emails sent."
    });
  } finally {
    lock.releaseLock();
  }
}

function getBroadcastSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  return spreadsheet.getSheetByName(BROADCAST_SHEET) || spreadsheet.insertSheet(BROADCAST_SHEET);
}

/**
 * Returns the queued broadcast. Falls back to the Script Properties used
 * before the Broadcast sheet, for a broadcast that was running during deploy.
 */
function readQueuedBroadcast() {
  const raw = getBroadcastSheet().getRange(1, 1).getValue();
  if (raw) return JSON.parse(raw);

  const props = PropertiesService.getScriptProperties();
  return {
    subject: props.getProperty("BROADCAST_SUBJECT"),
    body: props.getProperty("BROADCAST_BODY")
  };
}
