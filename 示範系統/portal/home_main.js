'use strict';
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
  safeRun('主責選單', () => populateOwnerDropdowns());
  safeRun('統計篩選', () => populateStatFilters());
  safeRun('點名日期', () => updateEntryDateLabel());
  safeRun('每日快速點名', () => loadSlotRoster(false));
  safeRun('出席明細', () => renderAttendanceMonth());
  safeRun('月結與週統計', () => renderStats());
  safeRun('個人使用明細', () => renderBilling());
  safeRun('停課公告', () => {
    renderNoticePreview();
    renderNoticeDrafts();
    renderSyncedSuspensionsList();
  });
  safeRun('LINE 通知', () => {
    if (!state.lineInitedSelection) {
      state.lineSelectedIds = new Set(getAffectedClientIds());
      state.lineInitedSelection = true;
    }
    renderLineWorkbench();
  });
  safeRun('個案與主責名單', () => renderClients());
  safeRun('首頁總覽', () => renderHomeDashboard());
}

// ==================== EXPORT CENTER STATE & LOADER ====================
const expCenterState = {
  files: [],
  categories: [],
  catFilter: 'all',
  rootPath: '',
};

function populateExportCenterControls() {
  const sel = $('#expc-month');
  if (!sel) return;
  const curVal = sel.value;
  const months = getAvailableMonths();
  const curYm = toYM(new Date().getFullYear(), new Date().getMonth() + 1);
  if (!months.includes(curYm)) months.unshift(curYm);
  sel.innerHTML = months.map((ym) => `<option value="${ym}">${ym.slice(0, 4)} 年 ${Number(ym.slice(4, 6))} 月 (${ym})</option>`).join('');
  if (curVal && months.includes(curVal)) sel.value = curVal;
  else sel.value = months[0] || curYm;
}

