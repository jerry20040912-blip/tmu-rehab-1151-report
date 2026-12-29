'use strict';
function identityCard(){
  return `<section class="card"><h2>個案</h2><div class="g">
    ${T('姓名','name',3)}${S('性別','sex',['男','女'],2)}${S('CMS','cms',CMS,2)}
    ${T('失智程度','dementia',2)}${T('身心障礙等','disability',3)}
    <label class="f s3"><span>出生年月日（民國，例：34.5.12）</span><input type="text" data-k="birth" autocomplete="off" inputmode="decimal"></label>
    <div class="f s4"><span>年齡（自動計算）</span><div class="hint" id="birthHint"></div></div>
  </div></section>`;
}

function viewBasic(){
  return `<div class="wrap">${PT('基本資料表')}
  <section class="card"><h2>表單資訊</h2><div class="g">
    <div class="f s3"><span>類別</span><div>${SEG('group',['外部','行愛'])}</div></div>${D('初次使用日','firstUse',3)}${D('表格製作日（更新日）','formDate',3)}${T('製表者','author',3)}
  </div></section>
  ${identityCard()}
  <section class="card"><h2>聯絡資訊</h2><div class="g">
    ${T('通訊地址','addr',9)}
    <label class="f s3"><span>身高</span><span class="unit"><input type="number" step="0.1" data-k="height"> cm</span></label>
    ${T('戶籍地址','regAddr',9)}
    <label class="f s3"><span>體重</span><span class="unit"><input type="number" step="0.1" data-k="weight"> kg</span></label>
    ${T('身分證字號','idNo',3)}${T('市話 TEL','tel',3)}${T('手機電話','mobile',3)}${T('語言','lang',3)}
  </div></section>
  <section class="card"><h2>生活背景</h2><div class="g">
    ${A('生活背景．使用服務經過','background',12,5)}
    ${A('興趣、休閒活動等','hobby',12,2)}
  </div></section>
  <section class="card"><h2>緊急聯絡人</h2>
    <table><tr><th style="width:36px"></th><th>姓名</th><th style="width:16%">稱謂</th><th>TEL</th><th>手機</th><th style="width:36px" class="noprint"></th></tr>
    ${arr('ec',3).map((_,i)=>`<tr><th>${i+1}</th>${['name','rel','tel','mobile'].map(f=>`<td><input data-k="ec.${i}.${f}" aria-label="聯絡人${i+1}"></td>`).join('')}<td class="noprint"><button type="button" class="x" data-rm="ec" data-i="${i}" data-confirm="移除第 ${i+1} 位緊急聯絡人？" title="移除這一位">×</button></td></tr>`).join('')}
    </table>
    <p class="note noprint"><button class="btn small" type="button" data-add="ec" data-min="3">＋ 新增聯絡人</button></p></section>
  <section class="card"><h2>聽力・視力・偏癱</h2><div class="g">
    ${T('聽力（左）','hearL',2)}${T('聽力（右）','hearR',2)}${T('視力（左）','eyeL',2)}${T('視力（右）','eyeR',2)}${T('偏癱有無','hemi',4)}
  </div></section>
  <section class="card"><h2>影像／肖像權使用・契約</h2><div class="g">
    <div class="s5"><table>${PUB('姓名','pub.name')}${PUB('相片','pub.photo')}${PUB('影像','pub.video')}</table></div>
    <div class="s7 g" style="align-content:start">${D('簽約日','signDate',6)}${D('契約更新日','renewDate',6)}${T('其它','other',12)}</div>
  </div></section>
  </div>`;
}

