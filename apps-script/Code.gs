/**
 * ============================================================
 * Home Care Planner – Google Apps Script Web App
 * ============================================================
 * WHAT THIS DOES
 * - Receives form submissions from the Home Care Planner website.
 * - Appends each submission as a new row in a Google Sheet.
 *
 * SETUP (do these once)
 * 1. Create a Google Sheet (e.g. "Home Care Planner Responses").
 * 2. Open Extensions → Apps Script.
 * 3. Delete any default code and paste this entire file. Save.
 * 4. Run the setupSheet() function once and approve permissions.
 *    (If Google shows a warning: click "Advanced" → "Go to project (unsafe)"
 *     — this is safe because it is your own script.)
 * 5. Click Deploy → New deployment.
 *      - Type: Web app
 *      - Description: Home Care Planner
 *      - Execute as: Me
 *      - Who has access: Anyone
 *    Click Deploy and copy the Web app URL (it ends with /exec).
 * 6. Paste that URL into config.js as APPS_SCRIPT_URL.
 *
 * TO UPDATE THE CODE LATER
 * - Edit this file in the Apps Script editor and Save.
 * - Then go to Deploy → Manage deployments → Edit (pencil) →
 *   Version: New version → Deploy.
 * - The /exec URL stays the same. You do NOT need to change config.js.
 * ============================================================
 */

// The name of the tab (sheet) where responses are stored.
// This must match SHEET_NAME in config.js (default: "Submissions").
var SHEET_NAME = 'Submissions';

// Maximum characters stored per cell (prevents oversized cells).
var MAX_CELL_LENGTH = 500;

// Header row written to the sheet.
var HEADERS = [
  'Timestamp',
  'City',
  'Home Type',
  'Tenure',
  'Household',
  'Last Service',
  'Booked When',
  'Experience',
  'Comment',
  'Plan Generated',
  'Page URL',
  'Submission ID',
  'Book Again',
  'Use Planner'
];

/**
 * Run this once from the Apps Script editor to create the sheet and header row.
 * (Run → select setupSheet → Run)
 */
function setupSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = getOrCreateSheet_(ss);
  ensureHeader_(sheet);
  Logger.log('Setup complete. Sheet "' + SHEET_NAME + '" is ready.');
}

/**
 * Handles POST requests from the website form.
 * Expects a JSON body with the submission fields.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;

  try {
    // Get a lock so simultaneous submissions do not collide.
    locked = lock.tryLock(10000); // wait up to 10 seconds
    if (!locked) {
      return jsonResponse_({ ok: false, error: 'Server is busy. Please try again.' });
    }

    // Parse the incoming body safely.
    var data = parseBody_(e);
    if (!data) {
      return jsonResponse_({ ok: false, error: 'Invalid request body. Expected JSON.' });
    }

    // Validate required fields.
    var required = ['city', 'homeType', 'tenure', 'household', 'lastService', 'bookedWhen', 'experience'];
    var missing = [];
    for (var i = 0; i < required.length; i++) {
      var key = required[i];
      var val = data[key];
      if (val === undefined || val === null || String(val).trim() === '') {
        missing.push(key);
      }
    }
    if (missing.length > 0) {
      return jsonResponse_({ ok: false, error: 'Missing required fields: ' + missing.join(', ') });
    }

    // Prepare values (trim and cap length).
    var timestamp = safeCell_(data.timestamp || new Date().toISOString());
    var city = safeCell_(data.city);
    var homeType = safeCell_(data.homeType);
    var tenure = safeCell_(data.tenure);
    var household = safeCell_(data.household);
    var lastService = safeCell_(data.lastService);
    var bookedWhen = safeCell_(data.bookedWhen);
    var experience = safeCell_(data.experience);
    var comment = safeCell_(data.comment || '');
    var bookAgain = safeFeedbackValue_(data.book_again);
    var usePlanner = safeFeedbackValue_(data.use_planner);
    var planGenerated = (data.planGenerated === true || data.planGenerated === 'true') ? 'TRUE' : 'FALSE';
    var pageUrl = safeCell_(data.pageUrl || '');
    var submissionId = Utilities.getUuid();

    // Open the sheet and append the row.
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getOrCreateSheet_(ss);
    ensureHeader_(sheet);

    sheet.appendRow([
      timestamp,
      city,
      homeType,
      tenure,
      household,
      lastService,
      bookedWhen,
      experience,
      comment,
      planGenerated,
      pageUrl,
      submissionId,
      bookAgain,
      usePlanner
    ]);

    return jsonResponse_({ ok: true, id: submissionId });

  } catch (err) {
    // Log the error for debugging in Apps Script Executions.
    Logger.log('doPost error: ' + (err && err.message ? err.message : String(err)));
    return jsonResponse_({ ok: false, error: 'Something went wrong while saving.' });
  } finally {
    if (locked) {
      lock.releaseLock();
    }
  }
}

/**
 * Handles GET requests. Useful for testing the URL in a browser.
 */
function doGet(e) {
  return jsonResponse_({ ok: true, status: 'running' });
}

/**
 * Parses the JSON body from the POST request.
 * Returns the parsed object, or null if parsing fails.
 */
function parseBody_(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return null;
    }
    var contents = e.postData.contents;
    if (typeof contents !== 'string' || contents.trim() === '') {
      return null;
    }
    return JSON.parse(contents);
  } catch (err) {
    Logger.log('parseBody_ error: ' + err);
    return null;
  }
}

/**
 * Gets the target sheet by name, or creates it if missing.
 */
function getOrCreateSheet_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  return sheet;
}

/**
 * Writes initial headers and appends missing feedback headers without
 * changing the existing column order.
 */
function ensureHeader_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.appendRow(HEADERS);
    // Freeze the header row and make it bold for readability.
    sheet.setFrozenRows(1);
    var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#F3EFFA');
    return;
  }

  var lastColumn = sheet.getLastColumn();
  if (lastColumn === 0) {
    return;
  }

  var existingHeaders = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  var missingHeaders = [];
  for (var i = 0; i < HEADERS.length; i++) {
    if (existingHeaders.indexOf(HEADERS[i]) === -1) {
      missingHeaders.push(HEADERS[i]);
    }
  }
  if (missingHeaders.length > 0) {
    var newHeaderRange = sheet.getRange(1, lastColumn + 1, 1, missingHeaders.length);
    newHeaderRange.setValues([missingHeaders]);
    newHeaderRange.setFontWeight('bold');
    newHeaderRange.setBackground('#F3EFFA');
  }
}

/**
 * Returns a supported optional feedback value, defaulting old submissions.
 */
function safeFeedbackValue_(value) {
  return value === 'No' || value === 'Yes' || value === 'Maybe' ? value : 'Maybe';
}

/**
 * Trims a value and caps it to MAX_CELL_LENGTH characters.
 * Always returns a string.
 */
function safeCell_(value) {
  var str = String(value === undefined || value === null ? '' : value);
  str = str.trim();
  if (str.length > MAX_CELL_LENGTH) {
    str = str.substring(0, MAX_CELL_LENGTH);
  }
  return str;
}

/**
 * Returns a JSON response.
 */
function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
