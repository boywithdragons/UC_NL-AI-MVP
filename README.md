# Home Care Planner – Urban Company AI MVP

A simple, static website that builds a personalised **90-day home care plan** for a visitor based on their home profile and last service. When someone submits the form, their answers (including optional feedback and comments) are saved automatically to a **Google Sheet**.

This project is built with plain HTML, CSS, and JavaScript. There is **no build step**, no server to run, and no API keys in the website code.

---

## What you get

- A mobile-friendly web page (`index.html`) with a short home-profile form.
- A rule-based planner (`app.js`) that shows a 90-day care plan on screen.
- A Google Apps Script (`apps-script/Code.gs`) that saves each submission into a Google Sheet.
- A GitHub Actions workflow (`.github/workflows/pages.yml`) that publishes the site to GitHub Pages automatically.

---

## Files in this project

| File | What it does |
|---|---|
| `index.html` | The web page (form + results). |
| `styles.css` | All the styling. |
| `app.js` | Form validation, plan generation, and saving the submission. |
| `config.js` | **The only file you need to edit.** Holds your Apps Script URL. |
| `apps-script/Code.gs` | Google Apps Script that receives submissions and appends rows to your sheet. |
| `README.md` | This guide. |
| `.github/workflows/pages.yml` | Auto-deploys the site to GitHub Pages on every push to `main`. |
| `.gitignore` | Tells Git to ignore junk files. |

---

## Step-by-step setup (beginner friendly)

Follow these steps in order. You only need a Google account and a GitHub account.

### STEP 1 — Create a Google Sheet

