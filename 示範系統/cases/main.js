'use strict';
/* ---------- 畫面 ---------- */
function renderList(){
  const q=$('#search').value.trim(),showA=$('#showArch').checked;
  const rows=cases.filter(c=>{
    if(!showA&&c.archived)return false;
    if(q&&!(c.name||'').includes(q))return false;
    if(progState.filter==='prog'&&validFits(c).length<2)return false;
    if(progState.filter==='vid2'){
      const vf=matchVideoFolder(c.name);
      if(!vf||!vf.videos)return false;
      const distinctDates=new Set(vf.videos.filter(v=>v.isTug).map(v=>v.date).filter(Boolean));
      if(distinctDates.size<2)return false;
    }
    return true;
  }).sort((a,b)=>(a.name||'').localeCompare(b.name||'','zh-Hant'));
  const ci=$('#countInfo');if(ci)ci.textContent=cases.length?`顯示 ${rows.length} / 總共 ${cases.length} 位`:'';
  const ch=$('#closedCountHint');if(ch){const closedN=cases.filter(c=>c.archived||c.closed||(c.serviceStatus&&c.serviceStatus!=='active')).length;ch.textContent=closedN?`結案/停服 ${closedN} 位`:'';}
  const box=$('#caseList');
  if(!rows.length){box.innerHTML=`<div class="empty">${cases.length?'找不到符合條件的個案。':'還沒有個案。按上方「新增個案」或連接資料夾開始。'}</div>`;return;}
  const item=c=>{
    const stTag=c.serviceStatus==='paused'?'⏸️暫停':(c.serviceStatus==='stopped'?'🛑停服':(c.serviceStatus==='other'?('✏️'+(c.customStatusLabel||'其他')):(c.closed||c.serviceStatus==='closed'?'📁結案':(c.archived?'封存':''))));
    const a=ageOf(c.birth),meta=[c.sex,a==null?'':a+'歲',stTag].filter(Boolean).join('・');
    const ser=derivedSeries(c),tugCmp=compareMetric(ser,'tug',true),vf=matchVideoFolder(c.name);
    const tugCnt=vf&&vf.videos?vf.videos.filter(v=>v.isTug).length:0;
    const vidBadge=vf?`<span class="badge vid" title="已配對 TUG 資料夾：${esc(vf.name)}">🎬${tugCnt?' '+tugCnt:''}</span>`:'';
    let progBadge='';
    if(tugCmp&&tugCmp.count>=2){
      if(tugCmp.improved)progBadge=`<span class="badge good">TUG 快${Math.abs(tugCmp.diff)}秒</span>`;
      else if(tugCmp.same)progBadge=`<span class="badge">TUG 持平</span>`;
      else progBadge=`<span class="badge warn" title="TUG 秒數比初次變慢 ${tugCmp.diff} 秒">TUG 變慢 +${tugCmp.diff}秒</span>`;
    }
    const showSub=ser.length>0||vidBadge||progBadge;
    return `<button type="button" class="case${cur&&c.id===cur.id?' on':''}${c.archived?' arch':''}" data-id="${esc(c.id)}">
      <div class="top"><span class="nm">${esc(c.name||'（未命名）')}</span><span class="meta">${esc(meta)}</span></div>
      ${showSub?`<div class="sub"><span style="white-space:nowrap;flex-shrink:0;">${ser.length?`體能${ser.length}次`:''}</span><span style="display:inline-flex;gap:3px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">${vidBadge}${progBadge}</span></div>`:''}
    </button>`;
  };
  // 外部在上、行愛在下
  box.innerHTML=['外部','行愛'].map(g=>{const r=rows.filter(c=>(c.group==='行愛'?'行愛':'外部')===g);return r.length?`<div class="grph"><span>${g}</span><span>${r.length} 位</span></div>`+r.map(item).join(''):'';}).join('');
}
function renderHead(){
  $('#head').hidden=!cur;if(!cur){exitPresentMode();return;}
  updUndo();
  $('#hName').textContent=cur.name||'（未命名）';
  const a=ageOf(cur.birth);
  $('#hSex').innerHTML='性別 <b>'+esc(cur.sex||'–')+'</b>';
  $('#hAge').innerHTML='年齡 <b>'+(a==null?'–':a)+'</b>';
  $('#hCms').innerHTML='CMS <b>'+esc(cur.cms||'–')+'</b>';
  const hl=$('#hLead');if(document.activeElement!==hl)hl.value=get(cur,'mc.lead')||'';
  $('#leadList').innerHTML=[...new Set([...serverOwners,...cases.map(c=>get(c,'mc.lead')).filter(Boolean)])].map(n=>`<option value="${esc(n)}">`).join('');
  const stLabel=cur.serviceStatus==='paused'?'⏸️ 暫時停止服務':(cur.serviceStatus==='stopped'?'🛑 停止服務':(cur.serviceStatus==='other'?('✏️ '+(cur.customStatusLabel||'其他')):((cur.closed||cur.serviceStatus==='closed')?'📁 結案':(cur.archived?'📁 封存':''))));
  const stFull=stLabel?(stLabel+(cur.closeReason?'・'+cur.closeReason:'')):'';
  const tg=[cur.group,stFull].filter(Boolean).join('｜');
  $('#hTag').hidden=!tg;$('#hTag').innerHTML='<b>'+esc(tg)+'</b>';
  $('#btnArch').textContent=cur.archived?'▶️ 恢復服務':'結案／停服';
  $('#btnPrint').textContent=tab==='progress'?'列印成果單':'列印';
  $('#tabs').innerHTML=TABS.map(t=>`<button type="button" class="tab${t.prog?' tab-prog':''}${t.id===tab?' on':''}" data-tab="${t.id}">${t.t}</button>`).join('');
}
function birthHint(){
  const el=$('#birthHint');if(!el||!cur)return;
  const s=cur.birth||'';
  if(!s){el.textContent='';el.className='hint';return;}
  const d=parseRoc(s),a=ageOf(s);
  if(!d||a==null){el.textContent='格式請用 民國年.月.日，例如 34.5.12';el.className='hint bad';}
  else{el.textContent=`${a} 歲（西元 ${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}）`;el.className='hint';}
}
function grow(el){el.style.height='auto';el.style.height=(el.scrollHeight+2)+'px';}
function growAll(){$('#pane').querySelectorAll('textarea').forEach(grow);}
// 日期欄：改成可直接打字（2026/11/24、115/11/24、20261124、11/24 都可以），旁邊的日曆圖示可點選日期；資料仍存成 YYYY-MM-DD
const CAL='<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M2 6.5h12M5 1.8v2.6M11 1.8v2.6"/></svg>';
const toDisp=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.replace(/-/g,'/'):(v||'');
function parseDate(t){
  t=String(t||'').trim().replace(/\s+/g,'').replace(/日$/,'').replace(/[年月.\-－／]/g,'/');
  if(!t)return '';
  let y,m,d,x;
  if((x=/^(\d{4})(\d{2})(\d{2})$/.exec(t))||(x=/^(\d{3})(\d{2})(\d{2})$/.exec(t))||(x=/^(\d{2,4})\/(\d{1,2})\/(\d{1,2})$/.exec(t))){y=+x[1];m=+x[2];d=+x[3];}
  else if((x=/^(\d{1,2})\/(\d{1,2})$/.exec(t))){y=new Date().getFullYear();m=+x[1];d=+x[2];}
  else return null;
  if(y<1911)y+=1911;            // 民國年
  const dt=new Date(y,m-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==m-1||dt.getDate()!==d)return null;
  return y+'-'+pad2(m)+'-'+pad2(d);
}
function upgradeDates(root){
  root.querySelectorAll('input[type=date][data-k]').forEach(el=>{
    const w=document.createElement('span');w.className='dtw'+(el.classList.contains('noprint')?' noprint':'');
    el.classList.remove('noprint');el.type='text';el.dataset.date='1';el.placeholder='年/月/日';el.autocomplete='off';
    el.replaceWith(w);w.appendChild(el);
    w.insertAdjacentHTML('beforeend',`<button type="button" class="dtb noprint" tabindex="-1" title="從日曆選日期" aria-label="從日曆選日期">${CAL}</button><input type="date" class="dtp" tabindex="-1" aria-hidden="true">`);
  });
}
function fill(){
  upgradeDates($('#pane'));
  $('#pane').querySelectorAll('[data-k]').forEach(el=>{
    const v=get(cur,el.dataset.k);
    if(el.dataset.date)el.value=toDisp(v);
    else if(el.type==='checkbox')el.checked=!!v;
    else if(el.type==='radio')el.checked=(String(v??'')===el.value);
    else if(el.dataset.total&&(v==null||v===''))el.value=visitSum(get(cur,el.dataset.k.replace(/\.total$/,''))||{});
    else if((v==null||v==='')&&/^(visits\.\d+)\.pw([12])m$/.test(el.dataset.k)){const pm=/^(visits\.\d+)\.pw([12])m$/.exec(el.dataset.k);el.value=pwalkM(get(cur,pm[1])||{},pm[2]);}
    else if((v==null||v==='')&&/^(mc\.pwalk\.\d+)\.dist$/.test(el.dataset.k)){const hm=/^(mc\.pwalk\.\d+)\.dist$/.exec(el.dataset.k);const hr=get(cur,hm[1])||{};el.value=pwalkDist(hr.t,hr.sp);}
    else el.value=v??'';
  });
  $('#pane').querySelectorAll('.tm').forEach(t=>{
    const m=/^(\d{1,2}):(\d{2})/.exec(get(cur,t.dataset.tm)||''),[h,mi]=t.querySelectorAll('select');
    h.value=m?pad2(+m[1]):'';mi.value=m?m[2]:'';
  });
  birthHint();totals();growAll();
}
function renderPane(stay){
  progRenderSeq++;
  cleanupProgressMedia();
  if(tab!=='progress')exitPresentMode();
  const p=$('#pane');
  if(!cur){
    if(typeof window.__xlReset==='function')window.__xlReset();
    if(Store.mode==='none')p.innerHTML=welcomeHtml();
    else if(mergeView)p.innerHTML=mergeHtml();
    else if(closedZoneView){
      const allClosed=cases.filter(c=>c.archived||c.closed||(c.serviceStatus&&c.serviceStatus!=='active'));
      const filt=closedZoneView==='all'?allClosed:allClosed.filter(c=>{
        const st=c.serviceStatus||(c.closed?'closed':'closed');
        return st===closedZoneView;
      });
      const badgeOf=c=>{
        const st=c.serviceStatus||(c.closed?'closed':'closed');
        if(st==='paused')return '<span class="badge" style="background:#fef3c7;color:#92400e;">⏸️ 暫時停止服務</span>';
        if(st==='stopped')return '<span class="badge" style="background:#fee2e2;color:#991b1b;">🛑 停止服務</span>';
        if(st==='other')return `<span class="badge" style="background:#e0f2fe;color:#075985;">✏️ ${esc(c.customStatusLabel||'其他')}</span>`;
        return '<span class="badge" style="background:#ede9fe;color:#5b21b6;">📁 結案</span>';
      };
      const fp=[['all','全部 ('+allClosed.length+')'],['paused','⏸️ 暫時停止'],['stopped','🛑 停止服務'],['closed','📁 結案'],['other','✏️ 其他']];
      p.innerHTML=`<div class="wrap"><section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div><h2 style="margin:0;">📁 結案／停服個案專區（共 ${allClosed.length} 位）</h2><p class="note" style="margin:3px 0 0;">實體檔案自動歸檔於「個案系統資料\\結案個案\\」，恢復服務後自動搬回主資料夾。</p></div>
          <button type="button" class="btn small" id="btnOpenClosedDir">📂 開啟結案個案資料夾</button>
        </div>
        <div class="pills" style="margin-bottom:10px;">
          ${fp.map(([k,l])=>`<button type="button" class="pill${closedZoneView===k?' on':''}" data-cz-f="${k}">${l}</button>`).join('')}
        </div>
        ${filt.length?`<table><tr><th>姓名</th><th style="width:60px">類別</th><th style="width:125px">服務狀態</th><th>原因與備註</th><th style="width:105px">生效日期</th><th style="width:165px">操作</th></tr>
        ${filt.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.group||'外部')}</td><td>${badgeOf(c)}</td><td>${esc(c.closeReason||'—')}${c.closeNote?`<div style="font-size:11.5px;color:var(--muted);">${esc(c.closeNote)}</div>`:''}</td><td>${esc(c.closeDate||'—')}</td><td style="white-space:nowrap;"><button type="button" class="btn xs" data-cz-open="${esc(c.id)}">👁️ 檢視</button> <button type="button" class="btn xs primary" data-cz-reactivate="${esc(c.id)}">▶️ 恢復服務</button></td></tr>`).join('')}</table>`
        :'<p class="note" style="margin:0;font-size:14px;">目前此分類沒有結案或停服個案。</p>'}
      </section></div>`;
    }
    else if(trashView)p.innerHTML=`<div class="wrap"><section class="card"><h2>🗑️ 已刪除個案留底區（共 ${trashView.length} 筆）</h2>
      ${paneMsg?`<p class="note" style="margin:0 0 10px;color:var(--accent);font-size:14px">${esc(paneMsg)}</p>`:''}
      ${trashView.length?`<table><tr><th>姓名</th><th style="width:66px">類別</th><th style="width:155px">刪除時間</th><th>刪除原因</th><th>留底檔名</th><th style="width:86px">操作</th></tr>
      ${trashView.map((t,i)=>`<tr><td><strong>${esc(t.name)}</strong></td><td>${esc(t.group)}</td><td>${esc(t.deletedAt?(d=>d.getFullYear()+'/'+pad2(d.getMonth()+1)+'/'+pad2(d.getDate())+' '+pad2(d.getHours())+':'+pad2(d.getMinutes()))(new Date(t.deletedAt)):'')}</td><td>${esc(t.deleteReason||'—')}</td><td style="font-size:12px;color:var(--muted)">${esc(t.file)}</td><td><button type="button" class="btn small primary" data-restore="${i}">↩️ 還原</button></td></tr>`).join('')}</table>`
      :'<p class="note" style="margin:0;font-size:14px">目前留底區沒有已刪除的個案。</p>'}
      <p class="note">所有刪除的個案都會完整留底於「${TRASH}」資料夾，不會永久遺失；隨時可點「↩️ 還原」移回服務名單。</p>
    </section></div>`;
    else p.innerHTML=`<div class="welcome"><h2>請從左側選擇個案</h2>${paneMsg?`<p style="color:var(--accent)">${esc(paneMsg)}</p>`:''}<p>或按「＋ 新增個案」啟動 6 步驟精靈一次建好資料。輸入的內容會自動儲存，點選「🌟 體能進步成果」頁籤即可檢視趨勢圖、雙影片對比並匯出成果圖卡與短片。</p><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;"><button type="button" class="btn primary" id="btnWelcomeManual">📖 直接看圖文操作手冊</button><button type="button" class="btn warm" id="btnWelcomeFaq">💡 第一次用嗎？點我看「我猜你會遇到的問題」</button></div></div>`;
    return;
  }
  paneMsg='';trashView=null;mergeView=null;
  migrate(cur);
  if(tab==='progress'){
    if(typeof window.__xlReset==='function')window.__xlReset();
    renderProgressPane(stay);
    return;
  }
  const keep=p.scrollTop;
  try{
    p.innerHTML=(VIEWS[tab]||viewBasic)();
    fill();p.scrollTop=stay?keep:0;
  }catch(err){
    console.error('[CasePaneBoundary]',tab,err);
    p.innerHTML=`<div class="card" style="padding:20px;border:1.5px solid #f59e0b;background:#fffbeb;color:#92400e;"><h3>⚠️ 此表單分頁顯示異常（個案資料仍安全保存）</h3><p style="margin:6px 0;">分頁：<code>${esc(tab)}</code>｜錯誤：${esc(err&&err.message||err)}</p><p class="muted">請嘗試切換其他表單分頁或重新整理。</p></div>`;
  }
  if(typeof window.__xlReset==='function')window.__xlReset();
}
function welcomeHtml(){
  const can=!!window.showDirectoryPicker;
  const hasPending=!!(pendingDir||progState.pendingVideosDir);
  const pendNames=[pendingDir?`個案資料「${pendingDir.name}」`:'',progState.pendingVideosDir?`TUG 影片「${progState.pendingVideosDir.name}」`:''].filter(Boolean).join(' 與 ');
  return `<div class="welcome">
    <h2>歡迎使用「自立賦能健康館 個案系統・體能進步成果整合版」</h2>
    <p>整合完整的個案評估紀錄與體能進步成果展示（含 TUG 雙影片同步對比、LINE 進步圖卡與並排短片匯出），所有檔案皆存在本機資料夾，完全不經過網路上傳。</p>
    ${hasPending?`<div style="margin-bottom:16px;padding:14px 16px;border-radius:12px;background:var(--accent-soft);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div><b>偵測到上次使用的資料夾</b><div style="font-size:13px;color:var(--muted)">${esc(pendNames)}（瀏覽器重開後按一次同意即可恢復連接）</div></div>
      <button class="btn primary lg" type="button" data-act="reconnect">⚡ 繼續使用上次的資料夾</button>
    </div>`:''}
    <div class="step-grid">
      <div class="step-box${Store.mode==='dir'?' ready':''}">
        <h3>1️⃣ 個案系統資料 ${Store.mode==='dir'?'✅':''}</h3>
        <p>選擇「個案系統資料」資料夾以讀取與自動儲存每位個案的完整紀錄。</p>
        <div class="row">
          ${can?`<button class="btn primary" type="button" data-act="pick">${Store.mode==='dir'?'重新選擇資料夾':'選擇「個案系統資料」'}</button>`:''}
          <button class="btn" type="button" data-act="trial">先試用（瀏覽器暫存）</button>
        </div>
      </div>
      <div class="step-box${progState.videosDir?' ready':''}">
        <h3>2️⃣ TUG 影片資料夾（選填） ${progState.videosDir?'✅':''}</h3>
        <p>選擇桌面的「TUG」資料夾，即自動配對個案歷次影片，支援並排對比與自動同步；也可稍後再從左下角連接。</p>
        <div class="row">
          ${can?`<button class="btn soft" type="button" data-act="pickVideos">${progState.videosDir?'重新選擇 TUG 資料夾':'選擇桌面「TUG」資料夾'}</button>`:''}
        </div>
      </div>
    </div>
    <div class="setup-note">
      ${can
        ?'💡 <b>即時連動</b>：在「體能測試表」修改或新增測驗後，切換到「🌟 體能進步成果」頁籤就會立刻看到最新圖表、鼓勵總結與影片成績對應。<br>💡 <b>LINE 分享</b>：可一鍵下載高解析 PNG 進步圖卡、合成 HD 雙影片對比短片，或列印 A4 彩色成果單。'
        :'⚠️ 這個瀏覽器不支援直接存到資料夾，請改用最新版 <b>Google Chrome</b> 或 <b>Microsoft Edge</b> 開啟本檔案。'}
    </div>
  </div>`;
}
function renderAll(){renderList();renderHead();renderPane();renderBanner();}
function renderBanner(){
  const b=$('#banner');
  if(Store.mode==='local'){b.hidden=false;b.innerHTML='試用模式：資料只暫存在這個瀏覽器，清除瀏覽紀錄就會消失。正式使用請連接資料夾。'+(window.showDirectoryPicker?' <button class="btn small" type="button" data-act="pick">選擇資料夾</button>':'');}
  else b.hidden=true;
  const isPersisted=(Store.mode==='dir'||Store.mode==='server');
  const isServer=(Store.mode==='server');
  $('#btnTrash').hidden=(Store.mode!=='dir');
  $('#btnMerge').hidden=(Store.mode!=='dir');
  if($('#btnFolder'))$('#btnFolder').hidden=isServer;
  if($('#btnPickVideos'))$('#btnPickVideos').hidden=isServer;
  const attBtn=$('#btnViewAtt');
  if(attBtn)attBtn.hidden=!(window.parent&&window.parent!==window);
  const editMetaBtn=$('#btnEditClientMeta');
  if(editMetaBtn)editMetaBtn.hidden=!(window.parent&&window.parent!==window);
  $('#dotCases').className='dot '+(isPersisted?'ok':(pendingDir||Store.mode==='local')?'warn':'');
  $('#lblCases').innerHTML=Store.mode==='server'
    ?`個案資料：<b>${esc(Store.serverFolderName)}</b>（自動連線）`
    :Store.mode==='dir'
    ?`個案資料：<b>${esc(Store.dir.name)}</b>`
    :Store.mode==='local'?'個案資料：<b>試用模式</b>'
    :pendingDir?`個案：<b>${esc(pendingDir.name)}</b>（待授權）`:'個案資料：尚未連接';
  $('#dotVideos').className='dot '+(progState.videosDir?'ok':progState.pendingVideosDir?'warn':'');
  $('#lblVideos').innerHTML=progState.videosDir
    ?`TUG 影片：<b>${progState.videoFolders.size} 資料夾</b>${progState.videosDir._server?'（自動連線）':''}`
    :progState.pendingVideosDir?`影片：<b>${esc(progState.pendingVideosDir.name)}</b>（待授權）`:'TUG 影片：未連接';
  updateSyncUI();
}

