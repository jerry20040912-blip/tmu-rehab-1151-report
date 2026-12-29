'use strict';
/* ========== 體能進步成果分析與 TUG 影片配對 ========== */
const VID_EXT=/\.(mp4|mov|m4v|webm)$/i;
const WALK_RANK={'獨立':5,'單拐':4,'四腳拐':3,'助步車':2,'附輪助行器':2,'助行器':1,'無附輪助行器':1,'協助':0};

function validFits(c){
  const raw=Array.isArray(c&&c.fit)?c.fit:[];
  return raw
    .filter(f=>f&&(f.date||f.tug1||f.tug2||f.m51||f.m52||f.fr1||f.fr2||f.cs10))
    .map((f,idx)=>({...f,_origIdx:idx}))
    .sort((a,b)=>(a.date||'').localeCompare(b.date||''));
}
function pickMetric(f,k1,k2,lowIsBetter,isFirst,mode){
  const v1=num(f[k1]),v2=num(f[k2]);
  const a=[];
  if(v1!=null)a.push({v:v1,trial:1});
  if(v2!=null)a.push({v:v2,trial:2});
  if(!a.length)return{v:null,trial:null};
  if(a.length===1)return a[0];
  const wantWorst=(mode==='eval'&&isFirst);
  const pickMin=wantWorst?!lowIsBetter:lowIsBetter;
  a.sort((x,y)=>pickMin?x.v-y.v:y.v-x.v);
  return a[0];
}
function inferMethod(f,m1Key,m2Key,noteKey,trial){
  const direct=trial===2?(f[m2Key]||f[m1Key]):(f[m1Key]||f[m2Key]);
  if(direct)return direct;
  if(f.aid)return f.aid;
  const nt=String(f[noteKey]||'');
  const m=nt.match(/方式[：:]\s*([^\s,，。]+)/);
  return m?m[1]:'';
}
function derivedSeries(c,mode=progState.calcMode){
  const fs=validFits(c);
  return fs.map((f,i)=>{
    const tug=pickMetric(f,'tug1','tug2',true,i===0,mode);
    const m5=pickMetric(f,'m51','m52',true,i===0,mode);
    const fr=pickMetric(f,'fr1','fr2',false,i===0,mode);
    const cs=num(f.cs10);
    return{
      idx:i,date:f.date||'',bmi:bmiOf1(f),height:num(f.height),weight:num(f.weight),
      tug:tug.v,tugTrial:tug.trial,tugMethod:inferMethod(f,'tugM1','tugM2','tugNote',tug.trial),
      m5:m5.v,m5Method:inferMethod(f,'m5M1','m5M2','m5Note',m5.trial),
      cs,fr:fr.v,frHand:(fr.trial===2?(f.frH2||f.frH1):(f.frH1||f.frH2))||'',raw:f
    };
  });
}
function compareMetric(series,key,lowIsBetter){
  const valid=series.filter(r=>r[key]!=null);
  if(!valid.length)return null;
  const first=valid[0],last=valid[valid.length-1];
  const diff=Math.round((last[key]-first[key])*100)/100;
  const improved=lowIsBetter?(diff<0):(diff>0);
  const same=diff===0;
  const pct=first[key]?Math.round(Math.abs(diff)/Math.abs(first[key])*100):null;
  return{first,last,count:valid.length,diff,improved,same,pct};
}
function matchVideoFolder(caseName){
  if(!caseName||!progState.videoFolders.size)return null;
  const clean=caseName.trim();
  if(progState.videoFolders.has(clean))return progState.videoFolders.get(clean);
  for(const [fn,entry] of progState.videoFolders.entries()){
    const f=fn.trim();
    if(f.length===clean.length&&f.length>=2&&f[0]===clean[0]){
      let diff=0;
      for(let i=0;i<f.length;i++)if(f[i]!==clean[i])diff++;
      if(diff===1)return entry;
    }
  }
  return null;
}
function parseVideoInfo(fileName,relFolder,lastModified){
  let date='',dateFrom='name';
  let m=fileName.match(/(20\d{2})(\d{2})(\d{2})/);
  if(!m&&relFolder){m=relFolder.match(/(20\d{2})(\d{2})(\d{2})/);if(m)dateFrom='folder';}
  if(m){date=`${m[1]}-${m[2]}-${m[3]}`;}
  else if(lastModified){const d=new Date(lastModified);date=`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;dateFrom='mtime';}
  const lower=fileName.toLowerCase();
  const isTug=/tug/i.test(fileName)||(!relFolder&&!/pwalk|^\d{6,}\./i.test(lower)&&!/\(\d+\)\.mp4$/i.test(lower));
  let trial=null,trialLabel='';
  if(/1\s*\+\s*2/.test(fileName)){trial=1;trialLabel='第1+2回';}
  else{
    const mNum=fileName.match(/tug[_\-\s]*([1-3])(?=\D|$)/i)||fileName.match(/[-_]([1-3])(?=\.[^.]+$)/);
    if(mNum){trial=+mNum[1];trialLabel=`第${trial}回`;}
    else if(/第\s*1\s*[次回]|第一次/.test(fileName)){trial=1;trialLabel='第1回';}
    else if(/第\s*2\s*[次回]|第二次/.test(fileName)){trial=2;trialLabel='第2回';}
    else if(/第\s*3\s*[次回]|第三次/.test(fileName)){trial=3;trialLabel='第3回';}
    else if(/tug(?=\.[^.]+$)/i.test(fileName)){trial=1;trialLabel='第1回';}
  }
  return{date,dateFrom,isTug,trial,trialLabel};
}
async function scanFolderVideos(folderEntry){
  if(folderEntry.videos)return folderEntry.videos;
  const out=[];
  async function walk(dirHandle,rel){
    for await(const [name,h] of dirHandle.entries()){
      if(name.startsWith('._')||name.startsWith('.'))continue;
      if(h.kind==='directory'){await walk(h,rel?rel+'/'+name:name);}
      else if(h.kind==='file'&&VID_EXT.test(name)){
        let info=parseVideoInfo(name,rel,0);
        if(!info.date){
          try{const f=await h.getFile();info=parseVideoInfo(name,rel,f.lastModified);}catch(e){}
        }
        out.push({name,relFolder:rel,handle:h,...info});
      }
    }
  }
  await walk(folderEntry.handle,'');
  out.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.trial||9)-(b.trial||9)||a.name.localeCompare(b.name));
  folderEntry.videos=out;
  return out;
}
function attachFitToVideos(videos,series){
  return videos.map(v=>{
    let matched=series.find(r=>r.date&&r.date===v.date),near=false;
    if(!matched&&v.date){
      let best=null,bestD=99;
      for(const r of series){const d=daysBetween(r.date,v.date);if(d<=3&&d<bestD){best=r;bestD=d;}}
      if(best){matched=best;near=true;}
    }
    let tugSec=null,method='';
    if(matched){
      const f=matched.raw;
      if(v.trial===1&&num(f.tug1)!=null){tugSec=num(f.tug1);method=inferMethod(f,'tugM1','tugM2','tugNote',1);}
      else if(v.trial===2&&num(f.tug2)!=null){tugSec=num(f.tug2);method=inferMethod(f,'tugM1','tugM2','tugNote',2);}
      else{tugSec=matched.tug;method=matched.tugMethod;}
    }
    const roundTag=matched?(near?`對應第${matched.idx+1}次/${fmtShortDate(matched.date)}測驗`:`第${matched.idx+1}次測驗`):'僅影片/未登錄測驗';
    const core=[v.trialLabel||'',tugSec!=null?`${tugSec}秒`:''].filter(Boolean).join('・');
    const labelParts=[
      fmtDate(v.date),
      core?`｜${core}`:'',
      `（${roundTag}）`,
      !v.isTug?'[其他影片]':''
    ].filter(Boolean);
    return{...v,matchedFit:matched||null,tugSec,method,label:labelParts.join(' ')};
  });
}
function defaultComparePair(videos){
  if(!videos.length||videos.length===1)return[0,-1];
  const dates=[...new Set(videos.map(v=>v.date))].sort();
  if(dates.length===1)return[0,videos.length-1];
  const dFirst=dates[0],dLast=dates[dates.length-1];
  const firstPool=videos.map((v,i)=>({v,i})).filter(x=>x.v.date===dFirst);
  const lastPool=videos.map((v,i)=>({v,i})).filter(x=>x.v.date===dLast);
  const pickFromPool=(pool,wantBest)=>{
    const withSec=pool.filter(x=>x.v.tugSec!=null);
    if(withSec.length>1){
      withSec.sort((a,b)=>wantBest?a.v.tugSec-b.v.tugSec:b.v.tugSec-a.v.tugSec);
      return withSec[0].i;
    }
    return wantBest?pool[pool.length-1].i:pool[0].i;
  };
  return[pickFromPool(firstPool,progState.calcMode==='best'),pickFromPool(lastPool,true)];
}

/* ---------- TUG 影片資料夾與自動同步 ---------- */
async function loadVideosFromServer(){
  const prevCounts=new Map();
  for(const [fn,entry] of progState.videoFolders.entries()){
    prevCounts.set(fn,new Set((entry.videos||[]).map(v=>`${v.relFolder}/${v.name}`)));
  }
  const resp=await fetch('/api/tug/list');
  const data=await resp.json();
  if(!resp.ok||!data.ok||!data.exists)return{exists:false,changed:false,changedFolders:[],addedCount:0};
  const nextMap=new Map(),sigParts=[],changedFolders=[];let addedCount=0;
  for(const fd of (data.folders||[])){
    const vids=(fd.videos||[]).map(v=>{
      const info=parseVideoInfo(v.name,v.relFolder||'',0);
      const serverUrl='/api/tug/video?path='+encodeURIComponent(v.relPath);
      const handle={
        serverUrl,
        async getFile(){
          const r=await fetch(serverUrl);
          if(!r.ok)throw new Error('無法讀取影片：'+v.name);
          const blob=await r.blob();
          return new File([blob],v.name,{type:blob.type||'video/mp4'});
        }
      };
      return{name:v.name,relFolder:v.relFolder||'',handle,...info};
    });
    vids.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.trial||9)-(b.trial||9)||a.name.localeCompare(b.name));
    nextMap.set(fd.name,{name:fd.name,handle:null,videos:vids});
    const prevSet=prevCounts.get(fd.name)||new Set(),curSet=new Set();
    for(const v of vids){
      const key=`${v.relFolder}/${v.name}`;
      curSet.add(key);sigParts.push(`${fd.name}|${key}`);
      if(!prevSet.has(key))addedCount++;
    }
    let folderChanged=prevSet.size!==curSet.size;
    if(!folderChanged){for(const k of curSet)if(!prevSet.has(k)){folderChanged=true;break;}}
    if(folderChanged)changedFolders.push(fd.name);
  }
  for(const oldFn of prevCounts.keys())if(!nextMap.has(oldFn))changedFolders.push(oldFn);
  sigParts.sort();
  const sig=sigParts.join('\n'),changed=sig!==progState.videosSig;
  progState.videosSig=sig;progState.videoFolders=nextMap;
  progState.videosDir={name:data.folderName||'TUG',_server:true};
  return{exists:true,changed,changedFolders,addedCount};
}
async function loadVideosFromDir(dir){
  if(dir&&dir._server)return loadVideosFromServer();
  const prevCounts=new Map();
  for(const [fn,entry] of progState.videoFolders.entries()){
    prevCounts.set(fn,new Set((entry.videos||[]).map(v=>`${v.relFolder}/${v.name}`)));
  }
  const nextMap=new Map(),entries=[];
  for await(const [name,h] of dir.entries()){
    if(h.kind==='directory'&&!name.startsWith('.')){
      const entry={name,handle:h,videos:null};
      nextMap.set(name,entry);entries.push(entry);
    }
  }
  await Promise.all(entries.map(e=>scanFolderVideos(e).catch(()=>{})));

  const sigParts=[],changedFolders=[];let addedCount=0;
  for(const e of entries){
    const prevSet=prevCounts.get(e.name)||new Set(),curSet=new Set();
    for(const v of (e.videos||[])){
      const key=`${v.relFolder}/${v.name}`;
      curSet.add(key);sigParts.push(`${e.name}|${key}`);
      if(!prevSet.has(key))addedCount++;
    }
    let folderChanged=prevSet.size!==curSet.size;
    if(!folderChanged){for(const k of curSet)if(!prevSet.has(k)){folderChanged=true;break;}}
    if(folderChanged)changedFolders.push(e.name);
  }
  for(const oldFn of prevCounts.keys())if(!nextMap.has(oldFn))changedFolders.push(oldFn);
  sigParts.sort();
  const sig=sigParts.join('\n'),changed=sig!==progState.videosSig;
  progState.videosSig=sig;progState.videoFolders=nextMap;
  return{changed,changedFolders,addedCount};
}
function nowTimeStr(){const d=new Date();return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;}
function isMediaBusy(){
  if(activeRecorder&&activeRecorder.state==='recording')return true;
  const vL=$('#vidL'),vR=$('#vidR');
  if(vL&&!vL.paused&&!vL.ended)return true;
  if(vR&&!vR.paused&&!vR.ended)return true;
  return false;
}
function stopVideoObservers(){
  for(const ob of progState.observers){try{ob.disconnect();}catch(e){}}
  progState.observers=[];progState.observerActive=false;
}
async function setupVideoAutoSync(){
  stopVideoObservers();
  if(progState.pollTimer){clearInterval(progState.pollTimer);progState.pollTimer=null;}
  if(!progState.autoSync||!progState.videosDir){updateSyncUI();return;}
  if(typeof FileSystemObserver!=='undefined'&&!progState.videosDir._server){
    const trigger=()=>{
      if(!progState.autoSync)return;
      clearTimeout(progState.syncDebounce);
      progState.syncDebounce=setTimeout(()=>checkVideoSync(true),450);
    };
    try{
      const ob=new FileSystemObserver(trigger);
      await ob.observe(progState.videosDir,{recursive:true});
      progState.observers.push(ob);
      progState.observerActive=true;
    }catch(e){}
  }
  progState.pollTimer=setInterval(()=>{
    if(progState.autoSync&&!document.hidden)checkVideoSync(true);
  },5000);
  updateSyncUI();
}
function updateSyncUI(lastMsg){
  const row=$('#syncRow'),el=$('#syncState');
  if(!row||!el)return;
  row.hidden=!progState.videosDir;
  if(!progState.videosDir)return;
  if(!progState.autoSync){el.textContent='已暫停同步';el.className='sync-st';return;}
  el.className='sync-st live';
  el.textContent=lastMsg||(progState.observerActive?'● 即時監控中':'● 每5秒同步');
}
async function checkVideoSync(silent=true){
  if(progState.syncBusy||!progState.videosDir)return;
  progState.syncBusy=true;
  try{
    const vRes=await loadVideosFromDir(progState.videosDir);
    if(!vRes.changed){
      if(!silent){updateSyncUI(`已是最新 ${nowTimeStr()}`);toast('TUG 影片資料夾已是最新！');}
      return;
    }
    renderBanner();
    renderList();
    const curVf=cur?matchVideoFolder(cur.name):null;
    const curAffected=!!(cur&&tab==='progress'&&(
      (curVf&&vRes.changedFolders.includes(curVf.name))||
      (!curVf&&vRes.changedFolders.some(fn=>fn===cur.name))
    ));
    const parts=[];
    if(vRes.addedCount>0)parts.push(`新增 ${vRes.addedCount} 支影片`);
    else parts.push('影片清單更新');
    if(vRes.changedFolders.length&&vRes.changedFolders.length<=3)parts.push(`(${vRes.changedFolders.join('、')})`);
    const noticeTxt=`⚡ 自動同步：${parts.join(' ')}`;
    updateSyncUI(`已同步 ${nowTimeStr()}`);

    if(curAffected){
      if(isMediaBusy()){
        $('#syncNoticeMsg').textContent=`${noticeTxt}（目前正在播放／錄製，點右側按鈕即可套用）`;
        $('#syncNotice').hidden=false;
      }else{
        $('#syncNotice').hidden=true;
        progState._lastRenderedId=null;
        await renderProgressPane();
        toast(noticeTxt);
      }
    }else{
      toast(noticeTxt);
    }
  }catch(e){console.warn('影片同步檢查略過：',e);}
  finally{progState.syncBusy=false;}
}
async function connectVideosDir(handle){
  progState.videosDir=handle;
  progState.pendingVideosDir=null;
  progState.videosSig='';
  try{await idbSet('videosDir',handle);}catch(e){}
  await loadVideosFromDir(handle);
  renderBanner();
  renderList();
  await setupVideoAutoSync();
  if(tab==='progress'&&cur)await renderProgressPane();
  else if(Store.mode==='none')renderPane();
}
async function pickVideosDir(){
  if(!window.showDirectoryPicker){toast('請使用最新版 Chrome 或 Edge 以連接本機資料夾');return;}
  try{
    const h=await window.showDirectoryPicker({mode:'read'});
    await connectVideosDir(h);
    toast(`已連接 TUG 資料夾（${progState.videoFolders.size} 個個案資料夾）`);
  }catch(e){if(e&&e.name!=='AbortError')toast('無法讀取資料夾：'+e.message);}
}

/* ---------- 體能進步成果展示視圖與互動 ---------- */
function cleanupProgressMedia(){
  const vL=$('#vidL'),vR=$('#vidR');
  if(vL){try{vL.pause();}catch(e){}}
  if(vR){try{vR.pause();}catch(e){}}
  progState.urls.forEach(u=>URL.revokeObjectURL(u));
  progState.urls=[];
  const sn=$('#syncNotice');if(sn)sn.hidden=true;
}
function exitPresentMode(){
  document.body.classList.remove('present');
  const b=$('#btnPresent');if(b)b.textContent='🖥️ 大螢幕模式';
}
function buildSummarySentence(c,ser){
  const name=String(c.name||'個案').trim();
  if(!ser.length)return `${name} 目前尚未在「體能測試表」登錄測驗數值；若桌面 TUG 資料夾有影片，仍可直接於下方觀看！`;
  if(ser.length===1)return `${name} 已完成第 1 次體能基準測驗（${fmtDate(ser[0].date)}），期待下次複評一起見證進步成果！`;
  const tug=compareMetric(ser,'tug',true),m5=compareMetric(ser,'m5',true),cs=compareMetric(ser,'cs',false),fr=compareMetric(ser,'fr',false);
  const highlights=[];
  if(tug&&tug.improved)highlights.push(`起身行走（TUG）縮短了 ${Math.abs(tug.diff)} 秒（進步 ${tug.pct}%）`);
  if(m5&&m5.improved)highlights.push(`5 公尺步行加快了 ${Math.abs(m5.diff)} 秒`);
  if(cs&&cs.improved)highlights.push(`10 秒坐站多完成了 ${cs.diff} 次`);
  if(fr&&fr.improved)highlights.push(`前伸平衡增加了 ${fr.diff} 公分`);
  const firstAid=ser[0].tugMethod||ser[0].m5Method||'',lastAid=ser[ser.length-1].tugMethod||ser[ser.length-1].m5Method||'';
  const aidUp=firstAid&&lastAid&&firstAid!==lastAid&&(WALK_RANK[lastAid]??-1)>(WALK_RANK[firstAid]??-1);
  if(aidUp)highlights.push(`步行方式從「${firstAid}」進步為「${lastAid}」`);
  const period=`${fmtDate(ser[0].date)} ～ ${fmtDate(ser[ser.length-1].date)}（共 ${ser.length} 次測驗）`;
  if(highlights.length)return `太棒了！在 ${period} 的訓練中，${highlights.join('、')}，持續練習真的很有成果！`;
  return `在 ${period} 的追蹤中，整體體能表現維持穩定，持續保持運動習慣就是最棒的自立賦能！`;
}
function metricChartSvg(ser,key,title,unit,color,lowIsBetter){
  const pts=ser.map((r,i)=>({i,v:r[key],d:fmtShortDate(r.date)||`第${i+1}次`})).filter(p=>p.v!=null);
  if(!pts.length){
    return `<div class="chart-box"><h4><span style="color:${color}">${title}</span><small>${lowIsBetter?'越低越好 ↓':'越高越好 ↑'}</small></h4>
      <div style="padding:36px 0;text-align:center;color:var(--muted);font-size:13px">尚無此項測驗數值</div></div>`;
  }
  const W=500,H=185,L=44,R=24,T=26,B=32,pw=W-L-R,ph=H-T-B;
  const vals=pts.map(p=>p.v);
  let minV=Math.min(...vals),maxV=Math.max(...vals);
  const span=maxV-minV,padV=span===0?Math.max(2,maxV*0.25):span*0.22;
  minV=Math.max(0,Math.floor((minV-padV)*10)/10);
  maxV=Math.ceil((maxV+padV)*10)/10;
  if(maxV<=minV)maxV=minV+5;
  const X=k=>pts.length===1?L+pw/2:L+28+k*(pw-56)/(pts.length-1);
  const Y=v=>T+ph-((v-minV)/(maxV-minV))*ph;
  const gid='g_'+key+'_'+Math.random().toString(36).slice(2,6);
  let svg=`<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity=".22"/><stop offset="100%" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>`;
  for(let k=0;k<=3;k++){
    const val=minV+(maxV-minV)*k/3,y=Y(val);
    const lbl=Math.abs(val)>=10?Math.round(val):Math.round(val*10)/10;
    svg+=`<line x1="${L}" x2="${W-R}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".16" stroke-dasharray="${k===0?'':'3 3'}"/>`;
    svg+=`<text x="${L-8}" y="${y+4}" text-anchor="end" font-size="11.5" fill="currentColor" fill-opacity=".65">${lbl}</text>`;
  }
  const coords=pts.map((p,k)=>[X(k),Y(p.v),p]);
  if(coords.length>1){
    const areaD=`M ${coords[0][0]},${T+ph} `+coords.map(c=>`L ${c[0]},${c[1]}`).join(' ')+` L ${coords[coords.length-1][0]},${T+ph} Z`;
    svg+=`<path d="${areaD}" fill="url(#${gid})"/>`;
    svg+=`<polyline fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" points="${coords.map(c=>c[0]+','+c[1]).join(' ')}"/>`;
  }
  coords.forEach(([x,y,p],idx)=>{
    const isLast=idx===coords.length-1&&coords.length>1;
    svg+=`<circle cx="${x}" cy="${y}" r="${isLast?6.5:5}" fill="var(--panel)" stroke="${color}" stroke-width="${isLast?3.5:2.8}"/>`;
    svg+=`<text x="${x}" y="${y-11}" text-anchor="middle" font-size="${isLast?14:12.5}" font-weight="800" fill="${color}">${p.v}${unit}</text>`;
    svg+=`<text x="${x}" y="${H-8}" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".72">第${p.i+1}次 (${esc(p.d)})</text>`;
  });
  return `<div class="chart-box"><h4><span style="color:${color}">${title}</span><small>${lowIsBetter?'數值越小越進步 ↓':'數值越大越進步 ↑'}</small></h4>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${svg}</svg></div>`;
}

