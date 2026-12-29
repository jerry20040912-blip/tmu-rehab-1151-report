(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const lsState = {
    data: null,
    lineRunning: false,
    totalUnread: 0,
    liveChats: [],
    filter: 'all', // 'all' | 'unread' | 'attendance' | 'done'
    selectedChatName: '',
    selectedItemId: '',
    loadingChat: '',
    pollTimer: null,
    scanning: false,
    chatsLoadedOnce: false,
  };

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    const txt = await res.text();
    let json = {};
    try { json = JSON.parse(txt); } catch { throw new Error(txt || `HTTP ${res.status}`); }
    if (!res.ok || json.ok === false) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    return json;
  }

  function toast(msg, type = 'ok') {
    if (typeof window.__showAppToast === 'function') {
      window.__showAppToast(msg, type);
      return;
    }
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast ${type === 'error' ? 'toast-err' : ''}`;
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 4200);
  }

  function getActiveClientNames() {
    if (typeof window.__getActiveClientsForSmart === 'function') {
      return window.__getActiveClientsForSmart();
    }
    return [];
  }

  function isAttItem(it) {
    if (!it) return false;
    return (Array.isArray(it.suggestedActions) && it.suggestedActions.length > 0)
      || ['leave', 'reschedule', 'makeup', 'late', 'early_leave'].includes(it.intent);
  }

  function asArr(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return [v];
    return [];
  }

  // Build unified LINE-style contact list merging live Desktop LINE chats + analyzed inbox items
  function getUnifiedChatEntries() {
    const inbox = asArr(lsState.data && lsState.data.inbox);
    const byChat = new Map();

    // Index latest inbox item per chatName (inbox is already newest-first)
    inbox.forEach((it) => {
      const cn = (it.chatName || '').trim();
      if (!cn || byChat.has(cn)) return;
      byChat.set(cn, it);
    });

    const entries = [];
    const seen = new Set();

    // 1. All live Desktop LINE chats in order
    asArr(lsState.liveChats).forEach((ch, idx) => {
      const cn = (ch.chatName || '').trim();
      if (!cn || seen.has(cn)) return;
      seen.add(cn);
      const it = byChat.get(cn) || null;
      const chMc = asArr(ch.matchedClients);
      const itMc = it ? asArr(it.matchedClients) : [];
      entries.push({
        chatName: cn,
        isGroup: !!ch.isGroup,
        groupMembers: ch.groupMembers || 0,
        unreadCount: ch.unreadCount || (it ? it.unreadCount : 0) || 0,
        preview: ch.preview || (it ? it.messageText : '') || '',
        timeLabel: ch.timeLabel || (it ? it.msgTime : '') || '',
        matchedClients: chMc.length > 0 ? chMc : itMc,
        inboxItem: it,
        order: idx,
      });
    });

    // 2. Any inbox items whose chatName isn't currently in top liveChats (e.g., manual test items)
    inbox.forEach((it, idx) => {
      const cn = (it.chatName || '').trim();
      if (!cn || seen.has(cn)) return;
      seen.add(cn);
      entries.push({
        chatName: cn,
        isGroup: !!it.isGroup,
        groupMembers: it.groupMembers || 0,
        unreadCount: it.unreadCount || 0,
        preview: it.messageText || '',
        timeLabel: it.msgTime || (it.detectedAt || '').slice(11, 16),
        matchedClients: asArr(it.matchedClients),
        inboxItem: it,
        order: 1000 + idx,
      });
    });

    // Bubble pending/unread chats to top while preserving natural LINE order inside each tier
    entries.sort((a, b) => {
      const aHot = (a.unreadCount > 0 || (a.inboxItem && a.inboxItem.status === 'new')) ? 0 : 1;
      const bHot = (b.unreadCount > 0 || (b.inboxItem && b.inboxItem.status === 'new')) ? 0 : 1;
      if (aHot !== bHot) return aHot - bHot;
      return a.order - b.order;
    });

    return entries;
  }

  function updateCountsAndBadges(entries) {
    const list = entries || getUnifiedChatEntries();
    const inbox = (lsState.data && lsState.data.inbox) || [];
    const pendingCnt = inbox.filter((x) => x.status === 'new').length;
    const unreadOrPending = list.filter((e) => e.unreadCount > 0 || (e.inboxItem && e.inboxItem.status === 'new')).length;
    const attCnt = list.filter((e) => isAttItem(e.inboxItem)).length;
    const doneCnt = list.filter((e) => e.inboxItem && e.inboxItem.status !== 'new').length;

    const badgeVal = Math.max(pendingCnt, 0);
    const navB = $('#line-smart-nav-badge');
    if (navB) {
      navB.textContent = String(badgeVal);
      navB.classList.toggle('hidden', badgeVal === 0);
    }
    const pillB = $('#lmode-smart-badge');
    if (pillB) {
      pillB.textContent = String(badgeVal);
      pillB.classList.toggle('hidden', badgeVal === 0);
    }
    if ($('#ls-cnt-all')) $('#ls-cnt-all').textContent = String(list.length);
    if ($('#ls-cnt-pending')) $('#ls-cnt-pending').textContent = String(unreadOrPending);
    if ($('#ls-cnt-att')) $('#ls-cnt-att').textContent = String(attCnt);
    if ($('#ls-cnt-done')) $('#ls-cnt-done').textContent = String(doneCnt);
  }

  function renderHeaderStatus() {
    const st = lsState.data || {};
    const connEl = $('#ls-conn-pill');
    const unEl = $('#ls-unread-pill');
    const lastEl = $('#ls-lastscan-lbl');

    if (connEl) {
      connEl.textContent = lsState.lineRunning ? '🟢 LINE 已連線' : '🔴 未開電腦版 LINE';
      connEl.className = `badge ${lsState.lineRunning ? 'badge-sent' : 'badge-warn'}`;
    }
    const enabled = !!st.enabled;
    const autoHist = st.autoReadHistory !== false;

    const pwrChk = $('#chk-ls-power');
    const pwrLbl = $('#lbl-ls-power');
    const pwrCard = $('#ls-main-switch-card');
    if (pwrChk) pwrChk.checked = enabled;
    if (pwrLbl) pwrLbl.textContent = enabled ? '🟢 開啟中' : '⚪ 已關閉';
    if (pwrCard) pwrCard.classList.toggle('is-on', enabled);

    const hChk = $('#chk-ls-history');
    const hLbl = $('#lbl-ls-history');
    const hCard = $('#ls-hist-switch-card');
    if (hChk) hChk.checked = autoHist;
    if (hLbl) hLbl.textContent = autoHist ? '🟢 已開啟' : '⚪ 已關閉';
    if (hCard) hCard.classList.toggle('is-on', autoHist);

    if (unEl) {
      unEl.textContent = `💬 未讀：${lsState.totalUnread || 0}`;
      unEl.className = `badge ${(lsState.totalUnread || 0) > 0 ? 'badge-warn' : ''}`;
    }
    if (lastEl) {
      lastEl.textContent = st.lastScanAt ? `更新：${st.lastScanAt.slice(11, 19)}` : '';
    }

    if ($('#ls-cfg-box') && !$('#ls-cfg-box').contains(document.activeElement)) {
      if ($('#ls-cfg-auto-ai')) $('#ls-cfg-auto-ai').checked = st.autoAnalyze !== false;
      if ($('#ls-cfg-ignore-official')) $('#ls-cfg-ignore-official').checked = st.ignoreOfficial !== false;
      if ($('#ls-cfg-interval')) $('#ls-cfg-interval').value = st.pollIntervalSec || 6;
      if ($('#ls-cfg-staff')) $('#ls-cfg-staff').value = (st.staffSelfNames || []).join(', ');
      if ($('#ls-cfg-prompt')) $('#ls-cfg-prompt').value = st.customPromptNote || '';
      if ($('#ls-cfg-ignored')) $('#ls-cfg-ignored').value = (st.ignoredChats || []).join(', ');
    }
  }

  function avatarInitial(entry) {
    if (entry.isGroup) return '👥';
    const mc = entry.matchedClients && entry.matchedClients[0];
    const src = (mc && mc.name) ? mc.name : (entry.chatName || '?');
    return src.replace(/^[\(\[（【\s]+/, '').slice(0, 1) || '?';
  }

  function renderSidebar() {
    const listEl = $('#ls-chat-list');
    if (!listEl) return;

    const allEntries = getUnifiedChatEntries();
    updateCountsAndBadges(allEntries);

    const q = ($('#ls-chat-search')?.value || '').trim().toLowerCase();
    const filtered = allEntries.filter((e) => {
      if (lsState.filter === 'unread') {
        if (!(e.unreadCount > 0 || (e.inboxItem && e.inboxItem.status === 'new'))) return false;
      } else if (lsState.filter === 'attendance') {
        if (!isAttItem(e.inboxItem)) return false;
      } else if (lsState.filter === 'done') {
        if (!(e.inboxItem && e.inboxItem.status !== 'new')) return false;
      }
      if (!q) return true;
      const cliTxt = (e.matchedClients || []).map((m) => `${m.name} ${m.owner || ''}`).join(' ');
      return (`${e.chatName} ${e.preview} ${cliTxt}`).toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-hint" style="padding:26px 14px; font-size:13px;">
        ${allEntries.length === 0
          ? '尚未載入到電腦版 LINE 對話清單，請確認電腦版 LINE 已登入，並點上方「🔄 重新整理」。'
          : '此分類下沒有符合條件的對話。'}
      </div>`;
      return;
    }

    listEl.innerHTML = filtered.map((e) => {
      const it = e.inboxItem;
      const isSelected = lsState.selectedChatName === e.chatName;
      const isAtt = isAttItem(it);
      const isDone = it && it.status !== 'new';
      const mc = e.matchedClients && e.matchedClients[0];
      const avCls = e.isGroup ? 'is-group' : (mc ? 'is-client' : '');
      const slotHint = (mc && mc.regularSlots && mc.regularSlots.length)
        ? `・${mc.regularSlots.slice(0, 2).map((s) => s.replace(/\(.*?\)/g, '')).join('/')}`
        : '';

      let badgeHtml = '';
      if (isAtt) {
        const shortLbl = (it.intentLabel || '📋 請假異動').replace(/\s+/g, '').slice(0, 6);
        badgeHtml += `<span class="ls-att-mini">${esc(shortLbl)}</span>`;
      }
      if (e.unreadCount > 0) {
        badgeHtml += `<span class="ls-unread-dot">${e.unreadCount}</span>`;
      } else if (it && it.status === 'new') {
        badgeHtml += `<span class="ls-unread-dot" style="background:#ea580c;">待審</span>`;
      } else if (isDone) {
        badgeHtml += `<span class="ls-done-mini">✓</span>`;
      }

      return `
        <button type="button" class="ls-chat-item ${isSelected ? 'active' : ''} ${isAtt ? 'has-att' : ''}" data-chat-name="${esc(e.chatName)}">
          <div class="ls-avatar ${avCls}">${esc(avatarInitial(e))}</div>
          <div class="ls-ci-body">
            <div class="ls-ci-top">
              <span class="ls-ci-name">${esc(e.chatName)}${e.groupMembers ? ` (${e.groupMembers})` : ''}</span>
              <span class="ls-ci-time">${esc(e.timeLabel || '')}</span>
            </div>
            ${mc ? `<div class="ls-ci-client">👤 ${esc(mc.name)}${esc(slotHint)}</div>` : ''}
            <div class="ls-ci-bottom">
              <span class="ls-ci-preview">${esc(e.preview || '（點擊讀取完整對話）')}</span>
              <span class="ls-ci-badges">${badgeHtml}</span>
            </div>
          </div>
        </button>`;
    }).join('');
  }

  function buildClientOptionsHtml(selectedName) {
    const names = getActiveClientNames();
    const list = new Set(names);
    if (selectedName) list.add(selectedName);
    const opts = ['<option value="">-- 請選擇個案 --</option>'];
    Array.from(list).sort((a, b) => a.localeCompare(b, 'zh-Hant')).forEach((nm) => {
      const sel = nm === selectedName ? ' selected' : '';
      opts.push(`<option value="${esc(nm)}"${sel}>${esc(nm)}</option>`);
    });
    return opts.join('');
  }

  const localTodayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  function renderActionRowHtml(act, idx) {
    const today = localTodayIso();
    const at = act.actionType || 'leave';
    const dt = act.date || today;
    const slot = act.timeSlot || '0900-1200';
    const rs = act.reason || '';
    const applied = !!act.applied;
    return `
      <div class="ls-action-row ${applied ? 'is-applied' : ''}" data-act-idx="${idx}">
        <select class="ls-act-type">
          <option value="leave"${at === 'leave' ? ' selected' : ''}>📋 請假</option>
          <option value="makeup"${at === 'makeup' ? ' selected' : ''}>📌 補課</option>
          <option value="reschedule"${at === 'reschedule' ? ' selected' : ''}>🔄 調課</option>
          <option value="late"${at === 'late' ? ' selected' : ''}>⏰ 遲到</option>
          <option value="early_leave"${at === 'early_leave' ? ' selected' : ''}>🏃 早退</option>
        </select>
        <select class="ls-act-client">${buildClientOptionsHtml(act.clientName || '')}</select>
        <input type="date" class="ls-act-date" value="${esc(dt)}" />
        <select class="ls-act-slot">
          <option value="0900-1200"${slot === '0900-1200' ? ' selected' : ''}>☀️ 上午 0900-1200</option>
          <option value="1330-1630"${slot === '1330-1630' ? ' selected' : ''}>🌤️ 下午 1330-1630</option>
        </select>
        <input type="text" class="ls-act-reason" value="${esc(rs)}" placeholder="原因／備註（如：回診、晚10分）" />
        ${applied ? '<span class="badge badge-sent">✔ 已入系統</span>' : ''}
        <button type="button" class="btn btn-danger-ghost btn-xs ls-act-rm" title="移除">✕</button>
      </div>`;
  }

  function renderDetailPane() {
    const pane = $('#ls-detail-pane');
    if (!pane) return;

    const allEntries = getUnifiedChatEntries();
    const entry = allEntries.find((e) => e.chatName === lsState.selectedChatName) || null;

    if (!entry) {
      const firstHot = allEntries.find((e) => e.unreadCount > 0 || (e.inboxItem && e.inboxItem.status === 'new')) || allEntries[0];
      pane.innerHTML = `
        <div class="ls-empty-stage">
          <div style="font-size:44px; margin-bottom:8px;">💬</div>
          <h3 style="margin:0 0 6px; color:#0f172a;">就像電腦版 LINE 一樣，從左側點選對象</h3>
          <p class="muted" style="margin:0 0 16px; max-width:430px; font-size:13.5px; line-height:1.6;">
            點一下左邊任何一位學員、家屬或群組，右側立刻顯示前面完整對話脈絡、AI 請假／補課判讀與擬答，您確認無誤後一鍵寫入每日出席並傳送！
          </p>
          ${firstHot ? `<button type="button" class="btn btn-primary btn-sm" id="btn-ls-pick-first">👉 立即開啟「${esc(firstHot.chatName)}」</button>` : ''}
        </div>`;
      $('#btn-ls-pick-first', pane)?.addEventListener('click', () => selectChat(firstHot.chatName));
      return;
    }

    const it = entry.inboxItem;
    const isLoading = lsState.loadingChat === entry.chatName;
    const matched = entry.matchedClients || [];
    const mc = matched[0];
    const avCls = entry.isGroup ? 'is-group' : (mc ? 'is-client' : '');

    const matchedChips = matched.length > 0
      ? matched.map((m) => {
          const slots = (m.regularSlots || []).join('、');
          return `<span class="ls-cli-chip">👤 <strong>${esc(m.name)}</strong><span class="muted">（${esc(m.source || '學員')}・主責:${esc(m.owner || '—')}${slots ? '・' + esc(slots) : ''}）</span></span>`;
        }).join('')
      : '<span class="muted" style="font-size:12px;">（尚未對應到固定學員名單）</span>';

    // Build LINE chat bubbles canvas
    let canvasHtml = '';
    if (isLoading) {
      canvasHtml = `
        <div class="ls-canvas-prompt-card">
          <div style="font-size:28px; margin-bottom:6px;">📖</div>
          <strong>正在讀取「${esc(entry.chatName)}」前面完整對話並交由 AI 分析中...</strong>
          <p class="muted" style="font-size:12.5px; margin:6px 0 0;">系統正在擷取最近 25 則前文脈絡、比對排班時段並生成親切擬答，請稍候 2–4 秒。</p>
        </div>`;
    } else if (it && Array.isArray(it.threadContext) && it.threadContext.length > 0) {
      let lastDate = '';
      canvasHtml = it.threadContext.map((m) => {
        let dateSep = '';
        if (m.date && m.date !== lastDate) {
          lastDate = m.date;
          dateSep = `<div class="ls-date-div"><span>${esc(m.date)}</span></div>`;
        }
        const isMe = !!m.isOutgoing;
        const who = isMe ? '我方' : (m.sender || entry.chatName || '對方');
        const unTag = m.isAfterUnread ? '<span class="ls-new-dot">新</span>' : '';
        return `${dateSep}
          <div class="ls-bubble-row ${isMe ? 'is-me' : 'is-them'}">
            <div class="ls-bubble">
              ${!isMe && m.sender ? `<div class="ls-b-who">${esc(who)}</div>` : ''}
              <div class="ls-b-txt">${unTag}${esc(m.text || '')}</div>
            </div>
            <span class="ls-b-tm">${esc(m.time || '')}</span>
          </div>`;
      }).join('');
    } else {
      // No full thread loaded yet -> show latest preview bubble + prominent read-history button
      canvasHtml = `
        ${entry.preview ? `
          <div class="ls-bubble-row is-them">
            <div class="ls-bubble">
              <div class="ls-b-who">${esc(entry.chatName)}（最新預覽）</div>
              <div class="ls-b-txt">${esc(entry.preview)}</div>
            </div>
            <span class="ls-b-tm">${esc(entry.timeLabel || '')}</span>
          </div>` : ''}
        <div class="ls-canvas-prompt-card" style="margin-top:12px;">
          <div style="font-size:13.5px; font-weight:700; color:#0f172a; margin-bottom:6px;">📖 尚未讀取此聊天室的前面完整訊息</div>
          <p class="muted" style="font-size:12.5px; margin:0 0 12px;">先讀取前面最多 25 則對話紀錄，能避免漏掉家屬前幾句提到的請假日期或補課需求！</p>
          <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm ls-btn-load-full">📖 先讀前面完整訊息＋AI 分析</button>
            ${!it ? '<button type="button" class="btn btn-outline btn-sm ls-btn-load-quick">⚡ 僅依預覽快產草稿</button>' : ''}
          </div>
        </div>`;
    }

    const actions = (it && it.suggestedActions) ? it.suggestedActions : [];
    const hasActions = actions.length > 0;
    const isAtt = isAttItem(it);
    const statusBadge = it ? ({
      new:      '<span class="badge badge-warn">🔔 待審核</span>',
      done:     '<span class="badge badge-sent">✅ 已記錄並回覆</span>',
      replied:  '<span class="badge badge-sent">📤 已切 LINE 回覆</span>',
      recorded: '<span class="badge badge-sent">📝 已寫入出席</span>',
      ignored:  '<span class="badge">⏭️ 已忽略</span>',
    }[it.status] || '') : '';

    const composerHtml = it ? `
      <div class="ls-composer-dock" data-item-id="${esc(it.id)}">
        ${it.summary ? `
          <div class="ls-dock-summary">
            <span>🤖 <strong>AI 重點判讀：</strong>${esc(it.summary)}</span>
            ${it.aiModel ? `<span class="muted" style="font-size:11px;">${esc(it.aiModel)}</span>` : ''}
          </div>` : ''}

        <div class="ls-dock-actions ${hasActions ? '' : 'is-compact'}">
          <div class="ls-sec-head" style="margin-bottom:${hasActions ? '6px' : '0'};">
            <strong>📌 智慧連動「每日出席登記」（請假／補課／調課／遲到）</strong>
            <button type="button" class="btn btn-outline btn-xs ls-btn-add-act">＋ 新增請假／異動紀錄</button>
          </div>
          <div class="ls-actions-rows">
            ${hasActions ? actions.map((a, idx) => renderActionRowHtml(a, idx)).join('') : ''}
          </div>
        </div>

        <div class="ls-dock-reply">
          <div class="ls-dock-reply-head">
            <strong>✍️ AI 建議回覆（看過修改沒問題再按下方按鈕）</strong>
            <div class="ls-tone-btns">
              <button type="button" class="btn btn-ghost btn-xs ls-btn-regen" data-tone="normal">✨ 重產</button>
              <button type="button" class="btn btn-ghost btn-xs ls-btn-regen" data-tone="warm">😊 更親切</button>
              <button type="button" class="btn btn-ghost btn-xs ls-btn-regen" data-tone="short">⚡ 簡短收到</button>
              <button type="button" class="btn btn-ghost btn-xs ls-btn-regen" data-tone="ask_makeup">📅 詢問補課</button>
            </div>
          </div>
          <textarea class="ls-reply-input msg-textarea" rows="3" placeholder="AI 擬答將顯示於此，您可直接編輯...">${esc(it.suggestedReply || '')}</textarea>
          <div class="ls-dock-foot">
            <button type="button" class="btn btn-primary btn-sm ls-btn-record-and-send">✅ 寫入出席系統 ＋ 切到 LINE 貼上回覆</button>
            <button type="button" class="btn btn-line btn-sm ls-btn-send-only">📤 審核無誤・切到 LINE 貼上回覆</button>
            <button type="button" class="btn btn-outline btn-sm ls-btn-record-only">📝 僅寫入出席</button>
          </div>
        </div>
      </div>` : '';

    pane.innerHTML = `
      <div class="ls-detail-head" data-item-id="${esc(it ? it.id : '')}">
        <div class="ls-dh-left">
          <div class="ls-avatar ${avCls}" style="width:38px;height:38px;font-size:15px;">${esc(avatarInitial(entry))}</div>
          <div style="min-width:0;">
            <div class="ls-dh-title">
              <strong style="font-size:15px;color:#0f172a;">${esc(entry.chatName)}</strong>
              ${entry.groupMembers ? `<span class="muted" style="font-size:12px;">(${entry.groupMembers}人)</span>` : ''}
              ${entry.unreadCount > 0 ? `<span class="badge badge-warn">未讀 ${entry.unreadCount}</span>` : ''}
              ${it ? `<span class="badge ${isAtt ? 'ls-intent-att' : 'ls-intent-gen'}">${esc(it.intentLabel || '💬 一般')}</span>` : ''}
              ${statusBadge}
            </div>
            <div class="ls-matched-row" style="margin-top:4px;">${matchedChips}</div>
          </div>
        </div>
        <div class="ls-dh-actions">
          <button type="button" class="btn btn-outline btn-xs ls-btn-load-full" ${isLoading ? 'disabled' : ''}>📖 ${it && it.threadContext && it.threadContext.length ? '重讀完整前文' : '先讀前面完整訊息'}</button>
          ${it ? (it.status === 'new'
            ? '<button type="button" class="btn btn-ghost btn-xs ls-btn-mark-done">✓ 標記已處理</button>'
            : '<button type="button" class="btn btn-ghost btn-xs ls-btn-reopen">↩ 移回待審</button>') : ''}
          ${it ? '<button type="button" class="btn btn-danger-ghost btn-xs ls-btn-ignore-chat" title="永久忽略此聊天室">🚫 忽略</button>' : ''}
        </div>
      </div>
      <div class="ls-chat-canvas" id="ls-chat-canvas">${canvasHtml}</div>
      ${composerHtml}`;

    // Auto-scroll chat canvas to the bottom so newest messages are immediately visible!
    const canvas = $('#ls-chat-canvas', pane);
    if (canvas) canvas.scrollTop = canvas.scrollHeight;
  }

  async function loadAndAnalyzeChat(entry, readFullHistory) {
    if (!entry) return;
    lsState.loadingChat = entry.chatName;
    renderDetailPane();
    try {
      const it = entry.inboxItem;
      let res;
      if (it && readFullHistory) {
        res = await api('/api/line-smart/read-thread', {
          method: 'POST',
          body: JSON.stringify({ id: it.id }),
        });
      } else {
        res = await api('/api/line-smart/pick-chat', {
          method: 'POST',
          body: JSON.stringify({
            chatName: entry.chatName,
            messageText: entry.preview || '',
            isGroup: !!entry.isGroup,
            unreadCount: entry.unreadCount || 0,
            msgTime: entry.timeLabel || '',
            readFullHistory: !!readFullHistory,
          }),
        });
      }
      lsState.data = res.state;
      const cnt = (res.item && res.item.threadContext) ? res.item.threadContext.length : 0;
      if (readFullHistory && cnt > 0) {
        toast(`✅ 已讀取「${entry.chatName}」前面 ${cnt} 則完整對話並完成 AI 判讀！`);
      } else {
        toast(`✅ 已完成「${entry.chatName}」AI 判讀與擬答！`);
      }
    } catch (err) {
      toast(`讀取或分析失敗：${err.message}`, 'error');
    } finally {
      lsState.loadingChat = '';
      renderSidebar();
      renderDetailPane();
    }
  }

  async function selectChat(chatName) {
    lsState.selectedChatName = chatName;
    renderSidebar();
    const entries = getUnifiedChatEntries();
    const entry = entries.find((e) => e.chatName === chatName);
    renderDetailPane();

    // If user hasn't analyzed this chat yet and "autoReadHistory" is ON, automatically read full preceding history & analyze!
    if (entry && !entry.inboxItem && lsState.data && lsState.data.autoReadHistory !== false) {
      await loadAndAnalyzeChat(entry, true);
    }
  }

  function collectActionsFromDock(dockEl) {
    return $$('.ls-action-row', dockEl).map((row) => ({
      actionType: $('.ls-act-type', row)?.value || 'leave',
      clientName: $('.ls-act-client', row)?.value || '',
      date:       $('.ls-act-date', row)?.value || '',
      timeSlot:   $('.ls-act-slot', row)?.value || '0900-1200',
      reason:     ($('.ls-act-reason', row)?.value || '').trim(),
    })).filter((a) => a.clientName && a.date);
  }

  function isUserEditingDetail() {
    const active = document.activeElement;
    const pane = $('#ls-detail-pane');
    if (!active || !pane) return false;
    return pane.contains(active) && ['TEXTAREA', 'INPUT', 'SELECT'].includes(active.tagName);
  }

  async function loadPassiveChats(silent = true) {
    try {
      const res = await api('/api/line-smart/chats');
      lsState.lineRunning = !!res.lineRunning;
      lsState.totalUnread = res.totalUnread || 0;
      if (Array.isArray(res.chats)) lsState.liveChats = res.chats;
      lsState.chatsLoadedOnce = true;
      renderHeaderStatus();
      renderSidebar();
      if (!lsState.selectedChatName) renderDetailPane();
    } catch (err) {
      if (!silent) toast(`讀取 LINE 聊天清單失敗：${err.message}`, 'error');
    }
  }

  async function refreshState(silent = true) {
    try {
      const res = await api('/api/line-smart/state');
      lsState.data = res.state;
      lsState.lineRunning = !!res.lineRunning;
      renderHeaderStatus();
      renderSidebar();
      if (!isUserEditingDetail()) renderDetailPane();
      syncPollTimer();
    } catch (err) {
      if (!silent) toast(`讀取 LINE 智慧監測狀態失敗：${err.message}`, 'error');
    }
  }

  async function scanNow(silent = false) {
    if (lsState.scanning) return;
    lsState.scanning = true;
    const btn = $('#btn-ls-scan-now');
    if (btn && !silent) { btn.disabled = true; btn.textContent = '⏳ 掃描中...'; }
    try {
      const res = await api('/api/line-smart/scan', {
        method: 'POST',
        body: JSON.stringify({ includeUnread: true }),
      });
      lsState.data = res.state;
      lsState.lineRunning = !!res.lineRunning;
      lsState.totalUnread = res.totalUnread || 0;
      if (Array.isArray(res.chats)) lsState.liveChats = res.chats;
      lsState.chatsLoadedOnce = true;

      renderHeaderStatus();
      renderSidebar();
      if (!isUserEditingDetail()) renderDetailPane();

      if (res.newCount > 0) {
        toast(`💬 偵測到 ${res.newCount} 則新 LINE 訊息！AI 已生成擬答，請點左側對象審核。`);
      } else if (!silent) {
        toast(res.lineRunning
          ? `✅ 已重新整理 LINE 對話清單（共 ${lsState.liveChats.length} 個對話、未讀 ${lsState.totalUnread} 則）`
          : '⚠️ 尚未偵測到電腦版 LINE 執行中，請先開啟電腦版 LINE。', res.lineRunning ? 'ok' : 'error');
      }
    } catch (err) {
      if (!silent) toast(`掃描失敗：${err.message}`, 'error');
    } finally {
      lsState.scanning = false;
      if (btn && !silent) { btn.disabled = false; btn.textContent = '🔄 重新整理'; }
    }
  }

  function syncPollTimer() {
    clearInterval(lsState.pollTimer);
    lsState.pollTimer = null;
    if (lsState.data && lsState.data.enabled) {
      const ms = Math.max(3, Number(lsState.data.pollIntervalSec) || 6) * 1000;
      lsState.pollTimer = setInterval(() => {
        if (!document.hidden) scanNow(true);
      }, ms);
    }
  }

  function bindEvents() {
    // Main ON/OFF Power Toggle Switch
    $('#chk-ls-power')?.addEventListener('change', async (e) => {
      const nextEnabled = !!e.target.checked;
      try {
        const res = await api('/api/line-smart/config', {
          method: 'POST',
          body: JSON.stringify({ enabled: nextEnabled }),
        });
        lsState.data = res.state;
        renderHeaderStatus();
        syncPollTimer();
        if (nextEnabled) {
          toast('🟢 已開啟「LINE 自動讀取智慧服務」！系統將自動監測新來訊並生成審核擬答。');
          scanNow(true);
        } else {
          toast('⚪ 已關閉「LINE 自動讀取智慧服務」（已停止背景自動掃描）。');
        }
      } catch (err) {
        e.target.checked = !nextEnabled;
        toast(`切換開關失敗：${err.message}`, 'error');
      }
    });

    // Auto-Read Full Preceding History Toggle Switch
    $('#chk-ls-history')?.addEventListener('change', async (e) => {
      const nextHist = !!e.target.checked;
      try {
        const res = await api('/api/line-smart/config', {
          method: 'POST',
          body: JSON.stringify({ autoReadHistory: nextHist }),
        });
        lsState.data = res.state;
        renderHeaderStatus();
        toast(nextHist
          ? '📖 已開啟「自動先讀前面完整訊息」：點選對象或收到新訊時會自動先讀前 25 則前文！'
          : '⚪ 已關閉「自動先讀前面完整訊息」（點選對象時可手動按鈕讀取前文）。');
      } catch (err) {
        e.target.checked = !nextHist;
        toast(`切換設定失敗：${err.message}`, 'error');
      }
    });

    $('#btn-ls-scan-now')?.addEventListener('click', () => {
      if (lsState.data && lsState.data.enabled) scanNow(false);
      else loadPassiveChats(false).then(() => toast(`✅ 已更新左側 LINE 對話清單（共 ${lsState.liveChats.length} 個對話）`));
    });

    $('#btn-ls-toggle-manual')?.addEventListener('click', () => {
      $('#ls-manual-box')?.classList.toggle('hidden');
      $('#ls-cfg-box')?.classList.add('hidden');
    });

    $('#btn-ls-toggle-cfg')?.addEventListener('click', () => {
      $('#ls-cfg-box')?.classList.toggle('hidden');
      $('#ls-manual-box')?.classList.add('hidden');
    });

    $('#btn-ls-save-cfg')?.addEventListener('click', async () => {
      const payload = {
        autoAnalyze: $('#ls-cfg-auto-ai')?.checked !== false,
        ignoreOfficial: $('#ls-cfg-ignore-official')?.checked !== false,
        pollIntervalSec: Number($('#ls-cfg-interval')?.value) || 6,
        staffSelfNames: ($('#ls-cfg-staff')?.value || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        customPromptNote: ($('#ls-cfg-prompt')?.value || '').trim(),
        ignoredChats: ($('#ls-cfg-ignored')?.value || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      };
      try {
        const res = await api('/api/line-smart/config', { method: 'POST', body: JSON.stringify(payload) });
        lsState.data = res.state;
        renderHeaderStatus();
        syncPollTimer();
        $('#ls-cfg-box')?.classList.add('hidden');
        toast('✅ 已儲存 LINE 智慧監測與口吻設定！');
      } catch (err) {
        toast(`儲存失敗：${err.message}`, 'error');
      }
    });

    $('#btn-ls-manual-run')?.addEventListener('click', async () => {
      const chatName = ($('#ls-manual-chat')?.value || '').trim() || '手動測試家屬';
      const messageText = ($('#ls-manual-msg')?.value || '').trim();
      if (!messageText) return toast('請先貼上或輸入訊息內容', 'error');
      const btn = $('#btn-ls-manual-run');
      btn.disabled = true; btn.textContent = '🤖 AI 分析中...';
      try {
        const res = await api('/api/line-smart/pick-chat', {
          method: 'POST',
          body: JSON.stringify({ chatName, messageText, readFullHistory: false }),
        });
        lsState.data = res.state;
        lsState.selectedChatName = chatName;
        $('#ls-manual-msg').value = '';
        $('#ls-manual-box')?.classList.add('hidden');
        renderSidebar();
        renderDetailPane();
        toast('✅ AI 已完成判讀與擬答，請在右側確認！');
      } catch (err) {
        toast(`AI 分析失敗：${err.message}`, 'error');
      } finally {
        btn.disabled = false; btn.textContent = '✨ 立即 AI 判讀與擬答';
      }
    });

    // Left sidebar search & filter pills
    $('#ls-chat-search')?.addEventListener('input', () => renderSidebar());
    $('#ls-filter-pills')?.addEventListener('click', (e) => {
      const p = e.target.closest('.ls-fpill');
      if (!p) return;
      lsState.filter = p.dataset.lsf || 'all';
      $$('#ls-filter-pills .ls-fpill').forEach((x) => x.classList.toggle('active', x === p));
      renderSidebar();
    });

    // Left sidebar click to select a person/group (just like Desktop LINE!)
    $('#ls-chat-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.ls-chat-item');
      if (!btn) return;
      selectChat(btn.dataset.chatName || '');
    });

    // Right detail pane delegated actions
    $('#ls-detail-pane')?.addEventListener('click', async (e) => {
      const pane = $('#ls-detail-pane');
      const entries = getUnifiedChatEntries();
      const entry = entries.find((x) => x.chatName === lsState.selectedChatName);
      if (!entry) return;
      const it = entry.inboxItem;
      const itemId = it ? it.id : '';

      // Read full preceding history + AI
      if (e.target.closest('.ls-btn-load-full')) {
        await loadAndAnalyzeChat(entry, true);
        return;
      }
      if (e.target.closest('.ls-btn-load-quick')) {
        await loadAndAnalyzeChat(entry, false);
        return;
      }

      if (!itemId) return;
      const dock = $('.ls-composer-dock', pane);

      // Add empty attendance action row
      if (e.target.closest('.ls-btn-add-act')) {
        const box = $('.ls-actions-rows', dock);
        $('.ls-dock-actions', dock)?.classList.remove('is-compact');
        const defCli = (entry.matchedClients && entry.matchedClients[0]?.name) || '';
        const idx = $$('.ls-action-row', box).length;
        box.insertAdjacentHTML('beforeend', renderActionRowHtml({
          actionType: 'leave', clientName: defCli, date: localTodayIso(), timeSlot: '0900-1200', reason: '',
        }, idx));
        return;
      }

      // Remove attendance action row
      if (e.target.closest('.ls-act-rm')) {
        e.target.closest('.ls-action-row')?.remove();
        return;
      }

      // Regenerate reply with tone
      const regBtn = e.target.closest('.ls-btn-regen');
      if (regBtn) {
        const tone = regBtn.dataset.tone || 'normal';
        const orig = regBtn.textContent;
        regBtn.disabled = true; regBtn.textContent = '⏳...';
        try {
          const res = await api('/api/line-smart/analyze', {
            method: 'POST',
            body: JSON.stringify({ id: itemId, tone }),
          });
          lsState.data = res.state;
          renderSidebar();
          renderDetailPane();
          toast('✅ 已重新生成 AI 擬答！');
        } catch (err) {
          toast(`重新生成失敗：${err.message}`, 'error');
          regBtn.disabled = false; regBtn.textContent = orig;
        }
        return;
      }

      // Execute record + send / send only / record only
      const isBoth = !!e.target.closest('.ls-btn-record-and-send');
      const isSendOnly = !!e.target.closest('.ls-btn-send-only');
      const isRecOnly = !!e.target.closest('.ls-btn-record-only');
      if (isBoth || isSendOnly || isRecOnly) {
        const actions = collectActionsFromDock(dock);
        const replyText = ($('.ls-reply-input', dock)?.value || '').trim();
        const doRecord = isBoth || isRecOnly;
        const doSend = isBoth || isSendOnly;

        if (isRecOnly && actions.length === 0) {
          return toast('請先點「＋ 新增請假／異動紀錄」填入個案與日期', 'error');
        }
        if (doSend && !replyText) {
          return toast('回覆內容不能為空，請先輸入或生成擬答', 'error');
        }

        const pasteIntoOpenBox = !!$('#ls-opt-paste-box')?.checked;
        const btn = e.target.closest('button');
        const orig = btn.textContent;
        btn.disabled = true; btn.textContent = '⏳ 執行中...';
        try {
          const res = await api('/api/line-smart/apply-and-send', {
            method: 'POST',
            body: JSON.stringify({ id: itemId, doRecord: doRecord && actions.length > 0, doSend, pasteIntoOpenBox, replyText, actions }),
          });
          lsState.data = res.state;
          if (res.db && typeof window.__syncDbFromExternal === 'function') {
            window.__syncDbFromExternal(res.db);
          }
          renderSidebar();
          renderDetailPane();

          const msgs = [];
          if (res.appliedLeaves > 0) msgs.push(`已登記 ${res.appliedLeaves} 筆請假到每日出席`);
          if (res.appliedNotes > 0) msgs.push(`已登記 ${res.appliedNotes} 筆補課／調課／遲到`);
          if (doSend) {
            msgs.push(res.sendRes && res.sendRes.pastedDirect
              ? '已貼入 LINE 對話框，確認無誤按 Enter 即可送出'
              : '已複製回覆並切到電腦版 LINE 搜尋此對象，按 Ctrl+V → Enter 送出');
          }
          toast(`✅ ${msgs.join('；')}！`);
        } catch (err) {
          toast(`執行失敗：${err.message}`, 'error');
          btn.disabled = false; btn.textContent = orig;
        }
        return;
      }

      // Mark done / reopen / ignore
      if (e.target.closest('.ls-btn-mark-done') || e.target.closest('.ls-btn-reopen') || e.target.closest('.ls-btn-ignore-chat')) {
        const isIgnore = !!e.target.closest('.ls-btn-ignore-chat');
        const newStatus = e.target.closest('.ls-btn-reopen') ? 'new' : (isIgnore ? 'ignored' : 'done');
        try {
          const res = await api('/api/line-smart/item-status', {
            method: 'POST',
            body: JSON.stringify({ id: itemId, status: newStatus, ignoreChat: isIgnore }),
          });
          lsState.data = res.state;
          if (isIgnore) {
            lsState.liveChats = lsState.liveChats.filter((c) => c.chatName !== entry.chatName);
            lsState.selectedChatName = '';
          }
          renderSidebar();
          renderDetailPane();
          toast(isIgnore ? '🚫 已永久忽略此對話' : (newStatus === 'new' ? '↩ 已移回待審核' : '✓ 已標記為已處理'));
        } catch (err) {
          toast(`更新狀態失敗：${err.message}`, 'error');
        }
      }
    });
  }

  function init() {
    const navBtn = document.querySelector('.nav-tab[data-tab="line"]');
    if (!navBtn || getComputedStyle(navBtn).display === 'none') return;
    bindEvents();
    setTimeout(async () => {
      await refreshState(true);
      if (lsState.data && lsState.data.enabled) {
        scanNow(true);
      }
    }, 900);
  }

  window.LineSmart = {
    open: async () => {
      await refreshState(true);
      if (!lsState.chatsLoadedOnce) {
        await loadPassiveChats(true);
      }
      if (lsState.data && lsState.data.enabled) {
        scanNow(true);
      }
    },
    scanNow: () => scanNow(false),
    refreshState: () => refreshState(true),
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
