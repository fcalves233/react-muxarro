/**
 * Registers a standard user in the Users sheet and starts their session.
 */
function handleSignup(email, password) {
  const sanitizedEmail = email ? String(email).trim().toLowerCase() : "";
  const sanitizedPassword = typeof password === "string" ? password : "";

  if (!isValidEmail(sanitizedEmail) || sanitizedPassword.length < 8 || sanitizedPassword.length > 128) {
    console.warn("[SIGNUP FAILURE] Invalid email or password requirements not met.");
    return errorJSON("invalid-signup", "Enter a valid email and a password between 8 and 128 characters.");
  }

  let lock;
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!sheet) {
      console.error("[CRITICAL ERROR] 'Users' tab is missing from the Google Sheet.");
      return errorJSON("server-error", "Database configuration error.");
    }

    // Slow on purpose, so it runs before taking the lock.
    const passwordHash = hashPassword(sanitizedPassword);

    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      console.warn("[SIGNUP WARNING] Could not acquire a lock to register a user.");
      return errorJSON("busy", "Registration is busy. Please try again.");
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
        return errorJSON("account-exists", "An account with this email already exists.");
      }
    }

    sheet.appendRow([sanitizedEmail, passwordHash, "user"]);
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
    return errorJSON("server-error", "Error writing to database.");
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
    return errorJSON("missing-credentials", "Email and password are required.");
  }

  let lock;
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
    if (!sheet) {
      console.error("[CRITICAL ERROR] 'Users' tab is missing from the Google Sheet.");
      return errorJSON("server-error", "Database configuration error.");
    }

    const account = findUserRow(sheet, sanitizedEmail);
    if (!account) {
      console.warn("[LOGIN FAILURE] User email not found in sheet:", sanitizedEmail);
      return errorJSON("invalid-credentials", "Invalid email or password.");
    }

    if (!verifyPassword(password, account.passwordHash)) {
      console.warn("[LOGIN FAILURE] Password mismatch for user:", sanitizedEmail);
      return errorJSON("invalid-credentials", "Invalid email or password.");
    }

    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      console.warn("[LOGIN WARNING] Could not acquire a lock to start a session.");
      return errorJSON("busy", "Login is busy. Please try again.");
    }

    // Checking the password is slow, and a cleanup may have moved the rows
    // meanwhile. Find the row again so the session never lands on another user.
    const current = findUserRow(sheet, sanitizedEmail);
    if (!current) {
      console.warn("[LOGIN FAILURE] Account removed during login:", sanitizedEmail);
      return errorJSON("invalid-credentials", "Invalid email or password.");
    }

    const session = createSession(sheet, current.rowNumber);
    SpreadsheetApp.flush();
    console.info("[LOGIN SUCCESS] User authenticated successfully:", sanitizedEmail);

    return responseJSON({
      status: "success",
      user: { email: sanitizedEmail, role: current.role || "user" },
      token: session.token,
      expiresAt: session.expiresAt
    });
  } catch (err) {
    console.error("[LOGIN SYSTEM ERROR] Exception during login processing for " + sanitizedEmail + ":", err.stack || err.toString());
    return errorJSON("server-error", "Error reading database.");
  } finally {
    if (lock) lock.releaseLock();
  }
}

function findUserRow(sheet, email) {
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toLowerCase() === email) {
      return { rowNumber: i + 1, passwordHash: rows[i][1], role: rows[i][2] };
    }
  }
  return null;
}
