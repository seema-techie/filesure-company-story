# Pre-submission QA checklist

Run these checks against the deployed public URL, not only the local file.

## Core story
- [ ] Company name and synthetic-data disclaimer are visible.
- [ ] One-minute story reads naturally and does not present assumptions as verified facts.
- [ ] Timeline is chronological and includes the FY 2020-21 Accounts gap.
- [ ] Revenue/profit charts and financial table agree.

## Known sample-data checks
- [ ] 19 raw filings are reported.
- [ ] Duplicate filing ID S1081 is detected and only counted once.
- [ ] DD/MM/YYYY date on S1081 is normalized to 2019-10-29.
- [ ] FY 2021-22 uses revised filing S1171 rather than S1166.
- [ ] FY 2023-24 raw unit remains visible as lakhs; assumed-crores view is explicitly labelled.
- [ ] FY 2020-21 missing Accounts year is shown as a gap, not interpolated.
- [ ] S1190 loan repayment date is flagged as earlier than S1102 registration date.
- [ ] Director change from Arvind Rao to Farah Khan is represented.

## Inputs and downloads
- [ ] Empty preset shows a helpful empty state and restore action works.
- [ ] Malformed preset shows a readable error and recovery action works.
- [ ] Valid uploaded JSON replaces the sample data.
- [ ] Missing `filings` array is rejected with a useful message.
- [ ] A non-object filing row is rejected with a useful message.
- [ ] Unknown units and non-numeric financial values are flagged, not silently charted.
- [ ] Test 1,000+ records; search and scrolling remain usable.
- [ ] Raw JSON download matches the uploaded input.
- [ ] Cleaned JSON is valid JSON and preserves raw values plus normalization flags.
- [ ] Data-quality report is valid JSON and includes detected issues.

## Responsive and public access
- [ ] Check at phone width (around 375–390 px): no page-level horizontal overflow.
- [ ] Check tablet and laptop widths.
- [ ] Charts resize correctly after changing unit and after loading new JSON.
- [ ] All navigation links and buttons work.
- [ ] Public site opens in a private/incognito window without signing in.
- [ ] External CDN assets load on the deployed host.
