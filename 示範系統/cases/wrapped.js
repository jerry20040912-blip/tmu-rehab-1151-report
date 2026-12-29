'use strict';
/* ========== Spotify 風格個人賦能成長回顧（入館至今） ========== */
const wrapState={
  open:false,
  stats:null,
  slides:[],
  idx:0,
  paused:false,
  timer:null,
  urls:[],
  seq:0,
};

function fmtInt(n){return Math.round(n).toLocaleString('en-US');}
function parseWeightNum(v){
  const m=String(v??'').match(/(\d+(?:\.\d+)?)/);
  return m?+m[1]:null;
}

async function computeWrappedStats(c){
  const ser=derivedSeries(c);
  const visits=(Array.isArray(c.visits)?c.visits:[]).filter(v=>v&&(v.date||Object.keys(v).some(k=>k!=='cond'&&v[k]!=null&&v[k]!==''&&v[k]!==false)));
  const asList=Array.isArray(c.as)?c.as:[];
  const reviews=(Array.isArray(c.reviews)?c.reviews:[]).filter(r=>r&&(r.date||r.result||r.report));

  // 入館起始日（優先初次使用日，否則從所有紀錄取最早日期）
  const candDates=[];
  if(/^\d{4}-\d{2}-\d{2}$/.test(c.firstUse||''))candDates.push(c.firstUse);
  visits.forEach(v=>{if(/^\d{4}-\d{2}-\d{2}$/.test(v.date||''))candDates.push(v.date);});
  ser.forEach(r=>{if(/^\d{4}-\d{2}-\d{2}$/.test(r.date||''))candDates.push(r.date);});
  asList.forEach(a=>{if(a&&/^\d{4}-\d{2}-\d{2}$/.test(a.date||''))candDates.push(a.date);});
  const createdDay=String(c.createdAt||'').slice(0,10);
  if(!candDates.length&&/^\d{4}-\d{2}-\d{2}$/.test(createdDay))candDates.push(createdDay);
  candDates.sort();
  const startDate=(/^\d{4}-\d{2}-\d{2}$/.test(c.firstUse||''))?c.firstUse:(candDates[0]||'');
  const today=todayStr();
  const daysSinceJoin=startDate?Math.max(1,Math.floor((new Date(today+'T00:00')-new Date(startDate+'T00:00'))/86400000)+1):null;

  // 出席與訓練統計
  const uniqDates=new Set();
  const monthCounts={};
  const weekdayCounts=[0,0,0,0,0,0,0];
  let totalWalkM=0,totalReps=0,gymCount=0,totalWaterCc=0;
  const machReps={};
  REC_M.forEach(([,k])=>{machReps[k]=0;});

  visits.forEach((v,idx)=>{
    const d=v.date||'';
    if(/^\d{4}-\d{2}-\d{2}$/.test(d)){
      uniqDates.add(d);
      const ym=d.slice(0,7);
      monthCounts[ym]=(monthCounts[ym]||0)+1;
      const wd=new Date(d+'T00:00').getDay();
      if(!isNaN(wd))weekdayCounts[wd]++;
    }else{
      uniqDates.add('_row_'+idx);
    }
    const wSum=(v.total!=null&&v.total!=='')?num(v.total):num(visitSum(v));
    if(wSum!=null&&wSum>0)totalWalkM+=wSum;
    REC_M.forEach(([,k])=>{
      const a=num(v['m_'+k+'_a'])||0,b=num(v['m_'+k+'_b'])||0;
      const s=Math.max(0,a)+Math.max(0,b);
      machReps[k]+=s;
      totalReps+=s;
    });
    if(v.gym)gymCount++;
    const wt=num(v.water);
    if(wt!=null&&wt>0)totalWaterCc+=wt;
  });

  totalWalkM=Math.round(totalWalkM*10)/10;
  const visitDays=uniqDates.size;
  const monthKeys=Object.keys(monthCounts).sort();
  let bestMonth=null;
  monthKeys.forEach(ym=>{
    if(!bestMonth||monthCounts[ym]>bestMonth.count){
      const [yy,mm]=ym.split('-');
      bestMonth={ym,label:`${yy} 年 ${+mm} 月`,count:monthCounts[ym]};
    }
  });
  let favWeekday='',favWdMax=0;
  weekdayCounts.forEach((cnt,idx)=>{if(cnt>favWdMax){favWdMax=cnt;favWeekday='星期'+'日一二三四五六'[idx];}});

  let topMachine=null;
  REC_M.forEach(([label,k])=>{
    const mInfo=MACH.find(x=>x.k===k);
    const fullName=mInfo?mInfo.t:label;
    if(machReps[k]>0&&(!topMachine||machReps[k]>topMachine.reps)){
      topMachine={key:k,name:fullName,reps:Math.round(machReps[k])};
    }
  });

  // 器材負重進步
  let topWeightGain=null;
  MACH.forEach(m=>{
    const ws=(get(c,`mc.${m.k}.w`)||[]).map(x=>({d:x&&x.d||'',v:parseWeightNum(x&&x.v)})).filter(x=>x.v!=null);
    if(ws.length>=2){
      const first=ws[0].v,last=ws[ws.length-1].v,diff=Math.round((last-first)*10)/10;
      if(diff>0&&(!topWeightGain||diff>topWeightGain.diff)){
        topWeightGain={name:m.t,from:first,to:last,diff};
      }
    }
  });

  // 體能進步分析
  const fitDefs=[
    {key:'tug',name:'TUG 起身行走',short:'TUG',unit:'秒',low:true},
    {key:'m5',name:'5 公尺步行',short:'5M步行',unit:'秒',low:true},
    {key:'cs',name:'CS-10 坐站測試',short:'CS-10',unit:'次',low:false},
    {key:'fr',name:'FR 功能性前伸',short:'FR平衡',unit:'cm',low:false},
  ];
  const fitComparisons=fitDefs.map(def=>{
    const cmp=compareMetric(ser,def.key,def.low);
    if(!cmp)return null;
    const verb=def.low?'快了':(def.key==='cs'?'多做':'增加');
    return{...def,...cmp,verb};
  }).filter(Boolean);
  const improvedFits=fitComparisons.filter(x=>x.count>=2&&x.improved);
  const starBreakthrough=[...improvedFits].sort((a,b)=>(b.pct||0)-(a.pct||0))[0]||null;

  const firstAid=ser.length?(ser[0].tugMethod||ser[0].m5Method||''):'';
  const lastAid=ser.length?(ser[ser.length-1].tugMethod||ser[ser.length-1].m5Method||''):'';
  const aidUpgrade=(ser.length>=2&&firstAid&&lastAid&&firstAid!==lastAid&&(WALK_RANK[lastAid]??-1)>(WALK_RANK[firstAid]??-1))
    ?{from:firstAid,to:lastAid}:null;

  // ADL 與目標複評
  const adlScores=asList.map((a,i)=>({idx:i,date:a&&a.date||'',score:scoreOf(a,'adl',ADL.length)})).filter(x=>x.score!=null);
  const adlFirst=adlScores.length?adlScores[0]:null;
  const adlLast=adlScores.length?adlScores[adlScores.length-1]:null;
  const adlDiff=(adlFirst&&adlLast&&adlScores.length>=2)?(adlLast.score-adlFirst.score):0;
  const achievedReviews=reviews.filter(r=>r.result==='達成'||r.result==='部分達成');
  const fullAchievedCount=reviews.filter(r=>r.result==='達成').length;

  // 影片配對（若有連接 TUG 資料夾）
  let tugVideos=[],vidPair=null;
  const vf=matchVideoFolder(c.name);
  if(vf){
    try{
      const raw=await scanFolderVideos(vf);
      const attached=attachFitToVideos(raw,ser);
      tugVideos=attached.filter(v=>v.isTug);
      if(tugVideos.length>=2){
        const [li,ri]=defaultComparePair(tugVideos);
        if(li>=0&&ri>=0&&li!==ri)vidPair=[tugVideos[li],tugVideos[ri]];
      }
    }catch(e){}
  }

  const trackLaps=Math.round((totalWalkM/400)*10)/10;
  const walkKm=Math.round((totalWalkM/1000)*100)/100;
  const waterLiters=Math.round((totalWaterCc/1000)*10)/10;

  const stats={
    c,ser,startDate,daysSinceJoin,visitDays,activeMonths:monthKeys.length,bestMonth,favWeekday,
    totalWalkM,trackLaps,walkKm,totalReps:Math.round(totalReps),topMachine,topWeightGain,
    gymCount,totalWaterCc:Math.round(totalWaterCc),waterLiters,
    fitComparisons,improvedFits,starBreakthrough,aidUpgrade,
    adlScores,adlFirst,adlLast,adlDiff,reviews,achievedReviews,fullAchievedCount,
    tugVideos,vidPair
  };
  stats.award=pickWrappedAward(stats);
  stats.summaryStats=pickSummaryStats(stats);
  return stats;
}

