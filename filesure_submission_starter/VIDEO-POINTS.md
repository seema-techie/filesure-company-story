# Demo video — speaking points (not a script)

Keep this as short prompts on paper. Explain in your own words; do not read paragraphs.

1. **What I built**
   - A company filing story viewer for Tarangini Packaging.
   - It turns a list of synthetic MCA-style filings into a quick company story.

2. **Show the customer journey**
   - Start with the one-minute story and company snapshot.
   - Show revenue/profit trend and the missing-year gap.
   - Open Data Health and explain one or two detected issues.
   - Show the timeline and searchable filing ledger.
   - Download one JSON output.

3. **Trace one input to result**
   - Show the mixed units in the source records.
   - Explain normalization to INR before charting.
   - Show the raw-versus-assumed unit toggle and explain why it is an assumption.

4. **What can go wrong**
   - Duplicate IDs, mixed date formats, missing financial years, malformed JSON, empty input, unknown units, impossible loan chronology, and large files.

5. **How I checked it**
   - Explain the sample-data checks and edge-case presets you personally ran.
   - Only claim tests you actually performed.

6. **How I used AI**
   - Describe your real prompts, where the first answer was wrong or incomplete, and how you corrected it.
   - Show a genuine example from your exported Gemini chat.

7. **Decisions**
   - Explain why the app is static/client-side for this small synthetic-data task.
   - Explain what you would modularize or add before production.
