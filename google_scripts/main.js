/**
 * Web app entry points and shared configuration for the GAS project.
 *
 * Apps Script combines all project files into one global namespace, so the
 * handlers and helpers in the other files are available here directly.
 */
const DAILY_BATCH_LIMIT = 90;
// Emails per run while the script may not read the real quota (see remainingEmailQuota).
const TEMPORARY_EMAIL_LIMIT = 10;
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbw_VC5xwNpse5VW_aHq6V6F8GdiEAn9rbbIEGcsYvzcNyqcyR_3ZgXCgOB6u4SDsHkA/exec";
// Public site. Email links point here so that no GET request changes state.
const SITE_URL = "https://stopmegaresort.org/";
const NEWSLETTER_SHEET = "NewsletterSubscribers";
const USERS_SHEET = "Users";

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      console.warn("[AUTH WARNING] Empty payload received");
      return errorJSON("invalid-request", "Empty request payload");
    }

    const data = JSON.parse(e.postData.contents);
    switch (data.action) {
      case "login":
        return handleLogin(data.email, data.password);
      case "signup":
        return handleSignup(data.email, data.password);
      case "requestAdminAccess":
        return requestAdminAccess(data.token);
      case "getAdminApproval":
        return getAdminApproval(data.approvalToken, data.token);
      case "approveAdmin":
        return approveAdminAccess(data.approvalToken, data.token);
      case "cleanupUsers":
        return cleanupUsers(data.token);
      case "subscribe":
        return handleSubscribe(data.email);
      case "unsubscribe":
        return handleUnsubscribe(data.unsubscribeToken);
      case "broadcast":
        return handleBroadcast(data.subject, data.body, data.token, data.isTest);
      default:
        console.warn("[WARNING] Unsupported action requested:", data.action);
        return errorJSON("invalid-request", "Invalid action");
    }
  } catch (error) {
    console.error("[SYSTEM ERROR] Failed to process doPost request:", error.stack || error.toString());
    return errorJSON("server-error", "Internal server error");
  }
}

/**
 * GET never changes state: email link scanners fetch links on arrival.
 * Links from emails sent before the site confirm pages existed land here and
 * are sent on to the matching site page.
 */
function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  const token = e && e.parameter && e.parameter.token;

  if (action === "unsubscribe" && token) {
    return linkPage(
      "Unsubscribe",
      "Confirm on the campaign site to stop receiving emails.",
      unsubscribePageUrl(token),
      "Continue to unsubscribe"
    );
  }

  if (action === "approveAdmin" && token) {
    return linkPage(
      "Admin access request",
      "Sign in as an administrator on the campaign site to review this request.",
      adminApprovalPageUrl(token),
      "Review the request"
    );
  }

  if (action === "presentationPdf") {
    return handlePresentationPdf(e);
  }

  return HtmlService.createHtmlOutput("<h2>Invalid Request</h2>");
}

function unsubscribePageUrl(unsubscribeToken) {
  return SITE_URL + "#/unsubscribe?token=" + encodeURIComponent(unsubscribeToken);
}

function adminApprovalPageUrl(approvalToken) {
  return SITE_URL + "#/admin/approve?token=" + encodeURIComponent(approvalToken);
}
