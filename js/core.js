/* ===== 공통 바탕 (2026-12-02) — 맨 먼저 불러옴
   겹겹이 감싸던 함수를 '기본 + 번호 붙은 단계'로 정리할 때 쓰는 도우미.
   lgStep('함수이름', 번호, function(결과, …인자){…})  : 기본이 끝난 뒤 번호 순서로 실행할 단계 등록
   lgRun('함수이름', this, arguments, 결과)              : 기본 함수 끝에서 단계들을 실행 (영역 파일의 기본 함수가 부름)
   번호 = 예전 덧붙인 순서. 새 단계는 맨 뒤 번호(예: 100)로 영역 파일에 추가. 단계 하나가 오류 나도 나머지는 실행. ===== */
const LG_STEPS={};
function lgStep(fn,n,step){const L=(LG_STEPS[fn]=LG_STEPS[fn]||[]);L.push({n,step});L.sort((a,b)=>a.n-b.n);}
function lgRun(fn,self,args,r){const L=LG_STEPS[fn];if(!L)return;for(const s of L.slice()){try{s.step.apply(self,[r,...args]);}catch(e){/* 불러오는 도중(뒤 파일이 아직 없을 때) 그린 화면은 예전에도 이 단계가 없었음 → 조용히 넘어감 */if(!(document.readyState==='loading'&&e instanceof ReferenceError))console.warn('단계 오류',fn,s.n,e);}}}
/* 감싸기 정리: lgBase('함수이름', 기본함수) · lgWrap('함수이름', 번호, function(앞함수){ return 새함수; })
   번호 순서대로 다시 감싸서 window[함수이름] 에 둠 (등록될 때마다 다시 만듦). 예전 '앞 것을 붙잡아 감싸기'와 같은 동작. */
const LG_WRAPS={};
function lgCompose(fn){const e=LG_WRAPS[fn];if(!e||!e.base)return;let f=e.base;for(const w of e.list){if(w.off)continue;try{f=w.factory(f)||f;}catch(err){console.warn('감싸기 오류',fn,w.n,err);}}e.cur=f;window[fn]=f;}
function lgBase(fn,f){(LG_WRAPS[fn]=LG_WRAPS[fn]||{base:null,list:[]}).base=f;lgCompose(fn);}
function lgWrap(fn,n,factory,off){const e=(LG_WRAPS[fn]=LG_WRAPS[fn]||{base:null,list:[]});e.list.push({n,factory,off:!!off});e.list.sort((a,b)=>a.n-b.n);lgCompose(fn);}
/* 이름(문자열)으로 감싸는 곳용: 정리된 함수면 '지금까지 켜진 감싸기' 바로 다음 자리에 끼움(= 예전 순서), 아니면 예전처럼 바로 감쌈 */
function lgWrapAny(fn,factory){const e=LG_WRAPS[fn];if(e&&e.base){const on=e.list.filter(w=>!w.off).map(w=>w.n);return lgWrap(fn,(on.length?Math.max(...on):0)+0.001,factory);}const o=window[fn];if(typeof o!=='function')return;window[fn]=factory(o);}
/* 영역 파일로 옮긴 감싸기는 꺼진 채 등록(lgWrap(…,true))되고, 예전 그 자리의 lgOn 이 실행될 때 켜짐
   → 불러오는 도중 먼저 불린 화면도 예전과 똑같이 그때까지의 감싸기만 씀 */
function lgOn(fn,n){const e=LG_WRAPS[fn];if(!e)return;const w=e.list.find(x=>x.n===n);if(w&&w.off){w.off=false;lgCompose(fn);}}
