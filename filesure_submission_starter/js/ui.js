    // 2. APPLICATION STATE
    // =========================================================================
    const state = {
      rawData: clone(SAMPLE_DATA),
      inputError: null,
      displayUnit: 'crores',          // 'crores' | 'lakhs'
      assumeUnitFix: true,            // Toggle mislabeled unit adjustment
      timelineFilter: 'all',          // 'all' | 'financials' | 'governance' | 'alerts'
      ledgerSearch: '',
      ledgerFormFilter: 'ALL',
      ledgerShowAll: false,
      timelineShowAll: false,
      ledgerPageSize: 15,
      ledgerPage: 1,
      lastInput: null
    };

    let revProfitChart = null;
    let marginChart = null;

    // =========================================================================
    // 7. RENDER FUNCTIONS
    // =========================================================================
    function renderApp() {
      try {
        renderAppUnsafe();
      } catch (err) {
        console.error(err);
        document.getElementById('appRoot').innerHTML = renderErrorState({
          title: 'Could not display this file',
          message: 'The JSON is valid, but some fields have unexpected types.'
        });
        bindStaticStateButtons();
      }
    }

    function renderAppUnsafe() {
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
              <div class="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums mt-1">${escapeHtml(formatInrCompact((Number.isFinite(model.incorp?.capital_inr) ? model.incorp.capital_inr : 0) + model.totalEquityRaised))}</div>
              <div class="text-xs text-slate-500 mt-1">
                ${model.latestAr ? `${escapeHtml(model.latestAr.shareholders ?? 'Unknown')} shareholders (FY ${escapeHtml(model.latestAr.financial_year)})` : `${model.allotments.length} share allotments`}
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
                    ${l.repaidDate ? `<span>${l.impossibleOrder ? 'Repayment date unverified:' : 'Repaid:'} <strong class="${l.impossibleOrder ? 'text-rose-700' : 'text-emerald-700'}">${escapeHtml(formatPrettyDate(l.repaidDate))}</strong> (${escapeHtml(l.repId)})</span>` : '<span class="text-amber-700 font-medium">Open / no repayment filed</span>'}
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
              <p class="text-xs sm:text-sm text-slate-500 mt-0.5">All figures normalized from mixed raw units (rupees, lakhs, crores). ${model.missingFys.length ? `Missing years (FY ${escapeHtml(model.missingFys.join(', '))}) left blank.` : ''}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="bg-slate-200/80 p-0.5 rounded-lg inline-flex" role="group" aria-label="Display currency unit">
                <button type="button" class="seg-btn ${state.displayUnit === 'crores' ? 'active' : ''}" data-unit="crores">₹ Crores</button>
                <button type="button" class="seg-btn ${state.displayUnit === 'lakhs' ? 'active' : ''}" data-unit="lakhs">₹ Lakhs</button>
              </div>
              ${model.hasSuspectedUnit ? `
                <div class="bg-amber-100/90 border border-amber-200 p-0.5 rounded-lg inline-flex" role="group" aria-label="Suspect unit mode">
                  <button type="button" class="seg-btn ${state.assumeUnitFix ? 'active !text-amber-900' : '!text-amber-800'}" data-unitfix="true">Assume Cr*</button>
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
                ${model.financialSeries.filter(x => x.suspectedUnit).map(x => `<div><strong>*FY ${escapeHtml(x.fy)} unit anomaly:</strong> filed as ${escapeHtml(x.rawRevenue)} "${escapeHtml(x.rawUnit)}"; ${x.unitAssumed ? 'shown as crores (an assumption — toggle "Raw Filed" to inspect the literal value).' : 'shown as filed (toggle "Assume Cr*" to compare).'}</div>`).join('')}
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
                ${filteredTimeline.slice(0, state.timelineShowAll ? filteredTimeline.length : 40).map(item => {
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
              ${filteredTimeline.length > 40 && !state.timelineShowAll ? `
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
              <h2 id="ledgerHeading" class="text-xl font-bold text-slate-900 tracking-tight">All Unique Filings (${filteredLedger.length})</h2>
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
                <tbody id="ledgerTbody" class="divide-y divide-slate-100">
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
            <div id="ledgerFooterWrap">
            ${filteredLedger.length > state.ledgerPageSize ? `
              <div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>Showing <strong>${visibleLedger.length}</strong> of <strong>${filteredLedger.length}</strong> filings</span>
                <button type="button" id="toggleLedgerAllBtn" class="font-semibold text-blue-700 hover:underline">
                  ${state.ledgerShowAll ? 'Collapse list' : `Show all ${filteredLedger.length} rows`}
                </button>
              </div>
            ` : ''}
            </div>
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
        const dirs = [].concat(r.directors || []).join(', ') || '—';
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
        return `Confirmed ${r.shareholders ?? 'an unstated number of'} shareholder${r.shareholders === 1 ? '' : 's'} for FY ${r.financial_year || 'N/A'}.`;
      }
      if (f === 'share allotment') {
        const sharesTxt = Number.isFinite(r.shares) ? Number(r.shares).toLocaleString('en-IN') : 'an unstated number of';
        return `Allotted ${sharesTxt} shares, raising ${formatInrCompact(r.raised_inr)}.`;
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
        state.lastInput = null;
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
      const marginData = model.financialSeries.map(s => s.missing || s.marginPct === null ? null : Number(s.marginPct.toFixed(1)));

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
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                usePointStyle: true,
                font: { family: 'Inter', size: 11 },
                generateLabels: (chart) => chart.data.datasets.map((ds, i) => ({
                  text: ds.label,
                  fillStyle: i === 0 ? '#1e3a8a' : '#059669',
                  strokeStyle: i === 0 ? '#1e3a8a' : '#059669',
                  lineWidth: 0,
                  hidden: !chart.isDatasetVisible(i),
                  datasetIndex: i
                }))
              }
            },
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
            spanGaps: false, // IMPORTANT: never interpolate across missing FYs!
            pointRadius: 4.5,
            pointHoverRadius: 6,
            pointBackgroundColor: model.financialSeries.map(s => s.missing || s.marginPct === null ? 'transparent' : s.marginPct < 0 ? '#e11d48' : '#1d4ed8'),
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

      function updateLedgerOnly() {
        const model = window.__currentModel;
        if (!model) return renderApp();
        const q = state.ledgerSearch.trim().toLowerCase();
        const filteredLedger = model.deduped.filter(r => {
          if (state.ledgerFormFilter !== 'ALL' && r.form !== state.ledgerFormFilter) return false;
          if (!q) return true;
          return JSON.stringify(r).toLowerCase().includes(q);
        });
        const visibleLedger = state.ledgerShowAll
          ? filteredLedger
          : filteredLedger.slice(0, state.ledgerPageSize);
        const heading = document.getElementById('ledgerHeading');
        const tbody = document.getElementById('ledgerTbody');
        const footerWrap = document.getElementById('ledgerFooterWrap');
        if (heading) heading.textContent = `All Unique Filings (${filteredLedger.length})`;
        if (tbody) {
          tbody.innerHTML = visibleLedger.length === 0
            ? `<tr><td colspan="5" class="py-6 text-center text-slate-500">No filings match your search.</td></tr>`
            : visibleLedger.map(r => `
                <tr class="hover:bg-slate-50/80 ${r._supersededBy ? 'opacity-65' : ''}">
                  <td class="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">${escapeHtml(r.id || '—')}</td>
                  <td class="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">${escapeHtml(r.form || '—')}</td>
                  <td class="py-2.5 px-4 tabular-nums whitespace-nowrap text-slate-700">${escapeHtml(r._filedIso || r._rawFiled || '—')}</td>
                  <td class="py-2.5 px-4 whitespace-nowrap text-slate-600">${escapeHtml(r.financial_year || '—')}</td>
                  <td class="py-2.5 px-4 text-slate-600 min-w-[220px]">${escapeHtml(describeFiling(r))}</td>
                </tr>
              `).join('');
        }
        if (footerWrap) {
          footerWrap.innerHTML = filteredLedger.length > state.ledgerPageSize
            ? `<div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>Showing <strong>${visibleLedger.length}</strong> of <strong>${filteredLedger.length}</strong> filings</span>
                <button type="button" id="toggleLedgerAllBtn" class="font-semibold text-blue-700 hover:underline">
                  ${state.ledgerShowAll ? 'Collapse list' : `Show all ${filteredLedger.length} rows`}
                </button>
              </div>`
            : '';
          const newToggle = document.getElementById('toggleLedgerAllBtn');
          if (newToggle) newToggle.addEventListener('click', () => {
            state.ledgerShowAll = !state.ledgerShowAll;
            updateLedgerOnly();
          });
        }
      }

      const searchEl = document.getElementById('ledgerSearchInput');
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          state.ledgerSearch = e.target.value;
          updateLedgerOnly();
        });
      }

      const formSel = document.getElementById('ledgerFormSelect');
      if (formSel) {
        formSel.addEventListener('change', (e) => {
          state.ledgerFormFilter = e.target.value;
          updateLedgerOnly();
        });
      }

      const toggleAll = document.getElementById('toggleLedgerAllBtn');
      if (toggleAll) {
        toggleAll.addEventListener('click', () => {
          state.ledgerShowAll = !state.ledgerShowAll;
          updateLedgerOnly();
        });
      }

      const expandTl = document.getElementById('expandTimelineBtn');
      if (expandTl) {
        expandTl.addEventListener('click', () => {
          state.timelineShowAll = true;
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
      if (state.inputError) {
        showToast('Fix the invalid JSON before downloading');
        return;
      }
      const slug = String(state.rawData.company || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (state.lastInput === null) {
        downloadJson(`${slug}-filings-raw.json`, state.rawData);
        return;
      }
      const blob = new Blob([state.lastInput], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-filings-raw.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Downloaded ${slug}-filings-raw.json`);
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
      jsonTextarea.value = state.lastInput ?? JSON.stringify(state.rawData, null, 2);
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
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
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
      e.target.value = ''; // allow re-selecting the same file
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
        state.lastInput = jsonTextarea.value;
        state.inputError = res;
        closeModal();
        renderApp();
        return;
      }
      state.rawData = res.data;
      state.lastInput = jsonTextarea.value;
      state.inputError = null;
      state.ledgerSearch = '';
      state.ledgerFormFilter = 'ALL';
      state.ledgerShowAll = false;
      state.timelineShowAll = false;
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
