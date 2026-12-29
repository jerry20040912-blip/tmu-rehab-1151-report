'use strict';
// ==================== TAB 2: MONTHLY SETTLEMENT & STATS ====================
function computeMonthSummary(ym) {
  const recs = state.enriched.filter((r) => r.yearMonth === ym);
  const totalVisits = recs.length;
  const totalPeople = new Set(recs.map((r) => r.name)).size;
  const totalRev = recs.reduce((s, r) => s + r.fee, 0);
  const missingCount = recs.filter((r) => !r.day || !r.timeSlot || !r.source || !r.name).length;

  const ext = recs.filter((r) => r.source === '外部');
  const extPeople = new Set(ext.map((r) => r.name)).size;
  const extRev = ext.reduce((s, r) => s + r.fee, 0);

  const res = recs.filter((r) => r.source === '行愛住民');
  const resPeople = new Set(res.map((r) => r.name)).size;
  const resRev = res.reduce((s, r) => s + r.fee, 0);

  // Owner settlement (preserve canonical Excel order: 蔡依凌, 林靖婷, 施昌明 + any extras)
  const ownerOrder = ['蔡依凌', '林靖婷', '施昌明'];
  (state.db.owners || []).forEach((o) => { if (o && !ownerOrder.includes(o)) ownerOrder.push(o); });
  const ownerMap = new Map();
  ownerOrder.forEach((o) => ownerMap.set(o, { owner: o, cnt: 0, rev: 0 }));
  recs.forEach((r) => {
    const k = r.owner || '未指派';
    if (!ownerMap.has(k)) ownerMap.set(k, { owner: k, cnt: 0, rev: 0 });
    const it = ownerMap.get(k);
    it.cnt += 1;
    it.rev += r.fee;
  });
  const owners = Array.from(ownerMap.values()).filter((x) => ownerOrder.includes(x.owner) || x.cnt > 0);

  // Individual monthly subtotal sorted alphabetically like Excel L7:N
  const pMap = new Map();
  recs.forEach((r) => {
    if (!pMap.has(r.name)) pMap.set(r.name, { name: r.name, source: r.source, owner: r.owner, cnt: 0, rev: 0 });
    const p = pMap.get(r.name);
    p.cnt += 1;
    p.rev += r.fee;
  });
  const persons = Array.from(pMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));

  return { ym, recs, totalVisits, totalPeople, totalRev, missingCount, extPeople, extVisits: ext.length, extRev, resPeople, resVisits: res.length, resRev, owners, ownerMap, persons };
}

