/**
 * GOOGLE APPS SCRIPT NEWSLETTER BACKEND
 * 
 * Setup:
 * 1. Create a Google Sheet with columns: [Email, Status, Token] in "Sheet1".
 * 2. Paste this code in Extensions > Apps Script.
 * 3. Deploy as Web App (Execute as: Me, Who has access: Anyone).
 * 4. Replace YOUR_DEPLOYMENT_ID below with your actual Web App deployment ID.
 */

// Example payloads for testing:
// {
//   "action": "broadcast",
//   "subject": "Campaign Update",
//   "body": "<h1>Headline</h1><p>Message...</p>"
// }

// {
//   "action": "subscribe",
//   "email": "user@example.com"
// }

const DAILY_BATCH_LIMIT = 90;
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbw_VC5xwNpse5VW_aHq6V6F8GdiEAn9rbbIEGcsYvzcNyqcyR_3ZgXCgOB6u4SDsHkA/exec";
const SHEET_NAME = "NewsletterSubscribers"; 

// ==========================================
// 1. HTTP HANDLERS
// ==========================================

/**
 * Handles all JSON payload mutations (Signups & Broadcasts)
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    
    switch (data.action) {
      case "subscribe":
        return handleSubscribe(data.email);
        
      case "broadcast":
        return handleBroadcast(data.subject, data.body);
        
      default:
        return responseJSON({ status: "error", message: "Invalid action specified" });
    }
  } catch (err) {
    return responseJSON({ status: "error", message: err.toString() });
  }
}



/**
 * Handles browser navigation requests (Email Unsubscribe clicks)
 */
function doGet(e) {
  const action = e.parameter.action;
  const token = e.parameter.token;

  if (action === "unsubscribe" && token) {
    return handleUnsubscribe(token);
  }

  return HtmlService.createHtmlOutput("<h2>Invalid Request</h2>");
}



// ==========================================
// 2. ACTION CONTROLLERS
// ==========================================

/**
 * Async Subscribe Handler: Schedules background worker and returns 200 immediately
 */
function handleSubscribe(email) {
  if (!email) {
    return responseJSON({ status: "error", message: "Email is required" });
  }

  // Store target email in Script Properties for background task
  const propertyKey = "PENDING_SIGNUP_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
  PropertiesService.getScriptProperties().setProperty(propertyKey, email);

  // Schedule background task to run asynchronously (~100ms later)
  ScriptApp.newTrigger("processSignupBackground")
    .timeBased()
    .after(100)
    .create();

  // Return immediate success to React app
  return responseJSON({ 
    status: "success", 
    message: "Subscription request received successfully" 
  });
}





/**
 * Unsubscribe Handler: Updates Sheet status via token match
 */
function handleUnsubscribe(token) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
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





function handleBroadcast(subject, bodyHtml) {
  if (!subject || !bodyHtml) {
    return responseJSON({ status: "error", message: "Subject and body required" });
  }

  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const data = sheet.getDataRange().getValues();

  // Store broadcast payload and state
  props.setProperty("BROADCAST_SUBJECT", subject);
  props.setProperty("BROADCAST_BODY", bodyHtml);
  props.setProperty("BROADCAST_ACTIVE", "true");
  props.setProperty("LAST_PROCESSED_ROW", "1"); // Reset cursor to row index 1 (after headers)

  // Mark all active subscribers as pending in Column D
  for (let i = 1; i < data.length; i++) {
    const isSubscribed = data[i][1] === "Subscribed";
    sheet.getRange(i + 1, 4).setValue(isSubscribed);
  }

  // Process first batch immediately
  const processed = processBroadcastBatch();
  ensureDailyTrigger();

  return responseJSON({
    status: "success",
    message: `Broadcast initiated. First batch of ${processed} emails sent.`
  });
}


function processBroadcastBatch() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("BROADCAST_ACTIVE") !== "true") return 0;

  const subject = props.getProperty("BROADCAST_SUBJECT");
  const bodyHtml = props.getProperty("BROADCAST_BODY");
  const startRow = parseInt(props.getProperty("LAST_PROCESSED_ROW") || "1", 10);

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const data = sheet.getDataRange().getValues();

  let sentCount = 0;
  let currentRow = startRow;

  // Resume loop directly from the stored row index
  for (currentRow = startRow; currentRow < data.length; currentRow++) {
    if (sentCount >= DAILY_BATCH_LIMIT) break;

    const email = data[currentRow][0];
    const status = data[currentRow][1];
    const token = data[currentRow][2];
    const isPending = data[currentRow][3]; // Column D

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

      // Update row state
      sheet.getRange(currentRow + 1, 4).setValue(false);
      sheet.getRange(currentRow + 1, 5).setValue(new Date());

      sentCount++;
    }
  }

  // Save the row cursor state for tomorrow's batch
  props.setProperty("LAST_PROCESSED_ROW", currentRow.toString());

  // If cursor reached the end of the sheet, complete the broadcast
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





/**
 * Background execution unit triggered by handleSubscribe
 */
function processSignupBackground() {
  const props = PropertiesService.getScriptProperties();
  const keys = props.getKeys().filter(k => k.startsWith("PENDING_SIGNUP_"));
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);

  keys.forEach(key => {
    const email = props.getProperty(key);
    props.deleteProperty(key);

    try {
      const token = Utilities.getUuid();
      sheet.appendRow([email, "Subscribed", token]);

      // Dispatch confirmation email
      GmailApp.sendEmail(
        email,
        "Subscription Confirmed",
        "Thank you for joining our campaign! You will receive future updates at this address."
      );
    } catch (err) {
      // Dispatch error alert email
      GmailApp.sendEmail(
        email,
        "Subscription Issue",
        "We received your request to join the campaign, but encountered an issue registering your email. Please try signing up again."
      );
    }
  });

  // Clean up completed background triggers
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === "processSignupBackground") {
      ScriptApp.deleteTrigger(t);
    }
  });
}

/**
 * Utility function for JSON response formatting
 */
function responseJSON(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}