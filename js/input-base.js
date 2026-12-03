/* ===== 입력창 영역 (루틴 편집 창 · 기록 창 · 다시 눌렀을 때 · 메모 틀) — 기본 (2026-12-02 모음) · a.js 보다 먼저 불러옴
   각 함수 = lgBase(기본) + lgWrap(감싸기, 번호 = 불러오는 순서*100000 + 예전 줄, 번호 순서로 감쌈).
   여기로 옮긴 감싸기는 예전 그 자리의 lgOn 이 실행될 때 켜짐(불러오는 순서 그대로). 그 자리 지역 변수를 쓰는 감싸기는 a.js · input.js 에 lgWrap 으로 남아 있음.
   새로 고칠 땐: 여기 해당 감싸기를 고치거나, 큰 번호(예: 9000000)로 lgWrap 추가. 한눈에 보기: LG_WRAPS['함수이름'].list ===== */

/* ----- openRoutineModal: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('openRoutineModal',function(id,block){
  lifeFillBlockSelect(id?(loadLifeRoutines().find(x=>x.id===id)||{}).block:block);
  const list=loadLifeRoutines();const r=id?list.find(x=>x.id===id):null;
  document.getElementById('routineModalTitle').textContent=r?'루틴 수정':'루틴 추가';
  document.getElementById('rId').value=r?.id||'';document.getElementById('rName').value=r?.name||'';document.getElementById('rIcon').value=r?.icon||'';
  const editableType=r?.type==='number'?'check':(r?.type||(block==='free'?'free':'check'));
  document.getElementById('rType').value=editableType;document.getElementById('rBlock').value=r?.block||block||'morning';
  const sch=normalizeSchedule(r||{recurrence:block==='free'?'free':'daily'},{allowFree:true});
  document.getElementById('rRecurrence').value=sch.kind;document.getElementById('rScheduleEvery').value=sch.every||1;document.getElementById('rScheduleAnchor').value=sch.anchorDate||lifeLogKey();
  document.getElementById('rTarget').value=r?.type==='time'?(r?.target??''):'';document.getElementById('rCountTarget').value=r?.type==='count'?(r?.target??''):'';document.getElementById('rCountUnit').value=r?.type==='count'?(r?.unit||''):'';document.getElementById('rDefaultNote').value=r?.type==='free'?(r?.defaultNote||''):'';document.getElementById('rIsMeal').checked=!!r?.isMeal;document.getElementById('rCalendarLabel').value=r?.calendarLabel||'';document.getElementById('rOrder').value=r?.order??'';document.getElementById('rEnabled').checked=r?.enabled??true;
  document.querySelectorAll('input[name="rDay"]').forEach(x=>x.checked=sch.days.includes(Number(x.value)));
  document.getElementById('routineDeleteBtn').classList.toggle('hide',!r);toggleRoutineDays();toggleRoutineTypeFields();document.getElementById('routineModal').classList.remove('hide');
});
/* 607091. 예전 js/a.js:7091 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',607091,function(open){return function(id,block){
    const r=open.apply(this,arguments);
    const cb=document.getElementById('rShowGraph');
    if(cb){const rt=id?loadLifeRoutines().find(x=>x.id===id):null;cb.checked=rt?.showGraph===true;}
    return r;
  };},true);
/* 607147. 예전 js/a.js:7147 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',607147,function(open){return function(id,block){
    const r=open.apply(this,arguments);
    try{
      const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
      const free=rt?rt.block==='free':block==='free';
      document.getElementById('routineModalTitle').textContent=(free?'프리타임 항목 ':'일상 루틴 ')+(rt?'편집':'추가');
    }catch(e){}
    return r;
  };},true);
/* 608476. 예전 js/a.js:8476 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',608476,function(RW_ORIG_OPEN){return function(id,block){if(!id&&!window.__lgDirect){rwOpen(block);return;}return RW_ORIG_OPEN.apply(this,arguments);};},true);
/* 610022. 예전 js/a.js:10022 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',610022,function(open){return function(id,block){
    const r=open.apply(this,arguments);
    try{
      const rt=id?loadLifeRoutines().find(x=>x.id===id):null,inp=document.getElementById('rPauseUntil'),wrap=document.getElementById('rPauseWrap');
      const today=getLocalDateKey(new Date());
      if(inp){inp.value=rt&&rt.pauseUntil&&rt.pauseUntil>=today?rt.pauseUntil:'';inp.min=today;}
      const clr=wrap&&wrap.querySelector('.rPauseClr');if(clr&&inp)clr.hidden=!inp.value;
      if(wrap)wrap.classList.toggle('hide',(rt?rt.block:block)==='free');
    }catch(e){}
    return r;
  };},true);
/* 611623. 예전 js/a.js:11623 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',611623,function(op){return function(id){
    const r=op.apply(this,arguments);
    try{const rt=id&&loadLifeRoutines().find(x=>x.id===id);if(rt&&ltOf(rt)){document.getElementById('rType').value=rt.lt;const u=document.getElementById('rLtUnit');if(u)u.value=rt.ltUnit||'';toggleRoutineTypeFields();}}catch(e){}
    return r;
  };},true);
/* 611890. 예전 js/a.js:11890 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',611890,function(om){return function(id){
    const r=om.apply(this,arguments);
    try{
      if(!document.getElementById('routineModal')?.classList.contains('hide')||id){
        const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
        if(rt&&rt.range){const s=document.getElementById('rType');if(s&&!s.querySelector('option[value="range"]')){const o=document.createElement('option');o.value='range';o.textContent='시작~끝';s.appendChild(o);}s.value='range';}
        setTimeout(()=>rmSelect('rType','rt','rmBoxRt'),0);
      }
    }catch(e){}
    return r;
  };},true);
/* 612915. 예전 js/a.js:12915 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineModal',612915,function(om){return function(id){
    const r=om.apply(this,arguments);
    try{const del=document.getElementById('routineDeleteBtn');let d=document.getElementById('routineDupBtn');
      if(del&&!d){d=document.createElement('button');d.type='button';d.id='routineDupBtn';d.className='lifeDelete';d.textContent='복제';d.onclick=()=>duplicateRoutineFromModal();del.after(d);}
      if(d)d.classList.toggle('hide',!id);}catch(e){}
    return r;
  };},true);

/* ----- saveRoutineFromModal: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('saveRoutineFromModal',function(){
  const name=document.getElementById('rName').value.trim();if(!name){appAlert('루틴 이름을 입력해 주세요.');return;}
  const id=document.getElementById('rId').value||`life_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
  const kind=document.getElementById('rRecurrence').value;const days=[...document.querySelectorAll('input[name="rDay"]:checked')].map(x=>Number(x.value));
  if((kind==='weekdays'||kind==='intervalWeeks')&&!days.length){appAlert('표시할 요일을 하나 이상 선택해 주세요.');return;}
  const num=id=>{const v=document.getElementById(id).value.trim();return v===''?null:Number(v)};
  const every=Math.max(1,Math.floor(Number(document.getElementById('rScheduleEvery').value)||1));
  const anchorDate=document.getElementById('rScheduleAnchor').value||lifeLogKey();
  const type=document.getElementById('rType').value,block=document.getElementById('rBlock').value;
  const finalKind=block==='free'?'free':kind;
  const schedule={kind:finalKind,days:finalKind==='weekdays'||finalKind==='intervalWeeks'?days:[],every,anchorDate:['intervalWeeks','intervalMonths'].includes(finalKind)?anchorDate:''};
  let recurrence=finalKind==='free'?'free':finalKind==='daily'?'daily':'days';
  let legacyDays=schedule.days;
  if(finalKind==='weekdays'){
    const legacyKey=[...days].sort((a,b)=>a-b).join(',');
    if(legacyKey==='1,2,3,4,5'){recurrence='weekday';legacyDays=[];}
    else if(legacyKey==='0,6'){recurrence='weekend';legacyDays=[];}
  }
  const target=type==='time'?num('rTarget'):type==='count'?num('rCountTarget'):null,unit=type==='time'?'분':type==='count'?(document.getElementById('rCountUnit').value.trim()||'개'):'';
  const list=loadLifeRoutines();const idx=list.findIndex(x=>x.id===id);const oldName=idx>=0?(list[idx].name||''):'';
  const previous=idx>=0?list[idx]:null;
  const r={id,name,icon:document.getElementById('rIcon').value.trim(),type,block,recurrence,days:legacyDays,schedule,target,unit,defaultNote:type==='free'?document.getElementById('rDefaultNote').value.trim():'',isMeal:type==='free'&&document.getElementById('rIsMeal').checked,calendarLabel:type==='free'?document.getElementById('rCalendarLabel').value.trim():'',recordFrom:previous?.recordFrom||(previous?'':lifeLogKey()),maxDuration:null,enabled:document.getElementById('rEnabled').checked,order:(num('rOrder')??(Math.max(0,...loadLifeRoutines().filter(x=>x.block===block).map(x=>Number(x.order)||0))+10))};
  if(idx>=0)list[idx]=r;else list.push(r);saveLifeRoutines(list);syncCalendarRoutineChipNameOnEdit(id,oldName,name);closeRoutineModal();renderLifeGuide();renderCalendarSearchControls();
});
/* 607080. 예전 js/a.js:7080 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineFromModal',607080,function(save){return function(){
    const before=new Set(loadLifeRoutines().map(x=>x.id));
    const editId=document.getElementById('rId')?.value||'';
    const want=document.getElementById('rShowGraph')?.checked===true;
    const r=save.apply(this,arguments);
    try{
      const list=loadLifeRoutines();
      const t=editId?list.find(x=>x.id===editId):list.find(x=>!before.has(x.id));
      if(t&&t.type==='time'){t.showGraph=want;saveLifeRoutines(list);}
    }catch(e){}
    return r;
  };},true);
/* 609998. 예전 js/a.js:9998 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineFromModal',609998,function(save){return function(){
    const before=new Set(loadLifeRoutines().map(x=>x.id));
    const editId=document.getElementById('rId')?.value||'';
    const until=document.getElementById('rPauseUntil')?.value||'';
    const r=save.apply(this,arguments);
    try{
      const list=loadLifeRoutines(),today=getLocalDateKey(new Date());
      const t=editId?list.find(x=>x.id===editId):list.find(x=>!before.has(x.id));
      if(t){
        if(until&&until>=today){if(!(t.pauseUntil&&t.pauseUntil>=today&&t.pauseFrom))t.pauseFrom=today;t.pauseUntil=until;}
        else if(t.pauseUntil&&t.pauseUntil>=today){ /* 쉬기를 지움: 지난 기간 기록은 남기고 오늘부터 다시 */
          if(t.pauseFrom&&t.pauseFrom<today)t.pauseUntil=periodAddDays(today,-1);else{delete t.pauseUntil;delete t.pauseFrom;}
        }
        saveLifeRoutines(list);try{renderLifeGuide();}catch(e){}
      }
    }catch(e){}
    return r;
  };},true);
