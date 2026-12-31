(() => {
  'use strict';

  const FORM_LABELS = { fit: '體能測試表', mc: '器材設定表', visits: '賦能活動實施紀錄表' };
  const WALK_OPTS = ['', '獨立', '單拐', '四腳拐', '附輪助行器', '無附輪助行器', '助步車', '其它(備註)'];
  const MACH_DEFS = [
    { k: 'chest', t: '胸部推舉機', f: [['arm','機械臂角度'],['foot','腳踏台','yn'],['hl','高度(左)'],['hr','高度(右)'],['note','備註']] },
    { k: 'legpress', t: '水平腿部推蹬機', f: [['back','背角度'],['fl','腳位置(左)'],['fr','腳位置(右)'],['seat','椅面前後'],['neck','頸枕','yn'],['note','備註']] },
    { k: 'row', t: '坐姿划船機', f: [['arm','機械臂角度'],['foot','腳踏台','yn'],['note','備註']] },
    { k: 'legext', t: '腿部伸展機', f: [['arm','機械臂角度'],['pad','小腿護墊'],['back','背靠位置'],['note','備註']] },
    { k: 'torso', t: '身體彎曲機', f: [['arm','機械臂角度'],['back','背靠位置'],['foot','腳踏台','yn'],['chest','胸護墊刻度'],['dir','方向','dir'],['seat','椅面高度'],['note','備註']] },
    { k: 'hip', t: '臀部外展內收機', f: [['back','背角度'],['pad','外側護墊','yn'],['mat','止滑墊','yn'],['note','備註']] },
  ];
  const REC_MACH = [
    ['chest', '胸部推舉'], ['legpress', '水平推蹬'], ['row', '坐姿划船'],
    ['legext', '腿部E伸'], ['torso', '身體F曲'], ['hip', '臀部開合'],
  ];

  const ocr = {
    hasKey: false,
    model: 'gemini-3.5-flash-lite',
    cases: [],
    files: [],
    knownKeys: new Set(),
    initedScan: false,
    statusFilter: 'pending',
    selectedKey: '',
    draft: null,        // editable deep copy of parsedData
    rotDeg: 0,
    zoomed: false,
    busyKeys: new Set(),
    pollTimer: null,
  };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

  function calcPwDist(t, s) {
    const mt = parseFloat(String(t ?? '').replace(/分/, '').trim());
    const sp = parseFloat(String(s ?? '').replace(/km\/h/i, '').trim());
    if (!isFinite(mt) || !isFinite(sp) || mt <= 0 || sp <= 0) return '';
    return String(Math.floor(sp * 1000 / 60 * mt + 1e-9));
  }

  function toast(msg, type = 'success', ms = 4000) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast ${type}`;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function setOverlay(show, text = 'AI 辨識中，請稍候...') {
    const o = $('#loading-overlay');
    if (!o) return;
    $('#loading-text').textContent = text;
    o.classList.toggle('hidden', !show);
  }

  async function api(url, method = 'GET', body = null) {
    const opts = { method, headers: {} };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json; charset=utf-8';
      opts.body = JSON.stringify(body);
    }
    const r = await fetch(url, opts);
    const d = await r.json();
    if (!r.ok || d.ok === false) throw new Error(d.error || `請求失敗 (${r.status})`);
    return d;
  }

  // ==================== AUTO-RENAME STATUS & CONTROLS ====================
  async function loadAutoRenameStatus() {
    try {
      const res = await api('/api/auto-rename/status');
      const badge = $('#auto-rename-badge');
      const chk = $('#chk-auto-rename-enabled');
      const cnt = $('#auto-rename-log-cnt');
      const box = $('#auto-rename-log-box');
      if (chk) chk.checked = !!res.enabled;
      if (badge) {
        badge.className = res.enabled ? 'badge badge-sent' : 'badge badge-warn';
        badge.textContent = res.enabled ? '🏷️ 自動改名監控中' : '⏸️ 自動改名已暫停';
      }
      const logs = Array.isArray(res.logs) ? res.logs : [];
      if (cnt) cnt.textContent = String(logs.length);
      if (box) {
        if (!logs.length) {
          box.innerHTML = '<div class="empty-hint" style="padding:8px;">尚無自動改名紀錄</div>';
        } else {
          box.innerHTML = logs.map((l) => {
            const stIcon = l.status === 'ok' ? '✅' : (l.status === 'skipped' ? '⚠️' : '❌');
            const msg = l.to ? `${esc(l.from)} → <strong>${esc(l.to)}</strong>` : `${esc(l.from)}（${esc(l.detail || l.status)}）`;
            return `<div style="padding:2px 0; border-bottom:1px dashed #f1f5f9;">${stIcon} <span style="color:#64748b;">${esc(l.at)}</span> [${esc(l.kind)}] ${msg}</div>`;
          }).join('');
        }
      }
    } catch {}
  }

  // ==================== CONFIG & SCAN ====================
  async function loadConfig() {
    try {
      const res = await api('/api/ocr/config');
      ocr.hasKey = !!res.hasKey;
      const sel = $('#ocr-model-sel');
      const rawM = res.model && res.model !== 'gemini-2.5-flash' ? res.model : 'ollama:qwen2.5vl:7b';
      const hasOpt = sel ? Array.from(sel.options).some((o) => o.value === rawM) : false;
      ocr.model = hasOpt ? rawM : 'ollama:qwen2.5vl:7b';
      if (sel) sel.value = ocr.model;
      updateKeyBadge(res.hasKey, res.maskedKey, ocr.model);
    } catch {}
  }

  function updateKeyBadge(hasKey, masked, modelStr = '') {
    const isOl = String(modelStr || ocr.model || '').startsWith('ollama:');
    window.__ocrHasKey = isOl || !!hasKey;
    const b = $('#ocr-key-status');
    if (isOl) {
      b.className = 'badge badge-sent';
      b.textContent = '🔒 本機離線 AI（Ollama 無限張數・零個資外洩）';
    } else if (hasKey) {
      b.className = 'badge badge-sent';
      b.textContent = `🟢 雲端 Gemini 金鑰就緒（${masked || 'OK'}）`;
    } else {
      b.className = 'badge badge-warn';
      b.textContent = '⚠️ 尚未設定 Gemini API Key';
    }
    const alertEl = $('#ocr-nokey-alert');
    if (alertEl) alertEl.classList.toggle('hidden', isOl || !!hasKey);
  }

  async function scanFolders(autoRecognizeNew = false) {
    try {
      const res = await api('/api/ocr/scan');
      ocr.hasKey = !!res.hasKey;
      ocr.cases = res.cases || [];
      const prevKeys = new Set(ocr.knownKeys);
      const newIncoming = [];

      ocr.files = res.files || [];
      ocr.files.forEach((f) => {
        if (ocr.initedScan && !prevKeys.has(f.key) && f.status === 'new') {
          newIncoming.push(f);
        }
        ocr.knownKeys.add(f.key);
      });
      ocr.initedScan = true;

      updateNavBadge();
      renderFileList();
      if (ocr.selectedKey) {
        const cur = ocr.files.find((x) => x.key === ocr.selectedKey);
        if (!cur) { ocr.selectedKey = ''; ocr.draft = null; renderDetail(); }
      }

      // Auto-recognize brand-new dropped photos if key is configured!
      if (autoRecognizeNew && newIncoming.length > 0) {
        toast(`🆕 偵測到 ${newIncoming.length} 張新紙本照片！${ocr.hasKey ? '正在自動 AI 辨識...' : '請先設定 Gemini 金鑰以辨識'}`, 'success', 5000);
        if (ocr.hasKey) {
          for (const nf of newIncoming) {
            await runRecognize(nf.key, true);
          }
          if (!ocr.selectedKey || !ocr.files.some((f) => f.key === ocr.selectedKey && f.status === 'recognized')) {
            selectFile(newIncoming[0].key);
          }
        }
      }
    } catch {}
  }

  function updateNavBadge() {
    const cnt = ocr.files.filter((f) => f.status === 'recognized').length;
    const newCnt = ocr.files.filter((f) => f.status === 'new').length;
    const badge = $('#ocr-nav-badge');
    if (!badge) return;
    if (cnt > 0) {
      badge.textContent = cnt;
      badge.classList.remove('hidden');
      badge.title = `${cnt} 張已辨識待核對寫入`;
    } else if (newCnt > 0 && newCnt <= 20) {
      badge.textContent = newCnt;
      badge.classList.remove('hidden');
      badge.title = `${newCnt} 張新照片待辨識`;
    } else {
      badge.classList.add('hidden');
    }
  }

  function getFilteredFiles() {
    const q = ($('#ocr-search').value || '').trim().toLowerCase();
    const tf = $('#ocr-type-filter').value;
    return ocr.files.filter((f) => {
      if (ocr.statusFilter === 'pending' && (f.status === 'applied' || f.status === 'ignored')) return false;
      if (ocr.statusFilter === 'recognized' && f.status !== 'recognized') return false;
      if (ocr.statusFilter === 'applied' && f.status !== 'applied') return false;
      if (tf && f.formType !== tf) return false;
      if (q && !`${f.name} ${f.guessedName || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function statusBadgeHtml(st) {
    if (st === 'recognized') return '<span class="badge badge-wait">📝 待核對</span>';
    if (st === 'applied') return '<span class="badge badge-sent">✅ 已入檔</span>';
    if (st === 'ignored') return '<span class="badge badge-note">略過</span>';
    return '<span class="badge badge-ext">🆕 新照片</span>';
  }

  function renderFileList() {
    const list = getFilteredFiles();
    $('#ocr-queue-title').textContent = `照片清單 (${list.length})`;
    const wrap = $('#ocr-file-list');
    if (!list.length) {
      wrap.innerHTML = '<div class="empty-hint" style="padding:36px 10px;">目前沒有符合條件的照片</div>';
      return;
    }
    wrap.innerHTML = list.map((f) => {
      const act = f.key === ocr.selectedKey ? 'active' : '';
      const busy = ocr.busyKeys.has(f.key) ? '⏳ 辨識中...' : '';
      return `
        <div class="ocr-file-item ${act}" data-ocr-key="${esc(f.key)}">
          <div class="ocr-fi-top">
            <span class="ocr-fi-name" title="${esc(f.name)}">${esc(f.guessedName || f.name)}</span>
            ${busy ? `<span class="badge badge-wait">${busy}</span>` : statusBadgeHtml(f.status)}
          </div>
          <div class="ocr-fi-sub">
            <span>${esc(FORM_LABELS[f.formType] || f.formType)}</span>
            <span>${esc(f.mtime.slice(5))}</span>
          </div>
        </div>`;
    }).join('');
  }

  // ==================== DETAIL & STRUCTURED EDITORS ====================
  function selectFile(key) {
    ocr.selectedKey = key;
    ocr.rotDeg = 0;
    ocr.zoomed = false;
    const f = ocr.files.find((x) => x.key === key);
    ocr.draft = (f && f.parsedData) ? JSON.parse(JSON.stringify(f.parsedData)) : null;
    renderFileList();
    renderDetail();
  }

  function renderDetail() {
    const f = ocr.files.find((x) => x.key === ocr.selectedKey);
    if (!f) {
      $('#ocr-empty-detail').classList.remove('hidden');
      $('#ocr-detail-body').classList.add('hidden');
      return;
    }
    $('#ocr-empty-detail').classList.add('hidden');
    $('#ocr-detail-body').classList.remove('hidden');

    $('#ocr-cur-filename').textContent = f.name;
    $('#ocr-cur-type-badge').textContent = FORM_LABELS[f.formType] || f.formType;
    $('#ocr-cur-status-badge').outerHTML = `<span id="ocr-cur-status-badge">${statusBadgeHtml(f.status)}</span>`;
    $('#btn-ocr-toggle-ignore').textContent = f.status === 'ignored' ? '恢復待處理' : '略過此圖';

    // Photo viewer
    const img = $('#ocr-preview-img');
    img.src = f.previewDataUrl ? f.previewDataUrl : `/api/ocr/image?key=${encodeURIComponent(f.key)}&t=${f.size}`;
    img.style.transform = `rotate(${ocr.rotDeg}deg)`;
    $('#ocr-photo-pane').classList.toggle('zoomed', ocr.zoomed);
    $('#btn-img-zoom').textContent = ocr.zoomed ? '🔍 還原' : '🔍 放大';

    // Target case dropdown
    const sel = $('#ocr-target-case');
    const targetName = (ocr.draft && ocr.draft.name) ? ocr.draft.name : (f.guessedName || '');
    sel.innerHTML = '<option value="">— 請選擇要寫入的個案 —</option>' +
      ocr.cases.map((c) => `<option value="${esc(c.file)}">${esc(c.name)}（${esc(c.group)}）</option>`).join('');

    const matched = ocr.cases.find((c) => c.name === targetName) || ocr.cases.find((c) => targetName && (c.name.includes(targetName) || targetName.includes(c.name)));
    if (matched) {
      sel.value = matched.file;
      $('#ocr-match-hint').textContent = `✅ 已自動配對「${matched.name}」`;
    } else {
      $('#ocr-match-hint').textContent = targetName ? `⚠️ 辨識姓名「${targetName}」，請手動選擇目標個案` : '請選擇目標個案';
    }

    renderFormEditor(f.formType);
  }

  function renderFormEditor(formType) {
    const wrap = $('#ocr-form-editor');
    const applyBtn = $('#btn-ocr-apply');
    if (!ocr.draft) {
      applyBtn.disabled = true;
      wrap.innerHTML = '<div class="empty-hint" style="padding:50px 12px;">尚未辨識此照片。請點上方 <strong>「🤖 AI 辨識此表單」</strong> 開始自動辨識手寫內容。</div>';
      return;
    }
    applyBtn.disabled = false;

    if (formType === 'fit') renderFitEditor(wrap);
    else if (formType === 'mc') renderMcEditor(wrap);
    else renderVisitsEditor(wrap);
  }

  function optHtml(opts, val) {
    return opts.map((o) => `<option value="${esc(o)}" ${String(val ?? '') === o ? 'selected' : ''}>${o || '—'}</option>`).join('');
  }

  function tugDirSvg(dir) {
    const arc = dir === '右→左'
      ? '<path d="M22,15 C22,5 18,2 14,2 C10,2 6.5,5 6,13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><polyline points="3.5,10.5 6,14 9,11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<path d="M6,15 C6,5 10,2 14,2 C18,2 21.5,5 22,13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><polyline points="19,11 22,14 24.5,10.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    return `<svg class="tug-dir-svg" viewBox="0 0 28 20" aria-hidden="true"><polygon points="14,6 9,16 19,16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>${arc}</svg>`;
  }

  function tugDirBtnHtml(dir, curVal) {
    const act = curVal === dir ? 'active' : '';
    return `<button type="button" class="tug-dir-btn ${act}" data-tug-dir="${dir}">${tugDirSvg(dir)}<span>${dir}</span></button>`;
  }

  function renderFitEditor(wrap) {
    const fits = Array.isArray(ocr.draft.fit) ? ocr.draft.fit : (ocr.draft.fit = []);
    fits.forEach((f) => {
      if (f && !f.tugDir && (f.tugDir1 || f.tugDir2)) f.tugDir = f.tugDir1 || f.tugDir2 || '';
      if (f) { delete f.tugDir1; delete f.tugDir2; }
    });
    wrap.innerHTML = fits.map((f, i) => `
      <div class="ocr-sec" data-fit-idx="${i}">
        <div class="ocr-sec-head">
          <span>體能測試紀錄 #${i + 1}（${esc(f.date || '未填日期')}）</span>
          <button type="button" class="btn btn-danger-ghost btn-xs" data-del-fit="${i}">刪除</button>
        </div>
        <table class="ocr-fit-tbl">
          <thead>
            <tr>
              <th>項目</th>
              <th>第 1 回</th>
              <th>第 2 回</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>測驗日 (YYYY-MM-DD)</th>
              <td colspan="2"><input data-fp="date" placeholder="YYYY-MM-DD" value="${esc(f.date)}" /></td>
            </tr>
            <tr>
              <th>身高 (cm)</th>
              <td colspan="2"><input data-fp="height" value="${esc(f.height)}" /></td>
            </tr>
            <tr>
              <th>體重 (kg)</th>
              <td colspan="2"><input data-fp="weight" value="${esc(f.weight)}" /></td>
            </tr>
            <tr>
              <th>備註</th>
              <td colspan="2"><input data-fp="note" value="${esc(f.note)}" /></td>
            </tr>
            <tr class="fit-sec-start fit-main-row">
              <th>TUG (秒)</th>
              <td><input data-fp="tug1" value="${esc(f.tug1)}" /></td>
              <td><input data-fp="tug2" value="${esc(f.tug2)}" /></td>
            </tr>
            <tr>
              <th>折返方向</th>
              <td colspan="2">
                <div class="tug-dir-group">
                  ${tugDirBtnHtml('右→左', f.tugDir || '')}
                  ${tugDirBtnHtml('左→右', f.tugDir || '')}
                </div>
              </td>
            </tr>
            <tr>
              <th>方法</th>
              <td><select data-fp="tugM1">${optHtml(WALK_OPTS, f.tugM1)}</select></td>
              <td><select data-fp="tugM2">${optHtml(WALK_OPTS, f.tugM2)}</select></td>
            </tr>
            <tr>
              <th>備註</th>
              <td colspan="2"><input data-fp="tugNote" value="${esc(f.tugNote)}" /></td>
            </tr>
            <tr class="fit-sec-start fit-main-row">
              <th>CS-10 (次)</th>
              <td colspan="2"><input data-fp="cs10" value="${esc(f.cs10)}" /></td>
            </tr>
            <tr>
              <th>備註</th>
              <td colspan="2"><input data-fp="csNote" value="${esc(f.csNote)}" /></td>
            </tr>
            <tr class="fit-sec-start fit-main-row">
              <th>5M 步行速度 (秒)</th>
              <td><input data-fp="m51" value="${esc(f.m51)}" /></td>
              <td><input data-fp="m52" value="${esc(f.m52)}" /></td>
            </tr>
            <tr>
              <th>方法</th>
              <td><select data-fp="m5M1">${optHtml(WALK_OPTS, f.m5M1)}</select></td>
              <td><select data-fp="m5M2">${optHtml(WALK_OPTS, f.m5M2)}</select></td>
            </tr>
            <tr>
              <th>備註</th>
              <td colspan="2"><input data-fp="m5Note" value="${esc(f.m5Note)}" /></td>
            </tr>
            <tr class="fit-sec-start fit-main-row">
              <th>FR (cm)</th>
              <td><input data-fp="fr1" value="${esc(f.fr1)}" /></td>
              <td><input data-fp="fr2" value="${esc(f.fr2)}" /></td>
            </tr>
            <tr>
              <th>方法</th>
              <td><select data-fp="frH1">${optHtml(['','兩手','右','左'], f.frH1)}</select></td>
              <td><select data-fp="frH2">${optHtml(['','兩手','右','左'], f.frH2)}</select></td>
            </tr>
            <tr>
              <th>備註</th>
              <td colspan="2"><input data-fp="frNote" value="${esc(f.frNote)}" /></td>
            </tr>
            <tr class="fit-sec-start">
              <th>輔具/總備註</th>
              <td colspan="2"><input data-fp="aid" value="${esc(f.aid)}" /></td>
            </tr>
          </tbody>
        </table>
      </div>`).join('') + `<button type="button" class="btn btn-outline btn-xs" id="btn-ocr-add-fit">＋ 新增一筆測驗日</button>`;
  }

  function renderMcEditor(wrap) {
    const mc = ocr.draft.mc || (ocr.draft.mc = {});
    const pwalk = Array.isArray(mc.pwalk) ? mc.pwalk : (mc.pwalk = []);

    let html = `
      <div class="ocr-sec">
        <div class="ocr-sec-head"><span>基本設定</span></div>
        <div class="ocr-grid wide">
          <div class="ocr-f"><label>主責人員</label><input data-mc-top="lead" value="${esc(mc.lead)}" /></div>
          <div class="ocr-f"><label>運動注意事項</label><input data-mc-top="caution" value="${esc(mc.caution)}" /></div>
        </div>
      </div>`;

    MACH_DEFS.forEach((m) => {
      const d = mc[m.k] || (mc[m.k] = {});
      const ws = Array.isArray(d.w) ? d.w : (d.w = []);
      html += `
        <div class="ocr-sec" data-mc-k="${m.k}">
          <div class="ocr-sec-head"><span>${m.t}</span></div>
          <div class="ocr-grid">
            ${m.f.map(([fk, fl, ft]) => {
              if (ft === 'yn') return `<div class="ocr-f"><label>${fl}</label><select data-mf="${fk}">${optHtml(['','✓','✗'], d[fk])}</select></div>`;
              if (ft === 'dir') return `<div class="ocr-f"><label>${fl}</label><select data-mf="${fk}">${optHtml(['','直','橫'], d[fk])}</select></div>`;
              return `<div class="ocr-f"><label>${fl}</label><input data-mf="${fk}" value="${esc(d[fk])}" /></div>`;
            }).join('')}
          </div>
          <table class="ocr-sub-tbl">
            <thead><tr><th>負重日期 (YYYY-MM-DD)</th><th>負重數值</th><th style="width:40px;"></th></tr></thead>
            <tbody>
              ${ws.map((w, wi) => `<tr>
                <td><input data-mw-i="${wi}" data-mw-f="d" value="${esc(w.d)}" /></td>
                <td><input data-mw-i="${wi}" data-mw-f="v" value="${esc(w.v)}" /></td>
                <td><button type="button" class="btn btn-danger-ghost btn-xs" data-del-mw="${m.k}:${wi}">×</button></td>
              </tr>`).join('')}
            </tbody>
          </table>
          <button type="button" class="btn btn-ghost btn-xs" data-add-mw="${m.k}" style="margin-top:4px;">＋ 加一筆負重</button>
        </div>`;
    });

    html += `
      <div class="ocr-sec">
        <div class="ocr-sec-head"><span>P-Walk 設定（速度×時間自動算距離）</span></div>
        <table class="ocr-sub-tbl">
          <thead><tr><th>日期</th><th>速度</th><th>時間(分)</th><th>距離(m)</th><th style="width:40px;"></th></tr></thead>
          <tbody>
            ${pwalk.map((p, pi) => `<tr>
              <td><input data-pw-i="${pi}" data-pw-f="d" value="${esc(p.d)}" /></td>
              <td><input data-pw-i="${pi}" data-pw-f="sp" value="${esc(p.sp)}" /></td>
              <td><input data-pw-i="${pi}" data-pw-f="t" value="${esc(p.t)}" /></td>
              <td><input data-pw-i="${pi}" data-pw-f="dist" value="${esc(p.dist || calcPwDist(p.t, p.sp))}" /></td>
              <td><button type="button" class="btn btn-danger-ghost btn-xs" data-del-pw="${pi}">×</button></td>
            </tr>`).join('')}
          </tbody>
        </table>
        <button type="button" class="btn btn-ghost btn-xs" id="btn-ocr-add-pw" style="margin-top:4px;">＋ 加一筆 P-Walk</button>
      </div>`;

    wrap.innerHTML = html;
  }

  function renderVisitsEditor(wrap) {
    const visits = Array.isArray(ocr.draft.visits) ? ocr.draft.visits : (ocr.draft.visits = []);
    wrap.innerHTML = visits.map((v, i) => `
      <div class="ocr-sec" data-v-idx="${i}">
        <div class="ocr-sec-head">
          <span>使用日 #${i + 1}（${esc(v.date || '未填日期')}）</span>
          <button type="button" class="btn btn-danger-ghost btn-xs" data-del-v="${i}">刪除</button>
        </div>
        <div class="ocr-grid">
          <div class="ocr-f"><label>日期</label><input data-vf="date" value="${esc(v.date)}" /></div>
          <div class="ocr-f"><label>到達時間</label><input data-vf="arr" value="${esc(v.arr)}" /></div>
          <div class="ocr-f"><label>體溫</label><input data-vf="temp" value="${esc(v.temp)}" /></div>
          <div class="ocr-f"><label>血壓①</label><input data-vf="bp1" value="${esc(v.bp1)}" /></div>
          <div class="ocr-f"><label>血壓②</label><input data-vf="bp2" value="${esc(v.bp2)}" /></div>
          <div class="ocr-f"><label>脈搏</label><input data-vf="pulse" value="${esc(v.pulse)}" /></div>
          <div class="ocr-f"><label>水分cc</label><input data-vf="water" value="${esc(v.water)}" /></div>
          <div class="ocr-f"><label>狀況</label><select data-vf="cond">${optHtml(['','良','不'], v.cond)}</select></div>
          <div class="ocr-f"><label>排尿</label><input data-vf="pee" value="${esc(v.pee)}" /></div>
          <div class="ocr-f"><label>排便</label><input data-vf="poo" value="${esc(v.poo)}" /></div>
          ${REC_MACH.map(([mk, ml]) => `
            <div class="ocr-f"><label>${ml} ①</label><input data-vf="m_${mk}_a" value="${esc(v['m_'+mk+'_a'])}" /></div>
            <div class="ocr-f"><label>${ml} ②</label><input data-vf="m_${mk}_b" value="${esc(v['m_'+mk+'_b'])}" /></div>
          `).join('')}
          <div class="ocr-f"><label>P-walk(1) 分</label><input data-vf="pw1t" value="${esc(v.pw1t)}" /></div>
          <div class="ocr-f"><label>P-walk(1) 速</label><input data-vf="pw1s" value="${esc(v.pw1s)}" /></div>
          <div class="ocr-f"><label>P-walk(1) m</label><input data-vf="pw1m" value="${esc(v.pw1m || calcPwDist(v.pw1t, v.pw1s))}" /></div>
          <div class="ocr-f"><label>P-walk(2) 分</label><input data-vf="pw2t" value="${esc(v.pw2t)}" /></div>
          <div class="ocr-f"><label>P-walk(2) 速</label><input data-vf="pw2s" value="${esc(v.pw2s)}" /></div>
          <div class="ocr-f"><label>P-walk(2) m</label><input data-vf="pw2m" value="${esc(v.pw2m || calcPwDist(v.pw2t, v.pw2s))}" /></div>
          <div class="ocr-f"><label>室外步行 m</label><input data-vf="out" value="${esc(v.out)}" /></div>
          <div class="ocr-f"><label>室內步行 m</label><input data-vf="in" value="${esc(v.in)}" /></div>
          <div class="ocr-f"><label>團體體操</label><select data-vf="gym">${optHtml(['false','true'], String(!!v.gym))}</select></div>
          <div class="ocr-f"><label>備註</label><input data-vf="note" value="${esc(v.note)}" /></div>
        </div>
      </div>`).join('') + `<button type="button" class="btn btn-outline btn-xs" id="btn-ocr-add-v">＋ 新增一個使用日</button>`;
  }

  // ==================== ACTIONS ====================
  async function runRecognize(key, quiet = false) {
    if (!ocr.hasKey) {
      if (!quiet) toast('請先在上方貼上並儲存 Google Gemini API Key！', 'error', 5000);
      return;
    }
    if (ocr.busyKeys.has(key)) return;
    ocr.busyKeys.add(key);
    renderFileList();
    if (!quiet) setOverlay(true, '正在呼叫 Gemini Vision 辨識手寫表單，約需 4～8 秒...');
    try {
      const res = await api('/api/ocr/recognize', 'POST', { key });
      const f = ocr.files.find((x) => x.key === key);
      if (f) {
        f.status = 'recognized';
        f.parsedData = res.parsedData;
        if (res.parsedData && res.parsedData.name) f.guessedName = res.parsedData.name;
      }
      if (ocr.selectedKey === key) {
        ocr.draft = JSON.parse(JSON.stringify(res.parsedData));
        renderDetail();
      }
      updateNavBadge();
      renderFileList();
      toast(`✅ 辨識完成：${f ? f.name : key}！請核對右側數值後按寫入。`, 'success', 4500);
    } catch (err) {
      toast(`辨識失敗：${err.message}`, 'error', 7000);
    } finally {
      ocr.busyKeys.delete(key);
      renderFileList();
      if (!quiet) setOverlay(false);
    }
  }

  function bindEvents() {
    $('#btn-ocr-goto-key')?.addEventListener('click', () => {
      if (typeof window.subhubEnter === 'function') window.subhubEnter('ocr', 'apikey');
      setTimeout(() => {
        const inp = $('#ocr-api-key');
        if (inp) {
          inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          inp.focus();
        }
      }, 90);
    });

    $('#btn-save-ocr-cfg').addEventListener('click', async () => {
      const apiKey = $('#ocr-api-key').value.trim();
      const model = $('#ocr-model-sel').value;
      try {
        const res = await api('/api/ocr/config', 'PUT', { apiKey, model });
        ocr.hasKey = !!res.hasKey;
        ocr.model = res.model;
        $('#ocr-api-key').value = '';
        updateKeyBadge(res.hasKey, res.maskedKey, res.model);
        toast(String(res.model || '').startsWith('ollama:') ? '✅ 已切換為「本機免費離線 AI（Ollama）」！' : '✅ 已儲存雲端 Gemini 設定！');
      } catch (err) { toast(err.message, 'error'); }
    });

    $('#ocr-model-sel')?.addEventListener('change', async (e) => {
      const model = e.target.value;
      try {
        const res = await api('/api/ocr/config', 'PUT', { model });
        ocr.hasKey = !!res.hasKey;
        ocr.model = res.model;
        updateKeyBadge(res.hasKey, res.maskedKey, res.model);
        toast(String(res.model || '').startsWith('ollama:')
          ? '🔒 已切換為「本機免費離線 AI（Ollama）」— 無限張數・零個資外洩！'
          : `☁️ 已切換為雲端模型：${res.model}`);
      } catch (err) { toast(err.message, 'error'); }
    });

    $('#ocr-status-pills').addEventListener('click', (e) => {
      const p = e.target.closest('.pill');
      if (!p) return;
      $$('#ocr-status-pills .pill').forEach((x) => x.classList.remove('active'));
      p.classList.add('active');
      ocr.statusFilter = p.dataset.st;
      renderFileList();
    });
    $('#ocr-type-filter').addEventListener('change', renderFileList);
    $('#ocr-search').addEventListener('input', renderFileList);
    $('#btn-ocr-scan').addEventListener('click', async () => {
      await scanFolders(false);
      await loadAutoRenameStatus();
      toast('🔄 已重新掃描三個表單資料夾！', 'success', 2000);
    });

    const chkAr = $('#chk-auto-rename-enabled');
    if (chkAr) {
      chkAr.addEventListener('change', async () => {
        try {
          await api('/api/auto-rename/config', 'PUT', { enabled: chkAr.checked });
          await loadAutoRenameStatus();
          toast(chkAr.checked ? '✅ 已啟用自動改名監控' : '⏸️ 已暫停自動改名監控');
        } catch (err) { toast(err.message, 'error'); }
      });
    }
    const btnArNow = $('#btn-auto-rename-now');
    if (btnArNow) {
      btnArNow.addEventListener('click', async () => {
        try {
          const r = await api('/api/auto-rename/run', 'POST', {});
          await loadAutoRenameStatus();
          await scanFolders(false);
          toast(`⚡ 檢查完成，本次自動改名 ${r.processed || 0} 個檔案`);
        } catch (err) { toast(err.message, 'error'); }
      });
    }
    const btnArLogs = $('#btn-auto-rename-logs');
    if (btnArLogs) {
      btnArLogs.addEventListener('click', async () => {
        const box = $('#auto-rename-log-box');
        if (box) {
          box.classList.toggle('hidden');
          if (!box.classList.contains('hidden')) await loadAutoRenameStatus();
        }
      });
    }

    $('#btn-ocr-ignore-old').addEventListener('click', async () => {
      const targets = ocr.files.filter((f) => f.status === 'new').map((f) => f.key);
      if (!targets.length) return toast('目前沒有未處理的舊照片', 'error');
      if (!confirm(`確定將目前 ${targets.length} 張「新照片（未辨識）」標記為已略過嗎？（檔案本身不會被刪除，日後新放進來的照片仍會自動偵測）`)) return;
      try {
        await api('/api/ocr/mark-status', 'POST', { keys: targets, status: 'ignored' });
        await scanFolders(false);
        toast(`📦 已將 ${targets.length} 張舊圖標記為略過，之後只會跳出新放入的照片！`);
      } catch (err) { toast(err.message, 'error'); }
    });

    $('#ocr-file-list').addEventListener('click', (e) => {
      const it = e.target.closest('[data-ocr-key]');
      if (it) selectFile(it.dataset.ocrKey);
    });

    // Image viewer controls
    $('#btn-img-rot-l').addEventListener('click', () => { ocr.rotDeg = (ocr.rotDeg + 270) % 360; $('#ocr-preview-img').style.transform = `rotate(${ocr.rotDeg}deg)`; });
    $('#btn-img-rot-r').addEventListener('click', () => { ocr.rotDeg = (ocr.rotDeg + 90) % 360; $('#ocr-preview-img').style.transform = `rotate(${ocr.rotDeg}deg)`; });
    $('#btn-img-zoom').addEventListener('click', () => {
      ocr.zoomed = !ocr.zoomed;
      $('#ocr-photo-pane').classList.toggle('zoomed', ocr.zoomed);
      $('#btn-img-zoom').textContent = ocr.zoomed ? '🔍 還原' : '🔍 放大';
    });

    $('#btn-ocr-run').addEventListener('click', () => { if (ocr.selectedKey) runRecognize(ocr.selectedKey, false); });

    $('#btn-ocr-toggle-ignore').addEventListener('click', async () => {
      const f = ocr.files.find((x) => x.key === ocr.selectedKey);
      if (!f) return;
      const nextSt = f.status === 'ignored' ? 'new' : 'ignored';
      await api('/api/ocr/mark-status', 'POST', { keys: [f.key], status: nextSt });
      await scanFolders(false);
      renderDetail();
      toast(nextSt === 'ignored' ? '已略過此照片' : '已恢復為待處理');
    });

    // Live binding inside structured editor
    const editor = $('#ocr-form-editor');
    const onEdit = (e) => {
      if (!ocr.draft) return;
      const el = e.target;
      // Fit
      if (el.dataset.fp) {
        const idx = Number(el.closest('[data-fit-idx]').dataset.fitIdx);
        ocr.draft.fit[idx][el.dataset.fp] = el.value;
        return;
      }
      // MC top
      if (el.dataset.mcTop) { ocr.draft.mc[el.dataset.mcTop] = el.value; return; }
      // MC machine field
      if (el.dataset.mf) {
        const mk = el.closest('[data-mc-k]').dataset.mcK;
        ocr.draft.mc[mk][el.dataset.mf] = el.value;
        return;
      }
      // MC machine weight row
      if (el.dataset.mwF) {
        const mk = el.closest('[data-mc-k]').dataset.mcK;
        const wi = Number(el.dataset.mwI);
        ocr.draft.mc[mk].w[wi][el.dataset.mwF] = el.value;
        return;
      }
      // MC pwalk row (auto-calc dist!)
      if (el.dataset.pwF) {
        const pi = Number(el.dataset.pwI);
        const row = ocr.draft.mc.pwalk[pi];
        row[el.dataset.pwF] = el.value;
        if (el.dataset.pwF === 'sp' || el.dataset.pwF === 't') {
          const d = calcPwDist(row.t, row.sp);
          if (d) {
            row.dist = d;
            const dInp = editor.querySelector(`[data-pw-i="${pi}"][data-pw-f="dist"]`);
            if (dInp) dInp.value = d;
          }
        }
        return;
      }
      // Visits row (auto-calc pw1m / pw2m!)
      if (el.dataset.vf) {
        const sec = el.closest('[data-v-idx]');
        const vi = Number(sec.dataset.vIdx);
        const v = ocr.draft.visits[vi];
        v[el.dataset.vf] = el.dataset.vf === 'gym' ? (el.value === 'true') : el.value;
        if (el.dataset.vf === 'pw1t' || el.dataset.vf === 'pw1s') {
          const d = calcPwDist(v.pw1t, v.pw1s);
          if (d) { v.pw1m = d; const inp = sec.querySelector('[data-vf="pw1m"]'); if (inp) inp.value = d; }
        }
        if (el.dataset.vf === 'pw2t' || el.dataset.vf === 'pw2s') {
          const d = calcPwDist(v.pw2t, v.pw2s);
          if (d) { v.pw2m = d; const inp = sec.querySelector('[data-vf="pw2m"]'); if (inp) inp.value = d; }
        }
      }
    };
    editor.addEventListener('input', onEdit);
    editor.addEventListener('change', onEdit);

    editor.addEventListener('click', (e) => {
      if (!ocr.draft) return;
      const tdBtn = e.target.closest('[data-tug-dir]');
      if (tdBtn) {
        const sec = tdBtn.closest('[data-fit-idx]');
        const idx = Number(sec.dataset.fitIdx);
        const val = tdBtn.dataset.tugDir;
        const nextVal = (ocr.draft.fit[idx].tugDir || '') === val ? '' : val;
        ocr.draft.fit[idx].tugDir = nextVal;
        delete ocr.draft.fit[idx].tugDir1;
        delete ocr.draft.fit[idx].tugDir2;
        sec.querySelectorAll('[data-tug-dir]').forEach((b) => b.classList.toggle('active', b.dataset.tugDir === nextVal));
        return;
      }
      if (e.target.id === 'btn-ocr-add-fit') { ocr.draft.fit.push({ date: '' }); renderFormEditor('fit'); return; }
      const df = e.target.closest('[data-del-fit]');
      if (df) { ocr.draft.fit.splice(Number(df.dataset.delFit), 1); renderFormEditor('fit'); return; }

      const amw = e.target.closest('[data-add-mw]');
      if (amw) { ocr.draft.mc[amw.dataset.addMw].w.push({ d: '', v: '' }); renderFormEditor('mc'); return; }
      const dmw = e.target.closest('[data-del-mw]');
      if (dmw) { const [mk, wi] = dmw.dataset.delMw.split(':'); ocr.draft.mc[mk].w.splice(Number(wi), 1); renderFormEditor('mc'); return; }

      if (e.target.id === 'btn-ocr-add-pw') { ocr.draft.mc.pwalk.push({ d: '', sp: '', t: '', dist: '' }); renderFormEditor('mc'); return; }
      const dpw = e.target.closest('[data-del-pw]');
      if (dpw) { ocr.draft.mc.pwalk.splice(Number(dpw.dataset.delPw), 1); renderFormEditor('mc'); return; }

      if (e.target.id === 'btn-ocr-add-v') { ocr.draft.visits.push({ date: '' }); renderFormEditor('visits'); return; }
      const dv = e.target.closest('[data-del-v]');
      if (dv) { ocr.draft.visits.splice(Number(dv.dataset.delV), 1); renderFormEditor('visits'); }
    });

    // Apply verified OCR data into case_*.json!
    $('#btn-ocr-apply').addEventListener('click', async () => {
      const f = ocr.files.find((x) => x.key === ocr.selectedKey);
      const caseFile = $('#ocr-target-case').value;
      if (!f || !ocr.draft) return;
      if (!caseFile) return toast('請先選擇要寫入的目標個案！', 'error');

      const caseInfo = ocr.cases.find((c) => c.file === caseFile);
      const moveToDone = $('#chk-ocr-move-done').checked;
      if (!confirm(`確定將這份「${FORM_LABELS[f.formType]}」辨識資料合併寫入【${caseInfo ? caseInfo.name : caseFile}】的個案檔案嗎？\n（寫入前系統會自動建立備份，不會覆蓋其他歷史日期）`)) return;

      setOverlay(true, '正在安全備份並合併寫入個案系統...');
      try {
        const res = await api('/api/ocr/apply', 'POST', {
          key: f.key, caseFile, formType: f.formType, data: ocr.draft, moveToDone,
        });
        if (typeof window.reloadCaseSystem === 'function') {
          window.reloadCaseSystem();
        }
        toast(`✅ 已成功寫入「${res.caseName}」的個案檔案（更新 ${res.mergedCount} 項），個案系統已即時同步！`, 'success', 6000);
        ocr.selectedKey = '';
        ocr.draft = null;
        await scanFolders(false);
        // Auto-select next waiting recognized photo
        const next = ocr.files.find((x) => x.status === 'recognized') || ocr.files.find((x) => x.status === 'new');
        if (next) selectFile(next.key);
        else renderDetail();
      } catch (err) {
        toast(`寫入失敗：${err.message}`, 'error', 6500);
      } finally {
        setOverlay(false);
      }
    });
  }

  // ==================== INIT & 5s AUTO-WATCH ====================
  async function initOcr() {
    if (!$('#tab-ocr')) return;
    bindEvents();
    await loadConfig();
    await loadAutoRenameStatus();
    await scanFolders(false);

    ocr.pollTimer = setInterval(() => {
      if ($('#chk-ocr-autowatch') && $('#chk-ocr-autowatch').checked) {
        scanFolders(true);
        loadAutoRenameStatus();
      }
    }, 5000);
  }

  initOcr();
})();
