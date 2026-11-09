const PRESENTATION_FILE_ID = "1EyKRhtiXqEo7fUOnp6y8q_AVOWehfY2U";

function handlePresentationPdf(e) {
  const callback = e && e.parameter && e.parameter.callback;
  if (!callback || !/^muxarroPdfCallback_[A-Za-z0-9_]+$/.test(callback)) {
    return ContentService.createTextOutput("/* Invalid presentation callback */")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  try {
    const file = DriveApp.getFileById(PRESENTATION_FILE_ID);
    const data = Utilities.base64Encode(file.getBlob().getBytes());
    const response = JSON.stringify({ filename: file.getName(), data: data });

    return ContentService.createTextOutput(`${callback}(${response});`)
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  } catch (error) {
    console.error("[PRESENTATION ERROR] Failed to load presentation PDF:", error.stack || error.toString());
    return ContentService.createTextOutput(
      `${callback}(${JSON.stringify({ error: "Unable to load presentation PDF." })});`,
    ).setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
}