function switchStatView(view) {
  state.statView = view;
  $$('#stat-view-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.statView === view));
  $('#stat-view-monthly').classList.toggle('hidden', view !== 'monthly');
  $('#stat-view-weekly').classList.toggle('hidden', view !== 'weekly');
  $('#stat-view-overview').classList.toggle('hidden', view !== 'overview');
  $('#stat-view-query').classList.toggle('hidden', view !== 'query');
}

// ==================== WEEKLY ATTENDANCE STATS (1:1 使用〈次數〉統計表) ====================
function computeDefaultWeekRanges(yr, mo, activeDaysSet) {
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const weeks = [];
  const pad2 = (n) => String(n).padStart(2, '0');
  let curStart = 1;
  while (curStart <= daysInMonth) {
    const dow = new Date(yr, mo - 1, curStart).getDay(); // 0=Sun..6=Sat
    const monOffset = dow === 0 ? 6 : dow - 1;
    const sunDay = Math.min(daysInMonth, curStart + (6 - monOffset));
    const friDay = Math.min(daysInMonth, curStart + (4 - monOffset));
    let wkEnd = friDay;
    if (curStart > friDay) {
      let hasWknd = false;
      for (let d = curStart; d <= sunDay; d++) { if (activeDaysSet.has(d)) { hasWknd = true; break; } }
      if (hasWknd) wkEnd = sunDay;
      else { curStart = sunDay + 1; continue; }
    } else {
      for (let d = friDay + 1; d <= sunDay; d++) {
        if (activeDaysSet.has(d)) wkEnd = d;
      }
    }
    weeks.push(`${pad2(mo)}${pad2(curStart)}-${pad2(mo)}${pad2(wkEnd)}`);
    curStart = sunDay + 1;
  }
  return weeks;
}

function parseWeekRangeDays(rangeStr, targetMonth) {
  const clean = String(rangeStr || '').replace(/–|—|~|～/g, '-').trim();
  const m = clean.match(/^(\d{2})(\d{2})-(\d{2})(\d{2})$/);
  if (!m) return null;
  const sm = Number(m[1]), sd = Number(m[2]), em = Number(m[3]), ed = Number(m[4]);
  if (sm !== targetMonth && em !== targetMonth) return null;
  const startDay = sm < targetMonth ? 1 : sd;
  const endDay = em > targetMonth ? 31 : ed;
  if (startDay < 1 || endDay > 31 || startDay > endDay) return null;
  return { startDay, endDay };
}

function buildWeeklyMonthData(ym) {
  const yr = Number(ym.slice(0, 4));
  const mo = Number(ym.slice(4, 6));
  const daysInMonth = new Date(yr, mo, 0).getDate();

  const recs = state.enriched.filter((r) => r.yearMonth === ym);
  const leaves = (state.db.leaves || []).filter((lv) => lv.yearMonth === ym);

  // Map name -> { day -> status } and also preserve multi-visit counts per day!
  const statusGrid = new Map();
  const activeDaysSet = new Set();
  recs.forEach((r) => {
    activeDaysSet.add(r.day);
    if (!statusGrid.has(r.name)) statusGrid.set(r.name, new Map());
    const nt = String(r.note || '').trim();
    const st = ['早退', '遲到', '補課', '調課'].includes(nt) ? nt : '出席';
    statusGrid.get(r.name).set(r.day, st);
  });
  leaves.forEach((lv) => {
    if (!statusGrid.has(lv.name)) statusGrid.set(lv.name, new Map());
    if (!statusGrid.get(lv.name).has(lv.day)) {
      statusGrid.get(lv.name).set(lv.day, '請假');
    }
  });

  const weekRanges = state.wkCustomRanges[ym] && state.wkCustomRanges[ym].length
    ? state.wkCustomRanges[ym]
    : computeDefaultWeekRanges(yr, mo, activeDaysSet);

  // Compute per-week stats matching Excel AU17:AZ21 (non-leave attendance counts & distinct people)
  const weekRows = weekRanges.map((rng, idx) => {
    const parsed = parseWeekRangeDays(rng, mo);
    const resSet = new Set(), extSet = new Set(), totSet = new Set();
    let resVisits = 0, extVisits = 0, totVisits = 0;
    if (parsed) {
      recs.forEach((r) => {
        if (r.day >= parsed.startDay && r.day <= parsed.endDay) {
          totSet.add(r.name);
          totVisits += 1;
          if (r.source === '行愛住民') { resSet.add(r.name); resVisits += 1; }
          else { extSet.add(r.name); extVisits += 1; }
        }
      });
    }
    return {
      label: `第${idx + 1}週`,
      range: rng,
      valid: !!parsed,
      resPeople: resSet.size,
      resVisits,
      extPeople: extSet.size,
      extVisits,
      totPeople: totSet.size,
      totVisits,
    };
  });

  // Month total row (distinct people across month, sum of visits)
  const mResSet = new Set(), mExtSet = new Set(), mTotSet = new Set();
  let mResV = 0, mExtV = 0;
  recs.forEach((r) => {
    mTotSet.add(r.name);
    if (r.source === '行愛住民') { mResSet.add(r.name); mResV += 1; }
    else { mExtSet.add(r.name); mExtV += 1; }
  });

  // Owner attendance stats (matching Excel AS23:AU27)
  const ownerMap = new Map();
  (state.db.owners || []).forEach((o) => ownerMap.set(o, { owner: o, clientCnt: 0, attCnt: 0, leaveCnt: 0 }));
  (state.db.clients || []).forEach((c) => {
    const o = c.owner || '未指派';
    if (!ownerMap.has(o)) ownerMap.set(o, { owner: o, clientCnt: 0, attCnt: 0, leaveCnt: 0 });
    ownerMap.get(o).clientCnt += 1;
  });
  recs.forEach((r) => {
    const o = r.owner || '未指派';
    if (!ownerMap.has(o)) ownerMap.set(o, { owner: o, clientCnt: 0, attCnt: 0, leaveCnt: 0 });
    ownerMap.get(o).attCnt += 1;
  });
  leaves.forEach((lv) => {
    const cl = state.clientMap.get(lv.name) || {};
    const o = cl.owner || '未指派';
    if (!ownerMap.has(o)) ownerMap.set(o, { owner: o, clientCnt: 0, attCnt: 0, leaveCnt: 0 });
    ownerMap.get(o).leaveCnt += 1;
  });
  const ownerStats = Array.from(ownerMap.values()).filter((x) => x.clientCnt > 0 || x.attCnt > 0 || x.leaveCnt > 0);

  // Client matrix rows
  const clientRows = (state.db.clients || []).map((c) => {
    const dayMap = statusGrid.get(c.name) || new Map();
    const counts = { 出席: 0, 早退: 0, 遲到: 0, 請假: 0, 補課: 0, 調課: 0 };
    dayMap.forEach((st) => { if (counts[st] !== undefined) counts[st] += 1; });
    const totalLogged = dayMap.size;
    const attended = totalLogged - counts['請假'];
    const rate = totalLogged > 0 ? ((attended / totalLogged) * 100).toFixed(1) + '%' : '—';
    return {
      name: c.name,
      source: c.source || '外部',
      srcShort: c.source === '行愛住民' ? '行愛' : '外部',
      owner: c.owner || '',
      dayMap,
      counts,
      totalLogged,
      rate,
    };
  });
  // Sort: 行愛 first, then 外部; active-this-month first
  clientRows.sort((a, b) => {
    const actA = a.totalLogged > 0 ? 0 : 1;
    const actB = b.totalLogged > 0 ? 0 : 1;
    if (actA !== actB) return actA - actB;
    if (a.srcShort !== b.srcShort) return a.srcShort === '行愛' ? -1 : 1;
    return a.name.localeCompare(b.name, 'zh-Hant');
  });

  return {
    yr, mo, daysInMonth, weekRanges, weekRows,
    monthTotals: { resPeople: mResSet.size, resVisits: mResV, extPeople: mExtSet.size, extVisits: mExtV, totPeople: mTotSet.size, totVisits: recs.length },
    ownerStats, clientRows,
  };
}

function renderWeeklyStats() {
  const sel = $('#wk-month-select');
  if (!sel) return;
  const months = getAvailableMonths();
  if (!state.wkMonth || !months.includes(state.wkMonth)) {
    state.wkMonth = state.msMonth || months[0] || toYM(new Date().getFullYear(), new Date().getMonth() + 1);
  }
  sel.innerHTML = months.map((ym) => {
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(4, 6));
    const cnt = state.enriched.filter((r) => r.yearMonth === ym).length;
    return `<option value="${ym}">${y} 年 ${String(m).padStart(2, '0')} 月（${cnt} 筆）</option>`;
  }).join('');
  sel.value = state.wkMonth;

  const data = buildWeeklyMonthData(state.wkMonth);
  $('#wk-roc-badge').textContent = `民國 ${data.yr - 1911} 年 ${data.mo} 月`;

  // 1. Weekly Summary Table (AS15:AZ21)
  $('#wk-summary-body').innerHTML = data.weekRows.map((w, idx) => `
    <tr>
      <td class="center"><strong>${esc(w.label)}</strong></td>
      <td class="center">
        <input type="text" class="wk-range-input" data-wk-idx="${idx}" value="${esc(w.range)}" title="可自行修改區間（例 1201-1204）" />
      </td>
      <td class="num">${fmtNum(w.resPeople)}</td>
      <td class="num">${fmtNum(w.resVisits)}</td>
      <td class="num">${fmtNum(w.extPeople)}</td>
      <td class="num">${fmtNum(w.extVisits)}</td>
      <td class="num"><strong>${fmtNum(w.totPeople)}</strong></td>
      <td class="num"><strong>${fmtNum(w.totVisits)}</strong></td>
    </tr>`).join('') + `
    <tr class="total-row">
      <td class="center" colspan="2">本月合計（人數為不重複）</td>
      <td class="num">${fmtNum(data.monthTotals.resPeople)}</td>
      <td class="num">${fmtNum(data.monthTotals.resVisits)}</td>
      <td class="num">${fmtNum(data.monthTotals.extPeople)}</td>
      <td class="num">${fmtNum(data.monthTotals.extVisits)}</td>
      <td class="num">${fmtNum(data.monthTotals.totPeople)}</td>
      <td class="num">${fmtNum(data.monthTotals.totVisits)}</td>
    </tr>`;

  // 2. Owner Attendance Summary (AS23:AU27)
  $('#wk-owner-body').innerHTML = data.ownerStats.map((o) => {
    const denom = o.attCnt + o.leaveCnt;
    const rate = denom > 0 ? ((o.attCnt / denom) * 100).toFixed(1) + '%' : '—';
    return `
      <tr>
        <td><strong>${esc(o.owner)}</strong></td>
        <td class="num">${fmtNum(o.clientCnt)}</td>
        <td class="num">${fmtNum(o.attCnt)}</td>
        <td class="num">${fmtNum(o.leaveCnt)}</td>
        <td class="num"><strong>${rate}</strong></td>
      </tr>`;
  }).join('');

  // 3. Daily Matrix Header (Days 1..daysInMonth + 6 status columns)
  const dayCols = [];
  for (let d = 1; d <= data.daysInMonth; d++) {
    const dow = new Date(data.yr, data.mo - 1, d).getDay();
    dayCols.push({ d, wk: WK[dow], isWknd: dow === 0 || dow === 6 });
  }
  $('#wk-matrix-head').innerHTML = `
    <tr>
      <th rowspan="2" class="wk-sticky-1">序號</th>
      <th rowspan="2" class="wk-sticky-2">來源</th>
      <th rowspan="2" class="wk-sticky-3">姓名</th>
      <th rowspan="2" class="wk-sticky-4">出席率</th>
      ${dayCols.map((c) => `<th class="${c.isWknd ? 'wk-col-wknd' : ''}">${c.d}</th>`).join('')}
      <th rowspan="2" class="wk-sum-col">出席</th>
      <th rowspan="2" class="wk-sum-col">早退</th>
      <th rowspan="2" class="wk-sum-col">遲到</th>
      <th rowspan="2" class="wk-sum-col">請假</th>
      <th rowspan="2" class="wk-sum-col">補課</th>
      <th rowspan="2" class="wk-sum-col">調課</th>
    </tr>
    <tr>
      ${dayCols.map((c) => `<th class="${c.isWknd ? 'wk-col-wknd' : ''}">(${c.wk})</th>`).join('')}
    </tr>`;

  const onlyAct = $('#chk-wk-only-active').checked;
  const mq = $('#wk-matrix-search').value.trim().toLowerCase();
  const msrc = $('#wk-matrix-source').value;
  const mown = $('#wk-matrix-owner').value;
  const filtered = data.clientRows.filter((r) => {
    if (onlyAct && r.totalLogged === 0) return false;
    if (msrc && r.source !== msrc) return false;
    if (mown && r.owner !== mown) return false;
    if (mq && !r.name.toLowerCase().includes(mq)) return false;
    return true;
  });

  const actCount = data.clientRows.filter((r) => r.totalLogged > 0).length;
  $('#wk-matrix-sub').textContent = `顯示 ${filtered.length} 位個案（本月有紀錄共 ${actCount} 位，總名單 ${data.clientRows.length} 位）`;

  const cellCls = (st) => {
    if (st === '出席') return 'wk-cell-ok';
    if (st === '早退' || st === '遲到') return 'wk-cell-warn';
    if (st === '補課' || st === '調課') return 'wk-cell-blue';
    if (st === '請假') return 'wk-cell-leave';
    return '';
  };

  $('#wk-matrix-body').innerHTML = filtered.length === 0
    ? `<tr><td colspan="${dayCols.length + 10}" class="center muted" style="padding:28px;">本月尚無符合條件的出席紀錄</td></tr>`
    : filtered.map((r, idx) => `
      <tr>
        <td class="wk-sticky-1">${idx + 1}</td>
        <td class="wk-sticky-2"><span class="badge ${r.srcShort === '行愛' ? 'badge-res' : 'badge-ext'}">${r.srcShort}</span></td>
        <td class="wk-sticky-3"><span class="link-name" data-person="${esc(r.name)}">${esc(r.name)}</span></td>
        <td class="wk-sticky-4">${r.rate}</td>
        ${dayCols.map((c) => {
          const st = r.dayMap.get(c.d) || '';
          const cls = st ? cellCls(st) : (c.isWknd ? 'wk-col-wknd' : '');
          return `<td class="${cls}">${st}</td>`;
        }).join('')}
        <td class="wk-sum-col">${r.counts['出席']}</td>
        <td class="wk-sum-col">${r.counts['早退']}</td>
        <td class="wk-sum-col">${r.counts['遲到']}</td>
        <td class="wk-sum-col">${r.counts['請假']}</td>
        <td class="wk-sum-col">${r.counts['補課']}</td>
        <td class="wk-sum-col">${r.counts['調課']}</td>
      </tr>`).join('');
}