function viewIntake(){
  return `<div class="wrap">${PT('收案基準表')}
  <section class="card"><h2>訪談資訊</h2><div class="g">
    ${D('訪談日','iv.date',3)}${T('訪談人員','iv.by',3)}${S('訪談人員職業別','iv.job',['照顧服務員','職能治療師','護理師','物理治療師','醫師','其他'],3)}
  </div><p class="note noprint">姓名、性別、CMS、生日等與基本資料表共用，在任一頁修改都會同步。</p></section>
  ${identityCard()}
  <section class="card"><h2>身體基本狀況評估</h2><div class="two">
    <div><h3>移位能力</h3>${OPTS('ab.move',AB.move)}</div>
    <div><h3>理解力</h3>${OPTS('ab.understand',AB.understand)}</div>
    <div><h3>步行能力</h3>${OPTS('ab.walk',AB.walk)}</div>
    <div><h3>表達能力</h3>${OPTS('ab.express',AB.express)}</div>
  </div><div class="g" style="margin-top:12px">${AS('備註','abNote')}</div></section>
  <section class="card"><h2>危險意識與行為風險</h2>
    ${YN('有跌倒風險又曾在未被邀請或指示下，自行站起或嘗試站起。','fallRisk')}
  </section>
  <section class="card"><h2>活動限制與近期發作</h2><div class="two">
    <div><h3>主治醫師是否開出以下「活動限制」指示</h3>
      ${YN('1.「洗澡」的限制','lim.bath')}${YN('2. 上下樓梯的限制','lim.stairs')}${YN('3. 散步的限制','lim.walk')}${YN('4. 其他限制','lim.other')}
      <div class="g">${AS('其他限制內容','lim.otherText')}</div></div>
    <div><h3>最近 6 個月內有無發作（包括暫時性發作）</h3>
      ${YN('1. 心臟病發作','att.heart')}${YN('2. 腦中風發作','att.stroke')}${YN('3. 其他','att.other')}
      <div class="g">${AS('其他發作內容','att.otherText')}</div></div>
  </div></section>
  <p class="note noprint">日常生活作息概況、備註事項、疼痛部位、待解決問題在「生活概況・既往歷」頁籤。</p>
  </div>`;
}

function viewLife(){
  const mk=arr('painMarks',0),dis=arr('dis',5).length;
  return `<div class="wrap">${PT('生活概況・既往歷')}
  <section class="card"><h2>服務使用狀況</h2><div class="two" style="grid-template-columns:280px 1fr">
    <div><h3>使用時段（點一下畫 ○）</h3>
      <table class="sched rowh"><tr><th></th><th>上午</th><th>下午</th></tr>
      ${DAYS.map((d,i)=>`<tr><th>${d}</th><td><input class="o" type="checkbox" data-k="sched.d${i+1}am" aria-label="星期${d}上午"></td><td><input class="o" type="checkbox" data-k="sched.d${i+1}pm" aria-label="星期${d}下午"></td></tr>`).join('')}
      </table></div>
    <div><h3>其它服務使用狀況（自行填入）</h3>
      <table class="rowh"><tr><th></th><th style="text-align:center">上午</th><th style="text-align:center">下午</th></tr>
      ${DAYS.map((d,i)=>`<tr><th>${d}</th><td><input data-k="osched.d${i+1}am" aria-label="其它服務 星期${d}上午"></td><td><input data-k="osched.d${i+1}pm" aria-label="其它服務 星期${d}下午"></td></tr>`).join('')}
      </table></div>
  </div></section>
  <section class="card"><h2>日常生活</h2><div class="g">
    ${A('日常生活作息概況（含每日水分攝取量）','daily',6,8)}${A('備註事項','ivNote',6,8)}
  </div></section>
  <section class="card"><h2>目前．過往疾病史及病程</h2>
    <table><tr><th style="width:14%">年月日</th><th>疾病名</th><th>病程</th><th>醫療院所</th><th>主治醫師．負責醫師．備註</th></tr>
    ${Array.from({length:dis},(_,i)=>`<tr>${['date','name','course','hosp','doc'].map(f=>`<td><input data-k="dis.${i}.${f}" aria-label="疾病史第${i+1}列"></td>`).join('')}</tr>`).join('')}
    </table>
    <p class="note noprint"><button class="btn small" type="button" data-add="dis" data-min="5">＋ 新增一列</button>　列數不限，需要時再新增。</p>
  </section>
  <section class="card"><h2>使用時的注意事項</h2><div class="g">
    ${T('移動方式（室內）','move.in',3)}${T('移動方式（室外）','move.out',3)}${T('水分（限制有無）','water',3)}${T('點心（是否提供）','snack',3)}
    ${T('風險管理（移位等）','risk',3)}${T('協助如廁（尿意等）','toilet',3)}${T('認知功能','cog',3)}${T('藥物服用','med',3)}
    ${T('接送','pickup',3)}
    ${A('備註','note',9,3)}
  </div></section>
  <section class="card"><h2>疼痛部位・疼痛種類</h2>
    <div class="painrow">
      <div class="fig" id="fig" title="在疼痛的位置點一下"><img src="${IMG[1]}" alt="人體圖" draggable="false">
        ${mk.map((m,i)=>`<span class="mk" style="left:${m.x}%;top:${m.y}%">${i+1}</span>`).join('')}</div>
      <div class="marks">
        ${mk.length?`<table><tr><th style="width:40px"></th><th style="width:110px">種類</th><th>說明（程度、何時會痛等）</th><th style="width:36px" class="noprint"></th></tr>
        ${mk.map((m,i)=>`<tr><td><span class="no">${i+1}</span></td><td>${SEL(`painMarks.${i}.type`,PAIN_TYPES,'疼痛種類')}</td><td><input data-k="painMarks.${i}.note" aria-label="疼痛說明${i+1}"></td><td class="noprint"><button type="button" class="x" data-rm="painMarks" data-i="${i}" title="移除這個標記" aria-label="移除標記${i+1}">×</button></td></tr>`).join('')}
        </table>`:`<p class="note noprint" style="margin:0 0 10px">在人體圖上疼痛的位置點一下，就會加上編號標記，再於這裡選擇種類、填寫說明。</p>`}
        <div class="g" style="margin-top:12px">${A('其他疼痛說明','pain',12,3)}</div>
      </div>
    </div>
  </section>
  <section class="card"><h2>待解決／改善問題與目標相關事項．註記</h2><div class="g">
    ${A('內容','issues',12,7)}
  </div></section>
  </div>`;
}