/* ---------- 儲存 ---------- */
let timer=null,chain=Promise.resolve(),dirty=new Set();
function setState(t,bad){const el=$('#saveState');el.textContent=t;el.classList.toggle('bad',!!bad);}
function touch(){
  if(!cur)return;dirty.add(cur.id);setState('輸入中…');
  clearTimeout(timer);timer=setTimeout(flush,600);
}
function flush(){
  clearTimeout(timer);
  const ids=[...dirty];dirty.clear();
  for(const id of ids){
    const c=cases.find(x=>x.id===id);if(!c)continue;
    c.updatedAt=new Date().toISOString();
    const s=JSON.parse(JSON.stringify(c));
    chain=chain.then(()=>Store.save(s)).then(()=>{
      const d=new Date();setState('已儲存 '+pad2(d.getHours())+':'+pad2(d.getMinutes()));
      if(window.parent&&window.parent!==window){
        window.parent.postMessage({type:'case-saved',id:s.id,name:s.name||'',group:s.group||'',lead:get(s,'mc.lead')||''},'*');
      }
    }).catch(e=>{dirty.add(id);setState('儲存失敗：'+(e&&e.message||e)+'（請重新選擇資料夾）',true);});
  }
}

/* ---------- 復原上一步 ---------- */
// 每個動作（刪除、新增、點選、開始編輯某一格）之前先記下個案內容，最多保留 50 步；重新整理頁面後清空
const undoStack={};
const J=c=>JSON.stringify(c,(k,v)=>k==='updatedAt'?undefined:v);
function updUndo(){const b=$('#btnUndo');if(b)b.disabled=!(cur&&undoStack[cur.id]&&undoStack[cur.id].length);}
function snap(){
  if(!cur)return;
  const st=undoStack[cur.id]||(undoStack[cur.id]=[]),j=J(cur);
  if(st[st.length-1]!==j){st.push(j);if(st.length>50)st.shift();}
  updUndo();
}
function undo(){
  if(!cur)return;
  clearTimeout(timer);
  const st=undoStack[cur.id]||[],now=J(cur);let j=null;
  while(st.length){const t=st.pop();if(t!==now){j=t;break;}}
  if(j){
    const old=JSON.parse(j);
    Object.keys(cur).forEach(k=>delete cur[k]);Object.assign(cur,old);
    dirty.add(cur.id);flush();renderList();renderHead();renderPane(true);setState('已復原上一步');
  }else setState('沒有可以復原的動作');
  updUndo();
}

/* ---------- 資料夾 ---------- */
async function useDir(h){
  Store.mode='dir';Store.dir=h;pendingDir=null;
  try{await idbSet('dir',h);}catch(e){}
  try{ // 把試用模式輸入過的個案搬進資料夾（不覆蓋已有的檔案）
    const local=Object.values(JSON.parse(localStorage.getItem(LS_KEY)||'{}'));
    if(local.length){
      const have=new Set((await Store.list()).map(c=>c.id));
      for(const c of local)if(!have.has(c.id))await Store.save(c);
      localStorage.removeItem(LS_KEY);
    }
  }catch(e){console.warn(e);}
  cases=await Store.list();cases.forEach(migrate);
  cur=cur?cases.find(c=>c.id===cur.id)||null:null;
  setState('');renderAll();
}
async function pickDir(){
  try{const h=await window.showDirectoryPicker({mode:'readwrite'});await useDir(h);toast(`已讀取 ${cases.length} 位個案資料`);}
  catch(e){if(e&&e.name!=='AbortError')setState('無法使用這個資料夾：'+e.message,true);}
}
async function reconnect(){
  try{
    // 先連續取得資料夾權限，避免讀取檔案耗時導致瀏覽器使用者手勢過期
    const pd=pendingDir,pv=progState.pendingVideosDir;
    let okD=false,okV=false;
    if(pd)okD=(await pd.requestPermission({mode:'readwrite'})==='granted');
    if(pv)okV=(await pv.requestPermission({mode:'read'})==='granted');
    if(okD)await useDir(pd);
    if(okV)await connectVideosDir(pv);
    if(okD||okV)toast('已重新連接上次的資料夾');
  }catch(e){setState('無法連接資料夾：'+e.message,true);}
}
async function reconnectVideosOnly(){
  try{
    const pv=progState.pendingVideosDir;
    if(pv&&await pv.requestPermission({mode:'read'})==='granted'){
      await connectVideosDir(pv);
      toast(`已重新連接 TUG 資料夾（${progState.videoFolders.size} 個個案資料夾）`);
    }
  }catch(e){toast('無法連接 TUG 資料夾，請按「選擇」重新指定');}
}
async function useTrial(){Store.mode='local';cases=await Store.list();cases.forEach(migrate);renderAll();}