async function exportWeeklyExcel() {
  const ym = state.wkMonth;
  const data = buildWeeklyMonthData(ym);
  const exportPdf = $('#chk-ms-pdf') && $('#chk-ms-pdf').checked;
  try {
    setLoading(true, `正在產出 ${ym} 使用次數與每週出席統計表 (.xlsx${exportPdf ? ' + .pdf' : ''})...`);
    const res = await api('/api/export-weekly-report', 'POST', {
      yearMonth: ym,
      weekRanges: data.weekRanges,
      exportPdf,
      openFolder: true,
    });
    showToast(`✅ 已匯出「${res.fileName}」至桌面【個案系統】\\匯出報表\\每週出席統計！`, 'success', 6000);
  } catch (err) {
    showToast(`匯出失敗：${err.message}`, 'error', 6500);
  } finally {
    setLoading(false);
  }
}

function printWeeklyStats() {
  const data = buildWeeklyMonthData(state.wkMonth);
  const html = `
    <div class="ms-print-report">
      <h1>自立賦能健康館 — 每週出席統計表（${data.yr} 年 ${data.mo} 月／民國 ${data.yr - 1911} 年）</h1>
      <div class="mp-sub">統計對象：行愛住民與外部個案（不含請假）</div>
      <div style="display:grid; grid-template-columns:1.6fr 1fr; gap:12px; margin-bottom:14px;">
        <table class="ms-print-tbl">
          <thead>
            <tr><th colspan="8">每週出席統計</th></tr>
            <tr><th>週次</th><th>日期區間</th><th>行愛人數</th><th>行愛人次</th><th>外部人數</th><th>外部人次</th><th>總人數</th><th>總人次</th></tr>
          </thead>
          <tbody>
            ${data.weekRows.map((w) => `
              <tr>
                <td class="c">${esc(w.label)}</td>
                <td class="c">${esc(w.range)}</td>
                <td class="r">${fmtNum(w.resPeople)}</td>
                <td class="r">${fmtNum(w.resVisits)}</td>
                <td class="r">${fmtNum(w.extPeople)}</td>
                <td class="r">${fmtNum(w.extVisits)}</td>
                <td class="r"><strong>${fmtNum(w.totPeople)}</strong></td>
                <td class="r"><strong>${fmtNum(w.totVisits)}</strong></td>
              </tr>`).join('')}
            <tr>
              <td class="c" colspan="2"><strong>本月合計(人不重複)</strong></td>
              <td class="r"><strong>${fmtNum(data.monthTotals.resPeople)}</strong></td>
              <td class="r"><strong>${fmtNum(data.monthTotals.resVisits)}</strong></td>
              <td class="r"><strong>${fmtNum(data.monthTotals.extPeople)}</strong></td>
              <td class="r"><strong>${fmtNum(data.monthTotals.extVisits)}</strong></td>
              <td class="r"><strong>${fmtNum(data.monthTotals.totPeople)}</strong></td>
              <td class="r"><strong>${fmtNum(data.monthTotals.totVisits)}</strong></td>
            </tr>
          </tbody>
        </table>

        <table class="ms-print-tbl">
          <thead>
            <tr><th colspan="5">主責出席統計</th></tr>
            <tr><th>主責</th><th>負責人數</th><th>出席人次</th><th>請假</th><th>總出席率</th></tr>
          </thead>
          <tbody>
            ${data.ownerStats.map((o) => {
              const d = o.attCnt + o.leaveCnt;
              const rt = d > 0 ? ((o.attCnt / d) * 100).toFixed(1) + '%' : '—';
              return `<tr><td>${esc(o.owner)}</td><td class="r">${o.clientCnt}</td><td class="r">${o.attCnt}</td><td class="r">${o.leaveCnt}</td><td class="r"><strong>${rt}</strong></td></tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  $('#print-container').innerHTML = html;
  window.print();
}

