'use strict';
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
        const entryDateVal = ($('#entry-date')?.value || todayIso());
        const entryYm = entryDateVal.replace(/-/g, '').slice(0, 6);
        const mSt = getClientMonthStats(item.name, entryYm);
        fee = feeForCount(nextCnt, cl, null, {
          monthIndex: mSt.count + add,
          monthBilledSoFar: mSt.billed,
          timeSlot: ($('#entry-slot-custom')?.value || '0900-1200'),
          isoDate: entryDateVal,
        });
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
    const cl2 = state.clientMap.get(it.name) || null;
    const entryDateVal2 = ($('#entry-date')?.value || todayIso());
    const entryYm2 = entryDateVal2.replace(/-/g, '').slice(0, 6);
    const mSt2 = getClientMonthStats(it.name, entryYm2);
    totalAmt += feeForCount(base + add, cl2, null, {
      monthIndex: mSt2.count + add,
      monthBilledSoFar: mSt2.billed,
      timeSlot: ($('#entry-slot-custom')?.value || '0900-1200'),
      isoDate: entryDateVal2,
    });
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
  subBtn.textContent = `✅ 送出今日點名（${totalAction} 筆）`;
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
        state.attDayIso = todayIso();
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
    return null;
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
  return saveExportBlob(blob, '出席明細查詢', fname);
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