function scoreItems(list,pre,noteKey,noteLabel){
  return list.map(([nm,opts],i)=>`<div class="item"><div class="nm">${nm}</div>
    <div class="opts">${opts.map(([sc,tx])=>`<label class="opt"><input type="radio" name="${pre}.s.${i}" data-k="${pre}.s.${i}" value="${sc}"><b>${sc}</b><span>${tx}</span></label>`).join('')}</div>
    <textarea data-k="${pre}.${noteKey}.${i}" placeholder="${noteLabel}" aria-label="${nm}${noteLabel}"></textarea></div>`).join('');
}
function migrate(c){ // 舊版單次 ADL 資料轉成可多次評估
  if(!Array.isArray(c.as)){
    const a=c.adl||{};
    c.as=[{date:a.date||'',by:a.by||'',adl:{s:a.s||[],d:a.d||[]},iadl:c.iadl||{}}];
    delete c.adl;delete c.iadl;
  }
  if(c.ev&&c.ev.review&&!Array.isArray(c.reviews)){c.reviews=[c.ev.review];delete c.ev.review;}
  for(const k of ['short','long']){ // 預計達成改為年月：舊的完整日期只留年月
    const g=c.ev&&c.ev[k];if(Array.isArray(g))for(const x of g)if(x&&/^\d{4}-\d{2}-\d{2}$/.test(x.due||''))x.due=x.due.slice(0,7);
  }
  if(Array.isArray(c.fit))for(const f of c.fit)if(f&&(f.tugDir1||f.tugDir2)){ // 折返方向依紙本改為每次測驗記一格
    if(!f.tugDir)f.tugDir=f.tugDir1||f.tugDir2||'';delete f.tugDir1;delete f.tugDir2;
  }
  if(c.group!=='行愛'&&c.group!=='外部')c.group='外部'; // 類別：未標註的視為外部
  if(Array.isArray(c.fit))for(const f of c.fit){ // 體能測試方法選項調整：四腳→四腳拐；協助→其它(備註)，原文記到備註
    if(!f)continue;
    for(const [k,nk,lab] of [['tugM1','tugNote','第1回'],['tugM2','tugNote','第2回'],['m5M1','m5Note','第1回'],['m5M2','m5Note','第2回']]){
      if(f[k]==='四腳')f[k]='四腳拐';
      else if(f[k]==='協助'){f[k]='其它(備註)';f[nk]=((f[nk]||'')+' '+lab+'：協助').trim();}
    }
  }
  if(!c.goalTrim){ // 舊版固定 3 格目標：去掉後面沒填的空格（只做一次）
    for(const k of ['short','long']){const g=c.ev&&c.ev[k];if(Array.isArray(g))while(g.length>1&&!(g[g.length-1]&&(g[g.length-1].text||g[g.length-1].due)))g.pop();}
    c.goalTrim=1;
  }
}
function scoreSum(pre,n){let s=0,c=0;for(let i=0;i<n;i++){const v=num(get(cur,`${pre}.s.${i}`));if(v!=null){s+=v;c++;}}return c?{s,c}:null;}
const adlTotal=i=>{const r=scoreSum(`as.${i}.adl`,ADL.length);return r?r.s:null;};
function totals(){
  const f=(pre,n)=>{const r=scoreSum(pre,n);return r?`<b>${r.s}</b> 分（已評 ${r.c}/${n} 項）`:'尚未評分';};
  const a=$('#adlTot'),b=$('#iadlTot');
  if(a)a.innerHTML='ADL 合計 '+f(`as.${adlIdx}.adl`,ADL.length);
  if(b)b.innerHTML='IADL 合計 '+f(`as.${adlIdx}.iadl`,IADL.length);
}
function viewAdl(){
  const as=arr('as',1);if(adlIdx>=as.length||adlIdx<0)adlIdx=as.length-1;
  const P=`as.${adlIdx}`;
  return `<div class="wrap">${PT('ADL・IADL 評估表（第 '+(adlIdx+1)+' 次）')}
  <section class="card"><h2>評估次別</h2>
    <div class="pick noprint">${as.map((_,i)=>`<button type="button" class="btn small${i===adlIdx?' on':''}" data-adl="${i}">第 ${i+1} 次${as[i].date?'　'+esc(as[i].date):''}</button>`).join('')}
      <button type="button" class="btn small" id="addAdl">＋ 新增一次評估</button>
      ${as.length>1?`<span class="grow"></span><button type="button" class="btn small" data-rm="as" data-i="${adlIdx}" data-confirm="移除第 ${adlIdx+1} 次 ADL・IADL 評估的全部內容？">移除這一次</button>`:''}</div>
    <div class="g" style="margin-top:12px">${D('評估日',`${P}.date`,3)}${T('評估者',`${P}.by`,3)}</div>
    <p class="note noprint">每次評估的評估日與 ADL 合計，會自動帶到評價表的「巴氏量表」表格。</p>
  </section>
  <section class="card long"><h2>ADL 日常生活活動評量 <span class="tot" id="adlTot"></span></h2>${scoreItems(ADL,`${P}.adl`,'d','ADL 詳細狀況')}</section>
  <section class="card long"><h2>IADL 工具性日常生活活動評量 <span class="tot" id="iadlTot"></span></h2>${scoreItems(IADL,`${P}.iadl`,'n','備註')}</section>
  <p class="note noprint">點選項目即評分，再點一次可取消。合計會自動計算。</p>
  </div>`;
}

