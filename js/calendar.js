/* ===== 캘린더 영역 (루틴 캘린더 · 일정 캘린더) — 기본 (2026-12-02 모음) · a.js 보다 먼저 불러옴
   각 함수 = lgBase(기본) + lgWrap(감싸기, 번호 = 불러오는 순서*100000 + 예전 줄, 번호 순서로 감쌈).
   여기로 옮긴 감싸기는 예전 그 자리의 lgOn 이 실행될 때 켜짐(불러오는 순서 그대로). 그 자리 지역 변수를 쓰는 감싸기는 a.js · input.js 에 lgWrap 으로 남아 있음.
   새로 고칠 땐: 여기 해당 감싸기를 고치거나, 큰 번호(예: 9000000)로 lgWrap 추가. 한눈에 보기: LG_WRAPS['함수이름'].list ===== */

/* ----- renderLifeCalendar: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('renderLifeCalendar',function(){
  const grid=document.getElementById('calendarGrid'),title=document.getElementById('calendarTitle');if(!grid||!title)return;
  renderCalendarSearchControls();
  const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth();
  title.textContent=`${y}년 ${m+1}월`;
  const first=new Date(y,m,1).getDay(),last=new Date(y,m+1,0).getDate(),today=getLocalDateKey(new Date());
  const filtering=!!calendarRoutineFilterId||!!calendarSearchText.trim();
  let html='';for(let i=0;i<first;i++)html+='<button class="calDay blank" tabindex="-1"></button>';
  for(let d=1;d<=last;d++){
    const k=calendarKey(y,m,d);
    const match=filtering?calendarDateMatchesFilter(k):null;
    const filterClass=filtering?(match?'filterHit':'filterMiss'):'';
    html+=`<button class="calDay ${k===today?'today':''} ${k===calendarSelectedKey?'selected':''} ${filterClass}" onclick="selectCalendarDate('${k}')">${d}${hasLifeRecord(k)?'<span class="calDot"></span>':''}</button>`;
  }
  grid.innerHTML=html;renderCalendarDetail(calendarSelectedKey);
});
/* 604927. 예전 js/a.js:4927 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',604927,function(baseCal){return function(){
    baseCal.apply(this,arguments);
    const {range,edge}=periodMarks(),p=periodPrediction();
    document.querySelectorAll('#calendarGrid .calDay:not(.blank)').forEach(b=>{
      const m=(b.getAttribute('onclick')||'').match(/'(\d{4}-\d{2}-\d{2})'/);if(!m)return;
      const k=m[1];
      if(range.has(k))b.classList.add('periodMark');
      if(edge.has(k))b.classList.add('periodEdge');
      if(p.ready&&k===p.next)b.classList.add('periodPred');
    });
  };},true);
/* 604952. 예전 js/a.js:4952 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',604952,function(_c){return function(){
    _c.apply(this,arguments);
    if(!periodEnabled())document.querySelectorAll('#calendarGrid .periodMark,#calendarGrid .periodPred').forEach(b=>b.classList.remove('periodMark','periodEdge','periodPred'));
    updatePeriodToggleBtn();
  };},true);
/* 606466. 예전 js/a.js:6466 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',606466,function(baseCal){return function(){
    const r=baseCal.apply(this,arguments);
    try{renderCalendarSearchResults();}catch(e){}
    return r;
  };},true);
/* 608141. 예전 js/a.js:8141 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',608141,function(cal){return function(){
    const r=cal.apply(this,arguments);
    try{pjPaintMarks();}catch(e){}
    return r;
  };},true);
/* 608395. 예전 js/a.js:8395 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',608395,function(r){return function(){const x=r.apply(this,arguments);
    try{const t=getLocalDateKey(new Date()),c=calendarCursor,now=parseDateKeyLocal(t);
      const off=calendarSelectedKey!==t||c.getFullYear()!==now.getFullYear()||c.getMonth()!==now.getMonth();
      document.querySelector('#viewCalendar .calTodayChip')?.classList.toggle('hide',!off);}catch(e){}
    return x;};},true);
/* 608441. 예전 js/a.js:8441 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',608441,function(r){return function(){const x=r.apply(this,arguments);
    try{
      const grid=document.getElementById('calendarGrid');if(!grid)return x;
      const ids=(typeof calRtIds!=='undefined'?calRtIds:[]).slice();
      grid.classList.toggle('rtColor',ids.length>0);
      grid.querySelectorAll('.calRtDots').forEach(e=>e.remove());
      document.querySelectorAll('#calendarRoutineChips .calendarRoutineChip').forEach(b=>{const m=/setCalendarRoutineFilter\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');const i=m?ids.indexOf(m[1]):-1;if(i>=0)b.style.setProperty('--chip-c',calRtColor(i));else b.style.removeProperty('--chip-c');});
      if(!ids.length)return x;
      const groups=ids.map(id=>getCalendarRoutineGroup(id));
      grid.querySelectorAll('.calDay:not(.blank)').forEach(b=>{const m=/selectCalendarDate\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(!m)return;
        const dots=groups.map((g,i)=>{try{return g&&calendarRoutineGroupWasDoneOnDate(g,m[1])?`<i style="background:${calRtColor(i)}"></i>`:'';}catch(e){return '';}}).join('');
        if(dots)b.insertAdjacentHTML('beforeend',`<span class="calRtDots">${dots}</span>`);});
    }catch(e){}
    return x;};},true);
/* 609679. 예전 js/a.js:9679 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',609679,function(rc){return function(){const r=rc.apply(this,arguments);try{ftTintRecord(document.getElementById('viewCalendar')||document);}catch(e){}return r;};},true);
/* 610220. 예전 js/a.js:10220 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderLifeCalendar',610220,function(cal){return function(){
    const r=cal.apply(this,arguments);
    try{
      const list=restLoad();
      document.querySelectorAll('#calendarGrid .calDay:not(.blank)').forEach(b=>{
        b.querySelector('.rsMk')?.remove();b.classList.remove('isRest');if(!list.length)return;
        const m=/'(\d{4}-\d{2}-\d{2})'/.exec(b.getAttribute('onclick')||'');if(!m||!restOn(m[1]))return;
        b.classList.add('isRest');b.insertAdjacentHTML('beforeend',`<span class="rsMk" aria-hidden="true">${restLeafSvg()}</span>`);
      });
    }catch(e){}
    return r;
  };},true);

/* ----- renderCalendarDetail: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('renderCalendarDetail',function(k){
  const root=document.getElementById('calendarDetail');if(!root)return;
  const routines=loadLifeRoutines(),logs=loadLifeLogs()[k]||[],note=loadDailyNotes()[k]||'';
  const mealSummary=calendarMealSummary(k,routines,logs);
  const measurements=calendarDayMeasurementSummary(k);
  root.innerHTML=`${renderCalendarDayOverview(k)}
    ${mealSummary}
    <div class="calInfoCard"><h4 class="rc-section-title">NOTE</h4><button type="button" class="calDetailItem calDailyNoteBtn${note?' hasNote':''}" onclick="editCalendarDailyNote('${k}')">${note?escapeLife(note):'기록 없음'}</button></div>
    ${measurements.length?`<div class="calInfoCard"><h4 class="rc-section-title">HEALTH</h4><div class="calDetailItem">${measurements.map(escapeLife).join(' · ')}</div></div>`:''}`;
});
/* 604914. 예전 js/a.js:4914 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',604914,function(baseDetail){return function(k){
    baseDetail.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(root&&k)root.insertAdjacentHTML('beforeend',periodCardHTML(k));
  };},true);
/* 606430. 예전 js/a.js:6430 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',606430,function(baseDetail){return function(k){
    const r=baseDetail.apply(this,arguments);
    try{decorateCalendarFreeItems(k);}catch(e){}
    try{highlightCalendarHits();}catch(e){}
    return r;
  };},true);
/* 606531. 예전 js/a.js:6531 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',606531,function(baseDetail){return function(k){
    const r=baseDetail.apply(this,arguments);
    try{
      const card=[...document.querySelectorAll('#calendarDetail .rc-card')].find(c=>c.querySelector('.rc-section-title')?.textContent.trim()==='MY READING');
      const rl=Array.isArray(loadReadingLogs()[k])?loadReadingLogs()[k]:[];
      if(card&&rl.length){
        const first=card.querySelector('.rc-item,.rc-empty');
        const html=rl.map(x=>`<div class="rc-item"><span class="rc-dot rc-ok rc-free-dot"></span><span class="rc-routine-name">${escapeLife(readingTitleOf(x.bookId))}</span><span><b class="rc-value">${escapeLife(calendarDayDuration(Number(x.minutes)||0))}</b></span></div>`).join('');
        if(first){first.insertAdjacentHTML('beforebegin',html);card.querySelectorAll('.rc-item,.rc-empty').forEach((e,i)=>{if(i>=rl.length)e.remove();});}
      }
      if(card)card.querySelectorAll('.rc-item,.rc-empty').forEach(el=>{el.classList.add('calEditable');el.setAttribute('role','button');el.tabIndex=0;el.onclick=()=>openReadingEntries(k);});
    }catch(e){}
    return r;
  };},true);
/* 607042. 예전 js/a.js:7042 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',607042,function(baseDetail){return function(k){
    const r=baseDetail.apply(this,arguments);
    try{
      const ss=stSessions(k);
      if(ss.length){
        const card=[...document.querySelectorAll('#calendarDetail .rc-card')].find(c=>c.querySelector('.rc-section-title')?.textContent.trim()==='FREE TIME');
        if(card&&!card.querySelector('.stCalRow')){
          card.querySelector('.rc-empty')?.remove();
          const kinds=[stKindsText(ss),stDiveText(ss)].filter(Boolean).join(' · '); /* 내 훈련은 붙인 이름으로, 다이빙 기록도 함께 */
          const sec=Math.max(0,...ss.filter(x=>x.type==='hold').map(x=>Number(x.holdSec)||0));
          const f=sec>0?`${String(Math.floor(sec/60)).padStart(2,'0')}분 ${String(sec%60).padStart(2,'0')}초`:'';
          card.querySelectorAll('.rc-empty').forEach(e=>e.remove());
          card.insertAdjacentHTML('beforeend',`<div class="rc-item rc-free-item stCalRow calEditable" role="button" tabindex="0"><span class="rc-dot rc-ok rc-free-dot"></span><span class="rc-routine-name">숨참기</span><span class="rc-meta">${[kinds,f].filter(Boolean).join(' | ')}</span></div>`);
          card.querySelector('.stCalRow').onclick=()=>{
            if(ss.length===1)return openStaticSession(k,0);
            showRoutineActionSheet('숨참기 · 훈련 기록',ss.map((x,i)=>({label:stSessionLine(x),run:()=>openStaticSession(k,i)})));
          };
        }
      }
    }catch(e){}
    return r;
  };},true);