/* 611590. 예전 js/a.js:11590 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineFromModal',611590,function(sv){return function(){
    const t=document.getElementById('rType'),type=t?t.value:'';
    const idEl=document.getElementById('rId');
    if(idEl&&!idEl.value)idEl.value=`life_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    const id=idEl?idEl.value:'';
    const unit=(document.getElementById('rLtUnit')?.value||'').trim();
    const isLt=!!LT_TYPES[type];
    if(isLt)t.value='check';
    const r=sv.apply(this,arguments);
    if(isLt)t.value=type;
    try{
      const list=loadLifeRoutines(),i=list.findIndex(x=>x.id===id);
      if(i>=0){
        if(isLt){list[i]={...list[i],type:'check',lt:type,ltUnit:type==='numeric'?unit:''};saveLifeRoutines(list);ltEnsureDef(list[i]);ltSync([lifeLogKey()]);renderLifeGuide();}
        else if(list[i].lt){const n={...list[i]};delete n.lt;delete n.ltUnit;list[i]=n;saveLifeRoutines(list);ltDropDef(id);}
      }
    }catch(e){}
    return r;
  };},true);
/* 611859. 예전 js/a.js:11859 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineFromModal',611859,function(sv){return function(){
    const sel=document.getElementById('rType'),isR=sel&&sel.value==='range';
    const idEl=document.getElementById('rId');if(idEl&&!idEl.value)idEl.value=`life_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    const id=idEl?idEl.value:'';
    if(isR)sel.value='time';
    const r=sv.apply(this,arguments);
    if(isR)sel.value='range';
    try{const list=loadLifeRoutines(),i=list.findIndex(x=>x.id===id);if(i>=0){if(isR&&!list[i].range){list[i]={...list[i],range:true,type:'time'};saveLifeRoutines(list);}else if(!isR&&list[i].range){const n={...list[i]};delete n.range;list[i]=n;saveLifeRoutines(list);}}}catch(e){}
    return r;
  };},true);

/* ----- openRoutineInputSheet: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('openRoutineInputSheet',function(ctx){
  if(ctx&&ctx.mode==='time'&&ctx.value!==''&&ctx.value!=null&&Number.isFinite(Number(ctx.value)))ctx.value=Math.round(Number(ctx.value)*10)/10;
  routineInputContext=ctx;
  const sheet=document.getElementById('routineInputSheet');
  const title=document.getElementById('routineInputTitle');
  const hint=document.getElementById('routineInputHint');
  const wrap=document.getElementById('routineInputWrap');
  if(!sheet||!title||!hint||!wrap)return;
  title.textContent=ctx.title||'';
  hint.textContent=ctx.hint||'';
  if(ctx.mode==='snack'){
    wrap.innerHTML=`<textarea id="routineInputValue" class="routineInputText" rows="2" aria-label="간식 내용" placeholder="예: 아이스라떼, 초코과자"></textarea>`;
  }else if(ctx.mode==='time'){
    wrap.innerHTML='<div class="routineInputUnitRow"><input id="routineInputValue" class="routineInputField" type="number" inputmode="decimal" min="0" step="1" aria-label="시간 입력"><span class="routineInputUnit">분</span></div>';
  }else if(ctx.mode==='count'){
    const steps=(ctx.target||0)>=500?[100,500,1000]:[10,50,100];
    wrap.innerHTML=`<div class="routineInputUnitRow"><input id="routineInputValue" class="routineInputField" type="number" inputmode="numeric" min="0" step="1" aria-label="오늘 개수"><span class="routineInputUnit">${escapeLife(ctx.unit||'개')}</span></div><div class="countChips">${steps.map(n=>`<button type="button" onclick="addCountChip(${n})">+${n}</button>`).join('')}<button type="button" onclick="document.getElementById('routineInputValue').value=''">비우기</button></div>`;
  }else if(ctx.mode==='number'){
    wrap.innerHTML=`<div class="routineInputUnitRow"><input id="routineInputValue" class="routineInputField" type="number" inputmode="decimal" step="any" aria-label="숫자 입력">${ctx.unit?`<span class="routineInputUnit">${escapeLife(ctx.unit)}</span>`:''}</div>`;
  }else{
    wrap.innerHTML='<textarea id="routineInputValue" class="routineInputText" rows="2" aria-label="자유 기록"></textarea>';
    if(ctx.mode==='free'&&ctx.id){
      const r=loadLifeRoutines().find(x=>x.id===ctx.id);
      const meal=isMealFreeRoutine(r);
      if(meal){
        const klog=(loadLifeLogs()[ctx.dateKey||lifeLogKey()]||[]).find(x=>x.routineId===ctx.id);
        document.getElementById('routineInputValue')?.setAttribute('placeholder','메뉴 (예: 닭가슴살 샐러드)');
        const prevMeals=getPreviousMealRecords(ctx.id);window._mealPrev=prevMeals;
        let numRow=prevMeals.length?`<div class="mealExtraField mealRecallField"><span aria-hidden="true">&nbsp;</span><button type="button" class="mealRecallBtn" onclick="openHistoryPicker(window._mealPrev,'이전기록')">이전기록 ›</button></div>`:'';
        mealLinkedIds().forEach(id=>{
          const d=dailyCareDef(id)||{},v=klog?mealItemValue(klog,id):0;
          numRow+=`<label class="mealExtraField mealNumField"><span>${escapeLife(d.name||id)}${d.unit?` (${escapeLife(d.unit)})`:''}</span><input id="mealLink_${escapeLife(id)}" data-id="${escapeLife(id)}" class="routineInputField mealLinkInput" type="number" inputmode="decimal" min="0" step="any" placeholder="0" value="${v>0?v:''}"></label>`;
        });
        if(numRow)wrap.insertAdjacentHTML('beforeend',`<div class="mealNumRow">${numRow}</div>`);
        wrap.insertAdjacentHTML('beforeend',`<div class="mealWhenRow"><label class="mealExtraField"><span>식사시간</span><input id="mealTimeInput" class="routineInputField" type="time" value="${escapeLife(klog?.mealTime||'')}"></label><label class="mealExtraField"><span>식사장소</span><input id="mealPlaceInput" class="routineInputField" type="text" maxlength="30" placeholder="선택" value="${escapeLife(klog?.place||'')}"></label></div>`);
      }
      if(!meal){
        const previous=getPreviousFreeRecords(ctx.id);
        if(previous.length){
          window._freePrev=previous;
          wrap.insertAdjacentHTML('beforeend',`<div class="mealHistoryRecall"><button type="button" class="mealHistoryToggle" onclick="openHistoryPicker(window._freePrev,'이전 기록에서 불러오기')"><span>이전 기록에서 불러오기</span><span aria-hidden="true">›</span></button></div>`);
        }
      }
    }
  }
  const input=document.getElementById('routineInputValue');
  input.value=ctx.value??'';
  sheet.classList.remove('hide');
  setTimeout(()=>{input.focus();if(input.select)input.select();},30);
});
/* 605639. 예전 js/a.js:5639 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineInputSheet',605639,function(o){return function(ctx){
    const r=o.apply(this,arguments);
    try{
      const box=document.querySelector('#routineInputSheet .routineInputActions');
      box?.querySelector('.routineInputDelete')?.remove();box?.classList.remove('hasDelete');
      if(box&&ctx&&ctx.mode==='snack'&&ctx.index!==null&&ctx.index!==undefined){
        const b=document.createElement('button');b.type='button';b.className='routineInputDelete';b.textContent='삭제';
        b.onclick=deleteSnackRecordFromSheet;box.insertBefore(b,box.firstChild);box.classList.add('hasDelete');
      }
    }catch(e){}
    return r;
  };},true);
/* 608593. 예전 js/a.js:8593 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineInputSheet',608593,function(base){return function(ctx){
    const r=base.apply(this,arguments);
    try{
      const input=document.getElementById('routineInputValue');if(!input||input.tagName!=='TEXTAREA')return r;
      if(ctx&&ctx.mode==='free'&&ctx.id){
        const rt=loadLifeRoutines(),me=rt.find(x=>x.id===ctx.id),meal=isMealFreeRoutine(me);
        const items=meal?getPreviousMealRecords(ctx.id):getPreviousFreeRecords(ctx.id);if(!items.length)return r;
        const ids=meal?new Set(rt.filter(x=>isMealFreeRoutine(x)).map(x=>x.id)):new Set([ctx.id]);
        const texts=[];Object.values(loadLifeLogs()).forEach(arr=>(Array.isArray(arr)?arr:[]).forEach(l=>{if(ids.has(l.routineId))texts.push(l.memo);}));
        const textOf=x=>typeof x==='string'?x:x.text;
        rcAttach({input,items,textOf,counts:rcCountTexts(texts),
          pick:i=>{historyPickerItems=items;choosePreviousRecord(i);},
          more:()=>openHistoryPicker(items,'이전 기록')});
        document.querySelector('#routineInputSheet .mealRecallField, #routineInputSheet .mealHistoryRecall, .mealRecallField, .mealHistoryRecall')&&document.querySelectorAll('.mealRecallField,.mealHistoryRecall').forEach(e=>e.classList.add('rcHidden'));
      }else if(ctx&&ctx.mode==='snack'){
        const all=loadSnackRecords(),texts=[],items=[],seen=new Set();
        Object.keys(all).sort().reverse().forEach(k=>(Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(x=>{const t=String(x&&x.text||'').trim();if(!t)return;texts.push(t);if(!seen.has(t)){seen.add(t);items.push(t);}}));
        if(!items.length)return r;
        rcAttach({input,items,textOf:x=>x,counts:rcCountTexts(texts),
          pick:i=>{historyPickerItems=items;choosePreviousRecord(i);},
          more:()=>openHistoryPicker(items,'이전 간식')});
      }
    }catch(e){console.warn(e);}
    return r;
  };},true);
/* 608783. 예전 js/a.js:8783 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineInputSheet',608783,function(base){return function(ctx){
    const r=base.apply(this,arguments);
    try{tplS=null;if(ctx&&ctx.mode==='free'&&ctx.id)tplMount(ctx.id);else if(ctx&&ctx.mode==='snack'){const d=ctx.label?loadOneOffDefinitions().find(x=>x.name===ctx.label):null;tplMount(d?'ol:'+d.id:'ol:snack');}}catch(e){console.warn(e);}
    return r;
  };},true);
/* 608912. 예전 js/a.js:8912 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineInputSheet',608912,function(rs){return function(){TPL_TA='routineInputValue';return rs.apply(this,arguments);};},true);
/* 610635. 예전 js/a.js:10635 (그 자리의 lgOn 에서 켜짐) */
lgWrap('openRoutineInputSheet',610635,function(op){return function(ctx){
    const r=op.apply(this,arguments);
    try{
      const sheet=document.getElementById('routineInputSheet');sheet.querySelector('.lgMoveRow')?.remove();
      const c=ctx||{},k=c.dateKey||lifeLogKey();let can=false,run=null;
      if(c.mode==='snack'&&c.index!==null&&c.index!==undefined){can=true;run=()=>lgMoveSnack(k,c.index);}
      else if((c.mode==='free'||c.mode==='time')&&c.id&&c.freeMode!=='add'){
        const has=(loadLifeLogs()[k]||[]).some(x=>x&&x.routineId===c.id);
        if(has){can=true;run=()=>lgMoveRoutine(k,c.id);}
      }
      if(can){
        const row=document.createElement('div');row.className='lgMoveRow';
        row.innerHTML=`<span>${lgMD(k)} 기록</span><button type="button">다른 날로 옮기기</button>`;
        row.querySelector('button').onclick=()=>{try{closeRoutineInputSheet();}catch(e){}run();};
        sheet.querySelector('.routineInputActions')?.before(row);
      }
    }catch(e){}
    return r;
  };},true);

