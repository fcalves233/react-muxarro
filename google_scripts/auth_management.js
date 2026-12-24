function isAuthorizedAdmin(token) {
  return requireAdmin(token) === null;
}

function requestAdminAccess(token) {
  const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
  if (!usersSheet) {
    console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
    return responseJSON({ status: "error", message: "Database configuration error." });
  }

  if (typeof token !== "string" || !token) {
    console.warn("[ADMIN ACCESS REQUEST FAILURE] Missing session token.");
    return responseJSON({ status: "error", message: "A valid user session is required." });
  }

  const tokenHash = hashAuthSessionToken(token);
  const rows = usersSheet.getDataRange().getValues();
  let requesterEmail = "";
  const adminEmails = [];

  for (let i = 1; i < rows.length; i++) {
    const email = String(rows[i][0]).trim().toLowerCase();
    const role = String(rows[i][2]).trim().toLowerCase();
    const storedTokenHash = rows[i][3];
    const expiresAt = Number(rows[i][4]);

    if (storedTokenHash === tokenHash && expiresAt > Date.now()) {
      requesterEmail = email;
      if (role === "admin") {
        console.warn("[ADMIN ACCESS REQUEST FAILURE] An admin attempted to request admin access:", email);
        return responseJSON({ status: "error", message: "Your account already has administrator access." });
      }
    }

    if (role === "admin" && isValidEmail(email)) {
      adminEmails.push(email);
    }
  }

  if (!requesterEmail) {
    console.warn("[ADMIN ACCESS REQUEST FAILURE] Invalid or expired session.");
    return responseJSON({ status: "error", message: "A valid user session is required." });
  }

  if (adminEmails.length === 0) {
    console.error("[ADMIN ACCESS REQUEST FAILURE] No administrator accounts are configured.");
    return responseJSON({ status: "error", message: "No administrator accounts are configured." });
  }

  const uniqueAdminEmails = Array.from(new Set(adminEmails));
  const approvalToken = Utilities.getUuid();
  const approvalExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const approvalPropertyKey = "ADMIN_APPROVAL_" + hashAuthSessionToken(approvalToken);
  const properties = PropertiesService.getScriptProperties();

  try {
    properties.setProperty(approvalPropertyKey, JSON.stringify({
      email: requesterEmail,
      expiresAt: approvalExpiresAt
    }));

    const approvalUrl = WEB_APP_URL + "?action=approveAdmin&token=" + encodeURIComponent(approvalToken);
    const htmlBody = [
      "<p>The user <strong>" + escapeHtml(requesterEmail) + "</strong> requested admin access.</p>",
      '<p><a href="' + approvalUrl + '" style="display:inline-block;padding:12px 20px;background:#203b32;color:#f7f5ed;text-decoration:none;border-radius:3px;">Approve admin access</a></p>',
      "<p>This one-time approval link expires in 24 hours.</p>"
    ].join("");

    GmailApp.sendEmail(
      uniqueAdminEmails.join(","),
      "Admin access request",
      "The user " + requesterEmail + " requested admin access.\n\nApprove within 24 hours: " + approvalUrl,
      { htmlBody: htmlBody }
    );
    console.info("[ADMIN ACCESS REQUEST] Notification sent for:", requesterEmail);
    return responseJSON({ status: "success", message: "Admin access request sent." });
  } catch (error) {
    properties.deleteProperty(approvalPropertyKey);
    console.error("[ADMIN ACCESS REQUEST ERROR] Could not notify admins for " + requesterEmail + ":", error.stack || error.toString());
    return responseJSON({ status: "error", message: "Could not notify administrators. Please try again later." });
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