function renderMonthlySettlement() {
  const months = getAvailableMonths();
  if (!state.msMonth || !months.includes(state.msMonth)) {
    state.msMonth = months[0] || toYM(new Date().getFullYear(), new Date().getMonth() + 1);
  }

  const sel = $('#ms-month-select');
  sel.innerHTML = months.map((ym) => {
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(4, 6));
    const cnt = state.enriched.filter((r) => r.yearMonth === ym).length;
    return `<option value="${ym}">${y} 年 ${String(m).padStart(2, '0')} 月（${cnt} 筆）</option>`;
  }).join('');
  sel.value = state.msMonth;

  const yr = Number(state.msMonth.slice(0, 4));
  const mo = Number(state.msMonth.slice(4, 6));
  const rocYr = yr - 1911;
  $('#ms-roc-badge').textContent = `民國 ${rocYr} 年 ${mo} 月`;

  const s = computeMonthSummary(state.msMonth);

  // Top 3 exact Excel summary blocks: 月結統計 / 來源統計/月 / 主責月結收入
  $('#ms-top-grid').innerHTML = `
    <div class="ms-block">
      <div class="ms-block-head blue"><span>📌 月結統計</span><span>${rocYr}年${mo}月</span></div>
      <table class="ms-kv-table">
        <tr><td>本月總使用次數</td><td class="val big">${fmtNum(s.totalVisits)} 次</td></tr>
        <tr><td>單位總收入金額</td><td class="val big">$${fmtNum(s.totalRev)}</td></tr>
        <tr><td>本月總使用人數</td><td class="val">${fmtNum(s.totalPeople)} 人</td></tr>
        <tr>
          <td>資料缺漏筆數</td>
          <td class="val ${s.missingCount > 0 ? 'warn' : ''}">${s.missingCount > 0 ? `⚠️ ${s.missingCount} 筆` : '0（完整）'}</td>
        </tr>
      </table>
    </div>

    <div class="ms-block">
      <div class="ms-block-head teal"><span>👥 來源統計／月</span><span>人數／人次</span></div>
      <table class="ms-kv-table">
        <tr><td>外部總使用人數</td><td class="val">${fmtNum(s.extPeople)} 人</td></tr>
        <tr><td>外部總使用人次</td><td class="val">${fmtNum(s.extVisits)} 人次 <span class="muted" style="font-weight:500;">($${fmtNum(s.extRev)})</span></td></tr>
        <tr><td>行愛住民總使用人數</td><td class="val">${fmtNum(s.resPeople)} 人</td></tr>
        <tr><td>行愛住民總使用人次</td><td class="val">${fmtNum(s.resVisits)} 人次 <span class="muted" style="font-weight:500;">($${fmtNum(s.resRev)})</span></td></tr>
      </table>
    </div>

    <div class="ms-block">
      <div class="ms-block-head amber"><span>💰 主責月結收入</span><span>金額（人次）</span></div>
      <table class="ms-kv-table">
        ${s.owners.map((o) => `
          <tr>
            <td>${esc(o.owner)}</td>
            <td class="val">$${fmtNum(o.rev)} <span class="muted" style="font-weight:500;">(${fmtNum(o.cnt)}次)</span></td>
          </tr>`).join('')}
        <tr class="tot">
          <td>合計</td>
          <td class="val">$${fmtNum(s.totalRev)} (${fmtNum(s.totalVisits)}次)</td>
        </tr>
      </table>
    </div>
  `;

  // Left table: Daily detail (Excel A6:J)
  const dq = $('#ms-detail-search').value.trim().toLowerCase();
  const dsrc = $('#ms-detail-source').value;
  const down = $('#ms-detail-owner').value;
  const filteredRecs = s.recs.filter((r) => {
    if (dsrc && r.source !== dsrc) return false;
    if (down && r.owner !== down) return false;
    if (dq && !`${r.name} ${r.note || ''} ${r.owner || ''} ${r.timeSlot || ''}`.toLowerCase().includes(dq)) return false;
    return true;
  });
  $('#ms-detail-sub').textContent = `顯示 ${filteredRecs.length} / ${s.recs.length} 筆（依日期與登錄順序）`;

  const dBody = $('#ms-detail-body');
  if (filteredRecs.length === 0) {
    dBody.innerHTML = '<tr><td colspan="10" class="center muted" style="padding:28px;">本月尚無符合條件的使用紀錄</td></tr>';
  } else {
    dBody.innerHTML = filteredRecs.map((r) => {
      const badgeCls = r.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      return `
        <tr>
          <td class="center">${r.year - 1911}</td>
          <td class="center">${r.month}</td>
          <td class="center"><strong>${r.day}</strong></td>
          <td>${esc(r.timeSlot)}</td>
          <td><span class="badge ${badgeCls}">${esc(r.source || '未分類')}</span></td>
          <td><span class="link-name" data-person="${esc(r.name)}">${esc(r.name)}</span></td>
          <td class="num">${r.cumCount}</td>
          <td class="num"><strong>$${fmtNum(r.fee)}</strong></td>
          <td>${r.note ? `<span class="badge badge-note">${esc(r.note)}</span>` : ''}</td>
          <td>${esc(r.owner || '—')}</td>
        </tr>`;
    }).join('');
  }

  // Right table: Individual monthly subtotal (Excel L6:N)
  const pq = $('#ms-person-search').value.trim().toLowerCase();
  const filteredPersons = s.persons.filter((p) => !pq || p.name.toLowerCase().includes(pq) || (p.owner || '').toLowerCase().includes(pq));
  $('#ms-person-sub').textContent = `共 ${s.persons.length} 位個案・合計 $${fmtNum(s.totalRev)}`;

  const pBody = $('#ms-person-body');
  if (filteredPersons.length === 0) {
    pBody.innerHTML = '<tr><td colspan="5" class="center muted" style="padding:28px;">無符合條件的個人紀錄</td></tr>';
  } else {
    const sumCnt = filteredPersons.reduce((a, b) => a + b.cnt, 0);
    const sumRev = filteredPersons.reduce((a, b) => a + b.rev, 0);
    pBody.innerHTML = filteredPersons.map((p) => {
      const badgeCls = p.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      return `
        <tr>
          <td><span class="link-name" data-person="${esc(p.name)}">${esc(p.name)}</span></td>
          <td><span class="badge ${badgeCls}">${esc(p.source || '未分類')}</span></td>
          <td>${esc(p.owner || '—')}</td>
          <td class="num">${fmtNum(p.cnt)}</td>
          <td class="num"><strong>$${fmtNum(p.rev)}</strong></td>
        </tr>`;
    }).join('') + `
      <tr class="total-row">
        <td colspan="3">合計（${filteredPersons.length} 人）</td>
        <td class="num">${fmtNum(sumCnt)}</td>
        <td class="num">$${fmtNum(sumRev)}</td>
      </tr>`;
  }
}

