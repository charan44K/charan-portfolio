/**
 * Resume download log for saicharankummetha.com
 *
 * Lives in a Google Sheet (Extensions -> Apps Script). The website POSTs each
 * download here; every row lands in the "Downloads" tab, and dailyDigest()
 * emails a summary at ~9 PM IST on days when someone downloaded.
 *
 * One-time setup:
 *   1. Paste this file into the Sheet's Apps Script editor and save.
 *   2. Run setup() once and approve the permissions.
 *   3. Deploy -> New deployment -> Web app. Execute as: Me. Who has access: Anyone.
 *   4. Copy the web app URL into LOG_URL in public/index.html.
 */
const NOTIFY = "charan.arch@gmail.com";
const SHEET = "Downloads";
const TZ = "Asia/Kolkata";
const HEAD = ["Time", "Name", "Email", "Phone", "Company", "Purpose", "Note", "Page", "Browser"];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1); }
  return sh;
}

function clean_(v, max) {
  v = String(v == null ? "" : v).trim().slice(0, max || 300);
  return /^[=+\-@]/.test(v) ? "'" + v : v; // keep formulas out of the sheet
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (d.website) return out_({ ok: true }); // honeypot
    if (!d.name || !(d.email || d.phone)) return out_({ ok: false });
    sheet_().appendRow([new Date(), clean_(d.name, 120), clean_(d.email, 160), clean_(d.phone, 40),
      clean_(d.company, 120), clean_(d.purpose, 60), clean_(d.note, 1000), clean_(d.page, 300), clean_(d.ua, 300)]);
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false });
  }
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function dailyDigest() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rows = sheet_().getDataRange().getValues().slice(1);
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = rows.filter(r => r[0] instanceof Date && r[0] >= since);
  if (!recent.length) return; // nothing today, no email
  const lines = recent.map(r =>
    `${Utilities.formatDate(r[0], TZ, "HH:mm")}  ${r[1]}  |  ${r[2] || "-"}  |  ${r[3] || "-"}  |  ${r[4] || "-"}  |  ${r[5]}` +
    (r[6] ? `\n        Note: ${r[6]}` : ""));
  MailApp.sendEmail(NOTIFY,
    `Resume downloaded ${recent.length} time${recent.length > 1 ? "s" : ""} today`,
    `People who downloaded your resume from saicharankummetha.com in the last 24 hours:\n\n` +
    lines.join("\n") + `\n\nFull log: ${ss.getUrl()}`);
}

function setup() {
  sheet_();
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("dailyDigest").timeBased().everyDays(1).atHour(21).inTimezone(TZ).create();
}
