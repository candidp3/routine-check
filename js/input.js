/* 식사 + 메모 기록 틀(m:1) 하나로 (2026-12-01)
   - 언제 · 어디서 칸이 식사시간 · 식사장소와 같은 값을 씀 (저장은 예전처럼 mealTime · mealPlace, 메모 글에는 안 넣음)
   - 식사시간 · 식사장소 줄은 숨기고, 어디서 칩은 이전 식사 장소에서 */
(function(){
  const $=id=>document.getElementById(id);
  const idx=(t,l)=>t.fields.findIndex(f=>f.label===l);
  const mealRid=rid=>{try{return !String(rid).startsWith('ol:')&&isMealFreeRoutine(loadLifeRoutines().find(x=>x.id===rid));}catch(e){return false;}};
  const P=tplParse,C=tplCompose;
  /* 칸 값 ← 식사시간 · 식사장소 (메모 글에 없을 때) */
  tplParse=function(t){
    const v=P.apply(this,arguments);
    try{if(t&&t._meal){const wi=idx(t,'언제'),pi=idx(t,'어디서'),tm=$('mealTimeInput'),pl=$('mealPlaceInput');
      if(wi>=0&&tm&&tm.value&&!(v[wi]||[]).length)v[wi]=[tm.value];
      if(pi>=0&&pl&&pl.value.trim()&&!String(v[pi]||'').trim())v[pi]=pl.value.trim();}}catch(e){}
    return v;
  };
  /* 칸 값 → 식사시간 · 식사장소, 메모 글에서는 뺌 */
  tplCompose=function(t,vals){
    if(!t||!t._meal)return C.apply(this,arguments);
    const wi=idx(t,'언제'),pi=idx(t,'어디서'),v=Object.assign({},vals);
    try{const tm=$('mealTimeInput'),pl=$('mealPlaceInput');
      if(wi>=0&&tm){const a=Array.isArray(vals[wi])?vals[wi]:[];const m=String(a[0]||'').match(/(\d{1,2}):(\d{2})/);tm.value=m?m[1].padStart(2,'0')+':'+m[2]:'';}
      if(pi>=0&&pl)pl.value=String(vals[pi]||'').trim();}catch(e){}
    if(wi>=0)v[wi]=[];if(pi>=0)v[pi]='';
    return C.call(this,t,v);
  };
  const wrapOn=on=>{const w=$('routineInputWrap');if(w)w.classList.toggle('mtMeal',!!on);};
  const mt=tplMount;
  tplMount=function(rid){
    const t0=tplGet(rid),meal=!!(t0&&t0.m&&mealRid(rid));
    wrapOn(meal);
    const r=mt.apply(this,arguments);
    try{if(meal&&tplS&&tplS.rid===rid&&tplS.tpl){
      tplS.tpl._meal=1;
      const pi=idx(tplS.tpl,'어디서');
      if(pi>=0){const c=new Map();(getPreviousMealRecords(rid)||[]).forEach(x=>{const p=String(x&&x.place||'').trim();if(p)c.set(p,(c.get(p)||0)+1);});
        const old=(tplS.hist[pi]||[]);tplS.hist[pi]=[...new Set([...c.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]).concat(old))];}
      tplS.vals=tplParse(tplS.tpl,$(TPL_TA)?.value||'');
      tplRender();
    }}catch(e){console.warn(e);}
    return r;
  };
  /* 자유롭게 쓰기일 때는 식사시간 · 식사장소 줄을 다시 보여 줌 */
  
  lgWrap('tplRender',700045,function(tr){return function(){
    try{wrapOn(!!(tplS&&tplS.tpl&&tplS.tpl._meal&&!tplS.free));}catch(e){}
    return tr.apply(this,arguments);
  };});
  
  lgWrap('openRoutineInputSheet',700050,function(base){return function(){wrapOn(false);return base.apply(this,arguments);};});
})();


/* 식사 기록 누를 때 창: 일반 메모와 같은 모양 (2026-12-01)
   큰 버튼 '고치기' 하나 + 아래 작은 '체크 해제', 맨 위 요약은 '메모 | 장소 | 시간' */
(function(){
  const base=openFreeRoutineActions;
  openFreeRoutineActions=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id),log=getLifeDayLogs().find(x=>x.routineId===id);
    if(!r||!log||!isMealFreeRoutine(r))return base.apply(this,arguments);
    const ents=freeLogEntries(log),sum=ents.length?(ents.length>1?`${ents[0]} 외 ${ents.length-1}개`:ents[0]):'';
    showRoutineActionSheet(r.name,[{label:'고치기',kind:'primary',run:()=>recordFreeRoutine(id)},{label:'체크 해제',kind:'danger',run:()=>clearFreeRoutineRecord(id)}],
      {summary:[sum,String(log.place||'').trim(),String(log.mealTime||'').trim()].filter(Boolean).join(' | ')});
    document.getElementById('routineActionButtons')?.classList.add('rasOne');
  };
})();


/* ===== 입력창 통일 (2026-12-01)
   일상 루틴 창을 기준으로 일상 루틴 · 프리타임 · 퀵로그 · 데일리케어가 같은 칸을 씀
   1) 메모 틀: 언제 35% · 어디서 65%, 항목별 기록의 '내용' 칸 이름은 '태그'(저장 모양은 그대로)
   2) 숫자 세부: 수치 기록 · 누적 기록 · 단계 기록
   3) 누적 기록: 편집 창에 빠른 버튼, 기록 창은 '누적 합계 + 빠른 버튼 + 직접 더하기'
   4) 목록 표시: 목표 50kg → 기록 55 / 50kg, 누적 1,200 / 2,000ml
   5) 시작~끝: 시작·끝 이름(예: 취침·기상), 기록 창 하나로 (데일리케어 수면도 같은 창)
   6) 틀 고치기 → 칸 직접 고치기만 (기본 칸 + 추가 칸), 내가 만든 모양은 접어 둠
   7) 드롭박스·시간 칸 모양은 시간대 드롭박스와 같게 ===== */
(function(){
  const $=id=>document.getElementById(id);
  const E=s=>escapeLife(String(s==null?'':s));
  const fmt=n=>{try{return formatDailyCareNumber(n);}catch(e){return String(n);}};
  const sg=n=>`${n>0?'+':''}${fmt(n)}`;

  /* --- 2) 숫자 세부 이름 --- */
  try{
    RM_S.num.forEach(a=>{
      if(a[0]==='once')a.splice(1,3,'수치 기록','한 번 재서 남겨요','몸무게 · 줄넘기 개수');
      if(a[0]==='add')a.splice(1,3,'누적 기록','하루 동안 더해요','물 · 단백질 섭취량');
      if(a[0]==='level')a.splice(1,3,'단계 기록','5단계로 골라요','컨디션 · 기분');
    });
  }catch(e){}

  /* --- 1) 항목별 기록: '내용' 칸 이름을 '태그'로 보이기 --- */
  lgOn('tplRender',700094);

  /* --- 6-a) 메모 틀(m:1)의 추가 칸: 저장 모양 '… | 칸 이름: 값' --- */
  const isX=f=>f&&f.x;
  const xFmt=(f,v)=>{if(f.type==='multi'||f.type==='people')return (Array.isArray(v)?v:[]).filter(Boolean).join(' · ');if(f.type==='time')return (Array.isArray(v)?v:[]).filter(Boolean).join(' ');return String(v||'').trim();};
  const P1=tplParse,C1=tplCompose;
  tplParse=function(t,text){
    if(!t||!t.m||!t.fields.some(isX))return P1.apply(this,arguments);
    const xs=t.fields.map((f,i)=>[f,i]).filter(([f])=>isX(f)),got={};
    const segs=String(text||'').split(/\s*\|\s*/).filter((s,k)=>{const m=s.match(/^([^:|]{1,20}):\s*(.*)$/);if(!m)return true;const hit=xs.find(([f])=>String(f.label||'').trim()===m[1].trim());if(!hit)return true;got[hit[1]]=m[2].trim();return false;});
    const v=P1.call(this,t,segs.join(' | '));
    xs.forEach(([f,i])=>{const s=got[i]||'';
      if(f.type==='multi'||f.type==='people')v[i]=s?s.split(/\s*·\s*/).filter(Boolean):[];
      else if(f.type==='time')v[i]=(s.match(TPL_TIME_RE)||[]).map(x=>x.replace(/\s+/g,''));
      else v[i]=s;});
    return v;
  };
  tplCompose=function(t,vals){
    if(!t||!t.m||!t.fields.some(isX))return C1.apply(this,arguments);
    const v=Object.assign({},vals),add=[];
    t.fields.forEach((f,i)=>{if(!isX(f))return;const s=xFmt(f,vals[i]);if(s)add.push(`${String(f.label||'').trim()}: ${s}`);v[i]=(f.type==='multi'||f.type==='people'||f.type==='time')?[]:'';});
    return [C1.call(this,t,v)].concat(add).filter(Boolean).join(' | ');
  };
  /* 세부·함께 적기를 바꿔도 추가 칸은 남김 */
  const I1=mtInfer;mtInfer=function(t){const s=I1.apply(this,arguments);try{s.x=t&&t.m?t.fields.filter(isX).map(f=>({...f})):[];}catch(e){}return s;};
  const M1=mtFields;mtFields=function(s){
    let o=M1.apply(this,arguments);const x=(s&&s.x)||[];
    if(!x.length)return o;
    if(!o)o={fields:[{type:'text',label:'메모'}],m:1,mk:'free',mw:0,mp:0,mh:0};
    o.fields=o.fields.concat(x.map(f=>({...f,x:1})));return o;
  };

  /* --- 3) 누적 기록: 편집 창 빠른 버튼 --- */
  const qDefault=(u,t)=>{const s=ufQuickSuggest(u);return s.length?s:((t||0)>=500?[100,500,1000]:[10,50,100]);};
  let edQuick=null;
  function rtQuickMount(id){
    const co=$('rCountOptions');if(!co)return;
    let host=$('rQuickBox');if(!host){host=document.createElement('div');host.id='rQuickBox';co.appendChild(host);}
    const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
    let touched=!!(rt&&Array.isArray(rt.quick));
    const unit=()=>String($('rCountUnit')?.value||'').trim()||'개';
    const mount=()=>{edQuick=touched?edQuick:qDefault(unit(),Number($('rCountTarget')?.value)||0);qbEd(host,edQuick,unit,v=>{edQuick=v;touched=true;});};
    edQuick=touched?rt.quick.slice():null;mount();
    host._unit=()=>{if(touched)host._redraw&&host._redraw();else mount();};
    if(!host.__u){host.__u=1;$('rCountUnit')?.addEventListener('input',()=>host._unit&&host._unit());}
  }
  
  lgWrap('openRoutineModal',700145,function(om){return function(id){
    const r=om.apply(this,arguments);
    setTimeout(()=>{try{if(!$('routineModal')?.classList.contains('hide')){rtQuickMount(id);}}catch(e){console.warn(e);}},350);
    return r;
  };});
  
  lgWrap('saveRoutineFromModal',700151,function(sv){return function(){
    const editId=$('rId')?.value||'',before=new Set(loadLifeRoutines().map(x=>x.id));
    const q=edQuick;
    const r=sv.apply(this,arguments);
    try{const L=loadLifeRoutines(),t=editId?L.find(x=>x.id===editId):L.find(x=>!before.has(x.id));
      if(t){let ch=false;
        if(t.type==='count'&&q){t.quick=q;ch=true;}
        if(ch)saveLifeRoutines(L);}}catch(e){}
    return r;
  };});
  /* 단계 화면(새로 만들 때)도 누적 기록이면 빠른 버튼 */
  function rwQuick(){
    const box=$('rmBoxRw');if(!box||!RMS||RMS.box!=='rmBoxRw'||typeof rw==='undefined'||!rw)return;
    if(rmKey(RMS.m,RMS.s)!=='num.add')return;
    const h=document.createElement('div');h.id='rwQuickBox';box.appendChild(h);
    const unit=()=>String(rw.unit||'').trim()||'회';
    const mount=()=>{if(!rw.quickTouched)rw.quick=qDefault(unit(),Number(rw.target)||0);qbEd(h,rw.quick,unit,v=>{rw.quick=v;rw.quickTouched=true;});};
    mount();box.querySelector('.rmUnit')?.addEventListener('input',()=>setTimeout(mount,0));
  }
  try{const rr=rmRender;rmRender=function(){const r=rr.apply(this,arguments);try{rwQuick();}catch(e){}return r;};}catch(e){}
  try{const rs=rwSave;rwSave=function(){
    const q=rw&&rw.quick,t=rw&&rw.type,nm=String(rw&&rw.name||'').trim();
    const r=rs.apply(this,arguments);
    try{if(t==='count'&&q){const L=loadLifeRoutines(),it=[...L].reverse().find(x=>x.name===nm&&x.type==='count');if(it&&!it.quick){it.quick=q;saveLifeRoutines(L);}}}catch(e){}
    return r;};}catch(e){}

  /* --- 3) 누적 기록 기록 창 --- */
  
  lgWrap('openRoutineInputSheet',700179,function(oi){return function(ctx){
    const r=oi.apply(this,arguments);
    try{if(ctx&&ctx.mode==='count'){
      const rt=loadLifeRoutines().find(x=>x.id===ctx.id),wrap=$('routineInputWrap');if(!wrap)return r;
      const u=ctx.unit||'개',t=Number(ctx.target)||0;let tot=Number(ctx.value)||0;
      const q=(rt&&Array.isArray(rt.quick)&&rt.quick.length)?rt.quick:(t>=500?[100,500,1000]:[10,50,100]);
      const h=$('routineInputHint');if(h)h.textContent='';
      wrap.innerHTML=`<div class="cmNow"><span>누적</span><b id="cmTot"></b><em id="cmGoal"></em></div>
        <div class="cmQuick">${q.map(n=>`<button type="button" data-n="${n}">${sg(n)}</button>`).join('')}</div>
        <div class="cmAdd"><input id="cmAddIn" class="routineInputField" type="number" inputmode="decimal" step="any" placeholder="직접 더하기"><span>${E(u)}</span><button type="button" id="cmAddBtn">더하기</button></div>
        <div class="cmFix"><button type="button" id="cmFixBtn">합계 수정</button><div class="routineInputUnitRow hide" id="cmFixRow"><input id="routineInputValue" class="routineInputField" type="number" inputmode="decimal" min="0" step="any" aria-label="합계"><span class="routineInputUnit">${E(u)}</span></div></div>`;
      const inp=$('routineInputValue');
      const show=()=>{$('cmTot').textContent=fmt(tot);$('cmGoal').textContent=t?` / ${fmt(t)}${u}`:u;inp.value=tot?String(Math.round(tot*100)/100):'';};
      const add=n=>{tot=Math.max(0,Math.round((tot+n)*100)/100);show();};
      wrap.querySelectorAll('.cmQuick [data-n]').forEach(b=>b.onclick=()=>add(Number(b.dataset.n)));
      const ai=$('cmAddIn');$('cmAddBtn').onclick=()=>{const n=Number(String(ai.value).replace(',','.'));if(Number.isFinite(n)&&n){add(n);ai.value='';}};
      ai.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('cmAddBtn').click();}};
      $('cmFixBtn').onclick=()=>{$('cmFixRow').classList.toggle('hide');$('cmFixBtn').classList.add('hide');inp.focus();};
      inp.oninput=()=>{tot=Number(inp.value)||0;$('cmTot').textContent=fmt(tot);};
      show();setTimeout(()=>{try{document.activeElement&&document.activeElement.blur&&document.activeElement!==ai&&document.activeElement.blur();}catch(e){}},60);
    }}catch(e){console.warn(e);}
    return r;
  };});
  /* 수치 기록 창: 목표 · 지난 기록 한 줄 */
  try{const oq=openOneOffQuick;openOneOffQuick=function(id){
    const r=oq.apply(this,arguments);
    try{const m=/^rl_(.+)$/.exec(String(id||''));const rt=m&&loadLifeRoutines().find(x=>x.id===m[1]);
      if(rt&&rt.lt==='numeric'){const h=$('dailyCareNumericPopupHint');if(h){
        const all=getDailyCareValues(),k=lifeLogKey(),u=rt.ltUnit||'';let prev=null;
        Object.keys(all).filter(d=>d<k).sort().reverse().some(d=>{const v=all[d]&&all[d][id];if(v!==undefined&&v!==null&&v!==''&&isFinite(Number(v))){prev=Number(v);return true;}return false;});
        const a=[];if(Number(rt.target)>0)a.push(`목표 ${fmt(rt.target)}${u}`);if(prev!==null)a.push(`지난 기록 ${fmt(prev)}${u}`);
        h.textContent=a.join(' · ');h.hidden=!a.length;h.style.display=a.length?'block':'';h.classList.add('nmHint');}}}catch(e){}
    return r;};}catch(e){}

  const rangeOpt=r=>({sl:r.rsl||'',el:r.rel||'',goal:Number(r.target)>0?Number(r.target):0});
  lgWrap('toggleLifeRoutine',700210,function(tg){return function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&r.range){rmRangeOpen(r.name,rtRangeGet(id),v=>rtRangeSave(id,v),rangeOpt(r));return;}
    return tg.apply(this,arguments);
  };});
  /* 데일리케어 시작~끝(수면 등) 직접 기록도 같은 창 */
  try{const oc=openCustomDailyCareDurationModal;openCustomDailyCareDurationModal=function(id){
    const r=oc.apply(this,arguments);
    try{const d=normalizeDailyCareDefinition(dailyCareDef(id));
      if(durationRecordNeedsStart(d)&&durationRecordNeedsEnd(d)){
        $('dailyCareDurationModal')?.classList.add('hide');
        const s=$('dailyCareDurationStartTime')?.value||'',e=$('dailyCareDurationEndTime')?.value||'';
        rmRangeOpen(d.name,(s||e)?{start:s,end:e}:null,v=>{if(!v)return;dailyCareDurationPopupId=id;$('dailyCareDurationStartTime').value=v.start;$('dailyCareDurationEndTime').value=v.end;saveCustomDailyCareDurationManual();},
          {sl:d.durationStartLabel||'시작',el:d.durationEndLabel||'끝',goal:Number(d.durationGoalMinutes)||0,noDel:true});
      }}catch(e){console.warn(e);}
    return r;};}catch(e){}

  /* --- 7) 드롭박스: 창 안의 드롭박스는 시간대 드롭박스와 같은 모양 --- */
  const SKIP='.subSelNative,[multiple],[size]';
  let qd=false;
  function scan(){qd=false;
    document.querySelectorAll('.lifeModal:not(.hide) select,.routineActionOverlay:not(.hide) select,#tplEdRoot select,#swRoot select,#rwRoot select').forEach(s=>{
      if(s._sub||s.matches(SKIP)||s.offsetParent===null)return;
      try{enhanceSubSelect(s);if(!s._mo){s._mo=new MutationObserver(()=>{try{s._refresh&&s._refresh();}catch(e){}});s._mo.observe(s,{childList:true});}}catch(e){}
    });}
  try{new MutationObserver(()=>{if(qd)return;qd=true;requestAnimationFrame(scan);}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','style']});}catch(e){}
})();


/* ===== 입력창 통일 2 (2026-12-01)
   - 목표 표시 한 규칙: 기록 전 '목표 T단위', 기록 후 '기록 v / T단위'(누적은 '누적 v / T단위'), 목표가 없으면 '기록 v단위'
     일상 루틴 · 프리타임 목록과 데일리케어 카드가 같은 문구
   - 숫자(수치 · 단계)를 기록한 뒤 다시 누르면 누적 기록처럼 기록 창이 바로 열림 (맨 위에 지금 기록)
   - 시작~끝 기록 창은 다른 기록 창과 같은 모양
   - 누적 기록은 다른 시간대에도 보이게
   - 빠른 버튼 편집 정리, 칸 직접 고치기에서 기본 칸 순서도 바꾸기 + 칸 종류 설명 ===== */
