function processBroadcastBatch() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("BROADCAST_ACTIVE") !== "true") return 0;

  const broadcast = readQueuedBroadcast();
  if (!broadcast.subject || !broadcast.body) {
    console.error("[BROADCAST ERROR] Active broadcast has no subject or body; stopping it.");
    finishBroadcast();
    return 0;
  }

  const startRow = parseInt(props.getProperty("LAST_PROCESSED_ROW") || "1", 10);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
  const data = sheet.getDataRange().getValues();

  // Confirmation and admin emails share the daily quota, so never plan to send more than is left.
  const batchLimit = Math.min(DAILY_BATCH_LIMIT, remainingEmailQuota());
  let sentCount = 0;
  let currentRow = startRow;

  for (currentRow = startRow; currentRow < data.length; currentRow++) {
    if (sentCount >= batchLimit) break;

    const email = data[currentRow][0];
    const status = data[currentRow][1];
    const token = data[currentRow][2];
    const isPending = data[currentRow][3];

    if (status === "Subscribed" && isPending) {
      const unsubscribeLink = escapeHtml(unsubscribePageUrl(token));
      const fullHtml = `
        ${broadcast.body}
        <br><br><hr>
        <p style="font-size: 12px; color: #666;">
          You received this email because you subscribed to campaign updates.
          <a href="${unsubscribeLink}">Unsubscribe here</a>.
        </p>
      `;

      GmailApp.sendEmail(email, broadcast.subject, "", { htmlBody: fullHtml });
      sheet.getRange(currentRow + 1, 4, 1, 2).setValues([[false, new Date()]]);
      sentCount++;
    }
  }

  props.setProperty("LAST_PROCESSED_ROW", currentRow.toString());

  if (currentRow >= data.length) {
    finishBroadcast();
  }

  return sentCount;
}

/**
 * Emails this run may send. Temporary workaround: reading the real quota needs a
 * MailApp permission that the script's owner cannot grant at the moment, so this is
 * a fixed number. Once it can be granted, replace the body with:
 *   return MailApp.getRemainingDailyQuota();
 * Do not add that call before then: code that uses MailApp asks for the permission.
 */
function remainingEmailQuota() {
  return TEMPORARY_EMAIL_LIMIT;
}

function finishBroadcast() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty("BROADCAST_ACTIVE", "false");
  props.deleteProperty("LAST_PROCESSED_ROW");
  props.deleteProperty("BROADCAST_SUBJECT");
  props.deleteProperty("BROADCAST_BODY");
  getBroadcastSheet().getRange(1, 1).clearContent();
  removeDailyTrigger();
}

function ensureDailyTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  const exists = triggers.some(t => t.getHandlerFunction() === "processBroadcastBatch");

  if (!exists) {
    ScriptApp.newTrigger("processBroadcastBatch")
      .timeBased()
      .everyDays(1)
      .atHour(9)
      .create();
  }
}

function removeDailyTrigger() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === "processBroadcastBatch") {
      ScriptApp.deleteTrigger(t);
    }
  });
}

/**
 * Creates the one-off signup trigger unless one is already waiting.
 * Callers must hold the script lock.
 */
function ensureSignupTrigger(afterMs) {
  const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === "processSignupBackground");
  if (!exists) {
    ScriptApp.newTrigger("processSignupBackground")
      .timeBased()
      .after(afterMs)
      .create();
  }
}

function removeSignupTriggers() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "processSignupBackground") {
      ScriptApp.deleteTrigger(t);
    }
  });
}

/**
 * Registers queued signups. The sheet work runs under the script lock so two
 * runs cannot add the same person twice; emails are sent after the lock is released.
 */
function processSignupBackground() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    // The trigger that started this run has fired but stays listed; replace it so the queue is retried.
    console.warn("[SUBSCRIPTION WARNING] Could not acquire lock; retrying in a minute.");
    removeSignupTriggers();
    ensureSignupTrigger(60 * 1000);
    return;
  }

  const confirmations = [];
  try {
    removeSignupTriggers();

    const props = PropertiesService.getScriptProperties();
    const keys = props.getKeys().filter(k => k.startsWith("PENDING_SIGNUP_"));
    if (keys.length === 0) return;

    // Keep signups queued, instead of losing them, when today's email quota is spent.
    const quota = remainingEmailQuota();
    const batch = keys.slice(0, Math.max(0, quota));

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
    const rows = sheet.getDataRange().getValues();
    const rowByEmail = {};
    for (let i = 1; i < rows.length; i++) {
      rowByEmail[String(rows[i][0]).trim().toLowerCase()] = { row: i + 1, status: rows[i][1] };
    }

    const newRows = [];
    batch.forEach(key => {
      const email = String(props.getProperty(key) || "").trim().toLowerCase();
      if (!isValidEmail(email)) return;

      const existing = rowByEmail[email];
      if (existing && existing.status === "Subscribed") return;

      if (existing) {
        sheet.getRange(existing.row, 2).setValue("Subscribed");
      } else {
        newRows.push([email, "Subscribed", Utilities.getUuid()]);
        rowByEmail[email] = { row: -1, status: "Subscribed" };
      }
      confirmations.push(email);
    });

    if (newRows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, 3).setValues(newRows);
    }
    // Only now drop the queue entries, so a failed write leaves them for the next run.
    batch.forEach(key => props.deleteProperty(key));

    if (keys.length > batch.length) {
      console.warn("[SUBSCRIPTION WARNING] Email quota spent; " + (keys.length - batch.length) + " signups wait for the next run.");
      ensureSignupTrigger(60 * 60 * 1000);
    }
  } catch (err) {
    console.error("[SUBSCRIPTION SYSTEM ERROR] Failed to register subscribers:", err.stack || err.toString());
    confirmations.length = 0;
    ensureSignupTrigger(10 * 60 * 1000);
  } finally {
    lock.releaseLock();
  }

  confirmations.forEach(email => {
    try {
      GmailApp.sendEmail(
        email,
        "Subscription Confirmed",
        "Thank you for joining our campaign! You will receive future updates at this address."
      );
    } catch (err) {
      console.error("[SUBSCRIPTION SYSTEM ERROR] Could not send confirmation to " + email + ":", err.stack || err.toString());
    }
  });
}