/* 607755. 예전 js/a.js:7755 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',607755,function(rc){return function(k){
    rc.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(!root)return;
    const fc=[...root.querySelectorAll('.rc-card')].find(c=>c.querySelector('.rc-section-title')?.textContent.trim()==='FREE TIME');
    if(fc&&!fc.querySelector('.rc-item,.rc-empty'))fc.insertAdjacentHTML('beforeend','<div class="rc-empty">이 날은 취미생활 기록이 아직 없어요.</div>');
    root.querySelectorAll('.calInfoCard').forEach(c=>{if(c.querySelector('h4')?.textContent.trim()==='QUICK LOG')c.remove();});
    const items=quickLogItems(k,true);
    const noteCard=[...root.querySelectorAll('.calInfoCard')].find(c=>c.querySelector('h4')?.textContent.trim()==='NOTE');
    if(items.length){
      const card=document.createElement('div');card.className='calInfoCard';
      card.innerHTML=`<h4 class="rc-section-title">QUICK LOG</h4><div class="qlWrap">${qlChipsHTML(items)}</div>`;
      if(noteCard)noteCard.parentNode.insertBefore(card,noteCard);else root.appendChild(card);
    }
  };},true);
/* 607795. 예전 js/a.js:7795 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',607795,function(rc){return function(k){
    rc.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(!root)return;
    const noteCard=[...root.querySelectorAll('.calInfoCard')].find(c=>c.querySelector('h4')?.textContent.trim()==='NOTE');if(!noteCard)return;
    const h4=noteCard.querySelector('h4');h4.classList.add('noteH4');
    if(((loadDailyPhotos()[k]||[]).length)<3)h4.insertAdjacentHTML('beforeend',`<button type="button" class="photoMini" onclick="photoAdd('${k}')">＋ 사진</button>`);
    const html=photoRowHTML(k);if(!html)return;
    const nb=noteCard.querySelector('.calDailyNoteBtn');
    if((loadDailyPhotos()[k]||[]).length===1&&nb){
      const wrap=document.createElement('div');wrap.className='calNoteWithPhoto';
      nb.replaceWith(wrap);wrap.appendChild(nb);wrap.insertAdjacentHTML('beforeend',html);
    }else{const ph=document.createElement('div');ph.className='photoRow calPhotoRow';ph.innerHTML=html;noteCard.appendChild(ph);}
  };},true);
/* 607847. 예전 js/a.js:7847 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',607847,function(c){return function(){const x=c.apply(this,arguments);document.querySelectorAll('#calendarDetail .qlWrap').forEach(qlWatch);return x;};},true);
/* 607988. 예전 js/a.js:7988 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',607988,function(c){return function(k){
    const r=c.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(!root)return r;
    const map={'DAILY CARE':'dailycare','ROUTINE':'routine','FREE TIME':'freetime','QUICK LOG':'quicklog'};
    root.querySelectorAll('.rc-card,.calInfoCard').forEach(card=>{
      const t=card.querySelector('.rc-section-title')?.textContent.trim();
      if(map[t])card.dataset.sec=map[t];
      if((t==='MY READING'||t==='FREE TIME')&&!card.querySelector('.rc-item'))card.remove();
    });
    return r;
  };},true);
/* 608110. 예전 js/a.js:8110 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',608110,function(det){return function(k){
    const r=det.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(!root||!k)return r;
    const future=k>getLocalDateKey(new Date());
    const items=pjDayRows(k);
    const card=items.length?`<div class="pjDay" data-sec="project"><div class="pjDayCap">PROJECTS</div>${items.map(x=>`<div class="pjDayRow"><i class="pjSym ${x.sym}" style="--c:${pjColors()[x.ci]}"></i><span class="pjDayName">${escapeLife(x.name)}</span><span class="pjDayMeta">${x.due?'마감 · ':''}${x.meta}</span></div>`).join('')}</div>`:'';
    if(future)root.innerHTML=items.length?card:'<div class="calFuture"><div class="calFutureMain">아직 오지 않은 하루예요</div><div class="calFutureSub">그날이 오면 천천히 채워 가요</div></div>';
    else if(card)root.insertAdjacentHTML('afterbegin',card);
    return r;
  };},true);
/* 608359. 예전 js/a.js:8359 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',608359,function(d){return function(k){const x=d.apply(this,arguments);
    try{const root=document.getElementById('calendarDetail');if(root){const dt=parseDateKeyLocal(k),w=['일','월','화','수','목','금','토'][dt.getDay()],t=getLocalDateKey(new Date());
      const tag=k===t?'<span class="calSelTag">오늘</span>':'';const go=k<=t?`<button type="button" onclick="openTodayForDate('${k}')">기록하기 ›</button>`:'';
      root.insertAdjacentHTML('afterbegin',`<div class="calSelHead"><div><b>${dt.getMonth()+1}월 ${dt.getDate()}일 ${w}요일</b>${tag}</div>${go}</div>`);}}catch(e){}
    return x;};},true);
/* 608367. 예전 js/a.js:8367 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',608367,function(d){return function(k){const x=d.apply(this,arguments);
  try{const c=[...document.querySelectorAll('#calendarDetail .calInfoCard')].find(x=>/^NOTE/.test(x.querySelector('h4')?.textContent.trim()||''));const h=c?.querySelector('h4');
    if(h&&!h.querySelector('.noteAllMini')){h.classList.add('noteH4');const ph=h.querySelector('.photoMini');const btn='<button type="button" class="noteAllMini" onclick="openNoteDiary()">모아보기</button>';if(ph)ph.insertAdjacentHTML('beforebegin',btn);else h.insertAdjacentHTML('beforeend',btn);}}catch(e){}
  return x;};},true);
/* 609752. 예전 js/a.js:9752 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',609752,function(d){return function(k){const r=d.apply(this,arguments);try{calCompact(k||(typeof calSelectedKey!=='undefined'?calSelectedKey:''));}catch(e){console.warn(e);}return r;};},true);
/* 610168. 예전 js/a.js:10168 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',610168,function(det){return function(k){
    const r=det.apply(this,arguments);
    try{
      const root=document.getElementById('calendarDetail');if(!root)return r;
      root.querySelector('.rsDetail')?.remove();
      const key=k||calendarSelectedKey,x=restOn(key);
      if(x)root.insertAdjacentHTML('afterbegin',`<div class="rsDetail"><span class="rsIc">${restLeafSvg()}</span><b>쉬어간 날</b><span>${x.name?escapeLife(x.name)+' · ':''}${restRange(x)}</span></div>`);
    }catch(e){}
    return r;
  };},true);
/* 610709. 예전 js/a.js:10709 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',610709,function(det){return function(){
    const r=det.apply(this,arguments);
    try{
      const root=document.getElementById('calendarDetail');if(!root)return r;
      const eds=[...root.querySelectorAll('[onclick*="calGoEdit("]')];
      eds.forEach(b=>{
        if(b.classList.contains('calEdIc'))return;
        b.classList.add('calEdIc');b.setAttribute('aria-label','고치기');b.innerHTML=appIconSvg('pencil');
        const row=b.parentElement;
        if(row&&!row.dataset.edRow){row.dataset.edRow='1';row.classList.add('calEdRow');row.addEventListener('click',e=>{if(e.target.closest('button,a,input'))return;b.click();});}
      });
      const top=[...document.querySelectorAll('#viewCalendar button')].find(b=>/openTodayForDate\(/.test(b.getAttribute('onclick')||''));
      if(top)top.hidden=eds.length>0;
    }catch(e){console.warn(e);}
    return r;
  };},true);
/* 610900. 예전 js/a.js:10900 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderCalendarDetail',610900,function(det){return function(){
    const r=det.apply(this,arguments);
    try{document.querySelectorAll('#calendarDetail .stCalRow .rc-routine-name').forEach(n=>{if(n.textContent==='숨참기')n.textContent='프리다이빙';});}catch(e){}
    return r;
  };},true);