(function(){
  const $=id=>document.getElementById(id);
  const E=s=>escapeLife(String(s==null?'':s));
  const fmt=n=>{try{return formatDailyCareNumber(n);}catch(e){return String(n);}};
  const sg=n=>`${n>0?'+':''}${fmt(n)}`;
  const D=x=>{x=Math.round(Number(x)||0);const h=Math.floor(x/60),m=x%60;return h?`${h}시간${m?' '+m+'분':''}`:`${m}분`;};

  /* --- 목표 표시 문구 (공통) --- */
  window.goalLine=function(kind,v,t,u){
    const has=v!==null&&v!==undefined&&v!==''&&isFinite(Number(v))&&(kind!=='acc'||Number(v)>0)&&(kind!=='time'||Number(v)>0);
    t=Number(t)||0;u=u||'';
    if(kind==='time'){if(!has)return t?`목표 ${D(t)}`:'';return `기록 ${D(v)}`;}
    const w=kind==='acc'?'누적':'기록';
    if(!has)return t?`목표 ${fmt(t)}${u}`:'';
    return t?`${w} ${fmt(v)} / ${fmt(t)}${u}`:`${w} ${fmt(v)}${u}`;
  };
  function rtGoal(r){
    if(!r||r.tpl)return null;
    const log=getLifeDayLogs().find(x=>x.routineId===r.id),lt=typeof ltOf==='function'?ltOf(r):'';
    if(r.type==='count')return goalLine('acc',Number(log?.value)||0,r.target,r.unit||'개');
    if(lt==='numeric'){let v=null;try{v=dailyCareNumericValue(lifeLogKey(),ltDefId(r.id));}catch(e){}return goalLine('rec',v,r.target,r.ltUnit||'');}
    if(lt==='mood'){try{const a=oneOffLogsOn(lifeLogKey(),ltDefId(r.id)).map(o=>MOOD_LABELS[o.x.value]||'').filter(Boolean);return a.length?a.join(' · '):'';}catch(e){return null;}}
    if(r.type==='time'&&!lt){let m=Number(log?.duration)||0;if(!m&&r.range){try{const g=rtRangeGet(r.id);if(g){const t=x=>{const[a,b]=x.split(':').map(Number);return a*60+b;};m=(t(g.end)-t(g.start)+1440)%1440;}}catch(e){}}
      return goalLine('time',m,r.target,'분');}
    return null;
  }
  lgWrap('lifeMetaHTML',700272,function(lm){return function(r){
    try{if(r&&!timerElapsedForRoutine(r.id)&&!isMealFreeRoutine(r)){const g=rtGoal(r);if(g!==null)return g?`<div class="lifeRoutineMeta">${E(g)}</div>`:'';}}catch(e){}
    return lm.apply(this,arguments);
  };});

  /* --- 숫자(수치 · 단계): 기록한 뒤 다시 누르면 기록 창을 바로 --- */
  let LT=null,SH=null;
  lgWrap('handleRoutineRowTap',700279,function(tap){return function(ev,id){
    const r=loadLifeRoutines().find(x=>x.id===id),lt=r&&typeof ltOf==='function'?ltOf(r):'';
    if(lt==='numeric'||lt==='mood'){LT={id,kind:lt,r};try{return tap.apply(this,arguments);}finally{setTimeout(()=>{LT=null;},0);}}
    return tap.apply(this,arguments);
  };});
  const sr=showRoutineActionSheet;showRoutineActionSheet=function(title,actions,opts){
    if(LT){const f=LT,re=f.kind==='numeric'?/수정|고치기/:/추가/,a=(actions||[]).find(x=>x&&re.test(String(x.label||''))&&!(f.kind==='numeric'&&/추가/.test(x.label)));
      if(a){LT=null;SH={title,actions,opts,f};a.run();setTimeout(()=>ltDeco(f),90);return;}}
    return sr.apply(this,arguments);
  };
  function ltDeco(f){
    const mid=f.kind==='numeric'?'dailyCareNumericModal':'oneOffLogModal',m=$(mid);if(!m||m.classList.contains('hide'))return;
    const sheet=m.querySelector('.lifeSheet')||m;sheet.querySelectorAll('.ltDeco').forEach(x=>x.remove());
    const head=sheet.querySelector('.ipHd,.lifeSheetHead');
    const del=f.kind==='numeric'?{run:()=>{Promise.resolve(dcClearNumeric(ltDefId(f.id))).then(()=>{try{ltSync([lifeLogKey()]);renderLifeGuide();}catch(e){}});}}:null;
    let top='';
    if(f.kind==='numeric'){let v=null;try{v=dailyCareNumericValue(lifeLogKey(),ltDefId(f.id));}catch(e){}const u=f.r.ltUnit||'',t=Number(f.r.target)||0;
      top=`<div class="cmNow ltDeco"><span>기록</span><b>${E(fmt(v))}</b><em>${t?` / ${E(fmt(t))}${E(u)}`:E(u)}</em></div>`;}
    else{const items=(SH&&SH.actions||[]).filter(x=>x&&x.kind!=='primary'&&x.kind!=='danger').map(x=>String(x.label||'').replace(/^수정 · /,''));
      top=`<div class="cmNow ltDeco ltMood"><span>오늘</span><b>${E(items.join(' · ')||'-')}</b></div>`;}
    if(head)head.insertAdjacentHTML('afterend',top);else sheet.insertAdjacentHTML('afterbegin',top);
    /* 수치 수정 창: 빠른 입력 캡슐 4개 (1202-15) */
    if(f.kind==='numeric')try{const inp=[...sheet.querySelectorAll('input')].find(x=>(x.type==='number'||x.inputMode==='decimal')&&x.offsetParent!==null);
      if(inp&&window.lgQuickFill){const q=document.createElement('div');q.className='rasQuick ltDeco';(inp.closest('.dailyCarePopupInputWrap,.routineInputUnitRow')||inp).after(q);lgQuickFill(q,inp,lgQuickSteps(Number(f.r.target)||0,false),f.r.ltUnit||'');}}catch(e){console.warn(e);}
    const act=sheet.querySelector('.lifeActions');
    const link=document.createElement('div');link.className='cmFix ltDeco';
    const hasDel=[...sheet.querySelectorAll('.lifeActions button')].some(b=>/삭제|지우기/.test(b.textContent)&&!b.classList.contains('hide')&&b.offsetParent!==null);
    if(f.kind==='numeric'&&del&&!hasDel){link.innerHTML='<button type="button">기록 지우기</button>';link.firstChild.onclick=()=>{m.querySelector('.dailyCarePopupCancel,.lifeClose')?.click();del.run();};}
    else if(f.kind==='mood'&&SH){link.innerHTML='<button type="button">기록 수정 ›</button>';const s=SH;link.firstChild.onclick=()=>{m.querySelector('.dailyCarePopupCancel,.lifeClose')?.click();sr(s.title,s.actions,s.opts);};}
    if(link.firstChild){if(act)act.before(link);else sheet.appendChild(link);}
    const mo=new MutationObserver(()=>{if(m.classList.contains('hide')){sheet.querySelectorAll('.ltDeco').forEach(x=>x.remove());mo.disconnect();}});mo.observe(m,{attributes:true,attributeFilter:['class']});
  }

  /* --- 시작~끝 기록 창: 다른 기록 창과 같은 모양 (기록 창을 그대로 씀) --- */
  rmRangeOpen=function(title,init,onSave,opt){
    opt=opt||{};
    const now=new Date(),hh=n=>String(n).padStart(2,'0');
    const s=init&&init.start||`${hh(Math.max(0,now.getHours()-1))}:00`,e=init&&init.end||`${hh(now.getHours())}:${hh(now.getMinutes())}`;
    openRoutineInputSheet({mode:'range',id:opt.id||'',title,hint:'',value:'',dateKey:opt.dateKey});
    const wrap=$('routineInputWrap');if(!wrap)return;
    wrap.innerHTML=`<div class="rgRow"><label class="rgF"><span>${E(opt.sl||'시작')}</span><input type="time" id="rmRS" class="routineInputField" value="${s}"></label><label class="rgF"><span>${E(opt.el||'끝')}</span><input type="time" id="rmRE" class="routineInputField" value="${e}"></label></div>
      <div class="rgSum" id="rmRSum"></div>${init&&!opt.noDel?'<div class="cmFix"><button type="button" id="rgDel">기록 지우기</button></div>':''}<input type="hidden" id="routineInputValue">`;
    window._rmRangeCb=onSave;
    const upd=()=>{const v=rmRangeVal();$('rmRSum').textContent=v?D(v.minutes)+(opt.goal?` · 목표 ${D(opt.goal)}`:''):'';};
    wrap.querySelectorAll('input[type=time]').forEach(x=>x.addEventListener('input',upd));upd();
    const del=$('rgDel');if(del)del.onclick=()=>{closeRoutineInputSheet();onSave&&onSave(null);};
    const h=$('routineInputHint');if(h)h.textContent='';
    setTimeout(()=>{try{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();}catch(e){}},40);
  };
  rmRangeClose=function(){closeRoutineInputSheet();};
  lgOn('saveRoutineInputSheet',700330);
  /* 루틴 · 데일리케어에서 부를 때 아이콘이 보이게 id 넘김 */
  const ro=rmRangeOpen;
  lgWrap('handleRoutineRowTap',700329,function(tap2){return function(ev,id){
    if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,a'))return tap2.apply(this,arguments);
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&r.range){ro(r.name,rtRangeGet(id),v=>rtRangeSave(id,v),{id,sl:r.rsl||'',el:r.rel||'',goal:Number(r.target)>0?Number(r.target):0});return;}
    return tap2.apply(this,arguments);
  };});

  /* --- 누적 기록: 다른 시간대에도 보이기 --- */
  let edAlso=null;
  const isAdd=()=>{try{return RMS&&RMS.cat==='rt'&&rmKey(RMS.m,RMS.s)==='num.add';}catch(e){return false;}};
  function alsoVis(){
    const sel=$('rBlock'),h=$('rAlsoBox');if(!sel||!h)return;const on=isAdd();
    h.classList.toggle('hide',!on);const ss=sel.closest('.subSel')||sel;ss.classList.toggle('rAlsoHid',on);
  }
  function alsoMount(id){
    const sel=$('rBlock');if(!sel)return;
    const field=sel.closest('.subSel')?.parentElement||sel.parentElement;
    let h=$('rAlsoBox');if(!h){h=document.createElement('div');h.id='rAlsoBox';h.className='rAlso';field.appendChild(h);}
    const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
    edAlso=new Set([sel.value].concat(rt&&Array.isArray(rt.alsoBlocks)?rt.alsoBlocks:[]).filter(Boolean));
    const opts=()=>[...sel.options].map(o=>[o.value,String(o.textContent||'').split(' · ')[0].trim()]);
    const pick=k=>{
      if(k==='free'){edAlso=new Set(['free']);}
      else{edAlso.delete('free');if(edAlso.has(k)){if(edAlso.size>1)edAlso.delete(k);}else edAlso.add(k);}
      const first=opts().map(o=>o[0]).find(v=>edAlso.has(v));
      if(first&&sel.value!==first){sel.value=first;sel.dispatchEvent(new Event('change',{bubbles:true}));}
      draw();
    };
    function draw(){h.innerHTML=`<div class="rAlsoChips">${opts().map(([v,n])=>`<button type="button" class="${edAlso.has(v)?'on':''}" data-b="${E(v)}">${E(n)}</button>`).join('')}</div><div class="rAlsoNote">여러 시간대를 고르면 모두에 보이고 합계는 하나예요</div>`;
      h.querySelectorAll('[data-b]').forEach(x=>x.onclick=()=>pick(x.dataset.b));}
    draw();alsoVis();
  }
  try{const rr=rmRender;rmRender=function(){const r=rr.apply(this,arguments);try{alsoVis();}catch(e){}return r;};}catch(e){}
  lgWrap('openRoutineModal',700370,function(om){return function(id){const r=om.apply(this,arguments);setTimeout(()=>{try{if(!$('routineModal')?.classList.contains('hide'))alsoMount(id);}catch(e){}},360);return r;};});
  lgWrap('saveRoutineFromModal',700371,function(svm){return function(){
    const editId=$('rId')?.value||'',before=new Set(loadLifeRoutines().map(x=>x.id)),a=edAlso?[...edAlso]:null;
    const r=svm.apply(this,arguments);
    try{if(a){const L=loadLifeRoutines(),t=editId?L.find(x=>x.id===editId):L.find(x=>!before.has(x.id));if(t){const x=a.filter(b=>b!==t.block&&b!=='free');if(t.type==='count'&&x.length&&t.block!=='free')t.alsoBlocks=x;else delete t.alsoBlocks;saveLifeRoutines(L);}}}catch(e){}
    return r;
  };});
  function alsoRender(){
    const g=$('lifeGuide');if(!g)return;g.querySelectorAll('.lifeRoutine.rAlsoCopy').forEach(x=>x.remove());
    loadLifeRoutines().filter(r=>r.type==='count'&&Array.isArray(r.alsoBlocks)&&r.alsoBlocks.length&&r.enabled!==false).forEach(r=>{
      const src=g.querySelector(`.lifeRoutine[data-routine-id="${CSS.escape(r.id)}"]:not(.rAlsoCopy)`);if(!src)return;
      r.alsoBlocks.forEach(b=>{const sec=g.querySelector(`.lifeBlock[data-lbid="${CSS.escape(b)}"]`);if(!sec)return;
        const body=[...sec.children].filter(c=>c.tagName==='DIV'&&!c.classList.contains('lifeBlockHead')&&!c.classList.contains('lbPeek')).pop();if(!body)return;
        body.querySelectorAll(':scope>.lifeBlockHint').forEach(x=>{if(/정해진 기본 일정이 없어요/.test(x.textContent))x.remove();});
        const c=src.cloneNode(true);c.classList.add('rAlsoCopy');c.dataset.block=b;c.querySelector('.todayDragHandle')?.remove();body.appendChild(c);
        const info=sec.querySelector('.lbInfo');if(info&&info.firstChild&&info.firstChild.nodeType===3){const m=/^(\d+)\/(\d+)/.exec(info.firstChild.nodeValue);if(m){const done=src.querySelector('.lifeCheck.done')?1:0;info.firstChild.nodeValue=`${Number(m[1])+done}/${Number(m[2])+1}`;}}
      });
    });
  }
  lgWrap('renderLifeGuide',700389,function(rg){return function(){const r=rg.apply(this,arguments);try{alsoRender();}catch(e){}return r;};});
  try{alsoRender();}catch(e){}

  /* --- 빠른 버튼 편집: 고른 버튼 / 추천 + 직접 한 줄 --- */
  window.qbEd=function(host,vals,unit,onChange){
    vals=(vals||[]).slice();
    const put=a=>{vals=[...new Set(a)].sort((x,y)=>x-y);onChange(vals.slice());draw();};
    function draw(){
      const u=unit(),sug=ufQuickSuggest(u).flatMap(n=>[n,-n]).filter(n=>!vals.includes(n));
      host.innerHTML=`<div class="qb2"><div class="qb2Lab">빠른 버튼</div>
        <div class="qb2On">${vals.length?vals.map(n=>`<span class="qb2Chip">${sg(n)}${E(u)}<button type="button" data-d="${n}" aria-label="${sg(n)} 빼기">×</button></span>`).join(''):'<span class="qb2Empty">아래에서 골라 주세요</span>'}</div>
        <div class="qb2Add">${sug.map(n=>`<button type="button" data-a="${n}">${sg(n)}</button>`).join('')}<span class="qb2In"><input type="number" step="any" inputmode="decimal" placeholder="직접"><button type="button" class="qbAdd" aria-label="추가">+</button></span></div></div>`;
      host.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>put(vals.filter(x=>x!==Number(b.dataset.d))));
      host.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>put(vals.concat([Number(b.dataset.a)])));
      const ni=host.querySelector('.qb2In input');const add=()=>{const n=Number(String(ni.value).replace(',','.'));if(Number.isFinite(n)&&n!==0)put(vals.concat([n]));};
      host.querySelector('.qbAdd').onclick=add;ni.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add();}};
    }
    draw();host._redraw=draw;
  };

  /* --- 메모 틀: 기본 칸도 순서 바꾸기, 추가 칸 표시는 '칸 이름 값' --- */
  const isX=f=>f&&f.x;
  const isWho=f=>f&&!f.x&&f.label==='누구랑';
  const whoLast=a=>{const w=a.filter(isWho);return w.length?a.filter(f=>!isWho(f)).concat(w):a;};
  const xFmt=(f,v)=>{if(f.type==='multi'||f.type==='people')return (Array.isArray(v)?v:[]).filter(Boolean).join(' · ');if(f.type==='time')return (Array.isArray(v)?v:[]).filter(Boolean).join(' ');return String(v||'').trim();};
  const F0=mtFormat;mtFormat=function(t,raw){
    if(!t||!t.m||!t.fields.some(isX))return F0.apply(this,arguments);
    const base={...t,fields:t.fields.map(f=>isX(f)?{...f,x:0,label:'\u0000'+f.label}:f)};
    const o=F0.call(this,base,String(raw||'').split(/\s*\|\s*/).filter(s=>!t.fields.some(f=>isX(f)&&s.startsWith(String(f.label)+':'))).join(' | '));
    try{const v=tplParse(t,raw);const ex=t.fields.map((f,i)=>{if(!isX(f))return '';const s=xFmt(f,v[i]);return s||''; /* 1216: 추가 칸은 칸 이름 없이 내용만 */}).filter(Boolean);if(ex.length){const m=/^(.*?)\s+(with\s+.+)$/.exec(o.left||'');const core=m?m[1]:o.left,who=m?m[2]:'';o.left=[core].concat(ex).filter(Boolean).join(' | ')+(who?' '+who:'');}}catch(e){}
    return o;
  };
  const I0=mtInfer;mtInfer=function(t){const s=I0.apply(this,arguments);try{s.order=t&&t.m?t.fields.map(f=>f.label):null;}catch(e){}return s;};
  const M0=mtFields;mtFields=function(s){
    const o=M0.apply(this,arguments);
    try{if(o&&s&&Array.isArray(s.order)){const idx=l=>s.order.indexOf(l);const known=o.fields.filter(f=>idx(f.label)>=0).sort((a,b)=>idx(a.label)-idx(b.label));const res=known.slice();
      o.fields.forEach((f,i)=>{if(idx(f.label)<0)res.splice(Math.min(i,res.length),0,f);});o.fields=res;}if(o)o.fields=whoLast(o.fields);}catch(e){}
    return o;
  };
  /* 언제 · 어디서가 붙어 있을 때만 한 줄, 순서대로 35 : 65 */
  lgOn('tplRender',700425);
  /* 저장된 메모 틀: 누구랑을 맨 끝으로 (읽기·저장은 칸 이름으로 해서 기록에는 영향 없음) */
  try{const all=tplLoadAll();Object.keys(all).forEach(id=>{const t=tplGet(id);if(!t||!t.m)return;const f=whoLast(t.fields);if(f.some((x,i)=>x!==t.fields[i]))tplSet(id,{...t,fields:f});});}catch(e){}
  /* 칸 직접 고치기 */
  /* 칸 종류 넷: 태그(여러 개) · 선택(하나) · 자유 · 시간 (2026-12-02 1202-4) */
  const TY=[['multi','태그','여러 개 골라 담아요','사과 · 요거트'],['pick','선택','하나만 골라요','집'],['text','자유','자유롭게 적어요','한 줄 메모'],['time','시간','시각을 적어요','19:00']];
  try{TPL_TYPES.multi='태그';TPL_TYPES.pick='선택';TPL_TYPES.text='자유';}catch(e){}
  const tyName=k=>(TY.find(x=>x[0]===k)||[k,k==='people'?'함께':k])[1];
  tplEdRender=function(){
    const el=$('tplEdRoot');if(!el||!tplEd)return;
    if(tplEd.m===undefined||tplEd.v2===undefined){const cur=tplGet(tplEd.rid);tplEd.m=!!(cur&&cur.m);tplEd.v2=1;if(tplEd.m)tplEd.fields=cur.fields.map(f=>({...f}));}
    if(tplEd.m)tplEd.fields=whoLast(tplEd.fields);
    const fs=tplEd.fields,isItem=tplEd.m&&fs.some(f=>!isX(f)&&f.label==='항목');
    const lastI=tplEd.m&&fs.some(isWho)?fs.length-2:fs.length-1;
    const mv=(i,d)=>`<button type="button" onclick="tplEdMove(${i},${d})" aria-label="${d<0?'위로':'아래로'}"${(d<0&&i===0)||(d>0&&i===lastI)?' disabled':''}>${d<0?'↑':'↓'}</button>`;
    const typeSel=(f,i)=>{const opts=TY.map(x=>x.slice(0,2));if(f.type==='people')opts.push(['people','함께']);
      return `<select class="te2Type" onchange="tplEd.fields[${i}].type=this.value;tplEdRender()">${opts.map(([k,n])=>`<option value="${k}"${f.type===k?' selected':''}>${n}</option>`).join('')}</select>`;};
    const rows=fs.map((f,i)=>{
      if(f.type==='bar')return `<div class="te2Row te2Bar"><span>구분선 |</span>${mv(i,-1)}${mv(i,1)}<button type="button" onclick="tplEd.fields.splice(${i},1);tplEdRender()" aria-label="빼기">×</button></div>`;
      if(tplEd.m&&isWho(f))return `<div class="te2Row te2Fix"><span class="te2Nm">누구랑</span><span class="te2Tag">늘 맨 끝</span><i></i><i></i><i></i></div>`;
      if(tplEd.m&&!isX(f))return `<div class="te2Row te2Fix"><span class="te2Nm">${E(isItem&&f.label==='내용'?'태그':isItem&&f.label==='항목'?'분류':f.label)}</span><span class="te2Tag">기본</span>${mv(i,-1)}${mv(i,1)}<i></i></div>`;
      return `<div class="te2Row"><input value="${E(f.label||'')}" maxlength="12" placeholder="칸 이름" oninput="tplEd.fields[${i}].label=this.value.replace(/[|:]/g,'')">${typeSel(f,i)}${mv(i,-1)}${mv(i,1)}<button type="button" onclick="tplEd.fields.splice(${i},1);tplEdRender()" aria-label="빼기">×</button></div>`;}).join('');
    const mine=Object.keys(tplLoadAll()).filter(id=>id!==tplEd.rid&&tplGet(id)&&tplItemName(id));
    const others=tplOthers(tplEd.rid).filter(r=>r.id!==tplEd.rid);
    el.innerHTML=`<div class="routineInputCard tplEdCard te2" role="dialog" aria-modal="true">
      <div class="routineActionTitle">${E(tplEd.name)} 기록 칸</div>
      ${tplEd.m?'<div class="te2Note">기본 칸은 세부 · 함께 적기에서 넣고 빼요. 순서는 여기서 바꿔요.</div>':''}
      <div class="te2List">${rows}</div>
      <div class="te2Adds"><button type="button" onclick="tplEd.fields.push(${tplEd.m?"{type:'multi',label:'',x:1}":"{type:'multi',label:''}"});tplEdRender()">+ 칸 추가</button>${tplEd.m?'':`<button type="button" onclick="tplEd.fields.push({type:'bar'});tplEdRender()">+ 구분선</button>`}</div>
      ${prevHTML()}
      <div class="te2Kinds">${TY.map(([k,n,d,x])=>`<div><b>${n}</b><span>${d}</span><em>${x}</em></div>`).join('')}</div>
      ${mine.length?`<button type="button" class="te2Fold" onclick="tplEd.mineOpen=!tplEd.mineOpen;tplEdRender()">내가 만든 모양 가져오기 <i>${tplEd.mineOpen?'▴':'▾'}</i></button>${tplEd.mineOpen?`<div class="te2Mine">${mine.map(id=>`<button type="button" onclick="tplEd.m=false;tplEd.fields=JSON.parse(JSON.stringify(tplGet('${id}').fields)).map(f=>{const g={...f};delete g.x;return g;});tplEdRender()"><b>${E(tplItemName(id))}</b><small>${E(tplLastText(id)||tplGet(id).fields.filter(f=>f.type!=='bar').map(f=>f.label).join(' · '))}</small></button>`).join('')}</div>`:''}`:''}
      ${others.length?`<button type="button" class="te2Fold" onclick="tplEd.share=!tplEd.share;tplEdRender()">다른 활동에도 쓰기${tplEd.also.size?` (${tplEd.also.size})`:''} <i>${tplEd.share?'▴':'▾'}</i></button>${tplEd.share?`<div class="tplChips">${others.map(r=>`<button type="button" class="tplChip${tplEd.also.has(r.id)?' on':''}" onclick="tplEd.also.has('${r.id}')?tplEd.also.delete('${r.id}'):tplEd.also.add('${r.id}');tplEdRender()">${E(r.name)}</button>`).join('')}</div>`:''}`:''}
      <div class="routineInputActions"><button type="button" onclick="tplEdClear()">${tplGet(tplEd.rid)?'틀 없이 쓰기':'취소'}</button><button type="button" class="primary" onclick="tplEdSave()">저장</button></div>
    </div>`;
  };
  function prevHTML(){
    try{
      const fs=tplEd.fields.filter(f=>f.type!=='bar'),t={...(tplGet(tplEd.rid)||{}),fields:fs,m:tplEd.m?1:0};
      const S={'태그':['산책'],'항목':'운동','내용':['스쿼트'],'메모':'메모','언제':['19:00'],'어디서':'집','누구랑':['최준']};
      const vals={};fs.forEach((f,i)=>{const l=String(f.label||'').trim();
        if(!isX(f)&&S[l]!==undefined){vals[i]=S[l];return;}
        const nm=l||tyName(f.type);
        vals[i]=f.type==='time'?['20:00']:(f.type==='multi'||f.type==='people')?[t.m?'예시':nm+' 예시']:(t.m?'예시':nm+' 예시');});
      const raw=tplCompose(t,vals);
      let L=raw,R='';if(t.m){const o=mtFormat(t,raw);L=o.left||'';R=o.right||'';}
      return `<div class="te2Prev"><div class="te2PrevT">목록 · 캘린더에서는 이렇게 보여요</div><div class="te2PrevRow"><b>${E(tplEd.name)}</b><div class="te2PrevM"><span>${E(L)}</span>${R?`<span>${E(R)}</span>`:''}</div></div></div>`;
    }catch(e){return '';}
  }
  tplEdMove=function(i,d){const a=tplEd.fields,j=i+d;if(j<0||j>=a.length||(tplEd.m&&(isWho(a[i])||isWho(a[j]))))return;[a[i],a[j]]=[a[j],a[i]];tplEdRender();};
  const S0=tplEdSave;tplEdSave=function(){
    if(!tplEd||!tplEd.m||!tplEd.v2)return S0.apply(this,arguments);
    const cur=tplGet(tplEd.rid)||{};
    const fs=whoLast(tplEd.fields).filter(f=>f.type!=='bar').map(f=>isX(f)?{type:f.type,label:String(f.label||'').trim()||tyName(f.type),x:1}:f);
    const rid=tplEd.rid,also=[...tplEd.also],t={...cur,fields:fs};
    tplSet(rid,t);also.forEach(id=>tplSet(id,JSON.parse(JSON.stringify(t))));
    tplEdClose();tplMount(rid);appToast('기록 칸을 저장했어요');
  };
  /* --- 프리타임 · 퀵로그 아래 캡슐도 같은 문구 (데일리케어 카드는 예전 모양 그대로) --- */
  const ft=ftTodayChips;ftTodayChips=function(){
    const r=ft.apply(this,arguments);
    try{const rs=loadLifeRoutines();document.querySelectorAll('.ftTodayLogs .olChip').forEach(c=>{const m=/handleRoutineRowTap\(null,'([^']+)'\)/.exec(c.getAttribute('onclick')||'');const rt=m&&rs.find(x=>x.id===m[1]);if(!rt)return;const g=rtGoal(rt);if(g){const sp=c.querySelector('span');if(sp)sp.textContent=g;}});}catch(e){}
    return r;
  };
  const qi=quickLogItems;quickLogItems=function(k,cal){
    const items=qi.apply(this,arguments);
    try{loadOneOffDefinitions().filter(d=>d.type==='numeric').forEach(d=>{const dd=normalizeDailyCareDefinition(dailyCareDef(d.id)||d);const pt=dailyCareStoredPoint(dd,k);if(!(pt.recorded&&Number.isFinite(pt.value)))return;
      const old=`${formatDailyCareNumber(pt.value)}${d.unit||''}`,it=items.find(x=>x.n===qlName(d)&&x.t===old);if(it)it.t=goalLine('rec',pt.value,dd.target,d.unit||dd.unit||'');});}catch(e){}
    return items;
  };
  try{ftTodayChips();renderOneOffTodayLogs();}catch(e){}
})();


/* ===== 입력창 정리 (2026-12-02)
   - 일상 루틴: '시작~끝'(시간)과 '누적 기록'(숫자)은 새로 고르지 않음 (이미 그런 항목은 그대로 열림) · 데일리케어는 그대로
   - 수치 입력칸의 '값 입력' 글씨 없앰
   - 폰 아래 바(내비게이션 바)에 편집 창 버튼이 가리지 않게: 앱이 바 높이를 알려 주면 --navb 로 씀 ===== */
(function(){
  try{const d=RM_S.time.find(x=>x[0]==='dur');if(d)d[2]='타이머 · 몇 분';}catch(e){}
  try{const al=rmAllowed;rmAllowed=function(cat,m,s){
    if(cat==='rt'&&m==='num'&&s==='add'&&!(RMS&&RMS.cat==='rt'&&RMS.m==='num'&&RMS.s==='add'))return false;
    return al.apply(this,arguments);};}catch(e){}
  try{const i=document.getElementById('dailyCareNumericPopupInput');if(i)i.placeholder='';}catch(e){}
  try{const o=openCustomDailyCareNumericPopup;openCustomDailyCareNumericPopup=function(){const r=o.apply(this,arguments);try{document.getElementById('dailyCareNumericPopupInput').placeholder='';}catch(e){}return r;};}catch(e){}
  /* 내비게이션 바 높이 */
  const setNav=px=>{const n=Math.max(0,Math.round(Number(px)||0));document.documentElement.style.setProperty('--navb',n+'px');window.__lgNavV=n;};
  window.__lgNav=setNav;
  try{if(window.LogonlyUi&&typeof LogonlyUi.navInset==='function')setNav(LogonlyUi.navInset());}catch(e){}
  setTimeout(()=>{try{if(window.LogonlyUi)setNav(LogonlyUi.navInset());}catch(e){}},1200);
})();


/* ===== 다시 눌렀을 때 창 한 모양 (2026-12-02)
   - 아래 한 줄: [삭제(빨간 글자)] [취소] [고치기 · 더하기 · 기록 추가 같은 큰 버튼]
   - '체크 해제'·'지우기'는 '삭제'로, '닫기'는 '취소'로
   - 다른 할 일(예: 고치기)은 큰 버튼 위 작은 글자
   - 단계 기록: 다시 누르면 마지막 기록을 바로 고치기(추가 없음)
   - 일상 루틴: 시간의 '훈련 타이머'도 새로 고르지 않음 ===== */
(function(){
  const $=id=>document.getElementById(id);
  try{const al=rmAllowed;rmAllowed=function(cat,m,s){
    if(cat==='rt'&&m==='time'&&s==='train'&&!(RMS&&RMS.cat==='rt'&&RMS.m==='time'&&RMS.s==='train'))return false;
    return al.apply(this,arguments);};}catch(e){}

  /* 단계 기록(일상 루틴): 다시 누르면 마지막 기록 고치기 */
  lgOn('handleRoutineRowTap',700525);
  lgOn('toggleLifeRoutine',700526);

  /* 폰 아래 바: 화면이 바뀔 때마다 다시 물어봄 */
  const ask=()=>{try{if(window.LogonlyUi&&typeof LogonlyUi.navInset==='function'&&window.__lgNav)__lgNav(LogonlyUi.navInset());}catch(e){}};
  window.addEventListener('resize',()=>setTimeout(ask,80));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(ask,200);});
  [300,1500,4000].forEach(t=>setTimeout(ask,t));
})();


/* ===== 다시 눌렀을 때 창 (메모 · 시간 등, 수치 · 단계 빼고) (2026-12-02)
   1줄 기록한 값 / 2줄 [수정] / 3줄 추가(시간은 타이머 이어서) · 삭제(빨강) / 4줄 닫기 — 모두 가운데
   - 삭제는 늘 한 번 더 물어봄
   - 식사 기록에 넣기는 메모 세부가 '태그 기록'일 때만 (이미 켠 항목은 그대로 보임)
   - 시간 목록 표시: 목표 30분 → 기록 20분 ===== */
