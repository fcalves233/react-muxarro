function isAuthorizedAdmin(token) {
  if (typeof token !== "string" || !token) return false;

  const usersSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
  if (!usersSheet) {
    console.error("[AUTH SYSTEM ERROR] 'Users' tab is missing from the Google Sheet.");
    return false;
  }

  const tokenHash = hashAuthSessionToken(token);
  const rows = usersSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const role = rows[i][2];
    const storedTokenHash = rows[i][3];
    const expiresAt = rows[i][4];
    if (
      storedTokenHash === tokenHash
      && String(role).toLowerCase() === "admin"
      && Number(expiresAt) > Date.now()
    ) {
      return true;
    }
  }

  return false;
}

function hashAuthSessionToken(token) {
  const rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token));
  return rawHash.map(function(b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, "0");
  }).join("");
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
