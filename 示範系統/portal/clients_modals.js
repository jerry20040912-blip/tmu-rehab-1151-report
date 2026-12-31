'use strict';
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
      const curYmNow = todayIso().replace(/-/g, '').slice(0, 6);
      const mStNow = getClientMonthStats(c.name, curYmNow);
      const nextFee = feeForCount(cnt + 1, c, null, {
        monthIndex: mStNow.count + 1,
        monthBilledSoFar: mStNow.billed,
        timeSlot: '0900-1200',
        isoDate: todayIso(),
      });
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
  $('#modal-person-title').textContent = `${name} — 歷史出席與收費明細`;
  $('#modal-person-meta').textContent = `來源：${cl.source || '—'}${cl.bed ? `（床號 ${cl.bed}）` : ''} ｜ 主責：${cl.owner || '—'} ｜ 總次數：${recs.length} 次 ｜ 累計金額：$${fmtNum(total)}`;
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
  document.body.classList.toggle('cases-mode', tabId === 'cases' || tabId === 'manual');
  if (tabId === 'manual') {
    const mf = $('#manual-frame');
    if (mf && !mf.getAttribute('src')) mf.src = mf.dataset.src || './manual.html';
  }
  if (typeof window.subhubShowHub === 'function') window.subhubShowHub(tabId);
  if (tabId === 'rehab' && window.RehabApp) window.RehabApp.refresh();
  if (tabId === 'exports') loadExportCenter();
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

