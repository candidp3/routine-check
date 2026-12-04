
/* ===== 데일리케어 영역 (2026-12-03~) — 식사 기록과 데일리케어 합계
   - 물도 단백질처럼 하루 기록(waterMl)에 더하고 뺌 → 데일리케어 상자 · 상세 합계가 같음 (1203-3 b)
   - 식사 기록 항목을 지우거나 '식사 기록'에서 빼면, 그 항목 기록이 더했던 값도 데일리케어에서 뺌. 다시 식사 기록으로 돌리면 다시 더함 (1203-3 a)
   - 예전에 물 값이 따로 저장돼 상자와 상세가 달랐던 날은 한 번 맞춰 줌 ===== */
(function(){
  const adj=adjustDailyCareForDate;
  adjustDailyCareForDate=function(dateKey,id,delta){
    if(id==='water'){delta=Number(delta)||0;if(!delta)return;const s=getStateForKey(dateKey);s.waterMl=Math.max(0,Math.round(((Number(s.waterMl)||0)+delta)*100)/100);saveStateForKey(dateKey,s);if(dateKey===activeDateKey)state=s;return;}
    return adj.apply(this,arguments);
  };
  function waterFix(){
    try{if(localStorage.getItem('lg_dc_water_fix_v1'))return false;
      const all=getDailyCareValues();let ch=false;
      Object.keys(all).forEach(k=>{const row=all[k];if(!row||typeof row!=='object'||!Object.prototype.hasOwnProperty.call(row,'water'))return;
        const s=getStateForKey(k);s.waterMl=Math.max(0,(Number(s.waterMl)||0)+mealTotalFor(k,'water'));saveStateForKey(k,s);if(k===activeDateKey)state=s;delete row.water;ch=true;});
      if(ch)localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
      localStorage.setItem('lg_dc_water_fix_v1','1');return ch;}catch(e){console.warn(e);return false;}
  }
  function sweep(){
    try{const rs=loadLifeRoutines(),meal=new Set(rs.filter(isMealFreeRoutine).map(r=>r.id)),all=loadLifeLogs();let ch=false;
      Object.keys(all).forEach(k=>{const ls=all[k];if(!Array.isArray(ls))return;ls.forEach(l=>{
        if(!l||!mealLogIds(l).length)return;const isMeal=meal.has(l.routineId);
        if(!isMeal&&!l.mealOff){mealAdjustAll(k,l,-1);l.mealOff=1;ch=true;}
        else if(isMeal&&l.mealOff){mealAdjustAll(k,l,1);delete l.mealOff;ch=true;}});});
      if(ch)saveLifeLogs(all);return ch;}catch(e){console.warn(e);return false;}
  }
  window.lgMealSweep=sweep;
  let busy=false;
  const sv=saveLifeRoutines;
  saveLifeRoutines=function(){const r=sv.apply(this,arguments);if(!busy){busy=true;try{if(sweep())setTimeout(()=>{try{renderLifeGuide();}catch(e){}},0);}finally{busy=false;}}return r;};
  const a=waterFix(),b=sweep();if(a||b)setTimeout(()=>{try{renderLifeGuide();}catch(e){}},0);
})();

/* ===== 데일리케어 ··· 창: 같은 종류는 같은 버튼 · 같은 계산 (2026-12-03 1203-3 다시)
   - '오늘 기록 지우기'는 화면 글자가 아니라 저장된 값으로 판단 → 누적 항목(단백질 · 물 · 새로 만든 누적)은 오늘 값이 있으면 늘 보임
   - 누적 항목 지우기: 식사 기록에서 온 값은 남기고 직접 입력한 값만 지움 (식사 기록 값은 식사 기록에서 지움) ===== */