/* ---------- 匯出 Excel（不需連網，檔案直接在瀏覽器產生） ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function zipStore(files){ // files: [[name, Uint8Array]]，不壓縮
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
  for(const [name,data] of files){
    const nm=enc.encode(name),crc=crc32(data);
    const head=[0x50,0x4B,3,4,...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nm.length),...u16(0)];
    parts.push(new Uint8Array(head),nm,data);
    cen.push(new Uint8Array([0x50,0x4B,1,2,...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nm.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nm);
    off+=head.length+nm.length+data.length;
  }
  const clen=cen.reduce((a,b)=>a+b.length,0);
  const end=new Uint8Array([0x50,0x4B,5,6,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(clen),...u32(off),...u16(0)]);
  return new Blob([...parts,...cen,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const xesc=v=>String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26;}return s;};
// sheets: [{name, rows:[[值 | {v,s}]], cols:[欄寬], freeze:凍結列數}]；s：1=標題格 2=區段標題
function buildXlsx(sheets){
  const enc=new TextEncoder(),X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const used=new Set(),names=sheets.map((sh,i)=>{let n=String(sh.name).replace(/[\[\]:*?\/\\]/g,'－').slice(0,31)||('工作表'+(i+1));while(used.has(n))n=n.slice(0,28)+'_'+(i+1);used.add(n);return n;});
  const files=[];
  files.push(['[Content_Types].xml',X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>']);
  files.push(['_rels/.rels',X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
  files.push(['xl/workbook.xml',X+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+names.map((n,i)=>`<sheet name="${xesc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>']);
  files.push(['xl/_rels/workbook.xml.rels',X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`]);
  files.push(['xl/styles.xml',X+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="11"/><name val="Microsoft JhengHei"/></font><font><b/><sz val="12"/><color rgb="FF1F6F5C"/><name val="Microsoft JhengHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2F0EC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB5BFBB"/></left><right style="thin"><color rgb="FFB5BFBB"/></right><top style="thin"><color rgb="FFB5BFBB"/></top><bottom style="thin"><color rgb="FFB5BFBB"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']);
  sheets.forEach((sh,i)=>{
    let x=X+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    x+='<sheetViews><sheetView workbookViewId="0">'+(sh.freeze?`<pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze+1}" activePane="bottomLeft" state="frozen"/>`:'')+'</sheetView></sheetViews>';
    if(sh.cols&&sh.cols.length)x+='<cols>'+sh.cols.map((w,j)=>`<col min="${j+1}" max="${j+1}" width="${w}" customWidth="1"/>`).join('')+'</cols>';
    x+='<sheetData>';
    sh.rows.forEach((row,r)=>{
      let cells='';
      row.forEach((cell,c)=>{
        let v=cell,st=0;
        if(cell&&typeof cell==='object'){v=cell.v;st=cell.s||0;}
        if(v==null||v===''){if(st===1)cells+=`<c r="${colName(c)}${r+1}" s="1"/>`;return;}
        const ref=colName(c)+(r+1);
        if(typeof v==='number'&&isFinite(v))cells+=`<c r="${ref}" s="${st}"><v>${v}</v></c>`;
        else cells+=`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xesc(v===true?'✓':v)}</t></is></c>`;
      });
      x+=`<row r="${r+1}">${cells}</row>`;
    });
    x+='</sheetData></worksheet>';
    files.push([`xl/worksheets/sheet${i+1}.xml`,x]);
  });
  return zipStore(files.map(([n,t])=>[n,enc.encode(t)]));
}
async function saveBlob(blob,name,category='個案Excel'){
  if(IS_SERVER_HOST){
    try{
      const r=await fetch(`/api/save-export?category=${encodeURIComponent(category)}&fileName=${encodeURIComponent(name)}&openFolder=1`,{
        method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob
      });
      const j=await r.json();
      if(!r.ok||!j.ok)throw new Error(j.error||'匯出失敗');
      toast(`✅ 已匯出至「桌面\\【個案系統】\\匯出報表\\${category}\\${j.fileName}」`);
      return true;
    }catch(e){console.error(e);toast('伺服器匯出失敗：'+e.message);}
  }
  if(window.showSaveFilePicker){
    try{
      const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:'Excel 活頁簿',accept:{'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['.xlsx']}}]});
      const w=await h.createWritable();await w.write(blob);await w.close();return true;
    }catch(e){if(e&&e.name==='AbortError')return false;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return true;
}
/* 匯出用的資料整理 */
const NV=v=>{const n=num(v);return n==null?(v??''):n;};
const HR=(...a)=>a.map(v=>({v,s:1}));
const SEC=t=>[{v:t,s:2}];
const KV=(l,v)=>[{v:l,s:1},v??''];
const DS=d=>(d||'').replace(/-/g,'/');
const stamp=()=>todayStr().replace(/-/g,'');
const statusOf=c=>c.closed?'結案':c.archived?'封存':'使用中';
const schedText=c=>DAYS.map((d,i)=>[(c.sched||{})['d'+(i+1)+'am']?d+'上午':'',(c.sched||{})['d'+(i+1)+'pm']?d+'下午':'']).flat().filter(Boolean).join('、');
const scoreOf=(a,key,n)=>{let s=0,k=0;for(let i=0;i<n;i++){const v=num(a&&a[key]&&a[key].s&&a[key].s[i]);if(v!=null){s+=v;k++;}}return k?s:null;};
function derivedOf(c){ // 與評價表相同的採用值：第 1 次取較差、之後取較佳
  const fs=(c.fit||[]).map(f=>f||{});
  return fs.map((f,i)=>{
    const pick=(a,b,low)=>{const v=[num(a),num(b)].filter(x=>x!=null);if(!v.length)return null;const mn=Math.min(...v),mx=Math.max(...v);return i===0?(low?mx:mn):(low?mn:mx);};
    return {date:f.date||'',height:num(f.height),weight:num(f.weight),bmi:bmiOf(f),tug:pick(f.tug1,f.tug2,true),m5:pick(f.m51,f.m52,true),cs:num(f.cs10),fr:pick(f.fr1,f.fr2,false),aid:f.aid||''};
  });
}
function caseSheets(c){
  const g=p=>get(c,p)??'',L=(p)=>(get(c,p)||[]).map(x=>x||{}),out=[],age=ageOf(c.birth);
  let r=[SEC('表單資訊'),KV('類別',g('group')),KV('初次使用日',DS(g('firstUse'))),KV('表格製作日（更新日）',DS(g('formDate'))),KV('製表者',g('author')),KV('狀態',statusOf(c)),KV('主責',g('mc.lead')),[],
    SEC('個案'),KV('姓名',g('name')),KV('性別',g('sex')),KV('CMS',NV(g('cms'))),KV('失智程度',g('dementia')),KV('身心障礙等',g('disability')),KV('出生年月日（民國）',g('birth')),KV('年齡',age==null?'':age),[],
    SEC('聯絡資訊'),KV('通訊地址',g('addr')),KV('戶籍地址',g('regAddr')),KV('身高 cm',NV(g('height'))),KV('體重 kg',NV(g('weight'))),KV('身分證字號',g('idNo')),KV('市話 TEL',g('tel')),KV('手機電話',g('mobile')),KV('語言',g('lang')),[],
    SEC('生活背景'),KV('生活背景．使用服務經過',g('background')),KV('興趣、休閒活動等',g('hobby')),[],
    SEC('緊急聯絡人'),HR('姓名','稱謂','TEL','手機'),...L('ec').filter(e=>e.name||e.rel||e.tel||e.mobile).map(e=>[e.name||'',e.rel||'',e.tel||'',e.mobile||'']),[],
    SEC('聽力・視力・偏癱'),KV('聽力（左）',g('hearL')),KV('聽力（右）',g('hearR')),KV('視力（左）',g('eyeL')),KV('視力（右）',g('eyeR')),KV('偏癱有無',g('hemi')),[],
    SEC('影像／肖像權使用・契約'),KV('姓名',g('pub.name')),KV('相片',g('pub.photo')),KV('影像',g('pub.video')),KV('簽約日',DS(g('signDate'))),KV('契約更新日',DS(g('renewDate'))),KV('其它',g('other'))];
  out.push({name:'基本資料表',rows:r,cols:[24,46,16,18]});
  r=[SEC('服務使用狀況'),HR('星期','使用時段 上午','使用時段 下午','其它服務 上午','其它服務 下午'),...DAYS.map((d,i)=>[d,g(`sched.d${i+1}am`)?'○':'',g(`sched.d${i+1}pm`)?'○':'',g(`osched.d${i+1}am`),g(`osched.d${i+1}pm`)]),[],
    SEC('日常生活'),KV('日常生活作息概況（含每日水分攝取量）',g('daily')),KV('備註事項',g('ivNote')),[],
    SEC('目前．過往疾病史及病程'),HR('年月日','疾病名','病程','醫療院所','主治醫師．負責醫師．備註'),...L('dis').filter(d=>Object.values(d).some(Boolean)).map(d=>[d.date||'',d.name||'',d.course||'',d.hosp||'',d.doc||'']),[],
    SEC('使用時的注意事項'),KV('移動方式（室內）',g('move.in')),KV('移動方式（室外）',g('move.out')),KV('水分（限制有無）',g('water')),KV('點心（是否提供）',g('snack')),KV('風險管理（移位等）',g('risk')),KV('協助如廁（尿意等）',g('toilet')),KV('認知功能',g('cog')),KV('藥物服用',g('med')),KV('接送',g('pickup')),KV('備註',g('note')),[],
    SEC('疼痛部位・疼痛種類'),HR('標記編號','種類','說明'),...L('painMarks').map((m,i)=>[i+1,m.type||'',m.note||'']),KV('其他疼痛說明',g('pain')),[],
    SEC('待解決／改善問題與目標相關事項．註記'),KV('內容',g('issues'))];
  out.push({name:'生活概況・既往歷',rows:r,cols:[26,30,22,22,30]});
  const as=L('as');
  const blk=(title,list,key,nk)=>[SEC(title),[{v:'項目',s:1},...as.flatMap((a,i)=>HR(`第 ${i+1} 次 分數`,'選項內容',nk==='d'?'詳細狀況':'備註'))],
    ...list.map(([nm,opts],j)=>[{v:nm,s:1},...as.flatMap(a=>{const sc=a[key]&&a[key].s&&a[key].s[j];const o=opts.find(o=>String(o[0])===String(sc));return [NV(sc),o?o[1]:'',(a[key]&&a[key][nk]&&a[key][nk][j])||''];})]),
    [{v:'合計',s:1},...as.flatMap(a=>[scoreOf(a,key,list.length)??'','',''])],[]];
  r=[[{v:'評估日',s:1},...as.flatMap(a=>[DS(a.date),'',''])],[{v:'評估者',s:1},...as.flatMap(a=>[a.by||'','',''])],[],...blk('ADL 日常生活活動評量',ADL,'adl','d'),...blk('IADL 工具性日常生活活動評量',IADL,'iadl','n')];
  out.push({name:'ADL・IADL 評估表',rows:r,cols:[20,...as.flatMap(()=>[10,40,24])]});
  const fs=L('fit');
  const one=(l,k,nv)=>[{v:l,s:1},...fs.flatMap(f=>[nv?NV(f[k]):(k==='date'?DS(f[k]):f[k]||''),''])];
  const two=(l,a,b,nv)=>[{v:l,s:1},...fs.flatMap(f=>[nv?NV(f[a]):f[a]||'',nv?NV(f[b]):f[b]||''])];
  r=[[{v:'',s:1},...fs.flatMap((_,i)=>HR(`第 ${i+1} 次（第 1 回）`,`第 ${i+1} 次（第 2 回）`))],one('測驗日','date'),one('身高 cm','height',1),one('體重 kg','weight',1),[{v:'BMI',s:1},...fs.flatMap(f=>[bmiOf(f)??'',''])],one('備註','note'),
    SEC('TUG'),two('秒','tug1','tug2',1),one('折返方向','tugDir'),two('方法','tugM1','tugM2'),one('備註','tugNote'),
    SEC('CS-10'),one('次','cs10',1),one('備註','csNote'),
    SEC('5M 步行'),two('秒','m51','m52',1),two('方法','m5M1','m5M2'),one('備註','m5Note'),
    SEC('FR'),two('cm','fr1','fr2',1),two('方法','frH1','frH2'),one('備註','frNote')];
  out.push({name:'體能測試表',rows:r,cols:[14,...fs.flatMap(()=>[18,18])],freeze:1});
  const d=derivedOf(c);
  const er=(l,k)=>[{v:l,s:1},...d.map(x=>k==='date'?DS(x.date):(x[k]??''))];
  r=[[{v:'',s:1},...d.map((_,i)=>({v:`第 ${i+1} 次`,s:1}))],er('日期','date'),er('BMI','bmi'),er('TUG（秒）步行','tug'),er('5m 步行','m5'),er('CS10','cs'),er('FR（cm）平衡','fr'),er('備註（步行輔具等）','aid'),[],
    ['＊TUG 數值下降表示有改善。每次測 2 回的項目，第 1 次取較差成績，第 2 次之後取較佳成績。'],[],
    SEC('巴氏量表'),[{v:'',s:1},...as.map((_,i)=>({v:`第 ${i+1} 次`,s:1}))],[{v:'評估日',s:1},...as.map(a=>DS(a.date))],[{v:'巴氏量表（ADL 合計）',s:1},...as.map(a=>scoreOf(a,'adl',ADL.length)??'')],[{v:'備註',s:1},...as.map(a=>a.biNote||'')]];
  out.push({name:'評價表',rows:r,cols:[22,...Array.from({length:Math.max(d.length,as.length)},()=>16)]});
  const goals=k=>L('ev.'+k).filter(x=>x.text||x.set||x.due).map((x,i)=>[i+1,x.text||'',DS(x.set),DS(x.due)]);
  r=[SEC('短期目標'),HR('編號','目標內容','目標設定日期','預計達成（年月）'),...goals('short'),[],SEC('長期目標'),HR('編號','目標內容','目標設定日期','預計達成（年月）'),...goals('long'),[],
    SEC('複評結果'),HR('次別','複評日期','複評結果','有無計畫、目標變更','報告使用計畫・目標達成狀況'),...L('reviews').filter(x=>Object.values(x).some(Boolean)).map((x,i)=>[i+1,DS(x.date),x.result||'',x.changed||'',x.report||''])];
  out.push({name:'賦能目標・複評',rows:r,cols:[10,50,18,22,50]});
  r=[KV('主責',g('mc.lead')),[]];
  for(const m of MACH){
    r.push(SEC(m.t));
    for(const [l,f] of m.f)r.push(KV(l,g(`mc.${m.k}.${f}`)));
    r.push(KV('備註',g(`mc.${m.k}.note`)));
    const w=L(`mc.${m.k}.w`).filter(x=>x.d||x.v);
    if(w.length){r.push([{v:'日期',s:1},...w.map(x=>DS(x.d))]);r.push([{v:'負重',s:1},...w.map(x=>NV(x.v))]);}
    r.push([]);
  }
  const pw=L('mc.pwalk').filter(x=>x.d||x.sp||x.t||x.dist),gl=L('mc.goal').filter(x=>x.d||x.dist);
  r.push(SEC('Ｐ-Walk'),[{v:'日期',s:1},...pw.map(x=>DS(x.d))],[{v:'速度',s:1},...pw.map(x=>NV(x.sp))],[{v:'時間',s:1},...pw.map(x=>NV(x.t))],[{v:'距離(m)',s:1},...pw.map(x=>NV((x.dist!=null&&x.dist!=='')?x.dist:pwalkDist(x.t,x.sp)))],[],
    SEC('步行目標距離'),[{v:'日期',s:1},...gl.map(x=>DS(x.d))],[{v:'距離',s:1},...gl.map(x=>NV(x.dist))],KV('注意事項',g('mc.goalNote')),[],
    SEC('室外步行・自主練習'),KV('步行方法',g('mc.out.method')),KV('注意事項',g('mc.out.note')),KV('自主練習 內容',g('mc.self')),[],
    SEC('運動中的注意事項'),KV('內容',g('mc.caution')),[],SEC('其它訓練內容'),KV('內容',g('mc.content')));
  out.push({name:'器材設定表',rows:r,cols:[22,26,14,14,14,14,14,14]});
  const vs=L('visits').filter(v=>v.date||Object.keys(v).length>1).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  const wd=s=>{const t=new Date(s+'T00:00');return isNaN(t)?'':'日一二三四五六'[t.getDay()];};
  r=[HR('日期','星期','到達時間','體溫 ℃','血壓 ①','血壓 ②','脈膊','水分攝取量 cc','身體狀況','身體狀況說明','排尿','排便',...REC_M.flatMap(([l])=>[l+' ①',l+' ②']),'P-walk(1) 時間(分)','P-walk(1) 速度','P-walk(1) 距離 m','P-walk(2) 時間(分)','P-walk(2) 速度','P-walk(2) 距離 m','室外步行 m','室內步行 m','步行總距離 m','團體體操','特別註記事項'),
    ...vs.map(v=>[DS(v.date),wd(v.date),v.arr||'',NV(v.temp),v.bp1||'',v.bp2||'',NV(v.pulse),NV(v.water),v.cond||'',v.condNote||'',v.pee||'',v.poo||'',...REC_M.flatMap(([,k])=>[NV(v['m_'+k+'_a']),NV(v['m_'+k+'_b'])]),NV(v.pw1t),NV(v.pw1s),NV(pwalkM(v,1)),NV(v.pw2t),NV(v.pw2s),NV(pwalkM(v,2)),NV(v.out),NV(v.in),NV((v.total==null||v.total==='')?visitSum(v):v.total),v.gym?'✓':'',v.note||''])];
  out.push({name:'賦能活動實施紀錄表',rows:r,cols:[12,6,10,8,10,10,8,12,10,18,8,8,...REC_M.flatMap(()=>[11,11]),12,12,12,12,12,12,10,10,12,8,36],freeze:1});
  r=[HR('日期','時間','事由','後續追蹤'),...L('events').filter(e=>Object.values(e).some(Boolean)).map(e=>[DS(e.date),e.time||'',e.what||'',e.follow||''])];
  out.push({name:'特殊事件紀錄表',rows:r,cols:[14,10,50,50],freeze:1});
  const ab=k=>AB[k].filter((_,i)=>(g('ab.'+k)||[])[i]).join('\n');
  r=[SEC('訪談資訊'),KV('訪談日',DS(g('iv.date'))),KV('訪談人員',g('iv.by')),KV('訪談人員職業別',g('iv.job')),[],
    SEC('身體基本狀況評估'),KV('移位能力',ab('move')),KV('理解力',ab('understand')),KV('步行能力',ab('walk')),KV('表達能力',ab('express')),KV('備註',g('abNote')),[],
    SEC('危險意識與行為風險'),KV('有跌倒風險又曾在未被邀請或指示下，自行站起或嘗試站起',g('fallRisk')),[],
    SEC('主治醫師是否開出「活動限制」指示'),KV('1.「洗澡」的限制',g('lim.bath')),KV('2. 上下樓梯的限制',g('lim.stairs')),KV('3. 散步的限制',g('lim.walk')),KV('4. 其他限制',g('lim.other')),KV('其他限制內容',g('lim.otherText')),[],
    SEC('最近 6 個月內有無發作'),KV('1. 心臟病發作',g('att.heart')),KV('2. 腦中風發作',g('att.stroke')),KV('3. 其他',g('att.other')),KV('其他發作內容',g('att.otherText'))];
  out.push({name:'收案基準表',rows:r,cols:[34,50]});
  return out;
}
function summarySheets(list){
  const cs=[...list].sort((a,b)=>((a.group==='行愛')-(b.group==='行愛'))||((!!a.archived)-(!!b.archived))||(a.name||'').localeCompare(b.name||'','zh-Hant'));
  const D=cs.map(derivedOf),maxN=Math.min(8,Math.max(1,...D.map(d=>d.length)));
  const goalTxt=(c,k)=>(get(c,'ev.'+k)||[]).filter(x=>x&&x.text).map((x,i)=>CIRC[i]+x.text).join('\n');
  let r=[HR('類別','姓名','狀態','主責','性別','出生年月日（民國）','年齡','CMS','失智程度','身心障礙等','初次使用日','身分證字號','手機電話','通訊地址','使用時段','ADL 評估次數','ADL 第 1 次','ADL 最近一次','IADL 最近一次','體能測試次數',
      ...Array.from({length:maxN},(_,i)=>[`第${i+1}次 日期`,`第${i+1}次 TUG`,`第${i+1}次 5M`,`第${i+1}次 CS10`,`第${i+1}次 FR`,`第${i+1}次 BMI`,`第${i+1}次 輔具備註`]).flat(),'短期目標','長期目標')];
  cs.forEach((c,ci)=>{
    const as=(c.as||[]).filter(a=>a&&scoreOf(a,'adl',ADL.length)!=null),d=D[ci],age=ageOf(c.birth),last=as[as.length-1];
    const nfit=(c.fit||[]).filter(f=>f&&['tug1','tug2','cs10','m51','m52','fr1','fr2'].some(k=>f[k]!=null&&f[k]!=='')).length;
    r.push([c.group||'',c.name||'',statusOf(c),get(c,'mc.lead')||'',c.sex||'',c.birth||'',age==null?'':age,NV(c.cms),c.dementia||'',c.disability||'',DS(c.firstUse),c.idNo||'',c.mobile||c.tel||'',c.addr||'',schedText(c),as.length||'',
      as[0]?scoreOf(as[0],'adl',ADL.length):'',last?scoreOf(last,'adl',ADL.length):'',last?(scoreOf(last,'iadl',IADL.length)??''):'',nfit||'',
      ...Array.from({length:maxN},(_,i)=>{const x=d[i]||{};return [DS(x.date),x.tug??'',x.m5??'',x.cs??'',x.fr??'',x.bmi??'',x.aid||''];}).flat(),goalTxt(c,'short'),goalTxt(c,'long')]);
  });
  const out=[{name:'個案總表',rows:r,cols:[8,12,8,10,6,14,6,6,10,14,12,13,14,34,20,8,8,8,8,8,...Array.from({length:maxN},()=>[12,8,8,8,8,8,14]).flat(),40,40],freeze:1}];
  r=[HR('類別','姓名','狀態','次別','測驗日','身高 cm','體重 kg','BMI','TUG 第1回','TUG 第2回','TUG 採用值','TUG 方法1','TUG 方法2','CS-10','5M 第1回','5M 第2回','5M 採用值','5M 方法1','5M 方法2','FR 第1回','FR 第2回','FR 採用值','FR 方法1','FR 方法2','備註')];
  cs.forEach((c,ci)=>(c.fit||[]).forEach((f,i)=>{
    if(!f||!Object.keys(f).some(k=>f[k]!=null&&f[k]!==''))return;const x=D[ci][i]||{};
    r.push([c.group||'',c.name||'',statusOf(c),i+1,DS(f.date),NV(f.height),NV(f.weight),x.bmi??'',NV(f.tug1),NV(f.tug2),x.tug??'',f.tugM1||'',f.tugM2||'',NV(f.cs10),NV(f.m51),NV(f.m52),x.m5??'',f.m5M1||'',f.m5M2||'',NV(f.fr1),NV(f.fr2),x.fr??'',f.frH1||'',f.frH2||'',[f.note,f.tugNote,f.csNote,f.m5Note,f.frNote,f.aid].filter(Boolean).join('／')]);
  }));
  out.push({name:'體能測試明細',rows:r,cols:[8,12,8,6,12,8,8,8,10,10,10,12,12,8,10,10,10,12,12,10,10,10,10,10,36],freeze:1});
  r=[HR('類別','姓名','狀態','次別','評估日','評估者',...ADL.map(a=>a[0]),'ADL 合計',...IADL.map(a=>a[0]),'IADL 合計')];
  cs.forEach(c=>(c.as||[]).forEach((a,i)=>{
    if(!a||(scoreOf(a,'adl',ADL.length)==null&&scoreOf(a,'iadl',IADL.length)==null))return;
    r.push([c.group||'',c.name||'',statusOf(c),i+1,DS(a.date),a.by||'',...ADL.map((_,j)=>NV(a.adl&&a.adl.s&&a.adl.s[j])),scoreOf(a,'adl',ADL.length)??'',...IADL.map((_,j)=>NV(a.iadl&&a.iadl.s&&a.iadl.s[j])),scoreOf(a,'iadl',IADL.length)??'']);
  }));
  out.push({name:'ADL・IADL 明細',rows:r,cols:[8,12,8,6,12,10,...ADL.map(()=>9),10,...IADL.map(()=>9),10],freeze:1});
  return out;
}