/* ----- saveRoutineInputSheet: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('saveRoutineInputSheet',function(){
  const ctx=routineInputContext,input=document.getElementById('routineInputValue');
  if(!ctx||!input)return;
  const k=ctx.dateKey||lifeLogKey();
  if(ctx.mode==='snack'){
    const memo=input.value.trim();
    if(!memo){appAlert('간식 내용을 입력해 주세요.');return;}
    const snacks=loadSnackRecords(),rows=Array.isArray(snacks[k])?snacks[k]:[];
    const item={text:memo};if(ctx.label)item.label=ctx.label;
    if(ctx.index===null||ctx.index===undefined)rows.push(item);else rows[ctx.index]=item;
    snacks[k]=rows;saveSnackRecords(snacks);
    const calendarEdit=!!ctx.calendarEdit;
    closeRoutineInputSheet();
    renderLifeCalendar();
    if(calendarEdit)renderCalendarDetail(k);
    return;
  }
  const all=loadLifeLogs(),logs=Array.isArray(all[k])?all[k]:[];
  let idx=logs.findIndex(x=>x.routineId===ctx.id);
  if(ctx.mode==='dailyNote'){
    const notes=loadDailyNotes(),note=input.value;
    if(note.trim())notes[k]=note;else delete notes[k];
    saveDailyNotes(notes);
    const calendarEdit=!!ctx.calendarEdit;
    closeRoutineInputSheet();
    renderTodayNote();renderLifeCalendar();
    if(calendarEdit)renderCalendarDetail(k);
    return;
  }
  if(ctx.mode==='time'){
    const minutes=Number(input.value);
    if(!Number.isFinite(minutes)||minutes<0){appAlert('0 이상의 숫자를 입력해 주세요.');return;}
    const current=idx>=0?(Number(logs[idx].duration)||0):0;
    const total=ctx.timeMode==='add'?current+minutes:minutes;
    if(total===0){
      if(idx>=0)logs.splice(idx,1);
    }else if(idx<0)logs.push({routineId:ctx.id,completed:true,value:null,duration:total,memo:'',loggedAt:new Date().toISOString()});
    else{logs[idx].completed=true;logs[idx].duration=total;logs[idx].loggedAt=new Date().toISOString();}
  }else if(ctx.mode==='count'){
    const n=input.value.trim()===''?0:Number(input.value);
    if(!Number.isFinite(n)||n<0){appAlert('0 이상의 숫자를 입력해 주세요.');return;}
    const r=loadLifeRoutines().find(x=>x.id===ctx.id),t=Number(r?.target)||0,partial=t>0&&n<t;
    if(n===0){if(idx>=0)logs.splice(idx,1);}
    else{
      const row={routineId:ctx.id,completed:!partial,value:n,duration:null,memo:'',loggedAt:new Date().toISOString()};
      if(partial)row.partial=true;
      if(idx>=0)logs[idx]=row;else logs.push(row);
    }
  }else if(ctx.mode==='number'){
    const raw=input.value.trim(),value=raw===''?null:Number(raw);
    if(raw!==''&&!Number.isFinite(value)){appAlert('숫자를 입력해 주세요.');return;}
    if(idx>=0){logs[idx].completed=true;logs[idx].value=value;logs[idx].loggedAt=new Date().toISOString();}
    else logs.push({routineId:ctx.id,completed:true,value,duration:null,memo:'',loggedAt:new Date().toISOString()});
  }else{
    const memo=input.value.trim();
    const r=loadLifeRoutines().find(x=>x.id===ctx.id);
    const meal=isMealFreeRoutine(r);
    let prevVals={},nextVals={};
    if(meal){
      const cur=idx>=0?logs[idx]:null;
      mealLogIds(cur).forEach(id=>{prevVals[id]=mealItemValue(cur,id);});
      nextVals={...prevVals};
      for(const inp of document.querySelectorAll('.mealLinkInput')){
        const id=String(inp.dataset.id||''),raw=String(inp.value??'').trim();
        if(raw===''){delete nextVals[id];continue;}
        const n=Number(raw);
        if(!Number.isFinite(n)||n<0){appAlert(`${(dailyCareDef(id)||{}).name||id}은(는) 0 이상의 숫자로 입력해 주세요.`);return;}
        if(n>0)nextVals[id]=n;else delete nextVals[id];
      }
    }
    if(idx>=0){
      logs[idx].completed=true;logs[idx].memo=memo;logs[idx].loggedAt=new Date().toISOString();
      if(meal){setMealValues(logs[idx],nextVals);setMealMeta(logs[idx]);}
    }else{
      const item={routineId:ctx.id,completed:true,value:null,duration:null,memo,loggedAt:new Date().toISOString()};
      if(meal){setMealValues(item,nextVals);setMealMeta(item);}
      logs.push(item);
    }
    if(meal)new Set([...Object.keys(prevVals),...Object.keys(nextVals)]).forEach(id=>adjustDailyCareForDate(k,id,(nextVals[id]||0)-(prevVals[id]||0)));
  }
  if(logs.length)all[k]=logs;else delete all[k];
  saveLifeLogs(all);
  const calendarEdit=!!ctx.calendarEdit;
  closeRoutineInputSheet();
  update();
  renderLifeCalendar();renderRecordDashboard();
  if(calendarEdit)renderCalendarDetail(k);
});
/* 606083. 예전 js/a.js:6083 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineInputSheet',606083,function(baseSave){return function(){
    const ctx=routineInputContext,input=document.getElementById('routineInputValue');
    if(!ctx||!input||ctx.mode!=='free'||(ctx.freeMode!=='add'&&ctx.entryIndex===undefined))return baseSave.apply(this,arguments);
    const k=ctx.dateKey||lifeLogKey(),memo=input.value.trim();
    const all=loadLifeLogs(),logs=Array.isArray(all[k])?all[k]:[];
    const log=logs.find(x=>x.routineId===ctx.id);
    if(!log)return baseSave.apply(this,arguments);
    const ents=freeLogEntries(log);
    if(ctx.freeMode==='add'){
      if(!memo){appAlert('기록 내용을 입력해 주세요.');return;}
      ents.push(memo);
    }else if(memo)ents[ctx.entryIndex]=memo;
    else ents.splice(ctx.entryIndex,1);
    log.memo=ents[0]||'';
    if(ents.length>1)log.extra=ents.slice(1);else delete log.extra;
    log.completed=true;log.loggedAt=new Date().toISOString();
    saveLifeLogs(all);
    const calendarEdit=!!ctx.calendarEdit;
    closeRoutineInputSheet();update();renderLifeCalendar();renderRecordDashboard();
    if(calendarEdit)renderCalendarDetail(k);
  };},true);
/* 607991. 예전 js/a.js:7991 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineInputSheet',607991,function(sv){return function(){const r=sv.apply(this,arguments);const f=()=>{try{renderOneOffTodayLogs();}catch(e){}};f();Promise.resolve(r).then(f,f);return r;};},true);
/* 611921. 예전 js/a.js:11921 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineInputSheet',611921,function(si){return function(){
    const c=routineInputContext;const r=si.apply(this,arguments);
    try{if(c&&c.id&&c.mode!=='free'&&c.mode!=='snack'){const l=(loadLifeLogs()[lifeLogKey()]||[]).find(x=>x&&x.routineId===c.id);if(l&&l.completed)rtTplOpen(c.id);}}catch(e){}
    return r;
  };},true);
/* 700330. 예전 js/input.js:330 (그 자리의 lgOn 에서 켜짐) */
lgWrap('saveRoutineInputSheet',700330,function(sv){return function(){
    const c=routineInputContext;
    if(c&&c.mode==='range'){const v=rmRangeVal();if(!v)return;const cb=window._rmRangeCb;closeRoutineInputSheet();cb&&cb(v);return;}
    return sv.apply(this,arguments);
  };},true);

