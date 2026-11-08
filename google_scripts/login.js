/**
 * Registers a standard user in the Users sheet and starts their session.
 */
function handleSignup(email, password) {
  const sanitizedEmail = email ? String(email).trim().toLowerCase() : "";
  const sanitizedPassword = typeof password === "string" ? password : "";

  if (!isValidEmail(sanitizedEmail) || sanitizedPassword.length < 8 || sanitizedPassword.length > 128) {
    console.warn("[SIGNUP FAILURE] Invalid email or password requirements not met.");
    return responseJSON({ status: "error", message: "Enter a valid email and a password between 8 and 128 characters." });
  }

  let lock;
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!sheet) {
      console.error("[CRITICAL ERROR] 'Users' tab is missing from the Google Sheet.");
      return responseJSON({ status: "error", message: "Database configuration error." });
    }

    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      console.warn("[SIGNUP WARNING] Could not acquire a lock to register a user.");
      return responseJSON({ status: "error", message: "Registration is busy. Please try again." });
    }

    let lastRow = sheet.getLastRow();
    if (lastRow === 0) {
      sheet.getRange(1, 1, 1, 5).setValues([["Email", "Password Hash", "Role", "Session Token Hash", "Session Expires At"]]);
      lastRow = 1;
    }

    if (lastRow > 1) {
      const existingEmails = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      const emailExists = existingEmails.some(function(row) {
        return String(row[0]).trim().toLowerCase() === sanitizedEmail;
      });

      if (emailExists) {
        console.warn("[SIGNUP FAILURE] Duplicate registration attempted:", sanitizedEmail);
        return responseJSON({ status: "error", message: "An account with this email already exists." });
      }
    }

    sheet.appendRow([sanitizedEmail, computeSha256(sanitizedPassword), "user"]);
    const session = createSession(sheet, sheet.getLastRow());
    console.info("[SIGNUP SUCCESS] User account created:", sanitizedEmail);

    return responseJSON({
      status: "success",
      user: { email: sanitizedEmail, role: "user" },
      token: session.token,
      expiresAt: session.expiresAt
    });
  } catch (err) {
    console.error("[SIGNUP SYSTEM ERROR] Exception during registration for " + sanitizedEmail + ":", err.stack || err.toString());
    return responseJSON({ status: "error", message: "Error writing to database." });
  } finally {
    if (lock) lock.releaseLock();
  }
}

/**
 * Looks up the account, verifies its password, and issues a new session.
 */
function handleLogin(email, password) {
  const sanitizedEmail = email ? String(email).trim().toLowerCase() : "";

  if (!sanitizedEmail || !password) {
    console.warn("[LOGIN FAILURE] Missing credentials in request.");
    return responseJSON({ status: "error", message: "Email and password are required." });
  }

  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!sheet) {
      console.error("[CRITICAL ERROR] 'Users' tab is missing from the Google Sheet.");
      return responseJSON({ status: "error", message: "Database configuration error." });
    }

    const rows = sheet.getDataRange().getValues();
    const incomingHash = computeSha256(password);

    for (let i = 1; i < rows.length; i++) {
      const [storedEmail, storedHash, userRole] = rows[i];
      const normalizedStoredEmail = String(storedEmail).trim().toLowerCase();

      if (normalizedStoredEmail === sanitizedEmail) {
        if (storedHash === incomingHash) {
          const session = createSession(sheet, i + 1);
          console.info("[LOGIN SUCCESS] User authenticated successfully:", sanitizedEmail);

          return responseJSON({
            status: "success",
            user: { email: normalizedStoredEmail, role: userRole || "user" },
            token: session.token,
            expiresAt: session.expiresAt
          });
        }

        console.warn("[LOGIN FAILURE] Password mismatch for user:", sanitizedEmail);
        return responseJSON({ status: "error", message: "Invalid email or password." });
      }
    }

    console.warn("[LOGIN FAILURE] User email not found in sheet:", sanitizedEmail);
    return responseJSON({ status: "error", message: "Invalid email or password." });
  } catch (err) {
    console.error("[LOGIN SYSTEM ERROR] Exception during login processing for " + sanitizedEmail + ":", err.stack || err.toString());
    return responseJSON({ status: "error", message: "Error reading database." });
  }
}