function renderMonthlyOverview() {
  const yrFilter = $('#ms-overview-year') ? $('#ms-overview-year').value : '';
  const months = getAvailableMonths().filter((ym) => !yrFilter || ym.slice(0, 4) === yrFilter);
  const head = $('#ms-overview-head');
  const body = $('#ms-overview-body');
  if (!body) return;

  const ownerCols = (state.db.owners && state.db.owners.length) ? [...state.db.owners] : ['蔡依凌', '林靖婷', '施昌明'];
  if (head) {
    head.innerHTML = `
      <tr>
        <th>月份</th>
        <th class="num">總使用次數</th>
        <th class="num">總使用人數</th>
        <th class="num">外部（人／次）</th>
        <th class="num">行愛住民（人／次）</th>
        ${ownerCols.map((o) => `<th class="num">${esc(o)}</th>`).join('')}
        <th class="num">單位總收入</th>
        <th class="center">操作</th>
      </tr>`;
  }

  if (!months.length) {
    body.innerHTML = `<tr><td colspan="${7 + ownerCols.length}" class="center muted" style="padding:28px;">尚無月份紀錄</td></tr>`;
    return;
  }

  let totVisits = 0, totExtV = 0, totResV = 0, totRev = 0;
  const totByOwner = ownerCols.map(() => 0);
  const allPeople = new Set();
  const allExtPeople = new Set();
  const allResPeople = new Set();

  const rowsHtml = months.map((ym) => {
    const s = computeMonthSummary(ym);
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(4, 6));
    totVisits += s.totalVisits;
    totExtV += s.extVisits;
    totResV += s.resVisits;
    totRev += s.totalRev;
    const ownerCells = ownerCols.map((o, idx) => {
      const rev = (s.ownerMap.get(o) || { rev: 0 }).rev;
      totByOwner[idx] += rev;
      return `<td class="num">$${fmtNum(rev)}</td>`;
    }).join('');
    s.recs.forEach((r) => {
      allPeople.add(r.name);
      if (r.source === '外部') allExtPeople.add(r.name);
      if (r.source === '行愛住民') allResPeople.add(r.name);
    });

    return `
      <tr>
        <td><strong>${y} 年 ${String(m).padStart(2, '0')} 月</strong> <span class="muted">(民國${y - 1911}年)</span></td>
        <td class="num">${fmtNum(s.totalVisits)}</td>
        <td class="num">${fmtNum(s.totalPeople)}</td>
        <td class="num">${fmtNum(s.extPeople)} 人 ／ ${fmtNum(s.extVisits)} 次</td>
        <td class="num">${fmtNum(s.resPeople)} 人 ／ ${fmtNum(s.resVisits)} 次</td>
        ${ownerCells}
        <td class="num"><strong>$${fmtNum(s.totalRev)}</strong></td>
        <td class="center" style="white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-xs" data-ov-view="${ym}">檢視</button>
          <button type="button" class="btn btn-primary btn-xs" data-ov-export="${ym}">📥 Excel</button>
        </td>
      </tr>`;
  }).join('');

  body.innerHTML = rowsHtml + `
    <tr class="total-row">
      <td>合計（${months.length} 個月）</td>
      <td class="num">${fmtNum(totVisits)}</td>
      <td class="num">${fmtNum(allPeople.size)} 人(不重複)</td>
      <td class="num">${fmtNum(allExtPeople.size)} 人 ／ ${fmtNum(totExtV)} 次</td>
      <td class="num">${fmtNum(allResPeople.size)} 人 ／ ${fmtNum(totResV)} 次</td>
      ${totByOwner.map((v) => `<td class="num">$${fmtNum(v)}</td>`).join('')}
      <td class="num">$${fmtNum(totRev)}</td>
      <td></td>
    </tr>`;
}