function fmtBytes(b) {
  const n = Number(b) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function renderExportCenterFiles() {
  const pillsEl = $('#expc-cat-pills');
  const tbody = $('#expc-files-body');
  if (!pillsEl || !tbody) return;
  const q = ($('#expc-file-search')?.value || '').trim().toLowerCase();
  const cats = ['all', ...(expCenterState.categories || [])];
  if (!cats.includes(expCenterState.catFilter)) expCenterState.catFilter = 'all';

  pillsEl.innerHTML = cats.map((c) => {
    const lbl = c === 'all' ? `全部 (${expCenterState.files.length})` : `${esc(c)} (${expCenterState.files.filter((f) => f.category === c).length})`;
    return `<button type="button" class="pill ${expCenterState.catFilter === c ? 'active' : ''}" data-expc-cat="${esc(c)}">${lbl}</button>`;
  }).join('');

  const list = expCenterState.files.filter((f) => {
    if (expCenterState.catFilter !== 'all' && f.category !== expCenterState.catFilter) return false;
    if (q && !`${f.category} ${f.fileName}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="center muted" style="padding:20px;">目前此分類尚無已產出的報表檔案，可點擊上方項目一鍵匯出。</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((f) => `
    <tr>
      <td><span class="badge badge-note">${esc(f.category)}</span></td>
      <td><strong>${esc(f.fileName)}</strong></td>
      <td class="num">${fmtBytes(f.sizeBytes)}</td>
      <td>${esc(f.modifiedAt || '')}</td>
      <td class="center" style="white-space:nowrap;">
        <a href="${esc(f.downloadUrl)}" download="${esc(f.fileName)}" class="btn btn-outline btn-xs" style="text-decoration:none;">📥 下載</a>
        <button type="button" class="btn btn-ghost btn-xs" data-expc-loc="${esc(f.relPath)}">📂 開啟位置</button>
      </td>
    </tr>
  `).join('');
}

async function loadExportCenter() {
  populateExportCenterControls();
  try {
    const res = await api('/api/exports/list');
    expCenterState.files = res.files || [];
    expCenterState.categories = res.categories || [];
    expCenterState.rootPath = res.rootPath || '';
    const rp = $('#expc-root-path');
    if (rp) rp.textContent = `統一歸檔目錄：${expCenterState.rootPath}（共 ${expCenterState.files.length} 份檔案）`;
    renderExportCenterFiles();
  } catch (err) {
    showToast(`讀取匯出檔案清單失敗：${err.message}`, 'error');
  }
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
  $('#home-qexp-basic-info')?.addEventListener('click', () => exportBasicInfoExcel(false));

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
    } else if (msg.type === 'edit-client-billing' && msg.name) {
      const nm = String(msg.name).trim();
      const cl = (state.db?.clients || []).find((c) => (c.name || '').trim() === nm);
      if (cl) {
        openClientModal(cl.id);
      } else {
        showToast(`收費名單中尚無「${nm}」，請至「👥 個案與主責名單」新增後再設定計費與床號。`, 'error', 4500);
      }
    } else if (msg.type === 'open-new-case-wizard') {
      openNewCaseWizard();
    } else if (msg.type === 'open-manual') {
      switchMainTab('manual');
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
  async function exportBasicInfoExcel(fromClientsTab = false) {
    try {
      const srcFilter = fromClientsTab ? ($('#cli-source-filter')?.value || 'all') : 'all';
      const stFilter = fromClientsTab ? ($('#cli-status-filter')?.value || '') : '';
      const includeClosed = !!(stFilter && stFilter !== 'active');
      setLoading(true, '正在彙整個案檔案與契約資料並產出 Excel...');
      const res = await api('/api/export-basic-info', 'POST', {
        includeClosed,
        sourceFilter: srcFilter || 'all',
        openFolder: true,
      });
      if (res.downloadUrl) {
        const a = document.createElement('a');
        a.href = res.downloadUrl;
        a.download = res.fileName || '個案服務基本資料(含契約內容).xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      showToast(`✅ 已匯出 ${res.count || 0} 位個案基本資料：${res.fileName}（已存於匯出報表\\個案服務基本資料\\）`, 'success', 6000);
    } catch (err) {
      showToast(`匯出失敗：${err.message}`, 'error', 6000);
    } finally {
      setLoading(false);
    }
  }
  $('#btn-export-basic-info')?.addEventListener('click', () => exportBasicInfoExcel(true));

  $('#btn-expc-refresh')?.addEventListener('click', loadExportCenter);
  $('#btn-expc-open-root')?.addEventListener('click', () => {
    api('/api/exports/open-folder', 'POST', {}).catch((e) => showToast(e.message, 'error'));
  });
  $('#expc-file-search')?.addEventListener('input', renderExportCenterFiles);
  $('#expc-cat-pills')?.addEventListener('click', (e) => {
    const p = e.target.closest('[data-expc-cat]');
    if (!p) return;
    expCenterState.catFilter = p.dataset.expcCat || 'all';
    renderExportCenterFiles();
  });
  $('#expc-files-body')?.addEventListener('click', (e) => {
    const locBtn = e.target.closest('[data-expc-loc]');
    if (locBtn) {
      api('/api/exports/open-folder', 'POST', { relPath: locBtn.dataset.expcLoc }).catch((err) => showToast(err.message, 'error'));
    }
  });

  const EXPC_PREVIEWS = {
    basic_info: {
      title: '個案服務基本資料(含契約內容)',
      tag: '.xlsx｜40 欄公式版',
      sheets: ['個案服務基本資料'],
      banner: '自立賦能健康館　個案服務基本資料（凍結前4列・篩選 A4:AN*）',
      html: `<table class="expc-pv-tbl navy">
        <thead><tr><th>編號</th><th>姓名</th><th>上課時間</th><th>身分證</th><th>性別</th><th>性別檢核</th><th>年齡</th><th>出生年月日</th><th>複檢1..3</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>個案 A</td><td>一早、三早</td><td>A123***</td><td>男</td><td>=相符</td><td>81</td><td>民國34年...</td><td>+90/180/270</td></tr>
          <tr><td>2</td><td>個案 B</td><td>二午、四午</td><td>A234***</td><td>女</td><td>=相符</td><td>78</td><td>民國37年...</td><td>+90/180/270</td></tr>
        </tbody>
      </table>`,
      note: '含：CMS、身心障礙 □/█、地址、重大病史、Y–AA 隱藏欄、授權同意、緊急聯絡人 1–3 與備註。',
    },
    all_cases_xlsx: {
      title: '全館個案系統總表（原生 OOXML）',
      tag: '.xlsx｜3 分頁彙總',
      sheets: ['個案總表', '體能測試明細', 'ADL・IADL 明細'],
      banner: '零套件瀏覽器離線產生（支援個案系統內「匯出去識別化」開關）',
      html: `<table class="expc-pv-tbl teal">
        <thead><tr><th>類別</th><th>姓名</th><th>狀態</th><th>主責</th><th>CMS</th><th>ADL最近</th><th>第1次 TUG</th><th>短期目標</th></tr></thead>
        <tbody>
          <tr><td>外部</td><td>個案 A</td><td>服務中</td><td>主責 A</td><td>4</td><td>90</td><td>27 秒</td><td>獨立行走</td></tr>
          <tr><td>行愛</td><td>個案 B</td><td>服務中</td><td>主責 B</td><td>5</td><td>75</td><td>40 秒</td><td>單拐穩定</td></tr>
        </tbody>
      </table>`,
      note: '一次彙整全館基本資料、歷次體能前後測採計值（TUG/5M/CS10/FR/BMI）與巴氏量表明細。',
    },
    sync_main_excel: {
      title: '同步寫回主 Excel（收費統計表）',
      tag: '.xlsx｜主控總表同步',
      sheets: ['名單與費率', '202612', '202611'],
      banner: '寫回《每月使用次數〈收費統計表〉_含查詢.xlsx》（同步前自動備份）',
      html: `<table class="expc-pv-tbl slate">
        <thead><tr><th>日期</th><th>時段</th><th>來源</th><th>姓名</th><th>累計次數</th><th>單次金額</th><th>主責</th></tr></thead>
        <tbody>
          <tr><td>2026/12/22</td><td>0900-1200</td><td>外部</td><td>個案 A</td><td>14</td><td>$2,200</td><td>主責 A</td></tr>
          <tr><td>2026/12/22</td><td>1330-1630</td><td>行愛住民</td><td>個案 B</td><td>8</td><td>$2,500</td><td>主責 B</td></tr>
        </tbody>
      </table>`,
      note: '⚠️ 請先關閉電腦上的該主 Excel 檔再按同步，避免 Windows 鎖定寫入。',
    },
    monthly_single: {
      title: '單月月結統計表',
      tag: '.xlsx (+可選 PDF)',
      sheets: ['月結統計'],
      banner: '115 年 12 月｜總人次・外部 vs 行愛統計・主責人員收入彙總',
      html: `<table class="expc-pv-tbl teal">
        <thead><tr><th>主責人員</th><th>服務人數</th><th>服務人次</th><th>應收合計金額</th></tr></thead>
        <tbody>
          <tr><td>主責人員 A</td><td>12 人</td><td>48 次</td><td>$110,400</td></tr>
          <tr><td>主責人員 B</td><td>10 人</td><td>39 次</td><td>$89,700</td></tr>
        </tbody>
      </table>`,
      note: '上方為當月來源與主責收入彙總，下方附當月逐日使用明細清單。',
    },
    monthly_full: {
      title: '完整多月收費總表',
      tag: '.xlsx｜跨月全期',
      sheets: ['月結彙總', '202612', '202611', '202610'],
      banner: '跨月份保留所有歷史月份分頁，供年底稽核與財會對帳',
      html: `<table class="expc-pv-tbl navy">
        <thead><tr><th>月份</th><th>外部人次</th><th>行愛人次</th><th>總人次</th><th>月結總金額</th></tr></thead>
        <tbody>
          <tr><td>2026/12</td><td>69</td><td>38</td><td>107</td><td>$243,900</td></tr>
          <tr><td>2026/11</td><td>64</td><td>35</td><td>99</td><td>$228,100</td></tr>
        </tbody>
      </table>`,
      note: '適合一次備份或交付整年度所有月份收費明細工作表。',
    },
    weekly_matrix: {
      title: '每週出席統計矩陣（1–31 日）',
      tag: '.xlsx (+可選 PDF)',
      sheets: ['每週統計', '1-31日出席矩陣'],
      banner: '第 1–5 週週次人次統計 ＋ 全月 1–31 日跨欄點名矩陣',
      html: `<table class="expc-pv-tbl teal">
        <thead><tr><th>姓名</th><th>來源</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>...</th><th>31</th><th>月計</th></tr></thead>
        <tbody>
          <tr><td>個案 A</td><td>外部</td><td>✓</td><td></td><td>✓</td><td></td><td>✓</td><td>...</td><td></td><td>9</td></tr>
          <tr><td>個案 B</td><td>行愛</td><td></td><td>✓</td><td></td><td>✓</td><td></td><td>...</td><td></td><td>8</td></tr>
        </tbody>
      </table>`,
      note: '可於「月結與每週統計」自訂每週起訖日期區間後再匯出。',
    },
    personal_billing: {
      title: '個人每月使用明細（A4 帳單）',
      tag: '.xlsx (+可選 PDF)',
      sheets: ['個人明細(1)', '個人明細(2)', '...'],
      banner: '每位學員／住民獨立一頁 A4 明細單（含床號、日期、時段、費用、簽名欄）',
      html: `<table class="expc-pv-tbl slate">
        <thead><tr><th>次別</th><th>日期</th><th>時段</th><th>單次費用</th><th>主責／簽名</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>12月02日</td><td>0900-1200</td><td>$2,500</td><td>主責人員 A</td></tr>
          <tr><td>2</td><td>12月09日</td><td>0900-1200</td><td>$2,500</td><td>主責人員 A</td></tr>
          <tr><td colspan="3"><strong>本月應繳合計</strong></td><td><strong>$5,000</strong></td><td></td></tr>
        </tbody>
      </table>`,
      note: '可依上方「來源對象」篩選全館、僅行愛住民或僅外部學員整批產出。',
    },
    attendance_detail: {
      title: '出席明細查詢表',
      tag: '.xlsx｜含 A2:I2 摘要列',
      sheets: ['出席明細'],
      banner: 'A2:I2 合併摘要列：查詢天數｜總人次｜總人數｜總收入｜行愛小計',
      html: `<table class="expc-pv-tbl teal">
        <thead><tr><th>日期</th><th>星期</th><th>時段</th><th>來源</th><th>姓名</th><th>累計</th><th>金額</th><th>備註</th><th>主責</th></tr></thead>
        <tbody>
          <tr><td>2026/12/22</td><td>週二</td><td>0900-1200</td><td>外部</td><td>個案 A</td><td>14</td><td>$2,200</td><td></td><td>主責 A</td></tr>
          <tr><td>2026/12/22</td><td>週二</td><td>1330-1630</td><td>行愛</td><td>個案 B</td><td>8</td><td>$2,500</td><td>遲到</td><td>主責 B</td></tr>
        </tbody>
      </table>`,
      note: '精準呈現在「出席統計系統」查詢區間內每一筆點名與單次計費明細。',
    },
    stats_csv: {
      title: '收費彙總明細 (.csv)',
      tag: '.csv｜UTF-8 純文字',
      sheets: ['純文字試算表格式'],
      banner: '可用 Excel 或記事本直接開啟，支援跨平台匯入統計',
      html: `<div class="expc-pv-csv">來源,姓名,主責,期間次數,應收金額,歷史累計
外部,個案 A,主責人員 A,8,19200,14
行愛住民,個案 B,主責人員 B,7,17500,8
外部,個案 C,主責人員 A,6,15000,11</div>`,
      note: '依「月結與每週統計 → 進階統計查詢」篩選條件產出個人彙總 CSV。',
    },
    go_notice: {
      title: '停課／假日公告製作 (.docx)',
      tag: '.docx｜A4 Word 海報',
      sheets: ['官方 Word 公告排版'],
      banner: '勾選國定假日或自訂停課日期，一鍵產出可列印張貼之 Word 文件',
      html: `<div class="expc-pv-doc">
        <div style="text-align:center;font-weight:800;font-size:12.5px;color:#0f3d38;margin-bottom:4px;">自立賦能健康館｜停課公告</div>
        親愛的學員及家屬您好：因應 <strong>12/25（五）行憲紀念日</strong>，本館當日全天暫停課程一次，不便之處敬請見諒。
      </div>`,
      note: '點擊後將跳轉至「停課公告印製」分頁選擇日期並自動同步出席行事曆。',
    },
    go_cases_progress: {
      title: '個案進步成果多元輸出',
      tag: '.png / .mp4 / 海報',
      sheets: ['進步圖卡', 'TUG 對比短片', 'Wrapped 回顧'],
      banner: '專為長輩與家屬設計的視覺化進步成果輸出',
      html: `<div class="expc-pv-cards">
        <div class="expc-pv-minicard"><strong>📊 PNG 進步圖卡</strong><br><span style="color:#0f766e;">TUG 快 12 秒 ↓41%</span></div>
        <div class="expc-pv-minicard"><strong>🎬 TUG 並排短片</strong><br><span style="color:#0369a1;">初測 vs 複測 HD 合成</span></div>
        <div class="expc-pv-minicard"><strong>🌟 Wrapped 海報</strong><br><span style="color:#d97706;">入館天數與專屬獎項</span></div>
      </div>`,
      note: '點擊後將前往「📁 個案系統」，選定個案後點選「🌟 體能進步成果」或「成長回顧」即可匯出。',
    },
  };

  const expcPreviewEl = $('#expc-hover-preview');
  function showExpcPreview(key, ev) {
    if (!expcPreviewEl) return;
    const d = EXPC_PREVIEWS[key];
    if (!d) return expcPreviewEl.classList.add('hidden');
    expcPreviewEl.innerHTML = `
      <div class="expc-pv-head">
        <strong>${esc(d.title)}</strong>
        <span class="expc-pv-tag">${esc(d.tag)}</span>
      </div>
      <div class="expc-pv-sheets">${(d.sheets || []).map((s, idx) => `<span class="expc-pv-sheet ${idx === 0 ? 'active' : ''}">${esc(s)}</span>`).join('')}</div>
      <div class="expc-pv-banner">${esc(d.banner)}</div>
      ${d.html}
      <div class="expc-pv-note">${esc(d.note)}</div>
    `;
    expcPreviewEl.classList.remove('hidden');
    positionExpcPreview(ev);
  }

  function positionExpcPreview(ev) {
    if (!expcPreviewEl || expcPreviewEl.classList.contains('hidden')) return;
    const pad = 16;
    const rect = expcPreviewEl.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    let x = (ev.clientX || 200) + 18;
    let y = (ev.clientY || 200) + 14;
    if (x + rect.width + pad > vw) x = Math.max(pad, (ev.clientX || 200) - rect.width - 18);
    if (y + rect.height + pad > vh) y = Math.max(pad, vh - rect.height - pad);
    expcPreviewEl.style.left = `${x}px`;
    expcPreviewEl.style.top = `${y}px`;
  }

  function hideExpcPreview() {
    expcPreviewEl?.classList.add('hidden');
  }

  const tabExpEl = $('#tab-exports');
  tabExpEl?.addEventListener('mouseover', (e) => {
    const btn = e.target.closest('[data-expc]');
    if (btn) showExpcPreview(btn.dataset.expc, e);
    else hideExpcPreview();
  });
  tabExpEl?.addEventListener('mousemove', (e) => {
    if (e.target.closest('[data-expc]')) positionExpcPreview(e);
  });
  tabExpEl?.addEventListener('mouseleave', hideExpcPreview);

  $('#tab-exports')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-expc]');
    if (!btn) return;
    const act = btn.dataset.expc;
    const ym = $('#expc-month')?.value || toYM(new Date().getFullYear(), new Date().getMonth() + 1);
    const src = $('#expc-source')?.value || 'all';
    const incClosed = !!$('#expc-inc-closed')?.checked;
    const withPdf = !!$('#expc-with-pdf')?.checked;

    if (act === 'basic_info') {
      try {
        setLoading(true, '正在產出《個案服務基本資料(含契約內容)》Excel...');
        const res = await api('/api/export-basic-info', 'POST', { includeClosed: incClosed, sourceFilter: src, openFolder: true });
        if (res.downloadUrl) {
          const a = document.createElement('a'); a.href = res.downloadUrl; a.download = res.fileName;
          document.body.appendChild(a); a.click(); a.remove();
        }
        showToast(`✅ 已匯出 ${res.count} 位個案基本資料：${res.fileName}`, 'success', 5000);
        loadExportCenter();
      } catch (err) { showToast(`匯出失敗：${err.message}`, 'error', 6000); }
      finally { setLoading(false); }
      return;
    }
    if (act === 'all_cases_xlsx') {
      const frame = $('#case-system-frame');
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ type: 'export-all-excel' }, '*');
        showToast('📊 已觸發個案系統匯出《全館個案總表 (.xlsx)》，請稍候片刻並點重新整理查看！', 'success', 5000);
        setTimeout(loadExportCenter, 1600);
      } else {
        showToast('請先開啟一次「📁 個案系統」分頁載入後再匯出。', 'warning');
      }
      return;
    }
    if (act === 'sync_main_excel') {
      $('#btn-sync-excel')?.click();
      return;
    }
    if (act === 'monthly_single' || act === 'monthly_full') {
      const chk = $('#chk-ms-pdf');
      if (chk) chk.checked = withPdf;
      await exportMonthlyExcel(act === 'monthly_full' ? 'full' : 'single', ym);
      loadExportCenter();
      return;
    }
    if (act === 'weekly_matrix') {
      state.wkMonth = ym;
      const chk = $('#chk-wk-pdf');
      if (chk) chk.checked = withPdf;
      await exportWeeklyExcel();
      loadExportCenter();
      return;
    }
    if (act === 'personal_billing') {
      const scopeLbl = src === '行愛住民' ? '行愛住民' : (src === '外部' ? '外部學員' : '全館');
      try {
        setLoading(true, `正在產出 ${ym}（${scopeLbl}）個人每月使用明細...`);
        const res = await api('/api/export-billing', 'POST', { yearMonth: ym, sourceFilter: src, exportPdf: withPdf, openFolder: true });
        showToast(`✅ 已產出 ${res.residentCount} 位個人使用明細（$${fmtNum(res.totalAmount)}）！`, 'success', 5000);
        loadExportCenter();
      } catch (err) { showToast(`匯出失敗：${err.message}`, 'error', 6000); }
      finally { setLoading(false); }
      return;
    }
    if (act === 'attendance_detail') {
      state.attMonthMode = 'month';
      const attYM = $('#att-ym-select');
      if (attYM) {
        if (!Array.from(attYM.options).some((o) => o.value === ym)) {
          const opt = document.createElement('option'); opt.value = ym; opt.textContent = ym;
          attYM.appendChild(opt);
        }
        attYM.value = ym;
      }
      await exportAttendanceDetailExcel();
      loadExportCenter();
      return;
    }
    if (act === 'stats_csv') {
      await downloadStatsCsv();
      loadExportCenter();
      return;
    }
    if (act === 'go_notice') {
      switchMainTab('notice');
      return;
    }
    if (act === 'go_cases_progress') {
      switchMainTab('cases');
    }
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
    if (!confirm(`將目前的 ${useNames.length} 位個案設為【週${info.wkStr} ${info.normSlot}】以後每週固定會帶出的班表嗎？\n\n名單：${useNames.join('、')}`)) return;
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
    const cur = state.attDayIso || todayIso();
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
      showToast(`✅ 已更新為【${stTxt}】${reason ? `（${reason}）` : ''}！`);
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
  let abmLastParsedText = '';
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
  function simulateMonthTotals(source, rule, visitCount, slot = '0900-1200') {
    let sum = 0;
    const each = [];
    for (let i = 1; i <= visitCount; i++) {
      const f = feeForCount(i, { source }, rule, {
        source,
        monthIndex: i,
        monthBilledSoFar: sum,
        timeSlot: slot,
        isoDate: '2026-12-15',
      });
      sum += f;
      each.push(f);
    }
    return { sum, each };
  }
  function renderAbmParsedBox() {
    const box = $('#abm-parsed-box');
    if (!box) return;
    if (abmDraft.mode !== 'custom_text' || !abmDraft.customPlan) {
      box.classList.add('hidden');
      return;
    }
    const p = abmDraft.customPlan;
    const engineTag = p.parser === 'gemini' ? 'Gemini AI 解析' : '本機離線引擎解析';
    const warns = (p.warnings || []).filter(Boolean);
    box.classList.remove('hidden');
    box.innerHTML = `
      <div><strong>✅ 系統理解結果（${engineTag}）：</strong>${esc(p.summary || '已完成規則解析')}</div>
      ${warns.length ? `<div style="margin-top:6px;color:#b45309;font-weight:600;">⚠️ 提醒：${warns.map(esc).join('；')}</div>` : ''}
    `;
  }
  function refreshAbmUi() {
    $$('#abm-mode-cards .rbm-card').forEach((b) => b.classList.toggle('active', b.dataset.abm === abmDraft.mode));
    $('#abm-panel-custom')?.classList.toggle('hidden', abmDraft.mode !== 'custom_text');
    $('#abm-panel-tiered')?.classList.toggle('hidden', abmDraft.mode !== 'tiered');
    $('#abm-panel-flat')?.classList.toggle('hidden', abmDraft.mode !== 'flat');
    $('#abm-panel-source')?.classList.toggle('hidden', abmDraft.mode !== 'by_source');
    abmDraft.flatFee = Number($('#abm-flat-fee').value || 0);
    abmDraft.sourceFees = {
      '行愛住民': Number($('#abm-src-res').value || 0),
      '外部': Number($('#abm-src-ext').value || 0),
    };
    abmDraft.customText = ($('#abm-custom-text')?.value || '').trim();
    abmDraft.rehabSubsidyEnabled = false;
    renderAbmParsedBox();

    if (abmDraft.mode === 'custom_text') {
      if (!abmDraft.customPlan) {
        $('#abm-preview').innerHTML = `<div class="muted">請在上方輸入收費敘述後，按「🔍 解析規則並試算預覽」查看試算結果。</div>`;
        return;
      }
      const r13 = simulateMonthTotals('行愛住民', abmDraft, 13);
      const e13 = simulateMonthTotals('外部', abmDraft, 13);
      const r8 = simulateMonthTotals('行愛住民', abmDraft, 8);
      const e8 = simulateMonthTotals('外部', abmDraft, 8);
      $('#abm-preview').innerHTML = `
        <div style="font-weight:700;margin-bottom:6px;">⚡ 即時試算預覽（模擬單月來 1／2／8／13 次，上午 0900-1200）：</div>
        <div class="rehab-sim-chips">
          <span>行愛第1次 → <strong>$${fmtNum(r13.each[0])}</strong></span>
          <span>第2次 → <strong>$${fmtNum(r13.each[1])}</strong></span>
          <span>當月來8次合計 → <strong>$${fmtNum(r8.sum)}</strong></span>
          <span>當月來13次合計 → <strong>$${fmtNum(r13.sum)}</strong></span>
        </div>
        <div class="rehab-sim-chips" style="margin-top:5px;">
          <span>外部第1次 → <strong>$${fmtNum(e13.each[0])}</strong></span>
          <span>第2次 → <strong>$${fmtNum(e13.each[1])}</strong></span>
          <span>當月來8次合計 → <strong>$${fmtNum(e8.sum)}</strong></span>
          <span>當月來13次合計 → <strong>$${fmtNum(e13.sum)}</strong></span>
        </div>
      `;
      return;
    }

    const sampleRes = [1, 5, 13].map((n) => `<span>行愛第${n}次 → <strong>$${fmtNum(feeForCount(n, { source: '行愛住民' }, abmDraft))}</strong></span>`).join('');
    const sampleExt = [1, 5, 13].map((n) => `<span>外部第${n}次 → <strong>$${fmtNum(feeForCount(n, { source: '外部' }, abmDraft))}</strong></span>`).join('');
    $('#abm-preview').innerHTML = `
      <div style="font-weight:700;margin-bottom:6px;">⚡ 即時試算預覽：</div>
      <div class="rehab-sim-chips">${sampleRes}</div>
      <div class="rehab-sim-chips" style="margin-top:5px;">${sampleExt}</div>
    `;
  }
  async function parseAbmCustomText() {
    const txt = ($('#abm-custom-text')?.value || '').trim();
    if (!txt) { showToast('請先輸入收費方式敘述文字', 'error'); return false; }
    const st = $('#abm-parse-status');
    if (st) st.textContent = '⏳ 正在解析收費規則...';
    try {
      const res = await api('/api/billing-rule/parse', 'POST', { text: txt });
      abmDraft.customText = txt;
      abmDraft.customPlan = res.plan;
      abmLastParsedText = txt;
      if (st) st.textContent = '✅ 解析完成！請確認下方系統理解結果與試算金額。';
      refreshAbmUi();
      return true;
    } catch (err) {
      if (st) st.textContent = `❌ 解析失敗：${err.message}`;
      showToast(`解析失敗：${err.message}`, 'error', 5000);
      return false;
    }
  }
  function openAttBillingModal() {
    const r = getBillingRule();
    abmDraft = JSON.parse(JSON.stringify(r));
    abmDraft.rehabSubsidyEnabled = false;
    $('#abm-flat-fee').value = abmDraft.flatFee ?? 2500;
    $('#abm-src-res').value = abmDraft.sourceFees?.['行愛住民'] ?? 2200;
    $('#abm-src-ext').value = abmDraft.sourceFees?.['外部'] ?? 2500;
    if ($('#abm-custom-text')) $('#abm-custom-text').value = abmDraft.customText || '';
    abmLastParsedText = abmDraft.customPlan ? (abmDraft.customText || '') : '';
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
  $('#abm-panel-custom')?.addEventListener('click', (e) => {
    const ex = e.target.closest('.abm-ex-btn');
    if (!ex) return;
    if ($('#abm-custom-text')) $('#abm-custom-text').value = ex.dataset.ex || '';
    parseAbmCustomText();
  });
  $('#btn-abm-parse')?.addEventListener('click', () => { parseAbmCustomText(); });
  $('#abm-custom-text')?.addEventListener('input', () => {
    const st = $('#abm-parse-status');
    if (st && ($('#abm-custom-text').value || '').trim() !== abmLastParsedText) {
      st.textContent = '✏️ 內容已修改，請點「🔍 解析規則並試算預覽」更新計算規則。';
    }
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
  ['#abm-flat-fee','#abm-src-res','#abm-src-ext'].forEach((id) => {
    $(id)?.addEventListener('input', refreshAbmUi);
    $(id)?.addEventListener('change', refreshAbmUi);
  });
  $('#btn-abm-reset')?.addEventListener('click', () => {
    abmDraft = getDefaultBillingRule();
    $('#abm-flat-fee').value = abmDraft.flatFee;
    $('#abm-src-res').value = abmDraft.sourceFees['行愛住民'];
    $('#abm-src-ext').value = abmDraft.sourceFees['外部'];
    if ($('#abm-custom-text')) $('#abm-custom-text').value = '';
    abmLastParsedText = '';
    renderAbmTiers();
    refreshAbmUi();
  });
  $('#btn-abm-save')?.addEventListener('click', async () => {
    refreshAbmUi();
    if (abmDraft.mode === 'custom_text') {
      const curTxt = ($('#abm-custom-text')?.value || '').trim();
      if (!curTxt) return showToast('請先輸入純文字收費敘述', 'error');
      if (!abmDraft.customPlan || curTxt !== abmLastParsedText) {
        const ok = await parseAbmCustomText();
        if (!ok) return;
      }
    }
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
    const advMenu = $('#topbar-excel-menu');
    if (advMenu) advMenu.open = false;
    if (!confirm('平常點名與改資料都已經自動存檔。\n\n此功能是把系統資料手動寫回「每月使用次數〈收費統計表〉_含查詢.xlsx」（會自動先備份）。\n請確認該 Excel 檔案目前已關閉，是否繼續？')) return;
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
    const advMenu = $('#topbar-excel-menu');
    if (advMenu) advMenu.open = false;
    if (!confirm('警告：這會從「每月使用次數〈收費統計表〉_含查詢.xlsx」重新讀入資料覆蓋目前畫面（系統會先自動備份現有資料）。確定繼續嗎？')) return;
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

  document.addEventListener('click', (e) => {
    const advMenu = $('#topbar-excel-menu');
    if (advMenu && advMenu.open && !e.target.closest('#topbar-excel-menu')) advMenu.open = false;
  });

  $('#btn-shutdown-server')?.addEventListener('click', async () => {
    if (!confirm('確定要安全關閉背景執行中的整合系統嗎？\n（下次要使用時，再雙擊桌面「【個案系統】」資料夾裡的「★自立賦能健康館整合系統」捷徑即可重新啟動）')) return;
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
  startServerHeartbeat();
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
