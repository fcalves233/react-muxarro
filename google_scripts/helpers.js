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