function pickWrappedAward(s){
  let main=null;
  if(s.aidUpgrade){
    main={icon:'⚡',title:'步態突破星',sub:`步行方式從「${s.aidUpgrade.from}」升級為「${s.aidUpgrade.to}」`,desc:'每一步的穩健與進步，都是邁向自在生活最耀眼的勳章！'};
  }else if(s.improvedFits.length>=3||(s.starBreakthrough&&(s.starBreakthrough.pct||0)>=20)){
    const sb=s.starBreakthrough;
    main={icon:'🏆',title:'體能進步王',sub:sb?`${sb.name}${sb.verb} ${Math.abs(sb.diff)} ${sb.unit}（進步 ${sb.pct}%）`:`多達 ${s.improvedFits.length} 項體能指標同步成長`,desc:'數字不會說謊，您的持續投入讓身體越來越有活力與彈性！'};
  }else if(s.totalWalkM>=5000){
    main={icon:'🏃',title:'健走千里達人',sub:`累積步行 ${fmtInt(s.totalWalkM)} 公尺（約操場 ${s.trackLaps} 圈）`,desc:'一步一腳印走出驚人里程，是館內最令人佩服的健走榜樣！'};
  }else if(s.visitDays>=30||(s.bestMonth&&s.bestMonth.count>=12)){
    main={icon:'🌟',title:'全勤模範生',sub:`累積來館 ${s.visitDays} 天${s.bestMonth?`・單月最高 ${s.bestMonth.count} 天`:''}`,desc:'把運動養成每天最棒的習慣，您的堅持就是自立賦能最大的力量！'};
  }else if(s.totalReps>=3000||s.topWeightGain){
    main={icon:'💪',title:'肌力鋼鐵達人',sub:s.topWeightGain?`${s.topWeightGain.name}負重從 ${s.topWeightGain.from} 提升至 ${s.topWeightGain.to}`:`器材訓練累積達 ${fmtInt(s.totalReps)} 次`,desc:'一次次的推舉與伸展，為日常生活存下滿滿的肌力存摺！'};
  }else if(s.improvedFits.length>=1){
    const sb=s.starBreakthrough;
    main={icon:'🚀',title:'穩健成長星',sub:`${sb.name}${sb.verb} ${Math.abs(sb.diff)} ${sb.unit}${sb.pct!=null?`（${sb.pct}%）`:''}`,desc:'每一次複評都在超越昨天的自己，繼續保持這份好節奏！'};
  }else if(s.totalWalkM>=1000){
    main={icon:'👟',title:'健走小達人',sub:`累積步行 ${fmtInt(s.totalWalkM)} 公尺（操場 ${s.trackLaps} 圈）`,desc:'每一次踏出的步伐都在為健康加分，走得越來越穩健！'};
  }else if(s.fullAchievedCount>=1){
    main={icon:'🎯',title:'目標達成家',sub:`已順利達成 ${s.fullAchievedCount} 次賦能複評目標`,desc:'設定目標、一步步實踐，您用行動證明了無限可能！'};
  }else if(s.ser.length>=2){
    main={icon:'🌱',title:'自立賦能守護者',sub:`完成 ${s.ser.length} 次體能追蹤，表現穩定維持`,desc:'穩定就是最強大的底氣，持續運動讓健康一路相伴！'};
  }else{
    main={icon:'✨',title:'自立賦能新星',sub:s.visitDays?`已開啟 ${s.visitDays} 天賦能訓練旅程`:'開啟專屬自立賦能新篇章',desc:'最棒的開始就是現在，我們一起一步步見證未來的精彩進步！'};
  }

  // 收集到的副徽章（最多 5 個）
  const badges=[];
  if(s.visitDays>=20)badges.push(`🔥 堅持 ${s.visitDays} 天`);
  else if(s.visitDays>0)badges.push(`📅 訓練 ${s.visitDays} 天`);
  if(s.totalWalkM>=400)badges.push(`🏅 操場 ${s.trackLaps} 圈`);
  if(s.totalReps>=600)badges.push(`💪 器材 ${fmtInt(s.totalReps)} 次`);
  if(s.starBreakthrough)badges.push(`📈 ${s.starBreakthrough.short} 進步 ${s.starBreakthrough.pct??''}%`);
  if(s.aidUpgrade)badges.push(`⚡ ${s.aidUpgrade.from}→${s.aidUpgrade.to}`);
  if(s.gymCount>=5)badges.push(`🤸 體操 ${s.gymCount} 次`);
  if(s.waterLiters>=5)badges.push(`💧 補水 ${s.waterLiters}L`);
  if(s.adlDiff>0)badges.push(`🌈 ADL +${s.adlDiff} 分`);
  if(s.fullAchievedCount>=1)badges.push(`🎯 目標達成`);
  if(s.vidPair)badges.push(`🎬 雙影片見證`);
  if(!badges.length)badges.push('✨ 自立賦能進行中');

  return{...main,badges:badges.slice(0,5)};
}