/* ---------- 合併另一台電腦的資料 ---------- */
const fmtT=iso=>{if(!iso)return '（未修改過）';const d=new Date(iso);return isNaN(d)?'':d.getFullYear()+'/'+pad2(d.getMonth()+1)+'/'+pad2(d.getDate())+' '+pad2(d.getHours())+':'+pad2(d.getMinutes());};
const M_ST={both:['兩邊都改過',0],new:['對方新增',1],newer:['對方較新',2],unknown:['內容不同，無法判斷新舊',3],older:['這台較新',4],deleted:['這台已刪除',5]};
async function openMerge(){
  if(Store.mode!=='dir'&&Store.mode!=='server')return;
  let h;try{h=await window.showDirectoryPicker({mode:'read'});}catch(e){return;}
  flush();await chain;cur=null;trashView=null;mergeView=null;paneMsg='';
  try{
    if(h.isSameEntry&&await h.isSameEntry(Store.dir)){paneMsg='選到的是這台電腦正在使用的資料夾。請選另一台電腦（或隨身碟）上的「個案系統資料」資料夾。';renderAll();return;}
    const byId={};let bad=0;
    for await(const [name,fh] of h.entries()){
      if(fh.kind!=='file'||!/^case_.+\.json$/.test(name))continue;
      try{const c=JSON.parse(await (await fh.getFile()).text());if(!c||!c.id){bad++;continue;}delete c.deletedAt;migrate(c);
        if(!byId[c.id]||(byId[c.id].updatedAt||'')<(c.updatedAt||''))byId[c.id]=c;}catch(e){bad++;}
    }
    const src=Object.values(byId);
    const trashIds=new Set((await Store.listTrash()).map(t=>t.id)),last=await Store.readSync();
    cases.forEach(migrate);
    let same=0;const rows=[];
    for(const c of src){
      const mine=cases.find(x=>x.id===c.id);
      if(!mine){rows.push(trashIds.has(c.id)?{c,st:'deleted',checked:false}:{c,st:'new',checked:true});continue;}
      if(J(mine)===J(c)){same++;continue;}
      const a=mine.updatedAt||'',b=c.updatedAt||'';
      let st=(!a&&!b)?'unknown':(b>a?'newer':'older');
      const checked=st==='newer';
      if(last&&a>last&&b>last)st='both';
      rows.push({c,mine,st,checked});
    }
    rows.sort((x,y)=>M_ST[x.st][1]-M_ST[y.st][1]||(x.c.name||'').localeCompare(y.c.name||'','zh-Hant'));
    mergeView={src:h.name,total:src.length,same,bad,rows,onlyHere:cases.filter(x=>!byId[x.id]).length};
  }catch(e){console.error(e);paneMsg='讀取資料夾失敗：'+(e&&e.message||e);}
  renderAll();
}
function mergeHtml(){
  const m=mergeView,n=m.rows.filter(r=>r.checked).length;
  const cnt=k=>m.rows.filter(r=>r.st===k).length;
  return `<div class="wrap"><section class="card"><h2>合併另一台電腦的資料</h2>
    <p style="margin:0 0 10px">來源資料夾「<b>${esc(m.src)}</b>」共 ${m.total} 位個案：內容相同 ${m.same} 位、對方新增 ${cnt('new')} 位、對方較新 ${cnt('newer')} 位、這台較新 ${cnt('older')} 位${cnt('both')?`、<b style="color:var(--bad)">兩邊都改過 ${cnt('both')} 位</b>`:''}${cnt('unknown')?`、無法判斷 ${cnt('unknown')} 位`:''}${cnt('deleted')?`、這台已刪除 ${cnt('deleted')} 位`:''}。${m.onlyHere?`另有 ${m.onlyHere} 位只在這台電腦，不受影響。`:''}${m.bad?`有 ${m.bad} 個檔案讀不出來，已略過。`:''}</p>
    ${m.rows.length?`<table><tr><th style="width:56px;text-align:center">帶入</th><th>姓名</th><th style="width:90px">主責</th><th style="width:170px">狀況</th><th style="width:150px">這台的修改時間</th><th style="width:150px">對方的修改時間</th></tr>
    ${m.rows.map((r,i)=>`<tr><td><input type="checkbox" data-mi="${i}" ${r.checked?'checked':''} aria-label="帶入 ${esc(r.c.name||'')}"></td><td>${esc(r.c.name||'（未命名）')}</td><td>${esc(get(r.c,'mc.lead')||'')}</td><td${r.st==='both'||r.st==='unknown'?' style="color:var(--bad);font-weight:700"':''}>${M_ST[r.st][0]}</td><td>${r.mine?fmtT(r.mine.updatedAt):'—'}</td><td>${fmtT(r.c.updatedAt)}</td></tr>`).join('')}</table>
    <p style="margin:14px 0 0;display:flex;gap:10px;align-items:center"><button class="btn primary" type="button" id="mergeApply" ${n?'':'disabled'}>帶入勾選的 <span id="mergeN">${n}</span> 位</button><button class="btn" type="button" id="mergeCancel">取消</button></p>`
    :`<p style="margin:0 0 12px;color:var(--accent)">兩邊的資料一樣，沒有需要帶入的個案。</p><p style="margin:0"><button class="btn" type="button" id="mergeCancel">關閉</button></p>`}
    <p class="note">預設只勾選「對方新增」和「對方較新」的個案；可以自行勾選或取消。帶入時，這台被取代的舊版本會先存一份到「${BACKUP}」資料夾。「兩邊都改過」的個案只能留一份，請確認要留哪一邊再勾選。</p>
  </section></div>`;
}
async function applyMerge(){
  const pick=mergeView.rows.filter(r=>r.checked);if(!pick.length)return;
  $('#mergeApply').disabled=true;
  let upd=0,add=0;
  try{
    for(const r of pick){
      const i=cases.findIndex(x=>x.id===r.c.id);
      if(i>=0){await Store.backup(cases[i]);cases[i]=r.c;delete undoStack[r.c.id];dirty.delete(r.c.id);upd++;}
      else{cases.push(r.c);add++;}
      await Store.save(r.c);
    }
    await Store.writeSync();
    mergeView=null;paneMsg=`合併完成：更新 ${upd} 位、新增 ${add} 位。`+(upd?`被取代的舊版本已存到「${BACKUP}」資料夾。`:'');
  }catch(e){console.error(e);mergeView=null;paneMsg=`合併中斷：${e&&e.message||e}。已完成更新 ${upd} 位、新增 ${add} 位，請再合併一次。`;}
  renderAll();
}

/* ---------- 事件 ---------- */
document.addEventListener('click',e=>{
  const act=e.target.closest('[data-act]');
  if(act){({pick:pickDir,reconnect,trial:useTrial,pickVideos:pickVideosDir,reconnectVideos:reconnectVideosOnly})[act.dataset.act]?.();return;}
  if(e.target.closest('#mergeApply')){applyMerge();return;}
  if(e.target.closest('#mergeCancel')){mergeView=null;paneMsg='';renderAll();return;}
  const rs=e.target.closest('[data-restore]');
  if(rs&&trashView){
    const t=trashView[+rs.dataset.restore];rs.disabled=true;
    Store.restore(t.file).then(c=>{migrate(c);cases.push(c);return openTrash(`已還原「${c.name||'（未命名）'}」，已回到左側名單。`);})
      .catch(err=>{console.error(err);openTrash('還原失敗：'+(err&&err.message||err));});
    return;
  }
  const cs=e.target.closest('.case');
  if(cs){
    flush();trashView=null;closedZoneView=null;mergeView=null;paneMsg='';
    cur=cases.find(c=>c.id===cs.dataset.id)||null;
    adlIdx=1e9;
    progState.rotL=0;progState.rotR=0;progState.showOtherVideos=false;progState._lastRenderedId=null;
    renderAll();return;
  }
  const tb=e.target.closest('.tab');
  if(tb){tab=tb.dataset.tab;renderHead();renderPane();return;}
});
document.addEventListener('keydown',e=>{
  if(wrapState.open){
    if(e.key==='Escape'){closeWrapped();return;}
    if(e.key==='ArrowRight'){showWrapSlide(wrapState.idx+1);return;}
    if(e.key==='ArrowLeft'){showWrapSlide(wrapState.idx-1);return;}
    if(e.key===' '&&!(e.target&&/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName))){e.preventDefault();setWrapPaused(!wrapState.paused);return;}
    return;
  }
  if(e.key==='Escape'&&document.body.classList.contains('present')){exitPresentMode();}
});
$('#btnFolder').addEventListener('click',()=>window.showDirectoryPicker?pickDir():useTrial());
$('#btnPickVideos').addEventListener('click',pickVideosDir);
$('#btnReload').addEventListener('click',()=>checkVideoSync(false));
$('#chkAutoSync').addEventListener('change',e=>{
  progState.autoSync=e.target.checked;
  setupVideoAutoSync();
  if(progState.autoSync)checkVideoSync(true);
});
$('#btnApplySync').addEventListener('click',async()=>{
  $('#syncNotice').hidden=true;
  progState._lastRenderedId=null;
  if(tab==='progress'&&cur)await renderProgressPane();
  toast('已套用最新影片');
});
$('#btnDismissSync').addEventListener('click',()=>{$('#syncNotice').hidden=true;});
window.addEventListener('focus',()=>{if(progState.autoSync&&progState.videosDir)checkVideoSync(true);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&progState.autoSync&&progState.videosDir)checkVideoSync(true);});

$('#filterPills').addEventListener('click',e=>{
  const b=e.target.closest('button[data-f]');if(!b)return;
  progState.filter=b.dataset.f;
  $$('#filterPills .pill').forEach(x=>x.classList.toggle('on',x===b));
  renderList();
});