(function(){
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  function total(id,k){
    if(id==='protein')return Number(getStateForKey(k).proteinG)||0;
    if(id==='water')return Number(getStateForKey(k).waterMl)||0;
    const v=dailyCareNumericValue(k,id);return v==null?0:Number(v)||0;
  }
  function setTotal(id,k,v){
    if(id==='protein'||id==='water'){const s=getStateForKey(k);s[id==='protein'?'proteinG':'waterMl']=Math.max(0,v||0);saveStateForKey(k,s);if(k===activeDateKey)state=s;return;}
    const all=getDailyCareValues();all[k]=all[k]&&typeof all[k]==='object'?all[k]:{};if(v==null)delete all[k][id];else all[k][id]=v;localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
  }
  const refresh=()=>{['renderCustomDailyCare','renderDailyCareDashboard','render','renderLifeGuide'].forEach(f=>{try{if(typeof window[f]==='function')window[f]();}catch(e){}});};
  window.lgDcTotal=total;
  const hr=dcHasRecord;
  dcHasRecord=function(id,card){
    try{const d=dcDefOf(id)||{};if(d.type==='cumulative'||id==='protein'||id==='water')return total(id,activeDateKey)>0;}catch(e){}
    return hr.apply(this,arguments);
  };
  async function clearCum(id){
    const d=dcDefOf(id)||{},k=activeDateKey,u=d.unit||'',t=total(id,k);
    const meal=(()=>{try{return mealLinkedIds().includes(id)?mealTotalFor(k,id):0;}catch(e){return 0;}})(),man=Math.round((t-meal)*100)/100;
    if(meal>0){
      if(man<=0){await appAlert(`오늘 ${d.name||''} ${fmt(t)}${u}은 모두 식사 기록에서 왔어요.\n식사 기록에서 고치거나 지워 주세요.`);return;}
      if(!await appConfirm(`직접 입력한 ${fmt(man)}${u}을 지울까요?\n식사 기록 ${fmt(meal)}${u}은 그대로 남아요.`,{ok:'지우기',cancel:'취소'}))return;
      setTotal(id,k,meal);
    }else{
      if(!await appConfirm(`오늘 ${d.name||'이 항목'} 기록을 지울까요?`,{ok:'지우기',cancel:'취소'}))return;
      setTotal(id,k,(id==='protein'||id==='water')?0:null);
    }
    refresh();
  }
  dcMoreMenu=function(id){
    const card=document.querySelector(`#viewToday .dailyCareItemCard[data-daily-care-id="${CSS.escape(id)}"]`);
    const d=dcDefOf(id)||{},acts=[],cum=d.type==='cumulative'||id==='protein'||id==='water';
    if(card&&card.classList.contains('dailyCareNumericCard'))acts.push({label:dcHasRecord(id,card)?'기록 수정':'기록하기',kind:'primary',run:()=>{const b=card.querySelector('.dcNumAct button');b&&b.click();}});
    if(id==='sleep')acts.push({label:'직접 기록',kind:'primary',run:()=>manualSleep()});
    else if(d.type==='duration')acts.push({label:'직접 기록',kind:'primary',run:()=>openCustomDailyCareDurationModal(id)});
    if(dcHasRecord(id,card)){
      acts.push({label:'오늘 기록 지우기',kind:'danger',run:()=>{if(cum)clearCum(id);else{const rb=card&&card.querySelector('.dailyCareReset');if(rb)rb.click();else dcClearNumeric(id);}}});
    }
    acts.push({label:'항목 설정',run:()=>{try{openDailyCareItemEditor(id);}catch(e){openDailyCareSettings();}}});
    showRoutineActionSheet(d.name||'',acts);
  };
})();

/* ===== 데일리케어 누적 항목: 직접 기록 창 (2026-12-03 시안 ④)
   수치 기록 창과 같은 창 · 안내 줄에 '오늘 누적 1,200 / 2,000ml' · 입력칸 아래 빠른 버튼(누를 때마다 입력칸에 더함)
   저장하면 오늘 누적에 더함 (−값도 됨). ··· 에 '직접 기록' ===== */