function pickSummaryStats(s){
  const list=[];
  if(s.visitDays>0)list.push({label:'累積訓練天數',val:`${fmtInt(s.visitDays)} 天`,sub:s.activeMonths>1?`橫跨 ${s.activeMonths} 個月`:(s.favWeekday?`最常在${s.favWeekday}報到`:'持續累積中')});
  if(s.totalWalkM>0)list.push({label:'累積步行距離',val:s.totalWalkM>=1000?`${s.walkKm} 公里`:`${fmtInt(s.totalWalkM)} 公尺`,sub:`約繞標準操場 ${s.trackLaps} 圈`});
  if(s.totalReps>0)list.push({label:'器材訓練次數',val:`${fmtInt(s.totalReps)} 次`,sub:s.topMachine?`最拿手：${s.topMachine.name}`:'六台器材全面鍛鍊'});
  if(s.starBreakthrough){
    const b=s.starBreakthrough;
    list.push({label:`最亮眼突破 (${b.short})`,val:`${b.first[b.key]} → ${b.last[b.key]} ${b.unit}`,sub:`${b.verb} ${Math.abs(b.diff)} ${b.unit}${b.pct!=null?`（${b.pct}%）`:''}`});
  }else if(s.ser.length){
    const last=s.ser[s.ser.length-1];
    if(last.tug!=null)list.push({label:'最新 TUG 成績',val:`${last.tug} 秒`,sub:`共完成 ${s.ser.length} 次體能測試`});
    else list.push({label:'體能測試紀錄',val:`${s.ser.length} 次`,sub:`最新測驗 ${fmtShortDate(last.date)}`});
  }
  if(list.length<4&&s.daysSinceJoin!=null)list.push({label:'入館陪伴天數',val:`${fmtInt(s.daysSinceJoin)} 天`,sub:`自 ${fmtDate(s.startDate)} 起`});
  if(list.length<4&&s.adlLast)list.push({label:'最新巴氏量表 ADL',val:`${s.adlLast.score} 分`,sub:s.adlDiff>0?`較初評進步 +${s.adlDiff} 分`:'持續守護生活自立'});
  if(list.length<4&&s.gymCount>0)list.push({label:'團體體操參與',val:`${s.gymCount} 次`,sub:'與夥伴一起動出好心情'});
  if(list.length<4&&s.ser.length>0)list.push({label:'體能評估次數',val:`${s.ser.length} 次`,sub:'完整追蹤每一步變化'});
  if(!list.length)list.push({label:'賦能旅程狀態',val:'全新啟程 ✨',sub:'一起記錄每一次精彩進步'});
  return list.slice(0,4);
}