async function exportMonthlyExcel(mode, targetYm) {
  const ym = targetYm || state.msMonth;
  const exportPdf = mode === 'single' && $('#chk-ms-pdf') && $('#chk-ms-pdf').checked;
  const label = mode === 'single'
    ? `${ym} 單月月結統計表 (.xlsx${exportPdf ? ' + .pdf' : ''})`
    : '完整多月「每月使用次數〈收費統計表〉_含查詢」(.xlsx)';
  try {
    setLoading(true, `正在產出 ${label}...`);
    const res = await api('/api/export-monthly-report', 'POST', {
      mode,
      yearMonth: ym,
      exportPdf,
      openFolder: true,
    });
    showToast(`✅ 已匯出「${res.fileName}」至桌面【個案系統】\\匯出報表\\月結統計！`, 'success', 6000);
  } catch (err) {
    showToast(`匯出失敗：${err.message}`, 'error', 6500);
  } finally {
    setLoading(false);
  }
}

function printMonthlySettlement() {
  const ym = state.msMonth;
  const yr = Number(ym.slice(0, 4));
  const mo = Number(ym.slice(4, 6));
  const rocYr = yr - 1911;
  const s = computeMonthSummary(ym);

  const html = `
    <div class="ms-print-report">
      <h1>自立賦能健康館 — 每月使用次數收費統計表（民國 ${rocYr} 年 ${mo} 月）</h1>
      <div class="mp-sub">收費規則：第 1 次 $2,400 ｜ 第 2–12 次 $2,500／次 ｜ 第 13 次起 $2,200／次（依同一姓名跨月累計）</div>

      <div class="ms-print-summary">
        <div class="ms-print-box">
          <div class="mph">月結統計</div>
          <table>
            <tr><td>本月總使用次數</td><td class="r">${fmtNum(s.totalVisits)}</td></tr>
            <tr><td>單位總收入金額</td><td class="r">$${fmtNum(s.totalRev)}</td></tr>
            <tr><td>資料缺漏筆數</td><td class="r">${fmtNum(s.missingCount)}</td></tr>
          </table>
        </div>
        <div class="ms-print-box">
          <div class="mph">來源統計／月</div>
          <table>
            <tr><td>外部總使用人數</td><td class="r">${fmtNum(s.extPeople)}</td></tr>
            <tr><td>外部總使用人次</td><td class="r">${fmtNum(s.extVisits)}</td></tr>
            <tr><td>行愛住民總使用人數</td><td class="r">${fmtNum(s.resPeople)}</td></tr>
            <tr><td>行愛住民總使用人次</td><td class="r">${fmtNum(s.resVisits)}</td></tr>
          </table>
        </div>
        <div class="ms-print-box">
          <div class="mph">主責月結收入</div>
          <table>
            ${s.owners.map((o) => `<tr><td>${esc(o.owner)}</td><td class="r">$${fmtNum(o.rev)}</td></tr>`).join('')}
            <tr><td><strong>合計</strong></td><td class="r">$${fmtNum(s.totalRev)}</td></tr>
          </table>
        </div>
      </div>

      <div class="ms-print-tables">
        <table class="ms-print-tbl">
          <thead>
            <tr><th>年</th><th>月</th><th>日</th><th>時段</th><th>來源</th><th>姓名</th><th>累計</th><th>金額</th><th>備註</th><th>主責</th></tr>
          </thead>
          <tbody>
            ${s.recs.map((r) => `
              <tr>
                <td class="c">${r.year - 1911}</td>
                <td class="c">${r.month}</td>
                <td class="c">${r.day}</td>
                <td class="c">${esc(r.timeSlot)}</td>
                <td class="c">${esc(r.source)}</td>
                <td>${esc(r.name)}</td>
                <td class="r">${r.cumCount}</td>
                <td class="r">$${fmtNum(r.fee)}</td>
                <td>${esc(r.note || '')}</td>
                <td>${esc(r.owner || '')}</td>
              </tr>`).join('')}
          </tbody>
        </table>

        <table class="ms-print-tbl">
          <thead>
            <tr><th>姓名</th><th>月次數</th><th>個人每月自費金額</th></tr>
          </thead>
          <tbody>
            ${s.persons.map((p) => `
              <tr>
                <td>${esc(p.name)}</td>
                <td class="r">${fmtNum(p.cnt)}</td>
                <td class="r">$${fmtNum(p.rev)}</td>
              </tr>`).join('')}
            <tr>
              <td><strong>合計（${s.persons.length}人）</strong></td>
              <td class="r"><strong>${fmtNum(s.totalVisits)}</strong></td>
              <td class="r"><strong>$${fmtNum(s.totalRev)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>`;

  $('#print-container').innerHTML = html;
  window.print();
}

function getFilteredStatsRecords() {
  const yr = $('#stat-year').value;
  const mo = $('#stat-month').value;
  const src = $('#stat-source').value;
  const own = $('#stat-owner').value;
  return state.enriched.filter((r) => {
    if (yr && String(r.year) !== yr) return false;
    if (mo && String(r.month) !== mo) return false;
    if (src && r.source !== src) return false;
    if (own && r.owner !== own) return false;
    return true;
  });
}

