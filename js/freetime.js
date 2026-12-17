
/* ===== 프리타임 영역 (2026-12-02~) — 목록 화면 상자 · 오늘 기록 캡슐 · 최근 7일 =====
   ftVal(루틴, 기록) : 기록 값 글자 ('기록' 말 없이: 20분 · 55 / 50kg · 누적 1,200 / 2,000ml · 좋음)
   ftMemo(루틴, 메모) : 항목 기록은 '항목 | 태그' ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  const fm=n=>{try{return formatDailyCareNumber(n);}catch(e){return String(n);}};
  function ftVal(r,l){
    if(!r||!l)return '';const tg=Number(r.target)>0?Number(r.target):0,u=r.unit||'';
    const has=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x));
    switch(r.type){
      case 'time':case 'static':case 'range':return Number(l.duration)>0?formatDurationMin(Number(l.duration)):'';
      case 'numeric':return has(l.value)?fm(Number(l.value))+(tg?' / '+fm(tg):'')+u:'';
      case 'count':return has(l.value)?'누적 '+fm(Number(l.value))+(tg?' / '+fm(tg):'')+u:'';
      case 'mood':{const L=typeof LG_MOOD_LABEL!=='undefined'?LG_MOOD_LABEL:(typeof MOOD_LABELS!=='undefined'?MOOD_LABELS:['','매우 나쁨','나쁨','보통','좋음','매우 좋음']);return L[Number(l.value)]||'';}
    }
    return '';
  }
  function ftMemo(r,e){
    try{const t=tplGet(r.id);if(t&&t.m&&t.mk==='item'){const v=tplParse(t,e),g=lb=>{const i=t.fields.findIndex(f=>!f.x&&f.label===lb);return i<0?undefined:v[i];};
      const arr=x=>(Array.isArray(x)?x:(x?[x]:[])).map(y=>String(y).trim()).filter(Boolean);
      return [String(g('항목')||'').replace(/_/g,' ').trim(),arr(g('내용')).join(' · ')].filter(Boolean).join(' | ')||e;}}catch(x){}
    return e;
  }
  window.ftVal=ftVal;window.ftMemo=ftMemo;

  /* 1202-9 · 10 · 11 오늘 기록 캡슐: 오늘 화면 '지금 시간대' 캡슐 모양 (체크 표시 없이), 상자 안 기록은 안 보임 */
  const prev=ftTodayChips;
  ftTodayChips=function(){
    const r=prev.apply(this,arguments);
    try{
      const k=lifeLogKey(),logs=loadLifeLogs()[k]||[],rs=loadLifeRoutines();
      document.querySelectorAll('.ftTodayLogs').forEach(box=>{
        const ids=[...box.querySelectorAll('.olChip')].map(c=>(/handleRoutineRowTap\(null,'([^']+)'\)/.exec(c.getAttribute('onclick')||'')||[])[1]).filter(Boolean);
        box.classList.add('ftPeek');
        box.innerHTML=ids.map(id=>{
          const rt=rs.find(x=>x.id===id),l=logs.find(x=>x&&x.routineId===id);if(!rt||!l)return '';
          let v=ftVal(rt,l);
          try{if(rt.type==='time'&&rasIsReading(rt)){const bk=rasBooksOf(k);if(bk)v=(v?v+' · ':'')+bk;}}catch(e){}
          const ents=freeLogEntries(l);if(ents.length){const s=ftMemo(rt,ents[0]);v=v?v+' · '+s:s;}
          /* 아이콘: 루틴 아이콘 글자를 앱 아이콘으로 바꿔 주는 칸(lbPkIco)에 넣음 */
          return `<button type="button" class="ftPk" onclick="handleRoutineRowTap(null,'${id}')">${rt.icon?`<span class="lbPkIco pkIco">${E(rt.icon)}</span>`:''}<span class="pkNm">${E(rt.name)}</span>${v?`<small class="pkTm">${E(v)}</small>`:''}</button>`;
        }).join('');
      });
    }catch(e){console.warn(e);}
    return r;
  };
  try{ftTodayChips();}catch(e){}
})();

/* ===== 1202-13 프리타임 ··· 창: 일상루틴 '다시 눌렀을 때 창'과 같은 모양 · 용어 '항목 편집'
   [항목 편집] (큰 초록 버튼) / 숨기기 · 삭제 / 닫기 ===== */
(function(){
  function menuTidy(){
    const sheet=document.getElementById('routineActionSheet'),card=sheet&&sheet.querySelector('.routineActionCard'),box=document.getElementById('routineActionButtons');
    if(!card||!box||!box.classList.contains('rasNew'))return;
    box.querySelector(':scope>.rasSum')?.remove();
    const main=box.querySelector(':scope>.rasMain'),lb=box.querySelector(':scope>.rasLinks');
    const others=lb?[...lb.querySelectorAll('button')]:[];if(lb)lb.remove();
    if(main){main.className='rasSum rasSumBtn';main.textContent='항목 편집';}
    const r3=document.createElement('div');r3.className='rasL3';
    others.forEach(b=>{const del=b.classList.contains('rasDanger')||/삭제/.test(b.textContent);b.className='rasTxt'+(del?' rasRed':'');if(del)b.textContent='항목 삭제';r3.appendChild(b);});
    if(r3.children.length)box.appendChild(r3);
    const c=document.createElement('button');c.type='button';c.className='rasTxt rasClose';c.textContent='닫기';c.onclick=()=>closeRoutineActionSheet();
    const r4=document.createElement('div');r4.className='rasL4';r4.appendChild(c);box.appendChild(r4);
    box.classList.add('rasU','rasOne','rasV2');card.classList.add('rasUCard');
  }
  /* 1217 ··· 창 제목 앞 원: 그 항목 아이콘을 원 안에 (빈 원 X) */
  function menuIcon(raw,name,fb){[0,60,200,450].forEach(ms=>setTimeout(()=>menuIcon1(raw,name,fb),ms));}
  function menuIcon1(raw,name,fb){
    try{if(document.getElementById('routineActionSheet')?.classList.contains('hide'))return;const ic=document.querySelector('#routineActionSheet .ipIc');if(!ic)return;
      let v=String(raw||'').trim();if(!v){let g='';try{g=swIco(name,fb);}catch(e){}v=g?`⟪${g}⟫`:'';}
      const m=/^⟪([a-z0-9_]+)⟫$/.exec(v);
      if(m&&APP_ICON_MAP[m[1]])ic.innerHTML=`<span class="appIco" role="img" aria-label="${APP_ICON_MAP[m[1]][1]}">${appIconSvg(m[1])}</span>`;else ic.textContent=v;
      ic.dataset.lgIc=v;ic.classList.remove('hide','lgIcEmpty');}catch(e){console.warn(e);}
  }
  window.lgMenuIcon=menuIcon;
  const rtIcon=r=>r&&(r.icon||(r.ic?`⟪${r.ic}⟫`:''));
  const fm=ftItemMenu;
  ftItemMenu=function(id){const r=fm.apply(this,arguments);try{menuTidy();const x=loadLifeRoutines().find(q=>q.id===id);if(x)menuIcon(rtIcon(x),x.name,'cup');}catch(e){console.warn(e);}return r;};
  /* 퀵로그 ··· 창도 같게 (1203-5) */
  const qm=qlItemMenu;
  qlItemMenu=function(id){const r=qm.apply(this,arguments);try{menuTidy();const d=loadOneOffDefinitions().find(q=>q.id===id);if(d)menuIcon(d.icon,d.name,'pencil');}catch(e){console.warn(e);}return r;};
  /* 1203-4 일상 루틴 ··· : 바로 편집 창 대신 같은 창 먼저 [항목 편집] / 숨기기 · 항목 삭제 / 닫기
     숨기기 = 설정 › 루틴 관리의 '숨김'(쉬는 루틴)으로 */
  window.lgRoutineMenu=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return openRoutineModal(id);
    showRoutineActionSheet(r.name,[
      {label:'항목 편집',kind:'primary',run:()=>openRoutineModal(id)},
      {label:'숨기기',run:()=>{setRoutineEnabledFromManager(id,false);appToast(`${r.name}을(를) 숨겼어요 · 설정 › 루틴 관리 › 숨김에서 다시 보이기`);}},
      {label:'항목 삭제',kind:'danger',run:()=>deleteRoutineFromManager(id)}
    ]);
    try{menuTidy();menuIcon(rtIcon(r),r.name,'checkc');}catch(e){console.warn(e);}
  };
})();

