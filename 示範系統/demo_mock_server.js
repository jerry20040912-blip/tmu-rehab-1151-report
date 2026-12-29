/* ==========================================================================
 * 自立賦能健康館整合系統 & 個案系統 — 離線可攜式去識別化示範模擬引擎
 * 用途：於無 server.ps1 (localhost:8765) 環境下，提供完整實機介面互動示範
 * 隱私聲明：本檔案內建資料全數為「合成去識別化示範資料」，不含任何真實個案個資
 * ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'tiea_demo_system_v1';

  function todayIso() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function createSeedState() {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const prevM = curM === 1 ? 12 : curM - 1;
    const prevY = curM === 1 ? curY - 1 : curY;
    const ymCur = `${curY}${String(curM).padStart(2, '0')}`;
    const ymPrev = `${prevY}${String(prevM).padStart(2, '0')}`;

    const owners = ['主責人員 A', '主責人員 B', '主責人員 C'];

    const clients = [
      { id: 'c1', source: '外部', name: '個案 A（示範）', owner: '主責人員 A', bed: '', lineName: '個案A家屬', greeting: '個案 A 學員／家屬您好：', feeMode: 'rehab_free', serviceStatus: 'active' },
      { id: 'c2', source: '行愛住民', name: '個案 B（示範）', owner: '主責人員 B', bed: '205-1', lineName: '', greeting: '個案 B 學員／家屬您好：', feeMode: '', serviceStatus: 'active' },
      { id: 'c3', source: '外部', name: '個案 C（示範）', owner: '主責人員 A', bed: '', lineName: '個案C家屬', greeting: '個案 C 學員／家屬您好：', feeMode: '', serviceStatus: 'active' },
      { id: 'c4', source: '外部', name: '學員01', owner: '主責人員 C', bed: '', lineName: '', greeting: '學員01 您好：', feeMode: '', serviceStatus: 'active' },
      { id: 'c5', source: '行愛住民', name: '學員02', owner: '主責人員 B', bed: '308-2', lineName: '', greeting: '學員02 您好：', feeMode: '', serviceStatus: 'active' },
      { id: 'c6', source: '外部', name: '學員03', owner: '主責人員 A', bed: '', lineName: '', greeting: '學員03 您好：', feeMode: 'rehab_free', serviceStatus: 'active' },
      { id: 'c7', source: '外部', name: '學員04', owner: '主責人員 C', bed: '', lineName: '', greeting: '學員04 您好：', feeMode: '', serviceStatus: 'active' },
      { id: 'c8', source: '行愛住民', name: '學員05', owner: '主責人員 B', bed: '512-1', lineName: '', greeting: '學員05 您好：', feeMode: '', serviceStatus: 'active' },
      { id: 'c9', source: '外部', name: '學員06', owner: '主責人員 A', bed: '', lineName: '', greeting: '學員06 您好：', feeMode: '', serviceStatus: 'paused', statusReason: '住院／身體狀況變化', statusDate: `${ymCur}-05`, statusNote: '示範暫停中個案' },
    ];

    const scheduleTemplates = {
      '1_0900-1200': ['個案 A（示範）', '個案 B（示範）', '學員01', '學員03'],
      '1_1330-1630': ['個案 C（示範）', '學員02', '學員04'],
      '2_0900-1200': ['個案 A（示範）', '學員03', '學員05'],
      '2_1330-1630': ['個案 B（示範）', '學員01', '學員02'],
      '3_0900-1200': ['個案 A（示範）', '個案 C（示範）', '學員04'],
      '3_1330-1630': ['個案 B（示範）', '學員03', '學員05'],
      '4_0900-1200': ['個案 A（示範）', '學員01', '學員04'],
      '4_1330-1630': ['個案 C（示範）', '學員02', '學員05'],
      '5_0900-1200': ['個案 B（示範）', '學員01', '學員03'],
      '5_1330-1630': ['個案 C（示範）', '學員02', '學員04'],
    };

    // Build realistic attendance records across prev month & current month (up to today)
    const records = [];
    let seq = 1;
    function addRec(y, m, d, slot, name, note) {
      const ym = `${y}${String(m).padStart(2, '0')}`;
      records.push({
        id: `rec_demo_${seq++}`,
        year: y,
        month: m,
        day: d,
        yearMonth: ym,
        timeSlot: slot,
        seq: seq,
        name,
        note: note || '',
      });
    }

    // Previous month sample days
    [2, 4, 6, 9, 11, 13, 16, 18, 20, 23, 25, 27].forEach((d, idx) => {
      addRec(prevY, prevM, d, '0900-1200', '個案 A（示範）', '');
      addRec(prevY, prevM, d, '0900-1200', '學員01', idx % 4 === 0 ? '遲到' : '');
      addRec(prevY, prevM, d, '0900-1200', '學員03', '');
      addRec(prevY, prevM, d, '1330-1630', '個案 B（示範）', '');
      addRec(prevY, prevM, d, '1330-1630', '學員02', '');
      if (idx % 2 === 0) addRec(prevY, prevM, d, '1330-1630', '個案 C（示範）', '補課');
    });

    // Current month up to yesterday/today
    const maxDay = Math.max(2, Math.min(28, now.getDate()));
    for (let d = 1; d <= maxDay; d++) {
      const dt = new Date(curY, curM - 1, d);
      const wk = dt.getDay();
      if (wk === 0 || wk === 6) continue;
      const amList = scheduleTemplates[`${wk}_0900-1200`] || [];
      const pmList = scheduleTemplates[`${wk}_1330-1630`] || [];
      if (d < now.getDate()) {
        amList.forEach((nm, i) => addRec(curY, curM, d, '0900-1200', nm, i === 2 && d % 5 === 0 ? '早退' : ''));
        pmList.forEach((nm) => addRec(curY, curM, d, '1330-1630', nm, ''));
      } else if (d === now.getDate()) {
        amList.slice(0, 2).forEach((nm) => addRec(curY, curM, d, '0900-1200', nm, ''));
      }
    }

    const leaves = [
      { id: 'lv_demo_1', year: curY, month: curM, day: Math.max(1, maxDay - 2), yearMonth: ymCur, timeSlot: '0900-1200', name: '學員04', leaveType: '請假' },
    ];

    const db = {
      owners,
      clients,
      deletedClients: [],
      records,
      leaves,
      suspensions: [
        { id: 'susp_demo_1', date: `${curY}-12-25`, label: '行憲紀念日', slot: 'all', reason: '國定假日停課', createdAt: new Date().toISOString() },
      ],
      noticeDrafts: [],
      scheduleTemplates,
      billingRule: {
        mode: 'tiered',
        tiers: [
          { from: 1, to: 1, fee: 2400, label: '第1次體驗／初評' },
          { from: 2, to: 12, fee: 2500, label: '第2–12次' },
          { from: 13, to: 9999, fee: 2200, label: '第13次起優惠' },
        ],
        flatFee: 2500,
        sourceFees: { '行愛住民': 2200, '外部': 2500 },
        rehabSubsidyEnabled: true,
        rehabSubsidyLimit: 12,
        rehabSubsidyFee: 0,
        rehabSubsidyStart: `${curY}-09-29`,
        rehabSubsidyEnd: `${curY}-12-31`,
      },
      nextCliId: 20,
      nextRecId: seq + 10,
      rehabApprovedNames: ['個案 A（示範）', '學員03'],
    };

    const cases = [
      {
        id: 'case_demo_a',
        name: '個案 A（示範）',
        group: '外部',
        sex: '男',
        cms: '4',
        dementia: '無',
        disability: '輕度',
        birth: '43.05.12',
        firstUse: `${curY}-06-17`,
        formDate: `${curY}-06-17`,
        author: '主責人員 A',
        tel: '02-XXXX-XXXX',
        mobile: '09XX-XXX-XXX',
        lang: '國語、台語',
        addr: '臺北市內湖區（去識別化示範）',
        regAddr: '臺北市內湖區（去識別化示範）',
        height: 165,
        weight: 62,
        background: '退休公務員，喜歡散步與下棋（示範去識別化資料）',
        hobby: '下棋、散步、園藝',
        ec: [{ name: '家屬 A', rel: '子女', tel: '', mobile: '09XX-XXX-XXX' }],
        med: '高血壓定期服藥控制中',
        risk: '起身偶有輕微頭暈，轉位需提醒慢起',
        toilet: '可自行如廁',
        cog: '意識清楚、溝通順暢',
        pickup: '家屬接送',
        daily: '目標每日補水 1,500ml，維持每週兩次到館訓練',
        issues: '下肢肌力偏弱，盼能減少對單拐依賴',
        updatedAt: new Date().toISOString(),
        as: [
          { date: `${curY}-06-17`, adl: { s: [10, 5, 5, 10, 10, 10, 10, 10, 5, 5] }, iadl: { s: [2, 2, 2, 1, 2, 2, 2, 3] } },
          { date: `${curY}-12-14`, adl: { s: [10, 5, 5, 10, 10, 15, 10, 10, 10, 5] }, iadl: { s: [3, 2, 2, 2, 2, 3, 2, 3] } },
        ],
        fit: [
          { date: `${curY}-06-17`, height: 165, weight: 62, tug1: 29, tug2: 27, tugDir: '右→左', tugM1: '單拐', tugM2: '單拐', m51: 11.4, m52: 10.8, m5M1: '單拐', m5M2: '單拐', cs10: 1, fr1: 17, fr2: 18 },
          { date: `${curY}-09-09`, height: 165, weight: 61.5, tug1: 25, tug2: 23, tugDir: '右→左', tugM1: '單拐', tugM2: '單拐', m51: 10.1, m52: 9.6, m5M1: '單拐', m5M2: '單拐', cs10: 4, fr1: 20, fr2: 21 },
          { date: `${curY}-12-14`, height: 165, weight: 61, tug1: 19, tug2: 17, tugDir: '右→左', tugM1: '獨立', tugM2: '獨立', m51: 8.5, m52: 8.0, m5M1: '獨立', m5M2: '獨立', cs10: 4, fr1: 25, fr2: 26 },
        ],
        visits: [
          { date: `${curY}-12-02`, arr: '09:05', temp: '36.4', bp1: '126/78', bp2: '122/74', pulse: '72', water: '600', chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.2', pw1t: '10', pw1m: '200', memo: '表現穩定，配合節奏出聲計數' },
          { date: `${curY}-12-09`, arr: '09:02', temp: '36.3', bp1: '124/76', bp2: '120/74', pulse: '70', water: '650', chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.4', pw1t: '10', pw1m: '233', memo: '步行穩定度提升，主動補水' },
          { date: `${curY}-12-16`, arr: '09:00', temp: '36.5', bp1: '122/74', bp2: '118/72', pulse: '68', water: '700', chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.5', pw1t: '12', pw1m: '300', memo: '可無輔具短距平穩行走' },
        ],
        mc: {
          lead: '主責人員 A',
          pwalk: [
            { d: `${curY}-06-20`, sp: '0.8', t: '10', dist: '133', note: '初階減重 30%' },
            { d: `${curY}-12-16`, sp: '1.5', t: '12', dist: '300', note: '減重降至 10%，步態流暢' },
          ],
          goal: [{ d: `${curY}-12-14`, dist: '2.0 km/日', note: '已達成獨立步行目標，進入維持期' }],
        },
        equip: {
          chest: { w: '10 kg', s: '2', note: '1-2-3-4 推、5-6-7-8 慢放' },
          legp: { w: '20 kg', s: '3', note: '座椅微調前後距離' },
          row: { w: '10 kg', s: '2', note: '挺胸收肩胛' },
          torso: { w: '5 kg', s: '2', note: '核心微前傾不憋氣' },
          lege: { w: '10 kg', s: '3', note: '雙側對稱伸展' },
          hip: { w: '15 kg', s: '2', note: '穩定骨盆控制' },
        },
      },
      {
        id: 'case_demo_b',
        name: '個案 B（示範）',
        group: '行愛',
        sex: '女',
        cms: '5',
        dementia: '輕度',
        disability: '中度',
        birth: '34.11.08',
        firstUse: `${curY}-09-18`,
        formDate: `${curY}-09-18`,
        author: '主責人員 B',
        tel: '02-XXXX-XXXX',
        mobile: '09XX-XXX-XXX',
        lang: '台語、國語',
        addr: '住宿機構住民（205-1 示範）',
        height: 154,
        weight: 51,
        background: '機構住民，初期較少主動運動，經團隊鼓勵後願意參與團體暖身',
        ec: [{ name: '家屬 B', rel: '配偶', tel: '', mobile: '09XX-XXX-XXX' }],
        updatedAt: new Date().toISOString(),
        as: [
          { date: `${curY}-09-18`, adl: { s: [10, 5, 5, 5, 5, 10, 5, 5, 5, 0] }, iadl: { s: [1, 1, 1, 0, 1, 1, 1, 2] } },
          { date: `${curY}-12-15`, adl: { s: [10, 5, 5, 10, 10, 10, 10, 10, 5, 5] }, iadl: { s: [2, 1, 1, 1, 1, 2, 1, 2] } },
        ],
        fit: [
          { date: `${curY}-09-18`, height: 154, weight: 51, tug1: 42, tug2: 40, tugDir: '右→左', tugM1: '助行器', tugM2: '助行器', m51: 16.5, m52: 15.8, m5M1: '助行器', m5M2: '助行器', cs10: 1, fr1: 14, fr2: 15 },
          { date: `${curY}-12-15`, height: 154, weight: 52, tug1: 24, tug2: 22, tugDir: '右→左', tugM1: '單拐', tugM2: '單拐', m51: 11.2, m52: 10.4, m5M1: '單拐', m5M2: '單拐', cs10: 3, fr1: 21, fr2: 22 },
        ],
        visits: [
          { date: `${curY}-12-04`, arr: '13:32', temp: '36.2', bp1: '132/80', bp2: '128/78', pulse: '76', water: '550', chest: '10x3', legp: '15x3', row: '10x3', torso: '10x3', lege: '10x3', hip: '10x3', pw1s: '0.6', pw1t: '8', pw1m: '80', memo: '能開心打招呼，轉位配合度佳' },
          { date: `${curY}-12-18`, arr: '13:30', temp: '36.4', bp1: '128/76', bp2: '124/74', pulse: '74', water: '600', chest: '10x3', legp: '15x3', row: '10x3', torso: '10x3', lege: '10x3', hip: '10x3', pw1s: '0.9', pw1t: '10', pw1m: '150', memo: '已進步為單拐穩定行走' },
        ],
        mc: { lead: '主責人員 B', pwalk: [{ d: `${curY}-12-18`, sp: '0.9', t: '10', dist: '150', note: '步幅放大' }], goal: [] },
        equip: {},
      },
      {
        id: 'case_demo_c',
        name: '個案 C（示範）',
        group: '外部',
        sex: '男',
        cms: '3',
        dementia: '無',
        disability: '輕度',
        birth: '38.03.22',
        firstUse: `${curY}-10-02`,
        formDate: `${curY}-10-02`,
        author: '主責人員 A',
        height: 170,
        weight: 68,
        updatedAt: new Date().toISOString(),
        as: [{ date: `${curY}-10-02`, adl: { s: [10, 5, 5, 10, 10, 15, 10, 10, 10, 5] }, iadl: { s: [3, 2, 2, 2, 2, 2, 2, 3] } }],
        fit: [
          { date: `${curY}-10-02`, height: 170, weight: 68, tug1: 18, tug2: 16, m51: 7.4, m52: 7.0, cs10: 3, fr1: 20, fr2: 21 },
          { date: `${curY}-12-12`, height: 170, weight: 67.5, tug1: 13, tug2: 12, m51: 5.9, m52: 5.5, cs10: 5, fr1: 27, fr2: 28 },
        ],
        visits: [
          { date: `${curY}-12-11`, arr: '13:35', temp: '36.6', bp1: '118/72', bp2: '116/70', pulse: '68', water: '750', chest: '15x3', legp: '20x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.8', pw1t: '15', pw1m: '450', memo: '體能良好' },
        ],
        mc: { lead: '主責人員 A', pwalk: [], goal: [] },
        equip: {},
      },
      {
        id: 'case_demo_01',
        name: '學員01',
        group: '外部',
        sex: '女',
        cms: '4',
        birth: '40.07.15',
        firstUse: `${curY}-10-15`,
        author: '主責人員 C',
        height: 158,
        weight: 55,
        updatedAt: new Date().toISOString(),
        as: [{ date: `${curY}-10-15`, adl: { s: [10, 5, 5, 10, 10, 10, 10, 10, 5, 5] }, iadl: { s: [2, 2, 2, 1, 2, 2, 2, 2] } }],
        fit: [
          { date: `${curY}-10-15`, height: 158, weight: 55, tug1: 26, tug2: 25, m51: 10.2, m52: 9.9, cs10: 2, fr1: 18, fr2: 19 },
        ],
        visits: [],
        mc: { lead: '主責人員 C', pwalk: [], goal: [] },
        equip: {},
      },
    ];

    const fileOf = {};
    cases.forEach((c) => { fileOf[c.id] = `case_${c.id}.json`; });

    return {
      db,
      cases,
      fileOf,
      trashCases: [],
      lastMergeAt: new Date().toISOString(),
      rehabDb: {
        plans: [
          {
            id: '115_rehab_demo',
            year: 115,
            name: '115年度社區復健計畫（示範）',
            sessions: [],
            roster: [
              { name: '個案 A（示範）', status: 'approved', quota: 12, used: 8 },
              { name: '學員03', status: 'approved', quota: 12, used: 6 },
            ],
            stories: [],
            surveys: [],
          },
        ],
        activePlanId: '115_rehab_demo',
      },
      ocrItems: [
        {
          id: 'ocr_demo_1',
          folder: '體能測試表',
          fileName: `${curY}${String(curM).padStart(2, '0')}18_個案A示範_體能測試表.jpg`,
          status: 'pending',
          detectedAt: new Date().toISOString(),
          parsed: { name: '個案 A（示範）', date: todayIso(), tug1: '18', tug2: '17', m51: '8.2', m52: '7.9', cs10: '4', fr1: '25' },
        },
      ],
    };
  }

  function loadStore() {
    try {
      if (window.top && window.top !== window && window.top.__TIEA_DEMO_STORE__) {
        return window.top.__TIEA_DEMO_STORE__;
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.db && Array.isArray(parsed.cases)) {
          try { if (window.top) window.top.__TIEA_DEMO_STORE__ = parsed; } catch (_) {}
          return parsed;
        }
      }
    } catch (_) {}
    const seed = createSeedState();
    saveStore(seed);
    return seed;
  }

  function saveStore(st) {
    try { if (window.top) window.top.__TIEA_DEMO_STORE__ = st; } catch (_) {}
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  window.__TIEA_DEMO_MODE__ = true;
  window.resetDemoSystem = function () {
    const seed = createSeedState();
    saveStore(seed);
    return seed;
  };

  function jsonResp(obj, status = 200) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  function triggerDownloadBlob(blob, fileName) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'demo_export.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (_) {}
  }

  const origFetch = window.fetch ? window.fetch.bind(window) : null;

  window.fetch = async function (input, init = {}) {
    const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    let urlObj;
    try {
      urlObj = new URL(rawUrl, 'http://localhost:8765');
    } catch (_) {
      return origFetch ? origFetch(input, init) : jsonResp({ ok: false, error: 'Bad URL' }, 400);
    }

    const path = urlObj.pathname;
    if (!path.startsWith('/api/')) {
      return origFetch ? origFetch(input, init) : jsonResp({ ok: false }, 404);
    }

    const method = String((init && init.method) || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
    let bodyObj = null;
    if (init && typeof init.body === 'string') {
      try { bodyObj = JSON.parse(init.body); } catch (_) { bodyObj = null; }
    }

    const st = loadStore();

    // ---- Health & State ----
    if (method === 'GET' && path === '/api/health') {
      return jsonResp({ ok: true, demoMode: true });
    }

    if (method === 'GET' && path === '/api/state') {
      const rehabClientMap = {};
      (st.db.rehabApprovedNames || []).forEach((n) => { rehabClientMap[n] = { status: 'approved' }; });
      return jsonResp({
        ok: true,
        demoMode: true,
        db: st.db,
        config: { tugFolder: '桌面\\TUG（示範）', caseFolder: '桌面\\【個案系統】\\個案系統資料（示範）' },
        lineRunning: false,
        rehabApprovedNames: st.db.rehabApprovedNames || [],
        rehabClientMap,
      });
    }

    // ---- Attendance Records ----
    if (method === 'POST' && path === '/api/records/batch') {
      const { year, month, day, timeSlot, items = [], leaves = [] } = bodyObj || {};
      const ym = `${year}${String(month).padStart(2, '0')}`;
      items.forEach((it) => {
        const nm = typeof it === 'string' ? it : it.name;
        const note = typeof it === 'string' ? '' : (it.note || '');
        const existing = st.db.records.find((r) => r.year === year && r.month === month && r.day === day && r.timeSlot === timeSlot && r.name === nm);
        if (existing) {
          existing.note = note;
        } else {
          const id = `rec_demo_${st.db.nextRecId++}`;
          st.db.records.push({ id, year, month, day, yearMonth: ym, timeSlot, seq: st.db.nextRecId, name: nm, note });
        }
      });
      leaves.forEach((lv) => {
        const nm = typeof lv === 'string' ? lv : lv.name;
        const lt = typeof lv === 'string' ? '請假' : (lv.leaveType || '請假');
        const exLv = st.db.leaves.find((x) => x.year === year && x.month === month && x.day === day && x.timeSlot === timeSlot && x.name === nm);
        if (!exLv) st.db.leaves.push({ id: `lv_demo_${Date.now()}_${Math.random().toString(36).slice(2,5)}`, year, month, day, yearMonth: ym, timeSlot, name: nm, leaveType: lt });
      });
      saveStore(st);
      return jsonResp({ ok: true, db: st.db, added: items.length });
    }

    if (method === 'PUT' && /^\/api\/records\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      const rec = st.db.records.find((r) => r.id === id);
      if (!rec) return jsonResp({ ok: false, error: '找不到出席紀錄' }, 404);
      Object.assign(rec, bodyObj || {});
      rec.yearMonth = `${rec.year}${String(rec.month).padStart(2, '0')}`;
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'DELETE' && /^\/api\/records\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      st.db.records = st.db.records.filter((r) => r.id !== id);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'DELETE' && /^\/api\/leaves\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      st.db.leaves = st.db.leaves.filter((r) => r.id !== id);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    // ---- Clients & Owners ----
    if (method === 'POST' && path === '/api/clients') {
      const c = { id: `c${st.db.nextCliId++}`, serviceStatus: 'active', ...(bodyObj || {}) };
      st.db.clients.push(c);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db, client: c });
    }

    if (method === 'PUT' && /^\/api\/clients\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      const c = st.db.clients.find((x) => x.id === id);
      if (!c) return jsonResp({ ok: false, error: '找不到個案' }, 404);
      Object.assign(c, bodyObj || {});
      saveStore(st);
      return jsonResp({ ok: true, db: st.db, client: c });
    }

    if (method === 'DELETE' && /^\/api\/clients\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      const idx = st.db.clients.findIndex((x) => x.id === id);
      if (idx >= 0) {
        const [removed] = st.db.clients.splice(idx, 1);
        removed.deletedAt = new Date().toISOString();
        st.db.deletedClients = st.db.deletedClients || [];
        st.db.deletedClients.unshift(removed);
      }
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'POST' && /^\/api\/clients\/deleted\/([^/]+)\/restore$/.test(path)) {
      const id = decodeURIComponent(path.split('/')[4]);
      const delList = st.db.deletedClients || [];
      const idx = delList.findIndex((x) => x.id === id);
      if (idx >= 0) {
        const [item] = delList.splice(idx, 1);
        delete item.deletedAt;
        st.db.clients.push(item);
      }
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'POST' && path === '/api/clients/status') {
      const { id, name, serviceStatus, customStatusLabel, closeReason, closeDate, closeNote } = bodyObj || {};
      const c = st.db.clients.find((x) => (id && x.id === id) || x.name === name);
      if (c) {
        c.serviceStatus = serviceStatus || 'active';
        if (customStatusLabel) c.customStatusLabel = customStatusLabel;
        c.statusReason = closeReason || '';
        c.statusDate = closeDate || '';
        c.statusNote = closeNote || '';
      }
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'POST' && path === '/api/owners') {
      const nm = String((bodyObj && bodyObj.name) || '').trim();
      if (nm && !st.db.owners.includes(nm)) st.db.owners.push(nm);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'PUT' && path === '/api/owners') {
      const { oldName, newName } = bodyObj || {};
      st.db.owners = st.db.owners.map((o) => (o === oldName ? newName : o));
      st.db.clients.forEach((c) => { if (c.owner === oldName) c.owner = newName; });
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'DELETE' && path === '/api/owners') {
      const nm = urlObj.searchParams.get('name') || (bodyObj && bodyObj.name);
      st.db.owners = st.db.owners.filter((o) => o !== nm);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'PUT' && path === '/api/schedule-templates') {
      if (bodyObj && bodyObj.scheduleTemplates) st.db.scheduleTemplates = bodyObj.scheduleTemplates;
      else if (bodyObj && bodyObj.key) st.db.scheduleTemplates[bodyObj.key] = bodyObj.names || [];
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'GET' && path === '/api/billing-rule') {
      return jsonResp({ ok: true, billingRule: st.db.billingRule });
    }

    if (method === 'PUT' && path === '/api/billing-rule') {
      st.db.billingRule = { ...st.db.billingRule, ...(bodyObj || {}) };
      saveStore(st);
      return jsonResp({ ok: true, db: st.db, billingRule: st.db.billingRule });
    }

    // ---- Suspensions & Notice Drafts ----
    if (method === 'POST' && path === '/api/suspensions/sync') {
      st.db.suspensions = (bodyObj && bodyObj.suspensions) || st.db.suspensions;
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'DELETE' && /^\/api\/suspensions\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      st.db.suspensions = (st.db.suspensions || []).filter((x) => x.id !== id);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db });
    }

    if (method === 'POST' && path === '/api/notice-drafts') {
      const draft = { id: `nd_${Date.now()}`, ...(bodyObj || {}) };
      st.db.noticeDrafts = st.db.noticeDrafts || [];
      st.db.noticeDrafts.unshift(draft);
      saveStore(st);
      return jsonResp({ ok: true, db: st.db, draft });
    }

    // ---- Case System (/api/cases*) ----
    if (method === 'GET' && path === '/api/cases') {
      return jsonResp({
        ok: true,
        folderName: '個案系統資料（示範沙盒）',
        cases: st.cases,
        fileOf: st.fileOf || {},
      });
    }

    if (method === 'PUT' && /^\/api\/cases\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      const c = (bodyObj && bodyObj.case) || bodyObj;
      if (!c) return jsonResp({ ok: false, error: '無個案資料' }, 400);
      c.id = c.id || id;
      c.updatedAt = new Date().toISOString();
      const idx = st.cases.findIndex((x) => x.id === c.id);
      if (idx >= 0) st.cases[idx] = c;
      else st.cases.unshift(c);
      const fn = `case_${c.id}.json`;
      st.fileOf[c.id] = fn;
      saveStore(st);
      return jsonResp({ ok: true, case: c, fileName: fn });
    }

    if (method === 'DELETE' && /^\/api\/cases\/([^/]+)$/.test(path)) {
      const id = decodeURIComponent(path.split('/').pop());
      const idx = st.cases.findIndex((x) => x.id === id);
      let trashFile = '';
      if (idx >= 0) {
        const [rem] = st.cases.splice(idx, 1);
        rem.deletedAt = new Date().toISOString();
        trashFile = `case_${rem.id}_${Date.now()}.json`;
        st.trashCases.unshift({ file: trashFile, id: rem.id, name: rem.name, group: rem.group || '', deletedAt: rem.deletedAt, caseObj: rem });
        delete st.fileOf[id];
      }
      saveStore(st);
      return jsonResp({ ok: true, trashFile });
    }

    if (method === 'GET' && path === '/api/cases/trash') {
      return jsonResp({
        ok: true,
        items: (st.trashCases || []).map((t) => ({ file: t.file, id: t.id, name: t.name, group: t.group, deletedAt: t.deletedAt })),
      });
    }

    if (method === 'POST' && path === '/api/cases/trash/restore') {
      const file = bodyObj && bodyObj.file;
      const idx = (st.trashCases || []).findIndex((t) => t.file === file);
      if (idx < 0) return jsonResp({ ok: false, error: '找不到回收站個案' }, 404);
      const [item] = st.trashCases.splice(idx, 1);
      const restored = item.caseObj;
      delete restored.deletedAt;
      st.cases.unshift(restored);
      st.fileOf[restored.id] = `case_${restored.id}.json`;
      saveStore(st);
      return jsonResp({ ok: true, case: restored, fileName: st.fileOf[restored.id] });
    }

    if (method === 'GET' && path === '/api/cases/sync-info') {
      return jsonResp({ ok: true, lastMergeAt: st.lastMergeAt || '' });
    }

    if (method === 'POST' && path === '/api/cases/sync-info') {
      st.lastMergeAt = new Date().toISOString();
      saveStore(st);
      return jsonResp({ ok: true, lastMergeAt: st.lastMergeAt });
    }

    if (method === 'POST' && (path === '/api/cases/backup' || path === '/api/cases/open-closed-folder' || path === '/api/cases/sync-to-attendance')) {
      return jsonResp({ ok: true, added: 0, updated: 0, totalCases: st.cases.length });
    }

    // ---- TUG Video List ----
    if (method === 'GET' && path === '/api/tug/list') {
      return jsonResp({ ok: true, exists: true, folder: '桌面\\TUG（示範）', folderName: 'TUG（示範）', folders: [] });
    }

    // ---- OCR / Auto-Rename / Admin Scans (Zone B Demo Boundary) ----
    if (method === 'GET' && path === '/api/ocr/config') {
      return jsonResp({ ok: true, config: { apiKeySet: false, model: 'gemini-2.5-flash (示範模式未外傳)', watchFolders: ['器材設定表', '體能測試表', '賦能活動實施紀錄表'] } });
    }
    if (method === 'GET' && path === '/api/ocr/scan') {
      return jsonResp({ ok: true, items: st.ocrItems || [], counts: { pending: (st.ocrItems || []).length, done: 0 } });
    }
    if (method === 'GET' && path === '/api/auto-rename/status') {
      return jsonResp({ ok: true, running: false, lastRunAt: '', renamedCount: 0, pendingFiles: [] });
    }
    if (method === 'GET' && path === '/api/admin-scans/state') {
      return jsonResp({ ok: true, vouchers: [], credits: [], assets: [], hrLogs: [] });
    }
    if (method === 'POST' && (path === '/api/admin-scans/recognize' || path === '/api/ocr/recognize')) {
      return jsonResp({
        ok: true,
        demoMode: true,
        data: {
          name: '示範新個案',
          sex: '女',
          birth: '42.08.10',
          cms: '4',
          note: '【Zone B 示範模擬】未連線外部 Gemini API，僅展示人工覆核欄位擷取介面',
        },
      });
    }

    // ---- Rehab Plan ----
    if (method === 'GET' && path === '/api/rehab/state') {
      return jsonResp({ ok: true, db: st.rehabDb });
    }

    // ---- Exports (Save / Download in Demo Mode) ----
    if (method === 'POST' && path === '/api/save-export') {
      const fn = urlObj.searchParams.get('fileName') || '示範匯出報表.xlsx';
      const cat = urlObj.searchParams.get('category') || '匯出報表';
      if (init && init.body instanceof Blob) {
        triggerDownloadBlob(init.body, fn);
      } else if (init && init.body instanceof ArrayBuffer) {
        triggerDownloadBlob(new Blob([init.body]), fn);
      }
      return jsonResp({
        ok: true,
        fileName: fn,
        savedPath: `【個案系統】\\匯出報表\\${cat}\\${fn}（示範模式已觸發下載）`,
      });
    }

    if (method === 'GET' && path === '/api/exports/list') {
      return jsonResp({
        ok: true,
        rootPath: '桌面\\【個案系統】\\匯出報表（示範沙盒）',
        categories: ['個案服務基本資料', '月結統計', '個案Excel'],
        files: [
          { relPath: '個案服務基本資料/個案服務基本資料(含契約內容)_示範.xlsx', category: '個案服務基本資料', fileName: '個案服務基本資料(含契約內容)_示範.xlsx', ext: '.xlsx', sizeBytes: 40234, modifiedAt: todayIso() + ' 14:15:00', downloadUrl: '#demo' },
          { relPath: '月結統計/自立賦能健康館_月結統計_示範.xlsx', category: '月結統計', fileName: '自立賦能健康館_月結統計_示範.xlsx', ext: '.xlsx', sizeBytes: 28410, modifiedAt: todayIso() + ' 14:10:00', downloadUrl: '#demo' },
        ],
      });
    }

    if (method === 'POST' && path === '/api/exports/open-folder') {
      return jsonResp({ ok: true, demoMode: true });
    }

    if (method === 'POST' && path === '/api/export-basic-info') {
      return jsonResp({
        ok: true,
        demoMode: true,
        count: (st.cases || []).length,
        fileName: '個案服務基本資料(含契約內容)_示範.xlsx',
        message: '示範模式已模擬產出《個案服務基本資料(含契約內容)》Excel（正式環境會產生含 40 欄公式與格式的 .xlsx 並存至匯出報表\\個案服務基本資料\\）',
      });
    }

    if (method === 'POST' && /^\/api\/(export-monthly-report|export-weekly-report|export-billing|export-docx|sync-main-excel|reimport-excel)$/.test(path)) {
      return jsonResp({
        ok: true,
        demoMode: true,
        message: '示範模式已模擬產出並歸檔至【匯出報表】資料夾（正式環境由 PowerShell 產生完整 .xlsx / .docx）',
      });
    }

    return jsonResp({ ok: true, demoMode: true });
  };
})();
