(() => {
  'use strict';

  const CMS_OPTS = ['無', '1', '2', '3', '4', '5', '6', '7', '8', '未知'];
  const JOB_OPTS = ['照顧服務員', '職能治療師', '護理師', '物理治療師', '醫師', '其他'];
  const WALK_OPTS = ['獨立', '單拐', '四腳拐', '附輪助行器', '無附輪助行器', '助步車', '其它(備註)'];
  const DAYS = [
    { idx: 1, label: '週一' },
    { idx: 2, label: '週二' },
    { idx: 3, label: '週三' },
    { idx: 4, label: '週四' },
    { idx: 5, label: '週五' },
    { idx: 6, label: '週六' },
  ];
  const AB = {
    move: ['可自行移到輪椅或椅子。', '需他人給予些許協助提供安全感。', '移位時有用腳撐，其餘皆由他人幫忙。', '完全他人幫忙。'],
    understand: ['可以了解講話、手勢或寫字。', '需助聽器或眼鏡。', '需口頭提醒。', '需要重複提醒及示範。', '無法理解、聽不懂。'],
    walk: ['自己可以行走50公尺。', '用輔具等可自己移動50公尺。', '需監看、提醒(如：提醒勿彎腰駝背)。', '幫忙給予支撐走15-50公尺。', '勉強移動幾步。', '無法走路。'],
    express: ['可用講話、手勢或寫字表達。', '需用圖片等溝通輔具幫助表達意見。', '可表達但不順暢。', '只能點頭搖頭表示。', '無法表達需要。'],
  };
  const ADL = [
    ['用餐', [[10, '自立／輔具準時吃完'], [5, '部分協助（如切碎）'], [0, '需完全協助']]],
    ['輪椅到床移位', [[15, '自立（含剎車腳踏板）'], [10, '輕度協助或需看視'], [5, '能坐但幾乎全程協助'], [0, '全程協助或無法']]],
    ['梳妝', [[5, '自立（洗臉刷牙梳頭）'], [0, '部分協助或無法']]],
    ['如廁', [[10, '自立（含衣物整理）'], [5, '部分協助'], [0, '全程協助或無法']]],
    ['洗澡', [[5, '自立'], [0, '部分協助或無法']]],
    ['步行', [[15, '自立步行 45M 以上'], [10, '協助／助行器 45M 以上'], [5, '輪椅自行移動 45M 以上'], [0, '上述以外']]],
    ['上下階梯', [[10, '自立（含用扶手）'], [5, '需協助或看視'], [0, '無法']]],
    ['更衣', [[10, '自立（含鞋襪拉鍊）'], [5, '部分協助完成一半以上'], [0, '上述以外']]],
    ['排便', [[10, '無失禁可自理'], [5, '偶爾失禁需協助'], [0, '上述以外']]],
    ['排尿', [[10, '無失禁可自理'], [5, '偶爾失禁需協助'], [0, '上述以外']]],
  ];
  const IADL = [
    ['使用電話', [[4, '自己查號撥打'], [3, '撥打熟悉號碼'], [2, '僅能接聽'], [1, '完全不會']]],
    ['購物', [[4, '自行購物'], [3, '少額購物'], [2, '需陪伴購物'], [1, '無法購物']]],
    ['準備餐食', [[4, '自行計畫備餐'], [3, '供食材能備餐'], [2, '加熱／簡單備餐'], [1, '需協助備餐']]],
    ['家事', [[5, '全部自理'], [4, '洗碗摺被等日常'], [3, '簡單家事'], [2, '全部需協助'], [1, '不參與']]],
    ['洗衣', [[3, '全部自理'], [2, '輕度清洗'], [1, '全部需協助']]],
    ['交通／移動', [[5, '自行搭公車／開車'], [4, '可自行搭計程車'], [3, '陪同可搭大眾運輸'], [2, '僅陪同搭車'], [1, '完全不旅行']]],
    ['藥物管理', [[3, '按時按量自理'], [2, '分裝後可自服'], [1, '無法管理']]],
    ['財務管理', [[3, '獨立理財繳費'], [2, '日常零用金自理'], [1, '無法管理']]],
  ];
  const MACH_DEFS = [
    { k: 'chest', t: '胸部推舉機', fields: [['arm', '機械臂角度', 'text'], ['foot', '腳踏台', 'yn'], ['hl', '臂高(左)', 'text'], ['hr', '臂高(右)', 'text']] },
    { k: 'legpress', t: '水平腿部推蹬機', fields: [['back', '背角度', 'text'], ['fl', '腳位(左)', 'text'], ['fr', '腳位(右)', 'text'], ['seat', '椅面前後', 'text'], ['neck', '頸枕', 'yn']] },
    { k: 'row', t: '坐姿划船機', fields: [['arm', '機械臂角度', 'text'], ['foot', '腳踏台', 'yn']] },
    { k: 'legext', t: '腿部伸展機', fields: [['arm', '機械臂角度', 'text'], ['pad', '小腿護墊', 'text'], ['back', '背靠位置', 'text']] },
    { k: 'torso', t: '身體彎曲機', fields: [['arm', '機械臂角度', 'text'], ['back', '背靠位置', 'text'], ['foot', '腳踏台', 'yn'], ['chest', '胸墊刻度', 'text'], ['dir', '胸墊方向', ['直', '橫']], ['seat', '椅面高度', 'text']] },
    { k: 'hip', t: '臀部外展內收機', fields: [['back', '背角度', 'text'], ['pad', '外側護墊', 'yn'], ['mat', '止滑墊', 'yn']] },
  ];
  const GOAL_CHIPS = [
    '強化下肢肌力與坐站移位獨立性',
    '提升步行穩定度與耐力，降低跌倒風險',
    '改善上肢與核心肌力，維持日常自理能力',
    '建立規律運動習慣並增加社交互動參與',
  ];
  const STEPS = [
    { id: 1, title: '基本身分與計費', short: '基本資料' },
    { id: 2, title: '排課時段與生活', short: '排課生活' },
    { id: 3, title: '收案基準與 ADL', short: '基準・ADL' },
    { id: 4, title: '體能初評與目標', short: '體能・目標' },
    { id: 5, title: '器材設定與處方', short: '器材處方' },
    { id: 6, title: '總覽確認並建立', short: '確認建立' },
  ];

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  };
  function parseRoc(s) {
    const str = (s || '').trim();
    let m = /^(\d{4})[.\/\-](\d{1,2})[.\/\-](\d{1,2})$/.exec(str);
    if (m) {
      const y = +m[1], mo = +m[2], d = +m[3], dt = new Date(y, mo - 1, d);
      if (y >= 1900 && dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d) return dt;
      return null;
    }
    m = /^(\d{1,3})[.\/\-](\d{1,2})[.\/\-](\d{1,2})$/.exec(str);
    if (!m) return null;
    const y = +m[1] + 1911, mo = +m[2], d = +m[3], dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }
  function ageOf(s) {
    const b = parseRoc(s);
    const now = new Date();
    if (!b || b > now) return null;
    let a = now.getFullYear() - b.getFullYear();
    if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--;
    return a;
  }
  function calcBmi(h, w) {
    const hn = Number(h), wn = Number(w);
    if (!hn || !wn || hn <= 0 || wn <= 0) return '';
    return String(Math.round((wn / ((hn / 100) ** 2)) * 10) / 10);
  }
  function calcPwalkDist(t, s) {
    const mt = parseFloat(String(t ?? '').replace(/分$/g, '').trim());
    const sp = parseFloat(String(s ?? '').replace(/km\/h$/gi, '').trim());
    if (!isFinite(mt) || !isFinite(sp) || mt <= 0 || sp <= 0) return '';
    return String(Math.floor(sp * 1000 / 60 * mt + 1e-9));
  }

  let W = null;

  function makeInitialDraft() {
    const today = todayIso();
    return {
      step: 1,
      doneResult: null,
      saving: false,
      aiBusy: false,
      aiNote: '',
      // Step 1
      source: '外部', // '外部' | '行愛住民'
      bed: '',
      name: '',
      owner: '',
      feeMode: '',
      customFee: '',
      sex: '',
      cms: '',
      dementia: '',
      disability: '',
      birth: '',
      idNo: '',
      lang: '國語、台語',
      tel: '',
      mobile: '',
      addr: '',
      regAddr: '',
      height: '',
      weight: '',
      firstUse: today,
      formDate: today,
      author: '',
      signDate: today,
      pubName: '',
      pubPhoto: '',
      pubVideo: '',
      ec: [{ name: '', rel: '', tel: '', mobile: '' }, { name: '', rel: '', tel: '', mobile: '' }],
      // Step 2
      sched: {}, // d1am..d6pm
      moveIn: '',
      moveOut: '',
      water: '',
      snack: '',
      risk: '',
      toilet: '',
      cog: '',
      med: '',
      pickup: '',
      lifeNote: '',
      background: '',
      hobby: '',
      daily: '',
      issues: '',
      dis: [{ date: '', name: '', course: '', hosp: '', doc: '' }],
      // Step 3
      ivDate: today,
      ivBy: '',
      ivJob: '照顧服務員',
      ab: { move: [], understand: [], walk: [], express: [] },
      abNote: '',
      fallRisk: '',
      limBath: '',
      limStairs: '',
      limWalk: '',
      limOther: '',
      limOtherText: '',
      attHeart: '',
      attStroke: '',
      attOther: '',
      attOtherText: '',
      adlDate: today,
      adlBy: '',
      adlScores: Array(ADL.length).fill(null),
      iadlScores: Array(IADL.length).fill(null),
      biNote: '',
      showIadl: false,
      showLimAtt: false,
      // Step 4
      fitDate: today,
      fitHeight: '',
      fitWeight: '',
      tug1: '',
      tug2: '',
      tugDir: '',
      tugM1: '',
      tugM2: '',
      tugNote: '',
      m51: '',
      m52: '',
      m5M1: '',
      m5M2: '',
      cs10: '',
      fr1: '',
      fr2: '',
      frH1: '',
      frH2: '',
      fitAid: '',
      fitNote: '',
      shortGoal: '',
      shortSet: today,
      shortDue: '',
      longGoal: '',
      longSet: today,
      longDue: '',
      // Step 5
      mcDate: today,
      mc: {
        chest: { w: '', note: '' },
        legpress: { w: '', note: '' },
        row: { w: '', note: '' },
        legext: { w: '', note: '' },
        torso: { w: '', note: '' },
        hip: { w: '', note: '' },
      },
      pwalkSp: '',
      pwalkT: '',
      pwalkDist: '',
      mcCaution: '',
      mcSelf: '',
      mcContent: '',
      // Step 6
      syncAttendance: true,
      syncSchedule: true,
      specialEvents: [],
    };
  }

  let draft = makeInitialDraft();
  let ctxInfo = {
    owners: [],
    clients: [],
    cases: [],
    scheduleTemplates: {},
    isServer: true,
    onDone: null,
    onSaveCaseLocal: null,
  };

  function injectStyles() {
    if (document.getElementById('cwz-styles')) return;
    const st = document.createElement('style');
    st.id = 'cwz-styles';
    st.textContent = `
.cwz-bg{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.56);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:16px;font-family:"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif;color:#1e293b}
.cwz-bg.open{display:flex}
.cwz-box{background:#f8fafc;width:min(1080px,96vw);max-height:93vh;border-radius:16px;box-shadow:0 24px 64px rgba(15,23,42,.35);display:flex;flex-direction:column;overflow:hidden;border:1px solid #cbd5e1}
.cwz-head{background:linear-gradient(135deg,#0f766e 0%,#115e59 100%);color:#fff;padding:14px 20px 12px;flex-shrink:0}
.cwz-head-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.cwz-title{font-size:18px;font-weight:800;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.cwz-pill-name{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.28);padding:2px 10px;border-radius:99px;font-size:12.5px;font-weight:600}
.cwz-close{background:rgba(255,255,255,.16);border:none;color:#fff;width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center}
.cwz-close:hover{background:rgba(255,255,255,.28)}
.cwz-stepper{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.cwz-step-btn{display:flex;align-items:center;gap:7px;padding:7px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.1);color:rgba(255,255,255,.82);cursor:pointer;font-size:12.5px;text-align:left;transition:.15s}
.cwz-step-btn:hover{background:rgba(255,255,255,.2)}
.cwz-step-btn.active{background:#ffffff;color:#0f766e;font-weight:800;border-color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.15)}
.cwz-step-btn.done{background:rgba(16,185,129,.28);color:#ecfdf5;border-color:rgba(167,243,208,.45)}
.cwz-step-num{width:22px;height:22px;border-radius:99px;background:rgba(255,255,255,.22);display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;flex-shrink:0}
.cwz-step-btn.active .cwz-step-num{background:#0f766e;color:#fff}
.cwz-body{padding:16px 20px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:14px}
.cwz-foot{background:#fff;border-top:1px solid #e2e8f0;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;flex-shrink:0}
.cwz-foot-l,.cwz-foot-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cwz-btn{padding:8px 15px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:13.5px;font-weight:600;cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:6px;transition:.15s}
.cwz-btn:hover:not(:disabled){background:#f1f5f9;border-color:#94a3b8}
.cwz-btn:disabled{opacity:.48;cursor:not-allowed}
.cwz-btn.primary{background:#0f766e;border-color:#0f766e;color:#fff}
.cwz-btn.primary:hover:not(:disabled){background:#0d9488;border-color:#0d9488}
.cwz-btn.soft{background:#ecfdf5;border-color:#a7f3d0;color:#047857}
.cwz-btn.soft:hover:not(:disabled){background:#d1fae5}
.cwz-btn.warn{background:#fffbeb;border-color:#fde68a;color:#b45309}
.cwz-btn.sm{padding:5px 10px;font-size:12px;border-radius:7px}
.cwz-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.cwz-card h4{margin:0 0 10px;font-size:14.5px;font-weight:800;color:#0f766e;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;border-bottom:1px solid #f1f5f9;padding-bottom:7px}
.cwz-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.cwz-fg{display:grid;grid-template-columns:repeat(12,1fr);gap:10px}
.cwz-f{display:flex;flex-direction:column;gap:4px;grid-column:span 6}
.cwz-f.s2{grid-column:span 2}.cwz-f.s3{grid-column:span 3}.cwz-f.s4{grid-column:span 4}.cwz-f.s5{grid-column:span 5}.cwz-f.s6{grid-column:span 6}.cwz-f.s7{grid-column:span 7}.cwz-f.s8{grid-column:span 8}.cwz-f.s9{grid-column:span 9}.cwz-f.s12{grid-column:span 12}
.cwz-f label,.cwz-f .lbl{font-size:12px;font-weight:700;color:#475569;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
.cwz-f input,.cwz-f select,.cwz-f textarea{width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13.5px;font-family:inherit;background:#fff;color:#0f172a}
.cwz-f input:focus,.cwz-f select:focus,.cwz-f textarea:focus{outline:none;border-color:#0f766e;box-shadow:0 0 0 2px rgba(15,118,110,.16)}
.cwz-seg{display:flex;gap:6px;flex-wrap:wrap}
.cwz-seg-btn{padding:6px 12px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;font-size:13px;cursor:pointer;font-family:inherit;color:#334155;font-weight:600}
.cwz-seg-btn.on{background:#0f766e;border-color:#0f766e;color:#fff}
.cwz-ai-bar{background:linear-gradient(90deg,#f0fdfa 0%,#eff6ff 100%);border:1px dashed #14b8a6;border-radius:11px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.cwz-hint{font-size:12px;color:#64748b}
.cwz-warn-box{padding:8px 11px;border-radius:8px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.cwz-sched-tbl{width:100%;border-collapse:collapse;font-size:13px}
.cwz-sched-tbl th,.cwz-sched-tbl td{border:1px solid #e2e8f0;padding:7px 8px;text-align:center}
.cwz-sched-tbl th{background:#f1f5f9;color:#334155;font-weight:700}
.cwz-slot-btn{width:100%;padding:6px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-size:12.5px;font-weight:700;color:#64748b;font-family:inherit}
.cwz-slot-btn.on{background:#0f766e;border-color:#0f766e;color:#fff}
.cwz-adl-row{display:grid;grid-template-columns:130px 1fr;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #f1f5f9}
.cwz-adl-row:last-child{border-bottom:none}
.cwz-adl-nm{font-size:13px;font-weight:700;color:#1e293b}
.cwz-chip-opt{padding:5px 9px;border:1px solid #cbd5e1;background:#fff;border-radius:7px;font-size:12px;cursor:pointer;color:#334155;font-family:inherit}
.cwz-chip-opt.on{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:700}
.cwz-mach-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.cwz-mach-card{border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#fafcfb}
.cwz-mach-card h5{margin:0 0 8px;font-size:13.5px;color:#0f766e;font-weight:800}
.cwz-sum-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.cwz-sum-item{border:1px solid #e2e8f0;background:#fff;border-radius:10px;padding:12px}
.cwz-sum-item h5{margin:0 0 6px;font-size:13.5px;color:#0f766e;display:flex;align-items:center;justify-content:space-between}
.cwz-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:99px;font-size:11.5px;font-weight:700}
.cwz-badge.ok{background:#d1fae5;color:#065f46}
.cwz-badge.wait{background:#f1f5f9;color:#64748b}
.cwz-success-box{background:linear-gradient(135deg,#ecfdf5 0%,#f0fdfa 100%);border:2px solid #10b981;border-radius:14px;padding:24px 20px;text-align:center}
@media(max-width:860px){.cwz-grid2,.cwz-mach-grid,.cwz-sum-grid{grid-template-columns:1fr}.cwz-stepper{grid-template-columns:repeat(3,1fr)}.cwz-adl-row{grid-template-columns:1fr}}
`;
    document.head.appendChild(st);
  }

  function ensureDom() {
    injectStyles();
    if (document.getElementById('cwz-modal')) return;
    const div = document.createElement('div');
    div.id = 'cwz-modal';
    div.className = 'cwz-bg';
    div.setAttribute('role', 'dialog');
    div.setAttribute('aria-modal', 'true');
    div.innerHTML = `
      <div class="cwz-box">
        <div class="cwz-head">
          <div class="cwz-head-top">
            <div class="cwz-title">
              <span>✨ 新增個案・一步到位建檔精靈</span>
              <span class="cwz-pill-name" id="cwz-live-badge">新個案（步驟 1 / 6）</span>
            </div>
            <button type="button" class="cwz-close" id="cwz-close" title="關閉">✕</button>
          </div>
          <div class="cwz-stepper" id="cwz-stepper"></div>
        </div>
        <div class="cwz-body" id="cwz-body"></div>
        <div class="cwz-foot">
          <div class="cwz-foot-l">
            <button type="button" class="cwz-btn" id="cwz-prev">← 上一步</button>
            <span class="cwz-hint" id="cwz-foot-hint"></span>
          </div>
          <div class="cwz-foot-r">
            <button type="button" class="cwz-btn soft" id="cwz-jump-confirm" style="display:none;">⚡ 略過進階，直接確認建立</button>
            <button type="button" class="cwz-btn primary" id="cwz-next">下一步 →</button>
          </div>
        </div>
      </div>
      <input type="file" id="cwz-ai-file" accept="image/*,.pdf" style="display:none" />
      <datalist id="cwz-owner-list"></datalist>
    `;
    document.body.appendChild(div);

    div.querySelector('#cwz-close').addEventListener('click', closeWizard);
    div.querySelector('#cwz-prev').addEventListener('click', () => goStep(draft.step - 1));
    div.querySelector('#cwz-next').addEventListener('click', () => {
      if (draft.step < 6) goStep(draft.step + 1);
      else commitAll();
    });
    div.querySelector('#cwz-jump-confirm').addEventListener('click', () => goStep(6));
    div.querySelector('#cwz-stepper').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cwz-step]');
      if (!b) return;
      const target = Number(b.dataset.cwzStep);
      if (target > 1 && !draft.name.trim()) {
        alert('請先在步驟 1 輸入「個案姓名」，再切換其他步驟！');
        return;
      }
      goStep(target);
    });
    div.querySelector('#cwz-ai-file').addEventListener('change', handleAiFile);
  }

  function refreshLiveMeta() {
    const badge = document.getElementById('cwz-live-badge');
    if (badge) {
      const nm = draft.name.trim() || '新個案';
      const src = draft.source === '行愛住民' ? `行愛住民${draft.bed ? '・' + draft.bed : ''}` : '外部社區';
      badge.textContent = `${nm}（${src}）｜步驟 ${draft.step} / 6`;
    }
    const dl = document.getElementById('cwz-owner-list');
    if (dl) {
      const allOwners = [...new Set([...(ctxInfo.owners || []), ...((ctxInfo.clients || []).map((c) => c.owner).filter(Boolean))])];
      dl.innerHTML = allOwners.map((o) => `<option value="${esc(o)}">`).join('');
    }
  }

  function renderStepper() {
    const st = document.getElementById('cwz-stepper');
    if (!st) return;
    st.innerHTML = STEPS.map((s) => {
      const cls = s.id === draft.step ? 'active' : (s.id < draft.step ? 'done' : '');
      return `<button type="button" class="cwz-step-btn ${cls}" data-cwz-step="${s.id}">
        <span class="cwz-step-num">${s.id < draft.step ? '✓' : s.id}</span>
        <span>${esc(s.short)}</span>
      </button>`;
    }).join('');
  }

  function bindInputsInBody(body) {
    body.querySelectorAll('[data-bind]').forEach((el) => {
      const key = el.dataset.bind;
      const evName = (el.tagName === 'SELECT' || el.type === 'checkbox') ? 'change' : 'input';
      el.addEventListener(evName, () => {
        const val = el.type === 'checkbox' ? el.checked : el.value;
        setPath(key, val);
        refreshLiveMeta();
        if (key === 'birth') updateAgeHint();
        if (key === 'height' || key === 'weight') {
          if (key === 'height' && !draft._fitHeightEdited) draft.fitHeight = val;
          if (key === 'weight' && !draft._fitWeightEdited) draft.fitWeight = val;
          updateBmiHint('cwz-bmi-1', draft.height, draft.weight);
        }
        if (key === 'fitHeight') { draft._fitHeightEdited = true; updateBmiHint('cwz-bmi-4', draft.fitHeight, draft.fitWeight); }
        if (key === 'fitWeight') { draft._fitWeightEdited = true; updateBmiHint('cwz-bmi-4', draft.fitHeight, draft.fitWeight); }
        if (key === 'pwalkSp' || key === 'pwalkT') {
          const auto = calcPwalkDist(draft.pwalkT, draft.pwalkSp);
          if (auto && !draft._pwalkManual) {
            draft.pwalkDist = auto;
            const dEl = body.querySelector('[data-bind="pwalkDist"]');
            if (dEl) dEl.value = auto;
          }
        }
        if (key === 'pwalkDist') draft._pwalkManual = !!val.trim();
        if (key === 'name') {
          updateDupHint();
          updateFooterButtons();
        }
        if (key === 'owner') {
          if (!draft.author) draft.author = val;
          if (!draft.ivBy) draft.ivBy = val;
          if (!draft.adlBy) draft.adlBy = val;
        }
      });
    });
  }

  function setPath(path, val) {
    const ks = path.split('.');
    let obj = draft;
    for (let i = 0; i < ks.length - 1; i++) {
      if (obj[ks[i]] == null) obj[ks[i]] = {};
      obj = obj[ks[i]];
    }
    obj[ks[ks.length - 1]] = val;
  }

  function updateAgeHint() {
    const el = document.getElementById('cwz-age-hint');
    if (!el) return;
    const s = (draft.birth || '').trim();
    if (!s) { el.textContent = '例：34.5.12'; el.style.color = '#64748b'; return; }
    const d = parseRoc(s), a = ageOf(s);
    if (!d || a == null) {
      el.textContent = '格式建議：民國年.月.日（如 34.5.12）';
      el.style.color = '#b45309';
    } else {
      el.textContent = `✓ ${a} 歲（西元 ${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}）`;
      el.style.color = '#047857';
    }
  }

  function updateBmiHint(id, h, w) {
    const el = document.getElementById(id);
    if (!el) return;
    const b = calcBmi(h, w);
    el.textContent = b ? `BMI：${b}` : '自動計算 BMI';
  }

  function findDup() {
    const nm = draft.name.trim();
    if (!nm) return { cli: null, cs: null };
    const cli = (ctxInfo.clients || []).find((c) => (c.name || '').trim() === nm) || null;
    const cs = (ctxInfo.cases || []).find((c) => (c.name || '').trim() === nm) || null;
    return { cli, cs };
  }

  function updateDupHint() {
    const box = document.getElementById('cwz-dup-box');
    if (!box) return;
    const { cli, cs } = findDup();
    if (!cli && !cs) { box.innerHTML = ''; return; }
    const msgs = [];
    if (cli) msgs.push('出席統計名單');
    if (cs) msgs.push('個案系統資料');
    box.innerHTML = `
      <div class="cwz-warn-box" style="margin-top:6px;">
        <span>⚠️ 「<strong>${esc(draft.name.trim())}</strong>」已存在於【${msgs.join('、')}】，完成時將自動更新該名冊／檔案（如要新建另一人請區分姓名）。</span>
        ${cli ? `<button type="button" class="cwz-btn sm warn" id="cwz-prefill-att">📥 帶入現有主責與排班</button>` : ''}
      </div>`;
    const pb = document.getElementById('cwz-prefill-att');
    if (pb && cli) {
      pb.addEventListener('click', () => {
        draft.source = cli.source === '行愛住民' ? '行愛住民' : '外部';
        draft.bed = cli.bed || '';
        draft.owner = cli.owner || '';
        draft.feeMode = cli.feeMode || '';
        draft.customFee = cli.customFee != null ? String(cli.customFee) : '';
        const tpls = ctxInfo.scheduleTemplates || {};
        DAYS.forEach((d) => {
          const amKey = `${d.idx}_0900-1200`;
          const pmKey = `${d.idx}_1330-1630`;
          if (Array.isArray(tpls[amKey]) && tpls[amKey].includes(cli.name)) draft.sched[`d${d.idx}am`] = true;
          if (Array.isArray(tpls[pmKey]) && tpls[pmKey].includes(cli.name)) draft.sched[`d${d.idx}pm`] = true;
        });
        renderCurrentStep();
      });
    }
  }

  function updateFooterButtons() {
    const prev = document.getElementById('cwz-prev');
    const next = document.getElementById('cwz-next');
    const jump = document.getElementById('cwz-jump-confirm');
    const hint = document.getElementById('cwz-foot-hint');
    if (!prev || !next) return;

    if (draft.doneResult) {
      prev.style.display = 'none';
      jump.style.display = 'none';
      next.style.display = 'none';
      hint.textContent = '已完成全部建檔與跨模組同步！';
      return;
    }

    prev.style.display = '';
    next.style.display = '';
    prev.disabled = draft.step === 1 || draft.saving;
    jump.style.display = (draft.step < 6 && draft.name.trim()) ? '' : 'none';
    jump.disabled = draft.saving;
    next.disabled = draft.saving;

    if (draft.step < 6) {
      next.textContent = `下一步：${STEPS[draft.step].short} →`;
      hint.textContent = draft.step === 1
        ? '姓名為必填；其餘欄位皆可先跳過，日後隨時至個案系統補填'
        : '所有選填欄位皆可留空，或點右側「直接確認建立」快速完成';
    } else {
      next.textContent = draft.saving ? '⏳ 正在寫入系統...' : '🚀 確認建立個案（一步到位寫入）';
      hint.textContent = '將一次同步寫入「個案系統檔案」、「出席名單」與「每週預設排班」';
    }
  }

  async function handleAiFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!ctxInfo.isServer) {
      alert('AI 表單辨識需在「自立賦能健康館整合系統（http://localhost:8765）」伺服器模式下使用。');
      return;
    }
    draft.aiBusy = true;
    draft.aiNote = `🤖 Gemini AI 正在辨識「${file.name}」，請稍候 5~15 秒...`;
    renderCurrentStep();
    try {
      const dataUrl = await new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result || ''));
        fr.onerror = rej;
        fr.readAsDataURL(file);
      });
      const mime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const resp = await fetch('/api/admin-scans/recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scanType: 'intake_adl', fileBase64: dataUrl, mimeType: mime, fileName: file.name }),
      });
      const j = await resp.json();
      if (!resp.ok || !j.ok || !j.parsed) throw new Error(j.error || '辨識失敗');
      const p = j.parsed;
      if (p.name) draft.name = String(p.name).trim();
      if (p.group === '行愛') draft.source = '行愛住民';
      else if (p.group === '外部') draft.source = '外部';
      if (p.sex) draft.sex = String(p.sex).trim();
      if (p.birth) draft.birth = String(p.birth).trim();
      if (p.idNo) draft.idNo = String(p.idNo).trim();
      if (p.cms) draft.cms = String(p.cms).trim();
      if (p.mobile) draft.mobile = String(p.mobile).trim();
      if (p.tel) draft.tel = String(p.tel).trim();
      if (p.addr) draft.addr = String(p.addr).trim();
      if (p.dementia) draft.dementia = String(p.dementia).trim();
      if (p.disability) draft.disability = String(p.disability).trim();
      if (p.background) draft.background = String(p.background).trim();
      if (Array.isArray(p.ec) && p.ec.length) {
        draft.ec = p.ec.map((x) => ({ name: x.name || '', rel: x.rel || '', tel: x.tel || '', mobile: x.mobile || '' }));
        while (draft.ec.length < 2) draft.ec.push({ name: '', rel: '', tel: '', mobile: '' });
      }
      if (p.adlDate) draft.adlDate = p.adlDate;
      if (p.adlBy) draft.adlBy = p.adlBy;
      if (Array.isArray(p.adlScores)) {
        p.adlScores.slice(0, ADL.length).forEach((v, i) => {
          if (v !== '' && v != null && isFinite(Number(v))) draft.adlScores[i] = Number(v);
        });
      }
      if (Array.isArray(p.iadlScores)) {
        p.iadlScores.slice(0, IADL.length).forEach((v, i) => {
          if (v !== '' && v != null && isFinite(Number(v))) draft.iadlScores[i] = Number(v);
        });
      }
      if (Array.isArray(p.specialEvents)) draft.specialEvents = p.specialEvents;
      draft.aiNote = `✅ AI（${j.model || 'Gemini'}）已自動預填「${draft.name || '表單'}」基本資料與 ADL/IADL！請核對各步驟內容。`;
    } catch (err) {
      draft.aiNote = `❌ AI 辨識失敗：${err.message}（仍可直接手動填寫）`;
    } finally {
      draft.aiBusy = false;
      renderCurrentStep();
    }
  }

  function renderStep1(body) {
    const isXA = draft.source === '行愛住民';
    body.innerHTML = `
      <div class="cwz-ai-bar">
        <div>
          <strong style="color:#0f766e;font-size:13.5px;">📷 選填快捷：上傳手寫初評表／派案單（照片或 PDF）自動預填欄位</strong>
          <div class="cwz-hint">${esc(draft.aiNote || '沒有紙本圖片也可直接填寫下方欄位，支援一步步帶入全系統')}</div>
        </div>
        <button type="button" class="cwz-btn soft sm" id="cwz-btn-ai" ${draft.aiBusy ? 'disabled' : ''}>${draft.aiBusy ? '⏳ AI 辨識中...' : '🤖 選檔並 AI 自動預填'}</button>
      </div>

      <div class="cwz-grid2">
        <div class="cwz-card">
          <h4><span>👤 基本身分與系統名冊</span><span class="cwz-hint">* 為必填</span></h4>
          <div class="cwz-fg">
            <div class="cwz-f s12">
              <label>個案來源／類別 *</label>
              <div class="cwz-seg" id="cwz-src-seg">
                <button type="button" class="cwz-seg-btn ${!isXA ? 'on' : ''}" data-src="外部">🌳 外部（社區個案）</button>
                <button type="button" class="cwz-seg-btn ${isXA ? 'on' : ''}" data-src="行愛住民">🏥 行愛住民（機構住民）</button>
              </div>
            </div>
            <div class="cwz-f ${isXA ? 's7' : 's12'}">
              <label>個案姓名 * <span id="cwz-name-msg"></span></label>
              <input type="text" data-bind="name" value="${esc(draft.name)}" placeholder="請輸入個案姓名（同步建立個案檔與出席名單）" />
              <div id="cwz-dup-box"></div>
            </div>
            ${isXA ? `<div class="cwz-f s5"><label>床號（行愛記帳單用）</label><input type="text" data-bind="bed" value="${esc(draft.bed)}" placeholder="例：1031" /></div>` : ''}
            <div class="cwz-f s6">
              <label>主責人員</label>
              <input type="text" data-bind="owner" list="cwz-owner-list" value="${esc(draft.owner)}" placeholder="選擇或輸入主責姓名" />
            </div>
            <div class="cwz-f s6">
              <label>初次使用日</label>
              <input type="date" data-bind="firstUse" value="${esc(draft.firstUse)}" />
            </div>
            <div class="cwz-f s4">
              <label>性別</label>
              <div class="cwz-seg" id="cwz-sex-seg">
                <button type="button" class="cwz-seg-btn ${draft.sex === '男' ? 'on' : ''}" data-sex="男">男</button>
                <button type="button" class="cwz-seg-btn ${draft.sex === '女' ? 'on' : ''}" data-sex="女">女</button>
              </div>
            </div>
            <div class="cwz-f s4">
              <label>CMS 等級</label>
              <select data-bind="cms"><option value=""></option>${CMS_OPTS.map((o) => `<option ${draft.cms === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
            </div>
            <div class="cwz-f s4">
              <label>製表者</label>
              <input type="text" data-bind="author" list="cwz-owner-list" value="${esc(draft.author)}" placeholder="預設同主責" />
            </div>
            <div class="cwz-f s6">
              <label>出生年月日（民國）<span class="cwz-hint" id="cwz-age-hint"></span></label>
              <input type="text" data-bind="birth" value="${esc(draft.birth)}" placeholder="例：34.5.12" />
            </div>
            <div class="cwz-f s6">
              <label>身分證字號</label>
              <input type="text" data-bind="idNo" value="${esc(draft.idNo)}" placeholder="選填" />
            </div>
            <div class="cwz-f s4"><label>失智程度</label><input type="text" data-bind="dementia" value="${esc(draft.dementia)}" placeholder="無／輕／中／CDR" /></div>
            <div class="cwz-f s4"><label>身心障礙等級</label><input type="text" data-bind="disability" value="${esc(draft.disability)}" placeholder="無／輕／中／重" /></div>
            <div class="cwz-f s4"><label>慣用語言</label><input type="text" data-bind="lang" value="${esc(draft.lang)}" placeholder="國語、台語" /></div>
          </div>
        </div>

        <div class="cwz-card">
          <h4><span>💰 計費・身體數值・聯絡與緊急聯絡人</span><span class="cwz-hint" id="cwz-bmi-1"></span></h4>
          <div class="cwz-fg">
            <div class="cwz-f ${draft.feeMode === 'fixed' ? 's7' : 's12'}">
              <label>個別計費模式</label>
              <select data-bind="feeMode" id="cwz-feemode-sel">
                <option value="" ${draft.feeMode === '' ? 'selected' : ''}>依系統計費模式（預設）</option>
                <option value="fixed" ${draft.feeMode === 'fixed' ? 'selected' : ''}>個人固定單價（自訂金額）</option>
                <option value="free" ${draft.feeMode === 'free' ? 'selected' : ''}>公費／免費（$0）</option>
              </select>
            </div>
            ${draft.feeMode === 'fixed' ? `<div class="cwz-f s5"><label>固定單價（元／次）</label><input type="number" min="0" step="100" data-bind="customFee" value="${esc(draft.customFee)}" placeholder="例：2000" /></div>` : ''}
            <div class="cwz-f s6"><label>身高 (cm)</label><input type="number" step="0.1" data-bind="height" value="${esc(draft.height)}" placeholder="同步體能測試" /></div>
            <div class="cwz-f s6"><label>體重 (kg)</label><input type="number" step="0.1" data-bind="weight" value="${esc(draft.weight)}" placeholder="自動算 BMI" /></div>
            <div class="cwz-f s6"><label>手機電話</label><input type="text" data-bind="mobile" value="${esc(draft.mobile)}" placeholder="09xx-xxx-xxx" /></div>
            <div class="cwz-f s6"><label>市話 TEL</label><input type="text" data-bind="tel" value="${esc(draft.tel)}" placeholder="02-xxxx-xxxx" /></div>
            <div class="cwz-f s12"><label>通訊地址</label><input type="text" data-bind="addr" value="${esc(draft.addr)}" placeholder="居住／接送地址" /></div>
            <div class="cwz-f s12">
              <label>戶籍地址 <button type="button" class="cwz-btn sm" id="cwz-copy-addr">同通訊地址</button></label>
              <input type="text" data-bind="regAddr" value="${esc(draft.regAddr)}" placeholder="選填" />
            </div>
            <div class="cwz-f s4"><label>緊急聯絡人(1) 姓名</label><input type="text" data-bind="ec.0.name" value="${esc(draft.ec[0].name)}" /></div>
            <div class="cwz-f s3"><label>稱謂</label><input type="text" data-bind="ec.0.rel" value="${esc(draft.ec[0].rel)}" placeholder="子／女／配偶" /></div>
            <div class="cwz-f s5"><label>聯絡手機</label><input type="text" data-bind="ec.0.mobile" value="${esc(draft.ec[0].mobile)}" /></div>
            <div class="cwz-f s6"><label>簽約日</label><input type="date" data-bind="signDate" value="${esc(draft.signDate)}" /></div>
            <div class="cwz-f s6">
              <label>影像／肖像權（照片）</label>
              <div class="cwz-seg" id="cwz-pub-seg">
                <button type="button" class="cwz-seg-btn ${draft.pubPhoto === '可公佈' ? 'on' : ''}" data-pub="可公佈">可公佈</button>
                <button type="button" class="cwz-seg-btn ${draft.pubPhoto === '去識別化' ? 'on' : ''}" data-pub="去識別化">去識別化</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    bindInputsInBody(body);
    body.querySelector('#cwz-btn-ai')?.addEventListener('click', () => document.getElementById('cwz-ai-file').click());
    body.querySelectorAll('#cwz-src-seg [data-src]').forEach((b) => b.addEventListener('click', () => {
      draft.source = b.dataset.src;
      renderCurrentStep();
    }));
    body.querySelectorAll('#cwz-sex-seg [data-sex]').forEach((b) => b.addEventListener('click', () => {
      draft.sex = draft.sex === b.dataset.sex ? '' : b.dataset.sex;
      renderCurrentStep();
    }));
    body.querySelector('#cwz-feemode-sel')?.addEventListener('change', () => renderCurrentStep());
    body.querySelector('#cwz-copy-addr')?.addEventListener('click', () => {
      draft.regAddr = draft.addr;
      const el = body.querySelector('[data-bind="regAddr"]');
      if (el) el.value = draft.regAddr;
    });
    body.querySelectorAll('#cwz-pub-seg [data-pub]').forEach((b) => b.addEventListener('click', () => {
      const v = draft.pubPhoto === b.dataset.pub ? '' : b.dataset.pub;
      draft.pubPhoto = v;
      draft.pubName = v;
      draft.pubVideo = v;
      renderCurrentStep();
    }));
    updateAgeHint();
    updateBmiHint('cwz-bmi-1', draft.height, draft.weight);
    updateDupHint();
  }

  function renderStep2(body) {
    const pickedCnt = Object.values(draft.sched).filter(Boolean).length;
    body.innerHTML = `
      <div class="cwz-grid2">
        <div class="cwz-card">
          <h4><span>🗓️ 每週固定排課時段（連動點名預設名單）</span><span class="cwz-badge ${pickedCnt ? 'ok' : 'wait'}">已選 ${pickedCnt} 個時段</span></h4>
          <p class="cwz-hint" style="margin:0 0 10px;">點選個案每週固定來館的時段，完成建檔後會同步寫入「生活概況時段表」與「每週預設排班名單」。</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
            <button type="button" class="cwz-btn sm soft" data-preset="14am">一・四 上午</button>
            <button type="button" class="cwz-btn sm soft" data-preset="25am">二・五 上午</button>
            <button type="button" class="cwz-btn sm soft" data-preset="135am">一・三・五 上午</button>
            <button type="button" class="cwz-btn sm soft" data-preset="14pm">一・四 下午</button>
            <button type="button" class="cwz-btn sm" data-preset="clear">清除全部</button>
          </div>
          <table class="cwz-sched-tbl">
            <thead><tr><th style="width:76px;">星期</th><th>上午（09:00–12:00）</th><th>下午（13:30–16:30）</th></tr></thead>
            <tbody>
              ${DAYS.map((d) => {
                const am = !!draft.sched[`d${d.idx}am`], pm = !!draft.sched[`d${d.idx}pm`];
                return `<tr>
                  <th>${d.label}</th>
                  <td><button type="button" class="cwz-slot-btn ${am ? 'on' : ''}" data-slot-key="d${d.idx}am">${am ? '⭕ 已排課' : '＋ 點選上午'}</button></td>
                  <td><button type="button" class="cwz-slot-btn ${pm ? 'on' : ''}" data-slot-key="d${d.idx}pm">${pm ? '⭕ 已排課' : '＋ 點選下午'}</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
          <div class="cwz-fg" style="margin-top:12px;">
            <div class="cwz-f s12"><label>生活背景．使用服務經過</label><textarea rows="3" data-bind="background" placeholder="例：由家人／照管轉介，希望改善下肢肌力與步行耐力...">${esc(draft.background)}</textarea></div>
            <div class="cwz-f s6"><label>興趣／休閒活動</label><input type="text" data-bind="hobby" value="${esc(draft.hobby)}" placeholder="散步、唱歌、下棋..." /></div>
            <div class="cwz-f s6"><label>日常作息／飲水習慣</label><input type="text" data-bind="daily" value="${esc(draft.daily)}" placeholder="早睡早起、每日飲水約..." /></div>
          </div>
        </div>

        <div class="cwz-card">
          <h4><span>⚠️ 照護注意事項與既往疾病史</span></h4>
          <div class="cwz-fg">
            <div class="cwz-f s6"><label>室內移動方式</label><input type="text" data-bind="moveIn" value="${esc(draft.moveIn)}" placeholder="獨立／四腳拐／助行器" /></div>
            <div class="cwz-f s6"><label>室外移動方式</label><input type="text" data-bind="moveOut" value="${esc(draft.moveOut)}" placeholder="助步車／家人陪同／輪椅" /></div>
            <div class="cwz-f s4"><label>水分限制</label><input type="text" data-bind="water" value="${esc(draft.water)}" placeholder="無／限水" /></div>
            <div class="cwz-f s4"><label>點心提供</label><input type="text" data-bind="snack" value="${esc(draft.snack)}" placeholder="可／忌甜食" /></div>
            <div class="cwz-f s4"><label>接送方式</label><input type="text" data-bind="pickup" value="${esc(draft.pickup)}" placeholder="家人接送／復康巴士" /></div>
            <div class="cwz-f s6"><label>認知功能</label><input type="text" data-bind="cog" value="${esc(draft.cog)}" placeholder="清楚／輕度記憶減退" /></div>
            <div class="cwz-f s6"><label>移位／風險管理</label><input type="text" data-bind="risk" value="${esc(draft.risk)}" placeholder="起身注意頭暈、防跌" /></div>
            <div class="cwz-f s6"><label>如廁協助</label><input type="text" data-bind="toilet" value="${esc(draft.toilet)}" placeholder="自理／需提醒" /></div>
            <div class="cwz-f s6"><label>藥物服用</label><input type="text" data-bind="med" value="${esc(draft.med)}" placeholder="高血壓藥、血糖藥..." /></div>
            <div class="cwz-f s12"><label>使用時其它備註／待改善問題</label><textarea rows="2" data-bind="issues" placeholder="個案或家屬期待改善之重點">${esc(draft.issues)}</textarea></div>
          </div>

          <div style="margin-top:12px;border-top:1px solid #f1f5f9;padding-top:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:12.5px;color:#475569;">🏥 目前・過往疾病史</strong>
              <button type="button" class="cwz-btn sm" id="cwz-add-dis">＋ 新增一筆疾病史</button>
            </div>
            ${draft.dis.map((r, i) => `
              <div style="display:grid;grid-template-columns:1.1fr 1fr 1.1fr 30px;gap:6px;margin-bottom:6px;">
                <input type="text" data-bind="dis.${i}.name" value="${esc(r.name)}" placeholder="疾病名（如高血壓、膝關節退化）" style="padding:5px 8px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;" />
                <input type="text" data-bind="dis.${i}.hosp" value="${esc(r.hosp)}" placeholder="醫療院所" style="padding:5px 8px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;" />
                <input type="text" data-bind="dis.${i}.course" value="${esc(r.course)}" placeholder="病程／治療狀況" style="padding:5px 8px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;" />
                <button type="button" class="cwz-btn sm" data-rm-dis="${i}" style="padding:4px;justify-content:center;">×</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    bindInputsInBody(body);
    body.querySelectorAll('[data-slot-key]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.slotKey;
      draft.sched[k] = !draft.sched[k];
      renderCurrentStep();
    }));
    body.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
      const p = b.dataset.preset;
      draft.sched = {};
      if (p === '14am') { draft.sched.d1am = true; draft.sched.d4am = true; }
      else if (p === '25am') { draft.sched.d2am = true; draft.sched.d5am = true; }
      else if (p === '135am') { draft.sched.d1am = true; draft.sched.d3am = true; draft.sched.d5am = true; }
      else if (p === '14pm') { draft.sched.d1pm = true; draft.sched.d4pm = true; }
      renderCurrentStep();
    }));
    body.querySelector('#cwz-add-dis')?.addEventListener('click', () => {
      draft.dis.push({ date: '', name: '', course: '', hosp: '', doc: '' });
      renderCurrentStep();
    });
    body.querySelectorAll('[data-rm-dis]').forEach((b) => b.addEventListener('click', () => {
      const idx = Number(b.dataset.rmDis);
      if (draft.dis.length > 1) draft.dis.splice(idx, 1);
      else draft.dis[0] = { date: '', name: '', course: '', hosp: '', doc: '' };
      renderCurrentStep();
    }));
  }

  function sumScores(arr) {
    let s = 0, c = 0;
    arr.forEach((v) => { if (v !== null && v !== undefined && v !== '') { s += Number(v); c++; } });
    return { sum: s, count: c };
  }

  function renderStep3(body) {
    const adlR = sumScores(draft.adlScores);
    const iadlR = sumScores(draft.iadlScores);
    const abSection = (key, title) => `
      <div style="margin-bottom:10px;">
        <div style="font-size:12.5px;font-weight:700;color:#475569;margin-bottom:4px;">${title}</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          ${AB[key].map((txt, i) => `<button type="button" class="cwz-chip-opt ${draft.ab[key][i] ? 'on' : ''}" data-ab="${key}.${i}">${esc(txt)}</button>`).join('')}
        </div>
      </div>`;

    body.innerHTML = `
      <div class="cwz-card">
        <h4><span>📋 收案基準表（身體基本狀況與風險篩檢）</span></h4>
        <div class="cwz-fg" style="margin-bottom:10px;">
          <div class="cwz-f s3"><label>訪談日期</label><input type="date" data-bind="ivDate" value="${esc(draft.ivDate)}" /></div>
          <div class="cwz-f s3"><label>訪談人員</label><input type="text" data-bind="ivBy" list="cwz-owner-list" value="${esc(draft.ivBy)}" placeholder="預設同主責" /></div>
          <div class="cwz-f s3"><label>職業別</label><select data-bind="ivJob">${JOB_OPTS.map((j) => `<option ${draft.ivJob === j ? 'selected' : ''}>${esc(j)}</option>`).join('')}</select></div>
          <div class="cwz-f s3">
            <label>曾自行站起／跌倒風險</label>
            <div class="cwz-seg" id="cwz-fall-seg">
              <button type="button" class="cwz-seg-btn ${draft.fallRisk === '✓' ? 'on' : ''}" data-fall="✓">✓ 有風險</button>
              <button type="button" class="cwz-seg-btn ${draft.fallRisk === '✗' ? 'on' : ''}" data-fall="✗">✗ 無</button>
            </div>
          </div>
        </div>
        <div class="cwz-grid2">
          <div>${abSection('move', '移位能力（可複選）')}${abSection('walk', '步行能力（可複選）')}</div>
          <div>${abSection('understand', '理解力（可複選）')}${abSection('express', '表達能力（可複選）')}</div>
        </div>
        <div style="margin-top:6px;">
          <button type="button" class="cwz-btn sm" id="cwz-toggle-limatt">${draft.showLimAtt ? '▲ 收合活動限制與近 6 個月發作' : '▼ 填寫醫師活動限制 ／ 近 6 個月發作史（選填）'}</button>
          ${draft.showLimAtt ? `
            <div class="cwz-grid2" style="margin-top:10px;padding-top:10px;border-top:1px solid #f1f5f9;">
              <div>
                <div class="cwz-hint" style="font-weight:700;margin-bottom:6px;">主治醫師活動限制（洗澡／樓梯／散步／其他）</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12.5px;">
                  ${[['limBath', '洗澡'], ['limStairs', '上下樓梯'], ['limWalk', '散步'], ['limOther', '其他']].map(([k, l]) =>
                    `<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" data-yn-chk="${k}" ${draft[k] === '✓' ? 'checked' : ''} /> ${l}有限制</label>`
                  ).join('')}
                </div>
                <input type="text" data-bind="limOtherText" value="${esc(draft.limOtherText)}" placeholder="其他限制內容..." style="margin-top:6px;width:100%;padding:6px 9px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;" />
              </div>
              <div>
                <div class="cwz-hint" style="font-weight:700;margin-bottom:6px;">最近 6 個月內發作史</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12.5px;">
                  ${[['attHeart', '心臟病發作'], ['attStroke', '腦中風發作'], ['attOther', '其他發作']].map(([k, l]) =>
                    `<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" data-yn-chk="${k}" ${draft[k] === '✓' ? 'checked' : ''} /> ${l}</label>`
                  ).join('')}
                </div>
                <input type="text" data-bind="attOtherText" value="${esc(draft.attOtherText)}" placeholder="其他發作說明..." style="margin-top:6px;width:100%;padding:6px 9px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;" />
              </div>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="cwz-card">
        <h4>
          <span>📝 ADL 巴氏量表初評（第 1 次）</span>
          <span class="cwz-badge ${adlR.count ? 'ok' : 'wait'}">ADL 合計：${adlR.count ? adlR.sum + ' 分' : '尚未評分'}（已評 ${adlR.count}/${ADL.length} 項）</span>
        </h4>
        <div class="cwz-fg" style="margin-bottom:8px;">
          <div class="cwz-f s4"><label>評估日期</label><input type="date" data-bind="adlDate" value="${esc(draft.adlDate)}" /></div>
          <div class="cwz-f s4"><label>評估者</label><input type="text" data-bind="adlBy" list="cwz-owner-list" value="${esc(draft.adlBy)}" /></div>
          <div class="cwz-f s4" style="justify-content:flex-end;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="cwz-btn sm soft" id="cwz-adl-full">⚡ 全部滿分(100)</button>
              <button type="button" class="cwz-btn sm" id="cwz-adl-clear">清空分數</button>
            </div>
          </div>
        </div>
        <div>
          ${ADL.map(([nm, opts], idx) => `
            <div class="cwz-adl-row">
              <div class="cwz-adl-nm">${idx + 1}. ${esc(nm)}</div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;">
                ${opts.map(([sc, tx]) => `<button type="button" class="cwz-chip-opt ${draft.adlScores[idx] === sc ? 'on' : ''}" data-adl-idx="${idx}" data-adl-sc="${sc}"><b>${sc}分</b> ${esc(tx)}</button>`).join('')}
              </div>
            </div>
          `).join('')}
        </div>

        <div style="margin-top:10px;border-top:1px solid #f1f5f9;padding-top:10px;">
          <button type="button" class="cwz-btn sm" id="cwz-toggle-iadl">${draft.showIadl ? '▲ 收合 IADL 評量' : `▼ 展開 IADL 工具性日常生活評量（已評 ${iadlR.count}/${IADL.length} 項・${iadlR.sum} 分）`}</button>
          ${draft.showIadl ? `<div style="margin-top:8px;">
            ${IADL.map(([nm, opts], idx) => `
              <div class="cwz-adl-row">
                <div class="cwz-adl-nm">${idx + 1}. ${esc(nm)}</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px;">
                  ${opts.map(([sc, tx]) => `<button type="button" class="cwz-chip-opt ${draft.iadlScores[idx] === sc ? 'on' : ''}" data-iadl-idx="${idx}" data-iadl-sc="${sc}"><b>${sc}分</b> ${esc(tx)}</button>`).join('')}
                </div>
              </div>
            `).join('')}
          </div>` : ''}
        </div>
      </div>
    `;

    bindInputsInBody(body);
    body.querySelectorAll('[data-ab]').forEach((b) => b.addEventListener('click', () => {
      const [k, i] = b.dataset.ab.split('.');
      const idx = Number(i);
      draft.ab[k][idx] = !draft.ab[k][idx];
      renderCurrentStep();
    }));
    body.querySelectorAll('#cwz-fall-seg [data-fall]').forEach((b) => b.addEventListener('click', () => {
      draft.fallRisk = draft.fallRisk === b.dataset.fall ? '' : b.dataset.fall;
      renderCurrentStep();
    }));
    body.querySelector('#cwz-toggle-limatt')?.addEventListener('click', () => { draft.showLimAtt = !draft.showLimAtt; renderCurrentStep(); });
    body.querySelectorAll('[data-yn-chk]').forEach((chk) => chk.addEventListener('change', () => {
      draft[chk.dataset.ynChk] = chk.checked ? '✓' : '✗';
    }));
    body.querySelectorAll('[data-adl-idx]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.adlIdx), sc = Number(b.dataset.adlSc);
      draft.adlScores[i] = (draft.adlScores[i] === sc) ? null : sc;
      renderCurrentStep();
    }));
    body.querySelectorAll('[data-iadl-idx]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.iadlIdx), sc = Number(b.dataset.iadlSc);
      draft.iadlScores[i] = (draft.iadlScores[i] === sc) ? null : sc;
      renderCurrentStep();
    }));
    body.querySelector('#cwz-adl-full')?.addEventListener('click', () => {
      ADL.forEach(([, opts], i) => { draft.adlScores[i] = opts[0][0]; });
      renderCurrentStep();
    });
    body.querySelector('#cwz-adl-clear')?.addEventListener('click', () => {
      draft.adlScores = Array(ADL.length).fill(null);
      renderCurrentStep();
    });
    body.querySelector('#cwz-toggle-iadl')?.addEventListener('click', () => { draft.showIadl = !draft.showIadl; renderCurrentStep(); });
  }

  function renderStep4(body) {
    const selWalk = (key, curVal) => `<select data-bind="${key}"><option value=""></option>${WALK_OPTS.map((o) => `<option ${curVal === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    const tugDirSvg = (dir) => {
      const arc = dir === '右→左'
        ? '<path d="M22,15 C22,5 18,2 14,2 C10,2 6.5,5 6,13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><polyline points="3.5,10.5 6,14 9,11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<path d="M6,15 C6,5 10,2 14,2 C18,2 21.5,5 22,13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><polyline points="19,11 22,14 24.5,10.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
      return `<svg class="tug-dir-svg" viewBox="0 0 28 20" aria-hidden="true"><polygon points="14,6 9,16 19,16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>${arc}</svg>`;
    };
    const dirBtn = (dir) => `<button type="button" class="tug-dir-btn ${draft.tugDir === dir ? 'active' : ''}" data-cwz-tug-dir="${dir}">${tugDirSvg(dir)}<span>${dir}</span></button>`;
    const selHand = (key, curVal) => `<select data-bind="${key}"><option value=""></option>${['兩手', '右', '左'].map((o) => `<option ${curVal === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;

    body.innerHTML = `
      <div class="cwz-grid2">
        <div class="cwz-card">
          <h4><span>⏱️ 第 1 次體能測試（初評數據）</span><span class="cwz-hint" id="cwz-bmi-4"></span></h4>
          <div class="cwz-fg">
            <div class="cwz-f s4"><label>測驗日</label><input type="date" data-bind="fitDate" value="${esc(draft.fitDate)}" /></div>
            <div class="cwz-f s4"><label>身高 (cm)</label><input type="number" step="0.1" data-bind="fitHeight" value="${esc(draft.fitHeight)}" /></div>
            <div class="cwz-f s4"><label>體重 (kg)</label><input type="number" step="0.1" data-bind="fitWeight" value="${esc(draft.fitWeight)}" /></div>

            <div class="cwz-f s12" style="background:#f8fafc;padding:8px 10px;border-radius:8px;border:1px solid #e2e8f0;">
              <label style="color:#0f766e;">TUG 起立行走 3 公尺（第 1 回 ／ 第 2 回）</label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px;">
                <input type="number" step="any" data-bind="tug1" value="${esc(draft.tug1)}" placeholder="第1回 秒" />
                ${selWalk('tugM1', draft.tugM1)}
                <input type="number" step="any" data-bind="tug2" value="${esc(draft.tug2)}" placeholder="第2回 秒" />
                ${selWalk('tugM2', draft.tugM2)}
              </div>
              <div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-size:12px;color:#475569;font-weight:700;">折返方向：</span>
                <div class="tug-dir-group">${dirBtn('右→左')}${dirBtn('左→右')}</div>
              </div>
            </div>

            <div class="cwz-f s12" style="background:#f8fafc;padding:8px 10px;border-radius:8px;border:1px solid #e2e8f0;">
              <label style="color:#0f766e;">5M 步行（秒）＆ CS-10 起立坐下（次）</label>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:4px;">
                <input type="number" step="any" data-bind="m51" value="${esc(draft.m51)}" placeholder="5M 第1回 秒" />
                ${selWalk('m5M1', draft.m5M1)}
                <input type="number" step="1" data-bind="cs10" value="${esc(draft.cs10)}" placeholder="CS-10 次數" />
                <input type="number" step="any" data-bind="m52" value="${esc(draft.m52)}" placeholder="5M 第2回 秒" />
                ${selWalk('m5M2', draft.m5M2)}
                <input type="text" data-bind="fitAid" value="${esc(draft.fitAid)}" placeholder="輔具備註" />
              </div>
            </div>

            <div class="cwz-f s12" style="background:#f8fafc;padding:8px 10px;border-radius:8px;border:1px solid #e2e8f0;">
              <label style="color:#0f766e;">FR 功能性前伸（cm）</label>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px;margin-top:4px;">
                <input type="number" step="any" data-bind="fr1" value="${esc(draft.fr1)}" placeholder="第1回 cm" />
                ${selHand('frH1', draft.frH1)}
                <input type="number" step="any" data-bind="fr2" value="${esc(draft.fr2)}" placeholder="第2回 cm" />
                ${selHand('frH2', draft.frH2)}
              </div>
            </div>

            <div class="cwz-f s12"><label>體能測試備註</label><input type="text" data-bind="fitNote" value="${esc(draft.fitNote)}" placeholder="如：TUG 需側邊守護..." /></div>
          </div>
        </div>

        <div class="cwz-card">
          <h4><span>🎯 賦能活動目標（短期・長期）</span></h4>
          <p class="cwz-hint" style="margin:0 0 8px;">點選常用目標片語快速帶入，或直接輸入客製目標：</p>
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px;">
            ${GOAL_CHIPS.map((g) => `<button type="button" class="cwz-btn sm soft" data-goal-chip="${esc(g)}">＋ ${esc(g)}</button>`).join('')}
          </div>
          <div class="cwz-fg">
            <div class="cwz-f s12"><label>短期目標內容</label><textarea rows="3" data-bind="shortGoal" placeholder="例：安全完成器材阻力訓練、穩定步行 50 公尺以上...">${esc(draft.shortGoal)}</textarea></div>
            <div class="cwz-f s6"><label>短期目標設定日</label><input type="date" data-bind="shortSet" value="${esc(draft.shortSet)}" /></div>
            <div class="cwz-f s6"><label>預計達成（年月）</label><input type="month" data-bind="shortDue" value="${esc(draft.shortDue)}" /></div>
            <div class="cwz-f s12"><label>長期目標內容</label><textarea rows="3" data-bind="longGoal" placeholder="例：維持社區獨立外出參與、降低居家跌倒風險...">${esc(draft.longGoal)}</textarea></div>
            <div class="cwz-f s6"><label>長期目標設定日</label><input type="date" data-bind="longSet" value="${esc(draft.longSet)}" /></div>
            <div class="cwz-f s6"><label>預計達成（年月）</label><input type="month" data-bind="longDue" value="${esc(draft.longDue)}" /></div>
          </div>
        </div>
      </div>
    `;

    bindInputsInBody(body);
    updateBmiHint('cwz-bmi-4', draft.fitHeight, draft.fitWeight);
    body.querySelectorAll('[data-cwz-tug-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.cwzTugDir;
        draft.tugDir = draft.tugDir === val ? '' : val;
        body.querySelectorAll('[data-cwz-tug-dir]').forEach((b) => b.classList.toggle('active', b.dataset.cwzTugDir === draft.tugDir));
      });
    });
    body.querySelectorAll('[data-goal-chip]').forEach((b) => b.addEventListener('click', () => {
      const txt = b.dataset.goalChip;
      if (!draft.shortGoal.includes(txt)) {
        draft.shortGoal = draft.shortGoal ? `${draft.shortGoal}；${txt}` : txt;
        renderCurrentStep();
      }
    }));
  }

  function renderStep5(body) {
    body.innerHTML = `
      <div class="cwz-card">
        <h4>
          <span>🏋️ 六大核心重訓器材處方與初始負重</span>
          <span style="display:flex;align-items:center;gap:6px;font-size:12px;color:#475569;font-weight:600;">
            初始負重設定日：<input type="date" data-bind="mcDate" value="${esc(draft.mcDate)}" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:7px;font-family:inherit;" />
          </span>
        </h4>
        <div class="cwz-mach-grid">
          ${MACH_DEFS.map((m) => {
            const curM = draft.mc[m.k] || {};
            return `<div class="cwz-mach-card">
              <h5>${esc(m.t)}</h5>
              <div class="cwz-fg">
                <div class="cwz-f s12"><label>初始負重 (kg/格數)</label><input type="text" data-bind="mc.${m.k}.w" value="${esc(curM.w || '')}" placeholder="例：10kg / 第3格" /></div>
                ${m.fields.map(([fk, fl, ft]) => {
                  if (ft === 'yn') {
                    return `<div class="cwz-f s6"><label>${esc(fl)}</label><select data-bind="mc.${m.k}.${fk}"><option value=""></option><option value="✓" ${curM[fk] === '✓' ? 'selected' : ''}>✓</option><option value="✗" ${curM[fk] === '✗' ? 'selected' : ''}>✗</option></select></div>`;
                  }
                  if (Array.isArray(ft)) {
                    return `<div class="cwz-f s6"><label>${esc(fl)}</label><select data-bind="mc.${m.k}.${fk}"><option value=""></option>${ft.map((o) => `<option ${curM[fk] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
                  }
                  return `<div class="cwz-f s6"><label>${esc(fl)}</label><input type="text" data-bind="mc.${m.k}.${fk}" value="${esc(curM[fk] || '')}" /></div>`;
                }).join('')}
                <div class="cwz-f s12"><label>備註</label><input type="text" data-bind="mc.${m.k}.note" value="${esc(curM.note || '')}" placeholder="選填" /></div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="cwz-card">
        <h4><span>🚶 P-Walk 步道處方與運動注意事項</span></h4>
        <div class="cwz-fg">
          <div class="cwz-f s3"><label>P-Walk 速度 (km/h)</label><input type="text" data-bind="pwalkSp" value="${esc(draft.pwalkSp)}" placeholder="例：2.0" /></div>
          <div class="cwz-f s3"><label>時間 (分)</label><input type="text" data-bind="pwalkT" value="${esc(draft.pwalkT)}" placeholder="例：10" /></div>
          <div class="cwz-f s3"><label>目標距離 (m・自動換算)</label><input type="number" data-bind="pwalkDist" value="${esc(draft.pwalkDist)}" placeholder="自動計算" /></div>
          <div class="cwz-f s3"><label>自主練習內容</label><input type="text" data-bind="mcSelf" value="${esc(draft.mcSelf)}" placeholder="居家拉筋、抬腿..." /></div>
          <div class="cwz-f s6"><label>運動中的注意事項</label><input type="text" data-bind="mcCaution" value="${esc(draft.mcCaution)}" placeholder="量血壓、避免憋氣用力..." /></div>
          <div class="cwz-f s6"><label>其它訓練內容</label><input type="text" data-bind="mcContent" value="${esc(draft.mcContent)}" placeholder="平衡訓練、團體體操..." /></div>
        </div>
      </div>
    `;
    bindInputsInBody(body);
  }

  function renderStep6(body) {
    if (draft.doneResult) {
      const r = draft.doneResult;
      body.innerHTML = `
        <div class="cwz-success-box">
          <div style="font-size:42px;margin-bottom:8px;">🎉</div>
          <h3 style="margin:0 0 8px;color:#065f46;font-size:20px;">已完成「${esc(r.name)}」一步到位建檔！</h3>
          <p style="margin:0 0 16px;color:#047857;font-size:14px;">${esc(r.summary)}</p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            ${r.canOpenCase ? `<button type="button" class="cwz-btn primary" id="cwz-done-open-case">📁 開啟個案完整檔案</button>` : ''}
            ${r.canOpenAtt ? `<button type="button" class="cwz-btn soft" id="cwz-done-open-att">📝 前往今日點名</button>` : ''}
            <button type="button" class="cwz-btn" id="cwz-done-another">➕ 繼續新增下一位個案</button>
            <button type="button" class="cwz-btn" id="cwz-done-close">完成並關閉</button>
          </div>
        </div>
      `;
      body.querySelector('#cwz-done-open-case')?.addEventListener('click', () => {
        const nm = r.name;
        closeWizard(true);
        if (typeof window.openCaseInSystem === 'function') window.openCaseInSystem(nm, 'basic');
      });
      body.querySelector('#cwz-done-open-att')?.addEventListener('click', () => {
        closeWizard(true);
        const btn = document.querySelector('.nav-tab[data-tab="attendance"]');
        if (btn) btn.click();
      });
      body.querySelector('#cwz-done-another')?.addEventListener('click', () => {
        draft = makeInitialDraft();
        renderCurrentStep();
      });
      body.querySelector('#cwz-done-close')?.addEventListener('click', () => closeWizard(true));
      return;
    }

    const slotsText = DAYS.flatMap((d) => {
      const out = [];
      if (draft.sched[`d${d.idx}am`]) out.push(`${d.label}上午`);
      if (draft.sched[`d${d.idx}pm`]) out.push(`${d.label}下午`);
      return out;
    });
    const adlR = sumScores(draft.adlScores);
    const fitFilled = [draft.tug1, draft.tug2, draft.m51, draft.cs10, draft.fr1].some((v) => String(v || '').trim() !== '');
    const machCnt = MACH_DEFS.filter((m) => {
      const cm = draft.mc[m.k] || {};
      return cm.w || Object.keys(cm).some((k) => k !== 'w' && cm[k]);
    }).length;
    const { cli, cs } = findDup();

    body.innerHTML = `
      <div class="cwz-card">
        <h4><span>✅ 確認寫入跨系統內容預覽</span><span class="cwz-badge ok">${esc(draft.name.trim() || '未命名')}</span></h4>
        <div class="cwz-sum-grid">
          <div class="cwz-sum-item">
            <h5>① 基本身分與計費 <span class="cwz-badge ok">已備妥</span></h5>
            <div class="cwz-hint" style="line-height:1.7;">
              來源：<strong>${esc(draft.source)}</strong>${draft.source === '行愛住民' && draft.bed ? `（床號 ${esc(draft.bed)}）` : ''}<br>
              主責：${esc(draft.owner || '未指定')} ｜ 性別：${esc(draft.sex || '未填')} ｜ CMS：${esc(draft.cms || '未填')}<br>
              聯絡：${esc(draft.mobile || draft.tel || '未填')} ｜ 緊急聯絡：${esc(draft.ec[0].name || '未填')}
            </div>
          </div>
          <div class="cwz-sum-item">
            <h5>② 排課與收案初評 <span class="cwz-badge ${slotsText.length || adlR.count ? 'ok' : 'wait'}">${slotsText.length ? slotsText.length + ' 時段' : '無排課'}</span></h5>
            <div class="cwz-hint" style="line-height:1.7;">
              固定時段：<strong>${slotsText.length ? esc(slotsText.join('、')) : '尚未勾選'}</strong><br>
              ADL 巴氏量表：${adlR.count ? `<strong>${adlR.sum} 分</strong>（已評 ${adlR.count}/10 項）` : '尚未評分'}<br>
              跌倒風險：${draft.fallRisk === '✓' ? '有風險' : (draft.fallRisk === '✗' ? '無' : '未評')}
            </div>
          </div>
          <div class="cwz-sum-item">
            <h5>③ 體能初評・目標・器材 <span class="cwz-badge ${fitFilled || machCnt ? 'ok' : 'wait'}">${machCnt} 台器材</span></h5>
            <div class="cwz-hint" style="line-height:1.7;">
              體能測試：${fitFilled ? `TUG ${esc(draft.tug1 || '—')}s / CS10 ${esc(draft.cs10 || '—')}次 / FR ${esc(draft.fr1 || '—')}cm` : '尚未填寫（可日後補入）'}<br>
              短／長期目標：${draft.shortGoal || draft.longGoal ? '已設定' : '未填寫'}<br>
              P-Walk：${draft.pwalkSp || draft.pwalkT ? `${esc(draft.pwalkSp || '—')} km/h × ${esc(draft.pwalkT || '—')} 分` : '未設定'}
            </div>
          </div>
        </div>
      </div>

      ${ctxInfo.isServer ? `
      <div class="cwz-card">
        <h4><span>🔗 跨模組自動同步設定</span></h4>
        <div style="display:flex;flex-direction:column;gap:8px;font-size:13.5px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" checked disabled />
            <span><strong>個案系統完整檔案（個案系統資料\\case_*.json）</strong> — 寫入上述所有分頁資料${cs ? '（將更新現有同名個案檔）' : ''}</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" data-bind="syncAttendance" ${draft.syncAttendance ? 'checked' : ''} />
            <span><strong>出席統計＆個案與主責名單（db.json）</strong> — ${cli ? '自動更新現有同名學員之來源、床號、主責與計費模式' : '同步新增至名單，立即開放點名與帳務統計'}</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" data-bind="syncSchedule" ${draft.syncSchedule ? 'checked' : ''} />
            <span><strong>每週預設排班名單（scheduleTemplates）</strong> — ${slotsText.length ? `自動將「${esc(draft.name.trim())}」加入【${esc(slotsText.join('、'))}】預設名單` : '（步驟 2 未勾選時段，略過排班寫入）'}</span>
          </label>
        </div>
      </div>` : ''}
    `;
    bindInputsInBody(body);
  }

  function buildCaseObject(existingCase) {
    const base = existingCase ? JSON.parse(JSON.stringify(existingCase)) : {
      id: 'case_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
    };
    const nowIso = new Date().toISOString();
    base.updatedAt = nowIso;
    base.goalTrim = 1;
    base.name = draft.name.trim();
    base.group = draft.source === '行愛住民' ? '行愛' : '外部';
    base.sex = draft.sex || base.sex || '';
    base.cms = draft.cms || base.cms || '';
    base.dementia = draft.dementia || base.dementia || '';
    base.disability = draft.disability || base.disability || '';
    base.birth = draft.birth.trim() || base.birth || '';
    base.firstUse = draft.firstUse || base.firstUse || '';
    base.formDate = draft.formDate || base.formDate || '';
    base.author = draft.author.trim() || draft.owner.trim() || base.author || '';
    base.idNo = draft.idNo.trim() || base.idNo || '';
    base.tel = draft.tel.trim() || base.tel || '';
    base.mobile = draft.mobile.trim() || base.mobile || '';
    base.lang = draft.lang.trim() || base.lang || '';
    base.addr = draft.addr.trim() || base.addr || '';
    base.regAddr = draft.regAddr.trim() || base.regAddr || '';
    base.height = draft.height !== '' ? draft.height : (base.height || '');
    base.weight = draft.weight !== '' ? draft.weight : (base.weight || '');
    base.background = draft.background.trim() || base.background || '';
    base.hobby = draft.hobby.trim() || base.hobby || '';
    base.signDate = draft.signDate || base.signDate || '';
    base.pub = { name: draft.pubName || '', photo: draft.pubPhoto || '', video: draft.pubVideo || '' };

    const ecs = draft.ec.map((x) => ({
      name: (x.name || '').trim(),
      rel: (x.rel || '').trim(),
      tel: (x.tel || '').trim(),
      mobile: (x.mobile || '').trim(),
    }));
    while (ecs.length < 3) ecs.push({ name: '', rel: '', tel: '', mobile: '' });
    base.ec = ecs;

    base.sched = Object.assign({}, base.sched || {}, draft.sched);
    base.move = { in: draft.moveIn.trim(), out: draft.moveOut.trim() };
    base.water = draft.water.trim();
    base.snack = draft.snack.trim();
    base.risk = draft.risk.trim();
    base.toilet = draft.toilet.trim();
    base.cog = draft.cog.trim();
    base.med = draft.med.trim();
    base.pickup = draft.pickup.trim();
    base.daily = draft.daily.trim();
    base.issues = draft.issues.trim();
    const disRows = draft.dis.filter((r) => r.name || r.hosp || r.course).map((r) => ({
      date: r.date || '', name: (r.name || '').trim(), course: (r.course || '').trim(), hosp: (r.hosp || '').trim(), doc: (r.doc || '').trim(),
    }));
    while (disRows.length < 5) disRows.push({ date: '', name: '', course: '', hosp: '', doc: '' });
    base.dis = disRows;

    base.iv = { date: draft.ivDate || '', by: draft.ivBy.trim() || draft.owner.trim(), job: draft.ivJob || '' };
    base.ab = {
      move: draft.ab.move.slice(),
      understand: draft.ab.understand.slice(),
      walk: draft.ab.walk.slice(),
      express: draft.ab.express.slice(),
    };
    base.abNote = draft.abNote || '';
    base.fallRisk = draft.fallRisk || '';
    base.lim = { bath: draft.limBath || '', stairs: draft.limStairs || '', walk: draft.limWalk || '', other: draft.limOther || '', otherText: draft.limOtherText || '' };
    base.att = { heart: draft.attHeart || '', stroke: draft.attStroke || '', other: draft.attOther || '', otherText: draft.attOtherText || '' };

    const adlHasAny = draft.adlScores.some((x) => x != null) || draft.iadlScores.some((x) => x != null);
    if (!Array.isArray(base.as) || base.as.length === 0 || adlHasAny) {
      const as0 = {
        date: draft.adlDate || '',
        by: draft.adlBy.trim() || draft.owner.trim(),
        adl: { s: draft.adlScores.map((v) => (v == null ? '' : v)), d: Array(ADL.length).fill('') },
        iadl: { s: draft.iadlScores.map((v) => (v == null ? '' : v)), n: Array(IADL.length).fill('') },
        biNote: draft.biNote || '',
      };
      if (!Array.isArray(base.as) || !base.as.length) base.as = [as0];
      else if (adlHasAny) base.as[0] = as0;
    }

    const fitObj = {
      date: draft.fitDate || '',
      height: draft.fitHeight !== '' ? draft.fitHeight : (draft.height || ''),
      weight: draft.fitWeight !== '' ? draft.fitWeight : (draft.weight || ''),
      tug1: draft.tug1, tug2: draft.tug2, tugDir: draft.tugDir, tugM1: draft.tugM1, tugM2: draft.tugM2, tugNote: draft.tugNote || '',
      cs10: draft.cs10, csNote: '',
      m51: draft.m51, m52: draft.m52, m5M1: draft.m5M1, m5M2: draft.m5M2, m5Note: '',
      fr1: draft.fr1, fr2: draft.fr2, frH1: draft.frH1, frH2: draft.frH2, frNote: '',
      aid: draft.fitAid, note: draft.fitNote,
    };
    const hasFit = [fitObj.height, fitObj.weight, fitObj.tug1, fitObj.tug2, fitObj.m51, fitObj.cs10, fitObj.fr1].some((v) => String(v || '').trim() !== '');
    if (!Array.isArray(base.fit) || !base.fit.length) {
      base.fit = [hasFit ? fitObj : { date: draft.fitDate || '', height: fitObj.height, weight: fitObj.weight }];
    } else if (hasFit) {
      base.fit[0] = Object.assign({}, base.fit[0], fitObj);
    }

    base.ev = base.ev || {};
    base.ev.short = [{ text: draft.shortGoal.trim(), set: draft.shortSet || '', due: draft.shortDue || '' }];
    base.ev.long = [{ text: draft.longGoal.trim(), set: draft.longSet || '', due: draft.longDue || '' }];
    if (!Array.isArray(base.reviews) || !base.reviews.length) base.reviews = [{}];

    const mcOut = Object.assign({}, base.mc || {}, {
      lead: draft.owner.trim() || (base.mc && base.mc.lead) || '',
      caution: draft.mcCaution.trim(),
      self: draft.mcSelf.trim(),
      content: draft.mcContent.trim(),
    });
    MACH_DEFS.forEach((m) => {
      const dm = draft.mc[m.k] || {};
      const obj = {};
      m.fields.forEach(([fk]) => { if (dm[fk]) obj[fk] = dm[fk]; });
      if (dm.note) obj.note = dm.note.trim();
      obj.w = dm.w && String(dm.w).trim() ? [{ d: draft.mcDate || todayIso(), v: String(dm.w).trim() }] : [];
      mcOut[m.k] = obj;
    });
    mcOut.pwalk = (draft.pwalkSp || draft.pwalkT || draft.pwalkDist)
      ? [{ d: draft.mcDate || todayIso(), sp: draft.pwalkSp, t: draft.pwalkT, dist: draft.pwalkDist }]
      : [];
    base.mc = mcOut;

    if (!Array.isArray(base.events)) base.events = [];
    if (Array.isArray(draft.specialEvents) && draft.specialEvents.length) {
      draft.specialEvents.forEach((ev) => {
        if (ev && ev.what) base.events.push({ date: ev.date || todayIso(), time: '', what: ev.what, follow: ev.follow || '' });
      });
    }
    if (!Array.isArray(base.visits)) base.visits = [];
    return base;
  }

  async function commitAll() {
    const nm = draft.name.trim();
    if (!nm) {
      alert('請先輸入個案姓名！');
      goStep(1);
      return;
    }
    const { cli, cs } = findDup();
    if (cs && !confirm(`個案系統資料夾中已有同名檔案「${nm}」，要將本次建檔資料更新整合進該檔案嗎？`)) {
      return;
    }
    draft.saving = true;
    updateFooterButtons();
    try {
      const caseObj = buildCaseObject(cs);
      if (ctxInfo.isServer) {
        const rCase = await fetch('/api/cases/' + encodeURIComponent(caseObj.id), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ case: caseObj, fileName: '' }),
        });
        const jCase = await rCase.json();
        if (!rCase.ok || !jCase.ok) throw new Error(jCase.error || '寫入個案系統檔案失敗');

        let latestDb = null;
        if (draft.syncAttendance) {
          const payload = {
            source: draft.source,
            name: nm,
            bed: draft.source === '行愛住民' ? draft.bed.trim() : '',
            owner: draft.owner.trim(),
            feeMode: draft.feeMode || '',
            customFee: (draft.feeMode === 'fixed' && String(draft.customFee).trim() !== '') ? Number(draft.customFee) : '',
          };
          const url = cli ? `/api/clients/${encodeURIComponent(cli.id)}` : '/api/clients';
          const method = cli ? 'PUT' : 'POST';
          const rCli = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          const jCli = await rCli.json();
          if (!rCli.ok || !jCli.ok) throw new Error(jCli.error || '寫入出席名單失敗');
          latestDb = jCli.db;
        }

        const pickedSlots = [];
        DAYS.forEach((d) => {
          if (draft.sched[`d${d.idx}am`]) pickedSlots.push(`${d.idx}_0900-1200`);
          if (draft.sched[`d${d.idx}pm`]) pickedSlots.push(`${d.idx}_1330-1630`);
        });
        if (draft.syncSchedule && pickedSlots.length) {
          const stRes = await fetch('/api/state').then((r) => r.json());
          const curTpls = Object.assign({}, (stRes && stRes.db && stRes.db.scheduleTemplates) || {});
          pickedSlots.forEach((k) => {
            const arr = Array.isArray(curTpls[k]) ? curTpls[k].slice() : [];
            if (!arr.includes(nm)) arr.push(nm);
            curTpls[k] = arr;
          });
          const rSch = await fetch('/api/schedule-templates', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ templates: curTpls }),
          });
          const jSch = await rSch.json();
          if (!rSch.ok || !jSch.ok) throw new Error(jSch.error || '同步每週排班失敗');
          latestDb = jSch.db;
        }

        if (typeof ctxInfo.onDone === 'function') {
          await ctxInfo.onDone({ caseObj, db: latestDb, name: nm });
        }
        const msgParts = ['已寫入個案系統檔案'];
        if (draft.syncAttendance) msgParts.push(cli ? '已更新出席名單' : '已加入出席名單');
        if (draft.syncSchedule && pickedSlots.length) msgParts.push(`已加入 ${pickedSlots.length} 個每週預設排班時段`);
        draft.doneResult = {
          name: nm,
          summary: msgParts.join(' ・ '),
          canOpenCase: typeof window.openCaseInSystem === 'function',
          canOpenAtt: !!document.querySelector('.nav-tab[data-tab="attendance"]'),
        };
      } else if (typeof ctxInfo.onSaveCaseLocal === 'function') {
        await ctxInfo.onSaveCaseLocal(caseObj);
        draft.doneResult = { name: nm, summary: '已儲存至本機個案資料！', canOpenCase: false, canOpenAtt: false };
      }
    } catch (err) {
      alert('❌ 儲存過程發生錯誤：' + (err && err.message ? err.message : String(err)));
    } finally {
      draft.saving = false;
      renderCurrentStep();
    }
  }

  function renderCurrentStep() {
    const body = document.getElementById('cwz-body');
    if (!body) return;
    renderStepper();
    refreshLiveMeta();
    if (draft.step === 1) renderStep1(body);
    else if (draft.step === 2) renderStep2(body);
    else if (draft.step === 3) renderStep3(body);
    else if (draft.step === 4) renderStep4(body);
    else if (draft.step === 5) renderStep5(body);
    else renderStep6(body);
    updateFooterButtons();
    body.scrollTop = 0;
  }

  function goStep(stepNum) {
    if (stepNum < 1) stepNum = 1;
    if (stepNum > 6) stepNum = 6;
    if (stepNum > 1 && !draft.name.trim()) {
      alert('請先在步驟 1 輸入「個案姓名」再繼續！');
      return;
    }
    draft.step = stepNum;
    renderCurrentStep();
  }

  function closeWizard(force) {
    if (!force && !draft.doneResult && draft.name.trim()) {
      if (!confirm('尚未完成建立個案，確定要關閉精靈嗎？（目前輸入內容將不保留）')) return;
    }
    const el = document.getElementById('cwz-modal');
    if (el) el.classList.remove('open');
  }

  async function openWizard(options = {}) {
    ensureDom();
    draft = makeInitialDraft();
    ctxInfo = {
      owners: options.owners || [],
      clients: options.clients || [],
      cases: options.cases || [],
      scheduleTemplates: options.scheduleTemplates || {},
      isServer: options.isServer !== false,
      onDone: options.onDone || null,
      onSaveCaseLocal: options.onSaveCaseLocal || null,
    };
    document.getElementById('cwz-modal').classList.add('open');
    renderCurrentStep();

    if (ctxInfo.isServer) {
      try {
        const [stRes, csRes] = await Promise.all([
          fetch('/api/state').then((r) => r.json()).catch(() => null),
          fetch('/api/cases').then((r) => r.json()).catch(() => null),
        ]);
        if (stRes && stRes.ok && stRes.db) {
          ctxInfo.owners = stRes.db.owners || ctxInfo.owners;
          ctxInfo.clients = stRes.db.clients || ctxInfo.clients;
          ctxInfo.scheduleTemplates = stRes.db.scheduleTemplates || ctxInfo.scheduleTemplates;
        }
        if (csRes && csRes.ok && Array.isArray(csRes.cases)) {
          ctxInfo.cases = csRes.cases;
        }
        refreshLiveMeta();
        if (draft.step === 1) updateDupHint();
      } catch {}
    }
    setTimeout(() => {
      const inp = document.querySelector('#cwz-body [data-bind="name"]');
      if (inp) inp.focus();
    }, 60);
  }

  window.CaseWizard = { open: openWizard, close: closeWizard };
})();
