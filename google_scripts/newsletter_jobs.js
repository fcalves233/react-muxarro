function processBroadcastBatch() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("BROADCAST_ACTIVE") !== "true") return 0;

  const subject = props.getProperty("BROADCAST_SUBJECT");
  const bodyHtml = props.getProperty("BROADCAST_BODY");
  const startRow = parseInt(props.getProperty("LAST_PROCESSED_ROW") || "1", 10);

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
  const data = sheet.getDataRange().getValues();

  let sentCount = 0;
  let currentRow = startRow;

  for (currentRow = startRow; currentRow < data.length; currentRow++) {
    if (sentCount >= DAILY_BATCH_LIMIT) break;

    const email = data[currentRow][0];
    const status = data[currentRow][1];
    const token = data[currentRow][2];
    const isPending = data[currentRow][3];

    if (status === "Subscribed" && isPending) {
      const unsubscribeLink = `${WEB_APP_URL}?action=unsubscribe&token=${token}`;
      const fullHtml = `
        ${bodyHtml}
        <br><br><hr>
        <p style="font-size: 12px; color: #666;">
          You received this email because you subscribed to campaign updates.
          <a href="${unsubscribeLink}">Unsubscribe here</a>.
        </p>
      `;

      GmailApp.sendEmail(email, subject, "", { htmlBody: fullHtml });
      sheet.getRange(currentRow + 1, 4).setValue(false);
      sheet.getRange(currentRow + 1, 5).setValue(new Date());
      sentCount++;
    }
  }

  props.setProperty("LAST_PROCESSED_ROW", currentRow.toString());

  if (currentRow >= data.length) {
    props.setProperty("BROADCAST_ACTIVE", "false");
    props.deleteProperty("LAST_PROCESSED_ROW");
    removeDailyTrigger();
  }

  return sentCount;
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

function processSignupBackground() {
  const props = PropertiesService.getScriptProperties();
  const keys = props.getKeys().filter(k => k.startsWith("PENDING_SIGNUP_"));
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);

  keys.forEach(key => {
    const email = props.getProperty(key);
    props.deleteProperty(key);

    try {
      const token = Utilities.getUuid();
      sheet.appendRow([email, "Subscribed", token]);

      GmailApp.sendEmail(
        email,
        "Subscription Confirmed",
        "Thank you for joining our campaign! You will receive future updates at this address."
      );
    } catch (err) {
      console.error("[SUBSCRIPTION SYSTEM ERROR] Failed to register subscriber:", err.stack || err.toString());
      GmailApp.sendEmail(
        email,
        "Subscription Issue",
        "We received your request to join our campaign, but encountered an issue registering your email. Please try signing up again."
      );
    }
  });

  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === "processSignupBackground") {
      ScriptApp.deleteTrigger(t);
    }
  });
}