function buildWrappedSlides(s,masked){
  const dispName=maskName(s.c.name,masked);
  const slides=[];

  // 1. 封面卡
  slides.push({
    theme:'wt-cover',dur:6500,
    render:()=>{
      const periodLine=s.startDate
        ?`自 ${fmtDate(s.startDate)} 入館至今${s.daysSinceJoin!=null?`・攜手走過 ${fmtInt(s.daysSinceJoin)} 天`:''}`
        :'自立賦能健康館・專屬成長旅程';
      return `<div class="wrap-slide">
        <div class="w-kicker">AUTONOMY EMPOWERMENT WRAPPED</div>
        <h2 class="w-h1">${esc(dispName)}<br>的賦能成長回顧</h2>
        <div class="w-pill-list"><span class="w-pill">📅 ${esc(periodLine)}</span></div>
        <p class="w-lead">這段日子裡，您每一次來到健康館流下的汗水、踏出的步伐與突破的數字，我們都好好替您珍藏起來了。</p>
        <div class="w-highlight" style="margin-top:6px">
          <div style="font-size:14px;opacity:.85">準備好了嗎？</div>
          <div style="font-size:18px;font-weight:800;margin-top:2px">一起回顧您一路走來的閃亮時刻 ✨</div>
        </div>
      </div>`;
    }
  });

  // 2. 出席足跡卡
  if(s.visitDays>0){
    slides.push({
      theme:'wt-attend',dur:6800,
      render:()=>`<div class="wrap-slide">
        <div class="w-kicker">STEP 1・堅持的力量</div>
        <h2 class="w-h2">入館至今，您一共來到健康館訓練了</h2>
        <div class="w-big-num"><span data-count="${s.visitDays}">0</span><small>天</small></div>
        <div class="w-stat-grid">
          ${s.bestMonth?`<div class="w-stat"><div class="l">最認真的一個月</div><div class="v">${esc(s.bestMonth.label)}</div><div class="s">單月報到 ${s.bestMonth.count} 天 🔥</div></div>`:''}
          ${s.favWeekday?`<div class="w-stat"><div class="l">最熟悉的見面日</div><div class="v">${esc(s.favWeekday)}</div><div class="s">總共橫跨 ${s.activeMonths||1} 個月份</div></div>`:''}
          ${s.gymCount>0?`<div class="w-stat"><div class="l">團體體操參與</div><div class="v">${s.gymCount} 次</div><div class="s">跟大家一起動更有活力</div></div>`:''}
          ${s.waterLiters>0?`<div class="w-stat"><div class="l">訓練中補充好水</div><div class="v">${s.waterLiters} 公升</div><div class="s">約 ${Math.max(1,Math.round(s.totalWaterCc/250))} 杯健康好水 💧</div></div>`:''}
        </div>
      </div>`
    });
  }

  // 3. 步行與肌力卡
  if(s.totalWalkM>0||s.totalReps>0){
    slides.push({
      theme:'wt-walk',dur:7000,
      render:()=>{
        const hasWalk=s.totalWalkM>0,hasReps=s.totalReps>0;
        const heroNum=hasWalk?Math.round(s.totalWalkM):s.totalReps;
        const heroUnit=hasWalk?'公尺':'次器材訓練';
        const heroTitle=hasWalk?'您的雙腳，已經累積走過了':'六台賦能器材，您累積完成了';
        const funSub=hasWalk
          ?`相當於繞了標準 400 公尺操場 <b>${s.trackLaps} 圈</b>${s.totalWalkM>=1000?`（共 ${s.walkKm} 公里）`:''}！`
          :'每一次推舉與伸展，都在幫身體存下滿滿肌力！';
        return `<div class="wrap-slide">
          <div class="w-kicker">STEP 2・汗水里程碑</div>
          <h2 class="w-h2">${heroTitle}</h2>
          <div class="w-big-num"><span data-count="${heroNum}">0</span><small>${heroUnit}</small></div>
          <div class="w-highlight">${funSub}</div>
          <div class="w-stat-grid">
            ${hasWalk&&hasReps?`<div class="w-stat"><div class="l">六台器材總次數</div><div class="v">${fmtInt(s.totalReps)} 次</div><div class="s">肌力持續累積 💪</div></div>`:''}
            ${s.topMachine?`<div class="w-stat"><div class="l">最常鍛鍊的器材</div><div class="v" style="font-size:18px">${esc(s.topMachine.name)}</div><div class="s">累積完成 ${fmtInt(s.topMachine.reps)} 次</div></div>`:''}
            ${s.topWeightGain?`<div class="w-stat" style="grid-column:span 2"><div class="l">負重突破亮點</div><div class="v" style="font-size:18px">${esc(s.topWeightGain.name)}：${s.topWeightGain.from} → ${s.topWeightGain.to}</div><div class="s">力量扎實向上提升 +${s.topWeightGain.diff}！</div></div>`:''}
          </div>
        </div>`;
      }
    });
  }

  // 4. 體能測試突破卡
  if(s.ser.length>=2&&s.fitComparisons.length){
    slides.push({
      theme:'wt-fit',dur:7500,
      render:()=>{
        const sb=s.starBreakthrough;
        const leadHtml=sb
          ?`<div class="w-highlight"><div style="font-size:13px;opacity:.85">最耀眼的體能突破</div><div style="font-size:24px;font-weight:900;margin-top:2px;color:#fff6bd">${esc(sb.name)} ${sb.verb} ${Math.abs(sb.diff)} ${sb.unit}${sb.pct!=null?`（進步 ${sb.pct}%）`:''}</div><div style="font-size:13.5px;opacity:.9;margin-top:4px">${sb.first[sb.key]} ${sb.unit} → ${sb.last[sb.key]} ${sb.unit}</div></div>`
          :`<div class="w-highlight">已完成 <b>${s.ser.length} 次</b>體能評估，持續維持穩定活力，就是最了不起的成果！</div>`;
        const rows=s.fitComparisons.map(x=>{
          const badge=x.count>=2?(x.improved?`✨ ${x.verb} ${Math.abs(x.diff)}${x.unit}`:(x.same?'穩定維持':`${x.last[x.key]}${x.unit}`)):'基準值';
          return `<div class="w-fit-row"><span>${esc(x.name)}</span><span class="val">${x.count>=2?`${x.first[x.key]} → `:''}${x.last[x.key]} ${x.unit}</span><span class="tag">${esc(badge)}</span></div>`;
        }).join('');
        return `<div class="wrap-slide">
          <div class="w-kicker">STEP 3・體能見證</div>
          <h2 class="w-h2">從初次測驗到現在（共 ${s.ser.length} 次）</h2>
          ${leadHtml}
          ${s.aidUpgrade?`<div class="w-pill-list"><span class="w-pill">⚡ 步行方式升級：${esc(s.aidUpgrade.from)} → ${esc(s.aidUpgrade.to)}</span></div>`:''}
          <div style="display:flex;flex-direction:column;gap:8px">${rows}</div>
        </div>`;
      }
    });
  }else if(s.ser.length===1){
    const r=s.ser[0];
    slides.push({
      theme:'wt-fit',dur:6500,
      render:()=>`<div class="wrap-slide">
        <div class="w-kicker">體能起點紀錄</div>
        <h2 class="w-h2">已建立您的專屬體能基準</h2>
        <p class="w-lead">於 ${fmtDate(r.date)} 完成初次體能測驗，未來每一次複評都會與這份起點對比，見證您的精彩蛻變！</p>
        <div class="w-stat-grid">
          ${r.tug!=null?`<div class="w-stat"><div class="l">TUG 起身行走</div><div class="v">${r.tug} 秒</div></div>`:''}
          ${r.m5!=null?`<div class="w-stat"><div class="l">5 公尺步行</div><div class="v">${r.m5} 秒</div></div>`:''}
          ${r.cs!=null?`<div class="w-stat"><div class="l">CS-10 坐站</div><div class="v">${r.cs} 次</div></div>`:''}
          ${r.fr!=null?`<div class="w-stat"><div class="l">FR 前伸平衡</div><div class="v">${r.fr} cm</div></div>`:''}
        </div>
      </div>`
    });
  }

  // 5. 生活自立與目標複評卡
  if((s.adlLast&&(s.adlDiff>0||s.adlLast.score>=80))||s.achievedReviews.length>0){
    slides.push({
      theme:'wt-adl',dur:6800,
      render:()=>`<div class="wrap-slide">
        <div class="w-kicker">生活自立與目標達成</div>
        <h2 class="w-h2">把訓練成果，帶回每一天的自在生活</h2>
        <div class="w-stat-grid">
          ${s.adlLast?`<div class="w-stat" style="${s.achievedReviews.length?'':'grid-column:span 2'}"><div class="l">巴氏量表 ADL 自立分數</div><div class="v">${s.adlScores.length>=2?`${s.adlFirst.score} → `:''}${s.adlLast.score} 分</div><div class="s">${s.adlDiff>0?`✨ 較初評進步 +${s.adlDiff} 分`:'維持優異生活自理力'}</div></div>`:''}
          ${s.achievedReviews.length?`<div class="w-stat" style="${s.adlLast?'':'grid-column:span 2'}"><div class="l">目標複評里程碑</div><div class="v">${s.achievedReviews.length} 次</div><div class="s">${s.fullAchievedCount?`其中 ${s.fullAchievedCount} 次完全達成 🎯`:'穩步朝目標前進'}</div></div>`:''}
        </div>
        ${s.achievedReviews.length&&s.achievedReviews[s.achievedReviews.length-1].report
          ?`<div class="w-highlight"><div style="font-size:12.5px;opacity:.85">最近一次複評亮點</div><div style="font-size:15px;line-height:1.55;margin-top:4px">${esc(s.achievedReviews[s.achievedReviews.length-1].report.slice(0,90))}${s.achievedReviews[s.achievedReviews.length-1].report.length>90?'…':''}</div></div>`:''}
      </div>`
    });
  }

  // 6. TUG 雙影片見證卡（有連接影片資料夾且具雙影片才顯示）
  if(s.vidPair){
    const [vL,vR]=s.vidPair;
    slides.push({
      theme:'wt-vid',wide:true,dur:9000,isVideo:true,
      render:()=>`<div class="wrap-slide">
        <div class="w-kicker">🎬 動態見證・一眼看見進步</div>
        <h2 class="w-h2">起點與現在，步伐真的不一樣了！</h2>
        <div class="w-vid-grid">
          <div class="w-vslot">
            <div class="vh"><span>起點・${esc(fmtDate(vL.date))}</span><span>${vL.tugSec!=null?vL.tugSec+' 秒':''}</span></div>
            <video id="wVidL" playsinline muted controls></video>
          </div>
          <div class="w-vslot" style="border-color:#7ef0c7">
            <div class="vh" style="background:rgba(126,240,199,.18)"><span>最新・${esc(fmtDate(vR.date))}</span><span style="color:#b8ffe6">${vR.tugSec!=null?vR.tugSec+' 秒':''}</span></div>
            <video id="wVidR" playsinline controls></video>
          </div>
        </div>
        <div class="w-actions">
          <button type="button" class="w-btn gold" id="wBtnPlayDual">▶ 同時播放見證對比</button>
        </div>
      </div>`,
      onMount:async seq=>{
        const elL=$('#wVidL'),elR=$('#wVidR');
        if(!elL||!elR)return;
        try{
          let uL='',uR='';
          if(vL.handle&&vL.handle.serverUrl){uL=vL.handle.serverUrl;}else{const fL=await vL.handle.getFile();uL=URL.createObjectURL(fL);wrapState.urls.push(uL);}
          if(vR.handle&&vR.handle.serverUrl){uR=vR.handle.serverUrl;}else{const fR=await vR.handle.getFile();uR=URL.createObjectURL(fR);wrapState.urls.push(uR);}
          if(seq!==wrapState.seq)return;
          const stL=getVidStart(s.c,vL),stR=getVidStart(s.c,vR);
          elL.addEventListener('loadedmetadata',()=>{if(stL>0)elL.currentTime=Math.min(stL,Math.max(0,(elL.duration||stL)-0.1));},{once:true});
          elR.addEventListener('loadedmetadata',()=>{if(stR>0)elR.currentTime=Math.min(stR,Math.max(0,(elR.duration||stR)-0.1));},{once:true});
          elL.src=uL;elR.src=uR;
          $('#wBtnPlayDual')?.addEventListener('click',async()=>{
            setWrapPaused(true);
            elL.pause();elR.pause();
            await Promise.all([seekVideoTo(elL,stL),seekVideoTo(elR,stR)]);
            elL.play().catch(()=>{});elR.play().catch(()=>{});
          });
        }catch(e){}
      }
    });
  }

  // 7. 專屬稱號揭曉卡
  slides.push({
    theme:'wt-title',dur:7200,sparkles:true,
    render:()=>`<div class="wrap-slide" style="text-align:center">
      <div class="w-kicker">您的專屬賦能榮譽稱號</div>
      <div class="w-trophy">${s.award.icon}</div>
      <h2 class="w-title-name">${esc(s.award.title)}</h2>
      <div class="w-pill-list" style="justify-content:center"><span class="w-pill" style="background:rgba(255,233,133,.24);border-color:rgba(255,233,133,.45)">${esc(s.award.sub)}</span></div>
      <p class="w-title-desc">${esc(s.award.desc)}</p>
      <div class="w-pill-list" style="justify-content:center;margin-top:4px">
        ${s.award.badges.map(b=>`<span class="w-pill">${esc(b)}</span>`).join('')}
      </div>
    </div>`
  });

  // 8. 結尾總結分享卡（停在此頁方便下載傳 LINE）
  slides.push({
    theme:'wt-summary',hold:true,sparkles:true,
    render:()=>{
      const periodTxt=s.startDate?`${fmtDate(s.startDate)} ～ 至今${s.daysSinceJoin!=null?`・${fmtInt(s.daysSinceJoin)} 天`:''}`:'入館至今專屬回顧';
      const note=(s.c.progressComment||'').trim()||buildSummarySentence({...s.c,name:dispName},s.ser);
      const cli=serverClients.find(x=>(x.name||'').trim()===(s.c.name||'').trim());
      const defLine=(cli&&cli.lineName)||s.c.name||'';
      return `<div class="wrap-slide">
        <div class="w-poster">
          <div class="w-poster-head">
            <div>
              <div style="font-size:12px;opacity:.8;letter-spacing:.08em">自立賦能健康館・成長回顧</div>
              <div style="font-size:24px;font-weight:900;margin-top:2px">${esc(dispName)}</div>
              <div style="font-size:12.5px;opacity:.82">${esc(periodTxt)}</div>
            </div>
            <div class="w-poster-title">${s.award.icon} ${esc(s.award.title)}</div>
          </div>
          <div class="w-stat-grid">
            ${s.summaryStats.map(st=>`<div class="w-stat"><div class="l">${esc(st.label)}</div><div class="v">${esc(st.val)}</div><div class="s">${esc(st.sub)}</div></div>`).join('')}
          </div>
          <div class="w-pill-list">${s.award.badges.map(b=>`<span class="w-pill" style="font-size:12px;padding:4px 10px">${esc(b)}</span>`).join('')}</div>
          <div style="background:rgba(0,0,0,.22);border-radius:12px;padding:10px 13px;font-size:13.5px;line-height:1.55">
            💬 ${esc(note)}
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-size:13px">
          <span style="opacity:.86">LINE 搜尋名稱：</span>
          <input id="wLineName" type="text" value="${esc(defLine)}" placeholder="輸入 LINE 顯示名稱" style="border:1px solid rgba(255,255,255,.32);background:rgba(0,0,0,.24);color:#fff;border-radius:9px;padding:5px 10px;font-size:13.5px;width:160px">
        </div>
        <div class="w-actions">
          <button type="button" class="w-btn line" id="wBtnSendLine">💬 一鍵傳送圖卡到 LINE</button>
          <button type="button" class="w-btn gold" id="wBtnDownload">📥 下載回顧圖卡 (PNG)</button>
          <button type="button" class="w-btn ghost" id="wBtnCopyMsg">📋 複製祝賀文字</button>
          <button type="button" class="w-btn ghost" id="wBtnReplay">🔄 再看一次</button>
        </div>
        <div id="wLineStatus" hidden style="background:rgba(0,0,0,.28);border:1px solid rgba(126,240,199,.45);border-radius:12px;padding:9px 12px;font-size:13px;text-align:center;line-height:1.5"></div>
      </div>`;
    },
    onMount:()=>{
      $('#wBtnSendLine')?.addEventListener('click',()=>exportWrappedPoster(s,true));
      $('#wBtnDownload')?.addEventListener('click',()=>exportWrappedPoster(s,false));
      $('#wBtnCopyMsg')?.addEventListener('click',()=>sendWrappedTextToLine(s));
      $('#wBtnReplay')?.addEventListener('click',()=>{wrapState.paused=false;updateWrapPauseBtn();showWrapSlide(0);});
    }
  });

  return slides;
}