$('#btnNew').addEventListener('click',()=>{
  if(window.parent&&window.parent!==window&&IS_SERVER_HOST){
    window.parent.postMessage({type:'open-new-case-wizard'},'*');
    return;
  }
  if(window.CaseWizard&&typeof window.CaseWizard.open==='function'&&(Store.mode!=='none'||IS_SERVER_HOST)){
    window.CaseWizard.open({
      isServer:Store.mode==='server'||IS_SERVER_HOST,
      owners:serverOwners,
      clients:serverClients,
      cases:cases,
      onDone:async({name})=>{
        if(Store.mode==='server'){await useServerMode(true);openCaseByName(name,'basic');}
      },
      onSaveCaseLocal:async(c)=>{
        flush();migrate(c);cases.push(c);cur=c;tab='basic';await Store.save(c);renderAll();
      }
    });
    return;
  }
  if(Store.mode==='none'){renderPane();return;}
  flush();
  cur={id:'case_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),createdAt:new Date().toISOString(),name:''};
  migrate(cur);cases.push(cur);tab='basic';renderAll();
  const n=$('#pane [data-k="name"]');if(n)n.focus();
});
// 匯入個案檔：讀進目前的資料位置（資料夾或試用模式）
$('#btnImport').addEventListener('click',()=>$('#fileImport').click());
$('#fileImport').addEventListener('change',async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  if(Store.mode==='none')await useTrial();
  let last=null,bad=0;
  for(const f of files){
    try{
      const c=JSON.parse(await f.text());
      if(!c||typeof c!=='object'||!c.id||!/^case_/.test(c.id))throw new Error('不是個案檔');
      const i=cases.findIndex(x=>x.id===c.id);
      if(i>=0){if(!window.confirm('已經有「'+(cases[i].name||'未命名')+'」這位個案，要用匯入的內容取代嗎？'))continue;cases[i]=c;}
      else cases.push(c);
      migrate(c);await Store.save(c);last=c;
    }catch(err){bad++;console.warn(f.name,err);}
  }
  if(last){cur=last;tab='basic';adlIdx=1e9;}
  renderAll();
  setState(bad?bad+' 個檔案無法匯入（不是個案檔）':(last?'已匯入':''),!!bad);
});
let ccSelectedStatus='closed';
function syncCaseStatusToAtt(name,serviceStatus,customStatusLabel,closeReason,closeDate,closeNote){
  fetch('/api/clients/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,serviceStatus,customStatusLabel,closeReason,closeDate,closeNote,skipCaseSync:true})}).catch(()=>{});
}
function openCloseCaseModal(){
  if(!cur)return;
  ccSelectedStatus=cur.serviceStatus||'closed';
  $('#ccCaseName').textContent=cur.name||'（未命名）';
  $('#ccCustomStatus').value=cur.customStatusLabel||'';
  $('#ccCustomStatusRow').hidden=(ccSelectedStatus!=='other');
  $('#ccReason').value=cur.closeReason||'';
  $('#ccDate').value=cur.closeDate||todayStr();
  $('#ccNote').value=cur.closeNote||'';
  $$('#ccStatusGrid [data-cc-st]').forEach(b=>b.classList.toggle('primary',b.dataset.ccSt===ccSelectedStatus));
  $('#closeCaseModal').classList.add('show');
}
$('#ccStatusGrid')?.addEventListener('click',e=>{
  const b=e.target.closest('[data-cc-st]');if(!b)return;
  ccSelectedStatus=b.dataset.ccSt;
  $$('#ccStatusGrid [data-cc-st]').forEach(x=>x.classList.toggle('primary',x===b));
  $('#ccCustomStatusRow').hidden=(ccSelectedStatus!=='other');
  if(ccSelectedStatus==='other')setTimeout(()=>$('#ccCustomStatus').focus(),30);
});
$('#ccReasonChips')?.addEventListener('click',e=>{
  const p=e.target.closest('[data-cc-r]');if(!p)return;
  if(p.dataset.ccR==='__CUSTOM__'){
    $('#ccReason').value='';
    $('#ccReason').placeholder='請手動輸入其他原因...';
    $('#ccReason').focus();
  }else{
    $('#ccReason').value=p.dataset.ccR;
  }
});
$('#btnCloseCCModal')?.addEventListener('click',()=>$('#closeCaseModal').classList.remove('show'));
$('#btnCancelCCModal')?.addEventListener('click',()=>$('#closeCaseModal').classList.remove('show'));
$('#btnConfirmCC')?.addEventListener('click',()=>{
  if(!cur)return;
  const customSt=$('#ccCustomStatus').value.trim();
  if(ccSelectedStatus==='other'&&!customSt){alert('請手動輸入自訂狀態名稱！');$('#ccCustomStatus').focus();return;}
  const reason=$('#ccReason').value.trim();
  const dt=$('#ccDate').value||todayStr();
  const nt=$('#ccNote').value.trim();
  const stTxt=ccSelectedStatus==='paused'?'暫時停止服務':(ccSelectedStatus==='stopped'?'停止服務':(ccSelectedStatus==='other'?customSt:'結案'));
  snap();
  cur.archived=true;
  cur.serviceStatus=ccSelectedStatus;
  cur.customStatusLabel=ccSelectedStatus==='other'?customSt:'';
  cur.closed=(ccSelectedStatus==='closed');
  cur.closeReason=reason;
  cur.closeDate=dt;
  cur.closeNote=nt;
  if(!Array.isArray(cur.events))cur.events=[];
  cur.events.push({date:dt,time:'',what:`【${stTxt}】${reason?'原因：'+reason:''}${nt?(reason?'（'+nt+'）':nt):''}`,follow:''});
  touch();flush();
  syncCaseStatusToAtt(cur.name,ccSelectedStatus,cur.customStatusLabel,reason,dt,nt);
  $('#closeCaseModal').classList.remove('show');
  renderList();renderHead();renderPane();
  toast(`✅ 已將「${cur.name}」設為【${stTxt}】${reason?'（'+reason+'）':''}並同步出席名單！`);
});
$('#btnArch').addEventListener('click',()=>{
  if(!cur)return;
  if(cur.archived){
    if(!confirm(`確定要讓「${cur.name}」恢復服務嗎？`))return;
    snap();
    cur.archived=false;cur.closed=false;cur.serviceStatus='active';cur.customStatusLabel='';
    const dt=todayStr();
    if(!Array.isArray(cur.events))cur.events=[];
    cur.events.push({date:dt,time:'',what:'【恢復服務】個案重新回到服務名單',follow:''});
    cur.closeReason='';cur.closeDate='';cur.closeNote='';
    touch();flush();
    syncCaseStatusToAtt(cur.name,'active','','','','');
    renderList();renderHead();renderPane();
    toast(`✅ 「${cur.name}」已恢復服務！`);
  }else{
    openCloseCaseModal();
  }
});
$('#wrapClose').addEventListener('click',closeWrapped);
$('#wrapPrev').addEventListener('click',()=>showWrapSlide(wrapState.idx-1));
$('#wrapNext').addEventListener('click',()=>showWrapSlide(wrapState.idx+1));
$('#wrapPause').addEventListener('click',()=>setWrapPaused(!wrapState.paused));
$('#wrapSendLineTop')?.addEventListener('click',()=>{
  if(!wrapState.stats)return;
  exportWrappedPoster(wrapState.stats,true);
});
$('#wrapMask').addEventListener('change',e=>{
  progState.maskExport=e.target.checked;
  const cm=$('#chkMask');if(cm)cm.checked=progState.maskExport;
  if(wrapState.open&&wrapState.stats){
    wrapState.slides=buildWrappedSlides(wrapState.stats,progState.maskExport);
    showWrapSlide(wrapState.idx);
  }
});
$('#wrapBars').addEventListener('click',e=>{
  const b=e.target.closest('[data-wbar]');
  if(b)showWrapSlide(+b.dataset.wbar);
});
$('#wrapOverlay').addEventListener('click',e=>{
  if(e.target===$('#wrapOverlay'))closeWrapped();
});
$('#wrapBody').addEventListener('click',e=>{
  if(e.target.closest('button,video,input,select,a'))return;
  const r=$('#wrapCard').getBoundingClientRect();
  const ratio=(e.clientX-r.left)/r.width;
  if(ratio<0.25)showWrapSlide(wrapState.idx-1);
  else if(ratio>0.75)showWrapSlide(wrapState.idx+1);
});
$('#btnPrint').addEventListener('click',()=>window.print());
$('#btnUndo').addEventListener('click',undo);
$('#btnDel').addEventListener('click',async()=>{
  if(!cur)return;
  const c=cur,nm=c.name||'（未命名）';
  const isPersisted=(Store.mode==='dir'||Store.mode==='server');
  const reason=window.prompt(`確定要刪除「${nm}」並移入「🗑️ 刪除留底區」嗎？\n\n檔案會完整留底，隨時可從左下角「🗑️ 刪除留底」還原。\n請輸入刪除原因（可留空直接按確定）：`, '');
  if(reason===null)return;
  clearTimeout(timer);dirty.delete(c.id);
  try{
    await chain;
    await Store.remove(c, reason.trim());
    cases=cases.filter(x=>x.id!==c.id);delete undoStack[c.id];cur=null;trashView=null;
    paneMsg=isPersisted?`已將「${nm}」移入「🗑️ 刪除留底區」${reason.trim()?'（原因：'+reason.trim()+'）':''}，隨時可還原。`:`已刪除「${nm}」。`;
    renderAll();
  }catch(e){console.error(e);setState('刪除失敗：'+(e&&e.message||e),true);}
});
async function openTrash(msg){flush();await chain;cur=null;closedZoneView=null;mergeView=null;paneMsg=msg||'';trashView=await Store.listTrash();renderAll();}
function openClosedZone(filter='all'){flush();cur=null;trashView=null;mergeView=null;paneMsg='';closedZoneView=filter;renderAll();}
$('#btnTrash').addEventListener('click',()=>openTrash());
$('#btnTrashQuick')?.addEventListener('click',()=>openTrash());
$('#btnClosedZone')?.addEventListener('click',()=>openClosedZone('all'));
$('#pane').addEventListener('click',e=>{
  if(e.target.closest('#btnOpenClosedDir')){
    fetch('/api/cases/open-closed-folder',{method:'POST'}).catch(()=>{});
    return;
  }
  const fBtn=e.target.closest('[data-cz-f]');
  if(fBtn){closedZoneView=fBtn.dataset.czF;renderPane();return;}
  const oBtn=e.target.closest('[data-cz-open]');
  if(oBtn){
    const target=cases.find(x=>x.id===oBtn.dataset.czOpen);
    if(target){closedZoneView=null;cur=target;renderAll();}
    return;
  }
  const rBtn=e.target.closest('[data-cz-reactivate]');
  if(rBtn){
    const target=cases.find(x=>x.id===rBtn.dataset.czReactivate);
    if(!target||!confirm(`確定要讓「${target.name}」恢復服務並搬回主資料夾嗎？`))return;
    cur=target;
    snap();
    target.archived=false;target.closed=false;target.serviceStatus='active';target.customStatusLabel='';
    target.closeReason='';target.closeDate='';target.closeNote='';
    if(!Array.isArray(target.events))target.events=[];
    target.events.push({date:todayStr(),time:'',what:'【恢復服務】個案重新回到服務名單',follow:''});
    touch();flush();
    syncCaseStatusToAtt(target.name,'active','','','','');
    cur=null;
    renderAll();
    toast(`✅ 「${target.name}」已恢復服務並移回主資料夾！`);
  }
});
$('#btnMerge').addEventListener('click',openMerge);
$('#btnXls').addEventListener('click',async()=>{
  if(!cur)return;flush();
  try{if(await saveBlob(buildXlsx(caseSheets(cur)),'自立賦能健康館_'+(cur.name||'未命名')+'_個案資料_'+stamp()+'.xlsx'))setState('已匯出 Excel');}
  catch(e){console.error(e);setState('匯出失敗：'+(e&&e.message||e),true);}
});
$('#btnXlsAll').addEventListener('click',async()=>{
  if(!cases.length)return;flush();
  try{cases.forEach(migrate);if(await saveBlob(buildXlsx(summarySheets(cases)),'自立賦能健康館_個案總表_'+stamp()+'.xlsx')&&cur)setState('已匯出個案總表');}
  catch(e){console.error(e);if(cur)setState('匯出失敗：'+(e&&e.message||e),true);}
});
// 影片匯出彈窗事件
$('#btnCloseModal').addEventListener('click',()=>{
  recAbort=true;
  $('#vidModal').classList.remove('show');
});
$('#btnStartRec').addEventListener('click',()=>startVideoExport(false));
$('#btnStartRecAndLine')?.addEventListener('click',()=>startVideoExport(true));
$('#btnRecResendLine')?.addEventListener('click',async()=>{
  if(!lastExportedVidPath)return;
  const lineName=($('#expLineName').value||(cur&&cur.name)||'').trim();
  try{
    const r=await fetch('/api/line/resend-file',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filePath:lastExportedVidPath,lineName,autoFocus:true})});
    const j=await r.json();
    if(!r.ok||!j.ok)throw new Error(j.error||'失敗');
    if(!j.fileCopied){
      toast('剪貼簿被佔用未能寫入，請點「📂 開啟影片資料夾」直接拖曳進 LINE');
    }else{
      toast(j.lineFound?`💬 已複製影片並切到 LINE 搜尋「${lineName}」，按 Ctrl+V 即可傳送（若無反應可點開啟資料夾拖入）！`:'已複製影片到剪貼簿，請開 LINE 按 Ctrl+V！');
    }
  }catch(e){toast('操作失敗：'+e.message);}
});
$('#btnRecSendTextLine')?.addEventListener('click',async()=>{
  const lineName=($('#expLineName').value||(cur&&cur.name)||'').trim();
  const message=($('#expLineMsg').value||'').trim();
  if(!message){toast('請先輸入鼓勵文字');return;}
  try{
    const r=await fetch('/api/line/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lineName,message,autoFocus:true})});
    const j=await r.json();
    if(!r.ok||!j.ok)throw new Error(j.error||'失敗');
    toast(j.lineFound?`💬 已複製鼓勵文字並切到 LINE，按 Ctrl+V 即可貼上！`:'已複製鼓勵文字到剪貼簿！');
  }catch(e){toast('操作失敗：'+e.message);}
});
$('#btnRecOpenFolder')?.addEventListener('click',async()=>{
  if(!lastExportedVidPath)return;
  await fetch('/api/line/resend-file',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filePath:lastExportedVidPath,lineName:'',autoFocus:false,openFolder:true})}).catch(()=>{});
});
$('#btnCancelRec').addEventListener('click',()=>{recAbort=true;});
$('#expLeft').addEventListener('change',updateExpCueInfo);
$('#expRight').addEventListener('change',updateExpCueInfo);

// 頁首的主責與器材設定表的主責是同一格
$('#hLead').addEventListener('focus',()=>snap());
$('#hLead').addEventListener('input',e=>{if(!cur)return;set(cur,'mc.lead',e.target.value.trim());touch();const f=pane.querySelector('[data-k="mc.lead"]');if(f)f.value=e.target.value;});
$('#search').addEventListener('input',renderList);
$('#showArch').addEventListener('change',renderList);

// 列印自動縮放（表單頁）與彩色成果單列印（體能進步成果頁）
function fitPrint(){
  const w=$('#pane .wrap');if(!w)return;
  const PW=703,PH=1030;
  const h=z=>{w.style.zoom='';w.style.width=(PW/z)+'px';growAll();return w.scrollHeight*z;};
  let z=null;
  for(let c=1;c>=0.699;c-=0.05)if(h(c)<=PH*0.98){z=c;break;}
  if(z==null)for(let c=1;c>=0.499;c-=0.05)if(h(c)<=PH*2*0.93){z=c;break;}
  if(z==null)z=0.5;
  w.style.width=(PW/z)+"px";growAll();w.style.zoom=z;
}
window.addEventListener('beforeprint',()=>{
  if(tab==='progress'&&cur){
    document.body.classList.add('printing-progress');
    return;
  }
  document.body.classList.add('printing');
  const t=$('#pane .ptitle span');if(t&&cur)t.textContent='自立賦能健康館　姓名：'+(cur.name||'');
  $('#pane').querySelectorAll('input[type=date],input[type=month]').forEach(el=>el.classList.toggle('hideval',!el.value));
  fitPrint();
});
window.addEventListener('afterprint',()=>{
  document.body.classList.remove('printing');
  document.body.classList.remove('printing-progress');
  const w=$('#pane .wrap');if(w){w.style.zoom='';w.style.width='';}
  growAll();
});

