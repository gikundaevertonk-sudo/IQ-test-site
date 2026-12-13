const SPREADSHEET_ID = "1Eeq7TLixqADi3bLSWc-zM7ighpFklrU6s-_VfY9UHWA";
const SHEET_NAME = "Test Results";
const HEADERS = [
  "Timestamp",
  "Name",
  "Latitude",
  "Longitude",
  "Location accuracy (m)",
  "Test ID",
  "Test",
  "Score",
  "Score type",
  "Band",
  "Estimated percentile",
  "Correct",
  "Questions",
  "Unanswered",
  "Time (seconds)",
  "Consent",
  "Category scores (JSON)",
];
const TEST_TITLES = {
  "iq": "Intelligence (IQ)",
  "memory": "Memory",
  "critical-thinking": "Critical Thinking",
  "learning": "Learning Ability",
  "creativity": "Creativity",
  "problem-solving": "Problem-Solving Ability",
  "attention": "Attention and Focus",
  "emotional": "Emotional Intelligence",
  "decision-making": "Decision-Making",
  "processing-speed": "Processing Speed",
};

function setupSheet() {
  const sheet = getResultSheet();
  ensureHeaders(sheet);
}

function doPost(event) {
  const data = parseRequest(event);
  validateRequest(data);

  const cache = CacheService.getScriptCache();
  const cacheKey = "submission:" + data.submissionId;
  if (cache.get(cacheKey)) return jsonResponse({ ok: true, duplicate: true });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (cache.get(cacheKey)) return jsonResponse({ ok: true, duplicate: true });
    const sheet = getResultSheet();
    ensureHeaders(sheet);
    sheet.appendRow([
      new Date(),
      safeCell(data.name),
      data.latitude,
      data.longitude,
      data.accuracyMeters,
      data.testId,
      data.testTitle,
      data.score,
      data.scoreType,
      safeCell(data.band),
      data.percentile === null ? "" : data.percentile,
      data.correctCount,
      data.totalQuestions,
      data.skippedCount,
      data.elapsedSeconds,
      data.consent,
      JSON.stringify(data.categories),
    ]);
    cache.put(cacheKey, "1", 21600);
  } finally {
    lock.releaseLock();
  }
  return jsonResponse({ ok: true });
}

function parseRequest(event) {
  if (!event || !event.postData || typeof event.postData.contents !== "string") {
    throw new Error("Missing JSON request body.");
  }
  let data;
  try {
    data = JSON.parse(event.postData.contents);
  } catch (error) {
    throw new Error("Request body must be valid JSON.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Request body must be an object.");
  }
  return data;
}

function validateRequest(data) {
  if (data.website) throw new Error("Invalid request.");
  if (data.consent !== true) throw new Error("Participant consent is required.");
  if (typeof data.submissionId !== "string" || !/^[a-zA-Z0-9-]{8,80}$/.test(data.submissionId)) {
    throw new Error("Invalid submission identifier.");
  }
  if (typeof data.name !== "string" || !data.name.trim() || data.name.length > 100) {
    throw new Error("Name is required and must be at most 100 characters.");
  }
  if (typeof data.testId !== "string" || TEST_TITLES[data.testId] !== data.testTitle) {
    throw new Error("Unknown test.");
  }
  const isIq = data.scoreType === "iq";
  if (!isIq && data.scoreType !== "percentage") throw new Error("Invalid score type.");
  if (!Number.isInteger(data.score) || data.score < (isIq ? 55 : 0) || data.score > (isIq ? 160 : 100)) {
    throw new Error("Invalid score.");
  }
  if (typeof data.band !== "string" || !data.band.trim() || data.band.length > 80) {
    throw new Error("Invalid score band.");
  }
  if (data.percentile !== null && (!Number.isInteger(data.percentile) || data.percentile < 1 || data.percentile > 99)) {
    throw new Error("Invalid percentile.");
  }
  if (!Number.isFinite(data.latitude) || data.latitude < -90 || data.latitude > 90 ||
      !Number.isFinite(data.longitude) || data.longitude < -180 || data.longitude > 180) {
    throw new Error("Valid device coordinates are required.");
  }
  if (!Number.isFinite(data.accuracyMeters) || data.accuracyMeters < 0 || data.accuracyMeters > 1000000) {
    throw new Error("Invalid location accuracy.");
  }
  if (!Number.isInteger(data.totalQuestions) || data.totalQuestions < 1 || data.totalQuestions > 100 ||
      !Number.isInteger(data.correctCount) || data.correctCount < 0 || data.correctCount > data.totalQuestions ||
      !Number.isInteger(data.skippedCount) || data.skippedCount < 0 || data.skippedCount > data.totalQuestions ||
      !Number.isInteger(data.elapsedSeconds) || data.elapsedSeconds < 0 || data.elapsedSeconds > 86400) {
    throw new Error("Invalid result details.");
  }
  if (!Array.isArray(data.categories) || data.categories.length > 20 || data.categories.some(function (item) {
    return !item || typeof item.category !== "string" || item.category.length > 80 ||
      !Number.isInteger(item.pct) || item.pct < 0 || item.pct > 100;
  })) {
    throw new Error("Invalid category breakdown.");
  }
}

function getResultSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  return spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
}

function ensureHeaders(sheet) {
  const firstRow = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    return;
  }
  if (HEADERS.some(function (header, index) { return firstRow[index] !== header; })) {
    throw new Error('The "' + SHEET_NAME + '" tab has unexpected headers.');
  }
}

function safeCell(value) {
  const text = value.trim().replace(/[\u0000-\u001f\u007f]/g, " ");
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