function cleanupWrapMedia(){
  const vL=$('#wVidL'),vR=$('#wVidR');
  if(vL){try{vL.pause();}catch(e){}}
  if(vR){try{vR.pause();}catch(e){}}
  wrapState.urls.forEach(u=>URL.revokeObjectURL(u));
  wrapState.urls=[];
}
function clearWrapTimer(){if(wrapState.timer){clearTimeout(wrapState.timer);wrapState.timer=null;}}
function updateWrapPauseBtn(){
  const b=$('#wrapPause'),card=$('#wrapCard');
  if(b)b.textContent=wrapState.paused?'▶ 繼續':'⏸ 暫停';
  if(card)card.classList.toggle('paused',wrapState.paused);
}
function setWrapPaused(p){
  wrapState.paused=!!p;
  updateWrapPauseBtn();
  clearWrapTimer();
  const sl=wrapState.slides[wrapState.idx];
  if(!wrapState.paused&&sl&&!sl.hold&&wrapState.idx<wrapState.slides.length-1){
    wrapState.timer=setTimeout(()=>showWrapSlide(wrapState.idx+1),sl.dur||6500);
  }
}
function animateWrapCounts(root){
  root.querySelectorAll('[data-count]').forEach(el=>{
    const target=+el.dataset.count||0;
    const t0=performance.now(),dur=900;
    const step=now=>{
      const p=Math.min(1,(now-t0)/dur),ease=1-Math.pow(1-p,3);
      el.textContent=fmtInt(target*ease);
      if(p<1)requestAnimationFrame(step);else el.textContent=fmtInt(target);
    };
    requestAnimationFrame(step);
  });
}
function renderSparkles(on){
  const box=$('#wrapSparkles');if(!box)return;
  if(!on){box.innerHTML='';return;}
  const colors=['#ffe985','#7ef0c7','#ffffff','#ffb3c6','#9ad1ff'];
  box.innerHTML=Array.from({length:20},(_,i)=>{
    const left=(i*5.2+3)%96,delay=(i*0.21)%2.6,dur=2.6+(i%4)*0.45,c=colors[i%colors.length];
    return `<span style="left:${left}%;background:${c};animation-delay:${delay}s;animation-duration:${dur}s"></span>`;
  }).join('');
}
function showWrapSlide(idx){
  if(!wrapState.open||!wrapState.slides.length)return;
  clearWrapTimer();
  cleanupWrapMedia();
  const seq=++wrapState.seq;
  wrapState.idx=Math.max(0,Math.min(wrapState.slides.length-1,idx));
  const sl=wrapState.slides[wrapState.idx];
  const card=$('#wrapCard');
  card.className=`wrap-card ${sl.theme}${sl.wide?' wide':''}${wrapState.paused?' paused':''}`;
  card.style.setProperty('--w-dur',(sl.dur||6500)+'ms');
  $('#wrapStep').textContent=`${wrapState.idx+1} / ${wrapState.slides.length}`;
  $('#wrapPrev').disabled=wrapState.idx===0;
  $('#wrapNext').disabled=wrapState.idx===wrapState.slides.length-1;
  $('#wrapBars').innerHTML=wrapState.slides.map((_,i)=>{
    const cls=i<wrapState.idx?'done':(i===wrapState.idx&&!sl.hold?'active':(i===wrapState.idx&&sl.hold?'done':''));
    return `<div class="wrap-bar ${cls}" data-wbar="${i}"><i></i></div>`;
  }).join('');
  renderSparkles(!!sl.sparkles);
  const body=$('#wrapBody');
  body.innerHTML=sl.render();
  body.scrollTop=0;
  animateWrapCounts(body);
  if(sl.onMount)sl.onMount(seq);
  if(!wrapState.paused&&!sl.hold&&wrapState.idx<wrapState.slides.length-1){
    wrapState.timer=setTimeout(()=>showWrapSlide(wrapState.idx+1),sl.dur||6500);
  }
}
async function openWrapped(){
  if(!cur){toast('請先從左側選擇一位個案');return;}
  flush();
  const pvL=$('#vidL'),pvR=$('#vidR');
  if(pvL){try{pvL.pause();}catch(e){}}
  if(pvR){try{pvR.pause();}catch(e){}}
  const stats=await computeWrappedStats(cur);
  wrapState.stats=stats;
  wrapState.open=true;
  wrapState.paused=false;
  $('#wrapMask').checked=progState.maskExport;
  wrapState.slides=buildWrappedSlides(stats,progState.maskExport);
  updateWrapPauseBtn();
  $('#wrapOverlay').classList.add('show');
  showWrapSlide(0);
}
function closeWrapped(){
  clearWrapTimer();
  cleanupWrapMedia();
  wrapState.open=false;
  $('#wrapOverlay').classList.remove('show');
}

