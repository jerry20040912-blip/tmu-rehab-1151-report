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
    customText: '',
    customPlan: null,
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

function parseSlotDurationHours(slot, fallbackHours = 3) {
  const s = String(slot || '').trim();
  const m = s.match(/(\d{1,2}):?(\d{2})\s*[-~～至到]\s*(\d{1,2}):?(\d{2})/);
  if (m) {
    const mins = (Number(m[3]) * 60 + Number(m[4])) - (Number(m[1]) * 60 + Number(m[2]));
    if (mins > 0 && mins <= 1440) return Math.round((mins / 60) * 100) / 100;
  }
  return fallbackHours;
}

function getSlotPeriod(slot) {
  const s = String(slot || '').trim();
  const m = s.match(/^(\d{1,2})/);
  if (m) return Number(m[1]) < 12 ? 'am' : 'pm';
  if (/上午|早/.test(s)) return 'am';
  if (/下午|午|晚/.test(s)) return 'pm';
  return 'am';
}

function computeCustomPlanFee(plan, ctx = {}) {
  if (!plan || !Array.isArray(plan.groups) || !plan.groups.length) return 0;
  const src = String(ctx.source || '');
  const cumCnt = Math.max(1, Number(ctx.cumCount || 1));
  const monthIdx = Math.max(1, Number(ctx.monthIndex || 1));
  const monthBilledSoFar = Math.max(0, Number(ctx.monthBilledSoFar || 0));
  const timeSlot = String(ctx.timeSlot || '0900-1200');
  const isoDate = String(ctx.isoDate || '');
  const slotPeriod = getSlotPeriod(timeSlot);
  let dow = -1;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const parts = isoDate.split('-').map(Number);
    dow = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
  }

  let matchedGroup = null;
  for (const g of plan.groups) {
    if (!g) continue;
    const m = g.match || {};
    const mSrc = String(m.source || 'all').trim();
    if (mSrc && mSrc !== 'all') {
      if (mSrc === '行愛' || mSrc === '行愛住民') {
        if (src !== '行愛住民' && src !== '行愛') continue;
      } else if (mSrc === '外部' || mSrc === '外部學員') {
        if (src !== '外部') continue;
      } else if (src !== mSrc) continue;
    }
    const mSlot = String(m.slot || 'all').trim().toLowerCase();
    if (mSlot && mSlot !== 'all' && mSlot !== slotPeriod) continue;
    const mWk = String(m.weekday || 'all').trim().toLowerCase();
    if (mWk === 'weekend' && dow >= 1 && dow <= 5) continue;
    if (mWk === 'weekday' && (dow === 0 || dow === 6)) continue;
    matchedGroup = g;
    break;
  }
  if (!matchedGroup) matchedGroup = plan.groups[0];
  if (!matchedGroup) return 0;

  const gType = String(matchedGroup.type || 'per_visit').trim().toLowerCase();
  const activeCnt = matchedGroup.countScope === 'month' ? monthIdx : cumCnt;
  const firstFree = Number(matchedGroup.firstFreeCount || 0);
  const discountPct = Number(matchedGroup.discountPct || 100);
  const monthlyCap = Number(matchedGroup.monthlyCap || 0);

  if (gType === 'free') return 0;
  if (firstFree > 0 && activeCnt <= firstFree) return 0;

  let rawFee = 0;
  if (gType === 'monthly_flat') {
    const mFee = Number(matchedGroup.monthlyFee || 0);
    const incV = Number(matchedGroup.includedVisits || 0);
    const extV = Number(matchedGroup.extraVisitFee || 0);
    if (monthIdx === 1) rawFee = mFee;
    else if (incV > 0 && monthIdx > incV) rawFee = extV;
    else rawFee = 0;
  } else if (gType === 'package') {
    const pSize = Math.max(1, Number(matchedGroup.packageSize || 10));
    const pFee = Number(matchedGroup.packageFee || 0);
    if (matchedGroup.packageSpread) {
      rawFee = Math.round(pFee / pSize);
    } else {
      const effIdx = Math.max(1, activeCnt - firstFree);
      rawFee = ((effIdx - 1) % pSize === 0) ? pFee : 0;
    }
  } else if (gType === 'hourly') {
    const hRate = Number(matchedGroup.hourlyRate || 0);
    const defH = Number(matchedGroup.defaultHours || 3) || 3;
    const hrs = parseSlotDurationHours(timeSlot, defH);
    rawFee = Math.round(hrs * hRate);
  } else {
    let foundTier = null;
    for (const t of (matchedGroup.tiers || [])) {
      if (!t) continue;
      if (activeCnt >= Number(t.from) && activeCnt <= Number(t.to)) { foundTier = Number(t.fee); break; }
    }
    if (foundTier !== null) rawFee = foundTier;
    else if (matchedGroup.slotFees && Number(matchedGroup.slotFees[slotPeriod]) > 0) rawFee = Number(matchedGroup.slotFees[slotPeriod]);
    else rawFee = Number(matchedGroup.defaultFee || 0);
  }

  if (discountPct > 0 && discountPct !== 100 && rawFee > 0) {
    rawFee = Math.round(rawFee * (discountPct / 100));
  }
  rawFee = Math.max(0, rawFee);
  if (monthlyCap > 0 && rawFee > 0) {
    const remain = Math.max(0, monthlyCap - monthBilledSoFar);
    if (rawFee > remain) rawFee = remain;
  }
  return Math.round(rawFee);
}