const pane=$('#pane');
pane.addEventListener('click',e=>{
  const el=e.target;if(!cur||!el.closest)return;
  const add=el.closest('[data-add]');
  if(add){
    snap();const path=add.dataset.add;arr(path,+add.dataset.min||0).push({});touch();renderPane(true);
    const b=pane.querySelector(`[data-add="${path}"]`),sc=b&&b.closest('p')&&b.closest('p').previousElementSibling;
    if(sc&&sc.classList.contains('scroll'))sc.scrollLeft=sc.scrollWidth;
    if(path==='fit')renderList();
    return;
  }
  const rm=el.closest('[data-rm]');
  if(rm){
    if(rm.dataset.confirm&&!window.confirm(rm.dataset.confirm))return;
    snap();arr(rm.dataset.rm,0).splice(+rm.dataset.i,1);touch();renderPane(true);
    if(rm.dataset.rm==='fit')renderList();
    return;
  }
  const db=el.closest('.dtb');
  if(db){
    const w=db.parentNode,t=w.querySelector('[data-date]'),p=w.querySelector('.dtp');
    snap();p.value=parseDate(t.value)||'';
    try{p.showPicker();}catch(err){t.focus();}
    return;
  }
  const pk=el.closest('[data-adl]');
  if(pk){adlIdx=+pk.dataset.adl;renderPane(true);return;}
  if(el.closest('#addAdl')){snap();const a=arr('as',1);a.push({});adlIdx=a.length-1;touch();renderPane(true);return;}
  if(el.closest('#addVisit')){
    const t=todayStr();snap();
    const v={date:t.startsWith(recMonth)?t:recMonth+'-01',cond:'良'};
    REC_M.forEach(([,k])=>{v['m_'+k+'_a']='30';v['m_'+k+'_b']='30';});
    arr('visits',0).push(v);touch();renderPane(true);return;
  }
  const fig=el.closest('#fig');
  if(fig){
    const r=fig.getBoundingClientRect();
    const x=Math.round((e.clientX-r.left)/r.width*1000)/10,y=Math.round((e.clientY-r.top)/r.height*1000)/10;
    snap();arr('painMarks',0).push({x,y,type:'',note:''});touch();renderPane(true);return;
  }
  // 單選：再點一次已選的項目可取消
  if(el.matches('input[type=radio][data-k]')){
    const k=el.dataset.k;snap();
    if(String(get(cur,k)??'')===el.value){el.checked=false;set(cur,k,'');}else set(cur,k,el.value);
    touch();totals();
    if(k==='group'){renderList();renderHead();}
  }
});
pane.addEventListener('input',e=>{
  const el=e.target;if(!cur||!el.dataset||!el.dataset.k||el.type==='radio'||el.dataset.date)return;
  const k=el.dataset.k;
  set(cur,k,el.type==='checkbox'?el.checked:el.value);
  touch();
  if(el.tagName==='TEXTAREA')grow(el);
  if(k==='name'||k==='sex'||k==='cms'||k==='birth'||k==='mc.lead'){renderHead();renderList();birthHint();}
  if(/^fit\./.test(k))renderList();
  const fm=/^fit\.(\d+)\.(height|weight)$/.exec(k);
  if(fm){const t=pane.querySelector(`[data-bmi="${fm[1]}"]`);if(t)t.textContent=bmiOf(cur.fit[+fm[1]])??'';}
  const pwIn=/^(visits\.\d+)\.pw([12])([ts])$/.exec(k);
  if(pwIn){const v=get(cur,pwIn[1]),p=pwIn[2],dVal=pwalkDist(v[`pw${p}t`],v[`pw${p}s`]);if(dVal!==''){set(cur,`${pwIn[1]}.pw${p}m`,dVal);const dm=pane.querySelector(`[data-k="${pwIn[1]}.pw${p}m"]`);if(dm)dm.value=dVal;}const t=pane.querySelector(`[data-k="${pwIn[1]}.total"]`);if(t&&(v.total==null||v.total===''))t.value=visitSum(v);}
  const pwhIn=/^(mc\.pwalk\.\d+)\.(sp|t)$/.exec(k);
  if(pwhIn){const hr=get(cur,pwhIn[1]),dVal=pwalkDist(hr.t,hr.sp);if(dVal!==''){set(cur,`${pwhIn[1]}.dist`,dVal);const dm=pane.querySelector(`[data-k="${pwhIn[1]}.dist"]`);if(dm)dm.value=dVal;}}
  const m=/^(visits\.\d+)\.(pw1m|pw2m|out|in)$/.exec(k);
  if(m){const v=get(cur,m[1]),t=pane.querySelector(`[data-k="${m[1]}.total"]`);if(t&&(v.total==null||v.total===''))t.value=visitSum(v);}
});
pane.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset&&el.dataset.mi!=null&&mergeView){
    mergeView.rows[+el.dataset.mi].checked=el.checked;
    const n=mergeView.rows.filter(r=>r.checked).length;$('#mergeN').textContent=n;$('#mergeApply').disabled=!n;return;
  }
  const tm=el.closest&&el.closest('.tm');
  if(tm&&cur){
    const [h,mi]=tm.querySelectorAll('select');
    if(el===h&&!h.value)mi.value='';
    else if(h.value&&!mi.value)mi.value='00';
    else if(!h.value&&mi.value)h.value='00';
    set(cur,tm.dataset.tm,h.value?h.value+':'+mi.value:'');touch();return;
  }
  if(el.dataset&&el.dataset.t24&&cur){
    const v=el.value.trim(),m=/^(\d{1,2})(?:[:：.]?(\d{2}))?$/.exec(v);
    const ok=!v||(m&&+m[1]<24&&+(m[2]||0)<60);
    el.classList.toggle('badv',!ok);el.title=ok?'':'請用 24 小時制，例如 09:05 或 14:30';
    if(m&&ok){el.value=pad2(+m[1])+':'+(m[2]||'00');set(cur,el.dataset.k,el.value);touch();}
    return;
  }
  if(el.classList&&el.classList.contains('dtp')){
    const t=el.parentNode.querySelector('[data-date]');
    if(el.value){t.value=toDisp(el.value);t.dispatchEvent(new Event('change',{bubbles:true}));}
    return;
  }
  if(el.dataset&&el.dataset.date&&cur){
    const iso=parseDate(el.value);
    if(iso===null){el.classList.add('badv');el.title='看不懂這個日期，請用 2026/11/24、115/11/24 或 20261124 的格式';return;}
    el.classList.remove('badv');el.title='';el.value=toDisp(iso);set(cur,el.dataset.k,iso);touch();
    if(/^fit\./.test(el.dataset.k))renderList();
  }
  if(el.id==='recMonth'){if(el.value){recMonth=el.value;renderPane(true);}return;}
  if(!window.__xlBatching&&el.dataset&&/^visits\.\d+\.date$/.test(el.dataset.k||''))renderPane(true);
});
pane.addEventListener('focusin',e=>{if(cur&&e.target.matches&&e.target.matches('input,select,textarea'))snap();});
pane.addEventListener('focusout',()=>{if(dirty.size)flush();});

