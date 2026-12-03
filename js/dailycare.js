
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
    ['renderCustomDailyCare','renderDailyCareDashboard','render','renderLifeGuide'].forEach(n=>{try{if(typeof window[n]==='function')window[n]();}catch(e){}});
  };});}catch(e){}
  const mm=dcMoreMenu;
  dcMoreMenu=function(id){
    if(!isCum(id))return mm.apply(this,arguments);
    const o=showRoutineActionSheet;
    showRoutineActionSheet=function(title,acts){showRoutineActionSheet=o;try{acts.unshift({label:'직접 기록',kind:'primary',run:()=>lgDcAddOpen(id)});}catch(e){}return o.apply(this,arguments);};
    try{return mm.apply(this,arguments);}finally{showRoutineActionSheet=o;}
  };
})();