/* ===== 1202-12 최근 7일 (E안): 날짜마다 흰 카드 · 한 기록 한 줄 [색 점 | 이름 | 내용 | 장소 · 시간]
   내용 = 값(20분 · 55 / 50kg · 좋음 · 했어요) + 메모 (일상루틴 목록과 같은 모양, '기록' 말 없이). 오른쪽 = '장소 | 시간' 있을 때만 ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  function lines(k,ids){
    const all=loadLifeLogs(),rs=loadLifeRoutines(),out=[];let rd={};try{rd=loadReadingLogs()||{};}catch(e){}
    (Array.isArray(all[k])?all[k]:[]).filter(l=>l&&ids.has(l.routineId)).forEach(l=>{
      const r=rs.find(x=>x.id===l.routineId);if(!r)return;
      let col='';try{col=ftDotHex(ftColorById(r.id))||'';}catch(e){}
      const tap=r.type==='check'?'':`tdsEditFree('${k}','${r.id}')`;
      /* 숫자 · 단계(연결 기록)는 값만 (메모 칸에 값이 들어 있음) — '했어요' 없이 (1203-7) */
      /* 1216 숫자·단계(여러 개): 기록마다 한 줄 · 왼쪽 값(단위) / 오른쪽 기록 시각 */
      try{const hm=x=>{if(!x)return '';const d=new Date(x);return isNaN(d)?'':fmtHM(d);};
        if(r.lt==='numeric'&&window.lgNumMulti){const nl=lgNumMulti.list(k,'rl_'+r.id);if(nl.length){nl.forEach(e=>out.push({col,n:r.name,L:formatDailyCareNumber(e.v)+(r.ltUnit||''),R:hm(e.at),tap}));return;}}
        if(r.lt==='mood'){const ml=oneOffLogsOn(k,'rl_'+r.id);if(ml.length){ml.forEach(o=>out.push({col,n:r.name,L:[MOOD_LABELS[o.x.value]||'',o.x.memo||''].filter(Boolean).join(' · '),R:o.x.time||'',tap}));return;}}
      }catch(x){}
      const v=r.lt?'':(r.type==='check'?'했어요':ftVal(r,l)),ents=freeLogEntries(l),t=tplGet(r.id);
      const isRead=r.id==='free_read'||r.name==='독서',books=isRead&&Array.isArray(rd[k])?rd[k].filter(x=>x&&Number(x.minutes)>0):[];
      if(books.length){let sum=0;books.forEach(b=>{sum+=Number(b.minutes)||0;out.push({col,n:r.name,L:[formatDurationMin(Number(b.minutes)||0),readingTitleOf(b.bookId)].filter(Boolean).join(' · '),R:'',tap});});
        const rest=(Number(l.duration)||0)-sum;if(r.type==='time'&&rest>0)out.push({col,n:r.name,L:formatDurationMin(rest),R:'',tap});}
      if(ents.length)ents.forEach((e,j)=>{let L=e,R='';if(t&&t.m){try{const f=mtFormat(t,e);L=f.left;R=f.right;}catch(x){}}
        out.push({col,n:r.name,L:[j||books.length?'':v,L].filter(Boolean).join(' · '),R,tap});});
      else if(!books.length)out.push({col,n:r.name,L:v,R:'',tap});
    });
    return out;
  }
  const row=x=>{const inner=`<i style="${x.col?`background:${x.col}`:''}"></i><span class="ftwN">${E(x.n)}</span><span class="ftwL">${E(x.L)}</span><span class="ftwR">${E(x.R)}</span>`;
    return x.tap?`<button type="button" class="ftwRow" onclick="${x.tap}">${inner}</button>`:`<div class="ftwRow">${inner}</div>`;};
  const prev=tdsExtra;
  tdsExtra=function(id){
    const r=prev.apply(this,arguments);
    try{
      if(id!=='freetime')return r;const box=document.getElementById('tdsExtra');if(!box)return r;
      const base=tdsBase||lifeLogKey(),ids=new Set([...document.querySelectorAll('#tdsMain .freeChipWrap')].map(w=>w.dataset.routineId));
      let h='';for(let i=0;i<7;i++){const k=periodAddDays(base,-i),ls=lines(k,ids);if(!ls.length)continue;
        h+=`<div class="ftwDay"><div class="ftwH"><b>${tdsDayLabel(k)}</b><em>${ls.length}개</em></div>${ls.map(row).join('')}</div>`;}
      if(h){const head=box.querySelector('.tdsSecT');box.innerHTML=(head?head.outerHTML:'<div class="tdsSecT">최근 7일</div>')+h;}
    }catch(e){console.warn(e);}
    return r;
  };
})();