function getWrappedLineTarget(s){
  const inp=$('#wLineName');
  if(inp&&inp.value.trim())return inp.value.trim();
  const cli=serverClients.find(x=>(x.name||'').trim()===((s&&s.c&&s.c.name)||'').trim());
  return (cli&&cli.lineName)||(s&&s.c&&s.c.name)||'';
}
function buildWrappedLineMessage(s){
  const masked=$('#wrapMask')?$('#wrapMask').checked:progState.maskExport;
  const dispName=maskName(s.c.name,masked);
  const periodTxt=s.startDate?`${fmtDate(s.startDate)} ～ 至今${s.daysSinceJoin!=null?`（共 ${fmtInt(s.daysSinceJoin)} 天）`:''}`:'入館至今';
  const note=(s.c.progressComment||'').trim()||buildSummarySentence({...s.c,name:dispName},s.ser).replace(/<[^>]+>/g,'');
  const lines=[
    `${dispName} 學員／家屬您好：`,
    `✨ 與您分享 ${dispName} 在自立賦能健康館的【賦能成長回顧】（${periodTxt}）！`,
    `${s.award.icon} 專屬榮譽稱號：${s.award.title}（${s.award.sub}）`,
  ];
  if(s.summaryStats&&s.summaryStats.length){
    lines.push('📊 亮點累積：'+s.summaryStats.map(st=>`${st.label} ${st.val}`).join('・'));
  }
  if(note)lines.push(`💬 ${note}`);
  lines.push('自立賦能健康館 團隊敬上');
  return lines.join('\n');
}
async function sendWrappedTextToLine(s){
  const msg=buildWrappedLineMessage(s);
  const lineName=getWrappedLineTarget(s);
  if(IS_SERVER_HOST){
    try{
      const r=await fetch('/api/line/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lineName,message:msg,autoFocus:true})});
      const j=await r.json();
      if(!r.ok||!j.ok)throw new Error(j.error||'傳送失敗');
      toast(j.lineFound?`💬 已複製回顧祝賀文字並切到 LINE 搜尋「${lineName}」，按 Ctrl+V 即可貼上！`:'已複製回顧祝賀文字到剪貼簿，請開 LINE 按 Ctrl+V！');
      return;
    }catch(e){toast('複製到 LINE 失敗：'+e.message);}
  }
  try{await navigator.clipboard.writeText(msg);toast('已複製成長回顧祝賀文字到剪貼簿！');}
  catch(_){toast('無法自動存取剪貼簿，請改用伺服器模式開啟');}
}

function exportWrappedPoster(s,sendToLine=false){
  if(!s)return;
  const masked=$('#wrapMask')?$('#wrapMask').checked:progState.maskExport;
  const dispName=maskName(s.c.name,masked);
  const W=1080,H=1620;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');

  // 奢華翡翠漸層背景
  const bg=ctx.createLinearGradient(0,0,W,H);
  bg.addColorStop(0,'#09261f');bg.addColorStop(0.48,'#145746');bg.addColorStop(1,'#1c7c63');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);

  // 裝飾光暈與幾何圓環
  const glow1=ctx.createRadialGradient(900,140,10,900,140,340);
  glow1.addColorStop(0,'rgba(255,233,133,0.24)');glow1.addColorStop(1,'rgba(255,233,133,0)');
  ctx.fillStyle=glow1;ctx.fillRect(0,0,W,H);
  const glow2=ctx.createRadialGradient(140,1460,10,140,1460,360);
  glow2.addColorStop(0,'rgba(126,240,199,0.2)');glow2.addColorStop(1,'rgba(126,240,199,0)');
  ctx.fillStyle=glow2;ctx.fillRect(0,0,W,H);

  ctx.strokeStyle='rgba(255,255,255,0.08)';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(W-90,170,190,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.arc(110,H-180,220,0,Math.PI*2);ctx.stroke();

  // 頂部標頭
  ctx.fillStyle='rgba(255,255,255,0.82)';ctx.font='bold 24px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';
  ctx.fillText('自立賦能健康館｜入館至今賦能成長回顧',W/2,76);

  ctx.fillStyle='#ffffff';ctx.font='bold 64px "Microsoft JhengHei",sans-serif';
  ctx.fillText(dispName,W/2,162);

  const periodTxt=s.startDate?`${fmtDate(s.startDate)} ～ 至今${s.daysSinceJoin!=null?`・攜手走過 ${fmtInt(s.daysSinceJoin)} 天`:''}`:'專屬賦能成長歷程';
  ctx.font='bold 22px "Microsoft JhengHei",sans-serif';
  const pw=Math.min(W-120,ctx.measureText(periodTxt).width+54);
  rrect(ctx,(W-pw)/2,188,pw,44,22);ctx.fillStyle='rgba(255,255,255,0.16)';ctx.fill();
  ctx.fillStyle='#e7fff7';ctx.fillText(periodTxt,W/2,218);

  // 金色獎章與專屬榮譽稱號區
  rrect(ctx,56,264,W-112,268,28);
  const cardG=ctx.createLinearGradient(56,264,W-56,532);
  cardG.addColorStop(0,'rgba(255,233,133,0.18)');cardG.addColorStop(1,'rgba(255,255,255,0.08)');
  ctx.fillStyle=cardG;ctx.fill();
  ctx.strokeStyle='rgba(255,233,133,0.45)';ctx.lineWidth=2.5;ctx.stroke();

  ctx.fillStyle='rgba(255,244,186,0.9)';ctx.font='bold 21px "Microsoft JhengHei",sans-serif';
  ctx.fillText('✨ 專屬榮譽稱號 ✨',W/2,310);

  ctx.fillStyle='#fff4b0';ctx.font='bold 56px "Microsoft JhengHei",sans-serif';
  ctx.fillText(`${s.award.icon} ${s.award.title}`,W/2,388);

  ctx.fillStyle='#ffffff';ctx.font='bold 24px "Microsoft JhengHei",sans-serif';
  const subLines=wrapLines(ctx,s.award.sub,W-180).slice(0,2);
  subLines.forEach((ln,i)=>ctx.fillText(ln,W/2,442+i*32));

  ctx.fillStyle='rgba(255,255,255,0.88)';ctx.font='20px "Microsoft JhengHei",sans-serif';
  ctx.fillText(s.award.desc.slice(0,36),W/2,506);

  // 2x2 核心數據卡
  let y=566;
  const cw=(W-112-22)/2,ch=186;
  s.summaryStats.forEach((st,idx)=>{
    const col=idx%2,row=Math.floor(idx/2);
    const x=56+col*(cw+22),ky=y+row*(ch+20);
    rrect(ctx,x,ky,cw,ch,22);
    ctx.fillStyle='rgba(255,255,255,0.12)';ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.2)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.textAlign='left';
    ctx.fillStyle='rgba(255,255,255,0.78)';ctx.font='bold 21px "Microsoft JhengHei",sans-serif';
    ctx.fillText(st.label,x+28,ky+46);
    ctx.fillStyle='#fff6bd';ctx.font='bold 42px "Microsoft JhengHei",sans-serif';
    ctx.fillText(st.val,x+28,ky+108);
    ctx.fillStyle='rgba(255,255,255,0.9)';ctx.font='19px "Microsoft JhengHei",sans-serif';
    ctx.fillText(st.sub.slice(0,22),x+28,ky+152);
  });
  y+=Math.ceil(s.summaryStats.length/2)*(ch+20)+16;

  // 體能前後對比亮點（如有）
  if(s.fitComparisons.length){
    rrect(ctx,56,y,W-112,210,22);
    ctx.fillStyle='rgba(0,0,0,0.22)';ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.16)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.textAlign='left';ctx.fillStyle='#7ef0c7';ctx.font='bold 22px "Microsoft JhengHei",sans-serif';
    ctx.fillText(`📈 體能成長紀錄（共 ${s.ser.length} 次測驗）`,84,y+44);
    const items=s.fitComparisons.slice(0,4);
    const bw=(W-168-18)/2;
    items.forEach((it,i)=>{
      const col=i%2,row=Math.floor(i/2);
      const bx=84+col*(bw+18),by=y+68+row*64;
      rrect(ctx,bx,by,bw,52,12);ctx.fillStyle='rgba(255,255,255,0.09)';ctx.fill();
      ctx.fillStyle='#ffffff';ctx.font='bold 19px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';
      ctx.fillText(it.short,bx+16,by+33);
      ctx.textAlign='right';
      const vTxt=it.count>=2?`${it.first[it.key]} → ${it.last[it.key]} ${it.unit}`:`${it.last[it.key]} ${it.unit}`;
      ctx.fillStyle=it.improved?'#ffe985':'#d9eee6';
      ctx.fillText(vTxt,bx+bw-16,by+33);
    });
    y+=234;
  }

  // 收集到的榮譽徽章
  ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,0.8)';ctx.font='bold 20px "Microsoft JhengHei",sans-serif';
  ctx.fillText('已收集的賦能徽章',W/2,y+18);
  y+=36;
  ctx.font='bold 20px "Microsoft JhengHei",sans-serif';
  const badgeWidths=s.award.badges.map(b=>ctx.measureText(b).width+36);
  let rowW=0,rowItems=[],rows=[];
  s.award.badges.forEach((b,i)=>{
    const bw=badgeWidths[i];
    if(rowW+bw+(rowItems.length?12:0)>W-112&&rowItems.length){rows.push({items:rowItems,w:rowW});rowItems=[];rowW=0;}
    rowItems.push({b,bw});rowW+=bw+(rowItems.length>1?12:0);
  });
  if(rowItems.length)rows.push({items:rowItems,w:rowW});
  rows.slice(0,2).forEach((rw,ri)=>{
    let bx=(W-rw.w)/2,by=y+ri*54;
    rw.items.forEach(it=>{
      rrect(ctx,bx,by,it.bw,42,21);ctx.fillStyle='rgba(255,255,255,0.16)';ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,0.28)';ctx.lineWidth=1.2;ctx.stroke();
      ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.fillText(it.b,bx+it.bw/2,by+28);
      bx+=it.bw+12;
    });
  });
  y+=rows.slice(0,2).length*54+24;

  // 鼓勵小語框
  const note=(s.c.progressComment||'').trim()||buildSummarySentence({...s.c,name:dispName},s.ser);
  const boxH=Math.min(180,Math.max(115,H-y-82));
  rrect(ctx,56,y,W-112,boxH,20);
  ctx.fillStyle='rgba(0,0,0,0.26)';ctx.fill();
  ctx.strokeStyle='rgba(126,240,199,0.35)';ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle='#ffffff';ctx.font='23px "Microsoft JhengHei",sans-serif';ctx.textAlign='left';
  wrapLines(ctx,'💬 '+note,W-168).slice(0,3).forEach((ln,i)=>ctx.fillText(ln,84,y+44+i*36));

  // 頁尾
  const today=new Date(),st=`${today.getFullYear()}/${pad2(today.getMonth()+1)}/${pad2(today.getDate())}`;
  ctx.fillStyle='rgba(255,255,255,0.68)';ctx.font='18px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';
  ctx.fillText(`自立賦能健康館・賦能成長回顧・製表日期 ${st}`,W/2,H-32);

  const fstamp=`${today.getFullYear()}${pad2(today.getMonth()+1)}${pad2(today.getDate())}`;
  const fname=`${fstamp}_${dispName}_賦能成長回顧.png`;
  cv.toBlob(async blob=>{
    if(!blob){toast('無法產生圖卡，請重試');return;}
    if(sendToLine&&IS_SERVER_HOST){
      const lineName=getWrappedLineTarget(s);
      const stEl=$('#wLineStatus');
      if(stEl){stEl.hidden=false;stEl.textContent=`📤 正在儲存「${fname}」並複製圖卡切換到 LINE 搜尋「${lineName}」…`;}
      try{
        const url=`/api/line/send-file?fileName=${encodeURIComponent(fname)}&lineName=${encodeURIComponent(lineName)}&category=${encodeURIComponent('賦能成長回顧圖卡')}&clipMode=image&autoFocus=1`;
        const resp=await fetch(url,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob});
        const j=await resp.json();
        if(!resp.ok||!j.ok)throw new Error(j.error||'傳送 LINE 失敗');
        const fp=j.filePath||'';
        const showActionBar=(msg)=>{
          if(!stEl)return;
          stEl.hidden=false;
          stEl.innerHTML=`<div>${esc(msg)}</div><div style="margin-top:6px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button type="button" class="wrap-pill-btn line" id="wBtnResendImg">🔁 再複製圖片切到 LINE</button><button type="button" class="wrap-pill-btn" id="wBtnOpenImgDir">📂 開啟圖卡資料夾</button></div>`;
          $('#wBtnResendImg')?.addEventListener('click',async()=>{
            const rr=await fetch('/api/line/resend-file',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filePath:fp,lineName:getWrappedLineTarget(s),autoFocus:true,clipMode:'image'})});
            const rj=await rr.json().catch(()=>({}));
            if(rr.ok&&rj.ok&&rj.fileCopied)toast(rj.lineFound?`💬 已複製回顧圖卡並切到 LINE 搜尋「${getWrappedLineTarget(s)}」，按 Ctrl+V 即可傳送！`:'已複製回顧圖卡，請開 LINE 按 Ctrl+V！');
            else toast('複製失敗，請點「📂 開啟圖卡資料夾」拖曳進 LINE');
          });
          $('#wBtnOpenImgDir')?.addEventListener('click',()=>{
            fetch('/api/line/resend-file',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filePath:fp,lineName:'',autoFocus:false,openFolder:true,clipMode:'image'})}).catch(()=>{});
          });
        };
        if(!j.fileCopied){
          showActionBar(`⚠️ 圖卡已儲存至資料夾，但寫入剪貼簿未成功；請點下方「📂 開啟圖卡資料夾」直接拖曳進 LINE！`);
          toast('圖卡已存檔，請開啟資料夾拖曳進 LINE 傳送');
        }else if(j.lineFound){
          showActionBar(`✅ 回顧圖卡已複製到剪貼簿並切到 LINE 搜尋「${lineName}」！在聊天室按 Ctrl+V → Enter 即可傳送圖片（也可按「📋 複製祝賀文字」搭配說明文字）。`);
          toast(`💬 已複製成長回顧圖卡並切到 LINE 搜尋「${lineName}」，直接 Ctrl+V 即可傳送！`);
        }else{
          showActionBar(`✅ 回顧圖卡已存檔並複製到剪貼簿（未偵測到開啟中的電腦版 LINE，請開啟 LINE 聊天室按 Ctrl+V 即可貼上圖片）！`);
          toast('回顧圖卡已複製到剪貼簿，請開電腦版 LINE 按 Ctrl+V！');
        }
      }catch(err){
        if(stEl){stEl.hidden=false;stEl.textContent='❌ 傳送 LINE 失敗：'+err.message;}
        await saveBlob(blob,fname,'賦能成長回顧圖卡');
      }
      return;
    }
    if(sendToLine){
      let copied=false;
      try{
        if(navigator.clipboard&&window.ClipboardItem){
          await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
          copied=true;
        }
      }catch(_){}
      await saveBlob(blob,fname,'賦能成長回顧圖卡');
      toast(copied?`✅ 已複製「${fname}」圖卡並下載！切到 LINE 按 Ctrl+V 即可貼上傳送！`:`已下載「${fname}」，可直接拖進 LINE 聊天室傳送！`);
      return;
    }
    if(await saveBlob(blob,fname,'賦能成長回顧圖卡')){
      toast(`已匯出「${fname}」至桌面【個案系統】\\匯出報表\\賦能成長回顧圖卡！`);
    }else{
      const a=document.createElement('a');a.download=fname;a.href=cv.toDataURL('image/png');a.click();
      toast(`已下載「${fname}」，可直接傳到 LINE 分享！`);
    }
  },'image/png');
}

