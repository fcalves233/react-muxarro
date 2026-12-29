function responseJSON(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Error reply with a stable `code` the frontend maps to translated copy
 * (src/i18n/copy.jsx, `errors`). `message` stays in English for logs and Postman.
 */
function errorJSON(code, message) {
  return responseJSON({ status: "error", code: code, message: message });
}

function computeSha256(input) {
  const rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input));
  return bytesToHex(rawHash);
}

// Apps Script bytes are signed (-128 to 127).
function bytesToHex(bytes) {
  return bytes.map(function(b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, "0");
  }).join("");
}

// Rounds for new password hashes. Each hash stores its own count, so changing
// this never breaks existing accounts. Time it with timePasswordHash() first.
const PASSWORD_ROUNDS = 10000;

/**
 * Hash stored in the Users sheet: "pbkdf2$<rounds>$<salt>$<hash>".
 */
function hashPassword(password) {
  return wrapPasswordHash(computeSha256(password));
}

/**
 * Turns a plain SHA-256 hash (the format used before salting) into the current
 * format. The password itself is not needed, so old rows can be converted.
 */
function wrapPasswordHash(sha256Hex) {
  const salt = Utilities.getUuid().replace(/-/g, "");
  return ["pbkdf2", PASSWORD_ROUNDS, salt, pbkdf2Sha256(sha256Hex, salt, PASSWORD_ROUNDS)].join("$");
}

function verifyPassword(password, storedHash) {
  const stored = String(storedHash);
  const sha256Hex = computeSha256(password);
  // Rows that migratePasswordHashes() has not converted yet.
  if (isLegacyPasswordHash(stored)) return stored === sha256Hex;

  const parts = stored.split("$");
  const rounds = Number(parts[1]);
  if (parts.length !== 4 || parts[0] !== "pbkdf2" || !Number.isInteger(rounds) || rounds < 1) return false;
  return pbkdf2Sha256(sha256Hex, parts[2], rounds) === parts[3];
}

function isLegacyPasswordHash(storedHash) {
  return /^[0-9a-f]{64}$/.test(String(storedHash));
}

/**
 * Standard PBKDF2-HMAC-SHA256 with a 32-byte result, as hex. `secret` and
 * `salt` must be ASCII.
 */
function pbkdf2Sha256(secret, salt, rounds) {
  const key = asciiBytes(secret);
  // The first round signs the salt followed by the block number (1).
  let block = Utilities.computeHmacSha256Signature(asciiBytes(salt).concat([0, 0, 0, 1]), key);
  const result = block.slice();
  for (let round = 1; round < rounds; round++) {
    block = Utilities.computeHmacSha256Signature(block, key);
    for (let i = 0; i < result.length; i++) result[i] ^= block[i];
  }
  return bytesToHex(result);
}

function asciiBytes(text) {
  return text.split("").map(function(character) { return character.charCodeAt(0); });
}

/**
 * Small HTML page for links opened from emails sent before the confirm pages
 * existed. It never changes state: it only points to the site page.
 */
function linkPage(heading, text, url, buttonLabel) {
  return HtmlService.createHtmlOutput(
    "<div style='font-family: sans-serif; text-align: center; padding-top: 40px;'>" +
    "<h2>" + escapeHtml(heading) + "</h2>" +
    "<p>" + escapeHtml(text) + "</p>" +
    "<p><a href='" + escapeHtml(url) + "' target='_top'>" + escapeHtml(buttonLabel) + "</a></p>" +
    "</div>"
  );
}
