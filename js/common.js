
/* ===== 공통 용어 · 창 제목 (2026-12-03 1203 용어)
   규칙: 항목(이름 · 틀 · 목표 · 설정)을 바꾸면 '편집', 기록(그날 적은 값)을 바꾸면 '수정', 지우면 '항목 삭제' / '기록 삭제'.
   항목 편집 창 제목 = '<항목 이름> 편집'. 문장 속 FREE TIME 은 '프리타임' (화면 머리글 FREE TIME 은 그대로) ===== */
(function(){
  /* 항목 편집 창 제목: 열 때 이름 칸 값으로 '<이름> 편집' */
  const EDS=[
    ['openRoutineModal','routineModalTitle','rName',a=>!!a[0]],
    ['openDailyCareItemEditor','dailyCareItemEditorTitle','dailyCareEditName',a=>!!a[0]],
    ['openOneOffRecordEditor','oneOffEditorTitle','oneOffEditName',a=>!!a[0]&&a[0]!=='__snack'],
    ['openProject','pjTitle','pjName',a=>!!a[0]],
    ['openBookModal','bookModalTitle','bookTitle',a=>!!a[0]]
  ];
  function title(tid,nid){const t=document.getElementById(tid),n=document.getElementById(nid);const v=String(n&&n.value||'').trim();if(t&&v)t.textContent=v+' 편집';}
  EDS.forEach(([fn,tid,nid,isEdit])=>{
    const set=a=>{if(!isEdit(a))return;title(tid,nid);setTimeout(()=>title(tid,nid),0);setTimeout(()=>title(tid,nid),120);};
    if(typeof LG_WRAPS!=='undefined'&&LG_WRAPS[fn]&&LG_WRAPS[fn].base){lgWrap(fn,9000400,o=>function(){const r=o.apply(this,arguments);try{set(arguments);}catch(e){}return r;});return;}
    const o=window[fn];if(typeof o!=='function')return;
    window[fn]=function(){const r=o.apply(this,arguments);try{if(r&&typeof r.then==='function')r.then(()=>set(arguments));else set(arguments);}catch(e){}return r;};
  });
})();

/* ===== 1203-14 타이머: 앱에서 끄거나 취소하면 알림바 · 위젯도 바로 (기다리지 않음) ===== */
(function(){
  const now=()=>{try{window.lgTimerNotiSync&&lgTimerNotiSync(true);}catch(e){}try{const w=window.LogonlyWidget;if(w&&w.update&&!(typeof tdIsPast==='function'&&tdIsPast()))w.update(JSON.stringify(lgWidgetData()));}catch(e){}};
  try{const sa=saveActivityTimer;saveActivityTimer=function(t){const r=sa.apply(this,arguments);if(!t)setTimeout(now,0);return r;};}catch(e){}
  try{const st=stopActivityTimer;stopActivityTimer=function(){const r=st.apply(this,arguments);setTimeout(now,0);return r;};}catch(e){}
})();
