/**
 * Web app entry points and shared configuration for the GAS project.
 *
 * Apps Script combines all project files into one global namespace, so the
 * handlers and helpers in the other files are available here directly.
 */
const DAILY_BATCH_LIMIT = 90;
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbw_VC5xwNpse5VW_aHq6V6F8GdiEAn9rbbIEGcsYvzcNyqcyR_3ZgXCgOB6u4SDsHkA/exec";
const NEWSLETTER_SHEET = "NewsletterSubscribers";
const USERS_SHEET = "Users";

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      console.warn("[AUTH WARNING] Empty payload received");
      return responseJSON({ status: "error", message: "Empty request payload" });
    }

    const data = JSON.parse(e.postData.contents);
    switch (data.action) {
      case "login":
        return handleLogin(data.email, data.password);
      case "signup":
        return handleSignup(data.email, data.password);
      case "requestAdminAccess":
        return requestAdminAccess(data.token);
      case "cleanupUsers":
        return cleanupUsers(data.token);
      case "subscribe":
        return handleSubscribe(data.email);
      case "broadcast":
        return handleBroadcast(data.subject, data.body, data.token, data.isTest);
      default:
        console.warn("[WARNING] Unsupported action requested:", data.action);
        return responseJSON({ status: "error", message: "Invalid action" });
    }
  } catch (error) {
    console.error("[SYSTEM ERROR] Failed to process doPost request:", error.stack || error.toString());
    return responseJSON({ status: "error", message: "Internal server error" });
  }
}

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  const token = e && e.parameter && e.parameter.token;

  if (action === "unsubscribe" && token) {
    return handleUnsubscribe(token);
  }

  if (action === "approveAdmin" && token) {
    return approveAdminAccess(token);
  }

  if (action === "presentationPdf") {
    return handlePresentationPdf(e);
  }

  return HtmlService.createHtmlOutput("<h2>Invalid Request</h2>");
}