const bmiOf=f=>{const h=num(f&&f.height),w=num(f&&f.weight);return (h&&w)?Math.round(w/((h/100)**2)*100)/100:null;};
const bmiOf1=f=>{const h=num(f&&f.height),w=num(f&&f.weight);return (h&&w)?Math.round(w/((h/100)**2)*10)/10:null;};
function viewFit(){
  const fs=arr('fit',1),n=fs.length;
  const two=(l,a,b,type,opts)=>`<tr><th>${l}</th>${fs.map((_,i)=>[a,b].map(f=>`<td>${opts?SEL(`fit.${i}.${f}`,opts,l):`<input type="${type||'number'}" step="any" data-k="fit.${i}.${f}" aria-label="${l}">`}</td>`).join('')).join('')}</tr>`;
  const one=(l,f,type,opts)=>`<tr><th>${l}</th>${fs.map((_,i)=>`<td colspan="2">${opts?SEL(`fit.${i}.${f}`,opts,l):`<input type="${type||'text'}" step="any" data-k="fit.${i}.${f}" aria-label="${l}">`}</td>`).join('')}</tr>`;
  const grp=t=>`<tr><th class="grp" colspan="${n*2+1}">${t}</th></tr>`;
  return `<div class="wrap">${PT('體能測試表')}
  <section class="card long"><h2>體能測試</h2>
  <p class="note noprint" style="margin:0 0 10px"><button class="btn primary" type="button" data-add="fit" data-min="1">＋ 新增一次測試</button>　這裡輸入的數值會即時同步到「評價表」與「🌟 體能進步成果」。</p>
  <div class="scroll"><table class="rec" style="min-width:${Math.max(600,118+n*190)}px">
    <thead><tr><th></th>${fs.map((_,i)=>`<th colspan="2">第 ${i+1} 次 ${n>1?`<button type="button" class="x noprint" data-rm="fit" data-i="${i}" data-confirm="移除第 ${i+1} 次體能測試的全部數值？" title="移除這一次">×</button>`:''}</th>`).join('')}</tr></thead>
    <tbody>
    ${one('測驗日','date','date')}${one('身高 cm','height','number')}${one('體重 kg','weight','number')}<tr><th>BMI（自動計算）</th>${fs.map((f,i)=>`<td colspan="2" class="ro" data-bmi="${i}">${bmiOf(f)??''}</td>`).join('')}</tr>${one('備註','note')}
    ${grp('TUG（每次測 2 回）')}${two('秒','tug1','tug2')}<tr><th>折返方向</th>${fs.map((_,i)=>`<td colspan="2" style="text-align:center">${TUG_DIR_SEG(`fit.${i}.tugDir`)}</td>`).join('')}</tr>${two('方法','tugM1','tugM2','',WALK_M)}${one('備註','tugNote')}
    ${grp('CS-10')}${one('次','cs10','number')}${one('備註','csNote')}
    ${grp('5M 步行（每次測 2 回）')}${two('秒','m51','m52')}${two('方法','m5M1','m5M2','',WALK_M)}${one('備註','m5Note')}
    ${grp('FR（每次測 2 回）')}${two('cm','fr1','fr2')}${two('方法','frH1','frH2','',['兩手','右','左'])}${one('備註','frNote')}
    </tbody></table></div>
  </section></div>`;
}