function renderStats() {
  renderMonthlySettlement();
  renderWeeklyStats();
  renderMonthlyOverview();

  const recs = getFilteredStatsRecords();
  const totalVisits = recs.length;
  const totalPeople = new Set(recs.map((r) => r.name)).size;
  const totalRev = recs.reduce((s, r) => s + r.fee, 0);

  const ext = recs.filter((r) => r.source === '外部');
  const extPeople = new Set(ext.map((r) => r.name)).size;
  const extRev = ext.reduce((s, r) => s + r.fee, 0);

  const res = recs.filter((r) => r.source === '行愛住民');
  const resPeople = new Set(res.map((r) => r.name)).size;
  const resRev = res.reduce((s, r) => s + r.fee, 0);

  $('#stat-kpis').innerHTML = `
    <div class="kpi-box highlight">
      <div class="kpi-label">查詢總收入金額</div>
      <div class="kpi-val">$${fmtNum(totalRev)}</div>
      <div class="kpi-sub">平均單價 $${totalVisits ? fmtNum(Math.round(totalRev / totalVisits)) : 0}</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">總使用人次／人數</div>
      <div class="kpi-val">${fmtNum(totalVisits)} 人次</div>
      <div class="kpi-sub">共 ${fmtNum(totalPeople)} 位個案</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">外部個案</div>
      <div class="kpi-val">$${fmtNum(extRev)}</div>
      <div class="kpi-sub">${fmtNum(extPeople)} 人 ／ ${fmtNum(ext.length)} 人次</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">行愛住民</div>
      <div class="kpi-val">$${fmtNum(resRev)}</div>
      <div class="kpi-sub">${fmtNum(resPeople)} 人 ／ ${fmtNum(res.length)} 人次</div>
    </div>
  `;

  // Owner summary
  const ownerMap = new Map();
  (state.db.owners || []).forEach((o) => ownerMap.set(o, { owner: o, cnt: 0, rev: 0 }));
  recs.forEach((r) => {
    const k = r.owner || '未指派';
    if (!ownerMap.has(k)) ownerMap.set(k, { owner: k, cnt: 0, rev: 0 });
    const it = ownerMap.get(k);
    it.cnt += 1;
    it.rev += r.fee;
  });
  const ownerRows = Array.from(ownerMap.values()).filter((x) => x.cnt > 0 || (state.db.owners || []).includes(x.owner));
  $('#stat-owner-body').innerHTML = ownerRows.map((o) => `
    <tr>
      <td><strong>${esc(o.owner)}</strong></td>
      <td class="num">${fmtNum(o.cnt)}</td>
      <td class="num">$${fmtNum(o.rev)}</td>
      <td class="num">${o.cnt ? '$' + fmtNum(Math.round(o.rev / o.cnt)) : '—'}</td>
    </tr>`).join('') + `
    <tr class="total-row">
      <td>合計</td>
      <td class="num">${fmtNum(totalVisits)}</td>
      <td class="num">$${fmtNum(totalRev)}</td>
      <td class="num">${totalVisits ? '$' + fmtNum(Math.round(totalRev / totalVisits)) : '—'}</td>
    </tr>`;

  // Person summary
  const pMap = new Map();
  recs.forEach((r) => {
    if (!pMap.has(r.name)) {
      pMap.set(r.name, { name: r.name, source: r.source, owner: r.owner, cnt: 0, rev: 0 });
    }
    const p = pMap.get(r.name);
    p.cnt += 1;
    p.rev += r.fee;
  });

  const q = $('#stat-person-search').value.trim().toLowerCase();
  const persons = Array.from(pMap.values())
    .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.owner || '').toLowerCase().includes(q))
    .sort((a, b) => b.rev - a.rev || a.name.localeCompare(b.name, 'zh-Hant'));

  $('#stat-person-body').innerHTML = persons.length === 0
    ? '<tr><td colspan="6" class="center muted" style="padding:24px;">查無符合條件資料</td></tr>'
    : persons.map((p) => {
        const badgeCls = p.source === '行愛住民' ? 'badge-res' : 'badge-ext';
        const totCum = state.cumTotalByName.get(p.name) || 0;
        return `
          <tr>
            <td><span class="link-name" data-person="${esc(p.name)}">${esc(p.name)}</span></td>
            <td><span class="badge ${badgeCls}">${esc(p.source || '未分類')}</span></td>
            <td>${esc(p.owner || '—')}</td>
            <td class="num">${fmtNum(p.cnt)}</td>
            <td class="num">${fmtNum(totCum)}</td>
            <td class="num"><strong>$${fmtNum(p.rev)}</strong></td>
          </tr>`;
      }).join('');
}

function downloadStatsCsv() {
  const recs = getFilteredStatsRecords();
  const pMap = new Map();
  recs.forEach((r) => {
    if (!pMap.has(r.name)) pMap.set(r.name, { name: r.name, source: r.source, owner: r.owner, cnt: 0, rev: 0 });
    const p = pMap.get(r.name);
    p.cnt += 1; p.rev += r.fee;
  });
  const rows = [['姓名', '來源', '主責', '查詢期間次數', '歷史總累計次數', '應收總金額']];
  Array.from(pMap.values())
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
    .forEach((p) => rows.push([p.name, p.source, p.owner, p.cnt, state.cumTotalByName.get(p.name) || 0, p.rev]));

  const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const fname = `自立賦能健康館_收費彙總_${todayIso()}.csv`;
  return saveExportBlob(blob, '收費彙總CSV', fname);
}

// ==================== TAB 3: PERSONAL MONTHLY USAGE STATEMENTS (ALL FACILITY) ====================
function getBillingGroups(ym, srcFilter = null) {
  const sf = srcFilter !== null ? srcFilter : (state.billSourceFilter || 'all');
  const recs = state.enriched.filter((r) =>
    r.yearMonth === ym && (sf === 'all' || !sf || r.source === sf)
  );
  const order = [];
  const map = new Map();
  recs.forEach((r) => {
    if (!map.has(r.name)) {
      order.push(r.name);
      map.set(r.name, { name: r.name, source: r.source || '外部', bed: r.bed, owner: r.owner, records: [], total: 0 });
    }
    const g = map.get(r.name);
    g.records.push(r);
    g.total += r.fee;
  });
  const groups = order.map((nm) => map.get(nm));
  groups.sort((a, b) => {
    const aRes = a.source === '行愛住民' ? 0 : 1;
    const bRes = b.source === '行愛住民' ? 0 : 1;
    if (aRes !== bRes) return aRes - bRes;
    return order.indexOf(a.name) - order.indexOf(b.name);
  });
  return groups;
}