(function(){
  const $=id=>document.getElementById(id);
  const ASK='이 기록을 삭제할까요?';
  /* 삭제 확인: 바깥에서 한 번 물었으면 안쪽 확인은 건너뜀 */
  const ac=appConfirm;appConfirm=function(){if(window.__noAsk)return Promise.resolve(true);return ac.apply(this,arguments);};
  window.askDel=async function(fn){if(!(await appConfirm(ASK,{danger:true,ok:'삭제'})))return false;window.__noAsk=true;try{await fn();}finally{window.__noAsk=false;}return true;};
  try{const d=deleteOneOffLog;deleteOneOffLog=async function(){if(!window.__noAsk&&!(await appConfirm(ASK,{danger:true,ok:'삭제'})))return;window.__noAsk=true;try{return await d.apply(this,arguments);}finally{window.__noAsk=false;}};}catch(e){}

  /* 메모 기록 한 줄: 태그 '태그 | 어디서' · 항목 '항목 | 태그 | 어디서' · 자유 '내용 | 어디서'
     (시간 · 추가 칸은 안 보임. 틀이 없는 예전 메모는 적은 그대로) */
  function memoLine(rid,text,log,first){
    const raw=String(text||'').trim(),t=tplGet(rid);if(!t||!t.m)return raw;
    const v=tplParse(t,raw),g=l=>{const i=t.fields.findIndex(f=>!f.x&&f.label===l);return i<0?undefined:v[i];};
    const arr=x=>(Array.isArray(x)?x:(x?[x]:[])).map(y=>String(y).trim()).filter(Boolean);
    let parts;
    if(t.mk==='tag')parts=[arr(g('태그')).join(' · ')];
    else if(t.mk==='item')parts=[String(g('항목')||'').replace(/_/g,' ').trim(),arr(g('내용')||g('태그')).join(' · ')];
    else parts=[String(g('메모')||'').trim()];
    parts.push(String(g('어디서')||'').trim()||(first&&log?String(log.place||'').trim():''));
    /* 누구랑은 상자에 안 보임 (2026-12-02 1202-3 다시) */
    return parts.filter(Boolean).join(' | ')||raw;
  }
  window.lgMemoLine=memoLine;
  /* 기록이 있는 일상 루틴을 다시 눌렀을 때: [기록 상자 = 수정] / 추가 · 삭제 / 닫기 */
  function tidy(){
    const sheet=$('routineActionSheet'),card=sheet&&sheet.querySelector('.routineActionCard'),box=$('routineActionButtons');
    if(!card||!box||!box.classList.contains('rasNew'))return;
    const main=box.querySelector(':scope>.rasMain'),lb=box.querySelector(':scope>.rasLinks');
    const all=[main].concat(lb?[...lb.querySelectorAll('button')]:[]).filter(Boolean);
    const isDel=b=>b.classList.contains('danger')||/삭제|해제|지우기/.test(b.textContent);
    const isEdit=b=>/고치기|수정/.test(b.textContent);
    const edit=all.find(b=>isEdit(b)&&!isDel(b)),dels=all.filter(isDel),adds=all.filter(b=>b!==edit&&!isDel(b));
    if(main)main.remove();if(lb)lb.remove();
    const rt=window.__reTap&&loadLifeRoutines().find(x=>x.id===window.__reTap);
    /* 메모 기록: 상자 글은 '내용 | 어디서 with 누구랑' 모양으로 (2026-12-02 1202-3) */
    const sumEl=box.querySelector(':scope>.rasSum');
    if(rt&&rt.type==='free'&&sumEl){try{const log=getLifeDayLogs().find(x=>x.routineId===rt.id);const ls=freeLogEntries(log).map((e,k)=>memoLine(rt.id,e,log,k===0)).filter(Boolean);if(ls.length)sumEl.textContent=ls.join('\n');}catch(e){}}
    /* 기록 상자 = 수정 버튼 (누르면 수정, 따로 있던 수정 버튼은 없앰) (2026-12-02 1202-6) */
    const PEN='<span class="rasSumTx"></span><span class="rasPen" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg></span>';
    const mkBox=(txt,fn)=>{const b=document.createElement('button');b.type='button';b.className='rasSum rasSumBtn';b.innerHTML=PEN;b.querySelector('.rasSumTx').textContent=txt;b.setAttribute('aria-label','수정 · '+txt);b.onclick=fn;return b;};
    /* 메모 기록이 여러 개면 상자도 여러 개, 상자마다 그 기록만 수정 (2026-12-02 1202-14) */
    let ents=[];if(rt&&rt.type==='free'){try{const log=getLifeDayLogs().find(x=>x.routineId===rt.id);ents=freeLogEntries(log).map((e,k)=>({e,k,t:memoLine(rt.id,e,log,k===0)}));}catch(e){}}
    if(edit&&sumEl&&ents.length>1){
      const wrap=document.createElement('div');wrap.className='rasSums';
      ents.forEach(x=>wrap.appendChild(mkBox(x.t||x.e,()=>{closeRoutineActionSheet();openRoutineInputSheet({mode:'free',id:rt.id,title:rt.name,hint:'기록 수정 · 비우면 삭제',value:x.e,entryIndex:x.k});})));
      sumEl.replaceWith(wrap);}
    else if(edit&&sumEl){sumEl.replaceWith(mkBox(sumEl.textContent,()=>edit.click()));}
    else if(edit){edit.className='rasEdit';edit.textContent='수정';const w=document.createElement('div');w.className='rasL2';w.appendChild(edit);box.appendChild(w);}
    const r3=document.createElement('div');r3.className='rasL3';
    /* 일상루틴 메모 기록은 한 항목에 하루 하나: 추가 없음 (태그 기록과 같게). 프리타임은 추가 있음 (1202-14) */
    if(rt&&rt.type==='free'&&rt.block!=='free')[...adds].forEach(b=>{if(/추가/.test(b.textContent)){adds.splice(adds.indexOf(b),1);b.remove();}});
    adds.forEach(b=>{b.className='rasTxt';b.textContent=b.textContent.replace(/\s*›$/,'').replace(/^기록 추가$|^새 기록 추가$/,'추가').trim();r3.appendChild(b);});
    dels.forEach(b=>{const run=b.onclick;b.className='rasTxt rasRed';b.textContent='기록 삭제';b.onclick=()=>{closeRoutineActionSheet();
      /* 기록이 여러 개면 지울 기록을 고름 (1215) */
      if(ents.length>1&&rt&&typeof lgDelPick==='function'){lgDelPick(rt.name,ents.map(x=>x.t||x.e),idx=>{
        if(idx.length>=ents.length){window.__noAsk=true;try{run&&run.call(b);}finally{window.__noAsk=false;}return;}
        const all=loadLifeLogs(),k=lifeLogKey(),log=(all[k]||[]).find(x=>x&&x.routineId===rt.id);if(!log)return;
        const rem=freeLogEntries(log).filter((e,j)=>!idx.includes(j));log.memo=rem[0]||'';if(rem.length>1)log.extra=rem.slice(1);else delete log.extra;
        saveLifeLogs(all);try{ltSync([k]);}catch(e){}try{render();}catch(e){}});return;}
      askDel(()=>run&&run.call(b));};r3.appendChild(b);});
    if(r3.children.length)box.appendChild(r3);
    const c=document.createElement('button');c.type='button';c.className='rasTxt rasClose';c.textContent='닫기';c.onclick=()=>closeRoutineActionSheet();
    const r4=document.createElement('div');r4.className='rasL4';r4.appendChild(c);box.appendChild(r4);
    box.classList.add('rasU','rasOne','rasV2');card.classList.add('rasUCard');
  }
  const sr=showRoutineActionSheet;showRoutineActionSheet=function(){
    try{document.querySelector('#routineActionSheet .routineActionCard')?.classList.remove('rasUCard');}catch(e){}
    const r=sr.apply(this,arguments);try{if(window.__reTap)tidy();}catch(e){console.warn(e);}return r;
  };

  /* 시작~끝 기록 지우기도 한 번 더 */
  try{const ro=rmRangeOpen;rmRangeOpen=function(t,init,cb,o){const r=ro.apply(this,arguments);const d=$('rgDel');if(d)d.onclick=()=>{closeRoutineInputSheet();askDel(()=>cb&&cb(null));};return r;};}catch(e){}

  /* 식사 기록에 넣기: 태그 기록일 때만 */
  function mealVis(){
    const cb=$('rIsMeal'),lb=cb&&cb.closest('label');if(!lb)return;
    const on=document.querySelector('#routineModal .mtSubs .rmS.on');const k=on?((/mtPick2\('(\w+)'\)/.exec(on.getAttribute('onclick')||'')||[])[1]||''):'';
    lb.classList.toggle('mealHid',!cb.checked&&k!=='tag');
  }
  try{const rr=rmRender;rmRender=function(){const r=rr.apply(this,arguments);try{mealVis();}catch(e){}return r;};}catch(e){}
  try{lgWrap('openRoutineModal',700609,function(om){return function(){const r=om.apply(this,arguments);setTimeout(()=>{try{mealVis();}catch(e){}},400);return r;};});}catch(e){}
  document.addEventListener('change',e=>{if(e.target&&e.target.id==='rIsMeal')setTimeout(mealVis,0);});
})();


/* ===== 다시 눌렀을 때 창은 '오늘 기록이 있는 일상 루틴'을 누를 때만 (2026-12-02)
   처음 기록하려고 누를 때 · 퀵로그 · 데일리케어 창은 예전 모양 그대로 ===== */
(function(){
  const has=id=>{try{const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return false;const l=getLifeDayLogs().find(x=>x.routineId===id);
    return !!(l&&(l.completed||l.done||l.memo||Number(l.duration)>0||Number(l.value)>0));}catch(e){return false;}};
  const wrap=fn=>function(){const id=arguments[fn==='tap'?1:0];const on=has(id);if(on)window.__reTap=id;try{return F[fn].apply(this,arguments);}finally{if(on)window.__reTap=null;}};
  const F={tap:handleRoutineRowTap,tg:toggleLifeRoutine};
  handleRoutineRowTap=wrap('tap');toggleLifeRoutine=wrap('tg');
})();


/* ===== 태그 칸 · 시간 기록 빠른 버튼 (2026-12-02 1202-4 · 1202-5)
   - 태그 · 누구랑 칸: 엔터 없이 저장해도 적은 글자가 태그로 남음. 다른 칸 캡슐을 눌러도 안 지워짐
   - 쉼표(,)를 치면 바로 캡슐로 (한글 키보드에서도)
   - 시간 기록: 처음 기록 창의 −5 · +5 없앰 / 수정 창은 −5분 · +5분 · +10분 · +30분 · +60분 ===== */
(function(){
  const idxOf=inp=>{const m=/tplFilterChips\((\d+),/.exec(inp.getAttribute('oninput')||'');return m?Number(m[1]):-1;};
  /* 칸에 남아 있는 글자를 그 칸 태그로 넣기 (화면은 다시 그리지 않음) */
  function pend(skip){
    if(typeof tplS==='undefined'||!tplS||tplS.free)return false;let hit=false;
    document.querySelectorAll('.tplAdd').forEach(inp=>{const i=idxOf(inp);if(i<0||i===skip)return;
      const v=String(inp.value||'').replace(/[,，、]/g,' ').trim();if(!v)return;
      const a=tplS.vals[i]=Array.isArray(tplS.vals[i])?tplS.vals[i]:[];if(!a.includes(v))a.push(v);inp.value='';hit=true;});
    if(hit)try{tplSync();}catch(e){}
    return hit;
  }
  window.lgTplFlush=()=>pend(-1);
  /* 캡슐을 누르면 다른 칸 글자가 지워지던 것 → 먼저 넣어 둠 */
  try{const add=tplMultiAdd;tplMultiAdd=function(i){try{pend(Number(i));}catch(e){}return add.apply(this,arguments);};}catch(e){}
  /* 저장 누르는 순간 먼저 넣기 (누르는 순간 = 손가락 닿을 때, 칸이 다시 그려져 저장이 씹히지 않게) */
  const isSave=b=>b&&b.closest&&b.closest('#routineInputSheet,#oneOffLogModal,.lifeModal')&&(b.classList.contains('primary')||b.classList.contains('lifeSave')||/^\s*저장\s*$/.test(b.textContent||''));
  ['pointerdown','mousedown','click'].forEach(ev=>document.addEventListener(ev,e=>{const b=e.target&&e.target.closest&&e.target.closest('button');if(isSave(b))try{pend(-1);}catch(x){}},true));
  try{lgWrap('saveRoutineInputSheet',9000100,function(sv){return function(){try{pend(-1);}catch(e){}return sv.apply(this,arguments);};});}catch(e){}
  /* 쉼표 → 캡슐 */
  document.addEventListener('input',e=>{
    const inp=e.target;if(!inp||!inp.classList||!inp.classList.contains('tplAdd'))return;
    const v=String(inp.value||'');if(!/[,，、]/.test(v))return;
    const i=idxOf(inp);if(i<0||typeof tplS==='undefined'||!tplS)return;
    const parts=v.split(/[,，、]/),rest=parts.pop();
    parts.map(x=>x.trim()).filter(Boolean).forEach(x=>{inp.value='';tplMultiAdd(i,x);});
    if(rest&&rest.trim())setTimeout(()=>{const n=document.querySelector(`.tplAdd[oninput*="tplFilterChips(${i},"]`);if(n){n.value=rest.trimStart();n.focus();try{tplFilterChips(i,n.value);}catch(x){}}},10);
  },true);

  /* 빠른 입력 캡슐 4개: 목표의 약 10% · 25% · 50%를 깔끔한 숫자로 → −a · +a · +b · +c (2026-12-02 1202-15)
     목표가 없으면 시간 −5 · +5 · +10 · +30, 수치 −1 · +1 · +5 · +10 */
  const NICE=[0.1,0.2,0.5,1,2,5,10,15,20,30,45,50,60,90,100,120,200,250,500,1000,2000,2500,5000,10000];
  const nice=x=>NICE.reduce((b,n)=>Math.abs(n-x)<Math.abs(b-x)?n:b,NICE[0]);
  const up=x=>NICE.find(n=>n>x)||x*2;
  window.lgQuickSteps=function(target,isTime){
    if(!(target>0))return isTime?[5,10,30]:[1,5,10];
    let a=nice(target*.1),b=nice(target*.25),c=nice(target*.5);if(isTime){a=Math.max(5,Math.round(a));}
    if(b<=a)b=up(a);if(c<=b)c=up(b);return [a,b,c];
  };
  window.lgQuickFill=function(q,inp,st,unit){
    q.classList.add('lgQ');q.querySelectorAll('button[data-n],button[data-m]').forEach(x=>x.remove());
    const f=n=>{try{return formatDailyCareNumber(n);}catch(e){return String(n);}};
    [-st[0],st[0],st[1],st[2]].reverse().forEach(n=>{const b=document.createElement('button');b.type='button';b.dataset.m=n;b.textContent=(n<0?'−':'+')+f(Math.abs(n))+(unit||'');
      b.onpointerdown=e=>e.preventDefault();
      b.onclick=()=>{const v=Math.max(0,Math.round(((Number(inp.value)||0)+n)*100)/100);inp.value=String(v);inp.dispatchEvent(new Event('input',{bubbles:true}));};q.prepend(b);});
  };
  /* 시간 기록 빠른 버튼 */
  let sheet=null;
  const isTime=()=>{try{return routineInputContext&&routineInputContext.mode==='time';}catch(e){return false;}};
  function fixTime(){
    if(!sheet||sheet.classList.contains('hide')||!isTime())return;
    const st=sheet.querySelector('.ipSteps');if(st)st.remove();
    const q=sheet.querySelector('.rasQuick');
    if(q&&!q.classList.contains('lgQ')){const inp=sheet.querySelector('#routineInputValue');if(!inp)return;
      let tg=0;try{const r=loadLifeRoutines().find(x=>x.id===routineInputContext.id);tg=Number(r&&r.target)||0;}catch(e){}
      lgQuickFill(q,inp,lgQuickSteps(tg,true),'분');}
  }  const watch=()=>{sheet=document.getElementById('routineInputSheet');if(sheet&&!sheet.__lgTq){sheet.__lgTq=1;new MutationObserver(()=>fixTime()).observe(sheet,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});}};
  watch();if(!sheet)document.addEventListener('DOMContentLoaded',watch);
})();


/* ===== 메모 틀 캡슐: 누른 칸 아래에만 펼침 (2026-12-02 1202-4)
   평소엔 칸만 보이고, 칸을 누르면 그 칸의 캡슐이 펼쳐짐. '이전 기록'은 첫 칸(태그 등)을 눌렀을 때 함께 보임.
   '자유롭게 쓰기'로 바꾸면 이전 기록은 늘 보임 ===== */
(function(){
  const wrapOf=el=>el&&el.closest&&el.closest('.tplBox')?.parentElement;
  function open(fld){
    const box=fld.closest('.tplBox'),wrap=box&&box.parentElement;if(!wrap)return;
    box.querySelectorAll('.tplF.lgOpen').forEach(x=>{if(x!==fld)x.classList.remove('lgOpen');});
    fld.classList.add('lgOpen');
    const first=[...box.querySelectorAll(':scope>.tplF')][0];
    wrap.classList.toggle('lgRcOpen',fld===first);
  }
  function closeAll(wrap){if(!wrap)return;wrap.querySelectorAll('.tplF.lgOpen').forEach(x=>x.classList.remove('lgOpen'));wrap.classList.remove('lgRcOpen');}
  document.addEventListener('focusin',e=>{const f=e.target.closest&&e.target.closest('.tplBox>.tplF');if(f&&e.target.matches('input,textarea'))open(f);},true);
  document.addEventListener('pointerdown',e=>{
    const t=e.target;if(!t.closest)return;const card=t.closest('.routineInputCard,.lifeModal,.routineActionOverlay');if(!card)return;
    const box=card.querySelector('.tplBox');if(!box)return;const wrap=box.parentElement;
    if(t.closest('.tplF.lgOpen')||t.closest('.rcBox'))return;
    const f=t.closest('.tplBox>.tplF');if(f&&t.matches('input,textarea'))return; /* 다른 칸: focusin 에서 엶 */
    /* 손을 뗀 뒤에 접음: 누르는 순간 접으면 버튼이 움직여 저장 등이 안 눌림 */
    const done=()=>{document.removeEventListener('pointerup',done,true);document.removeEventListener('pointercancel',done,true);setTimeout(()=>closeAll(wrap),0);};
    document.addEventListener('pointerup',done,true);document.addEventListener('pointercancel',done,true);
  },true);
  /* 틀이 있는 동안만 이전 기록을 접음 */
  const mark=()=>{document.querySelectorAll('.tplBox').forEach(b=>{const w=b.parentElement;let on=false;try{on=typeof tplS!=='undefined'&&tplS&&!tplS.free;}catch(e){}w.classList.toggle('lgTplOn',!!on);});};
  try{lgWrap('tplRender',9000200,function(tr){return function(){const r=tr.apply(this,arguments);try{mark();const a=document.activeElement,f=a&&a.closest&&a.closest('.tplBox>.tplF');if(f)open(f);}catch(e){}return r;};});}catch(e){}
  document.addEventListener('focusin',mark,true);
})();


/* ===== 태그 고르기 · 입력할 때 화면 깜빡임 없애기 (2026-12-02 1202-8)
   캡슐을 고르거나 지울 때 칸 전체를 다시 그리면 쓰던 칸이 사라졌다 생기면서 키보드가 닫혔다 열려 화면이 깜빡였음
   → 그 자리에서 캡슐 · 태그만 바꾸고, 쓰던 칸은 그대로 둠 (모양이 안 맞을 때만 예전처럼 다시 그림) ===== */
(function(){
  const E=s=>escapeLife(s);
  function syncInPlace(){
    if(typeof tplS==='undefined'||!tplS||tplS.free)return false;
    const box=document.getElementById(TPL_TA)?.parentElement?.querySelector('.tplBox');if(!box)return false;
    const flds=[...box.querySelectorAll(':scope>.tplF')],fs=tplS.tpl.fields.map((f,i)=>[f,i]).filter(([f])=>f.type!=='bar');
    if(flds.length!==fs.length)return false;
    for(let k=0;k<fs.length;k++){const [f,i]=fs[k],el=flds[k];
      if(f.type==='multi'||f.type==='people'){
        const sel=el.querySelector('.tplSel'),inp=sel&&sel.querySelector('.tplAdd');if(!inp)return false;
        const cur=Array.isArray(tplS.vals[i])?tplS.vals[i]:[];
        sel.querySelectorAll('.tplTag').forEach(x=>x.remove());
        cur.forEach((x,kk)=>{const sp=document.createElement('span');sp.className='tplTag';sp.innerHTML=`${E(x)}<button type="button" aria-label="빼기" onpointerdown="event.preventDefault()" onclick="tplMultiDel(${i},${kk})">×</button>`;sel.insertBefore(sp,inp);});
        inp.placeholder=f.type==='people'?(cur.length?'더 추가':'이름 입력'):(cur.length?'더 추가':'입력하면 이전 기록을 찾아요');
        tplFilterChips(i,inp.value);
      }else if(f.type==='pick'){
        const inp=el.querySelector('input.tplIn');if(!inp)return false;const v=tplS.vals[i]||'';if(inp.value!==v)inp.value=v;
        tplFilterChips(i,'');
      }
    }
    try{tplSync();}catch(e){}
    return true;
  }
  ['tplMultiAdd','tplMultiDel','tplPick'].forEach(fn=>{
    const orig=window[fn];if(typeof orig!=='function')return;
    window[fn]=function(){
      const R=window.tplRender;let used=false;
      window.tplRender=function(){if(!used&&syncInPlace()){used=true;return;}return R.apply(this,arguments);};
      try{return orig.apply(this,arguments);}finally{window.tplRender=R;}
    };
  });
  /* 태그 × 도 누를 때 쓰던 칸 키보드가 닫히지 않게 */
  document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.tplTag button'))e.preventDefault();},true);
})();


/* ===== 쓰다가 창이 실수로 닫혀도 쓰던 내용 남기기 (2026-12-02 1202-16)
   - 창 바깥을 누르거나 뒤로가기로 닫히면 그대로 두었다가, 같은 창을 다시 열면 채워 줌
   - 저장 · 취소 · 삭제를 직접 누르면 지움. 오늘이 지나면 지움
   - 같은 창인지는 '창 + 제목 + 열 때 칸 값'으로 알아봄 (다른 항목 창에는 안 채움) ===== */
(function(){
  const KEY='lg_popup_drafts_v1',SKIP=/Manage|Settings|backup|secVis|library|History|Picker|ChipSelect|noteDiary|readingEntries/i;
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){return {};}};
  const save=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}};
  const day=()=>{try{return getLocalDateKey(new Date());}catch(e){return '';}};
  const fieldsOf=p=>[...p.querySelectorAll('input,textarea,select')].filter(x=>!/^(hidden|file|button|submit|reset|range|color)$/.test(x.type||''));
  const idOf=(x,i)=>x.id?'#'+x.id:x.tagName+':'+i;
  const snap=p=>fieldsOf(p).map((x,i)=>[idOf(x,i),(x.type==='checkbox'||x.type==='radio')?(x.checked?'1':'0'):String(x.value||'')]);
  const hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return String(h);};
  const titleOf=p=>(p.querySelector('.routineActionTitle,.lifeSheetTitle,.lifeSheetHead h3,h2,h3')?.textContent||'').trim();
  const st=new WeakMap();
  function opened(p){
    setTimeout(()=>{
      if(p.classList.contains('hide'))return;
      const s0=snap(p),key=p.id+'|'+titleOf(p)+'|'+hash(JSON.stringify(s0));
      st.set(p,{key,s0:JSON.stringify(s0),clear:false});
      const all=load(),d=all[key];
      if(d&&d.day===day()&&Array.isArray(d.v)){
        const ta=(typeof TPL_TA!=='undefined')&&p.querySelector('#'+TPL_TA);
        const fs=fieldsOf(p);
        d.v.forEach(([id,v])=>{const x=fs.find((y,i)=>idOf(y,i)===id);if(!x)return;if(x.type==='checkbox'||x.type==='radio')x.checked=v==='1';else x.value=v;});
        try{if(ta&&typeof tplS!=='undefined'&&tplS&&!tplS.free){tplS.vals=tplParse(tplS.tpl,ta.value);tplRender();}}catch(e){}
        fieldsOf(p).forEach(x=>{try{x.dispatchEvent(new Event('input',{bubbles:true}));}catch(e){}});
        try{appToast('쓰던 내용을 불러왔어요');}catch(e){}
      }
    },450);
  }
  function changed(p){
    const s=st.get(p);if(!s||s.clear)return;
    const cur=snap(p);if(JSON.stringify(cur)===s.s0)return;
    const all=load();Object.keys(all).forEach(k=>{if(all[k].day!==day())delete all[k];});
    all[s.key]={day:day(),v:cur};save(all);
  }
  function closed(p){
    const s=st.get(p);if(!s)return;
    if(s.clear){const all=load();delete all[s.key];save(all);}
    st.delete(p);
  }
  function watch(p){
    if(!p||p.__lgDraft||SKIP.test(p.id||''))return;p.__lgDraft=1;
    let was=!p.classList.contains('hide');
    new MutationObserver(()=>{const now=!p.classList.contains('hide');if(now&&!was)opened(p);if(!now&&was)closed(p);was=now;}).observe(p,{attributes:true,attributeFilter:['class']});
    p.addEventListener('input',()=>changed(p),true);p.addEventListener('change',()=>changed(p),true);
    /* 태그 캡슐 · 빠른 버튼처럼 칸 값을 바꾸는 누름도 남김 */
    p.addEventListener('click',e=>{
      const b=e.target.closest&&e.target.closest('button');if(!b)return;
      const t=(b.textContent||'').trim();
      if(b.classList.contains('primary')||b.classList.contains('lifeSave')||/^(저장|취소|삭제|지우기|기록 지우기|닫기)$/.test(t)||/Cancel|Close|lifeClose|Delete/i.test(b.className+' '+(b.id||''))){const s=st.get(p);if(s)s.clear=true;return;}
      setTimeout(()=>changed(p),60);
    },true);
  }
  const all=()=>{document.querySelectorAll('.lifeModal[id],#routineInputSheet').forEach(watch);};
  all();document.addEventListener('DOMContentLoaded',all);
})();


/* ===== '→ 저장될 모양' 줄 = 목록에 실제로 보이는 모양 (2026-12-03 1203-1 다시)
   메모 틀: 목록처럼 왼쪽 내용 · 오른쪽 '장소 | 시간'. 식사 기록: 내용 | 단백질 30g … · 오른쪽 '장소 | 시간'. 예전 틀: 적은 그대로 ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  function prev(){
    const p=document.getElementById('tplPrev');if(!p||typeof tplS==='undefined'||!tplS||tplS.free)return;
    const raw=tplCompose(tplS.tpl,tplS.vals);let L=raw,R='';
    try{if(tplS.tpl&&tplS.tpl.m){const f=mtFormat(tplS.tpl,raw);L=f.left;R=f.right;}}catch(e){}
    try{
      const sh=p.closest('#routineInputSheet');const id=sh&&routineInputContext&&routineInputContext.id;const rt=id&&loadLifeRoutines().find(x=>x.id===id);
      if(rt&&isMealFreeRoutine(rt)){
        const vals=[...sh.querySelectorAll('input[id^="mealLink_"]')].map(x=>{const n=Number(x.value);if(!(n>0))return '';const d=dailyCareDef(x.id.slice(9))||{};return `${d.name||''} ${formatDailyCareNumber(n)}${d.unit||''}`.trim();}).filter(Boolean);
        if(vals.length)L=[L,vals.join(' · ')].filter(Boolean).join(' | ');
        const pl=String(document.getElementById('mealPlaceInput')?.value||'').trim(),tm=String(document.getElementById('mealTimeInput')?.value||'').trim();
        if(pl||tm)R=[pl||'',tm||''].filter(Boolean).join(' | ');
      }
    }catch(e){}
    p.classList.add('pv2');p.innerHTML=(L||R)?`<span class="pvL">→ ${E(L)}</span>${R?`<span class="pvR">${E(R)}</span>`:''}`:'';
    p.parentElement.classList.toggle('empty',!(L||R));
  }
  const ts=tplSync;tplSync=function(){const r=ts.apply(this,arguments);try{prev();}catch(e){}return r;};
  document.addEventListener('input',e=>{if(e.target&&e.target.closest&&e.target.closest('#routineInputSheet'))setTimeout(()=>{try{prev();}catch(x){}},0);},true);
  window.lgTplPreview=prev;
})();


/* ===== 1203-10 추가/편집 창: 반복에 '자유 활동' 없음, 시간대가 프리타임이면 반복 · 잠시 쉬기 칸 숨김 (2026-12-03) ===== */
(function(){
  const $=id=>document.getElementById(id);
  function vis(){
    const blk=$('rBlock')?.value,free=blk==='free';
    const row=document.querySelector('#routineModal .edRecRow')||$('rRecurrence')?.closest('.lifeField');if(row)row.classList.toggle('edGone',free);
    const pw=$('rPauseWrap');if(pw&&!(row&&row.contains(pw)))pw.classList.toggle('edGone',free);
    const dw=$('rDaysWrap')||$('rDays')?.closest('.lifeField');if(dw&&free)dw.classList.add('edGone');
    const s=$('rRecurrence');if(s&&!free){const fo=[...s.options].find(o=>o.value==='free');if(fo){s._free=s._free||fo;fo.remove();if(s.value==='free'){s.value='daily';}try{s._refresh&&s._refresh();}catch(e){}}}
  }
  try{lgWrap('openRoutineModal',9000500,o=>function(){const r=o.apply(this,arguments);setTimeout(vis,0);setTimeout(vis,150);return r;});}catch(e){}
  document.addEventListener('change',e=>{if(e.target&&e.target.id==='rBlock')setTimeout(vis,20);},true);
})();


/* ===== 1203-12 이전 기록: 첫 칸에 쓰는 글자 기준 · 최근 순 (2026-12-03)
   쓰는 중이면 그 글자가 들어간 이전 기록을 최근 순으로, 비어 있으면 최근 5개. (자주 쓴 순 · 시간대 기준 없앰) ===== */
