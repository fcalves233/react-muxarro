function authorizePresentationAccess() {
  const file = DriveApp.getFileById(PRESENTATION_FILE_ID);
  console.log(file.getName());
}