// 評價表採用值：第 1 次（初評）取較差成績，第 2 次之後取較佳成績
function fitDerived(){
  return arr('fit',1).map((f,i)=>{
    f=f||{};
    const pick=(a,b,low)=>{const v=[num(a),num(b)].filter(x=>x!=null);if(!v.length)return null;const mn=Math.min(...v),mx=Math.max(...v);const best=low?mn:mx,worst=low?mx:mn;return i===0?worst:best;};
    return {date:f.date||'',bmi:bmiOf(f),tug:pick(f.tug1,f.tug2,true),m5:pick(f.m51,f.m52,true),cs:num(f.cs10),fr:pick(f.fr1,f.fr2,false)};
  });
}
const SERIES=[['tug','TUG（秒）','#d6336c'],['m5','5m 步行（秒）','#e08a00'],['cs','CS10（次）','#1f8a70'],['fr','FR（cm）','#2f73c9']];
function chartSvg(d){
  const lv=d.flatMap(r=>SERIES.filter(s=>!s[3]).map(s=>r[s[0]])).filter(v=>v!=null);
  if(!lv.length)return `<p class="note" style="margin:0">輸入體能測試數值後，這裡會自動畫出變化圖。</p>`;
  const W=760,H=260,l=40,r=16,t=12,b=28,pad=48,pw=W-l-r,ph=H-t-b,n=d.length;
  const max=Math.max(10,Math.ceil(Math.max(0,...lv)/10)*10);
  const X=i=>n===1?l+pw/2:l+pad+i*(pw-2*pad)/(n-1);
  const Y=(v,right)=>t+ph-v/(right?100:max)*ph;
  let g='';
  for(let k=0;k<=5;k++){const y=t+ph-ph*k/5;
    g+=`<line x1="${l}" x2="${W-r}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".15"/><text x="${l-6}" y="${y+4}" text-anchor="end" font-size="11" fill="currentColor">${max*k/5}</text>`;}
  d.forEach((row,i)=>{g+=`<text x="${X(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="currentColor">${esc(row.date||('第 '+(i+1)+' 次'))}</text>`;});
  SERIES.forEach(([k,,c,right])=>{
    const pts=d.map((row,i)=>row[k]==null?null:[X(i),Y(row[k],right)]).filter(Boolean);
    if(pts.length>1)g+=`<polyline fill="none" stroke="${c}" stroke-width="2" ${right?'stroke-dasharray="6 4"':''} points="${pts.map(p=>p.join(',')).join(' ')}"/>`;
    pts.forEach(p=>{g+=`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${c}"/>`;});
  });
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;height:auto" role="img" aria-label="體能測試變化圖">${g}</svg>
  <div class="legend">${SERIES.map(([,nm,c])=>`<span><i style="background:${c}"></i>${nm}</span>`).join('')}</div>`;
}
function viewEval(){
  const d=fitDerived();
  const row=(l,k)=>`<tr><th>${l}</th>${d.map(r=>`<td class="ro">${r[k]==null||r[k]===''?'':esc(r[k])}</td>`).join('')}</tr>`;
  return `<div class="wrap">${PT('評價表')}
  <section class="card"><h2>評價結果 <span class="tot">＊TUG 數值下降表示有改善</span></h2>
    <div class="scroll"><table>
    <tr><th style="width:150px"></th>${d.map((_,i)=>`<th style="text-align:center">第 ${i+1} 次</th>`).join('')}</tr>
    ${row('日期','date')}${row('BMI','bmi')}${row('TUG（秒）步行','tug')}${row('5m 步行','m5')}${row('CS10','cs')}${row('FR（cm）平衡','fr')}
    <tr><th>備註（步行輔具等）</th>${d.map((_,i)=>`<td><input data-k="fit.${i}.aid" aria-label="備註第${i+1}次"></td>`).join('')}</tr>
    </table></div>
    <p class="note noprint">日期到 FR 由「體能測試表」自動帶入：BMI 由身高體重計算；每次測 2 回的項目，第 1 次取較差成績，第 2 次之後取較佳成績。</p>
  </section>
  <section class="card"><h2>圖表</h2>${chartSvg(d)}</section>
  ${biCard()}
  </div>`;
}
// 巴氏量表：評估日與分數由「ADL・IADL」頁籤帶入，備註可在這裡填
function biCard(){
  const as=(cur.as||[]).map(a=>a||{});
  if(!as.length||as.every(a=>!a.date&&adlTotal(as.indexOf(a))==null&&!a.biNote))
    return `<section class="card"><h2>巴氏量表</h2><p class="note" style="margin:0">尚未有 ADL 評估。在「ADL・IADL」頁籤評分後，評估日與分數會自動帶到這裡。</p></section>`;
  return `<section class="card"><h2>巴氏量表</h2>
    <div class="scroll"><table>
    <tr><th style="width:150px"></th>${as.map((_,i)=>`<th style="text-align:center">第 ${i+1} 次</th>`).join('')}</tr>
    <tr><th>評估日</th>${as.map(a=>`<td class="ro">${esc(toDisp(a.date||''))}</td>`).join('')}</tr>
    <tr><th>巴氏量表（ADL 合計）</th>${as.map((_,i)=>`<td class="ro">${adlTotal(i)??''}</td>`).join('')}</tr>
    <tr><th>備註</th>${as.map((_,i)=>`<td><textarea class="sm" data-k="as.${i}.biNote" rows="1" aria-label="巴氏量表第${i+1}次備註"></textarea></td>`).join('')}</tr>
    </table></div>
    <p class="note noprint">評估日與分數由「ADL・IADL」頁籤自動帶入，要修改請到該頁籤。備註可以直接在這裡填寫。</p>
  </section>`;
}

const CIRC='①②③④⑤⑥⑦⑧⑨⑩';
function viewGoal(){
  const goals=(pre,label)=>{const a=arr('ev.'+pre,1);return `<h3>${label}</h3>
    ${a.map((_,i)=>`<div class="goal"><span>${CIRC[i]||i+1}</span><textarea data-k="ev.${pre}.${i}.text" rows="3" aria-label="${label}${i+1}"></textarea>
      <div><label class="f" style="margin-bottom:6px"><span>目標設定日期</span><input type="date" data-k="ev.${pre}.${i}.set"></label>
      <label class="f"><span>預計達成（年月）</span><input type="month" data-k="ev.${pre}.${i}.due"></label>
      ${a.length>1?`<button type="button" class="btn small noprint" style="margin-top:6px" data-rm="ev.${pre}" data-i="${i}" data-confirm="移除${label} ${CIRC[i]||i+1}？">移除</button>`:''}</div></div>`).join('')}
    <p class="note noprint" style="margin:0 0 14px"><button class="btn small" type="button" data-add="ev.${pre}" data-min="1">＋ 新增${label}</button></p>`;};
  const rv=arr('reviews',1);
  return `<div class="wrap">${PT('賦能活動目標・複評結果')}
  <section class="card long"><h2>賦能活動目標</h2>${goals('short','短期目標')}${goals('long','長期目標')}</section>
  ${rv.map((_,i)=>`<section class="card"><h2>複評結果　第 ${i+1} 次 <span class="grow"></span>${rv.length>1?`<button type="button" class="btn small noprint" style="font-weight:400" data-rm="reviews" data-i="${i}" data-confirm="移除第 ${i+1} 次複評結果？">移除這一次</button>`:''}</h2><div class="g">
    ${D('複評日期',`reviews.${i}.date`,4)}
    <div class="f s4"><span>複評結果</span><div>${SEG(`reviews.${i}.result`,['達成','部分達成','未達成'])}</div></div>
    <div class="f s4"><span>有無計畫、目標變更</span><div>${SEG(`reviews.${i}.changed`,['有','無'])}</div></div>
    ${A('報告使用計畫・目標達成狀況',`reviews.${i}.report`,12,4)}
  </div></section>`).join('')}
  <p class="note noprint" style="margin:0"><button class="btn primary" type="button" data-add="reviews" data-min="1">＋ 新增複評結果</button></p>
  </div>`;
}

function viewMachine(){
  const fld=(m,[l,f,t,sp=4])=>t==='yn'?S(l,`mc.${m.k}.${f}`,['✓','✗'],sp):Array.isArray(t)?S(l,`mc.${m.k}.${f}`,t,sp):T(l,`mc.${m.k}.${f}`,sp);
  return `<div class="wrap">${PT('器材設定表')}
  <section class="card"><div class="g">${T('主責','mc.lead',3)}</div></section>
  <div class="mgrid">
  ${MACH.map(m=>`<section class="card mcard"><h2>${m.t}</h2>
    <div class="mach">${IMG[m.img].startsWith("data:")?`<img src="${IMG[m.img]}" alt="${m.t}">`:""}<div class="g">${m.f.map(f=>fld(m,f)).join('')}${AS('備註',`mc.${m.k}.note`)}</div></div>
    ${HIST(`mc.${m.k}.w`,[['日期','d','date'],['負重','v','text']],3)}
  </section>`).join('')}
  </div>
  <section class="card"><h2>Ｐ-Walk</h2>${HIST('mc.pwalk',[['日期','d','date'],['速度','sp','text'],['時間','t','text'],['距離(m)','dist','number']])}</section>
  <section class="card"><h2>步行目標距離</h2>${HIST('mc.goal',[['日期','d','date'],['距離','dist','text']])}
    <div class="g" style="margin-top:10px">${A('注意事項','mc.goalNote',12,2)}</div></section>
  <section class="card"><h2>室外步行・自主練習</h2><div class="g">
    ${A('步行方法','mc.out.method',6,2)}${A('注意事項','mc.out.note',6,2)}${A('自主練習 內容','mc.self',12,3)}
  </div></section>
  <section class="card"><h2>運動中的注意事項</h2><div class="g">${A('內容','mc.caution',12,3)}</div></section>
  <section class="card"><h2>其它訓練內容</h2><div class="g">${A('內容','mc.content',12,5)}</div></section>
  </div>`;
}

function pwalkDist(t,s){const mt=num(String(t??'').replace(/分$/,'').trim()),sp=num(String(s??'').replace(/km\/h$/i,'').trim());if(mt==null||sp==null||mt<=0||sp<=0)return '';return String(Math.floor(sp*1000/60*mt+1e-9));}
function pwalkM(v,p){if(!v)return '';const cm=v[`pw${p}m`];return(cm!=null&&cm!=='')?cm:pwalkDist(v[`pw${p}t`],v[`pw${p}s`]);}
function visitSum(v){const xs=[pwalkM(v,1),pwalkM(v,2),v.out,v.in].map(num).filter(x=>x!=null);return xs.length?String(Math.round(xs.reduce((a,b)=>a+b,0)*10)/10):'';}
function viewRecord(){
  const all=arr('visits',0);
  const idx=all.map((_,i)=>i).filter(i=>(all[i].date||'').startsWith(recMonth)).sort((a,b)=>(all[a].date||'').localeCompare(all[b].date||''));
  const chunks=[];for(let i=0;i<idx.length;i+=9)chunks.push(idx.slice(i,i+9));
  const wd=s=>{const d=new Date(s+'T00:00');return isNaN(d)?'':'（'+'日一二三四五六'[d.getDay()]+'）';};
  const K=(i,f)=>`visits.${i}.${f}`;
  const inp=(i,f,type='text',extra='')=>`<input type="${type}" ${type==='number'?'step="any"':''} data-k="${K(i,f)}" ${extra}>`;
  const rows=[
    ['到達時間',i=>TIME(K(i,'arr'),'到達時間')],['體溫 ℃',i=>inp(i,'temp')],
    ['血壓 ①',i=>inp(i,'bp1','text','placeholder="/"')],['血壓 ②',i=>inp(i,'bp2','text','placeholder="/"')],
    ['脈膊',i=>inp(i,'pulse')],['水分攝取量 cc',i=>inp(i,'water','number')],
    ['身體狀況',i=>SEL(K(i,'cond'),['良','不'],'身體狀況')],['身體狀況說明',i=>inp(i,'condNote')],
    ['排尿',i=>inp(i,'pee')],['排便',i=>inp(i,'poo')],
    ...REC_M.map(([l,k])=>[l,i=>`<div class="pair">${inp(i,'m_'+k+'_a')}${inp(i,'m_'+k+'_b')}</div>`]),
    ...[1,2].flatMap(p=>[[`P-walk(${p}) 時間`,i=>`<div class="pair">${inp(i,`pw${p}t`)}<small>分</small></div>`],[`P-walk(${p}) 速度`,i=>inp(i,`pw${p}s`)],[`P-walk(${p}) 距離`,i=>`<div class="pair">${inp(i,`pw${p}m`,'number','title="輸入時間與速度時自動換算距離（亦可手動修改）"')}<small>m</small></div>`]]),
    ['室外步行 m',i=>inp(i,'out','number')],['室內步行 m',i=>inp(i,'in','number')],
    ['步行總距離 m',i=>inp(i,'total','number','data-total="1" title="留空時自動加總：P-walk(1)＋P-walk(2)＋室外步行＋室內步行"')],
    ['團體體操',i=>`<input type="checkbox" data-k="${K(i,'gym')}" aria-label="團體體操">`],
    ['特別註記事項',i=>`<textarea data-k="${K(i,'note')}" rows="2"></textarea>`]
  ];
  const tbl=c=>`<div class="scroll" style="margin-bottom:12px"><table class="rec"><thead><tr><th>日期</th>${c.map(i=>`<th><input type="date" class="noprint" data-k="${K(i,'date')}" aria-label="使用日"><span class="ponly">${esc((all[i].date||'').slice(5).replace('-','/'))}</span>${wd(all[i].date)} <button type="button" class="x noprint" data-rm="visits" data-i="${i}" data-confirm="移除 ${esc(all[i].date||'')} 這一天的全部紀錄？" title="移除這一天">×</button></th>`).join('')}${'<th></th>'.repeat(9-c.length)}</tr></thead>
    <tbody>${rows.map(([l,fn])=>`<tr><th>${l}</th>${c.map(i=>`<td>${fn(i)}</td>`).join('')}${'<td></td>'.repeat(9-c.length)}</tr>`).join('')}</tbody></table></div>`;
  const R=`rev.${recMonth}`;
  return `<div class="wrap">${PT('賦能活動實施紀錄表')}
  <section class="card"><h2>月份</h2><div class="g">
    <label class="f s3"><span>年月</span><input type="month" id="recMonth" value="${recMonth}"></label>
    ${T('主責',`${R}.lead`,3)}
    <div class="f s6 noprint" style="justify-content:flex-end"><div><button class="btn primary" type="button" id="addVisit">＋ 新增使用日</button></div></div>
  </div></section>
  <section class="card long"><h2>實施紀錄 <span class="tot">${recMonth.replace('-',' 年 ')} 月，共 ${idx.length} 天</span></h2>
    ${chunks.length?chunks.map(tbl).join(''):`<p class="note" style="margin:0">這個月還沒有紀錄。按「＋ 新增使用日」開始。</p>`}
    <p class="note noprint">每 9 天一張表，與紙本相同。六台器材各有兩格可輸入。輸入 P-walk 時間（分）與速度時會自動換算距離（m）；步行總距離＝P-walk(1)＋P-walk(2)＋室外步行＋室內步行自動加總，皆可手動修改。</p>
  </section>
  </div>`;
}

function viewEvent(){
  const ev=arr('events',3);
  return `<div class="wrap">${PT('特殊事件紀錄')}
  <section class="card long"><h2>特殊事件紀錄</h2>
    <table><tr><th style="width:150px">日期</th><th style="width:110px">時間</th><th>事由</th><th>後續追蹤</th><th style="width:36px" class="noprint"></th></tr>
    ${ev.map((_,i)=>`<tr><td><input type="date" data-k="events.${i}.date" aria-label="日期"></td><td>${TIME(`events.${i}.time`)}</td><td><textarea data-k="events.${i}.what" rows="2" aria-label="事由"></textarea></td><td><textarea data-k="events.${i}.follow" rows="2" aria-label="後續追蹤"></textarea></td><td class="noprint"><button type="button" class="x" data-rm="events" data-i="${i}" data-confirm="移除這一筆事件紀錄？" title="移除這一筆">×</button></td></tr>`).join('')}
    </table>
    <p class="note noprint"><button class="btn small" type="button" data-add="events" data-min="3">＋ 新增一筆</button></p>
  </section></div>`;
}
const VIEWS={basic:viewBasic,intake:viewIntake,life:viewLife,adl:viewAdl,fit:viewFit,eval:viewEval,goal:viewGoal,machine:viewMachine,record:viewRecord,event:viewEvent};