/* ===== 퀵로그도 프리타임과 같게 (2026-12-03 1202-12 추가): 오늘 기록 캡슐 · 최근 7일 (E안) ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  const TOK=/⟪[a-z0-9_]+⟫\s*/g;
  const clean=t=>String(t||'').replace(/^기록\s+/,'').trim();
  const col=n=>{try{return qlColorByName(n)||'';}catch(e){return '';}};
  const rt=renderOneOffTodayLogs;
  renderOneOffTodayLogs=function(){
    const r=rt.apply(this,arguments);
    try{const root=document.getElementById('oneOffTodayLogs');if(root){
      const it=quickLogItems(lifeLogKey(),false);root.classList.add('ftPeek');
      root.innerHTML=it.map(x=>{const raw=String(x.n||''),ic=(raw.match(/⟪[a-z0-9_]+⟫/)||[])[0]||'',nm=raw.replace(TOK,'').trim(),v0=clean(x.t),v=/^했어요$/.test(v0)?'':v0; /* 1204-4 체크는 이름만 (프리타임과 같게) */
        return `<button type="button" class="ftPk" onclick="${E(x.c||'')}">${ic?`<span class="lbPkIco pkIco">${E(ic)}</span>`:''}<span class="pkNm">${E(nm)}</span>${v?`<small class="pkTm">${E(v)}</small>`:''}</button>`;}).join('');
    }}catch(e){console.warn(e);}
    return r;
  };
  const prev=tdsExtra;
  tdsExtra=function(id){
    const r=prev.apply(this,arguments);
    try{
      if(id!=='quicklog')return r;const box=document.getElementById('tdsExtra');if(!box)return r;
      const base=tdsBase||lifeLogKey();let h='';
      const hm=x=>{if(!x)return '';const d=new Date(x);return isNaN(d)?'':fmtHM(d);};
      const expand=(k,list)=>{const out=[];list.forEach(x=>{
        try{const m=/^openOneOffQuick\('([^']+)'\)$/.exec(x.c||'');const d=m&&loadOneOffDefinitions().find(q=>q.id===m[1]);
          if(d&&d.type==='numeric'&&window.lgNumMulti){const nl=lgNumMulti.list(k,d.id);if(nl.length&&nl.some(e=>e.at)){nl.forEach(e=>out.push({...x,t:formatDailyCareNumber(e.v)+(d.unit||''),R:hm(e.at)}));return;}}
          const mo=/^openOneOffLog\('([^']+)',(\d+),'([^']+)'\)$/.exec(x.c||'');if(mo){const lg=(loadOneOffLogs()[mo[3]]||[])[+mo[2]];if(lg&&lg.kind==='mood'){out.push({...x,R:lg.time||''});return;}}}catch(e){}
        out.push(x);});return out;};
      for(let i=0;i<7;i++){const k=periodAddDays(base,-i),it=expand(k,quickLogItems(k,false));if(!it.length)continue;
        h+=`<div class="ftwDay"><div class="ftwH"><b>${tdsDayLabel(k)}</b><em>${it.length}개</em></div>${it.map(x=>{const nm=String(x.n||'').replace(TOK,'').trim(),c=col(nm);
          /* 1216 메모(기록 틀)는 프리타임과 같은 모양: 왼쪽 내용 · 추가 칸 with 누구랑 / 오른쪽 장소 | 시간 */
          let L=clean(x.t),R=x.R||'';try{const m=/^openOneOffLog\('([^']+)',(\d+),'([^']+)'\)$/.exec(x.c||'');if(m){const lg=(loadOneOffLogs()[m[3]]||[])[+m[2]],t=tplGet(m[1]);
            if(lg&&t&&t.m&&String(lg.memo||'').trim()){const f=mtFormat(t,String(lg.memo));L=f.left||L;R=f.right||'';}}
            /* 식사 기록(간식 등)도 같은 모양: 오른쪽 장소 | 시각 */
            const sm=/^openSnackRecord\('([^']+)',(\d+)\)$/.exec(x.c||'');if(sm){const row=(loadSnackRecords()[sm[1]]||[])[+sm[2]];const d=row&&(loadOneOffDefinitions().find(q=>q.name===(row.label||snackBtn().name))||(!row.label&&snackBtn()));const t=d&&tplGet(d.id);
              if(row){let f=null;if(t&&t.m&&String(row.text||'').trim()){try{f=mtFormat(t,String(row.text));}catch(e){}}
                if(f){L=f.left||L;R=f.right||'';}else{const ps=String(row.text||'').split(' | ').map(x=>x.trim());L=ps.shift()||L;R=ps.filter(Boolean).join(' | ');}
                const tm=String(row.time||'').trim();if(tm&&!R.includes(tm))R=[R,tm].filter(Boolean).join(' | ');}}}catch(e){}
          const inner=`<i style="${c?`background:${c}`:''}"></i><span class="ftwN">${E(nm)}</span><span class="ftwL">${E(L)}</span><span class="ftwR">${E(R)}</span>`;
          return x.c?`<button type="button" class="ftwRow" onclick="${E(x.c)}">${inner}</button>`:`<div class="ftwRow">${inner}</div>`;}).join('')}</div>`;}
      if(h){const head=box.querySelector('.tdsSecT');box.innerHTML=(head?head.outerHTML:'<div class="tdsSecT">최근 7일</div>')+h;}
    }catch(e){console.warn(e);}
    return r;
  };
})();

/* ===== 1203-8 수치(연결 기록) 지우면 바로: 상자 체크 해제 · 캡슐 · 최근 7일에서 빠짐 ===== */
(function(){
  const del=deleteCustomDailyCareNumericRecord;
  const run=async function(){
    const id=dailyCareNumericPopupId,k=activeDateKey;const r=await del.apply(this,arguments);
    try{if(id&&String(id).startsWith('rl_')){ltSync([k]);renderLifeGuide();try{renderOneOffTodayLogs();}catch(e){}}}catch(e){console.warn(e);}
    return r;
  };
  deleteCustomDailyCareNumericRecord=run;
  const b=document.getElementById('dailyCareNumericDeleteBtn');if(b)b.onclick=run;
})();

/* ===== 1217 최근 7일 표시 규칙 (프리타임 · 퀵로그)
   - 체크 · 숫자(한 번) · 단계 · 시간(얼마나): 왼쪽 기록 / 오른쪽 기록한 시각
   - 시작~끝: 왼쪽 걸린 시간(시작 · 끝 시각은 빼고) / 오른쪽 끝난 시각
   - 메모: 왼쪽 '1번 칸 | 2번 칸 with 누구랑' / 오른쪽 '장소 | 시각'
   - 여러 개 기록은 한 기록씩 한 줄 · 오른쪽 시각은 줄마다 세로로 맞춤 ===== */
