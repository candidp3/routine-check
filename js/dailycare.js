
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