/* ---------- Excel 模擬輸入與表格導航引擎 ---------- */
(()=>{
  const xlBar=$('#xlBar'),xlHandle=$('#xlHandle'),xlBarCnt=$('#xlBarCnt'),xlBarDir=$('#xlBarDir'),
        xlBatchWrap=$('#xlBatchWrap'),xlBatchInp=$('#xlBatchInp'),xlBarHint=$('#xlBarHint');
  const xl={
    active:null,table:null,anchor:null,focusCell:null,selected:new Set(),
    editMode:false,preEditVal:'',stickyX:null,isComposing:false,
    enterDir:localStorage.getItem('tiea_xl_enter_dir')==='right'?'right':'down',
    clipboard:null,dragStartEl:null,dragActive:false,handleDrag:null,reposRaf:0
  };
  const isXlCtrl=el=>!!(cur&&!trashView&&!closedZoneView&&!mergeView&&el&&el.nodeType===1&&
    el.matches('input:not([type=hidden]):not([type=radio]):not(.dtp):not([disabled]),select:not([disabled]),textarea:not([disabled])')&&
    el.closest('#pane table')&&el.offsetParent!==null);

  function getTableGrid(table){
    const rows=[],map=new Map(),flat=[];
    if(!table)return{rows,map,flat};
    table.querySelectorAll('tr').forEach(tr=>{
      if(tr.classList.contains('del'))return;
      const ctrls=[...tr.querySelectorAll('input,select,textarea')].filter(isXlCtrl);
      if(!ctrls.length)return;
      const r=rows.length,row=[];
      ctrls.forEach((el,c)=>{
        const rect=el.getBoundingClientRect();
        const td=el.closest('td,th');
        const tdRect=td?td.getBoundingClientRect():rect;
        const item={el,r,c,rect,tdRect,cx:(rect.left+rect.right)/2,cy:(rect.top+rect.bottom)/2};
        row.push(item);map.set(el,item);flat.push(item);
      });
      rows.push(row);
    });
    return{rows,map,flat};
  }

  function horizOverlap(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>2;}

  function findNeighbor(grid,fromEl,dr,dc,wrapColOnEdge=false){
    const info=grid.map.get(fromEl);
    if(!info)return null;
    const{rows}=grid;
    if(dr===0){
      const row=rows[info.r]||[];
      return row[info.c+dc]||null;
    }
    const targetX=xl.stickyX!=null?xl.stickyX:info.cx;
    for(let nr=info.r+dr;nr>=0&&nr<rows.length;nr+=dr){
      const row=rows[nr];
      if(!row||!row.length)continue;
      const ov=row.filter(it=>horizOverlap(it.rect,info.rect)||horizOverlap(it.tdRect,info.tdRect)||
        (it.tdRect.left<=targetX&&it.tdRect.right>=targetX));
      const pool=ov.length?ov:row;
      let best=pool[0],bestD=Math.abs(pool[0].cx-targetX);
      for(let i=1;i<pool.length;i++){
        const d=Math.abs(pool[i].cx-targetX);
        if(d<bestD-0.5){best=pool[i];bestD=d;}
      }
      return best;
    }
    if(wrapColOnEdge){
      // 垂直到底／頂端時，自動跳到下一欄／上一欄對應起始列（像連打一整欄資料）
      const nextRowIdx=dr>0?0:rows.length-1;
      const edgeRow=rows[nextRowIdx]||[];
      let best=null,bestD=Infinity;
      for(const it of edgeRow){
        if(dr>0&&it.cx>info.cx+10&&it.cx-info.cx<bestD){best=it;bestD=it.cx-info.cx;}
        else if(dr<0&&it.cx<info.cx-10&&info.cx-it.cx<bestD){best=it;bestD=info.cx-it.cx;}
      }
      if(best)xl.stickyX=best.cx;
      return best;
    }
    return null;
  }

  function orderSelectedColMajor(grid){
    const items=[];
    xl.selected.forEach(el=>{const it=grid.map.get(el);if(it)items.push(it);});
    items.sort((a,b)=>(Math.round(a.cx/14)-Math.round(b.cx/14))||(a.r-b.r)||(a.cx-b.cx));
    return items;
  }

  function selectRect(table,elA,elB){
    const grid=getTableGrid(table);
    const a=grid.map.get(elA),b=grid.map.get(elB);
    if(!a||!b)return;
    const minX=Math.min(a.rect.left,b.rect.left)+2,maxX=Math.max(a.rect.right,b.rect.right)-2;
    const minY=Math.min(a.rect.top,b.rect.top)+2,maxY=Math.max(a.rect.bottom,b.rect.bottom)-2;
    const next=new Set([elA,elB]);
    grid.flat.forEach(it=>{if(it.cx>=minX&&it.cx<=maxX&&it.cy>=minY&&it.cy<=maxY)next.add(it.el);});
    xl.selected=next;xl.anchor=elA;xl.focusCell=elB;xl.table=table;
  }

  function clearVisualClasses(){
    pane.querySelectorAll('.xl-active,.xl-editing,.xl-sel,.xl-fill-preview').forEach(n=>{
      n.classList.remove('xl-active','xl-editing','xl-sel','xl-fill-preview');
    });
  }

  function isVisibleInContainers(x,y){
    const pr=pane.getBoundingClientRect();
    if(x<pr.left+2||x>pr.right-2||y<pr.top+2||y>pr.bottom-2)return false;
    let p=xl.active&&xl.active.closest('.scroll');
    while(p&&p!==pane){
      const sr=p.getBoundingClientRect();
      if(x<sr.left+2||x>sr.right-2||y<sr.top+2||y>sr.bottom-2)return false;
      p=p.parentElement&&p.parentElement.closest('.scroll');
    }
    return true;
  }

  function repositionHandle(){
    if(!xlHandle)return;
    if(!xl.active||!xl.active.isConnected||!cur||trashView||closedZoneView||mergeView){
      xlHandle.hidden=true;return;
    }
    let maxR=-Infinity,maxB=-Infinity;
    const list=xl.selected.size>0?[...xl.selected].filter(e=>e.isConnected):[xl.active];
    list.forEach(el=>{
      const r=el.getBoundingClientRect();
      if(r.right>maxR)maxR=r.right;
      if(r.bottom>maxB)maxB=r.bottom;
    });
    if(!isFinite(maxR)||!isVisibleInContainers(maxR-2,maxB-2)){xlHandle.hidden=true;return;}
    xlHandle.style.left=(maxR-5)+'px';
    xlHandle.style.top=(maxB-5)+'px';
    xlHandle.hidden=false;
  }

  function scheduleReposition(){
    if(xl.reposRaf)return;
    xl.reposRaf=requestAnimationFrame(()=>{xl.reposRaf=0;repositionHandle();});
  }

  function renderXlVisuals(){
    clearVisualClasses();
    [...xl.selected].forEach(el=>{if(!el.isConnected)xl.selected.delete(el);});
    if(!xl.active||!xl.active.isConnected||!isXlCtrl(xl.active)){
      xl.active=null;xl.table=null;xl.anchor=null;xl.focusCell=null;xl.selected.clear();
      if(xlBar)xlBar.hidden=true;
      if(xlHandle)xlHandle.hidden=true;
      return;
    }
    if(!xl.selected.has(xl.active))xl.selected.add(xl.active);
    if(xl.selected.size>1)xl.selected.forEach(el=>el.classList.add('xl-sel'));
    xl.active.classList.add(xl.editMode?'xl-editing':'xl-active');
    if(xlBar){
      xlBar.hidden=false;
      const multi=xl.selected.size>=2;
      xlBarCnt.textContent=multi?`已選 ${xl.selected.size} 格`:'Excel 模式';
      xlBarDir.textContent=xl.enterDir==='right'?'Enter: → 往右':'Enter: ↓ 往下';
      xlBatchWrap.hidden=!multi;
      xlBarHint.hidden=multi;
    }
    repositionHandle();
  }

  function resetXl(){
    xl.active=null;xl.table=null;xl.anchor=null;xl.focusCell=null;
    xl.selected.clear();xl.editMode=false;xl.stickyX=null;
    clearVisualClasses();
    if(xlBar)xlBar.hidden=true;
    if(xlHandle)xlHandle.hidden=true;
  }
  window.__xlReset=resetXl;

  function focusCell(el,opts={}){
    if(!isXlCtrl(el))return;
    if(!opts.preserveStickyX)xl.stickyX=null;
    xl.active=el;xl.table=el.closest('table');xl.editMode=!!opts.enterEdit;
    xl.preEditVal=el.type==='checkbox'?el.checked:el.value;
    if(!opts.keepSelection){xl.anchor=el;xl.focusCell=el;xl.selected=new Set([el]);}
    if(document.activeElement!==el)el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest',inline:'nearest'});
    if(!opts.enterEdit&&el.tagName==='INPUT'&&el.type!=='checkbox'&&el.type!=='radio'){
      try{el.select();}catch(_){}
    }
    renderXlVisuals();
  }

  function getCellVal(el){
    if(!el)return '';
    if(el.type==='checkbox')return el.checked?'✓':'';
    return el.value??'';
  }

  function applyCellVal(el,rawVal){
    if(!el||!el.isConnected)return false;
    if(el.type==='checkbox'){
      const b=typeof rawVal==='boolean'?rawVal:/^(1|true|✓|✔|v|y|yes|是)$/i.test(String(rawVal??'').trim());
      if(el.checked!==b){
        el.checked=b;
        el.dispatchEvent(new Event('input',{bubbles:true}));
        el.dispatchEvent(new Event('change',{bubbles:true}));
      }
      return true;
    }
    if(el.tagName==='SELECT'){
      const s=String(rawVal??'').trim();
      const opt=[...el.options].find(o=>o.value===s||o.textContent.trim()===s);
      if(opt&&el.value!==opt.value){
        el.value=opt.value;
        el.dispatchEvent(new Event('input',{bubbles:true}));
        el.dispatchEvent(new Event('change',{bubbles:true}));
      }
      return true;
    }
    if(el.dataset&&el.dataset.date){
      const s=String(rawVal??'').trim();
      el.value=s;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      return true;
    }
    const s=String(rawVal??'');
    if(el.type==='number'&&s!==''&&!isFinite(+s.trim()))return false;
    el.value=el.type==='number'?s.trim():s;
    el.dispatchEvent(new Event('input',{bubbles:true}));
    return true;
  }

  function runBatch(fn){
    if(!cur)return;
    snap();
    let needVisitRender=false;
    const prevKeys=new Set();
    window.__xlBatching=true;
    try{
      const track=(el)=>{if(el&&el.dataset&&/^visits\.\d+\.date$/.test(el.dataset.k||''))prevKeys.add(el);};
      fn(track);
      if(prevKeys.size)needVisitRender=true;
    }finally{
      window.__xlBatching=false;
    }
    if(needVisitRender){
      const keepKey=xl.active&&xl.active.dataset?xl.active.dataset.k:'';
      renderPane(true);
      if(keepKey){
        const nextEl=pane.querySelector(`[data-k="${keepKey}"]`);
        if(nextEl)focusCell(nextEl);
      }
    }else{
      renderXlVisuals();
    }
  }

  function commitDateIfNeeded(el){
    if(!el||!el.dataset||!el.dataset.date||!cur)return{ok:true,el};
    const oldDisp=toDisp(get(cur,el.dataset.k)||'');
    if(el.value===oldDisp)return{ok:true,el};
    const iso=parseDate(el.value);
    if(iso===null){
      el.dispatchEvent(new Event('change',{bubbles:true}));
      toast('日期格式不正確，請修正（例：2026/12/22）');
      return{ok:false,el};
    }
    const k=el.dataset.k||'';
    if(/^visits\.\d+\.date$/.test(k)){
      const idx=+k.split('.')[1];
      const visitObj=cur.visits&&cur.visits[idx];
      el.dispatchEvent(new Event('change',{bubbles:true}));
      const newIdx=cur.visits?cur.visits.indexOf(visitObj):-1;
      const newEl=newIdx>=0?pane.querySelector(`[data-k="visits.${newIdx}.date"]`):null;
      return{ok:true,el:newEl||el};
    }
    el.dispatchEvent(new Event('change',{bubbles:true}));
    return{ok:true,el};
  }

  function moveCell(dr,dc,opts={}){
    if(!xl.active)return false;
    const res=commitDateIfNeeded(xl.active);
    if(!res.ok){focusCell(res.el,{enterEdit:false});return false;}
    const baseEl=res.el;
    if(!baseEl||!baseEl.isConnected)return false;
    const table=baseEl.closest('table');
    const grid=getTableGrid(table);
    let next=null;
    if(opts.inSelection&&xl.selected.size>1){
      const ord=orderSelectedColMajor(grid);
      const idx=ord.findIndex(it=>it.el===baseEl);
      if(idx>=0)next=ord[(idx+opts.step+ord.length)%ord.length];
    }else if(opts.linear){
      const idx=grid.flat.findIndex(it=>it.el===baseEl);
      if(idx>=0)next=grid.flat[idx+opts.step]||null;
    }else{
      if(dc===0&&xl.stickyX==null){
        const info=grid.map.get(baseEl);
        if(info)xl.stickyX=info.cx;
      }
      next=findNeighbor(grid,baseEl,dr,dc,!!opts.wrapColOnEdge);
    }
    if(next){
      focusCell(next.el,{enterEdit:false,keepSelection:!!opts.inSelection,preserveStickyX:(dc===0&&!opts.linear)});
      return true;
    }
    return false;
  }

  function xlBatchFill(val){
    if(!xl.selected.size)return;
    const targets=[...xl.selected].filter(isXlCtrl);
    if(!targets.length)return;
    runBatch(track=>{
      targets.forEach(el=>{track(el);applyCellVal(el,val);});
    });
    if(xl.active&&xl.active.isConnected){
      xl.preEditVal=xl.active.type==='checkbox'?xl.active.checked:xl.active.value;
      if(document.activeElement!==xl.active)xl.active.focus({preventScroll:true});
      try{xl.active.select?.();}catch(_){}
    }
    if(targets.length>=2)toast(`已一次填入 ${targets.length} 格`);
  }

  function xlClearSelected(){
    const targets=[...xl.selected].filter(isXlCtrl);
    if(!targets.length)return;
    runBatch(track=>{
      targets.forEach(el=>{track(el);applyCellVal(el,el.type==='checkbox'?false:'');});
    });
    if(xl.active&&xl.active.isConnected){
      xl.preEditVal=xl.active.type==='checkbox'?xl.active.checked:xl.active.value;
    }
    if(targets.length>=2)toast(`已清空 ${targets.length} 格`);
  }

  function xlFillDown(){
    if(!xl.table||!xl.active)return;
    const grid=getTableGrid(xl.table);
    const targets=[...xl.selected].map(el=>grid.map.get(el)).filter(Boolean);
    if(!targets.length)return;
    // 以水平欄位分群；若該群選取了 >=2 列，取最上列向下填滿；若只有 1 列，抓上一格往下填
    const groups=new Map();
    targets.forEach(it=>{
      const k=Math.round(it.cx/14);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(it);
    });
    let filled=0;
    runBatch(track=>{
      groups.forEach(list=>{
        list.sort((a,b)=>a.r-b.r);
        if(list.length>=2){
          const v=getCellVal(list[0].el);
          for(let i=1;i<list.length;i++){track(list[i].el);if(applyCellVal(list[i].el,v))filled++;}
        }else{
          const up=findNeighbor(grid,list[0].el,-1,0,false);
          if(up){track(list[0].el);if(applyCellVal(list[0].el,getCellVal(up.el)))filled++;}
        }
      });
    });
    if(filled)toast(`已向下填滿 ${filled} 格`);
  }

  function xlFillRight(){
    if(!xl.table||!xl.active)return;
    const grid=getTableGrid(xl.table);
    const targets=[...xl.selected].map(el=>grid.map.get(el)).filter(Boolean);
    if(!targets.length)return;
    const byRow=new Map();
    targets.forEach(it=>{
      if(!byRow.has(it.r))byRow.set(it.r,[]);
      byRow.get(it.r).push(it);
    });
    let filled=0;
    runBatch(track=>{
      byRow.forEach(list=>{
        list.sort((a,b)=>a.c-b.c);
        if(list.length>=2){
          const v=getCellVal(list[0].el);
          for(let i=1;i<list.length;i++){track(list[i].el);if(applyCellVal(list[i].el,v))filled++;}
        }else{
          const left=findNeighbor(grid,list[0].el,0,-1,false);
          if(left){track(list[0].el);if(applyCellVal(list[0].el,getCellVal(left.el)))filled++;}
        }
      });
    });
    if(filled)toast(`已向右填滿 ${filled} 格`);
  }

  function buildSelectionMatrix(){
    if(!xl.table||!xl.selected.size)return null;
    const grid=getTableGrid(xl.table);
    const items=[...xl.selected].map(el=>grid.map.get(el)).filter(Boolean);
    if(!items.length)return null;
    const rowSet=[...new Set(items.map(it=>it.r))].sort((a,b)=>a-b);
    const colBuckets=[...new Set(items.map(it=>Math.round(it.cx/14)))].sort((a,b)=>a-b);
    const matrix=rowSet.map(r=>colBuckets.map(cb=>{
      const hit=items.find(it=>it.r===r&&Math.round(it.cx/14)===cb);
      return hit?getCellVal(hit.el):'';
    }));
    const tsv=matrix.map(r=>r.join('\t')).join('\n');
    return{matrix,tsv,count:items.length};
  }

  function parseTsv(txt){
    const raw=String(txt??'').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
    const lines=raw.endsWith('\n')?raw.slice(0,-1).split('\n'):raw.split('\n');
    return lines.map(l=>l.split('\t'));
  }

  function pasteMatrix(mat){
    if(!mat||!mat.length||!xl.active)return;
    const isSingle=mat.length===1&&mat[0].length===1;
    if(isSingle&&xl.selected.size>=2){
      xlBatchFill(mat[0][0]);
      return;
    }
    const table=xl.active.closest('table');
    const grid=getTableGrid(table);
    // 起始格取已選左上角或目前焦點格
    const items=[...xl.selected].map(el=>grid.map.get(el)).filter(Boolean);
    items.sort((a,b)=>(a.r-b.r)||(a.c-b.c));
    const start=items[0]||grid.map.get(xl.active);
    if(!start)return;
    let pasted=0;const newlySelected=new Set();
    runBatch(track=>{
      let rowPtr=start;
      for(let ri=0;ri<mat.length&&rowPtr;ri++){
        let colPtr=rowPtr;
        for(let ci=0;ci<mat[ri].length&&colPtr;ci++){
          track(colPtr.el);
          if(applyCellVal(colPtr.el,mat[ri][ci])){pasted++;newlySelected.add(colPtr.el);}
          colPtr=findNeighbor(grid,colPtr.el,0,1,false);
        }
        rowPtr=findNeighbor(grid,rowPtr.el,1,0,false);
      }
    });
    if(newlySelected.size){
      xl.selected=newlySelected;
      if(xl.active&&xl.active.isConnected)try{xl.active.select?.();}catch(_){}
      renderXlVisuals();
      if(pasted>1)toast(`已貼上 ${pasted} 格`);
    }
  }

  function findCellUnderPoint(table,x,y){
    if(!table)return null;
    const grid=getTableGrid(table);
    for(const it of grid.flat){
      if(x>=it.rect.left-2&&x<=it.rect.right+2&&y>=it.rect.top-2&&y<=it.rect.bottom+2)return it.el;
    }
    // 退而求其次找落在 td/th 範圍內最近的一個
    let best=null,bestD=Infinity;
    for(const it of grid.flat){
      if(x>=it.tdRect.left&&x<=it.tdRect.right&&y>=it.tdRect.top&&y<=it.tdRect.bottom){
        const d=Math.hypot(x-it.cx,y-it.cy);
        if(d<bestD){best=it.el;bestD=d;}
      }
    }
    return best;
  }

  function resolveCellFromTarget(target){
    if(!target||!target.closest)return null;
    if(target.closest('button,a,.x,.dtb'))return null;
    if(isXlCtrl(target))return target;
    const td=target.closest('#pane table td, #pane table th');
    if(!td)return null;
    const ctrl=[...td.querySelectorAll('input,select,textarea')].find(isXlCtrl);
    return ctrl||null;
  }

  /* ----滑鼠拖曳選取 & 單雙擊 ---- */
  pane.addEventListener('mousedown',e=>{
    if(e.button!==0)return;
    const el=resolveCellFromTarget(e.target);
    if(!el)return;
    const table=el.closest('table');
    if(e.shiftKey&&xl.anchor&&xl.anchor.isConnected&&xl.anchor.closest('table')===table){
      e.preventDefault();
      selectRect(table,xl.anchor,el);
      if(document.activeElement!==xl.anchor)xl.anchor.focus({preventScroll:true});
      try{xl.anchor.select?.();}catch(_){}
      xl.editMode=false;
      renderXlVisuals();
      return;
    }
    if((e.ctrlKey||e.metaKey)&&xl.table===table){
      e.preventDefault();
      if(xl.selected.has(el)&&xl.selected.size>1)xl.selected.delete(el);
      else xl.selected.add(el);
      xl.active=el;xl.anchor=el;xl.focusCell=el;xl.editMode=false;
      if(document.activeElement!==el)el.focus({preventScroll:true});
      try{el.select?.();}catch(_){}
      renderXlVisuals();
      return;
    }
    xl.dragStartEl=el;xl.dragActive=false;
  });

  document.addEventListener('mousemove',e=>{
    if(xl.handleDrag){
      const{table,srcRect,srcItems}=xl.handleDrag;
      const over=findCellUnderPoint(table,e.clientX,e.clientY);
      pane.querySelectorAll('.xl-fill-preview').forEach(n=>n.classList.remove('xl-fill-preview'));
      if(!over)return;
      const grid=getTableGrid(table);
      const o=grid.map.get(over);
      if(!o)return;
      const dy=o.cy<srcRect.top?srcRect.top-o.cy:(o.cy>srcRect.bottom?o.cy-srcRect.bottom:0);
      const dx=o.cx<srcRect.left?srcRect.left-o.cx:(o.cx>srcRect.right?o.cx-srcRect.right:0);
      const axis=dy>=dx?'v':'h';
      let minX,maxX,minY,maxY;
      if(axis==='v'){
        minX=srcRect.left+2;maxX=srcRect.right-2;
        minY=Math.min(srcRect.top,o.rect.top)+2;maxY=Math.max(srcRect.bottom,o.rect.bottom)-2;
      }else{
        minY=srcRect.top+2;maxY=srcRect.bottom-2;
        minX=Math.min(srcRect.left,o.rect.left)+2;maxX=Math.max(srcRect.right,o.rect.right)-2;
      }
      const preview=[];
      grid.flat.forEach(it=>{
        if(it.cx>=minX&&it.cx<=maxX&&it.cy>=minY&&it.cy<=maxY){
          it.el.classList.add('xl-fill-preview');
          preview.push(it);
        }
      });
      xl.handleDrag.axis=axis;xl.handleDrag.preview=preview;
      return;
    }
    if(!xl.dragStartEl)return;
    const table=xl.dragStartEl.closest('table');
    const over=findCellUnderPoint(table,e.clientX,e.clientY);
    if(over&&over!==xl.dragStartEl)xl.dragActive=true;
    if(xl.dragActive&&over){
      window.getSelection()?.removeAllRanges();
      selectRect(table,xl.dragStartEl,over);
      xl.active=xl.dragStartEl;xl.editMode=false;
      renderXlVisuals();
    }
  });

  document.addEventListener('mouseup',e=>{
    if(xl.handleDrag){
      const{table,srcItems,preview,axis}=xl.handleDrag;
      xl.handleDrag=null;
      pane.querySelectorAll('.xl-fill-preview').forEach(n=>n.classList.remove('xl-fill-preview'));
      if(preview&&preview.length&&srcItems.length){
        const srcSet=new Set(srcItems.map(it=>it.el));
        // 建立來源格陣列以重複填滿
        const rowIds=[...new Set(srcItems.map(it=>it.r))].sort((a,b)=>a-b);
        const colBuckets=[...new Set(srcItems.map(it=>Math.round(it.cx/14)))].sort((a,b)=>a-b);
        const srcMat=rowIds.map(r=>colBuckets.map(cb=>{
          const h=srcItems.find(it=>it.r===r&&Math.round(it.cx/14)===cb);
          return h?getCellVal(h.el):'';
        }));
        const pRows=[...new Set(preview.map(it=>it.r))].sort((a,b)=>a-b);
        const pCols=[...new Set(preview.map(it=>Math.round(it.cx/14)))].sort((a,b)=>a-b);
        let filled=0;
        runBatch(track=>{
          pRows.forEach((r,ri)=>{
            pCols.forEach((cb,ci)=>{
              const hit=preview.find(it=>it.r===r&&Math.round(it.cx/14)===cb);
              if(!hit||srcSet.has(hit.el))return;
              const val=axis==='v'
                ?srcMat[ri%srcMat.length][Math.min(ci,srcMat[0].length-1)]
                :srcMat[Math.min(ri,srcMat.length-1)][ci%srcMat[0].length];
              track(hit.el);
              if(applyCellVal(hit.el,val))filled++;
            });
          });
        });
        xl.selected=new Set(preview.map(it=>it.el));
        if(xl.active&&xl.active.isConnected){
          if(document.activeElement!==xl.active)xl.active.focus({preventScroll:true});
          try{xl.active.select?.();}catch(_){}
        }
        renderXlVisuals();
        if(filled)toast(`已自動填滿 ${filled} 格`);
      }
      return;
    }
    if(!xl.dragStartEl)return;
    const startEl=xl.dragStartEl;xl.dragStartEl=null;
    if(xl.dragActive){
      xl.dragActive=false;
      if(startEl.isConnected){
        if(document.activeElement!==startEl)startEl.focus({preventScroll:true});
        try{startEl.select?.();}catch(_){}
      }
      renderXlVisuals();
      return;
    }
    if(e.detail>=2){focusCell(startEl,{enterEdit:true});return;}
    // 單點擊：若使用者在單一文字框內拖曳反白部分文字，保留其文字編輯模式；否則進入 Excel 全選導航模式
    let partialSel=false;
    try{
      if(typeof startEl.selectionStart==='number'&&startEl.selectionStart!==startEl.selectionEnd&&
         (startEl.selectionEnd-startEl.selectionStart)<(startEl.value||'').length){
        partialSel=true;
      }
    }catch(_){}
    if(partialSel)focusCell(startEl,{enterEdit:true});
    else if(startEl.tagName!=='SELECT'&&startEl.type!=='checkbox')focusCell(startEl,{enterEdit:false});
    else focusCell(startEl,{enterEdit:false});
  });

  pane.addEventListener('dblclick',e=>{
    const el=resolveCellFromTarget(e.target);
    if(!el)return;
    xl.editMode=true;
    renderXlVisuals();
  });

  if(xlHandle){
    xlHandle.addEventListener('mousedown',e=>{
      e.preventDefault();e.stopPropagation();
      if(!xl.active||!xl.table)return;
      const grid=getTableGrid(xl.table);
      const srcItems=[...(xl.selected.size?xl.selected:[xl.active])].map(el=>grid.map.get(el)).filter(Boolean);
      if(!srcItems.length)return;
      const srcRect={
        left:Math.min(...srcItems.map(it=>it.rect.left)),
        right:Math.max(...srcItems.map(it=>it.rect.right)),
        top:Math.min(...srcItems.map(it=>it.rect.top)),
        bottom:Math.max(...srcItems.map(it=>it.rect.bottom))
      };
      xl.handleDrag={table:xl.table,srcItems,srcRect,axis:'v',preview:[]};
    });
  }

  /* ---- 焦點與輸入狀態同步 ---- */
  pane.addEventListener('focusin',e=>{
    const el=e.target;
    if(!isXlCtrl(el)){
      if(xl.active&&!e.target.closest?.('#xlBar'))resetXl();
      return;
    }
    if(xl.active!==el){
      // 透過鍵盤 Tab 或程式聚焦進來時同步高亮
      if(!xl.selected.has(el)){
        focusCell(el,{enterEdit:false});
      }else{
        xl.active=el;xl.table=el.closest('table');
        xl.preEditVal=el.type==='checkbox'?el.checked:el.value;
        renderXlVisuals();
      }
    }
  });
  pane.addEventListener('compositionstart',()=>{xl.isComposing=true;});
  pane.addEventListener('compositionend',()=>{xl.isComposing=false;});

  document.addEventListener('mousedown',e=>{
    if(e.target.closest('#pane table')||e.target.closest('#xlBar')||e.target.closest('#xlHandle'))return;
    if(xl.active)resetXl();
  });

  /* ---- 鍵盤事件（方向鍵／Enter／Ctrl+Enter／Tab／F2／Esc／Fill／Delete） ---- */
  pane.addEventListener('keydown',e=>{
    if(!cur||trashView||closedZoneView||mergeView)return;
    if(e.isComposing||e.keyCode===229||xl.isComposing)return;
    const el=e.target;
    if(!isXlCtrl(el))return;
    if(xl.active!==el)focusCell(el,{enterEdit:false});

    const mod=e.ctrlKey||e.metaKey;

    // Ctrl+Enter：批次填入所選儲存格
    if(mod&&e.key==='Enter'){
      e.preventDefault();
      if(xl.selected.size>=2)xlBatchFill(getCellVal(el));
      else{xl.editMode=false;try{el.select?.();}catch(_){}renderXlVisuals();}
      return;
    }

    // Enter / Shift+Enter
    if(e.key==='Enter'){
      if(el.tagName==='TEXTAREA'&&e.altKey){
        e.preventDefault();
        const s=el.selectionStart??el.value.length,end=el.selectionEnd??s;
        el.value=el.value.slice(0,s)+'\n'+el.value.slice(end);
        el.selectionStart=el.selectionEnd=s+1;
        el.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      e.preventDefault();
      xl.editMode=false;
      if(xl.selected.size>=2)moveCell(0,0,{inSelection:true,step:e.shiftKey?-1:1});
      else if(xl.enterDir==='right')moveCell(0,e.shiftKey?-1:1,{linear:true,step:e.shiftKey?-1:1});
      else moveCell(e.shiftKey?-1:1,0,{wrapColOnEdge:true});
      return;
    }

    // Tab / Shift+Tab
    if(e.key==='Tab'){
      const moved=moveCell(0,0,{linear:true,step:e.shiftKey?-1:1,isTab:true});
      if(moved)e.preventDefault();
      return;
    }

    // F2：切換文字微調編輯模式
    if(e.key==='F2'){
      e.preventDefault();
      xl.editMode=!xl.editMode;
      if(xl.editMode){
        if(el.tagName==='SELECT'){try{el.showPicker?.();}catch(_){}}
        else if(typeof el.selectionStart==='number'){
          try{const n=el.value.length;el.setSelectionRange(n,n);}catch(_){}
        }
      }else{
        try{el.select?.();}catch(_){}
      }
      renderXlVisuals();
      return;
    }

    // Escape：還原目前儲存格或取消多選
    if(e.key==='Escape'){
      e.preventDefault();
      const curVal=el.type==='checkbox'?el.checked:el.value;
      if(xl.editMode||curVal!==xl.preEditVal){
        applyCellVal(el,xl.preEditVal);
        xl.editMode=false;
        try{el.select?.();}catch(_){}
        renderXlVisuals();
      }else if(xl.selected.size>1){
        focusCell(el,{enterEdit:false});
      }
      return;
    }

    // 方向鍵：ArrowUp / ArrowDown / ArrowLeft / ArrowRight
    if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='ArrowLeft'||e.key==='ArrowRight'){
      if(e.altKey&&el.tagName==='SELECT'&&e.key==='ArrowDown'){xl.editMode=true;renderXlVisuals();return;}
      if(xl.editMode){
        if(el.tagName==='TEXTAREA'||el.tagName==='SELECT')return;
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')return;
      }
      const dr=e.key==='ArrowUp'?-1:(e.key==='ArrowDown'?1:0);
      const dc=e.key==='ArrowLeft'?-1:(e.key==='ArrowRight'?1:0);

      if(e.shiftKey&&!mod&&!e.altKey){
        e.preventDefault();
        const table=el.closest('table');
        const grid=getTableGrid(table);
        const curCorner=xl.focusCell&&xl.focusCell.isConnected?xl.focusCell:el;
        const anchor=xl.anchor&&xl.anchor.isConnected?xl.anchor:el;
        const next=findNeighbor(grid,curCorner,dr,dc,false);
        if(next){
          selectRect(table,anchor,next.el);
          next.el.scrollIntoView({block:'nearest',inline:'nearest'});
          renderXlVisuals();
        }
        return;
      }
      if(!mod&&!e.altKey&&!e.shiftKey){
        e.preventDefault();
        moveCell(dr,dc,{});
      }
      return;
    }

    // Space 在 select 上展開選單
    if(e.key===' '&&el.tagName==='SELECT'&&!xl.editMode){
      xl.editMode=true;renderXlVisuals();
      try{el.showPicker?.();}catch(_){}
      return;
    }

    // Ctrl+D / Ctrl+R / Ctrl+Z
    if(mod&&!e.shiftKey&&!e.altKey){
      if(e.key==='d'||e.key==='D'){e.preventDefault();xlFillDown();return;}
      if(e.key==='r'||e.key==='R'){e.preventDefault();xlFillRight();return;}
      if(e.key==='z'||e.key==='Z'){
        if(!xl.editMode||xl.selected.size>1){e.preventDefault();undo();return;}
      }
    }

    // Delete / Backspace 清空儲存格
    if(e.key==='Delete'||e.key==='Backspace'){
      if(xl.selected.size>=2){
        e.preventDefault();xlClearSelected();return;
      }
      if(e.key==='Delete'&&!xl.editMode){
        e.preventDefault();snap();applyCellVal(el,el.type==='checkbox'?false:'');
        xl.preEditVal=el.type==='checkbox'?false:'';return;
      }
      if(e.key==='Backspace'&&!xl.editMode&&(el.type==='checkbox'||el.tagName==='SELECT')){
        e.preventDefault();snap();applyCellVal(el,el.type==='checkbox'?false:'');
        xl.preEditVal=el.type==='checkbox'?false:'';return;
      }
    }
  });

  /* ---- 複製 / 剪下 / 貼上（支援多格與 Excel TSV 互通） ---- */
  document.addEventListener('copy',e=>{
    if(!xl.active||!isXlCtrl(xl.active))return;
    if(xl.editMode&&xl.selected.size<=1)return;
    if(xl.selected.size<=1){
      try{
        if(typeof xl.active.selectionStart==='number'&&
           (xl.active.selectionEnd-xl.active.selectionStart)<(xl.active.value||'').length)return;
      }catch(_){}
    }
    const res=buildSelectionMatrix();
    if(!res)return;
    e.preventDefault();
    xl.clipboard=res.matrix;
    e.clipboardData?.setData('text/plain',res.tsv);
    toast(res.count>1?`已複製 ${res.count} 格`:'已複製儲存格');
  });

  document.addEventListener('cut',e=>{
    if(!xl.active||!isXlCtrl(xl.active))return;
    if(xl.editMode&&xl.selected.size<=1)return;
    const res=buildSelectionMatrix();
    if(!res)return;
    e.preventDefault();
    xl.clipboard=res.matrix;
    e.clipboardData?.setData('text/plain',res.tsv);
    xlClearSelected();
  });

  document.addEventListener('paste',e=>{
    if(!xl.active||!isXlCtrl(xl.active))return;
    if(e.target===xlBatchInp)return;
    const txt=e.clipboardData?.getData('text/plain');
    if(txt==null)return;
    const hasGrid=/[\t\n\r]/.test(txt);
    if(xl.editMode&&xl.selected.size<=1&&!hasGrid)return;
    if(!hasGrid&&xl.selected.size<=1){
      // 單格導航模式貼上純單值：交給程式填入並保持全選方便繼續操作
      e.preventDefault();
      snap();
      applyCellVal(xl.active,txt.trim());
      try{xl.active.select?.();}catch(_){}
      return;
    }
    e.preventDefault();
    pasteMatrix(parseTsv(txt));
  });

  /* ---- 浮動 Excel 工具列互動 ---- */
  xlBarDir?.addEventListener('click',()=>{
    xl.enterDir=xl.enterDir==='down'?'right':'down';
    localStorage.setItem('tiea_xl_enter_dir',xl.enterDir);
    renderXlVisuals();
    if(xl.active&&xl.active.isConnected)xl.active.focus({preventScroll:true});
  });

  function applyFromBatchBar(){
    const v=xlBatchInp.value!==''?xlBatchInp.value:(xl.active?getCellVal(xl.active):'');
    xlBatchFill(v);
    xlBatchInp.value='';
  }
  $('#xlBatchBtn')?.addEventListener('click',applyFromBatchBar);
  xlBatchInp?.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();applyFromBatchBar();}
  });
  $('#xlFillDownBtn')?.addEventListener('click',()=>{xlFillDown();if(xl.active)xl.active.focus({preventScroll:true});});
  $('#xlFillRightBtn')?.addEventListener('click',()=>{xlFillRight();if(xl.active)xl.active.focus({preventScroll:true});});
  $('#xlCopyBtn')?.addEventListener('click',()=>{
    const res=buildSelectionMatrix();
    if(!res)return;
    xl.clipboard=res.matrix;
    navigator.clipboard?.writeText(res.tsv).catch(()=>{});
    toast(`已複製 ${res.count} 格（可按 Ctrl+V 貼上）`);
    if(xl.active)xl.active.focus({preventScroll:true});
  });
  $('#xlClearBtn')?.addEventListener('click',()=>{xlClearSelected();if(xl.active)xl.active.focus({preventScroll:true});});

  document.addEventListener('scroll',scheduleReposition,true);
  window.addEventListener('resize',scheduleReposition);
})();
window.addEventListener('beforeunload',e=>{if(dirty.size){flush();e.preventDefault();e.returnValue='';}});

