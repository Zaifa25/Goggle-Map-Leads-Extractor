# Google Maps Lead Extractor (Chrome Extension)

Extracts business leads (Name, Address, Phone, Website, Email) from Google Maps
search results and exports them to CSV or Excel. Built with React, Bootstrap 5,
and Chrome Extension Manifest V3.

## ⚠️ Before you use this

- Scraping Google Maps is **not officially supported** by Google and may conflict
  with Google's Terms of Service. Use at your own risk, at a reasonable pace, and
  only for data you're legally permitted to collect (e.g. public business listings,
  not personal/private information).
- Google frequently changes its Maps markup. The DOM selectors in `content.js`
  are marked clearly and may need small updates if extraction stops working.
- Email discovery works by fetching a business's own public website (home,
  `/contact`, `/about`, etc.) and looking for a `mailto:` link or a visible email
  address. It cannot find an email if the business has no website or doesn't
  publish one.

## Project structure

```
google-maps-lead-extractor/
├── manifest.json          # MV3 manifest
├── background.js          # Service worker: state, messaging, email lookups
├── content.js              # Injected into Maps pages: scroll + scrape
├── popup.html / popup.css  # Popup shell
├── popup.bundle.js         # Built React app (generated, see below)
├── assets/bootstrap.min.css
├── icons/
└── src/                    # React source
    ├── components/         # Header, StatsBar, ProgressSection, Controls,
    │                        # ResultsTable, ExportSection, Alerts
    ├── hooks/useExtractionState.js
    ├── services/chromeMessaging.js
    ├── utils/exportUtils.js
    ├── App.js
    └── index.js
```

## How it works

1. **content.js** runs on `google.com/maps` pages. It scrolls the results feed,
   clicks each new listing to open its detail panel, and reads the business
   name, address, phone number, and website from that panel. Results and
   progress are sent to the background service worker.
2. **background.js** holds the source of truth for extraction state (so it
   survives the popup closing), relays Start/Pause/Resume/Stop commands to the
   content script, de-duplicates by name+address, and — for every business with
   a website — fetches a few likely pages and scans them for an email address.
3. **popup.html / popup.bundle.js** is a React + Bootstrap UI that shows live
   stats, a progress bar, the results table, and Export CSV / Export Excel
   buttons (Excel export uses the SheetJS `xlsx` library).

## Rebuilding the popup after editing `src/`

The popup UI is authored in React (JSX) under `src/` and compiled ahead of time
into a single `popup.bundle.js` with esbuild — this keeps the extension CSP-safe
(no `eval`, no remote scripts), which Manifest V3 requires.

```bash
npm install
node build.js
```

This regenerates `popup.bundle.js`. Do this any time you change a file in `src/`.

## Loading the extension in Chrome

1. Run `npm install && node build.js` if you've made source changes (a built
   `popup.bundle.js` is already included).
2. Go to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select this folder.
5. Navigate to Google Maps and run a search (e.g. "Dentists in Chicago").
6. Click the extension icon and press **Start Extraction**.

## Using it

- **Start Extraction** — begins scrolling and scraping the current Maps search.
- **Pause / Resume** — temporarily halt without losing progress.
- **Stop** — ends the run; results collected so far are kept.
- **Clear Results** — wipes the current result set.
- **Export CSV / Export Excel** — downloads de-duplicated results with columns
  Business Name, Address, Phone Number, Website, Email.

Missing fields are always shown as `Not Available` rather than left blank.
