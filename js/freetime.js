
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
          const ic=document.querySelector(`.freeChip[onclick*="'${id}'"] .appIco`);
          return `<button type="button" class="ftPk" onclick="handleRoutineRowTap(null,'${id}')">${ic?`<span class="pkIco">${ic.outerHTML}</span>`:''}<span class="pkNm">${E(rt.name)}</span>${v?`<small class="pkTm">${E(v)}</small>`:''}</button>`;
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
    others.forEach(b=>{const del=b.classList.contains('rasDanger')||/삭제/.test(b.textContent);b.className='rasTxt'+(del?' rasRed':'');r3.appendChild(b);});
    if(r3.children.length)box.appendChild(r3);
    const c=document.createElement('button');c.type='button';c.className='rasTxt rasClose';c.textContent='닫기';c.onclick=()=>closeRoutineActionSheet();
    const r4=document.createElement('div');r4.className='rasL4';r4.appendChild(c);box.appendChild(r4);
    box.classList.add('rasU','rasOne','rasV2');card.classList.add('rasUCard');
  }
  const fm=ftItemMenu;
  ftItemMenu=function(id){const r=fm.apply(this,arguments);try{menuTidy();}catch(e){console.warn(e);}return r;};
})();