(function(){
  const E=s=>escapeLife(String(s==null?'':s));
  const TOK=/⟪[a-z0-9_]+⟫\s*/g;
  const HM=/^\d{1,2}:\d{2}$/;
  const hm=x=>{if(!x)return '';if(HM.test(String(x)))return String(x).padStart(5,'0');const d=new Date(x);return isNaN(d)?'':fmtHM(d);};
  const dur=m=>{m=Number(m)||0;try{return typeof lgDurText==='function'?lgDurText(m):formatDurationMin(m);}catch(e){return formatDurationMin(m);}};
  /* 오른쪽 '장소 | 시각' 나누기 */
  function split(right,fb){const ps=String(right||'').split(/\s*\|\s*/).map(s=>s.trim()).filter(Boolean);let T='';if(ps.length&&HM.test(ps[ps.length-1]))T=ps.pop().padStart(5,'0');return {P:ps.join(' | '),T:T||fb||''};}
  /* 기록 틀로 쓴 메모 한 줄 */
  function memo(tid,text,fb){
    const raw=String(text||'').trim();let t=null;try{t=tplGet(tid);}catch(e){}
    if(t&&t.m){try{const f=mtFormat(t,raw);const s=split(f.right,fb);return {L:f.left||raw,...s};}catch(e){}}
    const ps=raw.split(/\s*\|\s*/).map(x=>x.trim()).filter(Boolean);let T='';if(ps.length>1&&HM.test(ps[ps.length-1]))T=ps.pop().padStart(5,'0');
    let i=ps.findIndex(x=>/(^|\s)with\s/.test(x));if(i<0)i=ps.length>1?ps.length-2:0;
    return {L:ps.slice(0,i+1).join(' | ').replace(/with\s+(.+)$/,(m,a)=>'with '+a.split(/\s*[,，]\s*/).filter(Boolean).join(' · ')),P:ps.slice(i+1).join(' | '),T:T||fb||''};
  }
  const col=(n)=>{try{return qlColorByName(n)||'';}catch(e){return '';}};
  function freeRows(k,ids){
    const all=loadLifeLogs(),rs=loadLifeRoutines(),out=[];let rd={};try{rd=loadReadingLogs()||{};}catch(e){}
    (Array.isArray(all[k])?all[k]:[]).filter(l=>l&&ids.has(l.routineId)).forEach(l=>{
      const r=rs.find(x=>x.id===l.routineId);if(!r)return;
      let c='';try{c=ftDotHex(ftColorById(r.id))||'';}catch(e){}
      const tap=r.type==='check'&&!r.lt?'':`tdsEditFree('${k}','${r.id}')`,at=hm(l.loggedAt),push=o=>out.push({c,n:r.name,tap,P:'',T:at,...o});
      try{
        if(r.lt==='numeric'){const nl=window.lgNumMulti?lgNumMulti.list(k,'rl_'+r.id):[];
          if(nl.length){nl.forEach(e=>push({L:formatDailyCareNumber(e.v)+(r.ltUnit||''),T:hm(e.at)||at}));return;}
          const v=dailyCareNumericValue(k,'rl_'+r.id);if(v!=null&&v!==''){push({L:formatDailyCareNumber(v)+(r.ltUnit||'')});return;}}
        if(r.lt==='mood'){const ml=oneOffLogsOn(k,'rl_'+r.id);if(ml.length){ml.forEach(o=>push({L:[MOOD_LABELS[o.x.value]||'',o.x.memo||''].filter(Boolean).join(' · '),T:hm(o.x.time||o.x.at)||at}));return;}}
        if(r.type==='time'&&r.range&&window.lgRanges){const rg=lgRanges.get('rt',r.id,k);if(rg.length){rg.forEach(x=>push({L:dur(x.minutes),T:x.end||at}));return;}}
        if(r.type==='time'){
          const books=(r.id==='free_read'||r.name==='독서')&&Array.isArray(rd[k])?rd[k].filter(x=>x&&Number(x.minutes)>0):[];
          if(books.length){let sum=0;books.forEach(b=>{sum+=Number(b.minutes)||0;push({L:[dur(b.minutes),readingTitleOf(b.bookId)].filter(Boolean).join(' · ')});});
            const rest=(Number(l.duration)||0)-sum;if(rest>0)push({L:dur(rest)});return;}
          push({L:dur(l.duration)});return;}
        if(r.type==='check'&&!r.lt){push({L:'했어요'});return;}
        const ents=freeLogEntries(l);
        if(ents.length){const v=r.lt?'':(r.type==='free'?'':ftVal(r,l));ents.forEach((e,j)=>{const m=memo(r.id,e,at);push({L:[j?'':v,m.L].filter(Boolean).join(' · '),P:m.P,T:m.T});});return;}
        push({L:ftVal(r,l)});
      }catch(e){console.warn(e);push({L:''});}
    });
    return out;
  }
  function qlRows(k){
    const out=[],defs=loadOneOffDefinitions();
    quickLogItems(k,false).forEach(x=>{
      const nm=String(x.n||'').replace(TOK,'').trim(),c=col(nm),tap=x.c||'',push=o=>out.push({c,n:nm,tap,P:'',T:'',...o});
      const clean=t=>String(t||'').replace(/^기록\s+/,'').trim();
      try{
        let m=/^openOneOffLog\('([^']+)',(\d+),'([^']+)'\)$/.exec(tap);
        if(m){const lg=(loadOneOffLogs()[m[3]]||[])[+m[2]],T=hm(lg&&(lg.time||lg.at));
          if(lg&&lg.kind==='mood'){push({L:clean(x.t),T});return;}
          if(lg&&String(lg.memo||'').trim()&&(lg.kind==='memo'||lg.kind==='meal')){const r=memo(m[1],lg.memo,T);push(r);return;}
          push({L:clean(x.t)||'했어요',T});return;}
        m=/^openSnackRecord\('([^']+)',(\d+)\)$/.exec(tap);
        if(m){const row=(loadSnackRecords()[m[1]]||[])[+m[2]];const d=row&&(defs.find(q=>q.name===(row.label||snackBtn().name))||(!row.label&&snackBtn()));
          const r=memo(d&&d.id,row&&row.text,row&&row.time);push(r);return;}
        m=/^openOneOffQuick\('([^']+)'\)$/.exec(tap);
        if(m){const id=m[1],d=defs.find(q=>q.id===id),qk=typeof qkOf==='function'?qkOf(id):'';
          if(qk==='range'&&window.lgRanges){const rg=lgRanges.get('ql',id,k);if(rg.length){rg.forEach(z=>push({L:dur(z.minutes),T:z.end||''}));return;}}
          if(qk==='time'){push({L:dur(dailyCareNumericValue(k,id)),T:hm(window.lgQlTimeAt?lgQlTimeAt(id,k):'')});return;}
          if(d&&d.type==='numeric'&&window.lgNumMulti){const nl=lgNumMulti.list(k,id);if(nl.length){nl.forEach(e=>push({L:formatDailyCareNumber(e.v)+(d.unit||''),T:hm(e.at)}));return;}}}
      }catch(e){console.warn(e);}
      push({L:clean(x.t)});
    });
    return out;
  }
  const row=x=>{const R=`<span class="ftwR">${x.P?`<span class="ftwP">${E(x.P)}${x.T?' |':''}</span>`:''}<span class="ftwT">${E(x.T)}</span></span>`;
    const inner=`<i style="${x.c?`background:${x.c}`:''}"></i><span class="ftwN">${E(x.n)}</span><span class="ftwL">${E(x.L)}</span>${R}`;
    return x.tap?`<button type="button" class="ftwRow" onclick="${E(x.tap)}">${inner}</button>`:`<div class="ftwRow">${inner}</div>`;};
  const prev=tdsExtra;
  tdsExtra=function(id){
    const r=prev.apply(this,arguments);
    try{
      if(id!=='freetime'&&id!=='quicklog')return r;const box=document.getElementById('tdsExtra');if(!box)return r;
      const base=tdsBase||lifeLogKey();let ids=null;
      if(id==='freetime')ids=new Set([...document.querySelectorAll('#tdsMain .freeChipWrap')].map(w=>w.dataset.routineId));
      let h='';for(let i=0;i<7;i++){const k=periodAddDays(base,-i),ls=id==='freetime'?freeRows(k,ids):qlRows(k);if(!ls.length)continue;
        h+=`<div class="ftwDay"><div class="ftwH"><b>${tdsDayLabel(k)}</b><em>${ls.length}개</em></div>${ls.map(row).join('')}</div>`;}
      if(h){const head=box.querySelector('.tdsSecT');box.innerHTML=(head?head.outerHTML:'<div class="tdsSecT">최근 7일</div>')+h;}
    }catch(e){console.warn(e);}
    return r;
  };
  window.lgRecentRows={free:freeRows,ql:qlRows};
})();

