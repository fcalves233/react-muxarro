/**
 * One-off tools for the move to salted password hashes. Run them by hand from
 * the Apps Script editor. Delete this file once every row is converted.
 */

/**
 * Logs how long one password hash takes here. Use it to choose PASSWORD_ROUNDS
 * in helpers.js: login should stay under about one second.
 */
function timePasswordHash() {
  const start = Date.now();
  hashPassword("timing-only");
  console.info("[PASSWORD TIMING] " + PASSWORD_ROUNDS + " rounds took " + (Date.now() - start) + " ms.");
}

/**
 * Converts every plain SHA-256 hash in the Users sheet to the salted format.
 * Passwords and sessions keep working. Safe to run again: converted rows are
 * skipped, and it stops before the 6-minute limit.
 */
function migratePasswordHashes() {
  const stopAt = Date.now() + 5 * 60 * 1000;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(USERS_SHEET);
  if (!sheet) throw new Error("'Users' tab is missing from the Google Sheet.");

  const rows = sheet.getDataRange().getValues();
  let converted = 0;
  let remaining = 0;

  for (let i = 1; i < rows.length; i++) {
    const [email, storedHash] = rows[i];
    if (!isLegacyPasswordHash(storedHash)) continue;
    if (Date.now() < stopAt && replacePasswordHash(sheet, i + 1, email, storedHash, wrapPasswordHash(storedHash))) {
      converted++;
    } else {
      remaining++;
    }
  }

  console.info("[PASSWORD MIGRATION] Converted " + converted + ", remaining " + remaining +
    (remaining ? ". Run it again." : "."));
}

/**
 * Writes the new hash only if the row still holds the same account and hash:
 * a cleanup can move rows while a hash is computed. Returns whether it wrote.
 */
function replacePasswordHash(sheet, rowNumber, email, oldHash, newHash) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return false;
  try {
    const current = sheet.getRange(rowNumber, 1, 1, 2).getValues()[0];
    if (current[0] !== email || current[1] !== oldHash) return false;
    sheet.getRange(rowNumber, 2).setValue(newHash);
    SpreadsheetApp.flush();
    return true;
  } finally {
    lock.releaseLock();
  }
}
