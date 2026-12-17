
/* ===== 데일리케어 영역 (2026-12-03~) — 식사 기록과 데일리케어 합계
   - 물도 단백질처럼 하루 기록(waterMl)에 더하고 뺌 → 데일리케어 상자 · 상세 합계가 같음 (1203-3 b)
   - 식사 기록 항목을 지우거나 '식사 기록'에서 빼면, 그 항목 기록이 더했던 값도 데일리케어에서 뺌. 다시 식사 기록으로 돌리면 다시 더함 (1203-3 a)
   - 예전에 물 값이 따로 저장돼 상자와 상세가 달랐던 날은 한 번 맞춰 줌 ===== */
(function(){
  const adj=adjustDailyCareForDate;
  adjustDailyCareForDate=function(dateKey,id,delta){
    return adj.apply(this,arguments);
  };
  function waterFix(){
    try{return false; /* 1216: 물은 dailyCareValues_v1 에 저장 (예전 반대 방향 옮기기 꺼 둠) */
      if(localStorage.getItem('lg_dc_water_fix_v1'))return false;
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
    const v=dailyCareNumericValue(k,id);return v==null?0:Number(v)||0;
  }
  function setTotal(id,k,v){
    const all=getDailyCareValues();all[k]=all[k]&&typeof all[k]==='object'?all[k]:{};if(v==null)delete all[k][id];else all[k][id]=v;localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
  }
  const refresh=()=>{['renderCustomDailyCare','renderDailyCareDashboard','render','renderLifeGuide'].forEach(f=>{try{if(typeof window[f]==='function')window[f]();}catch(e){}});};
  window.lgDcTotal=total;
  const hr=dcHasRecord;
  dcHasRecord=function(id,card){
    try{const d=dcDefOf(id)||{};
      /* 1209: 메모 항목은 메모 기록(숨은 퀵로그 dm_ 또는 식사 기록)이 있으면 기록함 (전에는 늘 '기록 없음') */
      if(d.special==='memo'){const k=activeDateKey;if(oneOffLogsOn(k,'dm_'+id).length)return true;return (loadSnackRecords()[k]||[]).some(x=>x&&x.label===d.name&&String(x.text||'').trim());}
      if(d.type==='cumulative'||id==='protein'||id==='water')return total(id,activeDateKey)>0;}catch(e){}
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
        return `<div class="lgGpSec${off.has(k)?' off':''}${op?' open':''}"><div class="lgGpHd"><button type="button" class="lgGpMore" data-more="${k}"><b>${E(nm)}</b><em>${E(DESC[k])}</em><i>${off.has(k)?'숨김':`${on}/${n}개 보임`} ${op?'⌃':'⌄'}</i></button><label class="lgGpSw"><input type="checkbox" data-tab="${k}" ${off.has(k)?'':'checked'}><span class="svSw"></span></label></div>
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

/* ===== 1204-29 · 30 데일리케어 창을 프리타임과 같게
   ··· 창: [항목 편집] / 숨기기 · 항목 삭제 / 닫기
   상자 누름: 기록 없으면 기록 창, 있으면 기록수정버튼 창 [기록 상자 ✎ / 기록 삭제 / 닫기] → 상자 누르면 기록수정 창
   누적 기록: 기록 창은 따로 없음(상자의 빠른 버튼 · 식사 기록). 기록수정 창 = 오늘 쌓인 기록(시간 · 수치) + 추가 ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  const K=()=>activeDateKey;
  const def=id=>{try{return normalizeDailyCareDefinition(dcDefOf(id)||dailyCareDef(id)||{id});}catch(e){return dcDefOf(id)||{id};}};
  const isCum=id=>{const d=dcDefOf(id)||{};return id==='protein'||id==='water'||(d.type==='cumulative'&&!d.special);};
  const kindOf=id=>{const d=dcDefOf(id)||{};if(id==='sleep')return 'sleep';if(d.special==='check')return 'check';if(d.special==='memo')return 'memo';
    if(isCum(id))return 'cum';if(d.type==='duration')return (d.durationTrackMinutes&&!d.durationTrackStart&&!d.durationTrackEnd)?'min':'dur';if(d.type==='numeric')return (typeof lgIsMood==='function'&&lgIsMood(d))?'mood':'num';return 'other';};
  const refresh=()=>{['renderCustomDailyCare','renderDailyCareDashboard','update','render','renderLifeGuide'].forEach(f=>{try{if(typeof window[f]==='function')window[f]();}catch(e){}});};
  const ic=id=>{try{window.lgIcDc&&lgIcDc(id);}catch(e){}};
  const icH=I=>{const m=/^⟪([a-z0-9_]+)⟫$/.exec(I);try{if(m&&APP_ICON_MAP[m[1]])return `<span class="appIco" role="img">${appIconSvg(m[1])}</span>`;}catch(e){}return E(I);};
  const card=id=>document.querySelector(`#viewToday .dailyCareItemCard[data-daily-care-id="${CSS.escape(id)}"]`);
  const valTxt=id=>{const c=card(id),v=c&&c.querySelector('.dailyCareMeta .dcVal');return v&&!v.classList.contains('dcNone')?v.textContent.trim():'';};

  /* ---- 누적 기록: 직접 기록한 시간 · 수치 남기기 ---- */
  const LK='lgCumLog_v1';
  const loadL=()=>{try{return JSON.parse(localStorage.getItem(LK)||'{}')||{};}catch(e){return {};}};
  const saveL=o=>{try{localStorage.setItem(LK,JSON.stringify(o));}catch(e){}};
  const nowHM=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
  function logAdd(k,id,v){if(!v)return;const o=loadL();((o[k]=o[k]||{})[id]=o[k][id]||[]).push({t:nowHM(),v:Math.round(v*100)/100});saveL(o);}
  const entries=(k,id)=>((loadL()[k]||{})[id]||[]).slice();
  function setEntries(k,id,a){const o=loadL();o[k]=o[k]||{};if(a.length)o[k][id]=a;else delete o[k][id];if(!Object.keys(o[k]).length)delete o[k];saveL(o);}
  const wrapAdd=(fn,idOf,vOf)=>{try{const f=window[fn];if(typeof f!=='function')return;window[fn]=function(){const r=f.apply(this,arguments);try{logAdd(K(),idOf(arguments),Number(vOf(arguments))||0);}catch(e){}return r;};}catch(e){}};
  wrapAdd('addProtein',()=> 'protein',a=>a[0]);
  wrapAdd('addWater',()=> 'water',a=>a[0]);
  wrapAdd('addCustomDailyCare',a=>a[0],a=>a[1]);
  const total=(id,k)=>{try{return lgDcTotal(id,k);}catch(e){return 0;}};
  const mealPart=(k,id)=>{try{return mealLinkedIds().includes(id)?mealTotalFor(k,id):0;}catch(e){return 0;}};
  function setTotal(id,k,v){
    const all=getDailyCareValues();all[k]=all[k]&&typeof all[k]==='object'?all[k]:{};if(v==null)delete all[k][id];else all[k][id]=Math.max(0,v);localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
  }
  /* 식사 기록 줄: 식사(간식 포함) 기록마다 시간 · 이름 · 수치 */
  function mealRows(k,id){
    const out=[];
    try{const rs=loadLifeRoutines(),meals=rs.filter(isMealFreeRoutine);
      (loadLifeLogs()[k]||[]).forEach(l=>{const r=meals.find(x=>x.id===l.routineId);if(!r)return;const v=mealItemValue(l,id);if(v>0)out.push({t:l.mealTime||'',v,meal:1,nm:r.name,open:()=>handleRoutineRowTap(null,r.id)});});}catch(e){}
    try{(loadSnackRecords()[k]||[]).forEach(x=>{if(!x||!isMealLabel(x.label))return;const v=mealItemValue(x,id);if(v>0)out.push({t:x.time||x.mealTime||'',v,meal:1,nm:x.label||'간식',open:()=>openSnackRecord(x)});});}catch(e){}
    return out;
  }
  function rowsOf(k,id){
    const man=Math.round((total(id,k)-mealPart(k,id))*100)/100;
    let ent=entries(k,id).map((x,i)=>({...x,i}));
    const sum=Math.round(ent.reduce((t,x)=>t+x.v,0)*100)/100;
    if(Math.abs(sum-man)>0.001){const rest=Math.round((man-sum)*100)/100;if(rest)ent.push({t:'',v:rest,i:-1});}
    const rows=ent.filter(x=>x.v).concat(mealRows(k,id));
    return rows.sort((a,b)=>(a.t||'99:99').localeCompare(b.t||'99:99'));
  }

  /* ---- 누적 기록 수정 창 (시안 ⑤) ---- */
  function cumWin(id){
    const k=K(),d=def(id),u=d.unit||'',tg=Number(d.target)||0;ic(id);
    document.getElementById('lgCumWin')?.remove();
    const o=document.createElement('div');o.id='lgCumWin';o.className='routineActionOverlay';
    const draw=()=>{
      const t=total(id,k),rows=rowsOf(k,id),pct=tg?Math.min(100,t/tg*100):0;
      let dl='';try{const dd=parseDateKeyLocal(k),W='일월화수목금토';dl=(k===getLocalDateKey(new Date())?'오늘 · ':'')+`${dd.getMonth()+1}/${dd.getDate()} ${W[dd.getDay()]}`;}catch(e){}
      const raw=String(d.icon||'').trim(),I=(/⟪[a-z0-9_]+⟫/.exec(raw)||[])[0]||raw||'';
      o.innerHTML=`<div class="routineActionCard lgCwCard"><div class="ipHd lgCwHd"><span class="ipIc">${icH(I)}</span><div class="routineActionTitle">${E(d.name||'')}</div><span class="ipDay">${E(dl)}</span></div>
        <div class="lgCwBig"><b>${E(fmt(t))}</b>${tg?`<span> / ${E(fmt(tg))}${E(u)}</span>`:`<span>${E(u)}</span>`}</div>
        ${tg?`<div class="lgCwBar"><i style="width:${pct}%"></i></div>`:''}
        <div class="lgCwSub">${rows.length?'오늘 기록 · 눌러서 수정':'아직 기록이 없어요'}</div>
        <div class="lgCwList">${rows.map((x,j)=>`<button type="button" class="lgCwRow${x.meal?' meal':''}" data-j="${j}"><span class="tm">${E(x.t||'')}${x.meal?`<em>${E(x.nm)}</em>`:(x.t?'':'<em>직접 기록</em>')}</span><b>${x.meal?'':(x.v>0?'+':'−')}${E(fmt(Math.abs(x.v)))}${E(u)}</b></button>`).join('')}</div>
        <div class="lgCwAct"><button type="button" class="lgCwAdd">+ 추가</button></div>
        <div class="lgCwClose"><button type="button" class="rasTxt rasClose">닫기</button></div></div>`;
      o.querySelector('.rasClose').onclick=()=>o.remove();
      o.querySelector('.lgCwAdd').onclick=()=>entryWin(id,null,draw);
      o.querySelectorAll('.lgCwRow').forEach(b=>b.onclick=()=>{const x=rows[+b.dataset.j];if(x.meal){o.remove();x.open();}else entryWin(id,x,draw);});
    };
    o.addEventListener('click',e=>{if(e.target===o)o.remove();});
    draw();document.body.appendChild(o);window.__lgCwDraw=draw;
  }
  window.lgCumWin=cumWin;
  /* 직접 기록 한 줄 고치기 / 추가: 수치 칸 + 빠른 입력 4개 */
  function entryWin(id,x,redraw){
    const k=K(),d=def(id),u=d.unit||'';
    document.getElementById('lgCwEntry')?.remove();
    const w=document.createElement('div');w.id='lgCwEntry';w.className='routineActionOverlay';
    const q=(()=>{const a=(Array.isArray(d.quickValues)?d.quickValues:[]).map(Number).filter(n=>n>0);let st=[];try{st=lgQuickSteps(Number(d.target)||0,false);}catch(e){st=[1,5,10];}return [...new Set([...a,...st])].sort((a,b)=>a-b).slice(0,4);})();
    w.innerHTML=`<div class="routineActionCard lgCwCard"><div class="routineActionTitle">${E(d.name||'')} ${x?(x.t?E(x.t)+' 기록':'직접 기록'):'추가'}</div>
      <div class="routineInputUnitRow lgCwIn"><input type="number" inputmode="decimal" value="${x?E(x.v):''}"><span>${E(u)}</span></div>
      <div class="rasQuick lgCwQ">${q.map(n=>`<button type="button" data-n="${n}">+${E(fmt(n))}${E(u)}</button>`).join('')}</div>
      <div class="lifeActions lgGpAct"><button type="button" data-x="0">취소</button><button type="button" class="lifeSave" data-x="1">저장</button></div></div>`;
    const inp=w.querySelector('input');
    w.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const c=Number(String(inp.value||'').replace(',','.'))||0;inp.value=String(Math.round((c+Number(b.dataset.n))*100)/100);});
    w.querySelector('[data-x="0"]').onclick=()=>w.remove();
    w.querySelector('[data-x="1"]').onclick=()=>{
      const v=Number(String(inp.value||'').trim().replace(',','.'));if(!Number.isFinite(v))return;
      const old=x?x.v:0,delta=Math.round((v-old)*100)/100;
      if(delta)adjustDailyCareForDate(k,id,delta);
      const ent=entries(k,id);
      if(!x){if(v)ent.push({t:nowHM(),v});}
      else if(x.i>=0){if(v)ent[x.i]={...ent[x.i],v};else ent.splice(x.i,1);}
      else if(v)ent.push({t:'',v}); /* 시간 없던 기록을 고치면 그 값으로 */
      if(x&&x.i<0){/* '직접 기록' 덩어리: 나머지 계산이 다시 맞도록 그대로 둠 */}
      setEntries(k,id,x&&x.i<0?entries(k,id).concat(v?[{t:'',v}]:[]):ent);
      w.remove();refresh();redraw&&redraw();
    };
    w.addEventListener('click',e=>{if(e.target===w)w.remove();});
    document.body.appendChild(w);setTimeout(()=>{try{inp.focus();}catch(e){}},80);
  }
  function hdHTML(id){
    const k=K(),d=def(id);let dl='';try{const dd=parseDateKeyLocal(k),W='일월화수목금토';dl=(k===getLocalDateKey(new Date())?'오늘 · ':'')+`${dd.getMonth()+1}/${dd.getDate()} ${W[dd.getDay()]}`;}catch(e){}
    const raw=String(d.icon||'').trim(),I=(/⟪[a-z0-9_]+⟫/.exec(raw)||[])[0]||raw||'';
    return `<div class="ipHd lgCwHd"><span class="ipIc">${icH(I)}</span><div class="routineActionTitle">${E(d.name||'')}</div><span class="ipDay">${E(dl)}</span></div>`;
  }
  function smallWin(wid,id,body,onSave){
    document.getElementById(wid)?.remove();
    const w=document.createElement('div');w.id=wid;w.className='routineActionOverlay';
    w.innerHTML=`<div class="routineActionCard lgCwCard">${hdHTML(id)}${body}<div class="lifeActions lgGpAct"><button type="button" data-x="0">취소</button><button type="button" class="lifeSave" data-x="1">저장</button></div></div>`;
    w.querySelector('[data-x="0"]').onclick=()=>w.remove();
    w.querySelector('[data-x="1"]').onclick=()=>{if(onSave(w)!==false){w.remove();refresh();}};
    w.addEventListener('click',e=>{if(e.target===w)w.remove();});
    document.body.appendChild(w);return w;
  }
  /* 1215 데일리케어 단계 기록 메모: dcRecordMemo_v1 {날짜: {항목 id: 메모}} (값은 지금처럼 숫자로 따로 저장) */
  const DCM='dcRecordMemo_v1';
  function dcMemoAll(){try{const v=JSON.parse(localStorage.getItem(DCM)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
  function dcMemoGet(k,id){return String((dcMemoAll()[k]||{})[id]||'');}
  function dcMemoSet(k,id,t){const all=dcMemoAll();t=String(t||'').trim();if(t)(all[k]=all[k]||{})[id]=t;else if(all[k]){delete all[k][id];if(!Object.keys(all[k]).length)delete all[k];}localStorage.setItem(DCM,JSON.stringify(all));}
  window.lgDcMemoGet=dcMemoGet;window.lgDcMemoSet=dcMemoSet;
  /* 단계: 일상 루틴 단계 창과 같게 (얼굴 5개 · 취소 / 저장) */
  function moodWin(id){
    const k=K();let cur=Number(dailyCareNumericValue(k,id))||0;
    const L=typeof LG_MOOD_LABEL!=='undefined'?LG_MOOD_LABEL:MOOD_LABELS;
    const w=smallWin('lgDcMood',id,`<div class="lgMoodPick lgDcMoodPick">${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" class="${cur===n?'on':''}"><span>${appIconSvg('mood'+n)}</span><small>${E(L[n])}</small></button>`).join('')}</div>
      <div class="lifeField lgCwMemo"><label>메모 <span class="fieldHint">선택</span></label><textarea class="olMemoSm" rows="1" maxlength="300">${E(dcMemoGet(k,id))}</textarea></div>`,
      w=>{if(!cur)return false;writeDailyCareMetricValue(k,id,cur);dcMemoSet(k,id,w.querySelector('.lgCwMemo textarea').value);});
    w.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{cur=+b.dataset.n;w.querySelectorAll('[data-n]').forEach(x=>x.classList.toggle('on',x===b));});
  }
  /* 시간 기록: 일상 루틴 '시간 직접 입력'과 같게 (분 · 빠른 입력 4개) */
  function minWin(id){
    const k=K(),d=def(id),raw=readDailyCareMetricValue(k,id),cur=raw&&typeof raw==='object'?Number(raw.minutes)||0:(Number(raw)||0);
    let st=[];try{st=lgQuickSteps(Number(d.target)||0,true);}catch(e){st=[5,10,30];}
    const w=smallWin('lgDcMin',id,`<div class="routineInputUnitRow lgCwIn"><input type="number" inputmode="numeric" value="${cur||''}"><span>분</span></div>
      ${cur?`<div class="rasQuick lgCwQ">${[10,30,60].map(n=>`<button type="button" data-n="${n}">+${n}분</button>`).join('')}</div>`:''}`,
      w=>{const v=Number(String(w.querySelector('input').value||'').trim());if(!Number.isFinite(v)||v<0)return false;
        if(!v){const all=getDailyCareValues();if(all[k]){delete all[k][id];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}return;}
        writeDailyCareMetricValue(k,id,{...(raw&&typeof raw==='object'?raw:{}),minutes:Math.round(v)});});
    const inp=w.querySelector('input');
    w.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{inp.value=String(Math.max(0,(Number(inp.value)||0)+Number(b.dataset.n)));});
    setTimeout(()=>{try{inp.focus();}catch(e){}},80);
  }
  /* 수면 = 구간 기록: 다른 구간 기록과 같은 창 (취침 ~ 기상) */
  function sleepWin(){
    const k=K();ic('sleep');let cur=null;
    try{const st=sleepRecOf(k);if(st)cur={start:fmtHM(new Date(st.startAt)),end:fmtHM(new Date(st.endAt))};}catch(e){}
    let goal=0;try{const d=normalizeDailyCareDefinition(dailyCareDef('sleep'));goal=Number(d.durationGoalMinutes)||(Number(d.target)>0?Number(d.target)*60:0);}catch(e){}
    rmRangeOpen(def('sleep').name||'수면',cur,v=>{if(!v)return;
      const $=x=>document.getElementById(x);if(!$('sleepManualRecordDate'))return;
      $('sleepManualRecordDate').value=k;$('sleepManualStartTime').value=v.start;$('sleepManualEndTime').value=v.end;saveManualSleepFromModal();refresh();
    },{sl:'취침',el:'기상',goal,noDel:true});
  }
  try{manualSleep=function(){sleepWin();};}catch(e){}
  async function delCum(id){
    const k=K(),meal=mealPart(k,id);
    setTotal(id,k,(id==='protein'||id==='water')?meal:(meal||null));setEntries(k,id,[]);
    if(meal>0)try{appToast('식사 기록에서 온 값은 남겼어요');}catch(e){}
  }

  /* ---- 기록 지우기 (종류별) ---- */
  async function delRec(id){
    const k=K(),kind=kindOf(id);
    try{if(kind==='num')nmSet(k,id,[]);}catch(e){}
    if(kind==='cum')return delCum(id);
    if(kind==='sleep'){try{sleepRecDel(k);}catch(e){}try{clearSleepSession();}catch(e){}}
    if(kind==='dur'||kind==='min'){try{clearDailyCareDurationSession(id);}catch(e){}}
    const all=getDailyCareValues();if(all[k]){delete all[k][id];if(!Object.keys(all[k]).length)delete all[k];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}
    try{dcMemoSet(k,id,'');}catch(e){}
  }
  function hasRec(id){try{return dcHasRecord(id,card(id));}catch(e){return false;}}
  function recordWin(id){
    const kind=kindOf(id);ic(id);
    if(kind==='num')return openCustomDailyCareNumericPopup(id);
    if(kind==='mood')return moodWin(id);
    if(kind==='min')return minWin(id);
    if(kind==='sleep')return sleepWin();
    if(kind==='dur')return openCustomDailyCareDurationModal(id);
    if(kind==='cum')return cumWin(id);
  }
  /* ---- 1216 숫자 여러 개: numMulti_v1 {항목 id: {날짜: [{v, at}]}} · 하루 값(카드·그래프)은 마지막 값 ---- */
  const NMK='numMulti_v1';
  function nmAll(){try{const v=JSON.parse(localStorage.getItem(NMK)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
  function nmOk(id){const s=String(id);
    if(s.startsWith('rl_')){const r=loadLifeRoutines().find(x=>'rl_'+x.id===s);return !!(r&&r.block==='free');}
    if(s.startsWith('dm_'))return false;
    try{const q=JSON.parse(localStorage.getItem(ONE_OFF_DEFS_KEY)||'[]');const d=Array.isArray(q)&&q.find(x=>x&&x.id===s);if(d){/* 1217 숫자(한 번 재기)만 — 시간 · 시작~끝은 아님 */let qk='';try{qk=typeof qkOf==='function'?qkOf(s):'';}catch(e){}return d.type==='numeric'&&!['time','range','count','add'].includes(qk);}}catch(e){}
    try{return !!(dailyCareDef(s)||{}).multi;}catch(e){return false;}}
  function nmList(k,id){const cur=dailyCareNumericValue(k,id);const l=((nmAll()[id]||{})[k]);
    if(Array.isArray(l)&&l.length){const c=l.map(x=>({...x}));if(cur!=null&&cur!==''&&Number(c[c.length-1].v)!==Number(cur))c[c.length-1].v=Number(cur);return c;}
    return cur==null||cur===''?[]:[{v:Number(cur),at:null}];}
  function nmSet(k,id,l){const a=nmAll();a[id]=a[id]&&typeof a[id]==='object'?a[id]:{};
    if(l.length&&(l.length>1||l.some(x=>x.at)))a[id][k]=l;else delete a[id][k];if(!Object.keys(a[id]).length)delete a[id];
    localStorage.setItem(NMK,JSON.stringify(a));
    if(l.length)writeDailyCareMetricValue(k,id,Number(l[l.length-1].v));
    else{const all=getDailyCareValues();if(all[k]){delete all[k][id];if(!Object.keys(all[k]).length)delete all[k];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}}
    try{ltSync([k]);}catch(e){}}
  window.lgNumMulti={ok:nmOk,list:nmList,set:nmSet};
  function numSheet(id){
    const k=K(),l=nmList(k,id);if(!l.length)return false;
    let nm='',u='';try{const d0=dailyCareDef(id)||{};nm=String(d0.name||'').replace(/⟪[a-z0-9_]+⟫\s*/g,'').trim();u=d0.unit||'';}catch(e){}
    if(String(id).startsWith('rl_')){try{const r=loadLifeRoutines().find(x=>'rl_'+x.id===id);if(r){nm=r.name;u=r.ltUnit||u;}}catch(e){}}
    ic(id);
    window.lgReSheet(nm,l.map((e,i)=>({txt:(e.at?fmtHM(new Date(e.at))+' · ':'')+fmt(e.v)+u,edit:()=>numWin(id,i)})),
      ()=>{nmSet(k,id,[]);refresh();},[{label:'추가',run:()=>numWin(id,null)}],idx=>{nmSet(k,id,l.filter((x,i)=>!idx.includes(i)));refresh();});
    return true;
  }
  window.lgNumSheet=numSheet;
  function numWin(id,i){
    const k=K(),l=nmList(k,id);window.__lgNumEdit={id,k,i};
    if(window.lgReBypass)window.lgReBypass(()=>openCustomDailyCareNumericPopup(id));else openCustomDailyCareNumericPopup(id);
    setTimeout(()=>{const inp=document.getElementById('dailyCareNumericPopupInput');if(inp)inp.value=i==null?'':String(l[i]?.v??'');
      const h=document.getElementById('dailyCareNumericPopupHint');if(h&&i==null)h.textContent=`오늘 ${l.length}번째 기록이에요`;},0);
  }
  {const sv=saveCustomDailyCareNumericPopup;
   saveCustomDailyCareNumericPopup=function(){
     const id=dailyCareNumericPopupId,e=window.__lgNumEdit;
     const raw=String(document.getElementById('dailyCareNumericPopupInput')?.value??'').trim(),v=Number(raw.replace(',','.'));
     if(!e||e.id!==id){window.__lgNumEdit=null;
       /* 처음 기록도 시각을 남겨 둠 (여러 개를 쓰는 항목만) */
       let first=false;try{first=nmOk(id)&&!dailyCareNumericAddMode&&raw&&Number.isFinite(v)&&!nmList(activeDateKey,id).length;}catch(x){}
       const k=activeDateKey,r=sv.apply(this,arguments);if(first)try{nmSet(k,id,[{v,at:new Date().toISOString()}]);}catch(x){}return r;}
     if(!raw||!Number.isFinite(v))return;
     const l=nmList(e.k,e.id);if(e.i==null)l.push({v:Math.max(0,v),at:new Date().toISOString()});else if(l[e.i])l[e.i].v=Math.max(0,v);
     window.__lgNumEdit=null;nmSet(e.k,e.id,l);closeCustomDailyCareNumericPopup();refresh();
   };
   const cl=closeCustomDailyCareNumericPopup;closeCustomDailyCareNumericPopup=function(){window.__lgNumEdit=null;return cl.apply(this,arguments);};}
  function tap(id){
    const kind=kindOf(id);
    if(kind==='check'||kind==='memo'||kind==='other')return false;
    /* 1215 시간(얼마나): 일상 루틴처럼 [타이머 시작 / 시간 직접 입력], 타이머가 돌고 있으면 누르면 끝냄 */
    if(kind==='min'){const ss=getDailyCareDurationSession(id);if(ss&&ss.startAt){endCustomDailyCareDuration(id);refresh();return true;}}
    if(!hasRec(id)){
      if(kind==='min'){const d0=def(id);ic(id);showRoutineActionSheet(d0.name||'',[{label:'타이머 시작',kind:'primary',run:()=>{startCustomDailyCareDuration(id);try{appToast(`${d0.name} 타이머를 시작했어요`);}catch(e){}}},{label:'시간 직접 입력',run:()=>minWin(id)}]);return true;}
      recordWin(id);return true;}
    /* 1216 규칙: 숫자(한 번 재기) 여러 개 — 프리타임 · 퀵로그 · '하루 여러 번 재기'를 켠 데일리케어 */
    if(kind==='num'&&nmOk(id))return numSheet(id);
    const d=def(id);let txt=valTxt(id);
    if(kind==='cum'){const t=total(id,K()),tg=Number(d.target)||0;txt=`${fmt(t)}${tg?' / '+fmt(tg):''}${d.unit||''}`;}
    if(kind==='num'){const v=dailyCareNumericValue(K(),id);if(v!=null)txt=fmt(v)+(d.unit||'');}
    if(kind==='mood'){const v=Number(dailyCareNumericValue(K(),id));const L=typeof LG_MOOD_LABEL!=='undefined'?LG_MOOD_LABEL:MOOD_LABELS;if(v)txt=L[v]||txt;const mm=dcMemoGet(K(),id);if(mm)txt+=' | '+mm;}
    if(kind==='sleep'){try{const st=sleepRecOf(K());if(st)txt=`${fmtHM(new Date(st.startAt))}~${fmtHM(new Date(st.endAt))} · ${lgDurText(Number(st.minutes)||0)}`;}catch(e){}}
    if(kind==='min'||kind==='dur'){const r=readDailyCareMetricValue(K(),id);if(r&&typeof r==='object'){const m=Number(r.minutes)||0;txt=(r.start&&r.end&&kind==='dur'?`${r.start}~${r.end} · `:'')+(m?((typeof lgDurText==='function')?lgDurText(m):formatDurationMin(m)):'');}}
    ic(id);
    if(kind==='min'&&txt&&K()===getLocalDateKey(new Date()))txt='오늘 '+txt;
    const ex=kind==='min'?[{label:'타이머 이어서',run:()=>{startCustomDailyCareDuration(id);try{appToast(`${d.name} 타이머를 시작했어요`);}catch(e){}}}]:[];
    window.lgReSheet(d.name||'',[{txt:txt||'기록',edit:()=>recordWin(id)}],async()=>{await delRec(id);refresh();},ex);
    return true;
  }
  window.lgDcTap=tap;
  document.addEventListener('click',e=>{
    const c=e.target.closest&&e.target.closest('#viewToday .dailyCareItemCard[data-daily-care-id]');if(!c)return;
    const b=e.target.closest('button');
    if(b&&!b.closest('.dcNumAct'))return; /* 빠른 버튼 · 시작 · ··· 는 그대로 */
    if(c.classList.contains('dcDragging'))return;
    if(tap(c.dataset.dailyCareId)){e.stopPropagation();e.preventDefault();}
  },true);

  /* ---- ··· 창: 프리타임과 같게 ---- */
  function tidy(){
    const sheet=document.getElementById('routineActionSheet'),cd=sheet&&sheet.querySelector('.routineActionCard'),box=document.getElementById('routineActionButtons');if(!cd||!box)return;
    box.innerHTML='';box.className='routineActionButtons rasU rasOne rasV2';cd.classList.add('rasUCard');
    return box;
  }
  dcMoreMenu=function(id){
    const d=def(id);ic(id);
    showRoutineActionSheet(d.name||'',[{label:'닫기',run:()=>{}}]);
    const box=tidy();if(!box)return;
    const m=document.createElement('button');m.type='button';m.className='rasSum rasSumBtn';m.textContent='항목 편집';
    m.onclick=()=>{closeRoutineActionSheet();try{openDailyCareItemEditor(id);}catch(e){openDailyCareSettings();}};box.appendChild(m);
    const r3=document.createElement('div');r3.className='rasL3';
    const h=document.createElement('button');h.type='button';h.className='rasTxt';h.textContent='숨기기';
    h.onclick=()=>{closeRoutineActionSheet();try{const D=loadDailyCareDefinitions();const i=D.findIndex(x=>x.id===id);if(i>=0)D[i]={...D[i],enabled:false};else D.push({...(dailyCareDef(id)||{id}),enabled:false});saveDailyCareDefinitions(D);refresh();appToast(`${d.name}을(를) 숨겼어요 · 설정 › 데일리케어 관리에서 다시 보이기`);}catch(e){}};
    const x=document.createElement('button');x.type='button';x.className='rasTxt rasRed';x.textContent='항목 삭제';
    x.onclick=()=>{closeRoutineActionSheet();deleteDailyCareItem(id);};
    r3.append(h,x);box.appendChild(r3);
    const r4=document.createElement('div');r4.className='rasL4';const c=document.createElement('button');c.type='button';c.className='rasTxt rasClose';c.textContent='닫기';c.onclick=()=>closeRoutineActionSheet();r4.appendChild(c);box.appendChild(r4);
  };
})();

/* ===== 1204-29 데일리케어 항목 편집 창 글자: 프리타임 편집 창과 같게 ('기록 방식' → '구분', '목표' → '목표 선택', '빠른 버튼' → '빠른 입력') ===== */
(function(){
  function fix(){
    const m=document.getElementById('dailyCareItemModal');if(!m||m.classList.contains('hide'))return;
    m.querySelectorAll('.rmSec,.rmLab,.ufLabel,label,.lifeFieldLabel').forEach(x=>{
      const n=[...x.childNodes].find(c=>c.nodeType===3&&c.nodeValue.trim());if(!n)return;const t=n.nodeValue.trim();
      if(t==='기록 방식')n.nodeValue='구분';
      else if(t==='세부 방식')n.nodeValue='세부';
      else if(t==='빠른 버튼')n.nodeValue='빠른 입력 ';
      else if(t==='하루 목표')n.nodeValue='목표';
    });
  }
  ['openDailyCareItemEditor','updateDailyCareEditorFields'].forEach(fn=>{try{lgWrapAny(fn,f=>function(){const r=f.apply(this,arguments);setTimeout(fix,0);setTimeout(fix,60);return r;});}catch(e){}});
})();


/* ===== 1204-33 데일리케어 상자 모양 통일
   1) 아이콘 원  2) 이름  3) 기록 없음 / 기록값(체크 '했어요' · 메모 '남김' · 그 밖 '값 단위')  4) 목표가 있으면 '목표 …' · 단계는 작은 얼굴 ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  const icH=I=>{const m=/^⟪([a-z0-9_]+)⟫$/.exec(I);try{if(m&&APP_ICON_MAP[m[1]])return `<span class="appIco" role="img">${appIconSvg(m[1])}</span>`;}catch(e){}return E(I);};
  const dur=m=>{try{return lgDurText(m);}catch(e){return formatDurationMin(m);}};
  function info(id,c){
    const k=activeDateKey,d=normalizeDailyCareDefinition(dcDefOf(id)||dailyCareDef(id)||{id}),u=d.unit||'';
    let has=false;try{has=dcHasRecord(id,c);}catch(e){}
    let val='',goal='';const tg=Number(d.target)||0;
    if(id==='sleep'||d.type==='duration'){
      let m=0;if(id==='sleep'){try{m=Number((sleepRecOf(k)||{}).minutes)||0;}catch(e){}}else{const r=readDailyCareMetricValue(k,id);m=r&&typeof r==='object'?Number(r.minutes)||0:Number(r)||0;}
      if(m)val=dur(m);const gm=Number(d.durationGoalMinutes)||(id==='sleep'&&tg?tg*60:0);goal=gm?'목표 '+dur(gm):(c.querySelector('.dcGoal')?.textContent||'');
      if(!m)has=false;
    }else if(d.special==='check'){val='했어요';}
    else if(d.special==='memo'){val='남김';}
    else if(typeof lgIsMood==='function'&&lgIsMood(d)){const v=Number(dailyCareNumericValue(k,id))||0;has=!!v;const L=typeof LG_MOOD_LABEL!=='undefined'?LG_MOOD_LABEL:MOOD_LABELS;val=L[v]||'';goal=v?`<span class="lgMoodMini">${appIconSvg('mood'+v)}</span>`:'';return {has,val,goal,raw:true};}
    else if(d.type==='numeric'){const v=dailyCareNumericValue(k,id);has=v!==null&&v!==undefined&&v!=='';val=has?fmt(v)+u:'';if(tg)goal=`목표 ${fmt(tg)}${u}`;}
    else{let t=0;try{t=lgDcTotal(id,k);}catch(e){}has=t>0;val=fmt(t)+u;if(tg)goal=`목표 ${fmt(tg)}${u}`;}
    return {has,val,goal:goal?E(goal):''};
  }
  function norm(){
    document.querySelectorAll('#viewToday .dailyCareItemCard[data-daily-care-id]').forEach(c=>{
      try{
        const id=c.dataset.dailyCareId,d=dcDefOf(id)||dailyCareDef(id)||{};
        const nm=c.querySelector('.dailyCareName');if(!nm)return;
        if(!nm.querySelector('.dcIco')){const raw=String(d.icon||'').trim(),I=(/⟪[a-z0-9_]+⟫/.exec(raw)||[])[0]||raw||'';nm.querySelectorAll('.appIco').forEach(x=>x.remove());const t=nm.textContent.replace(/^\s*⟪[a-z0-9_]+⟫\s*/,'').replace(/^\s*(\p{Extended_Pictographic}\uFE0F?)\s*/u,'').trim();nm.innerHTML=`<span class="dcIco">${icH(I)}</span><span class="dcTxt">${E(t)}</span>`;}
        const x=info(id,c);
        let meta=c.querySelector('.dailyCareMeta');if(!meta){meta=document.createElement('div');nm.after(meta);}
        const html=`<span class="dcVal${x.has?'':' dcNone'}">${x.has?E(x.val):'기록 없음'}</span>${x.goal?`<span class="dcGoal${x.raw?' dcFace':''}">${x.raw?x.goal:x.goal}</span>`:''}`;
        if(meta.dataset.lg!==html){meta.className='dailyCareMeta dcTwo lgDcMeta';meta.innerHTML=html;meta.dataset.lg=html;}
        c.querySelector('.lgMoodNow')?.remove();
      }catch(e){}
    });
  }
  window.lgDcNorm=norm;
  ['renderCustomDailyCare','update','render','renderDailyCareDashboard'].forEach(fn=>{try{const f=window[fn];if(typeof f!=='function')return;window[fn]=function(){const r=f.apply(this,arguments);try{norm();}catch(e){}return r;};}catch(e){}});
  try{norm();}catch(e){}
})();


/* ===== 1206-4 데일리케어 항목 추가 · 편집 창을 퀵로그 편집 창과 같게
   제목 '데일리케어', 반복 · 몇 주마다 · 기준일 없앰(매일), 버튼 [삭제 복제 취소 저장], 색 칸 모양,
   시간 기록 = '목표 시간 분 · 선택' 한 칸, 구간 기록 = 목표 시간 / 시작 이름 · 시작 시각 / 종료 이름 · 종료 시각 ===== */
(function(){
  const $=id=>document.getElementById(id);
  const M=()=>$('dailyCareItemModal');
  function mode(){const on=document.querySelector('#rmBoxDc .rmM.on'),sub=document.querySelector('#rmBoxDc .rmS.on');const mm=on&&/rmPick\('(\w+)'\)/.exec(on.getAttribute('onclick')||''),ss=sub&&/rmSub\('(\w+)'\)/.exec(sub.getAttribute('onclick')||'');const k=mm?mm[1]:'';if(k==='time')return (ss&&ss[1]==='range')?'range':'min';return k||($('dailyCareEditType')?.value||'');}
  function fix(){
    const m=M();if(!m||m.classList.contains('hide'))return;
    const t=$('dailyCareItemEditorTitle');if(t&&/DAILY CARE/.test(t.textContent))t.textContent=t.textContent.replace(/DAILY CARE/g,'데일리케어');
    /* 시간 기록: 한 칸 */
    const grid=m.querySelector('.dailyCareDurationEditorGrid');
    if(grid&&!$('dcTimeRow')){const r=document.createElement('div');r.id='dcTimeRow';r.className='qlNumRow dailyCareFormWide';
      r.innerHTML='<div class="edF"><label>목표 시간 <span class="fieldHint">분 · 선택</span></label><input id="dcTTarget" type="number" min="1" step="1" inputmode="numeric" placeholder="예: 20"></div>';
      grid.parentElement.before(r);
      $('dcTTarget').addEventListener('input',()=>{const v=Math.max(0,Math.round(Number($('dcTTarget').value)||0));const h=$('dailyCareDurationGoalHours'),mi=$('dailyCareDurationGoalMinutes');if(h)h.value=v?String(Math.floor(v/60)||''):'';if(mi)mi.value=v?String(v%60):'';});}
    const md=mode();m.dataset.lgMode=md;
    const tr=$('dcTimeRow');if(tr){tr.hidden=md!=='min';if(md==='min'&&document.activeElement!==$('dcTTarget')){const h=Number($('dailyCareDurationGoalHours')?.value)||0,mi=Number($('dailyCareDurationGoalMinutes')?.value)||0;$('dcTTarget').value=(h*60+mi)||'';}}
    /* 구간 기록: 칸 이름 */
    if(grid)grid.querySelectorAll(':scope>label').forEach(l=>{const n=[...l.childNodes].find(c=>c.nodeType===3&&c.nodeValue.trim());if(!n)return;const v=n.nodeValue.trim();
      const map={'목표 시작 시각':'시작 시각','목표 종료 시각':'종료 시각','목표 시간 (이상)':'목표 시간'};if(map[v])n.nodeValue=map[v]+' ';});
    /* 복제 버튼 */
    const act=m.querySelector('.lifeActions'),del=$('dailyCareDeleteBtn');
    if(act&&del&&!$('dcDupBtn')){const b=document.createElement('button');b.id='dcDupBtn';b.type='button';b.className='lifeDelete';b.textContent='복제';b.onclick=dup;del.after(b);}
    const id=$('dailyCareEditId')?.value||'';$('dcDupBtn')?.classList.toggle('hide',!id||del?.classList.contains('hide')||del?.hidden);
  }
  function dup(){
    const n=$('dailyCareEditName');if(!n)return;
    $('dailyCareEditId').value='';n.value=(n.value||'').trim()+' 복사';
    const t=$('dailyCareItemEditorTitle');if(t)t.textContent='데일리케어 추가';
    $('dailyCareDeleteBtn')?.classList.add('hide');$('dcDupBtn')?.classList.add('hide');
    try{appToast('복사본이에요. 저장하면 새 항목으로 추가돼요');}catch(e){}
    n.focus();
  }
  ['openDailyCareItemEditor','updateDailyCareEditorFields'].forEach(fn=>{try{lgWrapAny(fn,f=>function(){const r=f.apply(this,arguments);setTimeout(fix,0);setTimeout(fix,80);return r;});}catch(e){}});
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#dailyCareItemModal .rmBox'))[30,120].forEach(t=>setTimeout(fix,t));},true);
  /* 저장: 반복은 매일 */
  try{lgWrapAny('saveDailyCareItemEditor',f=>function(){try{const k=$('dailyCareScheduleKind');if(k&&k.value!=='daily'){k.value='daily';k.dispatchEvent(new Event('change',{bubbles:true}));}}catch(e){}return f.apply(this,arguments);});}catch(e){}
})();

/* ===== 1215 데일리케어 시간(얼마나) '타이머 이어서': 끝낼 때 그날 이미 있던 분에 더함 ===== */
(function(){
  if(typeof endCustomDailyCareDuration!=='function')return;
  const endO=endCustomDailyCareDuration;
  const isMin=id=>{try{const d=normalizeDailyCareDefinition(dailyCareDef(id));return d.type==='duration'&&d.durationTrackMinutes&&!d.durationTrackStart&&!d.durationTrackEnd;}catch(e){return false;}};
  endCustomDailyCareDuration=function(id){
    const ss=getDailyCareDurationSession(id);
    if(!ss||!ss.startAt||!isMin(id))return endO.apply(this,arguments);
    const k=ss.recordDateKey||activeDateKey,prev=readDailyCareMetricValue(k,id);
    const pm=prev&&typeof prev==='object'?Number(prev.minutes)||0:(Number(prev)||0);
    const r=endO.apply(this,arguments);
    if(pm>0){const now=readDailyCareMetricValue(k,id);if(now&&typeof now==='object'){writeDailyCareMetricValue(k,id,{...now,minutes:(Number(now.minutes)||0)+pm});try{renderCustomDailyCare();renderDailyCareDashboard();}catch(e){}}}
    return r;
  };
})();