/* ===== 1217 퀵로그 타이머: 재는 중이면 지난 시간을 1초마다 (프리타임과 같게) ===== */
(function(){
  function tick(){try{const t=qtGet();if(!t)return;document.querySelectorAll('#oneOffQuickRow .snackQuickBtn.qtRun .qtTag').forEach(e=>{e.textContent=formatTimerElapsed((Date.now()-t.start)/60000);});}catch(e){}}
  const rq=renderOneOffQuick;renderOneOffQuick=function(){const r=rq.apply(this,arguments);tick();return r;};
  setInterval(tick,1000);
})();

/* ===== 1217 #82 프리타임 시간 기록: 하루 여러 개 · 기록마다 작품(책)
   - 저장: freeSessions_v1 {날짜:{활동id:[{id,min,work,wt,src,start,end,memo,at}]}} (그날 시간 = 합계, 활동 기록에 같이 적음)
   - 아직 이 방식으로 고친 적 없는 날은 예전 기록(합계 · 책별 기록)을 그대로 읽어서 보여 줌 (저장하지 않음)
   - 독서는 책별 기록(readingLogs)도 같이 맞춰 둠 (책 화면 · 통계는 그대로)
   - 작품 목록: 그 활동이 연결된 취미의 책 / 작품 ===== */
