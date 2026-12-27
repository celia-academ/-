function sendBackup() {
  const files = DriveApp.getFilesByName('schedule-data.json');
  if (!files.hasNext()) throw new Error('الملف غير موجود في Drive');
  const file = files.next();
  const day = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  MailApp.sendEmail({
    to: Session.getEffectiveUser().getEmail(),
    subject: 'نسخة احتياطية للجدول ' + day,
    body: 'آخر تعديل: ' + file.getLastUpdated(),
    attachments: [file.getBlob()]
  });
}
