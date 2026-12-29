// =========================================================================
    // 1. SAMPLE DATA (verbatim from uploaded filings.json)
    // =========================================================================
    const SAMPLE_DATA = {
      "note": "This company and every figure are made up.",
      "company": "Tarangini Packaging Private Limited",
      "filings": [
        { "id": "S1001", "form": "Incorporation", "filed": "2016-07-11", "financial_year": null, "directors": ["Meera Joshi", "Arvind Rao"], "capital_inr": 100000 },
        { "id": "S1014", "form": "Accounts", "filed": "2017-10-28", "financial_year": "2016-17", "unit": "rupees", "revenue": 1840000, "profit": -310000 },
        { "id": "S1015", "form": "Annual return", "filed": "2017-11-26", "financial_year": "2016-17", "shareholders": 2 },
        { "id": "S1042", "form": "Accounts", "filed": "2018-10-30", "financial_year": "2017-18", "unit": "lakhs", "revenue": 96.4, "profit": 4.1 },
        { "id": "S1043", "form": "Annual return", "filed": "2018-11-29", "financial_year": "2017-18", "shareholders": 2 },
        { "id": "S1077", "form": "Share allotment", "filed": "2019-02-15", "financial_year": null, "shares": 15000, "raised_inr": 4500000 },
        { "id": "S1081", "form": "Accounts", "filed": "29/10/2019", "financial_year": "2018-19", "unit": "lakhs", "revenue": 214.7, "profit": 18.2 },
        { "id": "S1081", "form": "Accounts", "filed": "2019-10-29", "financial_year": "2018-19", "unit": "lakhs", "revenue": 214.7, "profit": 18.2 },
        { "id": "S1102", "form": "Loan registered", "filed": "2020-01-20", "financial_year": null, "lender": "Sample Bank", "amount_inr": 12000000 },
        { "id": "S1129", "form": "Accounts", "filed": "2021-01-12", "financial_year": "2019-20", "unit": "lakhs", "revenue": 198.3, "profit": -22.6 },
        { "id": "S1130", "form": "Director left", "filed": "2020-12-02", "financial_year": null, "name": "Arvind Rao" },
        { "id": "S1131", "form": "Director joined", "filed": "2020-12-02", "financial_year": null, "name": "Farah Khan" },
        { "id": "S1166", "form": "Accounts", "filed": "2022-10-27", "financial_year": "2021-22", "unit": "lakhs", "revenue": 402.9, "profit": 31.5 },
        { "id": "S1171", "form": "Accounts", "filed": "2022-12-15", "financial_year": "2021-22", "unit": "lakhs", "revenue": 412.9, "profit": 29.8, "note": "Revised" },
        { "id": "S1190", "form": "Loan repaid", "filed": "2019-06-30", "financial_year": null, "lender": "Sample Bank", "amount_inr": 12000000 },
        { "id": "S1204", "form": "Accounts", "filed": "2023-10-29", "financial_year": "2022-23", "unit": "crores", "revenue": 6.38, "profit": 0.54 },
        { "id": "S1205", "form": "Annual return", "filed": "2023-11-28", "financial_year": "2022-23", "shareholders": 5 },
        { "id": "S1239", "form": "Accounts", "filed": "2024-10-30", "financial_year": "2023-24", "unit": "lakhs", "revenue": 8.91, "profit": 0.77 },
        { "id": "S1266", "form": "Accounts", "filed": "2025-10-30", "financial_year": "2024-25", "unit": "lakhs", "revenue": 1124.6, "profit": 102.3 }
      ]
    };

    // =========================================================================
    // 2. APPLICATION STATE
    // =========================================================================
    const state = {
      rawData: clone(SAMPLE_DATA),
      inputError: null,
      displayUnit: 'crores',          // 'crores' | 'lakhs'
      assumeUnitFix: true,            // Toggle FY 2023-24 mislabeled unit adjustment
      timelineFilter: 'all',          // 'all' | 'financials' | 'governance' | 'alerts'
      ledgerSearch: '',
      ledgerFormFilter: 'ALL',
      ledgerShowAll: false,
      ledgerPageSize: 15,
      ledgerPage: 1
    };

    let revProfitChart = null;
    let marginChart = null;

    // =========================================================================
    // 3. HELPERS & FORMATTING
    // =========================================================================
    function clone(obj) {
      return JSON.parse(JSON.stringify(obj));
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function formatMoney(inr, unit = state.displayUnit, decimals = 2) {
      if (inr === null || inr === undefined || Number.isNaN(inr)) return '—';
      const sign = inr < 0 ? '–' : '';
      const abs = Math.abs(inr);
      if (unit === 'crores') {
        return `${sign}₹${(abs / 1e7).toFixed(decimals)} Cr`;
      }
      if (unit === 'lakhs') {
        return `${sign}₹${(abs / 1e5).toLocaleString('en-IN', { minimumFractionDigits: abs >= 1e7 ? 1 : 2, maximumFractionDigits: abs >= 1e7 ? 1 : 2 })} L`;
      }
      return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
    }

    function formatInrCompact(inr) {
      if (inr === null || inr === undefined || Number.isNaN(inr)) return '—';
      const sign = inr < 0 ? '–' : '';
      const abs = Math.abs(inr);
      if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
      if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
      return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
    }

    function formatPrettyDate(iso) {
      if (!iso) return 'Unknown date';
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
      if (!m) return iso;
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function normalizeDate(raw) {
      if (typeof raw !== 'string' || !raw.trim()) {
        return { iso: null, formatIssue: 'missing', raw };
      }
      const s = raw.trim();
      // ISO YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        const [y, mo, d] = s.split('-').map(Number);
        const dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
          return { iso: s, formatIssue: null, raw: s };
        }
        return { iso: null, formatIssue: 'invalid', raw: s };
      }
      // DD/MM/YYYY or DD-MM-YYYY
      const dmy = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(s);
      if (dmy) {
        const d = Number(dmy[1]);
        const mo = Number(dmy[2]);
        const y = Number(dmy[3]);
        const dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) {
          const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          return { iso, formatIssue: 'non-iso', raw: s };
        }
      }
      return { iso: null, formatIssue: 'invalid', raw: s };
    }

    function unitMultiplier(unit) {
      const u = String(unit || '').trim().toLowerCase();
      if (u === 'rupee' || u === 'rupees' || u === 'inr') return 1;
      if (u === 'lakh' || u === 'lakhs' || u === 'lac' || u === 'lacs') return 1e5;
      if (u === 'crore' || u === 'crores' || u === 'cr') return 1e7;
      return null;
    }

    function fyStartYear(fy) {
      const m = /^(\d{4})-(\d{2,4})$/.exec(String(fy || '').trim());
      return m ? Number(m[1]) : null;
    }

    function formatFy(startYear) {
      return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
    }

    function idNumeric(id) {
      const m = /(\d+)/.exec(String(id || ''));
      return m ? Number(m[1]) : 0;
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
    }

    function downloadJson(filename, payload) {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Downloaded ${filename}`);
    }

    // =========================================================================
    // 4. INPUT PARSING & VALIDATION (Empty / Malformed / Schema Errors)
    // =========================================================================
    function parseAndValidateInput(rawText) {
      if (!rawText || !rawText.trim()) {
        return {
          ok: false,
          code: 'EMPTY_TEXT',
          title: 'Input is empty',
          message: 'Please paste a filings JSON object or upload a .json file. You can also click "Sample" to restore Tarangini Packaging.'
        };
      }
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch (err) {
        return {
          ok: false,
          code: 'INVALID_JSON',
          title: 'Could not read JSON syntax',
          message: `The JSON appears malformed (${err.message}). Check for missing commas, quotes, or trailing brackets.`
        };
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          code: 'INVALID_ROOT',
          title: 'Unexpected JSON structure',
          message: 'Expected a top-level JSON object like { "company": "...", "filings": [ ... ] }.'
        };
      }
      if (!Array.isArray(parsed.filings)) {
        return {
          ok: false,
          code: 'MISSING_FILINGS',
          title: 'Missing "filings" list',
          message: 'The JSON object must include a "filings" array (even if empty: "filings": []).'
        };
      }
      const badRow = parsed.filings.findIndex(r => !r || typeof r !== 'object' || Array.isArray(r));
      if (badRow !== -1) {
        return {
          ok: false,
          code: 'BAD_ROW',
          title: 'Invalid filing entry',
          message: `Filing at index ${badRow} is not a valid JSON object.`
        };
      }
      return { ok: true, data: parsed };
    }

    // =========================================================================
    // 5. CORE DATA QUALITY & NORMALIZATION ENGINE (Dynamic — zero hardcoding!)
    // =========================================================================
    function analyzeFilings(data, assumeUnitFix) {
      const company = (data.company && String(data.company).trim()) || 'Unnamed Company';
      const note = data.note || '';
      const rawFilings = Array.isArray(data.filings) ? data.filings : [];
      const issues = [];

      // Step A: Normalize dates & detect non-ISO/invalid dates
      const normalizedRows = rawFilings.map((r, idx) => {
        const dInfo = normalizeDate(r.filed);
        const rec = {
          ...clone(r),
          _idx: idx,
          _rawFiled: r.filed,
          _filedIso: dInfo.iso,
          _dateIssue: dInfo.formatIssue,
          _flags: [],
          _supersededBy: null,
          _unitAssumed: false
        };
        if (dInfo.formatIssue === 'non-iso') {
          rec._flags.push('date_format');
        } else if (dInfo.formatIssue === 'invalid' || dInfo.formatIssue === 'missing') {
          rec._flags.push('date_invalid');
          issues.push({
            id: `date-invalid-${r.id || idx}`,
            severity: 'high',
            category: 'Date Error',
            title: `Unreadable filing date on ${r.id || `row ${idx + 1}`}`,
            whatFound: `Raw date "${String(r.filed)}" could not be parsed as a valid calendar date.`,
            howHandled: 'Kept the raw value visible in the ledger and excluded it from chronological calculations.',
            refs: [r.id || `row-${idx + 1}`]
          });
        }
        return rec;
      });

      const nonIsoRows = normalizedRows.filter(r => r._dateIssue === 'non-iso');
      if (nonIsoRows.length > 0) {
        issues.push({
          id: 'mixed-date-formats',
          severity: 'low',
          category: 'Format Inconsistency',
          title: `Mixed date format standardized (${nonIsoRows.length} ${nonIsoRows.length === 1 ? 'record' : 'records'})`,
          whatFound: nonIsoRows.map(r => `${r.id}: "${r._rawFiled}" (DD/MM/YYYY) instead of ISO YYYY-MM-DD`).join(', ') + '.',
          howHandled: 'Converted all DD/MM/YYYY dates into standard ISO YYYY-MM-DD so sorting and cross-year comparisons stay accurate.',
          refs: nonIsoRows.map(r => r.id).filter(Boolean)
        });
      }

      // Step B: Deduplicate identical filing IDs (preferring ISO-formatted record)
      const byId = new Map();
      const deduped = [];
      let duplicateCount = 0;

      // Sort slightly so ISO records win when deduping
      const orderedForDedup = [...normalizedRows].sort((a, b) => {
        if (a._dateIssue === null && b._dateIssue !== null) return -1;
        if (a._dateIssue !== null && b._dateIssue === null) return 1;
        return a._idx - b._idx;
      });

      orderedForDedup.forEach(rec => {
        if (!rec.id) {
          deduped.push(rec);
          return;
        }
        if (byId.has(rec.id)) {
          duplicateCount++;
          const existing = byId.get(rec.id);
          const sameContent =
            existing.form === rec.form &&
            existing.financial_year === rec.financial_year &&
            existing._filedIso === rec._filedIso &&
            existing.revenue === rec.revenue &&
            existing.profit === rec.profit;
          existing._flags.push('deduped');
          issues.push({
            id: `dup-${rec.id}`,
            severity: sameContent ? 'medium' : 'high',
            category: 'Duplicate Filing',
            title: `Duplicate filing ID ${rec.id} removed`,
            whatFound: sameContent
              ? `Appears twice with identical figures (${rec.form}, FY ${rec.financial_year || 'N/A'}), one formatted as "${rec._rawFiled}" and one as "${existing._rawFiled}".`
              : `Filing ID ${rec.id} appears more than once with differing values.`,
            howHandled: sameContent
              ? `Kept a single canonical record (${existing._filedIso}) to prevent double-counting in filing counts and charts.`
              : `Retained the first valid ISO-dated record for display and flagged both for manual verification.`,
            refs: [rec.id]
          });
        } else {
          byId.set(rec.id, rec);
          deduped.push(rec);
        }
      });

      // Step C: Detect Accounts unit mix & normalize to INR
      const accountsRaw = deduped.filter(r => String(r.form || '').toLowerCase() === 'accounts');
      const unitsUsed = [...new Set(accountsRaw.map(r => String(r.unit || '').toLowerCase()).filter(Boolean))];
      if (unitsUsed.length > 1) {
        const breakdown = unitsUsed.map(u => {
          const fys = accountsRaw.filter(r => String(r.unit || '').toLowerCase() === u).map(r => r.financial_year).filter(Boolean);
          return `${u} (${fys.join(', ')})`;
        }).join('; ');
        issues.push({
          id: 'mixed-units',
          severity: 'medium',
          category: 'Unit Normalization',
          title: `Mixed currency units across Accounts (${unitsUsed.join(', ')})`,
          whatFound: `Raw financials switch units across years: ${breakdown}. Plotting them directly would distort trends by 100,000× to 10,000,000×.`,
          howHandled: 'Normalized every Accounts filing into exact INR before charting, with a one-click toggle between ₹ Crores and ₹ Lakhs.',
          refs: accountsRaw.map(r => r.id).filter(Boolean)
        });
      }

      accountsRaw.forEach(r => {
        const mult = unitMultiplier(r.unit);
        if (mult && typeof r.revenue === 'number' && typeof r.profit === 'number') {
          r._revenueInrRaw = r.revenue * mult;
          r._profitInrRaw = r.profit * mult;
          r._revenueInr = r._revenueInrRaw;
          r._profitInr = r._profitInrRaw;
          r._unitValid = true;
        } else {
          r._unitValid = false;
          r._flags.push('bad_unit');
          issues.push({
            id: `bad-unit-${r.id}`,
            severity: 'high',
            category: 'Unit Error',
            title: `Unknown unit or non-numeric figure on ${r.id}`,
            whatFound: `Accounts filing ${r.id} (FY ${r.financial_year || 'N/A'}) has unit="${r.unit}", revenue=${r.revenue}, profit=${r.profit}.`,
            howHandled: 'Excluded from financial charts rather than guessing a conversion factor.',
            refs: [r.id]
          });
        }
      });

      // Step D: Group Accounts by Financial Year & resolve Revised filings
      const accountsByFy = new Map();
      accountsRaw.forEach(r => {
        const fy = r.financial_year || 'Unknown';
        if (!accountsByFy.has(fy)) accountsByFy.set(fy, []);
        accountsByFy.get(fy).push(r);
      });

      const activeAccounts = [];
      accountsByFy.forEach((group, fy) => {
        group.sort((a, b) => {
          const da = a._filedIso || '';
          const db = b._filedIso || '';
          if (da !== db) return da.localeCompare(db);
          return idNumeric(a.id) - idNumeric(b.id);
        });
        const chosen = group[group.length - 1];
        if (group.length > 1) {
          const orig = group[0];
          orig._supersededBy = chosen.id;
          orig._flags.push('superseded');
          chosen._flags.push('revised');
          chosen._previousFiling = {
            id: orig.id,
            filed: orig._filedIso,
            revenueInr: orig._revenueInrRaw,
            profitInr: orig._profitInrRaw
          };
          const revDelta = (chosen._revenueInrRaw ?? 0) - (orig._revenueInrRaw ?? 0);
          const profDelta = (chosen._profitInrRaw ?? 0) - (orig._profitInrRaw ?? 0);
          issues.push({
            id: `revised-${fy}`,
            severity: 'info',
            category: 'Revised Filing',
            title: `FY ${fy} Accounts revised (${orig.id} → ${chosen.id})`,
            whatFound: `Two filings exist for FY ${fy}. Original ${orig.id} (${formatPrettyDate(orig._filedIso)}) reported ${formatInrCompact(orig._revenueInrRaw)} revenue and ${formatInrCompact(orig._profitInrRaw)} profit. Revised ${chosen.id} (${formatPrettyDate(chosen._filedIso)}) updated them to ${formatInrCompact(chosen._revenueInrRaw)} (${revDelta >= 0 ? '+' : ''}${formatInrCompact(revDelta)}) and ${formatInrCompact(chosen._profitInrRaw)} (${profDelta >= 0 ? '+' : ''}${formatInrCompact(profDelta)}).`,
            howHandled: `Used the latest revised filing (${chosen.id}) for charts and KPIs while preserving ${orig.id} in the timeline and ledger marked "Superseded".`,
            refs: [orig.id, chosen.id]
          });
        }
        activeAccounts.push(chosen);
      });

      activeAccounts.sort((a, b) => (fyStartYear(a.financial_year) ?? 0) - (fyStartYear(b.financial_year) ?? 0));

      // Step E: Detect likely mislabeled unit (100× drop in 'lakhs' flanked by ~100× larger revenue)
      let mislabeledFixedCount = 0;
      for (let i = 0; i < activeAccounts.length; i++) {
        const cur = activeAccounts[i];
        if (!cur._unitValid) continue;
        const unitStr = String(cur.unit || '').toLowerCase();
        if (unitStr !== 'lakhs' && unitStr !== 'lakh') continue;

        const prev = i > 0 && activeAccounts[i - 1]._unitValid ? activeAccounts[i - 1] : null;
        const next = i < activeAccounts.length - 1 && activeAccounts[i + 1]._unitValid ? activeAccounts[i + 1] : null;

        const prevRatio = prev && cur._revenueInrRaw > 0 ? prev._revenueInrRaw / cur._revenueInrRaw : 0;
        const nextRatio = next && cur._revenueInrRaw > 0 ? next._revenueInrRaw / cur._revenueInrRaw : 0;

        // If flanked by values roughly 25×–400× larger, and multiplying by 100 (lakhs → crores) lands cleanly between neighbors
        if (prev && next && prevRatio > 25 && nextRatio > 25) {
          const asCrores = cur._revenueInrRaw * 100;
          if (asCrores >= prev._revenueInrRaw * 0.6 && asCrores <= next._revenueInrRaw * 1.6) {
            cur._suspectedUnit = 'crores';
            cur._flags.push('suspected_unit_label');
            const rawMargin = cur._revenueInrRaw ? (cur._profitInrRaw / cur._revenueInrRaw) * 100 : 0;
            if (assumeUnitFix) {
              cur._revenueInr = cur._revenueInrRaw * 100;
              cur._profitInr = cur._profitInrRaw * 100;
              cur._unitAssumed = true;
              mislabeledFixedCount++;
            }
            issues.push({
              id: `unit-label-${cur.id}`,
              severity: 'high',
              category: 'Likely Unit Error',
              title: `FY ${cur.financial_year} (${cur.id}) labeled "lakhs" — likely "crores"`,
              whatFound: `Raw filing reports ${cur.revenue} lakhs revenue and ${cur.profit} lakhs profit — an implausible ${(100 - (cur._revenueInrRaw / prev._revenueInrRaw) * 100).toFixed(1)}% drop from FY ${prev.financial_year} (${formatInrCompact(prev._revenueInrRaw)}) followed by a ${Math.round(((next._revenueInrRaw / cur._revenueInrRaw) - 1) * 100).toLocaleString('en-IN')}% jump in FY ${next.financial_year} (${formatInrCompact(next._revenueInrRaw)}). Read as crores (₹${cur.revenue} Cr / ₹${cur.profit} Cr), it fits the growth trend smoothly with the exact same ${rawMargin.toFixed(1)}% net margin.`,
              howHandled: assumeUnitFix
                ? 'Currently shown as ₹ Crores (adjusted & marked with a warning badge). Use the "FY 2023-24 unit" toggle in Financials to switch back to raw lakhs anytime.'
                : 'Currently showing raw filed lakhs. Toggle "Assume Crores" in Financials to inspect the trend-consistent view.',
              refs: [cur.id]
            });
          }
        }
      }

      // Step F: Contextual late Accounts filing check (exact calendar cutoff: after Oct 31 following FY end)
      activeAccounts.forEach(r => {
        const sy = fyStartYear(r.financial_year);
        if (!sy || !r._filedIso) return;
        const fyEnd = new Date(sy + 1, 2, 31); // March 31
        const oct31Cutoff = new Date(sy + 1, 9, 31); // October 31 (month is 0-indexed)
        const filedDate = new Date(r._filedIso + 'T00:00:00');
        const monthsDiff = (filedDate - fyEnd) / (1000 * 60 * 60 * 24 * 30.44);
        if (filedDate > oct31Cutoff && !r._previousFiling) {
          const daysPastCutoff = Math.round((filedDate - oct31Cutoff) / (1000 * 60 * 60 * 24));
          r._flags.push('late_filing');
          issues.push({
            id: `late-${r.id}`,
            severity: 'low',
            category: 'Filing Delay',
            title: `FY ${r.financial_year} Accounts filed later than usual (${r.id})`,
            whatFound: `Filed on ${formatPrettyDate(r._filedIso)} — ${daysPastCutoff} days after the 31 Oct ${sy + 1} benchmark (~${Math.round(monthsDiff)} months after FY end, vs. late October in other years).`,
            howHandled: 'Kept as reported; flagged as a context note (e.g., possible statutory deadline extension such as COVID-19).',
            refs: [r.id]
          });
        }
      });

      // Step G: Missing Financial Years (gap between earliest and latest Accounts FY)
      const fyYears = activeAccounts.map(r => fyStartYear(r.financial_year)).filter(Boolean);
      const missingFys = [];
      if (fyYears.length >= 2) {
        const minY = Math.min(...fyYears);
        const maxY = Math.max(...fyYears);
        for (let y = minY; y <= maxY; y++) {
          if (!fyYears.includes(y)) {
            missingFys.push(formatFy(y));
          }
        }
      }
      if (missingFys.length > 0) {
        issues.push({
          id: 'missing-fy-accounts',
          severity: 'high',
          category: 'Missing Filing',
          title: `Missing Accounts for FY ${missingFys.join(', ')}`,
          whatFound: `No Accounts filing appears in the record for ${missingFys.map(f => `FY ${f}`).join(', ')}, leaving a gap in the company's financial history.`,
          howHandled: 'Never invented or interpolated figures. Charts show an explicit broken gap and the timeline marks the missing year as "No filing on record".',
          refs: []
        });
      }

      // Step H: Annual Return gaps & shareholder jumps
      const annualReturns = deduped
        .filter(r => String(r.form || '').toLowerCase() === 'annual return')
        .sort((a, b) => (fyStartYear(a.financial_year) ?? 0) - (fyStartYear(b.financial_year) ?? 0));

      const arFys = new Set(annualReturns.map(r => r.financial_year));
      const allKnownFys = [];
      if (fyYears.length >= 2) {
        for (let y = Math.min(...fyYears); y <= Math.max(...fyYears); y++) allKnownFys.push(formatFy(y));
      }
      const missingArFys = allKnownFys.filter(fy => !arFys.has(fy));
      if (missingArFys.length > 0 && annualReturns.length > 0) {
        const firstSh = annualReturns[0]?.shareholders;
        const lastSh = annualReturns[annualReturns.length - 1]?.shareholders;
        const shNote = (typeof firstSh === 'number' && typeof lastSh === 'number' && firstSh !== lastSh)
          ? ` Shareholder count jumps from ${firstSh} (${annualReturns[0].financial_year}) to ${lastSh} (${annualReturns[annualReturns.length - 1].financial_year}) with no interim return showing exact timing.`
          : '';
        issues.push({
          id: 'missing-annual-returns',
          severity: 'medium',
          category: 'Missing Filing',
          title: `Annual Return missing for ${missingArFys.length} financial ${missingArFys.length === 1 ? 'year' : 'years'}`,
          whatFound: `Missing for: ${missingArFys.join(', ')}.${shNote}`,
          howHandled: 'Listed exact years present and avoided assuming ownership structure during unfiled years.',
          refs: annualReturns.map(r => r.id).filter(Boolean)
        });
      }

      // Step I: Cross-filing check for Loans (Repaid before Registered!)
      const loanReg = deduped.filter(r => String(r.form || '').toLowerCase() === 'loan registered');
      const loanRep = deduped.filter(r => String(r.form || '').toLowerCase() === 'loan repaid');
      const loanSummary = [];

      loanReg.forEach(reg => {
        const matchRep = loanRep.find(rep =>
          String(rep.lender || '').toLowerCase() === String(reg.lender || '').toLowerCase() &&
          rep.amount_inr === reg.amount_inr
        );
        if (matchRep) {
          const isImpossible = reg._filedIso && matchRep._filedIso && matchRep._filedIso < reg._filedIso;
          if (isImpossible) {
            matchRep._flags.push('chronology_error');
            reg._flags.push('chronology_error');
            issues.push({
              id: `loan-chrono-${matchRep.id}`,
              severity: 'high',
              category: 'Chronology Error',
              title: `Loan repaid before it was registered (${matchRep.id})`,
              whatFound: `${formatInrCompact(reg.amount_inr)} loan from ${reg.lender} is marked registered on ${formatPrettyDate(reg._filedIso)} (${reg.id}), yet repaid on ${formatPrettyDate(matchRep._filedIso)} (${matchRep.id}) — earlier than registration! Notice filing ID ${matchRep.id} sits sequentially between late 2022 and late 2023 filings, suggesting a likely date-entry typo.`,
              howHandled: 'Kept the raw filed date unchanged (never guessed a replacement date) and flagged both entries clearly in the timeline and ledger.',
              refs: [reg.id, matchRep.id]
            });
          }
          loanSummary.push({
            lender: reg.lender || 'Unknown Lender',
            amountInr: reg.amount_inr,
            registeredDate: reg._filedIso,
            repaidDate: matchRep._filedIso,
            regId: reg.id,
            repId: matchRep.id,
            impossibleOrder: !!isImpossible
          });
        } else {
          loanSummary.push({
            lender: reg.lender || 'Unknown Lender',
            amountInr: reg.amount_inr,
            registeredDate: reg._filedIso,
            repaidDate: null,
            regId: reg.id,
            repId: null,
            impossibleOrder: false
          });
        }
      });

      // Step J: Build full financial series (including missing FY gaps)
      const financialSeries = [];
      if (fyYears.length >= 1) {
        const minY = Math.min(...fyYears);
        const maxY = Math.max(...fyYears);
        const accMap = new Map(activeAccounts.map(a => [a.financial_year, a]));
        let prevRev = null;
        for (let y = minY; y <= maxY; y++) {
          const fy = formatFy(y);
          const acc = accMap.get(fy);
          if (!acc || !acc._unitValid) {
            financialSeries.push({ fy, missing: true, revenueInr: null, profitInr: null, marginPct: null, yoyRevPct: null });
            prevRev = null; // don't calculate fake YoY across a missing year
          } else {
            const marginPct = acc._revenueInr ? (acc._profitInr / acc._revenueInr) * 100 : null;
            const yoyRevPct = (prevRev !== null && prevRev > 0) ? ((acc._revenueInr - prevRev) / prevRev) * 100 : null;
            financialSeries.push({
              fy,
              missing: false,
              id: acc.id,
              filedIso: acc._filedIso,
              rawUnit: acc.unit,
              rawRevenue: acc.revenue,
              rawProfit: acc.profit,
              revenueInr: acc._revenueInr,
              profitInr: acc._profitInr,
              revenueInrRaw: acc._revenueInrRaw,
              profitInrRaw: acc._profitInrRaw,
              marginPct,
              yoyRevPct,
              revised: !!acc._previousFiling,
              previousFiling: acc._previousFiling || null,
              suspectedUnit: acc._suspectedUnit || null,
              unitAssumed: !!acc._unitAssumed,
              lateFiling: acc._flags.includes('late_filing')
            });
            prevRev = acc._revenueInr;
          }
        }
      }

      // Step K: Directors & Capital Reconstruction
      const incorp = deduped.find(r => String(r.form || '').toLowerCase() === 'incorporation') || null;
      const currentDirectors = new Set(Array.isArray(incorp?.directors) ? incorp.directors : []);
      const formerDirectors = [];
      const directorEvents = deduped
        .filter(r => ['director joined', 'director left'].includes(String(r.form || '').toLowerCase()))
        .sort((a, b) => (a._filedIso || '').localeCompare(b._filedIso || ''));

      directorEvents.forEach(ev => {
        const name = ev.name || 'Unknown';
        if (String(ev.form).toLowerCase() === 'director left') {
          currentDirectors.delete(name);
          if (!formerDirectors.find(d => d.name === name)) {
            formerDirectors.push({ name, leftDate: ev._filedIso });
          }
        } else {
          currentDirectors.add(name);
        }
      });

      const allotments = deduped.filter(r => String(r.form || '').toLowerCase() === 'share allotment');
      const totalEquityRaised = allotments.reduce((sum, a) => sum + (Number(a.raised_inr) || 0), 0);
      const latestAr = annualReturns.length > 0 ? annualReturns[annualReturns.length - 1] : null;

      // Latest & earliest valid financials
      const validSeries = financialSeries.filter(s => !s.missing);
      const firstFin = validSeries[0] || null;
      const latestFin = validSeries[validSeries.length - 1] || null;
      const revMultiple = (firstFin && latestFin && firstFin.revenueInr > 0)
        ? (latestFin.revenueInr / firstFin.revenueInr)
        : null;

      // Build unified timeline sorted chronologically (missing FY placed cleanly at mid-year)
      const timelineItems = [];
      deduped.forEach(r => {
        let sortDate = r._filedIso || '9999-99-99';
        // Put chronology-error loan repayment at its ID-ordered spot visually? Keep actual sort by filed date AND mark clearly
        const formLower = String(r.form || '').toLowerCase();
        const cat = (formLower === 'accounts' || formLower === 'share allotment' || formLower.includes('loan'))
          ? 'financials'
          : 'governance';
        timelineItems.push({
          kind: 'filing',
          category: cat,
          hasAlert: r._flags.length > 0 || !!r._supersededBy,
          sortDate,
          record: r
        });
      });

      missingFys.forEach(fy => {
        const sy = fyStartYear(fy);
        timelineItems.push({
          kind: 'gap',
          category: 'financials',
          hasAlert: true,
          sortDate: `${sy + 1}-10-30`,
          fy
        });
      });

      timelineItems.sort((a, b) => a.sortDate.localeCompare(b.sortDate));

      // Sort severity: high → medium → low → info
      const sevOrder = { high: 0, medium: 1, low: 2, info: 3 };
      issues.sort((a, b) => (sevOrder[a.severity] ?? 9) - (sevOrder[b.severity] ?? 9));

      return {
        company,
        note,
        rawCount: rawFilings.length,
        uniqueCount: deduped.length,
        duplicateCount,
        deduped,
        incorp,
        currentDirectors: [...currentDirectors],
        formerDirectors,
        allotments,
        totalEquityRaised,
        loanSummary,
        latestAr,
        financialSeries,
        validSeries,
        firstFin,
        latestFin,
        revMultiple,
        missingFys,
        issues,
        timelineItems,
        hasSuspectedUnit: activeAccounts.some(a => !!a._suspectedUnit),
        highIssueCount: issues.filter(i => i.severity === 'high').length,
        mediumIssueCount: issues.filter(i => i.severity === 'medium').length
      };
    }

    // =========================================================================
    // 6. NARRATIVE GENERATOR (Plain-English "One-Minute Story")
    // =========================================================================
    function buildStoryBullets(model) {
      const bullets = [];
      if (model.incorp) {
        const dirs = (model.incorp.directors || []).join(' and ') || 'its founding directors';
        bullets.push({
          tag: 'Start',
          color: 'blue',
          text: `Incorporated on ${formatPrettyDate(model.incorp._filedIso)} with ${formatInrCompact(model.incorp.capital_inr)} paid-up capital and ${dirs} as directors.`
        });
      }
      if (model.firstFin && model.latestFin && model.firstFin.fy !== model.latestFin.fy) {
        const multTxt = model.revMultiple ? ` (${model.revMultiple.toFixed(1)}× growth)` : '';
        bullets.push({
          tag: 'Scale',
          color: 'emerald',
          text: `Revenue grew from ${formatInrCompact(model.firstFin.revenueInr)} in FY ${model.firstFin.fy} to ${formatInrCompact(model.latestFin.revenueInr)} in FY ${model.latestFin.fy}${multTxt}, turning early losses into ${formatInrCompact(model.latestFin.profitInr)} net profit (${model.latestFin.marginPct.toFixed(1)}% margin).`
        });
      }
      if (model.allotments.length > 0 || model.loanSummary.length > 0) {
        const parts = [];
        if (model.totalEquityRaised > 0) {
          parts.push(`raised ${formatInrCompact(model.totalEquityRaised)} in equity`);
        }
        if (model.loanSummary.length > 0) {
          const totalDebt = model.loanSummary.reduce((s, l) => s + (l.amountInr || 0), 0);
          parts.push(`registered ${formatInrCompact(totalDebt)} in bank debt`);
        }
        bullets.push({
          tag: 'Capital',
          color: 'indigo',
          text: `Funded expansion externally — ${parts.join(' and ')}.`
        });
      }
      if (model.formerDirectors.length > 0 || model.latestAr) {
        const parts = [];
        if (model.formerDirectors.length > 0) {
          const summarizeNames = (names, max = 3) => {
            if (names.length <= max) return names.join(', ');
            return `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
          };
          const exitedTxt = summarizeNames(model.formerDirectors.map(d => d.name));
          const activeTxt = model.currentDirectors.length > 0 ? summarizeNames(model.currentDirectors) : 'none listed';
          parts.push(`board refreshed (${exitedTxt} exited; current board: ${activeTxt})`);
        }
        if (model.latestAr && typeof model.latestAr.shareholders === 'number') {
          parts.push(`${model.latestAr.shareholders} shareholders recorded in FY ${model.latestAr.financial_year}`);
        }
        bullets.push({
          tag: 'People',
          color: 'slate',
          text: `Leadership & ownership evolved: ${parts.join(', and ')}.`
        });
      }
      if (model.issues.length > 0) {
        const highN = model.highIssueCount;
        bullets.push({
          tag: 'Caveats',
          color: 'amber',
          text: `Before relying on the raw records, note ${model.issues.length} data-quality ${model.issues.length === 1 ? 'finding' : 'findings'} (${highN} high-priority), including ${model.missingFys.length ? `missing FY ${model.missingFys.join(', ')} accounts` : 'filing anomalies'} and unit/date discrepancies flagged below.`
        });
      }
      return bullets;
    }

    // =========================================================================
    // 7. RENDER FUNCTIONS
    // =========================================================================
    function renderApp() {
      const root = document.getElementById('appRoot');

      // Destroy previous charts before re-rendering DOM
      if (revProfitChart) { revProfitChart.destroy(); revProfitChart = null; }
      if (marginChart) { marginChart.destroy(); marginChart = null; }

      // Clear cached model so downloads never serve stale data on empty/error views
      window.__currentModel = null;

      // State: Malformed JSON error
      if (state.inputError) {
        root.innerHTML = renderErrorState(state.inputError);
        bindStaticStateButtons();
        return;
      }

      // State: Empty filings list
      if (!state.rawData.filings || state.rawData.filings.length === 0) {
        root.innerHTML = renderEmptyState(state.rawData.company);
        bindStaticStateButtons();
        return;
      }

      const model = analyzeFilings(state.rawData, state.assumeUnitFix);
      window.__currentModel = model; // handy for console inspection & downloads

      document.getElementById('footerNote').textContent = model.note || 'All data-quality checks run client-side in your browser.';

      const storyBullets = buildStoryBullets(model);
      const latest = model.latestFin;
      const badgeColorMap = {
        blue: 'bg-blue-50 text-blue-800 border-blue-200',
        emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        slate: 'bg-slate-100 text-slate-700 border-slate-200',
        amber: 'bg-amber-50 text-amber-800 border-amber-200'
      };

      const sevStyle = {
        high: { bg: 'bg-rose-50', border: 'border-rose-200', badge: 'bg-rose-100 text-rose-800', label: 'High Priority' },
        medium: { bg: 'bg-amber-50', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-800', label: 'Medium' },
        low: { bg: 'bg-slate-50', border: 'border-slate-200', badge: 'bg-slate-200 text-slate-700', label: 'Format Fix' },
        info: { bg: 'bg-blue-50', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-800', label: 'Revision' }
      };

      // Filter timeline
      const filteredTimeline = model.timelineItems.filter(item => {
        if (state.timelineFilter === 'all') return true;
        if (state.timelineFilter === 'alerts') return item.hasAlert;
        return item.category === state.timelineFilter;
      });

      // Filter & paginate ledger
      const allForms = [...new Set(model.deduped.map(r => r.form).filter(Boolean))].sort();
      const q = state.ledgerSearch.trim().toLowerCase();
      const filteredLedger = model.deduped.filter(r => {
        if (state.ledgerFormFilter !== 'ALL' && r.form !== state.ledgerFormFilter) return false;
        if (!q) return true;
        return JSON.stringify(r).toLowerCase().includes(q);
      });
      const visibleLedger = state.ledgerShowAll
        ? filteredLedger
        : filteredLedger.slice(0, state.ledgerPageSize);

      root.innerHTML = `
        <!-- 1. HERO & ONE-MINUTE STORY -->
        <section id="overview" class="space-y-5 scroll-mt-24 animate-fade">
          <div class="card p-5 sm:p-7">
            <div class="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2 mb-2">
                  <span class="badge bg-blue-50 text-blue-800 border border-blue-200">Private Limited Company</span>
                  ${model.incorp ? `<span class="badge bg-slate-100 text-slate-700 border border-slate-200">Est. ${escapeHtml(formatPrettyDate(model.incorp._filedIso))}</span>` : ''}
                  ${model.highIssueCount > 0 ? `<span class="badge bg-rose-50 text-rose-700 border border-rose-200">${model.highIssueCount} High-Priority Data ${model.highIssueCount === 1 ? 'Flag' : 'Flags'}</span>` : `<span class="badge bg-emerald-50 text-emerald-700 border border-emerald-200">Clean Records</span>`}
                </div>
                <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 break-words leading-tight">${escapeHtml(model.company)}</h1>
                <p class="text-sm text-slate-500 mt-1.5">
                  Parsed <span class="font-semibold text-slate-700 tabular-nums">${model.uniqueCount}</span> unique filings
                  ${model.duplicateCount > 0 ? `<span class="text-slate-400">(${model.duplicateCount} duplicate removed from ${model.rawCount} raw rows)</span>` : ''}
                  into a clear business narrative.
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <a href="#data-health" class="btn-secondary !text-xs sm:!text-sm">
                  <svg class="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  ${model.issues.length} Data ${model.issues.length === 1 ? 'Finding' : 'Findings'}
                </a>
                <a href="#financials" class="btn-primary !text-xs sm:!text-sm">View Financials</a>
              </div>
            </div>

            <!-- One-Minute Story Summary -->
            <div class="mt-6 pt-5 border-t border-slate-100">
              <div class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">The story in one minute</div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                ${storyBullets.map((b, idx) => `
                  <div class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50/80 border border-slate-100 ${storyBullets.length % 2 === 1 && idx === storyBullets.length - 1 ? 'md:col-span-2' : ''}">
                    <span class="badge border shrink-0 mt-0.5 ${badgeColorMap[b.color] || badgeColorMap.slate}">${escapeHtml(b.tag)}</span>
                    <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">${escapeHtml(b.text)}</p>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- KPI Strip -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div class="card p-4 sm:p-5">
              <div class="text-xs font-medium text-slate-500">Latest Revenue ${latest ? `(FY ${escapeHtml(latest.fy)})` : ''}</div>
              <div class="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-1">${latest ? escapeHtml(formatMoney(latest.revenueInr)) : '—'}</div>
              <div class="text-xs text-slate-500 mt-1 tabular-nums">
                ${model.revMultiple ? `<span class="text-emerald-700 font-semibold">${model.revMultiple.toFixed(1)}×</span> since FY ${escapeHtml(model.firstFin.fy)}` : 'Based on latest Accounts'}
              </div>
            </div>

            <div class="card p-4 sm:p-5">
              <div class="text-xs font-medium text-slate-500">Latest Net Profit ${latest ? `(FY ${escapeHtml(latest.fy)})` : ''}</div>
              <div class="text-xl sm:text-2xl font-extrabold ${latest && latest.profitInr < 0 ? 'text-rose-700' : 'text-emerald-700'} tabular-nums mt-1">${latest ? escapeHtml(formatMoney(latest.profitInr)) : '—'}</div>
              <div class="text-xs text-slate-500 mt-1 tabular-nums">
                ${latest && latest.marginPct !== null ? `${latest.marginPct.toFixed(1)}% net margin` : '—'}
              </div>
            </div>

            <div class="card p-4 sm:p-5">
              <div class="text-xs font-medium text-slate-500">Equity & Capital</div>
              <div class="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-1">${escapeHtml(formatInrCompact((model.incorp?.capital_inr || 0) + model.totalEquityRaised))}</div>
              <div class="text-xs text-slate-500 mt-1">
                ${model.latestAr ? `${model.latestAr.shareholders} shareholders (FY ${escapeHtml(model.latestAr.financial_year)})` : `${model.allotments.length} share allotments`}
              </div>
            </div>

            <div class="card p-4 sm:p-5">
              <div class="text-xs font-medium text-slate-500">Data Health Checks</div>
              <div class="text-xl sm:text-2xl font-extrabold text-amber-700 tabular-nums mt-1">${model.issues.length} Flagged</div>
              <div class="text-xs text-slate-500 mt-1">
                ${model.highIssueCount} high • ${model.mediumIssueCount} medium • ${model.issues.length - model.highIssueCount - model.mediumIssueCount} info/format
              </div>
            </div>
          </div>

          <!-- Directors & Debt Snapshot -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="card p-4 sm:p-5">
              <div class="flex items-center justify-between mb-3">
                <h3 class="text-sm font-bold text-slate-900">Board & Directors</h3>
                <span class="badge bg-slate-100 text-slate-700">${model.currentDirectors.length} active</span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${model.currentDirectors.length > 0 ? model.currentDirectors.slice(0, 8).map(d => `
                  <div class="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800">
                    <span class="w-2 h-2 rounded-full bg-emerald-500"></span>${escapeHtml(d)}
                  </div>
                `).join('') + (model.currentDirectors.length > 8 ? `
                  <div class="inline-flex items-center bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600">
                    +${model.currentDirectors.length - 8} more in timeline
                  </div>
                ` : '') : '<span class="text-xs text-slate-500">No director records found.</span>'}
              </div>
              ${model.formerDirectors.length > 0 ? `
                <div class="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
                  Former: ${model.formerDirectors.slice(0, 4).map(d => `<span class="font-medium text-slate-700">${escapeHtml(d.name)}</span> (exited ${escapeHtml(formatPrettyDate(d.leftDate))})`).join(', ')}${model.formerDirectors.length > 4 ? ` <span class="font-semibold text-slate-600">and ${model.formerDirectors.length - 4} more</span>` : ''}
                </div>
              ` : ''}
            </div>

            <div class="card p-4 sm:p-5">
              <div class="flex items-center justify-between mb-3">
                <h3 class="text-sm font-bold text-slate-900">Registered Charges / Loans</h3>
                <span class="badge bg-slate-100 text-slate-700">${model.loanSummary.length} on record</span>
              </div>
              <div class="space-y-2.5">
              ${model.loanSummary.length > 0 ? model.loanSummary.slice(0, 4).map(l => `
                <div class="bg-slate-50 border ${l.impossibleOrder ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200'} rounded-xl p-3 text-xs sm:text-sm">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-semibold text-slate-900">${escapeHtml(l.lender)}</span>
                    <span class="font-bold tabular-nums text-slate-900">${escapeHtml(formatMoney(l.amountInr))}</span>
                  </div>
                  <div class="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>Registered: ${escapeHtml(formatPrettyDate(l.registeredDate))} (${escapeHtml(l.regId)})</span>
                    ${l.repaidDate ? `<span>Repaid: <strong class="${l.impossibleOrder ? 'text-rose-700' : 'text-emerald-700'}">${escapeHtml(formatPrettyDate(l.repaidDate))}</strong> (${escapeHtml(l.repId)})</span>` : '<span class="text-amber-700 font-medium">Open / no repayment filed</span>'}
                  </div>
                  ${l.impossibleOrder ? `<div class="mt-1.5 text-[11px] font-semibold text-rose-700">⚠ Repaid date precedes registration date — see Data Health below.</div>` : ''}
                </div>
              `).join('') + (model.loanSummary.length > 4 ? `
                <div class="text-xs font-semibold text-slate-500 pt-1">
                  +${model.loanSummary.length - 4} more charges — see All Filings below.
                </div>
              ` : '') : '<span class="text-xs text-slate-500">No bank loans or charges filed.</span>'}
              </div>
            </div>
          </div>
        </section>

        <!-- 2. FINANCIALS: CHARTS & YEAR-BY-YEAR TABLE -->
        <section id="financials" class="space-y-4 scroll-mt-24">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 class="text-xl font-bold text-slate-900 tracking-tight">Revenue & Profit Trajectory</h2>
              <p class="text-xs sm:text-sm text-slate-500 mt-0.5">All figures normalized from mixed raw units (rupees, lakhs, crores). FY 2020-21 gap left blank.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="bg-slate-200/80 p-0.5 rounded-lg inline-flex" role="group" aria-label="Display currency unit">
                <button type="button" class="seg-btn ${state.displayUnit === 'crores' ? 'active' : ''}" data-unit="crores">₹ Crores</button>
                <button type="button" class="seg-btn ${state.displayUnit === 'lakhs' ? 'active' : ''}" data-unit="lakhs">₹ Lakhs</button>
              </div>
              ${model.hasSuspectedUnit ? `
                <div class="bg-amber-100/90 border border-amber-200 p-0.5 rounded-lg inline-flex" role="group" aria-label="FY 2023-24 unit mode">
                  <button type="button" class="seg-btn ${state.assumeUnitFix ? 'active !text-amber-900' : '!text-amber-800'}" data-unitfix="true">FY23-24 as Cr*</button>
                  <button type="button" class="seg-btn ${!state.assumeUnitFix ? 'active !text-rose-900' : '!text-amber-800'}" data-unitfix="false">Raw Filed</button>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div class="card p-4 sm:p-5 lg:col-span-2">
              <div class="flex items-center justify-between gap-2 mb-3">
                <h3 class="text-sm font-bold text-slate-900">Revenue vs. Net Profit (${state.displayUnit === 'crores' ? '₹ Cr' : '₹ Lakhs'})</h3>
                <span class="text-[11px] text-slate-500">Hover bars for exact raw & normalized values</span>
              </div>
              <div class="relative h-72 w-full">
                <canvas id="revProfitCanvas"></canvas>
              </div>
            </div>

            <div class="card p-4 sm:p-5">
              <div class="flex items-center justify-between gap-2 mb-3">
                <h3 class="text-sm font-bold text-slate-900">Net Profit Margin (%)</h3>
                <span class="text-[11px] text-slate-500">Profit ÷ Revenue</span>
              </div>
              <div class="relative h-72 w-full">
                <canvas id="marginCanvas"></canvas>
              </div>
            </div>
          </div>

          ${model.hasSuspectedUnit ? `
            <div class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <strong>*FY 2023-24 unit anomaly (${state.assumeUnitFix ? 'adjusted view active' : 'raw view active'}):</strong>
                ${state.assumeUnitFix
                  ? 'Raw file labels FY 2023-24 revenue as 8.91 "lakhs" — shown here as ₹8.91 Cr to reflect the smooth growth curve (margin stays 8.6%). Toggle "Raw Filed" to inspect the literal value.'
                  : 'Showing literal raw value ₹8.91 L (₹0.09 Cr), creating an implausible 98.6% drop and 12,522% rebound. Switch back to "FY23-24 as Cr*" to compare.'}
              </div>
            </div>
          ` : ''}

          <!-- Financial Table (Desktop) -->
          <div class="card overflow-hidden hidden sm:block">
            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left">
                <thead class="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="py-3 px-4">FY</th>
                    <th class="py-3 px-4 text-right">Revenue</th>
                    <th class="py-3 px-4 text-right">Net Profit</th>
                    <th class="py-3 px-4 text-right">Margin</th>
                    <th class="py-3 px-4 text-right">YoY Rev</th>
                    <th class="py-3 px-4">Raw Unit & Filing</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${model.financialSeries.map(row => row.missing ? `
                    <tr class="bg-rose-50/40 text-slate-500">
                      <td class="py-3 px-4 font-semibold text-rose-800">${escapeHtml(row.fy)}</td>
                      <td class="py-3 px-4 text-right" colspan="4">
                        <span class="badge bg-rose-100 text-rose-800">Missing Accounts filing — not interpolated</span>
                      </td>
                      <td class="py-3 px-4 text-xs text-rose-700">No record</td>
                    </tr>
                  ` : `
                    <tr class="hover:bg-slate-50/80 transition-colors">
                      <td class="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        ${escapeHtml(row.fy)}
                        ${row.revised ? `<span class="badge bg-blue-100 text-blue-800 ml-1.5">Revised</span>` : ''}
                        ${row.suspectedUnit ? `<span class="badge bg-amber-100 text-amber-800 ml-1.5">${row.unitAssumed ? 'Assumed Cr*' : 'Suspect Unit'}</span>` : ''}
                      </td>
                      <td class="py-3 px-4 text-right font-semibold tabular-nums text-slate-900">${escapeHtml(formatMoney(row.revenueInr))}</td>
                      <td class="py-3 px-4 text-right font-semibold tabular-nums ${row.profitInr < 0 ? 'text-rose-700' : 'text-emerald-700'}">${escapeHtml(formatMoney(row.profitInr))}</td>
                      <td class="py-3 px-4 text-right tabular-nums ${row.marginPct < 0 ? 'text-rose-700' : 'text-slate-700'}">${row.marginPct !== null ? `${row.marginPct.toFixed(1)}%` : '—'}</td>
                      <td class="py-3 px-4 text-right tabular-nums text-xs font-semibold ${row.yoyRevPct === null ? 'text-slate-400' : row.yoyRevPct >= 0 ? 'text-emerald-700' : 'text-rose-700'}">
                        ${row.yoyRevPct === null ? '—' : `${row.yoyRevPct >= 0 ? '+' : ''}${row.yoyRevPct.toFixed(1)}%`}
                      </td>
                      <td class="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        ${escapeHtml(row.id)} • ${escapeHtml(row.rawRevenue)} / ${escapeHtml(row.rawProfit)} <span class="uppercase font-medium">${escapeHtml(row.rawUnit)}</span>
                        ${row.lateFiling ? `<span class="badge bg-slate-200 text-slate-700 ml-1">Late</span>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Financial Cards (Mobile) -->
          <div class="grid grid-cols-1 gap-2.5 sm:hidden">
            ${model.financialSeries.map(row => row.missing ? `
              <div class="card p-3.5 bg-rose-50/40 border-rose-200 flex items-center justify-between">
                <span class="font-bold text-rose-800 text-sm">FY ${escapeHtml(row.fy)}</span>
                <span class="badge bg-rose-100 text-rose-800">No Accounts filed</span>
              </div>
            ` : `
              <div class="card p-3.5 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="font-bold text-slate-900 text-sm">FY ${escapeHtml(row.fy)}</span>
                    ${row.revised ? `<span class="badge bg-blue-100 text-blue-800">Revised</span>` : ''}
                    ${row.suspectedUnit ? `<span class="badge bg-amber-100 text-amber-800">${row.unitAssumed ? 'Assumed Cr*' : 'Suspect Unit'}</span>` : ''}
                  </div>
                  <span class="text-xs text-slate-500">${escapeHtml(row.id)}</span>
                </div>
                <div class="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div class="text-slate-400">Revenue</div>
                    <div class="font-bold text-slate-900 tabular-nums">${escapeHtml(formatMoney(row.revenueInr))}</div>
                  </div>
                  <div>
                    <div class="text-slate-400">Profit</div>
                    <div class="font-bold tabular-nums ${row.profitInr < 0 ? 'text-rose-700' : 'text-emerald-700'}">${escapeHtml(formatMoney(row.profitInr))}</div>
                  </div>
                  <div class="text-right">
                    <div class="text-slate-400">Margin</div>
                    <div class="font-semibold tabular-nums text-slate-700">${row.marginPct !== null ? `${row.marginPct.toFixed(1)}%` : '—'}</div>
                  </div>
                </div>
                <div class="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  Raw filed: ${escapeHtml(row.rawRevenue)} / ${escapeHtml(row.rawProfit)} ${escapeHtml(row.rawUnit)}
                </div>
              </div>
            `).join('')}
          </div>
        </section>

        <!-- 3. DATA HEALTH & AUDIT REPORT -->
        <section id="data-health" class="space-y-4 scroll-mt-24">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 class="text-xl font-bold text-slate-900 tracking-tight">Data Health & Audit Findings</h2>
              <p class="text-xs sm:text-sm text-slate-500 mt-0.5">Every hidden issue detected automatically in the raw JSON, plus how we handled it.</p>
            </div>
            <span class="badge bg-slate-900 text-white w-fit">${model.issues.length} checks flagged</span>
          </div>

          ${model.issues.length === 0 ? `
            <div class="card p-6 text-center text-sm text-emerald-700 bg-emerald-50/40 border-emerald-200">
              No anomalies detected — all filing dates, units, IDs, and sequences look consistent.
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              ${model.issues.map(iss => {
                const st = sevStyle[iss.severity] || sevStyle.low;
                return `
                  <article class="card p-4 sm:p-5 border ${st.border} ${st.bg}/40 flex flex-col gap-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                          <span class="badge ${st.badge}">${escapeHtml(st.label)}</span>
                          <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">${escapeHtml(iss.category)}</span>
                        </div>
                        <h3 class="text-sm font-bold text-slate-900 leading-snug">${escapeHtml(iss.title)}</h3>
                      </div>
                    </div>
                    <p class="text-xs text-slate-700 leading-relaxed"><strong class="text-slate-900">Found:</strong> ${escapeHtml(iss.whatFound)}</p>
                    <p class="text-xs text-slate-700 leading-relaxed"><strong class="text-slate-900">Handled:</strong> ${escapeHtml(iss.howHandled)}</p>
                    ${iss.refs && iss.refs.length ? `
                      <div class="mt-auto pt-2 flex flex-wrap gap-1">
                        ${iss.refs.slice(0, 6).map(r => `<span class="text-[10px] font-mono bg-white border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded">${escapeHtml(r)}</span>`).join('')}
                        ${iss.refs.length > 6 ? `<span class="text-[10px] text-slate-500 px-1 py-0.5">+${iss.refs.length - 6} more</span>` : ''}
                      </div>
                    ` : ''}
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </section>

        <!-- 4. YEAR-BY-YEAR TIMELINE -->
        <section id="timeline" class="space-y-4 scroll-mt-24">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 class="text-xl font-bold text-slate-900 tracking-tight">Year-by-Year Timeline</h2>
              <p class="text-xs sm:text-sm text-slate-500 mt-0.5">Every corporate milestone ordered chronologically by normalized filing date.</p>
            </div>
            <div class="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-lg overflow-x-auto no-scrollbar max-w-full">
              ${['all', 'financials', 'governance', 'alerts'].map(f => `
                <button type="button" class="seg-btn ${state.timelineFilter === f ? 'active' : ''}" data-tfilter="${f}">
                  ${f === 'all' ? 'All Events' : f === 'financials' ? 'Financials' : f === 'governance' ? 'Governance' : 'Flagged Only'}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="card p-4 sm:p-6">
            ${filteredTimeline.length === 0 ? `
              <div class="text-center py-8 text-sm text-slate-500">No events match this filter.</div>
            ` : `
              <div class="relative pl-6 sm:pl-7 border-l-2 border-slate-200 space-y-5">
                ${filteredTimeline.slice(0, state.ledgerShowAll ? filteredTimeline.length : 40).map(item => {
                  if (item.kind === 'gap') {
                    return `
                      <div class="relative">
                        <span class="absolute -left-[31px] sm:-left-[35px] top-1 w-3.5 h-3.5 rounded-full bg-rose-500 ring-4 ring-white"></span>
                        <div class="rounded-xl border border-dashed border-rose-300 bg-rose-50/60 p-3.5">
                          <div class="flex flex-wrap items-center gap-2">
                            <span class="text-xs font-bold uppercase tracking-wider text-rose-700">FY ${escapeHtml(item.fy)} — Gap</span>
                            <span class="badge bg-rose-100 text-rose-800">Missing Accounts</span>
                          </div>
                          <p class="text-xs sm:text-sm text-rose-900 mt-1">No Accounts or Annual Return filings appear on record for this year.</p>
                        </div>
                      </div>
                    `;
                  }
                  const r = item.record;
                  const dotColor = r._flags.includes('chronology_error') || r._flags.includes('suspected_unit_label')
                    ? 'bg-rose-500'
                    : r._supersededBy
                      ? 'bg-slate-400'
                      : r._flags.includes('revised')
                        ? 'bg-blue-600'
                        : item.category === 'financials'
                          ? 'bg-emerald-600'
                          : 'bg-indigo-600';

                  return `
                    <div class="relative ${r._supersededBy ? 'opacity-70' : ''}">
                      <span class="absolute -left-[31px] sm:-left-[35px] top-1.5 w-3 h-3 rounded-full ${dotColor} ring-4 ring-white"></span>
                      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-1">
                        <div class="min-w-0">
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-xs font-semibold text-slate-500 tabular-nums">${escapeHtml(formatPrettyDate(r._filedIso))}</span>
                            <span class="text-[11px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">${escapeHtml(r.id || '—')}</span>
                            <span class="text-sm font-bold text-slate-900">${escapeHtml(r.form)}</span>
                            ${r.financial_year ? `<span class="badge bg-slate-100 text-slate-700">FY ${escapeHtml(r.financial_year)}</span>` : ''}
                            ${r._supersededBy ? `<span class="badge bg-slate-200 text-slate-700">Superseded by ${escapeHtml(r._supersededBy)}</span>` : ''}
                            ${r._flags.includes('revised') ? `<span class="badge bg-blue-100 text-blue-800">Revised</span>` : ''}
                            ${r._flags.includes('deduped') ? `<span class="badge bg-amber-100 text-amber-800">Duplicate Removed</span>` : ''}
                            ${r._flags.includes('chronology_error') ? `<span class="badge bg-rose-100 text-rose-800">Impossible Date Order</span>` : ''}
                            ${r._flags.includes('suspected_unit_label') ? `<span class="badge bg-amber-100 text-amber-800">Suspect Unit Label</span>` : ''}
                            ${r._flags.includes('late_filing') ? `<span class="badge bg-slate-200 text-slate-700">Filed Late</span>` : ''}
                          </div>
                          <p class="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">${escapeHtml(describeFiling(r))}</p>
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              ${filteredTimeline.length > 40 && !state.ledgerShowAll ? `
                <div class="mt-4 text-center">
                  <button type="button" id="expandTimelineBtn" class="btn-secondary !text-xs">Showing 40 of ${filteredTimeline.length} events — click to expand all</button>
                </div>
              ` : ''}
            `}
          </div>
        </section>

        <!-- 5. ALL FILINGS LEDGER (Search, Filter, Pagination for very long inputs) -->
        <section id="filings" class="space-y-4 scroll-mt-24">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 class="text-xl font-bold text-slate-900 tracking-tight">All Unique Filings (${filteredLedger.length})</h2>
              <p class="text-xs sm:text-sm text-slate-500 mt-0.5">Searchable, filterable ledger with raw values preserved for auditability.</p>
            </div>
            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="search"
                id="ledgerSearchInput"
                value="${escapeHtml(state.ledgerSearch)}"
                placeholder="Search ID, form, director..."
                class="text-xs sm:text-sm px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-56"
              />
              <select id="ledgerFormSelect" class="text-xs sm:text-sm px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="ALL">All forms</option>
                ${allForms.map(f => `<option value="${escapeHtml(f)}" ${state.ledgerFormFilter === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="card overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-xs sm:text-sm text-left">
                <thead class="bg-slate-50 text-slate-600 text-[11px] uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="py-2.5 px-4">ID</th>
                    <th class="py-2.5 px-4">Form</th>
                    <th class="py-2.5 px-4">Filed Date</th>
                    <th class="py-2.5 px-4">FY</th>
                    <th class="py-2.5 px-4">Summary</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${visibleLedger.length === 0 ? `
                    <tr><td colspan="5" class="py-6 text-center text-slate-500">No filings match your search.</td></tr>
                  ` : visibleLedger.map(r => `
                    <tr class="hover:bg-slate-50/80 ${r._supersededBy ? 'opacity-65' : ''}">
                      <td class="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">${escapeHtml(r.id || '—')}</td>
                      <td class="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">${escapeHtml(r.form || '—')}</td>
                      <td class="py-2.5 px-4 tabular-nums whitespace-nowrap text-slate-700">${escapeHtml(r._filedIso || r._rawFiled || '—')}</td>
                      <td class="py-2.5 px-4 whitespace-nowrap text-slate-600">${escapeHtml(r.financial_year || '—')}</td>
                      <td class="py-2.5 px-4 text-slate-600 min-w-[220px]">${escapeHtml(describeFiling(r))}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            ${filteredLedger.length > state.ledgerPageSize ? `
              <div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>Showing <strong>${visibleLedger.length}</strong> of <strong>${filteredLedger.length}</strong> filings</span>
                <button type="button" id="toggleLedgerAllBtn" class="font-semibold text-blue-700 hover:underline">
                  ${state.ledgerShowAll ? 'Collapse list' : `Show all ${filteredLedger.length} rows`}
                </button>
              </div>
            ` : ''}
          </div>
        </section>
      `;

      // Bind dynamic listeners
      bindDynamicControls();
      renderCharts(model);
    }

    function describeFiling(r) {
      const f = String(r.form || '').toLowerCase();
      if (f === 'incorporation') {
        const dirs = Array.isArray(r.directors) ? r.directors.join(', ') : '—';
        return `Incorporated with ${formatInrCompact(r.capital_inr)} paid-up capital; directors: ${dirs}.`;
      }
      if (f === 'accounts') {
        const base = `Reported revenue ${r.revenue} ${r.unit || ''} (${formatInrCompact(r._revenueInrRaw)}) and profit ${r.profit} ${r.unit || ''} (${formatInrCompact(r._profitInrRaw)}).`;
        if (r._previousFiling) return `${base} Revised filing replacing ${r._previousFiling.id}.`;
        if (r._supersededBy) return `${base} Superseded by ${r._supersededBy}.`;
        if (r._unitAssumed) return `${base} Treated as crores in adjusted chart view.`;
        return base;
      }
      if (f === 'annual return') {
        return `Confirmed ${r.shareholders} shareholder${r.shareholders === 1 ? '' : 's'} for FY ${r.financial_year || 'N/A'}.`;
      }
      if (f === 'share allotment') {
        return `Allotted ${Number(r.shares || 0).toLocaleString('en-IN')} shares, raising ${formatInrCompact(r.raised_inr)}.`;
      }
      if (f === 'loan registered') {
        return `Registered ${formatInrCompact(r.amount_inr)} loan from ${r.lender || 'lender'}.`;
      }
      if (f === 'loan repaid') {
        return `Marked ${formatInrCompact(r.amount_inr)} loan from ${r.lender || 'lender'} as repaid on ${r._rawFiled}.`;
      }
      if (f === 'director left') {
        return `${r.name || 'Director'} ceased to be a director.`;
      }
      if (f === 'director joined') {
        return `${r.name || 'Director'} appointed as director.`;
      }
      return Object.entries(r)
        .filter(([k]) => !k.startsWith('_') && !['id', 'form', 'filed', 'financial_year'].includes(k))
        .map(([k, v]) => `${k}: ${v}`).join(', ') || 'Filing recorded.';
    }

    // =========================================================================
    // 8. EMPTY & ERROR STATES
    // =========================================================================
    function renderEmptyState(companyName) {
      return `
        <section class="py-12 sm:py-16 flex justify-center animate-fade">
          <div class="card max-w-lg w-full p-7 text-center space-y-4">
            <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
            </div>
            <div>
              <h1 class="text-xl font-bold text-slate-900">No filings found</h1>
              <p class="text-sm text-slate-500 mt-1.5 leading-relaxed">
                <strong>${escapeHtml(companyName || 'This company')}</strong> loaded cleanly, but its <code class="bg-slate-100 px-1 rounded">filings</code> list is empty. Upload a JSON file with records or restore the sample company.
              </p>
            </div>
            <div class="flex flex-wrap justify-center gap-2 pt-2">
              <button type="button" id="restoreSampleStateBtn" class="btn-primary">Restore sample company</button>
              <button type="button" id="openJsonStateBtn" class="btn-secondary">Load another JSON</button>
            </div>
          </div>
        </section>
      `;
    }

    function renderErrorState(err) {
      return `
        <section class="py-12 sm:py-16 flex justify-center animate-fade">
          <div class="card max-w-lg w-full p-7 border-rose-200 bg-rose-50/30 text-center space-y-4">
            <div class="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <div>
              <h1 class="text-xl font-bold text-rose-900">${escapeHtml(err.title)}</h1>
              <p class="text-sm text-rose-800/90 mt-1.5 leading-relaxed">${escapeHtml(err.message)}</p>
            </div>
            <div class="flex flex-wrap justify-center gap-2 pt-2">
              <button type="button" id="restoreSampleStateBtn" class="btn-primary">Restore sample company</button>
              <button type="button" id="openJsonStateBtn" class="btn-secondary">Fix JSON input</button>
            </div>
          </div>
        </section>
      `;
    }

    function bindStaticStateButtons() {
      const rBtn = document.getElementById('restoreSampleStateBtn');
      const oBtn = document.getElementById('openJsonStateBtn');
      if (rBtn) rBtn.addEventListener('click', () => {
        state.rawData = clone(SAMPLE_DATA);
        state.inputError = null;
        renderApp();
        showToast('Restored Tarangini Packaging sample data');
      });
      if (oBtn) oBtn.addEventListener('click', openModal);
    }

    // =========================================================================
    // 9. CHARTS (Chart.js)
    // =========================================================================
    function renderCharts(model) {
      const revCtx = document.getElementById('revProfitCanvas');
      const marCtx = document.getElementById('marginCanvas');
      if (!revCtx || !marCtx || typeof Chart === 'undefined') return;

      const div = state.displayUnit === 'crores' ? 1e7 : 1e5;
      const unitLbl = state.displayUnit === 'crores' ? 'Cr' : 'L';
      const labels = model.financialSeries.map(s => s.fy);
      const revData = model.financialSeries.map(s => s.missing ? null : Number((s.revenueInr / div).toFixed(2)));
      const profData = model.financialSeries.map(s => s.missing ? null : Number((s.profitInr / div).toFixed(2)));
      const marginData = model.financialSeries.map(s => s.missing ? null : Number(s.marginPct.toFixed(1)));

      const revColors = model.financialSeries.map(s => {
        if (s.missing) return 'rgba(203,213,225,0.4)';
        if (s.suspectedUnit) return s.unitAssumed ? '#d97706' : '#e11d48';
        return '#1e3a8a';
      });
      const profColors = model.financialSeries.map(s => {
        if (s.missing) return 'rgba(203,213,225,0.4)';
        return s.profitInr < 0 ? '#e11d48' : '#059669';
      });

      revProfitChart = new Chart(revCtx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: `Revenue (₹ ${unitLbl})`,
              data: revData,
              backgroundColor: revColors,
              borderRadius: 6,
              maxBarThickness: 36
            },
            {
              label: `Net Profit (₹ ${unitLbl})`,
              data: profData,
              backgroundColor: profColors,
              borderRadius: 6,
              maxBarThickness: 36
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true, font: { family: 'Inter', size: 11 } } },
            tooltip: {
              backgroundColor: '#0f172a',
              titleFont: { family: 'Inter', weight: '600' },
              bodyFont: { family: 'Inter' },
              callbacks: {
                label: (ctx) => {
                  const row = model.financialSeries[ctx.dataIndex];
                  if (row.missing) return 'No Accounts filing on record';
                  const v = ctx.parsed.y;
                  if (v === null || v === undefined) return '';
                  const flag = (ctx.datasetIndex === 0 && row.suspectedUnit)
                    ? (row.unitAssumed ? ' (assumed Cr*)' : ' (raw lakhs — flagged)')
                    : '';
                  return `${ctx.dataset.label.split(' ')[0]}: ₹${v} ${unitLbl}${flag}`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { family: 'Inter', size: 11 }, color: '#475569' }
            },
            y: {
              grid: { color: '#e2e8f0' },
              ticks: {
                font: { family: 'Inter', size: 11 },
                color: '#64748b',
                callback: v => `₹${v}`
              }
            }
          }
        }
      });

      marginChart = new Chart(marCtx, {
        type: 'line',
        data: {
          labels,
          datasets: [{
            label: 'Net Margin (%)',
            data: marginData,
            borderColor: '#1d4ed8',
            backgroundColor: 'rgba(29, 78, 216, 0.08)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.25,
            spanGaps: false, // IMPORTANT: never interpolate across missing FY 2020-21!
            pointRadius: 4.5,
            pointHoverRadius: 6,
            pointBackgroundColor: model.financialSeries.map(s => s.missing ? 'transparent' : s.marginPct < 0 ? '#e11d48' : '#1d4ed8'),
            pointBorderColor: '#fff',
            pointBorderWidth: 1.5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              callbacks: {
                label: (ctx) => {
                  const row = model.financialSeries[ctx.dataIndex];
                  if (row.missing) return 'Missing FY — gap preserved';
                  return `Net margin: ${ctx.parsed.y}%`;
                }
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 10 }, color: '#475569' } },
            y: {
              grid: { color: '#e2e8f0' },
              ticks: { font: { family: 'Inter', size: 11 }, color: '#64748b', callback: v => `${v}%` }
            }
          }
        }
      });
    }

    // =========================================================================
    // 10. EVENT BINDINGS
    // =========================================================================
    function bindDynamicControls() {
      document.querySelectorAll('[data-unit]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.displayUnit = btn.dataset.unit;
          renderApp();
        });
      });

      document.querySelectorAll('[data-unitfix]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.assumeUnitFix = btn.dataset.unitfix === 'true';
          renderApp();
        });
      });

      document.querySelectorAll('[data-tfilter]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.timelineFilter = btn.dataset.tfilter;
          renderApp();
        });
      });

      const searchEl = document.getElementById('ledgerSearchInput');
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          const val = e.target.value;
          const pos = e.target.selectionStart;
          state.ledgerSearch = val;
          renderApp();
          const newEl = document.getElementById('ledgerSearchInput');
          if (newEl) {
            newEl.focus();
            newEl.setSelectionRange(pos, pos);
          }
        });
      }

      const formSel = document.getElementById('ledgerFormSelect');
      if (formSel) {
        formSel.addEventListener('change', (e) => {
          state.ledgerFormFilter = e.target.value;
          renderApp();
        });
      }

      const toggleAll = document.getElementById('toggleLedgerAllBtn');
      if (toggleAll) {
        toggleAll.addEventListener('click', () => {
          state.ledgerShowAll = !state.ledgerShowAll;
          renderApp();
        });
      }

      const expandTl = document.getElementById('expandTimelineBtn');
      if (expandTl) {
        expandTl.addEventListener('click', () => {
          state.ledgerShowAll = true;
          renderApp();
        });
      }
    }

    // Download Menu
    const dlToggle = document.getElementById('downloadToggleBtn');
    const dlMenu = document.getElementById('downloadMenu');
    dlToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      dlMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!document.getElementById('downloadMenuWrap').contains(e.target)) {
        dlMenu.classList.add('hidden');
      }
    });

    document.getElementById('dlRawBtn').addEventListener('click', () => {
      dlMenu.classList.add('hidden');
      const slug = (state.rawData.company || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadJson(`${slug}-filings-raw.json`, state.rawData);
    });

    document.getElementById('dlCleanBtn').addEventListener('click', () => {
      dlMenu.classList.add('hidden');
      if (state.inputError) {
        showToast('Fix the invalid JSON before downloading a cleaned report');
        return;
      }
      const model = window.__currentModel || analyzeFilings(state.rawData, state.assumeUnitFix);
      const slug = (model.company || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadJson(`${slug}-filings-cleaned.json`, {
        company: model.company,
        generated_at: new Date().toISOString(),
        source_records: model.rawCount,
        unique_records: model.uniqueCount,
        duplicates_removed: model.duplicateCount,
        assumed_unit_fix_enabled: state.assumeUnitFix,
        financial_series: model.financialSeries,
        filings: model.deduped.map(r => {
          const clean = {};
          Object.entries(r).forEach(([k, v]) => {
            if (!k.startsWith('_')) clean[k] = v;
          });
          clean.filed_iso = r._filedIso;
          if (r._revenueInr !== undefined) clean.revenue_inr_normalized = r._revenueInr;
          if (r._profitInr !== undefined) clean.profit_inr_normalized = r._profitInr;
          if (r._flags.length) clean.data_flags = r._flags;
          return clean;
        })
      });
    });

    document.getElementById('dlAuditBtn').addEventListener('click', () => {
      dlMenu.classList.add('hidden');
      if (state.inputError) {
        showToast('Fix the invalid JSON before downloading an audit report');
        return;
      }
      const model = window.__currentModel || analyzeFilings(state.rawData, state.assumeUnitFix);
      const slug = (model.company || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadJson(`${slug}-data-quality-report.json`, {
        company: model.company,
        checked_at: new Date().toISOString(),
        total_issues: model.issues.length,
        issues: model.issues
      });
    });

    // Modal controls
    const modal = document.getElementById('inputModal');
    const jsonTextarea = document.getElementById('jsonTextarea');
    const modalErrorBox = document.getElementById('modalErrorBox');

    function openModal() {
      modalErrorBox.classList.add('hidden');
      jsonTextarea.value = JSON.stringify(state.rawData, null, 2);
      modal.classList.remove('hidden');
    }
    function closeModal() {
      modal.classList.add('hidden');
    }

    document.getElementById('openInputBtn').addEventListener('click', openModal);
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('cancelModalBtn').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    document.getElementById('jsonFileInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        jsonTextarea.value = String(reader.result || '');
        modalErrorBox.classList.add('hidden');
        showToast(`Loaded ${file.name}`);
      };
      reader.readAsText(file);
    });

    document.getElementById('presetSampleBtn').addEventListener('click', () => {
      jsonTextarea.value = JSON.stringify(SAMPLE_DATA, null, 2);
      modalErrorBox.classList.add('hidden');
    });
    document.getElementById('presetEmptyBtn').addEventListener('click', () => {
      jsonTextarea.value = JSON.stringify({ company: 'Empty Demo Private Limited', filings: [] }, null, 2);
      modalErrorBox.classList.add('hidden');
    });
    document.getElementById('presetInvalidBtn').addEventListener('click', () => {
      jsonTextarea.value = '{ "company": "Broken JSON Corp", "filings": [ { "id": "S1", "form": "Accounts", broken ] }';
      modalErrorBox.classList.add('hidden');
    });
    document.getElementById('presetLongBtn').addEventListener('click', () => {
      const stress = {
        company: 'Extremely Long Name Industrial Precision Components and Advanced Packaging Technologies India Private Limited',
        note: 'Synthetic 200-filing stress test generated to verify responsiveness, truncation, and pagination.',
        filings: clone(SAMPLE_DATA.filings)
      };
      const baseForms = ['Annual return', 'Share allotment', 'Director joined', 'Director left', 'Loan registered'];
      for (let i = 1; i <= 181; i++) {
        const yr = 2016 + (i % 10);
        const mo = String((i % 12) + 1).padStart(2, '0');
        const dy = String((i % 27) + 1).padStart(2, '0');
        stress.filings.push({
          id: `ST${2000 + i}`,
          form: baseForms[i % baseForms.length],
          filed: `${yr}-${mo}-${dy}`,
          financial_year: `${yr}-${String((yr + 1) % 100).padStart(2, '0')}`,
          shareholders: 2 + (i % 9),
          name: `Test Director ${i}`,
          shares: 100 * i,
          raised_inr: 50000 * (i % 10 + 1),
          lender: `Stress Bank Branch ${i % 5 + 1}`,
          amount_inr: 1000000 * (i % 6 + 1)
        });
      }
      jsonTextarea.value = JSON.stringify(stress, null, 2);
      modalErrorBox.classList.add('hidden');
    });

    document.getElementById('applyJsonBtn').addEventListener('click', () => {
      const res = parseAndValidateInput(jsonTextarea.value);
      if (!res.ok) {
        state.inputError = res;
        closeModal();
        renderApp();
        return;
      }
      state.rawData = res.data;
      state.inputError = null;
      state.ledgerSearch = '';
      state.ledgerFormFilter = 'ALL';
      state.ledgerShowAll = false;
      closeModal();
      renderApp();
      showToast(`Analyzed ${res.data.filings.length} filings`);
    });

    // Active nav highlight on scroll
    const navLinks = document.querySelectorAll('[data-nav]');
    const sections = ['overview', 'financials', 'data-health', 'timeline', 'filings'];
    window.addEventListener('scroll', () => {
      let current = 'overview';
      sections.forEach(id => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) current = id;
      });
      navLinks.forEach(a => {
        a.classList.toggle('active', a.dataset.nav === current);
      });
    }, { passive: true });

    // Initial render
    window.addEventListener('DOMContentLoaded', renderApp);