/* ----- tplRender: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('tplRender',function(){
  const box=document.getElementById(TPL_TA)?.parentElement?.querySelector('.tplBox');if(!box||!tplS)return;
  const ta=document.getElementById(TPL_TA),rc=ta?.parentElement.querySelector('.rcBox');
  ta?.classList.toggle('tplHid',!tplS.free);rc?.classList.toggle('tplHid',!tplS.free);
  if(tplS.free){box.innerHTML=`<div class="tplLinks"><button type="button" onclick="tplS.free=false;tplS.vals=tplParse(tplS.tpl,document.getElementById(TPL_TA).value);tplRender()">칸으로 쓰기</button><button type="button" onclick="tplEdit('${tplS.rid}')">틀 편집</button></div>`;return;}
  const {tpl,vals,hist}=tplS,E=escapeLife;
  box.innerHTML=tpl.fields.map((f,i)=>{
    if(f.type==='bar')return '<div class="tplBar"></div>';
    const lab=`<div class="tplLab">${E(f.label||TPL_TYPES[f.type])}</div>`;
    const chips=(arr,on,fn)=>`<div class="tplChips" id="tplCh${i}">${arr.map(x=>`<button type="button" class="tplChip${on(x)?' on':''}" onpointerdown="event.preventDefault()" onclick="${fn}(${i},this.dataset.v)" data-v="${E(x)}">${E(x)}</button>`).join('')}</div>`;
    if(f.type==='pick')return `<div class="tplF">${lab}<input class="tplIn" value="${E(vals[i]||'')}" placeholder="직접 입력" oninput="tplS.vals[${i}]=this.value.trim();tplSync();tplFilterChips(${i},this.value)">${chips((hist[i]||[]).slice(0,TPL_SHOW),x=>x===vals[i],'tplPick')}</div>`;
    if(f.type==='text')return `<div class="tplF">${lab}<input class="tplIn" value="${E(vals[i]||'')}" placeholder="적어 주세요" oninput="tplS.vals[${i}]=this.value;tplSync()"></div>`;
    if((f.type==='multi'||f.type==='people')){const cur=vals[i]||[];
      return `<div class="tplF">${lab}<div class="tplChips tplSel">${cur.map((x,k)=>`<span class="tplTag">${E(x)}<button type="button" aria-label="빼기" onclick="tplMultiDel(${i},${k})">×</button></span>`).join('')}
        <input class="tplIn tplAdd" placeholder="${f.type==='people'?(cur.length?'더 추가':'이름 입력'):(cur.length?'더 추가':'입력하면 이전 기록을 찾아요')}" enterkeyhint="done" oninput="tplFilterChips(${i},this.value)" onkeydown="if(event.key==='Enter'||event.key===','){event.preventDefault();tplMultiAdd(${i},this.value)}" onblur="if(this.value.trim())tplMultiAdd(${i},this.value)"></div>
        ${chips((hist[i]||[]).filter(x=>!cur.includes(x)).slice(0,TPL_SHOW),()=>false,'tplMultiAdd')}</div>`;}
    if(f.type==='time'&&f.one){const cur=vals[i]||[];const m1=String(cur[0]||'').match(/(\d{1,2}:\d{2})/)||[];return `<div class="tplF tplOne">${lab}<div class="tplTime"><input type="time" value="${m1[1]?m1[1].padStart(5,'0'):''}" onchange="tplTimeSet(${i},0,0,this.value)"></div></div>`;}
    if(f.type==='time'){const cur=vals[i]||[];
      return `<div class="tplF">${lab}${cur.map((x,k)=>{const m=String(x).match(/(\d{1,2}:\d{2})(?:-(\d{1,2}:\d{2}))?/)||[];const pad=t=>t?t.padStart(5,'0'):'';
        return `<div class="tplTime"><input type="time" value="${pad(m[1])}" onchange="tplTimeSet(${i},${k},0,this.value)"><span>~</span><input type="time" value="${pad(m[2])}" onchange="tplTimeSet(${i},${k},1,this.value)"><button type="button" class="tplX" onclick="tplTimeDel(${i},${k})" aria-label="지우기">×</button></div>`;}).join('')}
        <button type="button" class="tplChip tplPlus" onclick="tplTimeAdd(${i})">+ 시간${cur.length?' 더':''}</button></div>`;}
    return '';
  }).join('')+`<div class="tplPrevWrap"><span>저장될 모양</span><div id="tplPrev" class="tplPrev"></div></div>
    <div class="tplLinks"><button type="button" onclick="tplS.free=true;tplSync();tplRender()">자유롭게 쓰기</button><button type="button" onclick="tplEdit('${tplS.rid}')">틀 편집</button></div>`;
  tplSync();
});
/* 608674. 예전 js/a.js:8674 (그 자리의 lgOn 에서 켜짐) */
lgWrap('tplRender',608674,function(tr){return function(){
    const r=tr.apply(this,arguments);
    try{const ta=document.getElementById(TPL_TA),rc=ta?.parentElement.querySelector('.rcBox'),box=ta?.parentElement.querySelector('.tplBox');
      if(rc&&box&&tplS&&!tplS.free){rc.classList.remove('tplHid');box.after(rc);const h=rc.querySelector('.rcHead');if(h)h.textContent='이전 기록';}}catch(e){}
    return r;
  };},true);
