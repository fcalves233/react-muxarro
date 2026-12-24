function isAuthorizedAdmin(token) {
  return requireAdmin(token) === null;
}

function requestAdminAccess(token) {
  const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
  if (!usersSheet) {
    console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
    return errorJSON("server-error", "Database configuration error.");
  }

  const requester = findSessionUser(token);
  if (!requester) {
    console.warn("[ADMIN ACCESS REQUEST FAILURE] Invalid or expired session.");
    return errorJSON("session-invalid", "A valid user session is required.");
  }

  if (requester.role === "admin") {
    console.warn("[ADMIN ACCESS REQUEST FAILURE] An admin attempted to request admin access:", requester.email);
    return errorJSON("already-admin", "Your account already has administrator access.");
  }

  const properties = PropertiesService.getScriptProperties();
  const cooldownKey = "ADMIN_REQUEST_AT_" + computeSha256(requester.email);
  const lastRequestAt = Number(properties.getProperty(cooldownKey));
  if (Number.isFinite(lastRequestAt) && Date.now() - lastRequestAt < ADMIN_REQUEST_COOLDOWN_MS) {
    console.warn("[ADMIN ACCESS REQUEST FAILURE] Repeat request within 24 hours:", requester.email);
    return errorJSON("request-pending", "You already requested admin access in the last 24 hours.");
  }

  const rows = usersSheet.getDataRange().getValues();
  const adminEmails = [];
  for (let i = 1; i < rows.length; i++) {
    const email = String(rows[i][0]).trim().toLowerCase();
    if (String(rows[i][2]).trim().toLowerCase() === "admin" && isValidEmail(email)) {
      adminEmails.push(email);
    }
  }

  if (adminEmails.length === 0) {
    console.error("[ADMIN ACCESS REQUEST FAILURE] No administrator accounts are configured.");
    return errorJSON("no-admins", "No administrator accounts are configured.");
  }

  const uniqueAdminEmails = Array.from(new Set(adminEmails));
  const approvalToken = Utilities.getUuid();
  const approvalExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const approvalPropertyKey = "ADMIN_APPROVAL_" + hashAuthSessionToken(approvalToken);

  try {
    properties.setProperty(approvalPropertyKey, JSON.stringify({
      email: requester.email,
      expiresAt: approvalExpiresAt
    }));

    const approvalUrl = WEB_APP_URL + "?action=approveAdmin&token=" + encodeURIComponent(approvalToken);
    const htmlBody = [
      "<p>The user <strong>" + escapeHtml(requester.email) + "</strong> requested admin access.</p>",
      '<p><a href="' + approvalUrl + '" style="display:inline-block;padding:12px 20px;background:#203b32;color:#f7f5ed;text-decoration:none;border-radius:3px;">Approve admin access</a></p>',
      "<p>This one-time approval link expires in 24 hours.</p>"
    ].join("");

    GmailApp.sendEmail(
      uniqueAdminEmails.join(","),
      "Admin access request",
      "The user " + requester.email + " requested admin access.\n\nApprove within 24 hours: " + approvalUrl,
      { htmlBody: htmlBody }
    );
    properties.setProperty(cooldownKey, String(Date.now()));
    console.info("[ADMIN ACCESS REQUEST] Notification sent for:", requester.email);
    return responseJSON({ status: "success", message: "Admin access request sent." });
  } catch (error) {
    properties.deleteProperty(approvalPropertyKey);
    console.error("[ADMIN ACCESS REQUEST ERROR] Could not notify admins for " + requester.email + ":", error.stack || error.toString());
    return errorJSON("server-error", "Could not notify administrators. Please try again later.");
  }
}

function cleanupUsers(token) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    console.warn("[USER CLEANUP WARNING] Could not acquire cleanup lock.");
    return errorJSON("busy", "User cleanup is busy. Please try again.");
  }

  try {
    const authError = requireAdmin(token);
    if (authError) {
      console.warn("[USER CLEANUP FAILURE] Unauthorized cleanup request.");
      return authError;
    }

    const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!usersSheet) {
      console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
      return errorJSON("server-error", "Database configuration error.");
    }

    const rows = usersSheet.getDataRange().getValues();
    const gracePeriodCutoff = Date.now() - 24 * 60 * 60 * 1000;
    let deletedCount = 0;
    let preservedCount = 0;

    for (let i = rows.length - 1; i >= 1; i--) {
      const role = String(rows[i][2]).trim().toLowerCase();
      if (role === "admin") continue;

      const sessionExpiresAt = Number(rows[i][4]);
      if (Number.isFinite(sessionExpiresAt) && sessionExpiresAt > gracePeriodCutoff) {
        preservedCount++;
        continue;
      }

      usersSheet.deleteRow(i + 1);
      deletedCount++;
    }

    console.info("[USER CLEANUP SUCCESS] Removed " + deletedCount + " non-admin accounts.");
    return responseJSON({
      status: "success",
      deletedCount: deletedCount,
      preservedCount: preservedCount
    });
  } catch (error) {
    console.error("[USER CLEANUP ERROR] Could not remove non-admin users:", error.stack || error.toString());
    return errorJSON("server-error", "Could not clean up users.");
  } finally {
    lock.releaseLock();
  }
}