(function(){
  let addId=null;
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  const isCum=id=>{try{const d=dcDefOf(id)||{};return d.type==='cumulative'||id==='protein'||id==='water';}catch(e){return false;}};
  function steps(d){
    const q=(Array.isArray(d.quickValues)?d.quickValues:[]).map(Number).filter(n=>n>0);
    let st=[];try{st=lgQuickSteps(Number(d.target)||0,false);}catch(e){st=[1,5,10];}
    return [...new Set([...q,...st])].sort((a,b)=>a-b).slice(0,4);
  }
  window.lgDcAddOpen=function(id){
    if(!isCum(id))return;
    const d=normalizeDailyCareDefinition(dcDefOf(id)||dailyCareDef(id)||{id});
    addId=null;openCustomDailyCareNumericPopup(id);addId=id;
    const u=d.unit||'',t=lgDcTotal(id,activeDateKey),tg=Number(d.target)||0;
    const inp=document.getElementById('dailyCareNumericPopupInput'),hint=document.getElementById('dailyCareNumericPopupHint');
    if(inp){inp.value='';inp.placeholder='';}
    if(hint)hint.textContent=`오늘 누적 ${fmt(t)}${tg?' / '+fmt(tg):''}${u}`;
    document.getElementById('dailyCareNumericDeleteBtn')?.classList.add('hide');
    const m=document.getElementById('dailyCareNumericModal');m?.classList.add('lgDcAdd');
    m?.querySelector('.lgAddQ')?.remove();
    const row=document.createElement('div');row.className='lgAddQ';
    steps(d).forEach(n=>{const b=document.createElement('button');b.type='button';b.textContent='+'+fmt(n);
      b.onclick=()=>{const cur=Number(String(inp.value||'').replace(',','.'))||0;inp.value=String(Math.round((cur+n)*100)/100);};row.appendChild(b);});
    const anchor=inp&&(inp.closest('.dailyCarePopupRow,.lifeField')||inp.parentElement);
    anchor?anchor.insertAdjacentElement('afterend',row):m?.querySelector('.lifeSheet,.dailyCarePopup')?.appendChild(row);
  };
  try{lgWrapAny('closeCustomDailyCareNumericPopup',function(f){return function(){addId=null;const m=document.getElementById('dailyCareNumericModal');m?.classList.remove('lgDcAdd');m?.querySelector('.lgAddQ')?.remove();return f.apply(this,arguments);};});}catch(e){}
  try{lgWrapAny('saveCustomDailyCareNumericPopup',function(f){return function(){
    if(!addId)return f.apply(this,arguments);
    const id=addId,raw=String(document.getElementById('dailyCareNumericPopupInput')?.value??'').trim();if(!raw)return;
    const v=Number(raw.replace(',','.'));if(!Number.isFinite(v)||!v)return;
    adjustDailyCareForDate(activeDateKey,id,v);closeCustomDailyCareNumericPopup();
    ['update','renderCustomDailyCare','renderDailyCareDashboard','render','renderLifeGuide'].forEach(n=>{try{if(typeof window[n]==='function')window[n]();}catch(e){}});
  };});}catch(e){}
  const mm=dcMoreMenu;
  dcMoreMenu=function(id){
    if(!isCum(id))return mm.apply(this,arguments);
    const o=showRoutineActionSheet;
    showRoutineActionSheet=function(title,acts){showRoutineActionSheet=o;try{acts.unshift({label:'직접 기록',kind:'primary',run:()=>lgDcAddOpen(id)});}catch(e){}return o.apply(this,arguments);};
    try{return mm.apply(this,arguments);}finally{showRoutineActionSheet=o;}
  };
})();

/* ===== 1203-18-2 구간 기록 그래프의 시작 · 끝 시각을 자동으로
   최근 5주 기록(시작 · 끝)과 목표 시작 · 종료 시각을 모두 담는 가장 짧은 구간 + 앞뒤 1시간, 정시로.
   기록도 목표도 없으면 예전 값 그대로. 편집 창의 '그래프 시작/끝 시각' 칸은 숨김 ===== */
(function(){
  const cm=s=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(s||''));return m?(Number(m[1])*60+Number(m[2]))%1440:null;};
  const hm=n=>{n=((Math.round(n)%1440)+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
  function windowOf(iv){
    if(!iv.length)return null;
    let best=null;
    for(let W=0;W<1440;W+=60){
      let end=W,ok=true;
      iv.forEach(([s,e])=>{let a=s<W?s+1440:s,len=((e-s)%1440+1440)%1440;end=Math.max(end,a+len);});
      const L=end-W;if(ok&&(!best||L<best.L))best={W,L};
    }
    if(!best)return null;
    const firstStart=Math.min(...iv.map(([s])=>s<best.W?s+1440:s));
    let a=Math.floor((firstStart-60)/60)*60,b=Math.ceil((best.W+best.L+60)/60)*60;
    if(b-a>=1440)b=a+1440;
    return {start:hm(a),end:hm(b)};
  }
  let cache=null,at=0;
  function compute(defs){
    const out={};const vals=getDailyCareValues()||{};
    const keys=[];const t=new Date();for(let i=0;i<35;i++){const d=new Date(t);d.setDate(t.getDate()-i);keys.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);}
    defs.forEach(d0=>{
      let d=d0;try{d=normalizeDailyCareDefinition(d0);}catch(e){}
      if(!d||d.type!=='duration')return;
      const iv=[];
      keys.forEach(k=>{
        if(d.id==='sleep'){try{const r=calendarDaySleepRecord(k);if(Number.isFinite(r.bed)&&Number.isFinite(r.dur)&&r.dur>0)iv.push([((r.bed%1440)+1440)%1440,(((r.bed+r.dur)%1440)+1440)%1440]);}catch(e){}return;}
        const raw=vals[k]&&vals[k][d.id];if(raw&&typeof raw==='object'){const s=cm(raw.start),e=cm(raw.end);if(s!==null&&e!==null)iv.push([s,e]);}});
      const gs=cm(d.durationStartGoal),ge=cm(d.durationEndGoal);if(gs!==null&&ge!==null)iv.push([gs,ge]);
      const w=windowOf(iv);if(w)out[d.id]=w;
    });
    return out;
  }
  window.lgAutoTimeline=windowOf;
  const L=loadDailyCareDefinitions;
  loadDailyCareDefinitions=function(){
    const defs=L.apply(this,arguments);
    try{
      if(!cache||Date.now()-at>1500){cache=compute(defs);at=Date.now();}
      return defs.map(d=>cache[d.id]?{...d,durationTimelineStart:cache[d.id].start,durationTimelineEnd:cache[d.id].end}:d);
    }catch(e){return defs;}
  };
  /* 편집 창: 그래프 시작/끝 칸 숨김 (값은 저장할 때 그대로 넘어감) */
  ['dailyCareDurationTimelineStart','dailyCareDurationTimelineEnd'].forEach(id=>{const i=document.getElementById(id);const l=i&&i.closest('label');if(l)l.style.display='none';});
})();