(function(){
  function firstText(){
    try{
      if(typeof tplS==='undefined'||!tplS||tplS.free)return null;
      const f=document.querySelector('#routineInputWrap .tplBox>.tplF, #oneOffLogModal .tplBox>.tplF');if(!f)return '';
      const inp=f.querySelector('.tplAdd,input.tplIn,textarea');return String(inp&&inp.value||'').trim();
    }catch(e){return '';}
  }
  /* 1204: 캡슐 글자는 기록 표시 형식 그대로 (분류 기록: '네이버 | 감히 바라옵건데') */
  window.rcDisp=function(t){try{const T=typeof tplS!=='undefined'&&tplS&&tplS.tpl;if(T&&T.m&&typeof mtFormat==='function'){const f=mtFormat(T,String(t||''));const s=[f.left,f.right].filter(Boolean).join(' | ');if(s)return s;}}catch(e){}return String(t||'');};
  rcRender=function(){
    const o=rcState;if(!o||!o.box||!o.box.isConnected)return;
    const ft=firstText();
    let q=(ft===null?String(o.input.value||''):ft).trim().toLowerCase();
    let ids=o.items.map((x,i)=>i); /* items 는 최근 순 */
    if(q){const rank=i=>{const t=String(o.textOf(o.items[i])||'').toLowerCase().trim();if(t===q||!t.includes(q))return -1;if(t.startsWith(q))return 0;
        if(t.split(/[\s|·,/]+/).some(w=>w.startsWith(q)))return 1;return 2;};
      /* 1204: 입력한 글자로 시작하는 기록이 맨 앞 → 낱말이 그 글자로 시작 → 중간에 들어 있음 (같은 단계 안에서는 최근 순) */
      ids=ids.map(i=>({i,r:rank(i)})).filter(x=>x.r>=0).sort((a,b)=>a.r-b.r||a.i-b.i).map(x=>x.i);}
    const shown=ids.slice(0,5);
    if(!shown.length){o.box.innerHTML='';return;}
    o.box.innerHTML=`<div class="rcHead">이전 기록</div><div class="rcChips">`+
      shown.map(i=>`<button type="button" class="rcChip" onclick="rcPick(${i})">${escapeLife(rcDisp(o.textOf(o.items[i])))}</button>`).join('')+
      (o.more&&ids.length>shown.length?`<button type="button" class="rcChip rcMore" onclick="rcState.more()">더 보기</button>`:'')+`</div>`;
  };
  document.addEventListener('input',e=>{const t=e.target;if(t&&t.closest&&t.closest('.tplBox>.tplF'))setTimeout(()=>{try{rcRender();}catch(x){}},0);},true);
})();
/* 1203-12: 식사 이전 기록도 최근 순 (이 항목 기록 먼저, 다른 식사 기록은 그 뒤 · 둘 다 최근 순) */
(function(){
  try{getPreviousMealRecords=function(routineId,limit=1000){
    const target=loadLifeRoutines().find(r=>r.id===routineId);if(!isMealFreeRoutine(target))return [];
    const occ=rcMealOcc(routineId),mine=rcRecentOrder(occ.filter(x=>x.rid===routineId),rcMealKey),seen=new Set(mine.map(rcMealKey));
    return mine.concat(rcRecentOrder(occ,rcMealKey).filter(x=>!seen.has(rcMealKey(x)))).slice(0,limit);
  };}catch(e){}
})();

/* ===== 1203-13 태그를 한 번 누르면 그 글자가 입력칸으로 돌아와 고칠 수 있음 (×는 지우기) ===== */
(function(){
  document.addEventListener('pointerdown',e=>{const tg=e.target.closest&&e.target.closest('.tplTag');if(tg&&!e.target.closest('button'))e.preventDefault();},true);
  document.addEventListener('click',e=>{
    const tg=e.target.closest&&e.target.closest('.tplTag');if(!tg||e.target.closest('button'))return;
    const x=tg.querySelector('button'),m=/tplMultiDel\((\d+),(\d+)\)/.exec(x&&x.getAttribute('onclick')||'');if(!m)return;
    const i=Number(m[1]),k=Number(m[2]);let v='';try{v=String((tplS.vals[i]||[])[k]||'');}catch(err){return;}
    try{lgTplFlush&&lgTplFlush();}catch(err){}
    tplMultiDel(i,k);
    setTimeout(()=>{const n=document.querySelector(`.tplAdd[oninput*="tplFilterChips(${i},"]`);if(n){n.value=v;n.focus();try{n.setSelectionRange(v.length,v.length);}catch(err){}try{tplFilterChips(i,v);}catch(err){}}},20);
  },true);
})();

/* ===== 1203-12 가: 첫 칸을 누르면 바로 아래에 이전 기록 캡슐 → 그 아래 줄에 칸 캡슐
   아래쪽(취소 · 저장 위) 이전 기록 줄은 틀이 있을 때 숨김. 같은 내용을 첫 칸 안에 비춰 보여 줌 ===== */
(function(){
  function sync(){
    try{
      const o=(typeof rcState!=='undefined')?rcState:null;
      document.querySelectorAll('.tplBox').forEach(box=>{
        const wrap=box.parentElement,first=box.querySelector(':scope>.tplF');if(!first)return;
        const on=wrap.classList.contains('lgTplOn'),src=wrap.querySelector(':scope>.rcBox');
        let m=first.querySelector(':scope>.rcIn');
        if(!on||!src||!src.innerHTML.trim()){if(m)m.remove();return;}
        if(!m){m=document.createElement('div');m.className='rcIn';const opts=first.querySelector(':scope>.tplChips:not(.tplSel)');opts?first.insertBefore(m,opts):first.appendChild(m);}
        if(m.innerHTML!==src.innerHTML)m.innerHTML=src.innerHTML;
      });
    }catch(e){}
  }
  /* rcRender는 lgBase가 없어 lgWrap이 안 걸림 → 지금 함수를 그대로 감쌈 (1204: 이전 기록이 입력한 글자로 걸러지지 않던 원인) */
  try{const f=rcRender;rcRender=function(){const r=f.apply(this,arguments);sync();return r;};}catch(e){}
  try{lgWrap('tplRender',9000700,function(f){return function(){const r=f.apply(this,arguments);setTimeout(sync,0);return r;};});}catch(e){}
  document.addEventListener('focusin',()=>setTimeout(()=>{try{if(typeof rcState!=='undefined'&&rcState&&rcState.box&&rcState.box.isConnected)rcRender();}catch(e){}sync();},0),true); /* 1204: 처음 그린 이전 기록도 같은 규칙(순서 · 표시 형식)으로 다시 그림 */
  window.lgRcSync=sync;
})();

/* ===== 1203 기록 종류 정리
   - 누적 기록은 데일리케어에서만 새로 만듦 (일상 · 프리타임 · 퀵로그는 이미 누적인 항목만 그대로)
   - 시작~끝 → '구간 기록', 일상 · 프리타임에서도 고를 수 있음
   - 다른 메뉴에 같은 이름이 있으면 저장 전에 알려 줌 (기록이 따로 쌓이니까) ===== */
(function(){
  try{const r=RM_S.time.find(x=>x[0]==='range');if(r){r[1]='구간 기록';r[2]='시작과 끝 시각';}}catch(e){}
  try{const al=rmAllowed;rmAllowed=function(cat,m,s){
    const cur=RMS&&RMS.cat===cat&&RMS.m===m&&RMS.s===s;
    if(m==='num'&&s==='add'&&cat!=='dc')return !!cur;
    if(m==='time'&&s==='range')return true;
    return al.apply(this,arguments);};}catch(e){}
  const norm=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
  function where(name,self){
    const n=norm(name);if(!n)return '';
    try{for(const r of loadLifeRoutines()){if(r.id!==self&&norm(r.name)===n)return r.block==='free'?'프리타임':'일상 루틴';}}catch(e){}
    try{for(const d of loadOneOffDefinitions()){if(d.id!==self&&!String(d.id).startsWith('rl_')&&!d.hidden&&norm(d.name)===n)return '퀵로그';}}catch(e){}
    try{for(const d of loadDailyCareDefinitions()){if(d.id!==self&&d.enabled!==false&&!d.oneOff&&norm(d.name)===n)return '데일리케어';}}catch(e){}
    return '';
  }
  window.lgNameElsewhere=where;
  function guard(fn,n,nameId,idId,oldName){
    const W=(LG_WRAPS[fn]&&LG_WRAPS[fn].base)?(f=>lgWrap(fn,n,f)):(f=>lgWrapAny(fn,f));
    try{W(function(save){return async function(){
      const args=arguments,self=this;
      try{
        const name=(document.getElementById(nameId)?.value||'').trim(),id=document.getElementById(idId)?.value||'';
        const before=id?oldName(id):'';
        if(name&&norm(name)!==norm(before)){
          const w=where(name,id);
          const c=name.charCodeAt(name.length-1),j=c>=0xAC00&&c<=0xD7A3?((c-0xAC00)%28?'은':'는'):'은(는)';
          if(w&&!await appConfirm(`'${name}'${j} ${w}에 이미 있어요.\n같은 이름으로 따로 만들면 기록도 따로 쌓여요. 그래도 저장할까요?`,{ok:'저장'}))return;
        }
      }catch(e){}
      return save.apply(self,args);
    };});}catch(e){}
  }
  guard('saveRoutineFromModal',9000800,'rName','rId',id=>{try{return (loadLifeRoutines().find(r=>r.id===id)||{}).name||'';}catch(e){return '';}});
  guard('saveOneOffRecordEditor',9000800,'oneOffEditName','oneOffEditId',id=>{try{return (loadOneOffDefinitions().find(d=>d.id===id)||{}).name||'';}catch(e){return '';}});
  guard('saveDailyCareItemEditor',9000800,'dailyCareEditName','dailyCareEditId',id=>{try{return (dailyCareDef(id)||{}).name||'';}catch(e){return '';}});
})();

/* ===== 구간 기록 편집 칸: 데일리케어 편집 창과 같게 (2026-12-03)
   일상 · 프리타임 · 퀵로그에서 '구간 기록'을 고르면: 시작 이름 · 종료 이름 · 목표 시작 시각 · 목표 종료 시각 · 목표 시간(이상) 시간+분
   루틴은 루틴에(rsl · rel · rgs · rge · target 분), 퀵로그는 따로(qlRangeOpt_v1) 저장. 기록 창에 이름 · 목표가 보임 ===== */