/* 612823. 예전 js/a.js:12823 (그 자리의 lgOn 에서 켜짐) */
lgWrap('tplRender',612823,function(tr){return function(){const r=tr.apply(this,arguments);try{const box=document.querySelector('#routineInputWrap .tplBox')||document.querySelector('.tplBox');if(box&&tplS&&tplS.tpl&&tplS.tpl.m){box.classList.add('tplCompact');box.querySelectorAll('.ipFold').forEach(x=>x.classList.remove('ipFold'));const mb=document.querySelector('#routineInputSheet .ipMore');mb&&mb.remove();}}catch(e){}return r;};},true);
/* 612908. 예전 js/a.js:12908 (그 자리의 lgOn 에서 켜짐) */
lgWrap('tplRender',612908,function(tr){return function(){const r=tr.apply(this,arguments);try{const box=document.querySelector('.tplBox.tplCompact');if(box&&tplS&&tplS.tpl&&tplS.tpl.m){const fs=[...box.querySelectorAll(':scope>.tplF')];const lab=f=>(f.querySelector('.tplLab')?.textContent||'').trim();const w=fs.find(f=>lab(f)==='언제'),p=fs.find(f=>lab(f)==='어디서');if(w&&p){w.classList.add('tplHalf');p.classList.add('tplHalf');}}}catch(e){}return r;};},true);
/* 700094. 예전 js/input.js:94 (그 자리의 lgOn 에서 켜짐) */
lgWrap('tplRender',700094,function(tr0){return function(){
    const r=tr0.apply(this,arguments);
    try{if(tplS&&tplS.tpl&&tplS.tpl.m&&tplS.tpl.mk==='item')document.querySelectorAll('.tplBox .tplLab').forEach(l=>{const t=l.textContent.trim();if(t==='내용')l.textContent='태그';else if(t==='항목')l.textContent='분류';});}catch(e){}
    return r;
  };},true);
