(() => {
  'use strict';

  const WK = ['日', '一', '二', '三', '四', '五', '六'];
  const TW_HOLIDAYS = {
    2026: [
      { date: '2026-01-01', name: '元旦' },
      { date: '2026-02-16', name: '除夕' },
      { date: '2026-02-17', name: '春節初一' },
      { date: '2026-02-18', name: '春節初二' },
      { date: '2026-02-19', name: '春節初三' },
      { date: '2026-02-20', name: '春節補假' },
      { date: '2026-02-27', name: '和平紀念日補假' },
      { date: '2026-04-03', name: '兒童節補假' },
      { date: '2026-04-06', name: '清明節補假' },
      { date: '2026-05-01', name: '勞動節' },
      { date: '2026-06-19', name: '端午節' },
      { date: '2026-09-25', name: '中秋節' },
      { date: '2026-09-28', name: '教師節' },
      { date: '2026-10-09', name: '雙十節補假' },
      { date: '2026-10-26', name: '光復節補假' },
      { date: '2026-12-25', name: '行憲紀念日' },
    ],
    2027: [
      { date: '2027-01-01', name: '元旦' },
      { date: '2027-02-04', name: '小年夜' },
      { date: '2027-02-05', name: '除夕' },
      { date: '2027-02-08', name: '春節初三' },
      { date: '2027-02-09', name: '春節補假' },
      { date: '2027-02-10', name: '春節補假' },
      { date: '2027-03-01', name: '和平紀念日補假' },
      { date: '2027-04-02', name: '兒童節補假' },
      { date: '2027-04-05', name: '清明節' },
      { date: '2027-04-30', name: '勞動節補假' },
      { date: '2027-06-09', name: '端午節' },
      { date: '2027-09-15', name: '中秋節' },
      { date: '2027-09-28', name: '教師節' },
      { date: '2027-10-11', name: '雙十節補假' },
      { date: '2027-10-25', name: '臺灣光復紀念日' },
      { date: '2027-12-24', name: '行憲紀念日補假' },
    ],
  };

  const state = {
    db: null,
    config: null,
    lineRunning: false,
    enriched: [],
    clientMap: new Map(),
    cumTotalByName: new Map(),
    rehabApprovedSet: new Set(),
    rehabClientMap: {},
    scheduleByName: new Map(), // name -> { active, usualDays[], usualSlots[] }
    activeTab: 'home',
    homeCasesCount: null,
    homeTugFolders: null,
    homeTugVideos: null,
    homeOcrPending: 0,
    pickerSource: 'all',
    rosterItems: [],       // [{ name, status: 'present'|'遲到'|'早退'|'調課'|'補課'|'absent', isDefault, alreadyLogged }]
    overrideSuspension: false,
    schedMgrWk: 1,
    schedMgrSlot: '0900-1200',
    schedMgrSelected: new Set(),
    attMonth: '',
    attRangeMode: 'month', // 'month' | 'week' | 'day'
    attSortOrder: 'desc',  // 'desc' | 'asc'
    attWeekIdx: -1,
    attDayIso: '',
    billMonth: '',
    billResident: '',
    statView: 'monthly',
    msMonth: '',
    wkMonth: '',
    wkCustomRanges: {},
    dirtyMonths: new Set(),
    // Notice & LINE state
    noticeMode: 'holiday',
    suspendRows: [
      { date: '2026-12-25', label: '行憲紀念日', slot: '整天停課' },
      { date: '2027-01-01', label: '元旦', slot: '整天停課' },
    ],
    lineSelectedIds: new Set(),
    lineSentMap: {},
    lineMode: 'notice', // 'notice' | 'christmas'
    christmasConfig: null,
    christmasRecaps: {},
    christmasGasFiles: { codeGs: '', indexHtml: '', guideTxt: '' },
    lineFocusId: null,
    lineInitedSelection: false,
  };

  // ==================== HELPERS ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('zh-TW');
  }

  function getDefaultBillingRule() {
    return {
      mode: 'tiered',
      tiers: [
        { from: 1, to: 1, fee: 2400, label: '第1次體驗／初評' },
        { from: 2, to: 12, fee: 2500, label: '第2–12次' },
        { from: 13, to: 9999, fee: 2200, label: '第13次起優惠' },
      ],
      flatFee: 2500,
      sourceFees: { '行愛住民': 2200, '外部': 2500 },
      rehabSubsidyEnabled: false,
      rehabSubsidyLimit: 12,
      rehabSubsidyFee: 0,
      rehabSubsidyStart: '2026-09-29',
      rehabSubsidyEnd: '2026-11-30',
    };
  }

  function getBillingRule() {
    const def = getDefaultBillingRule();
    const br = state.db && state.db.billingRule;
    if (!br) return def;
    return {
      ...def,
      ...br,
      tiers: Array.isArray(br.tiers) && br.tiers.length ? br.tiers : def.tiers,
      sourceFees: { ...def.sourceFees, ...(br.sourceFees || {}) },
    };
  }

  function feeForCount(cnt, cl = null, ruleOverride = null) {
    const rule = ruleOverride || getBillingRule();
    if (cl) {
      if (cl.feeMode === 'free') return 0;
      if (cl.feeMode === 'fixed' && cl.customFee !== undefined && cl.customFee !== null && String(cl.customFee) !== '') {
        return Math.max(0, Number(cl.customFee) || 0);
      }
    }
    if (rule.mode === 'flat') return Math.max(0, Number(rule.flatFee ?? 2500));
    if (rule.mode === 'by_source') {
      const src = cl ? cl.source : '';
      if (src && rule.sourceFees && rule.sourceFees[src] !== undefined) return Math.max(0, Number(rule.sourceFees[src]));
      return Math.max(0, Number(rule.flatFee ?? 2500));
    }
    for (const t of (rule.tiers || [])) {
      if (cnt >= Number(t.from) && cnt <= Number(t.to)) return Math.max(0, Number(t.fee));
    }
    if (cnt === 1) return 2400;
    if (cnt >= 13) return 2200;
    return 2500;
  }

  function renderBillingRuleBadges() {
    const el = $('#ms-rule-tags');
    if (!el) return;
    const rule = getBillingRule();
    let html = '';
    if (rule.mode === 'flat') {
      html = `<span class="badge badge-ext">統一單價：$${fmtNum(rule.flatFee)}／次</span>`;
    } else if (rule.mode === 'by_source') {
      html = `<span class="badge badge-res">行愛住民：$${fmtNum(rule.sourceFees['行愛住民'])}／次</span>` +
        `<span class="badge badge-ext">外部：$${fmtNum(rule.sourceFees['外部'])}／次</span>`;
    } else {
      const clsList = ['badge-note', 'badge-ext', 'badge-res'];
      html = (rule.tiers || []).map((t, idx) => {
        const range = Number(t.from) === Number(t.to) ? `第 ${t.from} 次` : (Number(t.to) >= 9999 ? `第 ${t.from} 次起` : `第 ${t.from}–${t.to} 次`);
        return `<span class="badge ${clsList[idx % clsList.length]}">${range}：$${fmtNum(t.fee)}</span>`;
      }).join('');
    }
    if (rule.rehabSubsidyEnabled) {
      html += `<span class="badge badge-purple">🏥 復健計畫補助(前${rule.rehabSubsidyLimit}次 $${fmtNum(rule.rehabSubsidyFee)})</span>`;
    }
    el.innerHTML = html;
  }

  function toYM(yr, mo) {
    return String(yr).padStart(4, '0') + String(mo).padStart(2, '0');
  }

  function parseDateInput(val) {
    if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return null;
    const [y, m, d] = val.split('-').map(Number);
    return { year: y, month: m, day: d, yearMonth: toYM(y, m) };
  }

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function showToast(msg, type = 'success', duration = 3600) {
    const el = $('#toast');
    el.textContent = msg;
    el.className = `toast ${type}`;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), duration);
  }

  function setLoading(show, text = '處理中，請稍候...') {
    $('#loading-text').textContent = text;
    $('#loading-overlay').classList.toggle('hidden', !show);
  }

  async function api(url, method = 'GET', body = null) {
    const opts = { method, headers: {} };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json; charset=utf-8';
      opts.body = JSON.stringify(body);
    }
    const resp = await fetch(url, opts);
    const data = await resp.json();
    if (!resp.ok || data.ok === false) {
      throw new Error(data.error || `請求失敗 (${resp.status})`);
    }
    return data;
  }

  // ==================== DATA ENGINE ====================
  function recompute() {
    const db = state.db;
    state.clientMap = new Map();
    (db.clients || []).forEach((c) => state.clientMap.set(c.name, c));

    // Chronological order matching Excel: yearMonth asc, day asc, timeSlot asc, seq asc
    const sorted = [...(db.records || [])].sort((a, b) => {
      if (a.yearMonth !== b.yearMonth) return a.yearMonth < b.yearMonth ? -1 : 1;
      if (a.day !== b.day) return a.day - b.day;
      if ((a.timeSlot || '') !== (b.timeSlot || '')) return (a.timeSlot || '') < (b.timeSlot || '') ? -1 : 1;
      return (a.seq || 0) - (b.seq || 0);
    });

    const cum = new Map();
    const rehabUsed = new Map();
    const rule = getBillingRule();
    state.enriched = sorted.map((r) => {
      const prev = cum.get(r.name) || 0;
      const cnt = prev + 1;
      cum.set(r.name, cnt);
      const cl = state.clientMap.get(r.name);
      const isoDate = `${String(r.year).padStart(4, '0')}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`;
      let fee = null;
      let feeTag = '';
      if (r.customFee !== undefined && r.customFee !== null && String(r.customFee).trim() !== '') {
        fee = Math.max(0, Number(r.customFee) || 0);
        feeTag = '單筆自訂';
      }
      if (fee === null && cl && cl.feeMode) {
        if (cl.feeMode === 'free') { fee = 0; feeTag = '公費／免費'; }
        else if (cl.feeMode === 'fixed' && cl.customFee !== undefined && cl.customFee !== null && String(cl.customFee) !== '') {
          fee = Math.max(0, Number(cl.customFee) || 0); feeTag = '個人特約';
        } else if (cl.feeMode === 'rehab_free') {
          const ru = (rehabUsed.get(r.name) || 0) + 1;
          rehabUsed.set(r.name, ru);
          if (Number(rule.rehabSubsidyLimit) <= 0 || ru <= Number(rule.rehabSubsidyLimit)) {
            fee = Math.max(0, Number(rule.rehabSubsidyFee || 0)); feeTag = '復健計畫補助';
          }
        }
      }
      if (fee === null && rule.rehabSubsidyEnabled && state.rehabApprovedSet.has(r.name)) {
        const inRange = (!rule.rehabSubsidyStart || isoDate >= rule.rehabSubsidyStart) && (!rule.rehabSubsidyEnd || isoDate <= rule.rehabSubsidyEnd);
        if (inRange) {
          const ru = (rehabUsed.get(r.name) || 0) + 1;
          rehabUsed.set(r.name, ru);
          if (Number(rule.rehabSubsidyLimit) <= 0 || ru <= Number(rule.rehabSubsidyLimit)) {
            fee = Math.max(0, Number(rule.rehabSubsidyFee || 0)); feeTag = '復健計畫補助';
          }
        }
      }
      if (fee === null) fee = feeForCount(cnt, cl, rule);
      return {
        ...r,
        source: cl ? cl.source : '',
        owner: cl ? cl.owner : '',
        bed: cl ? (cl.bed || '') : '',
        cumCount: cnt,
        fee,
        feeTag,
      };
    });
    state.cumTotalByName = cum;
    renderBillingRuleBadges();

    // Live-compute each client's weekly schedule from latest 3 distinct months of attendance
    const allYms = Array.from(new Set(state.enriched.map((r) => r.yearMonth))).sort();
    const recentYmSet = new Set(allYms.slice(-3));
    const recentMap = new Map();
    const allMap = new Map();
    state.enriched.forEach((r) => {
      const dt = new Date(r.year, r.month - 1, r.day);
      const wk = dt.getDay();
      const slot = String(r.timeSlot || '').startsWith('09') ? '上午' : '下午';
      if (!allMap.has(r.name)) allMap.set(r.name, { days: new Set(), slots: new Set() });
      allMap.get(r.name).days.add(wk);
      allMap.get(r.name).slots.add(slot);
      if (recentYmSet.has(r.yearMonth)) {
        if (!recentMap.has(r.name)) recentMap.set(r.name, { days: new Set(), slots: new Set() });
        recentMap.get(r.name).days.add(wk);
        recentMap.get(r.name).slots.add(slot);
      }
    });

    state.scheduleByName = new Map();
    (db.clients || []).forEach((c) => {
      const isAct = recentMap.has(c.name);
      const src = isAct ? recentMap.get(c.name) : allMap.get(c.name);
      state.scheduleByName.set(c.name, {
        active: isAct,
        usualDays: src ? Array.from(src.days).sort((a, b) => a - b) : [],
        usualSlots: src ? Array.from(src.slots).sort() : [],
      });
    });
  }

  function getAvailableMonths() {
    const set = new Set();
    state.enriched.forEach((r) => set.add(r.yearMonth));
    // Always include current entry date's month
    const d = parseDateInput($('#entry-date').value);
    if (d) set.add(d.yearMonth);
    return Array.from(set).sort().reverse();
  }

  function populateOwnerDropdowns() {
    const owners = state.db.owners || [];
    const targets = ['#picker-owner-filter', '#att-owner-filter', '#stat-owner', '#ms-detail-owner', '#wk-matrix-owner', '#cli-owner-filter', '#line-filter-owner'];
    targets.forEach((sel) => {
      const el = $(sel);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = '<option value="">全部主責</option>' +
        owners.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
      if (owners.includes(prev)) el.value = prev;
    });
    $('#owner-datalist').innerHTML = owners.map((o) => `<option value="${esc(o)}"></option>`).join('');
  }

  function populateStatFilters() {
    const years = Array.from(new Set(state.enriched.map((r) => r.year))).sort((a, b) => b - a);
    const yrEl = $('#stat-year');
    const prevYr = yrEl.value;
    yrEl.innerHTML = '<option value="">全部年份</option>' +
      years.map((y) => `<option value="${y}">${y} 年（民國 ${y - 1911} 年）</option>`).join('');
    if (prevYr && years.includes(Number(prevYr))) yrEl.value = prevYr;

    const ovYrEl = $('#ms-overview-year');
    if (ovYrEl) {
      const prevOv = ovYrEl.value;
      ovYrEl.innerHTML = '<option value="">全部年份</option>' +
        years.map((y) => `<option value="${y}">${y} 年（民國 ${y - 1911} 年）</option>`).join('');
      if (prevOv && years.includes(Number(prevOv))) ovYrEl.value = prevOv;
    }

    const moEl = $('#stat-month');
    if (moEl.options.length <= 1) {
      for (let m = 1; m <= 12; m++) {
        const opt = document.createElement('option');
        opt.value = String(m);
        opt.textContent = `${m} 月`;
        moEl.appendChild(opt);
      }
    }
  }

  // ==================== TAB 1: DAILY ATTENDANCE (DEFAULT SLOT ROSTER + SMART SUSPENSIONS) ====================
  function getSlotKeyForEntry() {
    const d = parseDateInput($('#entry-date').value);
    const rawSlot = $('#entry-slot-custom').value.trim();
    if (!d) return null;
    const wk = new Date(d.year, d.month - 1, d.day).getDay();
    const normSlot = rawSlot.startsWith('09') ? '0900-1200' : (rawSlot.startsWith('13') ? '1330-1630' : rawSlot);
    return { d, wk, wkStr: WK[wk], rawSlot, normSlot, key: `${wk}_${normSlot}` };
  }

  function getSuspensionStatusForEntry(isoDate, rawSlot) {
    const list = (state.db && state.db.suspensions) ? state.db.suspensions : [];
    const sameDay = list.filter((s) => s.date === isoDate);
    if (!sameDay.length) return { type: 'none', matches: [], otherDay: [] };

    const isAm = String(rawSlot || '').startsWith('09');
    const isPm = String(rawSlot || '').startsWith('13');
    const blocking = [];
    const other = [];
    sameDay.forEach((s) => {
      const sl = s.slot || '';
      if (sl === '整天停課' || sl === '課程異動') blocking.push(s);
      else if (sl.includes('上午') && isAm) blocking.push(s);
      else if (sl.includes('下午') && isPm) blocking.push(s);
      else other.push(s);
    });
    if (blocking.length) {
      const isResched = blocking.every((b) => b.slot === '課程異動' || b.rescheduleTo);
      return { type: isResched ? 'resched' : 'blocked', matches: blocking, otherDay: other };
    }
    return { type: 'partial_other', matches: [], otherDay: other };
  }

  function loadSlotRoster(resetOverride = false) {
    if (resetOverride) state.overrideSuspension = false;
    updateEntryDateLabel();
    const info = getSlotKeyForEntry();
    if (!info || !state.db) return;

    const templates = state.db.scheduleTemplates || {};
    const defaultNames = templates[info.key] || [];

    // Find who is already logged ANYWHERE on this exact date (prevent same-day duplicates across slots too)
    const alreadyMap = new Map();
    state.enriched.forEach((r) => {
      if (r.year === info.d.year && r.month === info.d.month && r.day === info.d.day) {
        if (!alreadyMap.has(r.name)) alreadyMap.set(r.name, r);
      }
    });

    const sus = getSuspensionStatusForEntry($('#entry-date').value, info.rawSlot);
    const isSuspendedNow = (sus.type === 'blocked' || sus.type === 'resched') && !state.overrideSuspension;

    // Smart LINE Leaves & Attendance Notes for this exact date / slot
    const ym = `${String(info.d.year).padStart(4, '0')}${String(info.d.month).padStart(2, '0')}`;
    const dayLeaves = (state.db.leaves || []).filter((lv) =>
      (lv.yearMonth === ym || (Number(lv.year) === info.d.year && Number(lv.month) === info.d.month))
      && Number(lv.day) === info.d.day
    );
    const leaveMap = new Map();
    dayLeaves.forEach((lv) => { if (lv.name) leaveMap.set(lv.name.trim(), lv); });

    const dayNotes = (state.db.lineAttendanceNotes || []).filter((nt) =>
      (nt.yearMonth === ym || (Number(nt.year) === info.d.year && Number(nt.month) === info.d.month))
      && Number(nt.day) === info.d.day
      && (!nt.timeSlot || nt.timeSlot === info.rawSlot)
    );
    const noteMap = new Map();
    dayNotes.forEach((nt) => { if (nt.name) noteMap.set(nt.name.trim(), nt); });

    const noteStatusMap = { late: '遲到', early_leave: '早退', reschedule: '調課', makeup: '補課' };
    const defaultSet = new Set(defaultNames);

    state.rosterItems = defaultNames.map((name) => {
      const ex = alreadyMap.get(name) || null;
      const logged = !!ex;
      const lv = leaveMap.get(name) || null;
      const nt = noteMap.get(name) || null;
      let stVal = (logged || isSuspendedNow) ? 'absent' : 'present';
      let lineTag = '';
      if (!logged && !isSuspendedNow) {
        if (lv) {
          stVal = '請假';
          lineTag = `${lv.source === 'LINE' ? '💬 LINE 請假' : '📋 已登記請假'}${lv.reason ? '：' + lv.reason : ''}`;
        } else if (nt) {
          stVal = noteStatusMap[nt.actionType] || 'present';
          lineTag = `💬 LINE ${stVal}${nt.note ? '：' + nt.note : ''}`;
        }
      }
      return {
        name,
        status: stVal,
        isDefault: true,
        alreadyLogged: logged,
        existingSlot: ex ? ex.timeSlot : '',
        existingNote: ex ? (ex.note || '') : '',
        lineTag,
      };
    });

    // Auto-add clients who requested makeup/reschedule/late via LINE into this slot even if not in default template
    dayNotes.forEach((nt) => {
      const nm = (nt.name || '').trim();
      if (!nm || defaultSet.has(nm)) return;
      const ex = alreadyMap.get(nm) || null;
      const logged = !!ex;
      const mapped = noteStatusMap[nt.actionType] || '補課';
      state.rosterItems.push({
        name: nm,
        status: (logged || isSuspendedNow) ? 'absent' : mapped,
        isDefault: false,
        alreadyLogged: logged,
        existingSlot: ex ? ex.timeSlot : '',
        existingNote: ex ? (ex.note || '') : '',
        lineTag: `💬 LINE 預約${mapped}${nt.note ? '：' + nt.note : ''}`,
      });
    });

    renderSuspensionBanner();
    renderLineAttendanceAlerts(info, dayLeaves, dayNotes);
    renderSlotRoster();
    renderClientChips();
  }

  function renderLineAttendanceAlerts(info, dayLeaves, dayNotes) {
    const box = $('#entry-line-alerts');
    if (!box) return;
    const total = (dayLeaves ? dayLeaves.length : 0) + (dayNotes ? dayNotes.length : 0);
    if (!total) {
      box.className = 'hidden';
      box.innerHTML = '';
      return;
    }
    const typeLbl = { late: '⏰ 遲到', early_leave: '🏃 早退', reschedule: '🔄 調課', makeup: '📌 補課' };
    const chips = [];
    (dayLeaves || []).forEach((lv) => {
      chips.push(`
        <span class="ls-alert-chip is-leave">
          <strong>${esc(lv.name)}</strong> 📋 請假${lv.reason ? `（${esc(lv.reason)}）` : ''}
          <button type="button" class="ls-chip-del" data-del-leave="${esc(lv.id)}" title="取消這筆請假紀錄">✕</button>
        </span>`);
    });
    (dayNotes || []).forEach((nt) => {
      chips.push(`
        <span class="ls-alert-chip is-note">
          <strong>${esc(nt.name)}</strong> ${typeLbl[nt.actionType] || '💬 提醒'}${nt.note ? `（${esc(nt.note)}）` : ''}
          <button type="button" class="ls-chip-del" data-del-linenote="${esc(nt.id)}" title="移除這筆 LINE 提醒">✕</button>
        </span>`);
    });

    box.className = 'ls-roster-alerts';
    box.innerHTML = `
      <div class="ls-ra-title">💬 LINE 智慧通報已自動帶入本日點名（共 ${total} 筆）：</div>
      <div class="ls-ra-chips">${chips.join('')}</div>`;

    box.onclick = async (e) => {
      const lvBtn = e.target.closest('[data-del-leave]');
      if (lvBtn) {
        try {
          const res = await api(`/api/leaves/${encodeURIComponent(lvBtn.dataset.delLeave)}`, 'DELETE');
          state.db = res.db;
          renderAll();
          showToast('已取消該筆請假紀錄');
        } catch (err) { showToast(`取消失敗：${err.message}`, 'error'); }
        return;
      }
      const ntBtn = e.target.closest('[data-del-linenote]');
      if (ntBtn) {
        try {
          const res = await api(`/api/line-attendance-notes/${encodeURIComponent(ntBtn.dataset.delLinenote)}`, 'DELETE');
          state.db = res.db;
          renderAll();
          showToast('已移除該筆 LINE 補課／異動提醒');
        } catch (err) { showToast(`移除失敗：${err.message}`, 'error'); }
      }
    };
  }

  function renderSuspensionBanner() {
    const info = getSlotKeyForEntry();
    const banner = $('#entry-suspension-banner');
    const workArea = $('#entry-work-area');
    if (!info || !state.db) {
      banner.className = 'hidden';
      workArea.classList.remove('hidden');
      return;
    }

    const iso = $('#entry-date').value;
    const sus = getSuspensionStatusForEntry(iso, info.rawSlot);
    if (sus.type === 'none') {
      banner.className = 'hidden';
      workArea.classList.remove('hidden');
      return;
    }

    if (sus.type === 'blocked' || sus.type === 'resched') {
      const cls = sus.type === 'resched' ? 'resched' : 'danger';
      const icon = sus.type === 'resched' ? '🔄 本時段課程異動通知' : '🚫 本時段停課通知';
      const detail = sus.matches.map((m) => {
        const lbl = m.label ? `【${m.label}】` : '';
        const rs = m.reason ? `（${m.reason}）` : '';
        const rt = m.rescheduleTo ? ` → 調整至 ${m.rescheduleTo}` : '';
        return `${info.d.month}/${info.d.day}（週${info.wkStr}）${lbl}${m.slot}${rt}${rs}`;
      }).join('；');

      banner.className = `sus-banner ${cls}`;
      banner.innerHTML = `
        <div>
          <div class="sus-title">${icon}：${esc(detail)}</div>
          <div class="sus-desc">${state.overrideSuspension ? '已暫時解除停課鎖定，您仍可登錄本場次臨時出席／補課。' : '已自動暫停預設名單勾選，避免誤登停課日；若本時段有特別補課或調課，可點右側按鈕解除。'}</div>
        </div>
        <div class="sus-actions">
          ${state.overrideSuspension
            ? '<button type="button" class="btn btn-outline btn-sm" id="btn-relock-sus">🔒 恢復停課狀態</button>'
            : '<button type="button" class="btn btn-outline btn-sm" id="btn-override-sus">⚠️ 仍要臨時登錄（補課／調課）</button>'}
          <button type="button" class="btn btn-ghost btn-sm" id="btn-jump-notice">查看停課公告 →</button>
        </div>`;

      workArea.classList.toggle('hidden', !state.overrideSuspension);
      const ovBtn = $('#btn-override-sus');
      if (ovBtn) ovBtn.addEventListener('click', () => { state.overrideSuspension = true; loadSlotRoster(false); });
      const rlBtn = $('#btn-relock-sus');
      if (rlBtn) rlBtn.addEventListener('click', () => { state.overrideSuspension = false; loadSlotRoster(false); });
      const jnBtn = $('#btn-jump-notice');
      if (jnBtn) jnBtn.addEventListener('click', () => {
        $$('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'notice'));
        $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-notice'));
      });
      return;
    }

    // partial_other: only the OTHER slot on the same day is suspended
    const otherTxt = sus.otherDay.map((m) => `${m.label ? m.label + ' ' : ''}${m.slot}`).join('、');
    banner.className = 'sus-banner info';
    banner.innerHTML = `
      <div>
        <div class="sus-title">ℹ️ 本日部分時段停課提醒：${esc(otherTxt)}</div>
        <div class="sus-desc">目前選擇的「${esc(info.rawSlot)}」正常開課，已自動載入本時段預設名單。</div>
      </div>`;
    workArea.classList.remove('hidden');
  }

  function updateEntryDateLabel() {
    const d = parseDateInput($('#entry-date').value);
    if (!d) {
      $('#entry-roc-label').textContent = '';
      return;
    }
    const wk = WK[new Date(d.year, d.month - 1, d.day).getDay()];
    $('#entry-roc-label').textContent = `民國 ${d.year - 1911} 年 ${d.month} 月 ${d.day} 日（週${wk}）`;
  }

  function renderSlotRoster() {
    const info = getSlotKeyForEntry();
    const slotLabel = info ? `週${info.wkStr} ${info.rawSlot}` : '本場次';
    const defCnt = state.rosterItems.filter((x) => x.isDefault).length;
    const addCnt = state.rosterItems.filter((x) => !x.isDefault).length;
    $('#roster-title').textContent = `📋 本場次預設名單（${slotLabel}）`;
    $('#roster-sub').textContent = defCnt > 0
      ? `預設 ${defCnt} 位${addCnt ? ` ＋ 臨時加人 ${addCnt} 位` : ''}；點擊右側按鈕即可靈活切換出席、遲到、早退、調課、補課或未到`
      : '此星期時段尚未設定預設名單，請從下方點選個案後按「💾 存為此場次預設名單」，或點上方「🗓️ 管理每週預設排班」設定';

    const listEl = $('#roster-list');
    if (state.rosterItems.length === 0) {
      listEl.innerHTML = '<div class="empty-hint" style="padding:18px;">目前本場次尚無名單，請從下方「臨時加人」點選出席個案。</div>';
    } else {
      const tempExtra = new Map();
      const pills = [
        { k: 'present', label: '✅ 出席' },
        { k: '遲到', label: '⏰ 遲到' },
        { k: '早退', label: '🏃 早退' },
        { k: '調課', label: '🔄 調課' },
        { k: '補課', label: '📌 補課' },
        { k: '請假', label: '📋 請假' },
        { k: 'absent', label: '❌ 未到' },
      ];

      listEl.innerHTML = state.rosterItems.map((item, idx) => {
        const cl = state.clientMap.get(item.name) || {};
        const isAbsent = item.status === 'absent';
        const isLeave = item.status === '請假';
        const isNonBill = isAbsent || isLeave;
        const base = state.cumTotalByName.get(item.name) || 0;
        let nextCnt = base;
        let fee = 0;
        if (!isNonBill) {
          const add = (tempExtra.get(item.name) || 0) + 1;
          tempExtra.set(item.name, add);
          nextCnt = base + add;
          fee = feeForCount(nextCnt);
        }
        const badgeCls = cl.source === '行愛住民' ? 'badge-res' : 'badge-ext';
        const rowCls = [
          'roster-row',
          isAbsent ? 'is-absent' : '',
          !item.isDefault ? 'is-addon' : '',
          item.alreadyLogged ? 'is-logged' : '',
        ].filter(Boolean).join(' ');

        const loggedLabel = item.alreadyLogged
          ? (item.existingSlot && info && item.existingSlot !== info.rawSlot
              ? `✔ 今日他時段已登（${item.existingSlot}）`
              : `✔ 今日已登錄${item.existingNote ? '（' + item.existingNote + '）' : ''}`)
          : '';
        const willUpdate = item.alreadyLogged && !isAbsent && !isLeave;
        const willSwitchToLeave = item.alreadyLogged && isLeave;

        return `
          <div class="${rowCls}" data-ridx="${idx}">
            <div class="roster-person">
              <span class="roster-name">${esc(item.name)}</span>
              <span class="badge ${badgeCls}">${esc(cl.source || '未分類')}</span>
              ${cl.bed ? `<span class="badge badge-note">床${esc(cl.bed)}</span>` : ''}
              ${!item.isDefault ? '<span class="badge badge-wait">臨時加入</span>' : ''}
              ${item.lineTag ? `<span class="badge ls-roster-tag">${esc(item.lineTag)}</span>` : ''}
              ${item.alreadyLogged && !willSwitchToLeave ? `<span class="badge badge-sent">${esc(loggedLabel)}</span>` : ''}
              ${willSwitchToLeave ? '<span class="badge badge-warn">🔄 將改為請假（送出後自動撤銷原出席）</span>' : ''}
              ${willUpdate ? '<span class="badge badge-wait">🔄 將更新今日紀錄（不會重複計次）</span>' : ''}
              <span class="roster-meta">主責：${esc(cl.owner || '—')}・${item.alreadyLogged && isAbsent ? `已登錄・不重複計次（累計 ${base} 次）` : (willSwitchToLeave ? `將撤銷原出席並改記請假（不計費）` : (isLeave ? `請假不計費（累計 ${base} 次）` : (isAbsent ? `累計 ${base} 次` : (willUpdate ? `更新原紀錄（累計維持 ${base} 次）` : `本次第 ${nextCnt} 次`))))}</span>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <div class="status-pills">
                ${pills.map((p) => {
                  const lbl = (item.alreadyLogged && p.k === 'absent') ? '✔ 維持已登' : p.label;
                  return `<button type="button" class="st-pill ${item.status === p.k ? 'active' : ''}" data-ridx="${idx}" data-st="${esc(p.k)}">${lbl}</button>`;
                }).join('')}
              </div>
              <span class="roster-fee">${isNonBill || willUpdate ? '—' : '$' + fmtNum(fee)}</span>
              ${!item.isDefault ? `<button type="button" class="btn btn-danger-ghost" data-rm-addon="${idx}" title="移除">✕</button>` : ''}
            </div>
          </div>`;
      }).join('');
    }

    // Update Submit Summary Bar
    const toSubmit = state.rosterItems.filter((x) => x.status !== 'absent' && x.status !== '請假');
    const toLeave = state.rosterItems.filter((x) => x.status === '請假');
    const absentCnt = state.rosterItems.filter((x) => x.status === 'absent').length;
    const tempSum = new Map();
    let totalAmt = 0;
    const statCnt = { present: 0, 遲到: 0, 早退: 0, 調課: 0, 補課: 0 };
    toSubmit.forEach((it) => {
      statCnt[it.status] = (statCnt[it.status] || 0) + 1;
      const base = state.cumTotalByName.get(it.name) || 0;
      const add = (tempSum.get(it.name) || 0) + 1;
      tempSum.set(it.name, add);
      totalAmt += feeForCount(base + add);
    });

    const breakdown = [];
    if (statCnt.present) breakdown.push(`正常出席 ${statCnt.present}`);
    if (statCnt.遲到) breakdown.push(`遲到 ${statCnt.遲到}`);
    if (statCnt.早退) breakdown.push(`早退 ${statCnt.早退}`);
    if (statCnt.調課) breakdown.push(`調課 ${statCnt.調課}`);
    if (statCnt.補課) breakdown.push(`補課 ${statCnt.補課}`);
    if (toLeave.length) breakdown.push(`請假 ${toLeave.length}（不計費）`);

    const totalAction = toSubmit.length + toLeave.length;
    $('#staged-summary-text').textContent = totalAction > 0
      ? `本次將登錄 ${toSubmit.length} 筆出席${toLeave.length ? ` ＋ ${toLeave.length} 筆請假` : ''}（${breakdown.join('、')}${absentCnt ? `；未到／略過 ${absentCnt} 位` : ''}）`
      : `目前無待登錄項目${absentCnt ? `（${absentCnt} 位為未到／已登錄）` : ''}`;
    $('#staged-total-amount').textContent = `$${fmtNum(totalAmt)}`;
    const subBtn = $('#btn-submit-batch');
    subBtn.disabled = totalAction === 0;
    subBtn.textContent = `✅ 確認登錄（共 ${totalAction} 筆）`;
  }

  function renderClientChips() {
    const q = $('#picker-search').value.trim().toLowerCase();
    const src = state.pickerSource;
    const own = $('#picker-owner-filter').value;
    const inRosterSet = new Set(state.rosterItems.map((s) => s.name));

    const list = (state.db.clients || []).filter((c) => {
      if (src !== 'all' && c.source !== src) return false;
      if (own && c.owner !== own) return false;
      if (q) {
        const hay = `${c.name} ${c.bed || ''} ${c.owner || ''} ${c.source || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (a.source !== b.source) return a.source === '行愛住民' ? -1 : 1;
      return (state.cumTotalByName.get(b.name) || 0) - (state.cumTotalByName.get(a.name) || 0);
    });

    const grid = $('#client-chip-grid');
    if (list.length === 0) {
      grid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1;">查無符合條件個案</div>';
      return;
    }

    const dEntry = parseDateInput($('#entry-date').value);
    const loggedTodayMap = new Map();
    if (dEntry) {
      state.enriched.forEach((r) => {
        if (r.year === dEntry.year && r.month === dEntry.month && r.day === dEntry.day && !loggedTodayMap.has(r.name)) {
          loggedTodayMap.set(r.name, r);
        }
      });
    }

    grid.innerHTML = list.map((c) => {
      const sel = inRosterSet.has(c.name) ? 'selected' : '';
      const exRec = loggedTodayMap.get(c.name);
      const cnt = state.cumTotalByName.get(c.name) || 0;
      const badgeCls = c.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      const badgeTxt = c.source === '行愛住民' ? (c.bed ? `床${c.bed}` : '行愛') : '外部';
      return `
        <button type="button" class="client-chip ${sel}" data-name="${esc(c.name)}" ${exRec ? 'style="opacity:0.65;border-style:dashed;"' : ''}>
          <div class="chip-top">
            <span class="chip-name">${esc(c.name)}</span>
            ${exRec ? '<span class="badge badge-sent">✔今日已登</span>' : `<span class="badge ${badgeCls}">${esc(badgeTxt)}</span>`}
          </div>
          <div class="chip-meta">
            <span>${esc(c.owner || '未設主責')}</span>
            <span>累計 ${cnt} 次</span>
          </div>
        </button>`;
    }).join('');
  }

  function renderMonthlySuspensionsBar() {
    const bar = $('#att-month-suspensions');
    if (!bar || !state.db || !state.attMonth) return;
    const yr = state.attMonth.slice(0, 4);
    const mo = state.attMonth.slice(4, 6);
    const prefix = `${yr}-${mo}-`;
    const list = (state.db.suspensions || []).filter((s) => String(s.date || '').startsWith(prefix));
    if (!list.length) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    bar.innerHTML = `<strong>📅 本月停課／異動日：</strong>` + list.map((s) => {
      const p = parseIsoWk(s.date);
      const dtTxt = p ? `${p.m}/${p.d}(${p.wkStr})` : s.date;
      return `<button type="button" class="sus-chip" data-jump-date="${esc(s.date)}" title="點擊切換到該日期查看">${esc(dtTxt)} ${esc(s.label || '')}｜${esc(s.slot)}</button>`;
    }).join('');
  }

  function renderSyncedSuspensionsList() {
    const list = (state.db && state.db.suspensions) ? state.db.suspensions : [];
    const cntEl = $('#synced-sus-count');
    const wrap = $('#synced-sus-list');
    if (!wrap) return;
    cntEl.textContent = `共 ${list.length} 筆`;
    if (!list.length) {
      wrap.innerHTML = '<span class="muted">目前尚無同步的停課日</span>';
      return;
    }
    wrap.innerHTML = list.map((s) => {
      const p = parseIsoWk(s.date);
      const dtTxt = p ? `${p.y}/${p.m}/${p.d}(${p.wkStr})` : s.date;
      return `<span class="synced-sus-item">${esc(dtTxt)} ${esc(s.label || '')}｜<strong>${esc(s.slot)}</strong><button type="button" class="synced-sus-del" data-del-sus="${esc(s.id)}" title="從出席行事曆移除">✕</button></span>`;
    }).join('');
  }

  async function syncNoticeSuspensionsToDb(silent = false) {
    const items = [];
    if (state.noticeMode === 'holiday') {
      const reason = $('#inp-reason').value.trim();
      state.suspendRows.forEach((r) => {
        if (r.date) items.push({ date: r.date, slot: r.slot, label: r.label || '', reason, rescheduleTo: '' });
      });
    } else {
      const orig = $('#inp-orig-date').value;
      const oSlot = $('#inp-orig-slot').value;
      const nd = parseIsoWk($('#inp-new-date').value);
      const nSlot = $('#inp-new-slot').value;
      const reason = $('#inp-resched-reason').value.trim();
      if (orig) {
        const slotTxt = oSlot === '上午' ? '上午停課' : (oSlot === '下午' ? '下午停課' : '整天停課');
        const rt = nd ? `${nd.m}/${nd.d}(${nd.wkStr}) ${nSlot}` : '';
        items.push({ date: orig, slot: slotTxt, label: '課程異動', reason, rescheduleTo: rt });
      }
    }
    if (!items.length) {
      if (!silent) showToast('沒有可同步的停課／異動日期', 'error');
      return;
    }
    try {
      const res = await api('/api/suspensions/sync', 'POST', { items });
      state.db = res.db;
      renderSyncedSuspensionsList();
      renderMonthlySuspensionsBar();
      renderSuspensionBanner();
      if (!silent) showToast(`🗓️ 已智慧同步 ${items.length} 筆停課／異動日到出席系統行事曆！`);
    } catch (err) {
      if (!silent) showToast(`同步停課日失敗：${err.message}`, 'error');
    }
  }

  // ==================== SCHEDULE TEMPLATE MANAGER MODAL ====================
  function openScheduleManager() {
    const info = getSlotKeyForEntry();
    state.schedMgrWk = (info && info.wk >= 1 && info.wk <= 6) ? info.wk : 1;
    state.schedMgrSlot = (info && info.normSlot === '1330-1630') ? '1330-1630' : '0900-1200';
    loadSchedMgrSelection();
    openModal('modal-schedule-mgr');
  }

  function loadSchedMgrSelection() {
    $$('#sched-wk-pills .pill').forEach((p) => p.classList.toggle('active', Number(p.dataset.wk) === state.schedMgrWk));
    $$('#sched-slot-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.slot === state.schedMgrSlot));
    const key = `${state.schedMgrWk}_${state.schedMgrSlot}`;
    const names = (state.db.scheduleTemplates && state.db.scheduleTemplates[key]) ? state.db.scheduleTemplates[key] : [];
    state.schedMgrSelected = new Set(names);
    renderSchedMgrGrid();
  }

  function renderSchedMgrGrid() {
    const q = $('#sched-mgr-search').value.trim().toLowerCase();
    const list = (state.db.clients || []).filter((c) => !q || `${c.name} ${c.owner || ''} ${c.bed || ''}`.toLowerCase().includes(q));
    list.sort((a, b) => {
      const sa = state.schedMgrSelected.has(a.name) ? 0 : 1;
      const sb = state.schedMgrSelected.has(b.name) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (state.cumTotalByName.get(b.name) || 0) - (state.cumTotalByName.get(a.name) || 0);
    });
    $('#sched-mgr-count').textContent = `週${WK[state.schedMgrWk]} ${state.schedMgrSlot}：已選 ${state.schedMgrSelected.size} 位`;
    $('#sched-mgr-grid').innerHTML = list.map((c) => {
      const chk = state.schedMgrSelected.has(c.name);
      return `
        <label class="sched-chk-card ${chk ? 'checked' : ''}">
          <input type="checkbox" class="sched-mgr-chk" value="${esc(c.name)}" ${chk ? 'checked' : ''} />
          <span>${esc(c.name)}</span>
          <span class="badge ${c.source === '行愛住民' ? 'badge-res' : 'badge-ext'}" style="margin-left:auto;">${c.source === '行愛住民' ? '行愛' : '外部'}</span>
        </label>`;
    }).join('');
  }

  function getWeeksOfMonth(year, month) {
    const lastDay = new Date(year, month, 0).getDate();
    const weeks = [];
    let d = 1;
    let wIdx = 1;
    while (d <= lastDay) {
      const dt = new Date(year, month - 1, d);
      const dow = dt.getDay(); // 0=Sun..6=Sat
      // Week runs Mon..Sun (or month start..Sun)
      const daysToSun = dow === 0 ? 0 : (7 - dow);
      const endDay = Math.min(lastDay, d + daysToSun);
      weeks.push({
        idx: wIdx - 1,
        startDay: d,
        endDay,
        label: `第 ${wIdx} 週（${month}/${d}～${month}/${endDay}）`,
      });
      d = endDay + 1;
      wIdx++;
    }
    return weeks;
  }

  function buildAttendanceXlsxBlob(sheets) {
    const enc = new TextEncoder();
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const xesc = (v) => String(v)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const colName = (n) => {
      let s = ''; n++;
      while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; }
      return s;
    };
    const crcTable = (() => {
      const t = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
      }
      return t;
    })();
    const crc32 = (u) => {
      let c = 0xFFFFFFFF;
      for (let i = 0; i < u.length; i++) c = crcTable[(c ^ u[i]) & 0xFF] ^ (c >>> 8);
      return (c ^ 0xFFFFFFFF) >>> 0;
    };
    const zipStore = (files) => {
      const parts = [], cen = [];
      let off = 0;
      const u16 = (n) => [n & 255, (n >>> 8) & 255];
      const u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
      for (const [name, data] of files) {
        const nm = enc.encode(name), crc = crc32(data);
        const head = [0x50, 0x4B, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0)];
        parts.push(new Uint8Array(head), nm, data);
        cen.push(new Uint8Array([0x50, 0x4B, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
        off += head.length + nm.length + data.length;
      }
      const clen = cen.reduce((a, b) => a + b.length, 0);
      const end = new Uint8Array([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(clen), ...u32(off), 0, 0]);
      return new Blob([...parts, ...cen, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    };

    const used = new Set();
    const names = sheets.map((sh, i) => {
      let n = String(sh.name).replace(/[\[\]:*?\/\\]/g, '－').slice(0, 31) || `工作表${i + 1}`;
      while (used.has(n)) n = `${n.slice(0, 28)}_${i + 1}`;
      used.add(n);
      return n;
    });

    const files = [
      ['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + names.map((n, i) => `<sheet name="${xesc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', X + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="12"/><color rgb="FF1F6F5C"/><name val="Microsoft JhengHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2F0EC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB5BFBB"/></left><right style="thin"><color rgb="FFB5BFBB"/></right><top style="thin"><color rgb="FFB5BFBB"/></top><bottom style="thin"><color rgb="FFB5BFBB"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
    ];
    sheets.forEach((sh, i) => {
      let x = X + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
      x += '<sheetViews><sheetView workbookViewId="0">' + (sh.freeze ? `<pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : '') + '</sheetView></sheetViews>';
      if (sh.cols?.length) x += '<cols>' + sh.cols.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>';
      x += '<sheetData>';
      sh.rows.forEach((row, r) => {
        let cells = '';
        row.forEach((cell, c) => {
          let v = cell, st = 0;
          if (cell && typeof cell === 'object') { v = cell.v; st = cell.s || 0; }
          if (v === null || v === undefined || v === '') {
            if (st > 0) cells += `<c r="${colName(c)}${r + 1}" s="${st}"/>`;
            return;
          }
          const ref = colName(c) + (r + 1);
          if (typeof v === 'number' && isFinite(v)) cells += `<c r="${ref}" s="${st}"><v>${v}</v></c>`;
          else cells += `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
        });
        const h = sh.rowHeights?.[r + 1];
        const rowAttrs = h ? `r="${r + 1}" ht="${h}" customHeight="1"` : `r="${r + 1}"`;
        x += `<row ${rowAttrs}>${cells}</row>`;
      });
      x += '</sheetData>';
      if (sh.merges?.length) {
        x += `<mergeCells count="${sh.merges.length}">` + sh.merges.map((m) => `<mergeCell ref="${xesc(m)}"/>`).join('') + '</mergeCells>';
      }
      x += '</worksheet>';
      files.push([`xl/worksheets/sheet${i + 1}.xml`, x]);
    });
    return zipStore(files.map(([n, t]) => [n, enc.encode(t)]));
  }

  function saveExportBlob(blob, category, fname, successMsg) {
    if (/^https?:$/.test(location.protocol)) {
      return fetch(`/api/save-export?category=${encodeURIComponent(category)}&fileName=${encodeURIComponent(fname)}&openFolder=1`, {
        method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: blob,
      }).then((r) => r.json()).then((j) => {
        if (!j.ok) throw new Error(j.error || '匯出失敗');
        showToast(successMsg || `✅ 已匯出「${fname}」至桌面【個案系統】\\匯出報表\\${category}！`, 'success', 5500);
        return j;
      }).catch((err) => {
        showToast(`匯出失敗：${err.message}`, 'error', 5000);
        return null;
      });
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    a.click();
    URL.revokeObjectURL(a.href);
    return Promise.resolve({ ok: true, fileName: fname });
  }

  function getAttendanceMonthViewData() {
    const months = getAvailableMonths();
    if (!state.attMonth || !months.includes(state.attMonth)) {
      state.attMonth = months[0] || toYM(new Date().getFullYear(), new Date().getMonth() + 1);
    }

    const curY = Number(state.attMonth.slice(0, 4));
    const curM = Number(state.attMonth.slice(4, 6));
    const rMode = state.attRangeMode || 'month';
    const allMonth = state.enriched.filter((r) => r.yearMonth === state.attMonth);
    let scopeRecs = allMonth;
    let scopeLabel = `${curY}年${curM}月（整月）`;
    let weeks = [];

    if (rMode === 'week') {
      weeks = getWeeksOfMonth(curY, curM);
      if (state.attWeekIdx < 0 || state.attWeekIdx >= weeks.length) {
        const latestDay = allMonth.reduce((mx, r) => Math.max(mx, r.day), 0);
        const foundW = latestDay > 0 ? weeks.findIndex((w) => latestDay >= w.startDay && latestDay <= w.endDay) : weeks.length - 1;
        state.attWeekIdx = foundW >= 0 ? foundW : 0;
      }
      const curW = weeks[state.attWeekIdx] || weeks[0];
      if (curW) {
        scopeRecs = allMonth.filter((r) => r.day >= curW.startDay && r.day <= curW.endDay);
        scopeLabel = curW.label;
      }
    } else if (rMode === 'day') {
      if (!state.attDayIso) {
        const latestRec = allMonth.slice().sort((a, b) => b.day - a.day)[0];
        if (latestRec) {
          state.attDayIso = `${latestRec.year}-${String(latestRec.month).padStart(2, '0')}-${String(latestRec.day).padStart(2, '0')}`;
        } else {
          state.attDayIso = new Date().toISOString().slice(0, 10);
        }
      }
      const dp = parseDateInput(state.attDayIso);
      if (dp) {
        scopeRecs = state.enriched.filter((r) => r.year === dp.year && r.month === dp.month && r.day === dp.day);
        const wk = WK[new Date(dp.year, dp.month - 1, dp.day).getDay()];
        scopeLabel = `${dp.month}/${dp.day}（週${wk}）`;
      }
    }

    const q = $('#att-search').value.trim().toLowerCase();
    const fSrc = $('#att-source-filter').value;
    const fOwn = $('#att-owner-filter').value;

    const slotRank = (ts) => {
      const s = String(ts || '').trim();
      if (s.startsWith('09') || s.includes('上午')) return 1;
      if (s.startsWith('13') || s.startsWith('14') || s.includes('下午')) return 2;
      const m = s.match(/(\d{2})/);
      return m ? (Number(m[1]) < 12 ? 1.5 : 2.5) : 3;
    };
    const slotClass = (ts) => {
      const s = String(ts || '').trim();
      if (s.startsWith('09') || s.includes('上午')) return 'slot-am';
      if (s.startsWith('13') || s.startsWith('14') || s.includes('下午')) return 'slot-pm';
      return 'slot-other';
    };
    const slotIcon = (ts) => {
      const cls = slotClass(ts);
      return cls === 'slot-am' ? '☀️' : (cls === 'slot-pm' ? '🌤️' : '🕒');
    };
    const dir = state.attSortOrder === 'asc' ? 1 : -1;

    const filtered = scopeRecs.filter((r) => {
      if (fSrc && r.source !== fSrc) return false;
      if (fOwn && r.owner !== fOwn) return false;
      if (q && !`${r.name} ${r.note} ${r.owner} ${r.day}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      const dCmp = ((a.year - b.year) || (a.month - b.month) || (a.day - b.day)) * dir;
      if (dCmp !== 0) return dCmp;
      const sCmp = slotRank(a.timeSlot) - slotRank(b.timeSlot);
      if (sCmp !== 0) return sCmp;
      return (a.seq || 0) - (b.seq || 0);
    });

    const totalAmt = filtered.reduce((s, r) => s + r.fee, 0);
    const uniqAll = new Set(filtered.map((r) => r.name)).size;
    const resRecs = filtered.filter((r) => r.source === '行愛住民');
    const resPeople = new Set(resRecs.map((r) => r.name)).size;
    const resAmt = resRecs.reduce((s, r) => s + r.fee, 0);
    const distinctDayKeys = [];
    const dayColorIdxMap = new Map();
    filtered.forEach((r) => {
      const dk = `${r.year}-${r.month}-${r.day}`;
      if (!dayColorIdxMap.has(dk)) {
        dayColorIdxMap.set(dk, distinctDayKeys.length % 4);
        distinctDayKeys.push(dk);
      }
    });

    return {
      months, curY, curM, rMode, weeks, scopeLabel, q, fSrc, fOwn,
      filtered, totalAmt, uniqAll, resRecs, resPeople, resAmt,
      distinctDayKeys, dayColorIdxMap, slotClass, slotIcon,
    };
  }

  function exportAttendanceDetailExcel() {
    const view = getAttendanceMonthViewData();
    const { curY, curM, rMode, scopeLabel, q, fSrc, fOwn, filtered, totalAmt, uniqAll, resPeople, resRecs, resAmt, distinctDayKeys } = view;
    if (!filtered.length) {
      showToast('目前查詢條件下沒有可匯出的出席紀錄。', 'warning', 4000);
      return;
    }

    const filterParts = [];
    if (fSrc) filterParts.push(`來源：${fSrc}`);
    if (fOwn) filterParts.push(`主責：${fOwn}`);
    if (q) filterParts.push(`關鍵字：${$('#att-search').value.trim()}`);
    const filterText = filterParts.length ? `｜篩選：${filterParts.join('、')}` : '';

    const summaryText = `查詢天數：${distinctDayKeys.length} 天｜總人次：${filtered.length}｜總人數：${uniqAll}｜總收入：$${fmtNum(totalAmt)}｜行愛住民：${resPeople} 位 / ${resRecs.length} 人次 / $${fmtNum(resAmt)}${filterText}`;
    const rows = [
      [{ v: `自立賦能健康館 — 出席明細表（${scopeLabel}）`, s: 2 }],
      [{ v: summaryText, s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }, { v: '', s: 4 }],
      [],
      [
        { v: '日期', s: 1 },
        { v: '星期', s: 1 },
        { v: '時段', s: 1 },
        { v: '來源', s: 1 },
        { v: '姓名', s: 1 },
        { v: '跨月累計次數', s: 3 },
        { v: '單次自費金額', s: 3 },
        { v: '備註', s: 1 },
        { v: '主責', s: 1 },
      ],
    ];

    filtered.forEach((r) => {
      const wk = WK[new Date(r.year, r.month - 1, r.day).getDay()];
      const dtStr = `${r.year}/${String(r.month).padStart(2, '0')}/${String(r.day).padStart(2, '0')}`;
      rows.push([
        dtStr,
        `週${wk}`,
        r.timeSlot || '',
        r.source || '未分類',
        r.name || '',
        Number(r.cumCount) || 0,
        Number(r.fee) || 0,
        r.note || '',
        r.owner || '',
      ]);
    });

    rows.push([
      { v: '合計', s: 1 },
      { v: '', s: 1 },
      { v: '', s: 1 },
      { v: '', s: 1 },
      { v: `${uniqAll} 人 / ${filtered.length} 人次`, s: 1 },
      { v: '', s: 3 },
      { v: totalAmt, s: 3 },
      { v: '', s: 1 },
      { v: '', s: 1 },
    ]);

    const blob = buildAttendanceXlsxBlob([{
      name: '出席明細',
      cols: [14, 8, 14, 12, 14, 14, 14, 24, 12],
      freeze: 4,
      merges: ['A2:I2'],
      rowHeights: { 2: 24 },
      rows,
    }]);

    let tag = `${curY}${String(curM).padStart(2, '0')}_整月`;
    if (rMode === 'week') tag = `${curY}${String(curM).padStart(2, '0')}_${scopeLabel.replace(/[\\/:*?"<>|\s]/g, '')}`;
    else if (rMode === 'day' && state.attDayIso) tag = state.attDayIso.replace(/-/g, '');
    if (fSrc) tag += `_${fSrc}`;
    if (fOwn) tag += `_${fOwn}`;
    const fname = `自立賦能健康館_出席明細_${tag}.xlsx`;
    saveExportBlob(blob, '出席明細查詢', fname);
  }

  function renderAttendanceMonth() {
    const view = getAttendanceMonthViewData();
    const {
      months, curY, curM, rMode, weeks, scopeLabel,
      filtered, totalAmt, uniqAll, resRecs, resPeople, resAmt,
      distinctDayKeys, dayColorIdxMap, slotClass, slotIcon,
    } = view;

    const sel = $('#att-month-select');
    sel.innerHTML = months.map((ym) => {
      const y = Number(ym.slice(0, 4));
      const m = Number(ym.slice(4, 6));
      return `<option value="${ym}" ${ym === state.attMonth ? 'selected' : ''}>${y} 年 ${m} 月（${ym}）</option>`;
    }).join('');

    $('#att-month-roc').textContent = `民國 ${curY - 1911} 年 ${curM} 月`;
    renderMonthlySuspensionsBar();

    // Update range mode visibility & controls
    $$('#att-range-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.range === rMode));
    $('#att-month-nav-wrap')?.classList.toggle('hidden', rMode === 'day');
    $('#att-week-wrap')?.classList.toggle('hidden', rMode !== 'week');
    $('#att-day-wrap')?.classList.toggle('hidden', rMode !== 'day');
    const sortSel = $('#att-sort-order');
    if (sortSel) {
      sortSel.classList.toggle('hidden', rMode === 'day');
      if (sortSel.value !== state.attSortOrder) sortSel.value = state.attSortOrder;
    }
    if (rMode === 'week') {
      const wSel = $('#att-week-select');
      if (wSel) {
        wSel.innerHTML = weeks.map((w) => `<option value="${w.idx}" ${w.idx === state.attWeekIdx ? 'selected' : ''}>${w.label}</option>`).join('');
      }
    } else if (rMode === 'day') {
      const dInp = $('#att-day-input');
      if (dInp && dInp.value !== state.attDayIso) dInp.value = state.attDayIso;
    }

    const multiDay = distinctDayKeys.length >= 2;

    $('#att-month-kpis').innerHTML = `
      <span>查詢範圍<strong>${esc(scopeLabel)}（${distinctDayKeys.length} 天）</strong></span>
      <span>總人次<strong>${fmtNum(filtered.length)}</strong></span>
      <span>總人數<strong>${fmtNum(uniqAll)}</strong></span>
      <span>總收入<strong>$${fmtNum(totalAmt)}</strong></span>
      <span>行愛住民<strong>${resPeople} 位 / ${resRecs.length} 人次 / $${fmtNum(resAmt)}</strong></span>
    `;

    const tbody = $('#att-table-body');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="center muted" style="padding:28px;">${esc(scopeLabel)} 尚無符合條件之出席紀錄</td></tr>`;
      return;
    }

    let prevDk = '';
    let prevSlotCls = '';
    tbody.innerHTML = filtered.map((r) => {
      const badgeCls = r.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      const dk = `${r.year}-${r.month}-${r.day}`;
      const wk = WK[new Date(r.year, r.month - 1, r.day).getDay()];
      const sCls = slotClass(r.timeSlot);
      const isNewDay = prevDk && prevDk !== dk;
      const isSlotSwitch = prevDk === dk && prevSlotCls && prevSlotCls !== sCls;
      prevDk = dk;
      prevSlotCls = sCls;
      const trClasses = [];
      if (multiDay) {
        trClasses.push(`att-day-g${dayColorIdxMap.get(dk)}`);
        if (isNewDay) trClasses.push('att-day-start');
        else if (isSlotSwitch) trClasses.push('att-slot-switch');
      } else {
        trClasses.push(`att-${sCls}`);
        if (isSlotSwitch) trClasses.push('att-slot-switch');
      }
      return `
        <tr class="${trClasses.join(' ')}">
          <td><strong>${r.month}/${r.day}</strong> <span class="muted" style="font-size:12px;">(${wk})</span></td>
          <td><span class="slot-pill ${sCls}">${slotIcon(r.timeSlot)} ${esc(r.timeSlot)}</span></td>
          <td><span class="badge ${badgeCls}">${esc(r.source || '未分類')}</span></td>
          <td><span class="link-name" data-person="${esc(r.name)}">${esc(r.name)}</span></td>
          <td class="num">第 ${r.cumCount} 次</td>
          <td class="num"><strong>$${fmtNum(r.fee)}</strong></td>
          <td>${r.note ? `<span class="badge badge-note">${esc(r.note)}</span>` : ''}</td>
          <td>${esc(r.owner || '—')}</td>
          <td class="center">
            <button class="btn btn-ghost btn-xs" data-edit-rec="${esc(r.id)}">編輯</button>
            <button class="btn btn-danger-ghost" data-del-rec="${esc(r.id)}">刪除</button>
          </td>
        </tr>`;
    }).join('');
  }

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

    // Owner settlement (preserve canonical order: 主責人員 A/B/C + any extras)
    const ownerOrder = ['主責人員 A', '主責人員 B', '主責人員 C'];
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

    const ownerCols = (state.db.owners && state.db.owners.length) ? [...state.db.owners] : ['主責人員 A', '主責人員 B', '主責人員 C'];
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
    saveExportBlob(blob, '收費彙總CSV', fname);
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

  // ==================== TAB 4 & 5: NOTICE & LINE ====================
  function parseIsoWk(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split('-').map(Number);
    const wk = new Date(y, m - 1, d).getDay();
    return { y, m, d, wk, wkStr: WK[wk] };
  }

  function formatSuspendLine(row) {
    const p = parseIsoWk(row.date);
    if (!p) return '';
    const mm = String(p.m).padStart(2, '0');
    const dd = String(p.d).padStart(2, '0');
    const lbl = (row.label || '').trim();
    return `${mm}/${dd}（${p.wkStr}）${lbl ? ' ' + lbl : ''}｜${row.slot}`;
  }

  function nowTimeStr() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function buildNoticeData() {
    const title = $('#inp-title').value.trim() || '自立賦能健康館｜停課公告';
    const greeting = $('#inp-greeting').value.trim();
    const wish = $('#inp-wish').value.trim();
    const signature = $('#inp-signature').value.trim();
    const titleLines = title.includes('\n') ? title.split('\n') : [title];
    const bodyLines = [];
    const dateLines = [];
    if (greeting) bodyLines.push(greeting);

    if (state.noticeMode === 'holiday') {
      const reason = $('#inp-reason').value.trim();
      if (reason) bodyLines.push(reason);
      bodyLines.push('本館以下日期將暫停課程：');
      state.suspendRows.forEach((r) => {
        const line = formatSuspendLine(r);
        if (line) { bodyLines.push(line); dateLines.push(line); }
      });
      if ($('#chk-no-makeup').checked) {
        const nm = $('#inp-no-makeup').value.trim();
        if (nm) bodyLines.push(nm);
      }
    } else {
      const reason = $('#inp-resched-reason').value.trim();
      if (reason) bodyLines.push(reason);
      const o = parseIsoWk($('#inp-orig-date').value);
      const n = parseIsoWk($('#inp-new-date').value);
      const oSlot = $('#inp-orig-slot').value;
      const nSlot = $('#inp-new-slot').value;
      if (o) { const l1 = `原訂 ${o.m}/${o.d}（星期${o.wkStr}）${oSlot}課程`; bodyLines.push(l1); dateLines.push(l1); }
      if (n) { const l2 = `調整至 ${n.m}/${n.d}（星期${n.wkStr}）${nSlot} 舉行。`; bodyLines.push(l2); dateLines.push(l2); }
      const note = $('#inp-resched-note').value.trim();
      if (note) bodyLines.push(note);
    }
    if (wish) bodyLines.push(wish);
    if (signature) bodyLines.push(signature);
    return { titleLines, bodyLines, dateLines };
  }

  function renderNoticePreview() {
    const { titleLines, bodyLines, dateLines } = buildNoticeData();
    const style = $('#sel-poster-style').value;
    const el = $('#poster-preview');
    el.className = `poster-sheet ${style}`;
    const dateSet = new Set(dateLines);
    const titleHtml = `<div class="p-title">${titleLines.map(esc).join('<br/>')}</div>`;
    const fmtLineHtml = (line) => esc(line).replace(/｜(上午|下午)停課/g, '｜<span class="hl-slot">$1</span>停課');

    let bodyHtml = '';
    if (style === 'framed' && dateLines.length > 0) {
      let inDates = false;
      bodyLines.forEach((line, idx) => {
        const isLast = idx === bodyLines.length - 1;
        if (dateSet.has(line)) {
          if (!inDates) { bodyHtml += '<div class="p-dates-wrap">'; inDates = true; }
          bodyHtml += `<div class="p-date-line">${fmtLineHtml(line)}</div>`;
        } else {
          if (inDates) { bodyHtml += '</div>'; inDates = false; }
          bodyHtml += `<div class="${isLast ? 'p-sign' : 'p-line'}">${fmtLineHtml(line)}</div>`;
        }
      });
      if (inDates) bodyHtml += '</div>';
    } else {
      bodyHtml = bodyLines.map((line, idx) => {
        const cls = idx === bodyLines.length - 1 ? 'p-sign' : (dateSet.has(line) ? 'p-date-line' : 'p-line');
        return `<div class="${cls}">${fmtLineHtml(line)}</div>`;
      }).join('');
    }
    el.innerHTML = titleHtml + bodyHtml;
  }

  function renderHolidayChips() {
    const yr = Number($('#holiday-year-sel').value);
    const list = TW_HOLIDAYS[yr] || [];
    $('#holiday-chips').innerHTML = list.map((h) => {
      const p = parseIsoWk(h.date);
      return `<button type="button" class="hchip" data-hdate="${h.date}" data-hname="${esc(h.name)}">＋ ${p.m}/${p.d}(${p.wkStr}) ${esc(h.name)}</button>`;
    }).join('');
  }

  function sortSuspendRows(dir = 'asc') {
    const slotOrd = (s) => (s === '上午停課' ? 0 : (s === '下午停課' ? 1 : 2));
    state.suspendRows.sort((a, b) => {
      const da = a.date || '9999-99-99';
      const db = b.date || '9999-99-99';
      if (da !== db) return dir === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
      return slotOrd(a.slot) - slotOrd(b.slot);
    });
  }

  function renderSuspendRows() {
    const wrap = $('#suspend-rows');
    if (state.suspendRows.length === 0) {
      wrap.innerHTML = '<div class="empty-hint" style="padding:12px;">尚未新增停課日期，請點上方國定假日或「＋ 新增停課日期」</div>';
      renderNoticePreview();
      return;
    }
    const lastIdx = state.suspendRows.length - 1;
    wrap.innerHTML = state.suspendRows.map((r, i) => `
      <div class="srow" data-ridx="${i}">
        <input type="date" class="sr-date" value="${esc(r.date)}" />
        <input type="text" class="sr-label" value="${esc(r.label)}" placeholder="節日名稱（可留空）" />
        <select class="sr-slot">
          <option value="整天停課" ${r.slot === '整天停課' ? 'selected' : ''}>整天停課</option>
          <option value="上午停課" ${r.slot === '上午停課' ? 'selected' : ''}>上午停課</option>
          <option value="下午停課" ${r.slot === '下午停課' ? 'selected' : ''}>下午停課</option>
        </select>
        <div class="sr-order-btns">
          <button type="button" class="btn btn-ghost btn-xs sr-up" title="往上移" ${i === 0 ? 'disabled' : ''}>▲</button>
          <button type="button" class="btn btn-ghost btn-xs sr-down" title="往下移" ${i === lastIdx ? 'disabled' : ''}>▼</button>
          <button type="button" class="btn btn-danger-ghost sr-del" title="刪除">✕</button>
        </div>
      </div>`).join('');
    renderNoticePreview();
    autoSaveNoticeDraftLocal();
  }

  const NOTICE_AUTOSAVE_KEY = 'wisecare_notice_autosave_v1';

  function captureNoticeFormState() {
    const mode = state.noticeMode || 'holiday';
    let summary = '';
    if (mode === 'holiday') {
      summary = state.suspendRows.filter((r) => r.date).map((r) => {
        const p = parseIsoWk(r.date);
        return p ? `${p.m}/${p.d}${r.label ? '(' + r.label + ')' : ''}` : r.date;
      }).join('、') || '尚未填日期';
    } else {
      const o = $('#inp-orig-date').value;
      const n = $('#inp-new-date').value;
      summary = `${o || '?'} ${$('#inp-orig-slot').value} → ${n || '?'} ${$('#inp-new-slot').value}`;
    }
    return {
      mode,
      suspendRows: state.suspendRows.map((r) => ({ date: r.date || '', label: r.label || '', slot: r.slot || '整天停課' })),
      reason: $('#inp-reason')?.value || '',
      noMakeupChecked: $('#chk-no-makeup')?.checked !== false,
      noMakeupText: $('#inp-no-makeup')?.value || '',
      reschedReason: $('#inp-resched-reason')?.value || '',
      origDate: $('#inp-orig-date')?.value || '',
      origSlot: $('#inp-orig-slot')?.value || '上午',
      newDate: $('#inp-new-date')?.value || '',
      newSlot: $('#inp-new-slot')?.value || '上午',
      reschedNote: $('#inp-resched-note')?.value || '',
      title: $('#inp-title')?.value || '',
      greeting: $('#inp-greeting')?.value || '',
      wish: $('#inp-wish')?.value || '',
      signature: $('#inp-signature')?.value || '',
      posterStyle: $('#sel-poster-style')?.value || 'classic',
      docxName: $('#inp-docx-name')?.value || '',
      summary,
    };
  }

  function applyNoticeFormState(d) {
    if (!d) return;
    const mode = d.mode === 'reschedule' ? 'reschedule' : 'holiday';
    state.noticeMode = mode;
    $$('#mode-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.mode === mode));
    $('#sec-holiday-mode')?.classList.toggle('hidden', mode !== 'holiday');
    $('#sec-reschedule-mode')?.classList.toggle('hidden', mode !== 'reschedule');
    if (Array.isArray(d.suspendRows)) {
      state.suspendRows = d.suspendRows.map((r) => ({ date: r.date || '', label: r.label || '', slot: r.slot || '整天停課' }));
    }
    if ($('#inp-reason') && d.reason != null) $('#inp-reason').value = d.reason;
    if ($('#chk-no-makeup') && d.noMakeupChecked != null) $('#chk-no-makeup').checked = !!d.noMakeupChecked;
    if ($('#inp-no-makeup') && d.noMakeupText != null) $('#inp-no-makeup').value = d.noMakeupText;
    if ($('#inp-resched-reason') && d.reschedReason != null) $('#inp-resched-reason').value = d.reschedReason;
    if ($('#inp-orig-date') && d.origDate != null) $('#inp-orig-date').value = d.origDate;
    if ($('#inp-orig-slot') && d.origSlot != null) $('#inp-orig-slot').value = d.origSlot;
    if ($('#inp-new-date') && d.newDate != null) $('#inp-new-date').value = d.newDate;
    if ($('#inp-new-slot') && d.newSlot != null) $('#inp-new-slot').value = d.newSlot;
    if ($('#inp-resched-note') && d.reschedNote != null) $('#inp-resched-note').value = d.reschedNote;
    if ($('#inp-title') && d.title != null) $('#inp-title').value = d.title;
    if ($('#inp-greeting') && d.greeting != null) $('#inp-greeting').value = d.greeting;
    if ($('#inp-wish') && d.wish != null) $('#inp-wish').value = d.wish;
    if ($('#inp-signature') && d.signature != null) $('#inp-signature').value = d.signature;
    if ($('#sel-poster-style') && d.posterStyle != null) $('#sel-poster-style').value = d.posterStyle;
    if ($('#inp-docx-name') && d.docxName != null) $('#inp-docx-name').value = d.docxName;
    renderSuspendRows();
  }

  function autoSaveNoticeDraftLocal() {
    if (!state._noticeReady) return;
    try {
      const snap = captureNoticeFormState();
      snap.savedAt = new Date().toTimeString().slice(0, 5);
      localStorage.setItem(NOTICE_AUTOSAVE_KEY, JSON.stringify(snap));
      const hint = $('#notice-autosave-hint');
      if (hint) hint.textContent = `💾 已自動即時暫存於 ${snap.savedAt}（重整網頁不會遺失）`;
    } catch {}
  }

  function restoreNoticeAutoSaveLocal() {
    try {
      const raw = localStorage.getItem(NOTICE_AUTOSAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return false;
      applyNoticeFormState(d);
      const hint = $('#notice-autosave-hint');
      if (hint && d.savedAt) hint.textContent = `💾 已自動還原上次暫存內容（${d.savedAt}）`;
      return true;
    } catch { return false; }
  }

  function renderNoticeDrafts() {
    const listEl = $('#notice-drafts-list');
    const cntEl = $('#notice-drafts-count');
    if (!listEl) return;
    const drafts = (state.db && Array.isArray(state.db.noticeDrafts)) ? state.db.noticeDrafts : [];
    if (cntEl) cntEl.textContent = `${drafts.length} 筆`;
    if (drafts.length === 0) {
      listEl.innerHTML = '<div class="empty-hint" style="padding:10px; font-size:12.5px;">尚無已儲存草稿，編輯到一半可按上方「💾 暫存為草稿」保留多份不同月份的公告。</div>';
      return;
    }
    listEl.innerHTML = drafts.map((d) => {
      const isCur = state.currentNoticeDraftId === d.id;
      const modeTag = d.mode === 'reschedule' ? '🔄 課程異動' : '🗓️ 停課公告';
      return `
        <div class="ndraft-row ${isCur ? 'is-active' : ''}">
          <div class="ndraft-info">
            <div class="ndraft-title">
              <strong>${esc(d.name || '未命名草稿')}</strong>
              <span class="badge" style="font-size:11px;">${modeTag}</span>
              ${isCur ? '<span class="badge badge-sent" style="font-size:11px;">編輯中</span>' : ''}
            </div>
            <div class="ndraft-meta muted">${esc(d.summary || '—')}・暫存於 ${esc(d.updatedAt || '')}</div>
          </div>
          <div class="ndraft-btns">
            <button type="button" class="btn btn-outline btn-xs" data-load-ndraft="${esc(d.id)}">📥 載入編輯</button>
            <button type="button" class="btn btn-danger-ghost btn-xs" data-del-ndraft="${esc(d.id)}" title="刪除草稿">✕</button>
          </div>
        </div>`;
    }).join('');
  }

  function syncNoticeToLineMessage() {
    const { titleLines, bodyLines } = buildNoticeData();
    $('#line-msg-body').value = [...titleLines, '', ...bodyLines].join('\n');
    if (state.db) renderLineWorkbench();
  }

  function encodeUtf8Base64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function buildChristmasPayloadForClient(client) {
    const nm = (client && client.name) ? client.name : '';
    const rec = state.christmasRecaps[nm] || {
      name: nm, totalVisits: 0, activeMonths: 0, fitCount: 0,
      badge: '🎄 暖心賦能之星',
      story: '感謝您這一年與自立賦能健康館同行！願溫暖的聖誕鐘聲帶給您與家人滿滿的健康、平安與笑容。',
      highlights: [],
    };
    const cfg = state.christmasConfig || {};
    const compact = {
      n: nm,
      y: ($('#xmas-year')?.value || cfg.yearLabel || String(new Date().getFullYear())).trim(),
      s: ($('#xmas-sender')?.value || cfg.senderName || '自立賦能健康館全體團隊').trim(),
      b: rec.badge || '🎄 暖心賦能之星',
      v: rec.totalVisits || 0,
      m: rec.activeMonths || 0,
      f: rec.fitCount || 0,
      st: rec.story || '',
      h: (rec.highlights || []).slice(0, 4).map((x) => [x.label, x.before, x.after, x.delta, x.improved ? 1 : 0]),
    };
    return encodeUtf8Base64Url(JSON.stringify(compact));
  }

  function buildChristmasUrlForClient(client, forceLocalPreview = false) {
    const d = buildChristmasPayloadForClient(client);
    const webUrl = ($('#xmas-webapp-url')?.value || state.christmasConfig?.webAppUrl || '').trim();
    if (!forceLocalPreview && webUrl) {
      const sep = webUrl.includes('?') ? '&' : '?';
      return `${webUrl}${sep}d=${encodeURIComponent(d)}`;
    }
    return `${window.location.origin}/christmas-preview.html?d=${encodeURIComponent(d)}`;
  }

  async function loadChristmasRecaps(showNotice = false) {
    try {
      const res = await api('/api/christmas/recaps');
      state.christmasConfig = res.config || {};
      state.christmasRecaps = res.recaps || {};
      state.christmasGasFiles = res.gasFiles || { codeGs: '', indexHtml: '', guideTxt: '' };
      if ($('#xmas-webapp-url')) $('#xmas-webapp-url').value = state.christmasConfig.webAppUrl || '';
      if ($('#xmas-opening')) $('#xmas-opening').value = state.christmasConfig.openingText || '';
      if ($('#xmas-closing')) $('#xmas-closing').value = state.christmasConfig.closingText || '';
      if ($('#xmas-sender')) $('#xmas-sender').value = state.christmasConfig.senderName || '自立賦能健康館全體團隊';
      if ($('#xmas-year')) $('#xmas-year').value = state.christmasConfig.yearLabel || String(new Date().getFullYear());
      if ($('#xmas-include-stats')) $('#xmas-include-stats').checked = state.christmasConfig.includeStatsInLine !== false;
      updateChristmasUrlStatus();
      renderLineWorkbench();
      if (showNotice) showToast(`🎄 已重新載入 ${Object.keys(state.christmasRecaps).length} 位學員的年度成長回顧數據！`);
    } catch (err) {
      if (showNotice) showToast(err.message, 'error');
    }
  }

  function updateChristmasUrlStatus() {
    const el = $('#xmas-url-status');
    if (!el) return;
    const u = ($('#xmas-webapp-url')?.value || '').trim();
    if (u && /^https:\/\/script\.google\.com\//i.test(u)) {
      el.innerHTML = '✅ <strong style="color:#15803d;">已綁定私密 Google 雲端聖誕網頁！</strong> LINE 訊息已自動為每位學員帶入專屬連結。';
    } else if (u && /^https?:\/\//i.test(u)) {
      el.innerHTML = '✅ <strong style="color:#15803d;">已綁定雲端網址！</strong> LINE 訊息已自動為每位學員帶入專屬連結。';
    } else {
      el.innerHTML = '尚未綁定 Google 雲端網址（可先點右側「👁️ 預覽聖誕網頁」體驗實際效果，再按上方精靈 2 分鐘免費部署到您的私密 Google 雲端硬碟！）';
    }
  }

  function getPersonalizedMessage(client) {
    if (state.lineMode === 'christmas' && client) {
      const greet = (client.greeting || `親愛的 ${client.name} 學員／家屬您好：`).trim();
      const opening = ($('#xmas-opening')?.value || '').trim();
      const closing = ($('#xmas-closing')?.value || '').trim();
      const sender = ($('#xmas-sender')?.value || '自立賦能健康館全體團隊').trim();
      const includeStats = $('#xmas-include-stats')?.checked !== false;
      const rec = state.christmasRecaps[client.name] || {};
      const lines = [greet, opening];
      if (includeStats) {
        const statLines = [];
        if (rec.badge) statLines.push(`🏅 年度稱號：${rec.badge}`);
        if (rec.totalVisits > 0) statLines.push(`📅 累計來館練習：${rec.totalVisits} 次${rec.activeMonths > 1 ? `（陪伴跨足 ${rec.activeMonths} 個月）` : ''}`);
        const imps = (rec.highlights || []).filter((h) => h.improved);
        imps.slice(0, 2).forEach((h) => {
          statLines.push(`🌟 ${h.label}：${h.before} → ${h.after}（${h.delta}）`);
        });
        if (statLines.length) {
          lines.push('', '━━ ✨ 您的年度成長亮點 ━━', ...statLines);
        }
      }
      const webUrl = ($('#xmas-webapp-url')?.value || '').trim();
      const linkTxt = webUrl ? buildChristmasUrlForClient(client, false) : '【請先於左側貼上您的 Google 雲端聖誕網頁網址】';
      lines.push('', closing, linkTxt, '', `${sender} 敬祝 聖誕快樂、平安健康 🎄✨`);
      return lines.join('\n');
    }
    const raw = $('#line-msg-body').value || '';
    if (!$('#chk-personalize').checked || !client) return raw;
    const customGreet = (client.greeting || `${client.name} 學員／家屬您好：`).trim();
    if (/親愛的學員及家屬您好[：:]/.test(raw)) return raw.replace(/親愛的學員及家屬您好[：:]/, customGreet);
    return `${customGreet}\n${raw}`;
  }

  function formatClientSchedule(name) {
    const sc = state.scheduleByName.get(name);
    if (!sc || (!sc.usualDays.length && !sc.usualSlots.length)) return '—';
    const d = sc.usualDays.map((x) => WK[x]).join('、');
    const s = sc.usualSlots.join('/');
    return `${d ? '週' + d : ''}${s ? ' ' + s : ''}${sc.active ? '' : '（近期未出席）'}`;
  }

  function getAffectedClientIds() {
    const targets = [];
    if (state.noticeMode === 'holiday') {
      state.suspendRows.forEach((r) => {
        const p = parseIsoWk(r.date);
        if (!p) return;
        const need = r.slot.includes('上午') ? '上午' : (r.slot.includes('下午') ? '下午' : 'all');
        targets.push({ wk: p.wk, need });
      });
    } else {
      const o = parseIsoWk($('#inp-orig-date').value);
      if (o) {
        const s = $('#inp-orig-slot').value;
        targets.push({ wk: o.wk, need: s === '整天' ? 'all' : s });
      }
    }
    const ids = [];
    (state.db.clients || []).forEach((c) => {
      const sc = state.scheduleByName.get(c.name);
      if (!sc || !sc.active) return;
      const hit = targets.some((t) => {
        if (!sc.usualDays.includes(t.wk)) return false;
        if (t.need === 'all') return true;
        return sc.usualSlots.length === 0 || sc.usualSlots.includes(t.need);
      });
      if (hit) ids.push(c.id);
    });
    return ids;
  }

  function saveLineSentLocal() {
    try { localStorage.setItem('xingai_merged_line_sent', JSON.stringify(state.lineSentMap)); } catch {}
  }
  function loadLineSentLocal() {
    try { const s = localStorage.getItem('xingai_merged_line_sent'); if (s) state.lineSentMap = JSON.parse(s) || {}; } catch {}
  }

  function renderLineWorkbench() {
    const allClients = state.db.clients || [];
    const selected = allClients.filter((c) => state.lineSelectedIds.has(c.id));
    const sent = selected.filter((c) => state.lineSentMap[c.id]);
    const unsent = selected.filter((c) => !state.lineSentMap[c.id]);
    const total = selected.length;
    const pct = total ? Math.round((sent.length / total) * 100) : 0;

    $('#dispatch-progress-text').textContent = `已勾選 ${total} 位，已發送 ${sent.length} 位（剩餘 ${total - sent.length} 位）`;
    $('#dispatch-progress-bar').style.width = `${pct}%`;

    let current = selected.find((c) => c.id === state.lineFocusId && !state.lineSentMap[c.id]);
    if (!current) current = unsent[0] || null;
    state.lineFocusId = current ? current.id : null;

    const hero = $('#hero-dispatch');
    if (total === 0) {
      hero.innerHTML = '<div class="empty-hint">請先點選左側「🎯 自動勾選受本次停課影響的活躍學員」或下方勾選要通知的對象。</div>';
    } else if (!current) {
      hero.innerHTML = `
        <div style="text-align:center; padding:12px;">
          <div style="font-size:19px; font-weight:800; color:#15803d;">🎉 太棒了！本次勾選的 ${total} 位學員皆已完成發送！</div>
          <p class="muted" style="margin:6px 0 0;">可點右上角「💾 儲存本次發送紀錄」留存紀錄。</p>
        </div>`;
    } else {
      const msg = getPersonalizedMessage(current);
      const badgeCls = current.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      const lName = current.lineName || current.name;
      hero.innerHTML = `
        <div class="hero-top">
          <div>
            <span class="hero-name">下一位：${esc(current.name)}</span>
            <span class="badge ${badgeCls}" style="margin-left:6px;">${esc(current.source)}</span>
          </div>
          <div class="hero-meta">
            LINE 搜尋名：<strong>${esc(lName)}</strong> ｜ 主責：${esc(current.owner || '—')} ｜ 常上課：${esc(formatClientSchedule(current.name))}
          </div>
        </div>
        <div class="hero-preview">${esc(msg)}</div>
        <div class="hero-actions">
          <button type="button" class="btn btn-line" id="btn-hero-desktop">🚀 複製文案並開啟電腦版 LINE 搜尋此人</button>
          ${state.lineMode === 'christmas' ? '<button type="button" class="btn btn-xmas" id="btn-hero-xmas-preview">👁️ 預覽此人的聖誕網頁</button>' : ''}
          <button type="button" class="btn btn-outline" id="btn-hero-share">🔗 LINE 分享連結</button>
          <button type="button" class="btn btn-primary" id="btn-hero-copy-next">📋 複製文案並標記已送 → 下一位</button>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-hero-mark">✅ 僅標記已送</button>
        </div>
        <div class="hero-tip">💡 操作提示：按「🚀 開啟電腦版 LINE」後，系統會自動搜尋此人並將上方個人化文案放入剪貼簿；確認對方頭像後按 <strong>Ctrl+V → Enter</strong> 即送出！</div>`;
      $('#btn-hero-desktop').addEventListener('click', () => triggerLineSend(current, true, true));
      if ($('#btn-hero-xmas-preview')) {
        $('#btn-hero-xmas-preview').addEventListener('click', () => window.open(buildChristmasUrlForClient(current, true), '_blank'));
      }
      $('#btn-hero-share').addEventListener('click', () => openLineShare(current));
      $('#btn-hero-copy-next').addEventListener('click', () => triggerLineSend(current, false, true));
      $('#btn-hero-mark').addEventListener('click', () => markLineSent(current.id, true));
    }

    const q = $('#line-filter-q').value.trim().toLowerCase();
    const fOwn = $('#line-filter-owner').value;
    const visible = allClients.filter((c) => {
      if (fOwn && c.owner !== fOwn) return false;
      if (q && !`${c.name} ${c.lineName || ''} ${c.owner || ''}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      const sa = state.lineSelectedIds.has(a.id) ? 0 : 1;
      const sb = state.lineSelectedIds.has(b.id) ? 0 : 1;
      if (sa !== sb) return sa - sb;
      const da = state.lineSentMap[a.id] ? 1 : 0;
      const db = state.lineSentMap[b.id] ? 1 : 0;
      if (da !== db) return da - db;
      const aa = (state.scheduleByName.get(a.name) || {}).active ? 0 : 1;
      const ab = (state.scheduleByName.get(b.name) || {}).active ? 0 : 1;
      if (aa !== ab) return aa - ab;
      return a.name.localeCompare(b.name, 'zh-Hant');
    });

    $('#line-queue-body').innerHTML = visible.map((c) => {
      const checked = state.lineSelectedIds.has(c.id);
      const sentAt = state.lineSentMap[c.id];
      const isCur = c.id === state.lineFocusId;
      const rowCls = sentAt ? 'row-sent' : (isCur ? 'row-current' : '');
      const badgeCls = c.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      return `
        <tr class="${rowCls}">
          <td><input type="checkbox" class="q-chk" data-cid="${esc(c.id)}" ${checked ? 'checked' : ''} /></td>
          <td><strong>${esc(c.name)}</strong> <span class="badge ${badgeCls}">${esc(c.source === '行愛住民' ? '行愛' : '外部')}</span></td>
          <td>${esc(c.lineName || c.name)}</td>
          <td class="muted">${esc(formatClientSchedule(c.name))}</td>
          <td>
            ${sentAt
              ? `<span class="badge badge-sent" style="cursor:pointer;" data-toggle-sent="${esc(c.id)}" title="點擊取消已送">✅ 已送 ${esc(sentAt)}</span>`
              : (checked ? `<span class="badge badge-wait" style="cursor:pointer;" data-toggle-sent="${esc(c.id)}" title="點擊標記已送">待發送</span>` : '<span class="muted">未勾選</span>')}
          </td>
          <td class="center">
            ${state.lineMode === 'christmas' ? `<button type="button" class="btn btn-outline btn-xs" data-xmas-preview="${esc(c.id)}" title="在本機預覽這位學員看到的聖誕成長回顧網頁">👁️ 預覽</button>` : ''}
            <button type="button" class="btn btn-line btn-xs" data-send-desktop="${esc(c.id)}">🚀 LINE</button>
            <button type="button" class="btn btn-outline btn-xs" data-send-copy="${esc(c.id)}">📋 複製</button>
          </td>
        </tr>`;
    }).join('');
  }

  async function triggerLineSend(client, autoFocusLine, autoMarkSent) {
    const message = getPersonalizedMessage(client);
    const lName = client.lineName || client.name;
    try {
      const res = await api('/api/line/prepare', 'POST', { lineName: lName, message, autoFocus: autoFocusLine });
      if (autoMarkSent) markLineSent(client.id, false);
      if (autoFocusLine) {
        if (res.lineFound) showToast(`✅ 已喚起電腦版 LINE 搜尋「${lName}」並複製個人化文案！請按 Ctrl+V 送出。`, 'success', 4500);
        else showToast(`📋 個人化文案已複製！（未偵測到開啟中的電腦版 LINE，請自行打開 LINE 按 Ctrl+V 貼上）`, 'success', 5000);
      } else {
        showToast(`📋 已複製「${client.name}」的個人化停課文案並標記已發送！`);
      }
      renderLineWorkbench();
    } catch (err) {
      try { await navigator.clipboard.writeText(message); } catch {}
      showToast(`已複製文案（${err.message}）`, 'error');
    }
  }

  function openLineShare(client) {
    const message = getPersonalizedMessage(client);
    window.open(`https://line.me/R/share?text=${encodeURIComponent(message)}`, '_blank');
    markLineSent(client.id, true);
  }

  function markLineSent(id, rerender = true) {
    state.lineSelectedIds.add(id);
    state.lineSentMap[id] = nowTimeStr();
    saveLineSentLocal();
    if (rerender) renderLineWorkbench();
  }

  function renderCampaigns() {
    const camps = state.db.campaigns || [];
    const wrap = $('#campaign-list');
    if (!camps.length) {
      wrap.innerHTML = '<div class="empty-hint">尚無已儲存的停課發送紀錄</div>';
      return;
    }
    wrap.innerHTML = camps.map((cp) => `
      <div class="camp-item">
        <div>
          <div class="camp-title">${esc(cp.title)} <span class="badge badge-sent">已通知 ${cp.sentCount}/${cp.totalCount} 位</span></div>
          <div class="camp-meta">時間：${esc(cp.createdAt)} ｜ 對象：${esc((cp.sentNames || []).slice(0, 12).join('、'))}${(cp.sentNames || []).length > 12 ? ` 等 ${cp.sentNames.length} 人` : ''}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-outline btn-xs" data-load-camp="${esc(cp.id)}">載入此文案</button>
          <button class="btn btn-danger-ghost" data-del-camp="${esc(cp.id)}">刪除</button>
        </div>
      </div>`).join('');
  }

  // ==================== TAB 6: CLIENTS ====================
  function renderClientStatusBadge(c) {
    const st = c.serviceStatus || 'active';
    const rsn = c.closeReason ? `・${c.closeReason}` : '';
    const dt = c.closeDate ? ` (${c.closeDate})` : '';
    if (st === 'paused') return `<span class="badge badge-warn" title="${esc((c.closeReason || '') + ' ' + (c.closeNote || ''))}">⏸️ 暫時停止服務${esc(rsn)}</span>${dt ? `<div class="muted" style="font-size:11px;">${esc(c.closeDate)}${c.closeNote ? ' ' + esc(c.closeNote) : ''}</div>` : ''}`;
    if (st === 'stopped') return `<span class="badge badge-danger" title="${esc((c.closeReason || '') + ' ' + (c.closeNote || ''))}">🛑 停止服務${esc(rsn)}</span>${dt ? `<div class="muted" style="font-size:11px;">${esc(c.closeDate)}${c.closeNote ? ' ' + esc(c.closeNote) : ''}</div>` : ''}`;
    if (st === 'closed') return `<span class="badge badge-purple" title="${esc((c.closeReason || '') + ' ' + (c.closeNote || ''))}">📁 結案${esc(rsn)}</span>${dt ? `<div class="muted" style="font-size:11px;">${esc(c.closeDate)}${c.closeNote ? ' ' + esc(c.closeNote) : ''}</div>` : ''}`;
    if (st === 'other') return `<span class="badge badge-ext" title="${esc((c.closeReason || '') + ' ' + (c.closeNote || ''))}">✏️ ${esc(c.customStatusLabel || '其他')}${esc(rsn)}</span>${dt ? `<div class="muted" style="font-size:11px;">${esc(c.closeDate)}${c.closeNote ? ' ' + esc(c.closeNote) : ''}</div>` : ''}`;
    return '<span class="badge badge-res">✅ 服務中</span>';
  }

  let closedZoneFilter = 'all';
  function renderClosedClientsZone() {
    const tb = $('#cli-closed-body');
    if (!tb || !state.db) return;
    const allClosed = (state.db.clients || []).filter((c) => c.serviceStatus && c.serviceStatus !== 'active');
    const list = closedZoneFilter === 'all' ? allClosed : allClosed.filter((c) => c.serviceStatus === closedZoneFilter);
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="7" class="center muted" style="padding:24px;">目前此分類沒有結案或停服的個案。</td></tr>';
      return;
    }
    tb.innerHTML = list.map((c) => {
      const badgeCls = c.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      const cnt = state.cumTotalByName.get(c.name) || 0;
      return `
        <tr>
          <td><span class="badge ${badgeCls}">${esc(c.source)}</span></td>
          <td><span class="link-name" data-person="${esc(c.name)}">${esc(c.name)}</span></td>
          <td>${renderClientStatusBadge(c)}</td>
          <td>${esc(c.closeDate || '—')}</td>
          <td>${esc(c.owner || '—')}</td>
          <td class="num">${fmtNum(cnt)} 次</td>
          <td class="center" style="white-space:nowrap;">
            <button type="button" class="btn btn-outline btn-xs" data-open-case="${esc(c.name)}">📁 個案檔</button>
            <button type="button" class="btn btn-ghost btn-xs" data-status-cli="${esc(c.id)}">✏️ 修改原因</button>
            <button type="button" class="btn btn-primary btn-xs" data-reactivate-cli="${esc(c.id)}">▶️ 恢復服務</button>
          </td>
        </tr>`;
    }).join('');
  }

  function renderDeletedClientsArchive() {
    const tb = $('#cli-deleted-body');
    const cntEl = $('#cli-deleted-count');
    if (!tb || !state.db) return;
    const dels = (state.db.deletedClients || []).slice().reverse();
    if (cntEl) cntEl.textContent = `共 ${dels.length} 筆留底`;
    if (!dels.length) {
      tb.innerHTML = '<tr><td colspan="7" class="center muted" style="padding:24px;">目前留底區沒有已刪除的個案。</td></tr>';
      return;
    }
    tb.innerHTML = dels.map((d) => {
      const badgeCls = d.source === '行愛住民' ? 'badge-res' : 'badge-ext';
      const vCnt = state.cumTotalByName.get(d.name) || d.historyVisits || 0;
      return `
        <tr>
          <td><span class="badge ${badgeCls}">${esc(d.source || '外部')}</span></td>
          <td><strong>${esc(d.name)}</strong></td>
          <td>${esc(d.owner || '—')}</td>
          <td class="num">${fmtNum(vCnt)} 次</td>
          <td>${esc(d.deletedAt || '—')}</td>
          <td>${esc(d.deleteReason || '未填寫')}</td>
          <td class="center">
            <button type="button" class="btn btn-primary btn-xs" data-restore-cli="${esc(d.id)}">↩️ 還原至服務名單</button>
          </td>
        </tr>`;
    }).join('');
  }

  function renderClients() {
    const q = $('#cli-search').value.trim().toLowerCase();
    const fSt = $('#cli-status-filter') ? $('#cli-status-filter').value : '';
    const fSrc = $('#cli-source-filter').value;
    const fOwn = $('#cli-owner-filter').value;

    const list = (state.db.clients || []).filter((c) => {
      const st = c.serviceStatus || 'active';
      if (fSt && st !== fSt) return false;
      if (fSrc && c.source !== fSrc) return false;
      if (fOwn && c.owner !== fOwn) return false;
      if (q && !`${c.name} ${c.bed || ''} ${c.owner || ''} ${c.lineName || ''} ${c.closeReason || ''}`.toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => {
      const sa = (a.serviceStatus && a.serviceStatus !== 'active') ? 1 : 0;
      const sb = (b.serviceStatus && b.serviceStatus !== 'active') ? 1 : 0;
      if (sa !== sb) return sa - sb;
      if (a.source !== b.source) return a.source === '行愛住民' ? -1 : 1;
      return a.name.localeCompare(b.name, 'zh-Hant');
    });

    const tbody = $('#cli-table-body');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="center muted" style="padding:24px;">查無符合條件個案</td></tr>';
    } else {
      tbody.innerHTML = list.map((c) => {
        const cnt = state.cumTotalByName.get(c.name) || 0;
        const nextFee = feeForCount(cnt + 1);
        const badgeCls = c.source === '行愛住民' ? 'badge-res' : 'badge-ext';
        const bedCell = c.source === '行愛住民'
          ? (c.bed ? `<strong>${esc(c.bed)}</strong>` : '<span class="badge badge-warn">⚠️ 請補填床號</span>')
          : '<span class="muted">—</span>';
        const isInactive = c.serviceStatus && c.serviceStatus !== 'active';
        return `
          <tr ${isInactive ? 'style="opacity:0.78;"' : ''}>
            <td><span class="badge ${badgeCls}">${esc(c.source)}</span></td>
            <td><span class="link-name" data-person="${esc(c.name)}">${esc(c.name)}</span></td>
            <td>${renderClientStatusBadge(c)}</td>
            <td>${bedCell}</td>
            <td>${esc(c.lineName || c.name)}</td>
            <td>${esc(c.owner || '—')}</td>
            <td class="num">${fmtNum(cnt)} 次</td>
            <td>$${fmtNum(nextFee)}／次</td>
            <td class="center" style="white-space:nowrap;">
              <button class="btn btn-outline btn-xs" data-open-case="${esc(c.name)}">📁 個案檔</button>
              <button class="btn btn-outline btn-xs" data-status-cli="${esc(c.id)}">${isInactive ? '▶️ 恢復/異動' : '⏸️ 結案/停服'}</button>
              <button class="btn btn-ghost btn-xs" data-edit-cli="${esc(c.id)}">編輯</button>
              <button class="btn btn-danger-ghost" data-del-cli="${esc(c.id)}">刪除</button>
            </td>
          </tr>`;
      }).join('');
    }
    renderOwnersManager();
    renderCampaigns();
    renderClosedClientsZone();
    renderDeletedClientsArchive();
  }

  function renderOwnersManager() {
    const grid = $('#owner-mgr-grid');
    if (!grid || !state.db) return;
    const owners = state.db.owners || [];
    if (!owners.length) {
      grid.innerHTML = '<div class="muted" style="font-size:13px;">尚無主責工作人員，請從右上方新增。</div>';
      return;
    }
    const cliCntMap = new Map();
    const recCntMap = new Map();
    (state.db.clients || []).forEach((c) => {
      const o = (c.owner || '').trim();
      if (o) cliCntMap.set(o, (cliCntMap.get(o) || 0) + 1);
    });
    state.enriched.forEach((r) => {
      const o = (r.owner || '').trim();
      if (o) recCntMap.set(o, (recCntMap.get(o) || 0) + 1);
    });
    grid.innerHTML = owners.map((o) => `
      <div class="owner-card">
        <div>
          <div class="owner-card-name">🧑‍⚕️ ${esc(o)}</div>
          <div class="owner-card-meta">負責 ${fmtNum(cliCntMap.get(o) || 0)} 位個案・累計 ${fmtNum(recCntMap.get(o) || 0)} 人次</div>
        </div>
        <div class="owner-card-btns">
          <button type="button" class="btn btn-outline btn-xs" data-rename-owner="${esc(o)}" title="修改姓名（會連動更新所有負責個案）">✏️ 改名</button>
          <button type="button" class="btn btn-danger-ghost" data-del-owner="${esc(o)}" title="刪除主責">✕</button>
        </div>
      </div>`).join('');
  }

  // ==================== MODALS ====================
  function openModal(id) { $(`#${id}`).classList.remove('hidden'); }
  function closeModal(id) { $(`#${id}`).classList.add('hidden'); }

  function openEditRecordModal(recId) {
    const r = state.enriched.find((x) => x.id === recId);
    if (!r) return;
    $('#edit-rec-id').value = r.id;
    $('#edit-rec-date').value = `${r.year}-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`;
    $('#edit-rec-slot').value = r.timeSlot;
    const names = (state.db.clients || []).map((c) => c.name).sort((a, b) => a.localeCompare(b, 'zh-Hant'));
    $('#edit-rec-name').innerHTML = names.map((nm) => `<option value="${esc(nm)}" ${nm === r.name ? 'selected' : ''}>${esc(nm)}</option>`).join('');
    $('#edit-rec-note').value = r.note || '';
    openModal('modal-edit-rec');
  }

  function openNewCaseWizard() {
    if (window.CaseWizard && typeof window.CaseWizard.open === 'function') {
      window.CaseWizard.open({
        isServer: true,
        owners: (state.db && state.db.owners) || [],
        clients: (state.db && state.db.clients) || [],
        scheduleTemplates: (state.db && state.db.scheduleTemplates) || {},
        onDone: async ({ db, name }) => {
          if (db) {
            state.db = db;
          } else {
            const st = await api('/api/state').catch(() => null);
            if (st && st.db) state.db = st.db;
          }
          renderAll();
          reloadCaseSystem(name, 'basic');
          showToast(`🎉 已完成「${name}」一步到位建檔並同步全系統！`);
        },
      });
    } else {
      openClientModal(null);
    }
  }

  function openClientModal(cliId = null) {
    const c = cliId ? (state.db.clients || []).find((x) => x.id === cliId) : null;
    $('#modal-client-title').textContent = c ? '編輯個案資料' : '新增個案';
    $('#cli-edit-id').value = c ? c.id : '';
    $('#cli-form-source').value = c ? c.source : '行愛住民';
    $('#cli-form-name').value = c ? c.name : '';
    $('#cli-form-bed').value = c ? (c.bed || '') : '';
    $('#cli-form-owner').value = c ? (c.owner || '') : '';
    $('#cli-form-linename').value = c ? (c.lineName || c.name) : '';
    $('#cli-form-greeting').value = c ? (c.greeting || `${c.name} 學員／家屬您好：`) : '';
    if ($('#cli-form-feemode')) {
      $('#cli-form-feemode').value = c ? (c.feeMode || '') : '';
      $('#cli-form-customfee').value = (c && c.customFee !== undefined && c.customFee !== null) ? c.customFee : '';
      $('#cli-form-customfee-row').style.display = $('#cli-form-feemode').value === 'fixed' ? 'block' : 'none';
    }
    toggleBedRow();
    openModal('modal-client');
    setTimeout(() => $('#cli-form-name').focus(), 40);
  }

  function toggleBedRow() {
    $('#cli-form-bed-row').style.display = $('#cli-form-source').value === '行愛住民' ? 'block' : 'none';
  }

  let currentModalPerson = '';
  function openPersonModal(name) {
    currentModalPerson = name;
    const cl = state.clientMap.get(name) || {};
    const recs = state.enriched.filter((r) => r.name === name).reverse();
    const total = recs.reduce((s, r) => s + r.fee, 0);
    const rh = state.rehabClientMap ? state.rehabClientMap[name] : null;
    const rhTxt = rh ? ` ｜ 🏥 ${rh.planName}：${rh.rehabCode || (rh.status === 'submitted' ? '已送審' : rh.status === 'ineligible' ? '不符合' : '初篩中')}（已核定 ${rh.approvedCount}/${rh.maxCap} 場）` : '';
    $('#modal-person-title').textContent = `${name} — 歷史出席與收費明細`;
    $('#modal-person-meta').textContent = `來源：${cl.source || '—'}${cl.bed ? `（床號 ${cl.bed}）` : ''} ｜ 主責：${cl.owner || '—'} ｜ 總次數：${recs.length} 次 ｜ 累計金額：$${fmtNum(total)}${rhTxt}`;
    $('#modal-person-body').innerHTML = recs.map((r) => `
      <tr>
        <td class="num">第 ${r.cumCount} 次</td>
        <td>${r.year}/${String(r.month).padStart(2, '0')}/${String(r.day).padStart(2, '0')}（民國 ${r.year - 1911} 年）</td>
        <td>${esc(r.timeSlot)}</td>
        <td class="num">$${fmtNum(r.fee)}</td>
        <td>${esc(r.note || '')}</td>
      </tr>`).join('');
    openModal('modal-person');
  }

  function switchMainTab(tabId) {
    $$('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
    state.activeTab = tabId;
    document.body.classList.toggle('cases-mode', tabId === 'cases');
    if (typeof window.subhubShowHub === 'function') window.subhubShowHub(tabId);
    if (tabId === 'rehab' && window.RehabApp) window.RehabApp.refresh();
  }

  function openCaseInSystem(name, targetTab = 'basic') {
    switchMainTab('cases');
    const frame = $('#case-system-frame');
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ type: 'open-case', name, tab: targetTab }, '*');
    }
  }

  function reloadCaseSystem(focusName = '', targetTab = '') {
    const frame = $('#case-system-frame');
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ type: 'reload-cases', focusName, tab: targetTab }, '*');
    }
  }

  window.openCaseInSystem = openCaseInSystem;
  window.reloadCaseSystem = reloadCaseSystem;

  // ==================== TAB 0: HOME DASHBOARD ====================
  function renderHomeDashboard() {
    if (!$('#tab-home') || !state.db) return;
    const now = new Date();
    const hr = now.getHours();
    const greet = hr < 11 ? '早安' : (hr < 14 ? '午安' : (hr < 18 ? '下午好' : '晚安'));
    const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate(), wk = now.getDay();
    const rocYr = y - 1911;
    const todayIsoStr = todayIso();
    const curYm = toYM(y, m);

    $('#home-date-pill').textContent = `📅 民國 ${rocYr} 年 ${m} 月 ${d} 日（星期${WK[wk]}）・${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
    $('#home-greeting').textContent = `${greet}！歡迎使用自立賦能健康館整合系統`;

    // Connection status pills
    const hcCases = $('#hc-cases');
    if (state.homeCasesCount != null) {
      hcCases.textContent = `🟢 個案系統資料（${state.homeCasesCount} 位自動連線）`;
      hcCases.className = 'hc-pill ok';
    }
    const hcTug = $('#hc-tug');
    if (state.homeTugFolders != null) {
      hcTug.textContent = `🟢 TUG 影片（${state.homeTugFolders} 位／${state.homeTugVideos} 支）`;
      hcTug.className = 'hc-pill ok';
    }
    const hcLine = $('#hc-line');
    if (state.lineRunning) {
      hcLine.textContent = '🟢 電腦版 LINE 執行中';
      hcLine.className = 'hc-pill ok';
    } else {
      hcLine.textContent = '⚪ 電腦版 LINE 未開啟';
      hcLine.className = 'hc-pill';
    }

    // Today's slot status (AM 0900-1200 / PM 1330-1630)
    const templates = state.db.scheduleTemplates || {};
    const amDef = (templates[`${wk}_0900-1200`] || []).length;
    const pmDef = (templates[`${wk}_1330-1630`] || []).length;
    const todayRecs = state.enriched.filter((r) => r.year === y && r.month === m && r.day === d);
    const amLogged = todayRecs.filter((r) => String(r.timeSlot || '').startsWith('09')).length;
    const pmLogged = todayRecs.filter((r) => String(r.timeSlot || '').startsWith('13')).length;
    const amSus = getSuspensionStatusForEntry(todayIsoStr, '0900-1200');
    const pmSus = getSuspensionStatusForEntry(todayIsoStr, '1330-1630');

    const slotHtml = (title, defCnt, logCnt, sus) => {
      const blocked = sus.type === 'blocked' || sus.type === 'resched';
      if (blocked) {
        const reason = sus.matches.map((x) => `${x.label || ''} ${x.slot}`).join('、').trim();
        return `<div class="home-slot-box sus"><strong>🚫 ${title}</strong><span>${esc(reason || '今日停課')}</span></div>`;
      }
      return `<div class="home-slot-box"><strong>${title}</strong><span>已登錄 <b>${logCnt}</b> 筆 ／ 預設排班 ${defCnt} 位</span></div>`;
    };
    $('#home-today-slots').innerHTML =
      slotHtml('上午 0900-1200', amDef, amLogged, amSus) +
      slotHtml('下午 1330-1630', pmDef, pmLogged, pmSus);

    // Current month metrics
    const ms = computeMonthSummary(curYm);
    const billGroups = getBillingGroups(curYm);
    const billTotal = billGroups.reduce((a, g) => a + g.total, 0);

    // 4 KPI tiles
    $('#home-kpi-grid').innerHTML = `
      <button type="button" class="home-kpi" data-go-tab="attendance">
        <div class="home-kpi-top"><span>今日已登錄出席</span><span>📝</span></div>
        <div class="home-kpi-val blue">${fmtNum(todayRecs.length)} 筆</div>
        <div class="home-kpi-sub">今日預設排班共 ${fmtNum(amDef + pmDef)} 人次（上 ${amDef}／下 ${pmDef}）</div>
      </button>

      <button type="button" class="home-kpi" data-go-stat="monthly">
        <div class="home-kpi-top"><span>${m} 月使用人次／人數</span><span>📊</span></div>
        <div class="home-kpi-val accent">${fmtNum(ms.totalVisits)} 人次</div>
        <div class="home-kpi-sub">共 ${fmtNum(ms.totalPeople)} 人（外部 ${ms.extVisits} 次・行愛 ${ms.resVisits} 次）</div>
      </button>

      <button type="button" class="home-kpi" data-go-tab="billing">
        <div class="home-kpi-top"><span>${m} 月累計收入金額</span><span>💰</span></div>
        <div class="home-kpi-val">$${fmtNum(ms.totalRev)}</div>
        <div class="home-kpi-sub">行愛記帳單 ${billGroups.length} 位（$${fmtNum(billTotal)}）</div>
      </button>

      <button type="button" class="home-kpi" data-go-tab="cases">
        <div class="home-kpi-top"><span>個案系統檔案</span><span>📁</span></div>
        <div class="home-kpi-val">${state.homeCasesCount != null ? fmtNum(state.homeCasesCount) + ' 位' : fmtNum((state.db.clients || []).length) + ' 位'}</div>
        <div class="home-kpi-sub">${state.homeOcrPending > 0 ? `📷 有 ${state.homeOcrPending} 張紙本照片待處理` : '個案資料與 TUG 影片自動連線中'}</div>
      </button>
    `;

    // Quick case search datalist
    const dl = $('#home-client-datalist');
    if (dl) {
      const names = (state.db.clients || []).map((c) => c.name).sort((a, b) => a.localeCompare(b, 'zh-Hant'));
      dl.innerHTML = names.map((nm) => `<option value="${esc(nm)}"></option>`).join('');
    }

    // Tool card tags
    $('#ht-tag-monthly').textContent = `${m}月 $${fmtNum(ms.totalRev)}`;
    $('#ht-tag-weekly').textContent = `${m}月 ${ms.totalVisits} 次`;
    $('#ht-tag-billing').textContent = `${billGroups.length} 位住民`;
    const ocrBadge = $('#ocr-nav-badge');
    const ocrTag = $('#ht-tag-ocr');
    if (ocrBadge && !ocrBadge.classList.contains('hidden')) {
      ocrTag.textContent = `${ocrBadge.textContent} 筆待處理`;
      ocrTag.className = 'ht-tag alert';
    } else {
      ocrTag.textContent = '自動監看中';
      ocrTag.className = 'ht-tag';
    }

    // Export month label
    $('#home-export-month-lbl').textContent = `${y} 年 ${m} 月（民國 ${rocYr} 年）`;

    // Upcoming suspensions
    const susList = (state.db.suspensions || []).filter((s) => String(s.date || '') >= todayIsoStr).slice(0, 5);
    const susBox = $('#home-upcoming-sus');
    if (!susList.length) {
      susBox.innerHTML = '<div class="muted" style="font-size:13px; padding:8px 2px;">近期無已設定的停課或課程異動日。</div>';
    } else {
      susBox.innerHTML = susList.map((s) => {
        const p = parseIsoWk(s.date);
        const dtTxt = p ? `${p.y}/${p.m}/${p.d}（週${p.wkStr}）` : s.date;
        return `<div class="home-sus-row">
          <span><strong>${esc(dtTxt)}</strong> ${esc(s.label || '')}</span>
          <span class="badge badge-warn">${esc(s.slot)}</span>
        </div>`;
      }).join('');
    }
  }

  async function loadHomeLiveMeta() {
    try {
      const [cRes, tRes] = await Promise.all([
        fetch('/api/cases').then((r) => r.json()).catch(() => null),
        fetch('/api/tug/list').then((r) => r.json()).catch(() => null),
      ]);
      if (cRes && cRes.ok) state.homeCasesCount = (cRes.cases || []).length;
      if (tRes && tRes.ok && tRes.exists) {
        state.homeTugFolders = (tRes.folders || []).length;
        state.homeTugVideos = (tRes.folders || []).reduce((a, f) => a + (f.videos || []).length, 0);
      }
      renderHomeDashboard();
    } catch {}
  }

  // ==================== FULL RENDER ====================
  function renderAll() {
    recompute();
    populateOwnerDropdowns();
    populateStatFilters();
    updateEntryDateLabel();
    loadSlotRoster(false);
    renderAttendanceMonth();
    renderStats();
    renderBilling();
    renderNoticePreview();
    renderNoticeDrafts();
    renderSyncedSuspensionsList();
    if (!state.lineInitedSelection) {
      state.lineSelectedIds = new Set(getAffectedClientIds());
      state.lineInitedSelection = true;
    }
    renderLineWorkbench();
    renderClients();
    renderHomeDashboard();
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Tab switching & Home navigation
    $$('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchMainTab(btn.dataset.tab));
    });
    $('#brand-home-btn')?.addEventListener('click', () => switchMainTab('home'));

    // Home dashboard click delegation & quick launchers
    $('#tab-home')?.addEventListener('click', (e) => {
      const goStat = e.target.closest('[data-go-stat]');
      if (goStat) {
        switchMainTab('stats');
        switchStatView(goStat.dataset.goStat);
        return;
      }
      const goTab = e.target.closest('[data-go-tab]');
      if (goTab) {
        switchMainTab(goTab.dataset.goTab);
      }
    });
    $('#home-go-am')?.addEventListener('click', () => {
      $('#entry-date').value = todayIso();
      $('#entry-slot-custom').value = '0900-1200';
      $$('.slot-btn').forEach((b) => b.classList.toggle('active', b.dataset.slot === '0900-1200'));
      loadSlotRoster(true);
      switchMainTab('attendance');
    });
    $('#home-go-pm')?.addEventListener('click', () => {
      $('#entry-date').value = todayIso();
      $('#entry-slot-custom').value = '1330-1630';
      $$('.slot-btn').forEach((b) => b.classList.toggle('active', b.dataset.slot === '1330-1630'));
      loadSlotRoster(true);
      switchMainTab('attendance');
    });
    $('#home-open-sched')?.addEventListener('click', () => {
      switchMainTab('attendance');
      openScheduleManager();
    });
    const jumpFromHomeCase = (targetTab) => {
      const nm = ($('#home-case-search').value || '').trim();
      if (!nm) return switchMainTab('cases');
      openCaseInSystem(nm, targetTab);
    };
    $('#home-jump-case')?.addEventListener('click', () => jumpFromHomeCase('basic'));
    $('#home-jump-prog')?.addEventListener('click', () => jumpFromHomeCase('progress'));
    $('#home-case-search')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); jumpFromHomeCase('basic'); }
    });
    $('#home-qexp-monthly')?.addEventListener('click', () => exportMonthlyExcel('single', toYM(new Date().getFullYear(), new Date().getMonth() + 1)));
    $('#home-qexp-weekly')?.addEventListener('click', () => {
      state.wkMonth = toYM(new Date().getFullYear(), new Date().getMonth() + 1);
      exportWeeklyExcel();
    });
    $('#home-qexp-full')?.addEventListener('click', () => exportMonthlyExcel('full', toYM(new Date().getFullYear(), new Date().getMonth() + 1)));

    // Real 2-frame pixel sprite character animation + click cheer burst
    const pxStage = $('#home-pixel-stage');
    if (pxStage) {
      const f1 = pxStage.querySelector('.frame-1');
      const f2 = pxStage.querySelector('.frame-2');
      let curFrame = 1;
      let fastUntil = 0;
      let animTimer = null;
      const stepFrame = () => {
        if (!document.hidden && state.activeTab === 'home' && f1 && f2 && f2.complete && f2.naturalWidth > 0) {
          curFrame = curFrame === 1 ? 2 : 1;
          f1.classList.toggle('active', curFrame === 1);
          f2.classList.toggle('active', curFrame === 2);
        }
        const delay = Date.now() < fastUntil ? 210 : 520;
        animTimer = setTimeout(stepFrame, delay);
      };
      animTimer = setTimeout(stepFrame, 520);

      pxStage.addEventListener('click', (e) => {
        fastUntil = Date.now() + 2400;
        clearTimeout(animTimer);
        stepFrame();
        const rect = pxStage.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        for (let i = 0; i < 8; i++) {
          const sp = document.createElement('span');
          sp.className = 'px-burst';
          const ang = (Math.PI * 2 * i) / 8 + (Math.random() * 0.4 - 0.2);
          const dist = 34 + Math.random() * 34;
          sp.style.left = `${cx}px`;
          sp.style.top = `${cy}px`;
          sp.style.setProperty('--dx', `${Math.round(Math.cos(ang) * dist)}px`);
          sp.style.setProperty('--dy', `${Math.round(Math.sin(ang) * dist)}px`);
          pxStage.appendChild(sp);
          setTimeout(() => sp.remove(), 700);
        }
      });
    }

    // Bridge messages from integrated Case System iframe
    window.addEventListener('message', (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'show-attendance' && msg.name) {
        openPersonModal(msg.name);
      } else if (msg.type === 'open-new-case-wizard') {
        openNewCaseWizard();
      } else if (msg.type === 'case-saved' && msg.name) {
        // Silently keep attendance roster aware if brand-new case was added
        if (state.db && !state.clientMap.has(msg.name)) {
          api('/api/cases/sync-to-attendance', 'POST', {}).then((res) => {
            if (res && res.ok && res.db) { state.db = res.db; renderAll(); }
          }).catch(() => {});
        }
      }
    });

    $('#btn-person-open-case')?.addEventListener('click', () => {
      if (!currentModalPerson) return;
      closeModal('modal-person');
      openCaseInSystem(currentModalPerson, 'basic');
    });
    $('#btn-person-open-prog')?.addEventListener('click', () => {
      if (!currentModalPerson) return;
      closeModal('modal-person');
      openCaseInSystem(currentModalPerson, 'progress');
    });
    $('#btn-sync-cases-to-att')?.addEventListener('click', async () => {
      try {
        setLoading(true, '正在同步「個案系統資料」名單到出席統計系統...');
        const res = await api('/api/cases/sync-to-attendance', 'POST', {});
        state.db = res.db;
        renderAll();
        showToast(`✅ 同步完成！掃描 ${res.totalCases} 份個案檔，新增 ${res.added} 位、更新 ${res.updated} 位個案。`, 'success', 5000);
      } catch (err) {
        showToast(`同步失敗：${err.message}`, 'error', 5000);
      } finally {
        setLoading(false);
      }
    });

    // Entry Date & Slot -> automatically load matching weekday-slot roster & suspension banner!
    $('#entry-date').addEventListener('change', () => {
      loadSlotRoster(true);
      const d = parseDateInput($('#entry-date').value);
      if (d) {
        state.attMonth = d.yearMonth;
        renderAttendanceMonth();
      }
    });

    $$('.slot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.slot-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        $('#entry-slot-custom').value = btn.dataset.slot;
        loadSlotRoster(true);
      });
    });
    $('#entry-slot-custom').addEventListener('input', (e) => {
      const v = e.target.value.trim();
      $$('.slot-btn').forEach((b) => b.classList.toggle('active', b.dataset.slot === v));
      loadSlotRoster(true);
    });

    // Roster status pills & remove temporary add-on
    $('#roster-list').addEventListener('click', (e) => {
      const pill = e.target.closest('.st-pill');
      if (pill) {
        const idx = Number(pill.dataset.ridx);
        state.rosterItems[idx].status = pill.dataset.st;
        renderSlotRoster();
        return;
      }
      const rm = e.target.closest('[data-rm-addon]');
      if (rm) {
        state.rosterItems.splice(Number(rm.dataset.rmAddon), 1);
        renderSlotRoster();
        renderClientChips();
      }
    });

    $('#btn-roster-all-present').addEventListener('click', () => {
      state.rosterItems.forEach((it) => { if (!it.alreadyLogged) it.status = 'present'; });
      renderSlotRoster();
    });
    $('#btn-roster-all-absent').addEventListener('click', () => {
      state.rosterItems.forEach((it) => { it.status = 'absent'; });
      renderSlotRoster();
    });

    // Save current roster as default template for this weekday + slot
    $('#btn-save-current-template').addEventListener('click', async () => {
      const info = getSlotKeyForEntry();
      if (!info) return;
      const names = state.rosterItems.filter((x) => x.status !== 'absent').map((x) => x.name);
      const useNames = names.length > 0 ? names : state.rosterItems.map((x) => x.name);
      if (!confirm(`將目前的 ${useNames.length} 位個案儲存為【週${info.wkStr} ${info.normSlot}】的預設服務名單嗎？\n\n名單：${useNames.join('、')}`)) return;
      try {
        const res = await api('/api/schedule-templates', 'PUT', { key: info.key, names: useNames });
        state.db = res.db;
        loadSlotRoster(false);
        showToast(`💾 已更新【週${info.wkStr} ${info.normSlot}】預設排班名單（共 ${useNames.length} 位）！`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    // Weekly Schedule Manager Modal
    $('#btn-open-schedule-mgr').addEventListener('click', openScheduleManager);
    $('#sched-wk-pills').addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      state.schedMgrWk = Number(p.dataset.wk);
      loadSchedMgrSelection();
    });
    $('#sched-slot-pills').addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      state.schedMgrSlot = p.dataset.slot;
      loadSchedMgrSelection();
    });
    $('#sched-mgr-search').addEventListener('input', renderSchedMgrGrid);
    $('#sched-mgr-grid').addEventListener('change', (e) => {
      const chk = e.target.closest('.sched-mgr-chk');
      if (!chk) return;
      if (chk.checked) state.schedMgrSelected.add(chk.value);
      else state.schedMgrSelected.delete(chk.value);
      renderSchedMgrGrid();
    });
    $('#btn-save-sched-mgr').addEventListener('click', async () => {
      const key = `${state.schedMgrWk}_${state.schedMgrSlot}`;
      const names = Array.from(state.schedMgrSelected);
      try {
        const res = await api('/api/schedule-templates', 'PUT', { key, names });
        state.db = res.db;
        loadSlotRoster(false);
        showToast(`✅ 已儲存【週${WK[state.schedMgrWk]} ${state.schedMgrSlot}】預設排班（${names.length} 位）！`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    // Click suspension chip in monthly strip -> jump straight to that date!
    $('#att-month-suspensions').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-jump-date]');
      if (!chip) return;
      $('#entry-date').value = chip.dataset.jumpDate;
      loadSlotRoster(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Picker filters for temporary add-on
    $('#picker-search').addEventListener('input', renderClientChips);
    $('#picker-owner-filter').addEventListener('change', renderClientChips);
    $('#picker-source-pills').addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      $$('#picker-source-pills .pill').forEach((x) => x.classList.remove('active'));
      p.classList.add('active');
      state.pickerSource = p.dataset.val;
      renderClientChips();
    });

    // Click client chip -> toggle temporary add-on in current slot roster
    $('#client-chip-grid').addEventListener('click', (e) => {
      const chip = e.target.closest('.client-chip');
      if (!chip) return;
      const name = chip.dataset.name;
      const idx = state.rosterItems.findIndex((s) => s.name === name);
      if (idx >= 0) {
        if (!state.rosterItems[idx].isDefault) state.rosterItems.splice(idx, 1);
        else state.rosterItems[idx].status = state.rosterItems[idx].status === 'absent' ? 'present' : 'absent';
      } else {
        const dEntry = parseDateInput($('#entry-date').value);
        const exToday = dEntry ? state.enriched.find((r) => r.year === dEntry.year && r.month === dEntry.month && r.day === dEntry.day && r.name === name) : null;
        if (exToday) {
          showToast(`⚠️ 「${name}」在 ${dEntry.month}/${dEntry.day} 已登錄過出席（${exToday.timeSlot}），同一天不可重複登錄！若需修改請直接編輯下方出席紀錄。`, 'error');
          return;
        }
        const defSt = $('#addon-default-status').value || 'present';
        state.rosterItems.push({ name, status: defSt, isDefault: false, alreadyLogged: false });
      }
      renderSlotRoster();
      renderClientChips();
    });

    // Submit batch attendance from active roster items
    $('#btn-submit-batch').addEventListener('click', async () => {
      const subBtn = $('#btn-submit-batch');
      if (subBtn.disabled) return;
      const d = parseDateInput($('#entry-date').value);
      const slot = $('#entry-slot-custom').value.trim();
      const items = state.rosterItems
        .filter((x) => x.status !== 'absent' && x.status !== '請假')
        .map((x) => ({ name: x.name, note: x.status === 'present' ? '' : x.status }));
      const leaves = state.rosterItems
        .filter((x) => x.status === '請假')
        .map((x) => ({ name: x.name }));
      if (!d) return showToast('請選擇出席日期', 'error');
      if (!slot) return showToast('請填寫使用時段', 'error');
      if (items.length === 0 && leaves.length === 0) return showToast('請至少保留一位出席或請假個案', 'error');

      subBtn.disabled = true;
      try {
        setLoading(true, '正在儲存出席與請假紀錄...');
        const res = await api('/api/records/batch', 'POST', {
          year: d.year, month: d.month, day: d.day, timeSlot: slot, items, leaves,
        });
        state.db = res.db;
        state.attMonth = d.yearMonth;
        state.billMonth = d.yearMonth;
        state.msMonth = d.yearMonth;
        state.wkMonth = d.yearMonth;
        if (items.length > 0) state.dirtyMonths.add(d.yearMonth);
        renderAll();
        const parts = [];
        if (res.added) parts.push(`新增 ${res.added} 筆出席`);
        if (res.updated) parts.push(`更新 ${res.updated} 筆今日狀態`);
        if (res.removedForLeave) parts.push(`撤銷原出席 ${res.removedForLeave} 筆並改記請假`);
        if (res.addedLeaves) parts.push(`登錄 ${res.addedLeaves} 筆請假`);
        if (res.skipped) parts.push(`自動略過 ${res.skipped} 筆同日重複`);
        showToast(`✅ ${parts.length ? parts.join('、') : '已完成同步'}！月結、每週出席與記帳單皆已同步更新。`);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
        renderSlotRoster();
      }
    });

    // Monthly / Weekly / Daily attendance table nav & filters
    $('#att-range-pills')?.addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      state.attRangeMode = p.dataset.range || 'month';
      if (state.attRangeMode === 'week') state.attWeekIdx = -1;
      renderAttendanceMonth();
    });
    $('#att-month-select').addEventListener('change', (e) => {
      state.attMonth = e.target.value;
      state.attWeekIdx = -1;
      renderAttendanceMonth();
    });
    $('#btn-prev-month').addEventListener('click', () => {
      const months = getAvailableMonths();
      const idx = months.indexOf(state.attMonth);
      if (idx < months.length - 1) { state.attMonth = months[idx + 1]; state.attWeekIdx = -1; renderAttendanceMonth(); }
    });
    $('#btn-next-month').addEventListener('click', () => {
      const months = getAvailableMonths();
      const idx = months.indexOf(state.attMonth);
      if (idx > 0) { state.attMonth = months[idx - 1]; state.attWeekIdx = -1; renderAttendanceMonth(); }
    });
    $('#att-week-select')?.addEventListener('change', (e) => {
      state.attWeekIdx = Number(e.target.value);
      renderAttendanceMonth();
    });
    $('#btn-prev-week')?.addEventListener('click', () => {
      if (state.attWeekIdx > 0) { state.attWeekIdx--; renderAttendanceMonth(); }
      else {
        const months = getAvailableMonths();
        const idx = months.indexOf(state.attMonth);
        if (idx < months.length - 1) {
          state.attMonth = months[idx + 1];
          const wks = getWeeksOfMonth(Number(state.attMonth.slice(0, 4)), Number(state.attMonth.slice(4, 6)));
          state.attWeekIdx = wks.length - 1;
          renderAttendanceMonth();
        }
      }
    });
    $('#btn-next-week')?.addEventListener('click', () => {
      const wks = getWeeksOfMonth(Number(state.attMonth.slice(0, 4)), Number(state.attMonth.slice(4, 6)));
      if (state.attWeekIdx < wks.length - 1) { state.attWeekIdx++; renderAttendanceMonth(); }
      else {
        const months = getAvailableMonths();
        const idx = months.indexOf(state.attMonth);
        if (idx > 0) {
          state.attMonth = months[idx - 1];
          state.attWeekIdx = 0;
          renderAttendanceMonth();
        }
      }
    });
    function shiftAttDay(delta) {
      const cur = state.attDayIso || new Date().toISOString().slice(0, 10);
      const dt = new Date(cur + 'T00:00:00');
      dt.setDate(dt.getDate() + delta);
      state.attDayIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      state.attMonth = toYM(dt.getFullYear(), dt.getMonth() + 1);
      renderAttendanceMonth();
    }
    $('#att-day-input')?.addEventListener('change', (e) => {
      state.attDayIso = e.target.value;
      const dp = parseDateInput(state.attDayIso);
      if (dp) state.attMonth = dp.yearMonth;
      renderAttendanceMonth();
    });
    $('#btn-prev-day')?.addEventListener('click', () => shiftAttDay(-1));
    $('#btn-next-day')?.addEventListener('click', () => shiftAttDay(1));
    $('#btn-today-day')?.addEventListener('click', () => {
      const now = new Date();
      state.attDayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      state.attMonth = toYM(now.getFullYear(), now.getMonth() + 1);
      renderAttendanceMonth();
    });
    $('#att-sort-order')?.addEventListener('change', (e) => {
      state.attSortOrder = e.target.value === 'asc' ? 'asc' : 'desc';
      renderAttendanceMonth();
    });
    $('#att-search').addEventListener('input', renderAttendanceMonth);
    $('#att-source-filter').addEventListener('change', renderAttendanceMonth);
    $('#att-owner-filter').addEventListener('change', renderAttendanceMonth);
    $('#btn-att-export-excel')?.addEventListener('click', exportAttendanceDetailExcel);

    // Edit / Delete attendance row
    $('#att-table-body').addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-edit-rec]');
      if (editBtn) return openEditRecordModal(editBtn.dataset.editRec);

      const delBtn = e.target.closest('[data-del-rec]');
      if (delBtn) {
        const rec = state.enriched.find((x) => x.id === delBtn.dataset.delRec);
        if (!rec) return;
        if (!confirm(`確定要刪除「${rec.month}/${rec.day} ${rec.name}（${rec.timeSlot}）」這筆出席紀錄嗎？`)) return;
        try {
          const res = await api(`/api/records/${encodeURIComponent(rec.id)}`, 'DELETE');
          state.db = res.db;
          state.dirtyMonths.add(rec.yearMonth);
          renderAll();
          showToast('已刪除該筆出席紀錄，累計次數與金額已自動重算。');
        } catch (err) { showToast(err.message, 'error'); }
      }
    });

    $('#btn-save-edit-rec').addEventListener('click', async () => {
      const id = $('#edit-rec-id').value;
      const d = parseDateInput($('#edit-rec-date').value);
      const slot = $('#edit-rec-slot').value.trim();
      const name = $('#edit-rec-name').value;
      const note = $('#edit-rec-note').value;
      if (!d || !slot || !name) return showToast('請填寫完整欄位', 'error');
      try {
        const res = await api(`/api/records/${encodeURIComponent(id)}`, 'PUT', {
          year: d.year, month: d.month, day: d.day, timeSlot: slot, name, note,
        });
        const prevRec = state.enriched.find((x) => x.id === id);
        if (prevRec) state.dirtyMonths.add(prevRec.yearMonth);
        state.dirtyMonths.add(d.yearMonth);
        state.db = res.db;
        closeModal('modal-edit-rec');
        renderAll();
        showToast('✅ 已儲存修改並重新計算累計次數與費用。');
      } catch (err) { showToast(err.message, 'error'); }
    });

    // Stats & Monthly Settlement controls
    $$('#stat-view-pills .pill').forEach((p) => {
      p.addEventListener('click', () => switchStatView(p.dataset.statView));
    });
    $('#ms-month-select').addEventListener('change', (e) => {
      state.msMonth = e.target.value;
      renderMonthlySettlement();
    });
    $('#btn-ms-prev').addEventListener('click', () => {
      const months = getAvailableMonths();
      const idx = months.indexOf(state.msMonth);
      if (idx < months.length - 1) { state.msMonth = months[idx + 1]; renderMonthlySettlement(); }
    });
    $('#btn-ms-next').addEventListener('click', () => {
      const months = getAvailableMonths();
      const idx = months.indexOf(state.msMonth);
      if (idx > 0) { state.msMonth = months[idx - 1]; renderMonthlySettlement(); }
    });
    $('#ms-detail-search').addEventListener('input', renderMonthlySettlement);
    $('#ms-detail-source').addEventListener('change', renderMonthlySettlement);
    $('#ms-detail-owner').addEventListener('change', renderMonthlySettlement);
    $('#ms-person-search').addEventListener('input', renderMonthlySettlement);
    $('#ms-overview-year').addEventListener('change', renderMonthlyOverview);
    $('#ms-overview-body').addEventListener('click', (e) => {
      const vw = e.target.closest('[data-ov-view]');
      if (vw) {
        state.msMonth = vw.dataset.ovView;
        renderMonthlySettlement();
        switchStatView('monthly');
        return;
      }
      const ex = e.target.closest('[data-ov-export]');
      if (ex) {
        exportMonthlyExcel('single', ex.dataset.ovExport);
      }
    });
    $('#btn-ms-export-single').addEventListener('click', () => exportMonthlyExcel('single', state.msMonth));
    $('#btn-ms-export-full').addEventListener('click', () => exportMonthlyExcel('full', state.msMonth));
    $('#btn-ms-print').addEventListener('click', printMonthlySettlement);

    // Weekly attendance stats controls
    $('#wk-month-select').addEventListener('change', (e) => {
      state.wkMonth = e.target.value;
      renderWeeklyStats();
    });
    $('#btn-wk-prev').addEventListener('click', () => {
      const months = getAvailableMonths();
      const idx = months.indexOf(state.wkMonth);
      if (idx < months.length - 1) { state.wkMonth = months[idx + 1]; renderWeeklyStats(); }
    });
    $('#btn-wk-next').addEventListener('click', () => {
      const months = getAvailableMonths();
      const idx = months.indexOf(state.wkMonth);
      if (idx > 0) { state.wkMonth = months[idx - 1]; renderWeeklyStats(); }
    });
    $('#wk-summary-body').addEventListener('change', (e) => {
      const inp = e.target.closest('.wk-range-input');
      if (!inp) return;
      const idx = Number(inp.dataset.wkIdx);
      const data = buildWeeklyMonthData(state.wkMonth);
      const next = [...data.weekRanges];
      next[idx] = inp.value.trim();
      state.wkCustomRanges[state.wkMonth] = next;
      renderWeeklyStats();
    });
    $('#btn-wk-reset-ranges').addEventListener('click', () => {
      delete state.wkCustomRanges[state.wkMonth];
      renderWeeklyStats();
      showToast('已還原為系統預設週次日期區間');
    });
    $('#btn-wk-export').addEventListener('click', exportWeeklyExcel);
    $('#btn-wk-print').addEventListener('click', printWeeklyStats);
    $('#chk-wk-only-active').addEventListener('change', renderWeeklyStats);
    $('#wk-matrix-search').addEventListener('input', renderWeeklyStats);
    $('#wk-matrix-source').addEventListener('change', renderWeeklyStats);
    $('#wk-matrix-owner').addEventListener('change', renderWeeklyStats);

    ['#stat-year', '#stat-month', '#stat-source', '#stat-owner'].forEach((s) => $(s).addEventListener('change', renderStats));
    $('#stat-person-search').addEventListener('input', renderStats);
    $('#btn-export-csv').addEventListener('click', downloadStatsCsv);

    // Billing tab (All Facility Personal Monthly Statements)
    $('#bill-month-select').addEventListener('change', (e) => {
      state.billMonth = e.target.value;
      state.billResident = '';
      renderBilling();
    });
    $('#bill-source-pills')?.addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      state.billSourceFilter = p.dataset.bsrc || 'all';
      state.billResident = '';
      renderBilling();
    });
    $('#bill-search-q')?.addEventListener('input', () => renderBilling());
    $('#bill-resident-list').addEventListener('click', (e) => {
      const card = e.target.closest('[data-bill-res]');
      if (!card) return;
      state.billResident = card.dataset.billRes;
      renderBilling();
    });
    $('#btn-print-one').addEventListener('click', () => printBilling(false));
    $('#btn-print-all').addEventListener('click', () => printBilling(true));
    $('#btn-export-billing').addEventListener('click', async () => {
      const exportPdf = $('#chk-export-pdf').checked;
      const sf = state.billSourceFilter || 'all';
      const scopeLbl = sf === '行愛住民' ? '行愛住民' : (sf === '外部' ? '外部學員' : '全館');
      try {
        setLoading(true, `正在產出 ${state.billMonth} 自立賦能健康館（${scopeLbl}）個人每月使用明細 (.xlsx${exportPdf ? ' + .pdf' : ''})...`);
        const res = await api('/api/export-billing', 'POST', {
          yearMonth: state.billMonth,
          sourceFilter: sf,
          exportPdf,
          openFolder: true,
        });
        showToast(`✅ 已產出 ${res.residentCount} 位住民記帳單（合計 $${fmtNum(res.totalAmount)}）並已開啟資料夾！`, 'success', 5000);
      } catch (err) {
        showToast(`匯出失敗：${err.message}`, 'error', 6000);
      } finally {
        setLoading(false);
      }
    });

    // Staff / Owner manager actions
    const addOwnerAction = async () => {
      const inp = $('#new-owner-name');
      const name = (inp.value || '').trim();
      if (!name) return showToast('請輸入新主責工作人員姓名', 'error');
      try {
        const res = await api('/api/owners', 'POST', { name });
        state.db = res.db;
        inp.value = '';
        renderAll();
        reloadCaseSystem();
        showToast(`✅ 已新增主責工作人員「${name}」，全系統選單與報表已同步！`);
      } catch (err) { showToast(err.message, 'error', 5000); }
    };
    $('#btn-add-owner')?.addEventListener('click', addOwnerAction);
    $('#new-owner-name')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addOwnerAction(); } });
    $('#owner-mgr-grid')?.addEventListener('click', async (e) => {
      const ren = e.target.closest('[data-rename-owner]');
      if (ren) {
        const oldName = ren.dataset.renameOwner;
        const newName = prompt(`將主責「${oldName}」改名為（所有負責個案會自動連動更新）：`, oldName);
        if (!newName || newName.trim() === oldName) return;
        try {
          const res = await api('/api/owners', 'PUT', { oldName, newName: newName.trim() });
          state.db = res.db;
          renderAll();
          reloadCaseSystem();
          showToast(`✅ 已將「${oldName}」改為「${newName.trim()}」（同步更新 ${res.cascaded} 位個案）`);
        } catch (err) { showToast(err.message, 'error', 5000); }
        return;
      }
      const del = e.target.closest('[data-del-owner]');
      if (del) {
        const name = del.dataset.delOwner;
        if (!confirm(`確定要刪除主責工作人員「${name}」嗎？`)) return;
        try {
          const res = await api('/api/owners', 'DELETE', { name });
          state.db = res.db;
          renderAll();
          reloadCaseSystem();
          showToast(`已刪除主責工作人員「${name}」`);
        } catch (err) { showToast(err.message, 'error', 6000); }
      }
    });

    // Clients tab
    $('#cli-search').addEventListener('input', renderClients);
    $('#cli-status-filter')?.addEventListener('change', renderClients);
    $('#cli-source-filter').addEventListener('change', renderClients);
    $('#cli-owner-filter').addEventListener('change', renderClients);
    $('#btn-add-client').addEventListener('click', () => openNewCaseWizard());
    $('#btn-quick-add-client').addEventListener('click', () => openNewCaseWizard());
    $('#cli-form-source').addEventListener('change', toggleBedRow);

    let csSelectedStatus = 'closed';
    function openClientStatusModal(cliId) {
      const c = (state.db.clients || []).find((x) => x.id === cliId);
      if (!c) return;
      if (c.serviceStatus && c.serviceStatus !== 'active') {
        if (confirm(`「${c.name}」目前為非服務狀態。\n\n按「確定」立即恢復為【✅ 服務中】；\n按「取消」則開啟視窗修改停止服務／結案原因。`)) {
          api('/api/clients/status', 'POST', { id: c.id, serviceStatus: 'active', removeFromSchedule: false })
            .then((res) => { state.db = res.db; renderAll(); showToast(`✅ 「${c.name}」已恢復服務！`); })
            .catch((err) => showToast(err.message, 'error'));
          return;
        }
      }
      $('#cs-cli-id').value = c.id;
      $('#cs-cli-name').textContent = c.name;
      csSelectedStatus = (c.serviceStatus && c.serviceStatus !== 'active') ? c.serviceStatus : 'closed';
      $$('#cs-status-cards [data-cs-st]').forEach((b) => b.classList.toggle('active', b.dataset.csSt === csSelectedStatus));
      if ($('#cs-custom-st')) $('#cs-custom-st').value = c.customStatusLabel || '';
      $('#cs-custom-st-row')?.classList.toggle('hidden', csSelectedStatus !== 'other');
      $('#cs-reason').value = c.closeReason || '';
      $('#cs-date').value = c.closeDate || todayIso();
      $('#cs-note').value = c.closeNote || '';
      $('#cs-rm-sched').checked = true;
      openModal('modal-client-status');
    }
    $('#cs-status-cards')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cs-st]');
      if (!b) return;
      csSelectedStatus = b.dataset.csSt;
      $$('#cs-status-cards [data-cs-st]').forEach((x) => x.classList.toggle('active', x === b));
      $('#cs-custom-st-row')?.classList.toggle('hidden', csSelectedStatus !== 'other');
      if (csSelectedStatus === 'other') setTimeout(() => $('#cs-custom-st')?.focus(), 30);
    });
    $('#cs-reason-chips')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cs-r]');
      if (!b) return;
      if (b.dataset.csR === '__CUSTOM__') {
        $('#cs-reason').value = '';
        $('#cs-reason').placeholder = '請手動輸入其他原因...';
        $('#cs-reason').focus();
      } else {
        $('#cs-reason').value = b.dataset.csR;
      }
    });
    $('#btn-save-cli-status')?.addEventListener('click', async () => {
      const id = $('#cs-cli-id').value;
      const customSt = ($('#cs-custom-st')?.value || '').trim();
      if (csSelectedStatus === 'other' && !customSt) {
        $('#cs-custom-st')?.focus();
        return showToast('請手動輸入自訂狀態名稱', 'error');
      }
      const reason = $('#cs-reason').value.trim();
      if (!reason) { $('#cs-reason').focus(); return showToast('請選擇或手動輸入原因', 'error'); }
      try {
        const res = await api('/api/clients/status', 'POST', {
          id,
          serviceStatus: csSelectedStatus,
          customStatusLabel: csSelectedStatus === 'other' ? customSt : '',
          closeReason: reason,
          closeDate: $('#cs-date').value || todayIso(),
          closeNote: $('#cs-note').value.trim(),
          removeFromSchedule: $('#cs-rm-sched').checked,
        });
        state.db = res.db;
        closeModal('modal-client-status');
        renderAll();
        reloadCaseSystem();
        const stTxt = csSelectedStatus === 'paused' ? '暫時停止服務' : (csSelectedStatus === 'stopped' ? '停止服務' : (csSelectedStatus === 'other' ? customSt : '結案'));
        showToast(`✅ 已更新為【${stTxt}】（${reason}）！`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    $('#cli-closed-pills')?.addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      closedZoneFilter = p.dataset.cz || 'all';
      $$('#cli-closed-pills .pill').forEach((x) => x.classList.toggle('active', x === p));
      renderClosedClientsZone();
    });
    $('#btn-open-closed-folder')?.addEventListener('click', () => {
      api('/api/cases/open-closed-folder', 'POST', {}).catch(() => {});
    });
    $('#cli-closed-body')?.addEventListener('click', async (e) => {
      const oBtn = e.target.closest('[data-open-case]');
      if (oBtn) return openCaseInSystem(oBtn.dataset.openCase, 'basic');
      const sBtn = e.target.closest('[data-status-cli]');
      if (sBtn) return openClientStatusModal(sBtn.dataset.statusCli);
      const rBtn = e.target.closest('[data-reactivate-cli]');
      if (rBtn) {
        const c = (state.db.clients || []).find((x) => x.id === rBtn.dataset.reactivateCli);
        if (!c || !confirm(`確定要讓「${c.name}」恢復為【服務中】並將個案檔搬回主資料夾嗎？`)) return;
        try {
          const res = await api('/api/clients/status', 'POST', { id: c.id, serviceStatus: 'active', removeFromSchedule: false });
          state.db = res.db;
          renderAll();
          reloadCaseSystem();
          showToast(`✅ 「${c.name}」已恢復服務！`);
        } catch (err) { showToast(err.message, 'error'); }
      }
    });

    $('#cli-deleted-body')?.addEventListener('click', async (e) => {
      const rBtn = e.target.closest('[data-restore-cli]');
      if (!rBtn) return;
      try {
        const res = await api(`/api/clients/deleted/${encodeURIComponent(rBtn.dataset.restoreCli)}/restore`, 'POST', {});
        state.db = res.db;
        renderAll();
        showToast(`↩️ 已將「${res.restored?.name || '個案'}」還原至服務名單！`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    $('#cli-table-body').addEventListener('click', async (e) => {
      const openBtn = e.target.closest('[data-open-case]');
      if (openBtn) return openCaseInSystem(openBtn.dataset.openCase, 'basic');

      const stBtn = e.target.closest('[data-status-cli]');
      if (stBtn) return openClientStatusModal(stBtn.dataset.statusCli);

      const editBtn = e.target.closest('[data-edit-cli]');
      if (editBtn) return openClientModal(editBtn.dataset.editCli);

      const delBtn = e.target.closest('[data-del-cli]');
      if (delBtn) {
        const c = (state.db.clients || []).find((x) => x.id === delBtn.dataset.delCli);
        if (!c) return;
        const reason = window.prompt(`確定要刪除個案「${c.name}」並移入「🗑️ 已刪除個案留底區」嗎？\n\n（所有歷史出席與帳務紀錄都會完整留存，隨時可於留底區一鍵還原）\n請輸入刪除原因（可留空直接按確定）：`, '');
        if (reason === null) return;
        try {
          const url = `/api/clients/${encodeURIComponent(c.id)}` + (reason.trim() ? `?reason=${encodeURIComponent(reason.trim())}` : '');
          const res = await api(url, 'DELETE');
          state.db = res.db;
          renderAll();
          showToast(`🗑️ 已將「${c.name}」移入「已刪除個案留底區」，隨時可還原。`);
        } catch (err) { showToast(err.message, 'error', 5000); }
      }
    });

    $('#btn-save-client').addEventListener('click', async () => {
      const id = $('#cli-edit-id').value;
      const payload = {
        source: $('#cli-form-source').value,
        name: $('#cli-form-name').value.trim(),
        bed: $('#cli-form-source').value === '行愛住民' ? $('#cli-form-bed').value.trim() : '',
        owner: $('#cli-form-owner').value.trim(),
        lineName: $('#cli-form-linename').value.trim(),
        greeting: $('#cli-form-greeting').value.trim(),
        feeMode: $('#cli-form-feemode') ? $('#cli-form-feemode').value : '',
        customFee: ($('#cli-form-feemode')?.value === 'fixed' && $('#cli-form-customfee').value.trim() !== '') ? Number($('#cli-form-customfee').value) : '',
      };
      if (!payload.name) return showToast('請輸入個案姓名', 'error');
      try {
        const res = id
          ? await api(`/api/clients/${encodeURIComponent(id)}`, 'PUT', payload)
          : await api('/api/clients', 'POST', payload);
        state.db = res.db;
        closeModal('modal-client');
        renderAll();
        showToast(id ? `✅ 已更新「${payload.name}」資料` : `✅ 已新增個案「${payload.name}」`);
      } catch (err) { showToast(err.message, 'error', 5000); }
    });

    $('#cli-form-feemode')?.addEventListener('change', () => {
      const row = $('#cli-form-customfee-row');
      if (row) row.style.display = $('#cli-form-feemode').value === 'fixed' ? 'block' : 'none';
    });

    // Attendance self-pay billing mode modal
    let abmDraft = getDefaultBillingRule();
    function renderAbmTiers() {
      const tb = $('#abm-tiers-body');
      if (!tb) return;
      tb.innerHTML = (abmDraft.tiers || []).map((t, i) => `
        <tr>
          <td><input type="number" class="abm-t-from" data-i="${i}" value="${Number(t.from)}" min="1" style="width:76px;" /></td>
          <td><input type="number" class="abm-t-to" data-i="${i}" value="${Number(t.to)}" min="1" style="width:92px;" /></td>
          <td><input type="number" class="abm-t-fee" data-i="${i}" value="${Number(t.fee)}" min="0" step="100" style="width:96px;" /></td>
          <td><input type="text" class="abm-t-lbl" data-i="${i}" value="${esc(t.label || '')}" style="width:150px;" /></td>
          <td class="center"><button type="button" class="btn btn-ghost btn-xs abm-t-del" data-i="${i}" style="color:var(--danger);">✕</button></td>
        </tr>`).join('');
    }
    function refreshAbmUi() {
      $$('#abm-mode-cards .rbm-card').forEach((b) => b.classList.toggle('active', b.dataset.abm === abmDraft.mode));
      $('#abm-panel-tiered')?.classList.toggle('hidden', abmDraft.mode !== 'tiered');
      $('#abm-panel-flat')?.classList.toggle('hidden', abmDraft.mode !== 'flat');
      $('#abm-panel-source')?.classList.toggle('hidden', abmDraft.mode !== 'by_source');
      abmDraft.flatFee = Number($('#abm-flat-fee').value || 0);
      abmDraft.sourceFees = {
        '行愛住民': Number($('#abm-src-res').value || 0),
        '外部': Number($('#abm-src-ext').value || 0),
      };
      abmDraft.rehabSubsidyEnabled = $('#abm-rehab-sub-en').checked;
      abmDraft.rehabSubsidyLimit = Number($('#abm-rehab-lim').value || 0);
      abmDraft.rehabSubsidyFee = Number($('#abm-rehab-fee').value || 0);
      abmDraft.rehabSubsidyStart = $('#abm-rehab-start').value;
      abmDraft.rehabSubsidyEnd = $('#abm-rehab-end').value;

      const sampleRes = [1, 5, 13].map((n) => `<span>行愛第${n}次 → <strong>$${fmtNum(feeForCount(n, { source: '行愛住民' }, abmDraft))}</strong></span>`).join('');
      const sampleExt = [1, 5, 13].map((n) => `<span>外部第${n}次 → <strong>$${fmtNum(feeForCount(n, { source: '外部' }, abmDraft))}</strong></span>`).join('');
      const subTxt = abmDraft.rehabSubsidyEnabled
        ? `<div style="margin-top:6px;color:#5b21b6;">🏥 社區復健計畫核定個案（共 ${state.rehabApprovedSet.size} 人）於 ${abmDraft.rehabSubsidyStart || '不限'}～${abmDraft.rehabSubsidyEnd || '不限'} 前 ${abmDraft.rehabSubsidyLimit} 次自付額 <strong>$${fmtNum(abmDraft.rehabSubsidyFee)}</strong></div>`
        : '';
      $('#abm-preview').innerHTML = `
        <div style="font-weight:700;margin-bottom:6px;">⚡ 即時試算預覽：</div>
        <div class="rehab-sim-chips">${sampleRes}</div>
        <div class="rehab-sim-chips" style="margin-top:5px;">${sampleExt}</div>
        ${subTxt}
      `;
    }
    function openAttBillingModal() {
      const r = getBillingRule();
      abmDraft = JSON.parse(JSON.stringify(r));
      $('#abm-flat-fee').value = abmDraft.flatFee ?? 2500;
      $('#abm-src-res').value = abmDraft.sourceFees?.['行愛住民'] ?? 2200;
      $('#abm-src-ext').value = abmDraft.sourceFees?.['外部'] ?? 2500;
      $('#abm-rehab-sub-en').checked = !!abmDraft.rehabSubsidyEnabled;
      $('#abm-rehab-lim').value = abmDraft.rehabSubsidyLimit ?? 12;
      $('#abm-rehab-fee').value = abmDraft.rehabSubsidyFee ?? 0;
      $('#abm-rehab-start').value = abmDraft.rehabSubsidyStart || '2026-09-29';
      $('#abm-rehab-end').value = abmDraft.rehabSubsidyEnd || '2026-11-30';
      renderAbmTiers();
      refreshAbmUi();
      openModal('modal-att-billing-mode');
    }
    $('#abm-mode-cards')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-abm]');
      if (!b) return;
      abmDraft.mode = b.dataset.abm;
      refreshAbmUi();
    });
    $('#btn-abm-add-tier')?.addEventListener('click', () => {
      const last = (abmDraft.tiers || [])[abmDraft.tiers.length - 1];
      const nextFrom = last ? Math.min(9999, Number(last.from) + 1) : 1;
      abmDraft.tiers.push({ from: nextFrom, to: 9999, fee: 2000, label: '新階梯' });
      renderAbmTiers();
      refreshAbmUi();
    });
    $('#abm-tiers-body')?.addEventListener('input', (e) => {
      const i = Number(e.target.dataset.i);
      if (isNaN(i) || !abmDraft.tiers[i]) return;
      if (e.target.classList.contains('abm-t-from')) abmDraft.tiers[i].from = Number(e.target.value || 1);
      if (e.target.classList.contains('abm-t-to')) abmDraft.tiers[i].to = Number(e.target.value || 9999);
      if (e.target.classList.contains('abm-t-fee')) abmDraft.tiers[i].fee = Number(e.target.value || 0);
      if (e.target.classList.contains('abm-t-lbl')) abmDraft.tiers[i].label = e.target.value;
      refreshAbmUi();
    });
    $('#abm-tiers-body')?.addEventListener('click', (e) => {
      const del = e.target.closest('.abm-t-del');
      if (!del) return;
      if (abmDraft.tiers.length <= 1) return showToast('至少須保留 1 個階梯級距', 'error');
      abmDraft.tiers.splice(Number(del.dataset.i), 1);
      renderAbmTiers();
      refreshAbmUi();
    });
    ['#abm-flat-fee','#abm-src-res','#abm-src-ext','#abm-rehab-sub-en','#abm-rehab-lim','#abm-rehab-fee','#abm-rehab-start','#abm-rehab-end'].forEach((id) => {
      $(id)?.addEventListener('input', refreshAbmUi);
      $(id)?.addEventListener('change', refreshAbmUi);
    });
    $('#btn-abm-reset')?.addEventListener('click', () => {
      abmDraft = getDefaultBillingRule();
      $('#abm-flat-fee').value = abmDraft.flatFee;
      $('#abm-src-res').value = abmDraft.sourceFees['行愛住民'];
      $('#abm-src-ext').value = abmDraft.sourceFees['外部'];
      $('#abm-rehab-sub-en').checked = false;
      $('#abm-rehab-lim').value = 12;
      $('#abm-rehab-fee').value = 0;
      renderAbmTiers();
      refreshAbmUi();
    });
    $('#btn-abm-save')?.addEventListener('click', async () => {
      refreshAbmUi();
      try {
        const res = await api('/api/billing-rule', 'PUT', abmDraft);
        state.db = res.db;
        state.rehabApprovedSet = new Set(res.rehabApprovedNames || []);
        closeModal('modal-att-billing-mode');
        renderAll();
        showToast('✅ 自費計費模式已更新，所有月結統計與記帳單金額已同步重算！');
      } catch (err) { showToast(`儲存失敗：${err.message}`, 'error', 5000); }
    });

    // Global person-history link click & quick tags
    document.body.addEventListener('click', (e) => {
      if (e.target.closest('.btn-open-att-billing')) { openAttBillingModal(); return; }
      const qt = e.target.closest('.qtag');
      if (qt) { $(qt.dataset.fill).value = qt.dataset.val; renderNoticePreview(); return; }

      const lnk = e.target.closest('[data-person]');
      if (lnk) openPersonModal(lnk.dataset.person);

      const closeBtn = e.target.closest('[data-close]');
      if (closeBtn) closeModal(closeBtn.dataset.close);
      if (e.target.classList.contains('modal-backdrop')) {
        e.target.closest('.modal').classList.add('hidden');
      }
    });

    // Notice & LINE Event Bindings
    $('#mode-pills').addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      $$('#mode-pills .pill').forEach((x) => x.classList.remove('active'));
      p.classList.add('active');
      state.noticeMode = p.dataset.mode;
      $('#sec-holiday-mode').classList.toggle('hidden', state.noticeMode !== 'holiday');
      $('#sec-reschedule-mode').classList.toggle('hidden', state.noticeMode !== 'reschedule');
      if (state.noticeMode === 'reschedule') {
        $('#inp-title').value = '自立賦能健康館\n課程時間異動公告';
        $('#inp-wish').value = '祝大家平安健康！😊';
        $('#inp-docx-name').value = '自立賦能健康館課程異動公告';
      } else {
        $('#inp-title').value = '自立賦能健康館｜停課公告';
        $('#inp-wish').value = '也祝大家佳節愉快、平安健康！😊';
        $('#inp-docx-name').value = '自立賦能健康館國定假日停課公告';
      }
      renderNoticePreview();
    });

    $('#holiday-year-sel').addEventListener('change', renderHolidayChips);
    $('#holiday-chips').addEventListener('click', (e) => {
      const chip = e.target.closest('.hchip');
      if (!chip) return;
      const date = chip.dataset.hdate;
      const label = chip.dataset.hname;
      if (state.suspendRows.some((r) => r.date === date)) return showToast(`${date} 已在停課清單中`, 'error', 2000);
      state.suspendRows.push({ date, label, slot: '整天停課' });
      state.suspendRows.sort((a, b) => a.date.localeCompare(b.date));
      $('#inp-docx-name').value = `自立賦能健康館${Number(date.slice(5, 7))}月國定假日停課公告`;
      renderSuspendRows();
    });

    $('#btn-add-date-row').addEventListener('click', () => {
      state.suspendRows.push({ date: todayIso(), label: '', slot: '整天停課' });
      if ($('#chk-notice-autosort')?.checked) sortSuspendRows('asc');
      renderSuspendRows();
    });
    $('#btn-sort-date-asc')?.addEventListener('click', () => {
      sortSuspendRows('asc');
      renderSuspendRows();
      showToast('⬆️ 已依日期由早到晚排序');
    });
    $('#btn-sort-date-desc')?.addEventListener('click', () => {
      sortSuspendRows('desc');
      renderSuspendRows();
      showToast('⬇️ 已依日期由晚到早排序');
    });
    const updateRowFromDom = (e) => {
      const rowEl = e.target.closest('.srow');
      if (!rowEl) return;
      const idx = Number(rowEl.dataset.ridx);
      state.suspendRows[idx].date = rowEl.querySelector('.sr-date').value;
      state.suspendRows[idx].label = rowEl.querySelector('.sr-label').value;
      state.suspendRows[idx].slot = rowEl.querySelector('.sr-slot').value;
      if (e.type === 'change' && e.target.classList.contains('sr-date') && $('#chk-notice-autosort')?.checked) {
        sortSuspendRows('asc');
        renderSuspendRows();
        return;
      }
      renderNoticePreview();
    };
    $('#suspend-rows').addEventListener('input', updateRowFromDom);
    $('#suspend-rows').addEventListener('change', updateRowFromDom);
    $('#suspend-rows').addEventListener('click', (e) => {
      const rowEl = e.target.closest('.srow');
      if (!rowEl) return;
      const idx = Number(rowEl.dataset.ridx);
      if (e.target.closest('.sr-up') && idx > 0) {
        const tmp = state.suspendRows[idx - 1];
        state.suspendRows[idx - 1] = state.suspendRows[idx];
        state.suspendRows[idx] = tmp;
        renderSuspendRows();
        return;
      }
      if (e.target.closest('.sr-down') && idx < state.suspendRows.length - 1) {
        const tmp = state.suspendRows[idx + 1];
        state.suspendRows[idx + 1] = state.suspendRows[idx];
        state.suspendRows[idx] = tmp;
        renderSuspendRows();
        return;
      }
      if (!e.target.closest('.sr-del')) return;
      state.suspendRows.splice(idx, 1);
      renderSuspendRows();
    });

    [
      '#inp-reason', '#chk-no-makeup', '#inp-no-makeup', '#inp-resched-reason',
      '#inp-orig-date', '#inp-orig-slot', '#inp-new-date', '#inp-new-slot',
      '#inp-resched-note', '#inp-title', '#inp-greeting', '#inp-wish',
      '#inp-signature', '#sel-poster-style', '#inp-docx-name'
    ].forEach((sel) => {
      $(sel)?.addEventListener('input', () => { renderNoticePreview(); autoSaveNoticeDraftLocal(); });
      $(sel)?.addEventListener('change', () => { renderNoticePreview(); autoSaveNoticeDraftLocal(); });
    });

    // Save / Reset / Load / Delete Notice Drafts
    $('#btn-save-notice-draft')?.addEventListener('click', async () => {
      const snap = captureNoticeFormState();
      const defName = snap.docxName || (snap.mode === 'reschedule' ? `課程異動草稿_${todayIso()}` : `停課公告草稿_${todayIso()}`);
      const existing = state.currentNoticeDraftId
        ? (state.db?.noticeDrafts || []).find((x) => x.id === state.currentNoticeDraftId)
        : null;
      const entered = prompt('請輸入這份暫存草稿的名稱（方便日後辨識與載入）：', existing ? existing.name : defName);
      if (entered === null) return;
      const name = entered.trim() || defName;
      let targetId = '';
      if (existing && name === existing.name) {
        targetId = existing.id;
      }
      try {
        const res = await api('/api/notice-drafts', 'POST', { ...snap, id: targetId, name });
        state.db = res.db;
        state.currentNoticeDraftId = res.draft.id;
        autoSaveNoticeDraftLocal();
        renderNoticeDrafts();
        showToast(`💾 已暫存草稿「${name}」！（下次開啟系統可一鍵載入繼續編輯）`);
      } catch (err) {
        showToast(`暫存失敗：${err.message}`, 'error');
      }
    });

    $('#btn-reset-notice-draft')?.addEventListener('click', () => {
      if (!confirm('確定要清空目前編輯中的停課日期與內容，開一份全新公告嗎？（已儲存到下方清單的草稿不會受影響）')) return;
      state.currentNoticeDraftId = '';
      state.suspendRows = [];
      $('#inp-reason').value = '因應國定假日';
      $('#chk-no-makeup').checked = true;
      $('#inp-no-makeup').value = '⚠️ 本次停課不提供補課，造成不便，敬請見諒。';
      $('#inp-title').value = '自立賦能健康館｜停課公告';
      $('#inp-greeting').value = '親愛的學員及家屬您好：';
      $('#inp-wish').value = '也祝大家佳節愉快、平安健康！😊';
      $('#inp-signature').value = '自立賦能健康館 敬上';
      $('#sel-poster-style').value = 'classic';
      try { localStorage.removeItem(NOTICE_AUTOSAVE_KEY); } catch {}
      renderSuspendRows();
      renderNoticeDrafts();
      showToast('🧹 已清空為全新空白公告');
    });

    $('#notice-drafts-list')?.addEventListener('click', async (e) => {
      const ld = e.target.closest('[data-load-ndraft]');
      if (ld) {
        const d = (state.db?.noticeDrafts || []).find((x) => x.id === ld.dataset.loadNdraft);
        if (!d) return;
        state.currentNoticeDraftId = d.id;
        applyNoticeFormState(d);
        autoSaveNoticeDraftLocal();
        renderNoticeDrafts();
        showToast(`📥 已載入草稿「${d.name}」繼續編輯！`);
        return;
      }
      const del = e.target.closest('[data-del-ndraft]');
      if (del && confirm('確定要刪除這份暫存草稿嗎？')) {
        try {
          const res = await api(`/api/notice-drafts/${encodeURIComponent(del.dataset.delNdraft)}`, 'DELETE');
          state.db = res.db;
          if (state.currentNoticeDraftId === del.dataset.delNdraft) state.currentNoticeDraftId = '';
          renderNoticeDrafts();
          showToast('🗑️ 已刪除草稿');
        } catch (err) {
          showToast(`刪除失敗：${err.message}`, 'error');
        }
      }
    });

    $('#btn-print-notice').addEventListener('click', async () => {
      if ($('#chk-auto-sync-sus').checked) await syncNoticeSuspensionsToDb(true);
      renderNoticePreview();
      $('#print-container').innerHTML = $('#poster-preview').outerHTML;
      window.print();
    });

    $('#btn-export-docx').addEventListener('click', async () => {
      const { titleLines, bodyLines } = buildNoticeData();
      const fileName = $('#inp-docx-name').value.trim();
      try {
        if ($('#chk-auto-sync-sus').checked) await syncNoticeSuspensionsToDb(true);
        const res = await api('/api/export-docx', 'POST', { fileName, titleLines, bodyLines, openFolder: true });
        showToast(`✅ 已匯出 Word 公告並同步停課日到出席行事曆：${res.fileName}`, 'success', 4500);
      } catch (err) { showToast(`匯出失敗：${err.message}`, 'error', 5000); }
    });

    $('#btn-sync-sus-now').addEventListener('click', () => syncNoticeSuspensionsToDb(false));

    $('#synced-sus-list').addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-sus]');
      if (!del) return;
      try {
        const res = await api(`/api/suspensions/${encodeURIComponent(del.dataset.delSus)}`, 'DELETE');
        state.db = res.db;
        renderSyncedSuspensionsList();
        renderMonthlySuspensionsBar();
        loadSlotRoster(false);
        showToast('已從出席行事曆移除該停課日');
      } catch (err) { showToast(err.message, 'error'); }
    });

    $('#btn-open-notice-folder').addEventListener('click', () => api('/api/open-notice-folder', 'POST', {}).catch(() => {}));

    $('#btn-goto-line').addEventListener('click', async () => {
      if ($('#chk-auto-sync-sus').checked) await syncNoticeSuspensionsToDb(true);
      syncNoticeToLineMessage();
      const affected = getAffectedClientIds();
      state.lineSelectedIds = new Set(affected);
      state.lineFocusId = null;
      renderLineWorkbench();
      $$('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'line'));
      $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-line'));
      showToast(`已帶入停課公告並同步停課日，自動勾選 ${affected.length} 位受停課影響的活躍學員！`);
    });

    $('#btn-sync-from-notice').addEventListener('click', () => { syncNoticeToLineMessage(); showToast('已同步最新公告文案！'); });
    $('#chk-personalize').addEventListener('change', renderLineWorkbench);
    $('#line-msg-body').addEventListener('input', renderLineWorkbench);
    $('#line-filter-q').addEventListener('input', renderLineWorkbench);
    $('#line-filter-owner').addEventListener('change', renderLineWorkbench);

    // LINE Mode Switcher: Smart Auto-Reply vs Notice vs Christmas Blessing
    $('#line-mode-pills')?.addEventListener('click', async (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      state.lineMode = p.dataset.lmode || 'notice';
      $$('#line-mode-pills .pill').forEach((x) => x.classList.toggle('active', x === p));
      const isSmart = state.lineMode === 'smart';
      const isXmas = state.lineMode === 'christmas';
      $('#line-smart-wrap')?.classList.toggle('hidden', !isSmart);
      $('#tab-line .line-grid')?.classList.toggle('hidden', isSmart);
      $('#line-panel-notice')?.classList.toggle('hidden', isXmas || isSmart);
      $('#line-panel-christmas')?.classList.toggle('hidden', !isXmas);
      $('#xmas-mode-hint')?.classList.toggle('hidden', !isXmas);
      if (isSmart) {
        if (window.LineSmart && typeof window.LineSmart.open === 'function') window.LineSmart.open();
      } else if (isXmas && !state.christmasConfig) {
        await loadChristmasRecaps(false);
      } else {
        renderLineWorkbench();
      }
    });
    $('#btn-xmas-refresh')?.addEventListener('click', () => loadChristmasRecaps(true));
    ['#xmas-webapp-url', '#xmas-opening', '#xmas-closing', '#xmas-sender', '#xmas-year'].forEach((sel) => {
      $(sel)?.addEventListener('input', () => { updateChristmasUrlStatus(); renderLineWorkbench(); });
    });
    $('#xmas-include-stats')?.addEventListener('change', renderLineWorkbench);
    $('#btn-save-xmas-cfg')?.addEventListener('click', async () => {
      try {
        const res = await api('/api/christmas/config', 'PUT', {
          webAppUrl: $('#xmas-webapp-url').value.trim(),
          openingText: $('#xmas-opening').value.trim(),
          closingText: $('#xmas-closing').value.trim(),
          senderName: $('#xmas-sender').value.trim(),
          yearLabel: $('#xmas-year').value.trim(),
          includeStatsInLine: $('#xmas-include-stats').checked,
        });
        state.christmasConfig = res.config;
        updateChristmasUrlStatus();
        renderLineWorkbench();
        showToast('💾 已儲存聖誕祝福與雲端網頁設定！');
      } catch (err) { showToast(err.message, 'error'); }
    });
    $('#btn-open-xmas-wizard')?.addEventListener('click', async () => {
      if (!state.christmasGasFiles.codeGs) await loadChristmasRecaps(false);
      openModal('modal-xmas-deploy');
    });
    $('#btn-open-xmas-pkg-dir')?.addEventListener('click', () => api('/api/christmas/open-package-folder', 'POST', {}).catch(() => {}));
    $('#btn-copy-gas-code')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(state.christmasGasFiles.codeGs || '');
        showToast('📋 已複製 Code.gs！請貼到 script.google.com 的程式碼.gs 中。');
      } catch { showToast('複製失敗，請改由桌面套件資料夾開啟 Code.gs 複製', 'error'); }
    });
    $('#btn-copy-gas-html')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(state.christmasGasFiles.indexHtml || '');
        showToast('📋 已複製 Index.html！請貼到 script.google.com 新增的 Index.html 中。');
      } catch { showToast('複製失敗，請改由桌面套件資料夾開啟 Index.html 複製', 'error'); }
    });

    $('#btn-sel-affected').addEventListener('click', () => {
      const ids = getAffectedClientIds();
      state.lineSelectedIds = new Set(ids);
      state.lineFocusId = null;
      renderLineWorkbench();
      showToast(`🎯 已自動勾選 ${ids.length} 位受本次停課時段影響的活躍學員！`);
    });
    $('#btn-sel-active').addEventListener('click', () => {
      state.lineSelectedIds = new Set((state.db.clients || []).filter((c) => (state.scheduleByName.get(c.name) || {}).active).map((c) => c.id));
      renderLineWorkbench();
    });
    $('#btn-sel-ext').addEventListener('click', () => {
      state.lineSelectedIds = new Set((state.db.clients || []).filter((c) => c.source === '外部' && (state.scheduleByName.get(c.name) || {}).active).map((c) => c.id));
      renderLineWorkbench();
    });
    $('#btn-sel-res').addEventListener('click', () => {
      state.lineSelectedIds = new Set((state.db.clients || []).filter((c) => c.source === '行愛住民' && (state.scheduleByName.get(c.name) || {}).active).map((c) => c.id));
      renderLineWorkbench();
    });
    $('#btn-sel-all').addEventListener('click', () => {
      state.lineSelectedIds = new Set((state.db.clients || []).map((c) => c.id));
      renderLineWorkbench();
    });
    $('#btn-sel-none').addEventListener('click', () => { state.lineSelectedIds.clear(); renderLineWorkbench(); });
    $('#btn-reset-sent').addEventListener('click', () => {
      if (!confirm('要清除目前的「已發送」標記，重新開始發送嗎？')) return;
      state.lineSentMap = {}; saveLineSentLocal(); renderLineWorkbench();
    });

    $('#line-queue-body').addEventListener('change', (e) => {
      const chk = e.target.closest('.q-chk');
      if (!chk) return;
      if (chk.checked) state.lineSelectedIds.add(chk.dataset.cid);
      else state.lineSelectedIds.delete(chk.dataset.cid);
      renderLineWorkbench();
    });
    $('#line-queue-body').addEventListener('click', (e) => {
      const tog = e.target.closest('[data-toggle-sent]');
      if (tog) {
        const id = tog.dataset.toggleSent;
        if (state.lineSentMap[id]) delete state.lineSentMap[id];
        else state.lineSentMap[id] = nowTimeStr();
        saveLineSentLocal(); renderLineWorkbench(); return;
      }
      const xp = e.target.closest('[data-xmas-preview]');
      if (xp) {
        const c = (state.db.clients || []).find((x) => x.id === xp.dataset.xmasPreview);
        if (c) window.open(buildChristmasUrlForClient(c, true), '_blank');
        return;
      }
      const desk = e.target.closest('[data-send-desktop]');
      if (desk) {
        const c = (state.db.clients || []).find((x) => x.id === desk.dataset.sendDesktop);
        if (c) triggerLineSend(c, true, true); return;
      }
      const cp = e.target.closest('[data-send-copy]');
      if (cp) {
        const c = (state.db.clients || []).find((x) => x.id === cp.dataset.sendCopy);
        if (c) triggerLineSend(c, false, true);
      }
    });

    $('#btn-save-campaign').addEventListener('click', async () => {
      const selected = (state.db.clients || []).filter((c) => state.lineSelectedIds.has(c.id));
      const sent = selected.filter((c) => state.lineSentMap[c.id]);
      if (!sent.length) return showToast('目前還沒有任何已發送的對象喔！', 'error');
      const title = $('#inp-docx-name').value.trim() || $('#inp-title').value.trim();
      try {
        const res = await api('/api/campaigns', 'POST', {
          title, summary: `${sent.length}/${selected.length} 位已通知`,
          message: $('#line-msg-body').value, sentCount: sent.length, totalCount: selected.length,
          sentNames: sent.map((c) => c.name),
        });
        state.db = res.db;
        renderCampaigns();
        showToast(`✅ 已儲存本次發送紀錄（共通知 ${sent.length} 位）！`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    $('#campaign-list').addEventListener('click', async (e) => {
      const ld = e.target.closest('[data-load-camp]');
      if (ld) {
        const cp = (state.db.campaigns || []).find((x) => x.id === ld.dataset.loadCamp);
        if (cp) {
          $('#line-msg-body').value = cp.message || '';
          $$('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'line'));
          $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-line'));
          renderLineWorkbench();
          showToast('已載入該次歷史文案到 LINE 工作台！');
        }
        return;
      }
      const del = e.target.closest('[data-del-camp]');
      if (del && confirm('確定要刪除此筆發送紀錄嗎？')) {
        const res = await api(`/api/campaigns/${encodeURIComponent(del.dataset.delCamp)}`, 'DELETE');
        state.db = res.db;
        renderCampaigns();
      }
    });

    // Topbar Excel Sync & Reimport
    $('#btn-sync-excel').addEventListener('click', async () => {
      if (!confirm('將把目前的個案名單（含床號）與出席紀錄同步寫回「每月使用次數〈收費統計表〉_含查詢.xlsx」（會自動先建立備份）。\n\n請確認該 Excel 檔案目前已關閉，是否繼續？')) return;
      try {
        setLoading(true, '正在同步寫回主 Excel（並建立安全備份）...');
        const monthsToSync = state.dirtyMonths.size > 0 ? Array.from(state.dirtyMonths) : [state.attMonth];
        const res = await api('/api/sync-main-excel', 'POST', { yearMonths: monthsToSync });
        state.dirtyMonths.clear();
        showToast(`✅ 已成功同步 ${res.syncedMonths.join(', ')} 與主責清單回主 Excel！`, 'success', 5000);
      } catch (err) {
        showToast(`同步失敗：${err.message}`, 'error', 6500);
      } finally {
        setLoading(false);
      }
    });

    $('#btn-reimport-excel').addEventListener('click', async () => {
      if (!confirm('將從「每月使用次數〈收費統計表〉_含查詢.xlsx」重新匯入所有出席紀錄與名單（目前網站資料會自動備份）。確定繼續嗎？')) return;
      try {
        setLoading(true, '正在從主 Excel 重新匯入資料...');
        const res = await api('/api/reimport-excel', 'POST', {});
        state.db = res.db;
        renderAll();
        showToast(`✅ 已重新匯入 ${res.recordCount} 筆紀錄、${res.clientCount} 位個案！`);
      } catch (err) {
        showToast(`匯入失敗：${err.message}`, 'error', 6000);
      } finally {
        setLoading(false);
      }
    });

    $('#btn-shutdown-server')?.addEventListener('click', async () => {
      if (!confirm('確定要安全關閉背景執行中的整合系統嗎？\n（下次要使用時，再雙擊資料夾裡的「★自立賦能健康館整合系統」捷徑即可重新啟動）')) return;
      try {
        await api('/api/shutdown', 'POST', {});
        showToast('✅ 背景系統已安全關閉，您可以直接關閉此網頁分頁。', 'success', 8000);
        const pill = $('#line-status-pill');
        if (pill) { pill.textContent = '⏹ 系統已關閉'; pill.classList.remove('online'); }
      } catch (err) {
        showToast('系統已停止或無法連線。', 'error');
      }
    });
  }

  // ==================== INIT ====================
  async function init() {
    $('#entry-date').value = todayIso();
    $('#inp-orig-date').value = '2026-12-23';
    $('#inp-new-date').value = '2026-12-24';
    loadLineSentLocal();
    renderHolidayChips();
    const restored = restoreNoticeAutoSaveLocal();
    if (!restored) renderSuspendRows();
    state._noticeReady = true;
    syncNoticeToLineMessage();
    bindEvents();
    try {
      setLoading(true, '正在載入資料...');
      const res = await api('/api/state');
      state.db = res.db;
      state.config = res.config;
      state.lineRunning = !!res.lineRunning;
      state.rehabApprovedSet = new Set(res.rehabApprovedNames || []);
      state.rehabClientMap = res.rehabClientMap || {};
      const pill = $('#line-status-pill');
      if (state.lineRunning) {
        pill.textContent = '🟢 電腦版 LINE 執行中';
        pill.classList.add('online');
      } else {
        pill.textContent = '⚪ 未偵測到電腦版 LINE';
      }
      renderAll();
      loadHomeLiveMeta();
    } catch (err) {
      showToast(`載入失敗：${err.message}`, 'error', 8000);
    } finally {
      setLoading(false);
    }
  }

  // Expose safe cross-module hooks for line_smart.js
  window.__showAppToast = showToast;
  window.__getActiveClientsForSmart = () => (state.db && state.db.clients ? state.db.clients : [])
    .filter((c) => c.status !== 'closed' && c.status !== 'stopped')
    .map((c) => c.name);
  window.__syncDbFromExternal = (newDb) => {
    if (!newDb) return;
    state.db = newDb;
    renderAll();
  };

  init();
})();
