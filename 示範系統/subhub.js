(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

  const HUB_CONFIG = {
    attendance: {
      title: '📝 出席統計系統',
      subtitle: '請先選擇您要執行的出席作業',
      items: [
        {
          id: 'checkin',
          icon: '✅',
          title: '每日時段快速點名',
          desc: '依日期與上午／下午時段帶入預設名單，彈性調整出席、遲到、早退、補課或請假並一鍵登錄。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 0));
          },
        },
        {
          id: 'records',
          icon: '📋',
          title: '出席明細查詢與編輯（整月／單週／單日）',
          desc: '支援整月、單週與單日快速切換查詢，多日同時顯示時自動以不同色底分隔各日期。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 1));
          },
        },
        {
          id: 'schedule',
          icon: '🗓️',
          title: '管理每週預設排班名單',
          desc: '設定週一至週五上／下午的固定服務對象，點名時自動帶出名單。',
          modalTrigger: '#btn-open-schedule-mgr',
        },
      ],
    },

    stats: {
      title: '📊 月結與每週統計',
      subtitle: '請先選擇要檢視或匯出的統計報表類型',
      items: [
        {
          id: 'monthly',
          icon: '📅',
          title: '單月月結統計（同收費統計表）',
          desc: '檢視本月每日使用明細、來源彙總、主責收入與個人自費，一鍵匯出官方 Excel／PDF。',
          show: (sec) => {
            showAllContent(sec);
            $('#stat-view-pills .pill[data-stat-view="monthly"]')?.click();
          },
        },
        {
          id: 'weekly',
          icon: '📆',
          title: '每週出席統計（1–31日出席矩陣）',
          desc: '依每週一至週五統計使用人數與人次，呈現完整 1–31 日出席矩陣並匯出 Excel。',
          show: (sec) => {
            showAllContent(sec);
            $('#stat-view-pills .pill[data-stat-view="weekly"]')?.click();
          },
        },
        {
          id: 'overview',
          icon: '📈',
          title: '各月月結總覽（月對月對照）',
          desc: '跨月份比較每月總人次、服務人數與收費金額趨勢。',
          show: (sec) => {
            showAllContent(sec);
            $('#stat-view-pills .pill[data-stat-view="overview"]')?.click();
          },
        },
        {
          id: 'query',
          icon: '🔍',
          title: '跨月／條件進階統計查詢',
          desc: '自由篩選日期區間、來源與主責工作人員，查詢主責收入與個人累計使用次數。',
          show: (sec) => {
            showAllContent(sec);
            $('#stat-view-pills .pill[data-stat-view="query"]')?.click();
          },
        },
      ],
    },

    billing: {
      title: '🧾 個人每月使用明細',
      subtitle: '全館適用（行愛住民與外部學員皆可檢視、列印與匯出）',
      items: [
        {
          id: 'sheet',
          icon: '🧾',
          title: '檢視、列印與匯出個人每月使用明細',
          desc: '檢視全館每位學員本月使用日期、時段與費用明細，可篩選全館／僅行愛住民／僅外部學員，支援單人或整批列印與匯出 Excel／PDF。',
          show: (sec) => showAllContent(sec),
        },
        {
          id: 'rules',
          icon: '💳',
          title: '計費模式與復健計畫補助設定',
          desc: '調整階梯收費、單一固定價、依來源計費，或設定社區復健計畫 12 次補助自付額規則。',
          modalTrigger: '#tab-billing .btn-open-att-billing',
        },
      ],
    },

    notice: {
      title: '🖨️ 停課公告印製',
      subtitle: '請選擇要製作的公告類型',
      items: [
        {
          id: 'holiday',
          icon: '🗓️',
          title: '國定假日停課公告製作與列印',
          desc: '快速帶入國定假日日期、自動同步至出席行事曆，並即時列印或匯出 A4 官方 Word 公告。',
          show: (sec) => {
            showAllContent(sec);
            $('#mode-pills .pill[data-mode="holiday"]')?.click();
          },
        },
        {
          id: 'reschedule',
          icon: '🔄',
          title: '課程異動／補課公告製作',
          desc: '針對單一時段調課或補課製作異動公告，並同步更新出席行事曆。',
          show: (sec) => {
            showAllContent(sec);
            $('#mode-pills .pill[data-mode="reschedule"]')?.click();
          },
        },
      ],
    },

    line: {
      title: '💬 LINE 智慧客服與私訊通知',
      subtitle: '請選擇本次要使用的 LINE 功能',
      items: [
        {
          id: 'smart',
          icon: '🤖',
          title: 'LINE 智慧監測與自動回覆（連動請假／每日出席）',
          desc: '背景靜默監測電腦版 LINE 新訊息，由 AI 生成擬答給您審核後再傳，並自動偵測請假／補課／遲到一鍵寫入每日出席登記！',
          show: (sec) => {
            showAllContent(sec);
            $('.xmas-mode-bar', sec)?.classList.add('subhub-hidden');
            $('#line-mode-pills .pill[data-lmode="smart"]')?.click();
          },
        },
        {
          id: 'notice',
          icon: '📢',
          title: '停課／課程異動私訊通知',
          desc: '同步最新停課公告，自動勾選受影響的活躍學員，透過電腦版 LINE 一鍵逐筆發送。',
          show: (sec) => {
            showAllContent(sec);
            $('.xmas-mode-bar', sec)?.classList.add('subhub-hidden');
            $('#line-mode-pills .pill[data-lmode="notice"]')?.click();
          },
        },
        {
          id: 'christmas',
          icon: '🎄',
          title: '聖誕祝福＋互動式成長 Recap（私密雲端收件）',
          desc: '自動整合每人真實出席與體能進步數據，產生專屬聖誕互動網頁連結讓長輩留祝福或錄影片！',
          show: (sec) => {
            showAllContent(sec);
            $('.xmas-mode-bar', sec)?.classList.add('subhub-hidden');
            $('#line-mode-pills .pill[data-lmode="christmas"]')?.click();
          },
        },
      ],
    },

    ocr: {
      title: '📷 紙本表單辨識入檔中心',
      subtitle: '請先選擇您要掃描的紙本表單類別或設定',
      items: [
        {
          id: 'clinical',
          icon: '📋',
          title: '現場個案與照護表單掃描（4 種）',
          desc: '基本資料＋BI(ADL)/IADL＋特殊事件、服務契約／初篩表 PDF、紙本簽到表反推點名、水分攝取／照管派案單。',
          show: (sec) => {
            hideAllContent(sec);
            $('#ocr-hub-extended', sec)?.classList.remove('subhub-hidden', 'hidden');
            const clinicalTypes = ['intake_adl', 'contract_screen', 'signin_sheet', 'hydration_dispatch'];
            $$('#ext-mod-grid .ext-mod-card', sec).forEach((c) => {
              c.classList.toggle('subhub-hidden', !clinicalTypes.includes(c.dataset.stype));
            });
            $('#ext-mod-grid .ext-mod-card[data-stype="intake_adl"]')?.click();
          },
        },
        {
          id: 'admin',
          icon: '🧾',
          title: '部門行政、發票與人事財產掃描（4 種）',
          desc: '發票收據→零用金應付憑單、長照 120 積分證書、廠商報價→財產清冊、員工加班／請假單，皆支援官方 Excel 匯出。',
          show: (sec) => {
            hideAllContent(sec);
            $('#ocr-hub-extended', sec)?.classList.remove('subhub-hidden', 'hidden');
            const adminTypes = ['invoice_voucher', 'ltc_credit', 'asset_quote', 'hr_slip'];
            $$('#ext-mod-grid .ext-mod-card', sec).forEach((c) => {
              c.classList.toggle('subhub-hidden', !adminTypes.includes(c.dataset.stype));
            });
            $('#ext-mod-grid .ext-mod-card[data-stype="invoice_voucher"]')?.click();
          },
        },
        {
          id: 'folders',
          icon: '📁',
          title: '三資料夾自動監看（器材／體能／實施紀錄）',
          desc: '自動偵測【個案系統】三個資料夾的新照片，左右對照原圖核對並批次寫入個案檔案。',
          show: (sec) => {
            hideAllContent(sec);
            $('#ocr-hub-folders', sec)?.classList.remove('subhub-hidden', 'hidden');
            $('#ocr-hub-pills .pill[data-ohub="folders"]')?.click();
          },
        },
        {
          id: 'apikey',
          icon: '🔑',
          title: 'Gemini AI 金鑰與模型設定',
          desc: '管理您的 Google Gemini API Key 與預設辨識模型（gemini-3.5-flash-lite／flash）。',
          show: (sec) => {
            hideAllContent(sec);
            $('.ocr-top-card', sec)?.classList.remove('subhub-hidden');
          },
        },
      ],
    },

    clients: {
      title: '👥 個案與主責名單管理',
      subtitle: '請選擇要管理的名單或紀錄',
      items: [
        {
          id: 'roster',
          icon: '👥',
          title: '全體學員基本資料與床號設定',
          desc: '新增、編輯學員姓名、來源、行愛床號與負責主責人員。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 1));
          },
        },
        {
          id: 'owners',
          icon: '🧑‍⚕️',
          title: '主責工作人員名單管理',
          desc: '新增工作人員、更名（自動連動更新所有負責個案）或移除不再任職的主責。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 0));
          },
        },
        {
          id: 'history',
          icon: '📜',
          title: '歷史停課公告紀錄',
          desc: '查閱過往所有已留存的停課通知紀錄。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 2));
          },
        },
        {
          id: 'closed',
          icon: '📁',
          title: '結案／停服個案專區',
          desc: '集中查閱暫時停止服務、停止服務、結案與其他狀態個案（實體檔自動歸檔於「結案個案」資料夾）。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 3));
          },
        },
        {
          id: 'deleted',
          icon: '🗑️',
          title: '已刪除個案留底區（可還原）',
          desc: '集中留存所有已刪除個案的資料、刪除原因與歷史出席次數，隨時可一鍵還原至服務名單。',
          show: (sec) => {
            const cards = $$(':scope > .card', sec);
            cards.forEach((c, idx) => c.classList.toggle('subhub-hidden', idx !== 4));
          },
        },
      ],
    },
  };

  function getContentChildren(sec) {
    return Array.from(sec.children).filter(
      (el) => !el.classList.contains('subhub-menu') && !el.classList.contains('subhub-bar')
    );
  }
  function hideAllContent(sec) {
    getContentChildren(sec).forEach((el) => el.classList.add('subhub-hidden'));
  }
  function showAllContent(sec) {
    getContentChildren(sec).forEach((el) => el.classList.remove('subhub-hidden'));
  }

  function showHub(tabId) {
    const sec = $(`#tab-${tabId}`);
    if (!sec || !HUB_CONFIG[tabId]) return;
    hideAllContent(sec);
    $('.subhub-bar', sec)?.classList.add('hidden');
    $('.subhub-menu', sec)?.classList.remove('hidden');
    sec.dataset.subActive = '';
  }

  function enterSub(tabId, subId) {
    const sec = $(`#tab-${tabId}`);
    const cfg = HUB_CONFIG[tabId];
    if (!sec || !cfg) return;
    const item = cfg.items.find((x) => x.id === subId);
    if (!item) return;

    if (item.modalTrigger) {
      const btn = $(item.modalTrigger);
      if (btn) btn.click();
      return;
    }

    $('.subhub-menu', sec)?.classList.add('hidden');
    const bar = $('.subhub-bar', sec);
    if (bar) {
      bar.classList.remove('hidden');
      $('.subhub-cur-label', bar).textContent = `${item.icon} ${item.title}`;
      $$('.subhub-quick-btn', bar).forEach((b) => {
        b.classList.toggle('active', b.dataset.subId === subId);
      });
    }
    sec.dataset.subActive = subId;
    if (typeof item.show === 'function') item.show(sec);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function buildHubForTab(tabId) {
    const sec = $(`#tab-${tabId}`);
    const cfg = HUB_CONFIG[tabId];
    if (!sec || !cfg) return;

    // 1. Breadcrumb & quick-switch bar
    const bar = document.createElement('div');
    bar.className = 'subhub-bar hidden';
    bar.innerHTML = `
      <div class="subhub-bar-left">
        <button type="button" class="btn btn-outline btn-sm subhub-back-btn">← 返回【${cfg.title}】選單</button>
        <span class="subhub-sep">›</span>
        <strong class="subhub-cur-label"></strong>
      </div>
      <div class="subhub-bar-right">
        ${cfg.items.map((it) => `<button type="button" class="subhub-quick-btn" data-sub-id="${it.id}">${it.icon} ${it.title.replace(/（.*?）/g, '')}</button>`).join('')}
      </div>`;
    bar.querySelector('.subhub-back-btn').addEventListener('click', () => showHub(tabId));
    bar.addEventListener('click', (e) => {
      const qb = e.target.closest('.subhub-quick-btn');
      if (qb) enterSub(tabId, qb.dataset.subId);
    });

    // 2. Clean Sub-feature Choice Menu
    const menu = document.createElement('div');
    menu.className = 'subhub-menu';
    menu.innerHTML = `
      <div class="subhub-head">
        <h2>${cfg.title}</h2>
        <p class="muted">${cfg.subtitle}</p>
      </div>
      <div class="subhub-grid subhub-cols-${Math.min(cfg.items.length, 3)}">
        ${cfg.items.map((it) => `
          <button type="button" class="subhub-card" data-sub-id="${it.id}">
            <div class="subhub-ico">${it.icon}</div>
            <div class="subhub-body">
              <div class="subhub-card-title">${it.title}</div>
              <div class="subhub-card-desc">${it.desc}</div>
            </div>
            <div class="subhub-arrow">進入 →</div>
          </button>`).join('')}
      </div>`;
    menu.addEventListener('click', (e) => {
      const card = e.target.closest('.subhub-card');
      if (card) enterSub(tabId, card.dataset.subId);
    });

    sec.prepend(bar);
    sec.prepend(menu);
    showHub(tabId);
  }

  function initSubHubs() {
    if (window.__subhubInited) return;
    window.__subhubInited = true;
    Object.keys(HUB_CONFIG).forEach(buildHubForTab);

    // Expose deep-link & direct showHub helpers for cross-tab shortcuts and switchMainTab
    window.subhubEnter = (tabId, subId) => {
      window.__subhubDeep = { tabId, subId, ts: Date.now() };
      setTimeout(() => enterSub(tabId, subId), 30);
    };
    window.subhubShowHub = (tabId) => {
      if (!HUB_CONFIG[tabId]) return;
      const dl = window.__subhubDeep;
      if (dl && dl.tabId === tabId && (Date.now() - dl.ts) < 600) {
        enterSub(tabId, dl.subId);
      } else {
        showHub(tabId);
      }
    };

    // Deep-link specific cross-tab action buttons cleanly
    $('#btn-goto-line')?.addEventListener('click', () => {
      window.__subhubDeep = { tabId: 'line', subId: 'notice', ts: Date.now() };
      setTimeout(() => enterSub('line', 'notice'), 50);
    });
    document.addEventListener('click', (e) => {
      const goStat = e.target.closest('[data-go-stat]');
      if (goStat) {
        const sv = goStat.dataset.goStat || 'monthly';
        window.__subhubDeep = { tabId: 'stats', subId: sv, ts: Date.now() };
        setTimeout(() => enterSub('stats', sv), 40);
      }
      if (e.target.closest('#btn-jump-notice')) {
        window.__subhubDeep = { tabId: 'notice', subId: 'holiday', ts: Date.now() };
        setTimeout(() => enterSub('notice', 'holiday'), 40);
      }
      // Clicking an already-active top nav tab resets back to its sub-feature menu!
      const navBtn = e.target.closest('.nav-tab');
      if (navBtn && navBtn.dataset.tab && HUB_CONFIG[navBtn.dataset.tab]) {
        const tid = navBtn.dataset.tab;
        setTimeout(() => showHub(tid), 10);
      }
    }, true);

    // Watch tab-panel class transitions (e.g., from Home Dashboard cards) -> show clean sub-hub unless deep-linked
    Object.keys(HUB_CONFIG).forEach((tabId) => {
      const sec = $(`#tab-${tabId}`);
      if (!sec) return;
      let wasActive = sec.classList.contains('active');
      const obs = new MutationObserver(() => {
        const nowActive = sec.classList.contains('active');
        if (nowActive && !wasActive) {
          const dl = window.__subhubDeep;
          if (dl && dl.tabId === tabId && (Date.now() - dl.ts) < 600) {
            enterSub(tabId, dl.subId);
          } else {
            showHub(tabId);
          }
        }
        wasActive = nowActive;
      });
      obs.observe(sec, { attributes: true, attributeFilter: ['class'] });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSubHubs);
  } else {
    initSubHubs();
  }
  window.addEventListener('load', () => {
    if (!window.__subhubInited) initSubHubs();
  });
})();