/* 700425. 예전 js/input.js:425 (그 자리의 lgOn 에서 켜짐) */
lgWrap('tplRender',700425,function(tr){return function(){
    const r=tr.apply(this,arguments);
    try{const box=document.querySelector('.tplBox.tplCompact');if(box){const hs=[...box.querySelectorAll(':scope>.tplF.tplHalf')];
      if(hs.length===2&&hs[0].nextElementSibling!==hs[1])hs.forEach(x=>x.classList.remove('tplHalf'));
      box.classList.toggle('tplWhereFirst',hs.length===2&&hs[0].nextElementSibling===hs[1]&&(hs[0].querySelector('.tplLab')?.textContent||'').trim()==='어디서');}}catch(e){}
    return r;
  };},true);

/* ----- handleRoutineRowTap: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('handleRoutineRowTap',function(event,id){
  if(event && event.target && event.target.closest && event.target.closest('button,input,select,textarea,a')) return;
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  if(r.type==='count'){openCountInput(id);return;}
  if(r.type==='check'){toggleLifeRoutine(id);return;}
  if(r.type==='free'){
    openFreeRoutineActions(id);return;
  }
  if(r.type==='time'){openTimeRoutineActions(id);return;}
});
/* 611304. 예전 js/a.js:11304 (그 자리의 lgOn 에서 켜짐) */
lgWrap('handleRoutineRowTap',611304,function(tap){return function(ev,id){
    if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,a'))return tap.apply(this,arguments);
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&ltOf(r)){ltEnsureDef(r);openOneOffQuick(ltDefId(id));return;}
    return tap.apply(this,arguments);
  };},true);