(function(){
  const FK='freeSessions_v1',RD='readingLogs_v1',HK='hobbies_v1',WK='hobbyWorks_v1';
  const J=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch(e){return d;}};
  const r1=n=>Math.round((Number(n)||0)*10)/10;
  const pad=n=>String(n).padStart(2,'0');
  const hmOf=d=>`${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const rt=id=>loadLifeRoutines().find(x=>x.id===id);
  const isRead=r=>!!r&&(r.id==='free_read'||String(r.name||'').trim()==='독서');
  const ok=r=>!!r&&r.block==='free'&&r.type==='time'&&!r.range&&!r.lt;
  const sid=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const dur=m=>formatDurationMin(r1(m));
  /* 그 활동의 취미 · 작품 목록 */
  function hobbyOf(rid){const v=J(HK,null);return v&&Array.isArray(v.list)?v.list.find(h=>(h.ft||[]).includes(rid)):null;}
  function works(rid){
    const r=rt(rid),h=hobbyOf(rid);if(!h&&!isRead(r))return null;
    const books=(h?h.books:false)||isRead(r);
    if(books){let bs=[];try{bs=loadBooks();}catch(e){}
      const ord={'읽고있어':0,'읽고싶어':2,'완독':3};
      const list=bs.filter(b=>b&&b.title).sort((a,b)=>(ord[a.status]??1)-(ord[b.status]??1)).map(b=>({id:'b:'+b.id,title:b.title,sub:b.status==='읽고있어'?'읽는 중':b.status==='완독'?'다 읽음':''}));
      return {kind:'책',none:'책 없이',list};}
    const W=(J(WK,{})||{})[h.id]||{};
    const list=Object.keys(W).filter(k=>W[k]&&W[k].title&&W[k].status!=='다 봄').map(k=>({id:'w:'+k,title:W[k].title,sub:W[k].status||''}));
    return {kind:'작품',none:'작품 없이',list};
  }
  const titleOf=(w,wt)=>{if(!w)return '';if(w.startsWith('b:')){try{const b=loadBooks().find(x=>x.id===w.slice(2));if(b)return b.title;}catch(e){}}return wt||'';};
  /* 예전 기록 읽기 */
  function legacy(k,rid){
    const r=rt(rid),log=(loadLifeLogs()[k]||[]).find(x=>x&&x.routineId===rid),out=[];let sum=0;
    if(isRead(r)){(J(RD,{})[k]||[]).forEach((e,i)=>{const m=Number(e.minutes)||0;if(!(m>0))return;sum+=m;out.push({id:'o'+i,min:r1(m),work:'b:'+e.bookId,memo:e.memo||'',src:'old',at:e.loggedAt||''});});}
    const d=Number(log&&log.duration)||0;if(d-sum>0.05)out.push({id:'o_rest',min:r1(d-sum),work:'',src:'old',at:(log&&log.loggedAt)||''});
    return out;
  }
  function get(k,rid){const a=J(FK,{});return a[k]&&Array.isArray(a[k][rid])?a[k][rid]:legacy(k,rid);}
  function set(k,rid,list){
    list=(list||[]).filter(s=>s&&Number(s.min)>0).map(s=>Object.assign({},s,{min:r1(s.min)}));
    const a=J(FK,{});(a[k]=a[k]||{})[rid]=list;if(!list.length){delete a[k][rid];if(!Object.keys(a[k]).length)delete a[k];}
    localStorage.setItem(FK,JSON.stringify(a));
    const all=loadLifeLogs(),logs=Array.isArray(all[k])?all[k]:[],i=logs.findIndex(x=>x&&x.routineId===rid),sum=r1(list.reduce((t,s)=>t+s.min,0));
    if(!list.length){if(i>=0)logs.splice(i,1);}
    else if(i>=0){logs[i].completed=true;logs[i].duration=sum;logs[i].loggedAt=list[list.length-1].at||logs[i].loggedAt||new Date().toISOString();}
    else logs.push({routineId:rid,completed:true,value:null,duration:sum,memo:'',loggedAt:list[list.length-1].at||new Date().toISOString()});
    all[k]=logs;saveLifeLogs(all);
    if(isRead(rt(rid))){const R=J(RD,{});const b=list.filter(s=>String(s.work||'').startsWith('b:')).map(s=>({bookId:s.work.slice(2),minutes:s.min,memo:s.memo||'',loggedAt:s.at||new Date().toISOString()}));
      if(b.length)R[k]=b;else delete R[k];localStorage.setItem(RD,JSON.stringify(R));}
    ['renderLifeGuide','renderLifeCalendar','renderActivityTimerBanner'].forEach(n=>{try{window[n]&&window[n]();}catch(e){}});
    try{const v=document.getElementById('tdsMain');if(v&&!v.closest('.hide')&&typeof tdsRefresh==='function')tdsRefresh();}catch(e){}
  }
  const lastWork=rid=>{const a=J(FK,{});const ks=Object.keys(a).sort().reverse();for(const k of ks){const l=(a[k]||{})[rid];if(Array.isArray(l))for(let i=l.length-1;i>=0;i--)if(l[i].work)return l[i];}return null;};
  const stored=(k,rid)=>{const a=J(FK,{});return !!(a[k]&&Array.isArray(a[k][rid]));};
  window.lgFreeSess={get,set,works,titleOf,stored,ok:id=>ok(rt(id))};

  /* 작품 고르기 (타이머 시작 · 기록 추가 전에) */
  function pick(rid,title,cb){
    const W=works(rid);if(!W||!W.list.length){cb({id:'',title:''});return;}
    const lw=lastWork(rid),list=W.list.slice();
    if(lw){const j=list.findIndex(x=>x.id===lw.work);if(j>0)list.unshift(list.splice(j,1)[0]);}
    setTimeout(()=>showRoutineActionSheet(title,[...list.map((w,j)=>({label:w.title+(j===0&&lw&&lw.work===w.id?' · 마지막':w.sub?' · '+w.sub:''),run:()=>cb(w)})),{label:W.none,run:()=>cb({id:'',title:''})}]),60);
  }
  /* 타이머: 시작할 때 작품 · 끝내면 기록 하나 */
  try{lgWrapAny('startActivityTimer',f=>function(id,opt){
    const r=rt(id);if(!ok(r))return f.apply(this,arguments);
    if(opt&&'work' in opt){const x=f.call(this,id);const t=loadActivityTimer();if(t&&t.routineId===id){t.work=opt.work||'';t.wt=opt.wt||'';saveActivityTimer(t);}return x;}
    const cur=loadActivityTimer();if(cur&&cur.startedAt)return f.apply(this,arguments);
    /* 기록 고치는 창의 [타이머 이어서]: 그 기록의 작품으로 바로 */
    const tw=window.__lgTmWork;window.__lgTmWork=null;if(tw&&tw.rid===id&&Date.now()-tw.t<600000)return startActivityTimer(id,{work:tw.work,wt:tw.wt});
    const W=works(id);if(!W||!W.list.length)return f.apply(this,arguments);
    pick(id,`${r.name} 타이머 · 어떤 ${W.kind}?`,w=>startActivityTimer(id,{work:w.id,wt:w.title}));
  });}catch(e){console.warn(e);}
  try{lgWrapAny('stopActivityTimer',f=>function(){
    const t=loadActivityTimer();const r=t&&rt(t.routineId);if(!t||!t.startedAt||!ok(r))return f.apply(this,arguments);
    const end=new Date(),start=new Date(t.startedAt),min=Math.round(Math.max(0,end-start)/6000)/10;
    const k=t.dateKey||lifeLogKey();
    if(min>0){const list=get(k,r.id).slice();list.push({id:sid(),min,work:t.work||'',wt:t.wt||'',src:'timer',start:hmOf(start),end:hmOf(end),memo:'',at:end.toISOString()});saveActivityTimer(null);set(k,r.id,list);}
    else saveActivityTimer(null);
    ['renderActivityTimerBanner','renderLifeGuide','renderLifeCalendar'].forEach(n=>{try{window[n]&&window[n]();}catch(e){}});
    try{window.lgWidgetSync&&lgWidgetSync();}catch(e){}
  });}catch(e){console.warn(e);}

  /* 기록 하나 추가 · 고치기 창: 시간 입력창 + 작품 고르기 칸 */
  let ED=null;
  function editWin(k,rid,idx){
    const r=rt(rid),list=get(k,rid),s=idx==null?null:list[idx];
    ED={k,rid,idx,work:s?s.work||'':'',wt:s?s.wt||'':''};
    const go=()=>openRoutineInputSheet({mode:'time',id:rid,title:r.name+(s?' · 기록 고치기':' · 기록 추가'),hint:'몇 분 했는지 적어 주세요.',dateKey:k,timeMode:s?'replace':'add',value:s?String(s.min):''});
    if(window.lgReBypass)lgReBypass(go);else go();
    [0,80,200].forEach(ms=>setTimeout(()=>chips(),ms));
  }
  function chips(){
    if(!ED)return;const card=document.querySelector('#routineInputSheet .routineInputCard');if(!card||document.getElementById('routineInputSheet').classList.contains('hide'))return;
    /* 기록 하나만 고치는 창이라 '다른 날로 옮기기 · 복제'(그날 전체)는 숨김 */
    card.querySelectorAll('.lgMoveRow').forEach(x=>x.style.display='none');
    window.__lgTmWork={rid:ED.rid,work:ED.work,wt:ED.wt,t:Date.now()};
    const W=works(ED.rid);if(!W||(!W.list.length&&!ED.work))return;
    let box=card.querySelector('.lgWkRow');if(!box){box=document.createElement('div');box.className='lgWkRow';
      let at=document.getElementById('routineInputValue');while(at&&at.parentElement&&at.parentElement!==card)at=at.parentElement;
      card.insertBefore(box,at&&at.parentElement===card?at:null);}
    const opts=W.list.slice();if(ED.work&&!opts.some(x=>x.id===ED.work))opts.unshift({id:ED.work,title:titleOf(ED.work,ED.wt)||ED.wt||'(지운 작품)'});
    box.innerHTML=`<div class="lgWkT">어떤 ${W.kind}?</div><div class="lgWkL">${[...opts,{id:'',title:W.none}].map(w=>`<button type="button" class="lgWk${(ED.work||'')===w.id?' on':''}" data-w="${escapeLife(w.id)}">${escapeLife(w.title)}</button>`).join('')}</div>`;
    box.querySelectorAll('.lgWk').forEach(b=>b.onclick=()=>{ED.work=b.dataset.w;ED.wt=ED.work?b.textContent:'';box.querySelectorAll('.lgWk').forEach(x=>x.classList.toggle('on',x===b));});
  }
  try{lgWrap('saveRoutineInputSheet',9001300,sv=>function(){
    const c=typeof routineInputContext!=='undefined'?routineInputContext:null;
    if(!ED||!c||c.mode!=='time'||c.id!==ED.rid)return sv.apply(this,arguments);
    const i=document.getElementById('routineInputValue');const v=Number(String(i&&i.value||'').replace(',','.'));
    if(!(v>0)){try{appToast('시간을 적어 주세요');}catch(e){}return;}
    const e=ED,list=get(e.k,e.rid).slice();
    if(e.idx==null)list.push({id:sid(),min:v,work:e.work,wt:e.wt,src:'manual',memo:'',at:new Date().toISOString()});
    else list[e.idx]=Object.assign({},list[e.idx],{min:v,work:e.work,wt:e.wt});
    ED=null;window.__lgTmWork=null;try{closeRoutineInputSheet();}catch(x){}set(e.k,e.rid,list);
  });}catch(e){console.warn(e);}
  try{lgWrapAny('closeRoutineInputSheet',f=>function(){const r=f.apply(this,arguments);ED=null;setTimeout(()=>{window.__lgTmWork=null;},0);return r;});}catch(e){}

  /* 다시 눌렀을 때: 기록 상자(기록마다) · 추가 · 기록 삭제 · 닫기 */
  let SH=null;
  const txt=s=>{const t=titleOf(s.work,s.wt);return [t,dur(s.min),s.start&&s.end?`${s.start}~${s.end}`:s.src==='manual'?'직접 입력':''].filter(Boolean).join(' · ');};
  function sheet(rid){
    const r=rt(rid),k=lifeLogKey(),list=get(k,rid);if(!list.length)return false;
    SH={rid,k};
    lgReSheet(`${r.name} · 오늘 ${dur(list.reduce((t,s)=>t+s.min,0))}`,list.map((s,i)=>({txt:txt(s),edit:()=>editWin(k,rid,i)})),
      async()=>set(k,rid,[]),
      [{label:'추가',run:()=>lgAddPick(r.name,()=>startActivityTimer(rid),()=>{const W=works(rid);if(W&&W.list.length)pick(rid,`${r.name} · 어떤 ${W.kind}?`,w=>{editWin(k,rid,null);ED.work=w.id;ED.wt=w.title;setTimeout(chips,250);});else editWin(k,rid,null);})}],
      async idx=>set(k,rid,get(k,rid).filter((s,i)=>!idx.includes(i))));
    return true;
  }
  /* 한 개뿐일 때도 상자를 누르면 이 기록 고치기 창 */
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#routineActionButtons .rasSumBtn');if(!b||!SH)return;
    const all=[...document.querySelectorAll('#routineActionButtons .rasSumBtn')],i=all.indexOf(b);if(i<0)return;
    e.preventDefault();e.stopImmediatePropagation();const s=SH;SH=null;try{closeRoutineActionSheet();}catch(x){}editWin(s.k,s.rid,i);},true);
  try{lgWrapAny('closeRoutineActionSheet',f=>function(){const r=f.apply(this,arguments);setTimeout(()=>{const m=document.getElementById('routineActionSheet');if(m&&m.classList.contains('hide'))SH=null;},0);return r;});}catch(e){}
  try{lgWrapAny('openTimeRoutineActions',f=>function(id){
    const r=rt(id);if(!ok(r)||isTimerRunningFor(id))return f.apply(this,arguments);
    if(sheet(id))return;return f.apply(this,arguments);
  });}catch(e){console.warn(e);}
})();

/* ===== 1217 #82 HOBBY: 이번 달 작품(책)별 시간 · 취미 설정은 프리타임 항목만 ===== */
(function(){
  const J=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch(e){return d;}};
  const E=s=>escapeLife(String(s==null?'':s));
  const curHobby=()=>{const b=document.querySelector('.hbChips .hbChip.on');const m=b&&/hbPick\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');const v=J('hobbies_v1',null);return m&&v&&Array.isArray(v.list)?v.list.find(h=>h.id===m[1]):null;};
  function byWork(h){
    if(!window.lgFreeSess)return null;const rids=(h.ft||[]).filter(id=>lgFreeSess.ok(id));if(!rids.length)return null;
    const now=new Date(),ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`,L=loadLifeLogs(),m=new Map();let any=false,none='';
    Object.keys(L).filter(k=>k.startsWith(ym)).forEach(k=>rids.forEach(rid=>{if(!(L[k]||[]).some(l=>l&&l.routineId===rid))return;
      const W=lgFreeSess.works(rid);none=none||(W?W.none:'');
      lgFreeSess.get(k,rid).forEach(s=>{const t=lgFreeSess.titleOf(s.work,s.wt);if(t)any=true;const key=t||'';m.set(key,(m.get(key)||0)+(Number(s.min)||0));});}));
    if(!any)return null;
    return [...m.entries()].filter(([,v])=>v>0).sort((a,b)=>(a[0]===''?1:0)-(b[0]===''?1:0)||b[1]-a[1]).map(([t,v])=>({t:t||none||'작품 없이',v}));
  }
  const r0=window.hbRender;
  if(typeof r0==='function')window.hbRender=function(){
    const r=r0.apply(this,arguments);
    try{const h=curHobby(),sum=document.querySelector('.hbSum');if(h&&sum&&!sum.querySelector('.hbByWk')){const rows=byWork(h);
      if(rows&&rows.length){const d=document.createElement('div');d.className='hbByWk';
        d.innerHTML=`<div class="hbByWkT">${h.books?'책별':'작품별'}</div>`+rows.slice(0,8).map(x=>`<div class="hbRow"><span>${E(x.t)}</span><b>${E(formatDurationMin(Math.round(x.v*10)/10))}</b></div>`).join('');
        const link=sum.querySelector('.hbLink');sum.insertBefore(d,link||null);}}}catch(e){console.warn(e);}
    return r;
  };
  /* 취미 설정: 퀵로그 항목은 새로 고를 수 없음 · 이미 연결된 것만 보여 주고 옮기라고 안내 */
  const e0=window.hbEdit;
  if(typeof e0==='function')window.hbEdit=function(){
    const r=e0.apply(this,arguments);
    try{const card=document.querySelector('#hbSheet .hbCard');if(!card)return r;
      const hd=[...card.querySelectorAll('.hbGrp')].find(x=>x.textContent.trim()==='QUICK LOG');if(!hd)return r;
      let n=hd.nextElementSibling,kept=0;const rm=[];
      while(n&&n.classList.contains('hbCk')&&n.querySelector('input[onchange*="hbSet(\'ql\'"]')){const c=n.querySelector('input');if(c.checked)kept++;else rm.push(n);n=n.nextElementSibling;}
      rm.forEach(x=>x.remove());
      if(!kept){hd.remove();return r;}
      const g=document.createElement('div');g.className='hbQlNote';g.textContent='퀵로그 항목은 앞으로 취미에 모이지 않아요. 계속 모으려면 프리타임에 같은 항목을 만들어 연결해 주세요. (체크를 풀면 다시 고를 수 없어요)';
      let last=hd;while(last.nextElementSibling&&last.nextElementSibling.classList.contains('hbCk')&&last.nextElementSibling.querySelector('input[onchange*="hbSet(\'ql\'"]'))last=last.nextElementSibling;
      last.insertAdjacentElement('afterend',g);
    }catch(e){console.warn(e);}
    return r;
  };
})();

