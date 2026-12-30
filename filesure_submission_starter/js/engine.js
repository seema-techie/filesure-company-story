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
      if (!Number.isFinite(inr)) return '—';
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
      if (!Number.isFinite(inr)) return '—';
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
      if (!m) return null;
      const start = Number(m[1]);
      const endRaw = Number(m[2]);
      const expectedEnd = m[2].length === 4 ? start + 1 : (start + 1) % 100;
      return endRaw === expectedEnd ? start : null;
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
        const sy = fyStartYear(r.financial_year);
        if (sy !== null) rec.financial_year = formatFy(sy); // "2019-2020" -> "2019-20"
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

      // Flag non-numeric amounts/counts on non-Accounts fields
      normalizedRows.forEach(r => ['capital_inr', 'raised_inr', 'amount_inr', 'shareholders', 'shares'].forEach(k => {
        if (r[k] !== undefined && r[k] !== null && !Number.isFinite(r[k])) {
          r._flags.push('bad_value');
          issues.push({
            id: `nan-${r.id || r._idx}-${k}`,
            severity: 'high',
            category: 'Value Error',
            title: `Non-numeric ${k} on ${r.id || `row ${r._idx + 1}`}`,
            whatFound: `${k} = ${JSON.stringify(r[k])}.`,
            howHandled: 'Raw value kept; shown as "—" or skipped in totals.',
            refs: [r.id].filter(Boolean)
          });
        }
      }));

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
          const sig = x => JSON.stringify(Object.keys(x).filter(k => !k.startsWith('_') && k !== 'filed').sort().map(k => [k, x[k]]));
          const sameContent = existing._filedIso === rec._filedIso && sig(existing) === sig(rec);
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
        if (mult && Number.isFinite(r.revenue) && Number.isFinite(r.profit)) {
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
        if (fyStartYear(r.financial_year) === null) {
          r._flags.push('bad_fy');
          issues.push({
            id: `bad-fy-${r.id || r._idx}`,
            severity: 'high',
            category: 'Year Error',
            title: `Accounts ${r.id || `row ${r._idx + 1}`} has no readable financial year`,
            whatFound: `financial_year = ${JSON.stringify(r.financial_year ?? null)}.`,
            howHandled: 'Left out of financial-year charts and not grouped as a revision; still listed in the ledger.',
            refs: [r.id].filter(Boolean)
          });
          return;
        }
        const fy = r.financial_year;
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
                ? `Currently shown as ₹ Crores (adjusted & marked with a warning badge). Use the "Assume Cr* / Raw Filed" toggle in Financials to switch back to raw lakhs anytime.`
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
            whatFound: `Filed on ${formatPrettyDate(r._filedIso)} — ${daysPastCutoff} days after an assumed 31 Oct ${sy + 1} benchmark (~${Math.round(monthsDiff)} months after FY end, vs. late October in other years).`,
            howHandled: 'Kept as reported; flagged as a context note (the 31 Oct cutoff is an assumed benchmark — actual statutory deadlines may have been extended, e.g., during COVID-19).',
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
              whatFound: `${formatInrCompact(reg.amount_inr)} loan from ${reg.lender} is marked registered on ${formatPrettyDate(reg._filedIso)} (${reg.id}), yet repaid on ${formatPrettyDate(matchRep._filedIso)} (${matchRep.id}) — earlier than registration! This may be a date-entry error; verify against the source filing.`,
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
      const currentDirectors = new Set([].concat(incorp?.directors || []));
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
      const totalEquityRaised = allotments.reduce((sum, a) => sum + (Number.isFinite(a.raised_inr) ? a.raised_inr : 0), 0);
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
        const dirs = [].concat(model.incorp.directors || []).join(' and ') || 'its founding directors';
        bullets.push({
          tag: 'Start',
          color: 'blue',
          text: `Incorporated on ${formatPrettyDate(model.incorp._filedIso)} with ${formatInrCompact(model.incorp.capital_inr)} paid-up capital and ${dirs} as directors.`
        });
      }
      if (model.firstFin && model.latestFin && model.firstFin.fy !== model.latestFin.fy) {
        const multTxt = model.revMultiple ? ` (${model.revMultiple.toFixed(1)}× growth)` : '';
        const profitTxt = (model.firstFin.profitInr < 0 && model.latestFin.profitInr > 0)
          ? `turning early losses into ${formatInrCompact(model.latestFin.profitInr)} net profit`
          : `with latest ${formatInrCompact(model.latestFin.profitInr)} net ${model.latestFin.profitInr < 0 ? 'loss' : 'profit'}`;
        const marginTxt = model.latestFin.marginPct !== null ? `${model.latestFin.marginPct.toFixed(1)}% margin` : 'margin n/a';
        bullets.push({
          tag: 'Scale',
          color: 'emerald',
          text: `Revenue grew from ${formatInrCompact(model.firstFin.revenueInr)} in FY ${model.firstFin.fy} to ${formatInrCompact(model.latestFin.revenueInr)} in FY ${model.latestFin.fy}${multTxt}, ${profitTxt} (${marginTxt}).`
        });
      }
      if (model.allotments.length > 0 || model.loanSummary.length > 0) {
        const parts = [];
        if (model.totalEquityRaised > 0) {
          parts.push(`raised ${formatInrCompact(model.totalEquityRaised)} in equity`);
        }
        if (model.loanSummary.length > 0) {
          const totalDebt = model.loanSummary.reduce((s, l) => s + (Number.isFinite(l.amountInr) ? l.amountInr : 0), 0);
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