/* 611549. 예전 js/a.js:11549 (그 자리의 lgOn 에서 켜짐) */
lgWrap('handleRoutineRowTap',611549,function(tap){return function(ev,id){
    if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,a'))return tap.apply(this,arguments);
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&r.range){rmRangeOpen(r.name,rtRangeGet(id),v=>rtRangeSave(id,v));return;}
    return tap.apply(this,arguments);
  };},true);
/* 612467. 예전 js/a.js:12467 (그 자리의 lgOn 에서 켜짐) */
lgWrap('handleRoutineRowTap',612467,function(hr){return function(ev,id){window.__ipActRid=id||null;return hr.apply(this,arguments);};},true);
/* 700525. 예전 js/input.js:525 (그 자리의 lgOn 에서 켜짐) */
lgWrap('handleRoutineRowTap',700525,function(tap){return function(ev,id){
    if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,a')&&!ev.target.closest('.lifeCheck'))return tap.apply(this,arguments);
    try{const r=loadLifeRoutines().find(x=>x.id===id);
      if(r&&typeof ltOf==='function'&&ltOf(r)==='mood'){const k=lifeLogKey(),a=oneOffLogsOn(k,ltDefId(id));
        if(a.length){openOneOffLog(ltDefId(id),a[a.length-1].i,k);return;}}}catch(e){console.warn(e);}
    return tap.apply(this,arguments);
  };},true);