async function renderProgressPane(stay=false){
  const seq=++progRenderSeq;
  cleanupProgressMedia();
  if(!cur||tab!=='progress')return;
  const c=cur;
  const p=$('#pane'),keep=p.scrollTop;
  const age=ageOf(c.birth);
  const ser=derivedSeries(c);

  const vf=matchVideoFolder(c.name);
  let allVideos=[];
  if(vf){
    const rawVids=await scanFolderVideos(vf);
    if(seq!==progRenderSeq||tab!=='progress'||!cur||cur.id!==c.id)return;
    allVideos=attachFitToVideos(rawVids,ser);
  }
  const tugOnly=allVideos.filter(v=>v.isTug);
  const visibleVids=(progState.showOtherVideos||!tugOnly.length)?allVideos:tugOnly;
  currentCaseVideos=visibleVids;

  const [defL,defR]=defaultComparePair(visibleVids);
  if(progState._lastRenderedId!==c.id||progState._lastShowOther!==progState.showOtherVideos){
    progState.leftVidIdx=defL;
    progState.rightVidIdx=defR;
    progState._lastRenderedId=c.id;
    progState._lastShowOther=progState.showOtherVideos;
  }
  if(progState.leftVidIdx>=visibleVids.length)progState.leftVidIdx=0;
  if(progState.rightVidIdx>=visibleVids.length)progState.rightVidIdx=visibleVids.length>1?visibleVids.length-1:-1;

  const kpiDefs=[
    {key:'tug',title:'TUG 起身行走',dir:'越短越好',unit:'秒',low:true,color:'#c43c65',aidKey:'tugMethod'},
    {key:'m5',title:'5 公尺步行',dir:'越短越好',unit:'秒',low:true,color:'#c46d0e',aidKey:'m5Method'},
    {key:'cs',title:'CS-10 坐站測試',dir:'越多越好',unit:'次',low:false,color:'#137a55',aidKey:null},
    {key:'fr',title:'FR 功能性前伸',dir:'越遠越好',unit:'cm',low:false,color:'#2563a6',aidKey:null},
  ];
  const kpiHtml=kpiDefs.map(def=>{
    const cmp=compareMetric(ser,def.key,def.low);
    if(!cmp){
      return `<div class="kpi" style="--k-color:${def.color}"><div class="kpi-title">${def.title}<span class="kpi-dir">${def.dir}</span></div><div class="kpi-val" style="color:var(--muted);font-size:20px">尚未測驗</div></div>`;
    }
    const {first,last,count,diff,improved,same,pct}=cmp;
    let deltaHtml='';
    if(count>=2){
      if(improved){
        const verb=def.low?'快了':(def.key==='cs'?'多做':'增加');
        deltaHtml=`<span class="delta good">✨ ${verb} ${Math.abs(diff)} ${def.unit}${pct!=null?`（${def.low?'↓':'↑'}${pct}%）`:''}</span>`;
      }else if(same){
        deltaHtml=`<span class="delta same">維持穩定（${last[def.key]} ${def.unit}）</span>`;
      }else{
        deltaHtml=`<span class="delta warn">${def.low?'增加':'減少'} ${Math.abs(diff)} ${def.unit}</span>`;
      }
    }else{
      deltaHtml=`<span class="delta same">首次基準值（${fmtShortDate(first.date)}）</span>`;
    }
    let aidHtml='';
    if(def.aidKey){
      const a1=first[def.aidKey]||'',a2=last[def.aidKey]||'';
      if(count>=2&&a1&&a2&&a1!==a2)aidHtml=`<div class="aid-tag">輔具變化：${esc(a1)} → ${esc(a2)}</div>`;
      else if(a2)aidHtml=`<div class="kpi-sub">步行方式：${esc(a2)}</div>`;
    }
    return `<div class="kpi" style="--k-color:${def.color}">
      <div class="kpi-title">${def.title}<span class="kpi-dir">${def.dir}</span></div>
      <div class="kpi-nums">${count>=2?`<span class="kpi-old">${first[def.key]}</span><span class="kpi-arrow">→</span>`:''}<span class="kpi-val">${last[def.key]}<span class="kpi-unit">${def.unit}</span></span></div>
      ${deltaHtml}
      ${count>=2?`<div class="kpi-sub">${fmtShortDate(first.date)} → ${fmtShortDate(last.date)}</div>`:''}
      ${aidHtml}
    </div>`;
  }).join('');

  let videoSectionHtml='';
  if(!progState.videosDir){
    videoSectionHtml=`<div class="vempty">
      <div style="font-size:16px;font-weight:700;margin-bottom:8px">尚未連接桌面「TUG」影片資料夾</div>
      <div style="margin-bottom:14px">連接一次後，系統會自動配對每位個案的 TUG 影片並支援雙影片並排同步播放與匯出 LINE 短片。</div>
      ${progState.pendingVideosDir
        ?`<button class="btn primary" type="button" data-act="reconnectVideos">⚡ 繼續使用「${esc(progState.pendingVideosDir.name)}」</button> <button class="btn" type="button" data-act="pickVideos">改選其他資料夾</button>`
        :`<button class="btn primary" type="button" data-act="pickVideos">📂 選擇桌面「TUG」資料夾</button>`}
    </div>`;
  }else if(!vf||!allVideos.length){
    videoSectionHtml=`<div class="vempty">
      在 TUG 資料夾中找不到「<b>${esc(c.name||'未命名')}</b>」的影片檔案。<br>
      <small>未來只要在桌面 TUG 資料夾內建立同名資料夾並放入影片，系統會自動同步顯示。</small>
    </div>`;
  }else{
    const hasTwo=visibleVids.length>=2&&progState.rightVidIdx>=0;
    const optsHtml=selIdx=>visibleVids.map((v,i)=>`<option value="${i}"${i===selIdx?' selected':''}>${esc(v.label)}</option>`).join('');
    const otherCount=allVideos.length-tugOnly.length;
    videoSectionHtml=`
      <div class="vid-toolbar noprint">
        <button class="btn primary" type="button" id="btnSyncPlay">▶ 同時開始對比播放</button>
        <button class="btn" type="button" id="btnSyncPause">⏸ 暫停／繼續</button>
        <button class="btn" type="button" id="btnSyncReset">↺ 同時歸零</button>
        <div class="spd-group" id="spdGroup">
          ${[0.5,0.75,1,1.5].map(s=>`<button type="button" data-spd="${s}" class="${progState.speed===s?'on':''}">${s}x</button>`).join('')}
        </div>
        <span class="grow"></span>
        ${otherCount>0?`<label style="font-size:13px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;color:var(--muted)"><input type="checkbox" id="chkOtherVids"${progState.showOtherVideos?' checked':''}> 顯示非 TUG 影片（+${otherCount}）</label>`:''}
      </div>
      <div class="compare-grid${hasTwo?'':' single'}">
        <div class="vslot left-slot">
          <div class="vslot-head">
            <span class="vtag">${hasTwo?'起點／較早':'TUG 影片'}</span>
            <select id="selVidL" aria-label="選擇左側影片">${optsHtml(progState.leftVidIdx)}</select>
          </div>
          <div class="vstage">
            <video id="vidL" playsinline controls muted></video>
            <div class="vtimer" id="tmL">00:00.0</div>
            <div class="vdone" id="doneL">✓ 完成！</div>
            <div class="vscore-pill" id="pillL"></div>
            <div class="vid-err" id="errL"></div>
          </div>
          <div class="vslot-foot">
            <span class="vfn" id="fnL"></span>
            <button class="vmini" type="button" id="muteL" title="切換左側音量">🔇 靜音中</button>
            <button class="vmini" type="button" id="rotBtnL" title="旋轉畫面 90 度">↻ 旋轉</button>
          </div>
          <div class="vslot-cue noprint">
            <span class="cue-lbl" id="cueL">🚩 起跑點 <b>00:00.0</b></span>
            <span class="grow"></span>
            <button class="vmini accent" type="button" id="setCueL" title="將左側目前停格畫面設為起立走路前的起跑點（自動存檔）">📍 設目前為起跑點</button>
            <button class="vmini" type="button" id="cueSubL" title="起跑點往前微調 0.2 秒">−0.2s</button>
            <button class="vmini" type="button" id="cueAddL" title="起跑點往後微調 0.2 秒">+0.2s</button>
            <button class="vmini" type="button" id="cueClrL" title="重設起跑點回到 00:00.0">歸零</button>
          </div>
        </div>
        ${hasTwo?`<div class="vslot right-slot">
          <div class="vslot-head">
            <span class="vtag">最新／進步對比</span>
            <select id="selVidR" aria-label="選擇右側影片">${optsHtml(progState.rightVidIdx)}</select>
          </div>
          <div class="vstage">
            <video id="vidR" playsinline controls></video>
            <div class="vtimer" id="tmR">00:00.0</div>
            <div class="vdone" id="doneR">✓ 完成！</div>
            <div class="vscore-pill" id="pillR"></div>
            <div class="vid-err" id="errR"></div>
          </div>
          <div class="vslot-foot">
            <span class="vfn" id="fnR"></span>
            <button class="vmini" type="button" id="muteR" title="切換右側音量">🔊 有聲</button>
            <button class="vmini" type="button" id="rotBtnR" title="旋轉畫面 90 度">↻ 旋轉</button>
          </div>
          <div class="vslot-cue noprint">
            <span class="cue-lbl" id="cueR">🚩 起跑點 <b>00:00.0</b></span>
            <span class="grow"></span>
            <button class="vmini accent" type="button" id="setCueR" title="將右側目前停格畫面設為起立走路前的起跑點（自動存檔）">📍 設目前為起跑點</button>
            <button class="vmini" type="button" id="cueSubR" title="起跑點往前微調 0.2 秒">−0.2s</button>
            <button class="vmini" type="button" id="cueAddR" title="起跑點往後微調 0.2 秒">+0.2s</button>
            <button class="vmini" type="button" id="cueClrR" title="重設起跑點回到 00:00.0">歸零</button>
          </div>
        </div>`:''}
      </div>
      <details class="vid-strip noprint">
        <summary>快速切換全部影片（${visibleVids.length} 支）</summary>
        <div class="vid-strip-list">
        ${visibleVids.map((v,i)=>{const st=getVidStart(c,v);return `<span class="vchip${i===progState.leftVidIdx?' is-l':''}${i===progState.rightVidIdx?' is-r':''}">
          <span>${st>0?`<span title="已設起跑點 ${fmtClock(st)}">🚩</span> `:''}${esc(fmtShortDate(v.date))} ${esc(v.trialLabel||'')}${v.tugSec!=null?` (${v.tugSec}秒)`:''}</span>
          <button type="button" data-set-l="${i}" title="設為左側">放左</button>
          ${hasTwo?`<button type="button" data-set-r="${i}" title="設為右側">放右</button>`:''}
        </span>`;}).join('')}
        </div>
      </details>`;
  }

  const tableHtml=ser.length?`<div class="tbl-scroll"><table class="dtbl">
    <thead><tr><th>次別</th><th>測驗日期</th><th>身高 / 體重 (BMI)</th><th>TUG 秒數（採計）</th><th>TUG 步行方式</th><th>5M 步行秒數</th><th>CS-10 坐站</th><th>FR 前伸 (cm)</th></tr></thead>
    <tbody>
      ${ser.map(r=>{
        const f=r.raw;
        const t12=[num(f.tug1),num(f.tug2)].filter(x=>x!=null).join(' / ');
        const m12=[num(f.m51),num(f.m52)].filter(x=>x!=null).join(' / ');
        const f12=[num(f.fr1),num(f.fr2)].filter(x=>x!=null).join(' / ');
        const hw=(r.height||r.weight)?`${r.height??'–'}cm / ${r.weight??'–'}kg${r.bmi?` (${r.bmi})`:''}`:'–';
        return `<tr>
          <td><b>第 ${r.idx+1} 次</b></td>
          <td>${esc(fmtDate(r.date))}</td>
          <td>${hw}</td>
          <td><span class="best">${r.tug!=null?r.tug+' 秒':'–'}</span>${t12&&t12.includes('/')?`<br><small style="color:var(--muted)">(${t12})</small>`:''}</td>
          <td>${esc(r.tugMethod||'–')}</td>
          <td><span class="best">${r.m5!=null?r.m5+' 秒':'–'}</span>${m12&&m12.includes('/')?`<br><small style="color:var(--muted)">(${m12})</small>`:''}</td>
          <td><span class="best">${r.cs!=null?r.cs+' 次':'–'}</span></td>
          <td><span class="best">${r.fr!=null?r.fr+' cm':'–'}</span>${f12&&f12.includes('/')?`<br><small style="color:var(--muted)">(${f12}${r.frHand?'・'+esc(r.frHand):''})</small>`:''}</td>
        </tr>`;
      }).join('')}
    </tbody></table></div>`:`<div style="color:var(--muted);font-size:14px">此個案尚未在「體能測試表」登錄體能測試數值。</div>`;

  const summaryText=buildSummarySentence(c,ser);
  const periodStr=ser.length>=2?`${fmtDate(ser[0].date)} → ${fmtDate(ser[ser.length-1].date)}・共 ${ser.length} 次測驗`
    :ser.length===1?`初次測驗 ${fmtDate(ser[0].date)}`:'尚未登錄體能測試';
  const metaTxt=[c.sex||'–',age!=null?`${age} 歲`:'',c.group||'外部'].filter(Boolean).join('・');
  const isPresent=document.body.classList.contains('present');

  p.innerHTML=`<div class="prog-wrap">
    <div class="prog-toolbar noprint">
      <button class="btn small" id="btnPresent" type="button" title="隱藏側欄與表單列並放大字體，適合與個案或家屬一起看（按 Esc 退出）">${isPresent?'↩ 退出大螢幕模式':'🖥️ 大螢幕模式'}</button>
      <b class="present-only" style="font-size:18px;margin-left:4px">${esc(c.name||'（未命名）')}</b>
      <span class="chip present-only">${esc(metaTxt)}</span>
      <span class="chip">體能測試 <b>${ser.length}</b> 次</span>
      <span class="grow"></span>
      <label class="chip" style="cursor:pointer;display:inline-flex;align-items:center;gap:5px" title="決定匯出圖卡與影片時是否將姓名中間字去識別化">
        <input type="checkbox" id="chkMask"${progState.maskExport?' checked':''}> 匯出去識別化
      </label>
      <select class="btn small" id="selMode" title="同一次測驗測 2 回時採用的數值規則">
        <option value="eval"${progState.calcMode==='eval'?' selected':''}>採計方式：評價表規則（初測取較差／複測取較佳）</option>
        <option value="best"${progState.calcMode==='best'?' selected':''}>採計方式：每次最佳成績</option>
      </select>
      <button class="btn small wrapped" id="btnWrapped" type="button" title="以 Spotify 風格全螢幕回顧入館至今的努力足跡、榮譽稱號與分享圖卡">✨ 賦能成長回顧</button>
      <button class="btn small line" id="btnExportImg" type="button" title="產生體能進步總結圖卡 PNG、複製圖片到剪貼簿並切到電腦版 LINE 搜尋該個案">💬 傳進步圖卡到 LINE</button>
      <button class="btn small" id="btnDownloadImgOnly" type="button" title="僅下載／儲存體能進步總結圖卡 PNG 檔案">💾 僅下載圖卡</button>
      <button class="btn small warm" id="btnExportVid" type="button"${visibleVids.length<2?' disabled':''} title="先確認起跑點與加速設定，再合成 TUG 並排對比短片下載或傳送 LINE">🎬 製作＆傳送對比影片</button>
      <button class="btn small" id="btnPrintProg" type="button">🖨️ 列印成果單</button>
    </div>

    <div class="hero">
      <div class="hero-top">
        <span class="hero-name">${esc(c.name||'未命名')}</span>
        <span class="hero-span">${esc(periodStr)}</span>
        ${vf&&vf.name!==c.name?`<span class="hero-span">已自動對應影片資料夾：${esc(vf.name)}</span>`:''}
      </div>
      <p class="hero-msg">${esc(summaryText)}</p>
      <div class="hero-comment">
        <span>💬 治療師鼓勵小語：</span>
        <input id="inpComment" type="text" data-k="progressComment" value="${esc(c.progressComment||'')}" placeholder="可在此輸入要印在成果單或 LINE 圖卡上的專屬鼓勵話語（自動存檔，選填）">
      </div>
    </div>

    <section class="card" id="videoCard">
      <div class="card-h">
        <h3>🎬 TUG 影片進步對比</h3>
        <span class="sub">若前段有等待時間，先暫停在個案「起立前一刻」按「📍 設目前為起跑點」（會自動記憶），再按「同時開始對比播放」即可精準同起跑！</span>
      </div>
      ${videoSectionHtml}
    </section>

    <section class="card">
      <div class="card-h">
        <h3>🌟 體能測試進步亮點</h3>
        <span class="sub">${progState.calcMode==='eval'?'與「評價表」同口徑（初測取較差、複測取較佳）':'每次測驗取 2 回中較佳成績'}</span>
      </div>
      <div class="kpi-grid">${kpiHtml}</div>
    </section>

    <section class="card">
      <div class="card-h">
        <h3>📈 各項體能歷次變化趨勢</h3>
        <span class="sub">四項指標獨立呈現，數值變化一目了然</span>
      </div>
      <div class="charts-grid">
        ${metricChartSvg(ser,'tug','TUG 起身行走測試','秒','#c43c65',true)}
        ${metricChartSvg(ser,'m5','5 公尺步行速度','秒','#c46d0e',true)}
        ${metricChartSvg(ser,'cs','CS-10 坐站測試','次','#137a55',false)}
        ${metricChartSvg(ser,'fr','FR 功能性前伸','cm','#2563a6',false)}
      </div>
    </section>

    <section class="card">
      <div class="card-h">
        <h3>📋 歷次體能測試完整紀錄</h3>
        <span class="sub">括號內為該次第 1 回 / 第 2 回原始數值</span>
      </div>
      ${tableHtml}
    </section>
  </div>`;

  p.scrollTop=stay?keep:0;

  // 綁定成果展示頁互動事件
  $('#btnPresent')?.addEventListener('click',e=>{
    const on=document.body.classList.toggle('present');
    e.currentTarget.textContent=on?'↩ 退出大螢幕模式':'🖥️ 大螢幕模式';
  });
  $('#chkMask')?.addEventListener('change',e=>{progState.maskExport=e.target.checked;});
  $('#selMode')?.addEventListener('change',e=>{
    progState.calcMode=e.target.value;
    renderList();
    renderProgressPane(true);
  });
  $('#btnWrapped')?.addEventListener('click',()=>openWrapped());
  $('#btnExportImg')?.addEventListener('click',()=>exportProgressCard(true));
  $('#btnDownloadImgOnly')?.addEventListener('click',()=>exportProgressCard(false));
  $('#btnExportVid')?.addEventListener('click',()=>openVideoExportModal(false));
  $('#btnPrintProg')?.addEventListener('click',()=>window.print());
  $('#chkOtherVids')?.addEventListener('change',e=>{
    progState.showOtherVideos=e.target.checked;
    renderProgressPane(true);
  });

  if(visibleVids.length){
    await bindVideoPlayers(visibleVids,seq);
  }
}

