function handleSubscribe(email) {
  if (!email) {
    return responseJSON({ status: "error", message: "Email is required" });
  }

  const propertyKey = "PENDING_SIGNUP_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
  PropertiesService.getScriptProperties().setProperty(propertyKey, email);

  ScriptApp.newTrigger("processSignupBackground")
    .timeBased()
    .after(100)
    .create();

  return responseJSON({
    status: "success",
    message: "Subscription request received successfully"
  });
}

function handleUnsubscribe(token) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
  const data = sheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][2] === token) {
      sheet.getRange(i + 1, 2).setValue("Unsubscribed");
      return HtmlService.createHtmlOutput(
        "<div style='font-family: sans-serif; text-align: center; padding-top: 40px;'>" +
        "<h2>Unsubscribed Successfully</h2>" +
        "<p>You have been removed from our campaign mailing list.</p>" +
        "</div>"
      );
    }
  }

  return HtmlService.createHtmlOutput("<p>Invalid or expired unsubscribe link.</p>");
}

function handleBroadcast(subject, bodyHtml, token, isTest) {
  if (!isAuthorizedAdmin(token)) {
    console.warn("[BROADCAST FAILURE] Unauthorized broadcast request.");
    return responseJSON({ status: "error", message: "Administrator authentication is required." });
  }

  if (!subject || !bodyHtml) {
    return responseJSON({ status: "error", message: "Subject and body required" });
  }

  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(NEWSLETTER_SHEET);
  const data = sheet.getDataRange().getValues();

  props.setProperty("BROADCAST_SUBJECT", subject);
  props.setProperty("BROADCAST_BODY", bodyHtml);
  props.setProperty("BROADCAST_ACTIVE", "true");
  props.setProperty("LAST_PROCESSED_ROW", "1");

  for (let i = 1; i < data.length; i++) {
    const testEnabled = data[i][5];
    const isSubscribed = data[i][1] === "Subscribed" && (!isTest || testEnabled);
    sheet.getRange(i + 1, 4).setValue(isSubscribed);
  }

  const processed = processBroadcastBatch();
  ensureDailyTrigger();

  return responseJSON({
    status: "success",
    message: `Broadcast initiated. First batch of ${processed} emails sent.`
  });
}