/* ----- toggleLifeRoutine: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('toggleLifeRoutine',async function toggleLifeRoutine(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  if(r.legacyKey){
    const k=lifeLogKey(); const s=getStateForKey(k);
    s.checks[r.legacyKey]=!s.checks[r.legacyKey];
    saveStateForKey(k,s);
    if(k===activeDateKey) state=s;
    renderLifeGuide();
    return;
  }
  if(r.type==='count'){openCountInput(id);return;}
  let logs=getLifeDayLogs();const idx=logs.findIndex(x=>x.routineId===id);

  if(r.type==='free'&&idx>=0){
    if(isMealFreeRoutine(r))mealAdjustAll(lifeLogKey(),logs[idx],-1);
    logs.splice(idx,1);
    setLifeDayLogs(logs);
    renderLifeGuide();renderLifeCalendar();renderRecordDashboard();update();
    return;
  }
  if(r.type==='free'){recordFreeRoutine(id);return;}

  if(idx>=0){
    logs.splice(idx,1);
  }else{
    let value=null,duration=null;
    if(r.type==='number'){
      // 구버전 숫자형 데이터 호환: 새 숫자형 생성은 지원하지 않음
      const raw=await appPrompt(`${r.name}${r.target?` (기본 ${r.target}${r.unit||''})`:''}\n오늘 기록할 값을 입력해 주세요.`,r.target??'');
      if(raw===null)return; value=raw===''?null:Number(raw); if(raw!==''&&!Number.isFinite(value))return;
    }else if(r.type==='time'){
      manualActivityDuration(id);return;
    }
    logs.push({routineId:id,completed:true,value,duration,memo:'',loggedAt:new Date().toISOString()});
  }
  setLifeDayLogs(logs);renderLifeGuide();renderLifeCalendar();renderRecordDashboard();
});
/* 611296. 예전 js/a.js:11296 (그 자리의 lgOn 에서 켜짐) */
lgWrap('toggleLifeRoutine',611296,function(tg){return function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&ltOf(r)){ltEnsureDef(r);openOneOffQuick(ltDefId(id));return;}
    return tg.apply(this,arguments);
  };},true);
/* 611536. 예전 js/a.js:11536 (그 자리의 lgOn 에서 켜짐) */
lgWrap('toggleLifeRoutine',611536,function(tg){return function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&r.range){rmRangeOpen(r.name,rtRangeGet(id),v=>rtRangeSave(id,v));return;}
    return tg.apply(this,arguments);
  };},true);
/* 611766. 예전 js/a.js:11766 (그 자리의 lgOn 에서 켜짐) */
lgWrap('toggleLifeRoutine',611766,function(tg){return function(id){
    const was=!!((loadLifeLogs()[lifeLogKey()]||[]).find(x=>x&&x.routineId===id&&x.completed));
    const r=tg.apply(this,arguments);
    try{const now=!!((loadLifeLogs()[lifeLogKey()]||[]).find(x=>x&&x.routineId===id&&x.completed));if(!was&&now)rtTplOpen(id);}catch(e){}
    return r;
  };},true);
/* 700526. 예전 js/input.js:526 (그 자리의 lgOn 에서 켜짐) */
lgWrap('toggleLifeRoutine',700526,function(tg){return function(id){
    try{const r=loadLifeRoutines().find(x=>x.id===id);
      if(r&&typeof ltOf==='function'&&ltOf(r)==='mood'){const k=lifeLogKey(),a=oneOffLogsOn(k,ltDefId(id));if(a.length){openOneOffLog(ltDefId(id),a[a.length-1].i,k);return;}}}catch(e){}
    return tg.apply(this,arguments);
  };},true);

/* ----- lifeMetaHTML: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('lifeMetaHTML',function(r){
  if(isMealFreeRoutine(r)&&!timerElapsedForRoutine(r.id)){
    const log=getLifeDayLogs().find(x=>x.routineId===r.id),m=mealMetaParts(r,log);
    if(!m.left&&!m.right)return '';
    const pl=String(log?.place||'').trim(),tm=String(log?.mealTime||'').trim();
    const right=(pl||tm)?`<span class="mealMetaR">${pl?`<span class="mealPl">${escapeLife(pl)}</span>`:''}${pl&&tm?'<span class="mealSep">|</span>':''}${tm?`<span class="mealTm">${escapeLife(tm)}</span>`:''}</span>`:'';
    return `<div class="lifeRoutineMeta mealMetaLine"><span class="mealMetaL">${escapeLife(m.left)}</span>${right}</div>`;
  }
  const t=lifeMeta(r);return t?`<div class="lifeRoutineMeta">${escapeLife(t)}</div>`:'';
});
/* 612811. 예전 js/a.js:12811 (그 자리의 lgOn 에서 켜짐) */
lgWrap('lifeMetaHTML',612811,function(lm){return function(r){
    try{const t=r&&tplGet(r.id);if(t&&t.m&&!isMealFreeRoutine(r)&&!timerElapsedForRoutine(r.id)){const log=getLifeDayLogs().find(x=>x.routineId===r.id);const raw=String(log?.memo||'').trim();
      if(raw){const f=mtFormat(t,raw),i=raw.split(/\s*\|\s*/),parts=f.right.split(' | ');const pl=t.mp?String(tplParse(t,raw)[t.fields.findIndex(x=>x.label==='어디서')]||'').trim():'';const tm=t.mw?((tplParse(t,raw)[t.fields.findIndex(x=>x.label==='언제')]||[])[0]||''):'';
        const right=(pl||tm)?`<span class="mealMetaR">${pl?`<span class="mealPl">${escapeLife(pl)}</span>`:''}${pl&&tm?'<span class="mealSep">|</span>':''}${tm?`<span class="mealTm">${escapeLife(tm)}</span>`:''}</span>`:'';
        return `<div class="lifeRoutineMeta mealMetaLine mtMeta"><span class="mealMetaL">${escapeLife(f.left)}</span>${right}</div>`;}}}catch(e){}
    return lm.apply(this,arguments);};},true);
