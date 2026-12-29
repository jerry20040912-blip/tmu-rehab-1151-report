'use strict';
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

