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
  return rawHash.map(function(b) {
    return (b < 0 ? b + 256 : b).toString(16).padStart(2, "0");
  }).join("");
}