/* ===== 1203-19 레코드 GRAPH: [숫자 | 시간] 탭, 탭마다 그 항목 캡슐만 ===== */
(function(){
  const grp=d=>d&&d.type==='duration'?'time':'num';
  window.rrGraphTab=function(t){
    const defs=rrTrackableMetricDefs(),f=defs.filter(d=>grp(d)===t);
    if(!f.length)return;
    const cur=defs.find(d=>d.id===rrMetric);
    if(!cur||grp(cur)!==t)rrSetMetric(f[0].id);else renderRecordDashboard();
  };
  rrMetricChips=function(){
    const defs=rrTrackableMetricDefs();rrEnsureMetric();
    const cur=defs.find(d=>d.id===rrMetric)||defs[0],tab=grp(cur);
    const has={num:defs.some(d=>grp(d)==='num'),time:defs.some(d=>grp(d)==='time')};
    const tabs=has.num&&has.time?`<div class="rrGTabs" role="tablist">${[['num','숫자'],['time','시간']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" onclick="rrGraphTab('${k}')">${l}</button>`).join('')}</div>`:'';
    const list=defs.filter(d=>grp(d)===tab);
    return `${tabs}<div class="rr-metric-chips">${list.map(d=>`<button class="rr-metric-chip ${rrMetric===d.id?'on':''}" onclick="rrSetMetric('${d.id}')">${escapeLife(d.name)}</button>`).join('')}</div>`;
  };
})();

/* ===== 1204-3 레코드 첫 그래프: 4가지 (주 · 월 · 년 모두)
   달라진 수치(꺾은선: 몸무게 · 체지방률) / 쌓아온 수치(세로 막대: 물 · 단백질)
   함께한 시간(세로 막대: 독서 · 운동 · 공부) / 시간의 흐름(가로 구간 막대: 수면 · 단식 · 근무)
   년의 '건강 기록(BODY)' 카드는 첫 그래프로 들어와서 뺌 ===== */
(function(){
  const TABS=[['chg','달라진 수치'],['acc','쌓아온 수치'],['dur','함께한 시간'],['flow','시간의 흐름']];
  let TAB=null;const SEL={};
  const E=s=>escapeLife(String(s==null?'':s));
  const km=()=>{try{return qkAll();}catch(e){return {};}};
  const xq=()=>{try{return (window.lgQlExtra&&lgQlExtra())||{};}catch(e){return {};}};
  const iso=d=>rrIso(d);
  function kindOf(d){
    const id=String(d.id||'');
    if(id.startsWith('v:rt:')){if(d.type==='cumulative')return 'acc';const r=loadLifeRoutines().find(x=>'v:rt:'+x.id===id);return r&&r.range?'flow':'dur';}
    if(id.startsWith('v:ql:')){const k=km()[d._dc];return k==='count'?'acc':k==='range'?'flow':'dur';}
    if(d.type==='cumulative')return 'acc';
    if(d.type==='duration')return (d.id==='sleep'||d.durationTrackStart||d.durationTrackEnd)?'flow':'dur';
    return null;
  }
  /* 지운 항목: 기록이 하나도 없으면 그래프에서 뺌 (기록이 있으면 지난 기록 보기용으로 남김) */
  function gone(d){
    const id=String(d.id||'');
    try{
      if(id.startsWith('rl_'))return !loadLifeRoutines().some(r=>'rl_'+r.id===id);
      if(d.oneOff)return !loadOneOffDefinitions().some(o=>o.id===id);
    }catch(e){}
    return false;
  }
  window.lgDefHasRec=function(id){
    try{const V=getDailyCareValues()||{};for(const k in V){const v=V[k]&&V[k][id];if(v!==undefined&&v!==null&&v!=='')return true;}}catch(e){}
    try{const L=loadOneOffLogs()||{};for(const k in L){if((L[k]||[]).some(x=>x&&x.defId===id))return true;}}catch(e){}
    return false;
  };
  function lists(){
    const out={chg:[],acc:[],dur:[],flow:[]},x=xq();
    try{out.chg=rrNumericDefs().filter(d=>!(gone(d)&&!lgDefHasRec(d.id)));}catch(e){}
    try{rrTrackableMetricDefs().forEach(d=>{const k=kindOf(d);if(!k)return;out[k].push(d);});}catch(e){}
    return out;
  }
  window.rrG4Tab=t=>{TAB=t;renderRecordDashboard();};
  window.rrG4Pick=id=>{if(TAB)SEL[TAB]=id;renderRecordDashboard();};
  const hm=n=>{n=((Math.round(n)%1440)+1440)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
  const cm=s=>{const m=/^(\d{1,2}):(\d{2})/.exec(String(s||''));return m?(Number(m[1])*60+Number(m[2]))%1440:null;};
  function ivOf(d,k){
    try{
      if(d.id==='sleep'){const r=calendarDaySleepRecord(k);if(Number.isFinite(r.bed)&&Number.isFinite(r.dur)&&r.dur>0){const s=((r.bed%1440)+1440)%1440;return [s,(s+r.dur)%1440,r.dur];}return null;}
      if(d._rt){const l=(loadLifeLogs()[k]||[]).find(x=>x&&x.routineId===d._rt);const m=/^(\d\d:\d\d)~(\d\d:\d\d)/.exec(l&&l.memo||'');if(m){const s=cm(m[1]),e=cm(m[2]);return [s,e,((e-s)%1440+1440)%1440];}return null;}
      if(d._dc){const r=(qrAll()[d._dc]||{})[k];if(r&&r.start&&r.end){const s=cm(r.start),e=cm(r.end);return [s,e,((e-s)%1440+1440)%1440];}return null;}
      const p=dailyCareStoredPoint(d,k),raw=p.raw&&typeof p.raw==='object'?p.raw:{};const s=cm(raw.start),e=cm(raw.end);
      if(s!==null&&e!==null)return [s,e,((e-s)%1440+1440)%1440];
    }catch(e){}
    return null;
  }
  function flowRows(d,days,labels){
    const ivs=days.map(x=>ivOf(d,iso(x)));
    const all=ivs.filter(Boolean).map(v=>[v[0],v[1]]);
    const gs=cm(d.durationStartGoal),ge=cm(d.durationEndGoal);if(gs!==null&&ge!==null)all.push([gs,ge]);
    const w=(window.lgAutoTimeline&&lgAutoTimeline(all))||{start:'18:00',end:'12:00'};
    const ws=cm(w.start);let span=((cm(w.end)-ws)%1440+1440)%1440||1440;
    const rows=ivs.map((v,i)=>{
      const lab=labels[i];
      if(!v)return `<button type="button" class="rr-sleep-row" data-tip="${E(lab)} · 기록 없음" onclick="rrSelectDurationRow(this)"><span>${E(lab)}</span><div class="rr-timeline"></div><small class="rr-range"></small></button>`;
      let s=((v[0]-ws)%1440+1440)%1440;const L=Math.max(0,Math.min(100,s/span*100)),W=Math.max(2,Math.min(100-L,v[2]/span*100));
      return `<button type="button" class="rr-sleep-row" data-tip="${E(lab)} · ${E(rrFmtMin(v[2]))}" onclick="rrSelectDurationRow(this)"><span>${E(lab)}</span><div class="rr-timeline"><i style="left:${L}%;width:${W}%"></i></div><small class="rr-range">${(()=>{try{return `<i>${rrTm(hm(v[0]))}</i><i>–</i><i>${rrTm(hm(v[1]))}</i>`;}catch(e){return hm(v[0])+' – '+hm(v[1]);}})()}</small></button>`;
    }).join('');
    const mid=hm(ws+span/2);
    return {html:`<div class="rrFlow${days.length>7?' rrFlowM':''}">${rows}<div class="rrFlowAx"><span>${w.start}</span><span>${mid}</span><span>${w.end}</span></div></div>`,mins:ivs.map(v=>v?v[2]:null)};
  }
  /* 1204: 그래프 '보이기' — 카드 오른쪽 위 버튼. 주 · 월 · 년마다 보일 탭과 항목을 따로 고름 (처음엔 모두 보임) */
  const DESC={chg:'몸무게처럼 잴 때마다 달라지는 값',acc:'물처럼 하루 동안 더해 가는 양',dur:'독서처럼 들인 시간',flow:'수면처럼 시작~끝 시각'};
  const PN={week:'주',month:'월',year:'년'};
  const VK='lgGraphVis_v2';
  let CURP='week';
  function vis(){
    let v=null;try{v=JSON.parse(localStorage.getItem(VK)||'null');}catch(e){}
    if(!v||typeof v!=='object'){let old=[];try{old=JSON.parse(localStorage.getItem('lgGraphHide_v1')||'[]');}catch(e){}
      try{const x=xq();Object.keys(x).forEach(id=>{if(x[id]&&x[id].graph===false)old.push(id,'v:ql:'+id);});}catch(e){}
      v={};['week','month','year'].forEach(p=>v[p]={off:[],hide:[...new Set(old)]});}
    ['week','month','year'].forEach(p=>{v[p]=v[p]||{};v[p].off=v[p].off||[];v[p].hide=v[p].hide||[];});
    return v;
  }
  const saveVis=v=>{try{localStorage.setItem(VK,JSON.stringify(v));}catch(e){}};
  window.rrG4Pick2=function(){
    const L=lists(),v=JSON.parse(JSON.stringify(vis()));let P=CURP;const OPEN=new Set();
    document.getElementById('lgGPick')?.remove();
    const o=document.createElement('div');o.id='lgGPick';o.className='routineActionOverlay';
    const draw=()=>{const c=v[P],off=new Set(c.off),hide=new Set(c.hide);
      const secs=TABS.filter(([k])=>L[k].length).map(([k,nm])=>{const n=L[k].length,on=L[k].filter(d=>!hide.has(d.id)).length,op=OPEN.has(k);
        return `<div class="lgGpSec${off.has(k)?' off':''}${op?' open':''}"><div class="lgGpHd"><button type="button" class="lgGpMore" data-more="${k}"><b>${E(nm)}</b><em>${E(DESC[k])}</em><i>${off.has(k)?'숨김':`${on}/${n}개 보임`} ${op?'⌃':'⌄'}</i></button><label class="lgGpSw"><input type="checkbox" data-tab="${k}" ${off.has(k)?'':'checked'}><span></span></label></div>
        ${op?`<div class="lgGpItems">${L[k].map(d=>`<label class="lgGpRow"><span>${E(d.name)}</span><input type="checkbox" data-id="${E(d.id)}" ${hide.has(d.id)?'':'checked'} ${off.has(k)?'disabled':''}></label>`).join('')}</div>`:''}</div>`;}).join('');
      o.innerHTML=`<div class="routineActionCard lgGpCard"><div class="routineActionTitle">보고 싶은 그래프만 골라요</div>
        <div class="lgGpSeg">${['week','month','year'].map(p=>`<button type="button" data-p="${p}" class="${p===P?'on':''}">${PN[p]}</button>`).join('')}</div>
        <div class="lgGpList">${secs||'<div class="lgGpEmpty">그래프로 볼 수 있는 기록이 아직 없어요.</div>'}</div>
        <div class="lifeActions lgGpAct"><button type="button" data-x="0">취소</button><button type="button" class="lifeSave" data-x="1">저장</button></div></div>`;
      o.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{P=b.dataset.p;draw();});
      o.querySelectorAll('[data-more]').forEach(b=>b.onclick=()=>{const k=b.dataset.more;OPEN.has(k)?OPEN.delete(k):OPEN.add(k);draw();});
      o.querySelectorAll('input[data-tab]').forEach(i=>i.onchange=()=>{const t=new Set(v[P].off);if(i.checked)t.delete(i.dataset.tab);else t.add(i.dataset.tab);v[P].off=[...t];draw();});
      o.querySelectorAll('input[data-id]').forEach(i=>i.onchange=()=>{const t=new Set(v[P].hide);if(i.checked)t.delete(i.dataset.id);else t.add(i.dataset.id);v[P].hide=[...t];draw();});
      o.querySelector('[data-x="0"]').onclick=()=>o.remove();
      o.querySelector('[data-x="1"]').onclick=()=>{saveVis(v);o.remove();renderRecordDashboard();};};
    o.addEventListener('click',e=>{if(e.target===o)o.remove();});
    draw();document.body.appendChild(o);
  };
  function card(period){
    CURP=period;
    const L0=lists(),c=vis()[period],off=new Set(c.off),H=new Set(c.hide),L={};
    Object.keys(L0).forEach(k=>L[k]=off.has(k)?[]:L0[k].filter(d=>!H.has(d.id)));
    const has=t=>L[t].length>0;
    const head0=period==='week'?'요일별 추이':period==='month'?'일별 추이':'월별 추이';
    const pick=`<button type="button" class="rrGPickBtn" onclick="rrG4Pick2()">보이기</button>`;
    if(!TAB||!has(TAB)){TAB=['acc','chg','dur','flow'].find(has)||null;}
    if(!TAB){if(!Object.values(L0).some(a=>a.length))return '';
      return `<div class="rr-card rrG4Card rrG4None"><h2>${head0}${pick}</h2><div class="rr-card-note">보일 그래프가 없어요. 오른쪽 위 '보이기'에서 고를 수 있어요.</div></div>`;}
    const defs=L[TAB];let def=defs.find(x=>x.id===SEL[TAB])||defs[0];
    SEL[TAB]=def.id;
    const tabs=`<div class="rrGTabs rrG4" role="tablist">${TABS.filter(([k])=>has(k)).map(([k,l])=>`<button type="button" role="tab" aria-selected="${TAB===k}" class="${TAB===k?'on':''}" onclick="rrG4Tab('${k}')">${l}</button>`).join('')}</div>`;
    const chips=defs.length>1?`<div class="rr-metric-chips">${defs.map(x=>`<button class="rr-metric-chip ${x.id===def.id?'on':''}" onclick="rrG4Pick('${E(x.id)}')">${E(x.name)}</button>`).join('')}</div>`:'';
    let days,labels,head;
    if(period==='week'){days=rrWeekDays(rrCursor);labels=days.map(d=>RR_WD[d.getDay()]);head='요일별 추이';}
    else if(period==='month'){const y=rrCursor.getFullYear(),m=rrCursor.getMonth(),n=new Date(y,m+1,0).getDate();days=Array.from({length:n},(_,i)=>new Date(y,m,i+1));labels=days.map((_,i)=>String(i+1));head='일별 추이';}
    else{const y=rrCursor.getFullYear(),t=rrTodayDate(),end=y===t.getFullYear()?t:new Date(y,11,31);days=rrDaysBetween(new Date(y,0,1),end);labels=Array.from({length:12},(_,i)=>String(i+1));head='월별 추이';}
    const year=period==='year',months=year?Array.from({length:12},(_,m)=>days.filter(d=>d.getMonth()===m)):null;
    const barLabs=period==='month'?labels.map((x,i)=>i===0||(i+1)%5===0?x:''):labels;
    const fmt=v=>rrFmtMetricDef(def,v);
    let body='',note='',avgTxt='';
    if(TAB==='chg'){
      const vals=year?months.map(ds=>rrLatestNumericInDays(def,ds)):days.map(d=>{const p=dailyCareStoredPoint(def,iso(d));return p.recorded&&Number.isFinite(Number(p.value))?Number(p.value):null;});
      const tips=vals.map((v,i)=>`${year?labels[i]+'월':period==='week'?labels[i]:(rrCursor.getMonth()+1)+'/'+labels[i]} · ${v===null?'기록 없음':fmt(v)}`);
      body=rrLine(vals,tips,barLabs);note='점을 눌러 수치를 확인하세요.';
      const real=vals.filter(Number.isFinite);avgTxt=real.length?`최근 ${fmt(real[real.length-1])}`:'';
    }else if(TAB==='flow'&&period==='week'){
      const r=flowRows(def,days,labels);body=r.html;note='막대를 눌러 시간을 확인하세요.';
      const real=r.mins.filter(Number.isFinite);avgTxt=real.length?`평균 ${rrFmtMin(rrAvg(real))}`:'';
    }else{
      let vals;
      if(TAB==='flow'&&!year)vals=days.map(d=>{const v=ivOf(def,iso(d));return v?v[2]:null;});
      else if(TAB==='flow')vals=months.map(ds=>{const a=ds.map(d=>ivOf(def,iso(d))).filter(Boolean).map(v=>v[2]);return a.length?Math.round(rrAvg(a)):null;});
      else if(year)vals=months.map(ds=>{const a=ds.map(d=>rrMetricValueForDate(def,iso(d))).filter(Number.isFinite);return a.length?Math.round(rrAvg(a)*10)/10:null;});
      else vals=days.map(d=>rrMetricValueForDate(def,iso(d)));
      let goal=rrMetricGoalDef(def);try{if(def._dc){const t=Number((xq()[def._dc]||{}).target);if(t>0)goal=t;}}catch(e){}
      const max=Math.max(goal?goal*1.25:0,...vals.filter(Number.isFinite).map(Number),1);
      const tips=vals.map((v,i)=>`${year?labels[i]+'월':period==='week'?labels[i]:(rrCursor.getMonth()+1)+'/'+labels[i]} · ${TAB==='flow'?(v===null?'기록 없음':rrFmtMin(v)):fmt(v)}`);
      body=rrBars(vals,goal,max,tips,barLabs);note=TAB==='flow'?(year?'월 평균 시간이에요. 막대를 눌러 확인하세요.':'막대를 눌러 시간을 확인하세요.'):'막대를 눌러 수치를 확인하세요.';
      avgTxt=`평균 ${TAB==='flow'?rrFmtMin(rrAvg(vals)):fmt(rrAvg(vals))}${goal?` · 목표 ${TAB==='flow'?rrFmtMin(goal):fmt(goal)}`:''}`;
    }
    return `<div class="rr-card rrG4Card"><h2>${head} <span class="rr-card-note rr-duration-note">${E(def.name)}${avgTxt?' '+E(avgTxt):''}</span>${pick}</h2>${tabs}${chips}${body}<div class="rr-card-note">${note}</div></div>`;
  }
  function swap(period){
    try{const out=document.getElementById('rrOut');if(!out)return;const first=out.querySelector(':scope>.rr-card');
      if(period==='year')out.querySelectorAll(':scope>.rr-numeric-card').forEach(x=>x.remove());
      const h=card(period);if(!h)return;
      if(first&&!first.querySelector('.rr-empty'))first.outerHTML=h;else if(!first)out.insertAdjacentHTML('afterbegin',h);
    }catch(e){console.warn(e);}
  }
  [['rrRenderWeek','week'],['rrRenderMonth','month'],['rrRenderYear','year']].forEach(([fn,p])=>{
    const o=window[fn];if(typeof o!=='function')return;window[fn]=function(){const r=o.apply(this,arguments);swap(p);return r;};
  });
})();

/* ===== 1204: 일상 루틴 · 프리타임 항목을 지우면, 기록이 없는 숨은 수치 · 단계 항목(rl_…)도 같이 정리 ===== */
(function(){
  const sv=saveLifeRoutines;
  saveLifeRoutines=function(list){
    const r=sv.apply(this,arguments);
    try{const ids=new Set((list||[]).map(x=>'rl_'+x.id));const D=loadOneOffDefinitions();
      const drop=D.filter(d=>String(d.id).startsWith('rl_')&&!ids.has(d.id)&&!lgDefHasRec(d.id)).map(d=>d.id);
      if(drop.length){saveOneOffDefinitions(D.filter(d=>!drop.includes(d.id)));try{syncOneOffNumericDefs();}catch(e){}}}catch(e){}
    return r;
  };
})();

/* ===== 1204: 달력 > QUICK LOG — 숫자 기록도 눌러서 수정 · 삭제 (MEALS처럼) ===== */
(function(){
  window.lgCalNum=function(id,k){
    const d=(loadOneOffDefinitions().find(x=>x.id===id))||{};const nm=String(d.name||'').replace(/⟪[a-z0-9_]+⟫\s*/g,'').trim()||'기록';
    const v=dailyCareNumericValue(k,id);let unit=d.unit||'';if(String(id).startsWith('rl_')){const r=loadLifeRoutines().find(x=>'rl_'+x.id===id);if(r)unit=r.ltUnit||unit;}
    const re=()=>{try{ltSync([k]);}catch(e){}try{renderCalendarDetail(k);}catch(e){}try{renderLifeCalendar();}catch(e){}try{renderRecordDashboard();}catch(e){}};
    lgReSheet(nm,[{txt:`${formatDailyCareNumber(v)}${unit}`,edit:()=>{
      const prev=activeDateKey;activeDateKey=k;openCustomDailyCareNumericPopup(id);
      const m=document.getElementById('dailyCareNumericModal');if(!m){activeDateKey=prev;return;}
      const ob=new MutationObserver(()=>{if(m.classList.contains('hide')){ob.disconnect();activeDateKey=prev;re();}});ob.observe(m,{attributes:true,attributeFilter:['class']});
    }}],()=>{const all=getDailyCareValues();if(all[k]){delete all[k][id];if(!Object.keys(all[k]).length)delete all[k];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}re();});
  };
  const qi=quickLogItems;
  quickLogItems=function(k,cal){
    const a=qi.apply(this,arguments);if(!cal)return a;
    try{const defs=loadOneOffDefinitions().filter(d=>d.type==='numeric');
      return a.map(x=>{if(x.c)return x;const d=defs.find(dd=>qlName(dd)===x.n);return d?{...x,c:`lgCalNum('${d.id}','${k}')`}:x;});}catch(e){return a;}
  };
})();
