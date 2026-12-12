# Home Care Planner Responses (Spreadsheet Template)

This folder contains a ready-to-use spreadsheet template for the Home Care Planner.

## Files
- Home-Care-Planner-Responses-template.csv ? the header row + one sample row. Import this into Google Sheets.

## How to use (recommended: create directly in Google Sheets)
You do NOT need to upload this CSV if you follow the main project README. The Apps Script setupSheet() function creates the headers for you automatically.

**Easiest path (matches README):**
1. Create a new Google Sheet named **Home Care Planner Responses**.
2. Go to **Extensions ? Apps Script**, paste pps-script/Code.gs, save.
3. Run setupSheet() once and approve permissions.
4. The "Submissions" tab will be created with the correct headers.

## If you prefer to import the CSV
1. Create a new Google Sheet named **Home Care Planner Responses**.
2. Go to **File ? Import ? Upload** and select Home-Care-Planner-Responses-template.csv.
3. Choose **Replace spreadsheet** or **Insert new sheet**, then import.
4. Rename the imported tab to **Submissions** (this must match SHEET_NAME in config.js and in Code.gs).
5. Delete the sample row (row 2) if you don't want it.
6. Then continue with the Apps Script setup from the main README (Step 2 onward). 
   - Note: you can skip running setupSheet() if the headers are already there, but it's safe to run.

## Columns (must match the Apps Script)
1. Timestamp (ISO string)
2. City
3. Home Type
4. Tenure
5. Household
6. Last Service
7. Booked When
8. Experience
9. Comment
10. Plan Generated
11. Page URL
12. Submission ID
13. Book Again (optional; No, Maybe, or Yes)
14. Use Planner (optional; No, Maybe, or Yes)

The two feedback columns are appended after the existing columns so previous
column positions remain unchanged. Older submissions default to "Maybe" for
both questions.

Do not rename these columns unless you also update apps-script/Code.gs.
