(() => {
  'use strict';

  const WK = ['日', '一', '二', '三', '四', '五', '六'];
  const Q_INNO = [
    '1. 設備、空間、環境、地點滿意度',
    '2. 整體性服務滿意度',
    '3. 專業人員服務技術熟練度',
    '4. 專業人員衛教指導滿意度',
    '5. 專業人員服務態度親切度',
  ];
  const Q_CARE = [
    '1. 課程主題符合照顧需求',
    '2. 居家運動內容清楚易理解',
    '3. 運動方式具實際可操作性',
    '4. 講師專業度與說明清楚度',
    '5. 講師能適切回應照顧者疑問',
  ];
  const SCORE_OPTS = [
    { v: 5, l: '非常滿意 (5)' },
    { v: 4, l: '滿意 (4)' },
    { v: 3, l: '普通 (3)' },
    { v: 2, l: '不滿意 (2)' },
    { v: 1, l: '非常不滿意 (1)' },
  ];

  const st = {
    db: null,
    an: null,
    view: 'dashboard',
    rosterStatus: 'all',
    rosterSearch: '',
    rosterSource: '',
    selectedClients: new Set(),
    sessMonth: '',
    sessTrack: 'all',
    claimMonth: 'all',
    editSessApp: new Set(),
    editSessOth: new Set(),
    rsvScores: [5, 5, 5, 5, 5],
    loaded: false,
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const localIsoDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const localYm = (d = new Date()) => localIsoDate(d).slice(0, 7);

  function esc(v) {
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtNum(n) {
    return Number(n || 0).toLocaleString('zh-TW');
  }
  function isoToRoc(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || '';
    const y = Number(iso.slice(0, 4)) - 1911;
    return `${y}/${iso.slice(5, 7)}/${iso.slice(8, 10)}`;
  }
  function weekdayOf(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
    const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
    return isNaN(d) ? '' : WK[d.getDay()];
  }
  function ageOf(dob) {
    if (!dob || !/^\d{4}-\d{2}-\d{2}/.test(dob)) return '';
    const [y, m, d] = dob.slice(0, 10).split('-').map(Number);
    const now = new Date();
    let a = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
    return a;
  }
  function slotLabel(slot) {
    return String(slot || '').includes('13') ? '下午 13:30-16:30' : '上午 09:00-12:00';
  }
  function calcFee(appCnt, track, siteType, customFee = null, cfgOverride = null) {
    if (customFee !== null && customFee !== undefined && String(customFee).trim() !== '') {
      const cf = Number(customFee);
      if (!isNaN(cf)) return Math.max(0, cf);
    }
    const cfg = cfgOverride || (st.db && st.db.config) || {};
    if (appCnt <= 0) return 0;
    const base = Number(cfg.baseFeePerSession ?? 4000);
    const mode = cfg.billingMode || 'threshold_deduct';

    if (track === 'care_support') {
      const careBase = cfg.careSupportFee !== undefined && cfg.careSupportFee !== '' ? Number(cfg.careSupportFee) : base;
      if (mode === 'fixed_session') return careBase;
      if (mode === 'per_visit') {
        const pv = Number(cfg.perVisitFee ?? 1200);
        const cap = Number(cfg.perVisitMaxCap ?? 0);
        const raw = appCnt * pv;
        return cap > 0 ? Math.min(cap, raw) : raw;
      }
      const minP = Number(cfg.minApprovedInnovative ?? 3);
      const pen = Number(cfg.penaltyPerShortfallInnovative ?? 500);
      return Math.max(0, Math.min(careBase, careBase - pen * Math.max(0, minP - appCnt)));
    }

    if (mode === 'fixed_session') {
      return Number(cfg.fixedSessionFee ?? base);
    }
    if (mode === 'per_visit') {
      const pv = Number(cfg.perVisitFee ?? 1200);
      const cap = Number(cfg.perVisitMaxCap ?? 0);
      const raw = appCnt * pv;
      return cap > 0 ? Math.min(cap, raw) : raw;
    }

    let minP = Number(cfg.minApprovedInnovative ?? 3);
    let pen = Number(cfg.penaltyPerShortfallInnovative ?? 500);
    if (mode === 'dementia_deduct' || (mode === 'threshold_deduct' && String(siteType || '').includes('失智'))) {
      minP = Number(cfg.minApprovedDementia ?? 8);
      pen = Number(cfg.penaltyPerShortfallDementia ?? 500);
    } else if (mode === 'general_deduct' || (mode === 'threshold_deduct' && /關懷|巷弄/.test(String(siteType || '')))) {
      minP = Number(cfg.minApprovedGeneral ?? 10);
      pen = Number(cfg.penaltyPerShortfallGeneral ?? 200);
    }
    return Math.max(0, Math.min(base, base - pen * Math.max(0, minP - appCnt)));
  }

  function billingModeSummary(cfg) {
    const mode = cfg.billingMode || 'threshold_deduct';
    const base = Number(cfg.baseFeePerSession ?? 4000);
    const capTxt = Number(cfg.maxApprovedVisitsPerClient ?? 12) > 0
      ? `｜每人核定上限 <strong>${cfg.maxApprovedVisitsPerClient} 次</strong>${cfg.enforceVisitCapInClaim ? '（超限不計入核銷人數）' : '（僅於附件6自動標註）'}`
      : '';
    if (mode === 'fixed_session') {
      return `<strong>📌 固定單場定額模式：</strong>有核定個案即固定給付 <strong>$${fmtNum(cfg.fixedSessionFee ?? base)}</strong>／場（照顧支持 $${fmtNum(cfg.careSupportFee ?? base)}／場）${capTxt}`;
    }
    if (mode === 'per_visit') {
      const cap = Number(cfg.perVisitMaxCap ?? 0);
      return `<strong>👤 依核定人次計費模式：</strong>每核定 1 人次 <strong>$${fmtNum(cfg.perVisitFee ?? 1200)}</strong>${cap > 0 ? `（單場上限 $${fmtNum(cap)}）` : '（無單場上限）'}${capTxt}`;
    }
    if (mode === 'dementia_deduct') {
      return `<strong>🧠 失智據點門檻扣款模式：</strong>滿額 <strong>$${fmtNum(base)}</strong>，核定至少 <strong>${cfg.minApprovedDementia ?? 8} 人</strong>，少 1 人扣 $${fmtNum(cfg.penaltyPerShortfallDementia ?? 500)}${capTxt}`;
    }
    if (mode === 'general_deduct') {
      return `<strong>🏘️ 一般社區／巷弄據點模式：</strong>滿額 <strong>$${fmtNum(base)}</strong>，核定至少 <strong>${cfg.minApprovedGeneral ?? 10} 人</strong>，少 1 人扣 $${fmtNum(cfg.penaltyPerShortfallGeneral ?? 200)}${capTxt}`;
    }
    return `<strong>📜 創新復能門檻扣款模式（原契約）：</strong>每場滿額 <strong>$${fmtNum(base)}</strong>（核定至少 <strong>${cfg.minApprovedInnovative ?? 3} 人</strong>）；未達每少 1 人扣 <strong>$${fmtNum(cfg.penaltyPerShortfallInnovative ?? 500)}</strong>${capTxt}`;
  }

  function toast(msg, type = 'success') {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast ${type}`;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 3600);
  }
  function setLoading(on, text = '處理中，請稍候...') {
    const el = $('#loading-overlay');
    if (!el) return;
    const tx = $('#loading-text');
    if (tx) tx.textContent = text;
    el.classList.toggle('hidden', !on);
  }
  function openM(id) {
    const m = document.getElementById(id);
    if (m) m.classList.remove('hidden');
  }
  function closeM(id) {
    const m = document.getElementById(id);
    if (m) m.classList.add('hidden');
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function loadState(minVisits, minDays) {
    const mv = minVisits ?? Number($('#rehab-min-visits')?.value || 3);
    const md = minDays ?? Number($('#rehab-min-days')?.value || 28);
    const res = await api(`/api/rehab/state?minVisits=${mv}&minDays=${md}`);
    st.db = res.db;
    st.an = res.analytics;
    st.loaded = true;
    populateMonthSelectors();
    populateDatalists();
    renderAll();
  }

  function populateMonthSelectors() {
    const months = new Set((st.an?.monthly || []).map((m) => m.month));
    const curYm = localYm();
    months.add(curYm);
    const sorted = Array.from(months).sort().reverse();
    if (!st.sessMonth || !months.has(st.sessMonth)) {
      st.sessMonth = sorted.includes('2026-11') ? '2026-11' : (sorted[0] || curYm);
    }

    const selSess = $('#rehab-sess-month');
    if (selSess) {
      selSess.innerHTML =
        `<option value="all">全部月份</option>` +
        sorted.map((ym) => {
          const ry = Number(ym.slice(0, 4)) - 1911;
          return `<option value="${ym}" ${ym === st.sessMonth ? 'selected' : ''}>${ry}年${Number(ym.slice(5, 7))}月 (${ym})</option>`;
        }).join('');
      selSess.value = st.sessMonth;
    }

    const selClaim = $('#rehab-claim-month');
    if (selClaim) {
      selClaim.innerHTML =
        `<option value="all">全期彙總</option>` +
        sorted.map((ym) => {
          const ry = Number(ym.slice(0, 4)) - 1911;
          return `<option value="${ym}" ${ym === st.claimMonth ? 'selected' : ''}>${ry}年${Number(ym.slice(5, 7))}月 (${ym})</option>`;
        }).join('');
      selClaim.value = st.claimMonth;
    }
  }

  function populateDatalists() {
    const rdl = $('#rehab-roster-datalist');
    if (rdl && st.db) {
      rdl.innerHTML = (st.db.roster || []).map((r) => `<option value="${esc(r.name)}"></option>`).join('');
    }
    const tdl = $('#rs-topic-list');
    if (tdl && st.db?.config?.weeklyTopics) {
      tdl.innerHTML = st.db.config.weeklyTopics.map((t) => `<option value="${esc(t)}"></option>`).join('');
    }
  }

  function renderAll() {
    if (!st.db || !st.an) return;
    const cfg = st.db.config || {};
    $('#rehab-plan-title').textContent = `🏥 臺北市政府衛生局「${cfg.planName || '115年度社區復健計畫'}」`;
    $('#rehab-plan-meta').textContent = `委託單位：${cfg.contractUnit || ''} ｜ 服務據點：${cfg.siteFullName || ''} ｜ 服務期間：${isoToRoc(cfg.serviceStart)} ～ ${isoToRoc(cfg.serviceEnd)} ｜ 主要治療師：${cfg.defaultTherapist || ''}`;

    renderDashboard();
    renderRoster();
    renderSessions();
    renderClaim();
    renderSurveys();
  }

  // ==================== VIEW 1: DASHBOARD & OUTCOMES ====================
  function renderDashboard() {
    const k = st.an.kpi;
    const dm = st.an.demographics;
    const oc = st.an.outcomes;

    const pctBar = Math.min(100, Number(k.innovativeExecRate || 0));
    $('#rehab-kpi-grid').innerHTML = `
      <div class="rehab-kpi-card teal">
        <div class="rk-label">創新復能辦理場次</div>
        <div class="rk-val">${k.innovativeSessions} <small>/ ${k.targetInnovativeSessions} 場</small></div>
        <div class="rk-bar"><span style="width:${pctBar}%"></span></div>
        <div class="rk-sub">場次執行率 <strong>${k.innovativeExecRate}%</strong> ｜ 平均每場 ${k.innovativeAvgPerSession} 人</div>
      </div>
      <div class="rehab-kpi-card blue">
        <div class="rk-label">服務總人次／核定人次</div>
        <div class="rk-val">${fmtNum(k.innovativeTotalVisits)} <small>人次</small></div>
        <div class="rk-sub">核定 <strong>${fmtNum(k.innovativeApprovedVisits)}</strong> 人次 ｜ 不重複 ${k.innovativeUniqueAll} 人（核定 ${k.innovativeUniqueApproved} 人）</div>
      </div>
      <div class="rehab-kpi-card amber">
        <div class="rk-label">累計可核銷給付總額</div>
        <div class="rk-val">$${fmtNum(k.grandTotalFee)}</div>
        <div class="rk-sub">創新復能 $${fmtNum(k.innovativeTotalFee)} ＋ 照顧支持 $${fmtNum(k.careTotalFee)}</div>
      </div>
      <div class="rehab-kpi-card purple">
        <div class="rk-label">照顧支持課程 & 計畫名冊</div>
        <div class="rk-val">${k.careSessions} <small>/ ${k.targetCareSessions} 場</small></div>
        <div class="rk-sub">照顧支持 ${k.careTotalVisits} 人次 ｜ 名冊共 ${k.rosterTotal} 人（已核定 ${k.rosterApproved}）</div>
      </div>
    `;

    // Monthly table
    const mRows = st.an.monthly || [];
    let totInno = 0, totCare = 0, totV = 0, totAppV = 0, totFee = 0;
    const mHtml = mRows.map((m) => {
      totInno += m.innovativeSessions;
      totCare += m.careSessions;
      totV += m.totalVisits;
      totAppV += m.approvedVisits;
      totFee += m.totalFee;
      const ry = Number(m.month.slice(0, 4)) - 1911;
      const mo = Number(m.month.slice(5, 7));
      return `<tr>
        <td><strong>${ry}年${mo}月</strong></td>
        <td class="num">${m.innovativeSessions} 場</td>
        <td class="num">${m.careSessions} 場</td>
        <td class="num">${m.uniquePeople} 人（核定 ${m.approvedPeople}）</td>
        <td class="num"><strong>${m.approvedVisits}</strong> / ${m.totalVisits}</td>
        <td class="num"><strong>$${fmtNum(m.totalFee)}</strong></td>
      </tr>`;
    }).join('');
    $('#rehab-monthly-body').innerHTML =
      (mHtml || '<tr><td colspan="6" class="center muted">尚無場次紀錄</td></tr>') +
      (mRows.length ? `<tr class="row-total"><td><strong>全期合計</strong></td><td class="num"><strong>${totInno} 場</strong></td><td class="num"><strong>${totCare} 場</strong></td><td class="num"><strong>${k.innovativeUniqueAll} 人</strong></td><td class="num"><strong>${totAppV} / ${totV}</strong></td><td class="num"><strong>$${fmtNum(totFee)}</strong></td></tr>` : '');

    // Demographics bars
    const tot = dm.total || 1;
    $('#rehab-demo-total').textContent = `${dm.total} 人`;
    const barRow = (lbl, cnt, cls = '') => {
      const p = ((cnt / tot) * 100).toFixed(1);
      return `<div class="rd-row">
        <span class="rd-lbl">${lbl}</span>
        <div class="rd-track"><span class="rd-fill ${cls}" style="width:${p}%"></span></div>
        <span class="rd-val">${cnt}人 (${p}%)</span>
      </div>`;
    };
    $('#rehab-demo-bars').innerHTML = `
      <div class="rd-group">
        <div class="rd-title">性別分布</div>
        ${barRow('男性', dm.gender.male, 'blue')}
        ${barRow('女性', dm.gender.female, 'rose')}
      </div>
      <div class="rd-group">
        <div class="rd-title">年齡層分布</div>
        ${barRow('50 歲以下', dm.age.lt50, 'teal')}
        ${barRow('50–64 歲', dm.age.a50_64, 'teal')}
        ${barRow('65–74 歲', dm.age.a65_74, 'teal')}
        ${barRow('75–84 歲', dm.age.a75_84, 'teal')}
        ${barRow('85 歲以上', dm.age.a85p, 'teal')}
      </div>
      <div class="rd-group">
        <div class="rd-title">失能程度分布</div>
        ${barRow('輕度 (CMS 2-3)', dm.disability.mild, 'green')}
        ${barRow('中度 (CMS 4-6)', dm.disability.moderate, 'amber')}
        ${barRow('重度 (CMS 7-8)', dm.disability.severe, 'purple')}
      </div>
    `;

    // Pre/Post Outcomes
    $('#rehab-outcome-sub').textContent = `篩選條件：參與 ≥ ${oc.minVisits} 次且前後測間隔 ≥ ${oc.minDays} 天｜共配對 ${oc.validSampleCount} 位有效樣本（自動讀取個案系統 case_*.json）`;
    $('#rehab-outcomes-body').innerHTML = (oc.metrics || []).map((m) => {
      const impPos = m.avgImprovePct != null && m.avgImprovePct > 0;
      return `<tr>
        <td><strong>${esc(m.label)}</strong> <span class="muted" style="font-size:11px;">(${m.smallerBetter ? '越小越佳' : '越大越佳'})</span></td>
        <td class="num">${m.n} 人</td>
        <td class="num">${m.preAvg != null ? m.preAvg : 'N/A'}</td>
        <td class="num"><strong>${m.postAvg != null ? m.postAvg : 'N/A'}</strong></td>
        <td class="num">${m.improvedRate != null ? `<span class="badge badge-res">${m.improvedRate}% (${m.improvedCount}人)</span>` : 'N/A'}</td>
        <td class="num">${m.avgImprovePct != null ? `<strong style="color:${impPos ? '#059669' : '#d97706'};">${impPos ? '▲ +' : ''}${m.avgImprovePct}%</strong>` : 'N/A'}</td>
      </tr>`;
    }).join('');

    const fmtPair = (pre, post, pct) => {
      if (pre == null || post == null) return '<span class="muted">—</span>';
      const cls = pct > 0 ? 'color:#059669;font-weight:700;' : 'color:#64748b;';
      return `${pre} → <strong>${post}</strong> <span style="font-size:11px;${cls}">(${pct > 0 ? '+' : ''}${pct}%)</span>`;
    };
    const inds = oc.individuals || [];
    $('#rehab-ind-outcomes-body').innerHTML = inds.length
      ? inds.map((ind, idx) => `<tr>
          <td><a href="#" class="rehab-open-case" data-name="${esc(ind.name)}"><strong>${esc(ind.name)}</strong></a></td>
          <td class="num">${ind.visits}</td>
          <td class="num">${fmtPair(ind.tugPre, ind.tugPost, ind.tugPct)}</td>
          <td class="num">${fmtPair(ind.w5Pre, ind.w5Post, ind.w5Pct)}</td>
          <td class="num">${fmtPair(ind.csPre, ind.csPost, ind.csPct)}</td>
          <td class="num">${fmtPair(ind.frPre, ind.frPost, ind.frPct)}</td>
          <td class="num">${fmtPair(ind.adlPre, ind.adlPost, ind.adlPct)}</td>
          <td class="center"><button type="button" class="btn btn-outline btn-xs btn-draft-story" data-idx="${idx}">✨ 帶入案例</button></td>
        </tr>`).join('')
      : '<tr><td colspan="8" class="center muted">目前篩選條件下尚無同時具前後測之個案（可調降最少參與次數或間隔天數）</td></tr>';

    // Stories
    const stories = st.db.stories || [];
    $('#rehab-stories-list').innerHTML = stories.length
      ? stories.map((s) => `
        <div class="rehab-story-card">
          <div class="row-between">
            <strong>${esc(s.alias)} <span class="muted" style="font-weight:400;font-size:12px;">（${esc(s.profile)}）</span></strong>
            <div>
              <button type="button" class="btn btn-ghost btn-xs btn-edit-story" data-id="${esc(s.id)}">編輯</button>
              <button type="button" class="btn btn-ghost btn-xs btn-del-story" data-id="${esc(s.id)}" style="color:var(--danger);">刪除</button>
            </div>
          </div>
          <p><strong>介入前：</strong>${esc(s.beforeText)}</p>
          <p><strong>介入策略：</strong>${esc(s.strategyText)}</p>
          <p><strong>結評成效：</strong>${esc(s.afterText)}</p>
          ${s.quote ? `<p class="rehab-quote">💬「${esc(s.quote)}」</p>` : ''}
        </div>`).join('')
      : '<div class="muted" style="padding:14px;">尚未建立成功案例故事。點選上方「🔎 展開有效樣本個人前後測明細」即可一鍵帶入進步顯著個案的去識別化草稿！</div>';
  }

  // ==================== VIEW 2: ROSTER & SCREENING ====================
  function renderRoster() {
    const list = st.db.roster || [];
    const vcMap = st.an.visitCounts || {};
    const q = st.rosterSearch.trim().toLowerCase();

    const filtered = list.filter((r) => {
      if (st.rosterStatus !== 'all' && r.status !== st.rosterStatus) return false;
      if (st.rosterSource && r.source !== st.rosterSource) return false;
      if (q) {
        const hay = `${r.name} ${r.rehabCode || ''} ${r.note || ''} ${r.district || ''} ${r.phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const appCnt = list.filter((r) => r.status === 'approved').length;
    const pendCnt = list.filter((r) => r.status === 'pending').length;
    const ineligCnt = list.filter((r) => r.status === 'ineligible').length;
    $('#rehab-roster-summary').textContent = `總計 ${list.length} 人 ｜ ✅ 已核定 ${appCnt} 人 ｜ ⏳ 待核定 ${pendCnt} 人 ｜ ⛔ 不符合 ${ineligCnt} 人（目前顯示 ${filtered.length} 筆）`;

    const badgeOf = (s) => {
      if (s === 'approved') return '<span class="badge badge-res">✅ 已核定</span>';
      if (s === 'ineligible') return '<span class="badge badge-danger">⛔ 不符合</span>';
      return '<span class="badge badge-note">⏳ 待核定</span>';
    };

    $('#rehab-roster-body').innerHTML = filtered.length
      ? filtered.map((r) => {
          const checked = st.selectedClients.has(r.name) ? 'checked' : '';
          const a = ageOf(r.dob);
          const vc = vcMap[r.name] || 0;
          return `<tr>
            <td class="center"><input type="checkbox" class="rc-row-chk" data-name="${esc(r.name)}" ${checked} /></td>
            <td><strong>${r.rehabCode ? esc(r.rehabCode) : '<span class="muted">—</span>'}</strong></td>
            <td><a href="#" class="rehab-open-case" data-name="${esc(r.name)}"><strong>${esc(r.name)}</strong></a></td>
            <td><span class="badge ${r.source === '行愛' ? 'badge-res' : 'badge-ext'}">${esc(r.source || '外部')}</span></td>
            <td>${badgeOf(r.status)}</td>
            <td>${esc(r.gender || '—')} ${a !== '' ? `/ ${a}歲` : ''}</td>
            <td>${esc(r.disabilityGrade || '—')}${r.cms ? ` <span class="muted">(CMS ${esc(r.cms)})</span>` : ''}</td>
            <td>${esc(r.city || '')}${esc(r.district || '')}</td>
            <td class="center">
              <span class="rc-chk-pill ${r.screeningDone ? 'on' : ''}" title="初篩表製作">篩</span>
              <span class="rc-chk-pill ${r.screeningSigned ? 'on' : ''}" title="初篩表簽名">簽</span>
              <span class="rc-chk-pill ${r.activityRecordDone ? 'on' : ''}" title="賦能活動實施紀錄表">實</span>
            </td>
            <td class="num"><strong>${vc}</strong></td>
            <td class="muted" style="font-size:12px;max-width:180px;">${esc(r.note || '')}</td>
            <td class="center" style="white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-xs btn-edit-rc" data-name="${esc(r.name)}">✏️ 編輯</button>
              <button type="button" class="btn btn-ghost btn-xs btn-exp-att1-one" data-name="${esc(r.name)}" title="匯出此個案附件1初篩表">🖨️ 附件1</button>
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="12" class="center muted" style="padding:20px;">查無符合條件的計畫個案</td></tr>';
  }

  // ==================== VIEW 3: SESSIONS & SIGN-IN SHEETS ====================
  function renderSessions() {
    const all = st.db.sessions || [];
    const filtered = all.filter((s) => {
      if (st.sessMonth && st.sessMonth !== 'all' && !String(s.date).startsWith(st.sessMonth)) return false;
      if (st.sessTrack !== 'all' && s.track !== st.sessTrack) return false;
      return true;
    }).sort((a, b) => `${a.date}_${a.slot}`.localeCompare(`${b.date}_${b.slot}`));

    const effMap = st.an.effApprovedById || {};
    let sumApp = 0, sumTot = 0, sumFee = 0, fullCnt = 0;
    const baseFull = Number(st.db?.config?.baseFeePerSession ?? 4000);
    filtered.forEach((s) => {
      const ac = effMap[s.id] !== undefined ? Number(effMap[s.id]) : (s.approvedAttendees || []).length;
      const tc = (s.approvedAttendees || []).length + (s.otherAttendees || []).length;
      const f = calcFee(ac, s.track, s.siteType, s.customFee);
      sumApp += ac; sumTot += tc; sumFee += f;
      if (f >= baseFull && ac > 0) fullCnt++;
    });

    $('#rehab-sess-summary').innerHTML = `
      <span class="mini-kpi">顯示場次：<strong>${filtered.length}</strong> 場</span>
      <span class="mini-kpi">滿額達標：<strong>${fullCnt}</strong> 場</span>
      <span class="mini-kpi">核定人次：<strong>${sumApp}</strong> 人次（總參與 ${sumTot} 人次）</span>
      <span class="mini-kpi">預計給付金額：<strong>$${fmtNum(sumFee)}</strong></span>
    `;

    $('#rehab-sessions-body').innerHTML = filtered.length
      ? filtered.map((s) => {
          const appArr = s.approvedAttendees || [];
          const othArr = s.otherAttendees || [];
          const effCnt = effMap[s.id] !== undefined ? Number(effMap[s.id]) : appArr.length;
          const fee = calcFee(effCnt, s.track, s.siteType, s.customFee);
          const hasCustom = s.customFee !== null && s.customFee !== undefined && String(s.customFee).trim() !== '';
          const appBadgeCls = effCnt >= 3 ? 'badge-res' : (effCnt > 0 ? 'badge-amber' : 'badge-danger');
          const trackBadge = s.track === 'care_support'
            ? '<span class="badge badge-purple">照顧支持</span>'
            : '<span class="badge badge-ext">創新復能</span>';
          const namesPreview =
            appArr.map((n) => `<span class="rehab-name-tag app">${esc(n)}</span>`).join('') +
            othArr.map((n) => `<span class="rehab-name-tag oth">${esc(n)}</span>`).join('');
          const attKind = s.track === 'care_support' ? 'att8' : 'att7';
          return `<tr>
            <td style="white-space:nowrap;"><strong>${isoToRoc(s.date)}</strong> <span class="muted">(${weekdayOf(s.date)})</span></td>
            <td style="white-space:nowrap;">${slotLabel(s.slot)}</td>
            <td>${trackBadge}</td>
            <td style="max-width:220px;font-size:13px;">${esc(s.topic || '')}</td>
            <td style="white-space:nowrap;">${esc(s.therapist || '')}</td>
            <td class="num"><span class="badge ${appBadgeCls}">${effCnt} 人</span></td>
            <td class="num">${appArr.length + othArr.length} 人</td>
            <td class="num"><strong>$${fmtNum(fee)}</strong>${hasCustom ? ' <span class="badge badge-amber" style="font-size:10px;">自訂</span>' : ''}</td>
            <td style="max-width:260px;">${namesPreview || '<span class="muted">尚未登錄名單</span>'}</td>
            <td class="center" style="white-space:nowrap;">
              <button type="button" class="btn btn-outline btn-xs btn-edit-sess" data-id="${esc(s.id)}">✏️ 編輯</button>
              <button type="button" class="btn btn-ghost btn-xs btn-exp-sess-signin" data-id="${esc(s.id)}" data-kind="${attKind}" title="匯出此場次簽到表">🖨️ 簽到</button>
              <button type="button" class="btn btn-ghost btn-xs btn-del-sess" data-id="${esc(s.id)}" style="color:var(--danger);">🗑️</button>
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="10" class="center muted" style="padding:20px;">此月份尚無場次，可點選「⚡ 從出席系統同步本月」或「🗓️ 產生次月課表」</td></tr>';
  }

  // ==================== VIEW 4: REIMBURSEMENT / CLAIM (附件5) ====================
  function renderClaim() {
    const cfg = st.db.config || {};
    const effMap = st.an.effApprovedById || {};
    const banner = $('#rehab-rule-banner');
    if (banner) banner.innerHTML = billingModeSummary(cfg);
    const rows = (st.db.sessions || [])
      .filter((s) => (st.claimMonth === 'all' || String(s.date).startsWith(st.claimMonth)) && (s.approvedAttendees || []).length > 0)
      .sort((a, b) => `${a.date}_${a.slot}`.localeCompare(`${b.date}_${b.slot}`));

    const uniqAll = new Set(), uniqApp = new Set();
    let totalVisits = 0, appVisits = 0, totalFee = 0, deductedCnt = 0;
    const fullRef = Number(cfg.baseFeePerSession ?? 4000);
    rows.forEach((s) => {
      const appArr = s.approvedAttendees || [];
      const othArr = s.otherAttendees || [];
      const effCnt = effMap[s.id] !== undefined ? Number(effMap[s.id]) : appArr.length;
      appArr.forEach((n) => { uniqAll.add(n); uniqApp.add(n); });
      othArr.forEach((n) => uniqAll.add(n));
      appVisits += effCnt;
      totalVisits += appArr.length + othArr.length;
      const fee = calcFee(effCnt, s.track, s.siteType, s.customFee);
      totalFee += fee;
      if (fee < fullRef) deductedCnt++;
    });

    $('#rehab-claim-kpis').innerHTML = `
      <div class="rehab-kpi-card blue"><div class="rk-label">本期可請款場次</div><div class="rk-val">${rows.length} <small>場</small></div><div class="rk-sub">滿額 ${rows.length - deductedCnt} 場 ｜ 低於滿額 ${deductedCnt} 場</div></div>
      <div class="rehab-kpi-card teal"><div class="rk-label">不重複服務人數</div><div class="rk-val">${uniqAll.size} <small>人</small></div><div class="rk-sub">其中已核定個案 <strong>${uniqApp.size}</strong> 人</div></div>
      <div class="rehab-kpi-card purple"><div class="rk-label">總服務人次</div><div class="rk-val">${totalVisits} <small>人次</small></div><div class="rk-sub">其中核定計費 <strong>${appVisits}</strong> 人次</div></div>
      <div class="rehab-kpi-card amber"><div class="rk-label">本期核銷請款總金額</div><div class="rk-val">$${fmtNum(totalFee)}</div><div class="rk-sub">製表人：${esc(cfg.preparer || '—')}</div></div>
    `;

    $('#rehab-claim-body').innerHTML = rows.length
      ? rows.map((s, i) => {
          const appArr = s.approvedAttendees || [];
          const effCnt = effMap[s.id] !== undefined ? Number(effMap[s.id]) : appArr.length;
          const fee = calcFee(effCnt, s.track, s.siteType, s.customFee);
          const hasCustom = s.customFee !== null && s.customFee !== undefined && String(s.customFee).trim() !== '';
          const isDeduct = fee < fullRef;
          return `<tr class="${isDeduct ? 'row-warn' : ''}">
            <td class="num">${i + 1}</td>
            <td>${esc(s.siteType || cfg.siteType || '社區據點')}</td>
            <td>${esc(cfg.siteName || '自立賦能健康館')}</td>
            <td>${esc(s.serviceItem || '創新復能服務')}</td>
            <td style="white-space:nowrap;">${isoToRoc(s.date)}</td>
            <td style="white-space:nowrap;">${slotLabel(s.slot)}</td>
            <td>${esc(s.therapist || cfg.defaultTherapist || '')}</td>
            <td class="num"><span class="badge ${isDeduct ? 'badge-amber' : 'badge-res'}">${effCnt} 人</span></td>
            <td class="num"><strong style="color:${isDeduct ? '#b45309' : '#0f766e'};">$${fmtNum(fee)}</strong>${hasCustom ? ' <span class="badge badge-amber" style="font-size:10px;">自訂</span>' : ''}</td>
            <td style="font-size:12px;">${esc(appArr.join('、'))}</td>
          </tr>`;
        }).join('') +
        `<tr class="row-total"><td colspan="7"><strong>合計 ${rows.length} 場次；服務 ${uniqAll.size} 人、${totalVisits} 人次</strong></td><td class="num"><strong>${appVisits}</strong></td><td class="num"><strong>$${fmtNum(totalFee)}</strong></td><td></td></tr>`
      : '<tr><td colspan="10" class="center muted" style="padding:20px;">本期尚無可核銷之核定場次</td></tr>';
  }

  // ==================== VIEW 5: SATISFACTION SURVEYS (附件9/10) ====================
  function renderSurveyQuestions() {
    const type = $('#rsv-type')?.value || 'innovative';
    const qs = type === 'care_support' ? Q_CARE : Q_INNO;
    $('#rsv-questions-box').innerHTML = qs.map((q, idx) => `
      <div class="rsv-q-row">
        <div class="rsv-q-title">${esc(q)}</div>
        <div class="pill-group">
          ${SCORE_OPTS.map((o) => `<button type="button" class="pill rsv-score-btn ${st.rsvScores[idx] === o.v ? 'active' : ''}" data-qi="${idx}" data-v="${o.v}">${o.l}</button>`).join('')}
        </div>
      </div>`).join('');
  }

  function renderSurveys() {
    const sv = st.an.surveys;
    const renderBox = (data, labels, elId) => {
      const el = $(elId);
      if (!el) return;
      if (!data.count) {
        el.innerHTML = '<div class="muted" style="padding:12px;">尚無回收問卷，請於下方登錄問卷結果。</div>';
        return;
      }
      el.innerHTML = `
        <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
          <span>有效回收問卷：<strong>${data.count} 份</strong></span>
          <span class="badge badge-res" style="font-size:14px;">整體平均滿意度 ${data.overallRate}%</span>
        </div>
        ${labels.map((lb, i) => {
          const r = data.qRates[i] ?? 0;
          return `<div class="rd-row"><span class="rd-lbl" style="width:210px;">${esc(lb)}</span><div class="rd-track"><span class="rd-fill green" style="width:${r}%"></span></div><span class="rd-val"><strong>${r}%</strong></span></div>`;
        }).join('')}
      `;
    };
    renderBox(sv.innovative, Q_INNO, '#rehab-survey-inno-stats');
    renderBox(sv.care_support, Q_CARE, '#rehab-survey-care-stats');

    const list = st.db.surveys || [];
    $('#rehab-survey-count-badge').textContent = `${list.length} 份`;
    $('#rehab-surveys-body').innerHTML = list.length
      ? list.slice().reverse().map((x) => `<tr>
          <td>${isoToRoc(x.date)}</td>
          <td><span class="badge ${x.type === 'care_support' ? 'badge-purple' : 'badge-ext'}">${x.type === 'care_support' ? '照顧支持 (附件10)' : '創新復能 (附件9)'}</span></td>
          <td>${esc(x.clientName || '匿名')} <span class="muted">(${esc(x.respondent || '')})</span></td>
          <td class="center">${x.q1}</td><td class="center">${x.q2}</td><td class="center">${x.q3}</td><td class="center">${x.q4}</td><td class="center">${x.q5}</td>
          <td style="font-size:12px;max-width:240px;">${esc(x.comment || '')}</td>
          <td class="center"><button type="button" class="btn btn-ghost btn-xs btn-del-survey" data-id="${esc(x.id)}" style="color:var(--danger);">刪除</button></td>
        </tr>`).join('')
      : '<tr><td colspan="10" class="center muted" style="padding:16px;">尚無問卷紀錄</td></tr>';
  }

  // ==================== MODALS: CLIENT, SESSION, CONFIG, STORY ====================
  function openClientModal(name = '') {
    const r = name ? (st.db.roster || []).find((x) => x.name === name) : null;
    $('#modal-rc-title').textContent = r ? `編輯計畫個案與初篩表：${r.name}` : '➕ 新增社區復健計畫個案';
    $('#rc-orig-name').value = r ? r.name : '';
    $('#rc-name').value = r?.name || '';
    $('#rc-source').value = r?.source || '外部';
    $('#rc-status').value = r?.status || 'pending';
    $('#rc-code').value = r?.rehabCode || '';
    $('#rc-approved-date').value = r?.approvedDate || '';
    $('#rc-grade').value = r?.disabilityGrade || '';
    $('#rc-cms').value = r?.cms || '';
    $('#rc-gender').value = r?.gender || '';
    $('#rc-dob').value = r?.dob || '';
    $('#rc-idnum').value = r?.idNumber || '';
    $('#rc-phone').value = r?.phone || '';
    $('#rc-agent-rel').value = r?.agentRelation || '';
    $('#rc-agent-phone').value = r?.agentPhone || '';
    $('#rc-city').value = r?.city || '台北市';
    $('#rc-district').value = r?.district || '';
    $('#rc-dis-detail').value = r?.hasDisability ? `${r.disabilityCategory || ''} ${r.disabilityLevel || ''}`.trim() : '';
    $('#rc-address').value = r?.address || '';
    $('#rc-reg-address').value = r?.regAddress || '';
    const dSet = new Set(r?.diseases || []);
    $$('#rc-diseases input[type="checkbox"]').forEach((c) => { c.checked = dSet.has(c.value); });
    $('#rc-chk-scr').checked = !!r?.screeningDone;
    $('#rc-chk-sig').checked = !!r?.screeningSigned;
    $('#rc-chk-act').checked = !!r?.activityRecordDone;
    $('#rc-chk-por').checked = r ? r.portraitConsent !== false : true;
    $('#rc-need').value = r?.mainNeed || '延緩生活功能退化及廢用症候群，藉由反覆且具節律之動作練習維持下肢肌力與平衡能力，改善關節活動度，增加行走、如廁及進食等日常活動之參與。';
    $('#rc-note').value = r?.note || '';
    $('#btn-rc-delete').style.display = r ? '' : 'none';
    openM('modal-rehab-client');
  }

  function collectClientPayload() {
    const disTxt = $('#rc-dis-detail').value.trim();
    let disCat = '', disLvl = '';
    if (disTxt) {
      const parts = disTxt.split(/\s+/);
      disCat = parts[0] || '';
      disLvl = parts.slice(1).join(' ');
    }
    return {
      originalName: $('#rc-orig-name').value.trim(),
      name: $('#rc-name').value.trim(),
      source: $('#rc-source').value,
      status: $('#rc-status').value,
      rehabCode: $('#rc-code').value.trim(),
      approvedDate: $('#rc-approved-date').value,
      disabilityGrade: $('#rc-grade').value,
      cms: $('#rc-cms').value.trim(),
      gender: $('#rc-gender').value,
      dob: $('#rc-dob').value,
      idNumber: $('#rc-idnum').value.trim().toUpperCase(),
      phone: $('#rc-phone').value.trim(),
      agentRelation: $('#rc-agent-rel').value.trim(),
      agentPhone: $('#rc-agent-phone').value.trim(),
      city: $('#rc-city').value.trim() || '台北市',
      district: $('#rc-district').value.trim(),
      hasDisability: !!disTxt,
      disabilityCategory: disCat,
      disabilityLevel: disLvl,
      address: $('#rc-address').value.trim(),
      regAddress: $('#rc-reg-address').value.trim(),
      diseases: $$('#rc-diseases input:checked').map((c) => c.value),
      screeningDone: $('#rc-chk-scr').checked,
      screeningSigned: $('#rc-chk-sig').checked,
      activityRecordDone: $('#rc-chk-act').checked,
      portraitConsent: $('#rc-chk-por').checked,
      mainNeed: $('#rc-need').value.trim(),
      note: $('#rc-note').value.trim(),
    };
  }

  function openSessionModal(sessId = '') {
    const cfg = st.db.config || {};
    const s = sessId ? (st.db.sessions || []).find((x) => x.id === sessId) : null;
    $('#modal-rs-title').textContent = s ? `編輯場次：${isoToRoc(s.date)} ${slotLabel(s.slot)}` : '➕ 新增場次／照顧支持課程';
    $('#rs-id').value = s?.id || '';
    $('#rs-track').value = s?.track || 'innovative';
    $('#rs-date').value = s?.date || localIsoDate();
    $('#rs-slot').value = s?.slot || '0900-1200';
    $('#rs-therapist').value = s?.therapist || cfg.defaultTherapist || '林靖婷';
    $('#rs-sitetype').value = s?.siteType || cfg.siteType || '社區據點';
    $('#rs-location').value = s?.location || cfg.siteFullName || '';
    $('#rs-topic').value = s?.topic || (cfg.weeklyTopics?.[0] || '復能主題：站得穩－坐站與重心轉移');
    $('#rs-note').value = s?.note || '';
    $('#rs-customfee').value = (s && s.customFee !== null && s.customFee !== undefined && String(s.customFee) !== '') ? s.customFee : '';
    st.editSessApp = new Set(s?.approvedAttendees || []);
    st.editSessOth = new Set(s?.otherAttendees || []);
    $('#rs-att-search').value = '';
    renderSessionAttendeePicker();
    openM('modal-rehab-session');
  }

  function renderSessionAttendeePicker() {
    const q = ($('#rs-att-search')?.value || '').trim().toLowerCase();
    const roster = (st.db.roster || []).slice().sort((a, b) => {
      const pa = a.status === 'approved' ? 0 : 1;
      const pb = b.status === 'approved' ? 0 : 1;
      return pa - pb || a.name.localeCompare(b.name, 'zh-Hant');
    });
    const cfVal = $('#rs-customfee')?.value?.trim();
    const fee = calcFee(st.editSessApp.size, $('#rs-track').value, $('#rs-sitetype').value, cfVal === '' ? null : cfVal);
    const feeEl = $('#rs-fee-preview');
    feeEl.innerHTML = `已選核定 <strong>${st.editSessApp.size}</strong> 人 ＋ 其他參加 <strong>${st.editSessOth.size}</strong> 人（共 ${st.editSessApp.size + st.editSessOth.size} 人） → 預計給付 <strong style="color:${fee >= 4000 ? '#059669' : '#d97706'};font-size:16px;">$${fmtNum(fee)}</strong>${cfVal !== '' ? '（手動覆寫金額）' : ''}`;

    $('#rs-attendee-picker').innerHTML = roster
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.rehabCode || '').toLowerCase().includes(q))
      .map((r) => {
        const isApp = st.editSessApp.has(r.name);
        const isOth = st.editSessOth.has(r.name);
        const cls = isApp ? 'sel-app' : (isOth ? 'sel-oth' : '');
        const tag = r.status === 'approved' ? (r.rehabCode || '核定') : (r.status === 'ineligible' ? '不符' : '待核');
        return `<button type="button" class="rehab-att-chip ${cls}" data-name="${esc(r.name)}" data-status="${esc(r.status)}">
          <span>${esc(r.name)}</span>
          <small>${esc(tag)}</small>
        </button>`;
      }).join('');
  }

  function openConfigModal() {
    const c = st.db.config || {};
    $('#rcfg-year').value = c.planYear || 115;
    $('#rcfg-planname').value = c.planName || '';
    $('#rcfg-unit').value = c.contractUnit || '';
    $('#rcfg-taxid').value = c.taxId || '';
    $('#rcfg-sitename').value = c.siteName || '';
    $('#rcfg-sitefull').value = c.siteFullName || '';
    $('#rcfg-addr').value = c.siteAddress || '';
    $('#rcfg-therapist').value = c.defaultTherapist || '';
    $('#rcfg-preparer').value = c.preparer || '';
    $('#rcfg-supervisor').value = c.supervisor || '';
    $('#rcfg-director').value = c.director || '';
    $('#rcfg-contact').value = `${c.contactName || ''} ${c.contactPhone || ''}`.trim();
    $('#rcfg-start').value = c.serviceStart || '';
    $('#rcfg-end').value = c.serviceEnd || '';
    $('#rcfg-target-inno').value = c.targetInnovativeSessions || 88;
    $('#rcfg-target-care').value = c.targetCareSupportSessions || 2;
    $('#rcfg-basefee').value = c.baseFeePerSession || 4000;
    $('#rcfg-min-inno').value = c.minApprovedInnovative || 3;
    $('#rcfg-pen-inno').value = c.penaltyPerShortfallInnovative || 500;
    openM('modal-rehab-config');
  }

  function openStoryModal(story = null) {
    $('#rst-id').value = story?.id || '';
    $('#rst-alias').value = story?.alias || '';
    $('#rst-profile').value = story?.profile || '';
    $('#rst-before').value = story?.beforeText || '';
    $('#rst-strategy').value = story?.strategyText || '運用日本功率復健器材（極低負荷高重複動作）搭配 P-Walk 懸吊減重步態訓練與自立支援四大照顧衛教，循序重建下肢肌力、平衡感與步行自信。';
    $('#rst-after').value = story?.afterText || '';
    $('#rst-quote').value = story?.quote || '';
    openM('modal-rehab-story');
  }

  // ==================== EXPORT TRIGGER ====================
  async function runExport(payload, label) {
    setLoading(true, `正在產生「${label}」...`);
    try {
      const res = await api('/api/rehab/export', { method: 'POST', body: JSON.stringify(payload) });
      toast(`✅ 已匯出 ${res.fileName}（存於桌面【個案系統】\\匯出報表\\社區復健計畫）`);
    } catch (e) {
      toast(`匯出失敗：${e.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }

  // ==================== EVENT BINDING ====================
  function bindEvents() {
    // Sub-view switcher
    $('#rehab-subnav-pills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rehab-view]');
      if (!btn) return;
      st.view = btn.dataset.rehabView;
      $$('#rehab-subnav-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.rehabView === st.view));
      ['dashboard', 'roster', 'sessions', 'claim', 'surveys'].forEach((v) => {
        const el = $(`#rehab-view-${v}`);
        if (el) el.classList.toggle('hidden', v !== st.view);
      });
    });

    // Global exports & config & billing mode
    $('#btn-rehab-config')?.addEventListener('click', openConfigModal);
    $('#btn-rehab-billing-mode')?.addEventListener('click', openRehabBillingModal);
    $('#btn-rehab-billing-mode-2')?.addEventListener('click', openRehabBillingModal);
    $('#btn-rehab-exp-att3')?.addEventListener('click', () => runExport({ kind: 'att3' }, '附件3 成果報告數據草稿'));
    $('#btn-rehab-exp-att11')?.addEventListener('click', () => runExport({ kind: 'att11' }, '附件11 成果評價總表'));
    $('#btn-rehab-exp-submission')?.addEventListener('click', () => {
      const names = Array.from(st.selectedClients);
      runExport({ kind: 'submission', names }, names.length ? `個案送審清單 (${names.length}人)` : '個案送審清單 (待核定／全部)');
    });
    $('#btn-rehab-exp-excel')?.addEventListener('click', () => runExport({ kind: 'excel', yearMonth: 'all' }, '社區復健計畫核銷與成果總表'));
    $('#btn-rehab-exp-excel-from-claim')?.addEventListener('click', () => runExport({ kind: 'excel', yearMonth: st.claimMonth }, '社區復健計畫核銷總表'));

    // Dashboard: recalc outcomes & stories
    $('#btn-rehab-recalc-outcomes')?.addEventListener('click', async () => {
      try {
        await loadState();
        toast('已重新從個案系統計算前後測成效統計');
      } catch (e) { toast(e.message, 'error'); }
    });
    $('#btn-rehab-add-story')?.addEventListener('click', () => openStoryModal(null));

    $('#rehab-ind-outcomes-body')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-draft-story');
      if (!btn) return;
      const ind = (st.an?.outcomes?.individuals || [])[Number(btn.dataset.idx)];
      if (!ind) return;
      const r = (st.db.roster || []).find((x) => x.name === ind.name) || {};
      const surname = ind.name.slice(0, 1);
      const honorific = r.gender === '男' ? '先生／爺爺' : (r.gender === '女' ? '女士／奶奶' : '長輩');
      const a = ageOf(r.dob);
      const beforeParts = [], afterParts = [];
      if (ind.tugPre != null) { beforeParts.push(`TUG ${ind.tugPre}秒`); afterParts.push(`TUG 縮短至 ${ind.tugPost}秒（進步 ${ind.tugPct}%）`); }
      if (ind.w5Pre != null) { beforeParts.push(`5m步行 ${ind.w5Pre}秒`); afterParts.push(`5m步行縮短至 ${ind.w5Post}秒（進步 ${ind.w5Pct}%）`); }
      if (ind.csPre != null) { beforeParts.push(`CS10 ${ind.csPre}次`); afterParts.push(`CS10 提升至 ${ind.csPost}次（進步 ${ind.csPct}%）`); }
      if (ind.frPre != null) { beforeParts.push(`功能性前伸 ${ind.frPre}cm`); afterParts.push(`功能性前伸增至 ${ind.frPost}cm（進步 ${ind.frPct}%）`); }
      if (ind.adlPre != null) { beforeParts.push(`巴氏量表 ${ind.adlPre}分`); afterParts.push(`巴氏量表 ${ind.adlPost}分`); }
      openStoryModal({
        alias: `${surname}○○（${surname}${honorific}）`,
        profile: `${a ? `${a}歲，` : ''}${r.disabilityGrade || '中度'}失能${r.cms ? `（CMS ${r.cms}級）` : ''}，計畫期間共參與 ${ind.visits} 次`,
        beforeText: `初評時（${isoToRoc(ind.preDate)}）表現：${beforeParts.join('、')}，起身與步態穩定度不足，日常活動需旁人協助。`,
        strategyText: '透過自立賦能健康館六大功率復健器材進行低負荷、高重複生活動作訓練，搭配 P-Walk 懸吊減重步態訓練與自立支援水分／營養衛教，逐步重建下肢肌力與步行安全感。',
        afterText: `結評時（${isoToRoc(ind.postDate)}）顯著改善：${afterParts.join('、')}，日常生活自理與步行信心明顯提升。`,
        quote: '來這裡練習之後走路穩很多，自己站起來也比較輕鬆，很期待每週來上課！',
      });
    });

    $('#rehab-stories-list')?.addEventListener('click', async (e) => {
      const ed = e.target.closest('.btn-edit-story');
      if (ed) {
        const s = (st.db.stories || []).find((x) => x.id === ed.dataset.id);
        if (s) openStoryModal(s);
        return;
      }
      const dl = e.target.closest('.btn-del-story');
      if (dl && confirm('確定刪除此則成功案例故事？')) {
        const res = await api(`/api/rehab/story/${encodeURIComponent(dl.dataset.id)}`, { method: 'DELETE' });
        st.db = res.db; st.an = res.analytics; renderAll(); toast('已刪除案例');
      }
    });

    $('#btn-rst-save')?.addEventListener('click', async () => {
      const payload = {
        id: $('#rst-id').value.trim(),
        alias: $('#rst-alias').value.trim(),
        profile: $('#rst-profile').value.trim(),
        beforeText: $('#rst-before').value.trim(),
        strategyText: $('#rst-strategy').value.trim(),
        afterText: $('#rst-after').value.trim(),
        quote: $('#rst-quote').value.trim(),
      };
      if (!payload.alias) { toast('請填寫個案代號', 'error'); return; }
      const res = await api('/api/rehab/story', { method: 'POST', body: JSON.stringify(payload) });
      st.db = res.db; st.an = res.analytics; closeM('modal-rehab-story'); renderAll(); toast('✅ 成功案例已儲存');
    });

    // Click any name to jump to Case System
    $('#tab-rehab')?.addEventListener('click', (e) => {
      const lnk = e.target.closest('.rehab-open-case');
      if (lnk) {
        e.preventDefault();
        if (window.openCaseInSystem) window.openCaseInSystem(lnk.dataset.name, 'basic');
      }
    });

    // Roster filters & actions
    $('#rehab-roster-search')?.addEventListener('input', (e) => { st.rosterSearch = e.target.value; renderRoster(); });
    $('#rehab-roster-source')?.addEventListener('change', (e) => { st.rosterSource = e.target.value; renderRoster(); });
    $('#rehab-roster-status-pills')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rstatus]');
      if (!b) return;
      st.rosterStatus = b.dataset.rstatus;
      $$('#rehab-roster-status-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.rstatus === st.rosterStatus));
      renderRoster();
    });
    $('#rehab-roster-chk-all')?.addEventListener('change', (e) => {
      $$('.rc-row-chk').forEach((c) => {
        c.checked = e.target.checked;
        if (c.checked) st.selectedClients.add(c.dataset.name);
        else st.selectedClients.delete(c.dataset.name);
      });
    });
    $('#rehab-roster-body')?.addEventListener('change', (e) => {
      const chk = e.target.closest('.rc-row-chk');
      if (!chk) return;
      if (chk.checked) st.selectedClients.add(chk.dataset.name);
      else st.selectedClients.delete(chk.dataset.name);
    });
    $('#rehab-roster-body')?.addEventListener('click', (e) => {
      const ed = e.target.closest('.btn-edit-rc');
      if (ed) { openClientModal(ed.dataset.name); return; }
      const ex = e.target.closest('.btn-exp-att1-one');
      if (ex) { runExport({ kind: 'att1', names: [ex.dataset.name] }, `附件1 初篩表 (${ex.dataset.name})`); }
    });
    $('#btn-rehab-add-client')?.addEventListener('click', () => openClientModal(''));
    $('#btn-rehab-sync-cases')?.addEventListener('click', async () => {
      setLoading(true, '正在同步個案系統基本資料...');
      try {
        const res = await api('/api/rehab/roster/sync-cases', { method: 'POST', body: JSON.stringify({ importMissing: false }) });
        st.db = res.db; st.an = res.analytics; renderAll();
        toast(`✅ 已掃描 ${res.totalCasesScanned} 份個案檔，自動補齊 ${res.updated} 筆缺漏資料`);
      } catch (e) { toast(e.message, 'error'); } finally { setLoading(false); }
    });
    $('#btn-rehab-exp-att1-batch')?.addEventListener('click', () => {
      const names = Array.from(st.selectedClients);
      if (!names.length) { toast('請先勾選至少一位個案', 'error'); return; }
      runExport({ kind: 'att1', names }, `附件1 批次初篩表 (${names.length}人)`);
    });
    $('#btn-rehab-exp-att6')?.addEventListener('click', () => {
      const ym = $('#rehab-att6-month').value || st.sessMonth || '2026-10';
      runExport({ kind: 'att6', yearMonth: ym }, `附件6 個案服務紀錄表 (${ym})`);
    });
    $('#btn-rehab-exp-att6-from-claim')?.addEventListener('click', () => {
      const ym = st.claimMonth !== 'all' ? st.claimMonth : (st.sessMonth !== 'all' ? st.sessMonth : '2026-10');
      runExport({ kind: 'att6', yearMonth: ym }, `附件6 個案服務紀錄表 (${ym})`);
    });

    // Save / delete client modal
    const saveClient = async (alsoExport) => {
      const payload = collectClientPayload();
      if (!payload.name) { toast('請輸入個案姓名', 'error'); return; }
      const res = await api('/api/rehab/roster', { method: 'POST', body: JSON.stringify(payload) });
      st.db = res.db; st.an = res.analytics; closeM('modal-rehab-client'); populateDatalists(); renderAll();
      toast(`✅ 已儲存 ${payload.name} 的計畫與初篩資料`);
      if (alsoExport) runExport({ kind: 'att1', names: [payload.name] }, `附件1 初篩表 (${payload.name})`);
    };
    $('#btn-rc-save')?.addEventListener('click', () => saveClient(false));
    $('#btn-rc-save-export')?.addEventListener('click', () => saveClient(true));
    $('#btn-rc-delete')?.addEventListener('click', async () => {
      const nm = $('#rc-orig-name').value.trim();
      if (!nm || !confirm(`確定將「${nm}」從社區復健計畫名冊移除？`)) return;
      const res = await api(`/api/rehab/roster/${encodeURIComponent(nm)}`, { method: 'DELETE' });
      st.db = res.db; st.an = res.analytics; closeM('modal-rehab-client'); renderAll(); toast(`已移除 ${nm}`);
    });

    // Sessions filters & actions
    $('#rehab-sess-month')?.addEventListener('change', (e) => { st.sessMonth = e.target.value; renderSessions(); });
    $('#rehab-sess-track-pills')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-track]');
      if (!b) return;
      st.sessTrack = b.dataset.track;
      $$('#rehab-sess-track-pills .pill').forEach((p) => p.classList.toggle('active', p.dataset.track === st.sessTrack));
      renderSessions();
    });
    $('#btn-rehab-add-sess')?.addEventListener('click', () => openSessionModal(''));
    $('#btn-rehab-sync-att')?.addEventListener('click', async () => {
      const ym = st.sessMonth && st.sessMonth !== 'all' ? st.sessMonth : localYm();
      if (!confirm(`將從「出席統計系統」讀取 ${ym} 的實際點名紀錄，並自動分類核定／未核定名單更新至本月份場次，是否繼續？`)) return;
      setLoading(true, `正在同步 ${ym} 出席名單...`);
      try {
        const res = await api('/api/rehab/sessions/sync-attendance', { method: 'POST', body: JSON.stringify({ yearMonth: ym }) });
        st.db = res.db; st.an = res.analytics; populateMonthSelectors(); renderAll();
        toast(`✅ 同步完成：新增 ${res.added} 場、更新 ${res.updated} 場（共配對 ${res.totalMatched} 場）`);
      } catch (e) { toast(e.message, 'error'); } finally { setLoading(false); }
    });
    $('#btn-rehab-gen-month')?.addEventListener('click', () => {
      const d = new Date(); d.setMonth(d.getMonth() + 1);
      $('#rgen-month').value = localYm(d);
      $('#rgen-therapist').value = st.db?.config?.defaultTherapist || '林靖婷';
      $('#rgen-topics').value = (st.db?.config?.weeklyTopics || []).slice(0, 5).join('\n');
      openM('modal-rehab-genmonth');
    });
    $('#btn-rgen-run')?.addEventListener('click', async () => {
      const ym = $('#rgen-month').value;
      const th = $('#rgen-therapist').value.trim();
      const topics = $('#rgen-topics').value.split('\n').map((x) => x.trim()).filter(Boolean);
      if (!ym) { toast('請選擇目標月份', 'error'); return; }
      const res = await api('/api/rehab/sessions/generate-month', { method: 'POST', body: JSON.stringify({ yearMonth: ym, therapist: th, weeklyTopics: topics }) });
      st.db = res.db; st.an = res.analytics; st.sessMonth = ym; closeM('modal-rehab-genmonth'); populateMonthSelectors(); renderAll();
      toast(`✅ 已自動產生 ${ym} 共 ${res.created} 場平日課表（已略過停課日）`);
    });

    $('#btn-rehab-exp-att2')?.addEventListener('click', () => {
      const ym = st.sessMonth !== 'all' ? st.sessMonth : '2026-11';
      runExport({ kind: 'att2', yearMonth: ym }, `附件2 活動規劃課表 (${ym})`);
    });
    $('#btn-rehab-exp-att7-month')?.addEventListener('click', () => {
      const ym = st.sessMonth !== 'all' ? st.sessMonth : '2026-11';
      runExport({ kind: 'att7', yearMonth: ym }, `附件7 批次簽到表 (${ym})`);
    });
    $('#btn-rehab-exp-att8-all')?.addEventListener('click', () => {
      runExport({ kind: 'att8', yearMonth: 'all' }, '附件8 照顧支持課程簽到表');
    });

    $('#rehab-sessions-body')?.addEventListener('click', async (e) => {
      const ed = e.target.closest('.btn-edit-sess');
      if (ed) { openSessionModal(ed.dataset.id); return; }
      const ex = e.target.closest('.btn-exp-sess-signin');
      if (ex) { runExport({ kind: ex.dataset.kind, sessionId: ex.dataset.id }, '單場簽到表'); return; }
      const dl = e.target.closest('.btn-del-sess');
      if (dl && confirm('確定刪除此場次紀錄？')) {
        const res = await api(`/api/rehab/session/${encodeURIComponent(dl.dataset.id)}`, { method: 'DELETE' });
        st.db = res.db; st.an = res.analytics; renderAll(); toast('已刪除場次');
      }
    });

    // Session editor modal events
    $('#rs-att-search')?.addEventListener('input', renderSessionAttendeePicker);
    $('#rs-track')?.addEventListener('change', renderSessionAttendeePicker);
    $('#rs-sitetype')?.addEventListener('change', renderSessionAttendeePicker);
    $('#rs-customfee')?.addEventListener('input', renderSessionAttendeePicker);
    $('#rs-attendee-picker')?.addEventListener('click', (e) => {
      const chip = e.target.closest('.rehab-att-chip');
      if (!chip) return;
      const nm = chip.dataset.name;
      const isAppRoster = chip.dataset.status === 'approved';
      if (st.editSessApp.has(nm)) {
        st.editSessApp.delete(nm);
      } else if (st.editSessOth.has(nm)) {
        st.editSessOth.delete(nm);
      } else {
        if (isAppRoster) st.editSessApp.add(nm);
        else st.editSessOth.add(nm);
      }
      renderSessionAttendeePicker();
    });
    $('#btn-rs-save')?.addEventListener('click', async () => {
      const track = $('#rs-track').value;
      const payload = {
        id: $('#rs-id').value.trim(),
        track,
        date: $('#rs-date').value,
        slot: $('#rs-slot').value,
        therapist: $('#rs-therapist').value.trim(),
        siteType: $('#rs-sitetype').value,
        location: $('#rs-location').value.trim(),
        serviceItem: track === 'care_support' ? '失能者居家運動與照顧支持課程' : '創新復能服務',
        topic: $('#rs-topic').value.trim(),
        note: $('#rs-note').value.trim(),
        customFee: $('#rs-customfee').value.trim() === '' ? null : Number($('#rs-customfee').value),
        approvedAttendees: Array.from(st.editSessApp),
        otherAttendees: Array.from(st.editSessOth),
      };
      if (!payload.date) { toast('請選擇日期', 'error'); return; }
      const res = await api('/api/rehab/session', { method: 'POST', body: JSON.stringify(payload) });
      st.db = res.db; st.an = res.analytics; closeM('modal-rehab-session'); populateMonthSelectors(); renderAll();
      toast('✅ 場次資料已儲存');
    });

    // Claim (附件5)
    $('#rehab-claim-month')?.addEventListener('change', (e) => { st.claimMonth = e.target.value; renderClaim(); });
    $('#btn-rehab-exp-att5')?.addEventListener('click', () => {
      runExport({ kind: 'att5', yearMonth: st.claimMonth }, `附件5 給付費用申請總表 (${st.claimMonth})`);
    });

    // Surveys (附件9 / 附件10)
    $('#rsv-date').value = localIsoDate();
    renderSurveyQuestions();
    $('#rsv-type')?.addEventListener('change', renderSurveyQuestions);
    $('#rsv-questions-box')?.addEventListener('click', (e) => {
      const b = e.target.closest('.rsv-score-btn');
      if (!b) return;
      st.rsvScores[Number(b.dataset.qi)] = Number(b.dataset.v);
      renderSurveyQuestions();
    });
    $('#btn-rsv-save')?.addEventListener('click', async () => {
      const payload = {
        type: $('#rsv-type').value,
        date: $('#rsv-date').value || localIsoDate(),
        clientName: $('#rsv-client').value.trim(),
        respondent: $('#rsv-respondent').value,
        q1: st.rsvScores[0], q2: st.rsvScores[1], q3: st.rsvScores[2], q4: st.rsvScores[3], q5: st.rsvScores[4],
        comment: $('#rsv-comment').value.trim(),
      };
      const res = await api('/api/rehab/survey', { method: 'POST', body: JSON.stringify(payload) });
      st.db = res.db; st.an = res.analytics;
      $('#rsv-client').value = ''; $('#rsv-comment').value = '';
      st.rsvScores = [5, 5, 5, 5, 5]; renderSurveyQuestions();
      renderAll(); toast('✅ 滿意度問卷已登錄並即時更新統計');
    });
    $('#rehab-surveys-body')?.addEventListener('click', async (e) => {
      const dl = e.target.closest('.btn-del-survey');
      if (dl && confirm('確定刪除此筆滿意度問卷？')) {
        const res = await api(`/api/rehab/survey/${encodeURIComponent(dl.dataset.id)}`, { method: 'DELETE' });
        st.db = res.db; st.an = res.analytics; renderAll(); toast('已刪除問卷');
      }
    });
    $('#btn-rehab-exp-att9')?.addEventListener('click', () => runExport({ kind: 'att9' }, '附件9 家屬及個案滿意度調查問卷'));
    $('#btn-rehab-exp-att10')?.addEventListener('click', () => runExport({ kind: 'att10' }, '附件10 照顧支持課程滿意度問卷'));

    // Rehab billing mode modal events
    let rbmActiveMode = 'threshold_deduct';
    function readRbmDraftCfg() {
      return {
        billingMode: rbmActiveMode,
        baseFeePerSession: Number($('#rbm-base').value || 0),
        minApprovedInnovative: Number($('#rbm-min-inno').value || 3),
        penaltyPerShortfallInnovative: Number($('#rbm-pen-inno').value || 500),
        minApprovedDementia: Number($('#rbm-min-dem').value || 8),
        penaltyPerShortfallDementia: Number($('#rbm-pen-dem').value || 500),
        minApprovedGeneral: Number($('#rbm-min-gen').value || 10),
        penaltyPerShortfallGeneral: Number($('#rbm-pen-gen').value || 200),
        perVisitFee: Number($('#rbm-pv-fee').value || 1200),
        perVisitMaxCap: Number($('#rbm-pv-cap').value || 0),
        fixedSessionFee: Number($('#rbm-fix-fee').value || 4000),
        careSupportFee: Number($('#rbm-care-fee').value || 4000),
        maxApprovedVisitsPerClient: Number($('#rbm-client-cap').value || 0),
        enforceVisitCapInClaim: $('#rbm-enforce-cap').checked,
      };
    }
    function refreshRbmUi() {
      $$('#rbm-mode-cards .rbm-card').forEach((b) => b.classList.toggle('active', b.dataset.mode === rbmActiveMode));
      const isDeduct = ['threshold_deduct', 'dementia_deduct', 'general_deduct'].includes(rbmActiveMode);
      $$('.rbm-grp-deduct').forEach((el) => el.classList.toggle('hidden', !isDeduct));
      $$('.rbm-grp-inno').forEach((el) => el.classList.toggle('hidden', rbmActiveMode !== 'threshold_deduct'));
      $$('.rbm-grp-dem').forEach((el) => el.classList.toggle('hidden', !['threshold_deduct', 'dementia_deduct'].includes(rbmActiveMode)));
      $$('.rbm-grp-gen').forEach((el) => el.classList.toggle('hidden', !['threshold_deduct', 'general_deduct'].includes(rbmActiveMode)));
      $$('.rbm-grp-pv').forEach((el) => el.classList.toggle('hidden', rbmActiveMode !== 'per_visit'));
      $$('.rbm-grp-fix').forEach((el) => el.classList.toggle('hidden', rbmActiveMode !== 'fixed_session'));

      const draft = readRbmDraftCfg();
      const samples = [1, 2, 3, 5, 8, 10].map((n) => `<span>${n}人 → <strong>$${fmtNum(calcFee(n, 'innovative', '社區據點', null, draft))}</strong></span>`).join('');
      let simTotal = 0;
      (st.db?.sessions || []).forEach((s) => {
        const cnt = (s.approvedAttendees || []).length;
        simTotal += calcFee(cnt, s.track, s.siteType, s.customFee, draft);
      });
      $('#rbm-sim-preview').innerHTML = `
        <div style="font-weight:700;margin-bottom:6px;">⚡ 即時試算預覽（創新復能單場試算）：</div>
        <div class="rehab-sim-chips">${samples}</div>
        <div style="margin-top:8px;font-size:13px;">依此模式重新試算目前全部 <strong>${(st.db?.sessions || []).length}</strong> 場次，總核銷金額約為 <strong style="color:#0f766e;font-size:16px;">$${fmtNum(simTotal)}</strong></div>
      `;
    }
    function openRehabBillingModal() {
      const c = st.db?.config || {};
      rbmActiveMode = c.billingMode || 'threshold_deduct';
      $('#rbm-base').value = c.baseFeePerSession ?? 4000;
      $('#rbm-min-inno').value = c.minApprovedInnovative ?? 3;
      $('#rbm-pen-inno').value = c.penaltyPerShortfallInnovative ?? 500;
      $('#rbm-min-dem').value = c.minApprovedDementia ?? 8;
      $('#rbm-pen-dem').value = c.penaltyPerShortfallDementia ?? 500;
      $('#rbm-min-gen').value = c.minApprovedGeneral ?? 10;
      $('#rbm-pen-gen').value = c.penaltyPerShortfallGeneral ?? 200;
      $('#rbm-pv-fee').value = c.perVisitFee ?? 1200;
      $('#rbm-pv-cap').value = c.perVisitMaxCap ?? 4000;
      $('#rbm-fix-fee').value = c.fixedSessionFee ?? 4000;
      $('#rbm-care-fee').value = c.careSupportFee ?? 4000;
      $('#rbm-client-cap').value = c.maxApprovedVisitsPerClient ?? 12;
      $('#rbm-enforce-cap').checked = !!c.enforceVisitCapInClaim;
      refreshRbmUi();
      openM('modal-rehab-billing');
    }
    $('#rbm-mode-cards')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      rbmActiveMode = b.dataset.mode;
      refreshRbmUi();
    });
    ['#rbm-base','#rbm-min-inno','#rbm-pen-inno','#rbm-min-dem','#rbm-pen-dem','#rbm-min-gen','#rbm-pen-gen','#rbm-pv-fee','#rbm-pv-cap','#rbm-fix-fee','#rbm-care-fee','#rbm-client-cap','#rbm-enforce-cap'].forEach((id) => {
      $(id)?.addEventListener('input', refreshRbmUi);
      $(id)?.addEventListener('change', refreshRbmUi);
    });
    $('#btn-rbm-reset')?.addEventListener('click', () => {
      rbmActiveMode = 'threshold_deduct';
      $('#rbm-base').value = 4000;
      $('#rbm-min-inno').value = 3; $('#rbm-pen-inno').value = 500;
      $('#rbm-min-dem').value = 8; $('#rbm-pen-dem').value = 500;
      $('#rbm-min-gen').value = 10; $('#rbm-pen-gen').value = 200;
      $('#rbm-pv-fee').value = 1200; $('#rbm-pv-cap').value = 4000;
      $('#rbm-fix-fee').value = 4000; $('#rbm-care-fee').value = 4000;
      $('#rbm-client-cap').value = 12; $('#rbm-enforce-cap').checked = false;
      refreshRbmUi();
    });
    $('#btn-rbm-save')?.addEventListener('click', async () => {
      const payload = readRbmDraftCfg();
      const res = await api('/api/rehab/config', { method: 'PUT', body: JSON.stringify(payload) });
      st.db = res.db; st.an = res.analytics; closeM('modal-rehab-billing'); renderAll();
      toast('✅ 社區復健計畫計費模式已更新並重新計算核銷總表');
    });

    // Save config modal
    $('#btn-rcfg-save')?.addEventListener('click', async () => {
      const cParts = $('#rcfg-contact').value.trim().split(/\s+/);
      const payload = {
        planYear: Number($('#rcfg-year').value || 115),
        planName: $('#rcfg-planname').value.trim(),
        contractUnit: $('#rcfg-unit').value.trim(),
        taxId: $('#rcfg-taxid').value.trim(),
        siteName: $('#rcfg-sitename').value.trim(),
        siteFullName: $('#rcfg-sitefull').value.trim(),
        siteAddress: $('#rcfg-addr').value.trim(),
        defaultTherapist: $('#rcfg-therapist').value.trim(),
        preparer: $('#rcfg-preparer').value.trim(),
        supervisor: $('#rcfg-supervisor').value.trim(),
        director: $('#rcfg-director').value.trim(),
        contactName: cParts[0] || '',
        contactPhone: cParts.slice(1).join(' '),
        serviceStart: $('#rcfg-start').value,
        serviceEnd: $('#rcfg-end').value,
        targetInnovativeSessions: Number($('#rcfg-target-inno').value || 88),
        targetCareSupportSessions: Number($('#rcfg-target-care').value || 2),
        baseFeePerSession: Number($('#rcfg-basefee').value || 4000),
        minApprovedInnovative: Number($('#rcfg-min-inno').value || 3),
        penaltyPerShortfallInnovative: Number($('#rcfg-pen-inno').value || 500),
      };
      const res = await api('/api/rehab/config', { method: 'PUT', body: JSON.stringify(payload) });
      st.db = res.db; st.an = res.analytics; closeM('modal-rehab-config'); renderAll();
      toast('✅ 契約與計畫設定已儲存');
    });
  }

  window.RehabApp = {
    refresh() {
      loadState().catch((e) => toast(`載入社區復健計畫失敗：${e.message}`, 'error'));
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
  });
})();