function buildBillSheetHtml(ym, group) {
  const yr = Number(ym.slice(0, 4));
  const mo = Number(ym.slice(4, 6));
  const rocYr = yr - 1911;
  const isRes = group.source === '行愛住民';
  const rowCount = Math.max(24, group.records.length);
  let bodyRows = '';
  for (let i = 0; i < rowCount; i++) {
    const r = group.records[i];
    if (r) {
      bodyRows += `
        <tr>
          <td>${i + 1}</td>
          <td>${r.month}月${r.day}日</td>
          <td>${esc(r.timeSlot)}</td>
          <td>${fmtNum(r.fee)}</td>
          <td>${esc(r.owner || '')}</td>
        </tr>`;
    } else {
      bodyRows += '<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>';
    }
  }

  const subTitleHtml = isRes
    ? '<div class="bill-title2">臺北市立行愛住宿長照機構（行愛住民）</div>'
    : '';
  const leftMeta = isRes
    ? `床號：${esc(group.bed || '　　　')}　　姓名：${esc(group.name)}`
    : `姓名：${esc(group.name)}`;

  return `
    <div class="bill-sheet">
      <div class="bill-title1">自立賦能健康館 個人每月使用明細</div>
      ${subTitleHtml}
      <div class="bill-meta">
        <span>${leftMeta}</span>
        <span>${rocYr}　年　${mo}　月</span>
      </div>
      <table class="bill-table">
        <thead>
          <tr>
            <th class="col-idx">次數</th>
            <th class="col-date">日期</th>
            <th class="col-time">時間</th>
            <th class="col-fee">費用</th>
            <th class="col-sign">簽名</th>
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
        <tfoot>
          <tr>
            <td colspan="3">金額</td>
            <td colspan="2">${fmtNum(group.total)}</td>
          </tr>
        </tfoot>
      </table>
      <div class="bill-sign-footer">
        <span>承辦人</span>
        <span>出納</span>
        <span>會計</span>
        <span>主任</span>
        <span>督導長</span>
      </div>
    </div>`;
}

function renderBilling() {
  const months = getAvailableMonths();
  if (!state.billMonth || !months.includes(state.billMonth)) {
    state.billMonth = months[0] || toYM(new Date().getFullYear(), new Date().getMonth() + 1);
  }
  const sf = state.billSourceFilter || 'all';
  $$('#bill-source-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.bsrc === sf));

  const sel = $('#bill-month-select');
  sel.innerHTML = months.map((ym) => {
    const y = Number(ym.slice(0, 4));
    const m = Number(ym.slice(4, 6));
    const g = getBillingGroups(ym, sf);
    const visits = g.reduce((s, x) => s + x.records.length, 0);
    return `<option value="${ym}" ${ym === state.billMonth ? 'selected' : ''}>${y} 年 ${m} 月（民國 ${y - 1911} 年）— ${g.length} 位 / ${visits} 次</option>`;
  }).join('');

  const allGroups = getBillingGroups(state.billMonth, sf);
  const q = ($('#bill-search-q')?.value || '').trim().toLowerCase();
  const groups = q
    ? allGroups.filter((g) => (`${g.name} ${g.owner || ''} ${g.bed || ''} ${g.source || ''}`).toLowerCase().includes(q))
    : allGroups;

  const totalVisits = groups.reduce((s, g) => s + g.records.length, 0);
  const totalAmt = groups.reduce((s, g) => s + g.total, 0);
  const scopeLbl = sf === '行愛住民' ? '行愛住民' : (sf === '外部' ? '外部學員' : '全館學員');
  $('#bill-summary-text').textContent = groups.length
    ? `${scopeLbl}共 ${groups.length} 位・${totalVisits} 人次・總金額 $${fmtNum(totalAmt)}`
    : `本月尚無符合的${scopeLbl}出席紀錄`;

  const hasData = groups.length > 0;
  $('#btn-print-one').disabled = !hasData;
  $('#btn-print-all').disabled = !hasData;
  $('#btn-export-billing').disabled = !allGroups.length;

  if (!hasData) {
    $('#bill-resident-list').innerHTML = `<div class="empty-hint">本月尚無符合的${scopeLbl}出席紀錄</div>`;
    $('#bill-preview-stage').innerHTML = '<div class="empty-hint" style="padding:80px 20px;">請切換月份或篩選條件，或先至「每日出席登錄」新增出席紀錄。</div>';
    return;
  }

  if (!groups.some((g) => g.name === state.billResident)) {
    state.billResident = groups[0].name;
  }

  $('#bill-resident-list').innerHTML = groups.map((g) => {
    const act = g.name === state.billResident ? 'active' : '';
    const isRes = g.source === '行愛住民';
    const srcHtml = isRes
      ? `<span class="badge badge-res" style="font-size:11px;">行愛</span> ${g.bed ? `床號 ${esc(g.bed)}` : '<span class="badge badge-warn">未填床號</span>'}`
      : '<span class="badge badge-ext" style="font-size:11px;">外部學員</span>';
    return `
      <div class="res-card ${act}" data-bill-res="${esc(g.name)}">
        <div class="res-card-top">
          <span class="res-card-name">${esc(g.name)}</span>
          <span class="res-card-amt">$${fmtNum(g.total)}</span>
        </div>
        <div class="res-card-sub">
          <span>${srcHtml}</span>
          <span>${g.records.length} 次・${esc(g.owner || '—')}</span>
        </div>
      </div>`;
  }).join('');

  const cur = groups.find((g) => g.name === state.billResident) || groups[0];
  $('#bill-preview-stage').innerHTML = buildBillSheetHtml(state.billMonth, cur);
}

function printBilling(allResidents) {
  const groups = getBillingGroups(state.billMonth);
  if (!groups.length) return;
  const targets = allResidents ? groups : [groups.find((g) => g.name === state.billResident) || groups[0]];
  $('#print-container').innerHTML = targets
    .map((g) => `<div class="print-page">${buildBillSheetHtml(state.billMonth, g)}</div>`)
    .join('');
  window.print();
}