(function(){
  const $=id=>document.getElementById(id);
  const E=s=>escapeLife(String(s==null?'':s));
  const QO='qlRangeOpt_v1';
  const qoAll=()=>{try{return JSON.parse(localStorage.getItem(QO)||'{}')||{};}catch(e){return {};}};
  const qoSet=(id,v)=>{const a=qoAll();if(v)a[id]=v;else delete a[id];try{localStorage.setItem(QO,JSON.stringify(a));}catch(e){}};
  function html(v){
    v=v||{};const g=Number(v.goal)||0;
    return `<div class="lgRgEd"><div class="lgRgGrid">
      <div class="lgRgRow1"><label class="lgRgW">목표 시간<div class="lgRgGoal"><input id="lgRgH" type="number" min="0" step="1" inputmode="numeric" placeholder="시간" value="${g>=60?Math.floor(g/60):''}"><span>시간</span><input id="lgRgM" type="number" min="0" max="59" step="1" inputmode="numeric" placeholder="분" value="${g%60?g%60:''}"><span>분</span></div></label><div class="lgRgGph"></div></div>
      <label>시작 이름<input id="lgRgSl" maxlength="10" placeholder="예: 취침" value="${E(v.sl||'')}"></label>
      <label>시작 시각<input id="lgRgGs" type="time" value="${E(v.gs||'')}"></label>
      <label>종료 이름<input id="lgRgEl" maxlength="10" placeholder="예: 기상" value="${E(v.el||'')}"></label>
      <label>종료 시각<input id="lgRgGe" type="time" value="${E(v.ge||'')}"></label>
    </div></div>`;
  }
  function read(){
    const t=id=>String($(id)?.value||'').trim();
    const goal=(Math.max(0,Number(t('lgRgH'))||0)*60)+Math.max(0,Math.min(59,Number(t('lgRgM'))||0));
    return {sl:t('lgRgSl'),el:t('lgRgEl'),gs:t('lgRgGs'),ge:t('lgRgGe'),goal};
  }
  let GH=null;
  function ghBack(){if(GH&&GH.el){try{GH.par.insertBefore(GH.el,GH.next&&GH.next.parentElement===GH.par?GH.next:null);}catch(e){}}GH=null;}
  function mount(after,v,show){
    let b=$('lgRgBox');
    if(!show){ghBack();if(b)b.remove();return;}
    if(!b){b=document.createElement('div');b.id='lgRgBox';b.innerHTML=html(v);after.insertAdjacentElement('afterend',b);}
    const g=$('rShowGraph'),ge=g&&b.contains(after)===false&&after.contains(g)?g.closest('.edF'):null,slot=b.querySelector('.lgRgGph');
    if(ge&&slot&&!slot.contains(ge)){GH={el:ge,par:ge.parentElement,next:ge.nextSibling};slot.appendChild(ge);}
  }
  window.lgRgUnmount=()=>mount(null,null,false);
  /* --- 일상 · 프리타임 편집 창 --- */
  function rtSync(){
    try{
      const sel=$('rType'),isR=sel&&sel.value==='range',to=$('rTimeOptions');if(!to)return;
      const tg=$('rTarget'),tw=tg&&(tg.closest('.edF')||tg.parentElement);
      if(tw&&tw!==to)tw.style.display=isR?'none':'';
      const id=$('rId')?.value||'',r=id?loadLifeRoutines().find(x=>x.id===id):null;
      const v=r&&r.range?{sl:r.rsl,el:r.rel,gs:r.rgs,ge:r.rge,goal:Number(r.target)||0}:{};
      if(isR)to.classList.remove('hide');
      mount(to,v,isR);
      to.style.display=isR?'none':'';
    }catch(e){console.warn(e);}
  }
  try{lgWrapAny('toggleRoutineTypeFields',f=>function(){const r=f.apply(this,arguments);rtSync();return r;});}catch(e){}
  try{lgWrap('openRoutineModal',9000950,function(f){return function(){mount(null,null,false);const r=f.apply(this,arguments);setTimeout(rtSync,60);setTimeout(rtSync,400);return r;};});}catch(e){}
  try{lgWrap('saveRoutineFromModal',9000950,function(f){return function(){
    const sel=$('rType'),isR=sel&&sel.value==='range'&&$('lgRgBox'),v=isR?read():null;
    const idEl=$('rId');if(isR&&idEl&&!idEl.value)idEl.value=`life_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    const id=idEl?idEl.value:'';
    if(isR&&$('rTarget'))$('rTarget').value=v.goal||'';
    const r=f.apply(this,arguments);
    const fin=()=>{try{if(!isR)return;const L=loadLifeRoutines(),i=L.findIndex(x=>x.id===id);if(i<0)return;
      const n={...L[i],rsl:v.sl||undefined,rel:v.el||undefined,rgs:v.gs||undefined,rge:v.ge||undefined,target:v.goal||0};
      Object.keys(n).forEach(k=>n[k]===undefined&&delete n[k]);L[i]=n;saveLifeRoutines(L);}catch(e){console.warn(e);}};
    if(r&&typeof r.then==='function')return r.then(x=>{fin();return x;});
    fin();return r;
  };});}catch(e){}
  /* --- 퀵로그 편집 창 --- */
  function qlSync(){
    try{
      const t=$('oneOffEditType'),isR=t&&t.value==='range',anchor=$('oneOffUnitField')||$('oneOffTypeHint');if(!anchor)return;
      const id=$('oneOffEditId')?.value||'';
      mount(anchor,id?qoAll()[id]:{},isR);
    }catch(e){console.warn(e);}
  }
  try{lgWrapAny('updateOneOffEditorFields',f=>function(){const r=f.apply(this,arguments);qlSync();return r;});}catch(e){}
  try{lgWrapAny('openOneOffRecordEditor',f=>function(){mount(null,null,false);const r=f.apply(this,arguments);setTimeout(qlSync,60);return r;});}catch(e){}
  try{lgWrapAny('saveOneOffRecordEditor',function(f){return function(){
    const t=$('oneOffEditType'),isR=t&&t.value==='range'&&$('lgRgBox'),v=isR?read():null;
    const id=$('oneOffEditId')?.value||'',name=($('oneOffEditName')?.value||'').trim(),before=new Set(loadOneOffDefinitions().map(d=>d.id));
    const r=f.apply(this,arguments);
    const fin=()=>{try{if(!isR)return;let did=id;if(!did){const nd=loadOneOffDefinitions().filter(d=>!before.has(d.id)&&d.name===name);did=nd.length?nd[nd.length-1].id:'';}if(did)qoSet(did,v);}catch(e){}};
    if(r&&typeof r.then==='function')return r.then(x=>{fin();return x;});
    fin();return r;
  };});}catch(e){}
  /* --- 기록 창: 이름 · 목표 --- */
  let pend=null;
  try{lgWrapAny('openOneOffQuick',f=>function(id){try{pend=(typeof qkOf==='function'&&qkOf(id)==='range')?qoAll()[id]||null:null;}catch(e){pend=null;}try{return f.apply(this,arguments);}finally{pend=null;}});}catch(e){}
  try{const ro=rmRangeOpen;rmRangeOpen=function(title,init,cb,opt){
    opt=Object.assign({},opt||{});
    try{
      if(pend){if(!opt.sl&&pend.sl)opt.sl=pend.sl;if(!opt.el&&pend.el)opt.el=pend.el;if(!opt.goal&&pend.goal)opt.goal=pend.goal;opt.gs=pend.gs;opt.ge=pend.ge;}
      else if(!opt.gs&&!opt.ge){const r=loadLifeRoutines().find(x=>x.range&&(opt.id?x.id===opt.id:x.name===title));if(r){opt.gs=r.rgs;opt.ge=r.rge;if(!opt.sl&&r.rsl)opt.sl=r.rsl;if(!opt.el&&r.rel)opt.el=r.rel;}}
    }catch(e){}
    return ro.call(this,title,init,cb,opt);
  };}catch(e){}
  try{lgWrap('openRoutineInputSheet',9000950,function(f){return function(ctx){
    const o0=pend;const r=f.apply(this,arguments);
    try{if(ctx&&ctx.mode==='range'){
      let o=o0;
      if(!o){const x=loadLifeRoutines().find(y=>y.range&&(ctx.id?y.id===ctx.id:y.name===ctx.title));if(x)o={sl:x.rsl,el:x.rel,gs:x.rgs,ge:x.rge};}
      if(o&&(o.gs||o.ge))setTimeout(()=>{try{const row=document.querySelector('#routineInputWrap .rgRow');if(!row||row.parentElement.querySelector('.rgGoalT'))return;
        const d=document.createElement('div');d.className='rgGoalT';
        d.textContent='목표 '+[o.gs?`${o.sl||'시작'} ${o.gs}`:'',o.ge?`${o.el||'끝'} ${o.ge}`:''].filter(Boolean).join(' · ');row.insertAdjacentElement('afterend',d);}catch(e){}},0);
    }}catch(e){}
    return r;
  };});}catch(e){}
})();

/* ===== 1203-15 수치 · 단계 · 구간 기록을 다시 누를 때 (네 메뉴 모두)
   바로 수정 창이 아니라 먼저 [기록 상자] / 기록 삭제 / 닫기 팝업 → 기록 상자를 누르면 수정 창.
   (하루 한 번 기록이라 추가 없음) 수정 창의 삭제 버튼은 없앰 ===== */
(function(){
  const $=id=>document.getElementById(id);
  let BY=0,REPLAY=null;
  const by=fn=>{BY++;try{return fn();}finally{setTimeout(()=>{BY=Math.max(0,BY-1);},350);}};
  window.lgReBypass=by;window.lgReSheet=(t,i,d,x,s)=>sheet(t,i,d,x,s);
  const PEN='<span class="rasSumTx"></span><span class="rasPen" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg></span>';
  function sheet(title,items,del,extras,delSome){
    const rp=REPLAY;
    showRoutineActionSheet(title,[{label:'닫기',run:()=>{}}],{summary:''});
    const card=document.querySelector('#routineActionSheet .routineActionCard'),box=$('routineActionButtons');if(!box)return;
    card?.querySelectorAll('.routineActionSummary,.rasSummary').forEach(x=>x.remove());
    box.innerHTML='';box.className='routineActionButtons rasU rasOne rasV2';card?.classList.add('rasUCard');
    const mk=it=>{const b=document.createElement('button');b.type='button';b.className='rasSum rasSumBtn';b.innerHTML=PEN;b.querySelector('.rasSumTx').textContent=it.txt;b.setAttribute('aria-label','수정 · '+it.txt);
      b.onclick=()=>{closeRoutineActionSheet();try{lgReReveal();}catch(e){}by(()=>{if(rp&&items.length===1)rp();else it.edit();});try{noDel();}catch(e){}setTimeout(noDel,120);setTimeout(noDel,450);};return b;};
    if(items.length>1){const w=document.createElement('div');w.className='rasSums';items.forEach(it=>w.appendChild(mk(it)));box.appendChild(w);}else box.appendChild(mk(items[0]));
    const r3=document.createElement('div');r3.className='rasL3';
    (extras||[]).forEach(x=>{const b=document.createElement('button');b.type='button';b.className='rasTxt';b.textContent=x.label;b.onclick=()=>{closeRoutineActionSheet();x.run();};r3.appendChild(b);});
    const d=document.createElement('button');d.type='button';d.className='rasTxt rasRed';d.textContent='기록 삭제';
    d.onclick=()=>{closeRoutineActionSheet();if(items.length>1&&delSome){lgDelPick(title,items.map(x=>x.txt),async idx=>{if(idx.length>=items.length)await del();else await delSome(idx);refresh();});return;}askDel(async()=>{await del();refresh();});};r3.appendChild(d);box.appendChild(r3);
    const r4=document.createElement('div');r4.className='rasL4';const c=document.createElement('button');c.type='button';c.className='rasTxt rasClose';c.textContent='닫기';c.onclick=()=>closeRoutineActionSheet();r4.appendChild(c);box.appendChild(r4);
  }
  function refresh(){try{ltSync([lifeLogKey()]);}catch(e){}['renderCustomDailyCare','renderDailyCareDashboard','renderOneOffQuick','renderOneOffTodayLogs','renderLifeGuide','render'].forEach(n=>{try{if(typeof window[n]==='function')window[n]();}catch(e){}});}
  /* 수정 창에서 삭제 버튼 숨김 */
  /* 앞 팝업에 '기록 삭제'가 있으면 수정 창의 삭제 버튼은 숨김 (창이 닫히면 다시 원래대로) */
  function noDel(){
    ['dailyCareNumericDeleteBtn','oneOffLogDeleteBtn','olDeleteBtn','rgDel'].forEach(id=>{const b=$(id);if(b)b.classList.add('lgNoDel');});
    document.querySelectorAll('#oneOffLogModal .lifeActions button,#dailyCareNumericModal .lifeActions button,#dailyCareNumericModal .cmFix button,#routineInputWrap .cmFix button,#routineInputSheet .routineInputActions button,#routineInputWrap .rasDel,#routineInputSheet .lifeDelete').forEach(b=>{if(/^(삭제|기록 삭제|기록 지우기)$/.test(b.textContent.trim()))b.classList.add('lgNoDel');});
  }
  const clearNoDel=m=>m.querySelectorAll('.lgNoDel').forEach(b=>b.classList.remove('lgNoDel'));
  function watch(){['routineInputSheet','oneOffLogModal','dailyCareNumericModal'].forEach(id=>{const m=$(id);if(!m||m.__lgND)return;m.__lgND=1;
    new MutationObserver(()=>{if(m.classList.contains('hide'))clearNoDel(m);}).observe(m,{attributes:true,attributeFilter:['class']});});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
  /* 일상 루틴 · 프리타임 팝업(기록 상자 → 수정 창)도 같게 */
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#routineActionButtons .rasSumBtn');if(!b)return;
    const hasDel=[...document.querySelectorAll('#routineActionButtons button')].some(x=>x.textContent.trim()==='기록 삭제');if(!hasDel)return;
    try{lgReReveal();}catch(x){}[0,60,140,300].forEach(ms=>setTimeout(noDel,ms));},true);
  window.lgReNoDel=noDel;
  const keep=(fn)=>function(){const a=arguments,s=this,prev=REPLAY;REPLAY=()=>fn.apply(s,a);try{return fn.apply(s,a);}finally{REPLAY=prev;}};
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  const defOf=id=>{try{return loadDailyCareDefinitions().find(x=>x.id===id)||null;}catch(e){return null;}};
  const unitOf=(id,d)=>{if(String(id).startsWith('rl_')){try{const r=loadLifeRoutines().find(x=>'rl_'+x.id===id);if(r)return r.ltUnit||'';}catch(e){}}return (d&&d.unit)||'';};
  /* 수치 */
  try{lgWrapAny('openCustomDailyCareNumericPopup',f=>function(id){
    try{
      const d=defOf(id);
      if(!BY&&d&&d.type==='numeric'&&!(typeof lgIsMood==='function'&&lgIsMood(d))){
        const v=dailyCareNumericValue(activeDateKey,id);
        if(v!==null&&v!==undefined&&v!==''&&isFinite(Number(v))){
          const a=arguments,s=this;
          if(window.lgNumMulti&&lgNumMulti.ok(id)&&window.lgNumSheet&&lgNumSheet(id))return; /* 1216 숫자 여러 개 */
          sheet(String(d.name||'').replace(/⟪[a-z0-9_]+⟫\s*/g,'').trim(),[{txt:fmt(v)+unitOf(id,d),edit:()=>f.apply(s,a)}],()=>dcClearNumeric(id));return;
        }
      }
    }catch(e){console.warn(e);}
    const r=f.apply(this,arguments);if(BY)setTimeout(noDel,60);return r;
  });}catch(e){}
  /* 퀵로그 수치: 예전 '더하기 · 고치기' 팝업 대신 위 팝업으로 */
  try{lgWrapAny('openOneOffQuick',f=>function(id){
    try{const d=loadOneOffDefinitions().find(x=>x.id===id);if(d&&d.type==='numeric'&&!(typeof qkOf==='function'&&['range','time'].includes(qkOf(id)))){const v=dailyCareNumericValue(activeDateKey,id);if(v!==null&&v!==undefined&&v!==''&&isFinite(Number(v))&&!BY)return openCustomDailyCareNumericPopup(id);}}catch(e){}
    return f.apply(this,arguments);
  });}catch(e){}
  /* 단계 (일상 · 프리타임 · 퀵로그): 오늘 기록이 있으면 팝업 */
  const moodLogs=defId=>{try{return oneOffLogsOn(activeDateKey,defId);}catch(e){return [];}};
  function moodSheet(defId,name){
    const a=moodLogs(defId);if(!a.length)return false;
    const txt=o=>`${MOOD_LABELS[o.x.value]||''}${o.x.memo?' · '+o.x.memo:''}`;
    /* 1216 규칙: 프리타임 · 퀵로그 단계는 여러 개 (추가 · 골라서 삭제), 일상 루틴은 하루 1개 */
    const multi=String(defId).startsWith('rl_')?(()=>{try{const r=loadLifeRoutines().find(x=>'rl_'+x.id===defId);return !!(r&&r.block==='free');}catch(e){return false;}})():true;
    const kk=activeDateKey;
    if(multi){sheet(name,a.map(o=>({txt:txt(o),edit:()=>openOneOffLog(defId,o.i,kk)})),()=>{const all=loadOneOffLogs();all[kk]=(all[kk]||[]).filter(x=>x&&x.defId!==defId);if(!all[kk].length)delete all[kk];saveOneOffLogs(all);try{oneOffLogsRefresh();}catch(e){}try{ltSync([kk]);renderLifeGuide();}catch(e){}},
      [{label:'추가',run:()=>by(()=>openOneOffLog(defId,null,kk))}],
      idx=>{const drop=new Set(idx.map(j=>a[j]&&a[j].i));const all=loadOneOffLogs();all[kk]=(all[kk]||[]).filter((x,i)=>!drop.has(i));if(!all[kk].length)delete all[kk];saveOneOffLogs(all);try{oneOffLogsRefresh();}catch(e){}try{ltSync([kk]);renderLifeGuide();}catch(e){}});
      return true;}
    sheet(name,a.map(o=>({txt:txt(o),edit:()=>openOneOffLog(defId,o.i,activeDateKey)})),()=>{const all=loadOneOffLogs(),k=activeDateKey;all[k]=(all[k]||[]).filter(x=>x&&x.defId!==defId);if(!all[k].length)delete all[k];saveOneOffLogs(all);try{oneOffLogsRefresh();}catch(e){}});
    return true;
  }
  try{lgWrapAny('openOneOffLog',f=>function(defId,idx){
    try{if(!BY){const d=loadOneOffDefinitions().find(x=>x.id===defId);if(d&&d.type==='mood'){const nm=String(d.name||'').trim()||'상태';if(moodSheet(defId,nm))return;}}}catch(e){}
    const r=f.apply(this,arguments);if(BY)setTimeout(noDel,60);return r;
  });}catch(e){}
  try{lgWrapAny('oneOffLogQuick',f=>function(d){
    try{if(!BY&&d&&d.type==='mood'&&moodSheet(d.id,String(d.name||'').trim()))return;}catch(e){}
    return f.apply(this,arguments);
  });}catch(e){}
  /* 데일리케어 단계 */
  try{lgWrapAny('lgOpenMood',f=>function(id){
    try{const v=dailyCareNumericValue(activeDateKey,id);if(!BY&&v){const d=defOf(id)||{name:'컨디션'};const a=arguments,s=this;
      sheet(String(d.name||'컨디션'),[{txt:LG_MOOD_LABEL[v]||String(v),edit:()=>f.apply(s,a)}],()=>{const all=getDailyCareValues();if(all[activeDateKey]){delete all[activeDateKey][id];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}});return;}}catch(e){}
    return f.apply(this,arguments);
  });}catch(e){}
  /* 구간: 기록이 있으면 팝업 (일상 · 프리타임 · 퀵로그 · 데일리케어) */
  const D=m=>{m=Math.round(m);const h=Math.floor(m/60),mm=m%60;return h?(mm?`${h}시간 ${mm}분`:`${h}시간`):`${mm}분`;};
  const span=(s,e)=>{const t=x=>{const[a,b]=String(x).split(':').map(Number);return a*60+b;};return ((t(e)-t(s))%1440+1440)%1440;};
  window.lgRangeSpan=span;window.lgDurText=D;
  try{const ro=rmRangeOpen;rmRangeOpen=function(title,init,cb,opt){
    if(!BY&&init&&init.start&&init.end){const a=arguments,s=this;
      sheet(title,[{txt:`${init.start}~${init.end} · ${D(span(init.start,init.end))}`,edit:()=>ro.apply(s,a)}],()=>cb&&cb(null));return;}
    const r=ro.apply(this,arguments);if(BY)setTimeout(noDel,60);return r;
  };}catch(e){}
  /* 일상 · 프리타임: 다시 누르기를 그대로 다시 할 수 있게 (수치 수정 창 꾸밈 유지) */
  const rangeRe=(f,id,s,a)=>{
    try{const r=!BY&&loadLifeRoutines().find(x=>x.id===id&&x.range);const g=r&&rtRangeGet(id);
      if(g){const prev=REPLAY;REPLAY=()=>f.apply(s,a);try{sheet(r.name,[{txt:`${g.start}~${g.end} · ${D(span(g.start,g.end))}`,edit:()=>f.apply(s,a)}],()=>{const L=loadLifeLogs(),k=activeDateKey;L[k]=(L[k]||[]).filter(x=>!(x&&x.routineId===id));saveLifeLogs(L);});}finally{REPLAY=prev;}return true;}}catch(e){console.warn(e);}
    return false;
  };
  /* lgWrap로 다시 감으면 위(다시 눌렀을 때 창)에서 바로 바꿔 둔 함수가 빠지므로, 지금 함수를 그대로 감쌈 */
  try{const f=handleRoutineRowTap;handleRoutineRowTap=keep(function(ev,id){if(rangeRe(f,id,this,arguments))return;return f.apply(this,arguments);});}catch(e){}
  try{const f=toggleLifeRoutine;toggleLifeRoutine=keep(function(id){if(rangeRe(f,id,this,arguments))return;return f.apply(this,arguments);});}catch(e){}
})();

/* ===== 1203-17 지금 시간대 캡슐: 시간 기록뿐 아니라 수치 · 단계 · 구간 기록도 이름 아래에 기록 값
   (구간은 걸린 시간으로: 23:00~07:00 → 8시간) ===== */
(function(){
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  function txtOf(id,log){
    const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return '';
    const lt=typeof ltOf==='function'?ltOf(r):'';
    try{
      if(lt==='numeric'){const v=dailyCareNumericValue(lifeLogKey(),ltDefId(id));return (v!==null&&v!==undefined&&v!==''&&isFinite(Number(v)))?fmt(v)+(r.ltUnit||''):'';}
      if(lt==='mood'){const a=oneOffLogsOn(lifeLogKey(),ltDefId(id));return a.length?(MOOD_LABELS[a[a.length-1].x.value]||''):'';}
    }catch(e){}
    if(r.range){const m=/^(\d\d:\d\d)~(\d\d:\d\d)/.exec(log&&log.memo||'');if(m)return lgDurText(lgRangeSpan(m[1],m[2]));}
    const d=log&&Number(log.duration);if(d>0)return formatDurationMin(d);
    return '';
  }
  lbPeekTimes=function(){
    const k=lifeLogKey(),logs=loadLifeLogs()[k]||[];
    document.querySelectorAll('.lbPeek button').forEach(b=>{
      const m=/handleRoutineRowTap\(null,'([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(!m)return;
      const t=txtOf(m[1],logs.find(x=>x&&x.routineId===m[1]));
      const cur=b.querySelector('.pkCol .pkTm');if(cur&&cur.textContent===t)return;
      b.querySelector('.pkCol')?.replaceWith(...(b.querySelector('.pkCol .pkNm')?.childNodes||[]));
      b.classList.remove('pkHasTm');if(!t)return;
      const col=document.createElement('span');col.className='pkCol';const nm=document.createElement('span');nm.className='pkNm';
      [...b.childNodes].filter(n=>n.nodeType===3&&n.nodeValue.trim()).forEach(n=>nm.appendChild(n));
      col.appendChild(nm);const s=document.createElement('small');s.className='pkTm';s.textContent=t;col.appendChild(s);
      b.appendChild(col);b.classList.add('pkHasTm');
    });
  };
  try{lbPeekTimes();}catch(e){}
})();

/* ===== 1203-20 퀵로그 항목 추가 · 편집 창을 프리타임 편집 창과 같게
   - '기록 방식' → '구분', '세부 방식' → '세부'
   - 수치: [단위 | 목표(선택) | 그래프 ☐ 기록 화면] 한 줄 (목표 · 그래프는 따로 저장 qlExtra_v1 → 레코드 그래프에 씀)
   - 아래: 삭제 · 복제 · 취소 · 저장 (훈련 기록 부분은 나중에 훈련 타이머와 같이) ===== */
(function(){
  const $=id=>document.getElementById(id);
  const XK='qlExtra_v1';
  const xAll=()=>{try{return JSON.parse(localStorage.getItem(XK)||'{}')||{};}catch(e){return {};}};
  const xSet=(id,v)=>{const a=xAll();a[id]=Object.assign({},a[id]||{},v);try{localStorage.setItem(XK,JSON.stringify(a));}catch(e){}};
  window.lgQlExtra=xAll;
  function build(){
    const m=$('oneOffRecordModal');if(!m)return;
    m.querySelectorAll('.ufTypeBox .ufLabel,.rmSec,.rmLab').forEach(x=>{if(/기록 방식/.test(x.textContent))x.textContent='구분';if(/세부 방식/.test(x.textContent))x.textContent='세부';});
    const uf=$('oneOffUnitField'),ui=$('oneOffEditUnit');
    if(uf&&ui&&!$('qlNumRow')){
      const row=document.createElement('div');row.id='qlNumRow';row.className='qlNumRow dailyCareFormWide';
      row.innerHTML=`<div class="edF"><label>단위</label></div><div class="edF"><label>목표 <span class="fieldHint">선택</span></label><input id="qlTarget" type="number" step="any" inputmode="decimal" placeholder="예: 50"></div><div class="edF edG"><label>그래프</label><label class="edGBox"><input id="qlGraph" type="checkbox" style="width:auto"><span class="edGT">보이기</span></label></div>`;
      uf.before(row);row.querySelector('.edF').appendChild(ui);ui.placeholder='kg';uf.style.display='none';
    }
    /* 1204-2 시간(얼마나): 목표 시간 · 그래프 한 줄 */
    if(uf&&!$('qlTimeRow')){
      const tr=document.createElement('div');tr.id='qlTimeRow';tr.className='qlNumRow dailyCareFormWide qlOff';
      tr.innerHTML=`<div class="edF"><label>목표 시간 <span class="fieldHint">분 · 선택</span></label><input id="qlTTarget" type="number" min="1" step="1" inputmode="numeric" placeholder="20"></div><div class="edF edG"><label>그래프</label><label class="edGBox"><input id="qlTGraph" type="checkbox" style="width:auto"><span class="edGT">보이기</span></label></div>`;
      ($('qlNumRow')||uf).after(tr);
    }
    /* 복제 */
    const act=m.querySelector('.lifeActions'),del=$('oneOffDeleteBtn');
    if(act&&!$('qlDupBtn')){const b=document.createElement('button');b.id='qlDupBtn';b.type='button';b.className='lifeDelete qlDup hide';b.textContent='복제';b.onclick=dup;(del?del.after(b):act.prepend(b));}
  }
  function sync(){
    const m=$('oneOffRecordModal');if(!m)return;build();
    const id=$('oneOffEditId')?.value||'',t=$('oneOffEditType')?.value,row=$('qlNumRow');
    const x=id?xAll()[id]||{}:{};
    let isNum=t==='numeric';try{if(typeof RMS!=='undefined'&&RMS&&RMS.cat==='ql')isNum=RMS.m==='num'&&RMS.s==='once';}catch(e){}
    if(row)row.classList.toggle('qlOff',!isNum);
    let isTime=false,isRange=false;try{if(typeof RMS!=='undefined'&&RMS&&RMS.cat==='ql'){isTime=RMS.m==='time'&&RMS.s==='dur';isRange=RMS.m==='time'&&RMS.s==='range';}}catch(e){}
    const tr=$('qlTimeRow');if(tr)tr.classList.toggle('qlOff',!isTime);
    const tt=$('qlTTarget');if(tt&&document.activeElement!==tt&&!tt.dataset.touched)tt.value=x.target||'';
    const tg2=$('qlTGraph');if(tg2&&!tg2.dataset.touched)tg2.checked=x.graph!==false;
    /* 구간: 목표 시간 옆 그래프 */
    const slot=document.querySelector('#oneOffRecordModal #lgRgBox .lgRgGph');
    if(slot&&isRange&&!slot.querySelector('#qlRGraph')){slot.innerHTML=`<div class="edF edG"><label>그래프</label><label class="edGBox"><input id="qlRGraph" type="checkbox" style="width:auto"><span class="edGT">보이기</span></label></div>`;}
    const rg=$('qlRGraph');if(rg&&!rg.dataset.touched)rg.checked=x.graph!==false;
    const tg=$('qlTarget');if(tg&&document.activeElement!==tg&&!tg.dataset.touched)tg.value=x.target||'';
    const g=$('qlGraph');if(g&&!g.dataset.touched)g.checked=x.graph!==false;
    $('qlDupBtn')?.classList.toggle('hide',!id);
  }
  function dup(){
    const id=$('oneOffEditId')?.value||'';if(!id)return;
    const defs=loadOneOffDefinitions(),d=defs.find(x=>x.id===id);if(!d)return;
    const nid='oneoff_'+Date.now(),c={...d,id:nid,name:(d.name||'')+' 복사'};delete c.hidden;
    defs.push(c);saveOneOffDefinitions(defs);
    try{const tp=typeof tplGet==='function'&&tplGet('ol:'+id);if(tp&&typeof tplSet==='function')tplSet('ol:'+nid,JSON.parse(JSON.stringify(tp)));}catch(e){}
    const x=xAll()[id];if(x)xSet(nid,x);
    try{const q=JSON.parse(localStorage.getItem('qlRangeOpt_v1')||'{}');if(q[id]){q[nid]=q[id];localStorage.setItem('qlRangeOpt_v1',JSON.stringify(q));}}catch(e){}
    try{const k=JSON.parse(localStorage.getItem('qlRange_v1')||'{}');if(k[id]){k[nid]=k[id];localStorage.setItem('qlRange_v1',JSON.stringify(k));}}catch(e){}
    try{if(d.type==='numeric')syncOneOffNumericDefs();}catch(e){}
    try{closeOneOffRecordEditor();renderOneOffSettings();renderOneOffQuick();}catch(e){}
    try{appToast('복제했어요');}catch(e){}
    setTimeout(()=>{try{openOneOffRecordEditor(nid);}catch(e){}},200);
  }
  document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#oneOffRecordModal'))setTimeout(()=>{try{sync();}catch(x){}},0);},true);
  document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#oneOffRecordModal'))setTimeout(()=>{try{sync();}catch(x){}},60);});
  document.addEventListener('input',e=>{if(e.target&&/^(qlTarget|qlGraph|qlTTarget|qlTGraph|qlRGraph)$/.test(e.target.id))e.target.dataset.touched='1';},true);
  document.addEventListener('change',e=>{if(e.target&&/^(qlGraph|qlTGraph|qlRGraph)$/.test(e.target.id))e.target.dataset.touched='1';},true);
  try{lgWrapAny('openOneOffRecordEditor',f=>function(){['qlTarget','qlGraph','qlTTarget','qlTGraph','qlRGraph'].forEach(i=>{const e=$(i);if(e)delete e.dataset.touched;});const r=f.apply(this,arguments);setTimeout(sync,0);setTimeout(sync,120);setTimeout(sync,400);return r;});}catch(e){}
  try{lgWrapAny('updateOneOffEditorFields',f=>function(){const r=f.apply(this,arguments);try{sync();}catch(e){}return r;});}catch(e){}
  try{const rr=rmRender;rmRender=function(){const r=rr.apply(this,arguments);try{if(!$('oneOffRecordModal')?.classList.contains('hide'))sync();}catch(e){}return r;};}catch(e){}
  try{lgWrapAny('saveOneOffRecordEditor',f=>function(){
    const id=$('oneOffEditId')?.value||'',t=$('oneOffEditType')?.value,name=($('oneOffEditName')?.value||'').trim();
    const tg=Number($('qlTarget')?.value),g=$('qlGraph')?.checked!==false,before=new Set(loadOneOffDefinitions().map(d=>d.id));
    const tt=Number($('qlTTarget')?.value),tgr=$('qlTGraph')?.checked!==false,rgr=$('qlRGraph')?.checked!==false;
    const r=f.apply(this,arguments);
    const fin=()=>{try{if(t!=='numeric'&&t!=='time'&&t!=='range')return;let did=id;if(!did){const nd=loadOneOffDefinitions().filter(d=>!before.has(d.id)&&d.name===name);did=nd.length?nd[nd.length-1].id:'';}
      if(did){xSet(did,t==='time'?{target:tt>0?tt:null,graph:tgr}:t==='range'?{graph:rgr}:{target:tg>0?tg:null,graph:g});try{syncOneOffNumericDefs();}catch(e){}try{renderRecordDashboard();}catch(e){}}}catch(e){}};
    if(r&&typeof r.then==='function')return r.then(x=>{fin();return x;});fin();return r;
  });}catch(e){}
  /* 레코드: 목표 · 그래프 반영 */
  try{const L=loadDailyCareDefinitions;loadDailyCareDefinitions=function(){const a=L.apply(this,arguments);try{const x=xAll();return a.map(d=>d&&d.oneOff&&x[d.id]&&x[d.id].target?{...d,target:x[d.id].target}:d);}catch(e){return a;}};}catch(e){}
  /* 1204: 그래프에 보일지는 레코드 화면의 '보이기'에서 고름 (편집 창 체크박스 없앰) */
})();

/* ===== 메뉴별 기록은 그 메뉴에만 (2026-12-03)
   일상 루틴 · 프리타임에서 남긴 수치 · 단계 기록(숨은 퀵로그 항목 rl_…)은 퀵로그 캡슐 · 요약 · 최근 7일에서 뺌.
   달력은 그대로(필요한 만큼 보임) ===== */
(function(){
  const own=x=>!/['"]rl_/.test(String(x&&x.c||''))&&!/^rl_/.test(String(x&&x.id||''));
  try{const qi=quickLogItems;quickLogItems=function(k,cal){const a=qi.apply(this,arguments);if(cal)return a;try{
    const hid=new Set(loadOneOffDefinitions().filter(d=>d.hidden||String(d.id).startsWith('rl_')).map(d=>qlName(d)));
    return a.filter(x=>own(x)&&!(hid.has(x.n)&&!x.c));}catch(e){return a;}};}catch(e){}
  try{renderOneOffTodayLogs();}catch(e){}
})();

/* ===== 1203-15 다시: 수정 창이 매끄럽게 열리게 — 꾸밈(삭제 버튼 숨김 · 빠른 버튼 등)이 끝날 때까지 잠깐 안 보이게 했다가 한 번에 ===== */
(function(){
  const root=document.documentElement;let t=0;
  window.lgReReveal=function(){root.classList.add('lgReOpen');clearTimeout(t);
    [0,40,100,160].forEach(ms=>setTimeout(()=>{try{lgReNoDel();}catch(e){}},ms));
    t=setTimeout(()=>{try{lgReNoDel();}catch(e){}root.classList.remove('lgReOpen');},200);};
})();

/* ===== 1204-1 퀵로그 항목 추가: '다음' 아래에 '이름만으로 바로 추가' (일상 루틴 · 프리타임처럼, 체크 기록으로) ===== */
(function(){
  window.swQuick=function(){
    if(!sw)return;const v=(document.getElementById('swName')?.value||'').trim();if(!v){document.getElementById('swName')?.focus();return;}
    const def=SW_DEFS[sw.kind],d={...sw.d,name:v,type:'check'};if(!d.ic||!d.preset)d.ic=swIco(v,sw.kind==='dc'?'sparkle':'pencil');
    swClose();Promise.resolve(def.save(d)).catch(e=>console.warn(e));
  };
  ['ql','dc'].forEach(K=>{try{const st=SW_DEFS[K].steps;SW_DEFS[K].steps=function(d){const a=st.apply(this,arguments);try{const s0=a[0],r=s0.render;s0.render=function(){const o=r.apply(this,arguments);
    o.f=o.f.replace('<div class="obNote"><button type="button" class="obLink" onclick="swDetail()">자세히 설정</button></div>','<div class="obNote"><button type="button" class="obLink" onclick="swQuick()">이름만으로 바로 추가</button> · <button type="button" class="obLink" onclick="swDetail()">자세히 설정</button></div>');return o;};}catch(e){}return a;};}catch(e){}});
})();

/* ===== 1204-6 · 7 · 8 퀵로그: 프리타임과 같게
   - 메모(식사 기록으로 관리하는 메모 포함) 기록하면 상자 체크
   - 다시 누를 때: 체크 = 바로 체크 풀림(창 없음) / 메모 = [기록 상자] · 추가 · 기록 삭제 · 닫기 / 시간 = [기록 상자] · 타이머 이어서 · 기록 삭제 · 닫기 ===== */
(function(){
  const k0=()=>lifeLogKey();
  const snackIdx=(k,d)=>{const sb=(typeof snackBtn==='function'?snackBtn().name:'간식');return (loadSnackRecords()[k]||[]).map((r,i)=>({r,i})).filter(o=>o.r&&((o.r.label||sb)===d.name));};
  /* 상자 체크 */
  try{const qc=qlTodayCount;qlTodayCount=function(btn,k){const c=qc.apply(this,arguments);try{if(c&&c.n>0)return c;
    const m=/openOneOffQuick\('([^']+)'\)/.exec(btn.getAttribute('onclick')||'');const d=m&&loadOneOffDefinitions().find(x=>x.id===m[1]);
    if(d&&d.type==='meal'&&d.asMeal!==false){const n=snackIdx(k,d).length;if(n)return {n};}}catch(e){}return c;};}catch(e){}
  const refresh=()=>{['renderOneOffQuick','renderOneOffTodayLogs','renderLifeGuide','renderCustomDailyCare'].forEach(n=>{try{window[n]();}catch(e){}});try{oneOffLogsRefresh();}catch(e){}};
  const f=openOneOffQuick;
  openOneOffQuick=function(id){
    try{
      const d=loadOneOffDefinitions().find(x=>x.id===id);if(!d)return f.apply(this,arguments);
      const k=k0(),nm=String(d.name||'').replace(/⟪[a-z0-9_]+⟫\s*/g,'').trim();
      /* 체크: 다시 누르면 바로 풀림 */
      if(d.type==='check'){const ex=oneOffLogsOn(k,id);if(ex.length){const all=loadOneOffLogs();all[k]=(all[k]||[]).filter(x=>x&&x.defId!==id);if(!all[k].length)delete all[k];saveOneOffLogs(all);refresh();return;}}
      /* 메모 */
      if(d.type==='meal'){
        if(d.asMeal!==false){const ent=snackIdx(k,d);if(ent.length){
          lgReSheet(nm,ent.map(o=>({txt:(String(o.r.text||'').trim()||nm),edit:()=>openSnackRecord(k,o.i)})),async()=>{
            for(const o of ent.slice().sort((a,b)=>b.i-a.i)){try{routineInputContext={mode:'snack',dateKey:k,index:o.i};await deleteSnackRecordFromSheet();}catch(e){}}refresh();},
            [{label:'추가',run:()=>{/* 1217 추가는 바로 기록 입력창 (데일리케어 메모도 프리타임 · 퀵로그와 같게) */const go=()=>openRoutineInputSheet({mode:'snack',title:nm,hint:'간단히 적어주세요.',dateKey:k,index:null,value:'',label:d.name,calendarEdit:false});if(window.lgReBypass)lgReBypass(go);else go();}}],async idx=>{const sel=idx.map(j=>ent[j]).filter(Boolean).sort((a,b)=>b.i-a.i);window.__noAsk=true;try{for(const o of sel){try{routineInputContext={mode:'snack',dateKey:k,index:o.i};await deleteSnackRecordFromSheet();}catch(e){}}}finally{window.__noAsk=false;}});return;}}
        /* 1217 데일리케어 메모(숨은 dm_)처럼 메모 기록으로 남은 것도 같은 창 */
        {const ex=oneOffLogsOn(k,id);if(ex.length){
          lgReSheet(nm,ex.map(o=>({txt:((()=>{try{return oneOffLogText(o.x,d);}catch(e){return String(o.x.memo||'');}})()||nm),edit:()=>openOneOffLog(id,o.i,k)})),()=>{const all=loadOneOffLogs();all[k]=(all[k]||[]).filter(x=>x&&x.defId!==id);if(!all[k].length)delete all[k];saveOneOffLogs(all);refresh();},
            [{label:'추가',run:()=>{const go=()=>{if(d.asMeal!==false)openRoutineInputSheet({mode:'snack',title:nm,hint:'간단히 적어주세요.',dateKey:k,index:null,value:'',label:d.name,calendarEdit:false});else openOneOffLog(id,null,k);};if(window.lgReBypass)lgReBypass(go);else go();}}],idx=>{const drop=new Set(idx.map(j=>ex[j]&&ex[j].i));const all=loadOneOffLogs();all[k]=(all[k]||[]).filter((x,i)=>!drop.has(i));if(!all[k].length)delete all[k];saveOneOffLogs(all);});return;}}
      }
      /* 시간(얼마나) */
      if(typeof qkOf==='function'&&qkOf(id)==='time'){
        const t=qtGet(),v=Number(dailyCareNumericValue(k,id))||0;
        if(v>0&&!(t&&t.id===id)){
          lgReSheet(nm,[{txt:`오늘 ${formatDurationMin(v)}`,edit:()=>openCustomDailyCareNumericPopup(id)}],()=>dcClearNumeric(id),
            t?[]:[{label:'추가',run:()=>window.lgAddPick&&lgAddPick(nm,()=>{qtSet({id,start:Date.now()});refresh();try{appToast(`${nm} 타이머를 시작했어요`);}catch(e){}},()=>window.lgAddMin&&lgAddMin(id))}]);return;}
      }
    }catch(e){console.warn(e);}
    return f.apply(this,arguments);
  };
  try{renderOneOffQuick();}catch(e){}
})();

/* ===== 1204 퀵로그 창 아이콘: 기록 창 · 기록 수정 버튼 창 · 기록 수정 창의 초록 원 안에 내가 고른 아이콘
   (제목 옆에 따로 붙던 아이콘은 뺌) ===== */
(function(){
  const IDS=['routineInputSheet','oneOffLogModal','dailyCareNumericModal','routineActionSheet'];
  const TITLE={routineInputSheet:'routineInputTitle',oneOffLogModal:'olTitle',dailyCareNumericModal:'dailyCareNumericModalTitle',routineActionSheet:'routineActionTitle'};
  let CUR=null;
  const TYPE_IC=new Proxy({},{get:()=>''}); /* 1206-3: 아이콘을 없앤 항목은 빈 원 */
  const tok=s=>{const m=/⟪[a-z0-9_]+⟫/.exec(String(s||''));return m?m[0]:'';};
  function qlType(d){if(!d)return 'check';if(d.type==='mood')return 'mood';if(d.type==='meal'||d.type==='memo')return 'memo';if(d.type==='check')return 'check';
    let k='';try{k=(qkAll()||{})[d.id]||'';}catch(e){}return k==='time'?'time':k==='range'?'range':k==='count'?'count':'numeric';}
  function rtType(r){if(!r)return 'check';if(r.lt==='numeric')return 'numeric';if(r.lt==='mood')return 'mood';if(r.type==='time')return r.range?'range':'time';return r.type||'check';}
  const setQl=id=>{try{const d=loadOneOffDefinitions().find(x=>x.id===id);CUR=d?{kind:'ql',id,name:d.name,icon:tok(d.icon)||TYPE_IC[qlType(d)],own:!!tok(d.icon),at:Date.now()}:null;}catch(e){CUR=null;}};
  const setRt=id=>{try{const r=loadLifeRoutines().find(x=>x.id===id);CUR=r?{kind:'rt',id,name:r.name,icon:tok(r.icon)||String(r.icon||'').trim()||TYPE_IC[rtType(r)],own:!!String(r.icon||'').trim(),at:Date.now()}:null;}catch(e){CUR=null;}};
  const setQlByName=nm=>{try{const d=loadOneOffDefinitions().find(x=>x.name===nm);if(d)setQl(d.id);}catch(e){}};
  window.lgQlIcon=setQl;
  /* 1204-31 데일리케어도: 아이콘 있으면 그 아이콘, 없으면 하트 */
  const setDc=id=>{try{const d=dailyCareDef(id)||(loadDailyCareDefinitions()||[]).find(x=>x.id===id);if(!d){CUR=null;return;}const raw=String(d.icon||'').trim();CUR={kind:'dc',id,name:d.name,icon:tok(raw)||raw||'',own:false,at:Date.now()};}catch(e){CUR=null;}};
  window.lgIcDc=setDc;
  window.__lgIcDbg=()=>CUR;
  function apply(el){
    if(!CUR||Date.now()-CUR.at>8000)return;
    const t=document.getElementById(TITLE[el.id]);
    if(t&&CUR.name&&!(t.textContent||'').includes(CUR.name))return;
    /* 1204-32: 루틴도 고른 아이콘은 원 안에 (제목 앞 아이콘은 뺌) */
    const I=CUR.icon||'';
    const ic=el.querySelector('.ipIc');
    if(ic&&!I){if(ic.textContent.trim()||ic.querySelector('svg')){ic.textContent='';}ic.dataset.lgIc='';ic.classList.remove('hide');ic.classList.add('lgIcEmpty');}
    else if(ic&&!(ic.dataset.lgIc===I&&(ic.querySelector('svg')||ic.textContent.trim()===I))&&!ic.textContent.includes(I)){ic.textContent=I;ic.dataset.lgIc=I;ic.classList.remove('hide','lgIcEmpty');}
    if(t){t.querySelectorAll('.appIco').forEach(x=>x.remove());const n=t.firstChild;if(n&&n.nodeType===3){const nv=n.nodeValue.replace(/^\s*⟪[a-z0-9_]+⟫\s*/,'').replace(/^\s+/,'');if(nv!==n.nodeValue)n.nodeValue=nv;}}
  }
  function watch(){IDS.forEach(id=>{const m=document.getElementById(id);if(!m||m.__lgIc)return;m.__lgIc=1;
    new MutationObserver(()=>{if(!m.classList.contains('hide'))[20,80,200,420,700].forEach(ms=>setTimeout(()=>apply(m),ms));}).observe(m,{attributes:true,attributeFilter:['class']});
    let q=0;new MutationObserver(()=>{if(q||m.classList.contains('hide'))return;q=1;requestAnimationFrame(()=>{q=0;try{apply(m);}catch(e){}});}).observe(m,{childList:true,subtree:true});});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
  /* 어떤 퀵로그 항목을 여는지 */
  try{const f=openOneOffQuick;openOneOffQuick=function(id){setQl(id);return f.apply(this,arguments);};}catch(e){}
  try{const f=openOneOffLog;openOneOffLog=function(id){setQl(id);return f.apply(this,arguments);};}catch(e){}
  try{const f=openSnackRecord;openSnackRecord=function(k,i){try{const r=(loadSnackRecords()[k]||[])[i];setQlByName((r&&r.label)||snackBtn().name);}catch(e){}return f.apply(this,arguments);};}catch(e){}
  try{const f=openCustomDailyCareNumericPopup;openCustomDailyCareNumericPopup=function(id){if(loadOneOffDefinitions().some(d=>d.id===id&&!String(id).startsWith('rl_')))setQl(id);return f.apply(this,arguments);};}catch(e){}
  try{const f=lgCalNum;lgCalNum=function(id){setQl(id);return f.apply(this,arguments);};}catch(e){}
  /* 일상 루틴 · 프리타임 · 데일리케어를 열면 퀵로그 아이콘은 쓰지 않음 */
  ['handleRoutineRowTap','toggleLifeRoutine','openRoutineModal','openDailyCareItemEditor'].forEach(n=>{try{const f=window[n];if(typeof f!=='function')return;window[n]=function(a,b){CUR=null;try{if(n==='handleRoutineRowTap')setRt(b);else if(n==='toggleLifeRoutine')setRt(a);}catch(e){}return f.apply(this,arguments);};}catch(e){}});
  try{const f=openCustomDailyCareNumericPopup;openCustomDailyCareNumericPopup=function(id){try{if(String(id).startsWith('rl_')){if(!(CUR&&CUR.kind==='rt'&&'rl_'+CUR.id===id))setRt(String(id).slice(3));}else if(!loadOneOffDefinitions().some(x=>x.id===id))setDc(id);}catch(e){}return f.apply(this,arguments);};}catch(e){}
})();

/* ===== 1204 수치 기록 수정 창 (일상 · 프리타임 · 퀵로그 모두): 빠른 입력 4개 + '날짜 기록 · 다른 날로 옮기기' ===== */
(function(){
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  function deco(){
    const m=document.getElementById('dailyCareNumericModal');if(!m||m.classList.contains('hide')||m.classList.contains('lgDcAdd'))return;
    let id='';try{id=dailyCareNumericPopupId||'';}catch(e){}
    if(!id){try{id=m.dataset.id||'';}catch(e){}}
    const d=id&&loadDailyCareDefinitions().find(x=>x.id===id);if(!d||d.type!=='numeric'||(typeof lgIsMood==='function'&&lgIsMood(d)))return;
    const k=activeDateKey,v=dailyCareNumericValue(k,id);
    const has=v!==null&&v!==undefined&&v!==''&&isFinite(Number(v));
    const sheet=m.querySelector('.lifeSheet')||m,inp=document.getElementById('dailyCareNumericPopupInput');
    let unit=d.unit||'',target=Number(d.target)||0;
    if(String(id).startsWith('rl_')){const r=loadLifeRoutines().find(x=>'rl_'+x.id===id);if(r){unit=r.ltUnit||unit;target=Number(r.target)||target;}}
    const isQl=!String(id).startsWith('rl_')&&loadOneOffDefinitions().some(x=>x.id===id);
    let qk='';try{qk=isQl&&typeof qkOf==='function'?qkOf(id)||'':'';}catch(e){}
    if(isQl){try{const x=(window.lgQlExtra&&lgQlExtra())||{};const t=Number((x[id]||{}).target);if(t>0)target=t;}catch(e){}}
    {const w=isQl&&qk==='time';if(m.classList.contains('lgTimeSheet')!==w)m.classList.toggle('lgTimeSheet',w);}
    if(sheet.querySelector('.rasQuick.ltDeco'))sheet.querySelectorAll('.lgNumQ').forEach(x=>x.remove());
    if(has&&inp&&window.lgQuickFill&&!String(id).startsWith('rl_')&&!sheet.querySelector('.rasQuick')){const q=document.createElement('div');q.className='rasQuick lgNumQ';(inp.closest('.dailyCarePopupInputWrap,.routineInputUnitRow')||inp).after(q);
      if(qk==='time')lgQuickFill(q,inp,lgQuickSteps(target||0,true),'분');else lgQuickFill(q,inp,lgQuickSteps(target||Number(v)||0,false),unit);}
    /* 퀵로그 수치: 일상 루틴처럼 '기록 30 / 50kg' · '목표 50kg' */
    const isDcN=!isQl&&!String(id).startsWith('rl_');
    if((isQl&&qk!=='time')||isDcN){
      const E=x=>escapeLife(String(x==null?'':x));
      sheet.querySelectorAll('.lgNumNow,.lgNumGoal').forEach(x=>x.remove());
      const head=sheet.querySelector('.ipHd,.lifeSheetHead');
      if(has){const h=`<div class="cmNow lgNumNow"><span>기록</span><b>${E(fmt(v))}</b><em>${target?` / ${E(fmt(target))}${E(unit)}`:E(unit)}</em></div>`;if(head)head.insertAdjacentHTML('afterend',h);else sheet.insertAdjacentHTML('afterbegin',h);}
      const hint=sheet.querySelector('.dailyCareNumericPopupHint');
      if(target&&!(hint&&hint.offsetParent&&/목표/.test(hint.textContent))){const g=document.createElement('div');g.className='dailyCareNumericPopupHint lgNumGoal';g.textContent=`목표 ${fmt(target)}${unit}`;const w=inp&&(inp.closest('.dailyCarePopupInputWrap,.routineInputUnitRow')||inp);if(w)w.before(g);}
    }
    sheet.querySelector('.lgMoveRow.lgNumMv')?.remove();
    if(has){const row=document.createElement('div');row.className='lgMoveRow lgNumMv';row.dataset.k=k;row.dataset.id=id;row.innerHTML=`<span>${lgMD(k)} 기록</span><button type="button">다른 날로 옮기기</button>`;
      row.querySelector('button').onclick=async()=>{
        const to=await lgPickDate('어느 날로 옮길까요?',k);if(!to||to===k)return;
        const all=getDailyCareValues(),src=all[k]||{},val=src[id];if(val===undefined)return;
        if(all[to]&&all[to][id]!==undefined&&!await appConfirm(`${lgMD(to)}에 이미 기록이 있어요. 바꿀까요?`,{ok:'바꾸기'}))return;
        delete src[id];if(!Object.keys(src).length)delete all[k];(all[to]=all[to]||{})[id]=val;localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
        try{ltSync([k,to]);}catch(e){}closeCustomDailyCareNumericPopup();lgAfterMove();appToast(`${lgMD(to)}로 옮겼어요`);
      };
      const act=sheet.querySelector('.lifeActions');act?act.before(row):sheet.appendChild(row);}
  }
  const m0=()=>document.getElementById('dailyCareNumericModal');
  function watch(){const m=m0();if(!m||m.__lgNum)return;m.__lgNum=1;new MutationObserver(()=>{if(!m.classList.contains('hide'))[60,160,320].forEach(ms=>setTimeout(deco,ms));else{m.querySelectorAll('.lgNumQ,.lgNumMv,.lgNumNow,.lgNumGoal').forEach(x=>x.remove());if(m.classList.contains('lgTimeSheet'))m.classList.remove('lgTimeSheet');}}).observe(m,{attributes:true,attributeFilter:['class']});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
})();

/* ===== 1204 아이콘: '자세히' 편집 창에서 새로 만들 때도 이름으로 아이콘 자동 · 아이콘 선택 창에 '아이콘 없애기' ===== */
(function(){
  const PAIRS=[['rName','rIcon','openRoutineModal'],['oneOffEditName','oneOffEditIcon','openOneOffRecordEditor'],['dailyCareEditName','dailyCareEditIcon','openDailyCareItemEditor']];
  const $=id=>document.getElementById(id);
  PAIRS.forEach(([nm,ic,fn])=>{
    try{lgWrapAny(fn,f=>function(id){const r=f.apply(this,arguments);try{const i=$(ic);if(i){i.dataset.lgNew=id?'':'1';i.dataset.lgAuto='';i.dataset.lgNone='';
      /* 1206-5: 새 항목 = 구분 '체크', 아이콘은 메뉴 기본 (일상 루틴 체크 · 프리타임 찻잔 · 퀵로그 말풍선 · 데일리케어 반짝이) */
      if(!id){const pk=()=>{try{const b=document.querySelector('#'+({openRoutineModal:'routineModal',openOneOffRecordModal:'oneOffRecordModal',openOneOffRecordEditor:'oneOffRecordModal',openDailyCareItemEditor:'dailyCareItemModal'})[fn]+' .rmBox');if(b&&!b.closest('.hide')&&!b.dataset.lgPk){b.dataset.lgPk='1';rmPick('check');}}catch(e){}};document.querySelectorAll('.rmBox[data-lg-pk]').forEach(x=>delete x.dataset.lgPk);pk();setTimeout(pk,0);setTimeout(pk,80);
        const dflt=fn==='openRoutineModal'?(($('rBlock')?.value||arguments[1])==='free'?'cup':'checkc'):fn==='openOneOffRecordEditor'?'chat':'sparkle';
        i.value=`⟪${dflt}⟫`;i.dataset.lgAuto='';i.dispatchEvent(new Event('input',{bubbles:true}));}}}catch(e){}return r;});}catch(e){}
    document.addEventListener('input',e=>{
      return; /* 1206-5: 자세히 설정에서는 이름으로 고르지 않음 (메뉴 기본 아이콘) */
      if(i.value.trim()&&i.dataset.lgAuto!=='1')return;
      const v=e.target.value.trim();let g='';try{g=v?swIco(v,'heart'):'';}catch(x){}
      const nv=g&&g!=='heart'?`⟪${g}⟫`:'';if(i.value!==nv){i.value=nv;i.dataset.lgAuto=nv?'1':'';i.dispatchEvent(new Event('input',{bubbles:true}));}
    },true);
  });
  /* 아이콘 선택 창: 지금 아이콘이 있으면 '아이콘 없애기' */
  let target='';
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.icOpenBtn,.ipIcBtn,[data-ic-open]');if(!b)return;
    const f=PAIRS.map(p=>$(p[1])).find(i=>i&&i._icRow&&i._icRow.contains(b));target=f?f.id:'';
    setTimeout(deco,30);},true);
  /* 1204-27 아이콘 선택 창: [아이콘 없애기 | 취소 | 저장] — 고른 아이콘은 '저장'을 눌러야 들어감 */
  let pend=null;
  function deco(){
    const p=$('iconPickerPopup');if(!p||p.classList.contains('hide'))return;
    const i=$(target),act=p.querySelector('.routineInputActions');if(!act)return;
    if(!i){act.classList.remove('lgIcAct');act.innerHTML='<button type="button" class="icPopClose">닫기</button>';return;}
    const m=/⟪([a-z0-9_]+)⟫/.exec(i?i.value:'');pend=m?m[1]:'';
    act.classList.add('lgIcAct');
    act.innerHTML='<button type="button" class="lgIcNone">아이콘 없애기</button><button type="button" class="lgIcCancel">취소</button><button type="button" class="lgIcSave">저장</button>';
    if(!p.__lgIc){p.__lgIc=1;
      p.addEventListener('click',e=>{
        const pb=e.target.closest('.icPickBtn');
        if(pb&&act.classList.contains('lgIcAct')){e.stopPropagation();e.preventDefault();pend=pb.dataset.ic;p.querySelectorAll('.icPickBtn').forEach(x=>x.classList.toggle('on',x===pb));return;}
        if(e.target.closest('.lgIcNone')){e.stopPropagation();pend='';p.querySelectorAll('.icPickBtn.on').forEach(x=>x.classList.remove('on'));return;}
        if(e.target.closest('.lgIcCancel')){e.stopPropagation();p.classList.add('hide');return;}
        if(e.target.closest('.lgIcSave')){e.stopPropagation();const t=$(target);
          if(t){const nv=pend?`⟪${pend}⟫`:'';if(t.value!==nv){t.value=nv;t.dataset.lgAuto='';t.dataset.lgNone=nv?'':'1';t.dispatchEvent(new Event('input',{bubbles:true}));}}
          p.classList.add('hide');return;}
      },true);}
  }
})();

/* ===== 1204-15 지운 항목은 지운 날에만 되살리기 (일상 루틴 · 프리타임 · 퀵로그 · 데일리케어 모두)
   기본 항목도 일반 항목처럼: '삭제한 ○○ 다시 추가' 버튼은 없앰 ===== */
(function(){
  const K='lgTrash_v1',today=()=>getLocalDateKey(new Date());
  const load=()=>{let a=[];try{a=JSON.parse(localStorage.getItem(K)||'[]');}catch(e){}const t=today();return (Array.isArray(a)?a:[]).filter(x=>x&&x.date===t);};
  const save=a=>{try{localStorage.setItem(K,JSON.stringify(a));}catch(e){}};
  let quiet=0;
  function put(menu,def){if(quiet||!def||!def.id||String(def.id).startsWith('rl_')||def.hidden)return;const a=load().filter(x=>!(x.menu===menu&&x.id===def.id));a.push({menu,id:def.id,name:def.name||'',date:today(),def:JSON.parse(JSON.stringify(def))});save(a);}
  /* 지우는 순간을 저장 함수에서 알아챔 (한 개 · 여러 개 · 편집 창 어디서 지워도) */
  try{const f=saveLifeRoutines;saveLifeRoutines=function(list){try{if(!quiet){const now=new Set((list||[]).map(x=>x&&x.id));loadLifeRoutines().forEach(r=>{if(r&&!now.has(r.id))put('rt',r);});}}catch(e){}return f.apply(this,arguments);};}catch(e){}
  try{const f=saveOneOffDefinitions;saveOneOffDefinitions=function(list){try{if(!quiet){const now=new Set((list||[]).map(x=>x&&x.id));loadOneOffDefinitions().forEach(d=>{if(d&&!now.has(d.id))put('ql',d);});}}catch(e){}return f.apply(this,arguments);};}catch(e){}
  try{const f=saveDailyCareDeletedIds;saveDailyCareDeletedIds=function(ids){try{if(!quiet){const old=loadDailyCareDeletedIds();[...ids].forEach(id=>{if(!old.has(id)){const d=dailyCareDef(id);if(d&&!d.oneOff&&!String(id).startsWith('rl_'))put('dc',d);}});}}catch(e){}return f.apply(this,arguments);};}catch(e){}
  function restore(menu,id){
    const a=load(),x=a.find(t=>t.menu===menu&&t.id===id);if(!x)return;
    quiet++;
    try{
      if(menu==='rt'){const L=loadLifeRoutines();if(!L.some(r=>r.id===id)){L.push(x.def);saveLifeRoutines(L);}try{if(x.def.lt&&typeof ltEnsureDef==='function')ltEnsureDef(x.def);}catch(e){}}
      else if(menu==='ql'){const D=loadOneOffDefinitions();if(!D.some(d=>d.id===id)){D.push(x.def);saveOneOffDefinitions(D);}try{syncOneOffNumericDefs();}catch(e){}}
      else if(menu==='dc'){const s=loadDailyCareDeletedIds();s.delete(id);localStorage.setItem(DAILY_CARE_DELETED_IDS_KEY,JSON.stringify([...s]));
        if(!['protein','water','sleep'].includes(id)){const D=loadDailyCareDefinitions();if(!D.some(d=>d.id===id)){D.push({...x.def,enabled:x.def.enabled!==false});saveDailyCareDefinitions(D);}}}
    }finally{quiet--;}
    save(a.filter(t=>t!==x));
    ['renderLifeGuide','renderInactiveRoutineManager','renderOneOffSettings','renderOneOffQuick','renderDailyCareSettings','update','renderCalendarSearchControls'].forEach(n=>{try{window[n]&&window[n]();}catch(e){}});
    try{appToast(`${x.name||'항목'} 되살렸어요`);}catch(e){}
  }
  window.lgTrashRestore=restore;
  function list(root,menu,filter){
    if(!root)return;root.querySelectorAll('.lgTrash').forEach(x=>x.remove());root.querySelectorAll('.dcRestore').forEach(x=>x.remove());
    const a=load().filter(x=>x.menu===menu&&(!filter||filter(x.def)));if(!a.length)return;
    const E=s=>escapeLife(String(s||''));
    root.insertAdjacentHTML('beforeend',`<div class="lgTrash"><div class="lgTrashHd">오늘 지운 항목 <span>오늘이 지나면 완전히 지워져요</span></div>${a.map(x=>`<div class="lgTrashRow"><span>${E(x.name)}</span><button type="button" onclick="lgTrashRestore('${menu}','${E(x.id)}')">되살리기</button></div>`).join('')}</div>`);
  }
  const isFreeMgr=()=>/프리타임/.test(document.getElementById('routineKindAddBtn')?.textContent||'');
  [['renderInactiveRoutineManager','inactiveRoutineManagerList','rt',d=>isFreeMgr()?d.block==='free':d.block!=='free'],['renderOneOffSettings','oneOffSettingsList','ql',null],['renderDailyCareSettings','dailyCareSettingsList','dc',null]].forEach(([fn,root,menu,flt])=>{
    try{lgWrapAny(fn,f=>function(){const r=f.apply(this,arguments);try{list(document.getElementById(root),menu,flt);}catch(e){}return r;});}catch(e){}
  });
})();

/* ===== 1204 기록 창 맞추기 (일상 루틴 기준) ===== */
(function(){
  /* 단계 기록 수정 창 제목: '기록 수정' 빼고 이름만 · 메모 창은 일상 루틴 메모 창처럼 ('내용' 글씨 · 안내 글씨 없이, 가운데) */
  try{lgWrapAny('openOneOffLog',f=>function(){const r=f.apply(this,arguments);try{const m=document.getElementById('oneOffLogModal'),lab=document.getElementById('olMemoLab'),ta=document.getElementById('olMemo');
      const memo=!!(lab&&/^내용$/.test(lab.textContent.trim()));if(m&&m.classList.contains('lgMemoMode')!==memo)m.classList.toggle('lgMemoMode',memo);
      if(memo&&ta){ta.placeholder='';setTimeout(()=>{try{if(!m.classList.contains('hide')&&!ta.closest('.hide'))ta.focus();}catch(e){}},120);}}catch(e){}
    try{const t=document.getElementById('olTitle');if(t){const n=[...t.childNodes].find(x=>x.nodeType===3&&/ 기록 수정\s*$/.test(x.nodeValue));if(n)n.nodeValue=n.nodeValue.replace(/ 기록 수정\s*$/,'');}}catch(e){}return r;});}catch(e){}
})();

/* ===== 1204-24 레코드: 위 상자(주·월·년)가 아래 상자에 겹쳐 모서리가 깨지던 것 ===== */
(function(){
  function fix(){try{const h=document.querySelector('#viewAll_v2 .recordHero');if(!h||!h.offsetParent||window.scrollY>2)return;
    h.style.marginTop='0px';const ps=h.style.position;h.style.position='static';const nat=h.getBoundingClientRect().top;h.style.position=ps;
    const st=parseFloat(getComputedStyle(h).top)||0;const d=Math.max(0,Math.round((st-nat)*100)/100);h.style.marginTop=d+'px';}catch(e){}}
  window.lgFixRecordHero=fix;
  try{lgWrapAny('renderRecordDashboard',f=>function(){const r=f.apply(this,arguments);requestAnimationFrame(fix);return r;});}catch(e){}
  window.addEventListener('resize',()=>requestAnimationFrame(fix));
})();

/* ===== 1204-28 달력: 일상 루틴 · 프리타임의 숫자 · 단계 기록은 퀵로그 상자에서 빼고,
   달력 FREE TIME 상자 글은 프리타임 창 오늘 기록 캡슐과 같게 (20분 · 40 / 50kg · 좋음 · 항목 | 내용) ===== */
(function(){
  const fmt=v=>{try{return formatDailyCareNumber(v);}catch(e){return String(v);}};
  const has=x=>x!==null&&x!==undefined&&x!==''&&isFinite(Number(x));
  function sum(r,k,log){
    if(!r)return '';
    const lt=typeof ltOf==='function'?ltOf(r):'';
    try{
      if(lt==='numeric'){const v=dailyCareNumericValue(k,ltDefId(r.id));const tg=Number(r.target)>0?Number(r.target):0;return has(v)?fmt(v)+(tg?' / '+fmt(tg):'')+(r.ltUnit||''):'';}
      if(lt==='mood'){const a=oneOffLogsOn(k,ltDefId(r.id));return a.length?(MOOD_LABELS[a[a.length-1].x.value]||''):'';}
    }catch(e){}
    let v='';
    try{if(r.range){const m=/^(\d\d:\d\d)~(\d\d:\d\d)/.exec(log&&log.memo||'');if(m)v=`${m[1]}~${m[2]} · ${lgDurText(lgRangeSpan(m[1],m[2]))}`;}}catch(e){}
    if(!v&&window.ftVal)v=ftVal(r,log)||'';
    try{if(r.type==='time'&&rasIsReading(r)){const bk=rasBooksOf(k);if(bk)v=(v?v+' · ':'')+bk;}}catch(e){}
    try{const ents=freeLogEntries(log);if(ents.length&&window.ftMemo){const s=ftMemo(r,ents[0]);v=v?v+' · '+s:s;}}catch(e){}
    return v;
  }
  window.lgFreeSum=sum;
  try{const b=buildCalendarDayRecord;buildCalendarDayRecord=function(k){
    const d=b.apply(this,arguments);
    try{if(d&&Array.isArray(d.free)){const logs=loadLifeLogs()[k]||[],rs=loadLifeRoutines();
      d.free=d.free.map(f=>{const r=(f[3]&&rs.find(x=>x.id===f[3]))||rs.find(x=>x.block==='free'&&x.name===f[0]);if(!r)return f;
        const log=logs.find(x=>x&&x.routineId===r.id);const ents=freeLogEntries(log);
        let t;if(typeof f[4]==='number'&&f[4]>=0&&ents.length>1)t=window.ftMemo?ftMemo(r,ents[f[4]]):ents[f[4]];else t=sum(r,k,log);
        const g=f.slice();g[2]=t||'';return g;});}}catch(e){console.warn(e);}
    return d;};}catch(e){}
  /* 퀵로그 상자: 루틴에서 쓴 숫자 · 단계(rl_)는 뺌 */
  try{const q=quickLogItems;quickLogItems=function(k,cal){const a=q.apply(this,arguments);if(!cal||!Array.isArray(a))return a;
    try{const rl=new Set(loadLifeRoutines().map(r=>r.name));const ql=new Set(loadOneOffDefinitions().filter(d=>!String(d.id).startsWith('rl_')&&!d.hidden).map(d=>qlName?qlName(d):d.name));
      return a.filter(x=>{const c=String(x&&x.c||'');if(/'rl_/.test(c))return false;const n=x&&x.n;return !(n&&rl.has(n)&&!ql.has(n));});}catch(e){return a;}};}catch(e){}
})();

/* ===== 1206-1 편집 창: 꼭 쓰지 않아도 되는 칸은 제목 옆에 작은 '선택' · 예시는 '예: …' ===== */
(function(){
  const OPT=/^(단위|목표|하루 목표|목표 시간|목표 시간 \(이상\)|시작 이름|종료 이름|시작 시각|종료 시각|목표 시작 시각|목표 종료 시각|잠시 쉬기|색|빠른 입력|캘린더에 보일 짧은 이름)$/;
  const MS=['routineModal','oneOffRecordModal','dailyCareItemModal'];
  function fix(m){
    m.querySelectorAll('.ufLabel,.rmSec,label,.edF>span,.edLab,.lgRgT,#dailyCareUnitLabel').forEach(x=>{
      if(x.querySelector('input[type=radio],input[type=checkbox]'))return;
      const n=[...x.childNodes].find(c=>c.nodeType===3&&c.nodeValue.trim());if(!n)return;
      let t=n.nodeValue.trim();if(t==='하루 목표'){t='목표';n.nodeValue='목표';}if(!OPT.test(t))return;
      if(x.classList.contains('lgLabT'))return;
      const sib=n.nextSibling;const has=x.querySelector('.fieldHint,.lgOptHint')||(sib&&sib.nodeType===1&&/선택/.test(sib.textContent));
      if(has){const h=x.querySelector('.fieldHint,.lgOptHint');if(h&&/선택/.test(h.textContent)&&h.previousSibling!==n){n.after(h);}return;}
      const h=document.createElement('span');h.className='fieldHint lgOptHint';h.textContent='선택';
      if(x.matches('label')&&x.querySelector('input,select,textarea,.subSel,div')){const w=document.createElement('span');w.className='lgLabT';n.replaceWith(w);w.append(document.createTextNode(t+' '),h);}
      else{n.nodeValue=t+' ';n.after(h);}
    });
    /* 예시 문구 '예: …' 로 */
    m.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(i=>{
      let p=i.placeholder.trim();if(!p||/^예:/.test(p))return;
      if(/^직접 넣기/.test(p)){i.placeholder='예: 5, -5';return;}
      if(!/[()·:]/.test(p)&&!/^(시간|분|시|날짜)$/.test(p)&&/^[\w가-힣.,\s%]+$/.test(p)){i.placeholder='예: '+p;return;}
      const mm=/^\(?예\s*[:)]?\s*(.+?)\)?$/.exec(p)||/^(.+?)\s*\(예\)$/.exec(p);
      if(/^예\s/.test(p)||mm&&/^예/.test(p)){i.placeholder='예: '+p.replace(/^\(?예\s*[:)]?\s*/,'').replace(/\)$/,'');}
    });
  }
  let q=0;
  function run(){q=0;MS.forEach(id=>{const m=document.getElementById(id);if(m&&!m.classList.contains('hide'))try{fix(m);}catch(e){}});}
  function watch(){MS.forEach(id=>{const m=document.getElementById(id);if(!m||m.__lgOpt)return;m.__lgOpt=1;new MutationObserver(()=>{if(q)return;q=1;requestAnimationFrame(run);}).observe(m,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
  window.lgOptFix=run;
})();


/* ===== 1206-3 아이콘
   · 새 항목을 아이콘 없이 저장하면 메뉴별 기본 아이콘 (일상 루틴 체크 · 프리타임 찻잔 · 퀵로그 말풍선 · 데일리케어 반짝이)
   · '아이콘 없애기'를 고른 항목은 원만 두고 안은 비움
   · 아이콘 선택 창에서 휴대폰 이모티콘도 쓸 수 있게 ===== */
(function(){
  try{if(typeof APP_ICON_MAP!=='undefined'&&!APP_ICON_MAP.chat){APP_ICON_MAP.chat=['chat','말풍선','M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z'];
    const c=(typeof ICON_CATS!=='undefined'&&ICON_CATS.find(x=>x[0]==='일상'))||(typeof ICON_CATS!=='undefined'&&ICON_CATS[ICON_CATS.length-1]);if(c&&!c[1].includes('chat'))c[1].push('chat');}}catch(e){}
  const $=id=>document.getElementById(id);
  const DEF=[['saveRoutineFromModal','rIcon',()=>($('rBlock')?.value==='free'?'cup':'checkc')],['saveOneOffRecordEditor','oneOffEditIcon',()=>'chat'],['saveDailyCareItemEditor','dailyCareEditIcon',()=>'sparkle']];
  DEF.forEach(([fn,ic,pick])=>{try{lgWrapAny(fn,f=>function(){try{const i=$(ic);if(i&&!i.value.trim()&&i.dataset.lgNew==='1'&&i.dataset.lgNone!=='1')i.value=`⟪${pick()}⟫`;}catch(e){}return f.apply(this,arguments);});}catch(e){}});
  /* 이모티콘 칸 */
  function emo(){
    const p=$('iconPickerPopup');if(!p||p.classList.contains('hide'))return;
    const act=p.querySelector('.lgIcAct');if(!act||p.querySelector('.lgEmoRow'))return;
    const r=document.createElement('div');r.className='lgEmoRow';r.innerHTML='<span>휴대폰 이모티콘</span><input type="text" inputmode="text" maxlength="8" placeholder="" aria-label="이모티콘">';
    act.before(r);
    const inp=r.querySelector('input');
    inp.addEventListener('input',()=>{const v=inp.value.trim();let g=v;try{const seg=new Intl.Segmenter(undefined,{granularity:'grapheme'});const it=[...seg.segment(v)];g=it.length?it[it.length-1].segment:'';}catch(e){g=[...v].slice(-2).join('');}
      if(g&&!/(\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(g)){inp.value='';return;}
      inp.value=g;p.querySelectorAll('.icPickBtn.on').forEach(x=>x.classList.remove('on'));p.dataset.lgEmo=g;});
  }
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.icOpenBtn,.ufIco'))setTimeout(()=>{emo();const p=$('iconPickerPopup');if(p){p.dataset.lgEmo='';const i=p.querySelector('.lgEmoRow input');if(i)i.value='';}},60);},true);
  /* 저장: 이모티콘을 넣었으면 그것으로 */
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#iconPickerPopup .lgIcSave');if(!b)return;const p=$('iconPickerPopup');const g=p&&p.dataset.lgEmo;if(!g)return;
    e.stopPropagation();e.preventDefault();
    const tid=['rIcon','oneOffEditIcon','dailyCareEditIcon'].find(id=>{const i=$(id);return i&&i._icRow&&!i.closest('.hide');});const t=tid&&$(tid);
    if(t){t.value=g;t.dataset.lgAuto='';t.dataset.lgNone='';t.dispatchEvent(new Event('input',{bubbles:true}));}
    p.dataset.lgEmo='';p.classList.add('hide');},true);
  /* 아이콘 칸을 누르면 이모티콘 선택 해제 */
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#iconPickerPopup .icPickBtn, #iconPickerPopup .lgIcNone')){const p=$('iconPickerPopup');if(p){p.dataset.lgEmo='';const i=p.querySelector('.lgEmoRow input');if(i)i.value='';}}},true);
})();
/* 1206-3 목록: 아이콘이 없는 항목도 빈 원 */
(function(){
  let q=0;
  function run(){q=0;document.querySelectorAll('.lifeRoutineName:not(.hasIco):not(.lgNoIco)').forEach(el=>{
    if(el.querySelector(':scope>.rIco')||el.children.length)return;const t=el.textContent;if(/^\s*(⟪|\p{Extended_Pictographic})/u.test(t))return;
    el.textContent='';el.classList.add('hasIco','lgNoIco');const i=document.createElement('span');i.className='rIco lgIcEmpty';const n=document.createElement('span');n.className='rTxt';n.textContent=t.trim();el.append(i,n);});}
  try{new MutationObserver(()=>{if(q)return;q=1;requestAnimationFrame(run);}).observe(document.body,{childList:true,subtree:true});}catch(e){}
})();

/* ===== 1206-6 설정 › 퀵로그 관리: '여러 개 고르기' (루틴 관리 · 데일리케어 관리와 같게) ===== */
(function(){
  let SEL=null;
  const idOf=row=>{const m=/openOneOffRecordEditor\('([^']+)'\)/.exec(row.getAttribute('onclick')||'');return m&&m[1]!=='__snack'?m[1]:'';};
  function deco(){
    const root=document.getElementById('oneOffSettingsList');if(!root)return;
    let bar=root.parentNode.querySelector('.mgTop[data-k="ql"]');
    if(!bar){bar=document.createElement('div');bar.className='mgTop';bar.dataset.k='ql';root.parentNode.insertBefore(bar,root);}
    bar.innerHTML=SEL?`<span>${SEL.size}개 골랐어요</span><button type="button" class="mgCancel">취소</button><button type="button" class="mgDelMany" ${SEL.size?'':'disabled'}>삭제</button>`:`<button type="button" class="mgPick">여러 개 고르기</button>`;
    bar.querySelector('.mgPick')&&(bar.querySelector('.mgPick').onclick=()=>{SEL=new Set();deco();});
    bar.querySelector('.mgCancel')&&(bar.querySelector('.mgCancel').onclick=()=>{SEL=null;renderOneOffSettings();});
    bar.querySelector('.mgDelMany')&&(bar.querySelector('.mgDelMany').onclick=async()=>{
      const ids=[...SEL];if(!ids.length)return;
      if(!await appConfirm(`${ids.length}개를 삭제할까요?\n지난 기록은 그대로 보관해요.`,{ok:'삭제'}))return;
      saveOneOffDefinitions(loadOneOffDefinitions().filter(d=>!ids.includes(d.id)));
      try{syncOneOffNumericDefs();}catch(e){}
      SEL=null;renderOneOffSettings();try{renderOneOffQuick();}catch(e){}try{appToast(`${ids.length}개 삭제했어요`);}catch(e){}
    });
    root.classList.toggle('mgSelecting',!!SEL);
    root.querySelectorAll('.oneOffSettingRow').forEach(row=>{
      const id=idOf(row);row.querySelectorAll('.mgCk').forEach(x=>x.remove());
      if(!id){row.classList.toggle('mgOff',!!SEL);return;}
      if(SEL){const ck=document.createElement('span');ck.className='mgCk'+(SEL.has(id)?' on':'');row.insertBefore(ck,row.firstChild);row.classList.toggle('mgOn',SEL.has(id));}
      else row.classList.remove('mgOn');
      if(!row.__mg){row.__mg=1;row.addEventListener('click',e=>{if(!SEL)return;e.stopImmediatePropagation();e.preventDefault();SEL.has(id)?SEL.delete(id):SEL.add(id);deco();},true);}
    });
  }
  try{lgWrapAny('renderOneOffSettings',f=>function(){const r=f.apply(this,arguments);try{deco();}catch(e){}return r;});}catch(e){}
  try{lgWrapAny('closeOneOffManage',f=>function(){SEL=null;return f.apply(this,arguments);});}catch(e){}
})();

/* ===== 1209 검수센터 1차 수정 (데일리케어 편집창 · 식사 기록 연동 · 달력)
   B1 목표 칸 '선택' · B2 예시(한 번 재기 kg·50, 더해 가기 ml·2000) · B3 구간 칸 이름에서 '목표'·'(이상)' 빼기 · B4 시작·끝 이름 예시
   C1·C2 퀵로그 '식사 기록에 넣기'(일상 루틴과 같은 체크) + 켜면 '캘린더에 보일 짧은 이름'
   C3 데일리케어 메모에도 같은 체크 + 짧은 이름 (숨은 퀵로그 dm_ 의 asMeal) · 짧은 이름은 qlCalLabel_v1 {퀵로그 id: 이름}
   D1 달력 식사: 짧은 이름이 없으면 아침·점심·저녁 대신 항목 이름 ===== */
(function(){
  const $=id=>document.getElementById(id);
  const CK='qlCalLabel_v1';
  const calAll=()=>{try{return JSON.parse(localStorage.getItem(CK)||'{}')||{};}catch(e){return {};}};
  const calSet=(id,v)=>{if(!id)return;const a=calAll();v=String(v||'').trim();if(v)a[id]=v;else delete a[id];try{localStorage.setItem(CK,JSON.stringify(a));}catch(e){}};
  function hint(l){
    if(!l||l.querySelector('.lgOptHint,.fieldHint'))return;
    let w=l.querySelector(':scope>.lgLabT');
    if(!w){const n=[...l.childNodes].find(c=>c.nodeType===3&&c.nodeValue.trim());if(!n)return;w=document.createElement('span');w.className='lgLabT';w.textContent=n.nodeValue.trim()+' ';n.replaceWith(w);}
    else w.textContent=w.textContent.trim()+' ';
    const h=document.createElement('span');h.className='fieldHint lgOptHint';h.textContent='선택';w.append(h);
  }
  function calRow(id,inp){
    const w=document.createElement('div');w.id=id;w.className='dailyCareFormWide lgCalRow';
    w.innerHTML=`<label class="lgCalLab"><span class="lgLabT">캘린더에 보일 짧은 이름 <span class="fieldHint lgOptHint">선택</span></span><input id="${inp}" maxlength="12" placeholder="예: 아침, 점심, 저녁, 단백질"></label>`;
    return w;
  }
  /* ---------- 데일리케어 편집창 ---------- */
  const REN={'목표 시작 시각':'시작 시각','목표 종료 시각':'종료 시각','목표 시간 (이상)':'목표 시간'};
  function dcMode(){const on=document.querySelector('#rmBoxDc .rmM.on'),sub=document.querySelector('#rmBoxDc .rmS.on');const m=on&&/rmPick\('(\w+)'\)/.exec(on.getAttribute('onclick')||'');const s=sub&&/rmSub\('(\w*)'\)/.exec(sub.getAttribute('onclick')||'');return (m?m[1]:'')+(s&&s[1]?'.'+s[1]:'');}
  function dcFix(){
    const m=$('dailyCareItemModal');if(!m||m.classList.contains('hide'))return;
    m.querySelectorAll('label').forEach(l=>{const host=l.querySelector(':scope>.lgLabT')||l;const n=[...host.childNodes].find(c=>c.nodeType===3&&c.nodeValue.trim());if(!n)return;const v=n.nodeValue.trim();if(REN[v])n.nodeValue=REN[v]+' ';});
    hint($('dailyCareTargetField'));
    const md=dcMode(),u=$('dailyCareEditUnit'),t=$('dailyCareEditTarget');
    if(md==='num.once'){if(u)u.placeholder='예: kg';if(t)t.placeholder='예: 50';}
    else if(md==='num.add'){if(u)u.placeholder='예: ml';if(t)t.placeholder='예: 2000';}
    /* 1215: 목표에 자동으로 들어간 0은 비워서 예시만 보이게 (비워 두면 지금처럼 목표 없음으로 저장) */
    if(t&&t.value!==''&&Number(t.value)===0&&document.activeElement!==t)t.value='';
    const sl=$('dailyCareDurationStartLabel'),el=$('dailyCareDurationEndLabel');if(sl)sl.placeholder='예: 취침';if(el)el.placeholder='예: 기상';
    /* 1211: 시작·종료 이름에 미리 채워진 기본값('시작'·'종료')은 비워서 예시만 보이게 (저장하면 비운 칸은 지금처럼 '시작'·'종료'로 저장) */
    if(m.dataset.lgRgClr!==($('dailyCareEditId')?.value||'new')){m.dataset.lgRgClr=$('dailyCareEditId')?.value||'new';if(sl&&sl.value==='시작')sl.value='';if(el&&el.value==='종료')el.value='';}
    /* C3 메모: 식사 기록에 넣기 + 짧은 이름 */
    const box=$('rmBoxDc');
    if(box&&!$('dcMealBox')){
      const lb=document.createElement('label');lb.id='dcMealBox';lb.className='dailyCareFormWide edChk';lb.innerHTML='<input id="dcAsMeal" type="checkbox">식사 기록에 넣기';
      const row=calRow('dcCalRow','dcCalLabel');
      box.after(lb);lb.after(row); /* 1211: 구분 선택 바로 아래 (퀵로그와 같은 자리) */
      $('dcAsMeal').addEventListener('change',dcFix);
      const id=$('dailyCareEditId')?.value||'';let on=false;
      if(id){const q=loadOneOffDefinitions().find(x=>x.id==='dm_'+id);on=!!(q&&q.asMeal!==false&&(loadDailyCareDefinitions().find(x=>x.id===id)||{}).special==='memo');}
      $('dcAsMeal').checked=on;$('dcCalLabel').value=id?(calAll()['dm_'+id]||''):'';
    }
    const memo=md==='memo';$('dcMealBox')?.classList.toggle('hide',!memo);$('dcCalRow')?.classList.toggle('hide',!(memo&&$('dcAsMeal')?.checked));
  }
  ['openDailyCareItemEditor','updateDailyCareEditorFields'].forEach(fn=>{try{lgWrapAny(fn,f=>function(){
    if(fn==='openDailyCareItemEditor'){$('dcMealBox')?.remove();$('dcCalRow')?.remove();const mm=$('dailyCareItemModal');if(mm)delete mm.dataset.lgRgClr;}
    const r=f.apply(this,arguments);setTimeout(dcFix,150);setTimeout(dcFix,300);return r;});}catch(e){}});
  document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#rmBoxDc'))setTimeout(dcFix,120);},true);
  try{lgWrapAny('saveDailyCareItemEditor',f=>function(){
    const oldId=$('dailyCareEditId')?.value||'',name=($('dailyCareEditName')?.value||'').trim(),memo=dcMode()==='memo';
    const meal=!!$('dcAsMeal')?.checked,lab=$('dcCalLabel')?.value||'';const before=new Set(loadDailyCareDefinitions().map(d=>d.id));
    const r=f.apply(this,arguments);
    if(memo)try{const defs=loadDailyCareDefinitions();const d=oldId?defs.find(x=>x.id===oldId):[...defs].reverse().find(x=>!before.has(x.id)&&x.name===name);
      if(d){const qd=loadOneOffDefinitions(),i=qd.findIndex(x=>x.id==='dm_'+d.id);if(i>=0&&(qd[i].asMeal!==false)!==meal){qd[i]={...qd[i],asMeal:meal};saveOneOffDefinitions(qd);}calSet('dm_'+d.id,lab);}}catch(e){console.warn(e);}
    return r;});}catch(e){}
  /* ---------- 퀵로그 편집창 ---------- */
  function qlFix(){
    const mb=$('oneOffMealBox');if(!mb)return;
    if(!mb.classList.contains('edChk')){mb.classList.add('edChk');mb.classList.remove('oneOffCheckRow');}
    const sp=mb.querySelector('span');if(sp&&sp.textContent!=='식사 기록에 넣기')sp.textContent='식사 기록에 넣기';
    if(!$('qlCalRow')){const row=calRow('qlCalRow','qlCalLabel');mb.after(row);$('oneOffAsMeal')?.addEventListener('change',qlVis);
      const id=$('oneOffEditId')?.value||'';$('qlCalLabel').value=id?(calAll()[id]||''):'';}
    qlVis();
  }
  function qlVis(){const mb=$('oneOffMealBox'),row=$('qlCalRow');if(row)row.classList.toggle('hide',!(mb&&!mb.hidden&&$('oneOffAsMeal')?.checked));}
  try{lgWrapAny('openOneOffRecordEditor',f=>function(){$('qlCalRow')?.remove();const r=f.apply(this,arguments);setTimeout(qlFix,0);setTimeout(qlFix,150);return r;});}catch(e){}
  try{lgWrapAny('updateOneOffEditorFields',f=>function(){const r=f.apply(this,arguments);try{qlVis();}catch(e){}return r;});}catch(e){}
  try{lgWrapAny('saveOneOffRecordEditor',f=>function(){
    const oldId=$('oneOffEditId')?.value||'',name=($('oneOffEditName')?.value||'').trim(),lab=$('qlCalLabel')?.value;const before=new Set(loadOneOffDefinitions().map(d=>d.id));
    const r=f.apply(this,arguments);
    if(lab!==undefined)try{let id=oldId;if(!id){const n=loadOneOffDefinitions().filter(d=>!before.has(d.id)&&d.name===name);id=n.length?n[n.length-1].id:'';}calSet(id,lab);}catch(e){}
    return r;});}catch(e){}
  /* ---------- 달력 식사 ---------- */
  try{lgWrapAny('calendarMealSummary',f=>function(k,routines,logs){
    try{routines=(routines||[]).map(r=>(isMealFreeRoutine(r)&&!String(r.calendarLabel||'').trim()&&r.name)?{...r,calendarLabel:r.name}:r);}catch(e){}
    let h=f.call(this,k,routines,logs);
    try{const a=calAll();if(Object.keys(a).length){const defs=loadOneOffDefinitions();(loadSnackRecords()[k]||[]).forEach((x,i)=>{
      const d=defs.find(q=>q.name===x?.label&&a[q.id]);if(!d)return;
      h=h.replace(`onclick="openSnackRecord('${k}',${i})"><span class="calMealLabel">${escapeLife(x.label)}</span>`,`onclick="openSnackRecord('${k}',${i})"><span class="calMealLabel">${escapeLife(a[d.id])}</span>`);});}}catch(e){}
    return h;});}catch(e){}
})();


/* ===== 1215 '다른 날로 복제' — '다른 날로 옮기기'가 있는 기록 수정 창마다 옆에 붙임
   루틴·프리타임 기록(시간·메모·식사), 간식, 퀵로그 기록, 데일리케어 숫자. 원래 날짜 기록은 그대로 두고 같은 기록을 고른 날에 하나 더 만듦 ===== */
(function(){
  const clone=x=>JSON.parse(JSON.stringify(x));
  async function pick(from){const pr=lgPickDate('어느 날로 복제할까요?',from);const b=document.querySelector('#lgDatePick [data-x="1"]');if(b)b.textContent='복제하기';return pr;}
  const done=to=>{lgAfterMove();appToast(`${lgMD(to)}에 복제했어요`);};
  function copyLife(from,id,to){
    const all=loadLifeLogs(),log=(all[from]||[]).find(x=>x&&x.routineId===id);if(!log)return false;
    const r=loadLifeRoutines().find(x=>x.id===id),meal=isMealFreeRoutine(r),c=clone(log);
    const dst=Array.isArray(all[to])?all[to]:[],ex=dst.find(x=>x&&x.routineId===id);
    if(ex&&meal){appAlert(`${lgMD(to)}에 이미 ${r?r.name:'이 식사'} 기록이 있어요.`);return false;}
    if(ex){if(Number(c.duration)>0)ex.duration=(Number(ex.duration)||0)+Number(c.duration);const ents=freeLogEntries(ex).concat(freeLogEntries(c));if(ents.length){ex.memo=ents[0];if(ents.length>1)ex.extra=ents.slice(1);else delete ex.extra;}ex.completed=true;}
    else{dst.push(c);all[to]=dst;}
    saveLifeLogs(all);
    if(meal)try{mealAdjustAll(to,c,1);}catch(e){}
    try{if(rasIsReading(r)){const rl=loadReadingLogs();if(Array.isArray(rl[from])&&rl[from].length){rl[to]=(Array.isArray(rl[to])?rl[to]:[]).concat(clone(rl[from]));saveReadingLogs(rl);}}}catch(e){}
    return true;
  }
  function copyList(load,save,from,idx,to){const all=load(),x=(all[from]||[])[idx];if(!x)return false;const c=clone(x);if(c&&typeof c.id==='string')c.id=c.id+'c'+Date.now().toString(36);(all[to]=Array.isArray(all[to])?all[to]:[]).push(c);return save(all)!==false;}
  async function run(kind,row){
    if(kind==='rt'){const c=(typeof routineInputContext!=='undefined'&&routineInputContext)||{},k=c.dateKey||lifeLogKey();
      if(c.mode==='snack'&&c.index!=null){const to=await pick(k);if(!to||to===k)return;try{closeRoutineInputSheet();}catch(e){}if(copyList(loadSnackRecords,saveSnackRecords,k,c.index,to))done(to);return;}
      if(!c.id)return;const to=await pick(k);if(!to||to===k)return;try{closeRoutineInputSheet();}catch(e){}if(copyLife(k,c.id,to))done(to);return;}
    if(kind==='ql'){const c=typeof olCtx!=='undefined'?olCtx:null;if(!c||c.idx==null)return;const to=await pick(c.k);if(!to||to===c.k)return;if(copyList(loadOneOffLogs,saveOneOffLogs,c.k,c.idx,to)){try{closeOneOffLog();}catch(e){}done(to);}return;}
    if(kind==='dc'){const k=row.dataset.k,id=row.dataset.id;if(!k||!id)return;const to=await pick(k);if(!to||to===k)return;
      const all=getDailyCareValues(),val=(all[k]||{})[id];if(val===undefined)return;
      if(all[to]&&all[to][id]!==undefined&&!await appConfirm(`${lgMD(to)}에 이미 기록이 있어요. 바꿀까요?`,{ok:'바꾸기'}))return;
      (all[to]=all[to]||{})[id]=clone(val);localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));try{ltSync([to]);}catch(e){}
      try{closeCustomDailyCareNumericPopup();}catch(e){}done(to);}
  }
  function deco(row){
    if(!row||row.__lgCp||row.querySelector('.lgCopyBtn'))return;const mv=[...row.querySelectorAll('button')].find(b=>/다른 날로 옮기기/.test(b.textContent));if(!mv)return;
    const kind=row.classList.contains('lgNumMv')?'dc':row.closest('#oneOffLogModal')?'ql':row.closest('#routineInputSheet')?'rt':'';if(!kind)return;
    row.__lgCp=1;const i=document.createElement('i');i.textContent='·';const b=document.createElement('button');b.type='button';b.className='lgCopyBtn';b.textContent='다른 날로 복제';
    b.onclick=e=>{e.preventDefault();e.stopPropagation();run(kind,row);};mv.after(i,b);
  }
  new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;if(n.classList&&n.classList.contains('lgMoveRow'))deco(n);else if(n.querySelector){const r=n.querySelector('.lgMoveRow');if(r)deco(r);}}}).observe(document.documentElement,{childList:true,subtree:true});
})();


/* ===== 1215 기록이 여러 개일 때 '기록 삭제' → 지울 기록 고르기 (하나씩 / 전체 선택) ===== */
window.lgDelPick=function(title,texts,onDel){
  showRoutineActionSheet(title,[{label:'닫기',run:()=>{}}],{summary:''});
  const card=document.querySelector('#routineActionSheet .routineActionCard'),box=document.getElementById('routineActionButtons');if(!box)return;
  card?.querySelectorAll('.routineActionSummary,.rasSummary').forEach(x=>x.remove());
  box.innerHTML='';box.className='routineActionButtons rasU rasOne rasV2 lgDelPick';card?.classList.add('rasUCard');
  const hd=document.createElement('div');hd.className='lgDpHd';hd.innerHTML='<span>지울 기록을 골라 주세요</span><button type="button" class="lgDpAll">전체 선택</button>';box.appendChild(hd);
  const list=document.createElement('div');list.className='lgDpList';
  texts.forEach((t,i)=>{const l=document.createElement('label');l.className='lgDpRow';const c=document.createElement('input');c.type='checkbox';c.value=i;const sp=document.createElement('span');sp.textContent=t;l.append(c,sp);list.appendChild(l);});
  box.appendChild(list);
  const r=document.createElement('div');r.className='rasL3';
  const cancel=document.createElement('button');cancel.type='button';cancel.className='rasTxt';cancel.textContent='취소';cancel.onclick=()=>closeRoutineActionSheet();
  const del=document.createElement('button');del.type='button';del.className='rasTxt rasRed';
  r.append(cancel,del);box.appendChild(r);
  const cbs=()=>[...list.querySelectorAll('input')],all=hd.querySelector('.lgDpAll');
  const upd=()=>{const n=cbs().filter(c=>c.checked).length;del.textContent=n?`${n}개 삭제`:'삭제';del.disabled=!n;all.textContent=n===texts.length?'선택 해제':'전체 선택';list.querySelectorAll('.lgDpRow').forEach(l=>l.classList.toggle('on',l.firstChild.checked));};
  list.onchange=upd;all.onclick=()=>{const on=cbs().every(c=>c.checked);cbs().forEach(c=>c.checked=!on);upd();};
  del.onclick=async()=>{const idx=cbs().filter(c=>c.checked).map(c=>+c.value);if(!idx.length)return;closeRoutineActionSheet();
    const msg=idx.length>=texts.length?'기록을 모두 삭제할까요?':`고른 기록 ${idx.length}개를 삭제할까요?`;
    if(!(await appConfirm(msg,{danger:true,ok:'삭제'})))return;await onDel(idx);};
  upd();
};

/* ===== 1215 항목 추가·편집 창 제목 옆 작은 메뉴 이름표 (일상 루틴 · 프리타임 · 퀵로그 · 데일리케어)
   창 구성은 네 메뉴가 같고, 어느 메뉴 항목인지 이름표로만 구분 ===== */
(function(){
  function tag(tid,name){const t=document.getElementById(tid);if(!t)return;let g=t.parentNode.querySelector(':scope>.lgMenuTag');
    if(!g){g=document.createElement('span');g.className='lgMenuTag';t.after(g);}g.textContent=name;}
  const SET=[
    ['openRoutineModal',(id,block)=>{const rt=id?loadLifeRoutines().find(x=>x.id===id):null;const free=rt?rt.block==='free':block==='free';tag('routineModalTitle',free?'프리타임':'일상 루틴');}],
    ['openOneOffRecordEditor',()=>tag('oneOffEditorTitle','퀵로그')],
    ['openDailyCareItemEditor',()=>tag('dailyCareItemEditorTitle','데일리케어')]
  ];
  SET.forEach(([fn,set])=>{
    const run=a=>{try{set(...a);}catch(e){}};
    if(typeof LG_WRAPS!=='undefined'&&LG_WRAPS[fn]&&LG_WRAPS[fn].base){lgWrap(fn,9000500,o=>function(){const r=o.apply(this,arguments);run(arguments);return r;});return;}
    const o=window[fn];if(typeof o!=='function')return;
    window[fn]=function(){const r=o.apply(this,arguments);if(r&&typeof r.then==='function')r.then(()=>run(arguments));else run(arguments);return r;};
  });
  /* 같은 창이 다른 경로(마법사의 자세히 설정 등)로 열려도 이름표가 빠지지 않게: 처음 그릴 때 기본값 */
  try{[['oneOffEditorTitle','퀵로그'],['dailyCareItemEditorTitle','데일리케어']].forEach(([t,n])=>tag(t,n));}catch(e){}
})();

/* ===== 1215 기록 입력창 '메모 (선택)' → '메모 선택' (선택은 얇은 글씨, 항목 편집창 칸 이름과 같은 모양) ===== */
(function(){
  const fix=l=>{if(l&&/^메모\s*\(선택\)$/.test(l.textContent.trim()))l.innerHTML='메모 <span class="fieldHint">선택</span>';};
  const go=()=>fix(document.getElementById('olMemoLab'));
  new MutationObserver(go).observe(document.documentElement,{childList:true,subtree:true,characterData:true});go();
})();

/* ===== 1215 누적 기록(숫자 · 더해 가기)은 데일리케어에서만 고를 수 있게
   (이미 누적 기록인 항목은 편집할 때 그대로 보이고 쓸 수 있음) ===== */
try{const al=rmAllowed;rmAllowed=function(cat,m,s){
  if(cat!=='dc'&&m==='num'&&s==='add'&&!(typeof RMS!=='undefined'&&RMS&&RMS.cat===cat&&RMS.m==='num'&&RMS.s==='add'))return false;
  return al.apply(this,arguments);};}catch(e){}

/* ===== 1215 달력 MEALS 이름을 누르면 '캘린더에 보일 짧은 이름'을 바로 고침
   일상 루틴 식사 → 항목의 calendarLabel · 퀵로그/데일리케어 식사 → qlCalLabel_v1 (항목 편집창의 같은 칸과 연결) ===== */
(function(){
  const CK='qlCalLabel_v1';
  const calAll=()=>{try{return JSON.parse(localStorage.getItem(CK)||'{}')||{};}catch(e){return {};}};
  function target(row){
    const oc=row.getAttribute('onclick')||'';let m=/editCalendarRoutineRecord\('([^']+)','([^']+)'\)/.exec(oc);
    if(m){const r=loadLifeRoutines().find(x=>x.id===m[2]);if(!r)return null;return {k:m[1],name:r.name,cur:String(r.calendarLabel||'').trim(),save:v=>{const L=loadLifeRoutines();const x=L.find(q=>q.id===r.id);if(!x)return;if(v)x.calendarLabel=v;else delete x.calendarLabel;saveLifeRoutines(L);}};}
    m=/openSnackRecord\('([^']+)',(\d+)\)/.exec(oc);
    if(m){const x=(loadSnackRecords()[m[1]]||[])[+m[2]];if(!x)return null;const d=loadOneOffDefinitions().find(q=>q.name===x.label);if(!d)return null;
      return {k:m[1],name:String(d.name||'').replace(/⟪[a-z0-9_]+⟫\s*/g,'').trim(),cur:String(calAll()[d.id]||'').trim(),save:v=>{const a=calAll();if(v)a[d.id]=v;else delete a[d.id];localStorage.setItem(CK,JSON.stringify(a));}};}
    return null;
  }
  function win(t,done){
    document.getElementById('lgCalNameWin')?.remove();
    const w=document.createElement('div');w.id='lgCalNameWin';w.className='routineActionOverlay';
    w.innerHTML=`<div class="routineActionCard lgCwCard"><div class="routineActionTitle">캘린더에 보일 짧은 이름</div>
      <div class="lifeField lgCalRow"><label class="lgCalLab"><span class="lgLabT">${escapeLife(t.name)} <span class="fieldHint lgOptHint">비우면 항목 이름</span></span><input maxlength="12" placeholder="예: 아침, 점심, 저녁"></label></div>
      <div class="lifeActions lgGpAct"><button type="button" data-x="0">취소</button><button type="button" class="lifeSave" data-x="1">저장</button></div></div>`;
    const inp=w.querySelector('input');inp.value=t.cur;
    w.querySelector('[data-x="0"]').onclick=()=>w.remove();
    w.querySelector('[data-x="1"]').onclick=()=>{t.save(String(inp.value||'').trim());w.remove();done();};
    w.addEventListener('click',e=>{if(e.target===w)w.remove();});
    document.body.appendChild(w);setTimeout(()=>{try{inp.focus();}catch(e){}},80);
  }
  document.addEventListener('click',e=>{
    const lab=e.target.closest&&e.target.closest('.calMealRow .calMealLabel');if(!lab)return;
    const t=target(lab.closest('.calMealRow'));if(!t)return;
    e.stopPropagation();e.preventDefault();
    win(t,()=>{try{appToast('짧은 이름을 바꿨어요');}catch(e){}try{renderCalendarDetail(t.k);}catch(e){}try{renderLifeCalendar();}catch(e){}});
  },true);
})();

/* ===== 1216 기록 입력창의 날짜(오늘 · 12/16 수)를 누르면 다른 날에 기록
   날짜를 고르면 그날 기준으로 같은 기록 창을 다시 열고, 창이 닫히면(저장·취소) 오늘로 돌아옴 ===== */
(function(){
  let last=null;
  /* 함수는 감싸지 않고, 누른 카드의 onclick 에서 어떤 항목인지만 읽어 둠 */
  document.addEventListener('click',e=>{if(window.__lgDayRe)return;const el=e.target.closest&&e.target.closest('[onclick]');if(!el)return;const oc=el.getAttribute('onclick')||'';
    let m=/handleRoutineRowTap\([^,]*,\s*'([^']+)'\)/.exec(oc);if(m){last={fn:'handleRoutineRowTap',id:m[1]};return;}
    m=/(openOneOffQuick|openCustomDailyCareNumericPopup)\('([^']+)'\)/.exec(oc);if(m)last={fn:m[1],id:m[2]};},true);

  document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('.dailyCareItemCard[data-daily-care-id]');if(c&&!window.__lgDayRe)last={fn:'dc',id:c.dataset.dailyCareId};},true);
  const REC='#routineInputSheet:not(.hide),#dailyCareNumericModal:not(.hide),#oneOffLogModal:not(.hide),.routineActionOverlay.lgCw,#lgDcMood,#lgDcMin,#lgCumWin';
  const anyOpen=()=>[...document.querySelectorAll(REC)].some(e=>e.offsetParent!==null||getComputedStyle(e).display!=='none');
  function closeAll(){['closeRoutineInputSheet','closeCustomDailyCareNumericPopup','closeOneOffLog','closeRoutineActionSheet'].forEach(f=>{try{if(typeof window[f]==='function')window[f]();}catch(e){}});
    document.querySelectorAll('.routineActionOverlay.lgCw,#lgDcMood,#lgDcMin,#lgCumWin').forEach(e=>e.remove());}
  function refresh(){['renderLifeGuide','renderCustomDailyCare','renderDailyCareDashboard','renderOneOffTodayLogs','renderOneOffQuick','renderLifeCalendar','renderRecordDashboard'].forEach(f=>{try{if(typeof window[f]==='function')window[f]();}catch(e){}});}
  document.addEventListener('click',async e=>{
    const d=e.target.closest&&e.target.closest('.ipDay');if(!d||!d.textContent.trim())return;
    if(!last||d.closest('#routineActionSheet'))return;
    e.preventDefault();e.stopPropagation();
    const keep=activeDateKey,cur=lifeLogKey(),today=getLocalDateKey(new Date());
    const p=lgPickDate('어느 날에 기록할까요?',cur);
    setTimeout(()=>{const b=document.querySelector('#lgDatePick [data-x="1"]');if(b)b.textContent='이 날로';},0);
    const k=await p;if(!k||k===cur)return;
    const it=last;closeAll();
    activeDateKey=k;window.__lgDayRe=1;
    try{if(it.fn==='dc'){if(!(window.lgDcTap&&window.lgDcTap(it.id)))openCustomDailyCareNumericPopup(it.id);}else window[it.fn](...(it.fn==='handleRoutineRowTap'?[null,it.id]:[it.id]));}catch(x){console.warn(x);}finally{window.__lgDayRe=0;}
    const lab=(()=>{try{const dd=parseDateKeyLocal(k),W='일월화수목금토';return `${dd.getMonth()+1}/${dd.getDate()} ${W[dd.getDay()]}`;}catch(x){return k;}})();
    [60,250,600].forEach(ms=>setTimeout(()=>document.querySelectorAll('.ipDay').forEach(x=>{if(x.offsetParent!==null&&x.textContent.trim())x.textContent=lab;}),ms));
    try{appToast(`${lgMD(k)}에 기록해요`);}catch(x){}
    await new Promise(r=>setTimeout(r,400));
    const iv=setInterval(()=>{if(anyOpen()||document.getElementById('lgDatePick'))return;clearInterval(iv);
      activeDateKey=(keep&&keep!==k)?keep:today;refresh();},300);
  },true);
})();

/* ===== 1216 저장 합치기 4단계: 시작~끝 기록을 하루에 여러 개 (일상 루틴·프리타임·퀵로그·데일리케어)
   - 기록이 있으면 다시 눌렀을 때 [기록 목록] · 추가 · 기록 삭제(여러 개면 골라서) · 닫기
   - 저장: 첫 기록은 지금 자리 그대로, 둘째부터는 같은 기록 안의 목록(ranges / more / list)에 · 시간 합계는 모두 더한 값 ===== */
(function(){
  const span=(a,b)=>{try{return lgRangeSpan(a,b);}catch(e){const t=x=>{const[h,m]=String(x).split(':').map(Number);return h*60+m;};let d=t(b)-t(a);if(d<0)d+=1440;return d;}};
  const norm=v=>({start:v.start,end:v.end,minutes:Number(v.minutes)>0?Number(v.minutes):span(v.start,v.end)});
  const sum=l=>l.reduce((a,x)=>a+(Number(x.minutes)||0),0);
  const K=()=>(typeof activeDateKey!=='undefined'&&activeDateKey)?activeDateKey:lifeLogKey();
  const RG={
    get(m,id,k){
      if(m==='rt'){const x=(loadLifeLogs()[k]||[]).find(l=>l&&l.routineId===id);if(!x)return [];
        if(Array.isArray(x.ranges)&&x.ranges.length)return x.ranges.map(norm);
        const g=/^(\d\d:\d\d)~(\d\d:\d\d)/.exec(x.memo||'');return g?[norm({start:g[1],end:g[2],minutes:Number(x.duration)||0})]:[];}
      if(m==='ql'){const e=((qrAll()[id]||{})[k]);if(!e||!e.start)return [];return [norm({start:e.start,end:e.end,minutes:Array.isArray(e.more)&&e.more.length?0:Number(dailyCareNumericValue(k,id))||0})].concat((e.more||[]).map(norm));}
      if(m==='dc'){const v=readDailyCareMetricValue(k,id);if(!v||typeof v!=='object')return [];
        if(Array.isArray(v.list)&&v.list.length)return v.list.map(norm);return v.start&&v.end?[norm({start:v.start,end:v.end,minutes:Number(v.minutes)||0})]:[];}
      return [];
    },
    set(m,id,k,l){
      l=l.map(norm);
      if(m==='rt'){const all=loadLifeLogs(),arr=Array.isArray(all[k])?all[k]:[],i=arr.findIndex(x=>x&&x.routineId===id);
        if(!l.length){if(i>=0)arr.splice(i,1);}
        else{const row={routineId:id,completed:true,value:null,duration:sum(l),memo:`${l[0].start}~${l[0].end}`,loggedAt:new Date().toISOString()};
          const nx=i>=0?{...arr[i],...row}:row;if(l.length>1)nx.ranges=l;else delete nx.ranges;if(i>=0)arr[i]=nx;else arr.push(nx);}
        if(arr.length)all[k]=arr;else delete all[k];saveLifeLogs(all);return;}
      if(m==='ql'){const map=qrAll();map[id]=map[id]||{};
        if(!l.length){delete map[id][k];const all=getDailyCareValues();if(all[k]){delete all[k][id];if(!Object.keys(all[k]).length)delete all[k];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}}
        else{map[id][k]={start:l[0].start,end:l[0].end};if(l.length>1)map[id][k].more=l.slice(1);writeDailyCareMetricValue(k,id,sum(l));}
        try{localStorage.setItem('qlRange_v1',JSON.stringify(map));}catch(e){}return;}
      if(m==='dc'){
        if(!l.length){const all=getDailyCareValues();if(all[k]){delete all[k][id];if(!Object.keys(all[k]).length)delete all[k];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}return;}
        const old=readDailyCareMetricValue(k,id),keep=old&&typeof old==='object'&&l.length===1&&old.start===l[0].start&&old.end===l[0].end;
        const v={start:l[0].start,end:l[0].end,minutes:sum(l)};if(keep){if(old.startAt)v.startAt=old.startAt;if(old.endAt)v.endAt=old.endAt;}if(l.length>1)v.list=l;
        writeDailyCareMetricValue(k,id,v);}
    }
  };
  window.lgRanges=RG;
  function refresh(){['renderLifeGuide','renderCustomDailyCare','renderDailyCareDashboard','renderOneOffQuick','renderLifeCalendar','renderRecordDashboard'].forEach(f=>{try{if(typeof window[f]==='function')window[f]();}catch(e){}});}
  function meta(m,id){
    if(m==='rt'){const r=loadLifeRoutines().find(x=>x.id===id)||{};return {name:r.name||'',opt:{id,sl:r.rsl||'',el:r.rel||'',gs:r.rgs,ge:r.rge,goal:Number(r.target)>0?Number(r.target):0}};}
    if(m==='ql'){const d=loadOneOffDefinitions().find(x=>x.id===id)||{};return {name:d.name||'',opt:undefined};}
    const d=normalizeDailyCareDefinition(dailyCareDef(id)||{});return {name:d.name||'',opt:{sl:d.durationStartLabel||'시작',el:d.durationEndLabel||'끝',goal:Number(d.durationGoalMinutes)||0,noDel:true}};
  }
  function sheet(m,id){
    const k=K(),l=RG.get(m,id,k);if(!l.length)return false;
    const {name,opt}=meta(m,id);const D=x=>{try{return lgDurText(x);}catch(e){return x+'분';}};
    const save=nl=>{RG.set(m,id,k,nl);refresh();};
    lgReSheet(name,l.map((r,i)=>({txt:`${r.start}~${r.end} · ${D(r.minutes)}`,edit:()=>rmRangeOpen(name,{start:r.start,end:r.end},v=>{const nl=l.slice();if(v)nl[i]=norm(v);else nl.splice(i,1);save(nl);},opt)})),
      ()=>save([]),
      [{label:'추가',run:()=>rmRangeOpen(name,null,v=>{if(!v)return;save(l.concat([norm(v)]));},opt)}],
      idx=>save(l.filter((x,i)=>!idx.includes(i))));
    return true;
  }
  window.lgRangeSheet=sheet;
  /* 함수는 감싸지 않음(감싸면 다른 창 순서가 바뀜): 카드를 누를 때 먼저 확인해서 기록 목록 창을 띄움 */
  document.addEventListener('click',e=>{
    if(window.__lgDayRe)return;const el=e.target.closest&&e.target.closest('[onclick]');if(!el)return;const oc=el.getAttribute('onclick')||'';
    let m=/handleRoutineRowTap\([^,]*,\s*'([^']+)'\)/.exec(oc),ok=false;
    try{if(m){const r=loadLifeRoutines().find(x=>x.id===m[1]);if(r&&r.range&&r.block==='free')ok=sheet('rt',m[1]); /* 1216 규칙: 일상 루틴은 하루 1개, 프리타임만 여러 개 */}
      else{m=/openOneOffQuick\('([^']+)'\)/.exec(oc);if(m&&typeof qkOf==='function'&&qkOf(m[1])==='range')ok=sheet('ql',m[1]);}}catch(x){console.warn(x);}
    if(ok){e.stopPropagation();e.preventDefault();}
  },true);
})();

/* ===== 1216 데일리케어 '숫자 · 한 번 재기'에 '하루 여러 번 재기' (혈압처럼 아침·저녁) — 켜면 기록을 여러 개, 카드에는 마지막 값 ===== */
(function(){
  const $=id=>document.getElementById(id);
  function mode(){const on=document.querySelector('#rmBoxDc .rmM.on'),sub=document.querySelector('#rmBoxDc .rmS.on');const m=on&&/rmPick\('(\w+)'\)/.exec(on.getAttribute('onclick')||'');const s=sub&&/rmSub\('(\w*)'\)/.exec(sub.getAttribute('onclick')||'');return (m?m[1]:'')+(s&&s[1]?'.'+s[1]:'');}
  function fix(){
    const m=$('dailyCareItemModal');if(!m||m.classList.contains('hide'))return;
    const box=$('rmBoxDc');if(!box)return;
    if(!$('dcMultiBox')){const lb=document.createElement('label');lb.id='dcMultiBox';lb.className='dailyCareFormWide edChk';lb.innerHTML='<input id="dcMulti" type="checkbox">하루 여러 번 재기 <span class="fieldHint">아침·저녁 혈압처럼</span>';
      if(mode()!=='num.once')lb.classList.add('hide');box.after(lb);const id=$('dailyCareEditId')?.value||'';$('dcMulti').checked=!!(id&&(loadDailyCareDefinitions().find(x=>x.id===id)||{}).multi);}
    $('dcMultiBox').classList.toggle('hide',mode()!=='num.once');
  }
  ['openDailyCareItemEditor','updateDailyCareEditorFields'].forEach(fn=>{try{lgWrapAny(fn,f=>function(){
    if(fn==='openDailyCareItemEditor')$('dcMultiBox')?.remove();
    const r=f.apply(this,arguments);try{fix();}catch(e){}setTimeout(fix,0);setTimeout(fix,160);setTimeout(fix,320);return r;});}catch(e){}});
  new MutationObserver(()=>{try{if($('dcMultiBox'))$('dcMultiBox').classList.toggle('hide',mode()!=='num.once');}catch(e){}}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['class']});
  document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#rmBoxDc'))setTimeout(fix,140);},true);
  try{lgWrapAny('saveDailyCareItemEditor',f=>function(){
    const oldId=$('dailyCareEditId')?.value||'',name=($('dailyCareEditName')?.value||'').trim(),on=mode()==='num.once'&&!!$('dcMulti')?.checked;
    const before=new Set(loadDailyCareDefinitions().map(d=>d.id));
    const r=f.apply(this,arguments);
    try{const defs=loadDailyCareDefinitions();const i=oldId?defs.findIndex(x=>x.id===oldId):defs.map((x,j)=>(!before.has(x.id)&&x.name===name)?j:-1).filter(j=>j>=0).pop();
      if(i!=null&&i>=0&&!!defs[i].multi!==on){if(on)defs[i].multi=true;else delete defs[i].multi;saveDailyCareDefinitions(defs);}}catch(e){console.warn(e);}
    return r;});}catch(e){}
})();

/* ===== 1217 누적 기록(숫자 · 더해 가기)은 데일리케어에서만
   - 일상 루틴 · 프리타임 · 퀵로그에서는 고를 수 없음 (편집 중인 항목도)
   - 이미 있던 누적 항목은 처음 열 때 '한 번 재기'로 바꾸고 그날 합계를 값으로 옮김 ===== */
try{const al=rmAllowed;rmAllowed=function(cat,m,s){if(cat!=='dc'&&m==='num'&&s==='add')return false;return al.apply(this,arguments);};}catch(e){}
try{const mt=rmMount;rmMount=function(box,cat){const r=mt.apply(this,arguments);
  try{if(RMS&&cat!=='dc'&&RMS.m==='num'&&RMS.s==='add'){RMS.s='once';rmApply();}}catch(e){console.warn(e);}return r;};}catch(e){}
(function lgCountToNumV1(){
  const FLAG='lgCountToNumV1';
  try{if(localStorage.getItem(FLAG))return;
    const DK='dailyCareValues_v1';let dv={};try{dv=JSON.parse(localStorage.getItem(DK)||'{}')||{};}catch(e){dv={};}
    let dvCh=false;const keys=new Set();
    /* 일상 루틴 · 프리타임 */
    const rs=loadLifeRoutines(),cs=rs.filter(r=>r&&r.type==='count');
    if(cs.length){
      const all=loadLifeLogs();
      cs.forEach(r=>{r.type='check';r.lt='numeric';r.ltUnit=String(r.unit||'');
        Object.keys(all).forEach(k=>{(Array.isArray(all[k])?all[k]:[]).forEach(l=>{if(!l||l.routineId!==r.id)return;const v=Number(l.value);
          if(isFinite(v)&&v>0){(dv[k]=dv[k]||{})['rl_'+r.id]=v;dvCh=true;keys.add(k);}
          l.value=null;l.linked=true;});});});
      saveLifeRoutines(rs);saveLifeLogs(all);
    }
    /* 퀵로그 */
    let qd=[];try{qd=JSON.parse(localStorage.getItem(ONE_OFF_DEFS_KEY)||'[]')||[];}catch(e){qd=[];}
    const qc=qd.filter(d=>d&&d.type==='count'&&!String(d.id).startsWith('rl_'));
    if(qc.length){
      const ol=JSON.parse(localStorage.getItem('oneOffLogs_v1')||'{}')||{};
      qc.forEach(d=>{d.type='numeric';
        Object.keys(ol).forEach(k=>{const a=Array.isArray(ol[k])?ol[k]:[];let sum=0,hit=false;
          ol[k]=a.filter(x=>{if(x&&x.defId===d.id&&!x.mealRec){hit=true;sum+=Number(x.value)||Number(x.count)||0;return false;}return true;});
          if(hit&&sum>0){(dv[k]=dv[k]||{})[d.id]=sum;dvCh=true;}});});
      localStorage.setItem(ONE_OFF_DEFS_KEY,JSON.stringify(qd));localStorage.setItem('oneOffLogs_v1',JSON.stringify(ol));
    }
    if(dvCh)localStorage.setItem(DK,JSON.stringify(dv));
    cs.forEach(r=>{try{ltEnsureDef(r);}catch(e){}});
    if(qc.length){try{syncOneOffNumericDefs();}catch(e){}}
    if(keys.size){try{ltSync([...keys]);}catch(e){}}
    localStorage.setItem(FLAG,'1');
    if(cs.length||qc.length){try{renderLifeRoutines&&renderLifeRoutines();}catch(e){}}
  }catch(e){console.warn('lgCountToNumV1',e);}
})();


/* ===== 1217 시간(얼마나) 다시 누를 때 '직접 입력' (프리타임 · 퀵로그)
   - 타이머 이어서 옆에 [직접 입력]: 적은 시간만큼 그날 기록에 더함 (일상 루틴은 하루 1개라 그대로) ===== */
(function(){
  /* 퀵로그: 시간 칸을 비운 채로 열고, 저장할 때 그날 시간에 더함 */
  window.lgAddMin=function(id){
    const k=(typeof activeDateKey!=='undefined'&&activeDateKey)?activeDateKey:lifeLogKey(),base=Number(dailyCareNumericValue(k,id))||0;
    window.__lgAddMin={id,base};if(window.lgReBypass)lgReBypass(()=>openCustomDailyCareNumericPopup(id));else openCustomDailyCareNumericPopup(id);
    [0,80,200,400].forEach(ms=>setTimeout(()=>{const a=window.__lgAddMin;if(!a||a.id!==id)return;const i=document.getElementById('dailyCareNumericPopupInput');if(i&&i.dataset.lgAddSet!=='1'){i.value='';i.dataset.lgAddSet='1';}
      const h=document.getElementById('dailyCareNumericPopupHint');if(h)h.textContent=`더할 시간 · 지금 ${formatDurationMin(base)}`;},ms));
  };
  try{const sv=saveCustomDailyCareNumericPopup;saveCustomDailyCareNumericPopup=function(){
    const a=window.__lgAddMin,i=document.getElementById('dailyCareNumericPopupInput');
    if(a&&a.id===dailyCareNumericPopupId&&i){const v=Number(String(i.value||'').replace(',','.'));if(!(v>0))return;i.value=String(a.base+v);}
    window.__lgAddMin=null;if(i)delete i.dataset.lgAddSet;return sv.apply(this,arguments);};}catch(e){}
  try{const cl=closeCustomDailyCareNumericPopup;closeCustomDailyCareNumericPopup=function(){window.__lgAddMin=null;const i=document.getElementById('dailyCareNumericPopupInput');if(i)delete i.dataset.lgAddSet;return cl.apply(this,arguments);};}catch(e){}
  /* 프리타임: 일상 루틴 '시간 더하기' 입력창(add)을 씀 */
  try{const ot=openTimeRoutineActions;openTimeRoutineActions=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);if(!r||r.block!=='free')return ot.apply(this,arguments);
    const s0=showRoutineActionSheet;showRoutineActionSheet=function(t,acts){try{const j=Array.isArray(acts)?acts.findIndex(a=>a.label==='타이머 이어서'):-1;
      if(j>=0)acts.splice(j,1,{label:'추가',run:()=>lgAddPick(r.name,()=>startActivityTimer(id),()=>setRoutineMinutes(id,'add'))});}catch(e){}return s0.apply(this,arguments);};
    try{return ot.apply(this,arguments);}finally{showRoutineActionSheet=s0;}};}catch(e){}
})();


/* ===== 1217 시간(얼마나) 다시 누를 때 (프리타임 · 퀵로그): [기록 상자] · 추가 · 기록 삭제 · 닫기
   - 추가 → [타이머 시작 / 직접 입력] 고르기 (타이머는 그날 시간에 더해짐)
   - 기록 고치는 창에도 [타이머 이어서]
   - 퀵로그 시간 기록에 기록한 시각을 남김 (최근 7일 오른쪽) ===== */
(function(){
  window.lgAddPick=function(nm,timer,manual){setTimeout(()=>showRoutineActionSheet(nm,[{label:'타이머 시작',kind:'primary',run:timer},{label:'직접 입력',run:manual}]),60);};
  const QTA='qlTimeAt_v1';
  const qta=()=>{try{return JSON.parse(localStorage.getItem(QTA)||'{}')||{};}catch(e){return {};}};
  window.lgQlTimeAt=(id,k)=>((qta()[id]||{})[k])||'';
  try{const w=writeDailyCareMetricValue;writeDailyCareMetricValue=function(k,id,v){const r=w.apply(this,arguments);
    try{if(typeof qkOf==='function'&&qkOf(id)==='time'&&loadOneOffDefinitions().some(d=>d.id===id)){const m=qta();m[id]=m[id]||{};if(v==null||v===''||!(Number(v)>0))delete m[id][k];else m[id][k]=new Date().toISOString();localStorage.setItem(QTA,JSON.stringify(m));}}catch(e){}
    return r;};}catch(e){}
  /* 고치는 창의 [타이머 이어서] */
  function btn(host,before,run){if(!host||host.querySelector('.lgTmGo'))return;const b=document.createElement('button');b.type='button';b.className='lgTmGo';b.textContent='타이머 이어서';b.onclick=run;host.insertBefore(b,before||null);}
  const drop=host=>host&&host.querySelectorAll('.lgTmGo').forEach(x=>x.remove());
  try{lgWrapAny('openRoutineInputSheet',o=>function(ctx){const r=o.apply(this,arguments);
    try{const card=document.querySelector('#routineInputSheet .routineInputCard');drop(card);
      const rt=ctx&&ctx.mode==='time'&&ctx.timeMode!=='add'&&loadLifeRoutines().find(x=>x.id===ctx.id);
      const today=!ctx.dateKey||ctx.dateKey===getLocalDateKey(new Date());
      if(rt&&rt.block==='free'&&today&&!(typeof isTimerRunningFor==='function'&&isTimerRunningFor(rt.id)))[0,120,300].forEach(ms=>setTimeout(()=>{const c=document.querySelector('#routineInputSheet .routineInputCard');if(!c||document.getElementById('routineInputSheet').classList.contains('hide'))return;
        btn(c,c.querySelector('.lgMoveRow')||c.querySelector('.routineInputActions'),()=>{try{closeRoutineInputSheet();}catch(e){}startActivityTimer(rt.id);});},ms));}catch(e){console.warn(e);}
    return r;});}catch(e){}
  try{lgWrapAny('openCustomDailyCareNumericPopup',o=>function(id){const r=o.apply(this,arguments);
    try{const sh=document.querySelector('#dailyCareNumericModal .lifeSheet');drop(sh);
      const isQl=typeof qkOf==='function'&&qkOf(id)==='time'&&loadOneOffDefinitions().some(d=>d.id===id);
      const today=(typeof activeDateKey==='undefined'||!activeDateKey||activeDateKey===getLocalDateKey(new Date()));
      setTimeout(()=>{try{if(!isQl||window.__lgAddMin||!today)return;const t=qtGet();if(t)return;if(!(Number(dailyCareNumericValue(lifeLogKey(),id))>0))return;
        btn(sh,sh.querySelector('.lgMoveRow')||sh.querySelector('.lifeActions'),()=>{try{closeCustomDailyCareNumericPopup();}catch(e){}qtSet({id,start:Date.now()});try{renderOneOffQuick();}catch(e){}});}catch(e){}},30);}catch(e){console.warn(e);}
    return r;});}catch(e){}
})();

/* ===== 1217 누구랑이 여러 명이면 '홍길동·이영자' (구분은 ·) ===== */
try{const F=mtFormat;mtFormat=function(){const o=F.apply(this,arguments);try{if(o&&o.left)o.left=o.left.replace(/with\s+(.+)$/,(m,a)=>'with '+a.split(/\s*[,，]\s*/).filter(Boolean).join(' · '));}catch(e){}return o;};}catch(e){}