/* ===== 1217 #82 프리타임 항목을 다시 만들 때: 예전 취미에 다시 연결할지 물어봄
   (지운 항목만 연결돼 있던 취미가 남아 있고, 이름이 같거나 독서 ↔ 책 목록 취미일 때) ===== */
(function(){
  const HK='hobbies_v1';
  const J=()=>{try{return JSON.parse(localStorage.getItem(HK)||'null');}catch(e){return null;}};
  function ask(r){
    const v=J();if(!v||!Array.isArray(v.list))return;const ids=new Set(loadLifeRoutines().map(x=>x.id));
    const nm=String(r.name||'').trim(),read=r.id==='free_read'||nm==='독서';
    const h=v.list.find(x=>{const ft=x.ft||[];if(!ft.length||ft.some(id=>ids.has(id)))return false;return String(x.name||'').trim()===nm||(read&&x.books);});
    if(!h)return;
    const L=loadLifeLogs(),old=new Set(h.ft);let days=0,min=0;Object.keys(L).forEach(k=>{let hit=false;(L[k]||[]).forEach(l=>{if(l&&old.has(l.routineId)){hit=true;min+=Number(l.duration)||0;}});if(hit)days++;});
    let bk='';if(h.books){try{const B=loadBooks();if(B.length)bk=` · 책 ${B.length}권`;}catch(e){}}
    setTimeout(()=>{
      showRoutineActionSheet(`'${h.name}' 취미에 다시 연결할까요?`,[
        {label:'연결하기',kind:'primary',run:()=>{const v2=J();const x=v2&&v2.list.find(y=>y.id===h.id);if(!x)return;x.ft=[...new Set([...(x.ft||[]),r.id])]; /* 지난 기록(예전 항목 id)도 계속 모이게 */v2.list=v2.list.filter(y=>y.id===x.id||!((y.ft||[]).length===1&&y.ft[0]===r.id&&y.id==='hb_'+r.id));localStorage.setItem(HK,JSON.stringify(v2));try{appToast(`'${h.name}' 취미에 연결했어요`);}catch(e){}try{window.hbRender&&document.getElementById('viewBooks')&&!document.getElementById('viewBooks').classList.contains('hide')&&hbRender();}catch(e){}}},
        {label:'연결하지 않기 (새 취미로)',run:()=>{}}],
        {summary:`예전에 지운 '${h.name}' 항목의 ${days?`기록이 남아 있어요 — ${days}일${min>0?' · '+formatDurationMin(Math.round(min)):''}${bk}`:`취미${bk?' · '+bk.slice(3):''}가 남아 있어요`}. 연결하면 HOBBY에서 지난 기록과 이어서 모이고${h.books?', 기록할 때 책을 고를 수 있어요':''}. 연결하지 않아도 지난 기록은 지워지지 않아요.`});
    },250);
  }
  /* 새 프리타임 항목이 하나 생겼을 때만 (만들기 마법사 · 편집 화면 어디서 만들어도) */
  try{lgWrapAny('saveLifeRoutines',sv=>function(list){
    /* 불러온 목록을 그대로 고쳐서 넘기는 경우가 있어서, 저장된 글에서 직접 읽음 */
    let before=null;try{before=new Set((JSON.parse(localStorage.getItem(LIFE_ROUTINES_KEY)||'[]')||[]).map(x=>x&&x.id));}catch(e){}
    const r=sv.apply(this,arguments);
    try{if(before&&Array.isArray(list)){const nw=list.filter(x=>x&&!before.has(x.id)&&x.block==='free');if(nw.length===1)ask(nw[0]);}}catch(e){console.warn(e);}
    return r;});}catch(e){console.warn(e);}
  window.lgRelinkAsk=ask;
})();

