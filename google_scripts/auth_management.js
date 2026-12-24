const ADMIN_REQUEST_COOLDOWN_MS = 24 * 60 * 60 * 1000;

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

    const approvalUrl = adminApprovalPageUrl(approvalToken);
    const htmlBody = [
      "<p>The user <strong>" + escapeHtml(requester.email) + "</strong> requested admin access.</p>",
      '<p><a href="' + escapeHtml(approvalUrl) + '" style="display:inline-block;padding:12px 20px;background:#203b32;color:#f7f5ed;text-decoration:none;border-radius:3px;">Review the request</a></p>',
      "<p>Sign in as an administrator to approve it. The link expires in 24 hours.</p>"
    ].join("");

    GmailApp.sendEmail(
      uniqueAdminEmails.join(","),
      "Admin access request",
      "The user " + requester.email + " requested admin access.\n\nSign in as an administrator and review it within 24 hours: " + approvalUrl,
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

/**
 * Reads a pending approval. Returns { key, approval } or { error }.
 */
function readAdminApproval(approvalToken) {
  if (typeof approvalToken !== "string" || !approvalToken) {
    return { error: errorJSON("approval-invalid", "Invalid approval link.") };
  }

  const properties = PropertiesService.getScriptProperties();
  const key = "ADMIN_APPROVAL_" + hashAuthSessionToken(approvalToken);
  const stored = properties.getProperty(key);
  if (!stored) {
    return { error: errorJSON("approval-invalid", "This approval link is invalid or has already been used.") };
  }

  const approval = JSON.parse(stored);
  if (!approval.email || Number(approval.expiresAt) <= Date.now()) {
    properties.deleteProperty(key);
    return { error: errorJSON("approval-expired", "This approval link has expired.") };
  }

  return { key: key, approval: approval };
}

/**
 * Lets the site's approval page show who is asking before the admin confirms.
 */
function getAdminApproval(approvalToken, token) {
  const authError = requireAdmin(token);
  if (authError) return authError;

  const result = readAdminApproval(approvalToken);
  if (result.error) return result.error;

  return responseJSON({
    status: "success",
    email: result.approval.email,
    expiresAt: Number(result.approval.expiresAt)
  });
}

/**
 * Grants the admin role. Called by POST from the site's approval page, by a
 * signed-in admin, so an email link scanner cannot approve a request.
 */
function approveAdminAccess(approvalToken, token) {
  const authError = requireAdmin(token);
  if (authError) {
    console.warn("[ADMIN APPROVAL FAILURE] Approval attempted without an admin session.");
    return authError;
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    console.warn("[ADMIN APPROVAL WARNING] Could not acquire approval lock.");
    return errorJSON("busy", "Approval is busy. Please try again.");
  }

  const properties = PropertiesService.getScriptProperties();
  try {
    const result = readAdminApproval(approvalToken);
    if (result.error) return result.error;
    const approval = result.approval;

    const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!usersSheet) {
      console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
      return errorJSON("server-error", "Database configuration error.");
    }

    const rows = usersSheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toLowerCase() === approval.email) {
        if (String(rows[i][2]).trim().toLowerCase() !== "admin") {
          usersSheet.getRange(i + 1, 3).setValue("admin");
        }

        properties.deleteProperty(result.key);
        console.info("[ADMIN APPROVAL SUCCESS] Administrator access approved for:", approval.email);
        return responseJSON({ status: "success", email: approval.email });
      }
    }

    properties.deleteProperty(result.key);
    console.warn("[ADMIN APPROVAL FAILURE] Requesting account no longer exists:", approval.email);
    return errorJSON("account-missing", "The requesting account could not be found.");
  } catch (error) {
    console.error("[ADMIN APPROVAL ERROR] Could not process approval:", error.stack || error.toString());
    return errorJSON("server-error", "Could not process approval. Please try again.");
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
