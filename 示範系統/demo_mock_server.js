/* ==========================================================================
 * 自立賦能健康館整合系統 & 個案系統 — 離線可攜式去識別化示範模擬引擎 (v2)
 * 更新日期：2026-12-31（完整涵蓋：AI 小幫手＋一鍵直達／離線看圖 OCR／純文字計費／操作手冊）
 * 隱私聲明：本檔案內建資料全數為「合成去識別化示範資料」，不含任何真實個案個資
 * ========================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'tiea_demo_system_v2';

  function todayIso() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function makeSvgFormPreview(title, name, dateStr, lines) {
    const rows = (lines || []).map((ln, idx) =>
      `<text x="42" y="${178 + idx * 34}" font-family="Microsoft JhengHei, sans-serif" font-size="18" fill="#1e293b">${ln}</text>`
    ).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="620" height="460" viewBox="0 0 620 460">
      <rect width="620" height="460" fill="#fffdf7" stroke="#cbd5e1" stroke-width="4" rx="10"/>
      <rect x="24" y="24" width="572" height="58" fill="#0f766e" rx="6"/>
      <text x="44" y="61" font-family="Microsoft JhengHei, sans-serif" font-size="22" font-weight="bold" fill="#ffffff">自立賦能健康館｜${title}（示範掃描件）</text>
      <text x="42" y="118" font-family="Microsoft JhengHei, sans-serif" font-size="19" font-weight="bold" fill="#0f3d38">長輩姓名：${name}　　填寫日期：${dateStr}</text>
      <line x1="36" y1="136" x2="584" y2="136" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6,4"/>
      ${rows}
      <rect x="36" y="388" width="548" height="46" fill="#ecfdf5" stroke="#10b981" stroke-width="1.5" rx="6"/>
      <text x="54" y="417" font-family="Microsoft JhengHei, sans-serif" font-size="15" font-weight="bold" fill="#065f46">🔒 100% 本機離線看圖 AI（Ollama qwen2.5vl:7b）辨識範例｜可留長輩姓名免塗改</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function createSeedState() {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const prevM = curM === 1 ? 12 : curM - 1;
    const prevY = curM === 1 ? curY - 1 : curY;
    const ymCur = `${curY}${String(curM).padStart(2, '0')}`;
    const ymPrev = `${prevY}${String(prevM).padStart(2, '0')}`;
    const curMM = String(curM).padStart(2, '0');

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
      { id: 'c9', source: '外部', name: '學員06', owner: '主責人員 A', bed: '', lineName: '', greeting: '學員06 您好：', feeMode: '', serviceStatus: 'paused', statusReason: '住院／身體狀況變化', statusDate: `${curY}-${curMM}-05`, statusNote: '示範暫停中個案' },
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

    // Current month up to today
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
        amList.slice(0, 3).forEach((nm) => addRec(curY, curM, d, '0900-1200', nm, ''));
      }
    }

    const leaves = [
      { id: 'lv_demo_1', year: curY, month: curM, day: Math.max(1, maxDay - 2), yearMonth: ymCur, timeSlot: '0900-1200', name: '學員04', leaveType: '事假' },
      { id: 'lv_demo_2', year: curY, month: curM, day: Math.max(1, maxDay - 4), yearMonth: ymCur, timeSlot: '1330-1630', name: '學員05', leaveType: '病假' },
      { id: 'lv_demo_3', year: curY, month: curM, day: Math.max(1, maxDay), yearMonth: ymCur, timeSlot: '0900-1200', name: '學員01', leaveType: '請假' },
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
        customText: '',
        customPlan: null,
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
          { date: `${curY}-${curMM}-14`, adl: { s: [10, 5, 5, 10, 10, 15, 10, 10, 10, 5] }, iadl: { s: [3, 2, 2, 2, 2, 3, 2, 3] } },
        ],
        fit: [
          { date: `${curY}-06-17`, height: 165, weight: 62, tug1: 29, tug2: 27, tugDir: '右→左', tugM1: '單拐', tugM2: '單拐', m51: 11.4, m52: 10.8, m5M1: '單拐', m5M2: '單拐', cs10: 1, fr1: 17, fr2: 18 },
          { date: `${curY}-09-09`, height: 165, weight: 61.5, tug1: 25, tug2: 23, tugDir: '右→左', tugM1: '單拐', tugM2: '單拐', m51: 10.1, m52: 9.6, m5M1: '單拐', m5M2: '單拐', cs10: 4, fr1: 20, fr2: 21 },
          { date: `${curY}-${curMM}-14`, height: 165, weight: 61, tug1: 19, tug2: 17, tugDir: '右→左', tugM1: '獨立', tugM2: '獨立', m51: 8.5, m52: 8.0, m5M1: '獨立', m5M2: '獨立', cs10: 4, fr1: 25, fr2: 26 },
        ],
        visits: [
          { date: `${curY}-${curMM}-02`, arr: '09:05', temp: '36.4', bp1: '126/78', bp2: '122/74', pulse: '72', water: '600', chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.2', pw1t: '10', pw1m: '200', memo: '表現穩定，配合節奏出聲計數' },
          { date: `${curY}-${curMM}-09`, arr: '09:02', temp: '36.3', bp1: '124/76', bp2: '120/74', pulse: '70', water: '650', chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.4', pw1t: '10', pw1m: '233', memo: '步行穩定度提升，主動補水' },
          { date: `${curY}-${curMM}-16`, arr: '09:00', temp: '36.5', bp1: '122/74', bp2: '118/72', pulse: '68', water: '750', chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.5', pw1t: '12', pw1m: '300', memo: '可無輔具短距平穩行走' },
        ],
        mc: {
          lead: '主責人員 A',
          pwalk: [
            { d: `${curY}-06-20`, sp: '0.8', t: '10', dist: '133', note: '初階減重 30%' },
            { d: `${curY}-${curMM}-16`, sp: '1.5', t: '12', dist: '300', note: '減重降至 10%，步態流暢' },
          ],
          goal: [{ d: `${curY}-${curMM}-14`, dist: '2.0 km/日', note: '已達成獨立步行目標，進入維持期' }],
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
          { date: `${curY}-${curMM}-15`, adl: { s: [10, 5, 5, 10, 10, 10, 10, 10, 5, 5] }, iadl: { s: [2, 1, 1, 1, 1, 2, 1, 2] } },
        ],
        fit: [
          { date: `${curY}-09-18`, height: 154, weight: 51, tug1: 42, tug2: 40, tugDir: '右→左', tugM1: '助行器', tugM2: '助行器', m51: 16.5, m52: 15.8, m5M1: '助行器', m5M2: '助行器', cs10: 1, fr1: 14, fr2: 15 },
          { date: `${curY}-${curMM}-15`, height: 154, weight: 52, tug1: 24, tug2: 22, tugDir: '右→左', tugM1: '單拐', tugM2: '單拐', m51: 11.2, m52: 10.4, m5M1: '單拐', m5M2: '單拐', cs10: 3, fr1: 21, fr2: 22 },
        ],
        visits: [
          { date: `${curY}-${curMM}-04`, arr: '13:32', temp: '36.2', bp1: '132/80', bp2: '128/78', pulse: '76', water: '450', chest: '10x3', legp: '15x3', row: '10x3', torso: '10x3', lege: '10x3', hip: '10x3', pw1s: '0.6', pw1t: '8', pw1m: '80', memo: '能開心打招呼，轉位配合度佳' },
          { date: `${curY}-${curMM}-18`, arr: '13:30', temp: '36.4', bp1: '128/76', bp2: '124/74', pulse: '74', water: '550', chest: '10x3', legp: '15x3', row: '10x3', torso: '10x3', lege: '10x3', hip: '10x3', pw1s: '0.9', pw1t: '10', pw1m: '150', memo: '已進步為單拐穩定行走' },
        ],
        mc: { lead: '主責人員 B', pwalk: [{ d: `${curY}-${curMM}-18`, sp: '0.9', t: '10', dist: '150', note: '步幅放大' }], goal: [] },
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
          { date: `${curY}-${curMM}-12`, height: 170, weight: 67.5, tug1: 13, tug2: 12, m51: 5.9, m52: 5.5, cs10: 5, fr1: 27, fr2: 28 },
        ],
        visits: [
          { date: `${curY}-${curMM}-05`, arr: '13:35', temp: '36.5', bp1: '120/74', bp2: '116/72', pulse: '68', water: '750', chest: '15x3', legp: '20x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.7', pw1t: '15', pw1m: '425', memo: '體能良好' },
          { date: `${curY}-${curMM}-11`, arr: '13:35', temp: '36.6', bp1: '118/72', bp2: '116/70', pulse: '68', water: '800', chest: '15x3', legp: '20x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3', pw1s: '1.8', pw1t: '15', pw1m: '450', memo: '全館體能模範生，主動補水達標' },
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
          { date: `${curY}-10-15`, height: 158, weight: 55, tug1: 28, tug2: 27, m51: 11.2, m52: 10.9, cs10: 2, fr1: 17, fr2: 18 },
        ],
        visits: [
          { date: `${curY}-${curMM}-10`, arr: '09:10', temp: '36.4', bp1: '130/78', bp2: '126/76', pulse: '75', water: '400', chest: '10x3', legp: '10x3', row: '10x3', torso: '10x3', lege: '10x3', hip: '10x3', pw1s: '0.8', pw1t: '10', pw1m: '133', memo: '需提醒多補水' },
        ],
        mc: { lead: '主責人員 C', pwalk: [], goal: [] },
        equip: {},
      },
    ];

    const fileOf = {};
    cases.forEach((c) => { fileOf[c.id] = `case_${c.id}.json`; });

    const fitPreview = makeSvgFormPreview('體能測試表', '個案 A（示範）', todayIso(), [
      '身高 / 體重：165 cm / 61.0 kg',
      'TUG 起身走：18.0 秒（第1次） / 17.0 秒（第2次）［獨立］',
      '5m 步行測試：8.2 秒 / 7.9 秒［獨立］',
      'CS-10 坐站測試：4 分　　FR 前伸平衡：25 cm / 26 cm',
      '備註：步態穩健，表現持續進步！',
    ]);
    const visitPreview = makeSvgFormPreview('賦能活動實施紀錄表', '個案 B（示範）', todayIso(), [
      '到館時間：13:30　體溫：36.3°C　脈搏：74 bpm',
      '血壓：前 126/76 mmHg → 後 122/74 mmHg',
      '飲水量：650 ml（主動補水表現佳）',
      '動力步行：速度 1.0 km/h × 12 分 ＝ 200 公尺',
      '六項復能器材：全部完成 15 次 × 3 組',
    ]);

    return {
      db,
      cases,
      fileOf,
      trashCases: [],
      lastMergeAt: new Date().toISOString(),
      ocrConfig: {
        hasKey: true,
        maskedKey: '本機離線',
        model: 'ollama:qwen2.5vl:7b',
      },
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
      ocrFiles: [
        {
          key: `fit/${ymCur}18_個案A示範_體能測試表.jpg`,
          name: `${ymCur}18_個案A示範_體能測試表.jpg`,
          guessedName: '個案 A（示範）',
          formType: 'fit',
          status: 'recognized',
          mtime: `${todayIso()} 10:15`,
          size: 412800,
          matchedCaseFile: 'case_case_demo_a.json',
          previewDataUrl: fitPreview,
          parsedData: {
            patientName: '個案 A（示範）',
            fit: [{
              date: todayIso(), height: '165', weight: '61',
              tug1: '18', tug2: '17', tugDir: '右→左', tugM1: '獨立', tugM2: '獨立',
              m51: '8.2', m52: '7.9', m5M1: '獨立', m5M2: '獨立',
              cs10: '4', fr1: '25', fr2: '26',
            }],
          },
        },
        {
          key: `visits/${ymCur}19_個案B示範_活動實施紀錄表.jpg`,
          name: `${ymCur}19_個案B示範_活動實施紀錄表.jpg`,
          guessedName: '個案 B（示範）',
          formType: 'visits',
          status: 'new',
          mtime: `${todayIso()} 14:20`,
          size: 389120,
          matchedCaseFile: 'case_case_demo_b.json',
          previewDataUrl: visitPreview,
          parsedData: null,
          _demoParsed: {
            patientName: '個案 B（示範）',
            visits: [{
              date: todayIso(), arr: '13:30', temp: '36.3', bp1: '126/76', bp2: '122/74', pulse: '74',
              water: '650', pw1s: '1.0', pw1t: '12', pw1m: '200',
              chest: '15x3', legp: '15x3', row: '15x3', torso: '15x3', lege: '15x3', hip: '15x3',
              memo: '離線看圖 AI 辨識示範：補水達標，步態平穩',
            }],
          },
        },
      ],
    };
  }

  function loadStore() {
    try {
      if (window.top && window.top !== window && window.top.__TIEA_DEMO_STORE_V2__) {
        return window.top.__TIEA_DEMO_STORE_V2__;
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.db && Array.isArray(parsed.cases)) {
          try { if (window.top) window.top.__TIEA_DEMO_STORE_V2__ = parsed; } catch (_) {}
          return parsed;
        }
      }
    } catch (_) {}
    const seed = createSeedState();
    saveStore(seed);
    return seed;
  }

  function saveStore(st) {
    try { if (window.top) window.top.__TIEA_DEMO_STORE_V2__ = st; } catch (_) {}
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  // ==================== PLAIN-TEXT BILLING RULE PARSER (OFFLINE DEMO) ====================
  function parsePlainTextBillingRule(rawText) {
    const txt = String(rawText || '').trim();
    if (!txt) throw new Error('請先輸入純文字收費敘述');

    const groups = [];
    const lines = txt.split(/[；;\n。]+/).map((s) => s.trim()).filter(Boolean);

    function parseSegment(seg, forcedSource) {
      const g = {
        label: seg.slice(0, 28),
        match: { source: forcedSource || 'all', slot: 'all', weekday: 'all' },
        type: 'per_visit',
        countScope: /每月|當月/.test(seg) ? 'month' : 'cumulative',
        defaultFee: 2500,
        tiers: [],
        firstFreeCount: 0,
        discountPct: 100,
        monthlyCap: 0,
      };
      if (!forcedSource) {
        if (/行愛|住民/.test(seg) && !/外部/.test(seg)) g.match.source = '行愛住民';
        else if (/外部/.test(seg) && !/住民/.test(seg)) g.match.source = '外部';
      }
      if (/上午/.test(seg) && !/下午/.test(seg)) g.match.slot = 'morning';
      else if (/下午/.test(seg) && !/上午/.test(seg)) g.match.slot = 'afternoon';

      const mFree = seg.match(/前\s*(\d+)\s*次免費|首\s*(\d+)\s*次免費|第\s*1\s*次免費/);
      if (mFree) g.firstFreeCount = Number(mFree[1] || mFree[2] || 1);

      const mCap = seg.match(/(?:每月上限|月上限|最多收|封頂)\s*\$?\s*([\d,]+)/);
      if (mCap) g.monthlyCap = Number(mCap[1].replace(/,/g, ''));

      const mDisc = seg.match(/打\s*(\d(?:\.\d)?)\s*折/);
      if (mDisc) {
        const dVal = Number(mDisc[1]);
        g.discountPct = dVal < 10 ? Math.round(dVal * 10) : Math.round(dVal);
      }

      const mHour = seg.match(/每小時\s*\$?\s*([\d,]+)/);
      const mMonth = seg.match(/(?:月費|每月固定|包月)\s*\$?\s*([\d,]+)/);
      const mPkg = seg.match(/(\d+)\s*堂\s*(?:套票|方案|優惠)?\s*\$?\s*([\d,]+)/);

      if (/免費|0\s*元/.test(seg) && !mFree && !mHour && !mMonth && !mPkg && !/[1-9]\d{2,}/.test(seg)) {
        g.type = 'free';
        g.defaultFee = 0;
      } else if (mHour) {
        g.type = 'hourly';
        g.hourlyRate = Number(mHour[1].replace(/,/g, ''));
        g.defaultHours = 3;
      } else if (mMonth) {
        g.type = 'monthly_flat';
        g.monthlyFee = Number(mMonth[1].replace(/,/g, ''));
        const mInc = seg.match(/含\s*(\d+)\s*次/);
        const mExt = seg.match(/(?:超過|加購|額外).*?(\d[\d,]*)/);
        g.includedVisits = mInc ? Number(mInc[1]) : 0;
        g.extraVisitFee = mExt ? Number(mExt[1].replace(/,/g, '')) : 0;
      } else if (mPkg) {
        g.type = 'package';
        g.packageSize = Number(mPkg[1]);
        g.packageFee = Number(mPkg[2].replace(/,/g, ''));
        g.packageSpread = /均攤|平攤|分攤/.test(seg);
      } else {
        // Parse tiered or flat fees
        const tierRe = /第\s*(\d+)\s*(?:[-~～到至]\s*(\d+)\s*)?次(?:起|以上)?[^0-9$]*\$?\s*([\d,]+)/g;
        let tm;
        while ((tm = tierRe.exec(seg)) !== null) {
          const from = Number(tm[1]);
          const to = tm[2] ? Number(tm[2]) : (/起|以上/.test(tm[0]) ? 9999 : from);
          const fee = Number(tm[3].replace(/,/g, ''));
          g.tiers.push({ from, to, fee });
        }
        const mFlat = seg.match(/(?:每次|單次|一律|收費|每堂)\s*\$?\s*([\d,]+)/) || seg.match(/\$?\s*([\d,]{3,})\s*元/);
        if (mFlat) g.defaultFee = Number(mFlat[1].replace(/,/g, ''));
        else if (g.tiers.length) g.defaultFee = g.tiers[g.tiers.length - 1].fee;
      }
      return g;
    }

    if (lines.length > 1) {
      lines.forEach((ln) => groups.push(parseSegment(ln, null)));
    } else {
      // Check if one sentence contains both 住民 and 外部
      const mBothRes = txt.match(/(?:行愛)?住民[^，,]*?\$?\s*([\d,]{3,})/);
      const mBothExt = txt.match(/外部[^，,]*?\$?\s*([\d,]{3,})/);
      if (mBothRes && mBothExt) {
        const g1 = parseSegment(txt, '行愛住民');
        g1.defaultFee = Number(mBothRes[1].replace(/,/g, ''));
        g1.label = `行愛住民（$${g1.defaultFee}）`;
        const g2 = parseSegment(txt, '外部');
        g2.defaultFee = Number(mBothExt[1].replace(/,/g, ''));
        g2.label = `外部學員（$${g2.defaultFee}）`;
        groups.push(g1, g2);
      } else {
        groups.push(parseSegment(txt, null));
      }
    }

    const summary = groups.map((g) => {
      const who = g.match.source === 'all' ? '全館' : g.match.source;
      if (g.type === 'monthly_flat') return `${who}月費 $${g.monthlyFee.toLocaleString()}${g.includedVisits ? `（含 ${g.includedVisits} 次）` : ''}`;
      if (g.type === 'package') return `${who}${g.packageSize} 堂套票 $${g.packageFee.toLocaleString()}`;
      if (g.type === 'hourly') return `${who}每小時 $${g.hourlyRate.toLocaleString()}（預設 3 小時）`;
      if (g.tiers.length) return `${who}階梯計費（${g.tiers.map((t) => `第${t.from}${t.to < 9000 ? '-' + t.to : '+'}次 $${t.fee}`).join('、')}）`;
      return `${who}每次 $${g.defaultFee.toLocaleString()}${g.firstFreeCount ? `（前 ${g.firstFreeCount} 次免費）` : ''}${g.monthlyCap ? `（月上限 $${g.monthlyCap.toLocaleString()}）` : ''}`;
    }).join('；');

    return { summary, groups, source: 'demo_local_parser' };
  }

  // ==================== LIVE-CALCULATING OFFLINE AI HELPER ====================
  function computeFeeForDemo(rec, idxForClient, st) {
    const cl = (st.db.clients || []).find((c) => c.name === rec.name);
    if (cl && (cl.feeMode === 'free' || cl.feeMode === 'rehab_free')) return 0;
    const rule = st.db.billingRule || {};
    if (rule.mode === 'flat') return Number(rule.flatFee || 2500);
    if (rule.mode === 'by_source') return Number((rule.sourceFees && cl && rule.sourceFees[cl.source]) || 2500);
    if (idxForClient <= 1) return 2400;
    if (idxForClient <= 12) return 2500;
    return 2200;
  }

  function handleDemoAiAsk(st, payload) {
    const q = String((payload && payload.question) || '').trim();
    const pref = String((payload && payload.enginePref) || 'auto');
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const prevM = curM === 1 ? 12 : curM - 1;
    const prevY = curM === 1 ? curY - 1 : curY;
    const ymCur = `${curY}${String(curM).padStart(2, '0')}`;
    const ymPrev = `${prevY}${String(prevM).padStart(2, '0')}`;
    const ymDash = `${curY}-${String(curM).padStart(2, '0')}`;

    const recs = st.db.records || [];
    const leaves = st.db.leaves || [];
    const clients = st.db.clients || [];
    const cases = st.cases || [];

    // Check if question mentions a specific demo client
    const matchedCase = cases.find((c) => q.includes(c.name) || q.includes(c.name.replace('（示範）', '')));
    const matchedClient = clients.find((c) => q.includes(c.name) || q.includes(c.name.replace('（示範）', '')));

    // 1) Attendance Rate / Leave Rate
    if (/出席率|請假率|今天誰請假|今天出席|這個月出席/.test(q)) {
      const isToday = /今天|今日/.test(q);
      const dayRecs = isToday ? recs.filter((r) => r.year === curY && r.month === curM && r.day === now.getDate()) : recs.filter((r) => r.yearMonth === ymCur);
      const dayLvs = isToday ? leaves.filter((l) => l.year === curY && l.month === curM && l.day === now.getDate()) : leaves.filter((l) => l.yearMonth === ymCur);
      const attN = dayRecs.length;
      const lvN = dayLvs.length;
      const tot = attN + lvN;
      const rate = tot > 0 ? ((attN / tot) * 100).toFixed(1) : '100.0';
      const leaveNames = dayLvs.map((l) => `${l.name}（${l.month}/${l.day} ${l.leaveType || '請假'}）`).join('、') || '無';
      const label = isToday ? `今日（${curY}/${curM}/${now.getDate()}）` : `本月（${curY} 年 ${curM} 月）`;
      return {
        ok: true,
        engine: 'local_stats',
        answer: `📊 **${label}出席率統計（示範沙盒即時精算）**\n・實際出席：**${attN} 人次**\n・請假人次：**${lvN} 人次**（${leaveNames}）\n・總應到人次：${tot} 人次\n・**出席率：${rate}%**（請假率 ${(100 - Number(rate)).toFixed(1)}%）\n\n點下方按鈕可直接跳到出席紀錄並高亮 KPI 區！`,
        actions: [{
          label: isToday ? '直達今日點名畫面' : `直達 ${curM} 月出席紀錄`,
          type: 'go_deep',
          target: 'attendance',
          yearMonth: isToday ? undefined : ymCur,
          isoDate: isToday ? todayIso() : undefined,
        }],
      };
    }

    // 2) Revenue / Billing / Top spender / Monthly summary
    if (/收入|多少錢|消費最高|住民.*錢|收費標準|各月收入/.test(q)) {
      if (/收費標準/.test(q)) {
        const br = st.db.billingRule || {};
        const modeTxt = br.mode === 'custom_text' && br.customPlan ? `純文字自訂收費（${br.customPlan.summary}）`
          : br.mode === 'flat' ? `全館單一價每次 $${br.flatFee}`
          : br.mode === 'by_source' ? `依身分區分（行愛住民 $${br.sourceFees?.['行愛住民'] || 2200}／外部 $${br.sourceFees?.['外部'] || 2500}）`
          : '階梯計費（第1次 $2,400、第2–12次 $2,500、第13次起 $2,200；復健補助名單免費）';
        return {
          ok: true,
          engine: 'local_stats',
          answer: `💳 **目前全館收費標準**：${modeTxt}\n\n您隨時可以點月結或收費視窗的「設定收費標準」，改用**純文字敘述**自訂任意收費方式！`,
          actions: [{ label: '前往月結與收費設定', type: 'go_deep', target: 'stats', statView: 'monthly', yearMonth: ymCur }],
        };
      }
      const calcYm = (ym) => {
        const list = recs.filter((r) => r.yearMonth === ym);
        const byName = {};
        let total = 0;
        let resTotal = 0;
        list.forEach((r) => {
          byName[r.name] = (byName[r.name] || 0) + 1;
          const fee = computeFeeForDemo(r, byName[r.name], st);
          total += fee;
          const cl = clients.find((c) => c.name === r.name);
          if (cl && cl.source === '行愛住民') resTotal += fee;
        });
        const feeByName = {};
        const cntMap = {};
        list.forEach((r) => {
          cntMap[r.name] = (cntMap[r.name] || 0) + 1;
          feeByName[r.name] = (feeByName[r.name] || 0) + computeFeeForDemo(r, cntMap[r.name], st);
        });
        const ranked = Object.entries(feeByName).sort((a, b) => b[1] - a[1]);
        return { total, resTotal, count: list.length, ranked };
      };
      const cur = calcYm(ymCur);
      const prev = calcYm(ymPrev);
      const diff = cur.total - prev.total;
      const top = cur.ranked[0] || ['無', 0];
      let ans = `💰 **${curY} 年 ${curM} 月收入即時精算（示範資料）**\n・本月總收入：**$${cur.total.toLocaleString()}**（共 ${cur.count} 人次）\n・上月（${prevM} 月）總收入：$${prev.total.toLocaleString()}（本月較上月 ${diff >= 0 ? '多' : '少'} **$${Math.abs(diff).toLocaleString()}**）\n・行愛住民本月合計：$${cur.resTotal.toLocaleString()}\n・本月消費最高：**${top[0]}（$${Number(top[1]).toLocaleString()}）**`;
      return {
        ok: true,
        engine: 'local_stats',
        answer: ans,
        actions: [
          { label: `直達 ${curM} 月月結統計`, type: 'go_deep', target: 'stats', statView: 'monthly', yearMonth: ymCur },
          { label: `直達 ${top[0]} 記帳單`, type: 'go_deep', target: 'billing', yearMonth: ymCur, clientName: top[0] },
        ],
      };
    }

    // 3) Water intake stats
    if (/喝.*水|飲水|補水/.test(q)) {
      const perCase = cases.map((c) => {
        const vs = (c.visits || []).filter((v) => Number(v.water) > 0);
        const total = vs.reduce((s, v) => s + Number(v.water || 0), 0);
        const avg = vs.length ? Math.round(total / vs.length) : 0;
        const latest = vs[vs.length - 1];
        return { c, total, avg, count: vs.length, latest };
      }).filter((x) => x.count > 0).sort((a, b) => b.total - a.total);

      if (matchedCase) {
        const hit = perCase.find((x) => x.c.id === matchedCase.id);
        return {
          ok: true,
          engine: 'local_stats',
          answer: hit
            ? `💧 **${hit.c.name} 飲水紀錄精算**\n・累計飲水：**${hit.total.toLocaleString()} ml**（共 ${hit.count} 筆紀錄，平均每次 **${hit.avg} ml**）\n・最近一次（${hit.latest.date}）：**${hit.latest.water} ml**`
            : `💧 ${matchedCase.name} 目前尚無飲水紀錄。`,
          actions: [{ label: `直達 ${matchedCase.name} 飲水紀錄`, type: 'go_deep', target: 'cases', clientName: matchedCase.name, caseTab: 'record', recMonth: ymDash, highlightField: 'water' }],
        };
      }
      const grandTotal = perCase.reduce((s, x) => s + x.total, 0);
      const best = perCase[0];
      const worst = perCase[perCase.length - 1];
      const isWorst = /最少|最低|不足/.test(q);
      const target = isWorst ? worst : best;
      return {
        ok: true,
        engine: 'local_stats',
        answer: `💧 **全館飲水統計（示範資料即時精算）**\n・全館累計飲水：**${grandTotal.toLocaleString()} ml**\n・喝水最多：**${best.c.name}**（累計 ${best.total.toLocaleString()} ml，平均 ${best.avg} ml／次）\n・喝水最少：**${worst.c.name}**（累計 ${worst.total.toLocaleString()} ml，平均 ${worst.avg} ml／次，建議多提醒補水）`,
        actions: [{
          label: `直達 ${target.c.name} 飲水欄位`,
          type: 'go_deep',
          target: 'cases',
          clientName: target.c.name,
          caseTab: 'record',
          recMonth: ymDash,
          highlightField: 'water',
        }],
      };
    }

    // 4) Fitness best / worst ranking
    if (/成績最好|體能最好|誰最好|最差|誰最差|TUG|體能排行/.test(q)) {
      const scored = cases.map((c) => {
        const fs = (c.fit || []).filter((f) => Number(f.tug1) > 0 || Number(f.tug2) > 0);
        if (!fs.length) return null;
        const latest = fs[fs.length - 1];
        const bestTug = Math.min(Number(latest.tug1 || 999), Number(latest.tug2 || 999));
        return { c, latest, bestTug };
      }).filter(Boolean).sort((a, b) => a.bestTug - b.bestTug);

      const best = scored[0];
      const worst = scored[scored.length - 1];
      const isWorst = /最差|最弱|最慢/.test(q);
      const focus = isWorst ? worst : best;
      const rankLines = scored.map((x, i) => `${i + 1}. **${x.c.name}**：最新 TUG **${x.bestTug} 秒**（5m ${x.latest.m52 || x.latest.m51}秒、FR ${x.latest.fr2 || x.latest.fr1}cm、CS-10 ${x.latest.cs10}分）`).join('\n');
      return {
        ok: true,
        engine: 'local_stats',
        answer: `🏆 **全館體能測驗排行（依最新 TUG 秒數由快到慢，共 ${scored.length} 位）**\n${rankLines}\n\n${isWorst ? `⚠️ 目前 TUG 秒數最長的是 **${worst.c.name}（${worst.bestTug} 秒）**，建議持續關注下肢肌力與步態穩定。` : `✨ 目前體能成績最佳的是 **${best.c.name}（TUG ${best.bestTug} 秒）**！`}`,
        actions: [{
          label: `直達 ${focus.c.name} 體能進步頁面`,
          type: 'go_deep',
          target: 'cases',
          clientName: focus.c.name,
          caseTab: 'progress',
        }],
      };
    }

    // 5) Tomorrow schedule / Owners / Active clients / Bed check
    if (/排班|明天|主責|幾位|床號|停課/.test(q)) {
      if (/停課/.test(q)) {
        const list = (st.db.suspensions || []).map((s) => `・${s.date}：${s.label}（${s.reason || '停課'}）`).join('\n') || '目前無停課設定';
        return {
          ok: true,
          engine: 'local_stats',
          answer: `📅 **近期停課設定**\n${list}`,
          actions: [{ label: '前往停課公告印製', type: 'go_tab', target: 'notice' }],
        };
      }
      if (/主責/.test(q)) {
        return {
          ok: true,
          engine: 'local_stats',
          answer: `👥 **目前主責人員名單**：${(st.db.owners || []).join('、')}（共 ${(st.db.owners || []).length} 位）。`,
          actions: [{ label: '前往個案與主責名單', type: 'go_tab', target: 'clients' }],
        };
      }
      if (/床號/.test(q)) {
        const missing = clients.filter((c) => c.source === '行愛住民' && !String(c.bed || '').trim());
        return {
          ok: true,
          engine: 'local_stats',
          answer: missing.length
            ? `🛏️ 目前有 ${missing.length} 位住民尚未填床號：${missing.map((c) => c.name).join('、')}。`
            : '🛏️ 太棒了！示範名單中所有行愛住民皆已填寫床號（205-1、308-2、512-1）。',
          actions: [{ label: '直達住民名單檢查', type: 'go_deep', target: 'clients', sourceFilter: '行愛住民' }],
        };
      }
      if (/幾位|個案/.test(q) && !/明天|排班/.test(q)) {
        const active = clients.filter((c) => (c.serviceStatus || 'active') === 'active');
        const paused = clients.filter((c) => c.serviceStatus && c.serviceStatus !== 'active');
        return {
          ok: true,
          engine: 'local_stats',
          answer: `👥 **示範館內個案人數**\n・服務中：**${active.length} 位**\n・暫停／結案：**${paused.length} 位**（${paused.map((c) => c.name).join('、') || '無'}）`,
          actions: [{ label: '前往個案與主責名單', type: 'go_tab', target: 'clients' }],
        };
      }
      const tom = new Date(now.getTime() + 86400000);
      const wk = tom.getDay() === 0 || tom.getDay() === 6 ? 1 : tom.getDay();
      const am = (st.db.scheduleTemplates || {})[`${wk}_0900-1200`] || [];
      const pm = (st.db.scheduleTemplates || {})[`${wk}_1330-1630`] || [];
      return {
        ok: true,
        engine: 'local_stats',
        answer: `🗓️ **下一個上課日（星期${'日一二三四五六'[wk]}）預設排班**\n・上午 09:00–12:00（${am.length} 人）：${am.join('、')}\n・下午 13:30–16:30（${pm.length} 人）：${pm.join('、')}`,
        actions: [{ label: '前往出席統計系統', type: 'go_tab', target: 'attendance' }],
      };
    }

    // 6) OCR / Paper form scan
    if (/紙本|掃描|OCR|照片|留.*姓名|三個資料夾/.test(q)) {
      const pending = (st.ocrFiles || []).filter((f) => f.status !== 'applied' && f.status !== 'ignored').length;
      return {
        ok: true,
        engine: 'local_stats',
        answer: `📷 **本機離線紙本表單辨識（Ollama qwen2.5vl:7b）**\n・目前示範佇列待處理：**${pending} 張**\n・**可以保留長輩姓名**！預設使用本機離線看圖模型，100% 不上傳雲端、免費無限張數。\n・拍照丟進桌面【個案系統】的「器材設定表／體能測試表／賦能活動實施紀錄表」三個資料夾即可自動偵測。`,
        actions: [{ label: '前往紙本表單辨識入檔', type: 'go_tab', target: 'ocr' }],
      };
    }

    // 7) Single elder general lookup (walk / bp / machine)
    if (matchedCase) {
      const lastV = (matchedCase.visits || [])[matchedCase.visits.length - 1];
      const lastF = (matchedCase.fit || [])[matchedCase.fit.length - 1];
      return {
        ok: true,
        engine: 'local_stats',
        answer: `📋 **${matchedCase.name} 最新個案摘要（本機精算）**\n・主責：${matchedCase.author || '未指定'}｜CMS 等級：${matchedCase.cms || '—'}\n・最新體能（${lastF?.date || '—'}）：TUG ${lastF?.tug2 || lastF?.tug1 || '—'} 秒、5m ${lastF?.m52 || lastF?.m51 || '—'} 秒、FR ${lastF?.fr2 || lastF?.fr1 || '—'} cm\n・最新活動（${lastV?.date || '—'}）：飲水 ${lastV?.water || '—'} ml、血壓 ${lastV?.bp1 || '—'} → ${lastV?.bp2 || '—'}、動力步行 ${lastV?.pw1m || '—'} 公尺`,
        actions: [{ label: `開啟 ${matchedCase.name} 個案檔案`, type: 'go_deep', target: 'cases', clientName: matchedCase.name, caseTab: 'record', recMonth: ymDash }],
      };
    }

    // 8) Manual / SOP / CLI / Backup / Troubleshooting
    if (/純文字|資料夾|不能刪|PowerShell|CLI|agy|紅燈|打不開|Win\s*\+\s*R|備份|手冊|請假|補課|寫回/.test(q)) {
      let ans = '📖 **操作手冊重點解答（離線秒回）**\n';
      let sec = 'sec-start';
      if (/純文字/.test(q)) {
        ans += '在「📊 月結與每週統計」或「🧾 個人每月使用明細」點右上角「⚙️ 設定收費標準」，選擇**「純文字自訂規則」**，直接用中文寫清楚規則（例：「住民每次2000、外部每次2500，每人每月上限18000」）按解析並套用即可！';
        sec = 'sec-billing';
      } else if (/不能刪|資料夾/.test(q)) {
        ans += '桌面【個案系統】內有三個核心資料夾**絕對不能刪除**：`幸福學苑作業系統`（主程式與資料庫）、`個案系統資料`（61 份個案 JSON）、`TUG`（前後測走路影片）。';
        sec = 'sec-safety';
      } else if (/PowerShell|CLI|agy|Win\s*\+\s*R/.test(q)) {
        ans += '按鍵盤 `Win + R` 輸入 `http://127.0.0.1:8765` 可 1 秒開系統；若網頁卡住或想加功能，打開 PowerShell 輸入 `agy` 就能用中文請 Antigravity CLI 直接檢查並修復程式！';
        sec = 'sec-cli';
      } else {
        ans += '您可以點下方按鈕直接跳轉到操作手冊對應章節，裡面有完整一步一步圖文教學（含一般日常模式與工程維護模式）。';
      }
      return {
        ok: true,
        engine: 'local_kb_fast',
        answer: ans,
        actions: [{ label: '開啟「操作手冊」對應章節', type: 'open_manual', target: sec, mode: /PowerShell|CLI|agy/.test(q) ? 'maint' : 'daily' }],
      };
    }

    // 9) Casual chat / praise / weather / math demo
    if (/好棒|厲害|謝謝|讚|辛苦/.test(q)) {
      return {
        ok: true,
        engine: 'local_chat',
        answer: '謝謝誇獎～能幫到自立賦能健康館的夥伴最開心了！😊 需要查出席率、收入、飲水或開啟操作手冊，隨時打字問我喔！',
        actions: [],
      };
    }
    if (/天氣|下雨/.test(q)) {
      return {
        ok: true,
        engine: 'live_weather',
        answer: '🌤️ **示範模式提醒**：在館內正式版系統（Port 8765）中，智慧混合模式會即時連線 **Open-Meteo 免費氣象 API** 回報內湖／各縣市真實降雨機率與氣溫（絕不瞎猜唬人）；目前為離線示範沙盒，未對外連網，歡迎體驗所有館內統計與一鍵直達功能！',
        actions: [],
      };
    }
    if (/笑話|無聊|午餐|吃什麼/.test(q)) {
      return {
        ok: true,
        engine: pref === 'ollama' ? 'ollama_chat' : 'gemini_chat',
        answer: '哈哈上班辛苦啦！🍱 如果在內湖附近，推薦吃個熱騰騰的雞肉飯配燙青菜，下午陪長輩做完 6 台器材更有元氣！順帶提醒自己也要記得補水 750cc 喔～',
        actions: [],
      };
    }

    return {
      ok: true,
      engine: pref === 'offline' ? 'offline_kb' : 'local_stats',
      answer: `已收到您的提問：「${q}」\n\n目前為**離線互動示範模式**（所有資料皆為去識別化假資料，不對外連網）。您可以試試問我以下真實即時運算問題：\n・**這個月出席率多少？**\n・**這個月收入多少錢？**\n・**全館總共喝了多少水？** / **誰喝最少水？**\n・**誰成績最好？** / **誰最差？**\n・**個案 A（示範）最近狀況？**\n・**怎麼用純文字自訂收費方式？**`,
      actions: [{ label: '開啟「操作手冊」', type: 'go_tab', target: 'manual' }],
    };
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

    // ---- AI Assistant (v14 Smart Hybrid Demo) ----
    if (method === 'GET' && path === '/api/assistant/status') {
      return jsonResp({
        ok: true,
        demoMode: true,
        mode: 'hybrid',
        model: 'qwen2.5:7b + gemini-3.5-flash-lite（示範模擬）',
        ollama: true,
        hasGemini: true,
      });
    }

    if (method === 'POST' && path === '/api/assistant/warmup') {
      return jsonResp({ ok: true, demoMode: true });
    }

    if (method === 'POST' && path === '/api/assistant/ask') {
      return jsonResp(handleDemoAiAsk(st, bodyObj || {}));
    }

    // ---- Plain-Text Billing Rule Parser ----
    if (method === 'POST' && path === '/api/billing-rule/parse') {
      try {
        const plan = parsePlainTextBillingRule(bodyObj && bodyObj.text);
        return jsonResp({ ok: true, demoMode: true, plan });
      } catch (err) {
        return jsonResp({ ok: false, error: err.message }, 400);
      }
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
      return jsonResp({ ok: true, db: st.db, billingRule: st.db.billingRule, rehabApprovedNames: st.db.rehabApprovedNames || [] });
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

    // ---- Offline OCR (Ollama qwen2.5vl:7b Demo) ----
    if (method === 'GET' && path === '/api/ocr/config') {
      const cfg = st.ocrConfig || { hasKey: true, maskedKey: '本機離線', model: 'ollama:qwen2.5vl:7b' };
      return jsonResp({ ok: true, hasKey: cfg.hasKey, maskedKey: cfg.maskedKey, model: cfg.model });
    }

    if (method === 'POST' && path === '/api/ocr/config') {
      st.ocrConfig = st.ocrConfig || { hasKey: true, maskedKey: '本機離線', model: 'ollama:qwen2.5vl:7b' };
      if (bodyObj && bodyObj.model) st.ocrConfig.model = bodyObj.model;
      saveStore(st);
      return jsonResp({ ok: true, hasKey: st.ocrConfig.hasKey, maskedKey: st.ocrConfig.maskedKey, model: st.ocrConfig.model });
    }

    if (method === 'GET' && path === '/api/ocr/scan') {
      const ocrCases = (st.cases || []).map((c) => ({
        file: (st.fileOf && st.fileOf[c.id]) || `case_${c.id}.json`,
        id: c.id,
        name: c.name,
        group: c.group || '',
      }));
      return jsonResp({
        ok: true,
        hasKey: true,
        model: (st.ocrConfig && st.ocrConfig.model) || 'ollama:qwen2.5vl:7b',
        files: st.ocrFiles || [],
        cases: ocrCases,
      });
    }

    if (method === 'POST' && path === '/api/ocr/recognize') {
      const key = bodyObj && bodyObj.key;
      const f = (st.ocrFiles || []).find((x) => x.key === key);
      if (f) {
        if (!f.parsedData && f._demoParsed) f.parsedData = JSON.parse(JSON.stringify(f._demoParsed));
        f.status = 'recognized';
        saveStore(st);
        return jsonResp({ ok: true, demoMode: true, file: f, parsedData: f.parsedData });
      }
      return jsonResp({ ok: true, demoMode: true, parsedData: { patientName: '個案 A（示範）', fit: [{ date: todayIso(), tug1: '18', tug2: '17' }] } });
    }

    if (method === 'POST' && path === '/api/ocr/apply') {
      const { key, caseFile, formType, data } = bodyObj || {};
      const f = (st.ocrFiles || []).find((x) => x.key === key);
      const targetCase = (st.cases || []).find((c) => ((st.fileOf && st.fileOf[c.id]) || `case_${c.id}.json`) === caseFile);
      let mergedCount = 0;
      if (targetCase && data) {
        if (formType === 'fit' && Array.isArray(data.fit)) {
          targetCase.fit = targetCase.fit || [];
          data.fit.forEach((row) => { if (row && row.date) { targetCase.fit.push(row); mergedCount++; } });
        } else if (formType === 'visits' && Array.isArray(data.visits)) {
          targetCase.visits = targetCase.visits || [];
          data.visits.forEach((row) => { if (row && row.date) { targetCase.visits.push(row); mergedCount++; } });
        }
        targetCase.updatedAt = new Date().toISOString();
      }
      if (f) f.status = 'applied';
      saveStore(st);
      return jsonResp({ ok: true, demoMode: true, caseName: targetCase ? targetCase.name : caseFile, mergedCount: Math.max(1, mergedCount) });
    }

    if (method === 'POST' && path === '/api/ocr/mark-status') {
      const { key, status } = bodyObj || {};
      const f = (st.ocrFiles || []).find((x) => x.key === key);
      if (f && status) f.status = status;
      saveStore(st);
      return jsonResp({ ok: true });
    }

    if (method === 'GET' && path === '/api/auto-rename/status') {
      return jsonResp({ ok: true, enabled: true, logs: [{ at: `${todayIso()} 09:30`, kind: '體能測試表', from: 'IMG_20261230.jpg', to: '20261230_個案A示範_體能測試表.jpg', status: 'ok' }] });
    }

    if (method === 'GET' && path === '/api/admin-scans/state') {
      return jsonResp({ ok: true, vouchers: [], credits: [], assets: [], hrLogs: [] });
    }

    if (method === 'POST' && path === '/api/admin-scans/recognize') {
      return jsonResp({
        ok: true,
        demoMode: true,
        data: { name: '示範新個案', sex: '女', birth: '42.08.10', cms: '4', note: '【示範模擬】本機離線辨識展示' },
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
      if (init && init.body instanceof Blob) triggerDownloadBlob(init.body, fn);
      else if (init && init.body instanceof ArrayBuffer) triggerDownloadBlob(new Blob([init.body]), fn);
      return jsonResp({ ok: true, fileName: fn, savedPath: `【個案系統】\\匯出報表\\${cat}\\${fn}（示範模式已觸發下載）` });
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