function fmtClock(sec){
  if(!isFinite(sec)||sec<0)return '00:00.0';
  const m=Math.floor(sec/60),s=Math.floor(sec%60),d=Math.floor((sec-Math.floor(sec))*10);
  return `${pad2(m)}:${pad2(s)}.${d}`;
}
function vidKey(vEntry){
  if(!vEntry)return '';
  return vEntry.relFolder?`${vEntry.relFolder}/${vEntry.name}`:vEntry.name;
}
function getVidStart(c,vEntry){
  if(!c||!vEntry||!c.videoStarts)return 0;
  const v=num(c.videoStarts[vidKey(vEntry)]);
  return (v!=null&&v>0)?v:0;
}
function setVidStart(c,vEntry,sec){
  if(!c||!vEntry)return 0;
  const val=Math.max(0,Math.round((num(sec)||0)*10)/10);
  snap();
  if(!c.videoStarts||typeof c.videoStarts!=='object')c.videoStarts={};
  const k=vidKey(vEntry);
  if(val>0)c.videoStarts[k]=val;
  else delete c.videoStarts[k];
  if(!Object.keys(c.videoStarts).length)delete c.videoStarts;
  touch();
  return val;
}
function seekVideoTo(v,t){
  return new Promise(res=>{
    if(!v){res();return;}
    const maxT=isFinite(v.duration)&&v.duration>0?Math.max(0,v.duration-0.05):t;
    const target=Math.max(0,Math.min(t,maxT));
    if(Math.abs((v.currentTime||0)-target)<0.02){res();return;}
    let doneFlag=false;
    const done=()=>{if(doneFlag)return;doneFlag=true;v.removeEventListener('seeked',done);res();};
    v.addEventListener('seeked',done,{once:true});
    try{v.currentTime=target;}catch(e){done();return;}
    setTimeout(done,800);
  });
}
function fmtRelativeClock(curTime,startSec){
  if(startSec>0&&curTime<startSec-0.05){
    const pre=Math.max(0,startSec-curTime);
    return `預備 -${pre.toFixed(1)}s`;
  }
  return fmtClock(Math.max(0,curTime-startSec));
}
async function loadVideoInto(videoEl,errEl,fnEl,pillEl,vEntry,seq){
  errEl.classList.remove('show');
  fnEl.textContent=vidKey(vEntry);
  const parts=[];
  if(vEntry.tugSec!=null)parts.push(`TUG <b>${vEntry.tugSec} 秒</b>`);
  if(vEntry.method)parts.push(esc(vEntry.method));
  pillEl.innerHTML=parts.join('・');
  pillEl.style.display=parts.length?'':'none';
  try{
    let url='';
    if(vEntry.handle&&vEntry.handle.serverUrl){
      url=vEntry.handle.serverUrl;
    }else{
      const file=await vEntry.handle.getFile();
      if(seq!==progRenderSeq)return;
      url=URL.createObjectURL(file);
      progState.urls.push(url);
    }
    const startSec=getVidStart(cur,vEntry);
    const cueOnMeta=()=>{
      if(startSec>0&&isFinite(videoEl.duration)&&videoEl.duration>0){
        videoEl.currentTime=Math.min(startSec,Math.max(0,videoEl.duration-0.1));
      }
    };
    videoEl.addEventListener('loadedmetadata',cueOnMeta,{once:true});
    videoEl.src=url;
    videoEl.playbackRate=progState.speed;
    videoEl.onerror=()=>{
      errEl.innerHTML=`<div>⚠️ 此影片格式（${esc(vEntry.name)}）無法在瀏覽器直接解碼播放。</div>
        <div style="font-size:12px;opacity:.85">部分 iPhone .MOV（HEVC）檔案建議轉為 MP4 (H.264) 後即可流暢播放。</div>`;
      errEl.classList.add('show');
    };
  }catch(e){
    if(seq!==progRenderSeq)return;
    errEl.textContent='無法讀取影片檔案：'+e.message;
    errEl.classList.add('show');
  }
}
async function bindVideoPlayers(visibleVids,seq){
  const vidL=$('#vidL'),vidR=$('#vidR'),tmL=$('#tmL'),tmR=$('#tmR'),doneL=$('#doneL'),doneR=$('#doneR');
  const vEntryL=visibleVids[progState.leftVidIdx]||null;
  const vEntryR=(progState.rightVidIdx>=0&&visibleVids[progState.rightVidIdx])||null;
  const applyRot=()=>{
    if(vidL)vidL.style.transform=progState.rotL?`rotate(${progState.rotL}deg)`:'';
    if(vidR)vidR.style.transform=progState.rotR?`rotate(${progState.rotR}deg)`:'';
  };
  if(vidL&&vEntryL)await loadVideoInto(vidL,$('#errL'),$('#fnL'),$('#pillL'),vEntryL,seq);
  if(seq!==progRenderSeq)return;
  if(vidR&&vEntryR)await loadVideoInto(vidR,$('#errR'),$('#fnR'),$('#pillR'),vEntryR,seq);
  if(seq!==progRenderSeq)return;
  applyRot();

  const updateClockFor=(v,tm,done,vEntry)=>{
    if(!v||!tm)return;
    const st=getVidStart(cur,vEntry);
    tm.textContent=fmtRelativeClock(v.currentTime||0,st);
    if(done&&v.currentTime<(v.duration||999)-0.15)done.classList.remove('show');
  };
  const updateCueUI=(cueEl,clrBtn,vEntry)=>{
    if(!cueEl)return;
    const st=getVidStart(cur,vEntry);
    cueEl.innerHTML=st>0?`🚩 起跑點 <b>${fmtClock(st)}</b>`:`🚩 起跑點 <b style="color:#9eb5ae">00:00.0</b>`;
    if(clrBtn)clrBtn.disabled=st<=0;
  };
  const wireSlot=(v,tm,done,vEntry,cueEl,setBtn,subBtn,addBtn,clrBtn)=>{
    if(!v||!vEntry)return;
    updateCueUI(cueEl,clrBtn,vEntry);
    v.addEventListener('timeupdate',()=>updateClockFor(v,tm,done,vEntry));
    v.addEventListener('seeked',()=>updateClockFor(v,tm,done,vEntry));
    v.addEventListener('ended',()=>{
      const st=getVidStart(cur,vEntry);
      tm.textContent=fmtClock(Math.max(0,(v.duration||v.currentTime)-st));
      done.classList.add('show');
    });
    const applyStart=(sec,msg)=>{
      const maxT=isFinite(v.duration)&&v.duration>0?Math.max(0,v.duration-0.2):sec;
      const saved=setVidStart(cur,vEntry,Math.min(sec,maxT));
      v.pause();
      v.currentTime=saved;
      done?.classList.remove('show');
      updateCueUI(cueEl,clrBtn,vEntry);
      updateClockFor(v,tm,done,vEntry);
      if(msg)toast(msg);
    };
    setBtn?.addEventListener('click',()=>{
      const t=v.currentTime||0;
      applyStart(t,`已將起跑點設在 ${fmtClock(Math.round(t*10)/10)}（已自動存檔）`);
    });
    subBtn?.addEventListener('click',()=>{
      const base=getVidStart(cur,vEntry);
      applyStart(Math.max(0,base-0.2));
    });
    addBtn?.addEventListener('click',()=>{
      const base=getVidStart(cur,vEntry);
      applyStart(base+0.2);
    });
    clrBtn?.addEventListener('click',()=>{
      applyStart(0,'已重設起跑點為 00:00.0');
    });
  };
  wireSlot(vidL,tmL,doneL,vEntryL,$('#cueL'),$('#setCueL'),$('#cueSubL'),$('#cueAddL'),$('#cueClrL'));
  wireSlot(vidR,tmR,doneR,vEntryR,$('#cueR'),$('#setCueR'),$('#cueSubR'),$('#cueAddR'),$('#cueClrR'));

  $('#btnSyncPlay')?.addEventListener('click',async()=>{
    doneL?.classList.remove('show');doneR?.classList.remove('show');
    const stL=getVidStart(cur,vEntryL),stR=getVidStart(cur,vEntryR);
    if(vidL)vidL.pause();
    if(vidR)vidR.pause();
    await Promise.all([
      vidL?seekVideoTo(vidL,stL):Promise.resolve(),
      vidR?seekVideoTo(vidR,stR):Promise.resolve()
    ]);
    if(vidL){vidL.playbackRate=progState.speed;vidL.play().catch(()=>{});}
    if(vidR){vidR.playbackRate=progState.speed;vidR.play().catch(()=>{});}
  });
  $('#btnSyncPause')?.addEventListener('click',()=>{
    const anyPlaying=(vidL&&!vidL.paused&&!vidL.ended)||(vidR&&!vidR.paused&&!vidR.ended);
    if(anyPlaying){vidL?.pause();vidR?.pause();}
    else{if(vidL&&!vidL.ended)vidL.play().catch(()=>{});if(vidR&&!vidR.ended)vidR.play().catch(()=>{});}
  });
  $('#btnSyncReset')?.addEventListener('click',()=>{
    doneL?.classList.remove('show');doneR?.classList.remove('show');
    const stL=getVidStart(cur,vEntryL),stR=getVidStart(cur,vEntryR);
    if(vidL){vidL.pause();vidL.currentTime=stL;tmL.textContent='00:00.0';}
    if(vidR){vidR.pause();vidR.currentTime=stR;tmR.textContent='00:00.0';}
  });
  $('#spdGroup')?.addEventListener('click',e=>{
    const b=e.target.closest('button[data-spd]');if(!b)return;
    progState.speed=+b.dataset.spd;
    $$('#spdGroup button').forEach(x=>x.classList.toggle('on',x===b));
    if(vidL)vidL.playbackRate=progState.speed;
    if(vidR)vidR.playbackRate=progState.speed;
  });
  $('#muteL')?.addEventListener('click',e=>{if(!vidL)return;vidL.muted=!vidL.muted;e.currentTarget.textContent=vidL.muted?'🔇 靜音中':'🔊 有聲';});
  $('#muteR')?.addEventListener('click',e=>{if(!vidR)return;vidR.muted=!vidR.muted;e.currentTarget.textContent=vidR.muted?'🔇 靜音中':'🔊 有聲';});
  $('#rotBtnL')?.addEventListener('click',()=>{progState.rotL=(progState.rotL+90)%360;applyRot();});
  $('#rotBtnR')?.addEventListener('click',()=>{progState.rotR=(progState.rotR+90)%360;applyRot();});
  $('#selVidL')?.addEventListener('change',e=>{progState.leftVidIdx=+e.target.value;renderProgressPane(true);});
  $('#selVidR')?.addEventListener('change',e=>{progState.rightVidIdx=+e.target.value;renderProgressPane(true);});
  $$('[data-set-l]').forEach(b=>b.addEventListener('click',()=>{progState.leftVidIdx=+b.dataset.setL;renderProgressPane(true);}));
  $$('[data-set-r]').forEach(b=>b.addEventListener('click',()=>{progState.rightVidIdx=+b.dataset.setR;renderProgressPane(true);}));
}

