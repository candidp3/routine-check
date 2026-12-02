/* ===== RECORD(기록) 화면 영역 — 기본 (2026-12-02 모음) · a.js 보다 먼저 불러옴
   각 함수 = lgBase(기본) + lgWrap(감싸기, 번호 = 불러오는 순서*100000 + 예전 줄, 번호 순서로 감쌈).
   여기로 옮긴 감싸기는 예전 그 자리의 lgOn 이 실행될 때 켜짐(불러오는 순서 그대로). 그 자리 지역 변수를 쓰는 감싸기는 a.js · input.js 에 lgWrap 으로 남아 있음.
   새로 고칠 땐: 여기 해당 감싸기를 고치거나, 큰 번호(예: 9000000)로 lgWrap 추가. 한눈에 보기: LG_WRAPS['함수이름'].list ===== */

/* ----- renderRecordDashboard: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */
lgBase('renderRecordDashboard',function(){
  document.querySelectorAll('[data-rperiod]').forEach(x=>x.classList.toggle('on',x.dataset.rperiod===recordPeriod));
  const nav=document.getElementById('rrNav');
  if(nav)nav.style.display='flex';
  if(recordPeriod==='week')rrRenderWeek();
  else if(recordPeriod==='month')rrRenderMonth();
  else rrRenderYear();
});
/* 605995. 예전 js/a.js:5995 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',605995,function(o){return function(){const r=o.apply(this,arguments);try{tagRecordTones();}catch(e){}return r;};},true);
/* 607023. 예전 js/a.js:7023 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',607023,function(baseDash){return function(){
    const r=baseDash.apply(this,arguments);
    return r;
  };},true);
/* 607130. 예전 js/a.js:7130 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',607130,function(base){return function(){
    const r=base.apply(this,arguments);
    try{
      const out=document.getElementById('rrOut');
      if(out){
        const h=rrTimeCardHTML();
        if(h){const free=out.querySelector('.rr-free-card');
          if(free)free.insertAdjacentHTML('beforebegin',h);else out.insertAdjacentHTML('beforeend',h);}
      }
    }catch(e){}
    return r;
  };},true);
/* 607403. 예전 js/a.js:7403 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',607403,function(o){return function(){const r=o.apply(this,arguments);try{tagRecordTones();}catch(e){}return r;};},true);
/* 609522. 예전 js/a.js:9522 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',609522,function(rd){return function(){const r=rd.apply(this,arguments);try{ftTintRecord(document.getElementById('viewAll_v2')||document);}catch(e){}return r;};},true);
/* 611451. 예전 js/a.js:11451 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',611451,function(r){return function(){const x=r.apply(this,arguments);try{rrBodyPaint();}catch(e){}return x;};},true);
/* 612364. 예전 js/a.js:12364 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',612364,function(rd){return function(){const r=rd.apply(this,arguments);try{document.querySelectorAll('.rr-metric-chips').forEach(w=>{const on=w.querySelector('.on');if(on)w.scrollLeft=Math.max(0,on.offsetLeft-w.clientWidth/2+on.offsetWidth/2);});}catch(e){}return r;};},true);
/* 612790. 예전 js/a.js:12790 (그 자리의 lgOn 에서 켜짐) */
lgWrap('renderRecordDashboard',612790,function(rd){return function(){const r=rd.apply(this,arguments);try{document.querySelectorAll('#viewAll_v2 .rr-free-card').forEach(c=>{if(c.querySelector('.hbGo'))return;const b=document.createElement('button');b.type='button';b.className='hbGo';b.textContent='취미별로 보기 ›';b.onclick=()=>lifeNavigate('hobby');c.appendChild(b);});}catch(e){}return r;};},true);