function getClientMonthStats(name, ym) {
  let count = 0;
  let billed = 0;
  (state.enriched || []).forEach((r) => {
    if (r.name === name && r.yearMonth === ym) {
      count += 1;
      billed += Number(r.fee || 0);
    }
  });
  return { count, billed };
}

function feeForCount(cnt, cl = null, ruleOverride = null, ctx = null) {
  const rule = ruleOverride || getBillingRule();
  if (cl) {
    if (cl.feeMode === 'free') return 0;
    if (cl.feeMode === 'fixed' && cl.customFee !== undefined && cl.customFee !== null && String(cl.customFee) !== '') {
      return Math.max(0, Number(cl.customFee) || 0);
    }
  }
  if (rule.mode === 'custom_text' && rule.customPlan) {
    return computeCustomPlanFee(rule.customPlan, {
      source: (cl && cl.source) || (ctx && ctx.source) || '',
      cumCount: cnt,
      monthIndex: (ctx && ctx.monthIndex) || 1,
      monthBilledSoFar: (ctx && ctx.monthBilledSoFar) || 0,
      timeSlot: (ctx && ctx.timeSlot) || '0900-1200',
      isoDate: (ctx && ctx.isoDate) || '',
    });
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
  if (rule.mode === 'custom_text' && rule.customPlan) {
    const sum = rule.customPlan.summary || rule.customText || '自訂文字敘述計費';
    html = `<span class="badge badge-ext" title="${esc(rule.customText || sum)}">✍️ 自訂規則：${esc(sum)}</span>`;
  } else if (rule.mode === 'flat') {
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
  let resp;
  try {
    resp = await fetch(url, opts);
  } catch (netErr) {
    throw new Error('本機系統後台已斷線，無法儲存！請重新啟動系統（或雙擊桌面「★自立賦能健康館整合系統」）後再試一次。');
  }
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
  const monthIdxMap = new Map();
  const monthBilledMap = new Map();
  const rehabUsed = new Map();
  const rule = getBillingRule();
  state.enriched = sorted.map((r) => {
    const prev = cum.get(r.name) || 0;
    const cnt = prev + 1;
    cum.set(r.name, cnt);
    const ymKey = `${r.name}|${r.yearMonth}`;
    const mIdx = (monthIdxMap.get(ymKey) || 0) + 1;
    monthIdxMap.set(ymKey, mIdx);
    const mBilled = monthBilledMap.get(ymKey) || 0;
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
          fee = Math.max(0, Number(rule.rehabSubsidyFee || 0)); feeTag = '專案特約';
        }
      }
    }
    if (fee === null) {
      fee = feeForCount(cnt, cl, rule, {
        monthIndex: mIdx,
        monthBilledSoFar: mBilled,
        timeSlot: r.timeSlot || '0900-1200',
        isoDate,
      });
    }
    monthBilledMap.set(ymKey, mBilled + Number(fee || 0));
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

function safeRun(label, fn) {
  try {
    return fn();
  } catch (err) {
    console.error(`[SafeBoundary:${label}]`, err);
    showToast(`⚠️「${label}」區塊顯示異常（其他功能仍可正常使用）：${err.message || err}`, 'error', 5000);
    return undefined;
  }
}

let __heartbeatTimer = null;
async function checkServerHeartbeat(showNoticeIfDown = false) {
  if (location.protocol === 'file:' || !!window.__TIEA_DEMO_MODE__ || document.querySelector('.topbar-actions')?.textContent?.includes('示範沙盒')) {
    return true;
  }
  const pill = $('.topbar-autosave-pill');
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const tid = ctrl ? setTimeout(() => ctrl.abort(), 2500) : null;
  try {
    const resp = await fetch('/api/health', { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
    if (tid) clearTimeout(tid);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const j = await resp.json();
    state.lineRunning = !!j.lineRunning;
    if (pill) {
      pill.classList.remove('is-offline');
      pill.textContent = '🟢 所有修改已自動存檔';
      pill.title = '每次點名、修改名單或編輯個案資料都會立即自動存檔';
    }
    return true;
  } catch (_) {
    if (tid) clearTimeout(tid);
    if (pill) {
      pill.classList.add('is-offline');
      pill.textContent = '🔴 後台已斷線（點此恢復）';
      pill.title = '目前連不到本機後台，請點此查看恢復步驟';
    }
    if (showNoticeIfDown) {
      showToast('❌ 本機後台已斷線：請打開「桌面\\【個案系統】」，雙擊「★自立賦能健康館整合系統」重開即可恢復！', 'error', 7000);
    }
    return false;
  }
}

function startServerHeartbeat() {
  if (__heartbeatTimer) clearInterval(__heartbeatTimer);
  const pill = $('.topbar-autosave-pill');
  if (pill && !pill.__hbBound) {
    pill.__hbBound = true;
    pill.addEventListener('click', () => {
      if (pill.classList.contains('is-offline')) checkServerHeartbeat(true);
    });
  }
  __heartbeatTimer = setInterval(() => {
    checkServerHeartbeat(false);
  }, 10000);
}