/* ---------- 匯出 LINE 進步圖卡（高解析 PNG） ---------- */
function rrect(ctx,x,y,w,h,r){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();
}
function wrapLines(ctx,text,maxW){
  const lines=[];let line='';
  for(const ch of String(text||'')){
    if(ch==='\n'){lines.push(line);line='';continue;}
    if(ctx.measureText(line+ch).width>maxW&&line){lines.push(line);line=ch;}else line+=ch;
  }
  if(line)lines.push(line);
  return lines;
}
function drawMiniChartOnCanvas(ctx,x,y,w,h,ser,key,title,unit,color,lowIsBetter){
  rrect(ctx,x,y,w,h,14);ctx.fillStyle='#ffffff';ctx.fill();ctx.strokeStyle='#d6e0dc';ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle=color;ctx.font='bold 20px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';ctx.fillText(title,x+18,y+32);
  ctx.fillStyle='#6c7c77';ctx.font='14px "Microsoft JhengHei",sans-serif';ctx.textAlign='right';ctx.fillText(lowIsBetter?'越低越進步 ↓':'越高越進步 ↑',x+w-18,y+32);
  const pts=ser.map((r,i)=>({i,v:r[key],d:fmtShortDate(r.date)||`第${i+1}次`})).filter(p=>p.v!=null);
  if(!pts.length){ctx.fillStyle='#8c9c97';ctx.font='16px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.fillText('尚無此項測驗數值',x+w/2,y+h/2+12);return;}
  const L=x+52,R=x+w-26,T=y+66,B=y+h-38,pw=R-L,ph=B-T,vals=pts.map(p=>p.v);
  let minV=Math.min(...vals),maxV=Math.max(...vals);
  const sp=maxV-minV,pv=sp===0?Math.max(2,maxV*0.25):sp*0.24;
  minV=Math.max(0,Math.floor((minV-pv)*10)/10);maxV=Math.ceil((maxV+pv)*10)/10;if(maxV<=minV)maxV=minV+5;
  const X=k=>pts.length===1?L+pw/2:L+28+k*(pw-56)/(pts.length-1);
  const Y=v=>T+ph-((v-minV)/(maxV-minV))*ph;
  ctx.strokeStyle='#e3ebe7';ctx.lineWidth=1;ctx.font='13px "Microsoft JhengHei",sans-serif';ctx.fillStyle='#7b8c87';ctx.textAlign='right';
  for(let k=0;k<=3;k++){
    const val=minV+(maxV-minV)*k/3,yy=Y(val);
    ctx.beginPath();ctx.moveTo(L,yy);ctx.lineTo(R,yy);ctx.stroke();
    ctx.fillText(Math.abs(val)>=10?Math.round(val):Math.round(val*10)/10,L-8,yy+4);
  }
  const coords=pts.map((p,k)=>[X(k),Y(p.v),p]);
  if(coords.length>1){
    ctx.beginPath();ctx.moveTo(coords[0][0],B);coords.forEach(c=>ctx.lineTo(c[0],c[1]));ctx.lineTo(coords[coords.length-1][0],B);ctx.closePath();
    const grad=ctx.createLinearGradient(0,T,0,B);grad.addColorStop(0,color+'33');grad.addColorStop(1,color+'04');ctx.fillStyle=grad;ctx.fill();
    ctx.beginPath();coords.forEach((c,idx)=>idx?ctx.lineTo(c[0],c[1]):ctx.moveTo(c[0],c[1]));
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  }
  coords.forEach(([cx,cy,p],idx)=>{
    const isLast=idx===coords.length-1&&coords.length>1;
    ctx.beginPath();ctx.arc(cx,cy,isLast?7:5.5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=isLast?4:3;ctx.stroke();
    ctx.fillStyle=color;ctx.font=(isLast?'bold 18px':'bold 15px')+' "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.fillText(`${p.v}${unit}`,cx,cy-13);
    ctx.fillStyle='#4e5f5a';ctx.font='13.5px "Microsoft JhengHei",sans-serif';ctx.fillText(`第${p.i+1}次 ${p.d}`,cx,B+22);
  });
}
function exportProgressCard(sendToLine=true){
  if(!cur)return;
  const toLine=(sendToLine===true);
  const c=cur,ser=derivedSeries(c);
  const dispName=maskName(c.name,progState.maskExport);
  const customNote=(c.progressComment||'').trim();
  const summaryRaw=buildSummarySentence({...c,name:dispName},ser).replace(/<[^>]+>/g,'');
  const W=1080,tableRows=Math.min(ser.length,6);
  const H=1520+(customNote?90:0)+(tableRows?85+tableRows*42:0);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#f3f7f5';ctx.fillRect(0,0,W,H);
  const hGrad=ctx.createLinearGradient(0,0,W,240);hGrad.addColorStop(0,'#19614f');hGrad.addColorStop(1,'#2d9379');
  ctx.fillStyle=hGrad;ctx.fillRect(0,0,W,240);
  ctx.fillStyle='rgba(255,255,255,.86)';ctx.font='bold 22px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';ctx.fillText('自立賦能健康館｜體能進步成果報告',48,58);
  ctx.fillStyle='#ffffff';ctx.font='bold 48px "Microsoft JhengHei",sans-serif';ctx.fillText(dispName,48,124);
  const periodStr=ser.length>=2?`${fmtDate(ser[0].date)}  →  ${fmtDate(ser[ser.length-1].date)}（共 ${ser.length} 次測驗）`:ser.length===1?`初次測驗：${fmtDate(ser[0].date)}`:'尚無體能測驗資料';
  ctx.font='21px "Microsoft JhengHei",sans-serif';ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillText(periodStr,48,166);
  ctx.font='20px "Microsoft JhengHei",sans-serif';
  wrapLines(ctx,summaryRaw,W-96).slice(0,2).forEach((ln,idx)=>ctx.fillText(ln,48,202+idx*28));
  let y=268;
  if(customNote){
    rrect(ctx,40,y,W-80,74,14);ctx.fillStyle='#fff9eb';ctx.fill();ctx.strokeStyle='#f2cf8d';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#8c5308';ctx.font='bold 20px "Microsoft JhengHei",sans-serif';ctx.fillText('💬 治療師的話：'+customNote.slice(0,40),62,y+45);
    y+=92;
  }
  const kpiDefs=[
    {key:'tug',title:'TUG 起身行走（越短越好）',unit:'秒',low:true,color:'#c43c65',aidKey:'tugMethod'},
    {key:'m5',title:'5 公尺步行（越短越好）',unit:'秒',low:true,color:'#c46d0e',aidKey:'m5Method'},
    {key:'cs',title:'CS-10 坐站（越多越好）',unit:'次',low:false,color:'#137a55',aidKey:null},
    {key:'fr',title:'FR 前伸平衡（越遠越好）',unit:'cm',low:false,color:'#2563a6',aidKey:null},
  ];
  const cw=(W-80-20)/2,ch=172;
  kpiDefs.forEach((def,idx)=>{
    const col=idx%2,row=Math.floor(idx/2),kx=40+col*(cw+20),ky=y+row*(ch+18);
    rrect(ctx,kx,ky,cw,ch,16);ctx.fillStyle='#ffffff';ctx.fill();ctx.strokeStyle='#d6e0dc';ctx.lineWidth=1.5;ctx.stroke();
    rrect(ctx,kx,ky,8,ch,4);ctx.fillStyle=def.color;ctx.fill();
    ctx.fillStyle='#5a6b66';ctx.font='bold 20px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';ctx.fillText(def.title,kx+24,ky+38);
    const cmp=compareMetric(ser,def.key,def.low);
    if(!cmp){ctx.fillStyle='#9aa8a4';ctx.font='bold 28px "Microsoft JhengHei",sans-serif';ctx.fillText('尚未測驗',kx+24,ky+100);}
    else{
      const {first,last,count,diff,improved,same,pct}=cmp;let nx=kx+24;
      if(count>=2){ctx.fillStyle='#6c7c77';ctx.font='26px "Microsoft JhengHei",sans-serif';const sOld=`${first[def.key]}  →  `;ctx.fillText(sOld,nx,ky+96);nx+=ctx.measureText(sOld).width;}
      ctx.fillStyle='#182421';ctx.font='bold 42px "Microsoft JhengHei",sans-serif';const sNew=String(last[def.key]);ctx.fillText(sNew,nx,ky+98);nx+=ctx.measureText(sNew).width+6;
      ctx.fillStyle='#5a6b66';ctx.font='20px "Microsoft JhengHei",sans-serif';ctx.fillText(def.unit,nx,ky+96);
      let bTxt='',bBg='#e8f1fb',bFg='#2563a6';
      if(count>=2){
        if(improved){const verb=def.low?'快了':(def.key==='cs'?'多做':'增加');bTxt=`✨ ${verb} ${Math.abs(diff)} ${def.unit}${pct!=null?` (${def.low?'↓':'↑'}${pct}%)`:''}`;bBg='#e3f6ee';bFg='#137a55';}
        else if(same)bTxt='維持穩定';
        else{bTxt=`${def.low?'增加':'減少'} ${Math.abs(diff)} ${def.unit}`;bBg='#fff3e0';bFg='#c46d0e';}
      }else bTxt=`首次基準 (${fmtShortDate(first.date)})`;
      ctx.font='bold 18px "Microsoft JhengHei",sans-serif';
      const bw=ctx.measureText(bTxt).width+26;
      rrect(ctx,kx+24,ky+118,bw,34,17);ctx.fillStyle=bBg;ctx.fill();ctx.fillStyle=bFg;ctx.fillText(bTxt,kx+37,ky+141);
      if(def.aidKey){
        const a1=first[def.aidKey]||'',a2=last[def.aidKey]||'',aTxt=(count>=2&&a1&&a2&&a1!==a2)?`${a1}→${a2}`:a2;
        if(aTxt){ctx.fillStyle='#1f6f5c';ctx.font='bold 16px "Microsoft JhengHei",sans-serif';ctx.textAlign='right';ctx.fillText(aTxt,kx+cw-18,ky+140);ctx.textAlign='left';}
      }
    }
  });
  y+=ch*2+44;
  ctx.fillStyle='#182421';ctx.font='bold 24px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';ctx.fillText('各項體能變化趨勢',44,y);y+=18;
  const gw=(W-80-20)/2,gh=265;
  drawMiniChartOnCanvas(ctx,40,y,gw,gh,ser,'tug','TUG 起身行走','秒','#c43c65',true);
  drawMiniChartOnCanvas(ctx,40+gw+20,y,gw,gh,ser,'m5','5 公尺步行','秒','#c46d0e',true);
  drawMiniChartOnCanvas(ctx,40,y+gh+18,gw,gh,ser,'cs','CS-10 坐站','次','#137a55',false);
  drawMiniChartOnCanvas(ctx,40+gw+20,y+gh+18,gw,gh,ser,'fr','FR 前伸平衡','cm','#2563a6',false);
  y+=gh*2+52;
  if(tableRows){
    ctx.fillStyle='#182421';ctx.font='bold 22px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';ctx.fillText('歷次測驗紀錄',44,y);y+=16;
    const cols=[90,175,145,165,145,130,150],headers=['次別','日期','TUG (秒)','步行方式','5M (秒)','CS-10','FR (cm)'],tx=40,tw=W-80;
    rrect(ctx,tx,y,tw,44+tableRows*42,12);ctx.fillStyle='#ffffff';ctx.fill();ctx.strokeStyle='#d6e0dc';ctx.stroke();
    ctx.fillStyle='#e7f2ee';ctx.fillRect(tx+1,y+1,tw-2,43);
    ctx.fillStyle='#182421';ctx.font='bold 17px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';
    let cx=tx;headers.forEach((h,i)=>{ctx.fillText(h,cx+cols[i]/2,y+29);cx+=cols[i];});
    ser.slice(0,tableRows).forEach((r,ri)=>{
      const ry=y+44+ri*42;
      if(ri%2===1){ctx.fillStyle='#f8fbfa';ctx.fillRect(tx+1,ry,tw-2,42);}
      ctx.strokeStyle='#e5ece9';ctx.beginPath();ctx.moveTo(tx,ry);ctx.lineTo(tx+tw,ry);ctx.stroke();
      const vals=[`第 ${r.idx+1} 次`,fmtDate(r.date),r.tug!=null?`${r.tug} 秒`:'–',r.tugMethod||'–',r.m5!=null?`${r.m5} 秒`:'–',r.cs!=null?`${r.cs} 次`:'–',r.fr!=null?`${r.fr} cm`:'–'];
      ctx.fillStyle='#24332f';let x2=tx;
      vals.forEach((v,i)=>{ctx.font=(i===0||i===2)?'bold 17px "Microsoft JhengHei",sans-serif':'17px "Microsoft JhengHei",sans-serif';ctx.fillText(v,x2+cols[i]/2,ry+27);x2+=cols[i];});
    });
  }
  ctx.fillStyle='#7b8c87';ctx.font='15px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';
  const today=new Date(),st=`${today.getFullYear()}/${pad2(today.getMonth()+1)}/${pad2(today.getDate())}`;
  ctx.fillText(`自立賦能健康館・製表日期 ${st}`,W/2,H-24);
  const fstamp=`${today.getFullYear()}${pad2(today.getMonth()+1)}${pad2(today.getDate())}`;
  const fname=`${fstamp}_${dispName}_體能進步圖卡.png`;
  cv.toBlob(async blob=>{
    if(!blob){toast('無法產生圖卡，請重試');return;}
    if(toLine&&IS_SERVER_HOST){
      const cli=serverClients.find(x=>(x.name||'').trim()===(c.name||'').trim());
      const lineName=(cli&&cli.lineName)||c.name||'';
      toast(`📤 正在產生「${fname}」並複製圖卡切換到 LINE 搜尋「${lineName}」…`);
      try{
        const url=`/api/line/send-file?fileName=${encodeURIComponent(fname)}&lineName=${encodeURIComponent(lineName)}&category=${encodeURIComponent('體能進步圖卡')}&clipMode=image&autoFocus=1`;
        const resp=await fetch(url,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob});
        const j=await resp.json();
        if(!resp.ok||!j.ok)throw new Error(j.error||'傳送 LINE 失敗');
        if(j.fileCopied&&j.lineFound){
          toast(`💬 已複製進步圖卡並切到 LINE 搜尋「${lineName}」，直接按 Ctrl+V 即可貼上傳送！`);
        }else if(j.fileCopied){
          toast('💬 已將進步圖卡複製到剪貼簿（未偵測到開啟中的電腦版 LINE，開啟聊天室按 Ctrl+V 即可貼上）！');
        }else{
          toast(`圖卡已儲存至【個案系統】\\匯出報表\\體能進步圖卡\\${fname}！`);
        }
        return;
      }catch(err){
        toast(`LINE 傳送切換失敗（${err.message}），改為本機存檔`);
      }
    }
    if(toLine&&!IS_SERVER_HOST){
      let copied=false;
      try{
        if(navigator.clipboard&&window.ClipboardItem){
          await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
          copied=true;
        }
      }catch(_){}
      const a=document.createElement('a');a.download=fname;a.href=cv.toDataURL('image/png');a.click();
      toast(copied?`💬 已複製進步圖卡到剪貼簿並下載「${fname}」，切到 LINE 按 Ctrl+V 即可貼上！`:`已下載「${fname}」，可直接拖進 LINE 傳給家屬！`);
      return;
    }
    if(await saveBlob(blob,fname,'體能進步圖卡')){
      toast(`已匯出「${fname}」至桌面【個案系統】\\匯出報表\\體能進步圖卡！`);
    }else{
      const a=document.createElement('a');a.download=fname;a.href=cv.toDataURL('image/png');a.click();
      toast(`已下載「${fname}」，可直接拖進 LINE 傳給家屬！`);
    }
  },'image/png');
}

/* ---------- 匯出並排對比短片（Canvas + MediaRecorder） ---------- */
function updateExpCueInfo(){
  const box=$('#expCueInfo');if(!box||!cur)return;
  const vL=currentCaseVideos[+$('#expLeft').value],vR=currentCaseVideos[+$('#expRight').value];
  const stL=getVidStart(cur,vL),stR=getVidStart(cur,vR);
  if(stL>0||stR>0){
    box.hidden=false;
    box.textContent=`🚩 已套用對齊起跑點：左側從 ${fmtClock(stL)} 開始｜右側從 ${fmtClock(stR)} 開始（匯出後碼表皆從 00:00.0 起算）`;
  }else{
    box.hidden=true;
  }
}
function buildProgressLineMessage(c,vL,vR,ser){
  const cli=serverClients.find(x=>(x.name||'').trim()===(c.name||'').trim());
  const greet=(cli&&cli.greeting)||`${c.name||''} 學員／家屬您好：`;
  const lines=[greet];
  lines.push(`與您分享 ${c.name||''} 在自立賦能健康館的 TUG 體能進步對比影片！`);
  if(vL&&vR&&vL.tugSec!=null&&vR.tugSec!=null){
    const diff=Math.round((vL.tugSec-vR.tugSec)*10)/10;
    if(diff>0)lines.push(`✨ TUG 起身行走從 ${fmtDate(vL.date)}（${vL.tugSec} 秒）進步到 ${fmtDate(vR.date)}（${vR.tugSec} 秒），快了 ${diff} 秒！`);
    else lines.push(`📅 對比日期：${fmtDate(vL.date)}（${vL.tugSec} 秒）→ ${fmtDate(vR.date)}（${vR.tugSec} 秒）`);
  }
  const note=(c.progressComment||'').trim()||buildSummarySentence(c,ser).replace(/<[^>]+>/g,'');
  if(note)lines.push(`💬 ${note}`);
  lines.push('自立賦能健康館 團隊敬上');
  return lines.join('\n');
}
function openVideoExportModal(autoStartLine=false){
  if(currentCaseVideos.length<2){toast('此個案需要至少 2 支影片才能製作並排對比短片');return;}
  const opts=currentCaseVideos.map((v,i)=>`<option value="${i}">${esc(v.label)}</option>`).join('');
  $('#expLeft').innerHTML=opts;$('#expRight').innerHTML=opts;
  $('#expLeft').value=String(progState.leftVidIdx>=0?progState.leftVidIdx:0);
  $('#expRight').value=String(progState.rightVidIdx>=0?progState.rightVidIdx:currentCaseVideos.length-1);
  $('#expMask').checked=progState.maskExport;
  const cli=serverClients.find(x=>(x.name||'').trim()===(cur.name||'').trim());
  $('#expLineName').value=(cli&&cli.lineName)||cur.name||'';
  const vL=currentCaseVideos[+$('#expLeft').value],vR=currentCaseVideos[+$('#expRight').value];
  $('#expLineMsg').value=buildProgressLineMessage(cur,vL,vR,derivedSeries(cur));
  lastExportedVidPath='';
  $('#recLineReadyBar').hidden=true;
  updateExpCueInfo();
  $('#recBar').style.width='0%';
  $('#recStatus').textContent='準備就緒。按下「💬 一鍵製作並傳送 LINE」後請保持此分頁在前景直到完成。';
  $('#btnStartRec').disabled=false;$('#btnStartRecAndLine').disabled=false;$('#btnCancelRec').disabled=true;
  const cv=$('#recCanvas'),ctx=cv.getContext('2d');
  ctx.fillStyle='#13201d';ctx.fillRect(0,0,cv.width,cv.height);
  ctx.fillStyle='#d7e8e2';ctx.font='bold 28px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';
  ctx.fillText('按下「💬 一鍵製作並傳送 LINE」即會自動合成並切換至電腦版 LINE',cv.width/2,cv.height/2);
  $('#vidModal').classList.add('show');
  if(autoStartLine&&IS_SERVER_HOST){
    setTimeout(()=>startVideoExport(true),250);
  }
}
function drawVideoContain(ctx,video,x,y,w,h,rotDeg){
  const vw=video.videoWidth||16,vh=video.videoHeight||9,swapped=(rotDeg%180)!==0;
  const effW=swapped?vh:vw,effH=swapped?vw:vh,scale=Math.min(w/effW,h/effH),dw=vw*scale,dh=vh*scale;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x+w/2,y+h/2);
  if(rotDeg)ctx.rotate(rotDeg*Math.PI/180);
  ctx.drawImage(video,-dw/2,-dh/2,dw,dh);ctx.restore();
}
function drawOutroFrame(ctx,W,H,c,dispName,ser){
  const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#165546');g.addColorStop(1,'#26846d');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(255,255,255,.88)';ctx.font='bold 26px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.fillText('自立賦能健康館｜體能進步成果',W/2,74);
  ctx.fillStyle='#ffffff';ctx.font='bold 54px "Microsoft JhengHei",sans-serif';ctx.fillText(`${dispName} 的努力成果 ✨`,W/2,146);
  const defs=[
    {key:'tug',title:'TUG 起身行走',unit:'秒',low:true,color:'#e05780'},
    {key:'m5',title:'5 公尺步行',unit:'秒',low:true,color:'#f09a29'},
    {key:'cs',title:'CS-10 坐站',unit:'次',low:false,color:'#27ae7a'},
    {key:'fr',title:'FR 前伸平衡',unit:'cm',low:false,color:'#4a90e2'},
  ];
  const bw=276,bh=250,gap=22,sx=(W-(bw*4+gap*3))/2,sy=210;
  defs.forEach((d,i)=>{
    const x=sx+i*(bw+gap);
    rrect(ctx,x,sy,bw,bh,18);ctx.fillStyle='rgba(255,255,255,.95)';ctx.fill();
    rrect(ctx,x,sy,bw,9,5);ctx.fillStyle=d.color;ctx.fill();
    ctx.fillStyle='#4e5f5a';ctx.font='bold 22px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.fillText(d.title,x+bw/2,sy+50);
    const cmp=compareMetric(ser,d.key,d.low);
    if(!cmp){ctx.fillStyle='#9aa8a4';ctx.font='24px "Microsoft JhengHei",sans-serif';ctx.fillText('尚無紀錄',x+bw/2,sy+140);}
    else{
      const {first,last,count,diff,improved,pct}=cmp;
      if(count>=2){ctx.fillStyle='#738580';ctx.font='24px "Microsoft JhengHei",sans-serif';ctx.fillText(`${first[d.key]} ${d.unit}  ↓`,x+bw/2,sy+98);}
      ctx.fillStyle='#182421';ctx.font='bold 46px "Microsoft JhengHei",sans-serif';ctx.fillText(`${last[d.key]} ${d.unit}`,x+bw/2,sy+158);
      if(count>=2&&improved){
        const verb=d.low?'快了':(d.key==='cs'?'多做':'增加');
        const txt=`${verb} ${Math.abs(diff)} ${d.unit}${pct!=null?` (${pct}%)`:''}`;
        rrect(ctx,x+22,sy+186,bw-44,40,20);ctx.fillStyle='#e3f6ee';ctx.fill();
        ctx.fillStyle='#137a55';ctx.font='bold 20px "Microsoft JhengHei",sans-serif';ctx.fillText(txt,x+bw/2,sy+213);
      }
    }
  });
  const note=(c.progressComment||'').trim()||buildSummarySentence({...c,name:dispName},ser).replace(/<[^>]+>/g,'');
  ctx.fillStyle='#ffffff';ctx.font='24px "Microsoft JhengHei",sans-serif';
  wrapLines(ctx,note,W-140).slice(0,2).forEach((ln,idx)=>ctx.fillText(ln,W/2,530+idx*36));
}
async function startVideoExport(sendToLine=false){
  if(typeof MediaRecorder==='undefined'){toast('此瀏覽器不支援影片錄製功能，請改用最新版 Chrome 或 Edge');return;}
  const c=cur,vLInfo=currentCaseVideos[+$('#expLeft').value],vRInfo=currentCaseVideos[+$('#expRight').value];
  if(!c||!vLInfo||!vRInfo)return;
  const speed=+$('#expSpeed').value||1,includeOutro=$('#expOutro').checked,dispName=maskName(c.name,$('#expMask').checked),ser=derivedSeries(c);
  recAbort=false;$('#btnStartRec').disabled=true;$('#btnStartRecAndLine').disabled=true;$('#btnCancelRec').disabled=false;$('#recLineReadyBar').hidden=true;$('#recStatus').textContent='正在載入兩支影片…';
  const mkVid=async info=>{
    let url='',isObjUrl=false;
    if(info.handle&&info.handle.serverUrl){
      url=info.handle.serverUrl;
    }else{
      const f=await info.handle.getFile();
      url=URL.createObjectURL(f);
      isObjUrl=true;
    }
    const v=document.createElement('video');
    v.muted=true;v.playsInline=true;v.preload='auto';
    await new Promise((res,rej)=>{
      let settled=false;
      const cleanup=()=>{clearTimeout(timer);clearInterval(abortChk);v.onloadeddata=null;v.onerror=null;};
      const ok=()=>{if(settled)return;settled=true;cleanup();res();};
      const fail=(msg)=>{if(settled)return;settled=true;cleanup();try{v.pause();v.removeAttribute('src');v.load();}catch(_){}if(isObjUrl)try{URL.revokeObjectURL(url);}catch(_){}rej(new Error(msg));};
      const timer=setTimeout(()=>fail(`載入影片逾時（${info.name}），請重試或確認伺服器狀態`),25000);
      const abortChk=setInterval(()=>{if(recAbort)fail('已中止製作。');},150);
      v.onloadeddata=ok;
      v.onerror=()=>fail(`無法解碼影片：${info.name}`);
      v.src=url;
    });
    return{v,url,isObjUrl};
  };
  let oL,oR;
  try{[oL,oR]=await Promise.all([mkVid(vLInfo),mkVid(vRInfo)]);}
  catch(e){$('#recStatus').textContent=(recAbort?'⏹️ ':'❌ ')+e.message;$('#btnStartRec').disabled=false;$('#btnStartRecAndLine').disabled=false;$('#btnCancelRec').disabled=true;return;}
  if(recAbort){
    [oL,oR].forEach(o=>{try{o.v.pause();o.v.removeAttribute('src');o.v.load();}catch(_){}if(o.isObjUrl)try{URL.revokeObjectURL(o.url);}catch(_){}});
    $('#recStatus').textContent='已中止製作。';$('#btnStartRec').disabled=false;$('#btnStartRecAndLine').disabled=false;$('#btnCancelRec').disabled=true;return;
  }
  const cv=$('#recCanvas'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
  const mimeCandidates=['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
  const mimeType=mimeCandidates.find(m=>MediaRecorder.isTypeSupported(m))||'',ext=mimeType.includes('mp4')?'mp4':'webm';
  const stream=cv.captureStream(30),chunks=[];
  const rec=new MediaRecorder(stream,mimeType?{mimeType,videoBitsPerSecond:3200000}:{videoBitsPerSecond:3200000});
  activeRecorder=rec;rec.ondataavailable=e=>{if(e.data&&e.data.size>0)chunks.push(e.data);};
  const donePromise=new Promise(res=>{rec.onstop=res;});
  const durL=oL.v.duration||10,durR=oR.v.duration||10;
  const startL=Math.min(getVidStart(c,vLInfo),Math.max(0,durL-0.2));
  const startR=Math.min(getVidStart(c,vRInfo),Math.max(0,durR-0.2));
  const remL=Math.max(0.5,durL-startL),remR=Math.max(0.5,durR-startR);
  const maxDur=Math.max(remL,remR),outroSec=includeOutro?3.5:0,totalRealSec=(maxDur/speed)+outroSec;
  await Promise.all([seekVideoTo(oL.v,startL),seekVideoTo(oR.v,startR)]);
  oL.v.playbackRate=speed;oR.v.playbackRate=speed;
  rec.start(250);const tStart=performance.now();
  await Promise.all([oL.v.play().catch(()=>{}),oR.v.play().catch(()=>{})]);
  const drawCompareFrame=()=>{
    ctx.fillStyle='#0f1917';ctx.fillRect(0,0,W,H);
    const hg=ctx.createLinearGradient(0,0,W,0);hg.addColorStop(0,'#19614f');hg.addColorStop(1,'#26846d');
    ctx.fillStyle=hg;ctx.fillRect(0,0,W,84);
    ctx.fillStyle='#ffffff';ctx.font='bold 30px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';
    ctx.fillText(`自立賦能健康館｜${dispName} TUG 進步對比`,28,52);
    const diffTxt=(vLInfo.tugSec!=null&&vRInfo.tugSec!=null&&vRInfo.tugSec<vLInfo.tugSec)?`✨ 快了 ${Math.round((vLInfo.tugSec-vRInfo.tugSec)*10)/10} 秒！`:(speed>1?`${speed}x 加速對比`:'');
    if(diffTxt){ctx.font='bold 24px "Microsoft JhengHei",sans-serif';ctx.textAlign='right';ctx.fillStyle='#ffe999';ctx.fillText(diffTxt,W-28,51);}
    const pad=16,topY=98,subH=44,slotW=(W-pad*3)/2,slotH=H-topY-pad;
    const drawSlot=(sx,vEl,info,isRight,rot,stOffset)=>{
      rrect(ctx,sx,topY,slotW,subH,10);ctx.fillStyle=isRight?'#1f6f5c':'#334440';ctx.fill();
      ctx.fillStyle='#fff';ctx.font='bold 21px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';
      ctx.fillText(`${isRight?'最新':'起點'}・${fmtDate(info.date)}${info.tugSec!=null?`（${info.tugSec}秒）`:''}`,sx+14,topY+29);
      if(info.method){ctx.textAlign='right';ctx.font='18px "Microsoft JhengHei",sans-serif';ctx.fillStyle='#c8f2e4';ctx.fillText(info.method,sx+slotW-14,topY+29);}
      const vy=topY+subH+6,vh=slotH-subH-6;ctx.fillStyle='#070b0a';ctx.fillRect(sx,vy,slotW,vh);
      drawVideoContain(ctx,vEl,sx,vy,slotW,vh,rot);
      const rawT=vEl.ended?(vEl.duration||vEl.currentTime):vEl.currentTime;
      const curT=Math.max(0,rawT-stOffset);
      rrect(ctx,sx+12,vy+12,128,40,8);ctx.fillStyle='rgba(0,0,0,.72)';ctx.fill();
      ctx.fillStyle='#ffffff';ctx.font='bold 24px Consolas,monospace';ctx.textAlign='center';ctx.fillText(fmtClock(curT),sx+76,vy+40);
      if(vEl.ended){
        rrect(ctx,sx+slotW-134,vy+12,122,40,20);ctx.fillStyle='#16a34a';ctx.fill();
        ctx.fillStyle='#ffffff';ctx.font='bold 21px "Microsoft JhengHei",sans-serif';ctx.fillText('✓ 完成！',sx+slotW-73,vy+39);
      }
    };
    drawSlot(pad,oL.v,vLInfo,false,progState.rotL,startL);
    drawSlot(pad*2+slotW,oR.v,vRInfo,true,progState.rotR,startR);
  };
  let outroStarted=0;
  await new Promise(resolve=>{
    const tick=()=>{
      if(recAbort){resolve();return;}
      const bothDone=(oL.v.ended||oL.v.currentTime>=durL-0.05)&&(oR.v.ended||oR.v.currentTime>=durR-0.05);
      const elapsed=(performance.now()-tStart)/1000,timedOut=elapsed>(maxDur/speed)+8;
      const pct=Math.min(99,Math.round(elapsed/totalRealSec*100));$('#recBar').style.width=pct+'%';
      if(!bothDone&&!timedOut){drawCompareFrame();$('#recStatus').textContent=`正在合成並排影片… ${pct}%（請保持此分頁在前景）`;requestAnimationFrame(tick);}
      else if(includeOutro){
        if(!outroStarted)outroStarted=performance.now();
        drawOutroFrame(ctx,W,H,c,dispName,ser);$('#recStatus').textContent=`正在錄製片尾體能進步總結卡… ${pct}%`;
        if((performance.now()-outroStarted)/1000<outroSec)requestAnimationFrame(tick);else resolve();
      }else resolve();
    };
    requestAnimationFrame(tick);
  });
  oL.v.pause();oR.v.pause();if(rec.state!=='inactive')rec.stop();await donePromise;
  [oL,oR].forEach(o=>{try{o.v.removeAttribute('src');o.v.load();}catch(_){}if(o.isObjUrl)try{URL.revokeObjectURL(o.url);}catch(_){}});activeRecorder=null;
  $('#btnStartRec').disabled=false;$('#btnStartRecAndLine').disabled=false;$('#btnCancelRec').disabled=true;
  if(recAbort){$('#recStatus').textContent='已中止製作。';$('#recBar').style.width='0%';return;}
  $('#recBar').style.width='100%';
  const blob=new Blob(chunks,{type:mimeType||'video/webm'}),sizeMB=Math.round(blob.size/1048576*10)/10;
  const today=new Date(),fstamp=`${today.getFullYear()}${pad2(today.getMonth()+1)}${pad2(today.getDate())}`;
  const fname=`${fstamp}_${dispName}_TUG進步對比.${ext}`;
  if(sendToLine&&IS_SERVER_HOST){
    const lineName=($('#expLineName').value||c.name||'').trim();
    $('#recStatus').textContent=`📤 正在儲存「${fname}」（${sizeMB} MB）並自動切換電腦版 LINE 搜尋「${lineName}」…`;
    try{
      const resp=await fetch(`/api/line/send-file?fileName=${encodeURIComponent(fname)}&lineName=${encodeURIComponent(lineName)}&autoFocus=1`,{
        method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob
      });
      const j=await resp.json();
      if(!resp.ok||!j.ok)throw new Error(j.error||'傳送至 LINE 失敗');
      lastExportedVidPath=j.filePath||'';
      $('#recLineReadyBar').hidden=false;
      if(!j.fileCopied){
        $('#recStatus').textContent=`⚠️ 影片已儲存於本機資料夾，但剪貼簿寫入未成功；請點下方「📂 開啟影片資料夾」直接拖曳影片進 LINE 聊天室傳送！`;
        toast('影片已存檔，請點「📂 開啟影片資料夾」拖曳進 LINE 傳送');
      }else if(j.lineFound){
        $('#recStatus').textContent=`✅ 影片已複製到剪貼簿並切到 LINE 搜尋「${lineName}」！點選聊天室後按 Ctrl+V → Enter 即可傳送（若此版 LINE 不支援 Ctrl+V 貼影片檔，請點下方「📂 開啟影片資料夾」直接拖進 LINE）。`;
        toast(`💬 已複製對比影片並切換到 LINE 搜尋「${lineName}」，直接 Ctrl+V 即可傳送！`);
      }else{
        $('#recStatus').textContent=`✅ 影片已存檔並複製到剪貼簿（未偵測到開啟中的電腦版 LINE，請開啟 LINE 聊天室直接 Ctrl+V 或開啟影片資料夾拖入）！`;
        toast('影片已複製到剪貼簿，請開啟電腦版 LINE 按 Ctrl+V 貼上傳送！');
      }
    }catch(err){
      $('#recStatus').textContent=`❌ 傳送 LINE 失敗：${err.message}（改存至本機資料夾）`;
      await saveBlob(blob,fname,'LINE進步對比影片');
    }
    return;
  }
  if(await saveBlob(blob,fname,'LINE進步對比影片')){
    $('#recStatus').textContent=`✅ 完成！已儲存至桌面【個案系統】\\匯出報表\\LINE進步對比影片\\${fname}（約 ${sizeMB} MB）！`;
    toast(`已匯出對比影片（${sizeMB} MB）至【個案系統】\\匯出報表！`);
  }
}

