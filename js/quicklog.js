
/* ===== 퀵로그 영역 (2026-12-03~)
   1203-11 간식을 따로 두지 않고 다른 퀵로그 항목처럼 (같은 저장 · 같은 기록 창 · 항목 삭제 가능)
   - 처음 한 번: 간식 버튼을 일반 퀵로그 항목(메모 · 식사 기록으로 관리)으로 바꿈. 지금까지 간식 기록은 그대로 (이름표만 붙임)
   - 간식 기록 틀: 태그 기록 (언제 · 어디서 · 누구랑 없이)
   - '식사 기록으로 관리'인 퀵로그 메모 항목: 달력 요약 MEALS 에 보이고, 데일리케어 식사 기록 칸(단백질 · 물 …)도 적을 수 있음 ===== */
(function(){
  const MIG='lg_snack_def_v1',SID='oneoff_snack';
  function migrate(){
    try{
      if(localStorage.getItem(MIG))return;
      const b=snackBtn(),defs=loadOneOffDefinitions();
      if(!defs.some(d=>d.id===SID)){defs.unshift(normalizeOneOffDefinition({id:SID,icon:b.icon||'⟪cookie⟫',name:b.name||'간식',type:'meal',asMeal:true}));saveOneOffDefinitions(defs);}
      const all=loadSnackRecords();let ch=false;
      Object.keys(all).forEach(k=>(Array.isArray(all[k])?all[k]:[]).forEach(x=>{if(x&&!String(x.label||'').trim()){x.label=b.name||'간식';ch=true;}}));
      if(ch)saveSnackRecords(all);
      try{if(!tplGet('ol:'+SID)||!tplGet('ol:'+SID).m)tplSet('ol:'+SID,mtFields({k:'tag'}));}catch(e){}
      localStorage.setItem(SNACK_HIDE_KEY,'1');localStorage.setItem(MIG,'1');
    }catch(e){console.warn(e);}
  }
  migrate();
  /* 예전 간식 버튼은 다시 나오지 않게 */
  try{snackHidden=function(){return true;};}catch(e){}
  try{setTimeout(()=>{try{renderOneOffQuick();}catch(e){}},0);}catch(e){}

  /* --- 식사 기록으로 관리하는 퀵로그 메모 항목: 데일리케어 식사 칸 --- */
  const defOf=label=>loadOneOffDefinitions().map(normalizeOneOffDefinition).find(d=>d.name===String(label||'').trim()&&d.type==='meal');
  const isMealLabel=label=>{const d=defOf(label);return !!(d&&d.asMeal!==false);};
  function sums(){
    const out={},all=loadSnackRecords();
    Object.keys(all).forEach(k=>(Array.isArray(all[k])?all[k]:[]).forEach(x=>{if(!x||!isMealLabel(x.label))return;
      mealLogIds(x).forEach(id=>{const v=mealItemValue(x,id);if(v){(out[k]=out[k]||{})[id]=(out[k][id]||0)+v;}});}));
    return out;
  }
  function applyDelta(before,after){
    const keys=new Set([...Object.keys(before),...Object.keys(after)]);
    keys.forEach(k=>{const ids=new Set([...Object.keys(before[k]||{}),...Object.keys(after[k]||{})]);
      ids.forEach(id=>{const d=Math.round((((after[k]||{})[id]||0)-((before[k]||{})[id]||0))*100)/100;if(d)adjustDailyCareForDate(k,id,d);});});
    try{update();}catch(e){}try{renderCustomDailyCare();}catch(e){}try{renderDailyCareDashboard();}catch(e){}try{renderLifeGuide();}catch(e){} /* 1204: 단백질 · 물 상자(update)도 바로 다시 그림 */
  }
  /* 기록 창: 칸 넣기 */
  try{lgWrap('openRoutineInputSheet',9000600,o=>function(ctx){
    const r=o.apply(this,arguments);
    try{
      if(ctx&&ctx.mode==='snack'&&isMealLabel(ctx.label)){
        const wrap=document.getElementById('routineInputWrap');if(!wrap||wrap.querySelector('.mealNumRow'))return r;
        const k=ctx.dateKey||lifeLogKey(),cur=(ctx.index!=null)?((loadSnackRecords()[k]||[])[ctx.index]||null):null;
        const row=mealLinkedIds().map(id=>{const d=dailyCareDef(id)||{},v=cur?mealItemValue(cur,id):0;
          return `<label class="mealExtraField mealNumField"><span>${escapeLife(d.name||id)}${d.unit?` (${escapeLife(d.unit)})`:''}</span><input id="mealLink_${escapeLife(id)}" data-id="${escapeLife(id)}" class="routineInputField mealLinkInput" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${v?escapeLife(String(v)):''}"></label>`;}).join('');
        if(row)wrap.insertAdjacentHTML('beforeend',`<div class="mealNumRow">${row}</div>`);
      }
    }catch(e){console.warn(e);}
    return r;
  });}catch(e){}
  /* 저장: 값 붙이고 데일리케어에 차이만큼 */
  try{lgWrap('saveRoutineInputSheet',9000600,o=>function(){
    const ctx=routineInputContext;
    if(!ctx||ctx.mode!=='snack')return o.apply(this,arguments);
    const vals={};document.querySelectorAll('#routineInputWrap input[id^="mealLink_"]').forEach(x=>{const n=Number(x.value);if(n>0)vals[x.dataset.id||x.id.slice(9)]=n;});
    const k=ctx.dateKey||lifeLogKey(),before=sums(),n0=(loadSnackRecords()[k]||[]).length,idx=ctx.index;
    const r=o.apply(this,arguments);
    try{
      const all=loadSnackRecords(),rows=all[k]||[];
      const i=(idx!=null)?idx:(rows.length>n0?rows.length-1:-1);
      if(i>=0&&rows[i]&&isMealLabel(rows[i].label)){
        const x=rows[i];delete x.proteinG;delete x.extras;
        Object.keys(vals).forEach(id=>{if(id==='protein')x.proteinG=vals[id];else (x.extras=x.extras||{})[id]=vals[id];});
        saveSnackRecords(all);applyDelta(before,sums());
      }
    }catch(e){console.warn(e);}
    return r;
  });}catch(e){}
  /* 지우기 · 다른 날로 옮기기: 데일리케어에서도 */
  ['deleteSnackRecordFromSheet','lgMoveSnack'].forEach(fn=>{
    const o=window[fn];if(typeof o!=='function')return;
    window[fn]=async function(){const before=sums();const r=await o.apply(this,arguments);try{applyDelta(before,sums());}catch(e){}return r;};
  });
  /* 데일리케어 상세(식사 기록 합계)에 간식 등도 포함 */
  const mt=mealTotalFor;
  mealTotalFor=function(dateKey,id){
    let t=mt.apply(this,arguments)||0;
    try{(loadSnackRecords()[dateKey]||[]).forEach(x=>{if(x&&isMealLabel(x.label))t+=mealItemValue(x,id);});}catch(e){}
    return Math.round(t*100)/100;
  };
})();