function approveAdminAccess(token) {
  if (typeof token !== "string" || !token) {
    return HtmlService.createHtmlOutput("<h2>Invalid approval link</h2>");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    console.warn("[ADMIN APPROVAL WARNING] Could not acquire approval lock.");
    return HtmlService.createHtmlOutput("<h2>Approval is busy. Please try again.</h2>");
  }

  const properties = PropertiesService.getScriptProperties();
  const propertyKey = "ADMIN_APPROVAL_" + hashAuthSessionToken(token);
  try {
    const storedApproval = properties.getProperty(propertyKey);
    if (!storedApproval) {
      return HtmlService.createHtmlOutput("<h2>This approval link is invalid or has already been used.</h2>");
    }

    const approval = JSON.parse(storedApproval);
    if (!approval.email || Number(approval.expiresAt) <= Date.now()) {
      properties.deleteProperty(propertyKey);
      return HtmlService.createHtmlOutput("<h2>This approval link has expired.</h2>");
    }

    const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!usersSheet) {
      console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
      return HtmlService.createHtmlOutput("<h2>Database configuration error.</h2>");
    }

    const rows = usersSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toLowerCase() === approval.email) {
        if (String(rows[i][2]).trim().toLowerCase() !== "admin") {
          usersSheet.getRange(i + 1, 3).setValue("admin");
        }

        properties.deleteProperty(propertyKey);
        console.info("[ADMIN APPROVAL SUCCESS] Administrator access approved for:", approval.email);
        return HtmlService.createHtmlOutput(
          "<h2>Admin access approved</h2><p>" + escapeHtml(approval.email) + " now has administrator access.</p>"
        );
      }
    }

    properties.deleteProperty(propertyKey);
    console.warn("[ADMIN APPROVAL FAILURE] Requesting account no longer exists:", approval.email);
    return HtmlService.createHtmlOutput("<h2>The requesting account could not be found.</h2>");
  } catch (error) {
    console.error("[ADMIN APPROVAL ERROR] Could not process approval:", error.stack || error.toString());
    return HtmlService.createHtmlOutput("<h2>Could not process approval. Please try again.</h2>");
  } finally {
    lock.releaseLock();
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hashAuthSessionToken(token) {
  return computeSha256(token);
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createSession(sheet, rowNumber) {
  const token = Utilities.getUuid();
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  sheet.getRange(1, 4, 1, 2).setValues([["Session Token Hash", "Session Expires At"]]);
  sheet.getRange(rowNumber, 4, 1, 2).setValues([[computeSha256(token), expiresAt]]);
  return { token: token, expiresAt: expiresAt };
}

/**
 * Returns the user whose live session matches the token, or null.
 */
function findSessionUser(token) {
  if (typeof token !== "string" || !token) return null;

  const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
  if (!usersSheet) {
    console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
    return null;
  }

  const tokenHash = hashAuthSessionToken(token);
  const rows = usersSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][3] === tokenHash && Number(rows[i][4]) > Date.now()) {
      return {
        email: String(rows[i][0]).trim().toLowerCase(),
        role: String(rows[i][2]).trim().toLowerCase()
      };
    }
  }

  return null;
}

/**
 * Returns an error reply when the token is not a live admin session, or null when it is.
 * `session-invalid` tells the frontend to sign the user out.
 */
function requireAdmin(token) {
  const user = findSessionUser(token);
  if (!user) {
    return errorJSON("session-invalid", "A valid session is required.");
  }
  if (user.role !== "admin") {
    return errorJSON("not-admin", "Administrator authentication is required.");
  }
  return null;
}

const ADMIN_REQUEST_COOLDOWN_MS = 24 * 60 * 60 * 1000;