/* ===== 1217 예전 독서 기록 맞추기 (한 번만)
   책별 시간을 직접 적을 수 없던 때의 기록 중 책별 합이 그날 합계보다 긴 날은 그날 합계를 맞는 값으로 보고
   책별 시간을 합계에 맞춰 줄임 (책 1권이면 합계 그대로, 여러 권이면 비율대로). 합계 · 다른 날은 그대로 ===== */
(function lgReadFixV1(){
  const FLAG='lgReadFixV1';
  try{if(localStorage.getItem(FLAG))return;
    const RL=JSON.parse(localStorage.getItem('readingLogs_v1')||'{}')||{},L=loadLifeLogs(),FS=JSON.parse(localStorage.getItem('freeSessions_v1')||'{}')||{};
    const rid=(loadLifeRoutines().find(r=>r.id==='free_read'||String(r.name||'').trim()==='독서')||{}).id||'free_read';
    let n=0;
    Object.keys(RL).forEach(k=>{const a=Array.isArray(RL[k])?RL[k]:[];if(!a.length)return;if(FS[k]&&FS[k][rid])return;
      const log=(L[k]||[]).find(x=>x&&x.routineId===rid);const d=Number(log&&log.duration)||0;if(!(d>0))return;
      const s=a.reduce((t,e)=>t+(Number(e.minutes)||0),0);if(!(s-d>0.05))return;
      if(a.length===1)a[0].minutes=Math.round(d*10)/10;
      else{let left=d;a.forEach((e,i)=>{const m=i===a.length-1?left:Math.round((Number(e.minutes)||0)*d/s*10)/10;e.minutes=Math.max(0,Math.round(m*10)/10);left-=e.minutes;});}
      n++;});
    if(n)localStorage.setItem('readingLogs_v1',JSON.stringify(RL));
    localStorage.setItem(FLAG,String(n));
  }catch(e){console.warn('lgReadFixV1',e);}
})();
