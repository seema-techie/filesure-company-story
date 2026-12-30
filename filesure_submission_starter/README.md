# FileSure Company Story — Tarangini Packaging

A static, browser-based company filing story viewer built for the FileSure take-home task.

## Run locally
Open `index.html` in a modern browser. The page uses CDN-hosted Tailwind CSS, Chart.js and Google Fonts, so an internet connection is required for the full styling and charts.

## Deploy free
### GitHub Pages
1. Create a **public** GitHub repository.
2. Upload `index.html`, `styles.css`, the `js/` folder, and the `data/` folder.
3. In the repository, open **Settings → Pages**.
4. Select **Deploy from a branch**, choose `main` and `/ (root)`, then save.
5. Wait for GitHub Pages to publish and test the public URL in a private/incognito window.

### Vercel
1. Import the public GitHub repository into Vercel.
2. Select the framework preset **Other**.
3. Leave build command empty and output directory as `.`.
4. Deploy, then test the public URL without signing in.

## Features
- One-minute company story and company snapshot
- Revenue, profit and net-margin charts with INR normalization
- Year-by-year filing timeline and searchable filing ledger
- Data-quality findings with handling explanations
- Raw, cleaned/normalized and audit-report JSON downloads
- JSON upload/paste, empty and malformed-input states, and a 200-record stress preset
- Responsive layouts for desktop and mobile

## Important data note
The company and all figures are synthetic. The input dataset is included at `data/filings.json` and is also embedded as the default sample so the page opens with a populated story.

## Known limitations to test before submission
- The 200-record preset is a basic stress check, not proof of performance on arbitrarily large files. Test at least 1,000 records and a larger JSON upload before submitting.
- The parser checks the JSON root and that each filing is an object, but it does not enforce a complete schema for every filing form. Test missing/invalid dates, unknown units, missing financial years, and non-numeric financial values.
- The FY 2023-24 unit correction is a clearly labelled heuristic, not a verified fact. Keep the raw-filed toggle visible and explain that the original filing says lakhs while the adjusted view assumes crores.
- The page relies on external CDNs for Tailwind, Chart.js and fonts. The site needs internet access for full presentation and charts.
- The project is a client-side static app; no server or database is required for this synthetic-data task.

## Submission checklist
- [ ] Public live URL opens without sign-in
- [ ] Public GitHub repository contains all source files
- [ ] `ai-chats/` contains the **unedited, genuine** Gemini/ChatGPT chat exports in Markdown
- [ ] AI chat share links are public and pasted into the FileSure form
- [ ] Demo video shows screen, face and voice and is viewable by anyone with the link
- [ ] Test live site in a private/incognito window and on a phone