1. Go to [https://sheets.google.com](https://sheets.google.com) and sign in.
2. Click **+ Blank** to create a new spreadsheet.
3. Name it **Home Care Planner Responses** (click the title at the top left).
4. Keep this tab open — you will connect it to the script next.

> **What is a Google Sheet?** It is like an Excel file that lives in your Google Drive. Each form submission will become one row in this sheet.

---

### STEP 2 — Add the Apps Script

1. In your Google Sheet, click **Extensions** → **Apps Script**.
2. A new tab opens with a code editor. You will see a small sample function (`myFunction`). **Delete all of that code.**
3. Open the file `apps-script/Code.gs` from this project (on your computer or in this repository).
4. Copy **everything** in `Code.gs` and paste it into the Apps Script editor.
5. Click the **Save** icon (or press `Ctrl + S` / `Cmd + S`).
6. At the top, you can rename the project to **Home Care Planner** (optional, but helpful).

> **What is Apps Script?** It is a small program that runs inside Google’s system. Our script receives the form answers from the website and writes them into your sheet.

---

### STEP 3 — Run `setupSheet` once and approve permissions

This creates the header row in your sheet.

1. In the Apps Script editor, look at the toolbar near the top. There is a dropdown that shows a function name.
2. Select **`setupSheet`** from that dropdown.
3. Click **Run**.
4. Google will ask you to review permissions (because the script wants to edit your spreadsheet). This is normal.
   - Click **Review permissions**.
   - Choose your Google account.
   - If you see **“Google hasn’t verified this app”**, click **Advanced** → **Go to Home Care Planner (unsafe)**.
     - This sounds scary, but it is safe here because **you** created this script and it only touches **your** sheet.
   - Click **Allow**.
5. Go back to your Google Sheet tab. You should now see a row of column headers (Timestamp, City, Home Type, etc.) on the first row of a tab called **Submissions**.

> You only need to do this step once.

---

### STEP 4 — Deploy the script as a Web App (get your URL)

This is the step that gives you the URL the website will send data to.

1. In the Apps Script editor, click **Deploy** (top right) → **New deployment**.
2. Next to “Select type”, click the gear icon and choose **Web app**.
3. Fill in these settings carefully:
   - **Description:** `Home Care Planner` (or anything you like)
   - **Execute as:** **Me** (your email)
   - **Who has access:** **Anyone**
4. Click **Deploy**.
5. Copy the **Web app URL** that appears. It will look something like this:
   `https://script.google.com/macros/s/AKfycb.../exec`
   It must end with **`/exec`**.
6. Click **Done**.

> **Important:** “Who has access: Anyone” means anyone with the link can submit the form to your sheet. That is what we want for a public website. The script only accepts the form fields it expects.

**Keep this URL safe — you will paste it in the next step.**

---

### STEP 5 — Paste the URL into `config.js`

1. Open the file `config.js` in this project.
2. Find this line:
   ```js
   APPS_SCRIPT_URL: "PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE",
   ```
3. Replace `PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE` with the URL you copied in Step 4. Keep the quotes.

   It should look like this (your URL will be different):
   ```js
   APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxx/exec",
   ```
4. Save the file.
5. Commit and push the change to your GitHub repository (see Step 6).

> **This is the only code change you ever need to make.**

---

### STEP 6 — Put the site on GitHub and turn on GitHub Pages

#### 6A. Create a GitHub repository
1. Go to [https://github.com](https://github.com) and sign in.
2. Click the **+** (top right) → **New repository**.
3. Name it something like `home-care-planner`.
4. Choose **Public** (required for free GitHub Pages on personal accounts).
5. Click **Create repository**.

#### 6B. Upload the files
You can use either the website or Git. Pick one:

**Option A — Upload on the GitHub website (easiest):**
1. On your new repository page, click **uploading an existing file**.
2. Drag and drop **all** the project files and folders into the page, keeping the same structure:
   - `index.html`, `styles.css`, `app.js`, `config.js`, `README.md`, `.gitignore`
   - the `apps-script` folder (with `Code.gs` inside)
   - the `.github/workflows` folder (with `pages.yml` inside)
3. Click **Commit changes**.

> **Tip:** GitHub’s web uploader can be fussy about folders. If the `.github/workflows/pages.yml` file is hard to upload, create it manually: in the repo, click **Add file → Create new file**, type `.github/workflows/pages.yml` as the name (GitHub will create the folders), paste the file contents, and commit.

**Option B — Use Git (if you have it installed):**
```bash
git init
git add .
git commit -m "Initial commit: Home Care Planner"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/home-care-planner.git
git push -u origin main
```

#### 6C. Turn on GitHub Pages
1. In your repository, go to **Settings** → **Pages** (left sidebar).
2. Under **Source**, select **GitHub Actions**.
3. That’s it. The workflow in `.github/workflows/pages.yml` will publish the site automatically on every push to `main`.

#### 6D. Get your site URL
1. Go to the **Actions** tab in your repository. You should see a workflow run called “Deploy to GitHub Pages”.
2. Wait for it to finish with a green check mark (usually under 1 minute).
3. Click the completed run — the page will show your site URL. It will look like:
   `https://YOUR-USERNAME.github.io/home-care-planner/`
4. You can also find this URL later in **Settings → Pages**.

---

### STEP 7 — Test it

1. Open your GitHub Pages URL.
2. Fill in the form and click **“Build my home care plan”**.
3. You should see your 90-day plan on the page.
4. You should also see a small message saying **“Saved – thank you!”**
5. Open your Google Sheet and check the **Submissions** tab. A new row should appear with your answers.

If the row appears — you’re done! 🎉

---

### STEP 8 — Troubleshooting

| Problem | What to check |
|---|---|
| The page shows **“Could not save right now, but your plan is ready.”** | The plan still works (it is generated on the page). The save failed. Check that `config.js` has the correct Web app URL (it must end with `/exec`). Also make sure the deployment is set to **Who has access: Anyone** (Step 4). |
| No new row appears in the sheet | 1) Confirm the URL in `config.js` is the `/exec` URL from Step 4. 2) Make sure you ran `setupSheet` once (Step 3). 3) If you **edited Code.gs after deploying**, you must create a **new version** of the deployment (see note below). 4) Check the Apps Script execution log (see below). |
| I edited `Code.gs` but the site still uses the old behaviour | After editing Code.gs, go to **Deploy → Manage deployments → (pencil/edit icon) → Version: New version → Deploy**. The URL stays the same — you do **not** need to change `config.js`. |
| Google shows a permissions / “unverified app” warning | This is normal for your own script. Click **Advanced** → **Go to Home Care Planner (unsafe)** → **Allow**. It is safe because the script belongs to you and only writes to your own sheet. |
| “Authorization required” or the script won’t run | Run `setupSheet` again from the Apps Script editor and complete the permission prompt. |
| The form says “Please fix the highlighted fields” | Fill in every required field (the ones marked with *). The comment box is optional. |
| The GitHub Pages site shows a 404 | Make sure Pages is set to **Source: GitHub Actions** (Settings → Pages). Check the **Actions** tab to confirm the deploy workflow ran successfully. Also confirm your default branch is named `main`. |
| How do I view the Apps Script execution log? | Open the Apps Script editor → click **Executions** (left sidebar, clock icon). You’ll see each run, including errors. Click one to see details. |

**How to view the Apps Script execution log (step by step):**
1. Open your Google Sheet → **Extensions → Apps Script**.
2. In the left sidebar, click the **Executions** icon (looks like a clock).
3. You will see a list of recent runs. A failed run shows a red icon. Click it to read the error message.

---

## A note on privacy and safety

- The website does **not** book any services and does **not** contact anyone.
- The website does **not** contain any API keys or secrets.
- The only data sent anywhere is the form submission, and it goes **only** to the Google Apps Script URL you paste into `config.js`.
- The optional comment is saved as plain text in your sheet (capped at 500 characters).
- Optional "book again" and "use the planner" feedback is saved in two columns appended after the existing submission columns. Older submissions default to "Maybe".

---

## Customising

- **Change the brand name:** edit `BRAND_NAME` in `config.js`.
- **Change the sheet tab name:** edit `SHEET_NAME` in `config.js` AND the `SHEET_NAME` constant at the top of `apps-script/Code.gs` (keep them the same), then redeploy the script (new version).
- **Change the plan logic:** edit the `SERVICE_INFO`, `getSeasonalNote`, and `buildPlan` sections in `app.js`.
- **Change colours or layout:** edit `styles.css`.

---

## Local preview (optional)

You do not need any special tools. Just double-click `index.html` to open it in your browser.

For the most accurate test (including the save step), use a simple local server or the GitHub Pages URL, because some browsers handle local file pages differently. But the plan itself works either way.

---

## License

This project is provided as an MVP/demo. Use and adapt it for your own planning needs.