/* ---------- 啟動與整合橋接 ---------- */
async function useServerMode(silent=false){
  Store.mode='server';Store.dir=null;pendingDir=null;
  const keepId=cur?cur.id:null;
  try{const st=await fetch('/api/state').then(r=>r.json());if(st&&st.ok&&st.db){if(Array.isArray(st.db.owners))serverOwners=st.db.owners;if(Array.isArray(st.db.clients))serverClients=st.db.clients;}}catch(e){}
  cases=await Store.list();cases.forEach(migrate);
  cur=keepId?cases.find(c=>c.id===keepId)||null:null;
  setState('');renderAll();
  if(!silent)toast(`已自動載入 ${cases.length} 位個案資料`);
}

function highlightCaseRow(field){
  if(!field)return;
  const pane=$('#pane');if(!pane)return;
  let target=null;
  if(field==='water') target=pane.querySelector('input[data-k$=".water"]')?.closest('tr');
  else if(field==='walk') target=(pane.querySelector('input[data-k$=".total"]')||pane.querySelector('input[data-k$=".pw1m"]'))?.closest('tr');
  else if(field==='bp') target=pane.querySelector('input[data-k$=".bp1"]')?.closest('tr');
  else if(field==='machine') target=pane.querySelector('input[data-k$=".m_chest_a"]')?.closest('tr');
  if(!target){
    const labelMap={water:'水分',walk:'步行',bp:'血壓',machine:'胸部推舉'};
    const kw=labelMap[field]||'';
    if(kw){
      const th=[...pane.querySelectorAll('th')].find(el=>(el.textContent||'').includes(kw));
      if(th)target=th.closest('tr');
    }
  }
  if(!target)return;
  try{target.scrollIntoView({behavior:'smooth',block:'center'});}catch{}
  const prevBg=target.style.backgroundColor;
  const prevOut=target.style.outline;
  target.style.backgroundColor='#FEF3C7';
  target.style.outline='2px solid #D97706';
  setTimeout(()=>{target.style.backgroundColor=prevBg;target.style.outline=prevOut;},2600);
}
function openCaseByName(name,targetTab,opts){
  const nm=String(name||'').trim();
  if(!nm)return;
  let found=cases.find(c=>(c.name||'').trim()===nm)||cases.find(c=>(c.name||'').includes(nm));
  if(!found){
    if(confirm(`個案系統資料夾中尚未建立「${nm}」的個案檔，要立即為「${nm}」建立新個案檔嗎？`)){
      const c=blankCase();c.name=nm;cases.push(c);cur=c;tab=targetTab||'basic';
      dirty.add(c.id);flush();renderAll();toast(`已為「${nm}」建立新個案檔！`);
    }
    return;
  }
  flush();cur=found;
  if(found.archived&&$('#showArch')&&!$('#showArch').checked){$('#showArch').checked=true;}
  if(targetTab&&TABS.some(t=>t.id===targetTab))tab=targetTab;
  if(opts&&opts.recMonth&&/^\d{4}-\d{2}$/.test(opts.recMonth)){
    recMonth=opts.recMonth;
  }else if(tab==='record'&&Array.isArray(found.visits)&&found.visits.length){
    const latestDt=found.visits.map(v=>v&&v.date).filter(d=>/^\d{4}-\d{2}/.test(d||'')).sort().pop();
    if(latestDt)recMonth=latestDt.slice(0,7);
  }
  renderAll();
  const activeBtn=$('#caseList .case.on');
  if(activeBtn)activeBtn.scrollIntoView({block:'nearest',behavior:'smooth'});
  if(opts&&opts.highlightField){
    setTimeout(()=>highlightCaseRow(opts.highlightField),90);
  }
}

$('#btnViewAtt')?.addEventListener('click',()=>{
  if(cur&&cur.name&&window.parent&&window.parent!==window){
    window.parent.postMessage({type:'show-attendance',name:cur.name},'*');
  }
});
$('#btnEditClientMeta')?.addEventListener('click',()=>{
  if(cur&&cur.name&&window.parent&&window.parent!==window){
    window.parent.postMessage({type:'edit-client-billing',name:cur.name},'*');
  }
});

window.addEventListener('message',async ev=>{
  const msg=ev.data;
  if(!msg||typeof msg!=='object')return;
  if(msg.type==='open-case'){
    if((Store.mode==='none'||cases.length===0)&&IS_SERVER_HOST){try{await useServerMode(true);}catch(e){}}
    openCaseByName(msg.name,msg.tab,{recMonth:msg.recMonth,highlightField:msg.highlightField});
  }else if(msg.type==='reload-cases'){
    if(Store.mode==='server'){
      try{
        await useServerMode(true);
        if(msg.focusName)openCaseByName(msg.focusName,msg.tab);
      }catch(e){}
    }
  }else if(msg.type==='export-all-excel'){
    $('#btnXlsAll')?.click();
  }
});

(async function boot(){
  renderAll();
  if(IS_SERVER_HOST){
    try{
      await useServerMode(true);
      const tv=await loadVideosFromServer();
      if(tv.exists){
        renderBanner();renderList();
        await setupVideoAutoSync();
      }
      if(window.parent&&window.parent!==window){
        window.parent.postMessage({type:'case-system-ready',count:cases.length},'*');
      }
      return;
    }catch(e){console.warn('伺服器模式啟動失敗，改用資料夾模式：',e);}
  }
  if(!window.showDirectoryPicker)return;
  try{
    const h=await idbGet('dir');
    const vd=await idbGet('videosDir');
    if(h){
      if(await h.queryPermission({mode:'readwrite'})==='granted')await useDir(h);
      else pendingDir=h;
    }
    if(vd){
      if(await vd.queryPermission({mode:'read'})==='granted')await connectVideosDir(vd);
      else progState.pendingVideosDir=vd;
    }
    renderBanner();
    if(Store.mode==='none')renderPane();
  }catch(e){console.warn(e);}
})();
