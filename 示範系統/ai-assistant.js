(() => {
  'use strict';

  const STORAGE_KEY = 'tiea_ai_assistant_hist_v2';
  const PREFS_KEY   = 'tiea_ai_assistant_prefs_v1';
  const MAX_HISTORY = 24;

  const TAB_QUICK_PROMPTS = {
    home: [
      '這個月出席率多少？',
      '這個月收入多少錢？',
      '全館總共喝了多少水？',
      '明天排班有誰？',
    ],
    attendance: [
      '這個月出席率多少？',
      '今天出席率多少？',
      '今天誰請假？',
      '怎麼幫長輩辦請假或補課？',
    ],
    cases: [
      '全館總共喝了多少水？',
      '誰喝最多水？',
      '體能測試表最新順序怎麼填？',
      'TUG 影片總共有幾支？',
    ],
    stats: [
      '這個月收入多少錢？',
      '上個月比這個月多多少錢？',
      '今年各月收入彙總',
      '寫回主 Excel 失敗怎麼辦？',
    ],
    billing: [
      '本月消費最高是誰？',
      '行愛住民這個月多少錢？',
      '怎麼一次列印全部長輩（一人一頁）？',
      '現在全館的收費標準是什麼？',
    ],
    notice: [
      '近期有設定哪幾天停課？',
      '怎麼做國定假日停課公告？',
      '匯出的 Word 公告存在哪裡？',
      '停課公告怎麼同步到點名行事曆？',
    ],
    ocr: [
      '目前有幾張紙本照片待處理？',
      '紙本掃描表單可以留長輩姓名嗎？',
      '本機離線 AI 掃 PDF 要怎麼處理？',
      '拍照後要丟哪三個資料夾？',
    ],
    clients: [
      '目前館內有幾位服務中個案？',
      '哪位住民還沒填床號？',
      '目前有哪些主責人員？',
      '長輩請長假要按結案還是刪除？',
    ],
    exports: [
      '所有匯出報表都存到哪個資料夾？',
      '寫回主 Excel 失敗怎麼辦？',
      '怎麼備份整個個案系統到隨身碟？',
      '哪裡匯出個案服務基本資料？',
    ],
    manual: [
      '有哪些資料夾絕對不能刪？',
      '怎麼用純文字自訂收費方式？',
      '怎麼從零打開 PowerShell？',
      '怎麼用 CLI（agy）幫我修網頁？',
    ],
    faq: [
      '系統變紅燈打不開怎麼自救？',
      '寫回主 Excel 失敗怎麼辦？',
      '怎麼用 Win + R 快速開系統？',
      '怎麼備份整個個案系統到隨身碟？',
    ],
  };

  let isOpen = false;
  let isSending = false;
  let warmedUp = false;
  let serverStatus = { mode: 'ollama', model: 'qwen2.5:7b', ollama: true, hasGemini: true };
  let enginePref = 'auto';
  let drawerWidth = 372;
  let messages = [];
  let currentAbort = null;
  let elapsedTimer = null;
  let lastAskedQuestion = '';

  function getActiveTabId() {
    return document.querySelector('.nav-tab.active')?.dataset.tab || 'home';
  }

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p && typeof p === 'object') {
        if (['auto', 'ollama', 'offline'].includes(p.enginePref)) enginePref = p.enginePref;
        else if (p.enginePref === 'gemini') enginePref = 'auto';
        if (Number(p.drawerWidth) >= 320 && Number(p.drawerWidth) <= 600) drawerWidth = Math.round(Number(p.drawerWidth));
      }
    } catch {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ enginePref, drawerWidth }));
    } catch {}
  }

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) messages = parsed.slice(-MAX_HISTORY);
    } catch {
      messages = [];
    }
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_HISTORY)));
    } catch {}
  }

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function copyTextToClipboard(text, btnEl) {
    const done = () => {
      if (!btnEl) return;
      const orig = btnEl.dataset.origLabel || btnEl.textContent;
      btnEl.dataset.origLabel = orig;
      btnEl.textContent = '已複製 ✓';
      btnEl.classList.add('copied');
      setTimeout(() => {
        btnEl.textContent = orig;
        btnEl.classList.remove('copied');
      }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      if (cb) cb();
    } catch {}
  }

  function formatInlineLine(escapedLine) {
    // 1) Inline backtick code -> clickable copy chip when it looks like a command/URL
    let out = escapedLine.replace(/`([^`]+)`/g, (_, codeTxt) => {
      const isCmd = /^(Invoke-RestMethod|http:\/\/|https:\/\/|agy|powershell|\/grill-me|\/plan|\/compact|Get-Process|Copy-Item)/i.test(codeTxt.trim());
      if (isCmd) {
        return `<code class="ai-inline-code ai-copy-inline" data-copy="${codeTxt}" title="點一下複製指令">${codeTxt}</code>`;
      }
      return `<code class="ai-inline-code">${codeTxt}</code>`;
    });
    // 2) Bold **text**
    out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    return out;
  }

  function formatAnswerHtml(txt) {
    const raw = String(txt || '');
    // Split out fenced code blocks first
    const parts = raw.split(/(```[\s\S]*?```)/g);
    return parts.map((part) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const inner = part.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '').trim();
        const safe = escHtml(inner);
        return `<div class="ai-code-block"><pre><code>${safe}</code></pre><button type="button" class="ai-copy-btn" data-copy="${safe}">複製</button></div>`;
      }
      const lines = part.split(/\r?\n/);
      return lines.map((ln) => {
        const trimmed = ln.trim();
        if (!trimmed) return '<div class="ai-gap"></div>';
        const esc = formatInlineLine(escHtml(ln));
        if (/^(\d+\.\s|・|- |  - )/.test(ln)) {
          return `<div class="ai-li">${esc}</div>`;
        }
        return `<div class="ai-p">${esc}</div>`;
      }).join('');
    }).join('');
  }

  function engineBadgeText(eng, model) {
    if (eng === 'local_stats')   return '本機即時計算（0 額度・不出電腦）';
    if (eng === 'local_chat')    return '內建小幫手（即時回應・完全離線）';
    if (eng === 'local_meta')    return '系統狀態說明（即時回應・完全離線）';
    if (eng === 'local_kb_fast') return '本機手冊秒回（0 額度・完全離線）';
    if (eng === 'local_cache')   return '本機快取秒回（0 額度）';
    if (eng === 'ollama_chat')   return `本機離線 AI（${model || 'Ollama'}・完全離線）`;
    if (eng === 'ollama')        return `本機離線 AI（${model || 'Ollama'}・個資不出電腦）`;
    if (eng === 'live_weather')  return '即時氣象連線（Open-Meteo 真實預報）';
    if (eng === 'gemini_web')    return `智慧連網查資料（${model || 'Gemini'} ＋ 即時網路資料）`;
    if (eng === 'gemini_chat')   return `快速雲端 AI（${model || 'Gemini'}・零個資傳輸）`;
    if (eng === 'gemini')        return `快速雲端 AI（${model || 'Gemini'}・系統操作解答）`;
    if (eng === 'offline_kb')    return '離線手冊回答（0 額度）';
    return '';
  }

  function updateHeaderAndPrivacyLabels() {
    const sub = document.getElementById('ai-head-sub');
    const hint = document.getElementById('ai-privacy-hint');
    const sel = document.getElementById('ai-eng-sel');
    const isNarrow = window.innerWidth < 1100;

    if (sel) {
      const optAuto = sel.querySelector('option[value="auto"]');
      const optOl   = sel.querySelector('option[value="ollama"]');
      if (optAuto) optAuto.textContent = serverStatus.hasGemini ? '智慧混合（推薦）' : '智慧混合（本機）';
      if (optOl)   optOl.textContent   = serverStatus.ollama ? '純本機離線 AI' : '純本機 AI（未啟動）';
      sel.value = enginePref;
    }

    if (sub) {
      if (enginePref === 'offline') {
        sub.textContent = '純手冊精準比對・0 秒秒回・完全離線';
      } else if (enginePref === 'ollama') {
        sub.textContent = serverStatus.ollama ? `${serverStatus.model || 'Ollama'}・100% 純本機離線` : '本機 Ollama 未啟動';
      } else if (serverStatus.hasGemini) {
        sub.textContent = '個資走本機・一般問答走 Gemini 3.5（斷網切本機）';
      } else if (serverStatus.ollama) {
        sub.textContent = `${serverStatus.model || 'Ollama'}・本機無限免費`;
      } else {
        sub.textContent = '離線手冊問答 ＋ 本機即時統計';
      }
    }

    if (hint) {
      const dockTxt = isNarrow ? '浮動覆蓋模式・點左側空白或按 Esc 收合' : '右側並排不遮擋畫面・Alt+A 開關・Esc 收合';
      const privTxt = (enginePref === 'auto' && serverStatus.hasGemini)
        ? '長輩個資與數據 100% 本機計算・一般問答走快速雲端'
        : '100% 本機離線運算・零個資外洩';
      hint.textContent = `${privTxt}｜${dockTxt}`;
    }
  }

  function applyDrawerWidth(w) {
    drawerWidth = Math.max(320, Math.min(600, Math.round(w)));
    document.documentElement.style.setProperty('--ai-drawer-w', `${drawerWidth}px`);
    const wb = document.getElementById('ai-btn-wide');
    if (wb) wb.title = drawerWidth >= 450 ? '切回標準寬度 (372px)' : '加寬閱讀 (480px)';
  }

  function openManualAtSection(sectionId, mode) {
    const manualTabBtn = document.querySelector('.nav-tab[data-tab="manual"]');
    if (manualTabBtn) manualTabBtn.click();
    const frame = document.getElementById('manual-frame');
    if (!frame) return;

    const sendJump = () => {
      try {
        frame.contentWindow?.postMessage(
          { type: 'jump-manual-section', sectionId, mode: mode || 'daily' },
          '*'
        );
      } catch {}
    };

    const isReady = () => {
      try {
        return frame.contentDocument && frame.contentDocument.readyState === 'complete' &&
          !!frame.contentDocument.getElementById('doc-header');
      } catch {
        return false;
      }
    };

    if (isReady()) {
      sendJump();
    } else {
      const onLoad = () => {
        frame.removeEventListener('load', onLoad);
        setTimeout(sendJump, 120);
      };
      frame.addEventListener('load', onLoad);
    }
  }

  function flashDeepEl(selOrEl) {
    const el = typeof selOrEl === 'string' ? document.querySelector(selOrEl) : selOrEl;
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {}
    el.classList.remove('ai-deep-flash');
    void el.offsetWidth;
    el.classList.add('ai-deep-flash');
    setTimeout(() => el.classList.remove('ai-deep-flash'), 2600);
  }

  function setSelectValue(sel, val) {
    const el = document.querySelector(sel);
    if (!el || !val) return false;
    const hasOpt = Array.from(el.options || []).some((o) => o.value === val);
    if (!hasOpt) return false;
    el.value = val;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function handleDeepJump(act) {
    const tab = act.target;
    if (!tab) return;
    const tabBtn = document.querySelector(`.nav-tab[data-tab="${tab}"]`);
    if (tabBtn) tabBtn.click();

    if (tab === 'cases') {
      const frame = document.getElementById('case-system-frame');
      if (!frame) return;
      const payload = {
        type: 'open-case',
        name: act.clientName || '',
        tab: act.caseTab || 'record',
        recMonth: act.recMonth || '',
        highlightField: act.highlightField || '',
      };
      const sendMsg = () => { try { frame.contentWindow?.postMessage(payload, '*'); } catch {} };
      setTimeout(sendMsg, 120);
      setTimeout(sendMsg, 480);
      return;
    }

    setTimeout(() => {
      if (tab === 'stats') {
        const view = act.statView || 'monthly';
        const pill = document.querySelector(`#stat-view-pills .pill[data-stat-view="${view}"]`);
        if (pill) pill.click();
        setTimeout(() => {
          if (view === 'monthly' && act.yearMonth) setSelectValue('#ms-month-select', act.yearMonth);
          if (view === 'weekly' && act.yearMonth) setSelectValue('#wk-month-select', act.yearMonth);
          if (view === 'query') {
            if (act.yearMonth) setSelectValue('#stat-month', act.yearMonth);
            if (act.owner) setSelectValue('#stat-owner', act.owner);
          }
          setTimeout(() => flashDeepEl(act.highlightSel || (view === 'weekly' ? '#wk-summary-body' : (view === 'overview' ? '#stat-view-overview' : '#ms-top-grid'))), 90);
        }, 70);
        return;
      }

      if (tab === 'billing') {
        if (act.sourceFilter) {
          const sp = document.querySelector(`#bill-source-pills .pill[data-bsrc="${act.sourceFilter}"]`);
          if (sp) sp.click();
        }
        if (act.yearMonth) setSelectValue('#bill-month-select', act.yearMonth);
        setTimeout(() => {
          if (act.clientName) {
            const cards = Array.from(document.querySelectorAll('#bill-resident-list .res-card'));
            const hit = cards.find((c) => c.dataset.billRes === act.clientName);
            if (hit) {
              hit.click();
              try { hit.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
            }
          }
          setTimeout(() => flashDeepEl(act.highlightSel || '#bill-preview-stage'), 90);
        }, 90);
        return;
      }

      if (tab === 'attendance') {
        if (act.isoDate) {
          const inp = document.getElementById('entry-date');
          if (inp) {
            inp.value = act.isoDate;
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          }
          setTimeout(() => flashDeepEl(act.highlightSel || '#roster-list'), 100);
          return;
        }
        const mPill = document.querySelector('#att-range-pills .pill[data-range="month"]');
        if (mPill) mPill.click();
        if (act.yearMonth) setSelectValue('#att-month-select', act.yearMonth);
        const sInp = document.getElementById('att-search');
        if (sInp && typeof act.search === 'string') {
          sInp.value = act.search;
          sInp.dispatchEvent(new Event('input', { bubbles: true }));
        }
        setTimeout(() => flashDeepEl(act.highlightSel || '#att-month-kpis'), 100);
        return;
      }

      if (tab === 'clients') {
        if (act.sourceFilter) setSelectValue('#cli-source-filter', act.sourceFilter);
        if (act.ownerFilter) setSelectValue('#cli-owner-filter', act.ownerFilter);
        if (act.statusFilter) setSelectValue('#cli-status-filter', act.statusFilter);
        setTimeout(() => flashDeepEl(act.highlightSel || '#cli-roster-table'), 100);
      }
    }, 90);
  }

  function handleAction(act) {
    if (!act || !act.type) return;
    if (act.type === 'go_deep' && act.target) {
      handleDeepJump(act);
      return;
    }
    if (act.type === 'go_tab' && act.target) {
      const btn = document.querySelector(`.nav-tab[data-tab="${act.target}"]`);
      if (btn) btn.click();
      return;
    }
    if (act.type === 'open_manual' && act.target) {
      openManualAtSection(act.target, act.mode || (String(act.target).startsWith('m') ? 'maint' : 'daily'));
    }
  }

  function injectStyles() {
    if (document.getElementById('tiea-ai-styles')) return;
    const st = document.createElement('style');
    st.id = 'tiea-ai-styles';
    st.textContent = `
:root { --ai-drawer-w: 372px; }

.ai-top-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  background: rgba(255,255,255,0.16);
  color: #FFFFFF;
  border: 1px solid rgba(255,255,255,0.42);
  transition: 0.15s;
}
.ai-top-btn:hover { background: rgba(255,255,255,0.28); }
.ai-top-btn.active {
  background: #FFFFFF;
  color: #14534E;
  border-color: #FFFFFF;
}
.ai-top-btn svg { width: 14px; height: 14px; flex-shrink: 0; }

#app-shell { transition: width 0.16s ease; }
body.ai-resizing #app-shell { transition: none !important; }
body.ai-resizing iframe { pointer-events: none !important; }

/* Side-by-side docked layout on desktop (>= 1100px): ZERO overlap */
@media (min-width: 1100px) {
  body.ai-docked #app-shell {
    width: calc(100% - var(--ai-drawer-w));
  }
  body.ai-docked .brand-author { display: none; }
  body.ai-docked .nav-tab { padding: 8px 7.5px; font-size: 12.5px; }
  body.ai-docked .nav-tabs::-webkit-scrollbar { height: 4px; }
  body.ai-docked .nav-tabs::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 99px; }
}

/* Collapse multi-column cards cleanly when docked on 1100-1480px laptops so nothing overflows */
@media (min-width: 1100px) and (max-width: 1480px) {
  body.ai-docked .home-hero,
  body.ai-docked .ms-top-grid,
  body.ai-docked .ms-body-grid,
  body.ai-docked .wk-top-grid,
  body.ai-docked .expc-cat-grid,
  body.ai-docked .ocr-workbench,
  body.ai-docked .ocr-split,
  body.ai-docked .ext-work-grid {
    grid-template-columns: 1fr !important;
  }
  body.ai-docked .home-core-grid,
  body.ai-docked .home-bottom-grid {
    grid-template-columns: 1fr !important;
  }
}

/* Narrow-screen backdrop (< 1100px) so overlay mode is obvious & click-outside closes */
.ai-backdrop {
  position: fixed;
  inset: 0;
  z-index: 145;
  background: rgba(15, 23, 42, 0.34);
  display: none;
}
@media (max-width: 1099px) {
  body.ai-docked .ai-backdrop { display: block; }
}

.ai-panel {
  position: fixed;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 150;
  width: var(--ai-drawer-w);
  max-width: 92vw;
  background: #FFFFFF;
  border-left: 1px solid #CFDAD7;
  box-shadow: -4px 0 22px rgba(15, 23, 42, 0.12);
  display: none;
  flex-direction: column;
  overflow: hidden;
  font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif;
}
.ai-panel.open { display: flex; }

.ai-resizer {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6px;
  cursor: ew-resize;
  z-index: 5;
}
.ai-resizer:hover { background: rgba(31, 110, 102, 0.22); }

.ai-head {
  background: linear-gradient(135deg, #0d4a4c 0%, #146567 100%);
  color: #FFFFFF;
  padding: 10px 12px 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}
.ai-head-info { min-width: 0; flex: 1; }
.ai-head-title {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.28;
}
.ai-head-sub {
  font-size: 11px;
  opacity: 0.9;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ai-head-btns {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.ai-head-btn {
  border: 1px solid rgba(255,255,255,0.38);
  background: rgba(255,255,255,0.14);
  color: #FFFFFF;
  border-radius: 6px;
  padding: 4px 7px;
  font-size: 12px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.ai-head-btn:hover { background: rgba(255,255,255,0.26); }
.ai-eng-sel {
  border: 1px solid rgba(255,255,255,0.42);
  background: rgba(15, 58, 53, 0.58);
  color: #FFFFFF;
  border-radius: 6px;
  padding: 3px 5px;
  font-size: 11.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  max-width: 108px;
}
.ai-eng-sel option { color: #1E293B; background: #FFFFFF; }

.ai-quick-bar {
  background: #F4F8F7;
  border-bottom: 1px solid #E2EAE8;
  padding: 8px 12px;
  flex-shrink: 0;
}
.ai-quick-label {
  font-size: 11.5px;
  font-weight: 700;
  color: #546663;
  margin-bottom: 5px;
}
.ai-quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.ai-chip {
  border: 1px solid #C6D9D5;
  background: #FFFFFF;
  color: #1F6E66;
  border-radius: 999px;
  padding: 3.5px 9.5px;
  font-size: 12px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: 0.12s;
  text-align: left;
}
.ai-chip:hover {
  background: #E8F4F2;
  border-color: #1F6E66;
}

.ai-msgs {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 12px 14px;
  background: #F8FAFA;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ai-row {
  display: flex;
  flex-direction: column;
  max-width: 95%;
}
.ai-row.user { align-self: flex-end; align-items: flex-end; }
.ai-row.bot  { align-self: flex-start; align-items: flex-start; }

.ai-bubble {
  padding: 9px 12px;
  border-radius: 12px;
  font-size: 13.8px;
  line-height: 1.62;
  word-break: break-word;
}
.ai-row.user .ai-bubble {
  background: #1F6E66;
  color: #FFFFFF;
  border-bottom-right-radius: 3px;
}
.ai-row.bot .ai-bubble {
  background: #FFFFFF;
  color: #1E293B;
  border: 1px solid #DCE5E3;
  border-bottom-left-radius: 3px;
  box-shadow: 0 1px 2px rgba(15,23,42,0.04);
}
.ai-p { margin: 0 0 2px; }
.ai-li { padding-left: 10px; text-indent: -10px; margin: 2px 0; }
.ai-gap { height: 6px; }

.ai-inline-code {
  font-family: Consolas, "Courier New", monospace;
  font-size: 12.2px;
  background: #EEF4F3;
  color: #0F3E39;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid #D3E3E0;
  word-break: break-all;
}
.ai-copy-inline {
  cursor: pointer;
}
.ai-copy-inline:hover {
  background: #1F6E66;
  color: #FFFFFF;
  border-color: #1F6E66;
}
.ai-copy-inline.copied {
  background: #15803D;
  color: #FFFFFF;
  border-color: #15803D;
}

.ai-code-block {
  position: relative;
  margin: 6px 0;
  background: #0F172A;
  color: #E2E8F0;
  border-radius: 8px;
  padding: 8px 52px 8px 10px;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12.2px;
  overflow-x: auto;
}
.ai-code-block pre { margin: 0; white-space: pre-wrap; word-break: break-all; }
.ai-copy-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  border: 1px solid #475569;
  background: #1E293B;
  color: #F8FAFC;
  border-radius: 5px;
  padding: 2px 8px;
  font-size: 11px;
  font-family: inherit;
  cursor: pointer;
}
.ai-copy-btn:hover, .ai-copy-btn.copied {
  background: #1F6E66;
  border-color: #1F6E66;
}

.ai-meta-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 3px;
  padding: 0 2px;
}
.ai-meta {
  font-size: 11px;
  color: #6B7B78;
}
.ai-copy-ans {
  border: none;
  background: transparent;
  color: #64748B;
  font-size: 11px;
  font-family: inherit;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
}
.ai-copy-ans:hover { color: #1F6E66; }

.ai-redacted-note {
  margin-top: 6px;
  padding: 5px 8px;
  border-radius: 6px;
  background: #FEF3C7;
  color: #92400E;
  font-size: 11.5px;
}
.ai-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.ai-act-btn {
  border: 1px solid #1F6E66;
  background: #EBF5F3;
  color: #16564F;
  border-radius: 7px;
  padding: 5px 10px;
  font-size: 12.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition: 0.12s;
}
.ai-act-btn:hover { background: #1F6E66; color: #FFFFFF; }
.ai-act-btn.maint {
  border-color: #2B4C7E;
  background: #EEF3F9;
  color: #2B4C7E;
}
.ai-act-btn.maint:hover { background: #2B4C7E; color: #FFFFFF; }

.ai-thinking-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  color: #475569;
  font-size: 13px;
}
.ai-dots {
  display: inline-flex;
  gap: 3px;
  align-items: center;
}
.ai-dots span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #1F6E66;
  animation: aiPulse 1.1s infinite ease-in-out;
}
.ai-dots span:nth-child(2) { animation-delay: 0.18s; }
.ai-dots span:nth-child(3) { animation-delay: 0.36s; }
@keyframes aiPulse {
  0%, 80%, 100% { opacity: 0.25; transform: scale(0.8); }
  40% { opacity: 1; transform: scale(1.1); }
}
.ai-wait-btns {
  display: flex;
  gap: 6px;
  margin-top: 7px;
}
.ai-wait-btn {
  border: 1px solid #CBD5E1;
  background: #F8FAFC;
  color: #334155;
  border-radius: 6px;
  padding: 3px 9px;
  font-size: 11.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.ai-wait-btn:hover { border-color: #1F6E66; color: #1F6E66; }

.ai-foot {
  border-top: 1px solid #E2EAE8;
  background: #FFFFFF;
  padding: 9px 10px;
  display: flex;
  gap: 7px;
  align-items: center;
  flex-shrink: 0;
}
.ai-input {
  flex: 1;
  min-width: 0;
  border: 1px solid #CBD5E1;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13.5px;
  font-family: inherit;
  background: #F8FAFC;
  color: #1E293B;
}
.ai-input:focus {
  outline: none;
  border-color: #1F6E66;
  background: #FFFFFF;
  box-shadow: 0 0 0 3px rgba(31, 110, 102, 0.12);
}
.ai-send {
  border: none;
  background: #1F6E66;
  color: #FFFFFF;
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 13.5px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
}
.ai-send:hover:not(:disabled) { background: #175852; }
.ai-send:disabled { opacity: 0.5; cursor: not-allowed; }
.ai-privacy-hint {
  font-size: 11px;
  color: #7A8885;
  text-align: center;
  padding: 0 10px 7px;
  background: #FFFFFF;
}

@keyframes aiDeepFlash {
  0%   { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.72); background-color: rgba(254, 243, 199, 0.55); }
  50%  { box-shadow: 0 0 0 6px rgba(217, 119, 6, 0.25); background-color: rgba(254, 243, 199, 0.35); }
  100% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0); }
}
.ai-deep-flash {
  animation: aiDeepFlash 2.4s ease-out;
  border-radius: 8px;
}
@media print {
  .ai-top-btn, .ai-panel, .ai-backdrop { display: none !important; }
  body.ai-docked #app-shell { width: 100% !important; }
}
`;
    document.head.appendChild(st);
  }

  function renderQuickPrompts() {
    const box = document.getElementById('ai-quick-chips');
    if (!box) return;
    const tab = getActiveTabId();
    const list = TAB_QUICK_PROMPTS[tab] || TAB_QUICK_PROMPTS.home;
    box.innerHTML = list.map((q) => `<button type="button" class="ai-chip" data-ai-q="${escHtml(q)}">${escHtml(q)}</button>`).join('');
  }

  function renderMessages() {
    const listEl = document.getElementById('ai-msgs');
    if (!listEl) return;
    if (!messages.length) {
      listEl.innerHTML = `
        <div class="ai-row bot">
          <div class="ai-bubble">
            <div class="ai-p">你好！我是系統內建小幫手。</div>
            <div class="ai-gap"></div>
            <div class="ai-p">你可以直接點上方常見問題，或打字問我：</div>
            <div class="ai-li">・直接查數字＋一鍵直達（例：這個月出席率多少？誰喝最少水？誰成績最好？）</div>
            <div class="ai-li">・查單一長輩（例：輸入姓名問喝水、步行、血壓、體能、費用或固定排班）</div>
            <div class="ai-li">・上班無聊或累了，也可以直接跟我閒聊、講笑話或問中午吃什麼！</div>
          </div>
        </div>`;
      return;
    }

    listEl.innerHTML = messages.map((m, idx) => {
      if (m.role === 'user') {
        return `<div class="ai-row user"><div class="ai-bubble">${escHtml(m.text)}</div></div>`;
      }
      const validActs = Array.isArray(m.actions) ? m.actions.filter((a) => a && a.label) : [];
      const acts = validActs.length
        ? `<div class="ai-actions">${validActs.map((a, ai) =>
            `<button type="button" class="ai-act-btn${a.mode === 'maint' ? ' maint' : ''}" data-msg-idx="${idx}" data-act-idx="${ai}">${escHtml(a.label)} →</button>`
          ).join('')}</div>`
        : '';
      const redNote = m.redacted
        ? `<div class="ai-redacted-note">已自動遮蔽提問中的身分證／電話／地址等敏感欄位，保護長輩個資不外洩。</div>`
        : '';
      const metaLbl = m.engine ? engineBadgeText(m.engine, m.model) : '';
      const metaRow = `<div class="ai-meta-row">${metaLbl ? `<span class="ai-meta">${escHtml(metaLbl)}</span>` : ''}<button type="button" class="ai-copy-ans" data-copy-msg="${idx}">複製回答</button></div>`;
      return `<div class="ai-row bot">
        <div class="ai-bubble">${formatAnswerHtml(m.text)}${redNote}${acts}</div>
        ${metaRow}
      </div>`;
    }).join('');
    listEl.scrollTop = listEl.scrollHeight;
  }

  function clearThinkingUi() {
    if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
    document.getElementById('ai-typing')?.remove();
    currentAbort = null;
  }

  async function askQuestion(qRaw, opts = {}) {
    const q = String(qRaw || '').trim();
    if (!q || isSending) return;
    const isQuickChip = !!opts.quickChip;
    const overridePref = opts.enginePref || enginePref;

    const inp = document.getElementById('ai-input');
    const sendBtn = document.getElementById('ai-send');
    if (inp) inp.value = '';
    lastAskedQuestion = q;

    const prevHist = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    if (!opts.reuseUserMsg) {
      messages.push({ role: 'user', text: q });
      saveHistory();
      renderMessages();
    }

    const listEl = document.getElementById('ai-msgs');
    const typingEl = document.createElement('div');
    typingEl.className = 'ai-row bot';
    typingEl.id = 'ai-typing';
    typingEl.innerHTML = `
      <div class="ai-bubble">
        <div class="ai-thinking-bar">
          <span class="ai-dots"><span></span><span></span><span></span></span>
          <span id="ai-wait-text">小幫手查詢中...</span>
        </div>
        <div class="ai-wait-btns">
          <button type="button" class="ai-wait-btn" id="ai-btn-abort">停止</button>
          <button type="button" class="ai-wait-btn" id="ai-btn-fast-kb">改用秒回手冊</button>
        </div>
      </div>`;
    listEl?.appendChild(typingEl);
    if (listEl) listEl.scrollTop = listEl.scrollHeight;

    const startTs = Date.now();
    elapsedTimer = setInterval(() => {
      const sec = Math.floor((Date.now() - startTs) / 1000);
      const wt = document.getElementById('ai-wait-text');
      if (!wt) return;
      if (sec >= 6) {
        wt.textContent = `本機 AI 整理回答中（已 ${sec} 秒，首次暖機約 10–20 秒）…`;
      } else if (sec >= 2) {
        wt.textContent = `小幫手思考中（已 ${sec} 秒）…`;
      }
    }, 1000);

    currentAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    document.getElementById('ai-btn-abort')?.addEventListener('click', () => {
      if (currentAbort) currentAbort.abort();
    });
    document.getElementById('ai-btn-fast-kb')?.addEventListener('click', () => {
      const qRetry = lastAskedQuestion;
      if (currentAbort) currentAbort.abort();
      setTimeout(() => askQuestion(qRetry, { enginePref: 'offline', reuseUserMsg: true }), 40);
    });

    isSending = true;
    if (sendBtn) sendBtn.disabled = true;

    try {
      const resp = await fetch('/api/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        signal: currentAbort ? currentAbort.signal : undefined,
        body: JSON.stringify({
          question: q,
          activeTab: getActiveTabId(),
          history: prevHist,
          enginePref: overridePref,
          quickChip: isQuickChip,
        }),
      });
      const data = await resp.json();
      clearThinkingUi();
      if (!resp.ok || !data.ok) {
        messages.push({
          role: 'bot',
          isError: true,
          text: data.error || '目前無法取得回答，請先點上方「📖 操作手冊」查詢，或確認本機後台是否連線中。',
          actions: [{ label: '開啟「操作手冊」', type: 'go_tab', target: 'manual' }],
        });
      } else {
        messages.push({
          role: 'bot',
          text: data.answer || '',
          actions: data.actions || [],
          engine: data.engine || '',
          model: data.model || '',
          redacted: !!data.redacted,
        });
      }
    } catch (err) {
      clearThinkingUi();
      if (err && err.name === 'AbortError') {
        // User stopped or switched to instant manual mode
      } else {
        messages.push({
          role: 'bot',
          isError: true,
          text: '目前連不到本機後台。請確認電腦右下角工作列有綠底「自」圖示，或回桌面【個案系統】重擊「★自立賦能健康館整合系統」（緊急備援可直接雙擊「自立賦能健康館個案系統_整合版.html」離線使用）。',
          actions: [{ label: '開啟「操作手冊」', type: 'go_tab', target: 'manual' }],
        });
      }
    } finally {
      isSending = false;
      if (sendBtn) sendBtn.disabled = false;
      saveHistory();
      renderMessages();
      inp?.focus();
    }
  }

  function setPanelOpen(open) {
    isOpen = !!open;
    const panel = document.getElementById('ai-panel');
    const topBtn = document.getElementById('ai-fab');
    document.body.classList.toggle('ai-docked', isOpen);
    if (panel) panel.classList.toggle('open', isOpen);
    if (topBtn) topBtn.classList.toggle('active', isOpen);
    if (isOpen) {
      applyDrawerWidth(drawerWidth);
      updateHeaderAndPrivacyLabels();
      renderQuickPrompts();
      renderMessages();
      setTimeout(() => document.getElementById('ai-input')?.focus(), 60);
      // Warm up local Ollama model silently on first drawer open so first LLM reply is much faster
      if (!warmedUp && serverStatus.ollama && enginePref === 'auto') {
        warmedUp = true;
        fetch('/api/assistant/warmup', { method: 'POST' }).catch(() => {});
      }
    }
  }

  async function refreshStatus() {
    try {
      const r = await fetch('/api/assistant/status');
      const d = await r.json();
      if (d && d.ok) {
        serverStatus = {
          mode: d.mode || 'offline',
          model: d.model || '',
          ollama: !!d.ollama,
          hasGemini: !!d.hasGemini,
        };
        updateHeaderAndPrivacyLabels();
      }
    } catch {}
  }

  function bindResizer(resizerEl) {
    if (!resizerEl) return;
    resizerEl.addEventListener('mousedown', (e) => {
      e.preventDefault();
      document.body.classList.add('ai-resizing');
      const onMove = (ev) => {
        const nextW = window.innerWidth - ev.clientX;
        applyDrawerWidth(nextW);
      };
      const onUp = () => {
        document.body.classList.remove('ai-resizing');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        savePrefs();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  function mountWidget() {
    if (document.getElementById('ai-fab')) return;
    loadPrefs();
    injectStyles();
    applyDrawerWidth(drawerWidth);
    loadHistory();

    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'ai-fab';
    fab.className = 'ai-top-btn';
    fab.title = '開關右側「系統操作小幫手」側欄（快捷鍵 Alt+A）';
    fab.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
      </svg>
      <span>AI 小幫手</span>
    `;

    const backdrop = document.createElement('div');
    backdrop.id = 'ai-backdrop';
    backdrop.className = 'ai-backdrop';

    const panel = document.createElement('section');
    panel.id = 'ai-panel';
    panel.className = 'ai-panel';
    panel.setAttribute('aria-label', '系統操作小幫手');
    panel.innerHTML = `
      <div class="ai-resizer" id="ai-resizer" title="左右拖曳調整側欄寬度"></div>
      <div class="ai-head">
        <div class="ai-head-info">
          <div class="ai-head-title">系統操作小幫手</div>
          <div class="ai-head-sub" id="ai-head-sub">個資走本機・一般問答走 Gemini 3.5（斷網切本機）</div>
        </div>
        <div class="ai-head-btns">
          <select id="ai-eng-sel" class="ai-eng-sel" title="切換回答引擎">
            <option value="auto">智慧混合（推薦）</option>
            <option value="ollama">純本機離線 AI</option>
            <option value="offline">純手冊精準</option>
          </select>
          <button type="button" class="ai-head-btn" id="ai-btn-wide" title="切換標準／加寬側欄">⇄</button>
          <button type="button" class="ai-head-btn" id="ai-btn-clear" title="清除對話紀錄">清除</button>
          <button type="button" class="ai-head-btn" id="ai-btn-close" title="收合側欄（Esc）">✕</button>
        </div>
      </div>
      <div class="ai-quick-bar">
        <div class="ai-quick-label">這個畫面常問的問題（點一下直接問）：</div>
        <div class="ai-quick-chips" id="ai-quick-chips"></div>
      </div>
      <div class="ai-msgs" id="ai-msgs"></div>
      <div class="ai-foot">
        <input type="text" id="ai-input" class="ai-input" placeholder="打字問我：本月收入？明天排班？怎麼請假？" autocomplete="off" />
        <button type="button" id="ai-send" class="ai-send">送出</button>
      </div>
      <div class="ai-privacy-hint" id="ai-privacy-hint">100% 本機離線運算・零個資外洩｜右側並排不遮擋畫面</div>
    `;

    const topActions = document.querySelector('.topbar-actions');
    const shutdownBtn = document.getElementById('btn-shutdown-server');
    if (topActions && shutdownBtn) {
      topActions.insertBefore(fab, shutdownBtn);
    } else if (topActions) {
      topActions.appendChild(fab);
    } else {
      document.body.appendChild(fab);
    }
    document.body.appendChild(backdrop);
    document.body.appendChild(panel);

    fab.addEventListener('click', () => setPanelOpen(!isOpen));
    backdrop.addEventListener('click', () => setPanelOpen(false));
    document.getElementById('ai-btn-close')?.addEventListener('click', () => setPanelOpen(false));
    document.getElementById('ai-btn-clear')?.addEventListener('click', () => {
      messages = [];
      saveHistory();
      renderMessages();
    });
    document.getElementById('ai-btn-wide')?.addEventListener('click', () => {
      applyDrawerWidth(drawerWidth >= 450 ? 372 : 480);
      savePrefs();
    });
    document.getElementById('ai-eng-sel')?.addEventListener('change', (e) => {
      enginePref = e.target.value || 'auto';
      savePrefs();
      updateHeaderAndPrivacyLabels();
    });

    bindResizer(document.getElementById('ai-resizer'));

    document.getElementById('ai-quick-chips')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-ai-q]');
      if (chip) askQuestion(chip.dataset.aiQ, { quickChip: true });
    });

    document.getElementById('ai-msgs')?.addEventListener('click', (e) => {
      const cpInline = e.target.closest('.ai-copy-inline, .ai-copy-btn');
      if (cpInline && cpInline.dataset.copy) {
        copyTextToClipboard(cpInline.dataset.copy, cpInline);
        return;
      }
      const cpAns = e.target.closest('[data-copy-msg]');
      if (cpAns) {
        const mi = Number(cpAns.dataset.copyMsg);
        if (messages[mi]?.text) copyTextToClipboard(messages[mi].text, cpAns);
        return;
      }
      const btn = e.target.closest('.ai-act-btn');
      if (!btn) return;
      const mi = Number(btn.dataset.msgIdx);
      const ai = Number(btn.dataset.actIdx);
      const validActs = Array.isArray(messages[mi]?.actions) ? messages[mi].actions.filter((a) => a && a.label) : [];
      const act = validActs[ai];
      if (act) handleAction(act);
    });

    document.getElementById('ai-send')?.addEventListener('click', () => {
      askQuestion(document.getElementById('ai-input')?.value || '');
    });
    document.getElementById('ai-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        askQuestion(e.target.value);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) setPanelOpen(false);
      if (e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        setPanelOpen(!isOpen);
      }
    });
    window.addEventListener('resize', () => {
      if (isOpen) updateHeaderAndPrivacyLabels();
    });

    // Watch .nav-tabs class changes so programmatic tab jumps (Home CTAs, etc.) also refresh quick chips!
    const navTabs = document.querySelector('.nav-tabs');
    if (navTabs && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => {
        if (isOpen) renderQuickPrompts();
      });
      mo.observe(navTabs, { subtree: true, attributes: true, attributeFilter: ['class'] });
    }

    updateHeaderAndPrivacyLabels();
    renderQuickPrompts();
    renderMessages();
    refreshStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget);
  } else {
    mountWidget();
  }
})();
