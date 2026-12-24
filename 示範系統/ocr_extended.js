(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const MODS = {
    intake_adl: {
      title: '📋 1. 基本資料＆收案基準 ＋ BI(ADL)/IADL 評估表 ＋ 特殊事件紀錄',
      desc: '上傳手寫初評表、巴氏量表、IADL 或特殊事件紀錄照片／PDF，自動建立或更新個案系統 JSON。',
      ledger: null,
    },
    contract_screen: {
      title: '📑 2. 服務契約／使用同意書 ＆ 社區復健計畫初篩表（支援多頁 PDF）',
      desc: '一次辨識所有個案基本資料、契約起訖與簽名狀態，同步寫入個案系統與 8766 社區復健計畫名冊。',
      ledger: null,
    },
    signin_sheet: {
      title: '✍️ 3. 紙本簽到表（附件 7／附件 8）掃描反推點名',
      desc: 'AI 自動檢查每個簽名格是否真的有手寫簽名，核對後一鍵寫入出席統計系統與復健計畫場次。',
      ledger: null,
    },
    hydration_dispatch: {
      title: '💧 4. 當日水分攝取表 ／ 照管中心派案單',
      desc: '自動判斷為飲水血壓表（拆分寫入各個案當日事件）或照管派案單（一鍵建立新案）。',
      ledger: null,
    },
    invoice_voucher: {
      title: '🧾 5. 紙本發票／收據掃描 → 自動填「北醫大零用金應付憑單」',
      desc: '一次可拍多張發票或上傳電子發票 PDF，自動拆算未稅額／稅額，並直接套版匯出官方應付憑單 Excel！',
      ledger: 'vouchers',
      ledgerTitle: '🧾 已掃描發票與零用金憑證帳冊',
      ledgerSub: '按右側「📥 匯出官方 Excel」將直接套入《北醫大健康股份有限公司應付憑單》正式格式（超過 9 筆自動分頁）',
    },
    ltc_credit: {
      title: '🎓 6. 長照繼續教育認證時數證書 → 自動累計 120 積分',
      desc: '上傳 PDF 證書或學習歷程截圖，自動辨識積分分類（專業／品質／倫理／法規／消防／感控／原民／多元）並計算 120 積分差額。',
      ledger: 'credits',
      ledgerTitle: '🎓 工作人員長照繼續教育 120 積分總覽與證書明細',
      ledgerSub: '自動統計每位同仁距離 120 積分換照還差幾點，支援一鍵匯出雙分頁統計 Excel',
    },
    asset_quote: {
      title: '📦 7. 廠商報價單／出貨單／財產標籤 → 場館財產清冊',
      desc: '上傳報價單 PDF 或器材照片，自動解析品名、型號、數量、單價、總金額並匯出場館財產清冊 Excel。',
      ledger: 'assets',
      ledgerTitle: '📦 自立賦能健康館財產與採購物品清冊',
      ledgerSub: '自動合計總採購金額，支援一鍵匯出財產清冊 Excel',
    },
    hr_slip: {
      title: '🕒 8. 員工加班單／請假單／出勤簽到表掃描統計',
      desc: '拍照或上傳員工加班單／請假單／出勤表，自動累計每月加班與各假別時數並匯出 Excel。',
      ledger: 'hrLogs',
      ledgerTitle: '🕒 員工出勤／加班／請假單統計明細',
      ledgerSub: '依工作人員自動統計累計加班時數與請假時數，支援匯出 Excel',
    },
  };

  const extState = {
    scanType: 'intake_adl',
    fileBase64: '',
    mimeType: '',
    fileName: '',
    parsed: null,
    adminDb: { vouchers: [], credits: [], assets: [], hrLogs: [] },
  };

  function toast(msg, kind = 'success') {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast ${kind}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 4200);
  }

  async function apiJson(url, method = 'GET', body = null) {
    const opts = { method, headers: {} };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const resp = await fetch(url, opts);
    const data = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }));
    if (!resp.ok || data.ok === false) throw new Error(data.error || `HTTP ${resp.status}`);
    return data;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }

  async function loadAdminState() {
    try {
      const res = await apiJson('/api/admin-scans/state');
      extState.adminDb = res.data || { vouchers: [], credits: [], assets: [], hrLogs: [] };
      renderLedger();
    } catch {}
  }

  function selectModule(stype) {
    extState.scanType = stype;
    extState.parsed = null;
    $$('#ext-mod-grid .ext-mod-card').forEach((b) => b.classList.toggle('active', b.dataset.stype === stype));
    const m = MODS[stype];
    $('#ext-cur-title').textContent = m.title;
    $('#ext-cur-desc').textContent = m.desc;
    $('#btn-ext-apply').disabled = true;
    $('#ext-editor-box').innerHTML = '<div class="empty-hint" style="padding:48px 16px;">請從左側上傳紙本照片或 PDF，並點擊「🤖 開始 AI 智慧辨識」。</div>';
    renderLedger();
  }

  async function handlePickedFile(file) {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const mime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
    extState.fileBase64 = dataUrl;
    extState.mimeType = mime;
    extState.fileName = file.name || 'scan_upload';
    extState.parsed = null;

    $('#ext-drop-placeholder').classList.add('hidden');
    const prev = $('#ext-file-preview');
    prev.classList.remove('hidden');
    const kb = Math.round(file.size / 1024);
    if (mime === 'application/pdf') {
      prev.innerHTML = `<div style="padding:26px 12px;"><div style="font-size:44px;">📑</div><div style="font-weight:700;margin-top:6px;">${esc(extState.fileName)}</div><div class="muted" style="font-size:12px;">PDF 文件（${kb} KB）— Gemini 將自動讀取全部頁面</div></div>`;
    } else {
      prev.innerHTML = `<img src="${dataUrl}" alt="預覽" /><div class="muted" style="font-size:12px;margin-top:6px;">${esc(extState.fileName)}（${kb} KB）</div>`;
    }
    $('#btn-ext-recognize').disabled = false;
    $('#btn-ext-apply').disabled = true;
    $('#ext-scan-meta').textContent = '已載入檔案，請按「開始 AI 智慧辨識」';
  }

  function renderEditor() {
    const box = $('#ext-editor-box');
    const d = extState.parsed;
    if (!d) {
      box.innerHTML = '<div class="empty-hint" style="padding:48px 16px;">尚無辨識結果。</div>';
      $('#btn-ext-apply').disabled = true;
      return;
    }
    $('#btn-ext-apply').disabled = false;
    const t = extState.scanType;

    if (t === 'intake_adl') {
      const ec0 = (d.ec && d.ec[0]) || { name: '', rel: '', tel: '', mobile: '' };
      const adlStr = Array.isArray(d.adlScores) ? d.adlScores.join(' ') : '';
      const iadlStr = Array.isArray(d.iadlScores) ? d.iadlScores.join(' ') : '';
      const adlSum = Array.isArray(d.adlScores) ? d.adlScores.reduce((a, b) => a + (Number(b) || 0), 0) : 0;
      const iadlSum = Array.isArray(d.iadlScores) ? d.iadlScores.reduce((a, b) => a + (Number(b) || 0), 0) : 0;
      const evs = Array.isArray(d.specialEvents) ? d.specialEvents : [];
      box.innerHTML = `
        <div class="ext-form-grid">
          <label>個案姓名 *<input id="ef-name" value="${esc(d.name || '')}" /></label>
          <label>組別<select id="ef-group"><option value="外部" ${d.group !== '行愛' ? 'selected' : ''}>外部</option><option value="行愛" ${d.group === '行愛' ? 'selected' : ''}>行愛</option></select></label>
          <label>性別<input id="ef-sex" value="${esc(d.sex || '')}" /></label>
          <label>出生日期<input id="ef-birth" value="${esc(d.birth || '')}" /></label>
          <label>身分證字號<input id="ef-idno" value="${esc(d.idNo || '')}" /></label>
          <label>CMS 等級<input id="ef-cms" value="${esc(d.cms || '')}" /></label>
          <label>手機<input id="ef-mobile" value="${esc(d.mobile || '')}" /></label>
          <label>市話<input id="ef-tel" value="${esc(d.tel || '')}" /></label>
          <label>緊急聯絡人<input id="ef-ec-name" value="${esc(ec0.name || '')}" /></label>
          <label>關係<input id="ef-ec-rel" value="${esc(ec0.rel || '')}" /></label>
          <label>緊急電話<input id="ef-ec-mob" value="${esc(ec0.mobile || ec0.tel || '')}" /></label>
          <label>身障／失智<input id="ef-dis" value="${esc([d.disability, d.dementia].filter(Boolean).join('／'))}" /></label>
        </div>
        <div class="ext-form-grid" style="margin-top:8px;">
          <label style="grid-column:1/-1;">居住地址<input id="ef-addr" value="${esc(d.addr || '')}" /></label>
          <label style="grid-column:1/-1;">生活背景／既往病史<textarea id="ef-bg" rows="2">${esc(d.background || '')}</textarea></label>
          <label>BI 巴氏量表 10 題（總分 ${adlSum}）<input id="ef-adl" value="${esc(adlStr)}" placeholder="以空白分隔10個數字如 10 10 5 ..." /></label>
          <label>IADL 8 題（總分 ${iadlSum}）<input id="ef-iadl" value="${esc(iadlStr)}" placeholder="以空白分隔8個數字" /></label>
          <label>評估日期<input id="ef-adldate" value="${esc(d.adlDate || '')}" /></label>
          <label>評估者<input id="ef-adlby" value="${esc(d.adlBy || '')}" /></label>
        </div>
        ${evs.length ? `<div style="margin-top:8px;font-size:12.5px;"><strong>📌 辨識到 ${evs.length} 筆特殊事件紀錄：</strong>${evs.map((e) => `<div style="padding:4px 8px;background:#fffbeb;border-radius:6px;margin-top:4px;">${esc(e.date || '')} ${esc(e.what || '')}${e.follow ? ' → ' + esc(e.follow) : ''}</div>`).join('')}</div>` : ''}`;
      return;
    }

    if (t === 'contract_screen') {
      const items = Array.isArray(d.items) ? d.items : [];
      box.innerHTML = `
        <div style="margin-bottom:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <label class="chk-inline"><input type="checkbox" id="ef-sync-rehab" checked /> 同步寫入「8766 社區復健計畫」名冊（初篩填寫中）</label>
          <span class="badge badge-ext">共辨識 ${items.length} 位個案</span>
        </div>
        <table class="ext-edit-tbl">
          <thead><tr><th>選</th><th>姓名</th><th>組別</th><th>性別</th><th>生日</th><th>身分證</th><th>電話</th><th>CMS</th><th>已簽名</th><th>備註／契約期</th></tr></thead>
          <tbody>${items.map((it, i) => `
            <tr>
              <td class="center"><input type="checkbox" class="ec-chk" data-i="${i}" checked /></td>
              <td><input class="ec-f" data-i="${i}" data-k="name" value="${esc(it.name || '')}" /></td>
              <td><input class="ec-f" data-i="${i}" data-k="group" value="${esc(it.group || '外部')}" style="width:52px;" /></td>
              <td><input class="ec-f" data-i="${i}" data-k="sex" value="${esc(it.sex || '')}" style="width:36px;" /></td>
              <td><input class="ec-f" data-i="${i}" data-k="birth" value="${esc(it.birth || '')}" style="width:94px;" /></td>
              <td><input class="ec-f" data-i="${i}" data-k="idNo" value="${esc(it.idNo || '')}" style="width:96px;" /></td>
              <td><input class="ec-f" data-i="${i}" data-k="mobile" value="${esc(it.mobile || it.tel || '')}" style="width:94px;" /></td>
              <td><input class="ec-f" data-i="${i}" data-k="cms" value="${esc(it.cms || '')}" style="width:36px;" /></td>
              <td class="center"><input type="checkbox" class="ec-sig" data-i="${i}" ${it.signedOk ? 'checked' : ''} /></td>
              <td><input class="ec-f" data-i="${i}" data-k="note" value="${esc([it.contractStart ? `${it.contractStart}~${it.contractEnd || ''}` : '', it.note || ''].filter(Boolean).join(' '))}" /></td>
            </tr>`).join('')}
          </tbody>
        </table>`;
      return;
    }

    if (t === 'signin_sheet') {
      const atts = Array.isArray(d.attendees) ? d.attendees : [];
      box.innerHTML = `
        <div class="ext-form-grid" style="margin-bottom:8px;">
          <label>日期<input id="ef-si-date" value="${esc(d.date || '')}" /></label>
          <label>時段<select id="ef-si-slot"><option value="0900-1200" ${d.slot !== '1330-1630' ? 'selected' : ''}>0900-1200</option><option value="1330-1630" ${d.slot === '1330-1630' ? 'selected' : ''}>1330-1630</option></select></label>
          <label>類型<select id="ef-si-track"><option value="innovative" ${d.track !== 'care_support' ? 'selected' : ''}>附件7 創新復能</option><option value="care_support" ${d.track === 'care_support' ? 'selected' : ''}>附件8 照顧支持</option></select></label>
          <label>課程主題<input id="ef-si-topic" value="${esc(d.topic || '')}" /></label>
        </div>
        <div style="display:flex;gap:14px;margin-bottom:8px;flex-wrap:wrap;">
          <label class="chk-inline"><input type="checkbox" id="ef-si-sync-att" checked /> 同步寫入「出席統計系統」（自動防同日重複）</label>
          <label class="chk-inline"><input type="checkbox" id="ef-si-sync-rehab" checked /> 同步更新「社區復健計畫」該場簽到名單</label>
        </div>
        <table class="ext-edit-tbl">
          <thead><tr><th>已簽名（出席）</th><th>姓名</th><th>個案編號</th><th>備註</th></tr></thead>
          <tbody>${atts.map((a, i) => `
            <tr>
              <td class="center"><input type="checkbox" class="si-chk" data-i="${i}" ${a.signed ? 'checked' : ''} /></td>
              <td><input class="si-f" data-i="${i}" data-k="name" value="${esc(a.name || '')}" /></td>
              <td><input class="si-f" data-i="${i}" data-k="rehabCode" value="${esc(a.rehabCode || '')}" /></td>
              <td><input class="si-f" data-i="${i}" data-k="note" value="${esc(a.note || '')}" /></td>
            </tr>`).join('')}
          </tbody>
        </table>`;
      return;
    }

    if (t === 'hydration_dispatch') {
      if (d.subType === 'dispatch') {
        box.innerHTML = `
          <div class="badge badge-ext" style="margin-bottom:8px;">📋 偵測為：照管中心派案單（寫入後自動建立／更新個案）</div>
          <div class="ext-form-grid">
            <label>個案姓名<input id="ef-dp-name" value="${esc(d.name || '')}" /></label>
            <label>性別<input id="ef-dp-sex" value="${esc(d.sex || '')}" /></label>
            <label>生日<input id="ef-dp-birth" value="${esc(d.birth || '')}" /></label>
            <label>身分證<input id="ef-dp-idno" value="${esc(d.idNo || '')}" /></label>
            <label>CMS<input id="ef-dp-cms" value="${esc(d.cms || '')}" /></label>
            <label>聯絡電話<input id="ef-dp-mob" value="${esc(d.mobile || d.tel || '')}" /></label>
            <label>主要照顧者<input id="ef-dp-cg" value="${esc(d.caregiverName || '')}" /></label>
            <label>照顧者電話<input id="ef-dp-cgp" value="${esc(d.caregiverPhone || '')}" /></label>
            <label style="grid-column:1/-1;">地址<input id="ef-dp-addr" value="${esc(d.addr || '')}" /></label>
            <label style="grid-column:1/-1;">派案服務項目與備註<textarea id="ef-dp-note" rows="2">${esc([d.serviceItems, d.note].filter(Boolean).join('；'))}</textarea></label>
          </div>`;
      } else {
        const rows = Array.isArray(d.rows) ? d.rows : [];
        box.innerHTML = `
          <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px;">
            <span class="badge badge-ext">💧 偵測為：當日水分攝取／量測紀錄表</span>
            <label style="font-size:12.5px;">日期：<input id="ef-hy-date" value="${esc(d.date || '')}" style="width:120px;padding:3px 6px;" /></label>
          </div>
          <table class="ext-edit-tbl">
            <thead><tr><th>姓名</th><th>總飲水(ml)</th><th>血壓</th><th>脈搏</th><th>體溫</th><th>備註</th></tr></thead>
            <tbody>${rows.map((r, i) => `
              <tr>
                <td><input class="hy-f" data-i="${i}" data-k="name" value="${esc(r.name || '')}" /></td>
                <td><input class="hy-f" data-i="${i}" data-k="totalWaterMl" type="number" value="${esc(r.totalWaterMl || '')}" style="width:72px;" /></td>
                <td><input class="hy-f" data-i="${i}" data-k="bp" value="${esc(r.bp || '')}" style="width:76px;" /></td>
                <td><input class="hy-f" data-i="${i}" data-k="pulse" value="${esc(r.pulse || '')}" style="width:52px;" /></td>
                <td><input class="hy-f" data-i="${i}" data-k="temp" value="${esc(r.temp || '')}" style="width:52px;" /></td>
                <td><input class="hy-f" data-i="${i}" data-k="note" value="${esc(r.note || '')}" /></td>
              </tr>`).join('')}
            </tbody>
          </table>`;
      }
      return;
    }

    // Multi-row tabular editors for Modules 5-8
    const items = Array.isArray(d.items) ? d.items : [];
    const schemas = {
      invoice_voucher: [
        { k: 'date', l: '日期', w: '94px' }, { k: 'invoiceNo', l: '發票號碼', w: '96px' },
        { k: 'vendor', l: '廠商', w: '96px' }, { k: 'accountTitle', l: '會計科目', w: '82px' },
        { k: 'description', l: '品名內容' }, { k: 'docType', l: '憑證別', w: '72px' },
        { k: 'untaxed', l: '未稅額', w: '66px', num: 1 }, { k: 'tax', l: '稅額', w: '54px', num: 1 },
        { k: 'total', l: '總額', w: '68px', num: 1 },
      ],
      ltc_credit: [
        { k: 'staffName', l: '人員', w: '72px' }, { k: 'date', l: '日期', w: '94px' },
        { k: 'courseName', l: '課程名稱' }, { k: 'category', l: '積分分類', w: '88px' },
        { k: 'points', l: '積分點數', w: '64px', num: 1 }, { k: 'certNo', l: '認證字號', w: '105px' },
        { k: 'organizer', l: '主辦單位', w: '95px' },
      ],
      asset_quote: [
        { k: 'date', l: '日期', w: '92px' }, { k: 'name', l: '品項名稱' },
        { k: 'spec', l: '規格型號', w: '95px' }, { k: 'category', l: '分類', w: '78px' },
        { k: 'qty', l: '數量', w: '48px', num: 1 }, { k: 'unitPrice', l: '單價', w: '68px', num: 1 },
        { k: 'totalPrice', l: '總價', w: '72px', num: 1 }, { k: 'vendor', l: '廠商', w: '85px' },
        { k: 'location', l: '位置', w: '72px' },
      ],
      hr_slip: [
        { k: 'staffName', l: '員工姓名', w: '76px' }, { k: 'type', l: '單據別', w: '76px' },
        { k: 'date', l: '日期', w: '94px' }, { k: 'startTime', l: '起時', w: '60px' },
        { k: 'endTime', l: '迄時', w: '60px' }, { k: 'hours', l: '時數', w: '52px', num: 1 },
        { k: 'leaveCategory', l: '假別／項目', w: '80px' }, { k: 'reason', l: '事由說明' },
      ],
    };
    const cols = schemas[t] || [];
    box.innerHTML = `
      <div style="margin-bottom:6px;font-size:12.5px;color:#0f5c5c;font-weight:700;">共辨識出 ${items.length} 筆明細（可直接於表格內修改數值）</div>
      <table class="ext-edit-tbl">
        <thead><tr><th>選</th>${cols.map((c) => `<th>${c.l}</th>`).join('')}</tr></thead>
        <tbody>${items.map((it, i) => `
          <tr>
            <td class="center"><input type="checkbox" class="adm-chk" data-i="${i}" checked /></td>
            ${cols.map((c) => `<td><input class="adm-f" data-i="${i}" data-k="${c.k}" ${c.num ? 'type="number" step="any"' : ''} value="${esc(it[c.k] ?? '')}" ${c.w ? `style="width:${c.w};"` : ''} /></td>`).join('')}
          </tr>`).join('')}
        </tbody>
      </table>`;
  }

  function collectApplyPayload() {
    const t = extState.scanType;
    const d = extState.parsed || {};
    if (t === 'intake_adl') {
      const parseNums = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).map((x) => Number(x)).filter((n) => !isNaN(n));
      return {
        data: {
          name: $('#ef-name').value.trim(),
          group: $('#ef-group').value,
          sex: $('#ef-sex').value.trim(),
          birth: $('#ef-birth').value.trim(),
          idNo: $('#ef-idno').value.trim(),
          cms: $('#ef-cms').value.trim(),
          mobile: $('#ef-mobile').value.trim(),
          tel: $('#ef-tel').value.trim(),
          addr: $('#ef-addr').value.trim(),
          disability: $('#ef-dis').value.trim(),
          background: $('#ef-bg').value.trim(),
          ec: [{ name: $('#ef-ec-name').value.trim(), rel: $('#ef-ec-rel').value.trim(), tel: '', mobile: $('#ef-ec-mob').value.trim() }],
          adlDate: $('#ef-adldate').value.trim(),
          adlBy: $('#ef-adlby').value.trim(),
          adlScores: parseNums($('#ef-adl').value),
          iadlScores: parseNums($('#ef-iadl').value),
          specialEvents: d.specialEvents || [],
        },
      };
    }
    if (t === 'contract_screen') {
      const items = (d.items || []).map((x) => ({ ...x }));
      $$('#ext-editor-box .ec-f').forEach((inp) => { items[Number(inp.dataset.i)][inp.dataset.k] = inp.value.trim(); });
      $$('#ext-editor-box .ec-sig').forEach((chk) => { items[Number(chk.dataset.i)].signedOk = chk.checked; });
      const chosen = items.filter((_, i) => $(`#ext-editor-box .ec-chk[data-i="${i}"]`)?.checked);
      return { syncToRehab: $('#ef-sync-rehab')?.checked !== false, data: { items: chosen } };
    }
    if (t === 'signin_sheet') {
      const atts = (d.attendees || []).map((x) => ({ ...x }));
      $$('#ext-editor-box .si-f').forEach((inp) => { atts[Number(inp.dataset.i)][inp.dataset.k] = inp.value.trim(); });
      $$('#ext-editor-box .si-chk').forEach((chk) => { atts[Number(chk.dataset.i)].signed = chk.checked; });
      return {
        syncToAttendance: $('#ef-si-sync-att')?.checked !== false,
        syncToRehab: $('#ef-si-sync-rehab')?.checked !== false,
        data: {
          date: $('#ef-si-date').value.trim(),
          slot: $('#ef-si-slot').value,
          track: $('#ef-si-track').value,
          topic: $('#ef-si-topic').value.trim(),
          therapist: d.therapist || '',
          attendees: atts,
        },
      };
    }
    if (t === 'hydration_dispatch') {
      if (d.subType === 'dispatch') {
        return {
          data: {
            subType: 'dispatch',
            name: $('#ef-dp-name').value.trim(),
            sex: $('#ef-dp-sex').value.trim(),
            birth: $('#ef-dp-birth').value.trim(),
            idNo: $('#ef-dp-idno').value.trim(),
            cms: $('#ef-dp-cms').value.trim(),
            mobile: $('#ef-dp-mob').value.trim(),
            addr: $('#ef-dp-addr').value.trim(),
            caregiverName: $('#ef-dp-cg').value.trim(),
            caregiverPhone: $('#ef-dp-cgp').value.trim(),
            caregiverRel: d.caregiverRel || '',
            serviceItems: '',
            note: $('#ef-dp-note').value.trim(),
          },
        };
      }
      const rows = (d.rows || []).map((x) => ({ ...x }));
      $$('#ext-editor-box .hy-f').forEach((inp) => { rows[Number(inp.dataset.i)][inp.dataset.k] = inp.value.trim(); });
      return { data: { subType: 'hydration', date: $('#ef-hy-date').value.trim(), rows } };
    }

    // Modules 5-8
    const items = (d.items || []).map((x) => ({ ...x }));
    $$('#ext-editor-box .adm-f').forEach((inp) => {
      const val = inp.type === 'number' ? Number(inp.value || 0) : inp.value.trim();
      items[Number(inp.dataset.i)][inp.dataset.k] = val;
    });
    const chosen = items.filter((_, i) => $(`#ext-editor-box .adm-chk[data-i="${i}"]`)?.checked);
    return { data: { items: chosen } };
  }

  function renderLedger() {
    const m = MODS[extState.scanType];
    const card = $('#ext-ledger-card');
    if (!m || !m.ledger) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    $('#ext-ledger-title').textContent = m.ledgerTitle;
    $('#ext-ledger-sub').textContent = m.ledgerSub;
    const bucket = m.ledger;
    const q = ($('#ext-ledger-search')?.value || '').trim().toLowerCase();
    const rawRows = (extState.adminDb[bucket] || []).slice().reverse();
    const rows = q ? rawRows.filter((r) => JSON.stringify(r).toLowerCase().includes(q)) : rawRows;

    const kpi = $('#ext-ledger-kpi');
    const thead = $('#ext-ledger-thead');
    const tbody = $('#ext-ledger-tbody');

    if (bucket === 'vouchers') {
      const sumTot = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);
      const sumTax = rows.reduce((s, r) => s + (Number(r.tax) || 0), 0);
      kpi.innerHTML = `<div class="ext-kpi-pill">累計憑證<strong>${rows.length} 筆</strong></div><div class="ext-kpi-pill">累計請款總額<strong>$${sumTot.toLocaleString()}</strong></div><div class="ext-kpi-pill">累計稅額<strong>$${sumTax.toLocaleString()}</strong></div>`;
      thead.innerHTML = '<tr><th>日期</th><th>發票號碼</th><th>廠商</th><th>會計科目</th><th>品名內容</th><th>憑證別</th><th class="num">未稅額</th><th class="num">稅額</th><th class="num">總額</th><th>操作</th></tr>';
      tbody.innerHTML = rows.length ? rows.map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(r.invoiceNo)}</td><td>${esc(r.vendor)}</td><td>${esc(r.accountTitle)}</td><td>${esc(r.description)}</td><td>${esc(r.docType)}</td><td class="num">$${Number(r.untaxed || 0).toLocaleString()}</td><td class="num">$${Number(r.tax || 0).toLocaleString()}</td><td class="num"><strong>$${Number(r.total || 0).toLocaleString()}</strong></td><td><button type="button" class="btn btn-ghost btn-xs" data-del-adm="vouchers|${esc(r.id)}">🗑️</button></td></tr>`).join('') : '<tr><td colspan="10" class="center muted">尚無發票憑證紀錄，請由上方掃描加入。</td></tr>';
    } else if (bucket === 'credits') {
      const byStaff = {};
      (extState.adminDb.credits || []).forEach((r) => {
        const s = r.staffName || '未指定';
        byStaff[s] = (byStaff[s] || 0) + (Number(r.points) || 0);
      });
      const pills = Object.keys(byStaff).sort().map((s) => {
        const pt = Math.round(byStaff[s] * 10) / 10;
        const rem = Math.max(0, Math.round((120 - pt) * 10) / 10);
        return `<div class="ext-kpi-pill">👤 ${esc(s)}：<strong>${pt} / 120 點</strong>（尚差 ${rem}）</div>`;
      }).join('');
      kpi.innerHTML = pills || '<div class="ext-kpi-pill">尚無人員積分資料（目標 120 積分）</div>';
      thead.innerHTML = '<tr><th>工作人員</th><th>日期</th><th>課程名稱</th><th>積分分類</th><th class="num">點數</th><th>認證字號</th><th>主辦單位</th><th>操作</th></tr>';
      tbody.innerHTML = rows.length ? rows.map((r) => `<tr><td><strong>${esc(r.staffName)}</strong></td><td>${esc(r.date)}</td><td>${esc(r.courseName)}</td><td><span class="badge badge-ext">${esc(r.category)}</span></td><td class="num"><strong>${r.points}</strong></td><td>${esc(r.certNo)}</td><td>${esc(r.organizer)}</td><td><button type="button" class="btn btn-ghost btn-xs" data-del-adm="credits|${esc(r.id)}">🗑️</button></td></tr>`).join('') : '<tr><td colspan="8" class="center muted">尚無長照證書紀錄。</td></tr>';
    } else if (bucket === 'assets') {
      const sumAmt = rows.reduce((s, r) => s + (Number(r.totalPrice) || 0), 0);
      kpi.innerHTML = `<div class="ext-kpi-pill">累計品項<strong>${rows.length} 項</strong></div><div class="ext-kpi-pill">財產總金額<strong>$${sumAmt.toLocaleString()}</strong></div>`;
      thead.innerHTML = '<tr><th>日期</th><th>品項名稱</th><th>規格型號</th><th>分類</th><th class="num">數量</th><th class="num">單價</th><th class="num">總金額</th><th>廠商</th><th>位置</th><th>操作</th></tr>';
      tbody.innerHTML = rows.length ? rows.map((r) => `<tr><td>${esc(r.date)}</td><td><strong>${esc(r.name)}</strong></td><td>${esc(r.spec)}</td><td>${esc(r.category)}</td><td class="num">${r.qty}</td><td class="num">$${Number(r.unitPrice || 0).toLocaleString()}</td><td class="num"><strong>$${Number(r.totalPrice || 0).toLocaleString()}</strong></td><td>${esc(r.vendor)}</td><td>${esc(r.location)}</td><td><button type="button" class="btn btn-ghost btn-xs" data-del-adm="assets|${esc(r.id)}">🗑️</button></td></tr>`).join('') : '<tr><td colspan="10" class="center muted">尚無財產清冊掃描紀錄。</td></tr>';
    } else if (bucket === 'hrLogs') {
      const byStaff = {};
      (extState.adminDb.hrLogs || []).forEach((r) => {
        const s = r.staffName || '未指定';
        if (!byStaff[s]) byStaff[s] = { ot: 0, lv: 0 };
        if (String(r.type).includes('加班')) byStaff[s].ot += Number(r.hours) || 0;
        else if (String(r.type).includes('請假')) byStaff[s].lv += Number(r.hours) || 0;
      });
      kpi.innerHTML = Object.keys(byStaff).sort().map((s) => `<div class="ext-kpi-pill">👤 ${esc(s)}：加班 <strong>${byStaff[s].ot}h</strong> ／ 請假 <strong>${byStaff[s].lv}h</strong></div>`).join('') || '<div class="ext-kpi-pill">尚無出勤／加班／請假單紀錄</div>';
      thead.innerHTML = '<tr><th>員工姓名</th><th>單據別</th><th>日期</th><th>時間</th><th class="num">時數</th><th>假別／項目</th><th>事由</th><th>操作</th></tr>';
      tbody.innerHTML = rows.length ? rows.map((r) => `<tr><td><strong>${esc(r.staffName)}</strong></td><td><span class="badge ${String(r.type).includes('加班') ? 'badge-res' : 'badge-ext'}">${esc(r.type)}</span></td><td>${esc(r.date)}</td><td>${esc([r.startTime, r.endTime].filter(Boolean).join('~'))}</td><td class="num"><strong>${r.hours}h</strong></td><td>${esc(r.leaveCategory)}</td><td>${esc(r.reason)}</td><td><button type="button" class="btn btn-ghost btn-xs" data-del-adm="hrLogs|${esc(r.id)}">🗑️</button></td></tr>`).join('') : '<tr><td colspan="8" class="center muted">尚無出勤／加班／請假紀錄。</td></tr>';
    }
  }

  function bindExtendedEvents() {
    // Sub-mode switcher inside tab-ocr
    $('#ocr-hub-pills')?.addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      const mode = p.dataset.ohub;
      $$('#ocr-hub-pills .pill').forEach((x) => x.classList.toggle('active', x === p));
      $('#ocr-hub-extended').classList.toggle('hidden', mode !== 'extended');
      $('#ocr-hub-folders').classList.toggle('hidden', mode !== 'folders');
      if (mode === 'extended') loadAdminState();
    });

    // 8 module cards
    $('#ext-mod-grid')?.addEventListener('click', (e) => {
      const c = e.target.closest('.ext-mod-card');
      if (!c) return;
      selectModule(c.dataset.stype);
    });

    // File input, drag-drop, Ctrl+V paste
    $('#ext-file-input')?.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) handlePickedFile(e.target.files[0]);
    });
    const dz = $('#ext-dropzone');
    if (dz) {
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
      dz.addEventListener('drop', (e) => {
        const f = e.dataTransfer?.files?.[0];
        if (f) handlePickedFile(f);
      });
    }
    window.addEventListener('paste', (e) => {
      if (!$('#tab-ocr')?.classList.contains('active') || $('#ocr-hub-extended')?.classList.contains('hidden')) return;
      const items = e.clipboardData?.items || [];
      for (const it of items) {
        if (it.type && it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) { handlePickedFile(f); toast('📋 已從剪貼簿貼上圖片！'); break; }
        }
      }
    });

    $('#btn-ext-clear')?.addEventListener('click', () => {
      extState.fileBase64 = ''; extState.mimeType = ''; extState.fileName = ''; extState.parsed = null;
      $('#ext-file-input').value = '';
      $('#ext-drop-placeholder').classList.remove('hidden');
      $('#ext-file-preview').classList.add('hidden');
      $('#ext-file-preview').innerHTML = '';
      $('#btn-ext-recognize').disabled = true;
      $('#btn-ext-apply').disabled = true;
      $('#ext-scan-meta').textContent = '';
      $('#ext-editor-box').innerHTML = '<div class="empty-hint" style="padding:48px 16px;">請從左側上傳紙本照片或 PDF，並點擊「🤖 開始 AI 智慧辨識」。</div>';
    });

    // Recognize with Gemini Vision (Images + Multi-Page PDF)
    $('#btn-ext-recognize')?.addEventListener('click', async () => {
      if (!extState.fileBase64) return;
      const btn = $('#btn-ext-recognize');
      btn.disabled = true;
      $('#ext-scan-meta').textContent = '🤖 Gemini AI 正在辨識中（多頁 PDF 約需 5～15 秒）...';
      try {
        const res = await apiJson('/api/admin-scans/recognize', 'POST', {
          scanType: extState.scanType,
          fileBase64: extState.fileBase64,
          mimeType: extState.mimeType,
          fileName: extState.fileName,
        });
        extState.parsed = res.parsed;
        $('#ext-scan-meta').textContent = `✅ 辨識完成（模型：${res.model}）`;
        renderEditor();
        toast(`✅ AI (${res.model}) 辨識完成！請核對右側資料後按「確認寫入系統」。`);
      } catch (err) {
        $('#ext-scan-meta').textContent = `❌ ${err.message}`;
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    // Apply / Commit to live system
    $('#btn-ext-apply')?.addEventListener('click', async () => {
      if (!extState.parsed) return;
      const btn = $('#btn-ext-apply');
      btn.disabled = true;
      try {
        const extra = collectApplyPayload();
        const res = await apiJson('/api/admin-scans/apply', 'POST', {
          scanType: extState.scanType,
          ...extra,
        });
        if (res.data) extState.adminDb = res.data;
        renderLedger();
        toast(`✅ ${res.summary || '已成功寫入系統！'}`);
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    $('#ext-ledger-search')?.addEventListener('input', renderLedger);
    $('#ext-ledger-tbody')?.addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-adm]');
      if (!del) return;
      const [bucket, id] = del.dataset.delAdm.split('|');
      if (!confirm('確定要刪除這筆紀錄嗎？')) return;
      try {
        const res = await apiJson(`/api/admin-scans/${bucket}/${encodeURIComponent(id)}`, 'DELETE');
        extState.adminDb = res.data;
        renderLedger();
        toast('已刪除紀錄');
      } catch (err) { toast(err.message, 'error'); }
    });

    $('#btn-ext-export')?.addEventListener('click', async () => {
      const m = MODS[extState.scanType];
      if (!m || !m.ledger) return;
      const kindMap = { vouchers: 'vouchers', credits: 'credits', assets: 'assets', hrLogs: 'hr' };
      try {
        const res = await apiJson('/api/admin-scans/export', 'POST', { kind: kindMap[m.ledger], openFolder: true });
        toast(`📥 已匯出官方 Excel：${res.fileName}`);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindExtendedEvents();
    loadAdminState();
  });
})();
