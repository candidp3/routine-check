  
/* =========================
   날짜/상태 기본
========================= */
/* ===== 로컬 날짜 키(UTC 오차 방지) ===== */
/* 하루가 바뀌는 시간: '지금'을 물을 때만 설정한 시간만큼 앞날로 계산 (예: 2시 → 새벽 1시 59분까지는 전날) */
const DAY_START_KEY='dayStartHour_v1';
function dayStartHour(){try{const h=Number(localStorage.getItem(DAY_START_KEY));return h>=0&&h<=6?h:0;}catch(e){return 0;}}
function getLocalDateKey(d=new Date()){
  const h=dayStartHour();
  if(h&&Math.abs(d.getTime()-Date.now())<5000)d=new Date(d.getTime()-h*3600000);
  // sv-SE는 YYYY-MM-DD 포맷을 안정적으로 반환
  return d.toLocaleDateString('sv-SE');
}
let todayKey = getLocalDateKey(new Date()); /* 자정이 지나면 lgRefreshToday()가 바꿈 */
document.getElementById("today").innerText = todayKey;
let activeDateKey = todayKey;

let lastBackupDate = getLocalDateKey(new Date());

setInterval(()=>{
  const nowKey = getLocalDateKey(new Date());
  if(nowKey !== lastBackupDate){
    lastBackupDate = nowKey;
    makeAutoBackup();
  }
}, 60 * 1000); // 1분 체크

// ✅ YYYY-MM-DD를 로컬 날짜로 안전하게 파싱(요일 밀림 방지)
function parseDateKeyLocal(dateStr){
  return new Date(`${dateStr}T00:00:00`);
}
  
/* =========================
   설정값
========================= */
const FAST_HOURS = 14;

/* ===== 단식 세션(날짜를 넘어 이어지게) =====
   - 진행 중 단식은 날짜(state)와 분리해서 저장
   - 종료 시 "오늘(todayKey)" 기록으로 저장
========================================== */
const FAST_SESSION_KEY = "__fastingSession_v1";
const SLEEP_SESSION_KEY = "sleep_session";

function loadFastSession(){
  try{
    return JSON.parse(localStorage.getItem(FAST_SESSION_KEY) || "null");
  }catch(e){ return null; }
}
function loadSleepSession(){
  return JSON.parse(localStorage.getItem(SLEEP_SESSION_KEY) || "null");
}
function saveSleepSession(v){
  localStorage.setItem(SLEEP_SESSION_KEY, JSON.stringify(v));
}
function clearSleepSession(){
  localStorage.removeItem(SLEEP_SESSION_KEY);
}

const WATER_UNIT = 120;
const WATER_TARGET = 2000;

// ✅ 단백질: 모드별 최소치 + 소프트 상한(권장)
const PROTEIN_TARGETS = { base: 58, hard: 75, travel: 45 };
function getProteinTarget(mode){ return PROTEIN_TARGETS[mode] ?? 58; }

/* =========================
   체크리스트 (시간+내용 통일)
========================= */



/* =========================
   state 로드/보정
========================= */
let state = JSON.parse(localStorage.getItem(activeDateKey))
  || {mode:"base",checks:{},waterMl:0,proteinG:0,weight1:null,weight2:null,waist1:null,waist2:null,fastingStartAt:null,fastingEndAt:null,fastingMinutes:null};

function normalizeState(){
  if(!state || typeof state!=="object") state = {mode:"base",checks:{},waterMl:0,proteinG:0,
      weight1:null,weight2:null,waist1:null,waist2:null,
      fastingStartAt:null,fastingEndAt:null,fastingMinutes:null};
  if(!state.checks || typeof state.checks!=="object") state.checks = {};
  if(typeof state.waterMl !== "number") state.waterMl = 0;
  if(typeof state.proteinG !== "number") state.proteinG = 0;
  if(!("weight1" in state)) state.weight1 = null;
  if(!("weight2" in state)) state.weight2 = null;
  if(!("waist1"  in state)) state.waist1  = null;
  if(!("waist2"  in state)) state.waist2  = null;

  // ✅ 구버전 호환: fastingStart → fastingStartAt
  if(state.fastingStart && !state.fastingStartAt){
    state.fastingStartAt = state.fastingStart;
  }
  // 필드 보정
  if(!("fastingStartAt" in state)) state.fastingStartAt = null;
  if(!("fastingEndAt" in state)) state.fastingEndAt = null;
  if(!("fastingMinutes" in state)) state.fastingMinutes = null;

  if(!state.mode) state.mode = "base";
}
normalizeState();

function save(){
  localStorage.setItem(activeDateKey, JSON.stringify(state));
}

/* =========================
   모드/렌더
========================= */
function render(){
  renderLifeGuide();
  const dp = document.getElementById("datePicker");
  if(dp){ dp.max = todayKey; dp.value = activeDateKey; }
  update();
}


/* =========================
   단식 트래킹 (시작→종료, 날짜 넘어 유지)
========================= */
function fmtHM(d){
  const hh = String(d.getHours()).padStart(2,"0");
  const mm = String(d.getMinutes()).padStart(2,"0");
  return `${hh}:${mm}`;
}
function fmtDuration(mins){
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m/60);
  const mm = m % 60;
  return `${h}시간 ${mm}분`;
}

function getStateForKey(k){
  const s = JSON.parse(localStorage.getItem(k) || "null")
    || {mode:"base",checks:{},waterMl:0,proteinG:0,weight1:null,weight2:null,waist1:null,waist2:null,fastingStartAt:null,fastingEndAt:null,fastingMinutes:null};
  // 구버전 호환
  if(s.fastingStart && !s.fastingStartAt) s.fastingStartAt = s.fastingStart;
  if(!("fastingStartAt" in s)) s.fastingStartAt = null;
  if(!("fastingEndAt" in s)) s.fastingEndAt = null;
  if(!("fastingMinutes" in s)) s.fastingMinutes = null;
  if(!s.checks || typeof s.checks!=="object") s.checks = {};
  if(typeof s.waterMl !== "number") s.waterMl = 0;
  if(typeof s.proteinG !== "number") s.proteinG = 0;
  if(!("weight1" in s)) s.weight1 = null;
  if(!("weight2" in s)) s.weight2 = null;
  if(!("waist1"  in s)) s.waist1  = null;
  if(!("waist2"  in s)) s.waist2  = null;
  if(!s.mode) s.mode = "base";
  return s;
}
function saveStateForKey(k, s){
  localStorage.setItem(k, JSON.stringify(s));
}

function renderFasting(){
  const delBtn = document.getElementById("deleteFastingBtn");
  const el = document.getElementById("fastText");
  if(!el) return;

  const sess = loadFastSession();

  // 1) 진행 중 세션이 있으면: 날짜 넘어도 계속 표시
  if(sess && sess.startAt){
    const start = new Date(sess.startAt);
    const end = new Date(start.getTime() + FAST_HOURS*60*60*1000);
    const now = new Date();
  
    const startHM = fmtHM(start);
    const endHM   = fmtHM(end);
  
    if(now >= end){
      el.innerHTML = `⟪apple⟫ ${FAST_HOURS}시간 단식 (${startHM}-<span class="good">${endHM}</span> / 00:00)`;
    }else{
      const mm = Math.floor((end - now)/60000);
      const rh = Math.floor(mm/60);
      const rm = mm % 60;
  
      el.innerHTML = `⟪apple⟫ ${FAST_HOURS}시간 단식 (${startHM}-<span class="need">${endHM}</span> / 남은 ${String(rh).padStart(2,"0")}:${String(rm).padStart(2,"0")})`;
    }
    return;
  }

  // 2) 진행 중이 아니면: 오늘(선택된 날짜)의 완료 기록 표시
  if(state.fastingEndAt && typeof state.fastingMinutes === "number"){
    const endAt = new Date(state.fastingEndAt);
    el.innerHTML = `단식 종료 <span class="good">${fmtHM(endAt)}</span> · ⟪clock⟫ 실제 단식 ${fmtDuration(state.fastingMinutes)}`;

    if(delBtn) delBtn.style.display = "inline-block";
    return;
  }

  // 3) 그 외: 시작 안 함
  el.innerHTML = `⟪apple⟫ ${FAST_HOURS}시간 단식`;
  if(delBtn) delBtn.style.display = "none";
}
  
  
/* =========================
   수면 트래킹
========================= */

function sleepRecordDateKeyFromStart(start){
  const d = new Date(start);
  if(d.getHours() < 6) d.setDate(d.getDate()-1);
  return getLocalDateKey(d);
}
function sleepActualStartFromRecordDate(recordDateKey,timeText){
  const [h,m]=String(timeText||'').split(':').map(Number);
  if(!Number.isFinite(h)||!Number.isFinite(m))return null;
  const d=parseDateKeyLocal(recordDateKey);
  if(h<6)d.setDate(d.getDate()+1);
  d.setHours(h,m,0,0);
  return d;
}
function sleepActualEndFromStart(start,timeText){
  const [h,m]=String(timeText||'').split(':').map(Number);
  if(!Number.isFinite(h)||!Number.isFinite(m))return null;
  const d=new Date(start);
  d.setHours(h,m,0,0);
  if(d<=start)d.setDate(d.getDate()+1);
  return d;
}
async function startSleep(){
  const sess = loadSleepSession();
  if(sess && sess.startAt){
    if(!await appConfirm("이미 수면 기록이 진행 중이에요. 새로 시작할까요?")) return;
  }
  const start=new Date();
  saveSleepSession({ startAt:start.toISOString(), recordDateKey:sleepRecordDateKeyFromStart(start) });
  update();
}

function endSleep(){
  const sess = loadSleepSession();
  if(!sess || !sess.startAt){
    appAlert("진행 중인 수면 기록이 없어요.");
    return;
  }

  const start = new Date(sess.startAt);
  const end   = new Date();
  const mins  = Math.max(0, Math.round((end - start) / 60000));
  const k = sess.recordDateKey || sleepRecordDateKeyFromStart(start);
  const s = getStateForKey(k);

  s.sleepStartAt = sess.startAt;
  s.sleepEndAt   = end.toISOString();
  s.sleepMinutes = mins;

  saveStateForKey(k, s);
  clearSleepSession();

  if(activeDateKey === k) state = s;
  update();
}

async function deleteSleepRecord(){
  if(!state.sleepEndAt){
    appAlert("삭제할 수면 기록이 없어요.");
    return;
  }

  const start = new Date(state.sleepStartAt);
  const end   = new Date(state.sleepEndAt);

  const dateStr =
    `${start.getFullYear()}.` +
    `${String(start.getMonth()+1).padStart(2,"0")}.` +
    `${String(start.getDate()).padStart(2,"0")} ` +
    `${fmtHM(start)}–${fmtHM(end)}`;

  if(!await appConfirm(`${dateStr}\n\n이 날짜의 수면 기록을 삭제할까요?`)) return;

  state.sleepStartAt = null;
  state.sleepEndAt   = null;
  state.sleepMinutes = null;

  save();
  update();
}

  
function renderSleep(){
  const el=document.getElementById("sleepText");if(!el)return;
  const btn=document.getElementById("sleepMainBtn");
  const delBtn=document.getElementById("deleteSleepBtn");
  const sess=loadSleepSession();
  if(sess&&sess.startAt){
    const start=new Date(sess.startAt);
    const mins=Math.max(0,Math.floor((Date.now()-start.getTime())/60000));
    el.textContent=`${formatDurationMin(mins)} 진행 중 · ${fmtHM(start)} 취침`;
    if(btn){btn.textContent="기상";btn.onclick=endSleep;}
    if(delBtn)delBtn.style.display="none";
    return;
  }
  if(state.sleepEndAt&&typeof state.sleepMinutes==="number"){
    el.textContent=`${formatDurationMin(state.sleepMinutes)} · 기록 완료`;
    if(btn){btn.textContent="취침";btn.onclick=startSleep;}
    if(delBtn)delBtn.style.display="none";
    return;
  }
  el.textContent="기록 없음";
  if(btn){btn.textContent="취침";btn.onclick=startSleep;}
  if(delBtn)delBtn.style.display="none";
}
function handleSleepMainAction(){
  const sess=loadSleepSession();
  if(sess&&sess.startAt)endSleep();else startSleep();
}


function openSleepManualModal(){
  const modal=document.getElementById('sleepManualModal');if(!modal)return;
  const sess=loadSleepSession();
  let recordDate=activeDateKey||todayKey;
  let startText='',endText='';

  if(sess?.startAt){
    const start=new Date(sess.startAt);
    recordDate=sess.recordDateKey||sleepRecordDateKeyFromStart(start);
    startText=fmtHM(start);
  }else if(state.sleepStartAt){
    const start=new Date(state.sleepStartAt);
    recordDate=activeDateKey||sleepRecordDateKeyFromStart(start);
    startText=fmtHM(start);
    if(state.sleepEndAt)endText=fmtHM(new Date(state.sleepEndAt));
  }else{
    const now=new Date();
    recordDate=sleepRecordDateKeyFromStart(now);
  }

  document.getElementById('sleepManualRecordDate').value=recordDate;
  document.getElementById('sleepManualStartTime').value=startText;
  document.getElementById('sleepManualEndTime').value=endText;
  renderSleepManualDateNote();
  modal.classList.remove('hide');
}
function closeSleepManualModal(){
  document.getElementById('sleepManualModal')?.classList.add('hide');
}
function renderSleepManualDateNote(){
  const k=document.getElementById('sleepManualRecordDate')?.value||'';
  const el=document.getElementById('sleepManualDateNote');if(!el)return;
  el.textContent=k?`${k}의 수면 기록으로 저장됩니다.`:'기록 날짜를 선택해 주세요.';
}
function saveManualSleepFromModal(){
  const recordDate=document.getElementById('sleepManualRecordDate')?.value||'';
  const startText=document.getElementById('sleepManualStartTime')?.value||'';
  const endText=document.getElementById('sleepManualEndTime')?.value||'';
  if(!recordDate||!startText||!endText){appAlert('기록 날짜, 취침 시각, 기상 시각을 모두 입력해 주세요.');return;}

  const start=sleepActualStartFromRecordDate(recordDate,startText);
  const end=start?sleepActualEndFromStart(start,endText):null;
  if(!start||!end){appAlert('수면 시각을 확인해 주세요.');return;}
  const mins=Math.round((end-start)/60000);
  if(mins<=0||mins>24*60){appAlert('수면 시간을 확인해 주세요.');return;}

  const s=getStateForKey(recordDate);
  s.sleepStartAt=start.toISOString();
  s.sleepEndAt=end.toISOString();
  s.sleepMinutes=mins;
  saveStateForKey(recordDate,s);
  clearSleepSession();

  if(activeDateKey===recordDate)state=s;
  closeSleepManualModal();
  update();
}

function manualSleep(){
  openSleepManualModal();
}


/* =========================
   단백질 트래킹
========================= */
  

const DAILY_CARE_DEFS_KEY='dailyCareDefinitions_v1';

const DAILY_CARE_SCHEMA_VERSION=3;
function normalizeDailyCareDefinition(def){
  const d={...(def||{})};
  const legacyId=String(d.id||'');
  if(!d.type){
    if(legacyId==='sleep'||d.kind==='sleep')d.type='duration';
    else d.type='cumulative';
  }
  if(d.type==='number')d.type='numeric';
  if(d.type==='time')d.type='duration';
  if(!['cumulative','numeric','duration'].includes(d.type))d.type='cumulative';
  if(!d.unit){
    if(legacyId==='protein')d.unit='g';
    else if(legacyId==='water')d.unit='ml';
    else if(legacyId==='sleep')d.unit='시간';
  }
  if(d.type==='cumulative'){
    const raw=Array.isArray(d.quickValues)?d.quickValues:Array.isArray(d.quick)?d.quick:[];
    d.quickValues=raw.map(Number).filter(Number.isFinite);
  }
  if(d.type==='duration'){
    const legacyUnset=d.durationTrackStart===undefined&&d.durationTrackEnd===undefined&&d.durationTrackMinutes===undefined;
    d.durationTrackStart=legacyUnset?true:d.durationTrackStart!==false;
    d.durationTrackEnd=legacyUnset?true:d.durationTrackEnd!==false;
    d.durationTrackMinutes=legacyUnset?true:d.durationTrackMinutes!==false;
    if(!d.durationTrackStart&&!d.durationTrackEnd&&!d.durationTrackMinutes)d.durationTrackMinutes=true;
    d.durationStartLabel=String(d.durationStartLabel|| (legacyId==='sleep'?'취침':'시작')).trim()||'시작';
    d.durationEndLabel=String(d.durationEndLabel|| (legacyId==='sleep'?'기상':'종료')).trim()||'종료';
    d.durationStartGoal=String(d.durationStartGoal||'');
    d.durationEndGoal=String(d.durationEndGoal||'');
    const goal=Number(d.durationGoalMinutes);
    d.durationGoalMinutes=Number.isFinite(goal)&&goal>0?Math.round(goal):0;
    d.durationTimelineStart=String(d.durationTimelineStart||'18:00');
    d.durationTimelineEnd=String(d.durationTimelineEnd||'12:00');
  }
  d.schedule=normalizeSchedule(d);
  d.schemaVersion=3;
  return d;
}
function legacyDailyCareValue(dateKey,itemId){
  let day={};try{day=JSON.parse(localStorage.getItem(dateKey)||'{}')||{};}catch(e){day={};}
  if(itemId==='protein')return day.proteinG ?? null;
  if(itemId==='water')return day.waterMl ?? null;
  if(itemId==='sleep')return day.sleep ?? null;
  if(itemId==='weight'){
    const vals=[day.weight1,day.weight2].map(Number).filter(Number.isFinite);
    return vals.length?Math.round((vals.reduce((a,b)=>a+b,0)/vals.length)*10)/10:null;
  }
  if(itemId==='waist'){
    const vals=[day.waist1,day.waist2].map(Number).filter(Number.isFinite);
    return vals.length?Math.round((vals.reduce((a,b)=>a+b,0)/vals.length)*10)/10:null;
  }
  return null;
}
function readDailyCareMetricValue(dateKey,itemId){
  const all=getDailyCareValues();
  const row=all?.[dateKey];
  if(row&&Object.prototype.hasOwnProperty.call(row,itemId))return row[itemId];
  return legacyDailyCareValue(dateKey,itemId);
}
function writeDailyCareMetricValue(dateKey,itemId,value){
  const all=getDailyCareValues();
  if(!all[dateKey]||typeof all[dateKey]!=='object')all[dateKey]={};
  all[dateKey][itemId]=value;
  localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
  return value;
}
const DAILY_CARE_VALUES_KEY='dailyCareValues_v1';
const DAILY_CARE_DELETED_IDS_KEY='dailyCareDeletedIds_v1';
const DAILY_CARE_ARCHIVE_KEY='dailyCareDefinitionArchive_v1';

const DAILY_CARE_TODAY_ORDER_KEY='dailyCareTodayOrder_v1';
function loadDailyCareTodayOrder(){
  try{const v=JSON.parse(localStorage.getItem(DAILY_CARE_TODAY_ORDER_KEY)||'[]');return Array.isArray(v)?v.map(String):[];}catch(e){return [];}
}
function normalizedDailyCareTodayOrder(){
  const ids=loadDailyCareDefinitions().map(d=>String(d.id||'')).filter(Boolean);
  const valid=new Set(ids),saved=loadDailyCareTodayOrder().filter(id=>valid.has(id));
  ids.forEach(id=>{if(!saved.includes(id))saved.push(id);});
  return saved;
}
function applyDailyCareTodayOrder(order=normalizedDailyCareTodayOrder()){
  const rank=new Map(order.map((id,i)=>[String(id),i]));
  document.querySelectorAll('.dailyCareGrid .dailyCareItemCard[data-daily-care-id]').forEach((card,i)=>{
    const id=String(card.dataset.dailyCareId||'');
    card.style.order=String(rank.has(id)?rank.get(id):order.length+i);
  });
}
const DEFAULT_DAILY_CARE_DEFS=[
  {id:'protein',icon:'⟪dumbbell⟫',name:'단백질',unit:'g',target:80,quickValues:[-5,5],enabled:true,builtin:true},
  {id:'water',icon:'⟪drop⟫',name:'물',unit:'ml',target:2000,quickValues:[-120,120],enabled:true,builtin:true},
  {id:'sleep',icon:'⟪moon⟫',name:'수면',unit:'시간',target:7,quickValues:[],enabled:true,builtin:true,special:'sleep'}
];
function loadDailyCareDeletedIds(){
  let saved=[];try{saved=JSON.parse(localStorage.getItem(DAILY_CARE_DELETED_IDS_KEY)||'[]')}catch(e){}
  return new Set(Array.isArray(saved)?saved:[]);
}
function saveDailyCareDeletedIds(ids){localStorage.setItem(DAILY_CARE_DELETED_IDS_KEY,JSON.stringify([...ids]));}
function loadDailyCareDefinitions(){
  let saved=[];try{saved=JSON.parse(localStorage.getItem(DAILY_CARE_DEFS_KEY)||'[]')}catch(e){}
  const list=Array.isArray(saved)?saved:[];
  const deleted=loadDailyCareDeletedIds();
  const byId=new Map(list.map(x=>[x.id,x]));
  const OLD_IC={protein:'🥩',water:'💧',sleep:'💤'};
  const builtins=DEFAULT_DAILY_CARE_DEFS.filter(d=>!deleted.has(d.id)).map(d=>{const m={...d,...(byId.get(d.id)||{}),builtin:true,oneOff:false};if(m.icon===OLD_IC[d.id])m.icon=d.icon;return m;});
  const custom=list.filter(d=>!['protein','water','sleep'].includes(d.id)&&!deleted.has(d.id));
  return [...builtins,...custom];
}
function loadDailyCareDefinitionArchive(){
  let saved={};try{saved=JSON.parse(localStorage.getItem(DAILY_CARE_ARCHIVE_KEY)||'{}')}catch(e){}
  return saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
}
function archiveDailyCareDefinitions(defs){
  const archive=loadDailyCareDefinitionArchive();
  (Array.isArray(defs)?defs:[]).forEach(d=>{if(d?.id)archive[d.id]={...archive[d.id],...d,archivedAt:new Date().toISOString()};});
  localStorage.setItem(DAILY_CARE_ARCHIVE_KEY,JSON.stringify(archive));
}
function saveDailyCareDefinitions(defs){archiveDailyCareDefinitions(defs);localStorage.setItem(DAILY_CARE_DEFS_KEY,JSON.stringify(defs));}
function dailyCareDef(id){return loadDailyCareDefinitions().find(d=>d.id===id);}
function getDailyCareValues(){
  let all={};try{all=JSON.parse(localStorage.getItem(DAILY_CARE_VALUES_KEY)||'{}')}catch(e){}
  return all&&typeof all==='object'?all:{};
}
function dailyCareTarget(id,fallback){
  const d=dailyCareDef(id);return Number(d?.target)>0?Number(d.target):fallback;
}
function dailyCareQuickValues(id,fallback){
  const d=dailyCareDef(id);return Array.isArray(d?.quickValues)&&d.quickValues.length?d.quickValues:fallback;
}
function formatDailyCareNumber(v){const n=Number.isInteger(v)?v:Math.round(v*10)/10;return Number.isFinite(n)?n.toLocaleString('en-US'):String(v);}
function dailyCareNumericValue(dateKey,id){
  const v=readDailyCareMetricValue(dateKey,id);
  if(v===null||v===undefined||v==='')return null;
  const n=Number(v);return Number.isFinite(n)?n:null;
}
function latestDailyCareNumericBefore(dateKey,id){
  const all=getDailyCareValues();
  const dates=Object.keys(all).filter(k=>k<dateKey&&all[k]&&Object.prototype.hasOwnProperty.call(all[k],id)).sort().reverse();
  for(const k of dates){const n=Number(all[k][id]);if(Number.isFinite(n))return n;}
  return null;
}
function parseDailyCareClock(v){
  const m=String(v||'').match(/^(\d{1,2}):(\d{2})$/);if(!m)return null;
  const hh=Number(m[1]),mm=Number(m[2]);return hh>=0&&hh<24&&mm>=0&&mm<60?hh*60+mm:null;
}
function dailyCareDurationMinutes(start,end){
  const a=parseDailyCareClock(start),b=parseDailyCareClock(end);if(a===null||b===null)return null;
  return b>=a?b-a:(24*60-a)+b;
}
function formatDailyCareDuration(mins){
  if(!Number.isFinite(Number(mins)))return '기록 없음';
  const m=Math.max(0,Math.round(Number(mins))),h=Math.floor(m/60),r=m%60;
  return h&&r?`${h}시간 ${r}분`:h?`${h}시간`:`${r}분`;
}
function loadDailyCareDurationSessions(){
  let saved={};try{saved=JSON.parse(localStorage.getItem('dailyCareDurationSessions_v1')||'{}')}catch(e){}
  return saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
}
function saveDailyCareDurationSessions(sessions){
  localStorage.setItem('dailyCareDurationSessions_v1',JSON.stringify(sessions||{}));
}
function getDailyCareDurationSession(id){
  return loadDailyCareDurationSessions()[id]||null;
}
function clearDailyCareDurationSession(id){
  const all=loadDailyCareDurationSessions();delete all[id];saveDailyCareDurationSessions(all);
}
function removeDailyCareMetricValue(dateKey,id){
  const all=getDailyCareValues();
  if(!all[dateKey]||typeof all[dateKey]!=='object')return;
  delete all[dateKey][id];
  if(!Object.keys(all[dateKey]).length)delete all[dateKey];
  localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));
}
function durationRecordSummary(def,raw){
  const d=normalizeDailyCareDefinition(def);
  const val=raw&&typeof raw==='object'?raw:{};
  const parts=[];
  if(d.durationTrackStart&&val.start)parts.push(`${d.durationStartLabel} ${val.start}`);
  if(d.durationTrackEnd&&val.end)parts.push(`${d.durationEndLabel} ${val.end}`);
  if(d.durationTrackMinutes&&Number.isFinite(Number(val.minutes)))parts.push(formatDailyCareDuration(Number(val.minutes)));
  return parts.length?parts.join(' · '):'기록 없음';
}
function durationRecordNeedsStart(def){
  const d=normalizeDailyCareDefinition(def);
  return d.durationTrackStart||d.durationTrackMinutes;
}
function durationRecordNeedsEnd(def){
  const d=normalizeDailyCareDefinition(def);
  return d.durationTrackEnd||d.durationTrackMinutes;
}
function renderCustomDailyCare(){
  const root=document.getElementById('customDailyCareGrid');if(!root)return;
  const defs=loadDailyCareDefinitions().map(normalizeDailyCareDefinition).filter(d=>!d.builtin&&!d.oneOff&&dailyCareShouldShowOnDate(d,activeDateKey));
  root.innerHTML=defs.map(d=>{
    if(d.type==='numeric'){
      const v=dailyCareNumericValue(activeDateKey,d.id);
      const valueText=v===null?(Number(d.target)>0?`목표 ${formatDailyCareNumber(Number(d.target))}${escapeLife(d.unit||'')}`:'기록 없음'):`기록 ${formatDailyCareNumber(v)}${escapeLife(d.unit||'')}`;
      return `<div class="dailyCareItem dailyCareItemCard dailyCareNumericCard" data-daily-care-id="${escapeLife(d.id)}" role="button" tabindex="0" onclick="openCustomDailyCareNumericPopup('${d.id}')" onkeydown="if(event.key==='Enter'||event.key===' ')openCustomDailyCareNumericPopup('${d.id}')"><div class="dailyCareName">${escapeLife(d.icon||'')} ${escapeLife(d.name)}</div><div class="dailyCareMeta">${valueText}</div></div>`;
    }

    if(d.type==='duration'){
      const raw=readDailyCareMetricValue(activeDateKey,d.id);
      const val=raw&&typeof raw==='object'?raw:null;
      const sess=getDailyCareDurationSession(d.id);
      let meta=durationRecordSummary(d,val),mainLabel=d.durationStartLabel||'시작';
      if(meta==='기록 없음'&&d.durationGoalMinutes>0)meta=`목표 ${formatDailyCareDuration(d.durationGoalMinutes)}`;
      else if(val&&d.durationTrackMinutes&&Number.isFinite(Number(val.minutes)))meta=`기록 ${formatDailyCareDuration(Number(val.minutes))}`;
      if(sess?.startAt){
        const start=new Date(sess.startAt);
        const mins=Math.max(0,Math.floor((Date.now()-start.getTime())/60000));
        const progress=[];
        if(d.durationTrackStart)progress.push(`${d.durationStartLabel} ${fmtHM(start)}`);
        if(d.durationTrackMinutes)progress.push(`${formatDailyCareDuration(mins)} 진행 중`);
        meta=progress.length?progress.join(' · '):'진행 중';
        mainLabel=d.durationEndLabel||'종료';
      }
      return `<div class="dailyCareItem dailyCareItemCard" data-daily-care-id="${escapeLife(d.id)}"><div class="dailyCareName">${escapeLife(d.icon||'')} ${escapeLife(d.name)}</div><div class="dailyCareMeta">${escapeLife(meta)}</div><div class="dailyCareActions sleepInlineAction"><button onclick="handleCustomDailyCareDurationMain('${d.id}')">${escapeLife(mainLabel)}</button><button class="dailyCareMore" onclick="openCustomDailyCareDurationModal('${d.id}')">직접</button></div><button class="dailyCareReset" onclick="deleteCustomDailyCareDurationRecord('${d.id}')">기록 삭제</button></div>`;
    }

    const v=dailyCareNumericValue(activeDateKey,d.id)??0;
    const target=Number(d.target)||0,left=Math.max(0,target-v);
    const meta=target
      ?(v>=target
        ?`${formatDailyCareNumber(v)}${escapeLife(d.unit||'')} · 달성`
        :`${formatDailyCareNumber(v)} / ${formatDailyCareNumber(target)}${escapeLife(d.unit||'')}`)
      :`${formatDailyCareNumber(v)}${escapeLife(d.unit||'')}`;
    const quick=Array.isArray(d.quickValues)?d.quickValues:[];
    const count=Math.max(1,Math.min(4,quick.length));
    return `<div class="dailyCareItem dailyCareItemCard" data-daily-care-id="${escapeLife(d.id)}"><div class="dailyCareName">${escapeLife(d.icon||'')} ${escapeLife(d.name)}</div><div class="dailyCareMeta">${meta}</div><div class="dailyCareActions dailyCareQuick${count}">${quick.map(q=>`<button onclick="addCustomDailyCare('${d.id}',${Number(q)||0})">${Number(q)>0?'+':''}${formatDailyCareNumber(Number(q)||0)}</button>`).join('')}</div><button class="dailyCareReset" onclick="resetCustomDailyCare('${d.id}')">초기화</button></div>`;
  }).join('');
  applyDailyCareTodayOrder();
}
let dailyCareNumericPopupId=null;
function openCustomDailyCareNumericPopup(id){
  const d=dailyCareDef(id);if(!d)return;
  const def=normalizeDailyCareDefinition(d);
  dailyCareNumericPopupId=id;
  const value=dailyCareNumericValue(activeDateKey,id);
  const previous=latestDailyCareNumericBefore(activeDateKey,id);
  const modal=document.getElementById('dailyCareNumericModal');
  const title=document.getElementById('dailyCareNumericModalTitle');
  const input=document.getElementById('dailyCareNumericPopupInput');
  const unit=document.getElementById('dailyCareNumericPopupUnit');
  const hint=document.getElementById('dailyCareNumericPopupHint');
  if(title)title.textContent=`${[def.icon,def.name].filter(Boolean).join(' ')}`;
  if(input)input.value=value??'';
  if(unit)unit.textContent=def.unit||'';
  if(hint)hint.textContent=previous===null?'직접 수치를 입력해 주세요.':`이전 기록 ${formatDailyCareNumber(previous)}${def.unit||''}`;
  modal?.classList.remove('hide');
  setTimeout(()=>{try{input?.focus({preventScroll:true});}catch(e){input?.focus();}},180);
}
function closeCustomDailyCareNumericPopup(){
  dailyCareNumericPopupId=null;
  document.getElementById('dailyCareNumericModal')?.classList.add('hide');
}
function saveCustomDailyCareNumericPopup(){
  const id=dailyCareNumericPopupId;if(!id)return;
  const input=document.getElementById('dailyCareNumericPopupInput');
  const raw=String(input?.value??'').trim();
  if(!raw)return;
  const value=Number(raw.replace(',','.'));if(!Number.isFinite(value))return;
  writeDailyCareMetricValue(activeDateKey,id,Math.max(0,value));
  closeCustomDailyCareNumericPopup();
  renderCustomDailyCare();renderDailyCareDashboard();
}
function addCustomDailyCare(id,delta){
  const current=dailyCareNumericValue(activeDateKey,id)??0;
  writeDailyCareMetricValue(activeDateKey,id,Math.max(0,current+Number(delta||0)));renderCustomDailyCare();renderDailyCareDashboard();
}

async function startCustomDailyCareDuration(id){
  const sessions=loadDailyCareDurationSessions();
  if(sessions[id]?.startAt&&!await appConfirm('이미 시간 기록이 진행 중이에요. 새로 시작할까요?'))return;
  sessions[id]={startAt:new Date().toISOString(),recordDateKey:activeDateKey};
  saveDailyCareDurationSessions(sessions);
  renderCustomDailyCare();
}
function endCustomDailyCareDuration(id){
  const sess=getDailyCareDurationSession(id);
  if(!sess?.startAt){appAlert('진행 중인 시간 기록이 없어요.');return;}
  const start=new Date(sess.startAt),end=new Date();
  const minutes=Math.max(0,Math.round((end-start)/60000));
  const recordDateKey=sess.recordDateKey||activeDateKey;
  writeDailyCareMetricValue(recordDateKey,id,{start:fmtHM(start),end:fmtHM(end),startAt:start.toISOString(),endAt:end.toISOString(),minutes});
  clearDailyCareDurationSession(id);
  renderCustomDailyCare();renderDailyCareDashboard();
}
function handleCustomDailyCareDurationMain(id){
  if(getDailyCareDurationSession(id)?.startAt)endCustomDailyCareDuration(id);
  else startCustomDailyCareDuration(id);
}
let dailyCareDurationPopupId=null;
function openCustomDailyCareDurationModal(id){
  const rawDef=dailyCareDef(id);if(!rawDef)return;
  const d=normalizeDailyCareDefinition(rawDef);
  dailyCareDurationPopupId=id;
  const raw=readDailyCareMetricValue(activeDateKey,id);
  const val=raw&&typeof raw==='object'?raw:{};
  const sess=getDailyCareDurationSession(id);
  const start=sess?.startAt?fmtHM(new Date(sess.startAt)):(val.start||'');
  const end=val.end||'';
  const title=document.getElementById('dailyCareDurationModalTitle');
  const note=document.getElementById('dailyCareDurationDateNote');
  const startInput=document.getElementById('dailyCareDurationStartTime');
  const endInput=document.getElementById('dailyCareDurationEndTime');
  const startField=startInput?.closest('.lifeField');
  const endField=endInput?.closest('.lifeField');
  if(title)title.textContent=`${[d.icon,d.name].filter(Boolean).join(' ')} 직접 기록`;
  if(note)note.textContent=`${activeDateKey}의 기록으로 저장됩니다.`;
  if(startInput){startInput.value=start;const label=startField?.querySelector('label');if(label)label.textContent=d.durationStartLabel||'시작 시각';}
  if(endInput){endInput.value=end;const label=endField?.querySelector('label');if(label)label.textContent=d.durationEndLabel||'종료 시각';}
  if(startField)startField.hidden=!durationRecordNeedsStart(d);
  if(endField)endField.hidden=!durationRecordNeedsEnd(d);
  document.getElementById('dailyCareDurationModal')?.classList.remove('hide');
}
function closeCustomDailyCareDurationModal(){
  dailyCareDurationPopupId=null;
  document.getElementById('dailyCareDurationModal')?.classList.add('hide');
}

async function deleteCustomDailyCareDurationRecord(id){
  const hasRecord=readDailyCareMetricValue(activeDateKey,id)!=null;
  const hasSession=!!getDailyCareDurationSession(id)?.startAt;
  if(!hasRecord&&!hasSession){appAlert('삭제할 기록이 없어요.');return;}
  if(!await appConfirm('이 날짜의 시간 기록을 삭제할까요?'))return;
  removeDailyCareMetricValue(activeDateKey,id);
  clearDailyCareDurationSession(id);
  renderCustomDailyCare();renderDailyCareDashboard();
}
const ONE_OFF_DEFS_KEY='oneOffRecordDefinitions_v1';
const ONE_OFF_SCHEMA_VERSION=1;

function normalizeOneOffDefinition(raw){
  const d=raw&&typeof raw==='object'?{...raw}:{};
  const type=['numeric','static','check','mood'].includes(d.type)?d.type:'meal';
  return {
    asMeal:type==='meal'?d.asMeal!==false:true,
    id:String(d.id||''),
    icon:String(d.icon==null?'':d.icon),
    name:String(d.name||''),
    type,
    unit:type==='numeric'?String(d.unit||''):'',
    hidden:d.hidden===true,
    schemaVersion:ONE_OFF_SCHEMA_VERSION
  };
}
function loadOneOffDefinitions(){
  try{
    const raw=JSON.parse(localStorage.getItem(ONE_OFF_DEFS_KEY)||'[]');
    return Array.isArray(raw)?raw.map(normalizeOneOffDefinition).filter(d=>d.id&&d.name):[];
  }catch(e){return [];}
}
function saveOneOffDefinitions(defs){
  localStorage.setItem(ONE_OFF_DEFS_KEY,JSON.stringify((Array.isArray(defs)?defs:[]).map(normalizeOneOffDefinition)));
}
function oneOffTypeLabel(d){
  return d.type==='numeric'?'숫자':d.type==='static'?'프리다이빙':d.type==='check'?'체크':d.type==='mood'?'상태':'메모';
}
function renderOneOffSettings(){
  const root=document.getElementById('oneOffSettingsList');if(!root)return;
  const defs=loadOneOffDefinitions();
  const base=`<div class="oneOffSettingRow manageRow" role="button" tabindex="0" onclick="openOneOffRecordEditor('__snack')"><div class="oneOffSettingMain"><div class="oneOffSettingName">${escapeLife([snackBtn().icon,snackBtn().name].filter(Boolean).join(' '))}</div><div class="oneOffSettingMeta">메모 · 기본 항목</div></div><div class="oneOffSettingActions"><span class="manageChev" aria-hidden="true">›</span></div></div>`;
  const rows=defs.map(d=>{
    const unit=d.type==='numeric'&&d.unit?` · ${escapeLife(d.unit)}`:'';
    const destination=oneOffDestLabel(d);
    return `<div class="oneOffSettingRow manageRow" role="button" tabindex="0" onclick="openOneOffRecordEditor('${d.id}')">
      <div class="oneOffSettingMain">
        <div class="oneOffSettingName">${escapeLife(d.icon)} ${escapeLife(d.name)}</div>
        <div class="oneOffSettingMeta">${oneOffTypeLabel(d)}${unit}</div>
      </div>
      <div class="oneOffSettingActions">
        <span class="manageChev" aria-hidden="true">›</span>
      </div>
    </div>`;
  }).join('');
  root.innerHTML=base+rows+(defs.length?'':'<div class="oneOffEmpty">가끔 재는 값은 숫자형 항목으로 추가하면<br>값만 입력하는 기록 버튼이 생겨요.</div>');
}
function updateOneOffEditorFields(){
  const type=document.getElementById('oneOffEditType')?.value||'meal';
  const unitField=document.getElementById('oneOffUnitField');
  const hint=document.getElementById('oneOffTypeHint');
  if(unitField)unitField.hidden=type!=='numeric';
  if(hint)hint.textContent=type==='numeric'
    ?'잰 날에만 값을 입력해요.'
    :'필요할 때 내용을 적어요. 식사 기록에 함께 보여요.';
}
(function(){const o=updateOneOffEditorFields;updateOneOffEditorFields=function(){
  const r=o.apply(this,arguments);
  const t=document.getElementById('oneOffEditType')?.value,box=document.getElementById('oneOffStaticBox'),h=document.getElementById('oneOffTypeHint');
  if(box){box.hidden=t!=='static';if(t==='static')stRenderAlertBox();}
  if(t==='static'&&h)h.textContent='누르면 숨참기 훈련 타이머가 열려요. 아래 알림은 모든 훈련에 공통으로 적용돼요.';
  return r;};})();
function openOneOffRecordEditor(id=''){
  const d=id
    ?loadOneOffDefinitions().find(x=>x.id===id)
    :normalizeOneOffDefinition({id:'',icon:'',name:'',type:'meal',unit:''});
  if(!d)return;
  document.getElementById('oneOffEditId').value=d.id||'';
  document.getElementById('oneOffEditIcon').value=d.icon||'';
  document.getElementById('oneOffEditName').value=d.name||'';
  document.getElementById('oneOffEditType').value=d.type||'meal';
  document.getElementById('oneOffEditUnit').value=d.unit||'';
  const am=document.getElementById('oneOffAsMeal');if(am)am.checked=id?d.asMeal!==false:false;
  document.getElementById('oneOffEditorTitle').textContent=id?'퀵로그 항목 편집':'퀵로그 항목 추가';
  document.getElementById('oneOffDeleteBtn')?.classList.toggle('hide',!id);
  updateOneOffEditorFields();
  document.getElementById('oneOffRecordModal')?.classList.remove('hide');
}
function closeOneOffRecordEditor(){
  document.getElementById('oneOffRecordModal')?.classList.add('hide');
}
function saveOneOffRecordEditor(){
  const id=document.getElementById('oneOffEditId')?.value||'';
  const name=document.getElementById('oneOffEditName')?.value.trim()||'';
  if(!name)return appAlert('항목명을 입력해 주세요.');
  const tv=document.getElementById('oneOffEditType')?.value;const type=['numeric','static','check','mood'].includes(tv)?tv:'meal';
  const asMeal=document.getElementById('oneOffAsMeal')?.checked!==false;
  const icon=document.getElementById('oneOffEditIcon')?.value.trim()||'';
  const unit=type==='numeric'?(document.getElementById('oneOffEditUnit')?.value.trim()||''):'';
  if(type==='numeric'&&!unit)return appAlert('숫자형 기록의 단위를 입력해 주세요.');

  const defs=loadOneOffDefinitions();
  const existing=id?defs.find(x=>x.id===id):null;
  if(existing){
    Object.assign(existing,{icon,name,type,unit,asMeal,schemaVersion:ONE_OFF_SCHEMA_VERSION});
  }else{
    defs.push(normalizeOneOffDefinition({id:'oneoff_'+Date.now(),icon,name,type,unit,asMeal}));
  }
  saveOneOffDefinitions(defs);
  closeOneOffRecordEditor();
  renderOneOffSettings();
}
async function deleteOneOffRecord(id){
  const defs=loadOneOffDefinitions();
  const d=defs.find(x=>x.id===id);if(!d)return;
  if(!await appConfirm(`'${d.name}' 항목을 삭제할까요?`))return;
  saveOneOffDefinitions(defs.filter(x=>x.id!==id));
  renderOneOffSettings();
}
function deleteEditingOneOffRecord(){
  const id=document.getElementById('oneOffEditId')?.value||'';
  if(!id)return;
  closeOneOffRecordEditor();
  deleteOneOffRecord(id);
}


function openDailyCareSettings(){renderDailyCareSettings();document.getElementById('dailyCareSettingsModal')?.classList.remove('hide');}
function closeDailyCareSettings(){document.getElementById('dailyCareSettingsModal')?.classList.add('hide');}
function dailyCareTypeLabel(type){
  return type==='numeric'?'숫자형':type==='duration'?'시간형':'누적형';
}
function renderDailyCareSettings(){
  const root=document.getElementById('dailyCareSettingsList');if(!root)return;
  root.innerHTML=loadDailyCareDefinitions().filter(raw=>!raw.oneOff).map(raw=>{
    const d=normalizeDailyCareDefinition(raw);
    const target=d.type!=='duration'&&Number(d.target)>0?` · 목표 ${formatDailyCareNumber(Number(d.target))}${escapeLife(d.unit||'')}`:'';
    const durationMeta=d.type==='duration'
      ?` · ${durationEnabledMetrics(d).map(x=>x.label).join(' / ')}`
      :'';
    return `<div class="dailyCareSettingRow manageRow${d.enabled===false?' isHidden':''}" role="button" tabindex="0" onclick="openDailyCareItemEditor('${d.id}')"><div class="dailyCareSettingMain"><div class="dailyCareSettingName">${escapeLife(d.icon||'')} ${escapeLife(d.name)}</div><div class="dailyCareSettingMeta">${dailyCareTypeLabel(d.type)}${target}${escapeLife(durationMeta)}${d.enabled===false?' · 숨김':''}</div></div><div class="dailyCareSettingActions"><button type="button" class="oneOffVisBtn" onclick="event.stopPropagation();dcToggleHidden('${d.id}')">${d.enabled===false?'다시 보이기':'숨기기'}</button><span class="manageChev" aria-hidden="true">›</span></div></div>`;
  }).join('');
}
function updateDailyCareEditorFields(){
  const type=document.getElementById('dailyCareEditType')?.value||'cumulative';
  const unitField=document.getElementById('dailyCareUnitField');
  const unitInput=document.getElementById('dailyCareEditUnit');
  const targetField=document.getElementById('dailyCareTargetField');
  const quickField=document.getElementById('dailyCareQuickField');
  const durationFields=document.getElementById('dailyCareDurationFields');
  const hint=document.getElementById('dailyCareTypeHint');

  if(unitField)unitField.hidden=type==='duration';
  if(targetField){targetField.hidden=type==='duration';if(targetField.firstChild)targetField.firstChild.textContent=type==='numeric'?'목표':'하루 목표';}
  if(quickField)quickField.hidden=type!=='cumulative';
  if(durationFields)durationFields.hidden=type!=='duration';

  if(unitInput)unitInput.placeholder=type==='numeric'?'예: kg, cm, %':'예: g, ml, 회';
  if(hint){
    hint.textContent=type==='numeric'
      ?'잰 값을 직접 입력해요.'
      :type==='duration'
        ?'시작·종료 시각, 경과 시간 중 기록할 것을 골라요.'
        :'하루 동안 조금씩 더해서 기록해요.';
  }
}
function updateDailyCareScheduleFields(){
  const kind=document.getElementById('dailyCareScheduleKind')?.value||'daily';
  document.getElementById('dailyCareScheduleDays')?.classList.toggle('hide',!['weekdays','intervalWeeks'].includes(kind));
  document.getElementById('dailyCareScheduleInterval')?.classList.toggle('hide',!['intervalWeeks','intervalMonths'].includes(kind));
  const label=document.getElementById('dailyCareScheduleEveryLabel');if(label)label.childNodes[0].nodeValue=kind==='intervalMonths'?'몇 개월마다':'몇 주마다';
}
function openDailyCareItemEditor(id=''){
  const d=normalizeDailyCareDefinition(id?dailyCareDef(id):{id:'',icon:'✨',name:'',unit:'',target:0,quickValues:[10,20],type:'cumulative',enabled:true,durationTrackStart:true,durationTrackEnd:true,durationTrackMinutes:true,durationStartLabel:'시작',durationEndLabel:'종료'});
  document.getElementById('dailyCareEditId').value=d.id||'';
  document.getElementById('dailyCareEditIcon').value=d.icon||'';
  document.getElementById('dailyCareEditName').value=d.name||'';
  {const cs=document.getElementById('dailyCareEditColor');if(cs)cs.value=['red','orange','yellow','green','aqua','blue','purple','pink','slate'].includes(d.color)?d.color:'auto';}
  document.getElementById('dailyCareEditType').value=d.type||'cumulative';
  document.getElementById('dailyCareEditUnit').value=d.unit||'';
  document.getElementById('dailyCareEditTarget').value=d.target??'';
  document.getElementById('dailyCareQuickValues').value=(d.quickValues||[]).map(v=>v>0?`+${v}`:v).join(', ');
  document.getElementById('dailyCareEditEnabled').value=d.enabled===false?'false':'true';

  document.getElementById('dailyCareDurationTrackStart').checked=d.durationTrackStart!==false;
  document.getElementById('dailyCareDurationTrackEnd').checked=d.durationTrackEnd!==false;
  document.getElementById('dailyCareDurationTrackMinutes').checked=d.durationTrackMinutes!==false;
  document.getElementById('dailyCareDurationStartLabel').value=d.durationStartLabel||'시작';
  document.getElementById('dailyCareDurationEndLabel').value=d.durationEndLabel||'종료';
  document.getElementById('dailyCareDurationStartGoal').value=d.durationStartGoal||'';
  document.getElementById('dailyCareDurationEndGoal').value=d.durationEndGoal||'';
  document.getElementById('dailyCareDurationGoalHours').value=d.durationGoalMinutes?Math.floor(d.durationGoalMinutes/60):'';
  document.getElementById('dailyCareDurationGoalMinutes').value=d.durationGoalMinutes?d.durationGoalMinutes%60:'';
  document.getElementById('dailyCareDurationTimelineStart').value=d.durationTimelineStart||'18:00';
  document.getElementById('dailyCareDurationTimelineEnd').value=d.durationTimelineEnd||'12:00';
  const sch=normalizeSchedule(d);document.getElementById('dailyCareScheduleKind').value=sch.kind;document.getElementById('dailyCareScheduleEvery').value=sch.every||1;document.getElementById('dailyCareScheduleAnchor').value=sch.anchorDate||activeDateKey||getLocalDateKey(new Date());
  document.querySelectorAll('input[name="dailyCareScheduleDay"]').forEach(x=>x.checked=sch.days.includes(Number(x.value)));updateDailyCareScheduleFields();

  document.getElementById('dailyCareItemEditorTitle').textContent=id?'데일리케어 항목 편집':'DAILY CARE 추가';
  const del=document.getElementById('dailyCareDeleteBtn');if(del)del.classList.toggle('hide',!id);
  updateDailyCareEditorFields();
  document.getElementById('dailyCareItemModal')?.classList.remove('hide');
}
function closeDailyCareItemEditor(){document.getElementById('dailyCareItemModal')?.classList.add('hide');}
function saveDailyCareItemEditor(){
  const oldId=document.getElementById('dailyCareEditId').value;
  const name=document.getElementById('dailyCareEditName').value.trim();if(!name)return appAlert('항목명을 입력해 주세요.');
  const type=document.getElementById('dailyCareEditType').value;
  const unit=type==='duration'?'시간':document.getElementById('dailyCareEditUnit').value.trim();
  const target=type!=='duration'?Math.max(0,Number(document.getElementById('dailyCareEditTarget').value)||0):0;
  const quickValues=type==='cumulative'
    ?document.getElementById('dailyCareQuickValues').value.split(',').map(v=>Number(v.trim().replace('+',''))).filter(Number.isFinite)
    :[];

  let durationTrackStart=document.getElementById('dailyCareDurationTrackStart')?.checked!==false;
  let durationTrackEnd=document.getElementById('dailyCareDurationTrackEnd')?.checked!==false;
  let durationTrackMinutes=document.getElementById('dailyCareDurationTrackMinutes')?.checked!==false;
  if(type==='duration'&&!durationTrackStart&&!durationTrackEnd&&!durationTrackMinutes){
    durationTrackMinutes=true;
    const el=document.getElementById('dailyCareDurationTrackMinutes');if(el)el.checked=true;
  }
  const durationStartLabel=document.getElementById('dailyCareDurationStartLabel')?.value.trim()||'시작';
  const durationEndLabel=document.getElementById('dailyCareDurationEndLabel')?.value.trim()||'종료';
  const durationStartGoal=document.getElementById('dailyCareDurationStartGoal')?.value||'';
  const durationEndGoal=document.getElementById('dailyCareDurationEndGoal')?.value||'';
  const gh=Math.max(0,Number(document.getElementById('dailyCareDurationGoalHours')?.value)||0);
  const gm=Math.min(59,Math.max(0,Number(document.getElementById('dailyCareDurationGoalMinutes')?.value)||0));
  const durationGoalMinutes=Math.round(gh*60+gm);
  const durationTimelineStart=document.getElementById('dailyCareDurationTimelineStart')?.value||'18:00';
  const durationTimelineEnd=document.getElementById('dailyCareDurationTimelineEnd')?.value||'12:00';
  const scheduleKind=document.getElementById('dailyCareScheduleKind')?.value||'daily';
  const scheduleDays=[...document.querySelectorAll('input[name="dailyCareScheduleDay"]:checked')].map(x=>Number(x.value));
  if((scheduleKind==='weekdays'||scheduleKind==='intervalWeeks')&&!scheduleDays.length)return appAlert('표시할 요일을 하나 이상 선택해 주세요.');
  const schedule={kind:scheduleKind,days:['weekdays','intervalWeeks'].includes(scheduleKind)?scheduleDays:[],every:Math.max(1,Math.floor(Number(document.getElementById('dailyCareScheduleEvery')?.value)||1)),anchorDate:['intervalWeeks','intervalMonths'].includes(scheduleKind)?(document.getElementById('dailyCareScheduleAnchor')?.value||activeDateKey||getLocalDateKey(new Date())):''};

  let defs=loadDailyCareDefinitions();let d=oldId?defs.find(x=>x.id===oldId):null;
  if(!d){d={id:'care_'+Date.now(),builtin:false};defs.push(d);}
  Object.assign(d,{
    icon:document.getElementById('dailyCareEditIcon').value.trim(),name,type,unit,target,quickValues,
    color:document.getElementById('dailyCareEditColor')?.value||'auto',
    enabled:document.getElementById('dailyCareEditEnabled').value==='true',
    durationTrackStart,durationTrackEnd,durationTrackMinutes,durationStartLabel,durationEndLabel,
    durationStartGoal,durationEndGoal,durationGoalMinutes,durationTimelineStart,durationTimelineEnd,schedule,
    schemaVersion:DAILY_CARE_SCHEMA_VERSION
  });
  saveDailyCareDefinitions(defs);closeDailyCareItemEditor();renderDailyCareSettings();update();
}
function deleteEditingDailyCareItem(){
  const id=document.getElementById('dailyCareEditId')?.value||'';
  if(!id)return;closeDailyCareItemEditor();deleteDailyCareItem(id);
}
async function deleteDailyCareItem(id){
  const d=dailyCareDef(id);if(!d)return;
  if(!await appConfirm(`'${d.name}' 항목을 삭제할까요? 기존 기록은 그대로 보관됩니다.`))return;
  archiveDailyCareDefinitions([d]);
  const deleted=loadDailyCareDeletedIds();deleted.add(id);saveDailyCareDeletedIds(deleted);
  const defs=loadDailyCareDefinitions().filter(x=>x.id!==id);
  saveDailyCareDefinitions(defs);renderDailyCareSettings();update();
}

function addProtein(delta){
  const next = Math.max(0, (state.proteinG||0) + delta);
  state.proteinG = next;
  save(); update();
}

function renderProtein(){
  const g=state.proteinG||0;
  const target=dailyCareTarget("protein",getProteinTarget(state.mode||"base"));
  const left=Math.max(0,target-g);
  const el=document.getElementById("proteinTrackText");
  if(el) el.textContent=g>=target?`${g}g · 달성`:`${g} / ${target}g`;
  const hintEl=document.getElementById("proteinHint");
  if(hintEl) hintEl.textContent="";
}

/* =========================
   물 트래킹
========================= */
function addWater(delta){
  const next = Math.max(0, (state.waterMl||0) + delta);
  state.waterMl = next;
  save(); update();
}
function resetWater(){
  state.waterMl = 0;
  save(); update();
}
function renderWater(){
  const ml=state.waterMl||0;
  const target=dailyCareTarget("water",WATER_TARGET);
  const left=Math.max(0,target-ml);
  const el=document.getElementById("waterText");
  if(el) el.textContent=ml>=target?`${ml.toLocaleString()}ml · 달성`:`${ml.toLocaleString()} / ${target.toLocaleString()}ml`;
}

function nOrNull(v){
  if(v == null) return null;
  const s = String(v).trim();
  if(!s) return null;
  // ✅ 한국 키보드 콤마 소수점 대응
  const x = Number(s.replace(",", "."));
  return Number.isFinite(x) ? x : null;
}
function avg2(a,b){
  if(a==null && b==null) return null;
  if(a!=null && b==null) return a;
  if(a==null && b!=null) return b;
  return (a+b)/2;
}
function fmt1(x){
  return (x==null) ? "-" : x.toFixed(1);
}

function renderMeasures(){
  const sec = document.getElementById("measureSection");
  if(!sec) return;

  // (선택) 🎯 집중_월,금만 보이게 하고 싶으면:
  const day = parseDateKeyLocal(activeDateKey).getDay(); // 0=일,1=월,...,5=금
  const isMeasureDay = (day === 1 || day === 5); // 월/금만
  
  sec.style.display = (state.mode === "hard" && isMeasureDay) ? "block" : "none";

  const w1 = document.getElementById("w1");
  const w2 = document.getElementById("w2");
  const wa1 = document.getElementById("wa1");
  const wa2 = document.getElementById("wa2");

  // 입력칸에 state 반영 (✅ 입력 중이면 덮어쓰지 않음)
  const ae = document.activeElement;
  
  if(w1 && ae !== w1)  w1.value  = (state.weight1 ?? "");
  if(w2 && ae !== w2)  w2.value  = (state.weight2 ?? "");
  if(wa1 && ae !== wa1) wa1.value = (state.waist1 ?? "");
  if(wa2 && ae !== wa2) wa2.value = (state.waist2 ?? "");

  // 평균 표시
  const wAvg = avg2(state.weight1, state.weight2);
  const waAvg = avg2(state.waist1, state.waist2);

  document.getElementById("wAvg").innerText = fmt1(wAvg);
  document.getElementById("waAvg").innerText = fmt1(waAvg);
}

function bindMeasureInputs(){
  // ✅ 이벤트 위임: 어떤 렌더/숨김/재진입 상황에서도 입력 이벤트를 놓치지 않음
  document.addEventListener("input", (e) => {
    const id = e.target?.id;
    if(!id) return;

    if(id === "w1" || id === "w2" || id === "wa1" || id === "wa2"){
      const w1  = document.getElementById("w1");
      const w2  = document.getElementById("w2");
      const wa1 = document.getElementById("wa1");
      const wa2 = document.getElementById("wa2");

      state.weight1 = nOrNull(w1?.value);
      state.weight2 = nOrNull(w2?.value);
      state.waist1  = nOrNull(wa1?.value);
      state.waist2  = nOrNull(wa2?.value);

      save();
      renderMeasures();
    }
  });
}

  
/* =========================
   체크리스트
========================= */


// ✅ 🎯 집중(hard) 전용: 운동

/* =========================
   날짜 불러오기(과거만)
========================= */
function loadDate(){
  const d = document.getElementById("datePicker").value;
  if(!d) return appAlert("날짜를 선택해 주세요");
  if(d > todayKey) return appAlert("미래 날짜는 수정할 수 없어요.");

  activeDateKey = d;
  state = JSON.parse(localStorage.getItem(activeDateKey))
    || {mode:"base",checks:{},waterMl:0,proteinG:0,
        weight1:null,weight2:null,waist1:null,waist2:null,
        fastingStartAt:null,fastingEndAt:null,fastingMinutes:null};
  normalizeState();

  document.getElementById("today").innerText = activeDateKey + " (수정중)";
  document.getElementById("editHint").style.display = "block";

  render();
}

function backToToday(){
  activeDateKey = todayKey;
  state = JSON.parse(localStorage.getItem(activeDateKey))
    || {mode:"base",checks:{},waterMl:0,proteinG:0,fastingStartAt:null,fastingEndAt:null,fastingMinutes:null};
  normalizeState();

  document.getElementById("today").innerText = todayKey;
  document.getElementById("editHint").style.display = "none";

  render();
}

/* =========================
   판정 계산
========================= */
  
/* =========================
   업데이트/초기화
========================= */


function update(){
  const proteinDef=dailyCareDef('protein'),waterDef=dailyCareDef('water'),sleepDef=dailyCareDef('sleep');
  const pActions=document.querySelector('.proteinInlineActions');if(pActions&&proteinDef)pActions.innerHTML=dailyCareQuickValues('protein',[-5,5]).map(v=>`<button onclick="addProtein(${Number(v)||0})">${Number(v)>0?'+':''}${formatDailyCareNumber(Number(v)||0)}</button>`).join('');
  const wActions=document.querySelector('.waterInlineActions');if(wActions&&waterDef)wActions.innerHTML=dailyCareQuickValues('water',[-120,120]).map(v=>`<button onclick="addWater(${Number(v)||0})">${Number(v)>0?'+':''}${formatDailyCareNumber(Number(v)||0)}</button>`).join('');
  document.querySelector('[data-daily-care-id="protein"]')?.classList.toggle('hide',!proteinDef||!dailyCareShouldShowOnDate(normalizeDailyCareDefinition(proteinDef),activeDateKey));
  document.querySelector('[data-daily-care-id="water"]')?.classList.toggle('hide',!waterDef||!dailyCareShouldShowOnDate(normalizeDailyCareDefinition(waterDef),activeDateKey));
  document.querySelector('[data-daily-care-id="sleep"]')?.classList.toggle('hide',!sleepDef||!dailyCareShouldShowOnDate(normalizeDailyCareDefinition(sleepDef),activeDateKey));

  renderFasting();
  renderSleep();
  renderProtein();
  renderWater();renderCustomDailyCare();
  renderMeasures();
  renderLifeGuide();
}

/* =========================
   탭/요약
========================= */
/* ===== ALL: group by month + filters ===== */

/* =========================
   백업 / 복원
========================= */

const FONT_SIZE_KEY='fontSizeSetting_v1';
const BACKUP_EXCLUDED_KEYS=new Set(['nationalLibraryApiKey_v1','data4LibraryApiKey_v1','lastFileBackup_v1','backupNudgeSince_v1','backupNudgeSnooze_v1']);
const FONT_SIZE_ROOT_PX={small:16,normal:19,large:22};


function getFontSizeSetting(){
  const v=localStorage.getItem(FONT_SIZE_KEY)||'normal';
  return Object.prototype.hasOwnProperty.call(FONT_SIZE_ROOT_PX,v)?v:'normal';
}
function applyFontSizeSetting(){
  const setting=getFontSizeSetting();
  document.documentElement.style.fontSize=`${FONT_SIZE_ROOT_PX[setting]}px`;
  ['small','normal','large'].forEach(v=>{
    document.getElementById(`fontSize${v[0].toUpperCase()+v.slice(1)}Btn`)?.classList.toggle('on',v===setting);
  });
}
function setFontSizeSetting(setting){
  if(!Object.prototype.hasOwnProperty.call(FONT_SIZE_ROOT_PX,setting))return;
  localStorage.setItem(FONT_SIZE_KEY,setting);
  applyFontSizeSetting();
}

function snapshotLocalStorage(){
  const out={};
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(k!==null&&!BACKUP_EXCLUDED_KEYS.has(k))out[k]=localStorage.getItem(k);
  }
  return out;
}

function blobToDataUrl(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result||''));
    reader.onerror=()=>reject(reader.error||new Error('cover serialize failed'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl){
  const raw=String(dataUrl||'');
  const m=raw.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
  if(!m)throw new Error('invalid data url');
  const type=m[1]||'application/octet-stream';
  const body=m[3]||'';
  if(m[2]){
    const binary=atob(body);
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return new Blob([bytes],{type});
  }
  return new Blob([decodeURIComponent(body)],{type});
}

async function exportBookCoverPayload(){
  const db=await openBookCoverDB();
  try{
    const rows=await new Promise((resolve,reject)=>{
      const tx=db.transaction(BOOK_COVER_STORE,'readonly');
      const store=tx.objectStore(BOOK_COVER_STORE);
      const req=store.openCursor();
      const items=[];
      req.onsuccess=()=>{
        const cur=req.result;
        if(!cur){resolve(items);return;}
        items.push([String(cur.key),cur.value]);
        cur.continue();
      };
      req.onerror=()=>reject(req.error||new Error('cover export failed'));
    });
    const out={};
    for(const [bookId,blob] of rows){
      if(blob instanceof Blob){
        out[bookId]={type:blob.type||'application/octet-stream',dataUrl:await blobToDataUrl(blob)};
      }
    }
    return out;
  }finally{db.close();}
}

async function clearBookCoverStore(){
  const db=await openBookCoverDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(BOOK_COVER_STORE,'readwrite');
    tx.objectStore(BOOK_COVER_STORE).clear();
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error||new Error('cover clear failed'));};
  });
}

async function restoreBookCoverPayload(payload){
  const entries=Object.entries(payload||{});
  const db=await openBookCoverDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(BOOK_COVER_STORE,'readwrite');
    const store=tx.objectStore(BOOK_COVER_STORE);
    store.clear();
    try{
      for(const [bookId,item] of entries){
        if(!item||typeof item.dataUrl!=='string')throw new Error('invalid cover payload');
        store.put(dataUrlToBlob(item.dataUrl),bookId);
      }
    }catch(e){tx.abort();db.close();reject(e);return;}
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error||new Error('cover restore failed'));};
    tx.onabort=()=>{try{db.close();}catch(_){} reject(tx.error||new Error('cover restore aborted'));};
  });
}

async function buildFullBackupPayload(){
  const bookCovers=await exportBookCoverPayload();
  return {
    format:'routine-check-backup-v2',
    createdAt:new Date().toISOString(),
    localStorage:snapshotLocalStorage(),
    bookCovers
  };
}

function validateBackupPayload(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return 'invalid';
  if(value.format==='routine-check-backup-v2'){
    if(!value.localStorage||typeof value.localStorage!=='object'||Array.isArray(value.localStorage))return 'invalid';
    if(value.bookCovers!==undefined&&(typeof value.bookCovers!=='object'||Array.isArray(value.bookCovers)||value.bookCovers===null))return 'invalid';
    const storageOk=Object.values(value.localStorage).every(v=>typeof v==='string'||v===null);
    const coversOk=Object.values(value.bookCovers||{}).every(v=>v&&typeof v==='object'&&typeof v.dataUrl==='string'&&v.dataUrl.startsWith('data:'));
    return storageOk&&coversOk?'v2':'invalid';
  }
  const vals=Object.values(value);
  return vals.every(v=>typeof v==='string'||v===null)?'legacy':'invalid';
}


async function downloadBackup(){
  const button=document.querySelector('[onclick="downloadBackup()"]');
  if(button)button.disabled=true;
  const status=document.getElementById('backupSaveStatus');
  if(status)status.textContent='백업 파일을 만드는 중이에요…';
  try{
    const payload=await buildFullBackupPayload();
    const data=JSON.stringify(payload);
    const date=getLocalDateKey(new Date());
    const filename=`routine_backup_${date}.json`;
    const blob=new Blob([data],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=filename;document.body.appendChild(a);a.click();try{localStorage.setItem('lastFileBackup_v1',date);}catch(e){}
    setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},0);
    if(status)status.innerHTML=`<span class="backupStatusStrong">${escapeLife(filename)}</span> 저장 요청 완료<br>브라우저의 다운로드 폴더를 확인해 주세요.`;
  }catch(e){
    if(status)status.textContent='백업 파일 생성에 실패했어요.';
    appAlert('백업 파일을 만들지 못했어요. 다시 시도해 주세요.');
  }finally{if(button)button.disabled=false;}
}

function applyLocalStorageSnapshot(snapshot){
  const localOnly={};
  BACKUP_EXCLUDED_KEYS.forEach(k=>{const v=localStorage.getItem(k);if(v!==null)localOnly[k]=v;});
  localStorage.clear();
  Object.entries(snapshot||{}).forEach(([k,v])=>{
    if(v!==null&&v!==undefined&&!BACKUP_EXCLUDED_KEYS.has(k))localStorage.setItem(k,String(v));
  });
  Object.entries(localOnly).forEach(([k,v])=>localStorage.setItem(k,v));
}

async function importBackup(){
  const input=document.getElementById('backupInput')?.value.trim()||'';
  if(!input)return appAlert('먼저 복원할 백업 파일을 선택해 주세요.');

  let parsed;
  try{parsed=JSON.parse(input);}catch(e){return appAlert('선택한 파일이 올바른 백업 파일이 아니에요.');}
  const kind=validateBackupPayload(parsed);
  if(kind==='invalid')return appAlert('이 백업 파일은 사용할 수 없어요.');

  if(!await appConfirm('선택한 백업 파일로 현재 앱 데이터를 교체할까요?'))return;
  if(!await appConfirm('현재 기록은 백업 파일의 내용으로 바뀝니다. 정말 복원할까요?'))return;

  const snapshot=kind==='v2'?parsed.localStorage:parsed;
  try{
    applyLocalStorageSnapshot(snapshot);
  }catch(e){
    appAlert('기록 데이터 복원에 실패했어요.');
    return;
  }

  let coverFailed=false;
  try{
    if(kind==='v2')await restoreBookCoverPayload(parsed.bookCovers||{});
    else await clearBookCoverStore();
  }catch(e){coverFailed=true;}

  appAlert(coverFailed
    ? '기록은 복원했지만 직접 업로드한 책 표지 일부를 복원하지 못했어요. 앱을 새로고침해 주세요.'
    : '복원이 완료됐어요. 앱을 새로고침해 주세요.');
}

function loadBackupFile(){
  const fileInput=document.getElementById('backupFile');
  const textarea=document.getElementById('backupInput');
  const status=document.getElementById('backupLoadStatus');
  const file=fileInput?.files?.[0];
  if(!file){
    if(status)status.textContent='선택된 파일이 없어요.';
    if(textarea)textarea.value='';
    return;
  }
  const reader=new FileReader();
  reader.onload=()=>{
    const text=String(reader.result||'');
    if(textarea)textarea.value=text;
    let label='파일을 읽었어요. 아래 복원 버튼을 눌러 적용할 수 있어요.';
    try{
      const parsed=JSON.parse(text),kind=validateBackupPayload(parsed);
      label=kind==='v2'?'새 백업 형식 · 기록 + 직접 업로드 표지 포함':kind==='legacy'?'예전 백업 형식 · 기록 데이터 복원 가능':'지원하지 않는 백업 형식';
    }catch(_){label='파일을 읽을 수 없어요.';}
    if(status)status.innerHTML=`<span class="backupStatusStrong">${escapeLife(file.name)}</span><br>${escapeLife(label)}`;
  };
  reader.onerror=()=>{
    if(textarea)textarea.value='';
    if(status)status.textContent='파일 읽기에 실패했어요.';
  };
  reader.readAsText(file,'utf-8');
}

/* =========================
   자동 백업 (스냅샷)
========================= */

const AUTO_BACKUP_PREFIX = "__auto_backup__";
const AUTO_BACKUP_LIMIT = 7;

function getAutoBackupKeys(){
  const keys=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(k&&k.startsWith(AUTO_BACKUP_PREFIX))keys.push(k);
  }
  return keys.sort();
}

/* 자동 백업 (2026-11-21 고침): 폰 안 저장 공간(약 5MB)을 넘지 않게.
   - 기록이 커지면 사본 수를 알아서 줄임(오래된 것부터 지움). 공간이 모자라면 이번 사본은 건너뜀
   - 어떤 경우에도 오류로 앱 화면이 멈추지 않게 함 */
const AUTO_BACKUP_BUDGET=3500000; /* 자동 백업 사본 + 실제 기록이 함께 쓰는 글자 수 한도(여유 남김) */
function lsUsedChars(){let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+(localStorage.getItem(k)||'').length;}}catch(e){}return n;}
function makeAutoBackup(){
  try{
    const now=new Date();
    const key=AUTO_BACKUP_PREFIX+now.toISOString().slice(0,13).replace('T','_');
    if(localStorage.getItem(key)){renderBackupStatus();return;}
    const snapshot=snapshotLocalStorage();
    Object.keys(snapshot).filter(k=>k.startsWith(AUTO_BACKUP_PREFIX)).forEach(k=>delete snapshot[k]);
    const data=JSON.stringify(snapshot);
    /* 새 사본이 들어갈 자리를 만들 때까지 오래된 사본부터 지움 */
    const keys=getAutoBackupKeys();
    while(keys.length&&lsUsedChars()+data.length>AUTO_BACKUP_BUDGET)localStorage.removeItem(keys.shift());
    if(lsUsedChars()+data.length>AUTO_BACKUP_BUDGET){renderBackupStatus();return;}
    try{localStorage.setItem(key,data);}catch(e){
      while(keys.length){localStorage.removeItem(keys.shift());try{localStorage.setItem(key,data);break;}catch(e2){}}
    }
    cleanupOldAutoBackups();
  }catch(e){console.warn('auto backup skipped',e);}
  try{renderBackupStatus();}catch(e){}
}

function autoBackupInfo(key){
  try{const d=JSON.parse(localStorage.getItem(key)||'{}')||{};let days=0,n=0;
    Object.keys(d).forEach(k=>{n++;if(/^\d{4}-\d{2}-\d{2}$/.test(k))days++;});
    return {days,keys:n};}catch(e){return {days:0,keys:0};}
}
function autoBackupBestKey(keys){let best=null,bd=0;keys.forEach(k=>{const i=autoBackupInfo(k);if(i.days>bd||(i.days===bd&&i.days>0&&best===null)){bd=i.days;best=k;}});return best;}
function cleanupOldAutoBackups(){
  const keys=getAutoBackupKeys();const best=autoBackupBestKey(keys);
  while(keys.length>AUTO_BACKUP_LIMIT){
    const i=keys.findIndex(k=>k!==best);if(i<0)break;
    localStorage.removeItem(keys.splice(i,1)[0]);
  }
}
function autoBackupLocalLabel(key){
  const m=String(key).replace(AUTO_BACKUP_PREFIX,'').match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})$/);
  if(!m)return key;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4]));
  return `${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}시`;
}
async function restoreAutoBackup(key){
  const dataStr=localStorage.getItem(key);let data;
  try{data=JSON.parse(dataStr);}catch(e){return appAlert('이 백업은 손상됐어요.');}
  if(validateBackupPayload(data)!=='legacy')return appAlert('이 자동 백업은 사용할 수 없어요.');
  const info=autoBackupInfo(key);
  if(!await appConfirm(`${autoBackupLocalLabel(key)} 백업(기록 ${info.days}일)으로 되돌릴까요? 현재 데이터는 교체돼요.`))return;
  const kept={};getAutoBackupKeys().forEach(k=>{kept[k]=localStorage.getItem(k);});
  applyLocalStorageSnapshot(data);
  Object.entries(kept).forEach(([k,v])=>{if(v!==null)localStorage.setItem(k,v);});
  appAlert('복원했어요. 앱을 새로고침해 주세요.');
}


function renderBackupStatus(){
  const root=document.getElementById('autoBackupStatus');
  if(!root)return;
  const keys=getAutoBackupKeys();
  if(!keys.length){root.textContent='아직 자동 백업이 없어요.';return;}
  const latest=keys[keys.length-1];
  const best=autoBackupBestKey(keys);
  root.innerHTML=`<span class="backupStatusStrong">자동 백업 ${keys.length}개</span>`+keys.slice().reverse().map(k=>{const i=autoBackupInfo(k);return `<div class="abRow"><span>${escapeLife(autoBackupLocalLabel(k))} · 기록 ${i.days}일${k===best&&i.days>0?' · 가장 많음':''}</span><button type="button" onclick="restoreAutoBackup('${k}')">복원</button></div>`;}).join('');
}

function recordResetKeys(){
  return [LIFE_LOGS_KEY,DAILY_NOTES_KEY,'oneOffLogs_v1','dailyPhotos_v1','periodLogs_v1',READING_LOGS_KEY,ACTIVITY_TIMER_KEY,FAST_SESSION_KEY,SLEEP_SESSION_KEY];
}

async function resetRecordData(){
  if(!await appConfirm('날짜별 건강·루틴·독서 기록과 메모를 초기화할까요? 책 목록과 루틴 설정은 유지됩니다.'))return;
  if(!await appConfirm('현재 기록을 초기화할까요? 자동 백업은 삭제되지 않습니다.'))return;
  const dateKey=/^\d{4}-\d{2}-\d{2}$/;
  const remove=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(k&&(dateKey.test(k)||recordResetKeys().includes(k)))remove.push(k);
  }
  remove.forEach(k=>localStorage.removeItem(k));
  appAlert('기록을 초기화했어요. 책 목록과 루틴 설정은 그대로예요.');
}

function preserveAutoBackupsWhileClearing(){
  const kept={};
  getAutoBackupKeys().forEach(k=>{kept[k]=localStorage.getItem(k);});
  localStorage.clear();
  Object.entries(kept).forEach(([k,v])=>{if(v!==null)localStorage.setItem(k,v);});
}
async function deleteAllAutoBackups(){
  const keys=getAutoBackupKeys();
  if(!keys.length)return appAlert('삭제할 자동 백업이 없어요.');
  if(!await appConfirm(`자동 백업 ${keys.length}개를 모두 삭제할까요? 삭제 후에는 자동 백업으로 복원할 수 없습니다.`))return;
  keys.forEach(k=>localStorage.removeItem(k));
  renderBackupStatus();
  appAlert('자동 백업을 모두 삭제했어요.');
}
async function resetAllAppData(){
  if(!await appConfirm('현재 앱의 기록·설정·책 목록을 초기화할까요? 자동 백업은 유지됩니다.'))return;
  if(!await appConfirm('현재 데이터는 삭제되지만 최근 자동 백업으로 복원할 수 있습니다. 계속할까요?'))return;
  preserveAutoBackupsWhileClearing();
  appAlert('초기화했어요. 앱을 새로고침해 주세요.');
}

/* =========================
   LIFE GUIDE v1 - Phase 1
   별도 localStorage key만 사용하여 기존 날짜별 건강 기록과 분리
========================= */
const LIFE_ROUTINES_KEY = "routineDefinitions_v1";
const LIFE_LOGS_KEY = "dailyActivityLogs_v1";
const DAILY_NOTES_KEY = "dailyNotes_v1";
const ACTIVITY_TIMER_KEY = "activityTimerSession_v1";
const LEGACY_MIGRATION_KEY = "legacyBaseRoutineMigration_v1";
const ROUTINE_LAYOUT_V2_KEY = "routineLayoutV2";
const ROUTINE_SEMANTICS_V3_KEY = "routineSemanticsV3";
const ROUTINE_SEMANTICS_V4_KEY = "routineSemanticsV4";
const ROUTINE_CLEANUP_V5_KEY = "routineCleanupV5";

const LIFE_DEFAULT_ROUTINES = [
  {id:"breakfast_brush",name:"양치",icon:"🪥",type:"check",block:"breakfast",recurrence:"daily",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:10},
  {id:"breakfast_water",name:"물 한 잔",icon:"💧",type:"check",block:"breakfast",recurrence:"daily",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:20},
  {id:"breakfast_meal",name:"아침식사",icon:"🍳",type:"free",block:"breakfast",recurrence:"daily",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:30},
  {id:"morning_stretch",name:"스트레칭",icon:"🏋️",type:"time",block:"morning",recurrence:"daily",days:[],target:10,unit:"분",maxDuration:10,enabled:true,order:10},
  {id:"lunch_meal",name:"점심식사",icon:"🍚",type:"check",block:"lunch",recurrence:"daily",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:10},
  {id:"lunch_walk",name:"식후 걷기",icon:"🚶",type:"time",block:"lunch",recurrence:"daily",days:[],target:20,unit:"분",maxDuration:20,enabled:true,order:20},
  {id:"afternoon_work",name:"업무 / 공부",icon:"💻",type:"check",block:"afternoon",recurrence:"weekday",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:10},
  {id:"evening_dinner",name:"저녁식사",icon:"🥗",type:"check",block:"evening",recurrence:"daily",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:10},
  {id:"evening_exercise",name:"운동",icon:"🏋️",type:"check",block:"evening",recurrence:"daily",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:20},
  {id:"free_read",name:"독서",icon:"📚",type:"time",block:"free",recurrence:"free",days:[],target:null,unit:"분",maxDuration:null,enabled:true,order:10},
  {id:"free_walk",name:"산책",icon:"🌳",type:"time",block:"free",recurrence:"free",days:[],target:null,unit:"분",maxDuration:null,enabled:true,order:20},
  {id:"free_exercise",name:"운동",icon:"🏋️",type:"check",block:"free",recurrence:"free",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:30},
  {id:"free_rest",name:"그냥 쉬기",icon:"☁️",type:"check",block:"free",recurrence:"free",days:[],target:null,unit:"",maxDuration:null,enabled:true,order:40}
];


function lifeClone(v){ return JSON.parse(JSON.stringify(v)); }

const BOOKS_KEY="books_v1";
const READING_LOGS_KEY="readingLogs_v1";
const BOOK_IMPORT_KEY="bookExcelImport_v1";
const BOOK_WANT_ORDER_KEY="bookWantOrder_v1";
const BOOK_EXCEL_SEED=[];
let bookLibraryFilter="읽고있어";
let recordPeriod="week";
let recordDayKey="";
let recordDailyCareItemId="all";
let pendingReadingTimer=null;

function loadBooks(){try{return JSON.parse(localStorage.getItem(BOOKS_KEY)||"[]")||[];}catch(e){return [];}}
function saveBooks(v){localStorage.setItem(BOOKS_KEY,JSON.stringify(v));}
function loadReadingLogs(){try{return JSON.parse(localStorage.getItem(READING_LOGS_KEY)||"{}")||{};}catch(e){return {};}}
function saveReadingLogs(v){localStorage.setItem(READING_LOGS_KEY,JSON.stringify(v));}
function loadBookWantOrder(){try{const v=JSON.parse(localStorage.getItem(BOOK_WANT_ORDER_KEY)||"[]");return Array.isArray(v)?v:[];}catch(e){return [];}}
function saveBookWantOrder(v){localStorage.setItem(BOOK_WANT_ORDER_KEY,JSON.stringify(Array.isArray(v)?v:[]));}
function orderWantedBooks(rows){
  const order=loadBookWantOrder();
  const rank=new Map(order.map((id,i)=>[String(id),i]));
  const known=[],fresh=[];
  rows.forEach((book,index)=>{
    const id=String(book?.id||'');
    if(rank.has(id))known.push({book,index,rank:rank.get(id)});
    else fresh.push({book,index});
  });
  known.sort((a,b)=>a.rank-b.rank||a.index-b.index);
  return [...known.map(x=>x.book),...fresh.map(x=>x.book)];
}
function persistBookWantOrderFromDOM(){
  const root=document.getElementById('bookList');if(!root||bookLibraryFilter!=='읽고싶어')return;
  saveBookWantOrder([...root.querySelectorAll('.bookCard[data-book-id]')].map(x=>x.dataset.bookId).filter(Boolean));
}
let bookWantDragState=null;
function startBookWantDrag(event){
  if(bookLibraryFilter!=='읽고싶어')return;
  const handle=event.currentTarget,card=handle?.closest('.bookCard');
  if(!card)return;
  event.preventDefault();event.stopPropagation();
  try{handle.setPointerCapture?.(event.pointerId);}catch(_){}
  card.classList.add('bookWantDragging');
  bookWantDragState={card,handle,pointerId:event.pointerId};
}
function moveBookWantDrag(event){
  const st=bookWantDragState;if(!st||event.pointerId!==st.pointerId)return;
  event.preventDefault();event.stopPropagation();
  const root=document.getElementById('bookList');if(!root)return;
  const el=document.elementFromPoint(event.clientX,event.clientY);
  const target=el?.closest?.('.bookCard[data-book-id]');
  if(!target||target===st.card||target.parentElement!==root)return;
  const rect=target.getBoundingClientRect();
  root.insertBefore(st.card,event.clientY<rect.top+rect.height/2?target:target.nextSibling);
}
function endBookWantDrag(event){
  const st=bookWantDragState;if(!st||event.pointerId!==st.pointerId)return;
  event.preventDefault();event.stopPropagation();
  st.card.classList.remove('bookWantDragging');
  try{st.handle.releasePointerCapture?.(event.pointerId);}catch(_){}
  bookWantDragState=null;
  persistBookWantOrderFromDOM();
}

function importExcelBooksOnce(){
  if(localStorage.getItem(BOOK_IMPORT_KEY)==='done')return;
  const current=loadBooks();
  const sig=new Set(current.map(b=>`${b.title}|${b.author}`));
  BOOK_EXCEL_SEED.forEach(b=>{if(!sig.has(`${b.title}|${b.author}`))current.push(b);});
  saveBooks(current);localStorage.setItem(BOOK_IMPORT_KEY,'done');
}
function setBookLibraryFilter(v){bookLibraryFilter=v;if(v==='완독')bookSortMode='finish';renderBooks();}
function normalizeCoverUrl(url){
  return String(url||'').replace(/^http:\/\//i,'https://');
}

const BOOK_COVER_DB_NAME='routineBookCoverDB_v1';
const BOOK_COVER_STORE='bookCovers';
let pendingBookCoverBlob=null;
let pendingBookCoverRemove=false;
let pendingBookCoverObjectUrl='';

function openBookCoverDB(){
  return new Promise((resolve,reject)=>{
    if(!('indexedDB' in window))return reject(new Error('IndexedDB unsupported'));
    const req=indexedDB.open(BOOK_COVER_DB_NAME,1);
    req.onupgradeneeded=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains(BOOK_COVER_STORE))db.createObjectStore(BOOK_COVER_STORE);
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error||new Error('IndexedDB open failed'));
  });
}
async function getBookCoverBlob(bookId){
  if(!bookId)return null;
  const db=await openBookCoverDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(BOOK_COVER_STORE,'readonly');
    const req=tx.objectStore(BOOK_COVER_STORE).get(bookId);
    req.onsuccess=()=>resolve(req.result||null);
    req.onerror=()=>reject(req.error||new Error('cover read failed'));
    tx.oncomplete=()=>db.close();
  });
}
async function putBookCoverBlob(bookId,blob){
  if(!bookId||!blob)return;
  const db=await openBookCoverDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(BOOK_COVER_STORE,'readwrite');
    tx.objectStore(BOOK_COVER_STORE).put(blob,bookId);
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error||new Error('cover save failed'));};
  });
}
async function deleteBookCoverBlob(bookId){
  if(!bookId)return;
  const db=await openBookCoverDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(BOOK_COVER_STORE,'readwrite');
    tx.objectStore(BOOK_COVER_STORE).delete(bookId);
    tx.oncomplete=()=>{db.close();resolve();};
    tx.onerror=()=>{db.close();reject(tx.error||new Error('cover delete failed'));};
  });
}
function resetPendingBookCover(){
  if(pendingBookCoverObjectUrl){
    URL.revokeObjectURL(pendingBookCoverObjectUrl);
    pendingBookCoverObjectUrl='';
  }
  pendingBookCoverBlob=null;
  pendingBookCoverRemove=false;
  const file=document.getElementById('bookCoverFile');
  if(file)file.value='';
  const btn=document.getElementById('bookCoverRemoveBtn');
  if(btn)btn.classList.add('hide');
}
function bookCoverImg(book,cls='bookCover'){
  const fallback=normalizeCoverUrl(book?.coverUrl);
  const frameClass=cls==='readingBookCover'?'bookCoverFrame readingBookCoverFrame':'bookCoverFrame';
  const placeholder='<span class="bookCoverPlaceholder" aria-hidden="true"></span>';
  if(book?.customCover&&book?.id){
    return `<span class="${frameClass}">${placeholder}<img class="${cls}" data-book-cover-id="${escapeLife(book.id)}" data-cover-fallback="${escapeLife(fallback)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="display:none"></span>`;
  }
  return `<span class="${frameClass}">${placeholder}${fallback?`<img class="${cls}" src="${escapeLife(fallback)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">`:''}</span>`;
}
function bookSearchCoverHtml(url){
  const u=normalizeCoverUrl(url);
  return `<span class="bookSearchCoverFrame"><span class="bookCoverPlaceholder" aria-hidden="true"></span>${u?`<img src="${escapeLife(u)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'">`:''}</span>`;
}
async function hydrateCustomBookCovers(root=document){
  const imgs=[...(root||document).querySelectorAll?.('img[data-book-cover-id]')||[]];
  await Promise.all(imgs.map(async img=>{
    const id=img.dataset.bookCoverId||'';
    try{
      const blob=await getBookCoverBlob(id);
      if(blob){
        const url=URL.createObjectURL(blob);
        img.onload=()=>URL.revokeObjectURL(url);
        img.onerror=()=>{URL.revokeObjectURL(url);img.style.display='none';};
        img.src=url;
        img.style.display='';
        return;
      }
    }catch(_){}
    const fallback=normalizeCoverUrl(img.dataset.coverFallback||'');
    if(fallback){
      img.src=fallback;
      img.style.display='';
      img.onerror=()=>{img.style.display='none';};
    }
  }));
}
function chooseBookCoverFile(){
  document.getElementById('bookCoverFile')?.click();
}
function handleBookCoverFile(event){
  const file=event?.target?.files?.[0];
  if(!file)return;
  if(!String(file.type||'').startsWith('image/')){
    appAlert('이미지 파일만 업로드할 수 있어요.');
    event.target.value='';
    return;
  }
  if(file.size>10*1024*1024){
    appAlert('표지 이미지는 10MB 이하 파일을 사용해 주세요.');
    event.target.value='';
    return;
  }
  if(pendingBookCoverObjectUrl)URL.revokeObjectURL(pendingBookCoverObjectUrl);
  pendingBookCoverBlob=file;
  pendingBookCoverRemove=false;
  pendingBookCoverObjectUrl=URL.createObjectURL(file);
  renderUploadedBookCoverPreview(pendingBookCoverObjectUrl);
}
function renderUploadedBookCoverPreview(url){
  const root=document.getElementById('bookCoverPreview');if(!root)return;
  root.innerHTML=`<img src="${escapeLife(url)}" alt=""><span>선택된 표지</span>`;
  root.classList.remove('hide');
  root.classList.add('customCoverPreview');
  document.getElementById('bookCoverRemoveBtn')?.classList.remove('hide');
}
async function loadUploadedBookCoverPreview(book){
  const root=document.getElementById('bookCoverPreview');
  if(!root)return;
  if(!book?.customCover||!book?.id){
    renderBookCoverPreview(book?.coverUrl||'');
    return;
  }
  try{
    const blob=await getBookCoverBlob(book.id);
    if(blob){
      pendingBookCoverBlob=blob;
      pendingBookCoverRemove=false;
      if(pendingBookCoverObjectUrl)URL.revokeObjectURL(pendingBookCoverObjectUrl);
      pendingBookCoverObjectUrl=URL.createObjectURL(blob);
      renderUploadedBookCoverPreview(pendingBookCoverObjectUrl);
      return;
    }
  }catch(_){}
  renderBookCoverPreview(book?.coverUrl||'');
}
function removeUploadedBookCover(){
  pendingBookCoverBlob=null;
  pendingBookCoverRemove=true;
  if(pendingBookCoverObjectUrl){
    URL.revokeObjectURL(pendingBookCoverObjectUrl);
    pendingBookCoverObjectUrl='';
  }
  const btn=document.getElementById('bookCoverRemoveBtn');
  if(btn)btn.classList.add('hide');
  renderBookCoverPreview(document.getElementById('bookCoverUrl')?.value||'');
}
function ensureBookReadingHistory(book){
  if(!Array.isArray(book.readingHistory))book.readingHistory=[];
  if(!book.readingHistory.length&&(book.startDate||book.finishDate||book.status==='읽고있어'||book.status==='완독')){
    book.readingHistory.push({
      startDate:book.startDate||'',
      finishDate:book.finishDate||'',
      status:book.status==='완독'?'완독':'읽고있어'
    });
  }
  return book.readingHistory;
}
function startBookReading(id){
  const books=loadBooks(),book=books.find(b=>b.id===id);if(!book)return;
  const history=ensureBookReadingHistory(book);
  const today=getLocalDateKey(new Date());
  const active=[...history].reverse().find(r=>r?.status==='읽고있어'&&!r?.finishDate);
  if(!active)history.push({startDate:today,finishDate:'',status:'읽고있어'});
  book.status='읽고있어';
  book.startDate=active?.startDate||today;
  book.finishDate='';
  saveBooks(books);
  renderBooks();
}
function startBookReread(id){
  startBookReading(id);
}
function bookReadingRoundCount(book){
  return ensureBookReadingHistory(book).length;
}
function renderBookReadingHistory(book){
  const history=ensureBookReadingHistory(book);
  if(!history.length)return '';
  return `<div class="bookReadingHistory">
    <div class="bookReadingHistoryTitle">읽은 기록</div>
    ${history.map((r,i)=>{
      const active=r.status==='읽고있어'&&!r.finishDate;
      const start=escapeLife(r.startDate||'날짜 미기록');
      const end=active?'읽는 중':escapeLife(r.finishDate||'완독일 미기록');
      return `<div class="bookReadingRound">
        <span class="bookReadingRoundNo">${i+1}회차</span>
        <span class="bookReadingRoundDates"><button class="bookRoundDateBtn" onclick="event.stopPropagation();editBookReadingRoundDate('${book.id}',${i},'startDate')">${start}</button> → ${active?end:`<button class="bookRoundDateBtn" onclick="event.stopPropagation();editBookReadingRoundDate('${book.id}',${i},'finishDate')">${end}</button>`}</span>
        ${active?'<span class="bookReadingRoundCurrent">현재</span>':''}
        <button type="button" class="lifeMiniBtn" onclick="event.stopPropagation();deleteBookReadingRound('${book.id}',${i})">삭제</button>
      </div>`;
    }).join('')}
  </div>`;
}
async function editBookReadingRoundDate(bookId,index,field){
  const books=loadBooks(),book=books.find(b=>b.id===bookId);if(!book)return;
  const history=ensureBookReadingHistory(book),round=history[index];if(!round)return;
  const label=field==='startDate'?'읽기 시작일':'완독일';
  const next=await appPrompt(`${index+1}회차 ${label} (YYYY-MM-DD)`,round[field]||'');
  if(next===null)return;
  const value=next.trim();
  if(value&&!/^\d{4}-\d{2}-\d{2}$/.test(value)){appAlert('YYYY-MM-DD 형식으로 입력해 주세요.');return;}
  round[field]=value;
  syncBookFromReadingHistory(book);
  saveBooks(books); renderBooks(); openBookModal(bookId);
}
function syncBookFromReadingHistory(book){
  const history=Array.isArray(book?.readingHistory)?book.readingHistory:[];
  if(!history.length){
    book.startDate='';
    book.finishDate='';
    if(book.status==='읽고있어'||book.status==='완독')book.status='읽고싶어';
    return;
  }
  const last=history[history.length-1]||{};
  book.startDate=last.startDate||'';
  book.finishDate=last.finishDate||'';
  if(last.status==='읽고있어'&&!last.finishDate)book.status='읽고있어';
  else if(last.finishDate||last.status==='완독')book.status='완독';
}
async function deleteBookReadingRound(bookId,index){
  const books=loadBooks(),book=books.find(b=>b.id===bookId);if(!book)return;
  const history=ensureBookReadingHistory(book);
  if(index<0||index>=history.length)return;
  if(!await appConfirm(`${index+1}회차 읽은 기록을 삭제할까요?`))return;
  history.splice(index,1);
  syncBookFromReadingHistory(book);
  saveBooks(books);
  renderBooks();
  openBookModal(bookId);
}
function latestBookFinishDate(book){
  const history=Array.isArray(book?.readingHistory)?book.readingHistory:[];
  const lastFinished=[...history].reverse().find(r=>r&&r.finishDate);
  return String(lastFinished?.finishDate||book?.finishDate||'');
}
function editBookFinishDate(id){
  const books=loadBooks(),book=books.find(b=>b.id===id);if(!book)return;
  openBookModal(id).then(()=>{
    const input=document.getElementById('bookFinishDate');
    if(input){input.focus();try{input.showPicker?.();}catch(_){}}
  });
}
function autoFillBookReadingDates(){
  const status=document.getElementById('bookStatus');
  const start=document.getElementById('bookStartDate');
  const finish=document.getElementById('bookFinishDate');
  const today=getLocalDateKey(new Date());
  if(status?.value==='읽고있어'&&start&&!start.value)start.value=today;
  if(status?.value==='완독'){
    if(start&&!start.value)start.value=today;
    if(finish&&!finish.value)finish.value=today;
  }
}
let bookSortMode='registered';


function renderBooks(){
  const root=document.getElementById('bookList');if(!root)return;
  document.querySelectorAll('#bookLibraryFilters .bookPeriodTab').forEach(x=>x.classList.toggle('on',x.dataset.filter===bookLibraryFilter));
  const books=loadBooks();
  const filtered=bookLibraryFilter==='전체'?books:books.filter(b=>b.status===bookLibraryFilter);
  const rows=bookLibraryFilter==='읽고싶어'?orderWantedBooks(filtered):sortBookRows(filtered);
  const sortSelect=document.getElementById('bookSortSelect');if(sortSelect)sortSelect.value=bookSortMode;
  document.getElementById('bookSortRow')?.classList.toggle('hide',bookLibraryFilter==='읽고싶어');
  root.innerHTML=rows.length?rows.map(b=>`<div class="bookCard" data-book-id="${escapeLife(b.id)}" onclick="openBookModal('${b.id}')">
    <div class="bookCardTop">
      <div class="bookCardMain">${bookCoverImg(b)}<div class="bookCardText"><div class="bookName">${escapeLife(b.title)}</div><div class="bookAuthor">${escapeLife([b.author,b.publisher].filter(Boolean).join(' · '))}</div><div class="bookTags">${b.status==='완독'?`<span class="bookTag">완독</span>`:''}${bookReadingRoundCount(b)>0?`<span class="bookRoundBadge">${bookReadingRoundCount(b)}회차</span>`:''}${b.genre?`<span class="bookTag">${escapeLife(b.genre)}</span>`:''}${b.rating?`<span class="bookTag">${escapeLife(b.rating)}</span>`:''}</div></div></div>
      <div class="bookCardActions">${b.status==='읽고있어'?`<button class="uiActionSm bookSmallBtn lifeMiniBtn uiCompactBtn" onclick="event.stopPropagation();openBookModal('${b.id}','done')">덮기</button>`:b.status==='읽고싶어'?`<button class="uiActionSm bookSmallBtn lifeMiniBtn uiCompactBtn" onclick="event.stopPropagation();openBookModal('${b.id}','reading')">펼치기</button>`:b.status==='완독'?`<button class="uiActionSm bookSmallBtn lifeMiniBtn uiCompactBtn" onclick="event.stopPropagation();startBookReread('${b.id}')">또 읽기</button>`:''}${bookLibraryFilter==='읽고싶어'&&b.status==='읽고싶어'?`<button type="button" class="bookWantDragHandle" aria-label="순서 변경" title="길게 누른 채 위아래로 드래그" onpointerdown="startBookWantDrag(event)" onpointermove="moveBookWantDrag(event)" onpointerup="endBookWantDrag(event)" onpointercancel="endBookWantDrag(event)" onclick="event.preventDefault();event.stopPropagation()">☰</button>`:''}</div>
    </div>
    ${b.startDate||b.finishDate?`<div class="bookDates">${escapeLife(b.startDate||'')}${b.finishDate?` → <button class="bookFinishDateBtn" onclick="event.stopPropagation();editBookFinishDate('${b.id}')">${escapeLife(b.finishDate)}</button>`:''}</div>`:''}
  </div>`).join(''):'<div class="bookEmpty">이 상태의 책이 아직 없어요.</div>';
  hydrateCustomBookCovers(root);
}

function recordSelectedYear(){return document.getElementById('recordStatsYear')?.value||String(new Date().getFullYear());}
function recordDaySelectedKey(){
  const today=getLocalDateKey(new Date());
  if(!/^\d{4}-\d{2}-\d{2}$/.test(recordDayKey))recordDayKey=today;
  return recordDayKey;
}
function recordPeriodBounds(period=recordPeriod){
  const now=new Date(),today=getLocalDateKey(now);
  if(period==='day'){
    const key=recordDaySelectedKey();
    return {start:key,end:key,label:key===today?'오늘':key};
  }
  if(period==='all')return {start:'0000-00-00',end:'9999-99-99',label:'누적'};
  if(period==='year'){const y=recordSelectedYear(),cy=String(now.getFullYear());return {start:`${y}-01-01`,end:y===cy?today:`${y}-12-31`,label:`${y}년`};}
  if(period==='month'){const y=now.getFullYear(),m=String(now.getMonth()+1).padStart(2,'0');return {start:`${y}-${m}-01`,end:today,label:'이번 달'};}
  const d=new Date(now);const day=d.getDay();const diff=day===0?-6:1-day;d.setDate(d.getDate()+diff);
  return {start:getLocalDateKey(d),end:today,label:'이번 주'};
}
function setRecordPeriod(v){
  if(!['week','month','year'].includes(v))v='week';
  recordPeriod=v;
  if(!rrCursor||Number.isNaN(rrCursor.getTime()))rrCursor=new Date();
  renderRecordDashboard();
}
function setRecordDailyCareItem(id){
  recordDailyCareItemId=id||'';
  renderRecordDashboard();
}
function recordLegacyMeasureDefinitions(){
  const defs=[
    {id:'weight',icon:'⚖️',name:'체중',unit:'kg',type:'numeric',builtin:true,legacyMeasure:true},
    {id:'waist',icon:'📏',name:'허리둘레',unit:'cm',type:'numeric',builtin:true,legacyMeasure:true}
  ];
  const keys=getHealthKeysInPeriod('0000-00-00','9999-99-99');
  return defs.filter(def=>keys.some(k=>dailyCareStoredPoint(def,k).recorded));
}
function recordDailyCareSelectableDefinitions(start,end){
  const byId=new Map(recordDailyCareDefinitions(start,end).map(d=>[d.id,normalizeDailyCareDefinition(d)]));
  recordLegacyMeasureDefinitions().forEach(d=>{if(!byId.has(d.id))byId.set(d.id,d);});
  return [...byId.values()];
}
function renderRecordDailyCareItemSelector(defs){
  const row=document.getElementById('recordDailyCareItemRow');
  const root=document.getElementById('recordDailyCareItemChips');
  if(!row||!root)return null;
  row.classList.remove('hide');

  const validIds=new Set(defs.map(d=>d.id));
  if(recordDailyCareItemId!=='all'&&!validIds.has(recordDailyCareItemId))recordDailyCareItemId='all';

  const allChip=`<button class="recordDailyCareItemChip ${recordDailyCareItemId==='all'?'on':''}" onclick="setRecordDailyCareItem('all')">전체 보기</button>`;
  const itemChips=defs.map(d=>`<button class="recordDailyCareItemChip ${d.id===recordDailyCareItemId?'on':''}" onclick="setRecordDailyCareItem('${d.id}')">${escapeLife(d.icon||'')} ${escapeLife(d.name)}</button>`).join('');
  root.innerHTML=allChip+itemChips;

  if(recordDailyCareItemId==='all')return null;
  return defs.find(d=>d.id===recordDailyCareItemId)||null;
}
function formatRecordDailyCareValue(def,value){
  const d=normalizeDailyCareDefinition(def);
  if(!Number.isFinite(Number(value)))return '-';
  if(d.type==='duration')return formatDurationMin(Math.round(Number(value)));
  if(d.id==='water'&&String(d.unit||'ml').toLowerCase()==='ml')return `${(Number(value)/1000).toFixed(1)}L`;
  return `${formatDailyCareNumber(Number(value))}${escapeLife(d.unit||'')}`;
}
function recordChartLabel(dateKey,period){
  const [,m,d]=String(dateKey).split('-');
  if(period==='year'||period==='all')return `${Number(m)}/${Number(d)}`;
  return `${Number(m)}/${Number(d)}`;
}
function recordChartLabelIndices(length){
  if(length<=1)return [0];
  if(length<=4)return Array.from({length},(_,i)=>i);
  return [...new Set([0,Math.round((length-1)/3),Math.round((length-1)*2/3),length-1])];
}
function recordSvgNumber(v){return Number.isFinite(Number(v))?Math.round(Number(v)*100)/100:0;}
function dailyCareChartRange(points,extraValues=[]){
  const vals=points.filter(p=>p.recorded&&Number.isFinite(p.value)).map(p=>Number(p.value))
    .concat(extraValues.filter(v=>Number.isFinite(Number(v))).map(Number));
  if(!vals.length)return {min:0,max:1};
  let min=Math.min(...vals),max=Math.max(...vals);
  if(min===max){
    const pad=Math.max(1,Math.abs(min)*.08);
    min-=pad;max+=pad;
  }else{
    const pad=(max-min)*.12;
    min-=pad;max+=pad;
  }
  if(min>0&&min<max*.18)min=0;
  return {min,max};
}
function recordChartXY(index,length,value,min,max){
  const left=22,right=304,top=12,bottom=106;
  const x=length<=1?(left+right)/2:left+(right-left)*(index/(length-1));
  const ratio=max===min?.5:(Number(value)-min)/(max-min);
  const y=bottom-(bottom-top)*Math.max(0,Math.min(1,ratio));
  return {x:recordSvgNumber(x),y:recordSvgNumber(y)};
}
const RECORD_CHART_COLORS=['#829B55','#6E9FB5','#B88779','#8B7DB5','#C29A58','#71A28D','#A97F98','#7D8EA8'];
function recordChartToneIndex(id){
  const s=String(id||'');
  let n=0;for(let i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;
  return n%RECORD_CHART_COLORS.length;
}
function recordChartToneClass(id){return `recordTone${recordChartToneIndex(id)}`;}
function dailyCareGraphPoints(def,points){
  const d=normalizeDailyCareDefinition(def);
  if(d.type==='numeric')return points.map(p=>({...p}));
  return points.map(p=>p.recorded&&Number.isFinite(p.value)?{...p}:{...p,recorded:true,value:0,visualZero:true});
}
function dailyCareOverviewValue(def,summary){
  const d=normalizeDailyCareDefinition(def);
  if(d.type==='duration'&&!d.durationTrackMinutes){
    const metric=durationDefaultMetric(d);
    const {start,end}=recordPeriodBounds();
    const s=durationMetricSummary(d,start,end,metric);
    if(!s.count)return '기록 없음';
    return `최근 ${formatClockMetricMinutes(s.latest.value)}`;
  }
  if(!summary.count)return '기록 없음';
  if(d.type==='numeric')return `최근 ${formatRecordDailyCareValue(d,summary.latest?.value)}`;
  return `평균 ${formatRecordDailyCareValue(d,summary.avg)}`;
}
function renderDailyCareMiniTrend(def,summary){
  if(!summary?.points?.length)return '<div class="recordMiniEmpty">기록 없음</div>';
  const points=dailyCareGraphPoints(def,summary.points);
  const recorded=points.filter(p=>p.recorded&&Number.isFinite(p.value));
  if(!recorded.length)return '<div class="recordMiniEmpty">기록 없음</div>';
  const target=Number(def.target)||0;
  const {min,max}=dailyCareChartRange(points,target>0?[target]:[]);
  const segments=[];let current=[];
  points.forEach((p,i)=>{
    if(!p.recorded||!Number.isFinite(p.value)){
      if(current.length){segments.push(current);current=[];}
      return;
    }
    current.push(recordChartXY(i,points.length,p.value,min,max));
  });
  if(current.length)segments.push(current);
  const paths=segments.map(seg=>`<polyline class="recordMiniLine" points="${seg.map(p=>`${p.x},${p.y}`).join(' ')}"></polyline>`).join('');
  const latest=recorded[recorded.length-1];
  const li=points.indexOf(latest),xy=recordChartXY(li,points.length,latest.value,min,max);
  return `<svg class="recordMiniSvg ${recordChartToneClass(def.id)}" viewBox="0 0 320 118" role="img" aria-label="${escapeLife(def.name)} 미니 그래프"><line class="recordMiniBase" x1="22" y1="106" x2="304" y2="106"></line>${paths}<circle class="recordMiniDot" cx="${xy.x}" cy="${xy.y}" r="3"></circle></svg>`;
}
function renderDailyCareOverviewGraphs(defs,start,end){
  if(!defs.length)return '<div class="dashEmpty">표시할 DAILY CARE 항목이 아직 없어요.</div>';
  return `<div class="recordOverviewGrid">${defs.map(def=>{
    const summary=dailyCarePeriodSummary(def,start,end);
    const d=normalizeDailyCareDefinition(def);
    return `<button type="button" class="recordOverviewItem" onclick="setRecordDailyCareItem('${d.id}')"><div class="recordOverviewHead"><span>${escapeLife(d.icon||'')} ${escapeLife(d.name)}</span><strong>${escapeLife(dailyCareOverviewValue(d,summary))}</strong></div>${renderDailyCareMiniTrend(d,summary)}</button>`;
  }).join('')}</div>`;
}
function renderDailyCareLineChart(def,points){
  const graphPoints=dailyCareGraphPoints(def,points);
  const recorded=graphPoints.filter(p=>p.recorded&&Number.isFinite(p.value));
  if(!recorded.length)return '<div class="recordChartEmpty">그래프로 표시할 기록이 아직 없어요.</div>';
  const target=Number(def.target)||0;
  const {min,max}=dailyCareChartRange(graphPoints,target>0?[target]:[]);
  const left=22,right=304;
  const segments=[];let current=[];
  graphPoints.forEach((p,i)=>{
    if(!p.recorded||!Number.isFinite(p.value)){
      if(current.length){segments.push(current);current=[];}
      return;
    }
    current.push({...recordChartXY(i,graphPoints.length,p.value,min,max),value:p.value});
  });
  if(current.length)segments.push(current);
  const paths=segments.map(seg=>`<polyline class="recordTrendLine" points="${seg.map(p=>`${p.x},${p.y}`).join(' ')}"></polyline>`).join('');
  const dots=recorded.filter(p=>!p.visualZero).map(p=>{
    const i=graphPoints.indexOf(p),xy=recordChartXY(i,graphPoints.length,p.value,min,max);
    return `<circle class="recordTrendDot" cx="${xy.x}" cy="${xy.y}" r="2.8"></circle>`;
  }).join('');
  let targetLine='';
  if(target>0){
    const y=recordChartXY(0,graphPoints.length,target,min,max).y;
    targetLine=`<line class="recordTargetLine" x1="${left}" y1="${y}" x2="${right}" y2="${y}"></line><text class="recordTargetText" x="${right}" y="${Math.max(9,y-3)}" text-anchor="end">목표 ${escapeLife(formatRecordDailyCareValue(def,target))}</text>`;
  }
  return `<svg class="recordTrendSvg ${recordChartToneClass(def.id)}" viewBox="0 0 320 126" role="img" aria-label="${escapeLife(def.name)} 추이 그래프"><line class="recordChartAxis" x1="22" y1="106" x2="304" y2="106"></line>${targetLine}${paths}${dots}</svg>`;
}
function renderDailyCareChartLabels(points){
  if(!points.length)return '';
  const indices=recordChartLabelIndices(points.length);
  return `<div class="recordChartLabels">${indices.map((i,n)=>{
    const pct=points.length<=1?50:(i/(points.length-1))*100;
    return `<span style="left:${recordSvgNumber(pct)}%">${escapeLife(recordChartLabel(points[i].date,recordPeriod))}</span>`;
  }).join('')}</div>`;
}
function renderDailyCareTrendChart(def,summary){
  if(!summary?.points?.length||!summary.count)return '<div class="recordChartEmpty">그래프로 표시할 기록이 아직 없어요.</div>';
  const d=normalizeDailyCareDefinition(def);
  return `<div class="recordTrendChart">${renderDailyCareLineChart(d,summary.points)}${renderDailyCareChartLabels(summary.points)}</div>`;
}
function dailyCareInterpretationText(def,summary,periodLabel){
  const d=normalizeDailyCareDefinition(def);
  if(!summary?.count)return '이 기간에는 기록이 없어요.';
  const avg=formatRecordDailyCareValue(d,summary.avg);
  const latest=summary.latest?formatRecordDailyCareValue(d,summary.latest.value):'-';
  if(d.type==='numeric')return `최근 측정 ${latest} · ${periodLabel} 평균 ${avg}`;
  if(d.type==='duration')return `${periodLabel} 평균 ${avg} · 최근 ${latest}`;
  if(Number(d.target)>0)return `${periodLabel} 기록일 평균 ${avg} · 하루 목표 ${formatRecordDailyCareValue(d,d.target)}`;
  return `${periodLabel} 기록일 평균 ${avg}`;
}
function renderDailyCareItemDashboard(def,start,end){
  const root=document.getElementById('dailyCareDashboard');if(!root)return;
  const subtitle=document.getElementById('dailyCareDashboardSubtitle');
  if(!def){
    if(subtitle)subtitle.textContent='항목을 선택해 주세요';
    root.innerHTML='<div class="dashEmpty">표시할 DAILY CARE 항목이 아직 없어요.</div>';
    return;
  }
  const d=normalizeDailyCareDefinition(def);

  if(d.type==='duration'){
    const metric=durationMetricFor(d);
    const summary=durationMetricSummary(d,start,end,metric);
    const metricLabel=durationEnabledMetrics(d).find(x=>x.key===metric)?.label||'경과 시간';
    if(subtitle)subtitle.textContent=`${d.icon||''} ${d.name} · ${metricLabel} · ${summary.count}일 기록`;
    if(!summary.count){
      root.innerHTML=`${renderDurationMetricChips(d)}<div class="dashEmpty">이 기간의 ${escapeLife(metricLabel)} 기록이 아직 없어요.</div>`;
      return;
    }
    const isClock=metric==='start'||metric==='end';
    const latest=isClock?formatClockMetricMinutes(summary.latest.value):formatRecordDailyCareValue(d,summary.latest.value);
    const avg=isClock?formatClockMetricMinutes(summary.avg):formatRecordDailyCareValue(d,summary.avg);
    const chartSummary={...summary};
    const periodLabel=recordPeriodBounds().label;
    const goal=metric==='start'?d.durationStartGoal:metric==='end'?d.durationEndGoal:d.durationGoalMinutes;
    const goalText=goal?` · 목표 ${isClock?goal:formatDailyCareDuration(goal)}`:'';
    root.innerHTML=`${renderDurationMetricChips(d)}<div class="dashMetrics"><div class="dashMetric"><div class="dashMetricValue">${latest}</div><div class="dashMetricLabel">최근 ${escapeLife(metricLabel)}</div></div><div class="dashMetric"><div class="dashMetricValue">${avg}</div><div class="dashMetricLabel">${escapeLife(periodLabel)} 평균</div></div><div class="dashMetric"><div class="dashMetricValue">${summary.count}일</div><div class="dashMetricLabel">기록한 날</div></div></div><div class="recordInterpretation">${escapeLife(`${metricLabel} 흐름${goalText}`)}</div>${renderDailyCareTrendChart({...d,id:`${d.id}_${metric}`,target:0},chartSummary)}`;
    return;
  }

  const summary=dailyCarePeriodSummary(d,start,end);
  if(subtitle)subtitle.textContent=`${d.icon||''} ${d.name} · ${summary.count}일 기록`;
  if(!summary.count){
    root.innerHTML='<div class="dashEmpty">이 기간의 기록이 아직 없어요.</div>';
    return;
  }
  const latest=summary.latest?formatRecordDailyCareValue(d,summary.latest.value):'-';
  const avg=formatRecordDailyCareValue(d,summary.avg);
  const third=d.type!=='duration'&&Number(d.target)>0
    ?`<div class="dashMetric"><div class="dashMetricValue">${formatRecordDailyCareValue(d,d.target)}</div><div class="dashMetricLabel">${d.type==='numeric'?'목표':'하루 목표'}</div></div>`
    :`<div class="dashMetric"><div class="dashMetricValue">${summary.count}일</div><div class="dashMetricLabel">기록한 날</div></div>`;
  const periodLabel=recordPeriodBounds().label;
  root.innerHTML=`<div class="dashMetrics"><div class="dashMetric"><div class="dashMetricValue">${latest}</div><div class="dashMetricLabel">최근 기록</div></div><div class="dashMetric"><div class="dashMetricValue">${avg}</div><div class="dashMetricLabel">기간 평균</div></div>${third}</div><div class="recordInterpretation">${escapeLife(dailyCareInterpretationText(d,summary,periodLabel))}</div>${renderDailyCareTrendChart(d,summary)}`;
}
function getRawHealthDay(dateKey){
  try{
    const row=JSON.parse(localStorage.getItem(dateKey)||'null');
    return row&&typeof row==='object'&&!Array.isArray(row)?row:null;
  }catch(e){return null;}
}
let recordDurationMetricById={};
function durationClockMinutes(value){
  const n=parseDailyCareClock(value);
  return Number.isFinite(n)?n:null;
}
function durationEnabledMetrics(def){
  const d=normalizeDailyCareDefinition(def);
  const out=[];
  if(d.durationTrackStart)out.push({key:'start',label:d.durationStartLabel||'시작'});
  if(d.durationTrackEnd)out.push({key:'end',label:d.durationEndLabel||'종료'});
  if(d.durationTrackMinutes)out.push({key:'minutes',label:'경과 시간'});
  return out;
}
function durationDefaultMetric(def){
  const metrics=durationEnabledMetrics(def);
  return metrics.find(x=>x.key==='minutes')?.key||metrics[0]?.key||'minutes';
}
function durationMetricFor(def){
  const enabled=new Set(durationEnabledMetrics(def).map(x=>x.key));
  const saved=recordDurationMetricById[def.id];
  return enabled.has(saved)?saved:durationDefaultMetric(def);
}
function setRecordDurationMetric(id,metric){
  recordDurationMetricById[id]=metric;
  renderDailyCareDashboard();
}
function durationMetricPoint(def,dateKey,metric){
  const raw=readDailyCareMetricValue(dateKey,def.id);
  if(!raw||typeof raw!=='object')return {date:dateKey,recorded:false,value:null,raw:null};
  let value=null;
  if(metric==='start')value=durationClockMinutes(raw.start);
  else if(metric==='end')value=durationClockMinutes(raw.end);
  else value=Number(raw.minutes);
  return {date:dateKey,recorded:Number.isFinite(value),value:Number.isFinite(value)?value:null,raw};
}
function unwrapClockSeries(points){
  let prev=null;
  return points.map(p=>{
    if(!p.recorded||!Number.isFinite(p.value))return {...p};
    let v=Number(p.value);
    if(prev!==null){
      while(v-prev>720)v-=1440;
      while(prev-v>720)v+=1440;
    }
    prev=v;
    return {...p,value:v,clockRaw:Number(p.value)};
  });
}
function durationMetricSeries(def,start,end,metric){
  const points=dailyCareDateKeysInRange(start,end).map(date=>durationMetricPoint(def,date,metric));
  return metric==='start'||metric==='end'?unwrapClockSeries(points):points;
}
function durationMetricSummary(def,start,end,metric){
  const points=durationMetricSeries(def,start,end,metric);
  const recorded=points.filter(p=>p.recorded&&Number.isFinite(p.value));
  const total=recorded.reduce((s,p)=>s+p.value,0);
  return {points,recorded,count:recorded.length,avg:recorded.length?total/recorded.length:0,latest:recorded.at(-1)||null};
}
function formatClockMetricMinutes(v){
  if(!Number.isFinite(Number(v)))return '-';
  let n=Math.round(Number(v))%1440;if(n<0)n+=1440;
  const h=Math.floor(n/60),m=n%60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}
function renderDurationMetricChips(def){
  const metrics=durationEnabledMetrics(def);
  if(metrics.length<=1)return '';
  const current=durationMetricFor(def);
  return `<div class="recordDurationMetricChips">${metrics.map(x=>`<button class="recordDurationMetricChip ${x.key===current?'on':''}" onclick="setRecordDurationMetric('${def.id}','${x.key}')">${escapeLife(x.label)}</button>`).join('')}</div>`;
}
function dailyCareStoredPoint(def,dateKey){
  const d=normalizeDailyCareDefinition(def);
  const values=getDailyCareValues();
  const row=values?.[dateKey];
  if(row&&typeof row==='object'&&Object.prototype.hasOwnProperty.call(row,d.id)){
    const raw=row[d.id];
    if(d.type==='duration'){
      const n=raw&&typeof raw==='object'?Number(raw.minutes):Number(raw);
      return {date:dateKey,recorded:Number.isFinite(n),value:Number.isFinite(n)?n:null,raw};
    }
    const n=Number(raw);
    const recorded=Number.isFinite(n)&&(d.type!=='cumulative'||n>0);
    return {date:dateKey,recorded,value:recorded?n:null,raw};
  }

  const day=getRawHealthDay(dateKey);
  if(!day)return {date:dateKey,recorded:false,value:null,raw:null};

  if(d.id==='protein'){
    const n=Number(day.proteinG);
    return {date:dateKey,recorded:Number.isFinite(n)&&n>0,value:Number.isFinite(n)&&n>0?n:null,raw:day.proteinG};
  }
  if(d.id==='water'){
    const n=Number(day.waterMl);
    return {date:dateKey,recorded:Number.isFinite(n)&&n>0,value:Number.isFinite(n)&&n>0?n:null,raw:day.waterMl};
  }
  if(d.id==='sleep'){
    const raw=Object.prototype.hasOwnProperty.call(day,'sleepMinutes')?day.sleepMinutes:day.sleep;
    const n=raw&&typeof raw==='object'?Number(raw.minutes):Number(raw);
    return {date:dateKey,recorded:Number.isFinite(n)&&n>0,value:Number.isFinite(n)&&n>0?n:null,raw};
  }
  if(d.id==='weight'||d.id==='waist'){
    const a=day[`${d.id}1`],b=day[`${d.id}2`];
    const nums=[a,b].filter(v=>v!==null&&v!==undefined&&String(v).trim()!=='').map(Number).filter(Number.isFinite);
    if(!nums.length)return {date:dateKey,recorded:false,value:null,raw:null};
    const value=Math.round((nums.reduce((x,y)=>x+y,0)/nums.length)*10)/10;
    return {date:dateKey,recorded:true,value,raw:{first:a,second:b}};
  }
  return {date:dateKey,recorded:false,value:null,raw:null};
}
function dailyCareDateKeysInRange(start,end){
  if(start==='0000-00-00'||end==='9999-99-99'){
    const keys=new Set(getHealthKeysInPeriod(start,end));
    Object.keys(getDailyCareValues()).forEach(k=>{if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&k>=start&&k<=end)keys.add(k);});
    return [...keys].sort();
  }
  const out=[],cur=parseLocalDateKey(start),last=parseLocalDateKey(end);
  if(Number.isNaN(cur.getTime())||Number.isNaN(last.getTime()))return out;
  while(cur<=last){out.push(isoLocalDate(cur));cur.setDate(cur.getDate()+1);}
  return out;
}
function dailyCareTimeSeries(def,start,end){
  return dailyCareDateKeysInRange(start,end).map(date=>dailyCareStoredPoint(def,date));
}
function dailyCarePeriodSummary(def,start,end){
  const points=dailyCareTimeSeries(def,start,end);
  const recorded=points.filter(p=>p.recorded&&Number.isFinite(p.value));
  const values=recorded.map(p=>p.value);
  const total=values.reduce((a,b)=>a+b,0);
  return {
    def:normalizeDailyCareDefinition(def),
    points,
    recorded,
    count:recorded.length,
    avg:recorded.length?total/recorded.length:0,
    total,
    latest:recorded.length?recorded[recorded.length-1]:null
  };
}

function getHealthKeysInPeriod(start,end){
  const out=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&k>=start&&k<=end)out.push(k);
  }
  return out.sort();
}
function recordDailyCareDefinitions(start,end){
  return loadDailyCareDefinitions().map(normalizeDailyCareDefinition);
}
function renderDailyCareDashboard(){
  const root=document.getElementById('dailyCareDashboard');if(!root)return;
  const {start,end}=recordPeriodBounds();
  const subtitle=document.getElementById('dailyCareDashboardSubtitle');
  const selectable=recordDailyCareSelectableDefinitions(start,end);
  const selected=renderRecordDailyCareItemSelector(selectable);

  if(selected){
    renderDailyCareItemDashboard(selected,start,end);
    return;
  }

  if(subtitle)subtitle.textContent='항목별 흐름';
  const defs=recordDailyCareDefinitions(start,end);
  root.innerHTML=renderDailyCareOverviewGraphs(defs,start,end);
}
function isoLocalDate(d){
  const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function parseLocalDateKey(k){
  const [y,m,d]=String(k).split('-').map(Number);
  return new Date(y,m-1,d);
}
let rrCursor=new Date();
let rrMetric='protein';
let rrNumericMetric='';
const RR_BLOCKS=['BREAKFAST','MORNING','LUNCH','AFTERNOON','EVENING'];
const RR_WD=['일','월','화','수','목','금','토'];
const RR_FREE_COLORS=['#f28fa2','#8fd1b5','#f7b9c5','#3f9c7c','#e56f87','#b4e0cd','#c9d3ce','#9aa7a0'];

function rrIso(d){return getLocalDateKey(d);}
function rrDate(k){return parseDateKeyLocal(k);}
function rrClone(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate());}
function rrTodayDate(){return rrDate(getLocalDateKey(new Date()));}
function rrDaysBetween(start,end){
  const out=[];for(let d=rrClone(start);d<=end;d.setDate(d.getDate()+1))out.push(rrClone(d));return out;
}
function rrAvg(a){const x=a.filter(v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))).map(Number);return x.length?x.reduce((s,v)=>s+v,0)/x.length:0;}
function rrData(d){return buildCalendarDayRecord(rrIso(d));}
function rrStats(days){
  const D=days.map(rrData),R=D.filter(Boolean),rt=R.flatMap(x=>(x.routines||[]).filter(r=>r[5]!==false));
  return {D,R,rec:R.length,elapsed:days.filter(d=>d<=rrTodayDate()).length,
    rate:rt.length?Math.round(rt.filter(r=>r[2]).length/rt.length*100):0,
    protein:rrAvg(R.map(x=>x.protein)),water:rrAvg(R.map(x=>x.water)),
    sleep:rrAvg(R.map(x=>x.dur).filter(Number.isFinite)),
    read:R.reduce((s,x)=>s+(x.read?Number(x.read.min)||0:0),0),
    free:R.reduce((s,x)=>s+(x.free?.length||0),0)};
}
function rrTrackableMetricDefs(){
  return loadDailyCareDefinitions().map(normalizeDailyCareDefinition)
    .filter(d=>d.enabled!==false&&(d.type==='cumulative'||d.type==='duration')).sort(rrByTodayOrder);
}
function rrByTodayOrder(a,b){const o=normalizedDailyCareTodayOrder();const ia=o.indexOf(String(a.id)),ib=o.indexOf(String(b.id));return (ia<0?999:ia)-(ib<0?999:ib);}
function rrNumericDefs(){
  return loadDailyCareDefinitions().map(normalizeDailyCareDefinition)
    .filter(d=>d.enabled!==false&&d.type==='numeric').sort(rrByTodayOrder);
}
function rrMetricDef(id=rrMetric){
  const defs=rrTrackableMetricDefs();
  return defs.find(d=>d.id===id)||defs[0]||normalizeDailyCareDefinition({id:'protein',name:'단백질',type:'cumulative',unit:'g',target:80});
}
function rrEnsureMetric(){
  const d=rrMetricDef(rrMetric);rrMetric=d.id;return d;
}
function rrEnsureNumericMetric(){
  const defs=rrNumericDefs();
  if(!defs.length){rrNumericMetric='';return null;}
  const d=defs.find(x=>x.id===rrNumericMetric)||defs[0];
  rrNumericMetric=d.id;return d;
}
function rrMetricGoalDef(def){
  const d=normalizeDailyCareDefinition(def);
  if(d.type==='duration'){
    const n=Number(d.durationGoalMinutes);
    if(Number.isFinite(n)&&n>0)return n;
    const h=Number(d.target);return Number.isFinite(h)&&h>0?Math.round(h*60):0;
  }
  const n=Number(d.target);return Number.isFinite(n)&&n>0?n:0;
}
function rrFmtMin(m){return formatDurationMin(Math.round(Number(m)||0));}
function rrFmtMetricDef(def,v){
  const d=normalizeDailyCareDefinition(def);
  if(v===null||v===undefined||!Number.isFinite(Number(v)))return '기록 없음';
  if(d.type==='duration')return rrFmtMin(v);
  if(d.id==='water'&&String(d.unit||'ml').toLowerCase()==='ml')return `${Math.round(Number(v)).toLocaleString()}ml`;
  return `${formatDailyCareNumber(Number(v))}${d.unit||''}`;
}
function rrMetricValueForDate(def,dateKey){
  const p=dailyCareStoredPoint(def,dateKey);
  return p.recorded&&Number.isFinite(Number(p.value))?Number(p.value):null;
}
function rrHeat(r){
  if(r===null||r===undefined)return 'transparent';
  const p=Math.max(0,Math.min(1,Number(r)));
  return `color-mix(in srgb,var(--rc-g) ${Math.round(p*85)+12}%,var(--rc-gl))`;
}
function rrWeekDays(d){
  const x=rrClone(d),k=(x.getDay()+6)%7,start=new Date(x);start.setDate(x.getDate()-k);
  return Array.from({length:7},(_,i)=>{const z=new Date(start);z.setDate(start.getDate()+i);return z});
}
function rrPeriodEnd(){
  const t=rrTodayDate();
  if(recordPeriod==='week')return rrWeekDays(rrCursor)[6];
  if(recordPeriod==='month')return new Date(rrCursor.getFullYear(),rrCursor.getMonth()+1,0);
  if(recordPeriod==='year')return new Date(rrCursor.getFullYear(),11,31);
  return t;
}
function rrUpdateNav(label){
  const l=document.getElementById('rrNavLabel'),n=document.getElementById('rrNext');
  if(l)l.textContent=label;
  if(n)n.disabled=rrPeriodEnd()>=rrTodayDate();
}
function rrShift(n){
  if(recordPeriod==='week')rrCursor.setDate(rrCursor.getDate()+n*7);
  else if(recordPeriod==='month')rrCursor=new Date(rrCursor.getFullYear(),rrCursor.getMonth()+n,1);
  else if(recordPeriod==='year')rrCursor=new Date(rrCursor.getFullYear()+n,0,1);
  if(rrPeriodEnd()>rrTodayDate())rrCursor=rrTodayDate();
  renderRecordDashboard();
}
function rrToday(){rrCursor=rrTodayDate();renderRecordDashboard();}
function rrSetMetric(k){
  const ids=new Set(rrTrackableMetricDefs().map(d=>d.id));
  rrMetric=ids.has(k)?k:(rrTrackableMetricDefs()[0]?.id||'protein');
  renderRecordDashboard();
}
function rrMetricChips(){
  const defs=rrTrackableMetricDefs();rrEnsureMetric();
  return `<div class="rr-metric-chips">${defs.map(d=>`<button class="rr-metric-chip ${rrMetric===d.id?'on':''}" onclick="rrSetMetric('${d.id}')">${escapeLife(d.name)}</button>`).join('')}</div>`;
}
function rrSetNumericMetric(k){
  const ids=new Set(rrNumericDefs().map(d=>d.id));
  rrNumericMetric=ids.has(k)?k:(rrNumericDefs()[0]?.id||'');
  renderRecordDashboard();
}
function rrNumericChips(){
  const defs=rrNumericDefs(),cur=rrEnsureNumericMetric();
  if(!cur)return '';
  return `<div class="rr-metric-chips">${defs.map(d=>`<button class="rr-metric-chip ${rrNumericMetric===d.id?'on':''}" onclick="rrSetNumericMetric('${d.id}')">${escapeLife(d.name)}</button>`).join('')}</div>`;
}

function rrSelectMark(el){
  const card=el.closest('.rr-card');if(!card)return;
  card.querySelectorAll('.rr-hit.sel').forEach(x=>x.classList.remove('sel'));
  el.classList.add('sel');
  const note=card.querySelector('.rr-card-note');if(note)note.textContent=el.dataset.tip||'';
}
function rrBars(values,goal,max,tips,labels){
  const n=Math.max(1,values.length),W=300/n,h=76,bw=Math.min(10,Math.max(3,W*.48));
  const g=goal?`<line x1="4" x2="296" y1="${88-Math.min(goal,max)/max*h}" y2="${88-Math.min(goal,max)/max*h}" stroke="#8c8e89" stroke-dasharray="3 3" opacity=".55"/>`:'';
  return `<svg class="rr-chart" viewBox="0 0 300 108" role="img">${g}${values.map((x,i)=>{
    const ok=Number.isFinite(Number(x)),v=ok?Number(x):0,hh=ok?Math.min(v,max)/max*h:0,cx=i*W+W/2;
    return `<g class="rr-hit" data-tip="${escapeLife(tips[i]||'')}" onclick="rrSelectMark(this)"><rect x="${i*W}" y="0" width="${W}" height="108" fill="transparent"/>${ok?`<rect class="rr-bar-mark" x="${cx-bw/2}" y="${88-hh}" width="${bw}" height="${hh}" rx="${Math.min(3,bw/2)}"/>`:''}<text x="${cx}" y="102">${escapeLife(labels[i]??'')}</text></g>`;
  }).join('')}</svg>`;
}

function rrSleepTimeline(x){
  if(!x||!Number.isFinite(x.bed)||!Number.isFinite(x.dur))return '';
  const L=((x.bed-1080+1440)%1440)/1080*100,W=Math.min(x.dur/1080*100,100-L);
  return `<div class="rr-timeline"><i style="left:${L}%;width:${W}%"></i></div>`;
}
function rrClockMin(v){
  const m=String(v||'').match(/^(\d{1,2}):(\d{2})$/);if(!m)return null;
  const h=Number(m[1]),mi=Number(m[2]);return h>=0&&h<24&&mi>=0&&mi<60?h*60+mi:null;
}
function rrDurationTimeline(def,dateKey){
  const d=normalizeDailyCareDefinition(def),p=dailyCareStoredPoint(d,dateKey);
  if(!p.recorded)return '<div class="rr-timeline"></div>';
  if(d.id==='sleep'){
    const x=rrData(rrDate(dateKey));
    return rrSleepTimeline(x)||'<div class="rr-timeline"></div>';
  }
  const raw=p.raw&&typeof p.raw==='object'?p.raw:{};
  const start=rrClockMin(raw.start),end=rrClockMin(raw.end);
  if(start!==null&&end!==null){
    const ws=rrClockMin(d.durationTimelineStart)||0;
    let we=rrClockMin(d.durationTimelineEnd);if(we===null)we=ws+1440;if(we<=ws)we+=1440;
    let s=start,e=end;if(s<ws)s+=1440;if(e<ws)e+=1440;if(e<=s)e+=1440;
    const span=Math.max(1,we-ws),L=Math.max(0,Math.min(100,(s-ws)/span*100)),W=Math.max(2,Math.min(100-L,(e-s)/span*100));
    return `<div class="rr-timeline"><i style="left:${L}%;width:${W}%"></i></div>`;
  }
  const goal=Math.max(rrMetricGoalDef(d),Number(p.value)||1),W=Math.max(2,Math.min(100,(Number(p.value)||0)/goal*80));
  return `<div class="rr-timeline"><i style="left:0;width:${W}%"></i></div>`;
}
function rrDurationTip(def,dateKey,label){
  const p=dailyCareStoredPoint(def,dateKey);
  if(!p.recorded)return `${label} · 기록 없음`;
  const raw=p.raw&&typeof p.raw==='object'?p.raw:{};
  const times=(raw.start||raw.end)?` · ${raw.start||'-'}–${raw.end||'-'}`:'';
  return `${label} · ${rrFmtMetricDef(def,p.value)}${times}`;
}
function rrSelectDurationRow(el){
  const card=el.closest('.rr-card');if(!card)return;
  card.querySelectorAll('.rr-sleep-row.sel').forEach(x=>x.classList.remove('sel'));
  el.classList.add('sel');
  const note=card.querySelector('.rr-duration-note');
  if(note)note.textContent=el.dataset.tip||'';
}
function rrDurationWeekCard(def,days,labels){
  const vals=days.map(d=>rrMetricValueForDate(def,rrIso(d)));
  const avg=rrAvg(vals);
  return `<div class="rr-card"><h2>${escapeLife(def.name)} <span class="rr-card-note rr-duration-note">평균 ${rrFmtMetricDef(def,avg)}</span></h2>${days.map((d,i)=>`<button type="button" class="rr-sleep-row" data-tip="${escapeLife(rrDurationTip(def,rrIso(d),labels[i]))}" onclick="rrSelectDurationRow(this)"><span>${labels[i]}</span>${rrDurationTimeline(def,rrIso(d))}</button>`).join('')}<div class="rr-axis" style="margin-left:28px"><span>${escapeLife(def.durationTimelineStart||'18:00')}</span><span>·</span><span>${escapeLife(def.durationTimelineEnd||'12:00')}</span></div></div>`;
}
function rrLeisureBucketCounts(bucket){
  const counts={};
  (bucket||[]).forEach(x=>{
    if(!x)return;
    const names=new Set();
    if(x.read)names.add('독서');
    (x.free||[]).forEach(f=>{
      const n=String(f?.[0]||'').trim();
      if(n)names.add(n);
    });
    names.forEach(name=>{counts[name]=(counts[name]||0)+1;});
  });
  return counts;
}
function rrLeisureRows(buckets){
  const totals={};
  (buckets||[]).map(rrLeisureBucketCounts).forEach(o=>{
    Object.entries(o).forEach(([name,days])=>{totals[name]=(totals[name]||0)+Number(days||0);});
  });
  return Object.entries(totals)
    .map(([name,days])=>({name,days:Number(days)||0}))
    .filter(x=>x.days>0)
    .sort((a,b)=>b.days-a.days||a.name.localeCompare(b.name,'ko'));
}
function rrLeisureStackedSvg(buckets,labels,top){
  const counts=(buckets||[]).map(rrLeisureBucketCounts);
  const names=top.map(x=>x.name);
  const stackTotals=counts.map(o=>names.reduce((s,n)=>s+Number(o[n]||0),0));
  const max=Math.max(1,...stackTotals);
  const n=Math.max(1,counts.length);
  const W=300/n;
  const bw=Math.min(14,Math.max(3.5,W*.62));
  const base=88,h=70;

  const bars=counts.map((o,i)=>{
    const cx=i*W+W/2;
    let y=base;

    const segs=names.map((name,j)=>{
      const v=Number(o[name]||0);
      if(!v)return '';
      const hh=Math.max(3,v/max*h);
      y-=hh;
      const row=top[j];
      return `<rect x="${cx-bw/2}" y="${y}" width="${bw}" height="${hh}" rx="2" fill="${RR_FREE_COLORS[j%RR_FREE_COLORS.length]}"><title>${escapeLife(name)} · ${v}일</title></rect>`;
    }).join('');
    const lab=String(labels?.[i]??'');
    const tx=lab?`<text x="${cx}" y="103">${escapeLife(lab)}</text>`:'';
    return segs+tx;
  }).join('');

  return `<div class="rr-leisure-chartWrap"><svg class="rr-leisure-stacked" viewBox="0 0 300 108" role="img" aria-label="취미생활 날짜별 누적 막대 그래프">${bars}</svg></div>`;
}
function rrLeisureSummary(buckets,labels,showChart=true){
  const rows=rrLeisureRows(buckets);
  if(!rows.length)return '<div class="rr-empty">취미생활 기록이 아직 없어요.</div>';

  const top=rows.slice(0,3),rest=rows.slice(3);
  const chart=showChart?rrLeisureStackedSvg(buckets,labels,top):'';

  const list=`<div class="rr-leisure-list">${top.map((x,i)=>`<div class="rr-leisure-item">
    <i class="rr-leisure-swatch" style="background:${RR_FREE_COLORS[i%RR_FREE_COLORS.length]}"></i>
    <span>${escapeLife(x.name)}</span>
    <span class="rr-leisure-days">${x.days}일</span>
  </div>`).join('')}</div>`;

  const more=rest.length?`<details class="rr-leisure-more">
    <summary>다른 활동 ${rest.length}개 보기</summary>
    <div class="rr-leisure-list">${rest.map((x,i)=>`<div class="rr-leisure-item">
      <i class="rr-leisure-swatch" style="background:${RR_FREE_COLORS[(i+top.length)%RR_FREE_COLORS.length]}"></i>
      <span>${escapeLife(x.name)}</span>
      <span class="rr-leisure-days">${x.days}일</span>
    </div>`).join('')}</div>
  </details>`:'';

  return chart+list+more;
}

function rrLatestNumericInDays(def,days){
  let latest=null;
  days.forEach(d=>{
    const p=dailyCareStoredPoint(def,rrIso(d));
    if(p.recorded&&Number.isFinite(Number(p.value)))latest=Number(p.value);
  });
  return latest;
}


function rrMetricConfig(st,D,days){
  const def=rrEnsureMetric();
  const vals=(days||[]).map(d=>rrMetricValueForDate(def,rrIso(d)));
  const goal=rrMetricGoalDef(def),avg=rrAvg(vals);
  const max=Math.max(goal?goal*1.25:0,...vals.filter(Number.isFinite).map(Number),1);
  return {def,key:def.id,goal,vals,avg,max,title:def.name,fmt:v=>rrFmtMetricDef(def,v)};
}

function rrWeekMetricCard(days,labels){
  const defs=rrTrackableMetricDefs();if(!defs.length)return '';
  const def=rrEnsureMetric();
  if(def.type==='duration'){
    const html=rrDurationWeekCard(def,days,labels);
    return html.replace(`<h2>${escapeLife(def.name)} `,'<h2>요일별 추이 ')
      .replace('rr-duration-note">평균',`rr-duration-note">${escapeLife(def.name)} 평균`)
      .replace('</h2>','</h2>'+rrMetricChips());
  }
  const vals=days.map(d=>rrMetricValueForDate(def,rrIso(d))),goal=rrMetricGoalDef(def);
  const avg=rrAvg(vals),max=Math.max(goal?goal*1.25:0,...vals.filter(Number.isFinite),1);
  const tips=vals.map((v,i)=>`${labels[i]} · ${rrFmtMetricDef(def,v)}`);
  return `<div class="rr-card"><h2>요일별 추이 <span class="rr-card-note">${escapeLife(def.name)} 평균 ${rrFmtMetricDef(def,avg)}${goal?` · 목표 ${rrFmtMetricDef(def,goal)}`:''}</span></h2>${rrMetricChips()}${rrBars(vals,goal,max,tips,labels)}<div class="rr-card-note">막대를 눌러 수치를 확인하세요.</div></div>`;
}
function rrRenderWeek(){
  const days=rrWeekDays(rrCursor),st=rrStats(days);
  const a=days[0],z=days[6];rrUpdateNav(`${a.getMonth()+1}.${a.getDate()} – ${z.getMonth()+1}.${z.getDate()}`);
  const out=document.getElementById('rrOut');if(!out)return;
  if(!st.R.length){out.innerHTML='<div class="rr-card"><div class="rr-empty">이 주는 기록이 아직 없어요.</div></div>';return}
  const labels=days.map(d=>RR_WD[d.getDay()]);
  const defs=rrTrackableMetricDefs();
  const cumulative=defs.filter(d=>d.type==='cumulative');
  const duration=defs.filter(d=>d.type==='duration');
  const cumulativeCards=cumulative.map(def=>{
    const vals=days.map(d=>rrMetricValueForDate(def,rrIso(d))),goal=rrMetricGoalDef(def);
    const avg=rrAvg(vals),max=Math.max(goal?goal*1.25:0,...vals.filter(Number.isFinite),1);
    const tips=vals.map((v,i)=>`${labels[i]} · ${rrFmtMetricDef(def,v)}`);
    return `<div class="rr-card"><h2>${escapeLife(def.name)} <span class="rr-card-note">평균 ${rrFmtMetricDef(def,avg)}${goal?` · 목표 ${rrFmtMetricDef(def,goal)}`:''}</span></h2>${rrBars(vals,goal,max,tips,labels)}<div class="rr-card-note">막대를 눌러 수치를 확인하세요.</div></div>`;
  }).join('');
  const durationCards=duration.map(def=>rrDurationWeekCard(def,days,labels)).join('');
  const blockGrid=`<span></span>${labels.map(x=>`<span class="rr-h">${x}</span>`).join('')}`+RR_BLOCKS.map(b=>`<span class="rr-bn">${b}</span>${st.D.map(x=>{if(!x)return'<span class="rr-sq na"></span>';const a=x.routines.filter(r=>r[4]===b&&r[5]!==false);if(!a.length)return'<span class="rr-sq na"></span>';return `<span class="rr-sq" style="background:${rrHeat(a.filter(r=>r[2]).length/a.length)}"></span>`}).join('')}`).join('');
  const freeBuckets=st.D.map(x=>x?[x]:[]);
  out.innerHTML=`${rrWeekMetricCard(days,labels)}
  <div class="rr-card"><h2>루틴 수행 · 시간대별</h2><div class="rr-grid">${blockGrid}</div></div>
  <div class="rr-card rr-free-card"><h2>취미생활</h2>${rrLeisureSummary(freeBuckets,labels,false)}</div>`;
}

function rrRenderMonth(){
  const y=rrCursor.getFullYear(),m=rrCursor.getMonth(),n=new Date(y,m+1,0).getDate(),days=Array.from({length:n},(_,i)=>new Date(y,m,i+1)),st=rrStats(days);
  rrUpdateNav(`${y}년 ${m+1}월`);
  const out=document.getElementById('rrOut');if(!out)return;
  if(!st.R.length){out.innerHTML='<div class="rr-card"><div class="rr-empty">이 달은 기록이 아직 없어요.</div></div>';return}
  const c=rrMetricConfig(st,st.D,days),tips=c.vals.map((v,i)=>`${m+1}/${i+1} · ${c.fmt(v)}`),labs=days.map((_,i)=>i===0||(i+1)%5===0?String(i+1):'');
  const freeBuckets=st.D.map(x=>x?[x]:[]);
  out.innerHTML=`
  <div class="rr-card"><h2>일별 추이 <span class="rr-card-note">${escapeLife(c.title)} 평균 ${c.fmt(c.avg)}${c.goal?` · 목표 ${c.fmt(c.goal)}`:''}</span></h2>${rrMetricChips()}${rrBars(c.vals,c.goal,c.max,tips,labs)}<div class="rr-card-note">막대를 눌러 수치를 확인하세요.</div></div>
  <div class="rr-card"><h2>시간대별 달성률</h2>${RR_BLOCKS.map(b=>{const a=st.R.flatMap(x=>x.routines.filter(r=>r[4]===b&&r[5]!==false)),p=a.length?Math.round(a.filter(r=>r[2]).length/a.length*100):0;return `<div class="rr-progress"><span>${b}</span><span class="rr-sub">${p}%</span></div><div class="rr-bar"><i style="width:${p}%"></i></div>`}).join('')}</div>
  <div class="rr-card rr-free-card"><h2>취미생활</h2>${rrLeisureSummary(freeBuckets,labs,false)}</div>`;
}

function rrRenderYear(){
  const y=rrCursor.getFullYear(),today=rrTodayDate(),end=y===today.getFullYear()?today:new Date(y,11,31),days=rrDaysBetween(new Date(y,0,1),end),st=rrStats(days);
  rrUpdateNav(`${y}년`);
  const out=document.getElementById('rrOut');if(!out)return;
  if(!st.R.length){out.innerHTML='<div class="rr-card"><div class="rr-empty">이 해는 기록이 아직 없어요.</div></div>';return}
  const monthDays=Array.from({length:12},(_,m)=>days.filter(d=>d.getMonth()===m));
  const monthRecords=monthDays.map(ds=>ds.map(rrData).filter(Boolean));
  const def=rrEnsureMetric(),goal=rrMetricGoalDef(def),ml=Array.from({length:12},(_,i)=>String(i+1));
  const vals=monthDays.map(ds=>{
    const a=ds.map(d=>rrMetricValueForDate(def,rrIso(d))).filter(Number.isFinite);
    return a.length?Math.round(rrAvg(a)*10)/10:null;
  });
  const max=Math.max(goal?goal*1.25:0,...vals.filter(Number.isFinite),1);
  const grid=`<span></span>${ml.map(x=>`<span class="rr-h">${x}</span>`).join('')}`+RR_BLOCKS.map(b=>`<span class="rr-bn">${b}</span>${monthRecords.map(R=>{const a=R.flatMap(x=>x.routines.filter(r=>r[4]===b&&r[5]!==false));return a.length?`<span class="rr-sq" style="background:${rrHeat(a.filter(r=>r[2]).length/a.length)}"></span>`:'<span class="rr-sq na"></span>'}).join('')}`).join('');
  const numeric=rrEnsureNumericMetric();
  let numericCard='';
  if(numeric){
    const nvals=monthDays.map(ds=>rrLatestNumericInDays(numeric,ds));
    const tips=nvals.map((v,i)=>`${i+1}월 · ${v===null?'기록 없음':rrFmtMetricDef(numeric,v)}`);
    numericCard=`<div class="rr-card rr-numeric-card"><h2>건강 기록</h2>${rrNumericChips()}${rrLine(nvals,tips,ml)}<div class="rr-card-note">점을 눌러 수치를 확인하세요.</div></div>`;
  }
  out.innerHTML=`
  <div class="rr-card"><h2>월별 추이 <span class="rr-card-note">${escapeLife(def.name)} 평균 ${rrFmtMetricDef(def,rrAvg(vals))}${goal?` · 목표 ${rrFmtMetricDef(def,goal)}`:''}</span></h2>${rrMetricChips()}${rrBars(vals,goal,max,vals.map((v,i)=>`${i+1}월 · ${rrFmtMetricDef(def,v)}`),ml)}<div class="rr-card-note">막대를 눌러 수치를 확인하세요.</div></div>
  <div class="rr-card"><h2>시간대 × 월</h2><div class="rr-heat">${grid}</div></div>
  <div class="rr-card rr-free-card"><h2>취미생활</h2>${rrLeisureSummary(monthRecords,ml)}</div>
  ${numericCard}`;
}

function renderRecordDashboard(){
  document.querySelectorAll('[data-rperiod]').forEach(x=>x.classList.toggle('on',x.dataset.rperiod===recordPeriod));
  const nav=document.getElementById('rrNav');
  if(nav)nav.style.display='flex';
  if(recordPeriod==='week')rrRenderWeek();
  else if(recordPeriod==='month')rrRenderMonth();
  else rrRenderYear();
}
let bookSearchResultsCache=[];
function clearBookSearchUI(){
  bookSearchResultsCache=[];
  const q=document.getElementById('bookSearchQuery');if(q)q.value='';
  const st=document.getElementById('bookSearchStatus');if(st)st.textContent='';
  const rs=document.getElementById('bookSearchResults');if(rs)rs.innerHTML='';
}
function renderBookCoverPreview(url){
  const root=document.getElementById('bookCoverPreview');if(!root)return;
  const u=normalizeCoverUrl(url);
  root.classList.remove('customCoverPreview');
  if(!u){root.innerHTML='';root.classList.add('hide');return;}
  root.innerHTML=`<img src="${escapeLife(u)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('hide')"><span>선택된 표지</span>`;
  root.classList.remove('hide');
}


function cleanIsbn(value){return String(value||'').replace(/[^0-9Xx]/g,'');}
function normalizeSearchText(value){
  return String(value||'').toLowerCase().replace(/[\s\-_:;,.·'"“”‘’()[\]{}]/g,'');
}
const KDC_FORM={'1':'시','2':'희곡','3':'소설','4':'수필','5':'연설·웅변','6':'일기·서간·기행','7':'풍자·유머','8':'르포·기록문학'};
const KDC_CLASS={
  '01':'도서학·서지학','02':'문헌정보학','03':'백과사전','04':'강연집·수필집','05':'연속간행물','06':'학회·단체','07':'신문·저널리즘','08':'전집·총서','09':'향토자료',
  '11':'형이상학','12':'인식론·인간학','13':'철학의 체계','14':'경학','15':'아시아철학·사상','16':'서양철학','17':'논리학','18':'심리학','19':'윤리학·도덕철학',
  '21':'비교종교','22':'불교','23':'기독교','24':'도교','25':'천도교','26':'신도','27':'힌두교','28':'이슬람교','29':'기타 종교',
  '31':'통계학','32':'경제학','33':'사회학·사회문제','34':'정치학','35':'행정학','36':'법학','37':'교육학','38':'풍속·민속학','39':'국방·군사학',
  '41':'수학','42':'물리학','43':'화학','44':'천문학','45':'지학','46':'광물학','47':'생명과학','48':'식물학','49':'동물학',
  '51':'의학','52':'농업·농학','53':'공학·공업','54':'건축공학','55':'기계공학','56':'전기·전자공학','57':'화학공학','58':'제조업','59':'가정학·가정생활',
  '61':'건축술','62':'조각','63':'공예·장식미술','64':'서예','65':'회화·도화','66':'사진예술','67':'음악','68':'공연예술·매체예술','69':'오락·스포츠',
  '71':'한국어','72':'중국어','73':'일본어','74':'영어','75':'독일어','76':'프랑스어','77':'스페인어·포르투갈어','78':'이탈리아어','79':'기타 외국어',
  '81':'한국문학','82':'중국문학','83':'일본문학','84':'영미문학','85':'독일문학','86':'프랑스문학','87':'스페인·포르투갈문학','88':'이탈리아문학','89':'기타 문학',
  '91':'아시아사','92':'유럽사','93':'아프리카사','94':'북아메리카사','95':'남아메리카사','96':'오세아니아사','97':'양극지방사','98':'지리','99':'전기'
};
const BOOK_GENRE_EN={fiction:'소설',novel:'소설',novels:'소설',poetry:'시',poems:'시',drama:'희곡',plays:'희곡',essays:'수필',essay:'수필',biography:'전기','biography & autobiography':'전기',history:'역사',philosophy:'철학',religion:'종교',science:'과학',psychology:'심리학',art:'예술',music:'음악',cooking:'요리'};
const BOOK_GENRE_TOPLEVEL=new Set(['총류','철학','종교','사회과학','자연과학','기술과학','예술','언어','문학','역사','비문학','문학/비문학','문학·비문학','비소설','일반']);
function kdcGenreName(value){
  const raw=String(value||'').trim();
  if(!raw)return '';
  const digits=((raw.match(/\d+(?:\.\d+)?/)||[''])[0]).replace('.','');
  if(digits){
    // 문학(8xx): 세 번째 자리 = 문학 형식(소설, 희곡 …)
    if(digits[0]==='8'&&digits.length>=3&&/[1-8]/.test(digits[1])&&KDC_FORM[digits[2]])return KDC_FORM[digits[2]];
    // 89x(기타 제문학: 그리스·라틴 등)은 세 번째 자리가 언어권이라 네 번째 자리가 문학 형식
    if(digits[0]==='8'&&digits[1]==='9'&&digits.length>=4&&KDC_FORM[digits[3]])return KDC_FORM[digits[3]];
    if(digits.length>=2&&KDC_CLASS[digits.slice(0,2)])return KDC_CLASS[digits.slice(0,2)];
    return '';
  }
  const k=raw.toLowerCase();
  if(BOOK_GENRE_EN[k])return BOOK_GENRE_EN[k];
  if(BOOK_GENRE_TOPLEVEL.has(raw))return '';
  if(/^[가-힣][가-힣\s·/-]*$/.test(raw)&&raw.length<=20)return raw;
  return '';
}
/* 저자 표기: "저자 : 이름 ; 이름 옮김" */
function formatBookAuthor(value){
  let raw=String(value||'').trim();if(!raw)return '';
  if(/^저자\s*:/.test(raw))return raw;
  const segs=raw.split(/\s*[;；\/|]\s*/).map(x=>x.trim()).filter(Boolean);
  const authors=[],trans=[],others=[];
  const roleRe=/(지은이|지음|저자|글|옮긴이|옮김|역자|번역|역|그림|그린이|일러스트|삽화|엮은이|엮음|편저|편집|감수|편)/;
  const strip=t=>t.replace(/(지은이|저자|옮긴이|역자|번역자?|그린이|엮은이|감수자?)\s*[:：]?/g,'').replace(/\s*(지음|옮김|그림|엮음|편저|편집|감수|역|글|편)\s*$/,'').trim();
  segs.forEach(seg=>{
    const role=/옮긴이|옮김|역자|번역|(^|\s)역$/.test(seg)?'t':/그림|그린이|일러스트|삽화|엮은이|엮음|편저|편집|감수|(^|\s)편$/.test(seg)?'o':'a';
    const name=strip(seg);if(!name)return;
    (role==='t'?trans:role==='o'?others:authors).push(role==='o'?`${name} ${(seg.match(/그림|그린이|일러스트|삽화/)?'그림':seg.match(/감수/)?'감수':'엮음')}`:name);
  });
  if(!authors.length&&!trans.length&&!others.length)return raw;
  let out=authors.length?authors.join(', '):'';
  if(trans.length)out+=`${out?' ;':''}${trans.join(', ')} 옮김`;
  return out;
}
function parseBookSearchQuery(query){
  const raw=String(query||'').trim();
  const isbn=cleanIsbn(raw);
  if(/^\d{10}(\d{3})?$/.test(isbn))return {raw,isIsbn:true,isbn,title:'',author:'',publisher:''};
  const parts=raw.split(/\s+(?:-|\/|\|)\s+/).map(x=>x.trim()).filter(Boolean);
  if(parts.length>=3)return {raw,isIsbn:false,isbn:'',title:parts[0],author:parts[1],publisher:parts.slice(2).join(' ')};
  if(parts.length===2)return {raw,isIsbn:false,isbn:'',title:parts[0],author:parts[1],publisher:''};
  return {raw,isIsbn:false,isbn:'',title:raw,author:'',publisher:''};
}
function scoreBookCandidate(book,parsed){
  if(parsed.isIsbn)return cleanIsbn(book?.isbn)===parsed.isbn?1000:0;
  const title=normalizeSearchText(book?.title),author=normalizeSearchText(book?.author),publisher=normalizeSearchText(book?.publisher);
  const qTitle=normalizeSearchText(parsed.title),qAuthor=normalizeSearchText(parsed.author),qPublisher=normalizeSearchText(parsed.publisher);
  let score=0;
  if(qTitle){
    if(title===qTitle)score+=180;
    else if(title.includes(qTitle)||qTitle.includes(title))score+=120;
    const tokens=String(parsed.title||'').toLowerCase().split(/\s+/).map(normalizeSearchText).filter(x=>x.length>1);
    score+=tokens.filter(t=>title.includes(t)).length*18;
  }
  if(qAuthor){
    if(author===qAuthor)score+=110;
    else if(author.includes(qAuthor)||qAuthor.includes(author))score+=75;
  }
  if(qPublisher){
    if(publisher===qPublisher)score+=90;
    else if(publisher.includes(qPublisher)||qPublisher.includes(publisher))score+=60;
  }
  if(book?.coverUrl)score+=4;
  if(String(book?.source||'').includes('국립중앙도서관'))score+=5;
  return score;
}
function mergeBookSearchCandidates(groups,parsed){
  const fieldRank={
    title:['Daum','국립중앙도서관'],
    author:['Daum','국립중앙도서관'],
    publisher:['Daum','국립중앙도서관'],
    publishDate:['국립중앙도서관','Daum'],
    genre:['국립중앙도서관','Daum'],
    coverUrl:['Daum','국립중앙도서관'],
    description:['Daum','국립중앙도서관']
  };

  const sourceBase=s=>String(s||'').replace(/\s*판본$/,'');
  const priority=(field,source)=>{
    const list=fieldRank[field]||[];
    const base=sourceBase(source);
    const i=list.findIndex(x=>base.includes(x));
    return i<0?999:i;
  };
  const buckets=new Map();
  (groups||[]).flat().forEach(book=>{
    if(!book?.title)return;
    const isbn=cleanIsbn(book.isbn);
    const meta=`${normalizeSearchText(book.title)}|${normalizeSearchText(book.author)}`;
    const key=isbn?`isbn:${isbn}`:`meta:${meta}`;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(book);
  });
  const merged=[...buckets.values()].map(items=>{
    const pick=field=>{
      const rows=items.filter(x=>String(x?.[field]||'').trim()).sort((a,b)=>priority(field,a.source)-priority(field,b.source));
      return rows[0]?.[field]||'';
    };
    const isbn=cleanIsbn(items.find(x=>cleanIsbn(x.isbn))?.isbn||'');
    const sources=[...new Set(items.map(x=>sourceBase(x.source)).filter(Boolean))];
    return {
      title:pick('title'),author:formatBookAuthor(pick('author')),publisher:pick('publisher'),
      publishDate:pick('publishDate'),genre:kdcGenreName(pick('genre')),
      detail:'',coverUrl:pick('coverUrl'),isbn,description:pick('description'),
      source:sources.join(' + ')
    };
  });
  return merged.sort((a,b)=>scoreBookCandidate(b,parsed)-scoreBookCandidate(a,parsed)).slice(0,12);
}


function nationalLibraryDocs(data){
  const raw=data?.docs??data?.DOCS??data?.o?.docs??data?.response?.docs??[];
  if(Array.isArray(raw))return raw;
  if(Array.isArray(raw?.e))return raw.e;
  if(raw&&typeof raw==='object'&&raw.e)return Array.isArray(raw.e)?raw.e:[raw.e];
  return [];
}
function nationalLibraryErrorCode(data){
  return String(data?.ERROR_CODE??data?.error_code??data?.code??'').trim();
}
function mapNationalLibraryData(data){
  return nationalLibraryDocs(data).map(row=>{
    const title=[row?.TITLE,row?.VOL].filter(Boolean).join(' ').trim();
    return {
      title,
      author:String(row?.AUTHOR||'').trim(),
      publisher:String(row?.PUBLISHER||'').trim(),
      genre:kdcGenreName(row?.SUBJECT||row?.KDC||''),
      detail:'',
      coverUrl:normalizeCoverUrl(row?.TITLE_URL||''),
      isbn:String(row?.EA_ISBN||row?.ISBN||'').replace(/[^0-9Xx]/g,''),
      description:'',
      source:'국립중앙도서관',
      publishDate:String(row?.PUBLISH_PREDATE||'').trim().replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')
    };
  }).filter(x=>x.title);
}


function applyBookSearchResult(i){
  const b=bookSearchResultsCache[i];if(!b)return;
  const setIf=(id,v)=>{const el=document.getElementById(id);if(el&&String(v||'').trim())el.value=v;};
  setIf('bookTitle',b.title);setIf('bookAuthor',b.author);setIf('bookPublisher',b.publisher);
  setIf('bookGenre',b.genre);
  setIf('bookCoverUrl',b.coverUrl);setIf('bookIsbn',b.isbn);
  // 세부장르는 신뢰 가능한 세부분류가 확인된 경우에만 채운다. 검색 대분류/KDC는 넣지 않는다.
  if(String(b.detail||'').trim())setIf('bookDetail',b.detail);
  if(!pendingBookCoverBlob&&!pendingBookCoverRemove&&b.coverUrl)renderBookCoverPreview(b.coverUrl);
  const status=document.getElementById('bookSearchStatus');
  if(status)status.textContent='확인 가능한 도서 정보를 보완했어요. 직접 입력한 값은 결과에 정보가 없으면 유지됩니다.';
}





async function copyBook(id){
  const booksView=document.getElementById('viewBooks');if(!booksView||booksView.classList.contains('hide'))return;
  const b=loadBooks().find(x=>x.id===id);if(!b)return;

  document.getElementById('bookModalTitle').textContent='책 복사';
  document.getElementById('bookId').value='';

  // 서지/분류 정보는 복사하고, 새 권의 독서 기록은 비워 둔다.
  const copied={
    bookTitle:b.title||'',
    bookAuthor:b.author||'',
    bookPublisher:b.publisher||'',
    bookCoverUrl:b.coverUrl||'',
    bookIsbn:b.isbn||'',
    bookStatus:b.status||'읽고싶어',
    bookSource:b.source||'',
    bookOwnership:b.ownership||'',
    bookStartDate:b.startDate||'',
    bookFinishDate:b.finishDate||'',
    bookGenre:b.genre||'',
    bookDetail:b.detail||'',
    bookRating:b.rating||'',
    bookHighlight:b.highlight||'',
    bookMemo:b.memo||''
  };
  Object.entries(copied).forEach(([eid,v])=>{const el=document.getElementById(eid);if(el)el.value=v;});
  setBookFormatSelection(b.format||'');
  resetPendingBookCover();
  clearBookSearchUI();
  if(b.customCover){
    try{
      const blob=await getBookCoverBlob(b.id);
      if(blob){
        pendingBookCoverBlob=blob;
        pendingBookCoverObjectUrl=URL.createObjectURL(blob);
        renderUploadedBookCoverPreview(pendingBookCoverObjectUrl);
      }else renderBookCoverPreview(b.coverUrl||'');
    }catch(_){renderBookCoverPreview(b.coverUrl||'');}
  }else renderBookCoverPreview(b.coverUrl||'');
  document.getElementById('bookDeleteBtn').style.display='none';
  showBookModal();
}
let bookAddMode='manual';
function setBookAddMode(){bookAddMode='manual';}
function searchBookMetadata(){
  const title=document.getElementById('bookTitle')?.value.trim()||'';
  const author=document.getElementById('bookAuthor')?.value.trim()||'';
  const publisher=document.getElementById('bookPublisher')?.value.trim()||'';
  const q=document.getElementById('bookSearchQuery');
  const status=document.getElementById('bookSearchStatus');
  if(!title&&!author&&!publisher){if(status)status.textContent='책 제목, 저자, 출판사 중 하나 이상 입력해 주세요.';return;}
  if(q)q.value=[title,author,publisher].filter(Boolean).join(' - ');
  searchBookOnline({raw:q?.value||'',isIsbn:false,isbn:'',title,author,publisher});
}


async function openBookModal(id){
  const booksView=document.getElementById('viewBooks');if(!booksView||booksView.classList.contains('hide'))return;
  const b=id?loadBooks().find(x=>x.id===id):null;
  document.getElementById('bookModalTitle').textContent=b?'책 수정':'책 추가';document.getElementById('bookId').value=b?.id||'';
  const map={bookTitle:'title',bookAuthor:'author',bookPublisher:'publisher',bookCoverUrl:'coverUrl',bookIsbn:'isbn',bookStatus:'status',bookSource:'source',bookOwnership:'ownership',bookStartDate:'startDate',bookFinishDate:'finishDate',bookGenre:'genre',bookRating:'rating',bookHighlight:'highlight',bookMemo:'memo'};
  Object.entries(map).forEach(([eid,k])=>document.getElementById(eid).value=b?.[k]|| (eid==='bookStatus'?'읽고싶어':''));
  setBookFormatSelection(b?.format||'');
  resetPendingBookCover();
  clearBookSearchUI();
  await loadUploadedBookCoverPreview(b);
  const historyHost=document.getElementById('bookReadingHistoryHost');
  if(historyHost)historyHost.innerHTML=b?renderBookReadingHistory(b):'';
  document.getElementById('bookDeleteBtn').style.display=b?'inline-block':'none';
  showBookModal();
  setBookAddMode('manual');
}
let bookModalHistoryToken='';
let bookModalClosingFromHistory=false;
function showBookModal(){
  const modal=document.getElementById('bookModal');
  if(!modal)return;
  const wasHidden=modal.classList.contains('hide');
  modal.classList.remove('hide');
  if(wasHidden){
    bookModalHistoryToken=`bookModal_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    try{
      history.pushState({...history.state,__routineBookModal:bookModalHistoryToken},'',location.href);
    }catch(_){}
  }
}
function bindBookModalHistory(){
  if(window.__routineBookModalHistoryBound)return;
  window.addEventListener('popstate',()=>{
    const modal=document.getElementById('bookModal');
    if(modal&&!modal.classList.contains('hide')){
      bookModalClosingFromHistory=true;
      modal.classList.add('hide');
      resetPendingBookCover();
      bookModalHistoryToken='';
      setTimeout(()=>{bookModalClosingFromHistory=false;},0);
    }
  });
  window.__routineBookModalHistoryBound=true;
}
function bindBookModalBackdrop(){
  const modal=document.getElementById('bookModal');
  if(modal&&!modal.dataset.backdropBound){
    modal.addEventListener('click',e=>{if(e.target===modal)closeBookModal();});
    modal.dataset.backdropBound='1';
  }
}
function closeBookModal(){
  const modal=document.getElementById('bookModal');
  if(!modal||modal.classList.contains('hide'))return;
  modal.classList.add('hide');
  resetPendingBookCover();
  const token=bookModalHistoryToken;
  bookModalHistoryToken='';
  if(!bookModalClosingFromHistory&&token&&history.state?.__routineBookModal===token){
    history.back();
  }
}
async function saveBook(){
  autoFillBookReadingDates();
  const title=document.getElementById('bookTitle').value.trim();if(!title){appAlert('책 제목을 입력해 주세요.');return;}
  const id=document.getElementById('bookId').value||`book_${Date.now()}`;const books=loadBooks();const old=books.find(x=>x.id===id)||{id};
  const val=e=>document.getElementById(e).value.trim();

  let customCover=Boolean(old.customCover);
  if(pendingBookCoverRemove){
    try{await deleteBookCoverBlob(id);}catch(_){}
    customCover=false;
  }else if(pendingBookCoverBlob){
    try{
      await putBookCoverBlob(id,pendingBookCoverBlob);
      customCover=true;
    }catch(e){
      appAlert('표지 이미지 저장에 실패했어요. 책 정보는 저장하지만 직접 업로드한 표지는 적용되지 않습니다.');
      customCover=false;
    }
  }

  Object.assign(old,{title,author:val('bookAuthor'),publisher:val('bookPublisher'),coverUrl:val('bookCoverUrl'),isbn:val('bookIsbn'),status:val('bookStatus'),format:val('bookFormat'),source:val('bookSource'),ownership:val('bookOwnership'),startDate:val('bookStartDate'),finishDate:val('bookFinishDate'),genre:val('bookGenre'),detail:String(old.detail||''),rating:val('bookRating'),highlight:val('bookHighlight'),memo:val('bookMemo'),customCover});
  const i=books.findIndex(x=>x.id===id);if(i>=0)books[i]=old;else books.push(old);
  saveBooks(books);
  resetPendingBookCover();
  closeBookModal();
  renderBooks();
}
async function deleteBook(){
  const id=document.getElementById('bookId').value;if(!id||!await appConfirm('이 책을 목록에서 삭제할까요? 날짜별 독서기록은 유지됩니다.'))return;
  saveBooks(loadBooks().filter(x=>x.id!==id));
  try{await deleteBookCoverBlob(id);}catch(_){}
  resetPendingBookCover();
  closeBookModal();
  renderBooks();
}
function addReadingLog(dateKey,bookId,minutes,memo=''){
  const all=loadReadingLogs(),rows=Array.isArray(all[dateKey])?all[dateKey]:[],i=rows.findIndex(x=>x.bookId===bookId);
  if(i>=0){rows[i].minutes=(Number(rows[i].minutes)||0)+minutes;if(memo)rows[i].memo=memo;}
  else rows.push({bookId,minutes,memo,loggedAt:new Date().toISOString()});
  all[dateKey]=rows;saveReadingLogs(all);
}

function linkPendingReading(bookId){if(!pendingReadingTimer)return;addReadingLog(pendingReadingTimer.dateKey,bookId,pendingReadingTimer.minutes);closeReadingBookModal();renderLifeCalendar();}
function closeReadingBookModal(){document.getElementById('readingBookModal').classList.add('hide');pendingReadingTimer=null;}
function loadLifeRoutines(){
  if(localStorage.getItem(ROUTINE_LAYOUT_V2_KEY)!=='done'){
    const initial=lifeClone(LIFE_DEFAULT_ROUTINES);
    localStorage.setItem(LIFE_ROUTINES_KEY,JSON.stringify(initial));
    localStorage.setItem(LEGACY_MIGRATION_KEY,'done');
    localStorage.setItem(ROUTINE_LAYOUT_V2_KEY,'done');
    return initial;
  }
  try{
    const saved=JSON.parse(localStorage.getItem(LIFE_ROUTINES_KEY)||"null");
    if(Array.isArray(saved)) return saved;
  }catch(e){}
  const initial=lifeClone(LIFE_DEFAULT_ROUTINES);
  localStorage.setItem(LIFE_ROUTINES_KEY,JSON.stringify(initial));
  return initial;
}
function saveLifeRoutines(list){_lrVal=null;localStorage.setItem(LIFE_ROUTINES_KEY,JSON.stringify(list));}
let _lrRaw=null,_lrVal=null;
const MEAL_CLASSIFICATION_V1_KEY="mealClassification_v1";
function applyMealClassificationV1(){
  if(localStorage.getItem(MEAL_CLASSIFICATION_V1_KEY)==='done')return;
  const list=loadLifeRoutines();
  list.forEach(r=>{
    if(r.isMeal!==undefined)return;
    r.isMeal=!!(r.type==='free'&&['breakfast','lunch','evening'].includes(r.block)&&/식사|아침|점심|저녁/.test(String(r.name||'')));
  });
  saveLifeRoutines(list);
  localStorage.setItem(MEAL_CLASSIFICATION_V1_KEY,'done');
}


function applyRoutineSemanticsV3(){
  if(localStorage.getItem(ROUTINE_SEMANTICS_V3_KEY)==='done')return;
  const list=loadLifeRoutines();
  const breakfast=list.find(r=>r.id==='breakfast_meal');
  if(breakfast){
    breakfast.name='아침식사';
    breakfast.type='free';
    breakfast.target=null;
    breakfast.unit='';
    breakfast.defaultNote='';
  }
  saveLifeRoutines(list);
  localStorage.setItem(ROUTINE_SEMANTICS_V3_KEY,'done');
}

function applyFreeTimeSemanticsV4(){
  if(localStorage.getItem(ROUTINE_SEMANTICS_V4_KEY)==='done')return;
  const list=loadLifeRoutines();
  const updates={
    free_read:{type:'time',target:null,unit:'분',defaultNote:''},
    free_knit:{type:'time',target:null,unit:'분',defaultNote:''},
    free_rope:{type:'check',target:null,unit:'',defaultNote:''},
    free_english:{type:'check',target:null,unit:'',defaultNote:''},
    free_japanese:{type:'check',target:null,unit:'',defaultNote:''},
    free_pole:{type:'check',target:null,unit:'',defaultNote:''},
    free_walk:{type:'time',target:null,unit:'분',defaultNote:''},
    free_boardgame:{type:'free',target:null,unit:'',defaultNote:''},
    free_rest:{type:'check',target:null,unit:'',defaultNote:''}
  };
  list.forEach(r=>{
    const u=updates[r.id];if(!u)return;
    r.type=u.type;r.target=u.target;r.unit=u.unit;r.defaultNote=u.defaultNote;r.maxDuration=null;
  });
  saveLifeRoutines(list);
  localStorage.setItem(ROUTINE_SEMANTICS_V4_KEY,'done');
}

function applyRoutineCleanupV5(){
  if(localStorage.getItem(ROUTINE_CLEANUP_V5_KEY)==='done')return;
  let list=loadLifeRoutines();
  const canonical=list.find(r=>r.id==='thu_rope');
  if(canonical){
    canonical.name='줄넘기';canonical.icon='🪢';canonical.type='check';canonical.block='evening';
    canonical.recurrence='days';canonical.days=[4];canonical.target=null;canonical.unit='';
    canonical.enabled=true;canonical.order=130;
  }
  const duplicates=list.filter(r=>{
    if(r.id==='thu_rope'||r.id==='free_rope')return false;
    const name=String(r.name||'').replace(/\s+/g,'').toLowerCase();
    return (name==='줄넘기'||name==='jumprope')&&r.block==='evening'&&r.recurrence==='days'&&Array.isArray(r.days)&&r.days.includes(4);
  });
  if(duplicates.length&&canonical){
    const duplicateIds=new Set(duplicates.map(r=>r.id));
    const all=loadLifeLogs();
    Object.keys(all).forEach(k=>{
      const rows=Array.isArray(all[k])?all[k]:[];
      const dupRows=rows.filter(x=>duplicateIds.has(x.routineId));
      if(!dupRows.length)return;
      let target=rows.find(x=>x.routineId==='thu_rope');
      if(!target){target={...dupRows[0],routineId:'thu_rope'};rows.push(target);}
      else{
        target.completed=true;
        const extra=dupRows.reduce((sum,x)=>sum+(Number(x.duration)||0),0);
        if(extra>0)target.duration=(Number(target.duration)||0)+extra;
        if(!target.memo){const memo=dupRows.map(x=>x.memo||'').find(Boolean);if(memo)target.memo=memo;}
      }
      all[k]=rows.filter(x=>!duplicateIds.has(x.routineId));
    });
    saveLifeLogs(all);
    list=list.filter(r=>!duplicateIds.has(r.id));
  }
  saveLifeRoutines(list);
  localStorage.setItem(ROUTINE_CLEANUP_V5_KEY,'done');
}

let _llRaw=null,_llVal=null;
function loadLifeLogs(){
  let raw;try{raw=localStorage.getItem(LIFE_LOGS_KEY)||"{}";}catch(e){return {};}
  if(_llVal&&raw===_llRaw)return _llVal;
  let v;try{v=JSON.parse(raw)||{};}catch(e){v={};}
  _llRaw=raw;_llVal=v;Promise.resolve().then(()=>{_llVal=null;});return v;
}
function saveLifeLogs(v){_llVal=null;localStorage.setItem(LIFE_LOGS_KEY,JSON.stringify(v));}
function lifeLogKey(){return activeDateKey || getLocalDateKey(new Date());}
function getLifeDayLogs(){const all=loadLifeLogs();return Array.isArray(all[lifeLogKey()])?all[lifeLogKey()]:[];}
function setLifeDayLogs(logs){const all=loadLifeLogs();all[lifeLogKey()]=logs;saveLifeLogs(all);}
function normalizeSchedule(definition,options={allowFree:false}){
  const d=definition||{},allowFree=options?.allowFree===true;
  const cleanDays=v=>[...new Set((Array.isArray(v)?v:[]).map(Number).filter(x=>Number.isInteger(x)&&x>=0&&x<=6))];
  const every=v=>{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>0?n:1;};
  const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''));
  if(d.schedule&&typeof d.schedule==='object'){
    const raw=d.schedule,kind=['daily','weekdays','intervalWeeks','intervalMonths','free'].includes(raw.kind)?raw.kind:'daily';
    if(kind==='free'&&!allowFree)return {kind:'daily',days:[],every:1,anchorDate:''};
    return {kind,days:cleanDays(raw.days),every:every(raw.every),anchorDate:validDate(raw.anchorDate)?raw.anchorDate:''};
  }
  if(d.recurrence==='free'&&allowFree)return {kind:'free',days:[],every:1,anchorDate:''};
  if(d.recurrence==='weekday')return {kind:'weekdays',days:[1,2,3,4,5],every:1,anchorDate:''};
  if(d.recurrence==='weekend')return {kind:'weekdays',days:[0,6],every:1,anchorDate:''};
  if(d.recurrence==='days')return {kind:'weekdays',days:cleanDays(d.days),every:1,anchorDate:''};
  return {kind:'daily',days:[],every:1,anchorDate:''};
}
function scheduleDateParts(dateKey){
  const m=String(dateKey||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return null;
  const y=Number(m[1]),mo=Number(m[2]),day=Number(m[3]),d=new Date(y,mo-1,day);
  if(d.getFullYear()!==y||d.getMonth()!==mo-1||d.getDate()!==day)return null;
  return {y,mo,day,date:d};
}
function scheduleMonthLastDay(y,mo){return new Date(y,mo,0).getDate();}
function scheduleMondayIndex(date){const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());const shift=(d.getDay()+6)%7;d.setDate(d.getDate()-shift);return Math.floor(d.getTime()/86400000);}
function scheduleApplies(definition,dateKey,options={allowFree:false}){
  if(definition?.enabled===false)return false;
  const target=scheduleDateParts(dateKey);if(!target)return false;
  const s=normalizeSchedule(definition,options);
  if(s.kind==='free')return options?.allowFree===true;
  if(s.kind==='daily')return true;
  if(s.kind==='weekdays')return s.days.includes(target.date.getDay());
  const anchor=scheduleDateParts(s.anchorDate);if(!anchor)return false;
  if(s.kind==='intervalWeeks'){
    const weekDiff=Math.floor((scheduleMondayIndex(target.date)-scheduleMondayIndex(anchor.date))/7);
    return weekDiff>=0&&weekDiff%s.every===0&&s.days.includes(target.date.getDay());
  }
  if(s.kind==='intervalMonths'){
    if(target.date<anchor.date)return false;
    const monthDiff=(target.y-anchor.y)*12+(target.mo-anchor.mo);
    if(monthDiff<0||monthDiff%s.every!==0)return false;
    const wanted=Math.min(anchor.day,scheduleMonthLastDay(target.y,target.mo));
    return target.day===wanted;
  }
  return true;
}
function lifeRoutineHasRecordOnDate(r,dateKey){
  if(!r||!dateKey)return false;
  const logs=Array.isArray(loadLifeLogs()[dateKey])?loadLifeLogs()[dateKey]:[];
  if(logs.some(x=>x.routineId===r.id&&calendarRoutineLogIsRecorded(x)))return true;
  if(r.legacyKey){const s=getStateForKey(dateKey);return !!s.checks?.[r.legacyKey];}
  return false;
}
function dailyCareShouldShowOnDate(def,dateKey){
  if(!def||def.enabled===false)return false;
  return scheduleApplies(def,dateKey)||dailyCareStoredPoint(def,dateKey).recorded;
}
function lifeDayFromKey(k){return parseDateKeyLocal(k).getDay();}
function legacyRoutineChecked(r){
  if(!r?.legacyKey) return null;
  const dayState=getStateForKey(lifeLogKey());
  return !!dayState.checks?.[r.legacyKey];
}
function lifeDone(rid){
  const r=loadLifeRoutines().find(x=>x.id===rid);
  if(r?.legacyKey) return legacyRoutineChecked(r);
  return getLifeDayLogs().some(x=>x.routineId===rid&&x.partial!==true);
}
function countMetaText(r,log){
  const u=r.unit||'개',v=Number(log?.value)||0,t=Number(r.target)||0;
  if(!log)return t?`목표 ${t}${u}`:'';
  return t?`${v} / ${t}${u}`:`${v}${u}`;
}
function freeTypeIcon(r){
  if(r?.type==='time')return '◷';
  if(r?.type==='free')return '✎';
  return '○';
}
function freeTypeIconClass(r){
  if(r?.type==='time')return 'time';
  if(r?.type==='free')return 'free';
  return 'check';
}
function freeDisplayMeta(r){
  const running=timerElapsedForRoutine(r.id);
  if(running)return running;
  const lg=getLifeDayLogs().find(x=>x.routineId===r.id);
  if(r.type==='count')return countMetaText(r,lg);
  if(r.type==='time'&&lg&&Number(lg.duration)>0)return formatDurationMin(lg.duration);
  return '';
}
function lifeMeta(r){
  const run=timerElapsedForRoutine(r.id);if(run)return run;
  const a=[];const log=getLifeDayLogs().find(x=>x.routineId===r.id);
  if(r.type==='free'){
    const note=(log?.memo||r.defaultNote||'').trim();if(note)a.push(note);
    if(isMealFreeRoutine(r)&&log)mealLogIds(log).forEach(id=>{const d=dailyCareDef(id)||{};a.push(`${d.name||id} ${formatDailyCareNumber(mealItemValue(log,id))}${d.unit||''}`);});
  }else if(r.type==='count'){const t=countMetaText(r,log);if(t)a.push(t);
  }else if(log&&Number(log.duration)>0)a.push(`기록 ${formatDurationMin(log.duration)}`);
  else if(r.type==='time'&&r.target)a.push(`목표 ${r.target}${r.unit||'분'}`);
  else if(r.type==='number'&&r.target)a.push(`${r.target}${r.unit||''}`);
  return a.join(' · ');
}

function openCountInput(id,dateKey){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const k=dateKey||lifeLogKey(),log=(loadLifeLogs()[k]||[]).find(x=>x.routineId===id);
  const u=r.unit||'개',t=Number(r.target)||0,cur=Number(log?.value)||0;
  openRoutineInputSheet({mode:'count',id,title:r.name,hint:`${t?`목표 ${t}${u} · `:''}지금까지 ${cur}${u}`,value:cur||'',unit:u,target:t,dateKey:k,calendarEdit:!!dateKey});
}
function addCountChip(n){
  const el=document.getElementById('routineInputValue');if(!el)return;
  el.value=String((Number(el.value)||0)+Number(n||0));el.focus();
}
function recordFreeRoutine(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const logs=getLifeDayLogs(),idx=logs.findIndex(x=>x.routineId===id);
  const existing=idx>=0?(logs[idx].memo||''):'';
  openRoutineInputSheet({
    mode:'free',id,title:r.name,hint:'오늘의 기록',
    value:existing||r.defaultNote||''
  });
}
async function toggleLifeRoutine(id){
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
}


function loadActivityTimer(){
  try{return JSON.parse(localStorage.getItem(ACTIVITY_TIMER_KEY)||"null");}catch(e){return null;}
}
function saveActivityTimer(v){
  if(v) localStorage.setItem(ACTIVITY_TIMER_KEY,JSON.stringify(v));
  else localStorage.removeItem(ACTIVITY_TIMER_KEY);
}
function isTimerRunningFor(id){
  const t=loadActivityTimer();return !!(t&&t.routineId===id&&t.startedAt);
}
function startActivityTimer(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const current=loadActivityTimer();
  if(current&&current.startedAt){
    const cr=loadLifeRoutines().find(x=>x.id===current.routineId);
    appAlert(`${cr?.name||'다른 활동'} 타이머가 이미 진행 중이에요.`);
    return;
  }
  saveActivityTimer({routineId:id,startedAt:new Date().toISOString(),dateKey:lifeLogKey()});
  renderActivityTimerBanner();renderLifeGuide();
}
function stopActivityTimer(){
  const t=loadActivityTimer();if(!t||!t.startedAt)return;
  const end=new Date(),start=new Date(t.startedAt);
  const elapsedMs=Math.max(0,end.getTime()-start.getTime());
  const minutes=Math.round(elapsedMs/6000)/10;
  if(minutes<=0){saveActivityTimer(null);renderActivityTimerBanner();renderLifeGuide();return;}
  const key=t.dateKey||lifeLogKey();
  const all=loadLifeLogs();const logs=Array.isArray(all[key])?all[key]:[];
  const idx=logs.findIndex(x=>x.routineId===t.routineId);
  if(idx>=0){
    logs[idx].completed=true;
    logs[idx].duration=Math.round(((Number(logs[idx].duration)||0)+minutes)*10)/10;
    logs[idx].loggedAt=end.toISOString();
  }else{
    logs.push({routineId:t.routineId,completed:true,value:null,duration:minutes,memo:'',loggedAt:end.toISOString()});
  }
  all[key]=logs;saveLifeLogs(all);saveActivityTimer(null);
  const finishedRoutine=loadLifeRoutines().find(x=>x.id===t.routineId);
  renderActivityTimerBanner();renderLifeGuide();renderLifeCalendar();
  if(t.routineId==='free_read'||finishedRoutine?.name==='독서')chooseBookForReadingTimer(key,minutes);
}
async function cancelActivityTimer(){
  if(!loadActivityTimer())return;
  if(!await appConfirm('진행 중인 타이머를 취소할까요? 기록은 저장되지 않아요.'))return;
  saveActivityTimer(null);renderActivityTimerBanner();renderLifeGuide();
}
async function manualActivityDuration(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const k=lifeLogKey();
  const all=loadLifeLogs();
  const logs=Array.isArray(all[k])?all[k]:[];
  let idx=logs.findIndex(x=>x.routineId===id);
  const current=idx>=0?(Number(logs[idx].duration)||0):0;
  const raw=await appPrompt(`${r.name} 시간을 분 단위로 입력하세요.\n0을 입력하면 오늘 기록이 삭제됩니다.`,current||'');
  if(raw===null)return;
  const minutes=Number(raw);
  if(!Number.isFinite(minutes)||minutes<0){appAlert('0 이상의 숫자를 입력해 주세요.');return;}

  if(minutes===0){
    if(idx>=0)logs.splice(idx,1);
    if(logs.length)all[k]=logs;else delete all[k];
    saveLifeLogs(all);
    const timer=loadActivityTimer();
    if(timer&&(timer.dateKey||lifeLogKey())===k&&timer.routineId===id){
      saveActivityTimer(null);
      renderActivityTimerBanner();
    }
    renderLifeGuide();renderLifeCalendar();renderRecordDashboard();
    return;
  }

  if(idx<0){
    logs.push({routineId:id,completed:true,value:null,duration:minutes,memo:'',loggedAt:new Date().toISOString()});
  }else{
    logs[idx].completed=true;
    logs[idx].duration=minutes;
    logs[idx].loggedAt=new Date().toISOString();
  }
  all[k]=logs;
  saveLifeLogs(all);
  renderLifeGuide();renderLifeCalendar();renderRecordDashboard();
}
function formatDurationMin(mins){
  const totalSeconds=Math.max(0,Math.round((Number(mins)||0)*60));
  const h=Math.floor(totalSeconds/3600),m=Math.floor((totalSeconds%3600)/60),s=totalSeconds%60;
  if(h)return `${h}시간 ${m}분${s?` ${s}초`:''}`;
  if(m)return `${m}분${s?` ${s}초`:''}`;
  return `${s}초`;
}
function formatTimerElapsed(mins){
  const totalSeconds=Math.max(0,Math.floor((Number(mins)||0)*60));
  const h=Math.floor(totalSeconds/3600),m=Math.floor((totalSeconds%3600)/60),s=totalSeconds%60;
  return h?`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function timerElapsedForRoutine(id){
  const t=loadActivityTimer();
  if(!t||!t.startedAt||t.routineId!==id)return '';
  return formatTimerElapsed((Date.now()-new Date(t.startedAt).getTime())/60000);
}

function renderActivityTimerBanner(){
  const el=document.getElementById('activityTimerBanner'),floatEl=document.getElementById('activityTimerFloat');
  const t=loadActivityTimer();
  if(!t||!t.startedAt){
    if(el){el.classList.add('hide');el.innerHTML='';}
    if(floatEl){floatEl.classList.add('hide');floatEl.innerHTML='';floatEl.removeAttribute('onclick');floatEl.removeAttribute('onkeydown');floatEl.removeAttribute('role');floatEl.removeAttribute('tabindex');}
    return;
  }
  const r=loadLifeRoutines().find(x=>x.id===t.routineId);
  const clock=formatTimerElapsed(Math.max(0,(Date.now()-new Date(t.startedAt).getTime())/60000));
  if(el){
    el.classList.remove('hide');
    el.innerHTML=`<div class="activityTimerMain"><div class="activityTimerName">⟪timer⟫ ${escapeLife(r?.name||'활동 진행 중')}</div><div class="activityTimerElapsed">${clock} 진행 중</div></div><div style="display:flex;gap:6px"><button class="activityTimerStop" onclick="cancelActivityTimer()">취소</button><button class="activityTimerStop" onclick="stopActivityTimer()">종료</button></div>`;
  }
  if(floatEl){
    floatEl.classList.remove('hide');
    floatEl.setAttribute('role','button');
    floatEl.setAttribute('tabindex','0');
    floatEl.setAttribute('onclick','openRunningTimerActions()');
    floatEl.setAttribute('onkeydown',"if(event.key==='Enter'||event.key===' '){event.preventDefault();openRunningTimerActions()}");
    floatEl.innerHTML=`<span>⟪timer⟫ ${escapeLife(r?.name||'활동')}</span><span>${clock}</span>`;
  }
}
const SNACK_RECORDS_KEY="snackRecords_v1";
function loadSnackRecords(){try{return JSON.parse(localStorage.getItem(SNACK_RECORDS_KEY)||"{}")||{};}catch(e){return {};}}
function saveSnackRecords(v){localStorage.setItem(SNACK_RECORDS_KEY,JSON.stringify(v));}
function openSnackRecord(dateKey=lifeLogKey(),index=null){
  const rows=loadSnackRecords()[dateKey]||[],old=index===null?null:rows[index];
  openRoutineInputSheet({
    mode:'snack',
    title:index===null?snackBtn().name:snackBtn().name+' 수정',
    hint:index===null?'먹은 간식을 간단히 적어주세요.':'내용과 시간을 수정할 수 있어요.',
    dateKey,index,
    value:old?.text||'',label:old?(old.label||''):(snackBtn().name!=='간식'?snackBtn().name:''),
    calendarEdit:index!==null
  });
}
function loadDailyNotes(){try{return JSON.parse(localStorage.getItem(DAILY_NOTES_KEY)||"{}")||{};}catch(e){return {};}}
function saveDailyNotes(v){localStorage.setItem(DAILY_NOTES_KEY,JSON.stringify(v));}
function saveTodayNote(){
  const el=document.getElementById('todayNote');if(!el)return;
  const notes=loadDailyNotes();const k=lifeLogKey();const v=el.value;
  if(v.trim()) notes[k]=v; else delete notes[k];
  saveDailyNotes(notes);
}
async function resetDayRecords(){
  const k=lifeLogKey();
  if(!await appConfirm(`${k}\n\n이 날짜에 기록한 루틴, FREE TIME, DAILY CARE, 오늘 한 줄을 모두 초기화할까요?\n루틴 설정과 다른 날짜 기록은 그대로 유지됩니다.`))return;

  const allLogs=loadLifeLogs();
  delete allLogs[k];
  saveLifeLogs(allLogs);

  const notes=loadDailyNotes();
  delete notes[k];
  saveDailyNotes(notes);

  const snacks=loadSnackRecords();
  delete snacks[k];
  saveSnackRecords(snacks);
  try{const ol=loadOneOffLogs();delete ol[k];saveOneOffLogs(ol);const ph=loadDailyPhotos();delete ph[k];saveDailyPhotos(ph);}catch(e){}

  const reading=loadReadingLogs();delete reading[k];saveReadingLogs(reading);

  const careValues=getDailyCareValues();
  delete careValues[k];
  localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(careValues));

  localStorage.removeItem(k);

  const timer=loadActivityTimer();
  if(timer&&timer.dateKey===k)saveActivityTimer(null);

  if(k===activeDateKey)state=getStateForKey(k);

  renderLifeGuide();
  update();
  renderLifeCalendar();
  renderCalendarDetail(k);
}

function renderTodayNote(){
  const el=document.getElementById('todayNote');if(!el)return;
  el.value=loadDailyNotes()[lifeLogKey()]||'';
}
let calendarCursor=new Date(parseDateKeyLocal(getLocalDateKey(new Date())).getFullYear(),parseDateKeyLocal(getLocalDateKey(new Date())).getMonth(),1);
let calendarSelectedKey=getLocalDateKey(new Date());
function pad2(n){return String(n).padStart(2,'0');}
function calendarKey(y,m,d){return `${y}-${pad2(m+1)}-${pad2(d)}`;}
function hasLifeRecord(k){
  if((loadReadingLogs()[k]||[]).length)return true;
  const logs=loadLifeLogs()[k];const note=loadDailyNotes()[k];const snacks=loadSnackRecords()[k]||[];
  if(snacks.length)return true;
  let health=false;try{health=localStorage.getItem(k)!==null;}catch(e){}
  return (Array.isArray(logs)&&logs.length>0)||!!String(note||'').trim()||health;
}

let calendarSearchText='';
let calendarRoutineFilterId=null;
const CALENDAR_ROUTINE_CHIP_LABELS_KEY='calendarRoutineChipLabels_v1';
const CALENDAR_ROUTINE_CHIP_SELECTION_KEY='calendarRoutineChipSelection_v1';
const DEFAULT_CALENDAR_CHIP_KEYS=[
  'breakfast_lemon','free_read','free_walk','free_knit',
  'mon_rope','tue_rope','thu_rope','free_rope',
  'free_japanese','free_boardgame','wed_baha','wed_mask','sat_mask'
];
const CALENDAR_SPECIAL_GROUPS=[
  {key:'special:rope',fallbackName:'줄넘기',routineIds:['mon_rope','tue_rope','thu_rope','free_rope']},
  {key:'special:mask',fallbackName:'팩',routineIds:['wed_mask','sat_mask']}
];

function loadCalendarRoutineChipLabels(){
  try{return JSON.parse(localStorage.getItem(CALENDAR_ROUTINE_CHIP_LABELS_KEY)||'{}')||{};}catch(e){return {};}
}
function saveCalendarRoutineChipLabels(v){
  localStorage.setItem(CALENDAR_ROUTINE_CHIP_LABELS_KEY,JSON.stringify(v||{}));
}
function loadCalendarRoutineChipSelection(){
  try{
    const raw=localStorage.getItem(CALENDAR_ROUTINE_CHIP_SELECTION_KEY);
    if(raw===null)return [...DEFAULT_CALENDAR_CHIP_KEYS];
    const arr=JSON.parse(raw);
    return Array.isArray(arr)?arr:[...DEFAULT_CALENDAR_CHIP_KEYS];
  }catch(e){return [...DEFAULT_CALENDAR_CHIP_KEYS];}
}
function saveCalendarRoutineChipSelectionIds(ids){
  localStorage.setItem(CALENDAR_ROUTINE_CHIP_SELECTION_KEY,JSON.stringify([...new Set(ids)]));
}
function getCalendarSelectableGroups(){
  const routines=loadLifeRoutines().filter(r=>r.enabled!==false);
  const byId=new Map(routines.map(r=>[r.id,r]));
  const used=new Set();
  const groups=[];

  CALENDAR_SPECIAL_GROUPS.forEach(s=>{
    const members=s.routineIds.map(id=>byId.get(id)).filter(Boolean);
    if(!members.length)return;
    members.forEach(r=>used.add(r.id));
    groups.push({...s,routines:members,isSpecial:true});
  });

  const sameName=new Map();
  routines.filter(r=>!used.has(r.id)).forEach(r=>{
    const normalized=String(r.name||'').trim().toLocaleLowerCase('ko-KR')||r.id;
    if(!sameName.has(normalized))sameName.set(normalized,[]);
    sameName.get(normalized).push(r);
  });
  sameName.forEach(members=>{
    const ids=members.map(r=>r.id).sort();
    groups.push({
      key:`auto:${ids.join('|')}`,
      fallbackName:members[0]?.name||'',
      routineIds:ids,
      routines:members,
      isSpecial:false
    });
  });

  return groups.sort((a,b)=>{
    const ar=a.routines?.[0],br=b.routines?.[0];
    const ao=(ar?.block||'').localeCompare(br?.block||'');
    return ao||((ar?.order||0)-(br?.order||0))||getCalendarRoutineGroupName(a).localeCompare(getCalendarRoutineGroupName(b),'ko');
  });
}
function getCalendarSelectedGroups(){
  const selected=new Set(loadCalendarRoutineChipSelection());
  return getCalendarSelectableGroups().filter(g=>g.routineIds.some(id=>selected.has(id)));
}
function getCalendarRoutineGroup(key){
  return getCalendarSelectableGroups().find(g=>g.key===key)||null;
}
function getCalendarRoutineGroupRoutines(group){
  if(!group)return [];
  if(Array.isArray(group.routines))return group.routines;
  const all=loadLifeRoutines();
  return group.routineIds.map(id=>all.find(r=>r.id===id)).filter(Boolean);
}
function getCalendarRoutineGroupName(group){
  if(!group)return '';
  if(group.isSpecial){
    const labels=loadCalendarRoutineChipLabels();
    if(labels[group.key])return labels[group.key];
  }
  const routines=getCalendarRoutineGroupRoutines(group);
  return routines[0]?.name||group.fallbackName||'';
}
function getCalendarRoutineGroupIcon(group){
  return getCalendarRoutineGroupRoutines(group)[0]?.icon||'';
}
function syncCalendarRoutineChipNameOnEdit(id,oldName,newName){
  if(!id||!newName||oldName===newName)return;
  const special=CALENDAR_SPECIAL_GROUPS.find(g=>g.routineIds.includes(id));
  if(!special)return;
  const labels=loadCalendarRoutineChipLabels();
  labels[special.key]=newName;
  saveCalendarRoutineChipLabels(labels);
}
function openCalendarChipSelectModal(){
  const modal=document.getElementById('calendarChipSelectModal');
  const list=document.getElementById('calendarChipSelectList');
  if(!modal||!list)return;
  const selected=new Set(loadCalendarRoutineChipSelection());
  list.innerHTML=getCalendarSelectableGroups().map(group=>{
    const checked=group.routineIds.some(id=>selected.has(id));
    return `<label class="calendarChipSelectItem"><input type="checkbox" name="calendarChipChoice" value="${escapeLife(group.key)}" ${checked?'checked':''}><span>${escapeLife(getCalendarRoutineGroupIcon(group))} ${escapeLife(getCalendarRoutineGroupName(group))}</span></label>`;
  }).join('');
  modal.classList.remove('hide');
}
function closeCalendarChipSelectModal(){
  document.getElementById('calendarChipSelectModal')?.classList.add('hide');
}
function saveCalendarChipSelection(){
  const chosenKeys=[...document.querySelectorAll('input[name="calendarChipChoice"]:checked')].map(x=>x.value);
  const allGroups=getCalendarSelectableGroups();
  const ids=[];
  chosenKeys.forEach(key=>{
    const group=allGroups.find(g=>g.key===key);
    if(group)ids.push(...group.routineIds);
  });
  saveCalendarRoutineChipSelectionIds(ids);
  if(calendarRoutineFilterId&&!getCalendarSelectedGroups().some(g=>g.key===calendarRoutineFilterId)){
    calendarRoutineFilterId=null;
  }
  closeCalendarChipSelectModal();
  renderCalendarSearchControls();
  renderLifeCalendar();
}

function calendarRoutineWasDoneOnDate(routine,dateKey){
  if(!routine)return false;
  const logs=loadLifeLogs()[dateKey]||[];
  if(logs.some(x=>x.routineId===routine.id))return true;
  if(routine.legacyKey){
    try{
      const s=JSON.parse(localStorage.getItem(dateKey)||"{}")||{};
      return !!s.checks?.[routine.legacyKey];
    }catch(e){}
  }
  return false;
}
function calendarRoutineDurationOnDate(routine,dateKey){
  if(!routine||routine.type!=='time')return 0;
  const logs=loadLifeLogs()[dateKey]||[];
  return logs.filter(x=>x.routineId===routine.id).reduce((sum,x)=>sum+(Number(x.duration)||0),0);
}
function calendarRoutineGroupWasDoneOnDate(group,dateKey){
  return getCalendarRoutineGroupRoutines(group).some(r=>calendarRoutineWasDoneOnDate(r,dateKey));
}
function calendarRoutineGroupDurationOnDate(group,dateKey){
  return getCalendarRoutineGroupRoutines(group).reduce((sum,r)=>sum+calendarRoutineDurationOnDate(r,dateKey),0);
}
function calendarRoutineGroupHasTime(group){
  return getCalendarRoutineGroupRoutines(group).some(r=>r.type==='time');
}
function calendarDateMatchesText(dateKey,rawQuery){
  const q=String(rawQuery||'').trim().toLowerCase();
  if(!q)return true;
  const routines=loadLifeRoutines();
  const logs=loadLifeLogs()[dateKey]||[];
  const note=String(loadDailyNotes()[dateKey]||'');
  const parts=[note];

  for(const log of logs){
    const r=routines.find(x=>x.id===log.routineId);
    if(r)parts.push(r.name||'',r.icon||'');
    if(log.memo)parts.push(log.memo);
    if(log.value!==null&&log.value!==undefined)parts.push(String(log.value));
  }

  try{
    const s=JSON.parse(localStorage.getItem(dateKey)||"{}")||{};
    if(s.checks){
      routines.filter(r=>r.legacyKey&&s.checks[r.legacyKey]).forEach(r=>parts.push(r.name||'',r.icon||''));
    }
  }catch(e){}

  return parts.join(' ').toLowerCase().includes(q);
}
function calendarDateMatchesFilter(dateKey){
  if(calendarRoutineFilterId){
    return calendarRoutineGroupWasDoneOnDate(getCalendarRoutineGroup(calendarRoutineFilterId),dateKey);
  }
  if(calendarSearchText.trim())return calendarDateMatchesText(dateKey,calendarSearchText);
  return null;
}
function setCalendarTextSearch(value){
  calendarSearchText=String(value||'');
  if(calendarSearchText.trim())calendarRoutineFilterId=null;
  renderCalendarSearchControls();
  renderLifeCalendar();
}

function clearCalendarSearch(){
  calendarSearchText='';
  calendarRoutineFilterId=null;
  const input=document.getElementById('calendarSearchInput');if(input)input.value='';
  renderCalendarSearchControls();
  renderLifeCalendar();
}
function calendarSummaryPeriod(group,start,end){
  let days=0,totalMinutes=0;
  const d=new Date(start.getFullYear(),start.getMonth(),start.getDate());
  while(d<=end){
    const k=getLocalDateKey(d);
    if(calendarRoutineGroupWasDoneOnDate(group,k)){
      days++;
      totalMinutes+=calendarRoutineGroupDurationOnDate(group,k);
    }
    d.setDate(d.getDate()+1);
  }
  return {days,totalMinutes};
}
function getCalendarRoutineGroupSummary(group){
  if(!group)return null;
  const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth();
  const monthStart=new Date(y,m,1),monthEnd=new Date(y,m+1,0);
  const yearStart=new Date(y,0,1),yearEnd=new Date(y,11,31);
  return {
    month:calendarSummaryPeriod(group,monthStart,monthEnd),
    year:calendarSummaryPeriod(group,yearStart,yearEnd),
    yearValue:y,
    monthValue:m+1
  };
}
function formatCalendarSummaryDuration(mins){
  const n=Math.max(0,Math.round(Number(mins)||0));
  const h=Math.floor(n/60),m=n%60;
  if(h&&m)return `${h}시간 ${m}분`;
  if(h)return `${h}시간`;
  return `${m}분`;
}
function renderCalendarSearchControls(){
  const chips=document.getElementById('calendarRoutineChips');
  const summary=document.getElementById('calendarRoutineSummary');
  const clear=document.getElementById('calendarSearchClear');
  if(clear)clear.classList.toggle('hide',!calendarSearchText.trim()&&!calendarRoutineFilterId);

  if(chips){
    chips.innerHTML=getCalendarSelectedGroups().map(group=>{
      const name=getCalendarRoutineGroupName(group);
      const icon=getCalendarRoutineGroupIcon(group);
      return `<button class="calendarRoutineChip ${calendarRoutineFilterId===group.key?'on':''}" onclick="setCalendarRoutineFilter('${group.key}')">${escapeLife(icon)} ${escapeLife(name)}</button>`;
    }).join('');
  }

  if(!summary)return;
  const group=calendarRoutineFilterId?getCalendarRoutineGroup(calendarRoutineFilterId):null;
  if(!group){
    summary.classList.add('hide');summary.innerHTML='';return;
  }
  const s=getCalendarRoutineGroupSummary(group);
  const hasTime=calendarRoutineGroupHasTime(group);
  const monthExtra=hasTime?` · 총 ${formatCalendarSummaryDuration(s.month.totalMinutes)}`:'';
  const yearExtra=hasTime?` · 총 ${formatCalendarSummaryDuration(s.year.totalMinutes)}`:'';
  summary.innerHTML=`<div class="calSummaryName">${escapeLife(getCalendarRoutineGroupIcon(group))} ${escapeLife(getCalendarRoutineGroupName(group))}</div>
    <div class="calSummaryLine">${s.monthValue}월 ${s.month.days}일${monthExtra}</div>
    <div class="calSummaryLine">${s.yearValue}년 ${s.year.days}일${yearExtra}</div>`;
  summary.classList.remove('hide');
}

function renderLifeCalendar(){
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
}
function moveCalendarMonth(delta){calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+delta,1);calendarSelectedKey=calendarKey(calendarCursor.getFullYear(),calendarCursor.getMonth(),1);renderLifeCalendar();}
function calendarGoToday(){const d=new Date();calendarCursor=new Date(d.getFullYear(),d.getMonth(),1);calendarSelectedKey=getLocalDateKey(d);renderLifeCalendar();}
function selectCalendarDate(k){calendarSelectedKey=k;renderLifeCalendar();}
function refreshCalendarAfterEdit(k){
  renderLifeGuide();renderLifeCalendar();renderRecordDashboard();renderCalendarDetail(k);
}
function editCalendarRoutineRecord(k,id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const all=loadLifeLogs(),logs=Array.isArray(all[k])?all[k]:[];
  const log=logs.find(x=>x.routineId===id);
  if(!log)return;
  if(r.type==='time'){
    openRoutineInputSheet({
      mode:'time',timeMode:'replace',id,title:r.name,
      hint:`${k} 기록 수정`,value:Number(log.duration)||'',dateKey:k,calendarEdit:true
    });
    return;
  }
  if(r.type==='free'){
    openRoutineInputSheet({
      mode:'free',id,title:r.name,
      hint:`${k} 기록 수정`,value:log.memo||'',dateKey:k,calendarEdit:true
    });
    return;
  }
  if(r.type==='count'){openCountInput(id,k);return;}
  if(r.type==='number'){
    openRoutineInputSheet({
      mode:'number',id,title:r.name,
      hint:`${k} 기록 수정`,value:log.value??'',unit:r.unit||'',dateKey:k,calendarEdit:true
    });
    return;
  }
  showRoutineActionSheet(r.name,[
    {label:'체크 해제',kind:'danger',run:()=>removeCalendarCheckRecord(k,id)}
  ]);
}
function removeCalendarCheckRecord(k,id){
  const all=loadLifeLogs(),logs=(Array.isArray(all[k])?all[k]:[]).filter(x=>x.routineId!==id);
  if(logs.length)all[k]=logs;else delete all[k];
  saveLifeLogs(all);refreshCalendarAfterEdit(k);
}
function editCalendarDailyNote(k){
  const note=loadDailyNotes()[k]||'';
  openRoutineInputSheet({
    mode:'dailyNote',id:'__daily_note__',title:'오늘 한 줄',
    hint:`${k} 기록 수정`,value:note,dateKey:k,calendarEdit:true
  });
}
function calendarMealSummary(k,routines,logs){
  const labels={breakfast:'아침',lunch:'점심',evening:'저녁'};
  const rows=[];
  routines.filter(isMealFreeRoutine).forEach(r=>{
    const log=logs.find(x=>x.routineId===r.id);
    const memo=String(log?.memo||'').trim();if(!memo&&!log?.mealTime&&!log?.place)return;
    const label=String(r.calendarLabel||'').trim()||labels[r.block]||'식사';
    const when=[log?.place||'',log?.mealTime||''].filter(Boolean).join(' | ');
    rows.push(`<button type="button" class="calMealRow" onclick="editCalendarRoutineRecord('${k}','${r.id}')"><span class="calMealLabel">${escapeLife(label)}</span><span class="calMealText">${escapeLife(memo)}</span>${when?`<span class="calMealWhen">${escapeLife(when)}</span>`:''}</button>`);
  });
  const snacks=loadSnackRecords()[k]||[];
  snacks.forEach((x,i)=>{
    const text=String(x?.text||'').trim();if(!text)return;
    rows.push(`<button type="button" class="calMealRow" onclick="openSnackRecord('${k}',${i})"><span class="calMealLabel">${escapeLife(x?.label||'간식')}</span><span class="calMealText">${escapeLife(text)}</span></button>`);
  });
  return rows.length?`<div class="calInfoCard"><h4 class="rc-section-title">MEALS</h4><div class="calMealSummary">${rows.join('')}</div></div>`:'';
}

function calendarDayBlockLabel(block){
  return lifeBlockName(block)||String(block||'').toUpperCase();
}
function calendarRoutineLogIsRecorded(log){
  if(!log)return false;
  if(log.partial===true)return false;
  return log.completed===true||log.done===true||Number(log.duration)>0||
    (log.value!==null&&log.value!==undefined&&String(log.value).trim()!=='')||
    String(log.memo||'').trim()!=='';
}
function calendarRoutineDetailText(r,log){
  if(!log)return '';
  if(r.type==='time'&&Number(log.duration)>0)return formatDurationMin(Number(log.duration));
  if(r.type==='number'&&log.value!==null&&log.value!==undefined&&String(log.value).trim()!=='')return `${log.value}${r.unit||''}`;
  if(r.type==='free'&&String(log.memo||'').trim())return String(log.memo).trim();
  if(r.type==='count')return countMetaText(r,log);
  return '';
}
function calendarDaySleepRecord(dateKey){
  const s=getStateForKey(dateKey);
  let start=s?.sleepStartAt||null,end=s?.sleepEndAt||null,minutes=Number(s?.sleepMinutes);
  const raw=readDailyCareMetricValue(dateKey,'sleep');
  if((!Number.isFinite(minutes)||minutes<=0)&&raw&&typeof raw==='object'){
    const n=Number(raw.minutes);if(Number.isFinite(n)&&n>0)minutes=n;
    if(!start&&raw.start){
      const base=parseDateKeyLocal(dateKey);
      const [hh,mm]=String(raw.start).split(':').map(Number);
      if(Number.isFinite(hh)&&Number.isFinite(mm)){base.setHours(hh,mm,0,0);start=base.toISOString();}
    }
    if(!end&&raw.end&&start){
      const st=new Date(start),[hh,mm]=String(raw.end).split(':').map(Number);
      const ed=new Date(st);ed.setHours(hh,mm,0,0);if(ed<=st)ed.setDate(ed.getDate()+1);end=ed.toISOString();
    }
  }
  if(!Number.isFinite(minutes)||minutes<=0)minutes=null;
  let bed=null;
  if(start){
    const d=new Date(start);
    if(!Number.isNaN(d.getTime()))bed=d.getHours()*60+d.getMinutes();
  }
  if(bed===null&&end&&minutes){
    const d=new Date(end);
    if(!Number.isNaN(d.getTime())){
      const wake=d.getHours()*60+d.getMinutes();
      bed=(wake-minutes)%1440;if(bed<0)bed+=1440;
    }
  }
  return {bed,dur:minutes};
}
function calendarDayWeightValue(dateKey){
  const direct=readDailyCareMetricValue(dateKey,'weight');
  if(direct!==null&&direct!==undefined&&direct!==''){
    const n=Number(direct);if(Number.isFinite(n))return n;
  }
  const s=getStateForKey(dateKey);
  const vals=[s?.weight1,s?.weight2].filter(v=>v!==null&&v!==undefined&&String(v).trim()!=='').map(Number).filter(Number.isFinite);
  if(!vals.length)return null;
  return Math.round((vals.reduce((a,b)=>a+b,0)/vals.length)*10)/10;
}
function calendarDayMeasurementSummary(dateKey){
  return calendarDayDailyCareItems(dateKey).numeric.map(x=>`${x.name} ${formatDailyCareNumber(x.value)}${x.unit||''}`);
}
function calendarDayDailyCareItems(dateKey){
  const defs=loadDailyCareDefinitions().map(normalizeDailyCareDefinition).filter(d=>d.enabled!==false&&(scheduleApplies(d,dateKey)||dailyCareStoredPoint(d,dateKey).recorded));
  const cumulative=[],duration=[],numeric=[];
  defs.forEach(d=>{
    const point=dailyCareStoredPoint(d,dateKey);
    if(d.type==='cumulative'){
      const value=point.recorded&&Number.isFinite(point.value)?point.value:0;
      cumulative.push({id:d.id,name:d.name,icon:d.icon||'',unit:d.unit||'',value,target:Number(d.target)||0});
      return;
    }
    if(d.type==='numeric'){
      if(point.recorded&&Number.isFinite(point.value))numeric.push({id:d.id,name:d.name,icon:d.icon||'',unit:d.unit||'',value:point.value});
      return;
    }
    if(d.type==='duration'){
      const raw=point.raw&&typeof point.raw==='object'?point.raw:{};
      let start=raw.start||'',end=raw.end||'',minutes=Number(raw.minutes);
      if(d.id==='sleep'&&(!start||!end||!Number.isFinite(minutes))){
        const s=calendarDaySleepRecord(dateKey);
        if(Number.isFinite(s.bed))start=calendarDayHM(s.bed);
        if(Number.isFinite(s.bed)&&Number.isFinite(s.dur))end=calendarDayHM(s.bed+s.dur);
        if(Number.isFinite(s.dur))minutes=s.dur;
      }
      duration.push({
        id:d.id,name:d.name,icon:d.icon||'',start,end,
        minutes:Number.isFinite(minutes)?minutes:null,
        targetMinutes:Number(d.durationGoalMinutes)>0?Number(d.durationGoalMinutes):(d.id==='sleep'&&Number(d.target)>0?Math.round(Number(d.target)*60):0),
        startLabel:d.durationStartLabel||'시작',endLabel:d.durationEndLabel||'종료',
        timelineStart:d.durationTimelineStart||'18:00',timelineEnd:d.durationTimelineEnd||'12:00'
      });
    }
  });
  return {cumulative,duration,numeric};
}
function calendarTimelineGeometry(startText,minutes,rangeStartText,rangeEndText){
  const start=parseDailyCareClock(startText),rs=parseDailyCareClock(rangeStartText),re=parseDailyCareClock(rangeEndText);
  if(start===null||rs===null||re===null||!Number.isFinite(Number(minutes)))return null;
  let span=(re-rs+1440)%1440;if(span===0)span=1440;
  let off=(start-rs+1440)%1440;
  const left=Math.max(0,Math.min(100,off/span*100));
  const width=Math.max(0,Math.min(Number(minutes)/span*100,100-left));
  return {left,width,span};
}

function recordTrackingStartKey(){
  const keys=[];
  Object.keys(loadLifeLogs()||{}).forEach(k=>keys.push(k));
  Object.keys(getDailyCareValues()||{}).forEach(k=>keys.push(k));
  Object.keys(loadReadingLogs()||{}).forEach(k=>keys.push(k));
  Object.keys(loadDailyNotes()||{}).forEach(k=>keys.push(k));
  getHealthKeysInPeriod('0000-00-00','9999-99-99').forEach(k=>keys.push(k));
  loadLifeRoutines().forEach(r=>{if(/^\d{4}-\d{2}-\d{2}$/.test(String(r.recordFrom||'')))keys.push(r.recordFrom);});
  const valid=keys.filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(String(k))).sort();
  return valid[0]||getLocalDateKey(new Date());
}
function routineScheduledForRecord(r,dateKey){
  if(r?.recordFrom&&dateKey<r.recordFrom)return false;
  return scheduleApplies(r,dateKey,{allowFree:true});
}

function buildCalendarDayRecord(dateKey){
  const selected=parseDateKeyLocal(dateKey);
  if(Number.isNaN(selected.getTime()))return null;
  const today=parseDateKeyLocal(getLocalDateKey(new Date()));
  if(selected>today)return null;

  const day=selected.getDay();
  const routines=loadLifeRoutines();
  const logs=Array.isArray(loadLifeLogs()[dateKey])?loadLifeLogs()[dateKey]:[];
  const state=getStateForKey(dateKey);
  const scheduled=routines.filter(r=>r.block!=='free'&&routineScheduledForRecord(r,dateKey));
  const visibleRoutines=routines.filter(r=>r.block!=='free'&&(routineScheduledForRecord(r,dateKey)||lifeRoutineHasRecordOnDate(r,dateKey)));
  const routineRows=visibleRoutines.map(r=>{
    const scheduledForRate=routineScheduledForRecord(r,dateKey);
    const log=logs.find(x=>x.routineId===r.id);
    const done=r.legacyKey?!!state.checks?.[r.legacyKey]:calendarRoutineLogIsRecorded(log);
    return [r.name,r.type||'check',done,calendarRoutineDetailText(r,log),calendarDayBlockLabel(r.block),scheduledForRate];
  });

  const readingIds=new Set(routines.filter(r=>r.id==='free_read'||String(r.name||'').trim()==='독서').map(r=>r.id));
  const freeRows=routines.filter(r=>r.block==='free'&&!readingIds.has(r.id)).map(r=>{
    const log=logs.find(x=>x.routineId===r.id);
    if(!calendarRoutineLogIsRecorded(log))return null;
    let meta='';
    if(r.type==='time'&&Number(log.duration)>0)meta=formatDurationMin(Number(log.duration));
    else if(r.type==='free')meta=String(log.memo||'').trim();
    else meta='완료';
    return [r.name,r.type||'check',meta];
  }).filter(Boolean);

  const readingLogs=Array.isArray(loadReadingLogs()[dateKey])?loadReadingLogs()[dateKey]:[];
  const books=loadBooks();
  let read=null;
  if(readingLogs.length){
    const min=readingLogs.reduce((sum,x)=>sum+(Number(x.minutes)||0),0);
    const titles=[...new Set(readingLogs.map(x=>books.find(b=>b.id===x.bookId)?.title).filter(Boolean))];
    read={min,book:titles.join(' · ')||'독서'};
  }else{
    const lifeRead=logs.filter(x=>readingIds.has(x.routineId)&&calendarRoutineLogIsRecorded(x));
    if(lifeRead.length){
      const min=lifeRead.reduce((sum,x)=>sum+(Number(x.duration)||0),0);
      read={min,book:'독서'};
    }
  }

  const proteinRaw=readDailyCareMetricValue(dateKey,'protein');
  const waterRaw=readDailyCareMetricValue(dateKey,'water');
  const protein=Number.isFinite(Number(proteinRaw))?Number(proteinRaw):Number(state.proteinG)||0;
  const water=Number.isFinite(Number(waterRaw))?Number(waterRaw):Number(state.waterMl)||0;
  const sleep=calendarDaySleepRecord(dateKey);
  const weight=calendarDayWeightValue(dateKey);
  const dailyCare=calendarDayDailyCareItems(dateKey);

  const hasLegacyCheck=scheduled.some(r=>r.legacyKey&&state.checks?.[r.legacyKey]);
  const hasRelevantLog=logs.some(log=>{
    const r=routines.find(x=>x.id===log.routineId);
    return r&&calendarRoutineLogIsRecorded(log);
  });
  const hasDailyCare=dailyCare.cumulative.some(x=>x.value>0)||dailyCare.duration.some(x=>x.minutes!==null)||dailyCare.numeric.length>0;
  const hasRead=!!read;
  const hasFree=freeRows.length>0;
  const hasScheduledRoutine=scheduled.length>0&&dateKey>=recordTrackingStartKey();
  if(!hasLegacyCheck&&!hasRelevantLog&&!hasDailyCare&&!hasRead&&!hasFree&&!hasScheduledRoutine)return null;

  return {protein,water,bed:sleep.bed,dur:sleep.dur,routines:routineRows,free:freeRows,read,weight,dailyCare};
}
function calendarDayHM(minutes){
  if(!Number.isFinite(Number(minutes)))return '';
  let m=Math.round(Number(minutes))%1440;if(m<0)m+=1440;
  return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
}
function calendarDayDuration(minutes){
  if(!Number.isFinite(Number(minutes)))return '';
  return formatDurationMin(Number(minutes));
}
function renderCalendarDayOverview(dateKey){
  const data=buildCalendarDayRecord(dateKey);
  if(!data)return `<div id="calendarDayOverview" class="rc-day-overview"><div class="rc-empty">이 날은 기록이 아직 없어요.</div></div>`;

  const dc=data.dailyCare||{cumulative:[],duration:[],numeric:[]};

  const cumulativeHtml=dc.cumulative.map(x=>{
    const pct=x.target>0?Math.min(100,Math.max(0,x.value/x.target*100)):0;
    return `<div class="rc-row"><div class="rc-row-head"><span class="rc-small-title">${escapeLife(x.name)}</span><span><b class="rc-value">${formatDailyCareNumber(x.value)}</b><span class="rc-meta">${escapeLife(x.unit||'')}${x.target>0?` / 목표 ${formatDailyCareNumber(x.target)}${escapeLife(x.unit||'')}`:''}</span></span></div><div class="rc-bar ${x.id==='water'?'rc-water':''}"><i style="width:${pct}%"></i></div></div>`;
  }).join('');

  const durationHtml=dc.duration.map(x=>{
    if(x.minutes===null&&!x.start&&!x.end){
      return `<div class="rc-row"><div class="rc-row-head"><span class="rc-small-title">${escapeLife(x.name)}</span><span class="rc-meta">기록 없음</span></div></div>`;
    }
    const geo=x.start&&x.minutes!==null?calendarTimelineGeometry(x.start,x.minutes,x.timelineStart,x.timelineEnd):null;
    const axisStart=x.timelineStart||'18:00',axisEnd=x.timelineEnd||'12:00';
    const middle1=calendarDayHM((parseDailyCareClock(axisStart)+Math.round((((parseDailyCareClock(axisEnd)-parseDailyCareClock(axisStart)+1440)%1440)||1440)/3))%1440);
    const middle2=calendarDayHM((parseDailyCareClock(axisStart)+Math.round(((((parseDailyCareClock(axisEnd)-parseDailyCareClock(axisStart)+1440)%1440)||1440)*2)/3))%1440);
    const target=x.targetMinutes>0?` / 목표 ${calendarDayDuration(x.targetMinutes)}`:'';
    const timing=[x.start?`${x.startLabel} ${x.start}`:'',x.end?`${x.endLabel} ${x.end}`:''].filter(Boolean).join(' → ');
    return `<div class="rc-row"><div class="rc-row-head"><span class="rc-small-title">${escapeLife(x.name)}</span><span>${x.minutes!==null?`<b class="rc-value">${escapeLife(calendarDayDuration(x.minutes))}</b>`:''}<span class="rc-meta">${escapeLife(target)}</span></span></div>${geo?`<div class="rc-timeline"><i style="left:${geo.left}%;width:${geo.width}%"></i></div><div class="rc-axis"><span>${escapeLife(axisStart)}</span><span>${escapeLife(middle1)}</span><span>${escapeLife(middle2)}</span><span>${escapeLife(axisEnd)}</span></div>`:''}${timing?`<div class="rc-meta" style="margin-top:4px">${escapeLife(timing)}</div>`:''}</div>`;
  }).join('');

  const blocks=RR_BLOCKS.slice();
  const routineHtml=blocks.map(block=>{
    const rows=data.routines.filter(r=>r[4]===block);
    if(!rows.length)return '';
    const bd=rows.filter(r=>r[2]).length,pct=rows.length?bd/rows.length*100:0;
    return `<details class="rc-block"><summary><div class="rc-block-head"><span class="rc-small-title">${block}<span class="rc-blk-ko">${({BREAKFAST:'기상 후',MORNING:'오전',LUNCH:'점심',AFTERNOON:'오후',EVENING:'저녁'})[block]||''}</span> <span class="rc-meta">▾</span></span><span><b class="rc-value">${bd}</b><span class="rc-meta"> / ${rows.length}</span></span></div><div class="rc-bar"><i style="width:${pct}%"></i></div></summary><div class="rc-block-list">${rows.map(r=>`<div class="rc-item"><span class="rc-dot ${r[2]?'rc-ok':''}"></span><span class="rc-routine-name">${escapeLife(r[0])}</span>${r[3]?`<span class="rc-meta">${escapeLife(r[3])}</span>`:''}</div>`).join('')}</div></details>`;
  }).join('');

  const readingHtml=data.read
    ?`<div class="rc-item"><span class="rc-dot rc-ok rc-free-dot"></span><span class="rc-routine-name">${escapeLife(data.read.book||'독서')}</span><span><b class="rc-value">${escapeLife(calendarDayDuration(data.read.min))}</b></span></div>`
    :'<div class="rc-empty">이 날은 독서 기록이 없어요.</div>';

  const freeHtml=data.free.length
    ?data.free.map(f=>`<div class="rc-item rc-free-item"><span class="rc-dot rc-ok rc-free-dot"></span><span class="rc-routine-name">${escapeLife(f[0])}</span><span class="rc-meta">${escapeLife(f[2]||'')}</span></div>`).join('')
    :'<div class="rc-empty">이 날은 취미생활 기록이 아직 없어요.</div>';

  return `<div id="calendarDayOverview" class="rc-day-overview">
    <div class="rc-card"><h4 class="rc-section-title">DAILY CARE</h4>${cumulativeHtml}${durationHtml}${!cumulativeHtml&&!durationHtml?'<div class="rc-empty">이 날 DAILY CARE 기록이 없어요.</div>':''}</div>
    <div class="rc-card"><h4 class="rc-section-title">ROUTINE</h4>${routineHtml||'<div class="rc-empty">이 날 예정된 루틴이 아직 없어요.</div>'}</div>
    <div class="rc-card"><h4 class="rc-section-title">MY READING</h4>${readingHtml}</div>
    <div class="rc-card"><h4 class="rc-section-title">FREE TIME</h4>${freeHtml}</div>
  </div>`;
}
function renderCalendarDetail(k){
  const root=document.getElementById('calendarDetail');if(!root)return;
  const routines=loadLifeRoutines(),logs=loadLifeLogs()[k]||[],note=loadDailyNotes()[k]||'';
  const mealSummary=calendarMealSummary(k,routines,logs);
  const measurements=calendarDayMeasurementSummary(k);
  root.innerHTML=`${renderCalendarDayOverview(k)}
    ${mealSummary}
    <div class="calInfoCard"><h4 class="rc-section-title">NOTE</h4><button type="button" class="calDetailItem calDailyNoteBtn${note?' hasNote':''}" onclick="editCalendarDailyNote('${k}')">${note?escapeLife(note):'기록 없음'}</button></div>
    ${measurements.length?`<div class="calInfoCard"><h4 class="rc-section-title">HEALTH</h4><div class="calDetailItem">${measurements.map(escapeLife).join(' · ')}</div></div>`:''}`;
}
let routineManagerMode='active';
function routineManagerBlockName(block){return block==='free'?'FREE TIME':(lifeBlockName(block)||'OTHER');}
function routineManagerRecurrenceText(r){
  if(r.recurrence==='daily')return '매일';if(r.recurrence==='weekday')return '평일';if(r.recurrence==='weekend')return '주말';if(r.recurrence==='free')return '자유 활동';
  if(r.recurrence==='days'){const names=['일','월','화','수','목','금','토'];return (r.days||[]).map(d=>names[d]).join('·')+'요일';}return '';
}

function closeInactiveRoutineManager(){document.getElementById('inactiveRoutineManagerModal')?.classList.add('hide');}
function setRoutineManagerMode(mode){routineManagerMode=mode==='inactive'?'inactive':'active';renderInactiveRoutineManager();}

function setRoutineEnabledFromManager(id,enabled){const list=loadLifeRoutines();const r=list.find(x=>x.id===id);if(!r)return;r.enabled=!!enabled;saveLifeRoutines(list);renderInactiveRoutineManager();renderLifeGuide();renderCalendarSearchControls();}

async function deleteRoutineFromManager(id){const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;if(!await appConfirm(`'${r.name}' 루틴을 삭제할까요? 과거 생활 로그는 그대로 보관해요.`))return;saveLifeRoutines(loadLifeRoutines().filter(x=>x.id!==id));renderInactiveRoutineManager();renderLifeGuide();renderCalendarSearchControls();}

function handleRoutineRowTap(event,id){
  if(event && event.target && event.target.closest && event.target.closest('button,input,select,textarea,a')) return;
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  if(r.type==='count'){openCountInput(id);return;}
  if(r.type==='check'){toggleLifeRoutine(id);return;}
  if(r.type==='free'){
    openFreeRoutineActions(id);return;
  }
  if(r.type==='time'){openTimeRoutineActions(id);return;}
}
function closeRoutineActionSheet(){
  document.getElementById('routineActionSheet')?.classList.add('hide');
}

function openTimeRoutineActions(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  if(isTimerRunningFor(id)){
    showRoutineActionSheet(r.name,[
      {label:'타이머 종료',kind:'primary',run:()=>stopActivityTimer()},
      {label:'타이머 취소',kind:'danger',run:()=>cancelActivityTimer()}
    ]);
    return;
  }
  const log=getLifeDayLogs().find(x=>x.routineId===id);
  const hasRecord=!!log&&Number(log.duration)>0;
  const actions=[{label:'타이머 시작',kind:'primary',run:()=>startActivityTimer(id)}];
  if(hasRecord){
    actions.push(
      {label:'시간 추가',run:()=>setRoutineMinutes(id,'add')},
      {label:'기록 수정',run:()=>setRoutineMinutes(id,'replace')},
      {label:'체크 해제',kind:'danger',run:()=>clearRoutineTimeRecord(id)}
    );
  }else{
    actions.push({label:'직접 시간 입력',run:()=>setRoutineMinutes(id,'replace')});
  }
  showRoutineActionSheet(r.name,actions);
}
function openFreeRoutineActions(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const hasRecord=getLifeDayLogs().some(x=>x.routineId===id);
  if(!hasRecord){recordFreeRoutine(id);return;}
  showRoutineActionSheet(r.name,[
    {label:'기록 수정',kind:'primary',run:()=>recordFreeRoutine(id)},
    {label:'체크 해제',kind:'danger',run:()=>clearFreeRoutineRecord(id)}
  ]);
}
function clearFreeRoutineRecord(id){
  const k=lifeLogKey(),all=loadLifeLogs();
  const rows=Array.isArray(all[k])?all[k]:[];
  const target=rows.find(x=>x.routineId===id);
  const r=loadLifeRoutines().find(x=>x.id===id);
  if(isMealFreeRoutine(r)&&target)mealAdjustAll(k,target,-1);
  const logs=rows.filter(x=>x.routineId!==id);
  if(logs.length)all[k]=logs;else delete all[k];
  saveLifeLogs(all);
  renderLifeGuide();renderLifeCalendar();renderRecordDashboard();update();
}
function setRoutineMinutes(id,mode){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const log=getLifeDayLogs().find(x=>x.routineId===id);
  const current=log?(Number(log.duration)||0):0;
  openRoutineInputSheet({
    mode:'time',timeMode:mode,id,title:r.name,
    hint:mode==='add'?'추가할 시간':'오늘 기록',
    value:mode==='add'?'':(current||'')
  });
}
let routineInputContext=null;
function isMealFreeRoutine(r){
  return !!r&&r.type==='free'&&r.isMeal===true;
}

function getMealLogProtein(log){
  const n=Number(log?.proteinG);
  return Number.isFinite(n)&&n>0?n:0;
}
function adjustProteinForDate(dateKey,delta){
  delta=Number(delta)||0;if(!delta)return;
  const s=getStateForKey(dateKey);
  s.proteinG=Math.max(0,(Number(s.proteinG)||0)+delta);
  saveStateForKey(dateKey,s);
  if(dateKey===activeDateKey)state=s;
}
/* ===== 식사 기록에 입력할 정보 (데일리케어 누적형 항목 연결) ===== */
const MEAL_LINK_KEY='mealLinkedItems_v1';
function mealLinkedIds(){
  let arr=null;
  try{const v=JSON.parse(localStorage.getItem(MEAL_LINK_KEY));if(Array.isArray(v))arr=v.map(String);}catch(e){}
  if(!arr){try{arr=localStorage.getItem('mealProteinLink_v1')==='0'?[]:['protein'];}catch(e){arr=['protein'];}}
  const defs=loadDailyCareDefinitions().map(normalizeDailyCareDefinition);
  return arr.filter(id=>defs.some(d=>d.id===id&&d.type==='cumulative'&&!d.oneOff&&d.enabled!==false));
}
function mealItemValue(log,id){
  if(id==='protein')return getMealLogProtein(log);
  const n=Number(log?.extras?.[id]);return Number.isFinite(n)&&n>0?n:0;
}
function mealLogIds(log){
  if(!log)return [];
  const ids=[];if(getMealLogProtein(log)>0)ids.push('protein');
  Object.keys(log.extras||{}).forEach(id=>{if(mealItemValue(log,id)>0)ids.push(id);});
  return ids;
}
function adjustDailyCareForDate(dateKey,id,delta){
  delta=Number(delta)||0;if(!delta)return;
  if(id==='protein'){adjustProteinForDate(dateKey,delta);return;}
  const cur=dailyCareNumericValue(dateKey,id)??0;
  writeDailyCareMetricValue(dateKey,id,Math.max(0,Math.round((cur+delta)*100)/100));
}
function mealAdjustAll(dateKey,log,sign){mealLogIds(log).forEach(id=>adjustDailyCareForDate(dateKey,id,sign*mealItemValue(log,id)));}
function mealTotalFor(dateKey,id){
  try{
    const logs=loadLifeLogs()[dateKey];if(!Array.isArray(logs))return 0;
    const meals=new Set(loadLifeRoutines().filter(isMealFreeRoutine).map(r=>r.id));
    return Math.round(logs.reduce((t,l)=>t+(meals.has(l.routineId)?mealItemValue(l,id):0),0)*100)/100;
  }catch(e){return 0;}
}
function setMealMeta(log){
  const t=String(document.getElementById('mealTimeInput')?.value||'').trim(),p=String(document.getElementById('mealPlaceInput')?.value||'').trim();
  if(t)log.mealTime=t;else delete log.mealTime;
  if(p)log.place=p;else delete log.place;
}
function mealMetaParts(r,log){
  const memo=String((log?.memo||r.defaultNote||'')).trim();
  const vals=log?mealLogIds(log).map(id=>{const d=dailyCareDef(id)||{};return `${d.name||id} ${formatDailyCareNumber(mealItemValue(log,id))}${d.unit||''}`;}):[];
  const left=[memo,vals.join(' · ')].filter(Boolean).join(' | ');
  const right=[log?.mealTime||'',log?.place||''].filter(Boolean).join(' | ');
  return {left,right};
}
function lifeMetaHTML(r){
  if(isMealFreeRoutine(r)&&!timerElapsedForRoutine(r.id)){
    const log=getLifeDayLogs().find(x=>x.routineId===r.id),m=mealMetaParts(r,log);
    if(!m.left&&!m.right)return '';
    const pl=String(log?.place||'').trim(),tm=String(log?.mealTime||'').trim();
    const right=(pl||tm)?`<span class="mealMetaR">${pl?`<span class="mealPl">${escapeLife(pl)}</span>`:''}${pl&&tm?'<span class="mealSep">|</span>':''}${tm?`<span class="mealTm">${escapeLife(tm)}</span>`:''}</span>`:'';
    return `<div class="lifeRoutineMeta mealMetaLine"><span class="mealMetaL">${escapeLife(m.left)}</span>${right}</div>`;
  }
  const t=lifeMeta(r);return t?`<div class="lifeRoutineMeta">${escapeLife(t)}</div>`:'';
}
function setMealValues(log,vals){
  log.proteinG=vals.protein||0;
  const ex={};Object.keys(vals).forEach(id=>{if(id!=='protein'&&vals[id]>0)ex[id]=vals[id];});
  if(Object.keys(ex).length)log.extras=ex;else delete log.extras;
}
let historyPickerItems=[],historyPickerExpanded=false,historyPickerQuery='';
function openHistoryPicker(items,label){
  historyPickerItems=Array.isArray(items)?items:[];
  historyPickerExpanded=false;historyPickerQuery='';
  const qi=document.getElementById('historyPickerSearch');
  if(qi){qi.value='';qi.placeholder=historyPickerItems.some(x=>typeof x!=='string')?'메뉴나 장소로 검색':'검색';}
  document.getElementById('historyPickerTitle').textContent=label||'이전 기록';
  renderHistoryPicker();
  document.getElementById('historyPickerSheet').classList.remove('hide');
}
function closeHistoryPicker(){document.getElementById('historyPickerSheet')?.classList.add('hide');}
function renderHistoryPicker(){
  const root=document.getElementById('historyPickerList');if(!root)return;
  const q=historyPickerQuery.trim().toLowerCase();
  const sw=document.getElementById('historyPickerSearchWrap');if(sw)sw.classList.toggle('hide',historyPickerItems.length<=5);
  const idx=[];historyPickerItems.forEach((x,i)=>{
    if(!q){idx.push(i);return;}
    const hay=(typeof x==='string'?x:`${x.text} ${x.place||''}`).toLowerCase();
    if(hay.includes(q))idx.push(i);
  });
  const all=!!q||historyPickerExpanded;
  const shownIdx=all?idx:idx.slice(0,5);
  if(!idx.length){root.innerHTML='<div class="historyPickerEmpty">검색 결과가 없어요</div>';return;}
  root.innerHTML=shownIdx.map(i=>{const x=historyPickerItems[i];return typeof x==='string'?`<button type="button" class="historyPickerChoice" onclick="choosePreviousRecord(${i})">${escapeLife(x)}</button>`:`<button type="button" class="historyPickerChoice" onclick="choosePreviousRecord(${i})"><span>${escapeLife(x.text)}</span>${historyItemMeta(x)?`<small class="historyMeta">${escapeLife(historyItemMeta(x))}</small>`:''}</button>`;}).join('');
  if(!all&&idx.length>5)root.insertAdjacentHTML('beforeend',`<button type="button" class="historyPickerMore" onclick="historyPickerExpanded=true;renderHistoryPicker()">더 보기 (${idx.length-5})</button>`);
}
function historyItemMeta(x){
  const vals=Object.keys(x.vals||{}).map(id=>{const d=dailyCareDef(id)||{};return `${d.name||id} ${formatDailyCareNumber(x.vals[id])}${d.unit||''}`;});
  return [x.place,vals.join(' · ')].filter(Boolean).join(' | ');
}
function choosePreviousRecord(i){
  const input=document.getElementById('routineInputValue');if(!input)return;
  const x=historyPickerItems[i];if(x===undefined)return;
  if(typeof x==='string')input.value=x;
  else{
    input.value=x.text;
    const pl=document.getElementById('mealPlaceInput');if(pl)pl.value=x.place||'';
    document.querySelectorAll('.mealLinkInput').forEach(inp=>{const v=x.vals?.[inp.dataset.id];inp.value=v>0?v:'';});
  }
  closeHistoryPicker();input.focus();
}
function openRoutineInputSheet(ctx){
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
}
function closeRoutineInputSheet(){
  document.getElementById('routineInputSheet')?.classList.add('hide');
  routineInputContext=null;
}
function saveRoutineInputSheet(){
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
}
function clearRoutineTimeRecord(id){
  const k=lifeLogKey(),all=loadLifeLogs(),logs=(Array.isArray(all[k])?all[k]:[]).filter(x=>x.routineId!==id);
  if(logs.length)all[k]=logs;else delete all[k];saveLifeLogs(all);
  const timer=loadActivityTimer();if(timer&&(timer.dateKey||lifeLogKey())===k&&timer.routineId===id){saveActivityTimer(null);renderActivityTimerBanner();}
  renderLifeGuide();renderLifeCalendar();renderRecordDashboard();
}

let todayRoutineDragState=null;
function startTodayRoutineDrag(event){
  const handle=event.currentTarget,row=handle?.closest('.lifeRoutine[data-routine-id]');
  if(!row)return;
  event.preventDefault();event.stopPropagation();
  try{handle.setPointerCapture?.(event.pointerId);}catch(_){}
  const block=String(row.dataset.block||''),group=String(row.dataset.dragGroup||'');
  const fullIds=loadLifeRoutines()
    .filter(r=>r.block===block)
    .sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0))
    .map(r=>String(r.id));
  row.classList.add('todayDragging');
  todayRoutineDragState={row,handle,pointerId:event.pointerId,id:String(row.dataset.routineId||''),block,group,fullIds};
}
function moveTodayRoutineDrag(event){
  const st=todayRoutineDragState;if(!st||event.pointerId!==st.pointerId)return;
  event.preventDefault();event.stopPropagation();
  const el=document.elementFromPoint(event.clientX,event.clientY);
  const target=el?.closest?.('.lifeRoutine[data-routine-id]');
  if(!target||target===st.row||String(target.dataset.block||'')!==st.block||String(target.dataset.dragGroup||'')!==st.group)return;
  const targetId=String(target.dataset.routineId||'');
  const current=st.fullIds.indexOf(st.id);
  if(current>=0)st.fullIds.splice(current,1);
  const rect=target.getBoundingClientRect(),after=event.clientY>rect.top+rect.height/2;
  let at=st.fullIds.indexOf(targetId)+(after?1:0);
  if(at<0)at=st.fullIds.length;
  st.fullIds.splice(at,0,st.id);
  target.parentElement?.insertBefore(st.row,after?target.nextSibling:target);
}
function endTodayRoutineDrag(event){
  const st=todayRoutineDragState;if(!st||event.pointerId!==st.pointerId)return;
  event.preventDefault();event.stopPropagation();
  st.row.classList.remove('todayDragging');
  try{st.handle.releasePointerCapture?.(event.pointerId);}catch(_){}
  const rank=new Map(st.fullIds.map((id,i)=>[id,(i+1)*10]));
  const list=loadLifeRoutines();
  list.forEach(r=>{if(r.block===st.block&&rank.has(String(r.id)))r.order=rank.get(String(r.id));});
  saveLifeRoutines(list);
  todayRoutineDragState=null;
  renderLifeGuide();
}


let freeTimeDragState=null;
function freeTimeOrderedIds(){
  return loadLifeRoutines()
    .filter(r=>r.block==='free')
    .sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0))
    .map(r=>String(r.id));
}
function startFreeTimeDrag(event){
  const handle=event.currentTarget,wrap=handle?.closest('.freeChipWrap[data-routine-id]');
  if(!wrap)return;
  event.preventDefault();event.stopPropagation();
  try{handle.setPointerCapture?.(event.pointerId);}catch(_){}
  wrap.classList.add('todayDragging');
  freeTimeDragState={
    wrap,handle,pointerId:event.pointerId,
    id:String(wrap.dataset.routineId||''),
    ids:freeTimeOrderedIds()
  };
}
function moveFreeTimeDrag(event){
  const st=freeTimeDragState;if(!st||event.pointerId!==st.pointerId)return;
  event.preventDefault();event.stopPropagation();

  const grid=st.wrap.parentElement;
  if(!grid)return;

  const others=[...grid.querySelectorAll('.freeChipWrap[data-routine-id]')].filter(el=>el!==st.wrap);
  if(!others.length)return;

  // Find the insertion point by the visual reading order of card centers:
  // top-to-bottom rows, left-to-right within each row.
  const centers=others.map(el=>{
    const r=el.getBoundingClientRect();
    return {el,cx:r.left+r.width/2,cy:r.top+r.height/2,top:r.top,left:r.left};
  }).sort((a,b)=>{
    const rowTol=Math.min(a.el.getBoundingClientRect().height,b.el.getBoundingClientRect().height)*0.45;
    if(Math.abs(a.cy-b.cy)>rowTol)return a.cy-b.cy;
    return a.cx-b.cx;
  });

  let insertIndex=centers.length;
  for(let i=0;i<centers.length;i++){
    const c=centers[i];
    const r=c.el.getBoundingClientRect();
    const rowMidY=r.top+r.height/2;
    const rowTol=r.height*0.45;

    if(event.clientY < rowMidY-rowTol){
      insertIndex=i;
      break;
    }
    if(Math.abs(event.clientY-rowMidY)<=rowTol && event.clientX < r.left+r.width/2){
      insertIndex=i;
      break;
    }
  }

  const ids=centers.map(c=>String(c.el.dataset.routineId||''));
  ids.splice(insertIndex,0,st.id);
  st.ids=ids;

  if(insertIndex>=centers.length){
    grid.appendChild(st.wrap);
  }else{
    grid.insertBefore(st.wrap,centers[insertIndex].el);
  }
}
function endFreeTimeDrag(event){
  const st=freeTimeDragState;if(!st||event.pointerId!==st.pointerId)return;
  event.preventDefault();event.stopPropagation();
  st.wrap.classList.remove('todayDragging');
  try{st.handle.releasePointerCapture?.(event.pointerId);}catch(_){}
  const rank=new Map(st.ids.map((id,i)=>[id,(i+1)*10]));
  const list=loadLifeRoutines();
  list.forEach(r=>{if(r.block==='free'&&rank.has(String(r.id)))r.order=rank.get(String(r.id));});
  saveLifeRoutines(list);
  freeTimeDragState=null;
  renderLifeGuide();
}

function renderLifeGuide(){
  const root=document.getElementById('lifeGuide');if(!root)return;
  const routines=loadLifeRoutines();const day=lifeDayFromKey(lifeLogKey());
  const d=parseDateKeyLocal(lifeLogKey());
  const dayNames=['일','월','화','수','목','금','토'];
  const dateLine=document.getElementById('lifeDateLine');if(dateLine)dateLine.textContent=`${lifeLogKey()} (${dayNames[day]})`;
  const blocks=lifeBlockDefs().map(b=>[b.id,b.name,b.sub]);
  const renderRow=(r,dragGroup)=>{
    const lead=`<button class="lifeCheck ${lifeDone(r.id)?'done':''}" onclick="event.stopPropagation();handleRoutineRowTap(null,'${r.id}')">${lifeDone(r.id)?'✓':''}</button>`;
    const drag=`<button type="button" class="todayDragHandle" aria-label="${escapeLife(r.name)} 순서 변경" title="누른 채 드래그" onpointerdown="startTodayRoutineDrag(event)" onpointermove="moveTodayRoutineDrag(event)" onpointerup="endTodayRoutineDrag(event)" onpointercancel="endTodayRoutineDrag(event)" onclick="event.preventDefault();event.stopPropagation()">☰</button>`;
    const edit=`<button class="lifeMiniBtn uiActionSm routineEditDots" aria-label="${escapeLife(r.name)} 편집" onclick="event.stopPropagation();openRoutineModal('${r.id}')">···</button>`;
    return `<div class="lifeRoutine${timerElapsedForRoutine(r.id)?' timing':''}" data-routine-id="${escapeLife(r.id)}" data-block="${escapeLife(r.block)}" data-drag-group="${escapeLife(dragGroup)}" onclick="handleRoutineRowTap(event,'${r.id}')">${lead}<div class="lifeRoutineMain"><div class="lifeRoutineName">${escapeLife(r.icon||'')} ${escapeLife(r.name)}</div>${lifeMetaHTML(r)}</div>${drag}${edit}</div>`;
  };
  let html='';
  for(const [key,title,hint] of blocks){
    const applicable=routines.filter(r=>r.block===key&&(scheduleApplies(r,lifeLogKey(),{allowFree:true})||lifeRoutineHasRecordOnDate(r,lifeLogKey()))).sort((a,b)=>(a.order||0)-(b.order||0));
    const common=applicable.filter(r=>!['weekdays','intervalWeeks'].includes(normalizeSchedule(r,{allowFree:true}).kind));
    const dayOnly=applicable.filter(r=>['weekdays','intervalWeeks'].includes(normalizeSchedule(r,{allowFree:true}).kind));
    let body=common.length?common.map(r=>renderRow(r,'common')).join(''):'';
    if(dayOnly.length){
      body+=`<div class="lifeBlockHint" style="margin:12px 2px 6px;font-weight:var(--fw-3);">${dayNames[day]}요일 루틴</div>${dayOnly.map(r=>renderRow(r,'scheduled')).join('')}`;
    }
    if(!body) body='<div class="lifeBlockHint">오늘은 정해진 기본 일정이 없어요.</div>';
    html+=`<section class="lifeBlock"><div class="lifeBlockHead"><div><div class="lifeBlockTitle">${title}</div><div class="lifeBlockHint">${hint}</div></div></div><div>${body}</div><button class="lifeAddBtn lifeAddRoutineBtn" onclick="openRoutineModal(null,'${key}')">+ 루틴 추가</button></section>`;
  }
  const free=routines.filter(r=>r.block==='free'&&r.enabled).sort((a,b)=>(a.order||0)-(b.order||0));
  html+=`<section class="lifeBlock"><div class="lifeBlockHead"><div><div class="lifeBlockTitle">FREE TIME</div><div class="lifeBlockHint">해야 할 일이 아니라, 오늘 여유가 있을 때 고르는 활동</div></div></div><div class="freeGrid">${free.map(r=>`<div class="freeChipWrap" data-routine-id="${escapeLife(r.id)}"><button class="freeChip ${lifeDone(r.id)?'done':''}${timerElapsedForRoutine(r.id)?' timing':''}" onclick="handleRoutineRowTap(null,'${r.id}')"><span class="freeMainCentered"><span class="ico freeEmoji">${escapeLife(r.icon||'')}</span><span class="freeTypeIcon freeTypeIcon--${freeTypeIconClass(r)}" aria-hidden="true">${freeTypeIcon(r)}</span><span class="freeName">${escapeLife(r.name)}</span></span>${freeDisplayMeta(r)?`<span class="freeMeta">${escapeLife(freeDisplayMeta(r))}</span>`:''}</button><button class="freeEditBtn routineEditDots" aria-label="${escapeLife(r.name)} 편집" onclick="event.stopPropagation();openRoutineModal('${r.id}')">···</button><button type="button" class="freeOrderBtn" aria-label="${escapeLife(r.name)} 순서 변경" title="누른 채 드래그" onpointerdown="startFreeTimeDrag(event)" onpointermove="moveFreeTimeDrag(event)" onpointerup="endFreeTimeDrag(event)" onpointercancel="endFreeTimeDrag(event)" onclick="event.preventDefault();event.stopPropagation()">☰</button></div>`).join('')}${free.length?'':'<div class="lifeBlockHint">SETTING에서 프리타임 항목을 추가할 수 있어요.</div>'}</div></section>`;
  root.innerHTML=html;
  renderTodayNote();
  renderActivityTimerBanner();
}
function escapeLife(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function openRoutineModal(id,block){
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
}
function closeRoutineModal(){document.getElementById('routineModal').classList.add('hide');}
function toggleRoutineDays(){
  const kind=document.getElementById('rRecurrence')?.value||'daily';
  const isWeekly=kind==='weekdays'||kind==='intervalWeeks';
  document.getElementById('rDaysWrap')?.classList.toggle('hide',!isWeekly);
  document.getElementById('rScheduleIntervalWrap')?.classList.toggle('hide',!['intervalWeeks','intervalMonths'].includes(kind));
  document.getElementById('rScheduleAnchorWrap')?.classList.toggle('hide',!['intervalWeeks','intervalMonths'].includes(kind));
  const label=document.getElementById('rScheduleEveryLabel');if(label)label.textContent=kind==='intervalMonths'?'몇 개월마다':'몇 주마다';
}
function toggleRoutineTypeFields(){
  const type=document.getElementById('rType').value;
  document.getElementById('rTimeOptions').classList.toggle('hide',type!=='time');
  document.getElementById('rFreeOptions').classList.toggle('hide',type!=='free');
  document.getElementById('rCountOptions')?.classList.toggle('hide',type!=='count');
}
function saveRoutineFromModal(){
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
}
async function deleteRoutineFromModal(){const id=document.getElementById('rId').value;if(!id)return;if(!await appConfirm('이 루틴을 목록에서 삭제할까요? 과거 생활 로그는 그대로 보관해요.'))return;saveLifeRoutines(loadLifeRoutines().filter(x=>x.id!==id));closeRoutineModal();renderLifeGuide();}
function lifeNavigate(where){
  if(where!=='books'){closeBookModal();closeReadingBookModal();}
  ['navToday','navCalendar','navBooks','navRecord','navBackup'].forEach(id=>document.getElementById(id)?.classList.remove('on'));
  const map={today:'navToday',calendar:'navCalendar',books:'navBooks',record:'navRecord',backup:'navBackup'};document.getElementById(map[where])?.classList.add('on');
  const views=[document.getElementById('viewToday'),document.getElementById('viewCalendar'),document.getElementById('viewBooks'),document.getElementById('viewAll_v2'),document.getElementById('viewBackup')];views.forEach(v=>v?.classList.add('hide'));
  if(where==='today'){document.getElementById('viewToday')?.classList.remove('hide');renderLifeGuide();}
  if(where==='calendar'){document.getElementById('viewCalendar')?.classList.remove('hide');renderLifeCalendar();}
  if(where==='books'){document.getElementById('viewBooks')?.classList.remove('hide');renderBooks();}
  if(where==='record'){document.getElementById('viewAll_v2')?.classList.remove('hide');renderRecordDashboard();}
  if(where==='backup'){document.getElementById('viewBackup')?.classList.remove('hide');renderBackupStatus();renderOneOffSettings();applyFontSizeSetting();}
}

makeAutoBackup();

  
/* =========================
   init + 단식 텍스트 주기 갱신
========================= */
applyFontSizeSetting();
render();
bindMeasureInputs();
renderMeasures();
applyRoutineSemanticsV3();
applyFreeTimeSemanticsV4();
applyRoutineCleanupV5();
applyMealClassificationV1();
importExcelBooksOnce();bindBookModalBackdrop();bindBookModalHistory();
lifeNavigate('today');
  
// ✅ 앱 다시 열었을 때(복원/재진입) 화면 재렌더
window.addEventListener("pageshow", () => { render(); });
document.addEventListener("visibilitychange", () => {
  if(!document.hidden) render();
});
window.addEventListener("focus", () => { render(); });
  
setInterval(()=>{ if(document.hidden)return; renderFasting(); renderActivityTimerBanner(); const tv=document.getElementById('viewToday'); if(tv&&tv.offsetParent!==null&&loadActivityTimer()){const m=Math.floor(Date.now()/60000);if(window.__lgMin!==m){window.__lgMin=m;renderLifeGuide();}} }, 1000);

// PWA
if("serviceWorker" in navigator){
  window.addEventListener("load", ()=>{ navigator.serviceWorker.register("./sw.js").catch(()=>{}); });
}

/* ===== Phase 6.30 Step1 — 그래프 글자를 화면 폭과 무관하게 고정 ===== */
(function(){
  function fixChartText(){
    document.querySelectorAll('svg[viewBox]').forEach(function(svg){
      var vb=svg.viewBox&&svg.viewBox.baseVal; var w=svg.getBoundingClientRect().width;
      if(vb&&vb.width&&w>0)svg.style.setProperty('--k',(vb.width/w).toFixed(4));
    });
  }
  window.addEventListener('resize',fixChartText);
  window.addEventListener('orientationchange',fixChartText);
  if(window.ResizeObserver){
    var ro=new ResizeObserver(fixChartText);
    var t=document.getElementById('rrOut'); if(t)ro.observe(t);
    var c=document.getElementById('calendarDetail'); if(c)ro.observe(c);
  }
  if(window.MutationObserver){
    ['rrOut','calendarDetail'].forEach(function(id){
      var el=document.getElementById(id); if(el)new MutationObserver(fixChartText).observe(el,{childList:true,subtree:true});
    });
  }
  window.addEventListener('load',fixChartText);
})();

/* Phase 6.35 page header */
(function(){
  const T={today:'Today',calendar:'Calendar',books:'Books',record:'Record',backup:'Setting'};
  const EN={'일':'SUN','월':'MON','화':'TUE','수':'WED','목':'THU','금':'FRI','토':'SAT'};
  const bar=document.getElementById('lifeBar'),top=document.querySelector('.lifeTop');
  const src=document.getElementById('lifeDateLine');
  const big=document.createElement('span');big.className='lifeDateShort';big.id='lifeDateShort';
  document.getElementById('lifeTitle').after(big);
  function fmt(){
    const m=(src.textContent||'').match(/(\d{4})-(\d{2})-(\d{2})\s*\((.)\)/);
    return m?`${m[2]}.${m[3]} ${EN[m[4]]||''}`:'';
  }
  function sync(){
    const d=fmt();big.textContent=d;document.getElementById('lifeBarDate').textContent=d;
    bar.classList.toggle('show',window.scrollY>top.offsetHeight+top.offsetTop-6);
  }
  new MutationObserver(sync).observe(src,{childList:true,characterData:true,subtree:true});
  const orig=lifeNavigate;
  lifeNavigate=function(where){
    orig.apply(this,arguments);
    const t=T[where]||'Today';
    document.getElementById('lifeTitle').textContent=t;
    document.getElementById('lifeBarTitle').textContent=t;
    window.scrollTo(0,0);sync();
  };
  let _sq=0;window.addEventListener('scroll',()=>{if(_sq)return;_sq=requestAnimationFrame(()=>{_sq=0;sync();});},{passive:true});
  window.addEventListener('resize',sync);
  sync();
})();

/* Phase 6.37 one-off records <-> TODAY buttons */
function syncOneOffNumericDefs(){
  const ones=loadOneOffDefinitions().filter(d=>d.type==='numeric');
  const ids=new Set(ones.map(d=>d.id));
  let raw=[];try{raw=JSON.parse(localStorage.getItem(DAILY_CARE_DEFS_KEY)||'[]');}catch(e){}
  if(!Array.isArray(raw))raw=[];
  const before=JSON.stringify(raw);
  raw=raw.filter(d=>!(d&&d.oneOff&&!ids.has(d.id)));
  ones.forEach(o=>{
    const def={id:o.id,icon:o.icon,name:o.name,unit:o.unit,type:'numeric',enabled:true,oneOff:true};
    const i=raw.findIndex(d=>d&&d.id===o.id);
    if(i>=0)raw[i]={...raw[i],...def};else raw.push(def);
  });
  if(JSON.stringify(raw)!==before)saveDailyCareDefinitions(raw);
}
function renderOneOffQuick(){
  const root=document.getElementById('oneOffQuickRow');if(!root)return;
  const defs=loadOneOffDefinitions();
  root.innerHTML='<button type="button" class="snackQuickBtn" onclick="openSnackRecord()">＋ 간식</button>'+
    defs.map(d=>`<button type="button" class="snackQuickBtn" onclick="openOneOffQuick('${d.id}')">＋ ${escapeLife(d.icon)} ${escapeLife(d.name)}</button>`).join('');
}
function openOneOffQuick(id){
  const d=loadOneOffDefinitions().find(x=>x.id===id);if(!d)return;
  if(d.type==='numeric'){syncOneOffNumericDefs();openCustomDailyCareNumericPopup(id);return;}
  openRoutineInputSheet({mode:'snack',title:`${d.name}`,hint:'간단히 적어주세요.',dateKey:lifeLogKey(),index:null,value:'',label:d.name,calendarEdit:false});
}
(function(){
  ['saveOneOffRecordEditor','deleteOneOffRecord'].forEach(n=>{
    const o=window[n];
    window[n]=function(){const r=o.apply(this,arguments);syncOneOffNumericDefs();renderOneOffQuick();renderCustomDailyCare();return r;};
  });
  const ln=lifeNavigate;
  lifeNavigate=function(w){ln.apply(this,arguments);renderOneOffQuick();};
  syncOneOffNumericDefs();renderOneOffQuick();
})();

/* Phase 6.38 editable snack button, optional icons */
const SNACK_BTN_KEY='snackButtonSettings_v1';
function snackBtn(){
  let v={};try{v=JSON.parse(localStorage.getItem(SNACK_BTN_KEY)||'{}')||{};}catch(e){}
  return {icon:String(v.icon||''),name:String(v.name||'').trim()||'간식'};
}
function oneOffBtnInner(d,suf){if(suf===undefined)suf='';return `<span class="qPlus">+</span>${d.icon?`<span class="qIc">${escapeLife(d.icon)}</span>`:''}<span class="qTx">${escapeLife(d.name)}${suf}</span>`;}
function oneOffLabel(d){return [d.icon,d.name].filter(Boolean).join(' ');}
renderOneOffQuick=function(){
  const root=document.getElementById('oneOffQuickRow');if(!root)return;
  root.innerHTML=`<button type="button" class="snackQuickBtn" onclick="openSnackRecord()">${oneOffBtnInner(snackBtn())}</button>`+
    loadOneOffDefinitions().map(d=>`<button type="button" class="snackQuickBtn" onclick="openOneOffQuick('${d.id}')">${oneOffBtnInner(d)}</button>`).join('');
};
(function(){
  const open=openOneOffRecordEditor,save=saveOneOffRecordEditor;
  openOneOffRecordEditor=function(id){
    const sel=document.getElementById('oneOffEditType');
    if(id==='__snack'){
      const b=snackBtn();open('');
      document.getElementById('oneOffEditId').value='__snack';
      document.getElementById('oneOffEditIcon').value=b.icon;
      document.getElementById('oneOffEditName').value=b.name;
      sel.value='meal';sel.disabled=true;updateOneOffEditorFields();
      document.getElementById('oneOffEditorTitle').textContent='간식 기록 편집';
      document.getElementById('oneOffDeleteBtn')?.classList.add('hide');
      return;
    }
    sel.disabled=false;open(id);
  };
  saveOneOffRecordEditor=function(){
    if(document.getElementById('oneOffEditId')?.value==='__snack'){
      const name=document.getElementById('oneOffEditName').value.trim();
      if(!name)return appAlert('항목명을 입력해 주세요.');
      localStorage.setItem(SNACK_BTN_KEY,JSON.stringify({icon:document.getElementById('oneOffEditIcon').value.trim(),name}));
      closeOneOffRecordEditor();renderOneOffSettings();renderOneOffQuick();return;
    }
    return save.apply(this,arguments);
  };
})();
renderOneOffSettings();renderOneOffQuick();

/* Phase 6.46 staged book form */
let bookIntent=null,bookShowAll=false;
function applyBookStage(stage,only){
  const rank={basic:0,reading:1,done:2,all:3};
  const lvl=bookShowAll?3:rank[stage]??0;
  const focus=!bookShowAll&&only;
  document.querySelectorAll('#bookModal [data-grp]').forEach(el=>{
    const g=el.dataset.grp,need=g==='reading'?1:g==='done'?2:g==='all'?3:0;
    el.classList.toggle('grpHide',focus?g!==only:need>lvl);
  });
  document.querySelectorAll('#bookModal .bookFormGrid > :not([data-grp])').forEach(el=>el.classList.toggle('grpHide',!!focus));
  const btn=document.getElementById('bookShowAllBtn');if(btn)btn.textContent=bookShowAll?'간단히 보기':'전체 항목 보기';
  const idv=document.getElementById('bookId').value;
  {const cb=document.getElementById('bookCopyBtn');if(cb)cb.style.display=idv?'':'none';}
}
function bookStageForStatus(v){return v==='완독'?'done':(v==='읽고있어'||v==='중단')?'reading':'basic';}
function toggleBookAll(){bookShowAll=!bookShowAll;applyBookStage(bookStageForStatus(document.getElementById('bookStatus').value),bookIntent);}
(function(){
  const open=openBookModal;
  openBookModal=async function(id,intent){
    bookIntent=intent||null;bookShowAll=false;
    await open(id);
    const st=document.getElementById('bookStatus'),title=document.getElementById('bookModalTitle');
    if(!st)return;
    if(bookIntent==='reading'){st.value='읽고있어';autoFillBookReadingDates();title.textContent='책 펼치기';}
    else if(bookIntent==='done'){st.value='완독';autoFillBookReadingDates();title.textContent='책 덮기';}
    else if(!id)title.textContent='책 추가';
    const sub=document.querySelector('#bookModal .bookModalHead .booksSub');
    if(bookIntent&&sub)sub.textContent=document.getElementById('bookTitle').value;
    else if(sub)sub.textContent='필요한 항목만 가볍게 기록해요.';
    applyBookStage(bookStageForStatus(st.value),bookIntent);
  };
  const cp=copyBook;
  copyBook=async function(id){bookIntent=null;bookShowAll=false;await cp(id);applyBookStage('basic');{const cb=document.getElementById('bookCopyBtn');if(cb)cb.style.display='none';}};
  const sv=saveBook;
  saveBook=async function(){
    const id=document.getElementById('bookId').value,intent=bookIntent;
    const status=document.getElementById('bookStatus').value;
    await sv();
    if(!id||!(intent==='reading'||intent==='done'))return;
    const books=loadBooks(),book=books.find(x=>x.id===id);if(!book)return;
    const history=ensureBookReadingHistory(book),today=getLocalDateKey(new Date());
    const active=[...history].reverse().find(r=>r?.status==='읽고있어'&&!r?.finishDate);
    if(intent==='reading'){
      if(active)active.startDate=book.startDate||active.startDate;else history.push({startDate:book.startDate||today,finishDate:'',status:'읽고있어'});
    }else{
      if(active){active.finishDate=book.finishDate||today;active.status='완독';}
      else if(!history.length)history.push({startDate:book.startDate||'',finishDate:book.finishDate||today,status:'완독'});
    }
    saveBooks(books);renderBooks();
  };
  document.getElementById('bookStatus')?.addEventListener('change',e=>applyBookStage(bookStageForStatus(e.target.value)));
})();

/* ===== PERIOD tracking ===== */
const PERIOD_KEY='periodLogs_v1';
function loadPeriodLogs(){try{const v=JSON.parse(localStorage.getItem(PERIOD_KEY)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function savePeriodLogs(v){localStorage.setItem(PERIOD_KEY,JSON.stringify(v));}
function periodKeyToDate(k){const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,12);}
function periodAddDays(k,n){const d=periodKeyToDate(k);d.setDate(d.getDate()+n);return getLocalDateKey(d);}
function periodDiffDays(a,b){return Math.round((periodKeyToDate(b)-periodKeyToDate(a))/86400000);}
function periodShort(k){return k.slice(5).replace('-','.');}
function periodMarks(){
  const logs=loadPeriodLogs(),keys=Object.keys(logs).sort();
  const starts=keys.filter(k=>logs[k]==='start'),ends=keys.filter(k=>logs[k]==='end');
  const range=new Set(),edge=new Set();
  starts.forEach((s,i)=>{
    edge.add(s);range.add(s);
    const nextStart=starts[i+1]||'9999-99-99';
    const e=ends.find(x=>x>=s&&x<nextStart);
    if(e){edge.add(e);for(let k=s,n=0;k<=e&&n<20;k=periodAddDays(k,1),n++)range.add(k);}
  });
  ends.forEach(e=>{edge.add(e);range.add(e);});
  return {starts,range,edge};
}

function setPeriodMark(k,type){
  const logs=loadPeriodLogs();
  if(logs[k]===type)delete logs[k];else logs[k]=type;
  savePeriodLogs(logs);renderLifeCalendar();
}
function periodCardHTML(k){
  const logs=loadPeriodLogs(),cur=logs[k],p=periodPrediction();
  let note;
  if(p.ready){
    note=`다음 시작 예정 <b>${periodShort(p.next)}</b> (±${p.margin}일)<br>예상 주기 ${p.cycle}일 · 내 평균 ${p.personal}일을 일반 주기(28일)와 섞어 계산했어요`;
  }else{
    note=`시작일을 3번 이상 기록하면 다음 시작일을 예측해요 (현재 ${p.count}번)`;
  }
  return `<div class="calInfoCard periodCard"><h4 class="rc-section-title">PERIOD</h4><div class="periodBtns"><button type="button" class="periodBtn ${cur==='start'?'on':''}" onclick="setPeriodMark('${k}','start')">시작</button><button type="button" class="periodBtn ${cur==='end'?'on':''}" onclick="setPeriodMark('${k}','end')">종료</button></div><div class="periodNote">${note}</div></div>`;
}
(function(){
  const baseCal=renderLifeCalendar;
  renderLifeCalendar=function(){
    baseCal.apply(this,arguments);
    const {range,edge}=periodMarks(),p=periodPrediction();
    document.querySelectorAll('#calendarGrid .calDay:not(.blank)').forEach(b=>{
      const m=(b.getAttribute('onclick')||'').match(/'(\d{4}-\d{2}-\d{2})'/);if(!m)return;
      const k=m[1];
      if(range.has(k))b.classList.add('periodMark');
      if(edge.has(k))b.classList.add('periodEdge');
      if(p.ready&&k===p.next)b.classList.add('periodPred');
    });
  };
  const baseDetail=renderCalendarDetail;
  renderCalendarDetail=function(k){
    baseDetail.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(root&&k)root.insertAdjacentHTML('beforeend',periodCardHTML(k));
  };
})();


/* period feature on/off */
function periodEnabled(){try{return localStorage.getItem('periodEnabled_v1')!=='0';}catch(e){return true;}}
function updatePeriodToggleBtn(){const b=document.getElementById('periodToggleBtn');if(b)b.textContent=periodEnabled()?'사용 중':'사용 안 함';}
function togglePeriodFeature(){try{localStorage.setItem('periodEnabled_v1',periodEnabled()?'0':'1');}catch(e){}updatePeriodToggleBtn();renderLifeCalendar();}
(function(){
  const _c=renderLifeCalendar;
  renderLifeCalendar=function(){
    _c.apply(this,arguments);
    if(!periodEnabled())document.querySelectorAll('#calendarGrid .periodMark,#calendarGrid .periodPred').forEach(b=>b.classList.remove('periodMark','periodEdge','periodPred'));
    updatePeriodToggleBtn();
  };
  const _p=periodCardHTML;
  
  updatePeriodToggleBtn();
})();

/* ===== backup nudge ===== */
function backupNudgeDays(){
  try{
    const today=getLocalDateKey(new Date());
    let base=localStorage.getItem('lastFileBackup_v1');
    if(!base){base=localStorage.getItem('backupNudgeSince_v1');if(!base){localStorage.setItem('backupNudgeSince_v1',today);base=today;}}
    const snooze=localStorage.getItem('backupNudgeSnooze_v1');
    if(snooze&&snooze>today)return -1;
    return Math.round((new Date(today+'T12:00')-new Date(base+'T12:00'))/86400000);
  }catch(e){return -1;}
}
function renderBackupNudge(){
  let el=document.getElementById('backupNudge');
  if(!el){
    const guide=document.getElementById('lifeGuide');if(!guide||!guide.parentNode)return;
    el=document.createElement('div');el.id='backupNudge';el.className='backupNudge hide';
    el.innerHTML='<span id="backupNudgeText"></span><span class="nudgeBtns"><button type="button" onclick="snoozeBackupNudge()">나중에</button><button type="button" class="go" onclick="lifeNavigate(\'backup\')">백업하기</button></span>';
    guide.parentNode.insertBefore(el,guide);
  }
  const d=backupNudgeDays();
  if(d>=7){document.getElementById('backupNudgeText').textContent=localStorage.getItem('lastFileBackup_v1')?`마지막 파일 백업 후 ${d}일이 지났어요`:'아직 파일로 백업한 적이 없어요';el.classList.remove('hide');}
  else el.classList.add('hide');
}
function snoozeBackupNudge(){
  try{const d=new Date();d.setDate(d.getDate()+7);localStorage.setItem('backupNudgeSnooze_v1',getLocalDateKey(d));}catch(e){}
  renderBackupNudge();
}
renderBackupNudge();
(function(){const n=lifeNavigate;lifeNavigate=function(w){const r=n.apply(this,arguments);if(w==='today')renderBackupNudge();return r;};})();

/* ===== TODAY summary ===== */
let _tsLast=0;
function renderTodaySummary(){
  try{
    let el=document.getElementById('todaySummary');
    if(!el){
      const guide=document.getElementById('lifeGuide');if(!guide||!guide.parentNode)return;
      el=document.createElement('div');el.id='todaySummary';el.className='todaySummary hide';
      const nudge=document.getElementById('backupNudge');
      guide.parentNode.insertBefore(el,nudge||guide);
    }
    const key=lifeLogKey();
    const rec=buildCalendarDayRecord(key);
    const parts=[];
    if(rec){
      const rows=rec.routines.filter(r=>r[5]);
      if(rows.length)parts.push(`루틴 <b>${rows.filter(r=>r[2]).length}</b>/${rows.length}`);
      if(rec.read&&rec.read.min>0)parts.push(`독서 <b>${Math.round(rec.read.min)}</b>분`);
    }
    const t=loadActivityTimer();
    if(t&&t.startedAt&&!document.getElementById('tdHero')){const r=loadLifeRoutines().find(x=>x.id===t.routineId);parts.push(`${escapeLife(r?.name||'활동')} 진행 중`);}
    el.innerHTML=parts.map(x=>`<span>${x}</span>`).join('');
    el.classList.toggle('hide',!parts.length);
  }catch(e){}
}
(function(){
  const g=renderLifeGuide;
  renderLifeGuide=function(){
    const r=g.apply(this,arguments);
    const now=Date.now();
    if(loadActivityTimer()&&now-_tsLast<3000)return r;
    _tsLast=now;renderTodaySummary();return r;
  };
  renderTodaySummary();
})();

/* ===== long-press reorder ===== */
(function(){
  const LP_MS=420,MOVE_TOL=9;
  let press=null,active=null,swallowUntil=0;
  const kinds=[
    {sel:'.lifeRoutine[data-routine-id]',skip:'.lifeCheck,.routineEditDots,.lifeMiniBtn',start:e=>startTodayRoutineDrag(e),move:e=>moveTodayRoutineDrag(e),end:e=>endTodayRoutineDrag(e),state:()=>todayRoutineDragState},
    {sel:'.freeChipWrap[data-routine-id]',skip:'.freeEditBtn',start:e=>startFreeTimeDrag(e),move:e=>moveFreeTimeDrag(e),end:e=>endFreeTimeDrag(e),state:()=>freeTimeDragState},
    {sel:'.dailyCareItemCard[data-daily-care-id]',skip:'button',start:e=>startDcDrag(e),move:e=>moveDcDrag(e),end:e=>endDcDrag(e),state:()=>dcDragState},
    {sel:'.bookCard[data-book-id]',skip:'button',start:e=>startBookWantDrag(e),move:e=>moveBookWantDrag(e),end:e=>endBookWantDrag(e),state:()=>bookWantDragState,ok:()=>bookLibraryFilter==='읽고싶어'&&!bookEditMode}
  ];
  function cancelPress(){if(press){clearTimeout(press.t);press=null;}}
  document.addEventListener('pointerdown',ev=>{
    if(active||(ev.pointerType==='mouse'&&ev.button!==0))return;
    const tgt=ev.target;if(!tgt||!tgt.closest)return;
    for(const k of kinds){
      const el=tgt.closest(k.sel);if(!el)continue;
      if(k.ok&&!k.ok())return;
      if(tgt.closest(k.skip))return;
      const row=el;
      press={kind:k,row,id:ev.pointerId,x:ev.clientX,y:ev.clientY,t:setTimeout(()=>{
        if(!press)return;
        const p=press;press=null;
        const fake={currentTarget:p.row,pointerId:p.id,clientX:p.x,clientY:p.y,preventDefault(){},stopPropagation(){}};
        try{p.kind.start(fake);}catch(e){return;}
        if(!p.kind.state())return;
        active={kind:p.kind,row:p.row,id:p.id};
        p.row.classList.add('lpLift');
        try{navigator.vibrate&&navigator.vibrate(15);}catch(e){}
      },LP_MS)};
      return;
    }
  },true);
  document.addEventListener('pointermove',ev=>{
    if(press&&ev.pointerId===press.id){
      if(Math.hypot(ev.clientX-press.x,ev.clientY-press.y)>MOVE_TOL)cancelPress();
    }
    if(active&&ev.pointerId===active.id)active.kind.move(ev);
  },true);
  function finish(ev){
    if(press&&ev.pointerId===press.id)cancelPress();
    if(active&&ev.pointerId===active.id){
      const a=active;active=null;
      a.row.classList.remove('lpLift');
      try{a.kind.end(ev);}catch(e){}
      swallowUntil=Date.now()+450;
    }
  }
  document.addEventListener('pointerup',finish,true);
  document.addEventListener('pointercancel',finish,true);
  document.addEventListener('touchmove',ev=>{if(active&&ev.cancelable)ev.preventDefault();},{passive:false,capture:true});
  document.addEventListener('contextmenu',ev=>{if(ev.target.closest&&ev.target.closest('.lifeRoutine,.freeChipWrap,.bookCard,.dailyCareItemCard'))ev.preventDefault();},true);
  document.addEventListener('click',ev=>{if(Date.now()<swallowUntil){ev.stopPropagation();ev.preventDefault();}},true);
})();

/* ===== book search result -> instant add ===== */
(function(){
  const base=applyBookSearchResult;
  applyBookSearchResult=async function(i){
    const isNew=!document.getElementById('bookId')?.value;
    const status=document.getElementById('bookStatus')?.value;
    base.apply(this,arguments);
    if(!isNew||status!=='읽고싶어')return;
    if(!String(document.getElementById('bookTitle')?.value||'').trim())return;
    await saveBook();
    appToast('관심있어에 추가했어요 · 카드를 눌러 추천인·장르를 적을 수 있어요');
  };
})();

/* ===== RECORD month facts ===== */
function rrMonthFactsHTML(){
  const y=rrCursor.getFullYear(),m=rrCursor.getMonth(),n=new Date(y,m+1,0).getDate();
  const days=Array.from({length:n},(_,i)=>new Date(y,m,i+1));
  const st=rrStats(days);if(!st.R.length)return '';
  const top=(map)=>{let best=null;map.forEach((v,k)=>{if(!best||v>best[1])best=[k,v];});return best;};
  const freeMap=new Map();
  st.R.forEach(x=>{
    (x.free||[]).forEach(r=>{if(r[0])freeMap.set(r[0],(freeMap.get(r[0])||0)+1);});
  });
  const pre=`${y}-${String(m+1).padStart(2,'0')}-`;
  const finished=loadBooks().filter(b=>b.status==='완독'&&String(b.finishDate||'').startsWith(pre)).length;
  const rows=[['기록한 날',`<b>${st.R.length}</b>일`]];
  const t2=top(freeMap);if(t2)rows.push(['가장 자주 한 취미',`<b>${escapeLife(t2[0])}</b> ${t2[1]}일`]);
  if(st.read>0)rows.push(['독서',`<b>${formatDurationMin(Math.round(st.read))}</b>`]);
  if(finished>0)rows.push(['완독',`<b>${finished}</b>권`]);
  return `<div class="rr-card rr-facts-card"><h2>${m+1}월 돌아보기</h2><div class="rr-facts">${rows.map(r=>`<div class="rr-fact"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}</div></div>`;
}
(function(){
  const base=rrRenderMonth;
  rrRenderMonth=function(){
    base.apply(this,arguments);
    try{const out=document.getElementById('rrOut');const h=rrMonthFactsHTML();if(out&&h)out.insertAdjacentHTML('beforeend',h);}catch(e){}
  };
})();

/* builtin daily-care card names follow edited definitions */
function syncBuiltinDailyCareNames(){
  ['protein','water','sleep'].forEach(id=>{
    try{
      const def=dailyCareDef(id);if(!def)return;
      const el=document.querySelector(`[data-daily-care-id="${id}"] .dailyCareName`);if(!el)return;
      const icon=String(def.icon??'').trim(),name=String(def.name||'').trim();
      if(!name)return;
      const txt=(icon?icon+' ':'')+name;
      if(el.textContent!==txt)el.textContent=txt;
    }catch(e){}
  });
}
(function(){
  const u=update;
  update=function(){const r=u.apply(this,arguments);syncBuiltinDailyCareNames();return r;};
  syncBuiltinDailyCareNames();
})();

/* protein source breakdown */
function proteinMealTotal(dateKey){
  try{
    const logs=loadLifeLogs()[dateKey];if(!Array.isArray(logs))return 0;
    const meals=new Set(loadLifeRoutines().filter(isMealFreeRoutine).map(r=>r.id));
    return logs.reduce((s,l)=>s+(meals.has(l.routineId)?getMealLogProtein(l):0),0);
  }catch(e){return 0;}
}
function renderProteinSource(){document.getElementById('proteinSourceText')?.remove();}
(function(){
  const r=renderProtein;
  renderProtein=function(){const v=r.apply(this,arguments);renderProteinSource();return v;};
})();

/* reset protein keeps meal-logged protein */
resetProtein=function(){
  const meal=proteinMealTotal(typeof lifeLogKey==='function'?lifeLogKey():activeDateKey);
  state.proteinG=meal;
  save();update();
};

/* ===== RECORD year: numeric line with value-based y axis ===== */
function rrNiceScale(lo,hi){
  if(!(hi>lo)){const d=Math.max(1,Math.abs(lo)*.05);lo-=d;hi+=d;}
  const rough=(hi-lo)/3,mag=Math.pow(10,Math.floor(Math.log10(rough))),norm=rough/mag;
  const step=(norm<=1?1:norm<=2?2:norm<=2.5?2.5:norm<=5?5:10)*mag;
  const t0=Math.floor(lo/step+1e-9)*step,t1=Math.ceil(hi/step-1e-9)*step,ticks=[];
  for(let v=t0;v<=t1+step/2;v+=step)ticks.push(Math.round(v*1e6)/1e6);
  return {t0:ticks[0],t1:ticks[ticks.length-1],ticks};
}
rrLine=function(points,tips,labels){
  const vals=points.map(x=>Number.isFinite(Number(x))&&x!==null?Number(x):null),real=vals.filter(Number.isFinite);
  if(!real.length)return '<div class="rr-empty">측정 기록이 아직 없어요.</div>';
  const sc=rrNiceScale(Math.min(...real),Math.max(...real)),span=sc.t1-sc.t0||1;
  const X0=38,X1=292,X=i=>points.length<=1?(X0+X1)/2:X0+i/(points.length-1)*(X1-X0),Y=v=>96-(v-sc.t0)/span*78;
  const fmt=v=>String(Math.round(v*100)/100);
  const grid=sc.ticks.map(t=>`<line class="rr-grid" x1="${X0-6}" x2="${X1+6}" y1="${Y(t)}" y2="${Y(t)}"/><text class="rr-ytick" x="${X0-10}" y="${Y(t)+3}" style="text-anchor:end">${fmt(t)}</text>`).join('');
  const segments=[vals.map((v,i)=>v===null?null:[i,v]).filter(Boolean)];
  return `<svg class="rr-chart" viewBox="0 0 300 118" role="img">${grid}${segments.map(seg=>`<polyline points="${seg.map(([i,v])=>`${X(i)},${Y(v)}`).join(' ')}" fill="none" stroke="#f28fa2" stroke-width="1.5"/>`).join('')}${vals.map((v,i)=>v===null?'':`<g class="rr-hit" data-tip="${escapeLife(tips[i]||'')}" onclick="rrSelectMark(this)"><circle cx="${X(i)}" cy="${Y(v)}" r="10" fill="transparent"/><circle class="rr-point" cx="${X(i)}" cy="${Y(v)}" r="3"/></g>`).join('')}${labels.map((x,i)=>x?`<text x="${X(i)}" y="112">${escapeLife(x)}</text>`:'').join('')}</svg>`;
};

/* ===== RECORD year: leisure stacked bars, equal height = % of days in period ===== */
let RR_LEISURE_DENOMS=null;
(function(){
  const baseStack=rrLeisureStackedSvg,baseSummary=rrLeisureSummary;
  rrLeisureStackedSvg=function(buckets,labels,top){
    const den=RR_LEISURE_DENOMS;
    if(!den||den.length!==(buckets||[]).length)return baseStack(buckets,labels,top);
    const counts=buckets.map(rrLeisureBucketCounts),names=top.map(x=>x.name),n=Math.max(1,counts.length);
    const W=300/n,bw=Math.min(14,Math.max(3.5,W*.62)),base=88,h=70;
    const bars=counts.map((o,i)=>{
      const cx=i*W+W/2,d=den[i];
      if(!d)return `<text x="${cx}" y="103">${escapeLife(String(labels?.[i]??''))}</text>`;
      const sum=names.reduce((s,nm)=>s+Number(o[nm]||0),0),scale=Math.max(d,sum);
      let y=base;
      const segs=names.map((nm,j)=>{
        const v=Number(o[nm]||0);if(!v)return '';
        const hh=v/scale*h;y-=hh;
        return `<rect x="${cx-bw/2}" y="${y}" width="${bw}" height="${hh}" fill="${RR_FREE_COLORS[j%RR_FREE_COLORS.length]}"><title>${escapeLife(nm)} · ${v}일 (${Math.round(v/d*100)}%)</title></rect>`;
      }).join('');
      return `<rect class="rr-track" x="${cx-bw/2}" y="${base-h}" width="${bw}" height="${h}" rx="2"/>${segs}<text x="${cx}" y="103">${escapeLife(String(labels?.[i]??''))}</text>`;
    }).join('');
    return `<div class="rr-leisure-chartWrap"><svg class="rr-leisure-stacked" viewBox="0 0 300 108" role="img" aria-label="취미생활 월별 누적 막대 그래프">${bars}</svg><div class="rr-leisure-axisNote">높이 = 그 달 전체 일수 · 색 = 활동별 비율</div></div>`;
  };
  rrLeisureSummary=function(buckets,labels,showChart){
    const html=baseSummary.apply(this,arguments),den=RR_LEISURE_DENOMS;
    if(!den||den.length!==(buckets||[]).length)return html;
    const total=den.reduce((a,b)=>a+b,0);if(!total)return html;
    return html.replace(/<span class="rr-leisure-days">(\d+)일<\/span>/g,(m,d)=>`<span class="rr-leisure-days">${d}일 · ${Math.round(Number(d)/total*100)}%</span>`);
  };
  const baseYear=rrRenderYear;
  rrRenderYear=function(){
    const y=rrCursor.getFullYear(),today=rrTodayDate(),now=today.getFullYear();
    RR_LEISURE_DENOMS=Array.from({length:12},(_,m)=>{
      const dim=new Date(y,m+1,0).getDate();
      if(y>now||(y===now&&m>today.getMonth()))return 0;
      if(y===now&&m===today.getMonth())return today.getDate();
      return dim;
    });
    try{return baseYear.apply(this,arguments);}finally{RR_LEISURE_DENOMS=null;}
  };
})();

/* ===== start-end time text ===== */
function rrDurationRangeText(def,dateKey){
  try{
    const d=normalizeDailyCareDefinition(def);
    if(d.id==='sleep'){
      const x=calendarDaySleepRecord(dateKey);
      if(Number.isFinite(x.bed)&&Number.isFinite(x.dur))return `${calendarDayHM(x.bed)}–${calendarDayHM(x.bed+x.dur)}`;
      return '';
    }
    const p=dailyCareStoredPoint(d,dateKey);
    const raw=p&&p.raw&&typeof p.raw==='object'?p.raw:{};
    if(!raw.start&&!raw.end)return '';
    return `${raw.start||'–'}–${raw.end||'–'}`;
  }catch(e){return '';}
}
(function(){
  const base=rrDurationWeekCard;
  rrDurationWeekCard=function(def,days,labels){
    let html=base.apply(this,arguments),i=0;
    html=html.replace(/<\/div><\/button>/g,m=>{
      const d=days[i++];
      const t=d?rrDurationRangeText(def,rrIso(d)):'';
      return `</div><small class="rr-range">${escapeLife(t)}</small></button>`;
    });
    return html;
  };
  const baseSleep=renderSleep;
  renderSleep=function(){
    baseSleep.apply(this,arguments);
    try{
      const el=document.getElementById('sleepText');
      if(!el||!/기록 완료/.test(el.textContent))return;
      const x=calendarDaySleepRecord(activeDateKey);
      if(Number.isFinite(x.bed)&&Number.isFinite(x.dur))el.textContent=`${formatDurationMin(x.dur)} · ${calendarDayHM(x.bed)}–${calendarDayHM(x.bed+x.dur)}`;
    }catch(e){}
  };
  renderSleep();
})();

/* meal-protein link on/off */
function mealProteinLinkOn(){return mealLinkedIds().includes('protein');}
function mealLinkSummaryText(){
  const ids=mealLinkedIds();if(!ids.length)return '선택 없음';
  return ids.map(id=>(dailyCareDef(id)||{}).name||id).join(' · ');
}
function applyMealProteinLink(){
  document.body.classList.toggle('noMealProtein',!mealProteinLinkOn());
  const el=document.getElementById('mealLinkSummary');if(el)el.textContent=mealLinkSummaryText();
}
function openMealLinkSettings(){renderMealLinkSettings();document.getElementById('mealLinkModal')?.classList.remove('hide');}
function closeMealLinkSettings(){document.getElementById('mealLinkModal')?.classList.add('hide');applyMealProteinLink();}
function renderMealLinkSettings(){
  const root=document.getElementById('mealLinkList');if(!root)return;
  const on=new Set(mealLinkedIds());
  const defs=loadDailyCareDefinitions().map(normalizeDailyCareDefinition).filter(d=>d.type==='cumulative'&&!d.oneOff&&d.enabled!==false);
  root.innerHTML=defs.map(d=>`<div class="dailyCareSettingRow manageRow mealLinkRow ${on.has(d.id)?'on':''}" role="button" tabindex="0" aria-pressed="${on.has(d.id)}" onclick="toggleMealLinkItem('${d.id}')"><div class="dailyCareSettingMain"><div class="dailyCareSettingName">${escapeLife(d.icon||'')} ${escapeLife(d.name)}</div><div class="dailyCareSettingMeta">누적형${d.unit?' · '+escapeLife(d.unit):''}</div></div><span class="mealLinkCheck">${on.has(d.id)?'✓':''}</span></div>`).join('');
  const hint=document.getElementById('mealLinkHint');
  if(hint)hint.textContent=defs.length>1?'':'데일리케어에서 누적형 항목을 만들면 여기에 나타나요.';
}
function toggleMealLinkItem(id){
  const cur=mealLinkedIds(),next=cur.includes(id)?cur.filter(x=>x!==id):[...cur,id];
  try{localStorage.setItem(MEAL_LINK_KEY,JSON.stringify(next));localStorage.setItem('mealProteinLink_v1',next.includes('protein')?'1':'0');}catch(e){}
  renderMealLinkSettings();applyMealProteinLink();
  try{renderCustomDailyCare();}catch(e){}
}
applyMealProteinLink();


/* ===== in-app dialogs (replace native alert/confirm/prompt) ===== */
function appToast(msg){
  let t=document.getElementById('appToast');
  if(!t){t=document.createElement('div');t.id='appToast';t.className='appToast';document.body.appendChild(t);}
  t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),Math.min(7000,2400+String(msg).length*45));
}
let _appDlg=null;
function _appDialogEl(){
  if(_appDlg)return _appDlg;
  const o=document.createElement('div');o.id='appDialog';o.className='routineActionOverlay hide';
  o.innerHTML='<div class="routineInputCard" role="dialog" aria-modal="true"><div class="appDialogMsg"></div><input class="routineInputField appDialogInput hide" type="text" autocomplete="off"><div class="routineInputActions"><button type="button" class="appDialogCancel">취소</button><button type="button" class="primary appDialogOk">확인</button></div></div>';
  document.body.appendChild(o);_appDlg=o;return o;
}
function _appDialog(msg,{input=false,def='',numeric=false,ok='확인',cancel=true}={}){
  return new Promise(resolve=>{
    const o=_appDialogEl(),msgEl=o.querySelector('.appDialogMsg'),inp=o.querySelector('.appDialogInput'),bOk=o.querySelector('.appDialogOk'),bNo=o.querySelector('.appDialogCancel');
    msgEl.textContent=String(msg??'');
    inp.classList.toggle('hide',!input);inp.value=input?String(def??''):'';inp.inputMode=numeric?'decimal':'text';
    bOk.textContent=ok;bNo.style.display=cancel?'':'none';
    o.querySelector('.routineInputActions').style.gridTemplateColumns=cancel?'1fr 1fr':'1fr';
    const done=v=>{o.classList.add('hide');o.removeEventListener('click',onBg);document.removeEventListener('keydown',onKey,true);bOk.onclick=bNo.onclick=null;resolve(v);};
    const onBg=e=>{if(e.target===o)done(input?null:false);};
    const onKey=e=>{if(e.key==='Escape'){e.preventDefault();done(input?null:false);}else if(e.key==='Enter'&&(input||!cancel||document.activeElement===bOk)){e.preventDefault();done(input?inp.value:true);}};
    bOk.onclick=()=>done(input?inp.value:true);bNo.onclick=()=>done(input?null:false);
    o.addEventListener('click',onBg);document.addEventListener('keydown',onKey,true);
    o.classList.remove('hide');
    if(input)setTimeout(()=>{inp.focus();inp.select();},30);else setTimeout(()=>bOk.focus(),30);
  });
}
function _appConfirmLabel(msg){
  const t=String(msg);
  if(/초기화/.test(t))return '초기화';if(/삭제/.test(t))return '삭제';if(/복원|되돌/.test(t))return '복원';
  if(/새로 시작/.test(t))return '새로 시작';if(/교체/.test(t))return '교체';if(/취소/.test(t))return '타이머 취소';return '확인';
}
function appConfirm(msg,opts){return _appDialog(msg,Object.assign({ok:_appConfirmLabel(msg)},opts||{}));}
function appPrompt(msg,def,opts){return _appDialog(msg,Object.assign({input:true,def:def,numeric:/분 단위|값을 입력/.test(String(msg)),ok:'확인'},opts||{}));}
function appAlert(msg){
  const t=String(msg??'');
  if(t.length<=40&&!/\n/.test(t)&&!/새로고침/.test(t)){appToast(t);return;}
  _appDialog(t,{cancel:false,ok:'확인'});
}


/* ===== DAILY CARE: 숫자형 2개씩 한 칸 · 길게 눌러 순서 변경 ===== */
function dcAllCards(){return [...document.querySelectorAll('.dailyCareGrid .dailyCareItemCard[data-daily-care-id]')];}

applyDailyCareTodayOrder=function(){dcLayout();};
(function(){
  const o=renderCustomDailyCare;
  renderCustomDailyCare=function(){
    document.querySelectorAll('.dailyCareGrid .dailyCareItemCard[data-dc-custom]').forEach(c=>c.remove());
    document.querySelectorAll('.dailyCareGrid .dailyCareNumPair').forEach(w=>w.remove());
    const root=document.getElementById('customDailyCareGrid');if(root)root.innerHTML='';
    const saved=applyDailyCareTodayOrder;
    applyDailyCareTodayOrder=function(){root&&[...root.children].forEach(c=>c.dataset.dcCustom='1');dcLayout();};
    try{return o.apply(this,arguments);}finally{applyDailyCareTodayOrder=saved;}
  };
  document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('.tapRow,.manageRow')&&e.target===document.activeElement){e.preventDefault();e.target.click();}});
})();
resetCustomDailyCare=function(id){
  writeDailyCareMetricValue(activeDateKey,id,mealTotalFor(typeof lifeLogKey==='function'?lifeLogKey():activeDateKey,id));
  renderCustomDailyCare();renderDailyCareDashboard();
};
(function(){
  const o2=renderCustomDailyCare;
  renderCustomDailyCare=function(){
    const v=o2.apply(this,arguments);
    mealLinkedIds().filter(id=>id!=='protein').forEach(id=>{
      const c=document.querySelector(`.dailyCareGrid .dailyCareItemCard[data-daily-care-id="${CSS.escape(id)}"]`);
      if(c){c.onclick=e=>showMealBreakdown(id,e);c.classList.add('mealLinked');}
    });
    return v;
  };
})();
try{renderCustomDailyCare()}catch(e){}

function showMealBreakdown(id,ev){
  if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button'))return;
  const d=dailyCareDef(id)||{name:id,unit:''},u=d.unit||'',fmt=v=>formatDailyCareNumber(v);
  const key=typeof lifeLogKey==='function'?lifeLogKey():activeDateKey;
  const total=id==='protein'?(Number(state?.proteinG)||0):(dailyCareNumericValue(key,id)??0);
  if(!mealLinkedIds().includes(id)){if(id==='protein')void appAlert(`오늘 ${d.name} ${fmt(total)}${u}`);return;}
  const meal=mealTotalFor(key,id),manual=Math.round((total-meal)*100)/100;
  void appAlert(`오늘 ${d.name} ${fmt(total)}${u}\n\n식사 기록  ${fmt(meal)}${u}\n직접 입력  ${manual>0?'+':manual<0?'−':''}${fmt(Math.abs(manual))}${u}`);
}
function showProteinBreakdown(ev){showMealBreakdown('protein',ev);}

let dcDragState=null;
function startDcDrag(e){
  const el=e.currentTarget;if(!el)return;
  try{el.setPointerCapture?.(e.pointerId);}catch(_){}
  dcDragState={el,id:String(el.dataset.dailyCareId||''),pointerId:e.pointerId,target:null};
}
function moveDcDrag(ev){
  const st=dcDragState;if(!st)return;
  const hit=document.elementsFromPoint(ev.clientX,ev.clientY).map(n=>n.closest?.('.dailyCareItemCard[data-daily-care-id]')).find(c=>c&&c!==st.el);
  document.querySelectorAll('.dcDropTarget').forEach(n=>n.classList.remove('dcDropTarget'));
  st.target=hit||null;if(hit)hit.classList.add('dcDropTarget');
}
function endDcDrag(ev){
  const st=dcDragState;dcDragState=null;
  document.querySelectorAll('.dcDropTarget').forEach(n=>n.classList.remove('dcDropTarget'));
  if(!st||!st.target)return;
  const full=normalizedDailyCareTodayOrder(),from=full.indexOf(st.id),tid=String(st.target.dataset.dailyCareId||''),to=full.indexOf(tid);
  if(from<0||to<0)return;
  full.splice(from,1);
  full.splice(from<to?full.indexOf(tid)+1:full.indexOf(tid),0,st.id);
  localStorage.setItem(DAILY_CARE_TODAY_ORDER_KEY,JSON.stringify(full));
  dcLayout();
}

/* keep input sheets above the on-screen keyboard */
(function(){
  const vv=window.visualViewport;
  function fit(){
    document.querySelectorAll('.routineActionOverlay').forEach(o=>{
      if(o.classList.contains('hide')){o.style.top='';o.style.height='';o.style.bottom='';return;}
      if(vv){
        const t=Math.round(vv.offsetTop)+'px',h=Math.round(vv.height)+'px';
        if(o.style.top!==t)o.style.top=t;
        if(o.style.height!==h)o.style.height=h;
        if(o.style.bottom!=='auto')o.style.bottom='auto';
      }
    });
  }
  if(vv){vv.addEventListener('resize',fit);}
  new MutationObserver((()=>{let q=0;return()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;fit();});};})()).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
  document.addEventListener('focusin',()=>{setTimeout(fit,60);setTimeout(fit,300);});
  document.addEventListener('focusout',()=>setTimeout(fit,300));
})();

/* ===== 캘린더: 좌우로 밀어서 이동 (달력 = 월, 하단 기록 = 하루) ===== */
(function(){
  let st=null;
  const view=()=>document.getElementById('viewCalendar');
  function shiftDay(delta){
    const d=parseDateKeyLocal(calendarSelectedKey);d.setDate(d.getDate()+delta);
    calendarSelectedKey=getLocalDateKey(d);
    calendarCursor=new Date(d.getFullYear(),d.getMonth(),1);
    renderLifeCalendar();
  }
  function animate(el,dir){
    if(!el)return;const c=dir>0?'calSlideNext':'calSlidePrev';
    el.classList.remove('calSlideNext','calSlidePrev');void el.offsetWidth;el.classList.add(c);
    setTimeout(()=>el.classList.remove(c),260);
  }
  document.addEventListener('touchstart',e=>{
    const v=view();if(!v||v.classList.contains('hide')||e.touches.length!==1){st=null;return;}
    const t=e.target;if(!t.closest)return;
    if(t.closest('input,textarea,select,.routineActionOverlay,.lifeModal'))return;
    const zone=t.closest('.calWrap')?'month':t.closest('#calendarDetail')?'day':null;
    st=zone?{zone,x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now()}:null;
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(!st)return;const s0=st;st=null;
    const t=e.changedTouches[0],dx=t.clientX-s0.x,dy=t.clientY-s0.y;
    if(Date.now()-s0.t>700||Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.6)return;
    const dir=dx<0?1:-1;
    if(s0.zone==='month')moveCalendarMonth(dir);else shiftDay(dir);
    animate(document.getElementById(s0.zone==='month'?'calendarGrid':'calendarDetail'),dir);
  },{passive:true});
  document.addEventListener('touchcancel',()=>{st=null;},{passive:true});
  window.calendarShiftDay=shiftDay;
})();

/* ===== 책 목록: 여러 권 선택해서 삭제 ===== */
let bookEditMode=false;const bookSelected=new Set();
function visibleBookIds(){return [...document.querySelectorAll('#bookList .bookCard[data-book-id]')].map(c=>c.dataset.bookId);}
function toggleBookEditMode(){bookEditMode=!bookEditMode;bookSelected.clear();renderBooks();}
function toggleBookSelect(id){if(bookSelected.has(id))bookSelected.delete(id);else bookSelected.add(id);renderBooks();}
function selectAllBooks(){
  const ids=visibleBookIds(),all=ids.length&&ids.every(id=>bookSelected.has(id));
  ids.forEach(id=>{if(all)bookSelected.delete(id);else bookSelected.add(id);});renderBooks();
}
async function deleteSelectedBooks(){
  const ids=[...bookSelected];if(!ids.length)return;
  if(!await appConfirm(`선택한 ${ids.length}권을 목록에서 삭제할까요? 날짜별 독서기록은 유지됩니다.`))return;
  saveBooks(loadBooks().filter(x=>!bookSelected.has(x.id)));
  for(const id of ids){try{await deleteBookCoverBlob(id);}catch(_){}}
  bookSelected.clear();renderBooks();appToast(`${ids.length}권을 삭제했어요`);
}
(function(){
  const o=renderBooks;
  renderBooks=function(){
    const r=o.apply(this,arguments);
    const view=document.getElementById('viewBooks');
    view?.classList.toggle('bookEditing',bookEditMode);
    const have=new Set(loadBooks().map(b=>b.id));[...bookSelected].forEach(id=>{if(!have.has(id))bookSelected.delete(id);});
    const cards=[...document.querySelectorAll('#bookList .bookCard[data-book-id]')];
    if(bookEditMode)cards.forEach(c=>{
      const id=c.dataset.bookId;c.setAttribute('onclick',`toggleBookSelect('${id}')`);
      c.classList.toggle('bookSel',bookSelected.has(id));
      c.insertAdjacentHTML('afterbegin',`<span class="bookSelMark" aria-hidden="true">${bookSelected.has(id)?'✓':''}</span>`);
    });
    const info=document.getElementById('bookEditInfo'),btns=document.getElementById('bookEditBtns');
    if(info)info.textContent=bookEditMode?`${bookSelected.size}권 선택`:(cards.length?`${cards.length}권`:'');
    if(btns)btns.innerHTML=bookEditMode
      ?`<button type="button" onclick="selectAllBooks()">${cards.length&&cards.every(c=>bookSelected.has(c.dataset.bookId))?'선택 해제':'전체 선택'}</button><button type="button" class="bookEditDelete" ${bookSelected.size?'':'disabled'} onclick="deleteSelectedBooks()">삭제${bookSelected.size?` (${bookSelected.size})`:''}</button><button type="button" class="bookEditDone" onclick="toggleBookEditMode()">완료</button>`
      :(cards.length?`<button type="button" onclick="toggleBookEditMode()">편집</button>`:'');
    return r;
  };
  const f=setBookLibraryFilter;
  setBookLibraryFilter=function(){bookSelected.clear();return f.apply(this,arguments);};
})();

/* ===== 책 정렬: 같은 기준 다시 누르면 오름/내림 전환 ===== */
let bookSortDir='asc';
const BOOK_SORTS={registered:'등록순',start:'읽기 시작일순',finish:'완독일순',title:'제목순'};
const BOOK_SORT_DEF={registered:'asc',start:'desc',finish:'desc',title:'asc'};
function bookSortLabel(){const d=bookSortDir==='asc';return BOOK_SORTS[bookSortMode]+' '+(d?'↑':'↓');}
function bookSortHint(m,d){
  if(m==='title')return d==='asc'?'ㄱ→ㅎ':'ㅎ→ㄱ';
  if(m==='registered')return d==='asc'?'오래된':'최근';
  return d==='desc'?'최근':'오래된';
}
function renderBookSortMenu(){
  const menu=document.getElementById('bookSortMenu');if(!menu)return;
  menu.innerHTML=Object.keys(BOOK_SORTS).map(m=>{const on=m===bookSortMode;const d=on?bookSortDir:BOOK_SORT_DEF[m];
    return `<button type="button" class="${on?'on':''}" onclick="pickBookSort('${m}',event)"><span>${BOOK_SORTS[m]}</span><span>${bookSortHint(m,d)} ${d==='asc'?'↑':'↓'}</span></button>`;}).join('');
  const b=document.getElementById('bookSortBtn');if(b)b.textContent=bookSortLabel();
}
function toggleBookSortMenu(e){e?.stopPropagation();const m=document.getElementById('bookSortMenu');renderBookSortMenu();m.classList.toggle('hide');}
function pickBookSort(m,e){
  e?.stopPropagation();
  if(m===bookSortMode)bookSortDir=bookSortDir==='asc'?'desc':'asc';
  else{bookSortMode=m;bookSortDir=BOOK_SORT_DEF[m];}
  renderBooks();renderBookSortMenu();
}
document.addEventListener('click',e=>{if(!e.target.closest('#bookSortWrap'))document.getElementById('bookSortMenu')?.classList.add('hide');});
setBookSort=function(mode){pickBookSort(mode);};
(function(){const f=setBookLibraryFilter;setBookLibraryFilter=function(v){if(v==='완독')bookSortDir='desc';return f.apply(this,arguments);};})();
sortBookRows=function(rows){
  const indexed=rows.map((book,index)=>({book,index}));
  const cmp=(a,b)=>{
    if(bookSortMode==='start'){const av=String(a.book.startDate||''),bv=String(b.book.startDate||'');if(av!==bv)return bv.localeCompare(av);}
    else if(bookSortMode==='finish'){const av=latestBookFinishDate(a.book),bv=latestBookFinishDate(b.book);if(av!==bv)return bv.localeCompare(av);}
    else if(bookSortMode==='title'){const c=String(a.book.title||'').localeCompare(String(b.book.title||''),'ko');if(c)return c;}
    else if(bookSortMode==='registered'){const c=bookRegKey(a.book,a.index)-bookRegKey(b.book,b.index);if(c)return c;}
    return a.index-b.index;
  };
  // 기준 비교는 "자연 순서"(날짜=최근 먼저, 제목=ㄱ먼저, 등록=저장 순서)를 내림/기본으로 보고, 방향이 반대면 뒤집음
  indexed.sort(cmp);
  if(bookSortDir!==BOOK_SORT_DEF[bookSortMode])indexed.reverse();
  return indexed.map(x=>x.book);
};
(function(){
  const o=renderBooks;
  renderBooks=function(){
    const r=o.apply(this,arguments);
    const row=document.getElementById('bookSortRow');
    row?.classList.remove('hide');
    row?.classList.toggle('noSort',bookLibraryFilter==='읽고싶어');
    row?.classList.toggle('editing',!!bookEditMode);
    renderBookSortMenu();
    return r;
  };
})();

/* ===== 상단 고정 높이 측정 ===== */
(function(){
  function m(){const t=document.querySelector('.lifeTop');if(t)document.documentElement.style.setProperty('--topH',t.offsetHeight+'px');}
  window.addEventListener('resize',m);window.addEventListener('load',m);
  const o=lifeNavigate;lifeNavigate=function(){const r=o.apply(this,arguments);m();return r;};
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(m);
  m();setTimeout(m,300);
})();
/* ===== 루틴 관리: 편집 후 목록으로 복귀 ===== */
editRoutineFromManager=function(id){openRoutineModal(id);};
(function(){
  const c=closeRoutineModal;
  closeRoutineModal=function(){
    const r=c.apply(this,arguments);
    const m=document.getElementById('inactiveRoutineManagerModal');
    if(m&&!m.classList.contains('hide'))renderInactiveRoutineManager();
    return r;
  };
})();

/* 고정 영역이 화면의 45%보다 크면 고정 해제(아래 내용이 가려지지 않게) */
(function(){
  const sel=['#booksFixed','#viewAll_v2 .recordHero'];
  function fit(){
    const lim=window.innerHeight*0.6;const was=document.body.classList.contains('scrolled');document.body.classList.remove('scrolled');
    sel.forEach(q=>{const e=document.querySelector(q);if(!e)return;
      if(e.offsetParent===null)return;
      e.classList.remove('noStick');
      if(e.offsetHeight>lim)e.classList.add('noStick');});
    if(was)document.body.classList.add('scrolled');
  }
  window.addEventListener('resize',fit);window.addEventListener('scroll',()=>{},{passive:true});
  const o=lifeNavigate;lifeNavigate=function(){const r=o.apply(this,arguments);setTimeout(fit,0);return r;};
  ['render','renderBooks','renderRecordDashboard','renderLifeGuide'].forEach(n=>{try{const f=window[n];if(typeof f==='function')window[n]=function(){const r=f.apply(this,arguments);setTimeout(fit,0);return r;};}catch(e){}});
  setTimeout(fit,100);setInterval(()=>{if(!document.hidden)fit();},3000);
})();

(function(){
  let on=false;
  function upd(){
    const y=window.scrollY;const n=on?(y>6):(y>40);
    if(n!==on){on=n;document.body.classList.toggle('scrolled',on);
      const t=document.querySelector('.lifeTop');if(t)document.documentElement.style.setProperty('--topH',t.offsetHeight+'px');}
  }
  window.addEventListener('scroll',upd,{passive:true});
  const o=lifeNavigate;lifeNavigate=function(){const r=o.apply(this,arguments);setTimeout(upd,30);return r;};
})();

/* ===== 책 등록 순서: 오래된 등록이 앞, 최근 등록이 맨 뒤 ===== */
function bookRegKey(b,idx){
  const id=String(b&&b.id||'');
  let m=id.match(/^excel_(\d+)$/);if(m)return Number(m[1]);
  m=id.match(/^book_(\d{10,})$/);if(m)return Number(m[1]);
  const t=Date.parse(b&&b.createdAt||'');if(!isNaN(t))return t;
  return 1e6+(idx||0);
}
(function migrateBookOrder(){
  try{
    if(localStorage.getItem('bookOrderMigrated_v1')==='done')return;
    const list=loadBooks();
    if(Array.isArray(list)&&list.length>1){
      const sorted=list.map((b,i)=>({b,i,k:bookRegKey(b,i)})).sort((x,y)=>x.k-y.k||x.i-y.i).map(x=>x.b);
      saveBooks(sorted);
    }
    localStorage.setItem('bookOrderMigrated_v1','done');
  }catch(e){}
})();

/* range 텍스트를 취침/기상 두 칸으로 분리 */
(function(){
  const b=rrDurationWeekCard;
  rrDurationWeekCard=function(){
    return b.apply(this,arguments).replace(/<small class="rr-range">([^<]*)<\/small>/g,(m,t)=>{
      const p=t.split('–');
      return p.length===2&&p[0]&&p[1]?`<small class="rr-range"><i>${rrTm(p[0])}</i><i>–</i><i>${rrTm(p[1])}</i></small>`:m;
    });
  };
})();
/* ===== 캘린더 선택 날짜 미니 바 ===== */
(function(){
  const EN={'일':'SUN','월':'MON','화':'TUE','수':'WED','목':'THU','금':'FRI','토':'SAT'};
  const bar=()=>document.getElementById('calDayBar');
  function label(){
    try{const d=parseDateKeyLocal(calendarSelectedKey);const w=['일','월','화','수','목','금','토'][d.getDay()];
      const link=calendarSelectedKey<=todayKey?`<span class="calDayGo" role="button" onclick="openTodayForDate('${calendarSelectedKey}')">기록하기 ›</span>`:'';
      return `<span><b>${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')} ${EN[w]}</b>${d.getFullYear()}</span>${link}`;}catch(e){return '';}
  }
  function upd(){
    const el=bar(),v=document.getElementById('viewCalendar'),w=document.querySelector('#viewCalendar .calWrap');if(!el)return;
    if(!v||v.classList.contains('hide')||!w){el.classList.remove('show');return;}
    const topH=document.querySelector('.lifeTop')?.offsetHeight||60;
    const lb=label();if(el._lb!==lb){el.innerHTML=lb;el._lb=lb;}
    el.classList.add('show');
  }
  let _uq=0;window.addEventListener('scroll',()=>{if(_uq)return;_uq=requestAnimationFrame(()=>{_uq=0;upd();});},{passive:true});window.addEventListener('resize',upd);
  const r=renderLifeCalendar;renderLifeCalendar=function(){const x=r.apply(this,arguments);upd();return x;};
  const n=lifeNavigate;lifeNavigate=function(){const x=n.apply(this,arguments);setTimeout(upd,40);return x;};
})();

/* 글자 크기 단계 개편: 예전 기본→작게, 예전 크게→기본, 새 단계→크게 */
(function(){
  try{
    if(localStorage.getItem('fontScaleMigrated_v2')==='done')return;
    const v=localStorage.getItem(FONT_SIZE_KEY);
    const map={normal:'small',large:'normal',small:'small'};
    localStorage.setItem(FONT_SIZE_KEY,v&&map[v]?map[v]:'small');
    localStorage.setItem('fontScaleMigrated_v2','done');
  }catch(e){}
  try{applyFontSizeSetting();}catch(e){}
})();

/* ===== 시간형 데일리케어: 카드에는 시간 길이만, 세부 시각은 터치하면 ===== */
function showTimeBreakdown(id,ev){
  if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button'))return;
  const key=activeDateKey;
  if(id==='sleep'){
    const sess=loadSleepSession();
    if(sess&&sess.startAt){void appAlert(`수면 진행 중\n\n취침  ${fmtHM(new Date(sess.startAt))}`);return;}
    const x=calendarDaySleepRecord(key);
    if(Number.isFinite(x.bed)&&Number.isFinite(x.dur)){
      void appAlert(`수면 ${formatDurationMin(x.dur)}\n\n취침  ${calendarDayHM(x.bed)}\n기상  ${calendarDayHM(x.bed+x.dur)}`);
    }else void appAlert('수면 기록이 아직 없어요.');
    return;
  }
  const d=normalizeDailyCareDefinition(dailyCareDef(id)||{id,name:id});
  const sess=getDailyCareDurationSession(id);
  if(sess&&sess.startAt){
    const lines=[];if(d.durationTrackStart)lines.push(`${d.durationStartLabel||'시작'}  ${fmtHM(new Date(sess.startAt))}`);
    void appAlert(`${d.name} 진행 중${lines.length?'\n\n'+lines.join('\n'):''}`);return;
  }
  const raw=readDailyCareMetricValue(key,id);const val=raw&&typeof raw==='object'?raw:{};
  const lines=[];
  if(d.durationTrackStart&&val.start)lines.push(`${d.durationStartLabel||'시작'}  ${val.start}`);
  if(d.durationTrackEnd&&val.end)lines.push(`${d.durationEndLabel||'종료'}  ${val.end}`);
  if(d.durationTrackMinutes&&Number.isFinite(Number(val.minutes)))lines.unshift(`${formatDailyCareDuration(Number(val.minutes))}`);
  void appAlert(lines.length?`${d.name}\n\n${lines.join('\n')}`:`${d.name} 기록이 아직 없어요.`);
}
(function(){
  const sleepCard=()=>document.querySelector('.dailyCareItemCard[data-daily-care-id="sleep"]');
  function bindSleep(){const c=sleepCard();if(c&&!c.dataset.tb){c.dataset.tb='1';c.setAttribute('onclick','showTimeBreakdown("sleep",event)');}}
  const rs=renderSleep;
  renderSleep=function(){
    const r=rs.apply(this,arguments);
    try{
      const el=document.getElementById('sleepText');
      if(el){
        const t=el.textContent||'';
        if(/진행 중/.test(t))el.textContent=t.replace(/\s*·.*$/,'');
        else if(/–/.test(t))el.textContent=t.split(' · ')[0];
      }
    }catch(e){}
    bindSleep();return r;
  };
  const rc=renderCustomDailyCare;
  renderCustomDailyCare=function(){
    const r=rc.apply(this,arguments);
    try{
      loadDailyCareDefinitions().map(normalizeDailyCareDefinition).filter(d=>!d.builtin&&!d.oneOff&&d.type==='duration').forEach(d=>{
        const card=document.querySelector(`#customDailyCareGrid .dailyCareItemCard[data-daily-care-id="${d.id}"]`);if(!card)return;
        card.setAttribute('onclick',`showTimeBreakdown('${d.id}',event)`);
        const meta=card.querySelector('.dailyCareMeta');if(!meta)return;
        const sess=getDailyCareDurationSession(d.id);
        if(sess&&sess.startAt){
          if(d.durationTrackMinutes){const m=Math.max(0,Math.floor((Date.now()-new Date(sess.startAt).getTime())/60000));meta.textContent=`${formatDailyCareDuration(m)} 진행 중`;}
          else meta.textContent='진행 중';
          return;
        }
        const raw=readDailyCareMetricValue(activeDateKey,d.id),val=raw&&typeof raw==='object'?raw:null;
        if(val&&d.durationTrackMinutes&&Number.isFinite(Number(val.minutes)))meta.textContent=formatDailyCareDuration(Number(val.minutes));
      });
    }catch(e){}
    return r;
  };
  try{renderSleep();renderCustomDailyCare();}catch(e){}
})();

/* ===== 모든 입력 시트가 키보드 위로 올라오게 (lifeModal) ===== */
(function(){
  const vv=window.visualViewport;
  function fit(){
    document.querySelectorAll('.lifeModal').forEach(o=>{
      const sheet=o.querySelector('.lifeSheet');
      if(o.classList.contains('hide')){o.style.top='';o.style.height='';o.style.bottom='';if(sheet)sheet.style.maxHeight='';return;}
      if(vv){
        const t=Math.round(vv.offsetTop)+'px',h=Math.round(vv.height)+'px',mh=Math.max(200,Math.round(vv.height)-12)+'px';
        if(o.style.top!==t)o.style.top=t;
        if(o.style.height!==h)o.style.height=h;
        if(o.style.bottom!=='auto')o.style.bottom='auto';
        if(sheet&&sheet.style.maxHeight!==mh)sheet.style.maxHeight=mh;
      }
    });
  }
  let fitRaf=0;const fitSoon=()=>{if(fitRaf)return;fitRaf=requestAnimationFrame(()=>{fitRaf=0;fit();});};
  if(vv){vv.addEventListener('resize',fitSoon);}
  new MutationObserver((()=>{let q=0;return()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;fit();});};})()).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
  function reveal(e){
    const t=e.target;if(!t||!t.closest||!t.closest('.lifeSheet'))return;
    if(!/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;
    [120,400].forEach(ms=>setTimeout(()=>{fit();},ms));
  }
  document.addEventListener('focusin',reveal);
  document.addEventListener('focusout',()=>setTimeout(fit,300));
})();

/* ===== 단발성 기록: 이미 입력한 기록 삭제 ===== */
(function(){
  const o=openRoutineInputSheet;
  openRoutineInputSheet=function(ctx){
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
  };
})();
async function deleteSnackRecordFromSheet(){
  const ctx=routineInputContext;if(!ctx||ctx.mode!=='snack'||ctx.index===null||ctx.index===undefined)return;
  if(!await appConfirm('이 기록을 삭제할까요?'))return;
  const k=ctx.dateKey||lifeLogKey(),snacks=loadSnackRecords(),rows=Array.isArray(snacks[k])?snacks[k]:[];
  rows.splice(ctx.index,1);
  if(rows.length)snacks[k]=rows;else delete snacks[k];
  saveSnackRecords(snacks);
  const calendarEdit=!!ctx.calendarEdit;
  closeRoutineInputSheet();
  try{update();}catch(e){}
  renderLifeCalendar();try{renderRecordDashboard();}catch(e){}
  if(calendarEdit)renderCalendarDetail(k);
  appToast('삭제했어요');
}
/* 숫자형(건강 숫자형 단발성 포함) 팝업에도 삭제 */
(function(){
  const box=document.querySelector('#dailyCareNumericModal .lifeActions');
  if(box&&!box.querySelector('.dailyCarePopupDelete')){
    const b=document.createElement('button');b.type='button';b.id='dailyCareNumericDeleteBtn';b.className='dailyCarePopupDelete hide';b.textContent='삭제';
    b.onclick=deleteCustomDailyCareNumericRecord;box.insertBefore(b,box.firstChild);
  }
  const o=openCustomDailyCareNumericPopup;
  openCustomDailyCareNumericPopup=function(id){
    const r=o.apply(this,arguments);
    const has=dailyCareNumericValue(activeDateKey,id)!==null;
    document.getElementById('dailyCareNumericDeleteBtn')?.classList.toggle('hide',!has);
    return r;
  };
})();
async function deleteCustomDailyCareNumericRecord(){
  const id=dailyCareNumericPopupId;if(!id)return;
  if(!await appConfirm('이 날짜의 기록을 삭제할까요?'))return;
  removeDailyCareMetricValue(activeDateKey,id);
  closeCustomDailyCareNumericPopup();
  renderCustomDailyCare();try{renderDailyCareDashboard();}catch(e){}
  try{renderLifeCalendar();renderRecordDashboard();}catch(e){}
  appToast('삭제했어요');
}

/* ===== 캘린더 → 선택한 날짜의 투데이로 이동 ===== */
function openTodayForDate(k){
  if(!k)return;
  if(k>todayKey){appAlert('미래 날짜는 기록할 수 없어요.');return;}
  if(k===todayKey)backToToday();
  else{const dp=document.getElementById('datePicker');if(dp){dp.value=k;loadDate();}}
  lifeNavigate('today');
}


/* ===== 내 책 검색 ===== */
function openMyBookSearch(){
  const m=document.getElementById('librarySearchModal');if(!m)return;
  m.classList.remove('hide');
  const i=document.getElementById('librarySearchInput');if(i){i.value='';}
  renderLibrarySearch();
  setTimeout(()=>{try{i&&i.focus();}catch(e){}},80);
}
function closeLibrarySearch(){document.getElementById('librarySearchModal')?.classList.add('hide');}
function renderLibrarySearch(){
  const root=document.getElementById('librarySearchList');if(!root)return;
  const q=String(document.getElementById('librarySearchInput')?.value||'').trim().toLowerCase().replace(/\s+/g,'');
  if(!q){root.innerHTML='<div class="librarySearchEmpty">검색어를 입력하세요.</div>';return;}
  const rows=loadBooks().filter(b=>[b.title,b.author,b.publisher,b.genre].map(x=>String(x||'').toLowerCase().replace(/\s+/g,'')).some(x=>x.includes(q)));
  if(!rows.length){root.innerHTML='<div class="librarySearchEmpty">일치하는 책이 없어요.</div>';return;}
  root.innerHTML=rows.slice(0,50).map(b=>`<button type="button" class="librarySearchItem" onclick="pickLibraryBook('${escapeLife(b.id)}')">${bookCoverImg(b)}<span class="lsX"><div class="lsT">${escapeLife(b.title)}</div><div class="lsM">${escapeLife([b.author,b.publisher].filter(Boolean).join(' · '))}</div><div class="lsM">${escapeLife([b.status==='읽고싶어'?'관심있어':b.status==='완독'?'다읽었어':b.status,b.genre].filter(Boolean).join(' · '))}</div></span></button>`).join('');
  try{hydrateCustomBookCovers(root);}catch(e){}
}
function pickLibraryBook(id){closeLibrarySearch();openBookModal(id);}

/* ===== NOTE 모아보기 ===== */
let noteDiaryDesc=true;
function openNoteDiary(){
  const m=document.getElementById('noteDiaryModal');if(!m)return;
  const i=document.getElementById('noteDiarySearch');if(i)i.value='';
  renderNoteDiary();m.classList.remove('hide');
}
function closeNoteDiary(){document.getElementById('noteDiaryModal')?.classList.add('hide');}
function toggleNoteDiarySort(){noteDiaryDesc=!noteDiaryDesc;renderNoteDiary();}
function renderNoteDiary(){
  const root=document.getElementById('noteDiaryList');if(!root)return;
  const btn=document.getElementById('noteDiarySortBtn');if(btn)btn.textContent=noteDiaryDesc?'최신순':'오래된순';
  const q=String(document.getElementById('noteDiarySearch')?.value||'').trim().toLowerCase();
  const notes=loadDailyNotes();
  let keys=Object.keys(notes).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&String(notes[k]||'').trim()&&(!q||String(notes[k]).toLowerCase().includes(q))).sort();
  if(noteDiaryDesc)keys.reverse();
  if(!keys.length){root.innerHTML=`<div class="librarySearchEmpty">${q?'일치하는 노트가 없어요.':'아직 작성한 노트가 없어요.'}</div>`;return;}
  const wd=['일','월','화','수','목','금','토'];
  let html='',cur='';
  keys.forEach(k=>{
    const d=parseDateKeyLocal(k),ym=`${d.getFullYear()}년 ${d.getMonth()+1}월`;
    if(ym!==cur){cur=ym;html+=`<div class="noteDiaryMonth">${ym}</div>`;}
    let ph='';try{const a=(typeof loadDailyPhotos==='function'?loadDailyPhotos()[k]:null)||[];if(a.length&&document.getElementById('todayPhotoBtn')&&getComputedStyle(document.getElementById('todayPhotoBtn')).display!=='none')ph=a[0];}catch(e){}
    html+=`<button type="button" class="noteDiaryItem${ph?' ndHasPhoto':''}" onclick="noteDiaryGo('${k}')"><div class="ndBody"><div class="nd">${d.getMonth()+1}.${d.getDate()} ${wd[d.getDay()]}</div><div class="nt">${escapeLife(String(notes[k]).trim())}</div></div>${ph?`<img class="ndThumb" src="${ph}" alt="" loading="lazy">`:''}</button>`;
  });
  root.innerHTML=html;
}
function noteDiaryGo(k){
  closeNoteDiary();
  try{if(document.getElementById('viewCalendar')?.classList.contains('hide'))lifeNavigate('calendar');}catch(e){}
  const d=parseDateKeyLocal(k);calendarCursor=new Date(d.getFullYear(),d.getMonth(),1);
  selectCalendarDate(k);
  setTimeout(()=>{const c=[...document.querySelectorAll('#calendarDetail .calInfoCard')].find(x=>/^NOTE/.test(x.querySelector('h4')?.textContent.trim()||''));
    if(c){c.scrollIntoView({block:'center',behavior:'smooth'});c.classList.add('ndFlash');setTimeout(()=>c.classList.remove('ndFlash'),1400);}},120);
}

/* ===== 책 검색: Cloudflare Worker 경유 (Daum + 국립중앙도서관) ===== */
const BOOK_API_BASE='https://routine-check-api.candidp3.workers.dev';
try{localStorage.removeItem('nationalLibraryApiKey_v1');localStorage.removeItem('data4LibraryApiKey_v1');}catch(e){}
async function bookApiGet(path,params){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const res=await fetch(`${BOOK_API_BASE}${path}?${new URLSearchParams(params).toString()}`,{method:'GET',mode:'cors',credentials:'omit',signal:controller.signal});
    if(!res.ok)throw new Error(`book-api-${res.status}`);
    return await res.json();
  }finally{clearTimeout(timer);}
}
async function nationalLibrarySearch(query){
  const parsed=typeof query==='object'&&query?query:parseBookSearchQuery(query);
  const params={page_size:'12'};
  if(parsed.isIsbn)params.isbn=parsed.isbn;
  else{
    if(parsed.title)params.title=parsed.title;
    if(parsed.author)params.author=parsed.author;
    if(parsed.publisher)params.publisher=parsed.publisher;
    if(!parsed.title&&!parsed.author&&!parsed.publisher)params.title=parsed.raw;
  }
  const data=await bookApiGet('/nl',params);
  const code=nationalLibraryErrorCode(data);
  if(code&&code!=='200'&&code!=='0')throw new Error(`national-library-api-${code}`);
  return data;
}
async function daumBookSearch(parsed){
  const params={size:'12'};
  if(parsed.isIsbn){params.query=parsed.isbn;params.target='isbn';}
  else{
    const parts=[parsed.title,parsed.author,parsed.publisher].filter(Boolean);
    params.query=parts.length?parts.join(' '):parsed.raw;
    if(parts.length===1){params.target=parsed.title?'title':parsed.author?'person':'publisher';}
  }
  return await bookApiGet('/daum',params);
}
function mapDaumBooks(data){
  return (Array.isArray(data?.documents)?data.documents:[]).map(d=>{
    const authors=(d.authors||[]).map(x=>String(x).trim()).filter(Boolean);
    const trans=(d.translators||[]).map(x=>String(x).trim()).filter(Boolean);
    let author=authors.join(', ');
    if(trans.length)author+=`${author?' ;':''}${trans.join(', ')} 옮김`;
    const isbns=String(d.isbn||'').split(/\s+/).filter(Boolean);
    const isbn=isbns.find(x=>x.length===13)||isbns[0]||'';
    return {
      title:String(d.title||'').trim(),
      author,
      publisher:String(d.publisher||'').trim(),
      publishDate:String(d.datetime||'').slice(0,10),
      genre:'',detail:'',
      coverUrl:normalizeCoverUrl(d.thumbnail||''),
      isbn:cleanIsbn(isbn),
      description:String(d.contents||'').trim(),
      source:'Daum'
    };
  }).filter(x=>x.title);
}
async function searchBookOnline(parsedOverride=null){
  const input=document.getElementById('bookSearchQuery');
  const status=document.getElementById('bookSearchStatus');
  const root=document.getElementById('bookSearchResults');
  const q=input?.value.trim()||'';
  const parsed=parsedOverride||parseBookSearchQuery(q);
  const hasFieldQuery=parsed.isIsbn||[parsed.title,parsed.author,parsed.publisher].some(v=>String(v||'').trim());
  if(!hasFieldQuery){if(status)status.textContent='책 제목, 저자, 출판사 또는 ISBN 중 하나를 입력해 주세요.';return;}
  if(status)status.textContent='검색 중…';
  if(root)root.innerHTML='';
  bookSearchResultsCache=[];
  const [daumR,nlR]=await Promise.allSettled([daumBookSearch(parsed),nationalLibrarySearch(parsed)]);
  let daumRows=daumR.status==='fulfilled'?mapDaumBooks(daumR.value):[];
  let nlRows=nlR.status==='fulfilled'?mapNationalLibraryData(nlR.value):[];
  if(parsed.isIsbn){
    const exact=rows=>rows.filter(b=>cleanIsbn(b.isbn)===parsed.isbn);
    daumRows=exact(daumRows);nlRows=exact(nlRows);
  }
  bookSearchResultsCache=mergeBookSearchCandidates([daumRows,nlRows],parsed);
  if(status){
    const notes=[];
    if(daumR.status==='rejected')notes.push('Daum 연결 실패');
    if(nlR.status==='rejected')notes.push('국립중앙도서관 연결 실패');
    if(bookSearchResultsCache.length){
      const sources=[daumRows.length?'Daum':'',nlRows.length?'국립중앙도서관':''].filter(Boolean).join(' + ');
      status.textContent=`${bookSearchResultsCache.length}개 결과 · ${sources}${notes.length?' · '+notes.join(' · '):''}`;
    }else if(daumR.status==='rejected'&&nlR.status==='rejected'){
      status.textContent='온라인 도서 검색에 실패했어요. 네트워크를 확인하거나 직접 입력해 주세요.';
    }else{
      status.textContent=parsed.isIsbn
        ?'해당 ISBN의 검색 결과가 없어요. ISBN을 확인하거나 제목으로 검색해 주세요.'
        :'검색 결과가 없어요. 제목·저자·출판사 중 일부만 입력하거나 조합을 줄여 다시 검색해 주세요.';
    }
  }
  if(root)root.innerHTML=bookSearchResultsCache.map((b,i)=>`<button type="button" class="bookSearchResult" onclick="applyBookSearchResult(${i})">
      ${bookSearchCoverHtml(b.coverUrl)}
      <span class="bookSearchResultText">
        <span class="bookSearchResultTitle">${escapeLife(b.title||'제목 없음')}</span>
        <span class="bookSearchResultMeta">${escapeLife([b.author,b.publisher,b.publishDate,b.isbn?`ISBN ${b.isbn}`:'',b.source].filter(Boolean).join(' · '))}</span>
      </span>
  </button>`).join('');
};

/* ===== 테마 색 + 항목별 그래프 색 ===== */
const THEME_KEY='themeColor_v1';
const THEME_PALETTES={"red": {"light": {"base": {"g": "#f2a3a6", "gs": "#e0525a", "gd": "#a23b43", "gl": "#fdeaea"}, "t2": {"g": "#8ec9ec", "gs": "#4292bd", "gd": "#306481", "gl": "#e2f2fc"}, "t3": {"g": "#c3b7ee", "gs": "#8d7cbf", "gd": "#615583", "gl": "#f0ecfd"}, "n": {"bg": "#f9f6f5", "card": "#ffffff", "soft": "#faf4f3", "soft2": "#fdf9f9", "line": "#efe8e8", "line2": "#e4d7d6"}}, "dark": {"base": {"g": "#e4757a", "gs": "#f59a9d", "gd": "#fcd0d2", "gl": "#46262a"}, "t2": {"g": "#61add8", "gs": "#7fc7f0", "gd": "#bee1f7", "gl": "#223743"}, "t3": {"g": "#a797da", "gs": "#c0b1f2", "gd": "#ddd6f8", "gl": "#353144"}, "n": {"bg": "#181414", "card": "#251f1e", "soft": "#312928", "soft2": "#2c2423", "line": "#392f2e", "line2": "#4d403f"}}}, "orange": {"light": {"base": {"g": "#f6b384", "gs": "#ec7a2c", "gd": "#a3521a", "gl": "#fff0e3"}, "t2": {"g": "#8ec9ec", "gs": "#4292bd", "gd": "#306481", "gl": "#e2f2fc"}, "t3": {"g": "#c3b7ee", "gs": "#8d7cbf", "gd": "#615583", "gl": "#f0ecfd"}, "n": {"bg": "#f8f6f4", "card": "#ffffff", "soft": "#f9f5f1", "soft2": "#fcfaf7", "line": "#eee9e6", "line2": "#e3d9d2"}}, "dark": {"base": {"g": "#e8934f", "gs": "#f6b07a", "gd": "#fbd6b6", "gl": "#43301f"}, "t2": {"g": "#61add8", "gs": "#7fc7f0", "gd": "#bee1f7", "gl": "#223743"}, "t3": {"g": "#a797da", "gs": "#c0b1f2", "gd": "#ddd6f8", "gl": "#353144"}, "n": {"bg": "#171412", "card": "#241f1c", "soft": "#302a25", "soft2": "#2b2521", "line": "#37302b", "line2": "#4c413a"}}}, "yellow": {"light": {"base": {"g": "#f8d556", "gs": "#eab308", "gd": "#8a6500", "gl": "#fff7d1"}, "t2": {"g": "#8ec9ec", "gs": "#4292bd", "gd": "#306481", "gl": "#e2f2fc"}, "t3": {"g": "#c3b7ee", "gs": "#8d7cbf", "gd": "#615583", "gl": "#f0ecfd"}, "n": {"bg": "#f9f8f3", "card": "#ffffff", "soft": "#f8f6ec", "soft2": "#fcfbf5", "line": "#eeebe0", "line2": "#e0dccb"}}, "dark": {"base": {"g": "#d3ab27", "gs": "#f4cb3f", "gd": "#fbe7a0", "gl": "#3d3515"}, "t2": {"g": "#61add8", "gs": "#7fc7f0", "gd": "#bee1f7", "gl": "#223743"}, "t3": {"g": "#a797da", "gs": "#c0b1f2", "gd": "#ddd6f8", "gl": "#353144"}, "n": {"bg": "#161512", "card": "#22201b", "soft": "#2d2a22", "soft2": "#27251e", "line": "#363229", "line2": "#4a453a"}}}, "green": {"light": {"base": {"g": "#8fd1b5", "gs": "#3f9c7c", "gd": "#2f6b55", "gl": "#e2f4ec"}, "t2": {"g": "#8ec9ec", "gs": "#4292bd", "gd": "#306481", "gl": "#e2f2fc"}, "t3": {"g": "#c3b7ee", "gs": "#8d7cbf", "gd": "#615583", "gl": "#f0ecfd"}}, "dark": {"base": {"g": "#5fb797", "gs": "#7fd0b0", "gd": "#bfe6d4", "gl": "#223a31"}, "t2": {"g": "#61add8", "gs": "#7fc7f0", "gd": "#bee1f7", "gl": "#223743"}, "t3": {"g": "#a797da", "gs": "#c0b1f2", "gd": "#ddd6f8", "gl": "#353144"}}}, "blue": {"light": {"base": {"g": "#9cc4f2", "gs": "#3b82d6", "gd": "#285a9a", "gl": "#e6f1fd"}, "t2": {"g": "#81d0d4", "gs": "#1c9ba1", "gd": "#1c6a6e", "gl": "#dff4f5"}, "t3": {"g": "#ccb4ea", "gs": "#9778ba", "gd": "#67537f", "gl": "#f2ecfb"}, "n": {"bg": "#f5f7f9", "card": "#ffffff", "soft": "#f2f6fa", "soft2": "#f8fafd", "line": "#e7ebef", "line2": "#d4dce4"}}, "dark": {"base": {"g": "#5b9be0", "gs": "#86b8f4", "gd": "#c2dcfb", "gl": "#243649"}, "t2": {"g": "#49b6bb", "gs": "#6dcfd4", "gd": "#b8e6e8", "gl": "#1d3a3b"}, "t3": {"g": "#b193d5", "gs": "#caaeed", "gd": "#e2d4f5", "gl": "#383043"}, "n": {"bg": "#131518", "card": "#1d2125", "soft": "#262c31", "soft2": "#22272c", "line": "#2c3239", "line2": "#3c454d"}}}, "purple": {"light": {"base": {"g": "#c4b0f0", "gs": "#8a63d2", "gd": "#5b3f9a", "gl": "#f1ebfd"}, "t2": {"g": "#8ec9ec", "gs": "#4292bd", "gd": "#306481", "gl": "#e2f2fc"}, "t3": {"g": "#a8c0f4", "gs": "#6a87c6", "gd": "#4a5d87", "gl": "#e8effe"}, "n": {"bg": "#f7f6f8", "card": "#ffffff", "soft": "#f6f5f9", "soft2": "#fafafd", "line": "#ebe9ef", "line2": "#dcd9e3"}}, "dark": {"base": {"g": "#9a7de0", "gs": "#bba2f4", "gd": "#ddd0fa", "gl": "#352d47"}, "t2": {"g": "#61add8", "gs": "#7fc7f0", "gd": "#bee1f7", "gl": "#223743"}, "t3": {"g": "#85a2e1", "gs": "#a0bcf9", "gd": "#ccdcfc", "gl": "#2c3446"}, "n": {"bg": "#151418", "card": "#211f24", "soft": "#2c2a30", "soft2": "#27252b", "line": "#333038", "line2": "#45424c"}}}, "pink": {"light": {"base": {"g": "#f2a5c4", "gs": "#e2679c", "gd": "#a8386a", "gl": "#fdebf3"}, "t2": {"g": "#8ec9ec", "gs": "#4292bd", "gd": "#306481", "gl": "#e2f2fc"}, "t3": {"g": "#c3b7ee", "gs": "#8d7cbf", "gd": "#615583", "gl": "#f0ecfd"}, "n": {"bg": "#faf5f7", "card": "#ffffff", "soft": "#fbf3f6", "soft2": "#fdf8fa", "line": "#f0e7ec", "line2": "#e5d6de"}}, "dark": {"base": {"g": "#e079a6", "gs": "#f59fc3", "gd": "#fcd3e4", "gl": "#46262f"}, "t2": {"g": "#61add8", "gs": "#7fc7f0", "gd": "#bee1f7", "gl": "#223743"}, "t3": {"g": "#a797da", "gs": "#c0b1f2", "gd": "#ddd6f8", "gl": "#353144"}, "n": {"bg": "#181416", "card": "#251f22", "soft": "#312829", "soft2": "#2c2426", "line": "#392f33", "line2": "#4d3f45"}}}};

/* 색 9가지 (2026-11-25): 기본 7색 + 아쿠아(초록과 파랑 사이) · 슬레이트(푸른빛 회색) — 테마·순환 색 모두 같은 순서 */
(function(){
  const N=THEME_PALETTES.blue.light.n,ND=THEME_PALETTES.blue.dark.n;
  const aqua={light:{base:{g:'#8fd0dc',gs:'#1f97b3',gd:'#16697d',gl:'#ddf3f8'}},dark:{base:{g:'#3fb3c9',gs:'#6fd0e3',gd:'#b9e9f2',gl:'#1c3a40'}}};
  const slate={light:{base:{g:'#a9b6c8',gs:'#5f6f86',gd:'#3f4a5a',gl:'#e9edf2'}},dark:{base:{g:'#7f8ea4',gs:'#a6b4c8',gd:'#d3dbe6',gl:'#2a313b'}}};
  aqua.light.t2=THEME_PALETTES.blue.light.base;aqua.light.t3=THEME_PALETTES.purple.light.base;aqua.dark.t2=THEME_PALETTES.blue.dark.base;aqua.dark.t3=THEME_PALETTES.purple.dark.base;
  slate.light.t2=THEME_PALETTES.blue.light.base;slate.light.t3=THEME_PALETTES.green.light.base;slate.dark.t2=THEME_PALETTES.blue.dark.base;slate.dark.t3=THEME_PALETTES.green.dark.base;
  if(N){aqua.light.n=N;slate.light.n=N;}if(ND){aqua.dark.n=ND;slate.dark.n=ND;}
  const all=Object.assign({},THEME_PALETTES,{aqua,slate});
  Object.keys(THEME_PALETTES).forEach(k=>delete THEME_PALETTES[k]);
  ['red','orange','yellow','green','aqua','blue','purple','pink','slate'].forEach(k=>{THEME_PALETTES[k]=all[k];});
})();const THEME_LABELS={red:'빨강',orange:'주황',yellow:'노랑',green:'그린',aqua:'청록',blue:'파랑',purple:'보라',pink:'분홍',slate:'회색'};
function getThemeColor(){try{const v=localStorage.getItem(THEME_KEY);return THEME_PALETTES[v]?v:'green';}catch(e){return 'green';}}
function themeCssBlock(p,withBase){
  const b=p.base,o=[];
  if(withBase)o.push(`--accent:${b.gs};--accent-dark:${b.gd};--accent-soft:${b.gl};--life-accent:${b.gs};--rc-g:${b.g};--rc-bl:${b.g};--rc-gd:${b.gd};--rc-gl:${b.gl};--rc-gs:${b.gs};--rc-solid:${b.gs}`);
  if(withBase&&p.n){const n=p.n;o.push(`--rc-bg:${n.bg};--life-bg:${n.bg};--warm-bg:${n.bg};--rc-card:${n.card};--life-card:${n.card};--surface:${n.card};--rc-soft:${n.soft};--life-soft:${n.soft};--rc-soft2:${n.soft2};--accent-surface:${n.soft2};--rc-line:${n.line};--line:${n.line};--life-line:${n.line};--rc-line2:${n.line2};--box-line:${n.line2}`);}
  ['t2','t3'].forEach(k=>o.push(`--${k}-g:${p[k].g};--${k}-gs:${p[k].gs};--${k}-gd:${p[k].gd};--${k}-gl:${p[k].gl}`));
  return o.join(';');
}
function applyThemeColor(){
  const name=getThemeColor(),pal=THEME_PALETTES[name],withBase=name!=='green';
  let st=document.getElementById('themeColorStyle');
  if(!st){st=document.createElement('style');st.id='themeColorStyle';document.head.appendChild(st);}
  document.documentElement.dataset.tc=name;
  st.textContent=`:root:root{${themeCssBlock(pal.light,withBase)}}@media (prefers-color-scheme:dark){:root:root{${themeCssBlock(pal.dark,withBase)}}}`;
  renderThemeChoices();
}
function setThemeColor(name){
  if(!THEME_PALETTES[name])return;
  try{localStorage.setItem(THEME_KEY,name);}catch(e){}
  applyThemeColor();
}
function renderThemeChoices(){
  const root=document.getElementById('themeColorChoices');if(!root)return;
  const cur=getThemeColor();
  root.innerHTML=Object.keys(THEME_PALETTES).map(n=>`<button type="button" class="themeSwatch ${n===cur?'on':''}" role="radio" aria-checked="${n===cur}" aria-label="${THEME_LABELS[n]}" title="${THEME_LABELS[n]}" onclick="setThemeColor('${n}')"><i style="background:${THEME_PALETTES[n].light.base.gs}"></i></button>`).join('');
}
function rcSetColor(c,col){[...c.classList].filter(x=>x.startsWith('rcc-')).forEach(x=>c.classList.remove(x));if(col)c.classList.add('rcc-'+col);}
function tagRecordTones(){
  const out=document.getElementById('rrOut');if(!out)return;
  out.querySelectorAll('.rr-card').forEach(c=>{
    delete c.dataset.tone;
    if(c.classList.contains('rr-time-card')){
      const rs=rrTimeRoutines();let one='';try{one=localStorage.getItem(RR_TIME_ONE)||'';}catch(e){}
      let i=rs.findIndex(x=>x.id===one);
      if(i<0){const on=[...c.querySelectorAll('.rr-metric-chip')].findIndex(x=>x.classList.contains('on'));i=on<0?0:on;}
      const st=DC_CYCLE.indexOf(getThemeColor());
      rcSetColor(c,DC_CYCLE[((st<0?0:st)+i)%DC_CYCLE.length]);
    }else if(c.querySelector('.rr-metric-chips .rr-metric-chip.on')&&c.querySelector('svg.rr-chart .rr-bar-mark,.rr-sleep-row')){
      rcSetColor(c,window.dcColorOf?window.dcColorOf(rrMetric):'');
    }else rcSetColor(c,'');
  });
}
(function(){
  const o=renderRecordDashboard;
  renderRecordDashboard=function(){const r=o.apply(this,arguments);try{tagRecordTones();}catch(e){}return r;};
})();
applyThemeColor();
(function(){const o=lifeNavigate;lifeNavigate=function(){const r=o.apply(this,arguments);try{renderThemeChoices();}catch(e){}return r;};})();

/* ===== 단발성 기록: 오늘 기록이 있으면 수정/추가 선택 ===== */
function oneOffTodaySnackRows(name){
  const k=lifeLogKey(),rows=loadSnackRecords()[k]||[];
  return rows.map((x,i)=>({x,i})).filter(r=>(String(r.x?.label||'').trim()||'간식')===name);
}
function shortText(t,n=16){t=String(t||'').replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n)+'…':t;}
(function(){
  const baseSnack=openSnackRecord;
  openSnackRecord=function(dateKey,index){
    if(arguments.length>0&&index!==undefined&&index!==null)return baseSnack.apply(this,arguments);
    const name=snackBtn().name;
    const exist=oneOffTodaySnackRows(name);
    if(!exist.length)return baseSnack.apply(this,arguments);
    const k=lifeLogKey();
    showRoutineActionSheet(`${name} · 오늘`,[
      ...exist.map(r=>({label:`수정 · ${shortText(r.x.text)}`,run:()=>baseSnack(k,r.i)})),
      {label:'새 기록 추가',kind:'primary',run:()=>baseSnack(k,null)}
    ]);
  };
  const baseQuick=openOneOffQuick;
  openOneOffQuick=function(id){
    const d=loadOneOffDefinitions().find(x=>x.id===id);if(!d)return baseQuick.apply(this,arguments);
    if(d.type==='numeric'){
      const cur=dailyCareNumericValue(activeDateKey,id);
      if(cur===null||cur===undefined)return baseQuick.apply(this,arguments);
      const def=normalizeDailyCareDefinition(dailyCareDef(id)||d);
      showRoutineActionSheet(`${oneOffLabel(d)} · 오늘 ${formatDailyCareNumber(cur)}${def.unit||''}`,[
        {label:'오늘 기록 수정',run:()=>{dailyCareNumericAddMode=false;baseQuick.call(this,id);}},
        {label:'새 기록 추가 (오늘 값에 더하기)',kind:'primary',run:()=>{syncOneOffNumericDefs();openCustomDailyCareNumericPopup(id);setNumericAddMode(true);}}
      ]);
      return;
    }
    const exist=oneOffTodaySnackRows(d.name);
    if(!exist.length)return baseQuick.apply(this,arguments);
    const k=lifeLogKey();
    const addNew=()=>openRoutineInputSheet({mode:'snack',title:`${d.name}`,hint:'간단히 적어주세요.',dateKey:k,index:null,value:'',label:d.name,calendarEdit:false});
    showRoutineActionSheet(`${oneOffLabel(d)} · 오늘 기록`,[
      ...exist.map(r=>({label:`수정 · ${shortText(r.x.text)}`,run:()=>openRoutineInputSheet({mode:'snack',title:'기록 수정',hint:'내용과 시간을 수정할 수 있어요.',dateKey:k,index:r.i,value:r.x.text||'',label:r.x.label||d.name,calendarEdit:true})})),
      {label:'새 기록 추가',kind:'primary',run:addNew}
    ]);
  };
})();
/* 숫자형 "추가" 모드: 입력값을 오늘 값에 더한다 */
let dailyCareNumericAddMode=false;
function setNumericAddMode(on){
  dailyCareNumericAddMode=!!on;
  const id=dailyCareNumericPopupId;if(!id||!on)return;
  const def=normalizeDailyCareDefinition(dailyCareDef(id)||{});
  const cur=dailyCareNumericValue(activeDateKey,id)??0;
  const input=document.getElementById('dailyCareNumericPopupInput');if(input){input.value='';}
  const hint=document.getElementById('dailyCareNumericPopupHint');
  if(hint)hint.textContent=`오늘 ${formatDailyCareNumber(cur)}${def.unit||''}에 더할 값을 입력해 주세요.`;
  const title=document.getElementById('dailyCareNumericModalTitle');
  if(title)title.textContent=`${[def.icon,def.name].filter(Boolean).join(' ')} 추가`;
  document.getElementById('dailyCareNumericDeleteBtn')?.classList.add('hide');
}
(function(){
  const saveN=saveCustomDailyCareNumericPopup,closeN=closeCustomDailyCareNumericPopup;
  saveCustomDailyCareNumericPopup=function(){
    if(dailyCareNumericAddMode){
      const id=dailyCareNumericPopupId;if(!id)return;
      const raw=String(document.getElementById('dailyCareNumericPopupInput')?.value??'').trim();
      const add=Number(raw.replace(',','.'));
      if(!raw||!Number.isFinite(add))return;
      const cur=dailyCareNumericValue(activeDateKey,id)??0;
      writeDailyCareMetricValue(activeDateKey,id,Math.max(0,cur+add));
      dailyCareNumericAddMode=false;
      closeN.call(this);
      renderCustomDailyCare();try{renderDailyCareDashboard();renderLifeCalendar();renderRecordDashboard();}catch(e){}
      return;
    }
    return saveN.apply(this,arguments);
  };
  closeCustomDailyCareNumericPopup=function(){dailyCareNumericAddMode=false;return closeN.apply(this,arguments);};
})();

/* ===== 생리주기: 설정 + 개선된 예측 + 가임기 안내 ===== */
const PERIOD_SET_KEY='periodSettings_v1';
function periodSettings(){
  let v={};try{v=JSON.parse(localStorage.getItem(PERIOD_SET_KEY)||'{}')||{};}catch(e){}
  const c=Number(v.cycle),l=Number(v.luteal);
  return {
    cycle:Number.isFinite(c)&&c>=21&&c<=45?Math.round(c):0,
    basis:[3,6,12].includes(Number(v.basis))?Number(v.basis):6,
    fertile:v.fertile!==false,
    luteal:Number.isFinite(l)&&l>=10&&l<=18?Math.round(l):14
  };
}
periodPrediction=function(){
  const {starts}=periodMarks(),st=periodSettings();
  if(!starts.length)return {ready:false,count:0,st};
  const lens=[];
  for(let i=1;i<starts.length;i++){const d=periodDiffDays(starts[i-1],starts[i]);if(d>=18&&d<=60)lens.push(d);}
  let used=lens.slice(-st.basis);
  if(used.length>=4){
    const sorted=[...used].sort((a,b)=>a-b),med=(sorted[(used.length-1)>>1]+sorted[used.length>>1])/2;
    const kept=used.filter(x=>Math.abs(x-med)<=7);
    if(kept.length>=3)used=kept;
  }
  const hasPrior=st.cycle>0;
  if(!hasPrior&&(starts.length<3||used.length<2))return {ready:false,count:starts.length,st};
  const prior=hasPrior?st.cycle:28,pw=hasPrior?2:1,n=used.length;
  let sw=0,sx=0;
  used.forEach((x,i)=>{const w=Math.pow(0.85,n-1-i);sw+=w;sx+=w*x;});
  const cycle=Math.round((prior*pw+sx)/(pw+sw));
  let margin=3;
  if(n>=2){
    const avg=sx/sw;
    const sd=Math.sqrt(used.reduce((a,x,i)=>a+Math.pow(0.85,n-1-i)*(x-avg)**2,0)/sw);
    margin=Math.max(1,Math.min(4,Math.round(sd)));
    if(n<3)margin=Math.max(margin,2);
  }
  const last=starts[starts.length-1];
  return {ready:true,count:starts.length,used:n,cycle,margin,last,next:periodAddDays(last,cycle),
    personal:n?Math.round(sx/sw):0,source:hasPrior?(n?'mixed':'input'):'records',st};
};
function periodFertileInfo(p){
  if(!p||!p.ready||!p.st.fertile)return null;
  const today=getLocalDateKey(new Date());
  for(let k=1;k<=6;k++){
    const nxt=periodAddDays(p.last,p.cycle*k),ov=periodAddDays(nxt,-p.st.luteal);
    const a=periodAddDays(ov,-5),b=periodAddDays(ov,1);
    if(b>=today)return {start:a,end:b,ov,inProgress:a<=today&&today<=b};
  }
  return null;
}
periodCardHTML=function(k){
  if(!periodEnabled())return '';
  const logs=loadPeriodLogs(),cur=logs[k],p=periodPrediction();
  const today=getLocalDateKey(new Date());
  let note;
  if(p.ready){
    const d=periodDiffDays(today,p.next);
    const left=d>0?`${d}일 남음`:d===0?'오늘':`${-d}일 지남`;
    const base=p.source==='records'?`최근 ${p.used}번 기록 기준`
      :p.source==='input'?`직접 입력한 ${p.st.cycle}일 기준`
      :`직접 입력한 ${p.st.cycle}일 + 최근 ${p.used}번 기록 기준`;
    note=`다음 시작 예정 <b>${periodShort(p.next)}</b> (±${p.margin}일) · ${left}`;
    const f=periodFertileInfo(p);
    if(f)note+=`<br>${f.inProgress?'가임기 예상 중 · ':'가임기 예상 '}${periodShort(f.start)} ~ ${periodShort(f.end)} · 배란 ${periodShort(f.ov)}`;
  }else{
    note=p.st.cycle?`시작일을 기록하면 다음 시작일을 예측해요`:`시작일 3번 기록 후 예측해요 (현재 ${p.count}번)`;
  }
  return `<div class="calInfoCard periodCard"><h4 class="rc-section-title">PERIOD</h4><div class="periodBtns"><button type="button" class="periodBtn ${cur==='start'?'on':''}" onclick="setPeriodMark('${k}','start')">시작</button><button type="button" class="periodBtn ${cur==='end'?'on':''}" onclick="setPeriodMark('${k}','end')">종료</button></div><div class="periodNote">${note}</div></div>`;
};
let periodDraft=null;
function openPeriodSettings(){
  periodDraft=periodSettings();
  const st=periodDraft;
  document.getElementById('periodSetCycle').value=st.cycle||'';
  document.getElementById('periodSetLuteal').value=st.luteal===14?'':st.luteal;
  const {starts}=periodMarks();
  const lens=[];for(let i=1;i<starts.length;i++){const d=periodDiffDays(starts[i-1],starts[i]);if(d>=18&&d<=60)lens.push(d);}
  const hint=document.getElementById('periodSetCycleHint');
  const auto=lens.length>=2?Math.round(lens.slice(-st.basis).reduce((a,b)=>a+b,0)/Math.min(lens.length,st.basis)):0;
  hint.textContent='생리 시작일부터 다음 시작 전날까지의 일수예요. 보통 21~35일이에요. 모르면 비워 두세요.'+(auto?` 지금 기록으로는 약 ${auto}일이에요.`:'');
  renderPeriodChoices();
  document.getElementById('periodSettingsModal').classList.remove('hide');
}
function closePeriodSettings(){document.getElementById('periodSettingsModal')?.classList.add('hide');periodDraft=null;}
function setPeriodChoice(key,val){if(!periodDraft)return;periodDraft[key]=val;renderPeriodChoices();}
function renderPeriodChoices(){
  if(!periodDraft)return;
  document.querySelectorAll('#periodSetBasis .periodChoice').forEach(b=>b.classList.toggle('on',Number(b.dataset.v)===periodDraft.basis));
  document.querySelectorAll('#periodSetFertile .periodChoice').forEach(b=>b.classList.toggle('on',(b.dataset.v==='1')===!!periodDraft.fertile));
}
function savePeriodSettings(){
  if(!periodDraft)return;
  const rc=String(document.getElementById('periodSetCycle').value||'').trim(),rl=String(document.getElementById('periodSetLuteal').value||'').trim();
  const c=rc?Number(rc):0,l=rl?Number(rl):14;
  if(rc&&!(Number.isFinite(c)&&c>=21&&c<=45)){appAlert('주기 길이는 21~45일 사이로 입력해 주세요. 모르면 비워 두세요.');return;}
  if(rl&&!(Number.isFinite(l)&&l>=10&&l<=18)){appAlert('황체기는 10~18일 사이로 입력해 주세요. 모르면 비워 두세요.');return;}
  try{localStorage.setItem(PERIOD_SET_KEY,JSON.stringify({cycle:c||0,basis:periodDraft.basis,fertile:!!periodDraft.fertile,luteal:l}));}catch(e){}
  closePeriodSettings();
  try{renderLifeCalendar();}catch(e){}
  appToast('저장했어요');
}

/* 캘린더 검색: 간식·식사 장소까지 포함 */
(function(){
  const base=calendarDateMatchesText;
  calendarDateMatchesText=function(dateKey,rawQuery){
    if(base.apply(this,arguments))return true;
    const q=String(rawQuery||'').trim().toLowerCase();if(!q)return true;
    const parts=[];
    (loadSnackRecords()[dateKey]||[]).forEach(x=>{if(x)parts.push(x.text||'',x.label||'');});
    const logs=loadLifeLogs()[dateKey];
    if(Array.isArray(logs))logs.forEach(l=>{if(l&&l.place)parts.push(l.place);});
    return parts.join(' ').toLowerCase().includes(q);
  };
})();

/* ===== 자유형 기록: 하루에 여러 개 추가 + 기간별 제목 모아보기 ===== */
function freeLogEntries(log){
  const a=[],m=String(log?.memo||'').trim();if(m)a.push(m);
  (Array.isArray(log?.extra)?log.extra:[]).forEach(x=>{x=String(x||'').trim();if(x)a.push(x);});
  return a;
}
(function(){
  const baseActions=openFreeRoutineActions;
  openFreeRoutineActions=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(!r||isMealFreeRoutine(r))return baseActions.apply(this,arguments);
    const log=getLifeDayLogs().find(x=>x.routineId===id);
    if(!log){recordFreeRoutine(id);return;}
    const ents=freeLogEntries(log);
    const acts=[{label:'기록 추가',kind:'primary',run:()=>addFreeEntry(id)}];
    acts.push(ents.length>1?{label:'기록 수정',run:()=>pickFreeEntryToEdit(id)}:{label:'기록 수정',run:()=>recordFreeRoutine(id)});
    acts.push({label:'체크 해제',kind:'danger',run:()=>clearFreeRoutineRecord(id)});
    showRoutineActionSheet(r.name,acts);
  };
  const baseMeta=lifeMeta;
  lifeMeta=function(r){
    if(r&&r.type==='free'&&!isMealFreeRoutine(r)){
      const log=getLifeDayLogs().find(x=>x.routineId===r.id);
      if(log&&Array.isArray(log.extra)&&log.extra.length)return freeLogEntries(log).join(' · ');
    }
    return baseMeta.apply(this,arguments);
  };
  const baseSave=saveRoutineInputSheet;
  saveRoutineInputSheet=function(){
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
  };
  const baseBuild=buildCalendarDayRecord;
  buildCalendarDayRecord=function(dateKey){
    const d=baseBuild.apply(this,arguments);
    if(!d||!Array.isArray(d.free))return d;
    const logs=loadLifeLogs()[dateKey]||[],routines=loadLifeRoutines(),out=[];
    d.free.forEach(f=>{
      if(f[1]==='free'){
        const r=routines.find(x=>x.block==='free'&&x.name===f[0]),log=r&&logs.find(x=>x.routineId===r.id);
        const ents=freeLogEntries(log);
        if(ents.length>1){ents.forEach((e,i)=>out.push([f[0],f[1],e,r.id,i]));return;}
        if(r){out.push([f[0],f[1],f[2],r.id,ents.length?0:-1]);return;}
      }
      out.push(f);
    });
    d.free=out;return d;
  };
  const baseText=calendarDateMatchesText;
  calendarDateMatchesText=function(dateKey,rawQuery){
    if(baseText.apply(this,arguments))return true;
    const q=String(rawQuery||'').trim().toLowerCase();if(!q)return true;
    const logs=loadLifeLogs()[dateKey];
    return Array.isArray(logs)&&logs.some(l=>Array.isArray(l?.extra)&&l.extra.some(x=>String(x||'').toLowerCase().includes(q)));
  };
})();
function addFreeEntry(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  openRoutineInputSheet({mode:'free',id,title:r.name,hint:'',value:'',freeMode:'add'});
}
function pickFreeEntryToEdit(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const log=getLifeDayLogs().find(x=>x.routineId===id),ents=freeLogEntries(log);
  showRoutineActionSheet(r.name+' · 수정할 기록',ents.map((e,i)=>({label:e.length>24?e.slice(0,24)+'…':e,run:()=>
    openRoutineInputSheet({mode:'free',id,title:r.name,hint:'기록 수정 · 비우면 삭제',value:e,entryIndex:i})})));
}
function rrPeriodInfo(){
  const today=rrTodayDate();let days,label;
  if(recordPeriod==='week'){days=rrWeekDays(rrCursor);label=`${days[0].getMonth()+1}.${days[0].getDate()} – ${days[6].getMonth()+1}.${days[6].getDate()}`;}
  else if(recordPeriod==='month'){const y=rrCursor.getFullYear(),m=rrCursor.getMonth();days=Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>new Date(y,m,i+1));label=`${y}년 ${m+1}월`;}
  else{const y=rrCursor.getFullYear();days=rrDaysBetween(new Date(y,0,1),new Date(y,11,31));label=`${y}년`;}
  return {days:days.filter(d=>d<=today),label};
}
function openLeisureTitles(name){
  const {days,label}=rrPeriodInfo();
  const routines=loadLifeRoutines(),books=loadBooks(),rlogs=loadReadingLogs();
  const readIds=new Set(routines.filter(r=>r.id==='free_read'||String(r.name||'').trim()==='독서').map(r=>r.id));
  const groups=new Map();let noTitle=0,totalDays=0;
  const fmt=k=>{const d=parseDateKeyLocal(k);return `${d.getMonth()+1}.${d.getDate()}`;};
  const add=(t,k,min)=>{const g=groups.get(t)||{dates:new Set(),min:0};g.dates.add(k);g.min+=min||0;groups.set(t,g);};
  days.forEach(d=>{
    const k=rrIso(d);let had=false,titled=false;
    if(name==='독서'){
      (Array.isArray(rlogs[k])?rlogs[k]:[]).forEach(x=>{had=true;const t=books.find(b=>b.id===x.bookId)?.title;if(t){add(t,k,Number(x.minutes)||0);titled=true;}});
      (loadLifeLogs()[k]||[]).filter(l=>readIds.has(l.routineId)&&calendarRoutineLogIsRecorded(l)).forEach(l=>{had=true;freeLogEntries(l).forEach(e=>{add(e,k,0);titled=true;});});
    }else{
      const rs=routines.filter(r=>r.block==='free'&&!readIds.has(r.id)&&r.name===name);
      (loadLifeLogs()[k]||[]).filter(l=>rs.some(r=>r.id===l.routineId)&&calendarRoutineLogIsRecorded(l)).forEach(l=>{had=true;freeLogEntries(l).forEach(e=>{add(e,k,0);titled=true;});});
    }
    if(had){totalDays++;if(!titled)noTitle++;}
  });
  const rows=[...groups.entries()].map(([t,g])=>{
    const n=g.dates.size,dt=n===1?fmt([...g.dates][0]):`${n}일`;
    return `<div class="leisureRow"><span class="lt">${escapeLife(t)}</span><span class="ld">${dt}${g.min?` · ${escapeLife(calendarDayDuration(g.min))}`:''}</span></div>`;
  }).join('');
  document.getElementById('leisureTitlesHead').textContent=`${name} · ${label}`;
  document.getElementById('leisureTitlesBody').innerHTML=(rows||'<div class="rr-empty">이 기간에 적어 둔 제목이 없어요.</div>')
    +(noTitle?`<div class="leisureNote">제목 없이 기록한 날 ${noTitle}일 (총 ${totalDays}일)</div>`:'');
  document.getElementById('leisureTitlesModal').classList.remove('hide');
}
function closeLeisureTitles(){document.getElementById('leisureTitlesModal')?.classList.add('hide');}
document.addEventListener('click',e=>{
  const it=e.target.closest&&e.target.closest('.rr-free-card .rr-leisure-item');if(!it)return;
  const sp=[...it.children].find(c=>c.tagName==='SPAN'&&!c.classList.contains('rr-leisure-days'));
  if(sp)openLeisureTitles(sp.textContent.trim());
});

/* ===== 캘린더 검색 결과 목록 + 일치 줄 강조 + 자유형 기록 수정 ===== */
function calHitMark(text,q){
  const t=String(text),i=t.toLowerCase().indexOf(q);
  if(i<0)return escapeLife(t.length>46?t.slice(0,46)+'…':t);
  const a=Math.max(0,i-12),b=Math.min(t.length,i+q.length+24);
  return (a>0?'…':'')+escapeLife(t.slice(a,i))+'<mark>'+escapeLife(t.slice(i,i+q.length))+'</mark>'+escapeLife(t.slice(i+q.length,b))+(b<t.length?'…':'');
}
function calendarSearchHits(raw){
  const q=String(raw||'').trim().toLowerCase();if(!q)return [];
  const routines=loadLifeRoutines(),lifeLogs=loadLifeLogs(),notes=loadDailyNotes(),snacks=loadSnackRecords(),keys=new Set();
  [lifeLogs,notes,snacks,loadReadingLogs()].forEach(o=>Object.keys(o).forEach(k=>keys.add(k)));
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^\d{4}-\d{2}-\d{2}$/.test(k))keys.add(k);}}catch(e){}
  const out=[];
  [...keys].filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().forEach(k=>{
    if(!calendarDateMatchesText(k,q))return;
    const items=[];
    const note=String(notes[k]||'');if(note.toLowerCase().includes(q))items.push('노트 · '+calHitMark(note.replace(/\s+/g,' '),q));
    (Array.isArray(lifeLogs[k])?lifeLogs[k]:[]).forEach(l=>{
      const r=routines.find(x=>x.id===l.routineId),name=r?String(r.name||''):'';
      const ents=freeLogEntries(l).filter(e=>e.toLowerCase().includes(q));
      ents.forEach(e=>items.push(escapeLife(name)+' · '+calHitMark(e,q)));
      if(!ents.length){
        if(l.place&&String(l.place).toLowerCase().includes(q))items.push(escapeLife(name)+' · '+calHitMark(l.place,q));
        else if(l.value!==null&&l.value!==undefined&&String(l.value).toLowerCase().includes(q))items.push(escapeLife(name)+' · '+calHitMark(String(l.value),q));
        else if(r&&(name+' '+(r.icon||'')).toLowerCase().includes(q))items.push(calHitMark(name,q));
      }
    });
    (Array.isArray(snacks[k])?snacks[k]:[]).forEach(x=>{const t=String(x?.text||'');if((t+' '+(x?.label||'')).toLowerCase().includes(q))items.push('간식 · '+calHitMark(t,q));});
    if(!items.length)items.push('루틴 기록');
    out.push({k,items});
  });
  return out;
}
function renderCalendarSearchResults(){
  const el=document.getElementById('calendarSearchResults');if(!el)return;
  const q=calendarSearchText.trim();
  if(!q||calendarRoutineFilterId){el.classList.add('hide');el.innerHTML='';return;}
  const hits=calendarSearchHits(q),wd=['일','월','화','수','목','금','토'],MAX=40;
  el.classList.remove('hide');
  if(!hits.length){el.innerHTML='<div class="calHitHead">일치하는 기록이 없어요.</div>';return;}
  el.innerHTML=`<div class="calHitHead">${hits.length}일에서 찾았어요 · 누르면 그 날짜로 이동해요</div>`+hits.slice(0,MAX).map(h=>{
    const d=parseDateKeyLocal(h.k),more=h.items.length>3?` <span class="hd">외 ${h.items.length-3}개</span>`:'';
    return `<button type="button" class="calHitRow" onclick="calendarSearchGo('${h.k}')"><div class="hd">${d.getFullYear()}.${d.getMonth()+1}.${d.getDate()} ${wd[d.getDay()]}</div><div class="ht">${h.items.slice(0,3).join('<br>')}${more}</div></button>`;
  }).join('')+(hits.length>MAX?`<div class="calHitHead">최근 ${MAX}일만 보여요. 검색어를 더 구체적으로 입력해 보세요.</div>`:'');
}
let calScrollToHit=false;
function calendarSearchGo(k){
  const d=parseDateKeyLocal(k);calendarCursor=new Date(d.getFullYear(),d.getMonth(),1);
  calScrollToHit=true;selectCalendarDate(k);
}
function highlightCalendarHits(){
  const root=document.getElementById('calendarDetail'),q=calendarSearchText.trim().toLowerCase();
  if(!root||!q||calendarRoutineFilterId){calScrollToHit=false;return;}
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
  while(walker.nextNode()){const n=walker.currentNode;if(n.nodeValue.toLowerCase().includes(q)&&!/^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(n.parentNode.tagName))nodes.push(n);}
  nodes.forEach(n=>{
    const t=n.nodeValue,low=t.toLowerCase(),frag=document.createDocumentFragment();let p=0,i;
    while((i=low.indexOf(q,p))>=0){
      if(i>p)frag.appendChild(document.createTextNode(t.slice(p,i)));
      const m=document.createElement('mark');m.className='calHit';m.textContent=t.slice(i,i+q.length);frag.appendChild(m);p=i+q.length;
    }
    if(p<t.length)frag.appendChild(document.createTextNode(t.slice(p)));
    n.parentNode.replaceChild(frag,n);
  });
  root.querySelectorAll('mark.calHit').forEach(m=>{const d=m.closest('details');if(d)d.open=true;});
  if(calScrollToHit){
    calScrollToHit=false;
    const first=root.querySelector('mark.calHit');
    if(first)setTimeout(()=>first.scrollIntoView({block:'center',behavior:'smooth'}),60);
  }
}
function editCalendarFreeEntry(k,id,idx){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  const log=(loadLifeLogs()[k]||[]).find(x=>x.routineId===id);if(!log)return;
  const ents=freeLogEntries(log);
  const acts=[];
  acts.push(idx>=0&&ents[idx]!==undefined
    ?{label:'수정',kind:'primary',run:()=>openRoutineInputSheet({mode:'free',id,title:r.name,hint:`${k} 기록 수정 · 비우면 삭제`,value:ents[idx],entryIndex:idx,dateKey:k,calendarEdit:true})}
    :{label:'수정',kind:'primary',run:()=>editCalendarRoutineRecord(k,id)});
  acts.push({label:'기록 추가',run:()=>openRoutineInputSheet({mode:'free',id,title:r.name,hint:`${k} 기록 추가`,value:'',freeMode:'add',dateKey:k,calendarEdit:true})});
  acts.push({label:'삭제',kind:'danger',run:()=>{
    if(idx>=0&&ents.length>1){
      const all=loadLifeLogs(),lg=(all[k]||[]).find(x=>x.routineId===id);if(!lg)return;
      const e=freeLogEntries(lg);e.splice(idx,1);
      lg.memo=e[0]||'';if(e.length>1)lg.extra=e.slice(1);else delete lg.extra;
      saveLifeLogs(all);refreshCalendarAfterEdit(k);
    }else removeCalendarCheckRecord(k,id);
  }});
  showRoutineActionSheet(`${r.name} · ${k.slice(5).replace('-','.')}`,acts);
}
function decorateCalendarFreeItems(k){
  const root=document.getElementById('calendarDetail');if(!root)return;
  const card=[...root.querySelectorAll('.rc-card')].find(c=>c.querySelector('.rc-section-title')?.textContent.trim()==='FREE TIME');if(!card)return;
  const data=buildCalendarDayRecord(k);if(!data)return;
  [...card.querySelectorAll('.rc-free-item')].forEach((el,i)=>{
    const f=data.free[i];if(!f||f[1]!=='free'||!f[3])return;
    el.classList.add('calEditable');el.setAttribute('role','button');el.tabIndex=0;
    el.onclick=()=>editCalendarFreeEntry(k,f[3],f[4]);
  });
}
(function(){
  const baseDetail=renderCalendarDetail;
  renderCalendarDetail=function(k){
    const r=baseDetail.apply(this,arguments);
    try{decorateCalendarFreeItems(k);}catch(e){}
    try{highlightCalendarHits();}catch(e){}
    return r;
  };
  const baseCal=renderLifeCalendar;
  renderLifeCalendar=function(){
    const r=baseCal.apply(this,arguments);
    try{renderCalendarSearchResults();}catch(e){}
    return r;
  };
})();

/* ===== 독서: 날짜별 책 연결 수정 (책 변경 / 시간 수정 / 삭제 / 추가) ===== */
let readingEditDate=null,readingPickCtx=null;
function readingBooksSorted(){
  const b=loadBooks();
  return [...b.filter(x=>x.status==='읽고있어'),...b.filter(x=>x.status!=='읽고있어')];
}
function readingTitleOf(id){return loadBooks().find(b=>b.id===id)?.title||'(삭제된 책)';}
function openReadingEntries(k){
  readingEditDate=k||lifeLogKey();
  renderReadingEntries();
  document.getElementById('readingEntriesModal').classList.remove('hide');
}
function closeReadingEntries(){document.getElementById('readingEntriesModal')?.classList.add('hide');}
function renderReadingEntries(){
  const k=readingEditDate,d=parseDateKeyLocal(k);
  document.getElementById('readingEntriesHead').textContent=`독서 기록 · ${d.getMonth()+1}.${d.getDate()}`;
  const rows=Array.isArray(loadReadingLogs()[k])?loadReadingLogs()[k]:[];
  document.getElementById('readingEntriesBody').innerHTML=rows.length
    ?rows.map((x,i)=>`<button type="button" class="readEntryRow" onclick="readingEntryActions(${i})"><span class="lt">⟪book⟫ ${escapeLife(readingTitleOf(x.bookId))}</span><span class="ld">${escapeLife(formatDurationMin(Number(x.minutes)||0))} ›</span></button>`).join('')
    :'<div class="rr-empty">연결된 책 기록이 없어요. 아래 버튼으로 책을 연결할 수 있어요.</div>';
}
function refreshAfterReadingEdit(){
  const k=readingEditDate;
  try{renderLifeCalendar();}catch(e){}
  try{renderCalendarDetail(calendarSelectedKey||k);}catch(e){}
  try{renderRecordDashboard();}catch(e){}
  try{if(typeof renderBooks==='function')renderBooks();}catch(e){}
  renderReadingEntries();
}
function readingEntryActions(i){
  const k=readingEditDate,rows=loadReadingLogs()[k]||[],x=rows[i];if(!x)return;
  showRoutineActionSheet(readingTitleOf(x.bookId),[
    {label:'책 변경',kind:'primary',run:()=>openReadingPicker({mode:'change',index:i})},
    {label:'시간 수정',run:async()=>{
      const v=await appPrompt('읽은 시간을 분 단위로 입력해 주세요.',String(Number(x.minutes)||''));
      if(v===null||v===undefined)return;
      const n=Number(String(v).trim());
      if(!Number.isFinite(n)||n<=0){appAlert('1 이상의 숫자를 입력해 주세요.');return;}
      const all=loadReadingLogs(),r=all[k]||[];if(!r[i])return;r[i].minutes=n;saveReadingLogs(all);refreshAfterReadingEdit();
    }},
    {label:'삭제',kind:'danger',run:async()=>{
      if(!await appConfirm('이 독서 기록을 삭제할까요?'))return;
      const all=loadReadingLogs(),r=all[k]||[];r.splice(i,1);
      if(r.length)all[k]=r;else delete all[k];
      saveReadingLogs(all);refreshAfterReadingEdit();
    }}
  ]);
}
function addReadingEntry(){openReadingPicker({mode:'add'});}
function openReadingPicker(ctx){
  const books=readingBooksSorted();
  if(!books.length){appAlert('먼저 BOOKS에서 책을 추가해 주세요.');return;}
  readingPickCtx=ctx;
  closeReadingEntries();
  document.getElementById('readingBookDuration').textContent=ctx.mode==='add'?'연결할 책을 선택하세요':'바꿀 책을 선택하세요';
  document.getElementById('readingPickList').innerHTML=books.map(b=>`<button class="readingPickBtn" onclick="pickReadingBook('${b.id}')">⟪book⟫ ${escapeLife(b.title)}<div class="bookAuthor">${escapeLife(b.author||'')}${b.status?` · ${escapeLife(b.status)}`:''}</div></button>`).join('');
  document.getElementById('readingBookModal').classList.remove('hide');
}
async function pickReadingBook(bookId){
  const ctx=readingPickCtx;if(!ctx)return;
  const k=readingEditDate;
  document.getElementById('readingBookModal').classList.add('hide');pendingReadingTimer=null;readingPickCtx=null;
  const all=loadReadingLogs(),rows=Array.isArray(all[k])?all[k]:[];
  if(ctx.mode==='change'){
    const x=rows[ctx.index];
    if(x){
      x.bookId=bookId;
      const dup=rows.findIndex((y,j)=>j!==ctx.index&&y.bookId===bookId);
      if(dup>=0){x.minutes=(Number(x.minutes)||0)+(Number(rows[dup].minutes)||0);rows.splice(dup,1);}
      all[k]=rows;saveReadingLogs(all);
    }
  }else{
    const v=await appPrompt('읽은 시간을 분 단위로 입력해 주세요.','');
    const n=Number(String(v??'').trim());
    if(v===null||v===undefined||!Number.isFinite(n)||n<=0){if(v!==null&&v!==undefined)appAlert('1 이상의 숫자를 입력해 주세요.');openReadingEntries(k);return;}
    addReadingLog(k,bookId,n);
  }
  refreshAfterReadingEdit();
  document.getElementById('readingEntriesModal').classList.remove('hide');
}
(function(){
  const baseClose=closeReadingBookModal;
  closeReadingBookModal=function(){
    const was=readingPickCtx;readingPickCtx=null;
    const r=baseClose.apply(this,arguments);
    if(was)document.getElementById('readingEntriesModal')?.classList.remove('hide');
    return r;
  };
  const baseTime=openTimeRoutineActions;
  
  const baseDetail=renderCalendarDetail;
  renderCalendarDetail=function(k){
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
  };
})();

/* 독서 시간을 직접 입력했을 때도 책 연결 */
(function(){
  const baseSave=saveRoutineInputSheet;
  const isRead=id=>{const r=loadLifeRoutines().find(x=>x.id===id);return !!r&&(r.id==='free_read'||String(r.name||'').trim()==='독서');};
  const dur=(k,id)=>{const l=(loadLifeLogs()[k]||[]).find(x=>x.routineId===id);return Number(l?.duration)||0;};
  const linked=k=>(Array.isArray(loadReadingLogs()[k])?loadReadingLogs()[k]:[]).reduce((a,x)=>a+(Number(x.minutes)||0),0);
  saveRoutineInputSheet=function(){
    const ctx=routineInputContext;
    if(!ctx||ctx.mode!=='time'||!isRead(ctx.id))return baseSave.apply(this,arguments);
    const k=ctx.dateKey||lifeLogKey(),before=dur(k,ctx.id),linkedBefore=linked(k),timeMode=ctx.timeMode;
    const r=baseSave.apply(this,arguments);
    const after=dur(k,ctx.id);
    const amt=timeMode==='add'?after-before:after-linkedBefore;
    if(after>0&&after!==before&&amt>0)setTimeout(()=>chooseBookForReadingTimer(k,amt),120);
    return r;
  };
})();

/* ===== BOOKS: 읽은 곳·소장·형태 직접 입력 ===== */
const BOOK_FMT_KNOWN=['종이책','전자책','오디오북'];
function bookCustomFormatOf(value){
  const raw=String(value||'').trim();if(!raw)return '';
  return raw.split(/\s*,\s*/).filter(Boolean).find(p=>!BOOK_FMT_KNOWN.includes(p))||'';
}
normalizeBookFormats=function(value){
  const raw=String(value||'').trim();if(!raw)return [];
  const parts=raw.split(/\s*,\s*/).filter(Boolean);
  const out=BOOK_FMT_KNOWN.filter(x=>parts.includes(x)),c=bookCustomFormatOf(raw);
  if(c)out.push(c);return out;
};
function bookFormatRefresh(custom){
  const btn=document.getElementById('bookFormatCustomBtn');
  if(btn){btn.dataset.val=custom||'';btn.textContent=custom||'직접 입력';btn.classList.toggle('on',!!custom);}
  const vals=[...document.querySelectorAll('#bookFormatChoices .bookFormatChoice.on[data-book-format]')].map(x=>x.dataset.bookFormat);
  if(custom)vals.push(custom);
  const hidden=document.getElementById('bookFormat');if(hidden)hidden.value=vals.join(', ');
}
setBookFormatSelection=function(value){
  const known=new Set(normalizeBookFormats(value));
  document.querySelectorAll('#bookFormatChoices .bookFormatChoice[data-book-format]').forEach(btn=>btn.classList.toggle('on',known.has(btn.dataset.bookFormat)));
  bookFormatRefresh(bookCustomFormatOf(value));
};
toggleBookFormat=function(btn){
  if(!btn)return;btn.classList.toggle('on');
  bookFormatRefresh(document.getElementById('bookFormatCustomBtn')?.dataset.val||'');
};
async function editBookFormatCustom(){
  const btn=document.getElementById('bookFormatCustomBtn');if(!btn)return;
  const cur=btn.dataset.val||'';
  const v=await appPrompt(cur?'형태를 직접 입력해 주세요. 비우면 삭제돼요.':'형태를 직접 입력해 주세요. (예: 잡지, 만화)',cur);
  if(v===null||v===undefined)return;
  const t=String(v).replace(/,/g,' ').trim();
  bookFormatRefresh(t);
}
function ensureBookSelectOptions(){
  const books=loadBooks();
  [['bookSource','source'],['bookOwnership','ownership']].forEach(([id,k])=>{
    const sel=document.getElementById(id);if(!sel)return;
    const have=new Set([...sel.options].map(o=>o.value||o.text));
    books.map(b=>String(b?.[k]||'').trim()).filter(Boolean).forEach(v=>{
      if(have.has(v))return;have.add(v);
      const o=document.createElement('option');o.textContent=v;sel.insertBefore(o,sel.querySelector('option[value="__custom__"]'));
    });
    sel.dataset.prev=sel.value;
  });
}
async function bookSelectCustom(sel){
  if(sel.value!=='__custom__'){sel.dataset.prev=sel.value;return;}
  const prev=sel.dataset.prev||'';
  const v=await appPrompt(sel.id==='bookSource'?'읽은 곳을 직접 입력해 주세요. (예: 밀리의서재)':'소장 방식을 직접 입력해 주세요. (예: 선물)','');
  const t=String(v??'').trim();
  if(!t){sel.value=prev;return;}
  let o=[...sel.options].find(x=>(x.value||x.text)===t);
  if(!o){o=document.createElement('option');o.textContent=t;sel.insertBefore(o,sel.querySelector('option[value="__custom__"]'));}
  sel.value=o.value||o.text;sel.dataset.prev=sel.value;
}
(function(){
  const baseOpen=openBookModal;
  openBookModal=async function(){ensureBookSelectOptions();const r=await baseOpen.apply(this,arguments);const si=document.getElementById('bookSource'),so=document.getElementById('bookOwnership');if(si)si.dataset.prev=si.value;if(so)so.dataset.prev=so.value;return r;};
  const baseCopy=copyBook;
  copyBook=async function(){ensureBookSelectOptions();return baseCopy.apply(this,arguments);};
})();

/* ===== RECORD: 블록 → 루틴 → 기간별 일 단위 체크 ===== */
let rhCtx=null;
function rhPeriod(){
  const today=rrTodayDate();let days,label,kind=recordPeriod;
  if(kind==='week'){days=rrWeekDays(rrCursor);label=`${days[0].getMonth()+1}.${days[0].getDate()} – ${days[6].getMonth()+1}.${days[6].getDate()}`;}
  else if(kind==='month'){const y=rrCursor.getFullYear(),m=rrCursor.getMonth();days=Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>new Date(y,m,i+1));label=`${y}년 ${m+1}월`;}
  else{kind='year';const y=rrCursor.getFullYear();days=rrDaysBetween(new Date(y,0,1),new Date(y,11,31));label=`${y}년`;}
  return {days,label,kind,today};
}
function rhCollect(block){
  const P=rhPeriod(),order=loadLifeRoutines().map(r=>r.name),map=new Map();
  P.days.forEach(d=>{
    if(d>P.today)return;
    const k=rrIso(d),rec=buildCalendarDayRecord(k);if(!rec)return;
    rec.routines.filter(r=>r[4]===block).forEach(r=>{
      const e=map.get(r[0])||{name:r[0],type:r[1],days:{}};
      e.days[k]={done:!!r[2],sched:r[5]!==false,text:String(r[3]||'')};
      map.set(r[0],e);
    });
  });
  const list=[...map.values()].map(e=>{
    const v=Object.values(e.days);
    e.done=v.filter(x=>x.done).length;e.sched=v.filter(x=>x.sched).length;
    e.rate=e.sched?Math.round(e.done/e.sched*100):(e.done?100:0);return e;
  }).sort((a,b)=>{const ia=order.indexOf(a.name),ib=order.indexOf(b.name);return (ia<0?999:ia)-(ib<0?999:ib);});
  return {P,list};
}
function openRoutineHistory(block){
  rhCtx={block,name:null};rhRender();
  document.getElementById('routineHistoryModal').classList.remove('hide');
}
function closeRoutineHistory(){document.getElementById('routineHistoryModal')?.classList.add('hide');rhCtx=null;}
function rhBackToList(){if(!rhCtx)return;rhCtx.name=null;rhRender();}
function rhOpenRoutine(i){if(!rhCtx)return;rhCtx.name=rhCtx.list[i].name;rhRender();}
function rhRender(){
  if(!rhCtx)return;
  const {P,list}=rhCollect(rhCtx.block);rhCtx.list=list;
  const head=document.getElementById('rhHead'),body=document.getElementById('rhBody'),back=document.getElementById('rhBack');
  back.classList.toggle('hide',!rhCtx.name);
  if(!rhCtx.name){
    head.textContent=`${rhCtx.block} · ${P.label}`;
    body.innerHTML=list.length?list.map((e,i)=>`<button type="button" class="rhRow" onclick="rhOpenRoutine(${i})"><div class="top"><span class="nm">${escapeLife(e.name)}</span><span class="cnt">${e.done}/${e.sched}일 · ${e.rate}% ›</span></div><div class="rhBar"><i style="width:${e.rate}%"></i></div></button>`).join('')
      :'<div class="rr-empty">이 기간에 이 시간대의 루틴 기록이 없어요.</div>';
    return;
  }
  const e=list.find(x=>x.name===rhCtx.name);
  head.textContent=rhCtx.name;
  if(!e){body.innerHTML='<div class="rr-empty">기록이 없어요.</div>';return;}
  const wd=['일','월','화','수','목','금','토'];
  const st=d=>{const k=rrIso(d),x=e.days[k];if(d>P.today)return 'f';if(!x)return 'n';return x.done?'d':(x.sched?'m':'n');};
  const tip=d=>{const k=rrIso(d),x=e.days[k];return `${d.getMonth()+1}.${d.getDate()} ${wd[d.getDay()]} · ${!x?(d>P.today?'아직 안 지났어요':'예정 없음'):(x.done?'완료':'미완료')}${x&&x.text?' · '+x.text:''}`;};
  let html=`<div class="rhSum">${escapeLife(P.label)} · 완료 ${e.done}일 / 예정 ${e.sched}일 (${e.rate}%)</div>`;
  if(P.kind==='week'){
    html+='<div class="rhWeek">'+P.days.map(d=>`<div class="wd">${wd[d.getDay()]}</div>`).join('')
      +P.days.map(d=>`<button type="button" class="rhCell ${st(d)}${rrIso(d)===rrIso(P.today)?' today':''}" data-tip="${escapeLife(tip(d))}" onclick="rhPick(this)">${d.getDate()}</button>`).join('')+'</div>';
  }else if(P.kind==='month'){
    html+='<div class="rhMonth">'+wd.map(w=>`<div class="wd">${w}</div>`).join('')+Array.from({length:P.days[0].getDay()},()=>'<div></div>').join('')
      +P.days.map((d,i)=>`<button type="button" class="rhCell ${st(d)}" data-tip="${escapeLife(tip(d))}" onclick="rhPick(this)">${i+1}</button>`).join('')+'</div>';
  }else{
    html+=Array.from({length:12},(_,m)=>{
      const ds=P.days.filter(d=>d.getMonth()===m),dn=ds.filter(d=>st(d)==='d').length;
      return `<div class="rhYearRow"><span class="ml">${m+1}월</span><div class="rhDays">${ds.map(d=>`<button type="button" class="rhCell ${st(d)}" data-tip="${escapeLife(tip(d))}" onclick="rhPick(this)"></button>`).join('')}</div><span class="mc">${dn}일</span></div>`;
    }).join('');
  }
  html+='<div class="rhNote" id="rhNote">칸을 누르면 날짜별 기록이 보여요.</div>';
  html+='<div class="rhLegend"><span class="d">완료</span><span class="m">미완료</span><span class="n">예정 없음</span></div>';
  body.innerHTML=html;
}
function rhPick(btn){
  document.querySelectorAll('#rhBody .rhCell.sel').forEach(x=>x.classList.remove('sel'));
  btn.classList.add('sel');const n=document.getElementById('rhNote');if(n)n.textContent=btn.dataset.tip||'';
}
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#viewAll_v2 .rr-bn, #viewAll_v2 .rr-progress');if(!t)return;
  if(t.classList.contains('rr-progress')&&!(t.nextElementSibling&&t.nextElementSibling.classList.contains('rr-bar')))return;
  const name=(t.classList.contains('rr-progress')?t.querySelector('span'):t).textContent.replace('›','').trim();
  if(RR_BLOCKS.includes(name))openRoutineHistory(name);
});

/* ===== 단발성 기록 숨김 + 숨참기(프리다이빙) 훈련 ===== */
const ST_PREF_KEY='staticPrefs_v1',ST_LOG_KEY='staticLogs_v1',ST_BEST_KEY='staticBest_v1',ST_TABLE_KEY='staticTables_v1',ST_ON_KEY='staticEnabled_v1',SNACK_HIDE_KEY='snackButtonHidden_v1';
const ST_MODES=[['co2','CO2'],['o2','O2'],['hold','숨참기'],['custom','내 테이블']];
function stEnabled(){try{return localStorage.getItem(ST_ON_KEY)==='1';}catch(e){return false;}}
function snackHidden(){try{return localStorage.getItem(SNACK_HIDE_KEY)==='1';}catch(e){return false;}}
function stJSON(key,def){try{const v=JSON.parse(localStorage.getItem(key));return v==null?def:v;}catch(e){return def;}}
function stPrefs(){
  const v=stJSON(ST_PREF_KEY,{})||{};
  const clamp=(x,lo,hi,d)=>{x=Number(x);return Number.isFinite(x)?Math.min(hi,Math.max(lo,Math.round(x))):d;};
  return {mode:ST_MODES.some(m=>m[0]===v.mode)?v.mode:'co2',co2Hold:clamp(v.co2Hold,20,300,60),o2Max:clamp(v.o2Max,60,300,90),holdPrep:clamp(v.holdPrep,0,300,120),tableId:String(v.tableId||''),per:[0,30,60].includes(Number(v.per))?Number(v.per):0,cd:Number(v.cd)===5?5:10};
}
function stSavePrefs(p){try{localStorage.setItem(ST_PREF_KEY,JSON.stringify(p));}catch(e){}}
function stTables(){const a=stJSON(ST_TABLE_KEY,[]);return Array.isArray(a)?a.filter(t=>t&&t.id&&Array.isArray(t.rows)&&t.rows.length):[];}
function stSaveTables(a){try{localStorage.setItem(ST_TABLE_KEY,JSON.stringify(a));}catch(e){}}
function stAllLogs(){const o=stJSON(ST_LOG_KEY,{});return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}
function stSessions(k){const a=stAllLogs()[k];return Array.isArray(a)?a:[];}
function stBest(){const b=stJSON(ST_BEST_KEY,null);return b&&Number(b.sec)>0?b:null;}
function stFmt(sec){sec=Math.max(0,Math.round(Number(sec)||0));return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;}
function stTableFor(mode,p){
  p=p||stPrefs();
  if(mode==='co2')return Array.from({length:8},(_,i)=>[120-15*i,p.co2Hold]);
  if(mode==='o2'){const r=[];for(let h=60;h<=p.o2Max;h+=15)r.push([120,h]);return r.length?r:[[120,60]];}
  if(mode==='custom'){const t=stTables().find(x=>x.id===p.tableId);return t?t.rows.map(r=>[Number(r[0])||0,Number(r[1])||0]):[];}
  return [];
}
function stSum(rows){return rows.reduce((a,r)=>a+r[0]+r[1],0);}
function stModeName(mode,name){return mode==='co2'?'CO2 트레이닝':mode==='o2'?'O2 트레이닝':mode==='hold'?'숨참기':`내 테이블${name?' · '+name:''}`;}
function stSessionLine(s){
  if(s.type==='hold')return `숨참기 · ${stFmt(s.holdSec)}${s.manual?' · 직접 입력':''}`;
  if(s.manual)return `${stModeName(s.type,s.name)} · 직접 기록`;
  const tail=s.type==='co2'?` · 숨참기 ${stFmt(s.rows?.[0]?.[1]||0)}`:s.type==='o2'?` · 최대 ${stFmt(s.maxHold||0)}`:'';
  return `${stModeName(s.type,s.name)} · ${s.done}/${s.total}라운드${tail}`;
}
/* --- 음성 · 화면 유지 --- */
let stVoiceCache=null;
function stVoice(){
  try{
    if(stVoiceCache)return stVoiceCache;
    const vs=speechSynthesis.getVoices();
    stVoiceCache=vs.find(v=>/^en[-_]US/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||null;
    return stVoiceCache;
  }catch(e){return null;}
}
function stSay(t){
  try{
    const u=new SpeechSynthesisUtterance(String(t));u.lang='en-US';u.rate=1;u.volume=1;
    const v=stVoice();if(v)u.voice=v;
    speechSynthesis.cancel();speechSynthesis.speak(u);
  }catch(e){}
}
function stVibrate(p){try{navigator.vibrate&&navigator.vibrate(p);}catch(e){}}
let stWakeLock=null;
async function stWake(){try{if(navigator.wakeLock&&!stWakeLock){stWakeLock=await navigator.wakeLock.request('screen');stWakeLock.addEventListener('release',()=>{stWakeLock=null;});}}catch(e){}}
function stSleep(){try{stWakeLock&&stWakeLock.release();}catch(e){}stWakeLock=null;}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ST.run)stWake();});
/* --- 화면 --- */
const ST={run:null,timer:null,done:null};
const ST_NUM=['','one','two','three','four','five','six','seven','eight','nine','ten'];
const ST_W1=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'],ST_W10=['','','twenty','thirty','forty','fifty'];
function stWords(n){return n<20?ST_W1[n]:ST_W10[Math.floor(n/10)]+(n%10?' '+ST_W1[n%10]:'');}
function stElapsedSpeech(e){const m=Math.floor(e/60),s=e%60;if(!m)return stWords(s)+' seconds';return stWords(m)+(m>1?' minutes':' minute')+(s?' '+stWords(s):'');}
function stChime(){
  try{
    const ac=ST.ac;if(!ac)return;if(ac.state==='suspended')ac.resume();
    [0,.35,.7].forEach((t,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=i===2?1175:880;
      const at=ac.currentTime+t;g.gain.setValueAtTime(0.0001,at);g.gain.exponentialRampToValueAtTime(0.6,at+0.02);g.gain.exponentialRampToValueAtTime(0.0001,at+0.3);
      o.connect(g);g.connect(ac.destination);o.start(at);o.stop(at+0.32);});
    setTimeout(()=>{try{ac.close();}catch(e){}if(ST.ac===ac)ST.ac=null;},1500);
  }catch(e){}
}
function openStatic(){
  ST.done=null;stRender();
  document.getElementById('staticScreen').classList.remove('hide');
  try{speechSynthesis.getVoices();}catch(e){}
}
async function closeStatic(){
  if(ST.run){if(!await appConfirm('훈련 중이에요. 끝내고 나갈까요?'))return;stFinish(false,true);}
  document.getElementById('staticScreen').classList.add('hide');
}
function stRender(){
  const p=stPrefs(),run=!!ST.run;
  document.getElementById('stTitle').textContent={co2:'CO2 TRAINING',o2:'O2 TRAINING',hold:'STATIC HOLD',custom:'MY TABLE'}[p.mode];
  document.getElementById('stModes').innerHTML=ST_MODES.map(m=>`<button type="button" class="${p.mode===m[0]?'on':''}" ${run?'disabled':''} onclick="stSetMode('${m[0]}')">${m[1]}</button>`).join('');
  const step=(label,key,val,d)=>`<div class="stRow"><span>${label}</span><span class="stStep"><button type="button" ${run?'disabled':''} onclick="stAdj('${key}',-${d})">−</button><b>${stFmt(val)}</b><button type="button" ${run?'disabled':''} onclick="stAdj('${key}',${d})">＋</button></span></div>`;
  let html='';
  const rows=stTableFor(p.mode,p);
  if(p.mode==='co2')html+=step('숨참기 시간','co2Hold',p.co2Hold,5);
  if(p.mode==='o2')html+=step('최대 숨참기 시간','o2Max',p.o2Max,15);
  if(p.mode==='hold'){
    html+=step('준비호흡','holdPrep',p.holdPrep,15);
    const b=stBest();
    html+=`<div class="stRow"><span>최고 기록</span><span class="stStep"><b>${b?stFmt(b.sec):'--:--'}</b>${b?`<button type="button" class="stMini" ${run?'disabled':''} onclick="stClearBest()">삭제</button>`:''}</span></div>`;
  }
  if(p.mode==='custom'){
    const ts=stTables();
    html+=`<div class="stRow"><span>테이블</span><span class="stStep"><select ${run?'disabled':''} onchange="stPickTable(this.value)"><option value="">${ts.length?'선택하세요':'만든 테이블이 없어요'}</option>${ts.map(t=>`<option value="${escapeLife(t.id)}" ${t.id===p.tableId?'selected':''}>${escapeLife(t.name)}</option>`).join('')}</select><button type="button" class="stMini" ${run?'disabled':''} onclick="stEditOpen('${p.tableId}')" ${p.tableId?'':'style="display:none"'}>편집</button><button type="button" class="stMini" ${run?'disabled':''} onclick="stEditOpen('')">새로</button></span></div>`;
  }
  if(p.mode!=='hold'&&rows.length)html+=`<div class="stRow"><span>총 트레이닝 시간</span><span class="stStep"><b>${stFmt(stSum(rows))}</b><button type="button" class="stMini" onclick="stShowTable()">테이블 확인</button></span></div>`;
  document.getElementById('stParams').innerHTML=html;
  document.getElementById('stParams').style.display=html?'':'none';
  stRenderPanel();
}
function stAlertRows(p,run){
  const seg=(key,cur,opts)=>`<span class="stSeg">${opts.map(o=>`<button type="button" class="${Number(cur)===o[0]?'on':''}" ${run?'disabled':''} onclick="stSetAlert('${key}',${o[0]})">${o[1]}</button>`).join('')}</span>`;
  return `<div class="stAlertHead">알림</div><div class="stRow"><span>주기적 알림</span>${seg('per',p.per,[[0,'없음'],[30,'30초'],[60,'1분']])}</div><div class="stRow"><span>카운트다운</span>${seg('cd',p.cd,[[5,'마지막 5초'],[10,'마지막 10초']])}</div>`;
}
function stSetAlert(key,v){const p=stPrefs();p[key]=Number(v);stSavePrefs(p);stRender();stRenderAlertBox();}
function stRenderAlertBox(){const b=document.getElementById('oneOffStaticBox');if(b)b.innerHTML=stAlertRows(stPrefs(),false);}
function stRenderPanel(){
  const panel=document.getElementById('stPanel'),p=stPrefs();
  if(ST.run){
    panel.innerHTML=`<div class="stPanel" id="stPanelBox"><div class="stPhase" id="stPhase">BREATHE</div><div class="stClock" id="stClock">00:00</div><div class="stRoundTx" id="stRound"></div><div class="stBarWrap"><i id="stBar"></i></div><div class="stNext" id="stNext"></div></div><button type="button" class="stBig quiet" onclick="stStop()">${p.mode==='hold'?'STOP · 기록하기':'STOP'}</button>`;
    return;
  }
  if(ST.done){
    const s=ST.done;
    panel.innerHTML=`<div class="stPanel done"><div class="stPhase">${s.saved?'SAVED':'ENDED'}</div><div class="stSumLine" style="margin:12px 0 4px">${escapeLife(s.line)}</div><div class="stRoundTx">${escapeLife(s.sub||'')}</div></div><button type="button" class="stBig" onclick="stAgain()">다시 하기</button>`;
    return;
  }
  const rows=stTableFor(p.mode,p);
  const ok=p.mode==='hold'||rows.length>0;
  const hint=p.mode==='hold'?`준비호흡 ${stFmt(p.holdPrep)} 후 숨참기가 시작돼요. 끝낼 때 STOP을 누르면 기록돼요.`:rows.length?`${rows.length}라운드 · 총 ${stFmt(stSum(rows))}`:'테이블을 선택하거나 새로 만들어 주세요.';
  panel.innerHTML=`<div class="stPanel"><div class="stClock">${p.mode==='hold'?stFmt(p.holdPrep):(rows.length?stFmt(rows[0][0]):'00:00')}</div><div class="stStartHint">${hint}</div></div><button type="button" class="stBig" ${ok?'':'disabled'} onclick="stStart()">START ▶</button>`;
}
function stSetMode(m){const p=stPrefs();p.mode=m;stSavePrefs(p);ST.done=null;stRender();}
function stAdj(key,d){
  const p=stPrefs(),lim={co2Hold:[20,300],o2Max:[60,300],holdPrep:[0,300]}[key];
  p[key]=Math.min(lim[1],Math.max(lim[0],p[key]+d));stSavePrefs(p);ST.done=null;stRender();
}
function stPickTable(id){const p=stPrefs();p.tableId=id;stSavePrefs(p);ST.done=null;stRender();}
async function stClearBest(){if(!await appConfirm('최고 기록을 지울까요? (훈련 기록은 그대로 남아요)'))return;try{localStorage.removeItem(ST_BEST_KEY);}catch(e){}stRender();}
function stTableHTML(rows){return `<table class="stTable"><tr><th>라운드</th><th>준비호흡</th><th>숨참기 시간</th></tr>${rows.map((r,i)=>`<tr><td class="stN">${i+1}</td><td>${r[0]}초</td><td>${r[1]}초</td></tr>`).join('')}</table>`;}
function stShowTable(){
  const p=stPrefs(),rows=stTableFor(p.mode,p);if(!rows.length)return;
  document.getElementById('staticTableBody').innerHTML=stTableHTML(rows);
  document.getElementById('staticTableModal').classList.remove('hide');
}
function closeStaticTable(){document.getElementById('staticTableModal')?.classList.add('hide');}
function stAgain(){ST.done=null;stRender();}
/* --- 타이머 --- */
function stStart(){
  const p=stPrefs();let phases=[];
  if(p.mode==='hold'){
    if(p.holdPrep>0)phases.push({k:'breath',sec:p.holdPrep,round:1});
    phases.push({k:'hold',sec:Infinity,round:1});
  }else{
    stTableFor(p.mode,p).forEach((r,i)=>{phases.push({k:'breath',sec:r[0],round:i+1});phases.push({k:'hold',sec:r[1],round:i+1});});
  }
  if(!phases.length)return;
  let acc=0;const cum=phases.map(ph=>acc+=ph.sec);
  ST.done=null;
  try{ST.ac=new (window.AudioContext||window.webkitAudioContext)();ST.ac.resume();}catch(e){ST.ac=null;}
  ST.run={per:p.per,cd:p.cd,mode:p.mode,phases,cum,rows:stTableFor(p.mode,p),start:Date.now(),idx:-1,said:new Set(),name:(stTables().find(t=>t.id===p.tableId)||{}).name||'',prep:p.holdPrep};
  stWake();stRender();
  clearInterval(ST.timer);ST.timer=setInterval(stTick,100);stTick();
}
function stTick(){
  const r=ST.run;if(!r)return;
  const el=(Date.now()-r.start)/1000;
  if(el>=r.cum[r.cum.length-1]){stFinish(true);return;}
  let i=r.cum.findIndex(c=>el<c);const ph=r.phases[i];
  const phStart=i?r.cum[i-1]:0,inPh=el-phStart;
  if(i!==r.idx){
    r.idx=i;stSay(ph.k==='breath'?'breathe':'hold');stVibrate(ph.k==='breath'?[60]:[120]);
    const box=document.getElementById('stPanelBox');if(box)box.className='stPanel'+(ph.k==='hold'?' hold':'');
  }
  const set=(id,t)=>{const e=document.getElementById(id);if(e&&e.textContent!==t)e.textContent=t;};
  set('stPhase',ph.k==='breath'?'BREATHE':'HOLD');
  if(ph.sec===Infinity){
    set('stClock',stFmt(Math.floor(inPh)));set('stRound','');set('stNext','');
    const bar=document.getElementById('stBar');if(bar)bar.style.width='0%';
    if(r.per&&ph.k==='hold'){const e=Math.floor(inPh);if(e>0&&e%r.per===0){const key='p'+i+':'+e;if(!r.said.has(key)){r.said.add(key);stSay(stElapsedSpeech(e));}}}
    return;
  }
  const remaining=r.cum[i]-el,k=Math.ceil(remaining-0.001);
  set('stClock',stFmt(Math.ceil(remaining)));
  const total=r.rows.length;
  set('stRound',r.mode==='hold'?'':`ROUND ${ph.round} / ${total}`);
  const nx=r.phases[i+1];
  set('stNext',nx?`다음 · ${nx.k==='breath'?'준비호흡':'숨참기'}${nx.sec===Infinity?'':' '+nx.sec+'초'}`:'마지막 구간이에요');
  const bar=document.getElementById('stBar');if(bar)bar.style.width=Math.min(100,el/r.cum[r.cum.length-1]*100)+'%';
  if(r.mode==='hold'){const b=document.getElementById('stBar');if(b)b.style.width=Math.min(100,inPh/ph.sec*100)+'%';}
  const cd=r.cd||10;
  if(k>=1&&k<=cd&&k<ph.sec){const key=i+':'+k;if(!r.said.has(key)){r.said.add(key);stSay(ST_NUM[k]);}}
  else if(r.per&&ph.k==='hold'){
    const e=Math.floor(inPh);
    if(e>0&&e%r.per===0&&(ph.sec===Infinity||ph.sec-e>cd+1)){const key='p'+i+':'+e;if(!r.said.has(key)){r.said.add(key);stSay(stElapsedSpeech(e));}}
  }
}
async function stStop(){
  const r=ST.run;if(!r)return;
  stFinish(false);
}
function stFinish(natural,silent){
  const r=ST.run;if(!r)return;
  clearInterval(ST.timer);ST.timer=null;ST.run=null;
  try{speechSynthesis.cancel();}catch(e){}
  if(natural&&r.mode!=='hold'){stChime();stVibrate([300,120,300,120,500]);}else{try{ST.ac&&ST.ac.close();}catch(e){}ST.ac=null;}
  stSleep();
  const el=Math.min((Date.now()-r.start)/1000,r.cum[r.cum.length-1]);
  let session=null,line='',sub='';
  if(r.mode==='hold'){
    const hs=Math.floor(el-(r.prep>0?r.prep:0));
    if(hs>=1){
      session={type:'hold',holdSec:hs,prep:r.prep};
      line=`숨참기 ${stFmt(hs)}`;
      const b=stBest();
      if(!b||hs>b.sec){try{localStorage.setItem(ST_BEST_KEY,JSON.stringify({sec:hs,date:lifeLogKey()}));}catch(e){}sub=b?'최고 기록을 새로 세웠어요!':'첫 기록이에요!';}
      else sub=`최고 기록 ${stFmt(b.sec)}`;
    }
  }else{
    let done=0,maxHold=0;
    r.phases.forEach((ph,i)=>{if(ph.k==='hold'&&r.cum[i]<=el+0.05){done++;maxHold=ph.sec;}});
    if(done>=1){
      session={type:r.mode,name:r.mode==='custom'?r.name:undefined,rows:r.rows,done,total:r.rows.length,maxHold,totalSec:Math.round(el)};
      line=stSessionLine(session);sub=`총 ${stFmt(Math.round(el))}`;
    }
  }
  if(session){
    session.id='st_'+Date.now();session.at=new Date().toISOString();
    const k=lifeLogKey(),all=stAllLogs();(all[k]=Array.isArray(all[k])?all[k]:[]).push(session);
    try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){}
    try{renderLifeCalendar();renderRecordDashboard();}catch(e){}
    stVibrate([200,100,200]);
  }
  ST.done=silent?null:(session?{saved:true,line,sub}:{saved:false,line:'기록할 라운드가 없어서 저장하지 않았어요.',sub:''});
  stRender();
}
/* --- 내 테이블 편집 --- */
let stEdit=null;
function stEditOpen(id){
  const t=id?stTables().find(x=>x.id===id):null;
  stEdit={id:t?t.id:'',name:t?t.name:'',rows:t?t.rows.map(r=>[r[0],r[1]]):[[120,60],[120,60],[120,60]]};
  document.getElementById('stEditHead').textContent=t?'내 테이블 편집':'내 테이블 만들기';
  document.getElementById('stEditName').value=stEdit.name;
  document.getElementById('stEditDelete').classList.toggle('hide',!t);
  stEditRender();
  document.getElementById('staticTableEditModal').classList.remove('hide');
}
function closeStaticTableEdit(){document.getElementById('staticTableEditModal')?.classList.add('hide');stEdit=null;}
function stEditSync(){
  if(!stEdit)return;
  document.querySelectorAll('#stEditRows .stEditRow').forEach((row,i)=>{
    const [a,b]=row.querySelectorAll('input');stEdit.rows[i]=[a.value===''?'':Number(a.value),b.value===''?'':Number(b.value)];
  });
}
function stEditRender(){
  document.getElementById('stEditRows').innerHTML=stEdit.rows.map((r,i)=>`<div class="stEditRow"><span class="n">${i+1}</span><input type="number" inputmode="numeric" min="5" max="900" value="${r[0]}"><input type="number" inputmode="numeric" min="5" max="900" value="${r[1]}"><button type="button" onclick="stEditDelRow(${i})" aria-label="라운드 삭제">×</button></div>`).join('');
}
function stEditAddRow(){stEditSync();if(stEdit.rows.length>=30){appAlert('라운드는 30개까지 만들 수 있어요.');return;}const l=stEdit.rows[stEdit.rows.length-1]||[120,60];stEdit.rows.push([l[0],l[1]]);stEditRender();}
function stEditDelRow(i){stEditSync();if(stEdit.rows.length<=1)return;stEdit.rows.splice(i,1);stEditRender();}
function stEditFill(m){stEditSync();stEdit.rows=stTableFor(m,{...stPrefs(),co2Hold:60,o2Max:90}).map(r=>[r[0],r[1]]);stEditRender();}
function stEditSave(){
  stEditSync();
  const name=document.getElementById('stEditName').value.trim();
  if(!name){appAlert('테이블 이름을 입력해 주세요.');return;}
  const ok=stEdit.rows.every(r=>Number.isFinite(r[0])&&Number.isFinite(r[1])&&r[0]>=5&&r[0]<=900&&r[1]>=5&&r[1]<=900);
  if(!ok){appAlert('준비호흡과 숨참기는 5~900초 사이로 입력해 주세요.');return;}
  const ts=stTables(),rows=stEdit.rows.map(r=>[Math.round(r[0]),Math.round(r[1])]);
  let id=stEdit.id;
  if(id){const t=ts.find(x=>x.id===id);if(t){t.name=name;t.rows=rows;}else ts.push({id,name,rows});}
  else{id='sttbl_'+Date.now();ts.push({id,name,rows});}
  stSaveTables(ts);
  const p=stPrefs();p.tableId=id;p.mode='custom';stSavePrefs(p);
  closeStaticTableEdit();ST.done=null;stRender();
}
async function stEditDelete(){
  if(!stEdit||!stEdit.id)return;
  if(!await appConfirm('이 테이블을 삭제할까요? (지난 훈련 기록은 그대로 남아요)'))return;
  stSaveTables(stTables().filter(t=>t.id!==stEdit.id));
  const p=stPrefs();if(p.tableId===stEdit.id){p.tableId='';stSavePrefs(p);}
  closeStaticTableEdit();stRender();
}
/* --- 기록 보기 (캘린더 · RECORD) --- */
let stViewing=null;
function openStaticSession(k,i){
  const s=stSessions(k)[i];if(!s)return;stViewing={k,i};
  const d=parseDateKeyLocal(k);
  document.getElementById('staticSessionHead').textContent=`숨참기 · ${d.getMonth()+1}.${d.getDate()}`;
  let body=`<div class="stSumLine">${escapeLife(stShortLine(s))}</div>`;
  if(s.type==='hold')body+=`<div class="stSumLine">${s.manual?'직접 입력한 기록':`준비호흡 ${stFmt(s.prep||0)} 후 숨참기`}</div>`;
  else if(!s.manual){body+=`<div class="stSumLine">총 ${stFmt(s.totalSec||0)}</div>`;}
  document.getElementById('staticSessionBody').innerHTML=body;
  document.getElementById('staticSessionModal').classList.remove('hide');
}
function closeStaticSession(){document.getElementById('staticSessionModal')?.classList.add('hide');}
async function stDeleteSession(){
  if(!stViewing)return;
  if(!await appConfirm('이 훈련 기록을 삭제할까요?'))return;
  const {k,i}=stViewing,all=stAllLogs(),a=all[k]||[];a.splice(i,1);
  if(a.length)all[k]=a;else delete all[k];
  try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){}
  closeStaticSession();
  try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);renderRecordDashboard();}catch(e){}
}
/* --- 단발성 기록: 숨김 + 설정 목록 + TODAY 버튼 --- */
function toggleOneOffHidden(id){
  if(id==='__snack'){try{localStorage.setItem(SNACK_HIDE_KEY,snackHidden()?'0':'1');}catch(e){}}
  else if(id==='__static'){try{localStorage.setItem(ST_ON_KEY,stEnabled()?'0':'1');}catch(e){}}
  else{const defs=loadOneOffDefinitions(),d=defs.find(x=>x.id===id);if(!d)return;d.hidden=!d.hidden;saveOneOffDefinitions(defs);}
  renderOneOffSettings();renderOneOffQuick();
}
renderOneOffSettings=function(){
  const root=document.getElementById('oneOffSettingsList');if(!root)return;
  const defs=loadOneOffDefinitions();
  const vis=(id,visible)=>`<button type="button" class="oneOffVisBtn" onclick="event.stopPropagation();toggleOneOffHidden('${id}')">${visible?'숨기기':'다시 보이기'}</button>`;
  const sn=snackBtn(),snVis=!snackHidden();
  let html=`<div class="oneOffSettingRow manageRow${snVis?'':' isHidden'}" role="button" tabindex="0" onclick="openOneOffRecordEditor('__snack')"><div class="oneOffSettingMain"><div class="oneOffSettingName">${escapeLife([sn.icon,sn.name].filter(Boolean).join(' '))}</div><div class="oneOffSettingMeta">${snVis?'':'숨김 · '}메모 · 기본 항목</div></div><div class="oneOffSettingActions">${vis('__snack',snVis)}<span class="manageChev" aria-hidden="true">›</span></div></div>`;
  html+=defs.map(d=>{
    const unit=d.type==='numeric'&&d.unit?` · ${escapeLife(d.unit)}`:'';
    const dest=oneOffDestLabel(d),v=!d.hidden;
    return `<div class="oneOffSettingRow manageRow${v?'':' isHidden'}" role="button" tabindex="0" onclick="openOneOffRecordEditor('${d.id}')"><div class="oneOffSettingMain"><div class="oneOffSettingName">${escapeLife(d.icon)} ${escapeLife(d.name)}</div><div class="oneOffSettingMeta">${v?'':'숨김 · '}${oneOffTypeLabel(d)}${unit}</div></div><div class="oneOffSettingActions">${vis(d.id,v)}<span class="manageChev" aria-hidden="true">›</span></div></div>`;
  }).join('');
  root.innerHTML=html;
};
renderOneOffQuick=function(){
  const root=document.getElementById('oneOffQuickRow');if(!root)return;
  let h=snackHidden()?'':`<button type="button" class="snackQuickBtn" onclick="openSnackRecord()">${oneOffBtnInner(snackBtn())}</button>`;
  h+=loadOneOffDefinitions().filter(d=>!d.hidden).map(d=>`<button type="button" class="snackQuickBtn" onclick="openOneOffQuick('${d.id}')">${oneOffBtnInner(d,'')}</button>`).join('');
  root.innerHTML=h;
};
(function(){
  const baseHas=hasLifeRecord;
  hasLifeRecord=function(k){return baseHas.apply(this,arguments)||stSessions(k).length>0;};
  const baseBuild=buildCalendarDayRecord;
  buildCalendarDayRecord=function(k){const d=baseBuild.apply(this,arguments);if(d)d.static=stSessions(k);return d;};
  const baseCounts=rrLeisureBucketCounts;
  rrLeisureBucketCounts=function(bucket){
    const c=baseCounts.apply(this,arguments);
    (bucket||[]).forEach(x=>{if(x&&x.static&&x.static.length)c['숨참기']=(c['숨참기']||0)+1;});
    return c;
  };
  const baseDetail=renderCalendarDetail;
  renderCalendarDetail=function(k){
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
  };
  const baseTitles=openLeisureTitles;
  openLeisureTitles=function(name){
    if(name!=='숨참기')return baseTitles.apply(this,arguments);
    const {days,label}=rrPeriodInfo(),wd=days;let rows='';
    days.forEach(d=>{const k=rrIso(d);stSessions(k).forEach(s=>{rows+=`<div class="leisureRow"><span class="lt">${escapeLife(stSessionLine(s))}</span><span class="ld">${d.getMonth()+1}.${d.getDate()}</span></div>`;});});
    document.getElementById('leisureTitlesHead').textContent=`숨참기 · ${label}`;
    document.getElementById('leisureTitlesBody').innerHTML=rows||'<div class="rr-empty">이 기간에 훈련 기록이 없어요.</div>';
    document.getElementById('leisureTitlesModal').classList.remove('hide');
  };
  const baseDash=renderRecordDashboard;
  renderRecordDashboard=function(){
    const r=baseDash.apply(this,arguments);
    return r;
  };
  const baseNav=lifeNavigate;
  lifeNavigate=function(w){
    const r=baseNav.apply(this,arguments);
    if(w==='backup'){try{renderOneOffSettings();}catch(e){}}
    return r;
  };
})();

/* --- 숨참기을 일반 단발성 항목(종류: 숨참기)으로 --- */
(function(){
  const q=openOneOffQuick;
  openOneOffQuick=function(id){
    const d=loadOneOffDefinitions().find(x=>x.id===id);
    if(d&&d.type==='static'){openStaticMenu();return;}
    return q.apply(this,arguments);
  };
  const u=updateOneOffEditorFields;
  updateOneOffEditorFields=function(){
    u.apply(this,arguments);
    const t=document.getElementById('oneOffEditType')?.value;
    if(t==='static'){
      const f=document.getElementById('oneOffUnitField');if(f)f.hidden=true;
      const h=document.getElementById('oneOffTypeHint');if(h)h.textContent='CO2·O2·숨참기 훈련 화면을 열어요. 기록은 캘린더와 RECORD에서 볼 수 있어요.';
    }
  };
  const sv=saveOneOffRecordEditor;
  saveOneOffRecordEditor=function(){
    if(document.getElementById('oneOffEditType')?.value==='static'&&document.getElementById('oneOffEditId')?.value!=='__snack'){
      const name=document.getElementById('oneOffEditName').value.trim();
      if(!name)return appAlert('항목명을 입력해 주세요.');
    }
    return sv.apply(this,arguments);
  };
  /* 이전 설정(켜짐)을 일반 항목으로 이전 */
  try{
    if(localStorage.getItem(ST_ON_KEY)==='1'){
      const defs=loadOneOffDefinitions();
      if(!defs.some(d=>d.type==='static'))defs.push({id:'oneoff_static',icon:'⟪pulse⟫',name:'숨참기',type:'static'});
      saveOneOffDefinitions(defs);localStorage.setItem(ST_ON_KEY,'0');
    }
  }catch(e){}
  renderOneOffSettings();renderOneOffQuick();
})();
function stVoiceTest(){
  try{
    if(!('speechSynthesis' in window)){appAlert('이 브라우저는 음성 안내를 지원하지 않아요. 진동과 화면으로만 안내돼요.');return;}
    speechSynthesis.getVoices();stSay('breathe');
    setTimeout(()=>stSay('hold'),1200);
    const n=(speechSynthesis.getVoices()||[]).filter(v=>/^en/i.test(v.lang)).length;
    appToast(n?'"breathe", "hold" 소리가 나는지 확인해 주세요':'영어 음성이 없을 수 있어요. 소리가 안 나면 기기의 음성 출력(TTS) 설정을 확인해 주세요');
  }catch(e){}
}


(function(){const d=deleteOneOffRecord;deleteOneOffRecord=async function(){const r=await d.apply(this,arguments);try{syncOneOffNumericDefs();renderOneOffSettings();renderOneOffQuick();renderCustomDailyCare();}catch(e){}return r;};})();

/* --- RECORD · TIME 카드 (시간형 루틴) --- */
function rrNameGroup(n){const c=String(n||'').trim().charAt(0);return /[가-힣ㄱ-ㅎ]/.test(c)?0:/[A-Za-z]/.test(c)?1:2;}
function rrTimeRoutines(){return loadLifeRoutines().filter(r=>r.type==='time'&&r.enabled!==false&&r.showGraph===true).sort((a,b)=>rrNameGroup(a.name)-rrNameGroup(b.name)||String(a.name).localeCompare(String(b.name),'ko'));}
const RR_TIME_ONE='rrTimeOne_v1';
function rrTimeSetOne(id){try{localStorage.setItem(RR_TIME_ONE,id);}catch(e){}renderRecordDashboard();}
function rrTimeMark(el){
  const b=el.closest('.rr-timeBlock');if(!b)return;
  b.querySelectorAll('.rr-hit.sel').forEach(x=>x.classList.remove('sel'));
  el.classList.add('sel');
  const n=b.querySelector('.rr-timeNote');if(n)n.textContent=el.dataset.tip||'';
}
function rrTimeDayMin(rid,k){
  const l=(loadLifeLogs()[k]||[]).filter(x=>x.routineId===rid);
  const m=l.reduce((s,x)=>s+(Number(x.duration)||0),0);
  return m>0?m:null;
}
function rrTimeCardHTML(){
  const rs=rrTimeRoutines();if(!rs.length)return '';
  let days,labels,monthly=false;
  if(recordPeriod==='week'){days=rrWeekDays(rrCursor);labels=days.map(d=>RR_WD[d.getDay()]);}
  else if(recordPeriod==='month'){const y=rrCursor.getFullYear(),m=rrCursor.getMonth(),n=new Date(y,m+1,0).getDate();days=Array.from({length:n},(_,i)=>new Date(y,m,i+1));labels=days.map((_,i)=>i===0||(i+1)%5===0?String(i+1):'');}
  else{const y=rrCursor.getFullYear();days=rrDaysBetween(new Date(y,0,1),new Date(y,11,31));labels=Array.from({length:12},(_,i)=>String(i+1));monthly=true;}
  const dailyOf=r=>days.map(d=>rrTimeDayMin(r.id,rrIso(d)));
  const withData=rs.filter(r=>dailyOf(r).some(Number.isFinite));
  let one='';try{one=localStorage.getItem(RR_TIME_ONE)||'';}catch(e){}
  const r=rs.find(x=>x.id===one)||withData[0]||rs[0];
  const chips=`<div class="rr-metric-chips">${rs.map(x=>`<button type="button" class="rr-metric-chip ${x.id===r.id?'on':''}" onclick="rrTimeSetOne('${x.id}')">${escapeLife(x.name)}</button>`).join('')}</div>`;
  const daily=dailyOf(r),rec=daily.filter(Number.isFinite),total=rec.reduce((s,v)=>s+v,0),avg=rec.length?total/rec.length:0;
  const goal=Number(r.target)>0?Number(r.target):0;
  let body;
  if(!rec.length)body='<div class="rr-empty">이 기간에는 기록이 없어요.</div>';
  else{
    let vals,tips;
    if(monthly){
      vals=labels.map((_,m)=>{const a=days.map((d,i)=>d.getMonth()===m?daily[i]:null).filter(Number.isFinite);return a.length?Math.round(rrAvg(a)):null;});
      tips=vals.map((v,i)=>`${i+1}월 · ${v===null?'기록 없음':'하루 평균 '+rrFmtMin(v)}`);
    }else{
      vals=daily;tips=daily.map((v,i)=>`${days[i].getMonth()+1}.${days[i].getDate()} · ${v===null?'기록 없음':rrFmtMin(v)}`);
    }
    const max=Math.max(goal?goal*1.25:0,...vals.filter(Number.isFinite),1);
    body=`${rrBars(vals,goal,max,tips,labels).replace(/rrSelectMark\(this\)/g,'rrTimeMark(this)')}<div class="rr-card-note rr-timeNote">막대를 눌러 수치를 확인하세요.</div>`;
  }
  const note=rec.length?`합계 ${rrFmtMin(total)} · ${rec.length}일 · 하루 평균 ${rrFmtMin(avg)}${goal?` · 목표 ${rrFmtMin(goal)}`:''}`:'';
  return `<div class="rr-card rr-time-card"><h2>TIME <span class="rr-card-note">${escapeLife(r.name)}</span></h2>${chips}${note?`<div class="rr-timeStat">${note}</div>`:''}<div class="rr-timeBlock">${body}</div></div>`;
}
(function(){
  const base=renderRecordDashboard;
  renderRecordDashboard=function(){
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
  };
})();

/* 루틴 설정: 그래프 표시 */
(function(){
  const open=openRoutineModal,save=saveRoutineFromModal;
  openRoutineModal=function(id,block){
    const r=open.apply(this,arguments);
    const cb=document.getElementById('rShowGraph');
    if(cb){const rt=id?loadLifeRoutines().find(x=>x.id===id):null;cb.checked=rt?.showGraph===true;}
    return r;
  };
  saveRoutineFromModal=function(){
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
  };
})();

/* --- SETTING 구조 정리 --- */
function openBackupData(){renderBackupStatus();document.getElementById('backupDataModal')?.classList.remove('hide');}
function closeBackupData(){document.getElementById('backupDataModal')?.classList.add('hide');}
function openOneOffManage(){renderOneOffSettings();document.getElementById('oneOffManageModal')?.classList.remove('hide');}
function closeOneOffManage(){document.getElementById('oneOffManageModal')?.classList.add('hide');}
let routineManagerKind='daily';
function setRoutineManagerKind(k){routineManagerKind=k==='free'?'free':'daily';renderInactiveRoutineManager();}
function routineManagerTypeText(r){return {check:'체크',time:'시간 기록',count:'횟수',free:'기록형',number:'체크'}[r.type]||'';}
openInactiveRoutineManager=function(){routineManagerMode='active';renderInactiveRoutineManager();document.getElementById('inactiveRoutineManagerModal')?.classList.remove('hide');};
renderInactiveRoutineManager=function(){
  const all=loadLifeRoutines();
  const isFree=routineManagerKind==='free';
  const kindOf=r=>r.block==='free'?'free':'daily';
  document.getElementById('routineKindDaily')?.classList.toggle('on',!isFree);
  document.getElementById('routineKindFree')?.classList.toggle('on',isFree);
  const cnt=k=>all.filter(r=>kindOf(r)===k&&r.enabled!==false).length;
  const n1=document.getElementById('routineKindDailyN'),n2=document.getElementById('routineKindFreeN');
  if(n1)n1.textContent=`${cnt('daily')}개 사용 중`;if(n2)n2.textContent=`${cnt('free')}개 사용 중`;
  const hint=document.getElementById('routineKindHint');
  if(hint)hint.textContent=isFree
    ?'TODAY의 FREE TIME에 모이는 활동이에요. 해야 할 일이 아니라, 시간을 들여 한 활동을 골라 시간이나 내용을 기록해요.'
    :'TODAY의 BREAKFAST · MORNING · LUNCH · AFTERNOON · EVENING에 시간대별로 나오는 체크리스트예요.';
  const add=document.getElementById('routineKindAddBtn');if(add)add.textContent=isFree?'+ FREE TIME 항목 추가':'+ 일상 루틴 추가';
  document.getElementById('routineManagerActiveTab')?.classList.toggle('on',routineManagerMode==='active');
  document.getElementById('routineManagerInactiveTab')?.classList.toggle('on',routineManagerMode==='inactive');
  const root=document.getElementById('inactiveRoutineManagerList');if(!root)return;
  const wantEnabled=routineManagerMode==='active';
  const rows=all.filter(r=>(r.enabled!==false)===wantEnabled&&kindOf(r)===(isFree?'free':'daily'));
  const blocks=isFree?['free']:lifeBlockDefs().map(b=>b.id);
  const html=blocks.map(block=>{const items=rows.filter(r=>r.block===block).sort((a,b)=>(a.order||0)-(b.order||0));if(!items.length)return '';
    return `<div class="routineManagerGroup">${isFree?'':`<div class="routineManagerGroupTitle">${routineManagerBlockName(block)}</div>`}${items.map(r=>`<div class="routineManagerRow manageRow" role="button" tabindex="0" onclick="editRoutineFromManager('${r.id}')"><div class="routineManagerMain"><div class="routineManagerName">${escapeLife(r.icon||'')} ${escapeLife(r.name)}</div><div class="routineManagerMeta">${escapeLife(routineManagerRecurrenceText(r))}<span class="routineManagerType">${routineManagerTypeText(r)}</span></div></div><div class="routineManagerActions"><button class="oneOffVisBtn" onclick="event.stopPropagation();setRoutineEnabledFromManager('${r.id}',${wantEnabled?'false':'true'})">${wantEnabled?'숨기기':'다시 보이기'}</button><span class="manageChev" aria-hidden="true">›</span></div></div>`).join('')}</div>`;}).join('');
  root.innerHTML=html||`<div class="routineManagerEmpty">${wantEnabled?'사용 중인':'숨긴'} ${isFree?'FREE TIME 항목':'일상 루틴'}이 아직 없어요.</div>`;
};
function addRoutineFromManager(){closeInactiveRoutineManager();openRoutineModal(null,routineManagerKind==='free'?'free':'morning');}
(function(){
  const open=openRoutineModal;
  openRoutineModal=function(id,block){
    const r=open.apply(this,arguments);
    try{
      const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
      const free=rt?rt.block==='free':block==='free';
      document.getElementById('routineModalTitle').textContent=(free?'FREE TIME 항목 ':'일상 루틴 ')+(rt?'수정':'추가');
    }catch(e){}
    return r;
  };
})();

/* ===== 앱 아이콘 팩 + 아이콘 원 ===== */
const APP_ICONS=[["dumbbell", "아령", "M7 4v16M17 4v16M4 8v8M20 8v8M7 12h10"], ["drop", "물방울", "M12 3.5c3.2 4 5.5 6.8 5.5 10a5.5 5.5 0 0 1-11 0c0-3.2 2.3-6 5.5-10z"], ["moon", "달", "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"], ["sun", "해", "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"], ["brush", "양치", "M5 19l8.5-8.5M13 5l6 6-2.5 2.5-6-6z"], ["pill", "영양제", "M10.5 20.5a4.95 4.95 0 0 1-7-7l10-10a4.95 4.95 0 0 1 7 7zM8.5 8.5l7 7"], ["meal", "식사", "M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2 1-3.5 4-3.5 8h3.5"], ["cup", "음료", "M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M8 3v2M12 3v2"], ["sparkle", "케어", "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16v4M17 18h4"], ["book", "책", "M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13M6.500 8.500c1.200 0 2.300.2 3.200.6M6.500 12c1.200 0 2.300.2 3.200.6M14.300 9.100c.9-.4 2-.6 3.200-.6M14.300 12.600c.9-.4 2-.6 3.200-.6"], ["pencil", "공부", "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"], ["leaf", "산책", "M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l7-7"], ["pulse", "운동", "M3 12h4l3-7 4 14 3-7h4"], ["dice", "게임", "M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8 7.200a.8.8 0 1 0 .01 0zM16 7.200a.8.8 0 1 0 .01 0zM12 11.200a.8.8 0 1 0 .01 0zM8 15.200a.8.8 0 1 0 .01 0zM16 15.200a.8.8 0 1 0 .01 0z"], ["yarn", "뜨개질", "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM5 9c5 1 9 5 11 11M4.5 13c3 .5 6 2.5 7.5 6M8 5.5c4 1 7 4 8.5 8"], ["music", "음악", "M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM19 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z"], ["wind", "호흡", "M3 9h10a3 3 0 1 0-3-3M3 15h14a3 3 0 1 1-3 3M3 12h7"], ["bed", "휴식", "M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"], ["heart", "마음", "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"], ["clock", "시간", "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2"], ["home", "집", "M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5"], ["star", "별", "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"], ["flame", "불꽃", "M12 3c0 4-5 6-5 11a5 5 0 0 0 10 0c0-3-2-4-2-7-2 1-3 2-3 4 0-3 0-6 0-8z"], ["cloud", "구름", "M7 18a4 4 0 0 1-.5-7.9A5.5 5.5 0 0 1 17.1 9 4.5 4.5 0 0 1 17 18z"], ["laptop", "업무", "M5 6h14v9H5zM3 19h18"], ["bike", "자전거", "M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15l4-7h5l3 7M10 8l2 7"], ["camera", "사진", "M4 8h3l2-3h6l2 3h3v11H4zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"], ["palette", "그림", "M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 0 0 3-3A8 8 0 0 0 12 4zM8 11h.01M11 8h.01M15 9h.01"], ["smile", "웃음", "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 10h.01M15 10h.01M8.5 14a4.5 4.5 0 0 0 7 0"], ["shower", "샤워", "M4 12a8 6 0 0 1 16 0zM8 16v2M12 16v3M16 16v2"], ["egg", "계란후라이", "M6 8c1-3.500 5-4.500 7.500-2.500 3-1 6 1.500 5.500 5 1.500 3-.5 6.500-4 6.500-2 1.500-5.500 1-6.500-1.500-2.500-.5-3.500-4-2.500-7.500zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z"], ["germ", "균", "M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 7.500V4M12 20v-3.500M7.500 12H4M20 12h-3.500M8.800 8.800L6.500 6.500M17.500 17.500l-2.300-2.300M8.800 15.200l-2.300 2.300M17.500 6.500l-2.300 2.300M10.500 11h.01M13.500 13h.01"], ["lemon", "레몬", "M4.49 15.99 C3.43 12.93 5.21 8.81 9.18 6.70 C13.16 4.59 17.56 5.42 19.51 8.01 C20.57 11.07 18.79 15.19 14.82 17.30 C10.84 19.41 6.44 18.58 4.49 15.99z M19.51 8.01 L20.95 6.90 M4.49 15.99 L3.05 17.10 M7.09 12.35 Q7.57 10.05 9.15 8.76"], ["salad", "샐러드", "M3 12h18c0 4.500-4 8-9 8s-9-3.500-9-8zM7.500 12c-1-3 0-6 3-7 0 3-1 5-3 7zM13 12c0-3 2-5 5-5 0 3-2 5-5 5z"], ["shoe", "신발", "M3 17V9l4 1.500c1 2 3 3 5 3l6 1c2 .3 3 1.500 3 3v.5H3zM3 20h18M9 11.500l1.500 1.500"], ["japan", "일본", "M4 5h16v14H4zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"], ["china", "중국", "M4 5h16v14H4zM8 7.500l.8 1.700 1.800.2-1.300 1.200.4 1.800L8 11.500l-1.700 1 .4-1.800L5.400 8.600l1.800-.2zM13.500 8h.01M14.500 10h.01M14.500 12.500h.01M13.500 14.500h.01"], ["usa", "미국", "M4 5h16v14H4zM4 5h8v6H4zM12 8h8M12 11h8M4 14.500h16"], ["facecare", "얼굴케어", "M11 6a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM8.500 11.500h.01M13.500 11.500h.01M8.800 14.800c1.300 1.100 3.100 1.100 4.400 0M19 3v4M17 5h4"], ["speak", "말하기", "M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5"], ["facemask", "얼굴팩", "M12 3C8 3 5.500 6 5.500 11c0 6 3 10 6.500 10s6.500-4 6.500-10c0-5-2.500-8-6.500-8zM8.500 10h2.500M13 10h2.500M10.500 16.500h3"], ["gamepad", "게임기", "M7 8h10a5 5 0 0 1 4.800 6.500l-.8 2.700a2.500 2.500 0 0 1-4.200 1L14.500 16h-5L7.500 18.200a2.500 2.500 0 0 1-4.200-1L2.500 14.500A5 5 0 0 1 7 8zM7.500 10.500v3M6 12h3M15.500 11.500h.01M17.500 13.500h.01"], ["cinema", "영화관", "M4 10h16v9H4zM4 10l1.500-4.500 14.500 3.800L19 10M8.700 6.500l2 3.500M13.700 7.800l2 3.500"], ["bread", "빵", "M5 10c-1.500-3 1-6 4-6h6c3 0 5.500 3 4 6v8H5zM9 13v2.500M12 13v2.500M15 13v2.500"], ["tooth", "치아", "M12 6.500C10.500 5 8 4.500 6.500 5.800 5 7.200 5 9.500 6 12c.8 2 1 4 1.500 6.500.3 1.500 1.800 1.500 2.300 0L11 14.500c.3-.8 1.700-.8 2 0l1.200 4c.5 1.500 2 1.500 2.300 0 .5-2.500.7-4.500 1.500-6.500 1-2.500 1-4.800-.5-6.200C15.500 4.500 13.500 5 12 6.500z"], ["cookie", "과자", "M12 3a9 9 0 1 0 9 9 4 4 0 0 1-4-4 4 4 0 0 1-5-5zM8.500 10h.01M11.500 14h.01M8 15h.01M15.500 14.500h.01M12 9.500h.01"], ["scale", "체중계", "M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 11a5 5 0 0 1 10 0zM12 11l1.800-2.600M8 17h8"], ["apple", "과일", "M12 7.500c-3-2-7 0-7 5s3 8.500 5.500 7.500c.8-.3 1.100-.4 1.500-.4s.7.1 1.500.4C16 21 19 17.500 19 12.500s-4-7-7-5zM12 7.500c0-2 1-3.500 3-4.500"], ["phone", "휴대폰", "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2"], ["paw", "반려동물", "M12 11c-3 0-5 3-5 5.500 0 1.700 1.500 2.500 3 2 1.300-.5 2.700-.5 4 0 1.500.5 3-.3 3-2 0-2.500-2-5.500-5-5.500zM6 9.500a1.300 1.300 0 1 0 .01 0zM9.500 6a1.300 1.300 0 1 0 .01 0zM14.500 6a1.300 1.300 0 1 0 .01 0zM18 9.500a1.300 1.300 0 1 0 .01 0z"], ["bottle", "물병", "M10 3h4v3l2 2.500V21H8V8.500L10 6zM8 12h8M8 17h8"], ["rose", "장미", "M12 3.500c3 0 5.500 1.500 6 4.200.4 2.200-.5 3.800-.5 3.800s1 2.200-.5 4c-1.500 1.800-3.800 1.800-5 1.200-1.500 1-3.800 1-5.200-.5-1.500-1.500-1.300-3.500-.5-4.500-1-1.700-.5-4 1.300-5.500C8.700 4.200 10.200 3.500 12 3.500zM12 7c2-.2 3.700 1.200 3.700 3 0 2-1.700 3.300-3.700 3.300-1.800 0-3.300-1.300-3.300-3 0-1.300.8-2.300 2-2.700M12 9.700c1 0 1.700.6 1.700 1.300M3 16c2.600-.3 4.600.6 5.600 2.300-2.400.8-4.600.3-5.600-2.300zM7 21.500c-.2-2.400.5-4.100 2.300-5.100.7 2.300-.2 4.300-2.300 5.100z"], ["poledance", "폴댄스", "M17.200 2.300v20.300M18 8c.6-.8.7-1.600.3-2.300-.4-.8-1.200-.8-1.600-.7C15.500 5.200 14.200 6 13.200 7.900c-.6 1.100-.5 2.300-.4 3.400M3.600 12.800c3-.6 6.200-1.200 9.200-1.400M12.800 11.400c1.600.1 2.800.9 2.800 2.300 0 1.300-.4 2.500-1.500 3.800M13.500 17.500a1.100 1.100 0 1 1-2.200 0 1.100 1.100 0 0 1 2.200 0z"], ["broccoli", "채소", "M8 14c-3 0-4.500-3-3-5.500 1-1.500 2.500-2 4-1.500C9.500 4.500 12 3 14.500 4c1.700.7 2.500 2 2.500 3.500 2.500.5 3.500 3.500 2 5.500-1 1.300-2.500 1.500-3.500 1M10.500 14v7M13.500 14v7M8.500 21h7"], ["shaker", "프로틴", "M5 8h14v13H5zM4 5h16v3H4zM10.500 17.500v-5h2a1.500 1.500 0 0 1 0 3h-2"], ["fish", "생선", "M2.500 12c2.500-4 7-5.500 11-4 1.500.5 2.500 1.200 3.500 2L21.500 7v10l-4.500-3.500c-1 .8-2 1.500-3.500 2-4 1.500-8.500 0-11-3.500zM7 11h.01"], ["nut", "견과", "M6.500 14.500a3.500 3.500 0 1 0 5 4.500l1.800-2.200 1.200-.9a3.500 3.500 0 1 0-5-4.500l-1.800 2.200-1.200.9zM9 16l.01 0M14 11.500h.01"], ["bowl", "밥", "M4 11h16c0 5-3.500 8.500-8 8.500S4 16 4 11zM9 21h6M6 11c0-3.500 2.700-6 6-6s6 2.500 6 6M10 8h.01M13.500 7.500h.01M12 10h.01"], ["coffee", "커피", "M7 8h10l-1 12H8zM6 8h12V6H6zM9.500 6V4h5v2M10 13h4"], ["cheese", "치즈", "M2.500 19V12L21.500 4.500V19zM8.800 15.500a1.300 1.300 0 1 1-2.600 0 1.300 1.300 0 0 1 2.600 0zM14.200 14a1.200 1.200 0 1 1-2.400 0 1.200 1.200 0 0 1 2.400 0zM19 16a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"]];
APP_ICONS.push(
 ["calendar","달력","M5 6.500h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.500a1 1 0 0 1 1-1zM4 10.500h16M8 4v4M16 4v4"],
 ["timer","타이머","M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 9.500v3.500l2.200 1.500M9.500 3h5"],
 ["alert","주의","M12 4.500l8.500 14.500h-17zM12 10v4M12 16.800h.01"],
 ["speaker","소리","M4 10v4h3l5 4V6L7 10zM16 9.500a3.500 3.500 0 0 1 0 5M18.500 7a7 7 0 0 1 0 10"],
 ["mood1","기분 매우 나쁨","M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM8 9l2.200 1M16 9l-2.200 1M9 16.500c1.800-2 4.200-2 6 0"],
 ["mood2","기분 나쁨","M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 10h.01M15 10h.01M9 16c1.800-1.400 4.200-1.400 6 0"],
 ["mood3","기분 보통","M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 10h.01M15 10h.01M9 15.500h6"],
 ["mood4","기분 좋음","M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 10h.01M15 10h.01M9 14.500c1.800 1.800 4.200 1.800 6 0"],
 ["mood5","기분 매우 좋음","M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 10h.01M15 10h.01M8.500 13.500h7a3.500 3.500 0 0 1-7 0z"]
);
const APP_ICONS_LEGACY=[["toothbrush", "칫솔", "M3 14h10v3H3zM13 12.500h8v5h-8zM14.800 10v2.500M17 10v2.500M19.200 10v2.500"], ["meat", "고기", "M20.500 8.500c0 3.600-3 6.500-6.600 6.500-1.200 0-2.300-.3-3.200-.9L8 16.800 7.200 16l1.200-2.200C7.800 12.800 7.500 11.800 7.500 10.700 7.500 7 10.300 3.500 14 3.500c3.600 0 6.500 2.200 6.500 5zM7.500 16l-2.200 2.200a1.700 1.700 0 1 0 2.400 2.400L9.900 18.500M5.300 18.200a1.700 1.700 0 1 0-2.400-2.400 1.700 1.700 0 0 0 2.400 2.400zM11.500 7.500c1.200-.8 3-.8 4.300.3"], ["teddy", "곰인형", "M4.800 6.800a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM15.200 6.800a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM12 6.500c-3.300 0-6 2.500-6 5.800s2.700 6.200 6 6.200 6-2.900 6-6.200-2.700-5.800-6-5.800zM9.500 11.500h.01M14.500 11.500h.01M10.500 15c.9.7 2.100.7 3 0"], ["bodyweight", "맨몸운동", "M3 4h18M9 4l1 5M15 4l-1 5M12 4.800a1.700 1.700 0 1 0 .01 0zM9.500 9h5M12 9v6M12 15l-2.500 5.500M12 15l2.500 5.500"], ["milk", "우유", "M7 8h10v13H7zM7 8l2.500-5h5L17 8M10 13h4M10 16.500h4"], ["muscle", "근육", "M3 19h14a3.500 3.500 0 0 0 3.500-3.500V5.500a2 2 0 0 0-4 0V9M16.500 9c-2-1.500-5-1.500-7 .5C7 12 4.500 12 3 14v5"], ["yoga", "요가", "M12 3.500a2 2 0 1 0 .01 0zM12 8v5M7 12.500l5-1.500 5 1.500M5.500 19c3.500-3.500 9.500-3.500 13 0"]];
const APP_ICON_MAP=Object.fromEntries(APP_ICONS.concat(APP_ICONS_LEGACY).map(x=>[x[0],x]));
/* ===== 아이콘 세트 v2 (2026-11-13): 카테고리 · 새 아이콘 · 뺀 아이콘은 비슷한 아이콘으로 ===== */
const ICON_V2_UPD=[["yoga", "요가", "M11.4 7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM11.4 8.3h.01M13.3 7.3c2-1.6 4.4-3 6.8-4.4M11.1 10.3v3.1M11.1 13.4C8.5 13.6 6.3 14.2 5.3 15.6 4.3 17 4.2 19.5 4.1 21.3M11.1 13.4c.2 1.5.6 2.8 1.5 3.8 1.5 1.7 3.8 2.8 5.6 3.8"], ["reformer", "필라테스", "M2.5 12.5h19v3h-19zM4.5 15.5V19M19.5 15.5V19M19.5 12.5V5.5M17.5 5.5h4M7.5 12.5l12-4.5M5.5 8.5l2 4M4 8.5h3.5"], ["ballet", "발레", "M10.9 4.55a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM10.9 5.85h.01M12.7 4.9c1.4-1 2.9-1.8 4.5-2.3M9.9 7.6c-.5 1.1-.6 2.4-.2 3.4.2.6.5 1 .9 1.4M10.6 12.4c1.8-.4 3.7-.6 5.1-1.3 2.2-1 3.9-3.4 5-6.3M10.6 12.4c-1.4.8-2.6 1.8-3.5 3.1-1.3 1.8-2.4 3.9-3.3 6"], ["jumprope", "줄넘기", "M3.2 4.6l1.4-1.4 3 3-1.4 1.4zM20.8 4.6l-1.4-1.4-3 3 1.4 1.4zM6.6 7.6c3.2 3 8.4 6.6 8.4 10a3 3 0 0 1-6 0c0-3.4 5.2-7 8.4-10"], ["shoe", "신발", "M3 17.5h18V16c0-1.4-.9-2.4-2.3-2.8L13.5 12 11.2 8H8.6c-.6 1-1.7 1.6-3.2 1.6H3zM3 15h18M10.5 9.7l1.6-.8M11.6 11.4l1.6-.8"], ["swim", "수영", "M2 16.5c1.7 0 1.7-1.2 3.3-1.2s1.7 1.2 3.4 1.2 1.7-1.2 3.3-1.2 1.7 1.2 3.4 1.2 1.6-1.2 3.3-1.2 1.6 1.2 3.3 1.2M2 20.5c1.7 0 1.7-1.2 3.3-1.2s1.7 1.2 3.4 1.2 1.7-1.2 3.3-1.2 1.7 1.2 3.4 1.2 1.6-1.2 3.3-1.2 1.6 1.2 3.3 1.2M15.5 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4.5 12.5c1.6-4 5-6.2 9.2-5.6"], ["tennis", "테니스", "M14.5 3a6 6.5 0 1 1 0 13 6 6.5 0 0 1 0-13zM10.4 14.6L3.5 21M9 9.5h11M14.5 3.5v12M5 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"], ["mountain", "등산", "M3 20l6.5-11 4 6.5 2.5-3.5L21 20zM8 13.5l1.5 1.5 1.5-1.5"], ["badminton", "배드민턴", "M9.5 17.5a2.5 2.5 0 0 0 5 0zM9.5 17.5L6.5 4M14.5 17.5l3-13.5M12 17.5V4M6.5 4h11M8 10.5h8"], ["basketball", "농구", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3v18M5.6 5.6c2.6 3.4 2.6 9.4 0 12.8M18.4 5.6c-2.6 3.4-2.6 9.4 0 12.8"], ["boxing", "복싱", "M7 10.5V7a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9.5A2.5 2.5 0 0 1 7 14.5M7 10.5a2 2 0 0 0-2 2v.5a2 2 0 0 0 2 2M11 10.5h3M8.5 17v4h8v-4"], ["divemask", "다이빙 마스크", "M3 9.5A2.5 2.5 0 0 1 5.5 7h11A2.5 2.5 0 0 1 19 9.5v3A3.5 3.5 0 0 1 15.5 16H14l-1.5-2h-3L8 16H6.5A3.5 3.5 0 0 1 3 12.5zM21 4v11a5 5 0 0 1-5 5h-2"], ["golf", "골프", "M7 21V3l9 4-9 4M4 21c0-1.5 3-2.5 7-2.5s7 1 7 2.5"], ["nosmoke", "금연", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8M6 12.6h8.5v2.4H6zM16.3 12.6V15M16.3 10.3c0-1 .9-1.3.9-2.3"], ["checkup", "건강검진", "M8.5 3.5h7v3h-7zM7 5H5.5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H17M12 10.5v6M9 13.5h6"], ["mask", "마스크", "M5.5 8.5c2-.9 4.2-1.4 6.5-1.4s4.5.5 6.5 1.4v5.5c-1.8 2-4.1 3-6.5 3s-4.7-1-6.5-3zM5.5 10H4a2 2 0 0 0 0 4h1.5M18.5 10H20a2 2 0 0 1 0 4h-1.5M8.5 11h7M9 13.8h6"], ["syringe", "주사", "M4.58 19.42L7.05 16.95 M5.85 15.75L12.92 8.68L15.32 11.08L8.25 18.15L5.85 15.75z M14.12 9.88L17.30 6.70 M15.75 5.14L18.86 8.25 M11.86 7.62L16.38 12.14 M8.18 13.41L9.24 14.47 M10.30 11.29L11.36 12.35"], ["eye", "눈", "M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"], ["hand", "손", "M7.5 12V5.5a1.5 1.5 0 0 1 3 0V11M10.5 10.5V4a1.5 1.5 0 0 1 3 0v6.5M13.5 10.5V5a1.5 1.5 0 0 1 3 0v6M16.5 11V8.5a1.5 1.5 0 0 1 3 0V14c0 4-2.6 7-6.6 7-2.9 0-4.6-1.4-6-3.8l-2.3-4a1.5 1.5 0 0 1 2.6-1.5l.8 1.3"], ["milk", "우유", "M9.5 3h5v2.5h-5zM9 5.5h6l2 3.2V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8.7zM10 11.5h5v5h-5zM7.2 8.7h9.6"], ["soup", "국", "M3 11h18c0 4.4-4 8-9 8s-9-3.6-9-8zM9 20.5h6M8.5 7.5c0-1.2 1.2-1.4 1.2-2.6M12 7.5c0-1.2 1.2-1.4 1.2-2.6M15.5 7.5c0-1.2 1.2-1.4 1.2-2.6"], ["beer", "술", "M5 7.5h10V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 10.5h2a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-2M5 7.5A2.6 2.6 0 0 1 7.6 4.3a2.7 2.7 0 0 1 4.8 0A2.6 2.6 0 0 1 15 7.5M8.5 11.5v6M11.5 11.5v6"], ["popcorn", "팝콘", "M5 9.5h14l-1.8 11H6.8zM9.6 9.5l.5 11M14.4 9.5l-.5 11M5.6 9.5a2.2 2.2 0 0 1 2.2-3.3 2.6 2.6 0 0 1 4.2-1.8 2.6 2.6 0 0 1 4.2 1.8 2.2 2.2 0 0 1 2.2 3.3"], ["pizza", "피자", "M12 21L3.5 6.6c5-3 12-3 17 0zM5 9.2c4.4-2.1 9.6-2.1 14 0M10 11.5h.01M14 11.8h.01M12 15.5h.01"], ["burger", "햄버거", "M4 10.5C4 6.6 7.6 4 12 4s8 2.6 8 6.5zM3.5 13.5h17M4 16.5h16v.8a2.7 2.7 0 0 1-2.7 2.7H6.7A2.7 2.7 0 0 1 4 17.3zM9 7.2h.01M12.5 6.6h.01M15.5 7.6h.01"], ["camera", "카메라", "M4 8h3l2-3h6l2 3h3v11H4zM12 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"], ["yarn", "뜨개질", "M10.5 6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM4.4 11.4c3.3-.8 7.4.4 10.4 3.4M4.4 14.8c3-.2 6.3 1.1 8.3 4.1M7.4 7.3c3.4 1 6.3 3.6 7.6 7.4M14.6 7.6l5.4-5.1M16.6 8.6l4.9-3.6M10.5 19.5c1.8 1.6 4.5 1.8 6.8.8 1.4-.6 2.8-.4 3.8.6"], ["palette", "그림", "M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4.1-4-7.2-9-7.2zM7.5 10.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM9.8 6.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM14.3 6.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"], ["cinema", "영화관", "M4 9.2h16V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM3.7 5.9l15.4-2.7.6 3.4-15.4 2.6zM8.3 5.1l2 3M13.4 4.2l2 3M10.5 12v5.5l4.5-2.75z"], ["image", "사진", "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3.5 17l5-5 4 4 2.5-2.5 5.5 5M15.5 8a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"], ["video", "영상", "M3 7.5A1.5 1.5 0 0 1 4.5 6h10A1.5 1.5 0 0 1 16 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 3 16.5zM16 10.5l5-3v9l-5-3M6.8 9.3h.01"], ["ferris", "놀이공원", "M12 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM7.4 5.4l9.2 9.2M16.6 5.4l-9.2 9.2M12 3.5h.01M5.5 10h.01M18.5 10h.01M9 21l3-11 3 11M7 21h10"], ["plane", "비행기", "M3.06 13.89L17.43 8.08L20.90 8.40L18.63 11.05L4.25 16.85zM3.98 13.51L1.34 10.70L3.38 9.88L7.14 12.24M9.36 11.34L6.00 7.30L8.23 6.41L13.44 9.69M10.93 14.16L11.39 19.58L13.62 18.68L15.01 12.51"], ["umbrella", "비", "M12 3.5a8.5 8.5 0 0 1 8.5 8.5h-17A8.5 8.5 0 0 1 12 3.5zM12 12v6.5a2 2 0 0 1-4 0M12 2.5v1"], ["snow", "눈", "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.8 4.6l2.2 2 2.2-2M9.8 19.4l2.2-2 2.2 2M4.6 10.4l2.9-.9-.6-2.9M19.4 13.6l-2.9.9.6 2.9M4.6 13.6l2.9.9-.6 2.9M19.4 10.4l-2.9-.9.6-2.9"], ["flower", "꽃", "M8.62 7.64A3.4 3.4 0 1 1 15.38 7.64A3.4 3.4 0 1 1 17.47 14.08A3.4 3.4 0 1 1 12.00 18.05A3.4 3.4 0 1 1 6.53 14.08A3.4 3.4 0 1 1 8.62 7.64zM12 10.1a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"], ["tree", "나무", "M12 3a5 5 0 0 1 4.6 7A4 4 0 0 1 15 17.5H9A4 4 0 0 1 7.4 10 5 5 0 0 1 12 3zM12 11.5v10M12 15l-2.3-2M12 16.3l2.3-2"], ["dog", "강아지", "M4.93 15.17C4.62 15.07 3.59 15.03 3.10 14.60C2.61 14.17 2.13 13.47 2.00 12.57C1.87 11.67 2.06 10.15 2.30 9.20C2.54 8.25 2.91 7.48 3.46 6.88C4.01 6.28 4.76 5.86 5.60 5.60C6.44 5.34 7.18 5.40 8.50 5.30C9.82 5.20 11.82 5.06 13.50 5.00C15.18 4.94 17.36 4.62 18.59 4.93C19.82 5.24 20.32 5.88 20.86 6.88C21.40 7.88 21.95 9.40 21.84 10.95C21.73 12.49 20.94 15.26 20.21 16.15C19.48 17.04 17.91 16.28 17.45 16.31M5.74 9.16C5.58 10.00 4.46 12.68 4.76 14.20C5.06 15.72 6.25 17.45 7.53 18.26C8.80 19.07 10.92 19.21 12.41 19.08C13.90 18.94 15.41 18.54 16.47 17.45C17.53 16.36 18.40 13.93 18.75 12.57C19.10 11.21 18.62 9.86 18.59 9.32M7.37 11.27h0.01M14.68 10.95h0.01M10.9 12.57h.8M11.27 13.20C11.16 13.35 10.90 13.91 10.60 14.10C10.30 14.29 9.67 14.32 9.48 14.36M11.27 13.20C11.38 13.35 11.63 13.91 11.90 14.10C12.17 14.29 12.73 14.32 12.89 14.36"], ["cat", "고양이", "M7.49 2.9L9.02 6.68L16.22 6.5L18.2 3.17C18.43 3.67 19.27 5.11 19.60 6.20C19.93 7.29 20.11 8.28 20.18 9.74C20.25 11.20 20.51 13.34 20.00 14.96C19.49 16.58 18.35 18.44 17.12 19.46C15.89 20.48 14.12 20.93 12.62 21.08C11.12 21.23 9.46 20.81 8.12 20.36C6.78 19.91 5.44 19.21 4.60 18.40C3.76 17.59 3.21 16.52 3.08 15.50C2.95 14.48 3.38 13.58 3.80 12.26C4.22 10.94 4.98 9.16 5.60 7.60C6.21 6.04 7.17 3.68 7.49 2.90M8.48 10.28h0.01M15.50 10.01h0.01M12.3 12.6h.6M12.53 13.30C12.61 13.53 12.77 14.35 13.00 14.70C13.23 15.05 13.45 15.28 13.90 15.40C14.35 15.52 15.38 15.40 15.68 15.40M11.00 14.60L12.26 14.06M2.00 12.26L7.40 13.16M2.18 15.14L6.32 14.42M17.30 12.08L21.80 12.08M18.38 13.88L21.98 13.61"], ["rabbit", "토끼", "M4.55 8.81C4.46 7.20 4.81 5.25 5.10 4.20C5.39 3.15 5.88 2.67 6.30 2.50C6.72 2.33 7.13 2.52 7.60 3.20C8.07 3.88 8.71 5.53 9.10 6.60C9.49 7.67 9.58 8.94 9.96 9.60C10.34 10.26 10.83 10.43 11.40 10.55C11.97 10.67 12.90 10.99 13.40 10.30C13.90 9.61 14.03 7.68 14.40 6.40C14.77 5.12 15.17 3.33 15.60 2.60C16.03 1.87 16.57 1.77 17.00 2.00C17.43 2.23 17.97 2.77 18.20 4.00C18.43 5.23 18.42 7.40 18.40 9.40C18.38 11.40 18.55 14.13 18.10 16.00C17.65 17.87 16.72 19.60 15.70 20.60C14.68 21.60 13.10 21.98 12.00 22.00C10.90 22.02 9.93 21.37 9.10 20.70C8.27 20.03 7.57 19.14 7.00 18.00C6.43 16.86 6.07 15.38 5.66 13.85C5.25 12.32 4.64 10.42 4.55 8.81zM8.33 13.25h0.01M14.55 13.25h0.01M11.1 16.4h1.3M5.80 16.40L8.30 16.10M6.40 17.70L9.00 17.00M16.20 16.20L19.00 16.10M16.00 17.25L19.40 17.10"], ["turtle", "거북이", "M2.27 14.45C2.54 13.45 2.54 9.98 3.90 8.46C5.26 6.94 8.55 5.52 10.43 5.34C12.31 5.16 13.97 6.49 15.20 7.40C16.43 8.31 17.35 10.22 17.78 10.78M4.58 13.36L17.78 12.82M4.58 13.36C4.22 13.52 2.81 13.98 2.40 14.30C1.99 14.62 1.96 14.94 2.14 15.26C2.32 15.58 2.14 16.08 3.50 16.22C4.86 16.36 8.03 16.15 10.30 16.10C12.57 16.05 15.67 16.26 17.10 15.94C18.53 15.62 18.61 14.75 18.86 14.18C19.11 13.61 18.78 12.77 18.60 12.54C18.42 12.31 17.92 12.77 17.78 12.82M4.04 8.60L10.10 13.15M7.44 6.97L6.40 13.30M8.66 6.15L14.92 12.27M12.47 6.42L10.80 13.05M17.78 10.91C18.10 10.64 19.09 9.55 19.68 9.28C20.27 9.01 20.95 8.92 21.31 9.28C21.67 9.64 22.18 10.67 21.86 11.46C21.54 12.25 19.82 13.61 19.41 14.04M19.60 10.70h0.01M2.82 16.49C2.93 16.83 3.14 18.23 3.50 18.53C3.86 18.83 4.61 18.62 4.99 18.26C5.38 17.90 5.67 16.67 5.81 16.35M16.14 16.22C16.19 16.47 16.08 17.51 16.42 17.71C16.76 17.91 17.86 17.71 18.18 17.44C18.50 17.17 18.30 16.31 18.32 16.08"], ["snail", "달팽이", "M3 19h14.5a2.5 2.5 0 0 0 2.5-2.5v-4M20 12.5l-1-3.5M20 12.5l2-2.8M4.5 19A6.5 6.5 0 1 1 17 15.8M9.6 19a3.4 3.4 0 1 1 4.6-4.2"], ["box", "상자", "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"], ["link", "연결", "M9.5 8H7a4 4 0 0 0 0 8h2.5M14.5 8H17a4 4 0 0 1 0 8h-2.5M8.5 12h7"], ["checkc", "체크", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l2.7 2.7L16 9.8"], ["ban", "금지", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8"], ["n0", "0", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8c-1.5 0-2.5 1.8-2.5 4s1 4 2.5 4 2.5-1.8 2.5-4-1-4-2.5-4z"], ["n1", "1", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10.5 9.5L12.5 8v8M10.5 16h4"], ["n2", "2", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.8 9.5c.4-1 1.3-1.5 2.3-1.5 1.4 0 2.4.9 2.4 2.2 0 1-.5 1.7-1.3 2.5L9.8 16h4.8"], ["n3", "3", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.8 9c.5-.7 1.3-1 2.2-1 1.3 0 2.3.8 2.3 2s-1 2-2.3 2c1.4 0 2.5.8 2.5 2.1S13.5 16 12 16c-1 0-1.8-.4-2.3-1.1"], ["n4", "4", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM13.2 16V8L9.5 13.5h5.3"], ["n5", "5", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.2 8h-3.9l-.4 3.6c.6-.4 1.2-.6 2-.6 1.5 0 2.5 1 2.5 2.5S13.4 16 11.9 16c-1 0-1.8-.4-2.3-1"], ["n6", "6", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM13.8 8.6c-.5-.4-1-.6-1.7-.6-1.7 0-2.6 1.8-2.6 4.3 0 2.3.9 3.7 2.4 3.7 1.4 0 2.4-1 2.4-2.4 0-1.4-1-2.3-2.3-2.3-1.1 0-2 .6-2.4 1.6"], ["n7", "7", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.6 8h5l-3 8"], ["n8", "8", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8c-1.3 0-2.2.8-2.2 1.9 0 1.1.9 1.9 2.2 1.9s2.2-.8 2.2-1.9S13.3 8 12 8zM12 11.8c-1.5 0-2.5.9-2.5 2.1S10.5 16 12 16s2.5-.9 2.5-2.1-1-2.1-2.5-2.1z"], ["n9", "9", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10.2 15.4c.5.4 1 .6 1.7.6 1.7 0 2.6-1.8 2.6-4.3 0-2.3-.9-3.7-2.4-3.7-1.4 0-2.4 1-2.4 2.4 0 1.4 1 2.3 2.3 2.3 1.1 0 2-.6 2.4-1.6"], ["n10", "10", "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 9.3L9.6 8v8M14 8c-1.4 0-2.2 1.8-2.2 4s.8 4 2.2 4 2.2-1.8 2.2-4-.8-4-2.2-4z"]];
const ICON_CATS=[["운동", ["dumbbell", "pulse", "bike", "poledance", "wind", "yoga", "reformer", "ballet", "jumprope", "shoe", "swim", "tennis", "mountain", "badminton", "basketball", "boxing", "divemask", "golf"]], ["건강", ["drop", "pill", "tooth", "scale", "bed", "germ", "nosmoke", "checkup", "mask", "syringe", "eye", "hand"]], ["음식", ["meal", "bowl", "salad", "egg", "bread", "fish", "apple", "lemon", "cookie", "coffee", "cup", "bottle", "shaker", "milk", "soup", "beer", "popcorn", "pizza", "burger"]], ["일상", ["home", "laptop", "phone", "camera", "calendar", "clock", "book", "pencil", "timer", "speak", "speaker", "facecare", "facemask", "shower", "sparkle", "music", "dice", "gamepad", "yarn", "palette", "cinema", "image", "video", "ferris", "plane"]], ["감정", ["heart", "mood1", "mood2", "mood3", "mood4", "mood5"]], ["자연", ["leaf", "rose", "cloud", "flame", "star", "sun", "moon", "paw", "umbrella", "snow", "flower", "tree", "dog", "cat", "rabbit", "turtle", "snail"]], ["기타", ["alert", "japan", "china", "usa", "box", "link", "checkc", "ban", "n0", "n1", "n2", "n3", "n4", "n5", "n6", "n7", "n8", "n9", "n10"]]];
const ICON_ALIAS={"brush": "tooth", "toothbrush": "tooth", "cheese": "bread", "nut": "apple", "broccoli": "salad", "smile": "mood4", "bodyweight": "pulse", "muscle": "dumbbell", "teddy": "heart"};
(function(){
  ICON_V2_UPD.forEach(([k,n,d])=>{const x=APP_ICON_MAP[k];if(x){x[1]=n;x[2]=d;}else{const e=[k,n,d];APP_ICONS_LEGACY.push(e);APP_ICON_MAP[k]=e;}});
  Object.entries(ICON_ALIAS).forEach(([k,v])=>{const t=APP_ICON_MAP[v];if(t)APP_ICON_MAP[k]=[k,t[1],t[2]];});
})();
function iconPickHTML(){
  return `<div class="icTabs">${ICON_CATS.map((c,i)=>`<button type="button" class="icTab${i?'':' on'}" onclick="icTab(${i})">${c[0]}</button>`).join('')}</div>`+
    ICON_CATS.map((c,i)=>`<div class="icPick" data-cat="${i}"${i?' hidden':''}>${c[1].filter(k=>APP_ICON_MAP[k]).map(k=>`<button type="button" class="icPickBtn" data-ic="${k}" aria-label="${APP_ICON_MAP[k][1]}" title="${APP_ICON_MAP[k][1]}">${appIconSvg(k)}</button>`).join('')}</div>`).join('');
}
function icTab(i){const p=document.getElementById('iconPickerPopup');if(!p)return;p.querySelectorAll('.icTab').forEach((b,j)=>b.classList.toggle('on',j===i));p.querySelectorAll('.icPick[data-cat]').forEach(g=>g.hidden=+g.dataset.cat!==i);}
function icTabFor(k){const i=ICON_CATS.findIndex(c=>c[1].includes(k));icTab(i<0?0:i);}
function appIconSvg(name){const x=APP_ICON_MAP[name];if(!x)return '';return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${x[2]}"/></svg>`;}
(function(){
  const TOK=/⟪([a-z0-9_]+)⟫/g,SKIP=/^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/;
  const EMO2IC={'🪥':'brush','🦠':'germ','🍳':'egg','✨':'sparkle','🍋':'lemon','📝':'pencil','🔤':'pencil','✏️':'pencil','🗣️':'speak','🍚':'bowl','🚶':'shoe','👟':'shoe','💊':'pill','💻':'laptop','🥗':'salad','🥦':'broccoli','💆':'facecare','🧖':'facemask','🌹':'rose','💃':'poledance','🪢':'flame','📚':'book','📖':'book','📘':'book','🧶':'yarn','🌳':'leaf','🌿':'leaf','🎲':'dice','🎮':'gamepad','☁️':'cloud','🧴':'bottle','🍎':'apple','🍏':'apple','🥩':'meal','🍽️':'meal','💧':'drop','💤':'bed','😴':'bed','⚖️':'scale','📏':'scale','🫁':'wind','🕒':'clock','⏱️':'timer','⏰':'clock','🙂':'smile','😊':'smile','❤️':'heart','🏠':'home','⭐':'star','🔥':'flame','🌙':'moon','☀️':'sun','🏋️':'dumbbell','🚴':'bike','📷':'camera','🎨':'palette','🎵':'music','☕':'coffee','🍪':'cookie','🥤':'cup','🍞':'bread','🦷':'tooth','📱':'phone','🐶':'paw','🐱':'paw','🧀':'cheese','🐟':'fish','🥜':'nut','🥛':'cup','🍙':'bowl','🍜':'bowl','🍷':'cup','🍺':'cup','🎬':'cinema','🚿':'shower','🇯🇵':'japan','🇨🇳':'china','🇺🇸':'usa'};
  const EMO_SEL='.calendarRoutineChip,.rIco,.dcIco,.freeEmoji,.olChip,#oneOffQuickRow button,.oneOffSettingRow,.freeChip .ico,.lbPkIco,.routineManagerName';
  const EMO_RE=/^(\s*)(\p{Regional_Indicator}{2}|\p{Extended_Pictographic}\uFE0F?)/u;
  function emojiPass(root){
    if(!root||!root.querySelectorAll)return;
    const hosts=[...root.querySelectorAll(EMO_SEL)];if(root.matches&&root.matches(EMO_SEL))hosts.push(root);
    hosts.forEach(h=>{
      const w=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);const list=[];while(w.nextNode())list.push(w.currentNode);
      list.forEach(n=>{
        if(n.parentNode.closest('textarea,script,style,.appIco'))return;
        const m=EMO_RE.exec(n.nodeValue);if(!m)return;
        const ic=EMO2IC[m[2]]||EMO2IC[m[2].replace(/\uFE0F/g,'')]||(typeof emoFallbackIc==='function'?emoFallbackIc(n.nodeValue.slice(m[0].length).trim()||(h.closest('[data-routine-id]')||h).textContent):'');if(!ic||!APP_ICON_MAP[ic])return;
        n.nodeValue=n.nodeValue.slice(m[0].length);
        const sp=document.createElement('span');sp.className='appIco';sp.setAttribute('role','img');sp.setAttribute('aria-label',APP_ICON_MAP[ic][1]);sp.innerHTML=appIconSvg(ic);
        n.parentNode.insertBefore(sp,n);
      });
    });
  }
  function convert(root){
    emojiPass(root);
    const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){return n.nodeValue.includes('⟪')&&!SKIP.test(n.parentNode.nodeName)?1:3;}});
    const list=[];while(w.nextNode())list.push(w.currentNode);
    list.forEach(n=>{
      const t=n.nodeValue;let last=0,found=false;const frag=document.createDocumentFragment();
      t.replace(TOK,(m,nm,idx)=>{
        if(!APP_ICON_MAP[nm])return m;
        found=true;
        if(idx>last)frag.appendChild(document.createTextNode(t.slice(last,idx)));
        const sp=document.createElement('span');sp.className='appIco';sp.setAttribute('role','img');sp.setAttribute('aria-label',APP_ICON_MAP[nm][1]);sp.innerHTML=appIconSvg(nm);frag.appendChild(sp);
        last=idx+m.length;return m;
      });
      if(!found)return;
      if(last<t.length)frag.appendChild(document.createTextNode(t.slice(last)));
      n.parentNode.replaceChild(frag,n);
    });
  }
  const NAME=/^(⟪[a-z0-9_]+⟫|\p{Regional_Indicator}{2}|(?:\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*))\s*([\s\S]*)$/u;
  const SEG=(typeof Intl!=='undefined'&&Intl.Segmenter)?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  function splitIcon(text){
    const t=String(text||'');
    const tok=/^(⟪[a-z0-9_]+⟫)\s*([\s\S]*)$/.exec(t);if(tok)return [tok[1],tok[2]];
    let first='';
    if(SEG){const it=SEG.segment(t)[Symbol.iterator]().next();first=it.done?'':it.value.segment;}
    else{const m=NAME.exec(t);return m?[m[1],m[2]]:null;}
    if(!first||!/(\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3)/u.test(first))return null;
    return [first,t.slice(first.length).replace(/^\s+/,'')];
  }
  function wrapNames(){
    document.querySelectorAll('.lifeRoutineName').forEach(el=>{
      if(el.querySelector(':scope>.rIco')||el.children.length)return;
      const m=splitIcon(el.textContent);if(!m)return;
      el.textContent='';el.classList.add('hasIco');
      const i=document.createElement('span');i.className='rIco';i.textContent=m[0];
      const n=document.createElement('span');n.className='rTxt';n.textContent=m[1];
      el.append(i,n);
    });
    document.querySelectorAll('.dailyCareName').forEach(el=>{
      if(el.querySelector(':scope>.dcIco')||el.children.length)return;
      const m=splitIcon(el.textContent);if(!m)return;
      el.textContent='';
      const i=document.createElement('span');i.className='dcIco';i.textContent=m[0];
      const n=document.createElement('span');n.className='dcTxt';n.textContent=m[1];
      el.append(i,n);
    });
  }
  /* 아이콘 선택기 (팝업) */
  const FIELDS=['rIcon','oneOffEditIcon','dailyCareEditIcon'];
  let popTarget='';
  function ensurePopup(){
    let p=document.getElementById('iconPickerPopup');if(p)return p;
    p=document.createElement('div');p.id='iconPickerPopup';p.className='routineActionOverlay hide';
    p.innerHTML=`<div class="routineInputCard" role="dialog" aria-modal="true" aria-label="아이콘 선택"><div class="routineActionTitle">아이콘 선택</div>${iconPickHTML()}<div class="routineInputActions"><button type="button" class="icPopClose">닫기</button></div></div>`;
    document.body.appendChild(p);
    p.addEventListener('click',e=>{
      if(e.target===p||e.target.closest('.icPopClose')){p.classList.add('hide');return;}
      const b=e.target.closest('.icPickBtn');if(!b)return;
      const inp=document.getElementById(popTarget);if(inp){inp.value=`⟪${b.dataset.ic}⟫`;inp.dispatchEvent(new Event('input',{bubbles:true}));sync(popTarget);}
      p.classList.add('hide');
    });
    return p;
  }
  function openPopup(id){
    popTarget=id;const p=ensurePopup();
    const inp=document.getElementById(id);const m=/^⟪([a-z0-9_]+)⟫$/.exec((inp?.value||'').trim());
    p.querySelectorAll('.icPickBtn').forEach(b=>b.classList.toggle('on',!!m&&b.dataset.ic===m[1]));
    icTabFor(m?m[1]:'');
    p.classList.remove('hide');
  }
  function mount(id){
    const inp=document.getElementById(id);if(!inp||inp.dataset.icMounted)return;inp.dataset.icMounted='1';
    const row=document.createElement('div');row.className='icRow';
    row.innerHTML='<span class="icCurIco" hidden></span><button type="button" class="icOpenBtn">아이콘 선택</button><button type="button" class="icCurBtn" hidden>이모티콘 입력</button>';
    inp.after(row);
    row.querySelector('.icOpenBtn').addEventListener('click',e=>{e.preventDefault();openPopup(id);});
    row.querySelector('.icCurBtn').addEventListener('click',e=>{e.preventDefault();inp.value='';sync(id);inp.focus();});
    inp.addEventListener('input',()=>sync(id));
    inp._icRow=row;
  }
  function sync(id){
    const inp=document.getElementById(id);if(!inp||!inp._icRow)return;
    {const raw=inp.value.trim().replace(/\uFE0F/g,''),ic=EMO2IC[inp.value.trim()]||EMO2IC[raw];if(ic&&APP_ICON_MAP[ic]&&document.activeElement!==inp)inp.value=`⟪${ic}⟫`;}
    const m=/^⟪([a-z0-9_]+)⟫$/.exec(inp.value.trim());const name=m&&APP_ICON_MAP[m[1]]?m[1]:'';
    inp.classList.toggle('icTok',!!name);
    const ci=inp._icRow.querySelector('.icCurIco');ci.hidden=!name;ci.innerHTML=name?`<span class="appIco">${appIconSvg(name)}</span>`:'';
    inp._icRow.querySelector('.icCurBtn').hidden=!name;
  }
  function syncAll(){FIELDS.forEach(sync);}
  FIELDS.forEach(mount);
  let q=0;
  function run(){q=0;try{wrapNames();convert(document.body);syncAll();}catch(e){}}
  const mo=new MutationObserver(()=>{try{wrapNames();convert(document.body);syncAll();}catch(e){}mo.takeRecords();});
  mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  run();
})();

/* ===== 데일리케어 색 규칙 ===== */
const DC_CYCLE=['red','orange','yellow','green','aqua','blue','purple','pink','slate'];
(function(){
  function dcColorOf(id,defs){
    const i=defs.findIndex(x=>x.id===id);if(i<0)return DC_CYCLE[0];
    const c=defs[i].color;if(DC_CYCLE.includes(c))return c;
    let start=DC_CYCLE.indexOf(getThemeColor());if(start<0)start=0;
    return DC_CYCLE[(start+i)%DC_CYCLE.length];
  }
  function block(mode,sel,get){
    const rules=[];
    DC_CYCLE.forEach(c=>{const b=THEME_PALETTES[c][mode].base;rules.push(`${sel(c)}{${get(b)}}`);});
    return rules.join('');
  }
  let st=null;
  function applyDcColors(){
    try{
      const defs=loadDailyCareDefinitions();
      if(!st){st=document.createElement('style');st.id='dcColorStyle';document.head.appendChild(st);
        const sel=c=>`.dcc-${c}`,get=b=>`--dc-bg:${b.gl};--dc-fg:${b.gs};--dc-bd:${b.gd}`;
        st.dataset.base=block('light',sel,get)+`@media (prefers-color-scheme:dark){${block('dark',sel,get)}}`;
      }
      const tone=(id,k)=>{const c=dcColorOf(id,defs);const L=THEME_PALETTES[c].light.base,D=THEME_PALETTES[c].dark.base;
        const f=b=>`--${k}-g:${b.g};--${k}-gs:${b.gs};--${k}-gd:${b.gd};--${k}-gl:${b.gl}`;return [f(L),f(D)];};
      const w=tone('water','t2'),sl=tone('sleep','t3');
      if(!st.dataset.rcc){const g=b=>`--gc-g:${b.g};--gc-gs:${b.gs};--gc-gd:${b.gd};--gc-gl:${b.gl}`;
        st.dataset.rcc=block('light',c=>`.rcc-${c}`,g)+`@media (prefers-color-scheme:dark){${block('dark',c=>`.rcc-${c}`,g)}}`;}
      const css=st.dataset.base+st.dataset.rcc+`:root:root:root{${w[0]};${sl[0]}}@media (prefers-color-scheme:dark){:root:root:root{${w[1]};${sl[1]}}}`;
      if(st.textContent!==css)st.textContent=css;
      document.querySelectorAll('.dailyCareItemCard[data-daily-care-id]').forEach(card=>{
        const want='dcc-'+dcColorOf(card.dataset.dailyCareId,defs);
        if(!card.classList.contains(want)){[...card.classList].filter(x=>x.startsWith('dcc-')).forEach(x=>card.classList.remove(x));card.classList.add(want);}
      });
    }catch(e){}
  }
  window.applyDcColors=applyDcColors;
  window.dcColorOf=function(id){return dcColorOf(id,loadDailyCareDefinitions());};
  let q=0;
  (()=>{let q=0;new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;applyDcColors();});}).observe(document.body,{childList:true,subtree:true});})();
  applyDcColors();
  const o=applyThemeColor;applyThemeColor=function(){const r=o.apply(this,arguments);applyDcColors();return r;};
})();
(function(){const o=renderRecordDashboard;renderRecordDashboard=function(){const r=o.apply(this,arguments);try{tagRecordTones();}catch(e){}return r;};})();
(function(){const o=applyThemeColor;applyThemeColor=function(){const r=o.apply(this,arguments);try{tagRecordTones();}catch(e){}return r;};})();

/* ===== 숨참기: 메뉴 + 직접 기록 추가 (다른 앱 훈련 · 타이머 없이 숨참기 기록) ===== */
let stManual={kind:'hold'};
function openStaticMenu(){
  const k=lifeLogKey(),ss=stSessions(k);
  const acts=[{label:'훈련 시작',kind:'primary',run:()=>openStatic()},
    {label:'기록 직접 추가',run:()=>openStManual('hold')}];
  if(ss.length)acts.push({label:`기록 보기 · ${ss.length}`,run:()=>openStLog()});
  showRoutineActionSheet('숨참기',acts);
}
function openStManual(kind){
  stManual={kind:kind||'hold'};stRenderManual();
  document.getElementById('stManualModal').classList.remove('hide');
}
function closeStManual(){document.getElementById('stManualModal')?.classList.add('hide');}
function stSetManualKind(k){
  const m=document.getElementById('stManualMin'),sc=document.getElementById('stManualSec');
  stManual.min=m?m.value:'';stManual.sec=sc?sc.value:'';
  stManual.kind=k;stRenderManual();
}
function stRenderManual(){
  const kinds=[['co2','CO2'],['o2','O2'],['custom','내 테이블'],['hold','숨참기']];
  document.getElementById('stManualKinds').innerHTML=kinds.map(x=>`<button type="button" class="${stManual.kind===x[0]?'on':''}" onclick="stSetManualKind('${x[0]}')">${x[1]}</button>`).join('');
  const b=document.getElementById('stManualBody');
  if(stManual.kind==='hold'){
    b.innerHTML=`<div class="lifeField"><label>숨참기 시간 (준비호흡 후 실제로 참은 시간)</label><div style="display:flex;gap:8px;align-items:center"><input id="stManualMin" type="number" inputmode="numeric" min="0" max="30" placeholder="0" value="${escapeLife(String(stManual.min||''))}"><span>분</span><input id="stManualSec" type="number" inputmode="numeric" min="0" max="59" placeholder="0" value="${escapeLife(String(stManual.sec||''))}"><span>초</span></div></div>`;
  }else{
    b.innerHTML=`<div class="lifeHint" style="color:var(--rc-mu);font-size:var(--fs-2);margin:12px 0 2px">${stManual.kind==='custom'?'내가 만든 훈련을':'다른 앱에서 한 훈련을'} 했다는 기록으로 남겨요. 숨참기 시간은 따로 추가할 수 있어요.</div>`;
  }
}
function saveStManual(){
  const k=lifeLogKey(),all=stAllLogs();
  let session;
  if(stManual.kind==='hold'){
    const m=Math.floor(Number(document.getElementById('stManualMin')?.value)||0),sc=Math.floor(Number(document.getElementById('stManualSec')?.value)||0);
    const sec=m*60+sc;
    if(sec<1||m<0||sc<0||sc>59){appAlert('분과 초를 확인해 주세요. (초는 0~59)');return;}
    session={type:'hold',holdSec:sec,prep:0,manual:true};
    const b=stBest();if(!b||sec>b.sec){try{localStorage.setItem(ST_BEST_KEY,JSON.stringify({sec,date:k}));}catch(e){}}
  }else{
    session={type:stManual.kind,rows:[],done:1,total:1,maxHold:0,totalSec:0,manual:true};
  }
  session.id='st_'+Date.now();session.at=new Date().toISOString();
  (all[k]=Array.isArray(all[k])?all[k]:[]).push(session);
  try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){}
  closeStManual();
  try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);renderRecordDashboard();}catch(e){}
  appToast('기록했어요');
}

/* ===== 시간대(BLOCK) 이름 변경 · 새벽/밤 추가 ===== */
function lifeBlockBase(){return [
  ['dawn','DAWN','기상 전 이른 새벽 루틴',true],
  ['breakfast','BREAKFAST','기상 후 아침 루틴'],
  ['morning','MORNING','점심 전 오전 루틴'],
  ['lunch','LUNCH','점심과 식후 루틴'],
  ['afternoon','AFTERNOON','점심 후 오후 루틴'],
  ['evening','EVENING','하루 마무리 루틴'],
  ['night','NIGHT','잠들기 전 밤 루틴',true]];}
function lifeBlockPrefs(){let p=null;try{p=JSON.parse(localStorage.getItem('lifeBlockPrefs_v1')||'null');}catch(e){}
  return {names:(p&&p.names&&typeof p.names==='object')?p.names:{},on:(p&&p.on&&typeof p.on==='object')?p.on:{}};}
function lifeBlockName(id){const b=lifeBlockBase().find(x=>x[0]===id);if(!b)return '';const n=String(lifeBlockPrefs().names[id]||'').trim();return n||b[1];}
function lifeBlockDefs(){
  const pr=lifeBlockPrefs();let used=new Set();try{loadLifeRoutines().forEach(r=>used.add(r.block));}catch(e){}
  return lifeBlockBase().filter(b=>!b[3]||pr.on[b[0]]||used.has(b[0])).map(b=>({id:b[0],name:lifeBlockName(b[0]),sub:b[2]}));
}
function syncRRBlocks(){try{RR_BLOCKS.length=0;lifeBlockDefs().forEach(b=>RR_BLOCKS.push(b.name));}catch(e){}}
function lifeFillBlockSelect(cur){
  const sel=document.getElementById('rBlock');if(!sel)return;
  const keep=cur||sel.value;
  sel.innerHTML=lifeBlockDefs().map(b=>`<option value="${b.id}">${escapeLife(b.name)} · ${escapeLife(b.sub)}</option>`).join('')+'<option value="free">FREE TIME · 취미·여유 시간에 고르는 활동</option>';
  if(keep)sel.value=keep;if(sel._refresh)sel._refresh();
}
function openLifeBlockSettings(){
  const pr=lifeBlockPrefs();
  document.getElementById('lifeBlockList').innerHTML=lifeBlockBase().map(b=>`<div class="lifeField lbRow"><label>${escapeLife(b[1])}<span class="lbSub"> · ${escapeLife(b[2])}</span></label><div class="lbCtl"><input data-lb="${b[0]}" maxlength="16" placeholder="${escapeLife(b[1])}" value="${escapeLife(pr.names[b[0]]||'')}">${b[3]?`<label class="lbOn"><input type="checkbox" data-lbon="${b[0]}" ${pr.on[b[0]]?'checked':''}><span>사용</span></label>`:''}</div></div>`).join('');
  document.getElementById('lifeBlockModal').classList.remove('hide');
}
function closeLifeBlockSettings(){document.getElementById('lifeBlockModal')?.classList.add('hide');}
function lifeBlockRefreshAll(){syncRRBlocks();try{renderLifeGuide();}catch(e){}try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);}catch(e){}try{renderRecordDashboard();}catch(e){}try{renderInactiveRoutineManager();}catch(e){}}
function saveLifeBlockSettings(){
  const names={},on={};
  document.querySelectorAll('#lifeBlockList input[data-lb]').forEach(i=>{const v=i.value.trim();if(v)names[i.dataset.lb]=v;});
  const vals=lifeBlockBase().map(b=>String(names[b[0]]||b[1]).toLowerCase());
  if(new Set(vals).size!==vals.length){appAlert('시간대 이름이 서로 겹쳐요. 다르게 적어 주세요.');return;}
  document.querySelectorAll('#lifeBlockList input[data-lbon]').forEach(i=>{on[i.dataset.lbon]=i.checked;});
  try{localStorage.setItem('lifeBlockPrefs_v1',JSON.stringify({names,on}));}catch(e){}
  closeLifeBlockSettings();lifeBlockRefreshAll();appToast('저장했어요');
}
function resetLifeBlockNames(){const p=lifeBlockPrefs();try{localStorage.setItem('lifeBlockPrefs_v1',JSON.stringify({names:{},on:p.on}));}catch(e){}openLifeBlockSettings();lifeBlockRefreshAll();}

/* ===== 이름 + 보조문구(작은 글씨) 드롭박스 ===== */
function enhanceSubSelect(sel){
  if(!sel||sel._sub)return;sel._sub=1;
  const wrap=document.createElement('div');wrap.className='subSel';
  sel.parentNode.insertBefore(wrap,sel);wrap.appendChild(sel);sel.classList.add('subSelNative');
  const btn=document.createElement('button');btn.type='button';btn.className='subSelBtn';wrap.appendChild(btn);
  const split=t=>{const i=t.indexOf(' · ');return i<0?[t,'']:[t.slice(0,i),t.slice(i+3)];};
  const inner=(n,d)=>`<span class="ssN">${escapeLife(n)}</span>${d?`<span class="ssD">${escapeLife(d)}</span>`:''}`;
  const refresh=()=>{const o=sel.options[sel.selectedIndex];const [n,d]=o?split(o.textContent):['',''];btn.innerHTML=inner(n,d)+'<span class="ssC" aria-hidden="true">▾</span>';};
  sel._refresh=refresh;
  const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
  Object.defineProperty(sel,'value',{get(){return desc.get.call(sel);},set(v){desc.set.call(sel,v);refresh();},configurable:true});
  sel.addEventListener('change',refresh);
  btn.onclick=()=>{
    document.querySelectorAll('.subSelPop,.subSelShade').forEach(e=>e.remove());
    const shade=document.createElement('div');shade.className='subSelShade';
    const pop=document.createElement('div');pop.className='subSelPop';pop.setAttribute('role','listbox');
    pop.innerHTML=[...sel.options].map((o,i)=>{const [n,d]=split(o.textContent);return `<button type="button" role="option" class="${i===sel.selectedIndex?'on':''}" data-i="${i}">${inner(n,d)}</button>`;}).join('');
    const close=()=>{pop.remove();shade.remove();};
    shade.onclick=close;
    pop.onclick=e=>{const b=e.target.closest('button[data-i]');if(!b)return;sel.selectedIndex=Number(b.dataset.i);refresh();sel.dispatchEvent(new Event('change',{bubbles:true}));close();};
    document.body.appendChild(shade);document.body.appendChild(pop);
    const r=btn.getBoundingClientRect(),vh=(window.visualViewport?.height)||innerHeight;
    pop.style.width=r.width+'px';pop.style.left=r.left+'px';
    const ph=Math.min(pop.scrollHeight,vh*.5);
    const below=vh-r.bottom-8;
    if(below>=ph||below>r.top){pop.style.top=(r.bottom+4)+'px';pop.style.maxHeight=Math.max(120,below-4)+'px';}
    else{pop.style.bottom=(vh-r.top+4)+'px';pop.style.maxHeight=Math.max(120,r.top-12)+'px';}
    pop.querySelector('.on')?.scrollIntoView({block:'nearest'});
  };
  refresh();
}
function enhanceSubSelects(){['rType','rBlock','oneOffEditType','dailyCareEditType','dailyCareEditColor'].forEach(id=>enhanceSubSelect(document.getElementById(id)));}
syncRRBlocks();lifeFillBlockSelect();enhanceSubSelects();

/* ===== 단발성 기록: 체크 / 상태 / 메모(식사 제외) ===== */
function oneOffDestLabel(d){return d.type==='numeric'?'건강 기록':d.type==='static'?'숨참기 기록':d.type==='check'||d.type==='mood'?'QUICK LOG':(d.asMeal===false?'QUICK LOG':'식사 기록');}
function loadOneOffLogs(){try{const v=JSON.parse(localStorage.getItem('oneOffLogs_v1')||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(e){return {};}}
function saveOneOffLogs(v){try{localStorage.setItem('oneOffLogs_v1',JSON.stringify(v));return true;}catch(e){appAlert('저장 공간이 부족해요. 백업 후 오래된 사진을 정리해 주세요.');return false;}}
function oneOffLogsOn(k,defId){return (loadOneOffLogs()[k]||[]).map((x,i)=>({x,i})).filter(o=>!defId||o.x.defId===defId);}
const MOOD_LABELS=['','매우 나쁨','나쁨','보통','좋음','매우 좋음'];
let olCtx=null;
function oneOffLogText(x,d){
  if(x.kind==='mood')return `${MOOD_LABELS[x.value]||''}${x.memo?' · '+x.memo:''}`;
  if(x.kind==='check')return `했어요${x.memo?' · '+x.memo:''}`;
  return x.memo||'';
}
function openOneOffLog(defId,idx,dateKey){
  const d=loadOneOffDefinitions().find(x=>x.id===defId);if(!d)return;
  const k=dateKey||lifeLogKey(),kind=d.type==='mood'?'mood':d.type==='check'?'check':'memo';
  const cur=(idx!=null)?(loadOneOffLogs()[k]||[])[idx]:null;
  olCtx={defId,idx:idx==null?null:idx,k,kind,value:cur?cur.value:0};
  document.getElementById('olTitle').textContent=`${[d.icon,d.name].filter(Boolean).join(' ')}${cur?' 수정':''}`;
  document.getElementById('olMoodBox').hidden=kind!=='mood';
  const memo=document.getElementById('olMemo');memo.value=cur?cur.memo||'':'';
  document.getElementById('olMemoLab').textContent=kind==='memo'?'내용':'메모 (선택)';
  memo.placeholder=kind==='memo'?'적어 주세요':'';
  document.getElementById('olDel').classList.toggle('hide',!cur);
  memo.classList.toggle('olMemoSm',kind!=='memo');
  if(kind==='mood')olRenderMood();
  document.getElementById('oneOffLogModal').classList.remove('hide');
}
function olRenderMood(){
  document.getElementById('olMood').innerHTML=[1,2,3,4,5].map(n=>`<button type="button" class="${olCtx.value===n?'on':''}" onclick="olPickMood(${n})" aria-label="${MOOD_LABELS[n]}"><i>${appIconSvg('mood'+n)}</i><em>${MOOD_LABELS[n]}</em></button>`).join('');
}
function olPickMood(n){olCtx.value=n;olRenderMood();}
function closeOneOffLog(){document.getElementById('oneOffLogModal')?.classList.add('hide');olCtx=null;}
function saveOneOffLog(){
  if(!olCtx)return;const c=olCtx,memo=document.getElementById('olMemo').value.trim();
  if(c.kind==='mood'&&!(c.value>=1))return appAlert('상태 단계를 골라 주세요.');
  if(c.kind==='memo'&&!memo)return appAlert('내용을 적어 주세요.');
  const all=loadOneOffLogs(),arr=all[c.k]=Array.isArray(all[c.k])?all[c.k]:[];
  const rec={id:c.idx!=null&&arr[c.idx]?arr[c.idx].id:'ol_'+Date.now(),defId:c.defId,kind:c.kind,value:c.kind==='mood'?c.value:(c.kind==='check'?1:null),memo,at:(c.idx!=null&&arr[c.idx]?arr[c.idx].at:new Date().toISOString())};
  if(c.idx!=null&&arr[c.idx])arr[c.idx]=rec;else arr.push(rec);
  if(!saveOneOffLogs(all))return;
  closeOneOffLog();oneOffLogsRefresh();
}
async function deleteOneOffLog(){
  if(!olCtx||olCtx.idx==null)return;const c=olCtx;
  const all=loadOneOffLogs();(all[c.k]||[]).splice(c.idx,1);if(!all[c.k].length)delete all[c.k];
  saveOneOffLogs(all);closeOneOffLog();oneOffLogsRefresh();
}
function oneOffLogsRefresh(){try{renderOneOffTodayLogs();}catch(e){}try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);}catch(e){}try{renderRecordDashboard();}catch(e){}}
function renderOneOffTodayLogs(){
  const root=document.getElementById('oneOffTodayLogs');if(!root)return;
  const k=lifeLogKey(),defs=loadOneOffDefinitions();
  root.innerHTML=oneOffLogsOn(k).map(o=>{const d=defs.find(x=>x.id===o.x.defId);if(!d)return '';
    return `<button type="button" class="olChip" onclick="openOneOffLog('${d.id}',${o.i})">${escapeLife([d.icon,d.name].filter(Boolean).join(' '))}<span>${escapeLife(oneOffLogText(o.x,d))}</span></button>`;}).join('');
}
function oneOffLogQuick(d){
  const k=lifeLogKey(),ex=oneOffLogsOn(k,d.id);
  if(d.type==='check'){
    if(!ex.length){const all=loadOneOffLogs();(all[k]=all[k]||[]).push({id:'ol_'+Date.now(),defId:d.id,kind:'check',value:1,memo:'',at:new Date().toISOString()});if(saveOneOffLogs(all)){oneOffLogsRefresh();appToast('기록했어요');}return;}
    openOneOffLog(d.id,ex[0].i);return;
  }
  if(!ex.length){openOneOffLog(d.id,null);return;}
  showRoutineActionSheet(d.name,[...ex.map(o=>({label:`수정 · ${shortText(oneOffLogText(o.x,d))}`,run:()=>openOneOffLog(d.id,o.i)})),{label:'새 기록 추가',kind:'primary',run:()=>openOneOffLog(d.id,null)}]);
}
(function(){
  const q=openOneOffQuick;
  openOneOffQuick=function(id){
    const d=loadOneOffDefinitions().find(x=>x.id===id);
    if(d&&(d.type==='check'||d.type==='mood'||(d.type==='meal'&&d.asMeal===false))){oneOffLogQuick(d);return;}
    return q.apply(this,arguments);
  };
  const u=updateOneOffEditorFields;
  updateOneOffEditorFields=function(){
    u.apply(this,arguments);
    const t=document.getElementById('oneOffEditType')?.value,h=document.getElementById('oneOffTypeHint'),mb=document.getElementById('oneOffMealBox');
    if(mb)mb.hidden=t!=='meal';
    const hints={check:'했는지만 남겨요. 누르면 바로 기록돼요.',mood:'오늘 상태를 1~5단계로 고르고, 원하면 메모를 남겨요.',meal:'생길 때 내용을 한 줄로 적어요.',numeric:'잰 날에만 값을 입력해요.'};
    if(h&&hints[t])h.textContent=hints[t];
  };
  const rq=renderOneOffQuick;renderOneOffQuick=function(){rq.apply(this,arguments);renderOneOffTodayLogs();};
  const rn=renderTodayNote;renderTodayNote=function(){rn.apply(this,arguments);renderTodayPhotos();renderOneOffTodayLogs();};
})();

/* ===== NOTE 아래 스티커 사진 (최대 3장) ===== */
let _dpRaw=null,_dpVal=null;
function loadDailyPhotos(){try{const raw=localStorage.getItem('dailyPhotos_v1')||'{}';if(_dpVal&&raw===_dpRaw)return _dpVal;const v=JSON.parse(raw);const o=v&&typeof v==='object'&&!Array.isArray(v)?v:{};_dpRaw=raw;_dpVal=o;return o;}catch(e){return {};}}
function saveDailyPhotos(v){try{_dpVal=null;localStorage.setItem('dailyPhotos_v1',JSON.stringify(v));return true;}catch(e){appAlert('저장 공간이 부족해요. 백업 후 오래된 사진을 정리해 주세요.');return false;}}
let photoTargetKey=null;
function photoAdd(k){photoTargetKey=k;const p=document.getElementById('photoPick');p.value='';p.click();}
document.getElementById('photoPick')?.addEventListener('change',async e=>{
  const f=e.target.files&&e.target.files[0];if(!f||!photoTargetKey)return;
  try{const u=await photoFromFile(f),all=loadDailyPhotos(),arr=all[photoTargetKey]=Array.isArray(all[photoTargetKey])?all[photoTargetKey]:[];
    if(arr.length>=3)return;arr.push(u);if(!saveDailyPhotos(all))return;
    renderTodayPhotos();try{renderCalendarDetail(calendarSelectedKey);renderLifeCalendar();}catch(_){}
  }catch(err){appAlert('사진을 불러오지 못했어요. JPG나 PNG 사진인지 확인해 주세요.');}
});

/* ===== 데일리케어 설정: 삭제한 기본 항목 복원 ===== */
(function(){
  const r=renderDailyCareSettings;
  renderDailyCareSettings=function(){
    r.apply(this,arguments);
    const root=document.getElementById('dailyCareSettingsList');if(!root)return;
    const del=[...loadDailyCareDeletedIds()].filter(id=>DEFAULT_DAILY_CARE_DEFS.some(d=>d.id===id));
    if(del.length)root.insertAdjacentHTML('beforeend',del.map(id=>{const d=DEFAULT_DAILY_CARE_DEFS.find(x=>x.id===id);return `<button type="button" class="lifeMiniBtn dcRestore" onclick="restoreDailyCareBuiltin('${id}')">+ 삭제한 ${escapeLife(d.name)} 다시 추가</button>`;}).join(''));
  };
})();
function restoreDailyCareBuiltin(id){const s=loadDailyCareDeletedIds();s.delete(id);saveDailyCareDeletedIds(s);renderDailyCareSettings();try{update();}catch(e){}}
renderOneOffQuick();renderTodayNote();

/* ===== DAILY CARE 박스: 항목이 없으면 통째로 숨김 ===== */
function syncDailyCareBoxVisibility(){
  const blk=document.querySelector('.dailyCareBlock');if(!blk)return;
  const any=[...blk.querySelectorAll('[data-daily-care-id]')].some(c=>!c.classList.contains('hide'));
  blk.classList.toggle('hide',!any);
}
(function(){
  const u=update;update=function(){const r=u.apply(this,arguments);syncDailyCareBoxVisibility();return r;};
  const c=renderCustomDailyCare;renderCustomDailyCare=function(){const r=c.apply(this,arguments);syncDailyCareBoxVisibility();return r;};
  syncDailyCareBoxVisibility();
})();

/* ===== 간식(기본 단발성 항목)도 삭제 가능 ===== */
function snackDeleted(){try{return localStorage.getItem('snackButtonDeleted_v1')==='1';}catch(e){return false;}}
(function(){const h=snackHidden;snackHidden=function(){return snackDeleted()||h.apply(this,arguments);};})();
async function deleteSnackButton(){
  if(!await appConfirm('간식 기록 버튼을 삭제할까요? 이미 남긴 간식 기록은 그대로 보관돼요.'))return;
  try{localStorage.setItem('snackButtonDeleted_v1','1');}catch(e){}
  renderOneOffSettings();renderOneOffQuick();
}
function restoreSnackButton(){try{localStorage.removeItem('snackButtonDeleted_v1');}catch(e){}renderOneOffSettings();renderOneOffQuick();}
(function(){
  const r=renderOneOffSettings;
  renderOneOffSettings=function(){
    r.apply(this,arguments);
    const root=document.getElementById('oneOffSettingsList');if(!root)return;
    const row=root.querySelector('.oneOffSettingRow');
    if(snackDeleted()){row?.remove();root.insertAdjacentHTML('beforeend','<button type="button" class="lifeMiniBtn dcRestore" onclick="restoreSnackButton()">+ 삭제한 간식 항목 다시 추가</button>');}
    else if(row){row.querySelector('.oneOffVisBtn')?.insertAdjacentHTML('afterend','<button class="uiDangerText" onclick="event.stopPropagation();deleteSnackButton()">삭제</button>');}
  };
})();

/* ===== QUICK LOG: 모든 단발성 기록을 짧게 요약 ===== */
function qlName(d){return [d.icon,d.name].filter(Boolean).join(' ');}

function stOpenDay(k){const ss=stSessions(k);if(ss.length===1)return openStaticSession(k,0);showRoutineActionSheet('숨참기 · 훈련 기록',ss.map((x,i)=>({label:stSessionLine(x),run:()=>openStaticSession(k,i)})));}
function quickLogItems(k,cal){
  const defs=loadOneOffDefinitions(),items=[];
  oneOffLogsOn(k).forEach(o=>{const d=defs.find(x=>x.id===o.x.defId);if(!d)return;items.push({n:qlName(d),t:oneOffLogText(o.x,d),c:`openOneOffLog('${d.id}',${o.i},'${k}')`});});
  defs.filter(d=>d.type==='numeric').forEach(d=>{
    try{const dd=dailyCareDef(d.id);if(!dd)return;const pt=dailyCareStoredPoint(normalizeDailyCareDefinition(dd),k);
      if(pt.recorded&&Number.isFinite(pt.value))items.push({n:qlName(d),t:`${formatDailyCareNumber(pt.value)}${d.unit||''}`,c:cal?'':`openOneOffQuick('${d.id}')`});}catch(e){}
  });
  const ss=stSessions(k);
  if(!cal&&ss.length){const sd=defs.find(d=>d.type==='static');items.push({n:sd?qlName(sd):'⟪pulse⟫ 숨참기',t:stDayText(ss),c:`stOpenDay('${k}')`});}
  if(!cal){
    (loadSnackRecords()[k]||[]).forEach((r,i)=>{const nm=r.label||snackBtn().name;const d=defs.find(x=>x.name===nm);items.push({n:d?qlName(d):(nm===snackBtn().name?qlName(snackBtn()):nm),t:r.text||'',c:`openSnackRecord('${k}',${i})`});});
  }
  return items;
}
function qlChipsHTML(items){const len=x=>String((x.n||'')+(x.t||'')).replace(/⟪[^⟫]*⟫/g,'').replace(/\s/g,'').length;return items.map((x,i)=>({x,i})).sort((p,q)=>len(p.x)-len(q.x)||p.i-q.i).map(p=>p.x).map(x=>x.c?`<button type="button" class="olChip" onclick="${x.c}">${escapeLife(x.n)}<span>${escapeLife(x.t)}</span></button>`:`<span class="olChip">${escapeLife(x.n)}<span>${escapeLife(x.t)}</span></span>`).join('');}
renderOneOffTodayLogs=function(){
  const root=document.getElementById('oneOffTodayLogs');if(!root)return;
  root.innerHTML=qlChipsHTML(quickLogItems(lifeLogKey(),false));
};
(function(){
  const rq=renderOneOffQuick;
  renderOneOffQuick=function(){rq.apply(this,arguments);const root=document.getElementById('oneOffQuickRow'),box=document.getElementById('quickLogBlock');if(root&&box)box.classList.toggle('hide',!root.children.length);};
  // 캘린더: 건강(숫자)·FREE TIME(숨참기) 에서 빠지고 QUICK LOG 한 곳으로
  calendarDayMeasurementSummary=function(k){
    const ids=new Set(loadOneOffDefinitions().filter(d=>d.type==='numeric').map(d=>d.id));
    return calendarDayDailyCareItems(k).numeric.filter(x=>!ids.has(x.id)).map(x=>`${x.name} ${formatDailyCareNumber(x.value)}${x.unit||''}`);
  };
  const rc=renderCalendarDetail;
  renderCalendarDetail=function(k){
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
  };
})();
renderOneOffQuick();

/* ===== 사진: NOTE 옆 작은 버튼, 첨부한 경우에만 아래에 표시 ===== */
function photoRowHTML(k){
  const arr=loadDailyPhotos()[k]||[];const rot=['-3deg','2deg','-1.5deg'];
  return arr.map((u,i)=>`<button type="button" class="stk" style="--r:${rot[i%3]}" onclick="photoMenu('${k}',${i})" aria-label="사진 ${i+1}"><img src="${u}" alt=""></button>`).join('');
}
function renderTodayPhotos(){
  const r=document.getElementById('todayPhotos');if(r)r.innerHTML=photoRowHTML(lifeLogKey());
  const b=document.getElementById('todayPhotoBtn');if(b)b.hidden=((loadDailyPhotos()[lifeLogKey()]||[]).length>=3);
}
async function photoFromFile(file){
  let bmp=null;
  try{bmp=await createImageBitmap(file);}catch(e){}
  if(!bmp){
    const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error('read'));r.readAsDataURL(file);});
    bmp=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('decode'));im.src=url;});
  }
  const w=bmp.width,h=bmp.height,m=Math.min(w,h),S=480,c=document.createElement('canvas');c.width=c.height=S;
  c.getContext('2d').drawImage(bmp,(w-m)/2,(h-m)/2,m,m,0,0,S,S);
  try{bmp.close&&bmp.close();}catch(e){}
  return c.toDataURL('image/jpeg',.68);
}
(function(){
  const rc=renderCalendarDetail;
  renderCalendarDetail=function(k){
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
  };
})();

/* ===== 사진 크게 보기 ===== */
let pvCtx=null;
function photoMenu(k,i){pvCtx={k,i};pvRender();document.getElementById('photoViewer').classList.remove('hide');}
function pvRender(){
  const arr=(loadDailyPhotos()[pvCtx.k]||[]);if(!arr.length)return closePhotoViewer();
  if(pvCtx.i>=arr.length)pvCtx.i=arr.length-1;if(pvCtx.i<0)pvCtx.i=0;
  document.getElementById('pvImg').src=arr[pvCtx.i];
  document.getElementById('pvCount').textContent=arr.length>1?`${pvCtx.i+1} / ${arr.length}`:'';
  document.getElementById('pvPrev').hidden=document.getElementById('pvNext').hidden=arr.length<2;
}
function pvStep(d){if(!pvCtx)return;const n=(loadDailyPhotos()[pvCtx.k]||[]).length;pvCtx.i=(pvCtx.i+d+n)%n;pvRender();}
function closePhotoViewer(){document.getElementById('photoViewer')?.classList.add('hide');pvCtx=null;}
async function pvDelete(){
  if(!pvCtx)return;if(!await appConfirm('이 사진을 삭제할까요? 앱에 저장된 사진만 지워지고 갤러리 사진은 그대로예요.'))return;
  const {k,i}=pvCtx,all=loadDailyPhotos();(all[k]||[]).splice(i,1);if(!(all[k]||[]).length)delete all[k];saveDailyPhotos(all);
  renderTodayPhotos();try{renderCalendarDetail(calendarSelectedKey);}catch(_){}
  if(all[k])pvRender();else closePhotoViewer();
}
(function(){
  const v=document.createElement('div');v.id='photoViewer';v.className='photoViewer hide';
  v.innerHTML='<div class="pvBack" onclick="closePhotoViewer()"></div><button type="button" class="pvClose" onclick="closePhotoViewer()" aria-label="닫기">×</button><button type="button" id="pvPrev" class="pvNav pvL" onclick="pvStep(-1)" aria-label="이전">‹</button><img id="pvImg" alt=""><button type="button" id="pvNext" class="pvNav pvR" onclick="pvStep(1)" aria-label="다음">›</button><div class="pvBar"><span id="pvCount"></span><button type="button" class="pvDel" onclick="pvDelete()">삭제</button></div>';
  document.body.appendChild(v);
})();

/* ===== QUICK LOG 칩: 가득 찬 줄만 양쪽 정렬, 마지막 줄은 기본 크기 ===== */
function qlJustify(root){
  const chips=[...root.querySelectorAll('.olChip')];chips.forEach(c=>c.classList.remove('qlGrow'));
  if(!chips.length||!root.offsetParent)return;
  const rows=[];chips.forEach(c=>{const t=Math.round(c.offsetTop);let r=rows[rows.length-1];if(!r||r.t!==t){r={t,list:[]};rows.push(r);}r.list.push(c);});
  rows.forEach(r=>r.list.forEach(c=>c.classList.add('qlGrow')));
}
const qlRO=typeof ResizeObserver==='function'?new ResizeObserver(es=>es.forEach(e=>qlJustify(e.target))):null;
function qlWatch(el){qlJustify(el);if(qlRO)qlRO.observe(el);}
(function(){
  const r=renderOneOffTodayLogs;
  renderOneOffTodayLogs=function(){const x=r.apply(this,arguments);const el=document.getElementById('oneOffTodayLogs');if(el)qlWatch(el);return x;};
  const c=renderCalendarDetail;
  renderCalendarDetail=function(){const x=c.apply(this,arguments);document.querySelectorAll('#calendarDetail .qlWrap').forEach(qlWatch);return x;};
  window.addEventListener('resize',()=>document.querySelectorAll('.oneOffTodayLogs,.qlWrap').forEach(qlJustify));
})();

/* 성능: 같은 화면 그리는 동안 루틴 목록을 반복해서 다시 읽지 않기 */
(function(){
  const orig=loadLifeRoutines;
  loadLifeRoutines=function(){
    let raw=null;try{raw=localStorage.getItem(LIFE_ROUTINES_KEY);}catch(e){}
    if(_lrVal&&raw!==null&&raw===_lrRaw)return _lrVal;
    const v=orig.apply(this,arguments);
    try{_lrRaw=localStorage.getItem(LIFE_ROUTINES_KEY);}catch(e){_lrRaw=null;}
    _lrVal=v;Promise.resolve().then(()=>{_lrVal=null;});return v;
  };
})();

/* ===== PROJECTS: 할 일 · 마감일 · 상태 ===== */
const PROJECTS_KEY='projects_v1';
const PJ_STATUS=[['active','진행 중'],['hold','잠시 멈춤'],['done','완료']];
function pjLoad(){try{const v=JSON.parse(localStorage.getItem(PROJECTS_KEY)||'[]');return Array.isArray(v)?v:[];}catch(e){return [];}}
function pjStore(list){try{localStorage.setItem(PROJECTS_KEY,JSON.stringify(list));return true;}catch(e){appAlert('저장 공간이 부족해요. 백업 후 오래된 사진을 정리해 주세요.');return false;}}
function pjId(){return 'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function pjDays(due){
  if(!due||!/^\d{4}-\d{2}-\d{2}$/.test(due))return null;
  const t=parseDateKeyLocal(getLocalDateKey(new Date())),d=parseDateKeyLocal(due);
  return Math.round((d-t)/86400000);
}
function pjDueLabel(due){const n=pjDays(due);if(n===null)return '';return n===0?'오늘 마감':n>0?`D-${n}`:'기한 지남';}
function pjNext(p){return (p.tasks||[]).find(t=>!t.done);}
function pjSorted(list){return list.slice().sort((a,b)=>{const da=pjDays(a.due),db=pjDays(b.due);if(da===null&&db!==null)return 1;if(db===null&&da!==null)return -1;if(da!==db&&da!==null)return da-db;return (a.createdAt||0)-(b.createdAt||0);});}
function pjNextGroup(p){
  const und=(p.tasks||[]).filter(t=>!t.done);if(!und.length)return [];
  const f=und[0];return f.due?und.filter(t=>t.due===f.due):[f];
}
function pjRowHTML(p){
  const ts=p.tasks||[],done=ts.filter(t=>t.done).length,pct=ts.length?Math.round(done/ts.length*100):0;
  const dl=pjDueLabel(p.due),grp=pjNextGroup(p),show=grp.slice(0,3),more=grp.length-show.length;
  const dd=grp[0]&&grp[0].due?grp[0].due.slice(5).replace('-','.'):'';
  const rows=show.map((t,i)=>`<div class="pjNext"><button type="button" class="pjChk" aria-label="완료" onclick="event.stopPropagation();pjToggle('${p.id}','${t.id}')"></button><span class="pjNextText">${escapeLife(t.text)}</span>${i===0&&dd?`<span class="pjCount">${dd}</span>`:''}</div>`).join('')
    +(more>0?`<div class="pjMore">외 ${more}개</div>`:'');
  return `<div class="pjRow" role="button" tabindex="0" onclick="openProject('${p.id}')">
    <div class="pjTop"><span class="pjName">${escapeLife(p.name)}</span>${dl?`<span class="pjDue">${dl}</span>`:''}</div>
    ${ts.length?`<div class="pjBarRow"><div class="pjBar"><i style="width:${pct}%"></i></div><span class="pjCount">${done}/${ts.length}</span></div>`:''}
    ${rows||`<div class="pjNext"><span class="pjNextText mu">${ts.length?'할 일을 모두 마쳤어요':'할 일을 추가해 보세요'}</span></div>`}
  </div>`;
}
function renderProjects(){
  const box=document.getElementById('projectBlock');if(!box)return;
  const all=pjLoad();box.classList.toggle('hide',!secVisOn('project'));if(!all.length){document.getElementById('projectList').innerHTML='<div class="pjEmpty">아직 프로젝트가 없어요</div>';document.getElementById('pjAllBtn').style.visibility='hidden';return;}document.getElementById('pjAllBtn').style.visibility='';
  const act=pjSorted(all.filter(p=>p.status==='active'));
  document.getElementById('projectList').innerHTML=act.length?act.map(pjRowHTML).join(''):'<div class="pjEmpty">진행 중인 프로젝트가 없어요.</div>';
  const other=all.length-act.length;
  document.getElementById('pjAllBtn').textContent=other?`전체 보기 · 그 외 ${other}개 ›`:'전체 보기 ›';
}
function pjToggle(pid,tid){
  const list=pjLoad(),p=list.find(x=>x.id===pid);if(!p)return;
  const t=(p.tasks||[]).find(x=>x.id===tid);if(!t)return;t.done=!t.done;if(p.tasks.length&&p.tasks.every(x=>x.done)&&p.status!=='done'){p.status='done';p.doneAt=Date.now();appToast('할 일을 모두 마쳐서 완료로 옮겼어요');}pjStore(list);renderProjects();
}
let pjDraft=null;
function openProject(id){
  const p=id?pjLoad().find(x=>x.id===id):null;
  pjDraft=p?JSON.parse(JSON.stringify(p)):{id:pjId(),name:'',status:'active',due:'',tasks:[],note:'',createdAt:Date.now(),isNew:true};
  document.getElementById('pjTitle').textContent=p?'프로젝트 수정':'새 프로젝트';
  document.getElementById('pjName').value=pjDraft.name;document.getElementById('pjDue').value=pjDraft.due||'';document.getElementById('pjStart').value=pjDraft.start||'';pjDateSync();document.getElementById('pjNote').value=pjDraft.note||'';
  document.getElementById('pjNewTask').value='';document.getElementById('pjDel').classList.toggle('hide',!p);document.getElementById('pjDupBtn').classList.toggle('hide',!p);document.getElementById('pjBulkBox').classList.add('hide');
  pjRenderSeg();pjRenderTasks();
  document.getElementById('projectManageModal')?.classList.add('hide');
  document.getElementById('projectModal').classList.remove('hide');
}
function closeProject(){document.getElementById('projectModal')?.classList.add('hide');pjDraft=null;}
function pjRenderSeg(){document.getElementById('pjSeg').innerHTML=PJ_STATUS.map(([k,l])=>`<button type="button" class="${pjDraft.status===k?'on':''}" onclick="pjDraft.status='${k}';delete pjDraft._auto;pjRenderSeg()">${l}</button>`).join('');}
function pjVisibleTasks(){const ts=pjDraft.tasks||[];return ts.map((t,i)=>[t,i]).filter(([t])=>ts.length<=6||pjDraft._showDone||!t.done);}
function pjDoneToggleHTML(){const ts=pjDraft.tasks||[],n=ts.filter(t=>t.done).length;if(ts.length<=6||!n)return '';return `<button type="button" class="pjDoneTgl" onclick="pjDraft._showDone=!pjDraft._showDone;pjRenderTasks()">완료한 ${n}개 ${pjDraft._showDone?'접기':'보기'}</button>`;}
function pjRenderTasks(){
  document.getElementById('pjTasks').innerHTML=pjVisibleTasks().map(([t,i])=>`<div class="pjTaskRow" data-i="${i}"><button type="button" class="pjDrag" aria-label="순서 바꾸기" onpointerdown="pjDragStart(event)">☰</button><button type="button" class="pjChk${t.done?' on':''}" aria-label="완료" onclick="pjDraft.tasks[${i}].done=!pjDraft.tasks[${i}].done;pjAutoState();pjRenderTasks();pjRenderSeg()"></button><input class="pjTaskInput${t.done?' done':''}" value="${escapeLife(t.text).replace(/"/g,'&quot;')}" maxlength="80" oninput="pjDraft.tasks[${i}].text=this.value"><label class="pjTD${t.due?' set':''}" aria-label="날짜">${t.due?`<span>${t.due.slice(5).replace('-','.')}</span>`:'<span class="pjTDic">⟪calendar⟫</span>'}<input type="date" value="${t.due||''}" onchange="pjDraft.tasks[${i}].due=this.value;pjSortByDue();pjRenderTasks()">${t.due?`<button type="button" class="pjTDx" aria-label="날짜 지우기" onclick="event.preventDefault();event.stopPropagation();pjDraft.tasks[${i}].due='';pjRenderTasks()">×</button>`:''}</label><button type="button" class="pjX" aria-label="삭제" onclick="pjDraft.tasks.splice(${i},1);pjAutoState();pjRenderTasks();pjRenderSeg()">×</button></div>`).join('')+pjDoneToggleHTML();
}
function pjAddTask(){
  const inp=document.getElementById('pjNewTask'),v=inp.value.trim();if(!pjDraft)return;if(!v){pjDraft.tasks.push({id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),text:'',done:false});pjRenderTasks();const ins=document.querySelectorAll('#pjTasks .pjTaskInput');const l=ins[ins.length-1];if(l){l.focus();l.scrollIntoView({block:'center'});}return;}
  pjDraft.tasks.push({id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),text:v,done:false});inp.value='';pjAutoState();pjRenderTasks();pjRenderSeg();inp.focus();
}
function pjSave(){
  if(!pjDraft)return;
  const name=document.getElementById('pjName').value.trim();if(!name)return appAlert('프로젝트 이름을 입력해 주세요.');
  const pending=document.getElementById('pjNewTask').value.trim();if(pending)pjAddTask();
  const p=pjDraft;p.name=name;p.due=document.getElementById('pjDue').value||'';p.start=document.getElementById('pjStart').value||'';if(p.start&&p.due&&p.start>p.due)return appAlert('시작일이 마감일보다 늦어요.');p.note=document.getElementById('pjNote').value.trim();
  p.tasks=(p.tasks||[]).filter(t=>String(t.text).trim()).map(t=>({...t,text:String(t.text).trim()}));
  const list=pjLoad(),i=list.findIndex(x=>x.id===p.id);
  const prev=i>=0?list[i]:null;
  if(p.tasks.length&&p.tasks.every(t=>t.done)&&p.status!=='done')p.status='done';delete p._auto;
  if(p.status==='done'){p.doneAt=prev&&prev.status==='done'&&prev.doneAt?prev.doneAt:Date.now();}else delete p.doneAt;
  delete p.isNew;
  if(i>=0)list[i]=p;else list.push(p);
  if(!pjStore(list))return;
  closeProject();renderProjects();if(!document.getElementById('projectManageModal').classList.contains('hide'))renderProjectManage();
}
async function pjDelete(){
  if(!pjDraft||pjDraft.isNew)return;
  if(!await appConfirm('이 프로젝트를 삭제할까요?'))return;
  pjStore(pjLoad().filter(x=>x.id!==pjDraft.id));closeProject();renderProjects();
}
function renderProjectManage(){
  const all=pjLoad(),root=document.getElementById('projectManageList');if(!root)return;
  if(!all.length){root.innerHTML='<div class="pjEmpty">아직 프로젝트가 없어요.</div>';return;}
  root.innerHTML=PJ_STATUS.map(([k,l])=>{
    const g=pjSorted(all.filter(p=>p.status===k));if(!g.length)return '';
    return `<div class="pjGroupTitle">${l} · ${g.length}</div>`+g.map(p=>{const ts=p.tasks||[],d=ts.filter(t=>t.done).length,dl=pjDueLabel(p.due);return `<div class="oneOffSettingRow pjManageRow" role="button" tabindex="0" onclick="openProject('${p.id}')"><div class="pjManageMain"><div class="pjName">${escapeLife(p.name)}</div><div class="pjManageMeta">${[ts.length?`할 일 ${d}/${ts.length}`:'',dl,k==='done'&&p.doneAt?'완료 '+getLocalDateKey(new Date(p.doneAt)).slice(5).replace('-','.'):''].filter(Boolean).join(' · ')||'&nbsp;'}</div></div><span class="manageChev" aria-hidden="true">›</span></div>`;}).join('');
  }).join('');
}
function openProjectManage(){renderProjectManage();document.getElementById('projectManageModal')?.classList.remove('hide');}
function closeProjectManage(){document.getElementById('projectManageModal')?.classList.add('hide');}
(function(){
  const u=update;update=function(){const r=u.apply(this,arguments);try{renderProjects();}catch(e){}return r;};
  try{renderProjects();}catch(e){}
})();

/* ===== 화면 표시(상자 켜기/끄기) + 캘린더 정리 ===== */
const SECVIS_KEY='sectionVis_v1';
const SECVIS_DEFS=[['dailycare','DAILY CARE','오늘의 기본 컨디션 관리'],['routine','ROUTINE','시간대별 루틴'],['freetime','FREE TIME','시간을 들여 하는 활동'],['project','PROJECTS','프로젝트 할 일 · 마감일'],['quicklog','QUICK LOG','필요할 때 남기는 기록']];
function secVisLoad(){try{const v=JSON.parse(localStorage.getItem(SECVIS_KEY)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function secVisOn(id){return secVisLoad()[id]!==false;}
function secVisApply(){
  const v=secVisLoad();SECVIS_DEFS.forEach(d=>document.body.classList.toggle('secOff-'+d[0],v[d[0]]===false));
  const off=SECVIS_DEFS.filter(d=>v[d[0]]===false).length,el=document.getElementById('secVisSummary');
  if(el)el.textContent=off?`${off}개 숨김`:'TODAY·캘린더에 보일 상자 고르기';
}
function openSecVis(){renderSecVis();document.getElementById('secVisModal').classList.remove('hide');}
function closeSecVis(){document.getElementById('secVisModal')?.classList.add('hide');}

function secVisToggle(id){const v=secVisLoad();v[id]=!secVisOn(id);try{localStorage.setItem(SECVIS_KEY,JSON.stringify(v));}catch(e){}secVisApply();renderSecVis();try{renderProjects();}catch(e){}}
(function(){
  const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);
    document.querySelectorAll('#lifeGuide>.lifeBlock').forEach(b=>{const t=b.querySelector('.lifeBlockTitle')?.textContent.trim();b.dataset.sec=t==='FREE TIME'?'freetime':'routine';});return r;};
  try{renderLifeGuide();}catch(e){}
  // 캘린더: 기록이 없어도 DAILY CARE·ROUTINE·NOTE는 항상, MY READING·FREE TIME은 기록 있을 때만
  const o=renderCalendarDayOverview;
  renderCalendarDayOverview=function(k){
    const h=o.apply(this,arguments);
    if(h.indexOf('이 날은 기록이 아직 없어요.')<0)return h;
    return `<div id="calendarDayOverview" class="rc-day-overview"><div class="rc-card"><h4 class="rc-section-title">DAILY CARE</h4><div class="rc-empty">이 날 DAILY CARE 기록이 없어요.</div></div><div class="rc-card"><h4 class="rc-section-title">ROUTINE</h4><div class="rc-empty">이 날 예정된 루틴이 아직 없어요.</div></div></div>`;
  };
  const c=renderCalendarDetail;
  renderCalendarDetail=function(k){
    const r=c.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(!root)return r;
    const map={'DAILY CARE':'dailycare','ROUTINE':'routine','FREE TIME':'freetime','QUICK LOG':'quicklog'};
    root.querySelectorAll('.rc-card,.calInfoCard').forEach(card=>{
      const t=card.querySelector('.rc-section-title')?.textContent.trim();
      if(map[t])card.dataset.sec=map[t];
      if((t==='MY READING'||t==='FREE TIME')&&!card.querySelector('.rc-item'))card.remove();
    });
    return r;
  };
  secVisApply();
})();

(function(){
  const base=periodCardHTML;
  periodCardHTML=function(k){
    const h=base.apply(this,arguments);if(!h)return h;
    try{
      const logs=loadPeriodLogs(),cur=logs[k],p=periodPrediction(),today=getLocalDateKey(new Date());
      let sum='기록하기',open=false;
      const near=p.ready&&Math.abs(periodDiffDays(k,p.next))<=3;
      const f=p.ready?periodFertileInfo(p):null;const inF=!!(f&&k>=f.start&&k<=f.end);
      if(cur){sum=`<b>${cur==='start'?'생리 시작':'생리 종료'}</b> 기록됨`;open=true;}
      else if(near){sum=`<b>생리 예정일 즈음</b> · ${periodShort(p.next)}`;open=true;}
      else if(inF){sum=`<b>가임기 예상</b> · ${periodShort(f.start)} ~ ${periodShort(f.end)}`;open=true;}
      else if(p.ready){const d=periodDiffDays(today,p.next);sum=`다음 시작 <b>${periodShort(p.next)}</b> · ${d>0?d+'일 남음':d===0?'오늘':(-d)+'일 지남'}`;}
      const inner=h.replace(/^<div class="calInfoCard periodCard">/,'').replace(/<h4 class="rc-section-title">PERIOD<\/h4>/,'').replace(/<\/div>$/,'');
      return `<div class="calInfoCard periodCard periodSlim"><details class="periodFold"><summary><span>생리주기 · ${sum}</span><span class="pfC" aria-hidden="true">›</span></summary>${inner}</details></div>`;
    }catch(e){return h;}
  };
})();

/* ===== TODAY 헤더: 날짜 바꾸기 버튼 (스크롤한 자리 그대로 날짜만 바뀜) ===== */
function tdChange(v){
  if(!v)return;
  if(v>getLocalDateKey(new Date())){appAlert('미래 날짜는 기록할 수 없어요.');tdSync();return;}
  const dp=document.getElementById('datePicker');if(dp)dp.value=v;
  if(v===getLocalDateKey(new Date()))backToToday();else loadDate();
  tdSync();
}
function backToTodayFromBar(){const dp=document.getElementById('datePicker');if(dp)dp.value=getLocalDateKey(new Date());backToToday();tdSync();}
function tdSync(){
  const chip=document.getElementById('tdChip');if(!chip)return;
  const v=document.getElementById('viewToday'),on=v&&!v.classList.contains('hide');
  chip.classList.toggle('hide',!on);if(!on)return;
  const t=getLocalDateKey(new Date()),past=activeDateKey&&activeDateKey!==t;
  chip.classList.toggle('past',!!past);document.getElementById('tdToday').classList.toggle('hide',!past);
  const inp=document.getElementById('tdInput');inp.max=t;inp.value=activeDateKey||t;
  const short=document.getElementById('lifeDateShort');
  if(short&&past){const d=parseDateKeyLocal(activeDateKey);short.textContent=`${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')} ${['SUN','MON','TUE','WED','THU','FRI','SAT'][d.getDay()]}`;}
}
(function(){
  const n=lifeNavigate;lifeNavigate=function(){const r=n.apply(this,arguments);tdSync();return r;};
  const l=loadDate;loadDate=function(){const r=l.apply(this,arguments);tdSync();return r;};
  const b=backToToday;backToToday=function(){const r=b.apply(this,arguments);tdSync();return r;};
  tdSync();
})();

/* ===== CALENDAR: 프로젝트 마감일 · 오지 않은 날 ===== */
const PJ_RE=/^\d{4}-\d{2}-\d{2}$/;
function pjAddDays(k,n){const d=parseDateKeyLocal(k);return getLocalDateKey(new Date(d.getFullYear(),d.getMonth(),d.getDate()+n));}
function pjDoneKey(p){return p.doneAt?getLocalDateKey(new Date(p.doneAt)):'';}
/* 한 날짜에 이 프로젝트가 보이는지: 'due'(마감·세부마감) / 'span'(진행 기간) / '' */
function pjKindOn(p,k){
  const today=getLocalDateKey(new Date());
  if(p.status==='done'){const dk=pjDoneKey(p);if(p.start&&dk&&p.start<=k&&k<=dk)return 'span';if(!p.start&&dk===k)return 'span';return '';}
  if(p.due===k)return 'due';
  if(p.start&&PJ_RE.test(p.start)){
    if(p.due&&PJ_RE.test(p.due)){if(p.start<=k&&k<=p.due)return 'span';}
    else if(p.start<=k&&k<=today)return 'span';
  }
  return '';
}


function pjDateSync(){
  [['pjStart','시작일'],['pjDue','마감일']].forEach(([id,lb])=>{
    const v=document.getElementById(id).value,box=document.getElementById(id+'Box');
    document.getElementById(id+'Tx').textContent=v?`${lb} ${v.slice(5).replace('-','.')}`:lb;
    box.classList.toggle('set',!!v);box.querySelector('.pjBoxX').classList.toggle('hide',!v);
  });
}
function pjMarkMap(){
  const m={};const list=pjLoad().filter(p=>p.status==='active');if(!list.length)return m;
  list.forEach(p=>{
    const days=new Set();
    if(p.due&&PJ_RE.test(p.due))days.add(p.due);
    const ci=pjIdx(p);days.forEach(k=>{(m[k]=m[k]||[]).push({c:ci,f:1});});
    /* 할 일 마감일: 색 있는 파스텔 마름모 (최종 마감일은 진한 마름모) */
    (p.tasks||[]).forEach(t=>{if(t&&!t.done&&t.due&&PJ_RE.test(t.due)&&!days.has(t.due)){days.add(t.due);(m[t.due]=m[t.due]||[]).push({c:ci,f:0,t:1});}});
    if(p.start&&p.due&&PJ_RE.test(p.start)&&PJ_RE.test(p.due)&&p.start<=p.due){
      let k=p.start,n=0;while(k<=p.due&&n++<800){if(!days.has(k))(m[k]=m[k]||[]).push({c:ci,f:0});k=pjAddDays(k,1);}
    }
  });
  return m;
}
function pjPaintMarks(){
  const m=pjMarkMap(),cols=pjColors();
  document.querySelectorAll('#calendarGrid .calDay:not(.blank)').forEach(b=>{
    b.querySelectorAll('.pjMk').forEach(e=>e.remove());
    const mm=(b.getAttribute('onclick')||'').match(/'(\d{4}-\d{2}-\d{2})'/);const x=mm&&m[mm[1]];if(!x)return;
    const items=x.slice().sort((a,c)=>(a.c-c.c)||(c.f-a.f)||((c.t||0)-(a.t||0))).slice(0,3);
    b.insertAdjacentHTML('beforeend',`<span class="pjMk" aria-hidden="true">${items.map(i=>`<i class="${i.f?'f':i.t?'t':'h'}" style="--c:${cols[i.c]}"></i>`).join('')}</span>`);
  });
}
function pjDayRows(k){
  const rows=[];
  pjSorted(pjLoad()).forEach(p=>{
    const kind=pjKindOn(p,k);if(!kind)return;
    const ts=p.tasks||[],done=ts.filter(t=>t.done).length,nx=pjNext(p);
    let meta;
    if(p.status==='done')meta='완료';else if(p.status==='hold')meta='잠시 멈춤';
    else meta=ts.length?`${nx?escapeLife(nx.text)+' · ':''}${done}/${ts.length}`:'진행 중';
    rows.push({ci:pjIdx(p),name:p.name,meta,sym:p.status==='active'&&kind==='due'?'f':'h',due:p.status!=='done'&&p.due===k});
  });
  return rows;
}
(function(){
  const cal=renderLifeCalendar;
  renderLifeCalendar=function(){
    const r=cal.apply(this,arguments);
    try{pjPaintMarks();}catch(e){}
    return r;
  };
  const det=renderCalendarDetail;
  renderCalendarDetail=function(k){
    const r=det.apply(this,arguments);
    const root=document.getElementById('calendarDetail');if(!root||!k)return r;
    const future=k>getLocalDateKey(new Date());
    const items=pjDayRows(k);
    const card=items.length?`<div class="pjDay" data-sec="project"><div class="pjDayCap">PROJECTS</div>${items.map(x=>`<div class="pjDayRow"><i class="pjSym ${x.sym}" style="--c:${pjColors()[x.ci]}"></i><span class="pjDayName">${escapeLife(x.name)}</span><span class="pjDayMeta">${x.due?'마감 · ':''}${x.meta}</span></div>`).join('')}</div>`:'';
    if(future)root.innerHTML=items.length?card:'<div class="calFuture"><div class="calFutureMain">아직 오지 않은 하루예요</div><div class="calFutureSub">그날이 오면 천천히 채워 가요</div></div>';
    else if(card)root.insertAdjacentHTML('afterbegin',card);
    return r;
  };
  const u=update;update=function(){const r=u.apply(this,arguments);try{if(typeof pjPaintMarks==='function')renderLifeCalendar();}catch(e){}return r;};
})();

/* ===== TODAY: 시간대 상자 접기 ===== */
const lbManual={};


(function(){
  const g=renderLifeGuide;
  renderLifeGuide=function(){
    const r=g.apply(this,arguments);
    try{
      const defs=lifeBlockDefs(),isToday=lifeLogKey()===getLocalDateKey(new Date()),cur=isToday?lbCurrentId(defs):'';
      document.querySelectorAll('#lifeGuide>.lifeBlock[data-sec="routine"]').forEach(sec=>{
        const title=sec.querySelector('.lifeBlockTitle')?.textContent.trim(),def=defs.find(d=>d.name===title);if(!def)return;
        sec.dataset.lbid=def.id;
        const rows=sec.querySelectorAll('.lifeRoutine'),done=sec.querySelectorAll('.lifeRoutine .lifeCheck.done').length,total=rows.length;
        const all=total>0&&done===total;
        const man=lbManual[lifeLogKey()+'|'+def.id];
        /* 지금 시간대는 맨 위 상자가 보여 주므로 아래 목록은 모두 접어 둠 (직접 펼친 건 유지) */
        const open=man!==undefined?man:false;
        sec.classList.toggle('lbFold',!open);sec.classList.toggle('lbAllDone',all);sec.classList.toggle('lbNow',isToday&&def.id===cur);
        const head=sec.querySelector('.lifeBlockHead');
        if(head&&!head.querySelector('.lbInfo')){head.insertAdjacentHTML('beforeend',`<span class="lbInfo">${total?(all?'✓ ':'')+done+'/'+total:'없음'}<span class="lbC" aria-hidden="true">›</span></span>`);}
        head.onclick=()=>lbToggle(def.id);
      });
    }catch(e){}
    return r;
  };
})();
/* ===== 프로젝트: 할 일을 모두 마치면 자동 완료 ===== */
function pjAutoState(){
  if(!pjDraft)return;const ts=pjDraft.tasks||[];
  const all=ts.length>0&&ts.every(t=>t.done);
  if(all&&pjDraft.status!=='done'){pjDraft.status='done';pjDraft._auto=1;}
  else if(!all&&pjDraft.status==='done'&&pjDraft._auto){pjDraft.status='active';delete pjDraft._auto;}
}

/* 프로젝트 할 일 순서 바꾸기 (☰ 누른 채 드래그) */
let pjDrag=null;
function pjDragStart(e){
  const row=e.currentTarget.closest('.pjTaskRow');if(!row)return;
  e.preventDefault();pjDrag={row,id:e.pointerId,h:e.currentTarget};
  row.classList.add('pjDragging');
  window.addEventListener('pointermove',pjDragMove,{passive:false});window.addEventListener('pointerup',pjDragEnd);window.addEventListener('pointercancel',pjDragEnd);
}
function pjDragMove(e){
  if(!pjDrag||e.pointerId!==pjDrag.id)return;e.preventDefault();
  const wrap=document.getElementById('pjTasks'),rows=[...wrap.children].filter(r=>r!==pjDrag.row&&r.classList.contains('pjTaskRow'));
  const y=e.clientY;let before=null;
  for(const r of rows){const b=r.getBoundingClientRect();if(y<b.top+b.height/2){before=r;break;}}
  if(before)wrap.insertBefore(pjDrag.row,before);else if(rows.length)rows[rows.length-1].after(pjDrag.row);
}
function pjDragEnd(e){
  if(!pjDrag||e.pointerId!==pjDrag.id)return;
  window.removeEventListener('pointermove',pjDragMove);window.removeEventListener('pointerup',pjDragEnd);window.removeEventListener('pointercancel',pjDragEnd);
  const order=[...document.getElementById('pjTasks').querySelectorAll('.pjTaskRow')].map(r=>Number(r.dataset.i));
  pjDrag=null;
  if(pjDraft){const slots=order.slice().sort((a,b)=>a-b),old=pjDraft.tasks.slice();slots.forEach((pos,k)=>{pjDraft.tasks[pos]=old[order[k]];});}
  pjRenderTasks();
}

/* ===== 시간대별 자동 펼침 시간 (시간대 관리) ===== */
const LB_HOURS_KEY='lifeBlockHours_v1';
const LB_HOURS_DEF={dawn:[0,6],breakfast:[6,9],morning:[9,12],lunch:[12,14],afternoon:[14,18],evening:[18,22],night:[22,24]};
function lbHours(){let u={};try{u=JSON.parse(localStorage.getItem(LB_HOURS_KEY)||'{}')||{};}catch(e){}
  const o={};Object.keys(LB_HOURS_DEF).forEach(id=>{const v=u[id];o[id]=(Array.isArray(v)&&v.length===2&&v[0]>=0&&v[1]<=24&&v[0]<v[1])?[+v[0],+v[1]]:LB_HOURS_DEF[id];});return o;}

(function(){
  const hrOpt=(from,to,sel)=>{let o='';for(let i=from;i<=to;i++)o+=`<option value="${i}"${i===sel?' selected':''}>${String(i).padStart(2,'0')}시</option>`;return o;};
  const o=openLifeBlockSettings;
  openLifeBlockSettings=function(){
    const r=o.apply(this,arguments);const hs=lbHours();
    document.querySelectorAll('#lifeBlockList .lbRow').forEach(row=>{
      const id=row.querySelector('[data-lb]')?.dataset.lb;if(!id||!hs[id]||row.querySelector('.lbHours'))return;
      row.insertAdjacentHTML('beforeend',`<div class="lbHours"><span>시간</span><select data-lbs="${id}">${hrOpt(0,23,hs[id][0])}</select><span>~</span><select data-lbe="${id}">${hrOpt(1,24,hs[id][1])}</select></div>`);
    });
    return r;
  };
  const sv=saveLifeBlockSettings;
  saveLifeBlockSettings=function(){
    const out={};let bad=false;
    document.querySelectorAll('#lifeBlockList select[data-lbs]').forEach(sel=>{
      const id=sel.dataset.lbs,e=document.querySelector(`#lifeBlockList select[data-lbe="${id}"]`);
      const a=+sel.value,b=+e.value;if(a>=b)bad=true;out[id]=[a,b];
    });
    if(bad){appAlert('시간대 시간은 시작이 끝보다 앞서야 해요.');return;}
    try{localStorage.setItem(LB_HOURS_KEY,JSON.stringify(out));}catch(e){}
    return sv.apply(this,arguments);
  };
})();

/* 숨참기: 기록 보기 목록 */
function stShortLine(s){
  if(s.type==='hold')return `숨참기 ${stFmt(s.holdSec)}${s.manual?' · 직접 입력':''}`;
  let nm=s.type==='co2'?'CO2':s.type==='o2'?'O2':String(stModeName(s.type,s.name)).split(' · ').pop();
  if(s.manual)return `${nm} · 직접 기록`;
  const tail=s.type==='co2'?` · 숨참기 ${stFmt(s.rows?.[0]?.[1]||0)}`:s.type==='o2'?` · 최대 ${stFmt(s.maxHold||0)}`:'';
  return `${nm} · ${s.done}/${s.total}라운드${tail}`;
}
let stLogKey='';
function openStLog(){stLogKey=lifeLogKey();renderStLog();document.getElementById('stLogModal').classList.remove('hide');}
function closeStLog(){document.getElementById('stLogModal')?.classList.add('hide');}
function renderStLog(){
  const ss=stSessions(stLogKey),d=parseDateKeyLocal(stLogKey);
  document.getElementById('stLogHead').textContent=`숨참기 기록 · ${d.getMonth()+1}.${d.getDate()}`;
  const root=document.getElementById('stLogList');
  if(!ss.length){root.innerHTML='<div class="pjEmpty">기록이 없어요</div>';return;}
  root.innerHTML=ss.map((x,i)=>{const t=x.at?new Date(x.at):null,tm=t&&!isNaN(t)?`${String(t.getHours()).padStart(2,'0')}:${String(t.getMinutes()).padStart(2,'0')}`:'';
    return `<div class="oneOffSettingRow pjManageRow" role="button" tabindex="0" onclick="closeStLog();openStaticSession('${stLogKey}',${i})"><div class="pjManageMain"><div class="pjName">${escapeLife(stShortLine(x))}</div>${tm?`<div class="pjManageMeta">${tm}</div>`:''}</div><button type="button" class="pjX" aria-label="삭제" onclick="event.stopPropagation();stDeleteAt('${stLogKey}',${i})">×</button></div>`;}).join('');
}
async function stDeleteAt(k,i){
  if(!await appConfirm('이 기록을 삭제할까요?'))return;
  const all=stAllLogs(),a=all[k]||[];a.splice(i,1);
  if(a.length)all[k]=a;else delete all[k];
  try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){}
  renderStLog();try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);renderRecordDashboard();}catch(e){}
  if(!stSessions(k).length)closeStLog();
}
function rrTm(t){return String(t).replace(/./g,c=>c===':'?'<u>:</u>':`<b>${c}</b>`);}

/* ===== 프로젝트: 복제 · 가져오기 · 여러 개 붙여넣기 ===== */
function pjCloneTasks(list){return (list||[]).map(t=>({id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),text:t.text,done:false}));}
function pjDuplicate(){
  if(!pjDraft)return;
  const name=document.getElementById('pjName').value.trim()||pjDraft.name;
  pjDraft={id:pjId(),name:name+' 복사',status:'active',start:'',due:'',tasks:pjCloneTasks(pjDraft.tasks),note:document.getElementById('pjNote').value.trim(),createdAt:Date.now(),isNew:true};
  document.getElementById('pjTitle').textContent='새 프로젝트';
  document.getElementById('pjName').value=pjDraft.name;document.getElementById('pjStart').value='';document.getElementById('pjDue').value='';pjDateSync();
  document.getElementById('pjDel').classList.add('hide');document.getElementById('pjDupBtn').classList.add('hide');
  pjRenderSeg();pjRenderTasks();
}
function pjImportMenu(){
  const others=pjLoad().filter(p=>(p.tasks||[]).length&&(!pjDraft||p.id!==pjDraft.id));
  if(!others.length)return appAlert('가져올 프로젝트가 아직 없어요.');
  showRoutineActionSheet('할 일 가져오기',others.map(p=>({label:`${p.name} · ${p.tasks.length}개`,run:()=>{pjDraft.tasks=(pjDraft.tasks||[]).concat(pjCloneTasks(p.tasks));pjAutoState();pjRenderTasks();pjRenderSeg();}}))
    .concat([{label:'취소',run:()=>{}}]));
}
function pjToggleBulk(){const b=document.getElementById('pjBulkBox');b.classList.toggle('hide');if(!b.classList.contains('hide'))document.getElementById('pjBulk').focus();}
function pjBulkAdd(){
  if(!pjDraft)return;const ta=document.getElementById('pjBulk');
  const base=(document.getElementById('pjDue').value||document.getElementById('pjStart').value||getLocalDateKey(new Date())).slice(0,4);
  let n=0;
  ta.value.split(/\r?\n/).forEach(line=>{
    let t=line.trim();if(!t)return;let due='';
    const m=t.match(/^(?:\d{4}[./-])?(\d{1,2})(?:[./-]|월\s*)(\d{1,2})일?\s+(.+)$/);
    if(m){const mo=+m[1],d=+m[2];if(mo>=1&&mo<=12&&d>=1&&d<=31){due=`${base}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;t=m[3].trim();}}
    t=t.slice(0,80);const task={id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+n,text:t,done:false};if(due)task.due=due;pjDraft.tasks.push(task);n++;
  });
  if(!n)return;pjSortByDue();ta.value='';document.getElementById('pjBulkBox').classList.add('hide');pjAutoState();pjRenderTasks();pjRenderSeg();
}

function pjSortByDue(){if(!pjDraft)return;const ts=pjDraft.tasks;ts.forEach((t,i)=>t._o=i);ts.sort((a,b)=>(a.due?0:1)-(b.due?0:1)||(a.due&&b.due&&a.due!==b.due?(a.due<b.due?-1:1):0)||a._o-b._o);ts.forEach(t=>delete t._o);}

/* ===== 데이터 보호: 영구 저장 요청 + 마지막 파일 백업 표시 ===== */
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}
(function(){try{const el=document.getElementById('backupLastInfo');const last=localStorage.getItem('lastFileBackup_v1');
  if(el)el.textContent=last?`마지막 파일 백업: ${last.slice(5).replace('-','.')}`:'아직 파일로 백업한 적이 없어요';}catch(e){}})();

/* ===== 퀵로그 칩: 숫자 항목 저장 직후에도 바로 갱신 ===== */
(function(){const rc=renderCustomDailyCare;renderCustomDailyCare=function(){const r=rc.apply(this,arguments);try{renderOneOffTodayLogs();}catch(e){}return r;};})();
(function(){const sv=saveRoutineInputSheet;saveRoutineInputSheet=function(){const r=sv.apply(this,arguments);const f=()=>{try{renderOneOffTodayLogs();}catch(e){}};f();Promise.resolve(r).then(f,f);return r;};})();

/* ===== 피드백 반영 (2026-11-12) ===== */
/* 5) 데일리케어 초기화: 실수로 눌러도 한 번 더 묻기 */
(function(){
  const wrap=(name,label)=>{const f=window[name];if(typeof f!=='function')return;window[name]=async function(){const a=arguments;if(!await appConfirm(`오늘 ${typeof label==='function'?label.apply(null,a):label} 기록을 0으로 되돌릴까요?`,{ok:'0으로 되돌리기'}))return;return f.apply(this,a);};};
  wrap('resetProtein','단백질');wrap('resetWater','물');
  wrap('resetCustomDailyCare',id=>{try{return (dailyCareDef(id)||{}).name||'이 항목';}catch(e){return '이 항목';}});
})();
/* 3) 데일리케어: 보이는 카드가 4개 이상이면 좌우 슬라이드 */
function dcSlideSync(){
  const g=document.querySelector('#viewToday .dailyCareGrid');if(!g)return;
  const cards=[...g.querySelectorAll('.dailyCareItemCard')].filter(c=>c.offsetParent!==null&&getComputedStyle(c).display!=='none');
  const on=cards.length>3;g.classList.toggle('dcSlide',on);
  let dots=g.parentElement.querySelector('.dcDots');
  if(!on){dots?.remove();return;}
  const pages=Math.ceil(cards.length/3);
  if(!dots){dots=document.createElement('div');dots.className='dcDots';g.after(dots);g.addEventListener('scroll',()=>{const i=Math.round(g.scrollLeft/Math.max(1,g.clientWidth*0.9));dots.querySelectorAll('i').forEach((d,k)=>d.classList.toggle('on',k===Math.min(i,pages-1)));},{passive:true});}
  if(dots.children.length!==pages)dots.innerHTML=Array.from({length:pages},(_,k)=>`<i class="${k===0?'on':''}"></i>`).join('');
}
(function(){
  ['renderCustomDailyCare','update'].forEach(n=>{const f=window[n];if(typeof f!=='function')return;window[n]=function(){const r=f.apply(this,arguments);try{dcSlideSync();}catch(e){}return r;};});
  window.addEventListener('resize',()=>{try{dcSlideSync();}catch(e){}});
  setTimeout(()=>{try{dcSlideSync();}catch(e){}},300);
})();
/* 8) 루틴: '체크 목록'으로 보이게 */
(function(){
  const g=renderLifeGuide;
  renderLifeGuide=function(){
    const r=g.apply(this,arguments);
    try{
      const root=document.getElementById('lifeGuide');if(!root)return r;
      window.__lbRt=null;const secs=[...root.querySelectorAll(':scope>.lifeBlock[data-sec="routine"]')];
      if(secs.length){
        const all=root.querySelectorAll('.lifeBlock[data-sec="routine"] .lifeRoutine'),done=root.querySelectorAll('.lifeBlock[data-sec="routine"] .lifeRoutine .lifeCheck.done');
        root.querySelector(':scope>.rtHead')?.remove();
        secs[0].insertAdjacentHTML('beforebegin',`<div class="rtHead"><b>ROUTINE</b><span>시간대별 체크리스트</span><em>${done.length}/${all.length}</em></div>`);
      }
      const LB_SUB={dawn:'새벽',breakfast:'기상 후',morning:'오전',lunch:'점심',afternoon:'오후',evening:'저녁',night:'잠들기 전'};
      secs.forEach(sec=>{
        const t=sec.querySelector('.lifeBlockTitle'),bid=sec.dataset.lbid;
        if(t&&LB_SUB[bid]&&!t.querySelector('.lbSub'))t.insertAdjacentHTML('beforeend',`<span class="lbSub">${LB_SUB[bid]}</span>`);
      });
      secs.forEach(sec=>{
        sec.querySelector('.lbPeek')?.remove();window.__lbRtStamp||0;
        const rows=[...sec.querySelectorAll('.lifeRoutine[data-routine-id]')];if(!rows.length)return;
        const show=rows,more=0; /* 모든 항목을 한 줄로, 옆으로 밀어서 보기 */
        const html=show.map(row=>{const id=row.dataset.routineId,dn=!!row.querySelector('.lifeCheck.done');
          const rt=(window.__lbRt||(window.__lbRt=loadLifeRoutines())).find(x=>x.id===id)||{};const ico=escapeLife(rt.icon||'');const nm=String(rt.name||'').trim();
          return `<button type="button" class="${dn?'done':''}" onclick="event.stopPropagation();handleRoutineRowTap(null,'${id}')"><i>${dn?'✓':''}</i><span class="lbPkIco">${ico}</span>${escapeLife(nm)}</button>`;}).join('')+(more>0?`<span class="lbMore">외 ${more}개</span>`:'');
        sec.querySelector('.lifeBlockHead')?.insertAdjacentHTML('afterend',`<div class="lbPeek">${html}</div>`);
      });
    }catch(e){}
    return r;
  };
  try{renderLifeGuide();}catch(e){}
})();
(function(){const f=renderTodaySummary;renderTodaySummary=function(){const r=f.apply(this,arguments);try{const el=document.getElementById('todaySummary');if(el){[...el.querySelectorAll('span')].forEach(x=>{if(/^루틴\s/.test(x.textContent.trim()))x.remove();});el.classList.toggle('hide',!el.querySelector('span'));}}catch(e){}return r;};try{renderTodaySummary();}catch(e){}})();
/* 3) 화면 표시: 스위치로 켜고 끄기 (행 전체를 눌러도 됨) */
renderSecVis=function(){
  const el=document.getElementById('secVisList');if(!el)return;
  el.innerHTML=SECVIS_DEFS.map(d=>{const on=secVisOn(d[0]);return `<div class="svRow${on?' on':''}" role="switch" aria-checked="${on}" tabindex="0" onclick="secVisToggle('${d[0]}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();secVisToggle('${d[0]}')}"><div class="svTxt"><div class="svName">${d[1]}</div><div class="svDesc">${d[2]}</div></div><span class="svState">${on?'보임':'숨김'}</span><span class="svSw" aria-hidden="true"></span></div>`;}).join('');
};
/* 1) 캘린더: 월 이름 옆 돋보기 */
(function(){
  const t=document.querySelector('#viewCalendar .calHead .calTitle');
  if(t&&!document.querySelector('.calSearchBtn')){
    const btn=document.createElement('button');btn.type='button';btn.className='calSearchBtn';btn.setAttribute('aria-label','기록 검색');
    btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>';
    btn.onclick=()=>{const v=document.getElementById('viewCalendar');const open=v.classList.toggle('calSearchOpen');if(open){window.scrollTo(0,0);setTimeout(()=>document.getElementById('calendarSearchInput')?.focus(),60);}};
    t.after(btn);
  }
})();
/* 캘린더: [오늘] 칩 + 아래 상세 맨 위에 고른 날짜와 기록하기 */
(function(){
  const head=document.querySelector('#viewCalendar .calHead');
  if(head&&!head.querySelector('.calTodayChip'))head.insertAdjacentHTML('afterbegin','<button type="button" class="calTodayChip hide" onclick="calendarGoToday()">오늘</button>');
  const r=renderLifeCalendar;renderLifeCalendar=function(){const x=r.apply(this,arguments);
    try{const t=getLocalDateKey(new Date()),c=calendarCursor,now=parseDateKeyLocal(t);
      const off=calendarSelectedKey!==t||c.getFullYear()!==now.getFullYear()||c.getMonth()!==now.getMonth();
      document.querySelector('#viewCalendar .calTodayChip')?.classList.toggle('hide',!off);}catch(e){}
    return x;};
  const d=renderCalendarDetail;renderCalendarDetail=function(k){const x=d.apply(this,arguments);
    try{const root=document.getElementById('calendarDetail');if(root){const dt=parseDateKeyLocal(k),w=['일','월','화','수','목','금','토'][dt.getDay()],t=getLocalDateKey(new Date());
      const tag=k===t?'<span class="calSelTag">오늘</span>':'';const go=k<=t?`<button type="button" onclick="openTodayForDate('${k}')">기록하기 ›</button>`:'';
      root.insertAdjacentHTML('afterbegin',`<div class="calSelHead"><div><b>${dt.getMonth()+1}월 ${dt.getDate()}일 ${w}요일</b>${tag}</div>${go}</div>`);}}catch(e){}
    return x;};
  try{renderLifeCalendar();}catch(e){}
})();
/* 캘린더 NOTE 카드에 '모아보기' 작은 버튼 */
(function(){const d=renderCalendarDetail;renderCalendarDetail=function(k){const x=d.apply(this,arguments);
  try{const c=[...document.querySelectorAll('#calendarDetail .calInfoCard')].find(x=>/^NOTE/.test(x.querySelector('h4')?.textContent.trim()||''));const h=c?.querySelector('h4');
    if(h&&!h.querySelector('.noteAllMini')){h.classList.add('noteH4');const ph=h.querySelector('.photoMini');const btn='<button type="button" class="noteAllMini" onclick="openNoteDiary()">모아보기</button>';if(ph)ph.insertAdjacentHTML('beforebegin',btn);else h.insertAdjacentHTML('beforeend',btn);}}catch(e){}
  return x;};try{renderCalendarDetail(calendarSelectedKey);}catch(e){}})();
/* 화면 모드: 시스템 / 라이트 / 다크 — 다크 전용 스타일을 켜고 끄는 방식 (기록과 무관) */
const THEME_MODE_KEY='themeMode_v1';
function themeMode(){try{const v=localStorage.getItem(THEME_MODE_KEY);return ['light','dark'].includes(v)?v:'system';}catch(e){return 'system';}}
function applyThemeMode(){
  const m=themeMode();
  [...document.styleSheets].forEach(sh=>{let rules;try{rules=sh.cssRules;}catch(e){return;}
    [...rules].forEach(r=>{if(!(r instanceof CSSMediaRule))return;
      if(r.__orig===undefined){const t=r.media.mediaText;if(!/prefers-color-scheme/.test(t))return;r.__orig=t;}
      const dark=/dark/.test(r.__orig);
      r.media.mediaText=m==='system'?r.__orig:((m==='dark')===dark?'all':'not all');});});
  document.querySelectorAll('meta[name="theme-color"]').forEach(mt=>{if(!mt.dataset.orig)mt.dataset.orig=mt.getAttribute('media')||'';const dark=/dark/.test(mt.dataset.orig);mt.setAttribute('media',m==='system'?mt.dataset.orig:((m==='dark')===dark?'all':'not all'));});
  document.documentElement.style.colorScheme=m==='system'?'':m;
  const row=document.getElementById('themeModeRow');
  if(row)row.innerHTML=[['system','시스템'],['light','라이트'],['dark','다크']].map(([v,l])=>`<button type="button" class="settingsBtn uiActionSm${v===m?' on':''}" onclick="setThemeMode('${v}')">${l}</button>`).join('');
}
function setThemeMode(v){try{localStorage.setItem(THEME_MODE_KEY,v);}catch(e){}applyThemeMode();}
(function(){
  const t=[...document.querySelectorAll('#viewBackup .backupSubTitle')].find(x=>x.textContent.trim()==='테마 색');
  const part=t?t.closest('.backupPart'):null;
  if(part&&!document.getElementById('themeModeRow'))part.insertAdjacentHTML('afterend','<div class="backupPart"><div class="backupSubTitle">화면 모드</div><div class="backupHint">시스템은 폰 설정(라이트·다크)을 따라가요.</div><div class="settingsRow"><div class="fontScaleButtons" id="themeModeRow"></div></div></div>');
  applyThemeMode();
})();
/* 캘린더: 고른 루틴마다 테마 색 순서(지금 테마 색부터)로 칩·날짜 점 표시 */
function calRtColor(i){
  const cyc=['red','orange','yellow','green','aqua','blue','purple','pink','slate'];let st=cyc.indexOf(getThemeColor());if(st<0)st=3;
  let dark=false;try{const m=themeMode();dark=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);}catch(e){}
  const c=cyc[(st+i)%cyc.length];try{return THEME_PALETTES[c][dark?'dark':'light'].base.gs;}catch(e){return '#3f9c7c';}
}
(function(){
  const r=renderLifeCalendar;renderLifeCalendar=function(){const x=r.apply(this,arguments);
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
    return x;};
  const rc=renderCalendarSearchControls;renderCalendarSearchControls=function(){const x=rc.apply(this,arguments);try{renderLifeCalendar.__sync&&0;}catch(e){}return x;};
})();
/* 4) SETTING: 하루가 바뀌는 시간 */
function renderDayStart(){
  const el=document.getElementById('dayStartRow');if(!el)return;const h=dayStartHour();
  el.innerHTML=[0,1,2,3,4,5].map(x=>`<button type="button" class="settingsBtn uiActionSm${x===h?' on':''}" onclick="setDayStart(${x})">${x===0?'자정':`${x}시`}</button>`).join('');
}
async function setDayStart(h){
  if(h===dayStartHour())return;
  try{localStorage.setItem(DAY_START_KEY,String(h));}catch(e){}
  renderDayStart();
  await appAlert(h?`이제 새벽 ${h}시까지는 전날 화면이 보여요. 바로 적용할게요.`:'이제 자정에 다음 날로 넘어가요. 바로 적용할게요.');
  location.reload();
}
(function(){
  const fs=[...document.querySelectorAll('#viewBackup .backupSubTitle')].find(x=>x.textContent.trim()==='글자 크기');
  const part=fs?fs.closest('.backupPart'):null;
  if(part&&!document.getElementById('dayStartRow')){
    part.insertAdjacentHTML('afterend',`<div class="backupPart"><div class="backupSubTitle">하루가 바뀌는 시간</div><div class="backupHint">늦게 자는 편이면 새벽 몇 시까지 전날로 볼지 골라요.</div><div class="settingsRow"><div class="fontScaleButtons dayStartRow" id="dayStartRow"></div></div></div>`);
    renderDayStart();
  }
})();
/* 6) TODAY 상자 제목 옆 짧은 설명 */
const SEC_SUB={'DAILY CARE':'매일 챙기는 것','FREE TIME':'여유 있을 때','QUICK LOG':'필요할 때 한 줄','PROJECTS':'진행 중인 일','NOTE':'오늘 한 줄'};
function addSecSubs(){
  document.querySelectorAll('#viewToday .lifeBlockTitle').forEach(t=>{
    const key=(t.firstChild&&t.firstChild.nodeType===3?t.firstChild.textContent:t.textContent).trim();
    if(SEC_SUB[key]&&!t.querySelector('.secSub'))t.insertAdjacentHTML('beforeend',`<span class="secSub">${SEC_SUB[key]}</span>`);
  });
}
(function(){const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);try{addSecSubs();}catch(e){}return r;};try{addSecSubs();}catch(e){}})();
/* 9) 하단 메뉴: TODAY를 가운데로 */
(function(){
  const nav=document.querySelector('.bottomNav');if(!nav)return;
  const t=document.getElementById('navToday'),b=document.getElementById('navBooks');
  if(t&&b&&b.nextSibling)nav.insertBefore(t,b.nextSibling);
})();
/* 6) 설정 검색 (삼성 설정처럼 단어로 찾기) */
const SET_KW={
  '화면 모드':'다크 라이트 어둡게 밝게 테마 모드 야간 밤',
  '하루가 바뀌는 시간':'자정 새벽 날짜 넘어가는 시간 하루 시작 다음날 전날',
  '테마 색':'색 컬러 테마 다크 밝기 색상','글자 크기':'글씨 폰트 크기 작게 크게 기본 글자',
  '데일리케어 관리':'단백질 물 수면 컨디션 목표 항목 추가 체중 데일리 케어',
  '루틴 관리':'루틴 프리타임 free time 추가 삭제 비활성 순서 아이콘 반복 요일',
  '시간대 관리':'아침 점심 저녁 오전 오후 새벽 밤 breakfast morning lunch afternoon evening 시간대',
  '프로젝트 관리':'프로젝트 할 일 마감 마감일','QUICK LOG 관리':'단발성 간식 몸무게 체중 숨참기 스태틱 퀵로그 quick log 상태 메모 단발성',
  '화면 표시':'숨기기 보이기 상자 켜기 끄기 표시 화면','생리주기 기록':'생리 월경 주기 예측 period',
  '백업 · 복원 · 초기화':'백업 복원 불러오기 저장 초기화 자동 백업 파일 데이터 삭제'
};
function setSearchRun(q){
  const view=document.getElementById('viewBackup');if(!view)return;
  const norm=x=>String(x||'').toLowerCase().replace(/\s+/g,'');
  const k=norm(q);let hits=0;
  view.querySelectorAll('.backupCard').forEach(card=>{
    const parts=[...card.querySelectorAll(':scope>.backupPart,:scope>.settingLinkRow,:scope>.lgFeatRow,:scope>div[id]')].filter(el=>el.querySelector('.backupSubTitle')||el.classList.contains('backupPart'));
    let any=false;
    parts.forEach(el=>{
      const title=el.querySelector('.backupSubTitle')?.textContent.trim()||'';
      const text=norm(el.textContent+' '+(SET_KW[title]||''));
      const ok=!k||text.includes(k);el.style.display=ok?'':'none';el.classList.toggle('ssHit',!!k&&ok);if(ok)any=true;
    });
    card.style.display=(!k||any)?'':'none';if(k&&any)hits++;
  });
  let empty=view.querySelector('.setSearchEmpty');
  if(k&&!hits){if(!empty){empty=document.createElement('div');empty.className='setSearchEmpty';view.querySelector('.setSearch')?.after(empty);}empty.textContent=`'${q}'에 맞는 설정이 없어요`;}else empty?.remove();
  view.querySelector('.ssX')?.classList.toggle('hide',!k);
}
(function(){
  const hero=document.querySelector('#viewBackup .backupHero');if(!hero||document.querySelector('.setSearch'))return;
  hero.insertAdjacentHTML('afterend',`<div class="setSearch"><span class="ssIc"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg></span><input type="text" enterkeyhint="search" id="setSearchInput" placeholder="설정 검색 (예: 글씨, 백업, 간식)" oninput="setSearchRun(this.value)"><button type="button" class="ssX hide" aria-label="지우기" onclick="const i=document.getElementById('setSearchInput');i.value='';setSearchRun('');i.focus()">×</button></div>`);
})();
/* 10·11) 캘린더: 루틴으로 보기 — 달력 상자 안으로 옮기고, 여러 개 함께 고르기 */
let calRtIds=[];
(function(){
  const panel=document.querySelector('#viewCalendar .calSearchPanel'),wrap=document.querySelector('#viewCalendar .calWrap');
  if(panel&&wrap&&!wrap.querySelector('.calRtBox')){
    const box=document.createElement('div');box.className='calRtBox';
    ['.calSearchLabelRow','#calendarRoutineChips','#calendarRoutineSummary'].forEach(sel=>{const el=panel.querySelector(sel);if(el)box.appendChild(el);});
    const head=wrap.querySelector('.calHead');if(head)head.after(box);else wrap.prepend(box);
  }
})();
function calRtSync(){calendarRoutineFilterId=calRtIds[0]||null;}
setCalendarRoutineFilter=function(id){
  const i=calRtIds.indexOf(id);if(i>=0)calRtIds.splice(i,1);else calRtIds.push(id);calRtSync();
  calendarSearchText='';const input=document.getElementById('calendarSearchInput');if(input)input.value='';
  renderCalendarSearchControls();renderLifeCalendar();
};
(function(){
  const st=setCalendarTextSearch;setCalendarTextSearch=function(v){if(String(v||'').trim()){calRtIds=[];calRtSync();}return st.apply(this,arguments);};
  const cl=clearCalendarSearch;clearCalendarSearch=function(){calRtIds=[];calRtSync();return cl.apply(this,arguments);};
  const md=calendarDateMatchesFilter;calendarDateMatchesFilter=function(k){
    if(calRtIds.length>1)return calRtIds.some(id=>{try{return calendarRoutineGroupWasDoneOnDate(getCalendarRoutineGroup(id),k);}catch(e){return false;}});
    return md.apply(this,arguments);
  };
  const rc=renderCalendarSearchControls;renderCalendarSearchControls=function(){
    calRtIds=calRtIds.filter(id=>getCalendarSelectedGroups().some(g=>g.key===id));calRtSync();
    const r=rc.apply(this,arguments);
    try{
      document.querySelectorAll('#calendarRoutineChips .calendarRoutineChip').forEach(b=>{const m=/setCalendarRoutineFilter\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(m)b.classList.toggle('on',calRtIds.includes(m[1]));});
      const sum=document.getElementById('calendarRoutineSummary');
      if(sum&&calRtIds.length===1){
        const g=getCalendarRoutineGroup(calRtIds[0]);
        if(g){const s=getCalendarRoutineGroupSummary(g);const t=calendarRoutineGroupHasTime(g);const tm=m=>t&&m?` · 총 ${formatCalendarSummaryDuration(m)}`:'';
          sum.innerHTML=`<div class="calSummaryName"><i class="calRtSw" style="background:${calRtColor(0)}"></i>${escapeLife(getCalendarRoutineGroupName(g))}</div>
            <div class="calSummaryLine">${s.monthValue}월에 ${s.month.days}일 했어요${tm(s.month.totalMinutes)}</div>
            <div class="calSummaryLine">${s.yearValue}년 전체로는 ${s.year.days}일${tm(s.year.totalMinutes)}</div>`;sum.classList.remove('hide');}
      }
      if(sum&&calRtIds.length>1){
        sum.innerHTML=calRtIds.map((id,ix)=>{const g=getCalendarRoutineGroup(id);if(!g)return '';const s=getCalendarRoutineGroupSummary(g);const t=calendarRoutineGroupHasTime(g);
          return `<div class="calSummaryLine"><i class="calRtSw" style="background:${calRtColor(ix)}"></i><b>${escapeLife(getCalendarRoutineGroupName(g))}</b> · ${s.monthValue}월에 ${s.month.days}일${t&&s.month.totalMinutes?` · ${formatCalendarSummaryDuration(s.month.totalMinutes)}`:''}</div>`;}).join('')+`<div class="calRtMulti">점 색깔을 보면 그날 어떤 루틴을 했는지 알 수 있어요</div>`;
        sum.classList.remove('hide');
      }
      const clear=document.getElementById('calendarSearchClear');if(clear)clear.classList.toggle('hide',!calendarSearchText.trim()&&!calRtIds.length);
    }catch(e){}
    return r;
  };
  try{renderCalendarSearchControls();}catch(e){}
})();

/* TODAY 첫 카드(시안) */

function renderTodayHero(){
  const front=document.getElementById('todayHealthFront');if(!front)return;
  let el=document.getElementById('tdHero');if(!el){el=document.createElement('div');el.id='tdHero';el.className='tdHero';const first=front.querySelector(':scope>.section');if(first)first.after(el);else front.prepend(el);}
  const h=new Date().getHours();
  /* 인사는 시계가 아니라 지금 시간대(설정한 시간대 기준)를 따름 (2026-11-19) */
  const HI_BY_BLOCK={dawn:['star','고요한 새벽이에요'],breakfast:['sun','반가운 아침이에요'],morning:['leaf','산뜻한 오전이에요'],lunch:['bowl','맛있는 점심시간이에요'],afternoon:['coffee','오후도 천천히 가요'],evening:['home','편안한 저녁이에요'],night:['moon','밤이 깊었네요']};
  let hi=null;try{hi=(typeof thHelloNow==='function'&&thHelloNow())||HI_BY_BLOCK[thBlockNow()];}catch(e){}
  if(!hi)hi=h<6?HI_BY_BLOCK.dawn:h<11?HI_BY_BLOCK.breakfast:h<14?HI_BY_BLOCK.lunch:h<18?HI_BY_BLOCK.afternoon:h<22?HI_BY_BLOCK.evening:HI_BY_BLOCK.night;
  const logs=(loadLifeLogs()[lifeLogKey()]||[]).filter(l=>l.completed||Number(l.duration)>0||Number(l.count)>0);
  const parts=[];try{const w=Number(state.waterMl||0);if(w)parts.push(`물 ${w.toLocaleString()}ml`);}catch(e){}
  const n=logs.length+parts.length;
  const sum=n?`오늘 남긴 기록 ${logs.length}개${parts.length?' · '+parts.join(' · '):''}`:'아직 기록이 없어요. 하나만 가볍게 시작해 볼까요?';
  const bid=thBlockNow(),b=lifeBlockDefs().find(x=>x.id===bid)||{name:''};
  const LB_SUB={dawn:'새벽',breakfast:'기상 후',morning:'오전',lunch:'점심',afternoon:'오후',evening:'저녁',night:'잠들기 전'};
  const sec=document.querySelector(`#lifeGuide>[data-lbid="${bid}"]`);
  const rows=sec?[...sec.querySelectorAll('.lifeRoutine[data-routine-id]')]:[];
  const rt=loadLifeRoutines();let done=0,next=null;
  const items=rows.map(row=>{const id=row.dataset.routineId,dn=!!row.querySelector('.lifeCheck.done');if(dn)done++;const r=rt.find(x=>x.id===id)||{};if(!dn&&!next)next={id,r};return {id,dn,r};});
  const pills=items.filter(x=>!next||x.id!==next.id).map(({id,dn,r})=>`<button type="button" class="${dn?'done':''}" onclick="handleRoutineRowTap(null,'${id}')"><i>${dn?'✓':''}</i>${escapeLife(String(r.name||''))}</button>`).join('');
  const nextHtml=next?`<button type="button" class="thNext" onclick="handleRoutineRowTap(null,'${next.id}')"><span class="thNextIco lbPkIco">${escapeLife(String(next.r.icon||''))}</span><span class="thNextTx"><small>다음 할 일</small><b>${escapeLife(String(next.r.name||''))}</b></span><span class="thNextChk" aria-hidden="true"></span></button>`:`<div class="thAllDone"><span>✓</span>이 시간대는 다 했어요</div>`;
  el.innerHTML=`<div class="thTop"><span class="thIco">${appIconSvg(hi[0])}</span><div><div class="thHi">${hi[1]}</div><div class="thSum">${sum}</div></div></div>
    ${rows.length?`<div class="thNow"><div class="thNowHead"><b>지금은 ${escapeLife(LB_SUB[bid]||b.name)}</b><span>${LB_SUB[bid]?escapeLife(b.name):''}</span><em>${done}/${rows.length}</em></div>${nextHtml}${pills?`<div class="lbPeek thRest">${pills}</div>`:''}</div>`:''}`;
}
(function(){const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);try{renderTodayHero();}catch(e){}return r;};try{renderTodayHero();}catch(e){}})();
/* ===== 상자 제목 오른쪽 + 버튼 (2026-11-13) ===== */
const SEC_ADD={'DAILY CARE':['매일 챙길 항목 추가',()=>openDailyCareItemEditor('')],'FREE TIME':['여유 활동 추가',()=>openRoutineModal(null,'free')],'PROJECTS':['프로젝트 추가',()=>openProject(null)],'QUICK LOG':['한 줄 기록 항목 추가',()=>openOneOffRecordEditor('')]};
function secAddRun(k){try{SEC_ADD[k][1]();}catch(e){console.warn(e);}}
function addSecAdds(){
  document.querySelectorAll('#viewToday .lifeBlockTitle').forEach(t=>{
    const key=(t.firstChild&&t.firstChild.nodeType===3?t.firstChild.textContent:t.textContent).trim();
    if(!SEC_ADD[key])return;const head=t.closest('.lifeBlockHead');if(!head||head.querySelector('.secAdd'))return;
    head.classList.add('hasAdd');
    head.insertAdjacentHTML('beforeend',`<div class="secAddWrap"><button type="button" class="secAdd" aria-label="${SEC_ADD[key][0]}" title="${SEC_ADD[key][0]}" onclick="secAddRun('${key}')"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></div>`);
  });
  const head=document.querySelector('#projectBlock .lifeBlockHead .secAddWrap'),all=document.getElementById('pjAllBtn');
  if(head&&all&&all.parentElement!==head)head.prepend(all);
  const foot=document.querySelector('#projectBlock .projectFoot');
  if(foot){foot.querySelectorAll('.lifeMiniBtn').forEach(b=>{if(/프로젝트/.test(b.textContent))b.style.display='none';});foot.classList.toggle('empty',![...foot.children].some(c=>c.style.display!=='none'&&!c.classList.contains('hide')));}
}
(function(){const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);try{addSecAdds();}catch(e){}return r;};try{addSecAdds();}catch(e){}})();
/* 단백질 버튼: 예전 기본값(−5 −10 +10 +20)을 그대로 쓰는 경우에만 −5 +5로 한 번 바꿈. 직접 바꾼 값은 건드리지 않음 */
(function(){try{
  const FLAG='proteinQuick55_v1';if(localStorage.getItem(FLAG))return;
  const raw=localStorage.getItem(DAILY_CARE_DEFS_KEY);
  if(raw){const defs=JSON.parse(raw);const p=Array.isArray(defs)?defs.find(d=>d&&d.id==='protein'):null;
    if(p&&Array.isArray(p.quickValues)&&p.quickValues.join(',')==='-5,-10,10,20'){p.quickValues=[-5,5];localStorage.setItem(DAILY_CARE_DEFS_KEY,JSON.stringify(defs));}}
  localStorage.setItem(FLAG,'1');
  try{update();}catch(e){}
}catch(e){}})();
/* ===== 단계별 추가 (로그온리에서 가져옴, 2026-11-13) ===== */
const OB_CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function obIcon(n){try{return appIconSvg(n)||'';}catch(e){return '';}}
/* ===== 루틴 추가: 단계별(토스식) — 새로 만들 때만. 수정은 기존 한 화면 =====
   원칙: 추천 항목은 2번 탭, 직접 만들어도 최대 3단계, 언제든 '바로 추가', 세부 옵션은 '자세히 설정' */
const RW_PRESETS=[
  {name:'물 한 잔',ic:'drop',type:'check'},{name:'영양제',ic:'pill',type:'check'},{name:'양치',ic:'tooth',type:'check'},
  {name:'스트레칭',ic:'pulse',type:'time',target:10},{name:'산책',ic:'shoe',type:'time',target:20},{name:'독서',ic:'book',type:'time',target:30},
  {name:'명상',ic:'wind',type:'time',target:5},{name:'일기 쓰기',ic:'pencil',type:'check'},{name:'정리정돈',ic:'sparkle',type:'check'},
  {name:'외국어 공부',ic:'speak',type:'time',target:20},{name:'샤워',ic:'shower',type:'check'},{name:'일찍 자기',ic:'bed',type:'check'}
];
const RW_FREE_PRESETS=[
  {name:'독서',ic:'book',type:'time'},{name:'산책',ic:'shoe',type:'time'},{name:'운동',ic:'dumbbell',type:'check'},{name:'음악 듣기',ic:'music',type:'check'},
  {name:'그림 그리기',ic:'palette',type:'time'},{name:'게임',ic:'gamepad',type:'time'},{name:'영화·드라마',ic:'cinema',type:'check'},{name:'자전거',ic:'bike',type:'time'},{name:'그냥 쉬기',ic:'cloud',type:'check'}
];
const RW_ICON_WORDS=[[/물|수분/,'drop'],[/약|영양|비타민/,'pill'],[/책|독서|읽/,'book'],[/걷|산책/,'shoe'],[/스트레칭|요가/,'pulse'],[/운동|헬스|근력|스쿼트|푸시업|플랭크|런지/,'dumbbell'],[/폴/,'poledance'],
  [/명상|호흡/,'wind'],[/일기|메모|쓰기|글/,'pencil'],[/양치|치실/,'tooth'],[/잠|수면|취침/,'bed'],[/커피/,'coffee'],[/청소|정리/,'sparkle'],[/밥|식사|아침|점심|저녁/,'bowl'],
  [/영어|외국어|말하기|회화/,'speak'],[/공부|업무|일하기|코딩/,'laptop'],[/샤워|목욕/,'shower'],[/세안|스킨|팩/,'facecare'],[/음악|노래|피아노|기타/,'music'],[/그림|드로잉/,'palette'],
  [/자전거/,'bike'],[/게임/,'gamepad'],[/영화|드라마/,'cinema'],[/사진/,'camera'],[/강아지|고양이|산책시키/,'paw'],[/과일|사과/,'apple'],[/채소|샐러드/,'salad'],[/뜨개/,'yarn'],[/휴식|쉬기/,'cloud'],[/전화|연락/,'phone']];
function rwGuessIcon(name){const n=String(name||'');for(const [re,ic] of RW_ICON_WORDS)if(re.test(n)&&APP_ICON_MAP[ic])return ic;return 'star';}
const RW_TYPES=[
  {id:'check',ic:'star',name:'체크',desc:'했는지만 톡 표시',ex:'영양제 ✓'},
  {id:'time',ic:'timer',name:'시간',desc:'몇 분 했는지 기록 (타이머 가능)',ex:'스트레칭 12분'},
  {id:'count',ic:'pulse',name:'횟수·개수',desc:'몇 번, 몇 개 했는지',ex:'스쿼트 30 / 50회'},
  {id:'free',ic:'pencil',name:'메모',desc:'짧은 글로 남기기',ex:'점심: 샐러드'}
];
const RW_DAYS=[[1,'월'],[2,'화'],[3,'수'],[4,'목'],[5,'금'],[6,'토'],[0,'일']];
let rw=null;
function rwOpen(block){
  const isFree=block==='free';
  rw={step:0,isFree,block:isFree?'free':(block||'morning'),name:'',ic:'',type:'check',target:'',unit:'',rec:'daily',days:[1,2,3,4,5],fromPreset:false};
  let el=document.getElementById('rwRoot');
  if(!el){el=document.createElement('div');el.id='rwRoot';el.innerHTML=`<div class="obTop"><button type="button" class="obBack" onclick="rwBack()" aria-label="이전"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><div class="obBar"><i id="rwBar"></i></div><button type="button" class="obSkip" onclick="rwClose()">닫기</button></div><div class="obBody" id="rwBody"></div><div class="obFoot" id="rwFoot"></div>`;document.body.appendChild(el);}
  el.classList.remove('hide');rwRender();
}
function rwClose(){document.getElementById('rwRoot')?.classList.add('hide');rw=null;}
function rwSteps(){return rw.isFree?['name','type']:(rw.fromPreset?['name','when']:['name','type','when']);}
function rwBack(){if(!rw)return;if(rw.step===0){rwClose();return;}rw.step--;if(rw.step===0)rw.fromPreset=false;rwRender();}
function rwNext(){
  if(!rw)return;const st=rwSteps();
  if(st[rw.step]==='name'){const v=(document.getElementById('rwName')?.value||'').trim();if(!v){document.getElementById('rwName')?.focus();return;}rw.name=v;if(!rw.ic)rw.ic=rwGuessIcon(v);}
  if(rw.step>=st.length-1){rwSave();return;}
  rw.step++;rwRender();
}
function rwPick(i){
  const list=rw.isFree?RW_FREE_PRESETS:RW_PRESETS,p=list[i];if(!p)return;
  Object.assign(rw,{name:p.name,ic:p.ic,type:p.type,target:p.target||'',unit:'',fromPreset:true});
  if(rw.isFree){rwSave();return;}
  rw.step=1;rwRender();
}
function rwQuick(){ /* 이름만 쓰고 바로 추가: 체크 · 매일 */
  const v=(document.getElementById('rwName')?.value||'').trim();if(!v){document.getElementById('rwName')?.focus();return;}
  Object.assign(rw,{name:v,ic:rw.ic||rwGuessIcon(v)});rwSave();
}
function rwDetail(){ /* 세부 옵션은 기존 편집 화면에서 */
  const v=(document.getElementById('rwName')?.value||rw.name||'').trim();const b=rw.block;const snap={...rw,name:v};rwClose();
  window.__lgDirect=1;try{openRoutineModal(null,b);}finally{window.__lgDirect=0;}
  if(snap.name){document.getElementById('rName').value=snap.name;document.getElementById('rIcon').value=`⟪${snap.ic||rwGuessIcon(snap.name)}⟫`;try{document.getElementById('rIcon').dispatchEvent(new Event('input'));}catch(e){}}
}
function rwSet(k,v){rw[k]=v;const y=document.getElementById('rwBody').scrollTop;rwRender();document.getElementById('rwBody').scrollTop=y;}
function rwDay(d){const i=rw.days.indexOf(d);if(i>=0)rw.days.splice(i,1);else rw.days.push(d);rwRender();}
function rwRender(){
  const st=rwSteps(),key=st[rw.step],body=document.getElementById('rwBody'),foot=document.getElementById('rwFoot');
  document.getElementById('rwBar').style.width=`${Math.round((rw.step+1)/st.length*100)}%`;
  let h='',f='';
  const kind=rw.isFree?'FREE TIME':'루틴';
  if(key==='name'){
    const list=rw.isFree?RW_FREE_PRESETS:RW_PRESETS;const have=new Set(loadLifeRoutines().map(r=>String(r.name).trim()));
    h=`<h1 class="obTitle">어떤 ${rw.isFree?'활동':'루틴'}을\n추가할까요?</h1><p class="obSub">${rw.isFree?'여유 있을 때 고르는 활동이에요.':'추천에서 고르거나 직접 써 주세요.'}</p>
      <input id="rwName" class="rwInput" maxlength="30" placeholder="직접 입력 (예: ${rw.isFree?'뜨개질':'영어 단어 10개'})" value="${escapeLife(rw.name)}" oninput="rw.name=this.value;rw.ic='';rwIcoPreview()" onkeydown="if(event.key==='Enter'){event.preventDefault();rwNext();}">
      <div id="rwIcoPreview" class="rwIcoPreview"></div>
      <div class="obGroup">추천</div><div class="rwChips">${list.map((p,i)=>have.has(p.name)?'':`<button type="button" class="rwChip" onclick="rwPick(${i})"><span class="obPvIc">${obIcon(p.ic)}</span>${p.name}${p.target?` <small>${p.target}분</small>`:''}</button>`).join('')}</div>`;
    f=`<button type="button" class="obBtn" onclick="rwNext()">다음</button><div class="obNote"><button type="button" class="obLink" onclick="rwQuick()">이름만으로 바로 추가</button> · <button type="button" class="obLink" onclick="rwDetail()">자세히 설정</button></div>`;
  }else if(key==='type'){
    h=`<h1 class="obTitle">어떻게 기록할까요?</h1><p class="obSub">${escapeLife(rw.name)}</p><div class="obList">`+
      RW_TYPES.filter(t=>!rw.isFree||t.id==='check'||t.id==='time').map(t=>`<div class="obItem${rw.type===t.id?' on':''}" role="button" tabindex="0" onclick="rwSet('type','${t.id}')"><span class="obIco">${obIcon(t.ic)}</span><span class="obTxt"><div class="obName">${t.name}</div><div class="obDesc">${t.desc}</div><div class="obEx">예) ${t.ex}</div>
        ${!rw.isFree&&rw.type===t.id&&t.id==='time'?`<div class="rwInline" onclick="event.stopPropagation()">목표 <input type="number" inputmode="numeric" min="1" value="${escapeLife(rw.target)}" placeholder="없음" oninput="rw.target=this.value"> 분</div>`:''}
        ${rw.type===t.id&&t.id==='count'?`<div class="rwInline" onclick="event.stopPropagation()">목표 <input type="number" inputmode="numeric" min="1" value="${escapeLife(rw.target)}" placeholder="30" oninput="rw.target=this.value"> <input class="rwUnit" maxlength="4" value="${escapeLife(rw.unit)}" placeholder="회" oninput="rw.unit=this.value"></div>`:''}
        </span><span class="obChk">${OB_CHECK}</span></div>`).join('')+`</div>`;
    f=`<button type="button" class="obBtn" onclick="rwNext()">${rw.isFree?'추가하기':'다음'}</button>`;
  }else{
    const blocks=lifeBlockDefs();
    h=`<h1 class="obTitle">언제 할까요?</h1><p class="obSub">${escapeLife(rw.name)}${rw.type==='time'&&rw.target?` · ${escapeLife(rw.target)}분`:''}</p>
      <div class="obGroup">시간대</div><div class="rwChips">${blocks.map(b=>`<button type="button" class="rwChip${rw.block===b.id?' on':''}" onclick="rwSet('block','${b.id}')">${escapeLife(b.name)} <small>${escapeLife(b.sub)}</small></button>`).join('')}</div>
      <div class="obGroup">반복</div><div class="rwChips"><button type="button" class="rwChip${rw.rec==='daily'?' on':''}" onclick="rwSet('rec','daily')">매일</button><button type="button" class="rwChip${rw.rec==='weekdays'?' on':''}" onclick="rwSet('rec','weekdays')">요일 고르기</button></div>
      ${rw.rec==='weekdays'?`<div class="rwDays">${RW_DAYS.map(([d,l])=>`<button type="button" class="${rw.days.includes(d)?'on':''}" onclick="rwDay(${d})">${l}</button>`).join('')}</div>`:''}
      <p class="obSub" style="margin-top:18px">격주·매달 같은 반복은 '자세히 설정'에서 할 수 있어요.</p>`;
    f=`<button type="button" class="obBtn" onclick="rwNext()">추가하기</button><div class="obNote"><button type="button" class="obLink" onclick="rwDetail()">자세히 설정</button></div>`;
  }
  body.innerHTML=`<div class="obPane">${h}</div>`;foot.innerHTML=f;
  if(key==='name'){rwIcoPreview();setTimeout(()=>{const i=document.getElementById('rwName');if(i&&rw&&!rw.name)i.focus();},50);}
}
function rwIcoPreview(){const el=document.getElementById('rwIcoPreview');if(!el)return;const n=(rw.name||'').trim();el.innerHTML=n?`<span class="obPvIc">${obIcon(rw.ic||rwGuessIcon(n))}</span> 아이콘은 이름을 보고 골랐어요`:'';}
function rwSave(){
  const r=rw;if(!r||!r.name)return;
  if(!r.isFree&&r.rec==='weekdays'&&!r.days.length){r.rec='daily';}
  rwClose();
  RW_ORIG_OPEN(null,r.block);
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.value=v;};
  set('rName',r.name);set('rIcon',`⟪${r.ic||rwGuessIcon(r.name)}⟫`);
  set('rType',r.type);set('rBlock',r.block);
  set('rRecurrence',r.isFree?'free':r.rec);
  document.querySelectorAll('input[name="rDay"]').forEach(x=>x.checked=r.rec==='weekdays'&&r.days.includes(Number(x.value)));
  set('rTarget',r.type==='time'?(r.target||''):'');set('rCountTarget',r.type==='count'?(r.target||''):'');set('rCountUnit',r.type==='count'?(r.unit||'회'):'');
  try{toggleRoutineDays();toggleRoutineTypeFields();}catch(e){}
  saveRoutineFromModal();
  try{appToast?appToast(`'${r.name}' 추가했어요`):null;}catch(e){}
}
const RW_ORIG_OPEN=openRoutineModal;
openRoutineModal=function(id,block){if(!id&&!window.__lgDirect){rwOpen(block);return;}return RW_ORIG_OPEN.apply(this,arguments);};
/* ===== 단계별 추가 (공개용): DAILY CARE · QUICK LOG · 프로젝트 · 책 ===== */
const SW_ORIG={dc:openDailyCareItemEditor,ql:openOneOffRecordEditor,pj:openProject,bk:openBookModal};
const SW_BACK_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
let sw=null;
function swEsc(v){return escapeLife(String(v??''));}
function swIco(name,fallback){const g=rwGuessIcon(name);if(g!=='star')return g;const n=String(name||'');
  if(/체중|몸무게/.test(n))return 'scale';if(/걸음/.test(n))return 'shoe';if(/술|음주|맥주|와인/.test(n))return 'cup';if(/간식|과자/.test(n))return 'cookie';if(/기분|감정/.test(n))return 'smile';if(/두통|아픔|통증/.test(n))return 'alert';
  return fallback||'star';}
function swOpen(kind,init){
  sw={kind,step:0,d:Object.assign({},init||{})};
  let el=document.getElementById('swRoot');
  if(!el){el=document.createElement('div');el.id='swRoot';el.innerHTML=`<div class="obTop"><button type="button" class="obBack" onclick="swBack()" aria-label="이전">${SW_BACK_SVG}</button><div class="obBar"><i id="swBar"></i></div><button type="button" class="obSkip" onclick="swClose()">닫기</button></div><div class="obBody" id="swBody"></div><div class="obFoot" id="swFoot"></div>`;document.body.appendChild(el);}
  el.classList.remove('hide');swRender();
}
function swClose(){document.getElementById('swRoot')?.classList.add('hide');sw=null;}
function swBack(){if(!sw)return;if(sw.step===0){swClose();return;}sw.step--;swRender();}
function swSet(k,v){sw.d[k]=v;const b=document.getElementById('swBody'),y=b?b.scrollTop:0;swRender();if(b)b.scrollTop=y;}
function swNext(){
  if(!sw)return;const def=SW_DEFS[sw.kind],st=def.steps(sw.d),cur=st[sw.step];
  if(cur.check&&!cur.check(sw.d))return;
  if(sw.step>=st.length-1){const k=sw.kind,d={...sw.d};swClose();Promise.resolve(def.save(d)).catch(e=>console.warn(e));return;}
  sw.step++;swRender();
}
function swPreset(i){const def=SW_DEFS[sw.kind];const p=def.presets()[i];if(!p)return;Object.assign(sw.d,p,{preset:true});if(def.afterPreset){sw.step=def.afterPreset(sw.d);}else sw.step++;swRender();}
function swDetail(){const def=SW_DEFS[sw.kind],d={...sw.d};const n=document.getElementById('swName');if(n)d.name=n.value.trim();swClose();def.detail(d);}
function swNameStep(o){
  return {check:d=>{const v=(document.getElementById('swName')?.value||'').trim();if(!v){document.getElementById('swName')?.focus();return false;}d.name=v;if(!d.ic||!d.preset)d.ic=swIco(v,o.icon);return true;},
    render:d=>{const ps=o.presets?o.presets():[];
      return {h:`<h1 class="obTitle">${o.title}</h1><p class="obSub">${o.sub}</p>
        <input id="swName" class="rwInput" maxlength="30" placeholder="${o.ph}" value="${swEsc(d.name)}" oninput="sw.d.name=this.value;sw.d.preset=false" onkeydown="if(event.key==='Enter'){event.preventDefault();swNext();}">
        ${o.extra?o.extra(d):''}
        ${ps.length?`<div class="obGroup">추천</div><div class="rwChips">${ps.map((p,i)=>p.hide?'':`<button type="button" class="rwChip" onclick="swPreset(${i})"><span class="obPvIc">${obIcon(p.ic)}</span>${swEsc(p.name)}${p.tag?` <small>${swEsc(p.tag)}</small>`:''}</button>`).join('')}</div>`:''}`,
        f:`<button type="button" class="obBtn" onclick="swNext()">다음</button>${o.detail!==false?`<div class="obNote"><button type="button" class="obLink" onclick="swDetail()">자세히 설정</button></div>`:''}`};},focus:'swName'};
}
function swPickStep(o){
  return {render:d=>({h:`<h1 class="obTitle">${o.title}</h1><p class="obSub">${swEsc(d.name)}</p><div class="obList">`+
      o.items(d).map(t=>`<div class="obItem${d[o.key]===t.id?' on':''}" role="button" tabindex="0" onclick="swSet('${o.key}','${t.id}')"><span class="obIco">${obIcon(t.ic)}</span><span class="obTxt"><div class="obName">${t.name}</div><div class="obDesc">${t.desc}</div>${t.ex?`<div class="obEx">예) ${t.ex}</div>`:''}${d[o.key]===t.id&&t.more?`<div onclick="event.stopPropagation()">${t.more(d)}</div>`:''}</span><span class="obChk">${OB_CHECK}</span></div>`).join('')+`</div>`,
    f:`<button type="button" class="obBtn" onclick="swNext()">${o.last?'추가하기':'다음'}</button>`}),
    check:o.check};
}
function swInline(label,key,ph,unit,num){return `<div class="rwInline">${label} <input ${num!==false?'type="number" inputmode="decimal" min="0" step="any"':'maxlength="6" class="rwUnit"'} value="${swEsc(sw.d[key])}" placeholder="${ph}" oninput="sw.d['${key}']=this.value"> ${unit||''}</div>`;}
const SW_DEFS={
  dc:{
    presets:()=>{const have=new Set(loadDailyCareDefinitions().filter(x=>x.enabled!==false).map(x=>String(x.name).trim()));return [
      {name:'커피',ic:'coffee',type:'cumulative',unit:'잔',target:'',step:1,tag:'잔'},{name:'체중',ic:'scale',type:'numeric',unit:'kg',target:'',tag:'kg'},
      {name:'걸음 수',ic:'shoe',type:'numeric',unit:'걸음',target:6000,tag:'걸음'},{name:'영양제',ic:'pill',type:'cumulative',unit:'개',target:1,step:1,tag:'개'},
      {name:'낮잠',ic:'bed',type:'duration',target:'',tag:'시간'},{name:'스트레칭',ic:'yoga',type:'cumulative',unit:'분',target:10,step:5,tag:'분'}
    ].map(p=>({...p,hide:have.has(p.name)}));},
    afterPreset:()=>2,
    steps:d=>[
      swNameStep({title:'매일 챙길 것을\n추가할까요?',sub:'매일 한눈에 보는 기록이에요.',ph:'직접 입력 (예: 커피, 체중)',presets:()=>SW_DEFS.dc.presets(),icon:'sparkle'}),
      swPickStep({title:'어떻게 기록할까요?',key:'type',items:()=>[
        {id:'cumulative',ic:'drop',name:'더해 가며 기록',desc:'버튼을 눌러 조금씩 더해요',ex:'커피 2잔, 물 1,200ml'},
        {id:'numeric',ic:'scale',name:'숫자 하나 기록',desc:'그날의 값을 한 번 적어요',ex:'체중 52.3kg, 걸음 8,000걸음'},
        {id:'duration',ic:'bed',name:'시작~끝 시간',desc:'시작과 끝을 눌러 시간을 재요',ex:'낮잠 40분'}],
        check:d=>{if(!d.type)d.type='cumulative';return true;}}),
      {render:d=>{const t=d.type||'cumulative';
        const body=t==='duration'
          ?`<div class="obGroup">하루 목표 (선택)</div>${swInline('목표','target','없음','분')}<p class="obSub" style="margin-top:14px">TODAY 카드에서 시작·끝을 누르면 시간이 기록돼요.</p>`
          :`<div class="obGroup">단위</div>${swInline('','unit',t==='numeric'?'kg':'잔','',false)}
            <div class="obGroup">하루 목표 (선택)</div>${swInline('목표','target','없음',swEsc(d.unit||''))}
            ${t==='cumulative'?`<div class="obGroup">한 번 누를 때 더할 양</div>${swInline('','step','1',swEsc(d.unit||''))}`:''}`;
        return {h:`<h1 class="obTitle">조금만 정해 볼까요?</h1><p class="obSub">${swEsc(d.name)} · 나중에 언제든 바꿀 수 있어요.</p>${body}`,
          f:`<button type="button" class="obBtn" onclick="swNext()">추가하기</button><div class="obNote"><button type="button" class="obLink" onclick="swDetail()">자세히 설정</button></div>`};},
       check:d=>{if((d.type||'cumulative')!=='duration'&&!String(d.unit||'').trim()){appAlert('단위를 적어 주세요. (예: 잔, kg)');return false;}return true;}}
    ],
    fill:d=>{window.__lgDirect=1;try{openDailyCareItemEditor('');}finally{window.__lgDirect=0;}const set=(id,v)=>{const el=document.getElementById(id);if(el)el.value=v;};
      set('dailyCareEditName',d.name||'');set('dailyCareEditIcon',`⟪${d.ic||swIco(d.name,'sparkle')}⟫`);
      if(d.type){set('dailyCareEditType',d.type);try{updateDailyCareEditorFields();}catch(e){}}
      if(d.type==='duration'){const m=Number(d.target)||0;set('dailyCareDurationGoalHours',m?Math.floor(m/60):'');set('dailyCareDurationGoalMinutes',m?m%60:'');}
      else{set('dailyCareEditUnit',d.unit||'');set('dailyCareEditTarget',d.target||'');const st=Math.abs(Number(d.step)||1);set('dailyCareQuickValues',d.type==='cumulative'?`-${st}, +${st}`:'');}},
    save:d=>{SW_DEFS.dc.fill(d);saveDailyCareItemEditor();if(document.getElementById('dailyCareItemModal')?.classList.contains('hide'))appToast(`'${d.name}' 추가했어요`);},
    detail:d=>{SW_DEFS.dc.fill(d);}
  },
  ql:{
    presets:()=>{const have=new Set(loadOneOffDefinitions().map(x=>String(x.name).trim()));return [
      {name:'몸무게',ic:'scale',type:'numeric',unit:'kg'},{name:'간식',ic:'cookie',type:'meal',asMeal:true},{name:'야식',ic:'bowl',type:'meal',asMeal:true},
      {name:'음주',ic:'cup',type:'check'},{name:'두통',ic:'alert',type:'check'},{name:'기분',ic:'smile',type:'mood'}
    ].map(p=>({...p,hide:have.has(p.name)}));},
    afterPreset:null,
    steps:d=>[
      swNameStep({title:'필요할 때 남길 기록을\n추가할까요?',sub:'매일은 아니고, 생길 때만 한 줄 남겨요.',ph:'직접 입력 (예: 야식, 몸무게)',presets:()=>SW_DEFS.ql.presets(),icon:'pencil'}),
      swPickStep({title:'어떻게 기록할까요?',key:'type',last:true,items:()=>[
        {id:'check',ic:'star',name:'했는지만',desc:'톡 눌러서 표시해요',ex:'음주 ✓'},
        {id:'numeric',ic:'scale',name:'숫자',desc:'값을 적어요',ex:'몸무게 52.3kg',more:d=>swInline('단위','unit','kg','',false)},
        {id:'meal',ic:'pencil',name:'메모',desc:'짧은 글로 남겨요',ex:'간식: 쿠키 2개'},
        {id:'mood',ic:'smile',name:'상태',desc:'1~5단계로 고르고 메모도 남겨요',ex:'두통 3단계'},
        {id:'count',ic:'pulse',name:'횟수',desc:'누를 때마다 +1',ex:'물 마시기 3회'},
        {id:'time',ic:'timer',name:'시간',desc:'타이머로 재거나 몇 분 했는지 적어요',ex:'산책 25분'}],
        check:d=>{if(!d.type)d.type='check';if(d.type==='numeric'&&!String(d.unit||'').trim()){appAlert('단위를 적어 주세요. (예: kg)');return false;}return true;}})
    ],
    fill:d=>{window.__lgDirect=1;try{openOneOffRecordEditor('');}finally{window.__lgDirect=0;}const set=(id,v)=>{const el=document.getElementById(id);if(el)el.value=v;};
      set('oneOffEditName',d.name||'');set('oneOffEditIcon',`⟪${d.ic||swIco(d.name,'pencil')}⟫`);if(d.type)set('oneOffEditType',d.type);set('oneOffEditUnit',d.unit||'');
      const am=document.getElementById('oneOffAsMeal');if(am)am.checked=!!d.asMeal;try{updateOneOffEditorFields();}catch(e){}},
    save:d=>{SW_DEFS.ql.fill(d);saveOneOffRecordEditor();try{renderOneOffQuick();}catch(e){}if(document.getElementById('oneOffRecordModal')?.classList.contains('hide'))appToast(`'${d.name}' 추가했어요`);},
    detail:d=>{SW_DEFS.ql.fill(d);}
  },
  pj:{
    presets:()=>[],
    steps:d=>[
      swNameStep({title:'어떤 일을\n진행하고 있나요?',sub:'끝날 때까지 TODAY에서 챙겨 볼 수 있어요.',ph:'예: 이사 준비, 자격증 공부',icon:'calendar'}),
      {render:d=>{const c=d.dueMode||'none';const chip=(k,l)=>`<button type="button" class="rwChip${c===k?' on':''}" onclick="swSet('dueMode','${k}')">${l}</button>`;
        return {h:`<h1 class="obTitle">언제까지 할까요?</h1><p class="obSub">${swEsc(d.name)} · 마감이 없어도 괜찮아요.</p>
          <div class="rwChips">${chip('none','정하지 않기')}${chip('week','이번 주')}${chip('month','이번 달')}${chip('pick','날짜 고르기')}</div>
          ${c==='pick'?`<input type="date" class="rwInput" style="margin-top:14px" value="${swEsc(d.due||'')}" oninput="sw.d.due=this.value">`:''}`,
          f:`<button type="button" class="obBtn" onclick="swNext()">다음</button>`};},
       check:d=>{const c=d.dueMode||'none',t=new Date();
         if(c==='none')d.due='';
         else if(c==='week'){const x=new Date(t);x.setDate(t.getDate()+((7-t.getDay())%7));d.due=x.toLocaleDateString('sv-SE');}
         else if(c==='month'){d.due=new Date(t.getFullYear(),t.getMonth()+1,0).toLocaleDateString('sv-SE');}
         else if(!d.due){appAlert('날짜를 골라 주세요.');return false;}
         return true;}},
      {render:d=>({h:`<h1 class="obTitle">첫 할 일을\n적어 볼까요?</h1><p class="obSub">한 줄에 하나씩 적어요. 비워 두고 나중에 적어도 돼요.</p>
          <textarea id="swTasks" class="rwInput swArea" rows="5" placeholder="예: 견적 받기&#10;짐 정리하기" oninput="sw.d.tasks=this.value">${swEsc(d.tasks||'')}</textarea>`,
         f:`<button type="button" class="obBtn" onclick="swNext()">추가하기</button>`})}
    ],
    fill:d=>{SW_ORIG.pj(null);document.getElementById('pjName').value=d.name||'';document.getElementById('pjDue').value=d.due||'';try{pjDateSync();}catch(e){}
      String(d.tasks||'').split('\n').map(x=>x.trim()).filter(Boolean).forEach((t,i)=>pjDraft.tasks.push({id:'t'+Date.now().toString(36)+i+Math.random().toString(36).slice(2,5),text:t,done:false}));
      try{pjRenderTasks();pjRenderSeg();}catch(e){}},
    save:d=>{SW_DEFS.pj.fill(d);pjSave();if(document.getElementById('projectModal')?.classList.contains('hide'))appToast(`'${d.name}' 추가했어요`);},
    detail:d=>{SW_DEFS.pj.fill(d);}
  },
  bk:{
    presets:()=>[],
    steps:d=>[
      swNameStep({title:'어떤 책을\n추가할까요?',sub:'제목만 적어도 돼요.',ph:'책 제목',icon:'book',
        extra:d=>`<input class="rwInput" style="margin-top:10px" maxlength="40" placeholder="저자 (선택)" value="${swEsc(d.author||'')}" oninput="sw.d.author=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();swNext();}">`}),
      swPickStep({title:'지금 어떤 상태인가요?',key:'status',last:true,items:()=>[
        {id:'읽고싶어',ic:'heart',name:'읽고 싶어요',desc:'담아 두고 나중에 읽어요'},
        {id:'읽고있어',ic:'book',name:'읽고 있어요',desc:'오늘부터 읽는 중으로 표시해요'},
        {id:'완독',ic:'star',name:'다 읽었어요',desc:'오늘 다 읽은 책으로 기록해요'}],
        check:d=>{if(!d.status)d.status='읽고싶어';return true;}})
    ],
    fill:async d=>{await SW_ORIG.bk();const set=(id,v)=>{const el=document.getElementById(id);if(el)el.value=v;};
      set('bookTitle',d.name||'');set('bookAuthor',d.author||'');if(d.status){set('bookStatus',d.status);try{autoFillBookReadingDates();}catch(e){}}},
    save:async d=>{await SW_DEFS.bk.fill(d);await saveBook();if(document.getElementById('bookModal')?.classList.contains('hide'))appToast(`'${d.name}' 추가했어요`);},
    detail:d=>{SW_DEFS.bk.fill(d);}
  }
};
function swRender(){
  const def=SW_DEFS[sw.kind],st=def.steps(sw.d),cur=st[sw.step];
  document.getElementById('swBar').style.width=`${Math.round((sw.step+1)/st.length*100)}%`;
  const r=cur.render(sw.d);
  document.getElementById('swBody').innerHTML=`<div class="obPane">${r.h}</div>`;document.getElementById('swFoot').innerHTML=r.f;
  if(cur.focus)setTimeout(()=>{const i=document.getElementById(cur.focus);if(i&&!sw?.d.name)i.focus();},50);
}
openDailyCareItemEditor=function(id){if(!id&&!window.__lgDirect)return swOpen('dc');return SW_ORIG.dc.apply(this,arguments);};
openOneOffRecordEditor=function(id){if(!id&&!window.__lgDirect)return swOpen('ql');return SW_ORIG.ql.apply(this,arguments);};
openProject=function(id){if(!id)return swOpen('pj');return SW_ORIG.pj.apply(this,arguments);};
/* ===== 이전 기록 칩: 입력칸 바로 아래에 자주·최근 기록 (식사·자유 메모·간식·QUICK LOG 메모) 2026-11-13 ===== */
let rcState=null;
function rcAttach(o){ /* o:{input,items,textOf,counts,pick(i),more()} */
  const inp=o.input;if(!inp||!o.items.length)return;
  inp.parentElement.querySelector('.rcBox')?.remove();
  const box=document.createElement('div');box.className='rcBox';inp.insertAdjacentElement('afterend',box);
  rcState=o;o.box=box;o.order=rcRank(o.items,o.textOf,o.counts||new Map());
  inp.addEventListener('input',rcRender);rcRender();
}
function rcRender(){
  const o=rcState;if(!o||!o.box.isConnected)return;
  let q=String(o.input.value||'').trim().toLowerCase();
  try{if(tplS&&!tplS.free)q='';}catch(e){}
  let ids=o.order;
  if(q)ids=o.items.map((x,i)=>i).filter(i=>{const t=o.textOf(o.items[i]).toLowerCase();return t.includes(q)&&t!==q;});
  const shown=ids.slice(0,4);
  if(!shown.length&&q){o.box.innerHTML='';return;}
  o.box.innerHTML=`<div class="rcHead">${q?'찾기':'이전 기록'}</div><div class="rcChips">`+
    shown.map(i=>`<button type="button" class="rcChip" onclick="rcPick(${i})">${escapeLife(o.textOf(o.items[i]))}</button>`).join('')+
    (o.more&&o.items.length>shown.length?`<button type="button" class="rcChip rcMore" onclick="rcState.more()">더 보기</button>`:'')+`</div>`;
}
function rcPick(i){const o=rcState;if(!o)return;o.pick(i);setTimeout(rcRender,0);}
function rcCountTexts(list){const m=new Map();list.forEach(t=>{t=String(t||'').trim();if(t)m.set(t,(m.get(t)||0)+1);});return m;}
/* 루틴 입력 시트: 식사·자유 메모·간식 */
(function(){
  const base=openRoutineInputSheet;
  openRoutineInputSheet=function(ctx){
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
  };
})();
/* QUICK LOG 기록 창: 같은 항목의 이전 메모 */
(function(){
  const base=openOneOffLog;
  openOneOffLog=function(defId,idx,dateKey){
    const r=base.apply(this,arguments);
    try{
      const memo=document.getElementById('olMemo');if(!memo)return r;
      memo.parentElement.querySelector('.rcBox')?.remove();
      const all=loadOneOffLogs(),texts=[],items=[],seen=new Set();
      Object.keys(all).sort().reverse().forEach(k=>(Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(x=>{if(!x||x.defId!==defId)return;const t=String(x.memo||'').trim();if(!t)return;texts.push(t);if(!seen.has(t)){seen.add(t);items.push(t);}}));
      if(!items.length)return r;
      rcAttach({input:memo,items,textOf:x=>x,counts:rcCountTexts(texts),
        pick:i=>{memo.value=items[i];memo.focus();},
        more:()=>{window._rcOl=true;openHistoryPicker(items,'이전 메모');}});
    }catch(e){console.warn(e);}
    return r;
  };
  const cp=choosePreviousRecord;
  choosePreviousRecord=function(i){
    if(window._rcOl&&!document.getElementById('oneOffLogModal')?.classList.contains('hide')){
      window._rcOl=false;const x=historyPickerItems[i];const m=document.getElementById('olMemo');if(m&&typeof x==='string'){m.value=x;m.focus();}closeHistoryPicker();setTimeout(rcRender,0);return;}
    window._rcOl=false;return cp.apply(this,arguments);
  };
})();
/* TODAY 맨 위: 사용자가 정한 시간대(자동 펼침 시간)를 따름 */

/* ===== TODAY 맨 위: 타이머가 돌고 있으면 '다음 할 일' 자리에 타이머 (2026-11-13) ===== */
function thTimerHTML(){
  const t=loadActivityTimer();if(!t||!t.startedAt)return '';
  const r=loadLifeRoutines().find(x=>x.id===t.routineId)||{};
  const clock=formatTimerElapsed(Math.max(0,(Date.now()-new Date(t.startedAt).getTime())/60000));
  return `<div class="thTimer"><div class="thTimerRow"><span class="thNextIco lbPkIco">⟪timer⟫</span><span class="thNextTx"><small>타이머 진행 중</small><b>${escapeLife(String(r.name||'활동'))}</b></span><b class="thClock" id="thClock">${clock}</b></div>
    <div class="thTimerBtns"><button type="button" onclick="cancelActivityTimer()">취소</button><button type="button" class="pri" onclick="stopActivityTimer()">종료하고 기록</button></div></div>`;
}
(function(){
  const base=renderTodayHero;
  renderTodayHero=function(){
    const r=base.apply(this,arguments);
    try{
      const el=document.getElementById('tdHero');if(!el)return r;const tm=thTimerHTML();
      document.body.classList.toggle('thTimerOn',!!tm);
      if(!tm)return r;
      const slot=el.querySelector('.thNext,.thAllDone');
      if(slot)slot.outerHTML=tm;
      else{const now=el.querySelector('.thNow');if(now)now.insertAdjacentHTML('beforeend',tm);else el.insertAdjacentHTML('beforeend',`<div class="thNow">${tm}</div>`);}
    }catch(e){console.warn(e);}
    return r;
  };
  const rb=renderActivityTimerBanner;
  renderActivityTimerBanner=function(){
    const r=rb.apply(this,arguments);
    try{
      const t=loadActivityTimer(),c=document.getElementById('thClock');
      if(t&&t.startedAt){if(c)c.textContent=formatTimerElapsed(Math.max(0,(Date.now()-new Date(t.startedAt).getTime())/60000));else if(document.getElementById('tdHero'))renderTodayHero();}
      else if(document.body.classList.contains('thTimerOn')&&document.getElementById('tdHero'))renderTodayHero();
    }catch(e){}
    return r;
  };
  /* 맨 위 상자가 보일 때는 아래쪽 떠 있는 캡슐을 숨김 */
  try{const io=new IntersectionObserver(es=>{es.forEach(e=>document.body.classList.toggle('thHeroSeen',e.isIntersecting));});
    const watch=()=>{const h=document.getElementById('tdHero');if(h&&!h._io){h._io=1;io.observe(h);}};watch();const g2=renderLifeGuide;renderLifeGuide=function(){const r=g2.apply(this,arguments);try{watch();}catch(e){}return r;};}catch(e){}
})();
/* ===== 기록 틀: 자유 기록 루틴을 칸으로 나눠 쉽게 입력 (2026-11-13) =====
   저장은 지금과 같은 한 줄 글 (예: PT 17:00-18:00 | 상체 · 바이시클크런치) → 달력·기록·검색 그대로 */
let TPL_TA='routineInputValue';
/* 기록 틀 대상: 루틴(id) 또는 QUICK LOG('ol:'+항목 id) */
function tplItemName(rid){rid=String(rid);if(rid==='ol:snack')return '간식';if(rid.startsWith('ol:')){const d=loadOneOffDefinitions().find(x=>x.id===rid.slice(3));return d?d.name:'';}const r=loadLifeRoutines().find(x=>x.id===rid);return r?r.name:'';}
function tplHistTexts(rid){
  rid=String(rid);
  try{
    if(rid.startsWith('ol:')){const id=rid.slice(3),name=id==='snack'?'':tplItemName(rid),all=loadOneOffLogs(),sn=loadSnackRecords(),out=[],seen=new Set();
      const days=[...new Set(Object.keys(all).concat(Object.keys(sn)))].sort().reverse();
      days.forEach(k=>{(Array.isArray(sn[k])?sn[k]:[]).slice().reverse().forEach(x=>{if(!x)return;if(String(x.label||'')!==name)return;const t=String(x.text||'').trim();if(t&&!seen.has(t)){seen.add(t);out.push(t);}});
        (Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(x=>{if(!x||x.defId!==id)return;const t=String(x.memo||'').trim();if(t&&!seen.has(t)){seen.add(t);out.push(t);}});});return out;}
    const r=loadLifeRoutines().find(x=>x.id===rid);const items=isMealFreeRoutine(r)?getPreviousMealRecords(rid):getPreviousFreeRecords(rid);return items.map(x=>typeof x==='string'?x:x.text);
  }catch(e){return [];}
}
const TPL_KEY='recordTemplates_v1';
const TPL_TYPES={pick:'선택',time:'시간',multi:'나열',text:'메모'};
const TPL_PRESETS=[];
function tplLoadAll(){try{const v=JSON.parse(localStorage.getItem(TPL_KEY)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function tplGet(rid){const t=tplLoadAll()[rid];return t&&Array.isArray(t.fields)&&t.fields.some(f=>f.type!=='bar')?t:null;}
function tplSet(rid,t){const all=tplLoadAll();if(t)all[rid]=t;else delete all[rid];try{localStorage.setItem(TPL_KEY,JSON.stringify(all));}catch(e){}}
const TPL_TIME_RE=/\d{1,2}:\d{2}(?:\s*[-~–]\s*\d{1,2}:\d{2})?(?:\(\s*[\d.]+\s*h\s*\))?/g;
/* 한 줄 글 → 칸 값 (예전 기록에서 칩을 만들고, 고칠 때 칸을 채우는 데 씀) */
function tplParse(tpl,text){
  const groups=[[]];tpl.fields.forEach((f,i)=>{if(f.type==='bar')groups.push([]);else groups[groups.length-1].push(i);});
  const segs=String(text||'').split(/\s*\|\s*/);const vals={};
  groups.forEach((g,gi)=>{
    let s=(gi===groups.length-1?segs.slice(gi).join(' | '):segs[gi])||'';s=s.trim();
    const tf=g.find(i=>tpl.fields[i].type==='time');
    if(tf!==undefined){const ts=s.match(TPL_TIME_RE)||[];vals[tf]=ts.map(x=>x.replace(/\s+/g,''));s=s.replace(TPL_TIME_RE,' ').replace(/\s+/g,' ').trim();}
    const rest=g.filter(i=>tpl.fields[i].type!=='time');
    rest.forEach((i,k)=>{const f=tpl.fields[i];
      if(k<rest.length-1){const m=s.match(/^(\S+)\s*/);vals[i]=m?m[1]:'';s=m?s.slice(m[0].length):'';}
      else vals[i]=(f.type==='multi'||f.type==='people')?s.split(/\s*·\s*/).filter(Boolean):s;});
  });
  return vals;
}
function tplCompose(tpl,vals){
  const groups=[[]];
  tpl.fields.forEach((f,i)=>{if(f.type==='bar'){groups.push([]);return;}
    const v=vals[i];let t='';
    if((f.type==='multi'||f.type==='people'))t=(v||[]).filter(Boolean).join(' · ');
    else if(f.type==='time')t=(v||[]).filter(Boolean).join(' ');
    else t=String(v||'').trim();
    if(t)groups[groups.length-1].push(t);});
  return groups.map(g=>g.join(' ')).filter(Boolean).join(' | ');
}
let tplS=null;
function tplMount(rid){
  const ta=document.getElementById(TPL_TA);if(!ta)return;
  ta.parentElement.querySelectorAll('.tplBox,.tplMake').forEach(e=>e.remove());
  const tpl=tplGet(rid);
  if(!tpl){ta.classList.remove('tplHid');ta.parentElement.querySelector('.rcBox')?.classList.remove('tplHid');
    ta.insertAdjacentHTML('afterend',`<button type="button" class="tplMake" onclick="tplEdit('${rid}')">기록 틀 만들기 ›</button>`);return;}
  tplS={rid,tpl,vals:tplParse(tpl,ta.value),free:false,hist:tplHistory(rid,tpl)};
  const box=document.createElement('div');box.className='tplBox';ta.insertAdjacentElement('afterend',box);
  tplRender();
}
function tplSync(){const ta=document.getElementById(TPL_TA);if(ta&&tplS&&!tplS.free)ta.value=tplCompose(tplS.tpl,tplS.vals);const p=document.getElementById('tplPrev');if(p&&tplS){const t=tplCompose(tplS.tpl,tplS.vals);p.textContent=t?'→ '+t:'';p.parentElement.classList.toggle('empty',!t);}}
function tplRender(){
  const box=document.getElementById(TPL_TA)?.parentElement?.querySelector('.tplBox');if(!box||!tplS)return;
  const ta=document.getElementById(TPL_TA),rc=ta?.parentElement.querySelector('.rcBox');
  ta?.classList.toggle('tplHid',!tplS.free);rc?.classList.toggle('tplHid',!tplS.free);
  if(tplS.free){box.innerHTML=`<div class="tplLinks"><button type="button" onclick="tplS.free=false;tplS.vals=tplParse(tplS.tpl,document.getElementById(TPL_TA).value);tplRender()">칸으로 쓰기</button><button type="button" onclick="tplEdit('${tplS.rid}')">틀 고치기</button></div>`;return;}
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
    <div class="tplLinks"><button type="button" onclick="tplS.free=true;tplSync();tplRender()">자유롭게 쓰기</button><button type="button" onclick="tplEdit('${tplS.rid}')">틀 고치기</button></div>`;
  tplSync();
}
function tplPick(i,v){tplS.vals[i]=tplS.vals[i]===v?'':v;tplRender();}
function tplMultiAdd(i,v){document.querySelectorAll('.tplAdd').forEach(x=>x.value='');v=String(v||'').replace(/,/g,' ').trim();if(!v)return;const a=tplS.vals[i]=tplS.vals[i]||[];if(!a.includes(v))a.push(v);tplRender();setTimeout(()=>document.querySelectorAll('.tplAdd')[0]&&[...document.querySelectorAll('#routineInputWrap .tplF')][tplS.tpl.fields.slice(0,i).filter(f=>f.type!=='bar').length]?.querySelector('.tplAdd')?.focus(),0);}
function tplMultiDel(i,k){(tplS.vals[i]||[]).splice(k,1);tplRender();}
function tplTimeAdd(i){const a=tplS.vals[i]=tplS.vals[i]||[];const d=new Date();const now=`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()<30?0:30).padStart(2,'0')}`;a.push(now);tplRender();}
function tplTimeSet(i,k,part,v){const a=tplS.vals[i]=tplS.vals[i]||[];const m=String(a[k]||'').match(/(\d{1,2}:\d{2})?(?:-(\d{1,2}:\d{2}))?/)||[];let s=m[1]||'',e=m[2]||'';if(part===0)s=v;else e=v;a[k]=s&&e?`${s}-${e}`:(s||e);tplSync();}
function tplTimeDel(i,k){(tplS.vals[i]||[]).splice(k,1);tplRender();}
/* 틀 만들기·고치기 */
let tplEd=null;
function tplEdClose(){document.getElementById('tplEdRoot')?.classList.add('hide');tplEd=null;}
function tplEdPrevText(){return tplEd.fields.map(f=>f.type==='bar'?'|':`[${f.label||TPL_TYPES[f.type]}]`).join(' ');}

async function tplEdClear(){
  const rid=tplEd.rid;if(tplGet(rid)){if(!await appConfirm('이 활동의 기록 틀을 없앨까요? 지난 기록은 그대로예요.',{ok:'틀 없애기'}))return;tplSet(rid,null);}
  tplEdClose();tplMount(rid);
}
(function(){
  const base=openRoutineInputSheet;
  openRoutineInputSheet=function(ctx){
    const r=base.apply(this,arguments);
    try{tplS=null;if(ctx&&ctx.mode==='free'&&ctx.id)tplMount(ctx.id);else if(ctx&&ctx.mode==='snack'){const d=ctx.label?loadOneOffDefinitions().find(x=>x.name===ctx.label):null;tplMount(d?'ol:'+d.id:'ol:snack');}}catch(e){console.warn(e);}
    return r;
  };
})();
/* ===== 기록 틀 v2: 추천은 예시로 간단히 · 내 틀 복사 · 같은 틀 여러 활동에 (2026-11-13) ===== */
TPL_PRESETS.push(
  {name:'시간형',ex:'종류 + 시간 | 세부 내용\n예) 헬스 19:00-20:00 | 하체 · 스쿼트',fields:[{type:'pick',label:'종류'},{type:'time',label:'시간'},{type:'bar'},{type:'multi',label:'세부 내용'}]},
  {name:'내용형',ex:'종류 | 세부 내용\n예) 공부 | 영어 단어 · 문법',fields:[{type:'pick',label:'종류'},{type:'bar'},{type:'multi',label:'세부 내용'}]},
  {name:'상세형',ex:'세부 내용만\n예) 사과 · 요거트 · 고구마',fields:[{type:'multi',label:'세부 내용'}]}
);
function tplShape(x){return JSON.stringify((x||[]).filter(f=>f.type!=='people').map(f=>f.type==='bar'?'bar':(f.type==='text'?'multi':f.type)));}
function tplSame(a,b){return tplShape(a)===tplShape(b);}
function tplLastText(rid){return tplHistTexts(rid)[0]||'';}
function tplFreeRoutines(){return loadLifeRoutines().filter(r=>r&&r.type==='free'&&r.enabled!==false);}
function tplOthers(rid){return String(rid).startsWith('ol:')?[{id:'ol:snack',name:'간식'}].concat(loadOneOffDefinitions().filter(d=>d.type==='meal').map(d=>({id:'ol:'+d.id,name:d.name}))):tplFreeRoutines().map(r=>({id:r.id,name:r.name}));}
function tplEdit(rid){
  const cur=tplGet(rid);const r={name:tplItemName(rid)};
  const fields=cur?JSON.parse(JSON.stringify(cur.fields)):[];
  tplEd={rid,name:r.name||'',fields,also:new Set(),open:!!cur&&!TPL_PRESETS.some(p=>tplSame(p.fields,fields))};
  let el=document.getElementById('tplEdRoot');
  if(!el){el=document.createElement('div');el.id='tplEdRoot';el.className='routineActionOverlay';el.onclick=e=>{if(e.target===el)tplEdClose();};document.body.appendChild(el);}
  el.classList.remove('hide');tplEdRender();
};


function tplEdSave(){
  const fs=tplEd.fields.filter((f,i,a)=>f.type!=='bar'||(i>0&&i<a.length-1&&a[i-1].type!=='bar'));
  if(!fs.some(f=>f.type!=='bar')){appAlert('모양을 하나 골라 주세요.');return;}
  fs.forEach(f=>{if(f.type!=='bar'&&!String(f.label||'').trim())f.label=TPL_TYPES[f.type];});
  const rid=tplEd.rid,also=[...tplEd.also];tplSet(rid,{fields:fs});also.forEach(id=>tplSet(id,{fields:JSON.parse(JSON.stringify(fs))}));
  tplEdClose();tplMount(rid);appToast(also.length?`기록 틀을 ${also.length+1}개 활동에 저장했어요`:'기록 틀을 저장했어요');
};
/* ===== 프로젝트 할 일: 분류 칩 + 붙여넣기 자동 정리 (2026-11-13) =====
   저장 모양은 지금과 같음: "분류 | 할 일" (날짜는 앞에 11.10처럼) */
let pjCat='';
function pjCats(){
  const m=new Map();const add=t=>{const x=String(t||'').split(/\s*\|\s*/);if(x.length>1&&x[0].trim()&&x[0].length<=16)m.set(x[0].trim(),(m.get(x[0].trim())||0)+1);};
  (pjDraft?.tasks||[]).forEach(t=>add(t.text));if(m.size<6)pjLoad().forEach(p=>(p.tasks||[]).forEach(t=>add(t.text)));
  return [...m.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,10);
}
function pjCatRender(){
  const box=document.getElementById('pjCatBox');if(!box)return;const cs=pjCats();if(pjCat&&!cs.includes(pjCat))cs.unshift(pjCat);
  box.innerHTML=`<span class="pjCatLab">분류</span>${cs.map(c=>`<button type="button" class="tplChip${c===pjCat?' on':''}" onclick="pjCat=pjCat===this.dataset.c?'':this.dataset.c;pjCatRender()" data-c="${escapeLife(c)}">${escapeLife(c)}</button>`).join('')}<button type="button" class="tplChip tplPlus" onclick="pjCatNew()">+ 새 분류</button>`;
  const inp=document.getElementById('pjNewTask');if(inp)inp.placeholder=pjCat?`${pjCat} | 할 일 추가`:'할 일 추가';
}
async function pjCatNew(){const v=await appPrompt('새 분류 이름','');const t=String(v||'').replace(/\|/g,'').trim().slice(0,16);if(t){pjCat=t;pjCatRender();}}
function pjWithCat(t){t=String(t||'').trim();if(!t||!pjCat||/\|/.test(t))return t;return `${pjCat} | ${t}`;}
/* 붙여넣은 줄 정리: "- 할일", "1. 할일", "[분류] 할일", "분류: 할일" → "분류 | 할일" */
function pjTidyLine(t){
  t=String(t||'').trim().replace(/^[-*•·▪︎▶︎✔✓☐☑□■]\s*/,'').replace(/^\(?\d{1,2}[.)]\s+(?=\D)/,'');
  let m=t.match(/^\[([^\]]{1,16})\]\s*(.+)$/);if(m)return `${m[1].trim()} | ${m[2].trim()}`;
  m=t.match(/^([^:|]{1,16})\s*[:：]\s+(.+)$/);if(m&&!/^\d{1,2}$/.test(m[1].trim()))return `${m[1].trim()} | ${m[2].trim()}`;
  return t;
}
(function(){
  const add=pjAddTask;
  pjAddTask=function(){const inp=document.getElementById('pjNewTask');if(inp&&inp.value.trim())inp.value=pjWithCat(pjTidyLine(inp.value));return add.apply(this,arguments);};
  const bulk=pjBulkAdd;
  pjBulkAdd=function(){
    const ta=document.getElementById('pjBulk');
    if(ta)ta.value=ta.value.split(/\r?\n/).map(line=>{
      let t=line.trim();if(!t)return '';
      const d=t.match(/^((?:\d{4}[./-])?\d{1,2}(?:[./-]|월\s*)\d{1,2}일?)\s+(.+)$/);
      if(d)return d[1]+' '+pjWithCat(pjTidyLine(d[2]));
      return pjWithCat(pjTidyLine(t));
    }).filter(Boolean).join('\n');
    const r=bulk.apply(this,arguments);pjCatRender();return r;
  };
  const wrapOpen=op=>function(){const r=op.apply(this,arguments);try{pjCat='';
    const row=document.querySelector('#projectModal .pjAddRow');if(row&&!document.getElementById('pjCatBox'))row.insertAdjacentHTML('beforebegin','<div id="pjCatBox" class="pjCatBox"></div>');
    const ta=document.getElementById('pjBulk');if(ta)ta.placeholder='할 일을 줄마다 붙여넣어요\n11.10 포스터 제작\n연구: 보고서 초안\n- 자료 정리\n(분류를 고르면 앞에 자동으로 붙어요)';
    pjCatRender();}catch(e){console.warn(e);}return r;};
  openProject=wrapOpen(openProject);
  try{if(typeof SW_ORIG==='object'&&SW_ORIG.pj)SW_ORIG.pj=wrapOpen(SW_ORIG.pj);}catch(e){}
})();
/* 기록 틀을 쓰는 중에도 '이전 기록 그대로 불러오기' 칩이 보이게 (식사 숫자·장소까지 채움) */
(function(){
  const cp=choosePreviousRecord;
  choosePreviousRecord=function(){
    const r=cp.apply(this,arguments);
    try{if(tplS&&!tplS.free){const ta=document.getElementById(TPL_TA);if(ta){tplS.vals=tplParse(tplS.tpl,ta.value);tplRender();}}}catch(e){}
    return r;
  };
  const tr=tplRender;
  tplRender=function(){
    const r=tr.apply(this,arguments);
    try{const ta=document.getElementById(TPL_TA),rc=ta?.parentElement.querySelector('.rcBox'),box=ta?.parentElement.querySelector('.tplBox');
      if(rc&&box&&tplS&&!tplS.free){rc.classList.remove('tplHid');box.after(rc);const h=rc.querySelector('.rcHead');if(h)h.textContent='이전 기록';}}catch(e){}
    return r;
  };
  })();
/* 칸 칩은 자주 쓴 5개만, 입력하면 전체에서 찾아 줌 */
const TPL_SHOW=5;
function tplFilterChips(i,q){
  const box=document.getElementById('tplCh'+i);if(!box||!tplS)return;const f=tplS.tpl.fields[i];
  const cur=(f.type==='multi'||f.type==='people')?(tplS.vals[i]||[]):[];q=String(q||'').trim().toLowerCase();
  let arr=(tplS.hist[i]||[]).filter(x=>!cur.includes(x));
  arr=q?arr.filter(x=>x.toLowerCase().includes(q)&&x.toLowerCase()!==q).slice(0,8):arr.slice(0,TPL_SHOW);
  const fn=(f.type==='multi'||f.type==='people')?'tplMultiAdd':'tplPick',E=escapeLife;
  box.innerHTML=arr.map(x=>`<button type="button" class="tplChip${f.type==='pick'&&x===tplS.vals[i]?' on':''}" onpointerdown="event.preventDefault()" onclick="${fn}(${i},this.dataset.v)" data-v="${E(x)}">${E(x)}</button>`).join('');
}
/* 식사 틀: 메뉴 칩을 고를 때도 이전 기록의 단백질·장소를 같이 채움
   - 고른 메뉴 조합과 똑같은 이전 기록이 있으면 그 값 그대로
   - 없으면 그 메뉴 하나만 먹었던 기록의 값을 더해 줌 (장소는 비어 있을 때만) */
function tplMealFill(added){
  try{
    if(!tplS)return;const r=loadLifeRoutines().find(x=>x.id===tplS.rid);if(!isMealFreeRoutine(r))return;
    const ta=document.getElementById(TPL_TA);if(!ta)return;
    const recs=getPreviousMealRecords(tplS.rid);const now=ta.value.trim();
    const set=(x,add)=>{
      document.querySelectorAll('.mealLinkInput').forEach(inp=>{const v=Number(x.vals?.[inp.dataset.id])||0;if(!v&&!add)return;const cur=Number(inp.value)||0;const nv=add?cur+v:v;inp.value=nv>0?Math.round(nv*10)/10:'';});
      const pl=document.getElementById('mealPlaceInput');if(pl&&x.place&&!pl.value.trim())pl.value=x.place;
    };
    const exact=recs.find(x=>x.text===now);
    if(exact){set(exact,false);return;}
    if(added){const one=recs.find(x=>x.text===added);if(one)set(one,true);}
  }catch(e){console.warn(e);}
}
(function(){
  const add=tplMultiAdd;
  tplMultiAdd=function(i,v){const before=(tplS?.vals?.[i]||[]).length;const r=add.apply(this,arguments);try{const a=tplS?.vals?.[i]||[];if(a.length>before)tplMealFill(a[a.length-1]);}catch(e){}return r;};
  const del=tplMultiDel;
  tplMultiDel=function(){const r=del.apply(this,arguments);tplMealFill(null);return r;};
})();
/* QUICK LOG 메모형 항목에도 기록 틀 */
(function(){
  const rs=openRoutineInputSheet;
  openRoutineInputSheet=function(){TPL_TA='routineInputValue';return rs.apply(this,arguments);};
  const ol=openOneOffLog;
  openOneOffLog=function(defId){
    const r=ol.apply(this,arguments);
    try{const d=loadOneOffDefinitions().find(x=>x.id===defId);const m=document.getElementById('olMemo');
      document.querySelectorAll('#oneOffLogModal .tplBox,#oneOffLogModal .tplMake').forEach(e=>e.remove());
      if(d&&d.type==='meal'&&m){TPL_TA='olMemo';tplS=null;tplMount('ol:'+defId);}}catch(e){console.warn(e);}
    return r;
  };
})();
/* ===== TODAY 바로가기 칩 + QUICK LOG 떠 있는 버튼 (2026-11-13) ===== */




function qlFabOpen(){
  let o=document.getElementById('qlFabSheet');
  if(!o){o=document.createElement('div');o.id='qlFabSheet';o.className='routineActionOverlay hide';
    o.addEventListener('click',e=>{if(e.target===o||e.target.closest('.qlFabClose')){o.classList.add('hide');return;}if(e.target.closest('.snackQuickBtn,.qlFabAdd'))setTimeout(()=>o.classList.add('hide'),0);});
    document.body.appendChild(o);}
  const row=document.getElementById('oneOffQuickRow');
  o.innerHTML=`<div class="routineInputCard qlFabCard" role="dialog" aria-modal="true"><div class="routineActionTitle">QUICK LOG</div><div class="qlFabHint">지금 남길 기록을 골라요</div><div class="qlFabList">${row?row.innerHTML:''}</div><button type="button" class="qlFabAdd" onclick="openOneOffRecordEditor()">+ 항목 추가</button><div class="routineInputActions"><button type="button" class="qlFabClose">닫기</button></div></div>`;
  o.classList.remove('hide');
}
(function(){
  const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);try{renderTdJump();qlFabSync();}catch(e){}return r;};
  try{const pr=renderProjects;renderProjects=function(){const r=pr.apply(this,arguments);try{renderTdJump();}catch(e){}return r;};}catch(e){}
  try{const sa=secVisApply;secVisApply=function(){const r=sa.apply(this,arguments);try{renderTdJump();qlFabSync();}catch(e){}return r;};}catch(e){}
  setTimeout(()=>{try{renderTdJump();qlFabSync();}catch(e){}},300);
})();
/* ===== 기록 틀 v3: '누구랑' 칸 · 틀 고르는 화면 단순하게 (2026-11-14) =====
   '누구랑' 칸은 항상 맨 뒤에 "with 지수 · 민지" 모양으로 저장 (예전 '| 함께 …'도 읽음) */
TPL_TYPES.people='함께';
const TPL_WITH='함께';
(function(){
  const P=tplParse,C=tplCompose;
  const split=tpl=>{const pi=tpl.fields.findIndex(f=>f.type==='people');if(pi<0)return null;const rest={...tpl,fields:tpl.fields.filter((f,i)=>i!==pi)};
    while(rest.fields.length&&rest.fields[rest.fields.length-1].type==='bar')rest.fields.pop();
    const map=[];tpl.fields.forEach((f,i)=>{if(i!==pi)map.push(i);});return {pi,rest,map};};
  tplParse=function(tpl,text){
    const sp=split(tpl);if(!sp)return P(tpl,text);
    let t=String(text||''),people=[];
    const m=t.match(/(?:^|\s+)with\s+([^|]+)$/i);
    if(m){people=m[1].split(/\s*·\s*/).map(x=>x.trim()).filter(Boolean);t=t.slice(0,m.index);}
    else{const segs=t.split(/\s*\|\s*/);const k=segs.findIndex(x=>/^함께\s+/.test(x.trim()));if(k>=0){people=segs[k].trim().replace(/^함께\s+/,'').split(/\s*·\s*/).filter(Boolean);segs.splice(k,1);t=segs.join(' | ');}}
    const v=P(sp.rest,t),out={};
    sp.map.forEach((orig,j)=>{if(v[j]!==undefined)out[orig]=v[j];});
    out[sp.pi]=people;return out;
  };
  tplCompose=function(tpl,vals){
    const sp=split(tpl);if(!sp)return C(tpl,vals);
    const v={};sp.map.forEach((orig,j)=>{v[j]=vals[orig];});
    const main=C(sp.rest,v),ppl=(vals[sp.pi]||[]).filter(Boolean);
    return ppl.length?(main?`${main} with ${ppl.join(' · ')}`:`with ${ppl.join(' · ')}`):main;
  };
})();
function tplHasPeople(fs){return (fs||[]).some(f=>f.type==='people');}
function tplNoPeople(fs){const a=(fs||[]).filter(f=>f.type!=='people');while(a.length&&a[a.length-1].type==='bar')a.pop();return a;}
function tplEdTogglePeople(){
  const has=tplHasPeople(tplEd.fields);
  tplEd.fields=has?tplNoPeople(tplEd.fields):tplEd.fields.concat([{type:'people',label:'누구랑'}]);
  tplEdRender();
}
function tplEdUse(f){const keep=tplHasPeople(tplEd.fields);tplEd.fields=JSON.parse(JSON.stringify(tplNoPeople(f)));if(keep)tplEd.fields.push({type:'people',label:'누구랑'});tplEdRender();}


/* ===== 지금 시간대: TODAY 맨 위와 '지금' 표시를 한 규칙으로 (2026-11-15) =====
   1) 정한 시간 안 → 그 시간대 (지금)
   2) 시간대 사이 빈 시간 → 다음 시간대 (다음)
   3) 마지막 시간대가 끝난 뒤 ~ 하루가 바뀌기 전 → 그날 마지막 시간대 (마무리) */
function lbNowState(defs){
  defs=defs||lifeBlockDefs();const ids=defs.map(d=>d.id);if(!ids.length)return {id:'',mode:'now'};
  const h=new Date().getHours(),hs=lbHours(),ds=dayStartHour();
  const hit=ids.find(id=>hs[id]&&h>=hs[id][0]&&h<hs[id][1]);if(hit)return {id:hit,mode:'now'};
  const last=ids.slice().sort((a,b)=>(hs[b]||[0,0])[1]-(hs[a]||[0,0])[1])[0];
  if(h<ds)return {id:last,mode:'late'};
  const next=ids.filter(id=>hs[id]&&hs[id][0]>h).sort((a,b)=>hs[a][0]-hs[b][0])[0];
  return next?{id:next,mode:'next'}:{id:last,mode:'late'};
}
lbCurrentId=function(defs){return lbNowState(defs).id;};
thBlockNow=function(){return lbNowState().id;};
(function(){
  const TAG={now:'지금',next:'다음',late:'마무리'};
  const g=renderLifeGuide;
  renderLifeGuide=function(){
    const r=g.apply(this,arguments);
    try{const st=lbNowState();document.querySelectorAll('#lifeGuide>.lifeBlock.lbNow .lifeBlockTitle').forEach(t=>t.setAttribute('data-now',TAG[st.mode]||'지금'));}catch(e){}
    return r;
  };
  const th=renderTodayHero;
  renderTodayHero=function(){
    const r=th.apply(this,arguments);
    try{
      const st=lbNowState();if(st.mode==='now')return r;
      const head=document.querySelector('#tdHero .thNowHead');if(!head)return r;
      const LB_SUB={dawn:'새벽',breakfast:'기상 후',morning:'오전',lunch:'점심',afternoon:'오후',evening:'저녁',night:'잠들기 전'};
      const b=lifeBlockDefs().find(x=>x.id===st.id)||{name:''},hs=lbHours()[st.id]||[0,0];
      const bb=head.querySelector('b'),sp=head.querySelector('span');
      if(st.mode==='next'){if(bb)bb.textContent=`곧 ${LB_SUB[st.id]||b.name}`;if(sp)sp.textContent=`${b.name} · ${hs[0]}시부터`;}
      else{if(bb)bb.textContent='하루 마무리';if(sp)sp.textContent=b.name;
        const ad=document.querySelector('#tdHero .thAllDone');if(ad)ad.lastChild.textContent='오늘 할 일은 다 했어요';}
    }catch(e){}
    return r;
  };
  const ob=openLifeBlockSettings;
  openLifeBlockSettings=function(){
    const r=ob.apply(this,arguments);
    try{
      const ds=dayStartHour(),list=document.getElementById('lifeBlockList');
      let hint=document.getElementById('lbRuleHint');
      if(!hint&&list){hint=document.createElement('div');hint.id='lbRuleHint';hint.className='lifeBlockHint';list.after(hint);}
      if(hint)hint.innerHTML=`정한 시간에 맞춰 TODAY 맨 위에 <b>지금</b> 시간대가 나와요.<br>· 시간대 사이 빈 시간 → <b>다음</b> 시간대를 미리 보여줘요<br>· 마지막 시간대가 끝난 뒤 ~ 하루가 바뀌는 시간(${ds?`새벽 ${ds}시`:'자정'}) → 그날 마지막 시간대를 <b>마무리</b>로 보여줘요<br><span style="opacity:.75">하루가 바뀌는 시간은 SETTING에서 바꿀 수 있어요.</span>`;
    }catch(e){}
    return r;
  };
})();

/* 첫 그리기가 끝나면 화면 보여주기 */
(function(){const done=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>document.documentElement.classList.remove('booting')));if(document.readyState==='complete')done();else window.addEventListener('load',done,{once:true});})();

/* ===== 생리주기: TODAY에 필요할 때만 작게 표시 (2026-11-16) =====
   기록은 TODAY, 확인·수정은 캘린더. 평소엔 안 보이고, 예정일 즈음·생리 중에만 작은 줄이 나타남.
   표시 방식(periodToday_v1): text 글자 / dot 점만(누르면 펼침) / off 안 함 */
const PT_KEY='periodToday_v1';
function ptMode(){try{const v=localStorage.getItem(PT_KEY);return v==='dot'||v==='off'?v:'text';}catch(e){return 'text';}}
let ptReveal=false;
function tdPeriodState(k){
  if(typeof periodEnabled==='function'&&!periodEnabled())return null;
  const logs=loadPeriodLogs();
  if(logs[k]==='end')return {type:'end'};
  const starts=Object.keys(logs).filter(x=>logs[x]==='start'&&x<=k).sort();
  const s=starts[starts.length-1];
  if(s){
    const hasEnd=Object.keys(logs).some(x=>logs[x]==='end'&&x>=s&&x<k);
    const day=periodDiffDays(s,k)+1;
    if(!hasEnd&&day>=1&&day<=10)return {type:'during',day,isStart:s===k};
  }
  const p=periodPrediction();
  if(p&&p.ready){const d=periodDiffDays(k,p.next);if(d<=3&&d>=-5)return {type:'soon',d};}
  return null;
}
function tdPeriodText(st){
  if(st.type==='end')return ['생리 끝 기록됨','취소',"end"];
  if(st.type==='during')return st.isStart?['오늘 생리 시작','취소',"start"]:[`생리 ${st.day}일째`,'끝 기록',"end"];
  const d=st.d;return [d>0?`생리 예정 D-${d}`:d===0?'오늘 생리 예정일':`예정일 +${-d}일`,'시작 기록',"start"];
}
function tdPeriodAct(type){
  const k=(typeof activeDateKey!=='undefined'&&activeDateKey)||lifeLogKey();
  setPeriodMark(k,type);
}
function renderTdPeriod(){
  const hero=document.getElementById('tdHero');let row=document.getElementById('tdPeriod');
  const v=document.getElementById('viewToday');
  const k=(typeof activeDateKey!=='undefined'&&activeDateKey)||lifeLogKey();
  const st=hero&&ptMode()!=='off'?tdPeriodState(k):null;
  if(!st){row?.remove();return;}
  if(!row){row=document.createElement('div');row.id='tdPeriod';}
  const after=document.getElementById('tdJump')||hero;
  if(row.previousElementSibling!==after)after.after(row);
  const [txt,btn,type]=tdPeriodText(st);
  if(ptMode()==='dot'&&!ptReveal){
    row.className='tdPeriod tdPeriodDot';
    row.innerHTML=`<button type="button" class="tdPdDot" aria-label="생리주기 보기" onclick="ptReveal=true;renderTdPeriod()"><i></i></button>`;
    return;
  }
  row.className='tdPeriod';
  row.innerHTML=`<i class="tdPdMark"></i><span class="tdPdTx">${txt}</span><button type="button" class="tdPdBtn" onclick="tdPeriodAct('${type}')">${btn}</button>${ptMode()==='dot'?`<button type="button" class="tdPdHide" aria-label="접기" onclick="ptReveal=false;renderTdPeriod()">×</button>`:''}`;
}
(function(){
  const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);try{renderTdPeriod();}catch(e){}return r;};
  const sm=setPeriodMark;setPeriodMark=function(){const r=sm.apply(this,arguments);try{renderTdPeriod();}catch(e){}return r;};
  try{const tp=togglePeriodFeature;togglePeriodFeature=function(){const r=tp.apply(this,arguments);try{renderTdPeriod();}catch(e){}return r;};}catch(e){}
  /* QUICK LOG + 메뉴에도: 예정일과 달라도 바로 기록 */
  const qo=qlFabOpen;qlFabOpen=function(){
    const r=qo.apply(this,arguments);
    try{
      if(typeof periodEnabled==='function'&&!periodEnabled())return r;
      const list=document.querySelector('#qlFabSheet .qlFabList');if(!list)return r;
      const k=(typeof activeDateKey!=='undefined'&&activeDateKey)||lifeLogKey();
      const st=tdPeriodState(k),cur=loadPeriodLogs()[k];const during=st&&st.type==='during'&&!st.isStart;
      const type=cur==='start'?'start':cur==='end'?'end':during?'end':'start';
      const label=cur==='start'?'생리 시작 취소':cur==='end'?'생리 끝 취소':during?'생리 끝':'생리 시작';
      const b=document.createElement('button');b.type='button';b.className='snackQuickBtn qlPeriodBtn';
      b.innerHTML=`<i class="tdPdMark"></i>${label}`;
      b.onclick=()=>{tdPeriodAct(type);};
      list.appendChild(b);
    }catch(e){}
    return r;
  };
  /* 생리주기 설정에 'TODAY 표시' 고르기 */
  const op=openPeriodSettings;openPeriodSettings=function(){
    const r=op.apply(this,arguments);
    try{
      const m=document.getElementById('periodSettingsModal');const act=m&&m.querySelector('.lifeActions');if(!act)return r;
      let f=document.getElementById('ptField');
      if(!f){f=document.createElement('div');f.className='lifeField';f.id='ptField';act.before(f);}
      const cur=ptMode(),opt=[['text','글자로'],['dot','점만'],['off','안 함']];
      f.innerHTML=`<label>TODAY 표시</label><div class="periodChoices">${opt.map(([v,n])=>`<button type="button" class="periodChoice${cur===v?' on':''}" onclick="try{localStorage.setItem('${PT_KEY}','${v}')}catch(e){};ptReveal=false;openPeriodSettings.__pt();renderTdPeriod()">${n}</button>`).join('')}</div><div class="periodSetHint">예정일 3일 전부터, 그리고 생리 중에만 TODAY에 작게 보여요. '점만'은 글자 없이 작은 점으로 보이고 누르면 펼쳐져요.</div>`;
    }catch(e){}
    return r;
  };
  openPeriodSettings.__pt=function(){const f=document.getElementById('ptField');if(!f)return;const cur=ptMode();f.querySelectorAll('.periodChoice').forEach((b,i)=>b.classList.toggle('on',['text','dot','off'][i]===cur));};
  setTimeout(()=>{try{renderTdPeriod();}catch(e){}},350);
})();

/* ===== 생리주기 v2: QUICK LOG 버튼 줄에 함께 · 점은 TODAY 날짜 옆 (2026-11-16) ===== */
(function(){
  const rq=renderOneOffQuick;
  renderOneOffQuick=function(){
    const r=rq.apply(this,arguments);
    try{
      const root=document.getElementById('oneOffQuickRow');if(!root)return r;
      root.querySelector('.qlPeriodBtn')?.remove(); /* 생리는 QUICK LOG에 넣지 않음 (TODAY 줄·캘린더에서 기록) */
      const box=document.getElementById('quickLogBlock');if(box)box.classList.toggle('hide',!root.children.length);
    }catch(e){}
    return r;
  };
  /* + 메뉴는 QUICK LOG 버튼 줄을 그대로 보여주므로 따로 넣지 않음 */
  const qo=qlFabOpen;qlFabOpen=function(){
    try{renderOneOffQuick();}catch(e){}
    const r=qo.apply(this,arguments);
    try{const l=document.querySelectorAll('#qlFabSheet .qlFabList .qlPeriodBtn');l.forEach(b=>b.remove());}catch(e){}
    return r;
  };
  /* 점만 표시: TODAY 날짜 옆 작은 점 → 누르면 줄이 펼쳐짐 */
  const base=renderTdPeriod;
  renderTdPeriod=function(){
    const k=(typeof activeDateKey!=='undefined'&&activeDateKey)||lifeLogKey();
    const v=document.getElementById('viewToday'),onToday=v&&!v.classList.contains('hide');
    const st=ptMode()==='dot'&&!ptReveal&&onToday?tdPeriodState(k):null;
    /* 점은 날짜 글자 바로 뒤(::after)에 붙여서 위로 스크롤해 제목이 작아져도 늘 줄이 맞음 */
    document.body.classList.toggle('ptDotOn',!!st);
    const ds=document.getElementById('lifeDateShort');
    if(ds&&!ds.dataset.pt){ds.dataset.pt='1';ds.addEventListener('click',()=>{if(!document.body.classList.contains('ptDotOn'))return;ptReveal=true;renderTdPeriod();document.getElementById('tdPeriod')?.scrollIntoView({block:'nearest',behavior:'smooth'});});}
    let dot=document.getElementById('tdPdHead');
    if(st){
      if(!dot){dot=document.createElement('button');dot.type='button';dot.id='tdPdHead';dot.className='tdPdHead';dot.setAttribute('aria-label','생리주기 보기');dot.innerHTML='<i></i>';
        dot.onclick=()=>{ptReveal=true;renderTdPeriod();document.getElementById('tdPeriod')?.scrollIntoView({block:'nearest',behavior:'smooth'});};}
      const line=document.getElementById('lifeDateShort')||document.getElementById('lifeDateLine');if(line&&dot.previousElementSibling!==line)line.after(dot);
      /* 점을 날짜·요일 줄 높이 가운데에 맞춤 */
      if(line)requestAnimationFrame(()=>{try{dot.style.transform='';const a=line.getBoundingClientRect(),b=dot.getBoundingClientRect();dot.style.transform=`translateY(${Math.round((a.top+a.height/2)-(b.top+b.height/2))}px)`;}catch(e){}});
      document.getElementById('tdPeriod')?.remove();
    }else{
      dot?.remove();
      if(ptMode()==='dot'&&!ptReveal){document.getElementById('tdPeriod')?.remove();}
      else base.apply(this,arguments);
    }
    try{renderOneOffQuick();}catch(e){}
  };
  try{const ln=lifeNavigate;lifeNavigate=function(){const r=ln.apply(this,arguments);try{renderTdPeriod();}catch(e){}return r;};}catch(e){}
})();

/* ===== TODAY 한 화면 + 새 화면 (2026-11-16 v2) =====
   TODAY에는 위쪽 카드 · 바로가기 버튼 3개 · DAILY CARE · NOTE 만.
   ROUTINE(위쪽 카드 누르기) · FREE TIME · PROJECTS · QUICK LOG 는 숨참기처럼 전체 화면으로 열림.
   상자는 복사하지 않고 그대로 옮겼다가 닫으면 제자리로 → 기록·코드 중복 없음 */
const TDS={routine:'ROUTINE',freetime:'FREE TIME',project:'PROJECTS',quicklog:'QUICK LOG'};
const TDS_SUB={routine:'시간대별 체크리스트',freetime:'여유 있을 때 고르는 활동',project:'진행 중인 일과 할 일',quicklog:'필요할 때 남기는 한 줄 기록'};
let tdsOpenId=null,tdsHold=null,tdsHistTok='';
const tdsEsc=s=>typeof escapeLife==='function'?escapeLife(String(s)):String(s);
function tdsNodes(id){ /* TODAY 쪽에 있는(아직 옮기지 않은) 상자들 */
  if(id==='routine')return [...document.querySelectorAll('#lifeGuide>.rtHead,#lifeGuide>.lifeBlock[data-sec="routine"]')];
  if(id==='freetime')return [...document.querySelectorAll('#lifeGuide>.lifeBlock[data-sec="freetime"]')];
  const el=document.getElementById(id==='project'?'projectBlock':'quickLogBlock');
  return el&&!el.closest('#tdsMain')?[el]:[];
}
function tdsSection(id){
  if(id==='freetime')return document.querySelector('#lifeGuide>.lifeBlock[data-sec="freetime"],#tdsMain>.lifeBlock[data-sec="freetime"]');
  if(id==='project')return document.getElementById('projectBlock');
  if(id==='quicklog')return document.getElementById('quickLogBlock');
  return null;
}
function tdsFreeToday(){
  const rs=loadLifeRoutines(),out=[];
  document.querySelectorAll('#lifeGuide>.lifeBlock[data-sec="freetime"] .freeChipWrap,#tdsMain .freeChipWrap').forEach(w=>{
    const c=w.querySelector('.freeChip');if(!c||!(c.classList.contains('done')||c.classList.contains('timing')))return;
    const r=rs.find(x=>x.id===w.dataset.routineId);const nm=w.querySelector('.freeName')?.textContent||'';
    out.push({nm,meta:r&&typeof freeDisplayMeta==='function'?freeDisplayMeta(r):'',timing:c.classList.contains('timing')});
  });
  return out;
}
 /* 예전 접기 방식: 이제 TODAY에서 상자를 숨기므로 쓰지 않음 */
/* 바로가기 버튼: 이름 + 짧은 설명(기록이 있으면 오늘 요약) */
tdJumpTargets=function(){
  const t=[];const on=id=>!document.body.classList.contains('secOff-'+id);
  if(document.querySelector('#lifeGuide>.lifeBlock[data-sec="freetime"],#tdsMain>.lifeBlock[data-sec="freetime"]')&&on('freetime'))t.push(['freetime','⟪timer⟫','FREE TIME','']);
  if(document.getElementById('projectBlock')&&on('project')){let n=0;try{n=pjLoad().filter(p=>p.status==='active').length;}catch(e){}t.push(['project','⟪calendar⟫','PROJECTS',n?String(n):'']);}
  if(document.getElementById('quickLogBlock')&&on('quicklog'))t.push(['quicklog','⟪pencil⟫','QUICK LOG','']);
  return t;
};
function tdJumpSub(id){
  try{
    if(id==='freetime'){const a=tdsFreeToday();const tm=a.find(x=>x.timing);if(tm)return `<i class="tdJLive">${tdsEsc(tm.nm)} ${tdsEsc(tm.meta)}</i>`;return a.length?`오늘 ${a.length}개`:'시간 들인 활동';}
    if(id==='project')return '진행 중인 일';
    if(id==='quicklog'){const n=quickLogItems(lifeLogKey(),false).length;return n?`오늘 ${n}개`:'가끔 생기는 일';}
  }catch(e){}
  return '';
}

tdJump=function(id){tdsOpen(id);};
function tdsScreen(){
  let o=document.getElementById('tdsScreen');
  if(!o){o=document.createElement('div');o.id='tdsScreen';o.className='tdsScreen hide';
    o.innerHTML=`<div class="tdsTop"><button type="button" class="tdsBack" aria-label="닫기" onclick="tdsClose()">‹</button><div class="tdsTT"><b id="tdsTitle"></b><small id="tdsSub"></small></div><div id="tdsTopAct" class="tdsTopAct"></div></div><div id="tdsBody" class="tdsBody"><div id="tdsMain"></div><div id="tdsExtra"></div></div>`;
    document.body.appendChild(o);}
  return o;
}
function tdsMoveIn(id){
  const nodes=tdsNodes(id),main=document.getElementById('tdsMain');if(!nodes.length||!main)return;
  [...main.children].forEach(x=>x.remove());
  tdsHold=document.createComment('tds:'+id);nodes[0].before(tdsHold);
  nodes.forEach(n=>{n.classList.remove('tdsFold');if(id==='routine')n.classList.remove('lbFold');main.appendChild(n);});
}
function tdsDayLabel(k){
  const t=getLocalDateKey(new Date());const d=periodDiffDays(k,t);
  if(d===0)return '오늘';if(d===1)return '어제';
  const dt=periodKeyToDate(k);return `${k.slice(5).replace('-','.')} ${['일','월','화','수','목','금','토'][dt.getDay()]}`;
}
function tdsExtra(id){
  const box=document.getElementById('tdsExtra');if(!box)return;
  let h='';
  try{
    const base=lifeLogKey(),days=[];for(let i=0;i<7;i++)days.push(periodAddDays(base,-i));
    if(id==='freetime'){
      const ids=new Set([...document.querySelectorAll('#tdsMain .freeChipWrap')].map(w=>w.dataset.routineId));
      const rs=loadLifeRoutines(),all=loadLifeLogs();
      const rows=days.map(k=>{
        const ls=(Array.isArray(all[k])?all[k]:[]).filter(l=>ids.has(l.routineId));
        const items=ls.map(l=>{const r=rs.find(x=>x.id===l.routineId);if(!r)return '';
          let m='';try{if(r.type==='time'&&Number(l.duration)>0)m=formatDurationMin(l.duration);else if(r.type==='count')m=countMetaText(r,l)||'';}catch(e){}
          const memo=typeof freeLogEntries==='function'?freeLogEntries(l).join(' · '):'';
          return `<span class="tdsLogIt"><b>${tdsEsc(r.name)}</b>${m?' '+tdsEsc(m):''}${memo?` <i>${tdsEsc(memo)}</i>`:''}</span>`;}).filter(Boolean);
        return items.length?`<div class="tdsDay"><div class="tdsDayK">${tdsDayLabel(k)}</div><div class="tdsDayV">${items.join('')}</div></div>`:'';
      }).join('');
      h=`<div class="tdsSecT">최근 7일</div>`+(rows||`<div class="tdsEmpty">최근 7일 동안 남긴 기록이 없어요.<br>위 활동을 눌러 가볍게 시작해 보세요.</div>`);
    }
    if(id==='quicklog'){
      const rows=days.map(k=>{
        const it=quickLogItems(k,false);
        return it.length?`<div class="tdsDay"><div class="tdsDayK">${tdsDayLabel(k)}</div><div class="tdsDayV">${it.map(x=>x.c?`<button type="button" class="tdsLogIt" onclick="${x.c}"><b>${tdsEsc(x.n)}</b> ${tdsEsc(x.t)}</button>`:`<span class="tdsLogIt"><b>${tdsEsc(x.n)}</b> ${tdsEsc(x.t)}</span>`).join('')}</div></div>`:'';
      }).join('');
      h=`<div class="tdsSecT">최근 7일</div>`+(rows||`<div class="tdsEmpty">아직 남긴 기록이 없어요.<br>위 버튼을 눌러 필요할 때 한 줄만 남겨요.<br><span>예) 간식 · 체중 · 컨디션</span></div>`);
    }
    if(id==='project'){
      const done=pjLoad().filter(p=>p.status==='done').length;
      if(!pjLoad().length)h=`<div class="tdsEmpty">진행 중인 일을 프로젝트로 묶어 두면<br>할 일과 마감을 한눈에 볼 수 있어요.<br><span>예) 이사 준비 · 발표 자료 · 여행 계획</span></div>`;
    }
  }catch(e){h='';}
  box.innerHTML=h;
}
function tdsTopActs(id){
  const act=document.getElementById('tdsTopAct');if(!act)return;act.innerHTML='';
  const head=id==='routine'?null:tdsSection(id)?.querySelector(':scope>.lifeBlockHead');
  head?.querySelectorAll('.secAddWrap>button').forEach(btn=>{
    if(btn.style.visibility==='hidden'||btn.style.display==='none')return;
    const cls=btn.className.split(' ')[0];
    const c=document.createElement('button');c.type='button';c.className=btn.className;c.innerHTML=btn.innerHTML;c.setAttribute('aria-label',btn.getAttribute('aria-label')||'');
    c.onclick=()=>{const live=tdsSection(id)?.querySelector(':scope>.lifeBlockHead .secAddWrap>button.'+cls);(live||btn).click();};act.appendChild(c);
  });
}
function tdsOpen(id){
  if(!TDS[id])return;
  if(tdsOpenId&&tdsOpenId!==id)tdsPutBack();
  const o=tdsScreen();
  document.getElementById('tdsTitle').textContent=TDS[id];document.getElementById('tdsSub').textContent=TDS_SUB[id]||'';
  tdsOpenId=id;tdsMoveIn(id);tdsTopActs(id);tdsExtra(id);
  o.dataset.id=id;
  const wasHidden=o.classList.contains('hide');o.classList.remove('hide');document.body.classList.add('tdsOn');o.scrollTop=0;
  if(id==='routine'){const now=document.querySelector('#tdsMain .lbNow');if(now)requestAnimationFrame(()=>{o.scrollTop=Math.max(0,now.offsetTop-70);});}
  if(wasHidden){tdsHistTok='tds_'+Date.now();try{history.pushState({...history.state,__tds:tdsHistTok},'',location.href);}catch(e){}}
}
function tdsPutBack(){
  const main=document.getElementById('tdsMain');
  const moved=main?[...main.children]:[];
  if(tdsHold&&tdsHold.isConnected){moved.forEach(n=>tdsHold.before(n));tdsHold.remove();}
  else moved.forEach(n=>n.remove()); /* TODAY가 다시 그려져 새 상자가 이미 제자리에 있음 */
  tdsHold=null;tdsOpenId=null;
}
function tdsClose(fromHistory){
  const o=document.getElementById('tdsScreen');if(!o||o.classList.contains('hide'))return;
  if(!fromHistory&&history.state&&history.state.__tds===tdsHistTok){try{history.back();return;}catch(e){}}
  tdsPutBack();o.classList.add('hide');document.body.classList.remove('tdsOn');tdsHistTok='';
  try{renderTdJump();}catch(e){}
}
window.addEventListener('popstate',()=>{const o=document.getElementById('tdsScreen');if(history.state&&tdsHistTok&&history.state.__tds===tdsHistTok)return; /* 위에 열린 새창(프로젝트 등)만 닫힌 경우 */if(o&&!o.classList.contains('hide'))tdsClose(true);});
/* 위쪽 카드 누르면 ROUTINE 전체 (안의 버튼·체크는 그대로 동작) */
document.addEventListener('click',e=>{
  const hero=e.target.closest('#tdHero');if(!hero)return;
  if(e.target.closest('.thAllBtn')){tdsOpen('routine');return;}
  if(e.target.closest('button,a,input,label,[onclick],.thNext,.thChip,.thTimer'))return;
  tdsOpen('routine');
});
(function(){
  const g=renderLifeGuide;
  renderLifeGuide=function(){
    const r=g.apply(this,arguments);
    try{
      if(tdsOpenId==='routine'||tdsOpenId==='freetime'){ /* 다시 그려진 새 상자를 새 화면으로 다시 옮김 */
        const o=document.getElementById('tdsScreen'),st=o?.scrollTop||0;
        if(tdsNodes(tdsOpenId).length){tdsHold=null;tdsMoveIn(tdsOpenId);tdsTopActs(tdsOpenId);tdsExtra(tdsOpenId);if(o)o.scrollTop=st;}
      }
      renderTdJump();
    }catch(e){}
    return r;
  };
  const th=renderTodayHero;
  renderTodayHero=function(){
    const r=th.apply(this,arguments);
    try{const h=document.getElementById('tdHero');if(h&&!h.querySelector('.thAllBtn')&&!document.body.classList.contains('secOff-routine')&&document.querySelector('#lifeGuide>.lifeBlock[data-sec="routine"],#tdsMain>.lifeBlock[data-sec="routine"]'))h.insertAdjacentHTML('beforeend','<button type="button" class="thAllBtn">전체 루틴 보기 ›</button>');}catch(e){}
    return r;
  };
  ['renderProjects','renderOneOffQuick','renderOneOffTodayLogs'].forEach(n=>{try{const f=window[n];if(typeof f!=='function')return;window[n]=function(){const r=f.apply(this,arguments);try{renderTdJump();if(tdsOpenId&&n!=='renderProjects')tdsExtra(tdsOpenId);}catch(e){}return r;};}catch(e){}});
  try{const ln=lifeNavigate;lifeNavigate=function(){if(tdsOpenId)tdsClose(true);return ln.apply(this,arguments);};}catch(e){}
  setTimeout(()=>{try{renderTdJump();renderTodayHero();}catch(e){}},400);
})();

/* ===== 바로가기 버튼: 동그라미 아이콘 + 이름·설명, 세로 가운데 (2026-11-16) ===== */

/* ===== 프로젝트 색: 데일리케어처럼 테마 색 순서로 순환 (지금 테마 색부터, 만든 순서 기준) ===== */
const PJ_CYC=['red','orange','yellow','green','aqua','blue','purple','pink','slate'];
function pjColorName(p){let st=PJ_CYC.indexOf(getThemeColor());if(st<0)st=3;return PJ_CYC[(st+pjIdx(p))%PJ_CYC.length];}
pjIdx=function(p){const all=pjLoad().slice().sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));return Math.max(0,all.findIndex(x=>x.id===p.id));};
pjColors=function(){const n=Math.max(7,pjLoad().length);const a=[];for(let i=0;i<n;i++)a.push(calRtColor(i));return a;};
(function(){
  const pr=pjRowHTML;
  pjRowHTML=function(p){const h=pr.apply(this,arguments);try{return h.replace('<div class="pjRow"',`<div class="pjRow pjTint rcc-${pjColorName(p)}"`);}catch(e){return h;}};
})();

/* ===== FREE TIME 색: 활동 순서대로 테마 색 순환(파스텔) — TODAY는 한 날만 색, RECORD 그래프도 같은 색 (2026-11-16) ===== */
const FT_CYC=['red','orange','yellow','green','aqua','blue','purple','pink','slate'];
function ftOrderIds(){
  let ids=[...document.querySelectorAll('.freeChipWrap[data-routine-id]')].map(w=>w.dataset.routineId);
  if(!ids.length)try{ids=loadLifeRoutines().filter(r=>r.block==='free').map(r=>r.id);}catch(e){}
  return [...new Set(ids)];
}
function ftColorOfIndex(i){let st=FT_CYC.indexOf(getThemeColor());if(st<0)st=3;return FT_CYC[(st+i)%FT_CYC.length];}
function ftColorById(id){const i=ftOrderIds().indexOf(id);return i<0?'':ftColorOfIndex(i);}
function ftHex(c,k){let dark=false;try{const m=themeMode();dark=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);}catch(e){}try{return THEME_PALETTES[c][dark?'dark':'light'].base[k||'g'];}catch(e){return '';}}

function ftTintRecord(root){
  try{
    const rs=loadLifeRoutines(),ids=ftOrderIds();
    const byName={};ids.forEach((id,i)=>{const r=rs.find(x=>x.id===id);if(r&&r.name&&!(r.name in byName))byName[r.name]=ftHex(ftColorOfIndex(i),'g');});
    (root||document).querySelectorAll('rect').forEach(rc=>{const t=rc.querySelector('title');if(!t)return;const nm=t.textContent.split(' · ')[0];if(byName[nm])rc.setAttribute('fill',byName[nm]);});
    (root||document).querySelectorAll('.rr-leisure-item').forEach(it=>{const nm=it.querySelector('span')?.textContent;const sw=it.querySelector('.rr-leisure-swatch');if(sw&&byName[nm])sw.style.background=byName[nm];});
  }catch(e){}
}
(function(){
  const g=renderLifeGuide;renderLifeGuide=function(){const r=g.apply(this,arguments);try{ftTintToday();}catch(e){}return r;};
  const rd=renderRecordDashboard;renderRecordDashboard=function(){const r=rd.apply(this,arguments);try{ftTintRecord(document.getElementById('viewAll_v2')||document);}catch(e){}return r;};
  try{const rc=renderLifeCalendar;renderLifeCalendar=function(){const r=rc.apply(this,arguments);try{ftTintRecord(document.getElementById('viewCalendar')||document);}catch(e){}return r;};}catch(e){}
  setTimeout(()=>{try{ftTintToday();}catch(e){}},400);
})();

/* ===== 새 화면 보강 (2026-11-16 v3) =====
   · 최근 7일 캡슐 누르면 그날 기록 바로 고치기 (그날로 잠깐 이동 → 창 닫으면 원래 날짜로)
   · FREE TIME 은 TODAY에서는 테마색 하나로 (RECORD·캘린더 그래프만 활동별 색) */
let tdsBase=null;
(function(){
  const op=tdsOpen;
  tdsOpen=function(id){if(!tdsOpenId)tdsBase=lifeLogKey();return op.apply(this,arguments);};
  const cl=tdsClose;
  tdsClose=function(fromHistory){
    const o=document.getElementById('tdsScreen');const wasOpen=o&&!o.classList.contains('hide');
    const r=cl.apply(this,arguments);
    try{if(wasOpen&&o.classList.contains('hide')&&tdsBase&&lifeLogKey()!==tdsBase){tdsGoDate(tdsBase);}if(o.classList.contains('hide'))tdsBase=null;}catch(e){}
    return r;
  };
  /* 7일 목록은 창을 연 날 기준으로 고정 */
  const ex=tdsExtra;
  tdsExtra=function(id){
    const keep=activeDateKey;let r;
    try{if(tdsBase&&tdsBase!==lifeLogKey()){const real=getLocalDateKey(new Date());activeDateKey=tdsBase===real?'':tdsBase;}r=ex.apply(this,arguments);}finally{activeDateKey=keep;}
    try{tdsMarkEditable(id);tdsSubSync();}catch(e){}
    return r;
  };
  ftTintToday=function(){document.querySelectorAll('.freeChipWrap.ftTint').forEach(w=>{w.classList.remove('ftTint');[...w.classList].filter(x=>x.startsWith('rcc-')).forEach(x=>w.classList.remove(x));});};
})();
function tdsGoDate(k){
  const real=getLocalDateKey(new Date());
  if(k===real||!k){if(typeof backToToday==='function')backToToday();}
  else{const dp=document.getElementById('datePicker');if(dp){dp.value=k;loadDate();}}
}
function tdsSubSync(){
  const sub=document.getElementById('tdsSub');if(!sub||!tdsOpenId)return;
  const k=lifeLogKey();
  if(tdsBase&&k!==tdsBase)sub.innerHTML=`<b class="tdsEditing">${tdsDayLabel(k)} 기록 고치는 중</b> · <button type="button" class="tdsLink" onclick="tdsGoDate(tdsBase);setTimeout(()=>{try{tdsExtra(tdsOpenId)}catch(e){}},50)">돌아가기</button>`;
  else sub.textContent=TDS_SUB[tdsOpenId]||'';
}
/* FREE TIME 캡슐: data 붙여서 누르면 그날 기록 열기 */
function tdsMarkEditable(id){
  if(id!=='freetime')return;
  const box=document.getElementById('tdsExtra');if(!box)return;
  const base=tdsBase||lifeLogKey(),days=[];for(let i=0;i<7;i++)days.push(periodAddDays(base,-i));
  const ids=new Set([...document.querySelectorAll('#tdsMain .freeChipWrap')].map(w=>w.dataset.routineId));
  const all=loadLifeLogs(),rs=loadLifeRoutines();
  const dayEls=[...box.querySelectorAll('.tdsDay')];let di=0;
  days.forEach(k=>{
    const ls=(Array.isArray(all[k])?all[k]:[]).filter(l=>ids.has(l.routineId)&&rs.find(x=>x.id===l.routineId));
    if(!ls.length)return;const el=dayEls[di++];if(!el)return;
    const items=[...el.querySelectorAll('.tdsLogIt')];
    ls.forEach((l,j)=>{const it=items[j];if(!it)return;const r=rs.find(x=>x.id===l.routineId);if(!r||r.type==='check')return;
      const b=document.createElement('button');b.type='button';b.className='tdsLogIt';b.innerHTML=it.innerHTML;
      b.onclick=()=>tdsEditFree(k,l.routineId);it.replaceWith(b);});
  });
}
function tdsEditFree(k,id){
  if(k!==lifeLogKey())tdsGoDate(k);
  setTimeout(()=>{try{tdsSubSync();handleRoutineRowTap(null,id);}catch(e){}},60);
}

/* ===== 크기·접기 보강 (2026-11-16 v4): 글자 크기 설정(rem)에 맞춰 커지게 ===== */
renderTdJump=function(){
  const hero=document.getElementById('tdHero');if(!hero)return;
  let row=document.getElementById('tdJump');const t=tdJumpTargets();
  if(!t.length){row?.remove();return;}
  if(!row){row=document.createElement('div');row.id='tdJump';row.className='tdJump';}
  if(row.previousElementSibling!==hero)hero.after(row);
  row.innerHTML=t.map(([id,ic,name,n])=>`<button type="button" class="tdJumpBtn tdJ3" onclick="tdsOpen('${id}')"><span class="tdJIn"><span class="tdJIc">${ic}${n?`<b>${n}</b>`:''}</span><span class="tdJT"><span class="tdJName">${name}</span><small>${tdJumpSub(id)}</small></span></span></button>`).join('');
};
/* 새 화면 ROUTINE: 시간대 상자 접기·펼치기 (기본은 펼침, 직접 접은 건 유지) */
lbToggle=function(id){
  const k=lifeLogKey()+'|'+id,sec=document.querySelector(`#lifeGuide>[data-lbid="${id}"],#tdsMain>[data-lbid="${id}"]`);
  const wasFold=sec?sec.classList.contains('lbFold'):true;lbManual[k]=wasFold;renderLifeGuide();
};
(function(){
  const mv=tdsMoveIn;
  tdsMoveIn=function(id){
    const r=mv.apply(this,arguments);
    try{if(id==='routine')document.querySelectorAll('#tdsMain>.lifeBlock[data-sec="routine"]').forEach(sec=>{
      const m=lbManual[lifeLogKey()+'|'+sec.dataset.lbid];sec.classList.toggle('lbFold',m===false);});}catch(e){}
    return r;
  };
})();

/* ===== 캘린더: 그날의 일기장 한 장 (2026-11-16) =====
   한 상자 안에 그날 한 것만 짧게. 기록 없는 항목·빈 상자는 숨김. 줄마다 '고치기 ›' → TODAY 그날로 가서 바로 고치기 */
function calGoEdit(k,sec){
  openTodayForDate(k);
  const map={routine:'routine',freetime:'freetime',reading:'freetime',quicklog:'quicklog',meals:'routine'};
  if(map[sec])setTimeout(()=>{try{tdsOpen(map[sec]);}catch(e){}},120);
}
function calCompact(k){
  const root=document.getElementById('calendarDetail');if(!root||!k)return;
  if(root.querySelector('.calSheet'))return;
  const head=root.querySelector('.calSelHead');
  const cards=[...root.querySelectorAll('#calendarDayOverview>.rc-card, #calendarDetail>.calInfoCard, #calendarDetail>.pjDay, #calendarDetail>.qlWrap, #calendarDetail>[data-sec]')].filter((c,i,a)=>a.indexOf(c)===i&&!c.closest('.calSheet'));
  if(!cards.length)return;
  const sheet=document.createElement('div');sheet.className='calSheet';
  (head||root.firstChild)?(head?head.after(sheet):root.prepend(sheet)):root.appendChild(sheet);
  cards.forEach(c=>sheet.appendChild(c));
  document.getElementById('calendarDayOverview')?.classList.add('hide');
  const secOf=c=>{const t=(c.querySelector('h4,.rc-section-title,.pjDayCap')?.textContent||'').trim().toUpperCase();
    if(c.dataset.sec)return c.dataset.sec;if(/READING/.test(t))return 'reading';if(/FREE/.test(t))return 'freetime';if(/MEAL/.test(t))return 'meals';if(/NOTE/.test(t))return 'note';if(/QUICK/.test(t))return 'quicklog';if(/PROJECT/.test(t))return 'project';return '';};
  cards.forEach(c=>{
    const sec=secOf(c);c.dataset.calsec=sec;
    /* 데일리케어는 원래 막대 그대로 */
    if(sec==='routine'){
      let d=0,t=0;c.querySelectorAll('.rc-block-head').forEach(h=>{const v=+(h.querySelector('.rc-value')?.textContent||0);const m=(h.querySelectorAll('.rc-meta')[1]?.textContent||'').match(/\d+/);d+=v;t+=m?+m[0]:0;});
      if(!t||(!d&&k!==getLocalDateKey(new Date())))c.classList.add('calEmpty');
      else{const blocks=[...c.querySelectorAll(':scope>details.rc-block')];const more=document.createElement('details');more.className='calRtMore';
        more.innerHTML=`<summary><span class="calRtSum"><b>${d}</b> / ${t}</span><span class="rc-bar"><i style="width:${Math.round(d/t*100)}%"></i></span><span class="calRtOpen">시간대별 ▾</span></summary>`;
        blocks.forEach(b=>more.appendChild(b));c.appendChild(more);}
    }
    if(sec==='note'){const txt=c.textContent;if(/기록 없음/.test(txt)&&!c.querySelector('img'))c.classList.add('calEmpty');}
    const h=c.querySelector(':scope>h4');
    if(h&&sec&&sec!=='note'&&sec!=='project'&&!h.querySelector('.calEditGo'))h.insertAdjacentHTML('beforeend',`<button type="button" class="calEditGo" onclick="event.stopPropagation();calGoEdit('${k}','${sec}')">고치기 ›</button>`);
  });
  const shown=[...sheet.children].filter(c=>!c.classList.contains('calEmpty')&&!c.classList.contains('periodCard')&&c.dataset.calsec!=='project');
  if(!shown.length&&k>getLocalDateKey(new Date())){ /* 미래 날짜: 빈 상자 대신 안내 (프로젝트는 달력 마름모로만) */
    if(!sheet.querySelector('.periodCard')){sheet.style.display='none';root.insertAdjacentHTML('beforeend','<div class="calFuture"><div class="calFutureMain">아직 오지 않은 하루예요</div><div class="calFutureSub">그날이 오면 천천히 채워 가요</div></div>');}
    return;
  }
  if(!shown.length)sheet.insertAdjacentHTML('afterbegin',`<div class="calNone">이 날은 남긴 기록이 없어요.<br><button type="button" class="tdsLink" onclick="openTodayForDate('${k}')">기록하러 가기</button></div>`);
}
(function(){
  const d=renderCalendarDetail;
  renderCalendarDetail=function(k){const r=d.apply(this,arguments);try{calCompact(k||(typeof calSelectedKey!=='undefined'?calSelectedKey:''));}catch(e){console.warn(e);}return r;};
})();

/* ===== 프로젝트 마감 → 캘린더로 (2026-11-16) ===== */
function pjOpenCal(k){
  if(!k)return;
  try{if(tdsOpenId)tdsClose(true);}catch(e){}
  const [y,m]=k.split('-').map(Number);calendarCursor=new Date(y,m-1,1);calendarSelectedKey=k;
  lifeNavigate('calendar');try{renderLifeCalendar();}catch(e){}
  setTimeout(()=>{document.querySelector('.calSelHead')?.scrollIntoView({block:'start',behavior:'smooth'});},120);
}
(function(){
  const pr=pjRowHTML;
  pjRowHTML=function(p){const h=pr.apply(this,arguments);try{if(p&&p.due)return h.replace('<span class="pjDue">',`<span class="pjDue pjDueGo" role="button" title="캘린더에서 보기" onclick="event.stopPropagation();pjOpenCal('${p.due}')">`);}catch(e){}return h;};
})();

/* ===== 글자 크기 단계 v3 (2026-11-16): 기본 = 예전 '작게'(가장 예쁜 크기), 크게는 한 단계만 살짝 =====
   작게 15 · 기본 16 · 크게 18 (예전 16·19·22). 한 번만 옮김: 작게→기본(보이는 크기 그대로), 기본·크게→크게 */
(function(){
  try{
    FONT_SIZE_ROOT_PX.small=15;FONT_SIZE_ROOT_PX.normal=16;FONT_SIZE_ROOT_PX.large=18;
    if(localStorage.getItem('fontScaleMigrated_v3')!=='done'){
      const v=localStorage.getItem(FONT_SIZE_KEY);
      if(v==='small')localStorage.setItem(FONT_SIZE_KEY,'normal');
      else if(v==='normal'||v==='large')localStorage.setItem(FONT_SIZE_KEY,'large');
      localStorage.setItem('fontScaleMigrated_v3','done');
    }
    applyFontSizeSetting();
  }catch(e){}
})();

/* 바로가기 버튼: 글자가 한 줄에 안 들어가면 아이콘 위·글자 아래로 (글자 크기 설정·폰 폭에 맞춰 자동) */
function tdJFit(){
  const row=document.getElementById('tdJump');if(!row)return;
  row.classList.remove('tdJStack');
  const over=[...row.querySelectorAll('.tdJName,.tdJT small')].some(e=>e.scrollWidth>e.clientWidth+1);
  if(over)row.classList.add('tdJStack');
}
(function(){
  const r=renderTdJump;renderTdJump=function(){const x=r.apply(this,arguments);try{requestAnimationFrame(tdJFit);}catch(e){}return x;};
  window.addEventListener('resize',()=>{try{tdJFit();}catch(e){}});
  try{const a=applyFontSizeSetting;applyFontSizeSetting=function(){const x=a.apply(this,arguments);try{requestAnimationFrame(tdJFit);}catch(e){}return x;};}catch(e){}
  setTimeout(()=>{try{tdJFit();}catch(e){}},500);
})();

/* ===== 글자 크기 단계 v4 (2026-11-16): 작게 16 · 기본 18 · 크게 20 =====
   예전 값은 보이는 크기 그대로 옮김: (v3) 기본16→작게 · 크게18→기본 · 작게15→작게 */
(function(){
  try{
    FONT_SIZE_ROOT_PX.small=16;FONT_SIZE_ROOT_PX.normal=18;FONT_SIZE_ROOT_PX.large=20;
    if(localStorage.getItem('fontScaleMigrated_v4')!=='done'){
      const v=localStorage.getItem(FONT_SIZE_KEY);
      if(localStorage.getItem('fontScaleMigrated_v3')==='done'&&v){
        if(v==='normal')localStorage.setItem(FONT_SIZE_KEY,'small');
        else if(v==='large')localStorage.setItem(FONT_SIZE_KEY,'normal');
      }
      localStorage.setItem('fontScaleMigrated_v4','done');
    }
    applyFontSizeSetting();
  }catch(e){}
})();

/* ===== 새 창 최근 7일: 캡슐 대신 줄 목록 (한 기록 = 한 줄, 독서는 책 제목) · 프로젝트 할 일 줄 전체 눌러 체크 (2026-11-17) ===== */
(function(){
  const esc=v=>escapeLife(v);
  function ftLines(k,ids){
    const all=loadLifeLogs(),rs=loadLifeRoutines(),out=[];
    const ls=(Array.isArray(all[k])?all[k]:[]).filter(l=>ids.has(l.routineId));
    let rd={};try{rd=loadReadingLogs()||{};}catch(e){}
    ls.forEach(l=>{
      const r=rs.find(x=>x.id===l.routineId);if(!r)return;
      let col='';try{col=ftDotHex(ftColorById(r.id))||'';}catch(e){}
      const tap=r.type==='check'?'':`tdsEditFree('${k}','${r.id}')`;
      let v='';try{if(r.type==='time'&&Number(l.duration)>0)v=formatDurationMin(l.duration);else if(r.type==='count')v=countMetaText(r,l)||'';}catch(e){}
      const ents=freeLogEntries(l);
      const isRead=r.id==='free_read'||r.name==='독서';
      const books=isRead&&Array.isArray(rd[k])?rd[k].filter(x=>x&&Number(x.minutes)>0):[];
      if(books.length){
        let sum=0;
        books.forEach(b=>{sum+=Number(b.minutes)||0;out.push({col,n:r.name,s:readingTitleOf(b.bookId),v:formatDurationMin(Number(b.minutes)||0),tap});});
        const rest=(Number(l.duration)||0)-sum;
        if(r.type==='time'&&rest>0)out.push({col,n:r.name,s:'',v:formatDurationMin(rest),tap});
        ents.forEach(e=>out.push({col,n:r.name,s:e,v:'',tap}));
        return;
      }
      if(ents.length>1){ents.forEach((e,i)=>out.push({col,n:r.name,s:e,v:i===0?v:'',tap}));return;}
      out.push({col,n:r.name,s:ents[0]||'',v:v||(r.type==='check'?'✓':''),tap});
    });
    return out;
  }
  function lineHTML(x){
    const inner=`${x.col!==undefined?`<i class="tdsLnDot"${x.col?` style="background:${x.col}"`:''}></i>`:''}<span class="tdsLnN">${esc(x.n)}</span>${x.s?`<span class="tdsLnS">${esc(x.s)}</span>`:'<span class="tdsLnS"></span>'}${x.v?`<span class="tdsLnV">${esc(x.v)}</span>`:''}`;
    return x.tap?`<button type="button" class="tdsLn" onclick="${x.tap}">${inner}</button>`:`<div class="tdsLn">${inner}</div>`;
  }
  const prev=tdsExtra;
  tdsExtra=function(id){
    const r=prev.apply(this,arguments);
    try{
      if(id!=='freetime'&&id!=='quicklog')return r;
      const box=document.getElementById('tdsExtra');if(!box)return r;
      const base=tdsBase||lifeLogKey(),days=[];for(let i=0;i<7;i++)days.push(periodAddDays(base,-i));
      const ids=new Set([...document.querySelectorAll('#tdsMain .freeChipWrap')].map(w=>w.dataset.routineId));
      const rows=days.map(k=>{
        const ln=id==='freetime'?ftLines(k,ids):quickLogItems(k,false).map(x=>({n:String(x.n||'').replace(/⟪[a-z0-9_]+⟫\s*/g,''),s:'',v:x.t||'',tap:x.c||'',col:(()=>{try{return qlColorByName(String(x.n||'').replace(/⟪[a-z0-9_]+⟫\s*/g,''))||'';}catch(e){return '';}})()})) /* FREE TIME처럼 항목마다 색 점 + 이름 */;
        return ln.length?`<div class="tdsDay tdsDayL"><div class="tdsDayK">${tdsDayLabel(k)}</div><div class="tdsDayLs">${ln.map(lineHTML).join('')}</div></div>`:'';
      }).join('');
      if(rows){const head=box.querySelector('.tdsSecT');box.innerHTML=(head?head.outerHTML:'<div class="tdsSecT">최근 7일</div>')+rows;}
    }catch(e){}
    return r;
  };

  /* 프로젝트: 할 일 줄 전체를 눌러 체크 (일상 루틴과 같게), 프로젝트 이름 쪽을 누르면 편집 */
  const pr=pjRowHTML;
  pjRowHTML=function(p){
    let h=pr.apply(this,arguments);
    try{
      h=h.replace(/<div class="pjNext"><button type="button" class="pjChk" aria-label="완료" onclick="event\.stopPropagation\(\);pjToggle\('([^']+)','([^']+)'\)"><\/button>/g,
        (m,pid,tid)=>`<div class="pjNext pjTap${pjPend[tid]?' pjWait':''}" role="button" tabindex="0" aria-label="완료로 표시" data-tid="${tid}" onclick="pjTapTask(event,'${pid}','${tid}')"><span class="pjChk${pjPend[tid]?' on':''}"></span>`);
      h=h.replace(/(<div class="pjTop">[\s\S]*?)(<\/div>)/,'$1<span class="pjGo" aria-hidden="true">›</span>$2');
    }catch(e){}
    return h;
  };
})();
const pjPend={};
function pjTapTask(e,pid,tid){
  if(e){e.stopPropagation();e.preventDefault&&e.preventDefault();}
  const rowsOf=()=>[...document.querySelectorAll(`.pjNext[data-tid="${tid}"]`)];
  if(pjPend[tid]){clearTimeout(pjPend[tid]);delete pjPend[tid];rowsOf().forEach(r=>{r.classList.remove('pjWait');r.querySelector('.pjChk')?.classList.remove('on');});return;}
  rowsOf().forEach(r=>{r.classList.add('pjWait');r.querySelector('.pjChk')?.classList.add('on');});
  pjPend[tid]=setTimeout(()=>{delete pjPend[tid];try{pjToggle(pid,tid);}catch(err){}},900);
}

/* ===== 이전 기록 순서 통일 (2026-11-18): 어디서나 '자주 쓴 순, 같으면 최근에 쓴 순'
   - 칩·더 보기·검색·기록 틀 선택지 모두 같은 기준
   - 횟수는 실제로 기록한 횟수(같은 내용을 여러 번 쓰면 그만큼) ===== */
function rcFreqOrder(occ,keyOf){ /* occ: 최근 것부터 나열된 전체 기록(중복 포함) → 중복 없이 자주 순·최근 순 */
  const m=new Map();
  occ.forEach((x,i)=>{const k=keyOf(x);if(!k)return;const e=m.get(k);if(e)e.n++;else m.set(k,{x,n:1,i});});
  return [...m.values()].sort((a,b)=>b.n-a.n||a.i-b.i).map(e=>e.x);
}
function rcDaysDesc(obj){return Object.keys(obj||{}).sort().reverse();}
function rcFreeOcc(routineId){
  const all=loadLifeLogs(),occ=[];
  rcDaysDesc(all).forEach(k=>{(Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(log=>{
    if(!log||log.routineId!==routineId)return;
    [String(log.memo||'')].concat(Array.isArray(log.extra)?log.extra.map(x=>String(x||'')):[]).forEach(raw=>{const t=raw.trim();if(t)occ.push(t);});
  });});
  return occ;
}
/* 칩: 넘겨받은 목록을 자주 순·최근 순으로 제자리 정렬 (더 보기·고르기와 순서가 같아짐) */
rcRank=function(items,textOf,counts){
  const idx=items.map((x,i)=>i);
  const sorted=idx.slice().sort((a,b)=>(counts.get(textOf(items[b]))||0)-(counts.get(textOf(items[a]))||0)||a-b).map(i=>items[i]);
  items.splice(0,items.length,...sorted);
  return items.map((x,i)=>i);
};
(function(){
  const ra=rcAttach;
  rcAttach=function(o){
    try{ /* 식사·자유 메모 목록은 이미 자주 순·최근 순으로 정렬돼 있으니 그 순서 그대로 */
      if(o&&o.input&&o.input.id==='routineInputValue'&&typeof routineInputContext!=='undefined'&&routineInputContext&&routineInputContext.mode==='free')o.counts=null;
    }catch(e){}
    return ra.apply(this,arguments);
  };
})();
/* 기록 틀 선택지: 실제 기록 전체(중복 포함)로 횟수 세기 */
function tplHistTextsAll(rid){
  rid=String(rid);
  try{
    if(rid.startsWith('ol:')){
      const id=rid.slice(3),name=id==='snack'?'':tplItemName(rid),all=loadOneOffLogs(),sn=loadSnackRecords(),out=[];
      [...new Set(Object.keys(all).concat(Object.keys(sn)))].sort().reverse().forEach(k=>{
        (Array.isArray(sn[k])?sn[k]:[]).slice().reverse().forEach(x=>{if(!x||String(x.label||'')!==name)return;const t=String(x.text||'').trim();if(t)out.push(t);});
        (Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(x=>{if(!x||x.defId!==id)return;const t=String(x.memo||'').trim();if(t)out.push(t);});
      });
      return out;
    }
    const r=loadLifeRoutines().find(x=>x.id===rid);
    if(isMealFreeRoutine(r)){
      const ids=new Set(loadLifeRoutines().filter(x=>isMealFreeRoutine(x)).map(x=>x.id)),all=loadLifeLogs(),out=[];
      rcDaysDesc(all).forEach(k=>{(Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(l=>{if(l&&ids.has(l.routineId)){const t=String(l.memo||'').trim();if(t)out.push(t);}});});
      return out;
    }
    return rcFreeOcc(rid);
  }catch(e){return tplHistTexts(rid);}
}

/* ===== 새 창(일상 루틴·FREE TIME·QUICK LOG) 제목 옆 날짜 칩: ‹ 11.17 TUE › 눌러서 다른 날 기록 (2026-11-18) ===== */
function tdsDateHas(id){return id==='routine'||id==='freetime'||id==='quicklog';}
function tdsDateLabel(k){try{const d=new Date(k+'T12:00');return `${d.getMonth()+1}.${String(d.getDate()).padStart(2,'0')} ${['SUN','MON','TUE','WED','THU','FRI','SAT'][d.getDay()]}`;}catch(e){return k;}}
function tdsDatePick(k){
  const today=getLocalDateKey(new Date());
  if(!k)return;if(k>today)k=today;
  if(k===lifeLogKey())return;
  tdsGoDate(k);
  setTimeout(()=>{try{tdsExtra(tdsOpenId);}catch(e){}try{tdsDateRender();}catch(e){}},60);
}
function tdsDateStep(n){tdsDatePick(periodAddDays(lifeLogKey(),n));}
function tdsDateRender(){
  const t=document.getElementById('tdsTitle');if(!t)return;
  let row=t.parentElement;
  if(!row.classList.contains('tdsTRow')){const r=document.createElement('div');r.className='tdsTRow';t.before(r);r.appendChild(t);row=r;}
  let c=document.getElementById('tdsDate');
  if(!tdsOpenId||!tdsDateHas(tdsOpenId)){if(c)c.remove();return;}
  if(!c){c=document.createElement('span');c.id='tdsDate';c.className='tdsDate';row.appendChild(c);}
  const k=lifeLogKey(),today=getLocalDateKey(new Date());
  c.classList.toggle('off',k!==today);
  c.innerHTML=`<button type="button" class="tdsDArr" aria-label="전날" onclick="tdsDateStep(-1)">‹</button><label class="tdsDLab">${tdsDateLabel(k)}<input type="date" class="tdsDIn" value="${k}" max="${today}" onchange="tdsDatePick(this.value)" aria-label="날짜 고르기"></label><button type="button" class="tdsDArr" aria-label="다음 날" onclick="tdsDateStep(1)"${k>=today?' disabled':''}>›</button>`;
}
(function(){
  const ss=tdsSubSync;
  tdsSubSync=function(){
    const r=ss.apply(this,arguments);
    try{tdsDateRender();
      const sub=document.getElementById('tdsSub'),k=lifeLogKey(),today=getLocalDateKey(new Date());
      if(sub&&tdsOpenId&&tdsDateHas(tdsOpenId)&&k!==today&&(!tdsBase||tdsBase===today||k===tdsBase))sub.innerHTML=`<span class="tdsPast">지난 날 기록을 고치는 중</span> · <button type="button" class="tdsLink" onclick="tdsDatePick(getLocalDateKey(new Date()))">오늘로</button>`;
    }catch(e){}
    return r;
  };
  const op=tdsOpen;
  tdsOpen=function(){const r=op.apply(this,arguments);try{tdsDateRender();}catch(e){}return r;};
})();

/* QUICK LOG 떠 있는 + 버튼 없앰 (위쪽 QUICK LOG 버튼과 겹침) (2026-11-18) */
qlFabSync=function(){const f=document.getElementById('qlFab');if(f)f.remove();document.body.classList.remove('qlFabOn');};
try{qlFabSync();}catch(e){}

/* 11/19: 책 '읽은 곳' 선택지에 예전 기록의 '기타'는 띄우지 않음 (그 책을 열 때만 보임) */
(function(){
  const en=ensureBookSelectOptions;
  ensureBookSelectOptions=function(){const r=en.apply(this,arguments);try{const sel=document.getElementById('bookSource');[...(sel?sel.options:[])].forEach(o=>{if((o.value||o.text)==='기타'&&sel.value!=='기타')o.remove();});}catch(e){}return r;};
  const ob=openBookModal;
  openBookModal=async function(id){const r=await ob.apply(this,arguments);try{const sel=document.getElementById('bookSource');const b=id&&loadBooks().find(x=>x.id===id);[...sel.options].forEach(o=>{if((o.value||o.text)==='기타'&&!(b&&b.source==='기타'))o.remove();});if(b&&b.source==='기타'&&sel.value!=='기타'){const o=document.createElement('option');o.textContent='기타';sel.insertBefore(o,sel.querySelector('option[value="__custom__"]'));sel.value='기타';}}catch(e){}return r;};
})();

/* 로그온리와 같게: 판매용: 시간형 데일리케어 — 기록 전 '목표 7시간', 기록 후 '기록 7시간 30분' (세부 시각은 카드를 누르면) */
(function(){
  if(typeof renderSleep!=='function')return;
  const prev=renderSleep;
  renderSleep=function(){
    const r=prev.apply(this,arguments);
    try{
      const el=document.getElementById('sleepText');if(!el)return r;
      if(loadSleepSession()?.startAt)return r;
      const def=dailyCareDef('sleep')||{},t=Number(def.target)||0;
      const x=calendarDaySleepRecord(activeDateKey);
      if(Number.isFinite(x.dur))el.textContent=`기록 ${formatDailyCareDuration(x.dur)}`;
      else el.textContent=t?`목표 ${formatDailyCareDuration(Math.round(t*60))}`:'기록 없음';
    }catch(e){}
    return r;
  };
  try{renderSleep();}catch(e){}
})();
(function(){
  if(typeof renderCustomDailyCare!=='function')return;
  const prev=renderCustomDailyCare;
  renderCustomDailyCare=function(){
    const r=prev.apply(this,arguments);
    try{
      loadDailyCareDefinitions().map(normalizeDailyCareDefinition).filter(d=>!d.builtin&&!d.oneOff&&d.type==='duration').forEach(d=>{
        const meta=document.querySelector(`.dailyCareItemCard[data-daily-care-id="${d.id}"] .dailyCareMeta`);if(!meta)return;
        if(getDailyCareDurationSession(d.id)?.startAt)return;
        const raw=readDailyCareMetricValue(activeDateKey,d.id),val=raw&&typeof raw==='object'?raw:null;
        const g=Number(d.durationGoalMinutes)||0;
        if(val&&Number.isFinite(Number(val.minutes)))meta.textContent=`기록 ${formatDailyCareDuration(Number(val.minutes))}`;
        else if(!val||(!val.start&&!val.end))meta.textContent=g?`목표 ${formatDailyCareDuration(g)}`:'기록 없음';
      });
    }catch(e){}
    return r;
  };
  try{renderCustomDailyCare();}catch(e){}
})();

/* 책 별점: 비어 있을 때 빈 상자 대신 안내 */
try{const o=document.querySelector('#bookRating option[value=""]');if(o&&!o.textContent)o.textContent='선택 안 함';}catch(e){}

/* ===== 맨 위 인사 (2026-11-20): 정한 시간대 안에서만 시간대 인사, 그 밖(시간대 사이·마지막 시간대 뒤)에는 안부 인사가 돌아가며 나옴 ===== */
const LG_HELLO=[
  ['leaf','오늘은 어떤 하루를 보내고 있나요?'],['cloud','오늘 하루도 평온하게 흘러가길 바라요'],['sparkle','오늘은 마음이 조금 가벼웠으면 좋겠어요'],['rose','소소한 즐거움이 하나쯤 있었나요?'],
  ['moon','토닥토닥'],['bed','아무것도 하지 않는 시간도 소중해요'],['sparkle','특별하지 않아도 충분히 소중한 하루예요'],
  ['leaf','어깨에 힘을 살짝 풀어볼까요?'],['cloud','잠깐 하늘을 바라보는 것도 좋겠어요'],['drop','깊게 숨 한 번, 마음에도 여유 한 스푼'],
  ['rose','똑똑! 오늘의 안부를 물으러 왔어요'],['sparkle','반짝이는 순간 하나쯤 만나길 바라요'],['sun','마음에 작은 햇살 하나 놓고 갈게요'],['star','어쩐지 좋은 일이 생길 것 같은 날이에요'],['leaf','살랑살랑, 마음에도 바람이 불었으면']];
function thHelloNow(){
  try{
    const st=lbNowState();if(st&&st.mode==='now')return null; /* 정한 시간대 안 → 시간대 인사 */
    const now=new Date(),slot=Math.floor(now.getTime()/36e5); /* 한 시간마다 바뀜 */
    const x=LG_HELLO[(slot*7)%LG_HELLO.length];
    return [appIconSvg(x[0])?x[0]:'leaf',x[1]];
  }catch(e){return null;}
}

/* ===== 이전 기록 순서 (2026-11-20)
   - 식사(아침·점심·저녁): 이 식사에서 자주 쓴 것 먼저 → 다른 식사에서 자주 쓴 것. 더 보기에서 '최신순'은 모든 식사 기준
   - 식사 말고는(자유 메모·간식·QUICK LOG·기록 틀 칸): 최근에 쓴 순 ===== */
function rcRecentOrder(occ,keyOf){const seen=new Set(),out=[];occ.forEach(x=>{const k=keyOf(x);if(!k||seen.has(k))return;seen.add(k);out.push(x);});return out;}
function rcMealOcc(routineId){
  const routines=loadLifeRoutines();
  const mealIds=new Set(routines.filter(r=>isMealFreeRoutine(r)).map(r=>r.id));
  const all=loadLifeLogs(),occ=[];
  rcDaysDesc(all).forEach(k=>{(Array.isArray(all[k])?all[k]:[]).slice().reverse().forEach(log=>{
    if(!log||!mealIds.has(log.routineId))return;
    const text=String(log.memo||'').trim();if(!text)return;
    const place=String(log.place||'').trim(),vals={};
    try{mealLogIds(log).forEach(id=>{vals[id]=mealItemValue(log,id);});}catch(e){}
    occ.push({text,place,vals,rid:log.routineId,day:k});
  });});
  return occ;
}
getPreviousMealRecords=function(routineId,limit=1000){
  const target=loadLifeRoutines().find(r=>r.id===routineId);
  if(!isMealFreeRoutine(target))return [];
  const occ=rcMealOcc(routineId);
  const mine=rcFreqOrder(occ.filter(x=>x.rid===routineId),rcMealKey);
  const seen=new Set(mine.map(rcMealKey));
  const rest=rcFreqOrder(occ,rcMealKey).filter(x=>!seen.has(rcMealKey(x)));
  return mine.concat(rest).slice(0,limit);
};
function getPreviousMealRecent(routineId,limit=1000){return rcRecentOrder(rcMealOcc(routineId),rcMealKey).slice(0,limit);}
/* 칩: 넘겨받은 목록 순서를 그대로 씀(목록을 만들 때 이미 정렬함) */
(function(){
  const ra=rcAttach;
  rcAttach=function(o){if(o)o.counts=null;return ra.apply(this,arguments);};
})();
/* 기록 틀 칸 선택지 */
tplHistory=function(rid,tpl){
  rid=String(rid);
  let meal=false;try{meal=!rid.startsWith('ol:')&&isMealFreeRoutine(loadLifeRoutines().find(x=>x.id===rid));}catch(e){}
  const collect=texts=>{const opts={};tpl.fields.forEach((f,i)=>{opts[i]=[];});
    texts.forEach(t=>{const v=tplParse(tpl,t);tpl.fields.forEach((f,i)=>{
      const many=f.type==='multi'||f.type==='people';
      if(f.type!=='pick'&&!many)return;
      const arr=many?(v[i]||[]):[v[i]];
      arr.flatMap(x=>many?String(x||'').split(/\s*[,，+\/\n]\s*/):[x]).forEach(x=>{x=String(x||'').trim();if(x&&x.length<=40)opts[i].push(x);});
    });});return opts;};
  const out={};
  if(meal){
    const occ=rcMealOcc(rid),A=collect(occ.filter(x=>x.rid===rid).map(x=>x.text)),B=collect(occ.map(x=>x.text));
    Object.keys(A).forEach(i=>{const a=rcFreqOrder(A[i],x=>x),s=new Set(a);out[i]=a.concat(rcFreqOrder(B[i],x=>x).filter(x=>!s.has(x)));});
  }else{
    const O=collect(tplHistTextsAll(rid));Object.keys(O).forEach(i=>{out[i]=rcRecentOrder(O[i],x=>x);});
  }
  return out;
};
/* 더 보기(식사): [자주 쓴 순 | 최신순] */
let hpTabs=null;
(function(){
  const op=openHistoryPicker;
  openHistoryPicker=function(items,label){
    hpTabs=null;
    try{
      const ctx=typeof routineInputContext!=='undefined'?routineInputContext:null;
      const open=!document.getElementById('routineInputSheet')?.classList.contains('hide');
      if(!window._rcOl&&open&&ctx&&ctx.mode==='free'&&ctx.id&&isMealFreeRoutine(loadLifeRoutines().find(x=>x.id===ctx.id))){
        hpTabs={on:'freq',freq:items,recent:getPreviousMealRecent(ctx.id)};
      }
    }catch(e){hpTabs=null;}
    return op.apply(this,arguments);
  };
  const rh=renderHistoryPicker;
  renderHistoryPicker=function(){
    const r=rh.apply(this,arguments);
    const list=document.getElementById('historyPickerList');if(!list)return r;
    let seg=document.getElementById('hpSeg');
    if(!hpTabs){if(seg)seg.remove();return r;}
    if(!seg){seg=document.createElement('div');seg.id='hpSeg';seg.className='hpSeg';list.before(seg);}
    seg.innerHTML=`<button type="button" class="${hpTabs.on==='freq'?'on':''}" onclick="hpTab('freq')">자주 쓴 순</button><button type="button" class="${hpTabs.on==='recent'?'on':''}" onclick="hpTab('recent')">최신순</button>`;
    return r;
  };
})();
function hpTab(k){if(!hpTabs)return;hpTabs.on=k;historyPickerItems=hpTabs[k]||[];historyPickerExpanded=false;renderHistoryPicker();}


/* ===== 쉬어가기 (2026-11-20): 여행·휴식 기간에는 루틴을 잠시 쉬어요 =====
   - 설정 → 쉬어가기에서 기간(시작일·끝일·이름) 등록. 여러 개 가능
   - 쉬는 날: TODAY 맨 위에 '쉬어가는 중', 루틴은 그대로 체크 가능, RECORD 달성률에서 빠짐, 캘린더에 잎 표시
   - 앱: 시간대·데일리케어·프로젝트 알림 멈춤 (안부 인사·취침 알림은 그대로)
   - 루틴 하나만: 루틴 편집 → '잠시 쉬기 ~날짜' (그 기간엔 TODAY에서 숨기고 통계에서도 뺌) */
const REST_KEY='restPeriods_v1';
function restLoad(){let a=[];try{a=JSON.parse(localStorage.getItem(REST_KEY)||'[]');}catch(e){}return Array.isArray(a)?a.filter(x=>x&&/^\d{4}-\d{2}-\d{2}$/.test(x.from)&&/^\d{4}-\d{2}-\d{2}$/.test(x.to)):[];}
function restSave(a){try{localStorage.setItem(REST_KEY,JSON.stringify(a));}catch(e){}}
function restOn(k){if(!k)return null;return restLoad().find(x=>x.from<=k&&k<=x.to)||null;}
function restMD(k){const p=String(k||'').split('-');return p.length===3?`${+p[1]}.${+p[2]}`:k;}
function restRange(x){return x.from===x.to?restMD(x.from):`${restMD(x.from)} – ${restMD(x.to)}`;}
function restLeafSvg(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>';}
function routinePausedOn(r,k){return !!(r&&r.pauseUntil&&k&&k<=r.pauseUntil&&k>=(r.pauseFrom||'0000-00-00'));}
/* 루틴 하나 쉬기: 그 기간엔 그날 할 루틴이 아님 */
(function(){
  const sa=scheduleApplies;
  scheduleApplies=function(definition,dateKey){if(routinePausedOn(definition,dateKey))return false;return sa.apply(this,arguments);};
  /* 쉬는 날은 달성률 계산에서 뺌 (한 기록은 그대로 보임) */
  const rs=routineScheduledForRecord;
  routineScheduledForRecord=function(r,dateKey){if(restOn(dateKey))return false;return rs.apply(this,arguments);};
})();
/* TODAY 맨 위 */
(function(){
  const hn=thHelloNow;
  thHelloNow=function(){try{if(restOn(getLocalDateKey(new Date())))return ['leaf','쉬어가는 중이에요'];}catch(e){}return hn.apply(this,arguments);};
  const g=renderTodayHero;
  renderTodayHero=function(){
    const r=g.apply(this,arguments);
    try{
      const el=document.getElementById('tdHero');if(!el)return r;
      el.querySelector('.thRestTag')?.remove();
      const x=restOn(getLocalDateKey(new Date()));el.classList.toggle('isRest',!!x);
      if(x){const sum=el.querySelector('.thSum');const tag=`<div class="thRestTag">${x.name?escapeLife(x.name)+' · ':''}${x.from===x.to?'오늘 하루':restMD(x.to)+'까지'}</div>`;
        if(sum){sum.insertAdjacentHTML('beforebegin',tag);if(/아직 기록이 없어요/.test(sum.textContent))sum.textContent='하고 싶은 것만 가볍게 해요';}}
    }catch(e){}
    return r;
  };
  try{renderTodayHero();}catch(e){}
})();
/* 캘린더: 쉬는 날에 작은 잎, 아래 상세에 한 줄 */
(function(){
  const cal=renderLifeCalendar;
  renderLifeCalendar=function(){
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
  };
  const det=renderCalendarDetail;
  renderCalendarDetail=function(k){
    const r=det.apply(this,arguments);
    try{
      const root=document.getElementById('calendarDetail');if(!root)return r;
      root.querySelector('.rsDetail')?.remove();
      const key=k||calendarSelectedKey,x=restOn(key);
      if(x)root.insertAdjacentHTML('afterbegin',`<div class="rsDetail"><span class="rsIc">${restLeafSvg()}</span><b>쉬어간 날</b><span>${x.name?escapeLife(x.name)+' · ':''}${restRange(x)}</span></div>`);
    }catch(e){}
    return r;
  };
})();
/* 설정 화면 */
function openRest(){restRender();document.getElementById('restModal')?.classList.remove('hide');}
function closeRest(){document.getElementById('restModal')?.classList.add('hide');}
function restAfter(){
  try{renderLifeGuide();}catch(e){}try{renderTodayHero();}catch(e){}try{renderLifeCalendar();}catch(e){}
  try{renderRecordDashboard();}catch(e){}try{window.notiResched&&notiResched();}catch(e){}restSummary();
}
function restSummary(){
  const el=document.getElementById('restSummary');if(!el)return;
  const today=getLocalDateKey(new Date()),now=restOn(today),next=restLoad().filter(x=>x.from>today).sort((a,b)=>a.from<b.from?-1:1)[0];
  el.textContent=now?`쉬는 중 · ${restMD(now.to)}까지`:next?`다음 쉬는 날 ${restRange(next)}`:'여행·휴식 기간에 루틴 잠시 쉬기';
}
function restRender(){
  const el=document.getElementById('restList');if(!el)return;
  const today=getLocalDateKey(new Date());
  const list=restLoad().sort((a,b)=>a.from<b.from?1:-1);
  const live=list.filter(x=>x.to>=today),past=list.filter(x=>x.to<today);
  const row=x=>`<div class="rsRow${x.from<=today&&today<=x.to?' now':''}"><span class="rsIc">${restLeafSvg()}</span><div class="rsTx"><b>${escapeLife(x.name||'쉬어가기')}</b><small>${restRange(x)}${x.from<=today&&today<=x.to?' · 쉬는 중':''}</small></div><button type="button" class="rsDel" onclick="restDel('${x.id}')">삭제</button></div>`;
  let h=`<div class="rsForm">
    <div class="rsQuick"><button type="button" onclick="restQuick(0)">오늘 하루</button><button type="button" onclick="restQuick(2)">3일</button><button type="button" onclick="restQuick(6)">일주일</button></div>
    <div class="rsDates"><label><span>시작</span><input id="rsFrom" type="date" value="${today}"></label><span class="rsDash">–</span><label><span>끝</span><input id="rsTo" type="date" value="${today}"></label></div>
    <input id="rsName" class="rsName" maxlength="12" placeholder="이름 (예: 여행, 휴식) · 선택">
    <button type="button" class="rsAdd" onclick="restAdd()">쉬어가기 추가</button>
  </div>`;
  h+=live.length?`<div class="rsGroup">예정 · 지금</div>${live.map(row).join('')}`:'';
  h+=past.length?`<details class="rsPast"><summary>지난 쉬어가기 ${past.length}개</summary>${past.map(row).join('')}</details>`:'';
  el.innerHTML=h;
}
function restQuick(n){const f=document.getElementById('rsFrom'),t=document.getElementById('rsTo');if(!f||!t)return;const a=f.value||getLocalDateKey(new Date());f.value=a;t.value=periodAddDays(a,n);}
function restAdd(){
  let f=document.getElementById('rsFrom')?.value,t=document.getElementById('rsTo')?.value;const name=String(document.getElementById('rsName')?.value||'').trim().slice(0,12);
  if(!f||!t){appAlert('시작일과 끝일을 골라 주세요.');return;}
  if(t<f)[f,t]=[t,f];
  const list=restLoad();
  if(list.some(x=>!(t<x.from||f>x.to))){appAlert('이미 쉬어가기로 정한 날과 겹쳐요.\n겹치는 기간을 먼저 지워 주세요.');return;}
  list.push({id:'rest_'+Date.now().toString(36),from:f,to:t,name});restSave(list);
  restRender();restAfter();appToast(`${restRange({from:f,to:t})} 쉬어가기를 추가했어요`);
}
async function restDel(id){
  const x=restLoad().find(y=>y.id===id);if(!x)return;
  if(!await appConfirm(`${x.name?x.name+' · ':''}${restRange(x)} 쉬어가기를 지울까요?\n그동안 남긴 기록은 그대로예요.`))return;
  restSave(restLoad().filter(y=>y.id!==id));restRender();restAfter();
}
(function(){
  try{
    if(!document.getElementById('restModal')){
      const m=document.createElement('div');m.id='restModal';m.className='lifeModal hide';m.setAttribute('onclick','if(event.target===this)closeRest()');
      m.innerHTML=`<div class="lifeSheet"><div class="lifeSheetHead"><b>쉬어가기</b><button class="lifeClose" type="button" onclick="closeRest()">×</button></div><div class="calendarChipSelectHint">쉬는 날은 달성률에서 빠지고 알림도 쉬어요. 루틴은 그대로 체크할 수 있어요.</div><div id="restList"></div></div>`;
      document.body.appendChild(m);
    }
    const sec=[...document.querySelectorAll('.backupCardTitle')].find(t=>t.textContent.trim()==='FEATURES');
    if(sec&&!document.getElementById('restRow')){
      const r=document.createElement('div');r.id='restRow';r.className='backupPart settingLinkRow tapRow';r.setAttribute('role','button');r.tabIndex=0;r.setAttribute('onclick','openRest()');
      r.innerHTML=`<div><div class="backupSubTitle">쉬어가기</div><div class="backupHint" id="restSummary">여행·휴식 기간에 루틴 잠시 쉬기</div></div><span class="manageChev" aria-hidden="true">›</span>`;
      const first=sec.parentElement.querySelector('.settingLinkRow');if(first)first.after(r);else sec.parentElement.appendChild(r);
    }
    restSummary();
  }catch(e){console.warn(e);}
})();
/* 루틴 편집: 잠시 쉬기 ~날짜 */
(function(){
  const host=document.getElementById('rEnabled')?.closest('.lifeField');
  if(host&&!document.getElementById('rPauseWrap')){
    host.insertAdjacentHTML('beforebegin',`<div class="lifeField" id="rPauseWrap"><label>잠시 쉬기 <span class="fieldHint">선택</span></label><div class="rPauseRow"><input id="rPauseUntil" type="date" oninput="this.parentElement.querySelector('.rPauseClr').hidden=!this.value"><span>까지</span><button type="button" class="rPauseClr" onclick="document.getElementById('rPauseUntil').value='';this.hidden=true">지우기</button></div><div class="fieldHint" style="margin-top:5px">이 날까지 TODAY와 통계에서 빠져요.</div></div>`);
  }
  const open=openRoutineModal,save=saveRoutineFromModal;
  openRoutineModal=function(id,block){
    const r=open.apply(this,arguments);
    try{
      const rt=id?loadLifeRoutines().find(x=>x.id===id):null,inp=document.getElementById('rPauseUntil'),wrap=document.getElementById('rPauseWrap');
      const today=getLocalDateKey(new Date());
      if(inp){inp.value=rt&&rt.pauseUntil&&rt.pauseUntil>=today?rt.pauseUntil:'';inp.min=today;}
      const clr=wrap&&wrap.querySelector('.rPauseClr');if(clr&&inp)clr.hidden=!inp.value;
      if(wrap)wrap.classList.toggle('hide',(rt?rt.block:block)==='free');
    }catch(e){}
    return r;
  };
  saveRoutineFromModal=function(){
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
  };
  if(typeof routineManagerRecurrenceText==='function'){
    const rt=routineManagerRecurrenceText;
    routineManagerRecurrenceText=function(r){const s=rt.apply(this,arguments);try{const today=getLocalDateKey(new Date());if(r&&r.pauseUntil&&r.pauseUntil>=today&&(r.pauseFrom||'')<=today)return `${s} · ${restMD(r.pauseUntil)}까지 쉬는 중`;}catch(e){}return s;};
  }
})();

/* ===== RECORD 주: 루틴별 한 주 (2026-11-20)
   한 칸이 하루. 한 날은 시간대 색으로 채움, 할 날인데 안 한 날은 빈 칸, 할 날이 아니면 작은 점, 쉬는 날은 잎. 빨간색·실패 표시는 없음 ===== */
function rwDone(r,k){
  try{
    if(r.legacyKey)return !!(getStateForKey(k).checks||{})[r.legacyKey];
    const log=(loadLifeLogs()[k]||[]).find(x=>x&&x.routineId===r.id);
    return !!log&&calendarRoutineLogIsRecorded(log);
  }catch(e){return false;}
}
function rwColor(blockIdx){try{return ftHex(ftColorOfIndex(blockIdx),'g')||'var(--rc-g)';}catch(e){return 'var(--rc-g)';}}
/* (루틴별 한 주 카드는 2026-11-20에 시간대 누르기 화면으로 옮김) */


/* ===== 이전 기록 칩 중복 없애기 (2026-11-20)
   같은 글자(띄어쓰기·대소문자만 다른 것 포함)는 한 번만. 식사는 장소가 달라도 메뉴가 같으면 한 번(가장 최근 기록의 값으로 채움) ===== */
function rcNorm(s){return String(s||'').replace(/\s+/g,' ').trim().toLowerCase();}
rcMealKey=function(x){return rcNorm(x&&x.text);};
getPreviousFreeRecords=function(routineId,limit=1000){return rcRecentOrder(rcFreeOcc(routineId),rcNorm).slice(0,limit);};
(function(){
  const ra=rcAttach;
  rcAttach=function(o){
    try{if(o&&Array.isArray(o.items)){const tf=o.textOf||(x=>x),seen=new Set();
      for(let i=0;i<o.items.length;){const k=rcNorm(tf(o.items[i]));if(!k||seen.has(k))o.items.splice(i,1);else{seen.add(k);i++;}}}}catch(e){}
    return ra.apply(this,arguments);
  };
  const th=tplHistory;
  tplHistory=function(){
    const out=th.apply(this,arguments);
    try{Object.keys(out).forEach(i=>{const seen=new Set();out[i]=(out[i]||[]).filter(x=>{const k=rcNorm(x);if(!k||seen.has(k))return false;seen.add(k);return true;});});}catch(e){}
    return out;
  };
  const oh=openHistoryPicker;
  openHistoryPicker=function(items,label){
    try{if(Array.isArray(items)){const seen=new Set();for(let i=0;i<items.length;){const x=items[i],k=rcNorm(typeof x==='string'?x:x&&x.text);if(!k||seen.has(k))items.splice(i,1);else{seen.add(k);i++;}}}}catch(e){}
    return oh.apply(this,arguments);
  };
})();

/* ===== RECORD (2026-11-20)
   - '루틴별 한 주'는 따로 두지 않고, ROUTINE 카드에서 시간대를 누르면 그 시간대 루틴들이 한 주 칸으로 보임
   - 카드 이름을 앱의 다른 화면처럼 짧은 영어 제목으로 ===== */
function rwGridHTML(days,onlyBlock){
  const keys=days.map(d=>rrIso(d)),today=getLocalDateKey(new Date());
  const defs=lifeBlockDefs(),bIdx={};defs.forEach((b,i)=>{bIdx[b.id]=i;});
  const want=onlyBlock?defs.find(b=>b.id===onlyBlock||String(b.name).toUpperCase()===String(onlyBlock).toUpperCase()||String(b.id).toUpperCase()===String(onlyBlock).toUpperCase()):null;
  const rows=loadLifeRoutines().filter(r=>r.block!=='free'&&bIdx[r.block]!==undefined&&(!want||r.block===want.id))
    .sort((a,b)=>(bIdx[a.block]-bIdx[b.block])||((a.order||0)-(b.order||0)))
    .map(r=>{
      const cells=keys.map(k=>{
        if(k>today)return 'fut';
        const done=rwDone(r,k);
        if(restOn(k))return done?'done':'rest';
        let sch=false;try{sch=r.enabled!==false&&(!r.recordFrom||k>=r.recordFrom)&&scheduleApplies(r,k,{allowFree:true});}catch(e){}
        return done?'done':sch?'todo':'off';
      });
      return {r,cells,n:cells.filter(c=>c==='done').length};
    })
    .filter(x=>x.n>0||(x.r.enabled!==false&&x.cells.includes('todo')));
  if(!rows.length)return '';
  const WD=['일','월','화','수','목','금','토'];
  const head=`<div class="rwRow rwHead"><span class="rwName"></span>${days.map((d,i)=>`<span class="rwC${keys[i]===today?' tdy':''}">${WD[d.getDay()]}</span>`).join('')}<span class="rwN"></span></div>`;
  const check='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9"/></svg>';
  const body=rows.map(({r,cells,n})=>{
    const c=rwColor(bIdx[r.block]),nm=String(r.name||'');
    return `<button type="button" class="rwRow rwTap" style="--c:${c}" data-name="${escapeLife(nm)}" onclick="rwOpenWeek(this.dataset.name)"><span class="rwName">${escapeLife(nm)}</span>${cells.map(x=>`<span class="rwC"><i class="rw-${x}">${x==='rest'?restLeafSvg():x==='done'?check:''}</i></span>`).join('')}<span class="rwN">${n?n:''}</span></button>`;
  }).join('');
  return `<div class="rwGrid">${head}${body}</div>`;
}
function rwOpenWeek(name){try{if(!rhCtx||!rhCtx.list)return;const i=rhCtx.list.findIndex(e=>e.name===name);if(i>=0)rhOpenRoutine(i);}catch(e){}}
(function(){
  const rr=rhRender;
  rhRender=function(){
    const r=rr.apply(this,arguments);
    try{
      if(!rhCtx||rhCtx.name)return r;
      const {P}=rhCollect(rhCtx.block);if(!P||P.kind!=='week')return r;
      const g=rwGridHTML(P.days,rhCtx.block);if(!g)return r;
      document.getElementById('rhBody').innerHTML=`<div class="rwSheet">${g}</div><div class="rhNote">루틴을 누르면 하나씩 자세히 보여요.</div><div class="rhLegend rwLegend"><span class="d">한 날</span><span class="m">안 한 날</span><span class="n">할 날 아님</span>${restLoad().length?'<span class="r">쉬어간 날</span>':''}</div>`;
    }catch(e){console.warn(e);}
    return r;
  };
  const RN=[[/^(요일별|일별|월별) 추이$/,'GRAPH'],[/^(루틴 수행 · 시간대별|시간대별 달성률|시간대 × 월)$/,'ROUTINE','시간대를 누르면 루틴별로 보여요'],[/^취미생활$/,'FREE TIME'],[/^건강 기록$/,'BODY'],[/^(\d+)월 돌아보기$/,'LOOK BACK',m=>`${m[1]}월`]];
  const rd=renderRecordDashboard;
  renderRecordDashboard=function(){
    const r=rd.apply(this,arguments);
    try{
      const out=document.getElementById('rrOut');if(!out)return r;
      out.querySelectorAll('.rr-card>h2').forEach(h=>{
        const t=h.firstChild;if(!t||t.nodeType!==3)return;const s=t.nodeValue.trim();
        for(const [re,name,note] of RN){const m=re.exec(s);if(!m)continue;
          t.nodeValue=name+' ';
          if(note&&!h.querySelector('.rr-card-note')){const n=document.createElement('span');n.className='rr-card-note';n.textContent=typeof note==='function'?note(m):note;h.appendChild(n);}
          h.classList.add('rrEn');break;}
      });
    }catch(e){console.warn(e);}
    return r;
  };
  try{if(document.getElementById('rrOut')?.children.length)renderRecordDashboard();}catch(e){}
})();

/* ===== 키보드에 입력칸이 가리지 않게 (2026-11-20)
   - 앱: 키보드가 화면을 얼마나 가리는지 알려 줌(__lgKb) → 아래에서 뜨는 창을 키보드 위로 올림
   - 공통: 입력칸에 커서가 가면 그 칸이 보이도록 알맞게 스크롤 ===== */
(function(){
  let nat=0;const root=document.documentElement;
  const vvGap=()=>{const v=window.visualViewport;if(!v)return 0;return Math.max(0,Math.round(window.innerHeight-v.height-v.offsetTop));};
  const SKIP=/^(checkbox|radio|button|submit|reset|range|color|file|hidden)$/;
  function field(){const el=document.activeElement;if(!el)return null;if(el.isContentEditable)return el;if(el.tagName==='TEXTAREA')return el;if(el.tagName==='INPUT'&&!SKIP.test(el.type||''))return el;return null;}
  function scroller(el){let p=el.parentElement;while(p&&p!==document.body&&p!==root){const cs=getComputedStyle(p);if(/(auto|scroll)/.test(cs.overflowY)&&p.scrollHeight>p.clientHeight+2)return p;p=p.parentElement;}return document.scrollingElement||root;}
  function clearSpacers(){document.querySelectorAll('.kbSpacer').forEach(x=>x.remove());}
  function ensure(){
    const el=field();if(!el)return;
    const v=window.visualViewport,top=(v?v.offsetTop:0)+56,bottom=(v?v.offsetTop+v.height:window.innerHeight)-nat-14;
    const r=el.getBoundingClientRect();if(!r.height)return;
    let d=0;
    if(r.height>bottom-top)d=r.top-top;else if(r.bottom>bottom)d=r.bottom-bottom;else if(r.top<top)d=r.top-top;
    if(Math.abs(d)<4)return;
    const sc=scroller(el);
    if(d>0){const room=sc.scrollHeight-sc.clientHeight-sc.scrollTop;if(room<d){const sp=document.createElement('div');sp.className='kbSpacer';sp.style.height=Math.ceil(d-room+8)+'px';(sc===document.scrollingElement||sc===root?document.body:sc).appendChild(sp);}}
    sc.scrollBy({top:d,behavior:'smooth'});
  }
  function apply(){
    const kb=Math.max(nat,vvGap());root.style.setProperty('--kb',nat+'px');
    root.classList.toggle('kbOpen',kb>40);if(kb<=40)clearSpacers();
    setTimeout(ensure,60);
  }
  window.__lgKb=function(px){nat=Math.max(0,Number(px)||0);apply();};
  document.addEventListener('focusin',()=>{setTimeout(ensure,320);setTimeout(ensure,700);});
  document.addEventListener('focusout',()=>{setTimeout(()=>{if(!field()&&!root.classList.contains('kbOpen'))clearSpacers();},400);});
  if(window.visualViewport)window.visualViewport.addEventListener('resize',apply);
  window.addEventListener('resize',()=>setTimeout(apply,60));
})();


/* ===== 데일리케어 시간 기록 (2026-11-21): 날짜를 고르면 그날 이미 있는 기록을 채워서 보여줌
   - 수면 직접 기록: 기록이 있는 날을 고르면 그날 취침·기상 시각이 채워짐
   - 다른 시간 기록 항목: 기록 날짜를 고를 수 있게 하고, 같은 방식으로 채움
   - 직접 입력하던 시각은 지우지 않음(다른 날 기록에서 채워 넣은 값만 비움) ===== */
function dcDayLabel(k){try{const d=new Date(k+'T12:00:00');return `${d.getMonth()+1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`;}catch(e){return k;}}
function dcNoteHTML(k,has,what){
  if(!k)return '기록 날짜를 골라 주세요.';
  return has?`<b>${dcDayLabel(k)}</b> ${what} 기록이 있어요 · 고쳐서 저장하면 바뀌어요`:`<b>${dcDayLabel(k)}</b> ${what} 기록으로 저장돼요`;
}
let dcSleepAuto=null;
function dcSleepRecordOf(k){
  try{const s=getStateForKey(k);if(s&&s.sleepStartAt&&s.sleepEndAt)return {start:fmtHM(new Date(s.sleepStartAt)),end:fmtHM(new Date(s.sleepEndAt))};}catch(e){}
  return null;
}
(function(){
  const op=openSleepManualModal;
  openSleepManualModal=function(){
    const r=op.apply(this,arguments);
    try{
      const k=document.getElementById('sleepManualRecordDate')?.value||'';
      const s=document.getElementById('sleepManualStartTime'),e=document.getElementById('sleepManualEndTime');
      document.getElementById('sleepManualRecordDate').max=getLocalDateKey(new Date());
      dcSleepAuto=null;
      const rec=dcSleepRecordOf(k);
      if(rec&&s&&e&&!s.value&&!e.value){s.value=rec.start;e.value=rec.end;dcSleepAuto={start:rec.start,end:rec.end};}
      renderSleepManualDateNote();
    }catch(e){}
    return r;
  };
  const rn=renderSleepManualDateNote;
  renderSleepManualDateNote=function(){
    rn.apply(this,arguments);
    try{const k=document.getElementById('sleepManualRecordDate')?.value||'',el=document.getElementById('sleepManualDateNote');
      if(el)el.innerHTML=dcNoteHTML(k,!!dcSleepRecordOf(k),'수면');}catch(e){}
  };
  const inp=document.getElementById('sleepManualRecordDate');
  if(inp)inp.setAttribute('onchange','dcSleepDateChanged()');
})();
function dcSleepDateChanged(){
  const k=document.getElementById('sleepManualRecordDate')?.value||'';
  const s=document.getElementById('sleepManualStartTime'),e=document.getElementById('sleepManualEndTime');
  if(s&&e){
    const rec=dcSleepRecordOf(k);
    const wasAuto=dcSleepAuto&&s.value===dcSleepAuto.start&&e.value===dcSleepAuto.end;
    if(rec){s.value=rec.start;e.value=rec.end;dcSleepAuto={start:rec.start,end:rec.end};}
    else if(wasAuto){s.value='';e.value='';dcSleepAuto=null;}
  }
  renderSleepManualDateNote();
}

/* 다른 시간 기록 항목 */
let dcDurDate='',dcDurAuto=null;
function dcDurRecordOf(k,id){
  try{const v=readDailyCareMetricValue(k,id);if(v&&typeof v==='object'&&(v.start||v.end||Number.isFinite(v.minutes)))return {start:v.start||'',end:v.end||''};}catch(e){}
  return null;
}
(function(){
  const grid=document.querySelector('#dailyCareDurationModal .sleepManualGrid');
  if(grid&&!document.getElementById('dailyCareDurationRecordDate')){
    grid.insertAdjacentHTML('beforebegin',`<div class="lifeField"><label>기록 날짜 <span class="fieldHint">어느 날 기록할지 선택</span></label><input id="dailyCareDurationRecordDate" type="date" onchange="dcDurDateChanged()"></div>`);
  }
  const op=openCustomDailyCareDurationModal;
  openCustomDailyCareDurationModal=function(id){
    const r=op.apply(this,arguments);
    try{
      dcDurDate=activeDateKey;dcDurAuto=null;
      const inp=document.getElementById('dailyCareDurationRecordDate');
      if(inp){inp.value=dcDurDate;inp.max=getLocalDateKey(new Date());}
      const rec=dcDurRecordOf(dcDurDate,id);
      if(rec)dcDurAuto=rec;
      dcDurNote();
    }catch(e){}
    return r;
  };
})();
function dcDurName(){try{const d=normalizeDailyCareDefinition(dailyCareDef(dailyCareDurationPopupId));return d.name||'';}catch(e){return '';}}
function dcDurNote(){
  const el=document.getElementById('dailyCareDurationDateNote');if(!el)return;
  el.innerHTML=dcNoteHTML(dcDurDate,!!dcDurRecordOf(dcDurDate,dailyCareDurationPopupId),dcDurName());
}
function dcDurDateChanged(){
  const id=dailyCareDurationPopupId;if(!id)return;
  dcDurDate=document.getElementById('dailyCareDurationRecordDate')?.value||activeDateKey;
  const s=document.getElementById('dailyCareDurationStartTime'),e=document.getElementById('dailyCareDurationEndTime');
  const rec=dcDurRecordOf(dcDurDate,id);
  const wasAuto=dcDurAuto&&s&&e&&s.value===dcDurAuto.start&&e.value===dcDurAuto.end;
  if(rec){if(s)s.value=rec.start;if(e)e.value=rec.end;dcDurAuto=rec;}
  else if(wasAuto){s.value='';e.value='';dcDurAuto=null;}
  dcDurNote();
}
saveCustomDailyCareDurationManual=function(){
  const id=dailyCareDurationPopupId;if(!id)return;
  const d=normalizeDailyCareDefinition(dailyCareDef(id));if(!d)return;
  const k=document.getElementById('dailyCareDurationRecordDate')?.value||dcDurDate||activeDateKey;
  const start=document.getElementById('dailyCareDurationStartTime')?.value||'';
  const end=document.getElementById('dailyCareDurationEndTime')?.value||'';
  if(durationRecordNeedsStart(d)&&!start)return appAlert(`${d.durationStartLabel} 시각을 입력해 주세요.`);
  if(durationRecordNeedsEnd(d)&&!end)return appAlert(`${d.durationEndLabel} 시각을 입력해 주세요.`);
  let minutes=null;
  if(start&&end){minutes=dailyCareDurationMinutes(start,end);if(minutes===null)return appAlert('시간을 확인해 주세요.');}
  writeDailyCareMetricValue(k,id,{start:start||'',end:end||'',minutes:Number.isFinite(minutes)?minutes:null});
  /* 진행 중이던 기록은 오늘(보던 날) 것을 저장할 때만 정리 */
  if(k===activeDateKey)clearDailyCareDurationSession(id);
  closeCustomDailyCareDurationModal();
  renderCustomDailyCare();renderDailyCareDashboard();
  if(k!==activeDateKey)appToast(`${dcDayLabel(k)} 기록을 저장했어요`);
};
/* 지난 날 수면을 고쳐 저장할 때 지금 진행 중인 취침 기록은 그대로 둠 */
(function(){
  const sv=saveManualSleepFromModal;
  saveManualSleepFromModal=function(){
    const sess=loadSleepSession(),k=document.getElementById('sleepManualRecordDate')?.value||'';
    const keep=sess&&sess.startAt&&(sess.recordDateKey||sleepRecordDateKeyFromStart(new Date(sess.startAt)))!==k;
    const r=sv.apply(this,arguments);
    try{if(keep&&!loadSleepSession()){saveSleepSession(sess);try{renderSleep();}catch(e){}try{window.lgCareNotiSync&&lgCareNotiSync(true);}catch(e){}}}catch(e){}
    try{if(document.getElementById('sleepManualModal')?.classList.contains('hide')&&k&&k!==activeDateKey)appToast(`${dcDayLabel(k)} 수면을 저장했어요`);}catch(e){}
    return r;
  };
})();


/* ===== 숨참기 (2026-11-21)
   1) 내가 만든 훈련은 'Mine' 대신 내가 붙인 이름으로 보여줌
   2) 프리다이빙 기록: 스태틱(시간) · 다이나믹(거리) · 수심(깊이). 숨참기 기록과 같은 곳에 저장(백업·캘린더 그대로) ===== */
const DIVE_DISC=[
  ['STA','스태틱','time'],
  ['DYN','다이나믹','m'],['DYNB','다이나믹 바이핀','m'],['DNF','다이나믹 노핀','m'],
  ['CWT','CWT','depth'],['CWTB','CWTB','depth'],['FIM','FIM','depth'],['CNF','CNF','depth']];
function diveDisc(c){return DIVE_DISC.find(d=>d[0]===c)||DIVE_DISC[1];}
function diveVal(s){const d=diveDisc(s.disc);return d[2]==='time'?stFmt(s.val):`${Math.round(Number(s.val)*10)/10}m`;}
function diveLine(s){return `${s.disc} ${diveVal(s)}`;}
function diveBest(disc,exceptId){
  let best=null;const all=stAllLogs();
  Object.keys(all).forEach(k=>(Array.isArray(all[k])?all[k]:[]).forEach(s=>{if(s&&s.type==='dive'&&s.disc===disc&&s.id!==exceptId&&Number(s.val)>0&&(!best||Number(s.val)>Number(best.val)))best=Object.assign({k},s);}));
  return best;
}
function stCustomName(s){return String(s&&s.name||'').trim()||'내 테이블';}
/* 하루 요약: CO2 · O2 · (내 훈련 이름) | 숨참기 최고 | 다이빙 */
function stKindsText(ss){
  const out=[];
  if(ss.some(x=>x.type==='co2'))out.push('CO2');
  if(ss.some(x=>x.type==='o2'))out.push('O2');
  [...new Set(ss.filter(x=>x.type==='custom').map(stCustomName))].forEach(n=>out.push(n));
  return out.join(' · ');
}
function stDiveText(ss){const best={};ss.filter(x=>x.type==='dive').forEach(x=>{if(!best[x.disc]||Number(x.val)>Number(best[x.disc].val))best[x.disc]=x;});return DIVE_DISC.filter(d=>best[d[0]]).map(d=>diveLine(best[d[0]])).join(' · ');}
(function(){
  const mn=stModeName;
  stModeName=function(mode,name){if(mode==='custom')return String(name||'').trim()||'내 테이블';if(mode==='dive')return '프리다이빙';return mn.apply(this,arguments);};
  const sl=stSessionLine;
  stSessionLine=function(s){if(s&&s.type==='dive')return `${diveDisc(s.disc)[1]} ${diveVal(s)}${s.place?' · '+s.place:''}`;return sl.apply(this,arguments);};
  const sh=stShortLine;
  stShortLine=function(s){if(s&&s.type==='dive')return `${diveLine(s)}${s.place?' · '+s.place:''}`;return sh.apply(this,arguments);};
  stDayText=function(ss){
    const sec=Math.max(0,...ss.filter(x=>x.type==='hold').map(x=>Number(x.holdSec)||0));
    const f=sec>0?`${String(Math.floor(sec/60)).padStart(2,'0')}분 ${String(sec%60).padStart(2,'0')}초`:'';
    return [stKindsText(ss),f,stDiveText(ss)].filter(Boolean).join(' | ');
  };
  /* 기록 상세: 다이빙 */
  const os=openStaticSession;
  openStaticSession=function(k,i){
    const r=os.apply(this,arguments);
    try{
      const s=stSessions(k)[i];if(!s||s.type!=='dive')return r;
      const d=parseDateKeyLocal(k),dd=diveDisc(s.disc),b=diveBest(s.disc);
      document.getElementById('staticSessionHead').textContent=`프리다이빙 · ${d.getMonth()+1}.${d.getDate()}`;
      let body=`<div class="stSumLine dvBig"><b>${s.disc}</b> ${diveVal(s)}${b&&b.id===s.id?'<span class="dvPB">PB</span>':''}</div><div class="stSumLine">${escapeLife(dd[1])}${s.place?' · '+escapeLife(s.place):''}</div>`;
      if(s.memo)body+=`<div class="stSumLine dvMemo">${escapeLife(s.memo)}</div>`;
      if(b&&b.id!==s.id)body+=`<div class="stSumLine dvMemo">개인 최고 ${diveVal(b)} · ${b.k.slice(2).replace(/-/g,'.')}</div>`;
      document.getElementById('staticSessionBody').innerHTML=body;
    }catch(e){}
    return r;
  };
  /* 메뉴에 '다이빙 기록 추가' */
  const om=openStaticMenu;
  
  /* 직접 기록: CO2 · O2 · 내 테이블 · 숨참기 · 다이빙 */
  const rm=stRenderManual;
  stRenderManual=function(){
    try{inner();}finally{
      const kinds=[['co2','CO2'],['o2','O2'],['custom','내 테이블'],['hold','숨참기'],['dive','다이빙']];
      document.getElementById('stManualKinds').innerHTML=kinds.map(x=>`<button type="button" class="${stManual.kind===x[0]?'on':''}" onclick="stSetManualKind('${x[0]}')">${x[1]}</button>`).join('');
      const head=document.querySelector('#stManualModal .lifeSheetHead b');if(head)head.textContent=stManual.kind==='dive'?'다이빙 기록 추가':'숨참기 기록 추가';
    }
  };
  function inner(){
    if(stManual.kind!=='dive'){
      if(stManual.kind!=='custom'){rm.apply(this,arguments);return;}
      /* 내 테이블: 만든 훈련 중에서 고르기 */
      const tabs=stTables(),b=document.getElementById('stManualBody');
      rm.apply(this,arguments);
      if(tabs.length&&b){
        if(!stManual.tableId||!tabs.some(t=>t.id===stManual.tableId))stManual.tableId=tabs[0].id;
        b.insertAdjacentHTML('afterbegin',`<div class="lifeField"><label>훈련</label><div class="dvChips">${tabs.map(t=>`<button type="button" class="${t.id===stManual.tableId?'on':''}" onclick="stManual.tableId='${t.id}';stRenderManual()">${escapeLife(t.name||'내 테이블')}</button>`).join('')}</div></div>`);
      }
      return;
    }
    if(!stManual.disc)stManual.disc='DYN';
    const dd=diveDisc(stManual.disc),best=diveBest(stManual.disc);
    const grp=(title,type)=>`<div class="dvGrp"><span>${title}</span><div class="dvChips">${DIVE_DISC.filter(d=>d[2]===type).map(d=>`<button type="button" class="${d[0]===stManual.disc?'on':''}" onclick="dvPick('${d[0]}')">${d[0]==='STA'?'STA':d[0]}</button>`).join('')}</div></div>`;
    const val=dd[2]==='time'
      ?`<div class="dvVal"><input id="dvMin" type="number" inputmode="numeric" min="0" max="20" placeholder="0" value="${stManual.min||''}"><span>분</span><input id="dvSec" type="number" inputmode="numeric" min="0" max="59" placeholder="0" value="${stManual.sec||''}"><span>초</span></div>`
      :`<div class="dvVal"><input id="dvM" type="number" inputmode="decimal" min="0" max="${dd[2]==='depth'?200:400}" step="0.5" placeholder="0" value="${stManual.m||''}"><span>m</span></div>`;
    document.getElementById('stManualBody').innerHTML=`
      <div class="lifeField"><label>종목</label>${grp('시간','time')}${grp('거리','m')}${grp('수심','depth')}<div class="dvName">${escapeLife(dd[1])}${best?` · 최고 ${diveVal(best)}`:''}</div></div>
      <div class="lifeField"><label>${dd[2]==='time'?'시간':dd[2]==='depth'?'깊이':'거리'}</label>${val}</div>
      <div class="lifeField"><label>장소 <span class="fieldHint">선택</span></label><input id="dvPlace" class="lifeInput" maxlength="30" placeholder="예: 잠실 수영장, 문섬" value="${escapeLife(stManual.place||'')}"></div>
      <div class="lifeField"><label>메모 <span class="fieldHint">선택</span></label><input id="dvMemo" class="lifeInput" maxlength="80" placeholder="컨디션, 이퀄라이징 등" value="${escapeLife(stManual.memo||'')}"></div>`;
  }
  const ss=saveStManual;
  saveStManual=function(){
    if(stManual.kind==='custom'){
      const t=stTables().find(x=>x.id===stManual.tableId);
      if(t){
        const k=lifeLogKey(),all=stAllLogs();
        const session={type:'custom',name:t.name||'',rows:[],done:1,total:1,maxHold:0,totalSec:0,manual:true,id:'st_'+Date.now(),at:new Date().toISOString()};
        (all[k]=Array.isArray(all[k])?all[k]:[]).push(session);
        try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){}
        closeStManual();try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);renderRecordDashboard();}catch(e){}
        appToast('기록했어요');return;
      }
    }
    if(stManual.kind!=='dive')return ss.apply(this,arguments);
    const dd=diveDisc(stManual.disc);let val=0;
    if(dd[2]==='time'){
      const m=Math.floor(Number(document.getElementById('dvMin')?.value)||0),sc=Math.floor(Number(document.getElementById('dvSec')?.value)||0);
      if(sc<0||sc>59||m<0){appAlert('분과 초를 확인해 주세요. (초는 0~59)');return;}
      val=m*60+sc;
    }else val=Math.round((Number(document.getElementById('dvM')?.value)||0)*10)/10;
    if(!(val>0)){appAlert(dd[2]==='time'?'시간을 입력해 주세요.':'몇 m인지 입력해 주세요.');return;}
    const ed=stManual.editing,k=ed?ed.k:lifeLogKey(),all=stAllLogs(),old=ed?(all[k]||[])[ed.i]:null,prev=diveBest(dd[0],old&&old.id);
    const session={type:'dive',disc:dd[0],val,place:String(document.getElementById('dvPlace')?.value||'').trim().slice(0,30),memo:String(document.getElementById('dvMemo')?.value||'').trim().slice(0,80),manual:true,id:old?old.id:'st_'+Date.now(),at:old?old.at:new Date().toISOString()};
    all[k]=Array.isArray(all[k])?all[k]:[];
    if(old)all[k][ed.i]=session;else all[k].push(session);
    try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){appAlert('저장하지 못했어요.');return;}
    stManual.editing=null;
    stManual.last=dd[0];
    closeStManual();
    try{renderLifeCalendar();renderCalendarDetail(calendarSelectedKey);renderRecordDashboard();renderOneOffQuick();}catch(e){}
    appToast(!prev||val>Number(prev.val)?`${dd[0]} ${diveVal(session)} · 개인 최고 기록이에요!`:'기록했어요');
  };
  const om2=openStManual;
  openStManual=function(kind){
    if(kind==='dive'){stManual={kind:'dive',disc:(stManual&&stManual.last)||'DYN',last:stManual&&stManual.last};stRenderManual();document.getElementById('stManualModal').classList.remove('hide');return;}
    return om2.apply(this,arguments);
  };
})();
function dvKeep(){const g=id=>document.getElementById(id)?.value;stManual.place=g('dvPlace')||'';stManual.memo=g('dvMemo')||'';}
function dvPick(c){dvKeep();const was=diveDisc(stManual.disc)[2],now=diveDisc(c)[2];if(was!==now){stManual.m='';stManual.min='';stManual.sec='';}else{stManual.m=document.getElementById('dvM')?.value||'';stManual.min=document.getElementById('dvMin')?.value||'';stManual.sec=document.getElementById('dvSec')?.value||'';}stManual.disc=c;stRenderManual();}
(function(){
  const sk=stSetManualKind;
  stSetManualKind=function(k){if(stManual.kind==='dive')dvKeep();return sk.apply(this,arguments);};
})();

/* ===== 지난 날을 고칠 때 확실히 보이게 (2026-11-22)
   - 맨 위 날짜가 다른 색(코랄)으로 바뀌고, 맨 위 상자가 '11월 20일 금요일 · 지난 날 기록 고치는 중 · 오늘로'로 바뀜
   - '지금은 오전 · 다음 할 일'은 지난 날엔 맞지 않아서 숨김 ===== */
function tdIsPast(){try{return activeDateKey&&activeDateKey!==getLocalDateKey(new Date());}catch(e){return false;}}
function tdPastLabel(k){const d=parseDateKeyLocal(k);return `${d.getMonth()+1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`;}
(function(){
  const g=renderTodayHero;
  renderTodayHero=function(){
    const r=g.apply(this,arguments);
    try{
      const past=tdIsPast();
      document.body.classList.toggle('tdPastMode',!!past);
      const el=document.getElementById('tdHero');if(!el||!past)return r;
      el.querySelector('.thRestTag')?.remove();
      const ic=el.querySelector('.thIco');if(ic)ic.innerHTML=appIconSvg('pencil');
      const hi=el.querySelector('.thHi');if(hi)hi.textContent=tdPastLabel(activeDateKey);
      const sum=el.querySelector('.thSum');
      if(sum){
        if(/아직 기록이 없어요/.test(sum.textContent))sum.textContent='이 날은 아직 기록이 없어요';
        else sum.textContent=sum.textContent.replace(/^오늘 /,'이 날 ');
        sum.insertAdjacentHTML('beforebegin',`<div class="thPastTag"><span>지난 날 기록을 고치는 중</span><button type="button" onclick="backToToday();lifeNavigate('today')">오늘로 ›</button></div>`);
      }
      const all=el.querySelector('.thAllBtn');if(all)all.textContent='이 날 루틴 모두 보기 ›';
    }catch(e){console.warn(e);}
    return r;
  };
  /* NOTE 아래 작은 설명 */
  const lg=renderLifeGuide;
  renderLifeGuide=function(){
    const r=lg.apply(this,arguments);
    try{const past=tdIsPast();document.body.classList.toggle('tdPastMode',!!past);
      document.querySelectorAll('#viewToday .secSub').forEach(s=>{if(s.textContent==='오늘 한 줄'||s.textContent==='이 날 한 줄')s.textContent=past?'이 날 한 줄':'오늘 한 줄';});document.querySelectorAll('#viewToday textarea').forEach(t=>{if(t.placeholder==='오늘의 한 줄'||t.placeholder==='이 날의 한 줄')t.placeholder=past?'이 날의 한 줄':'오늘의 한 줄';});}catch(e){}
    return r;
  };
})();

/* ===== 달력 아래 요약: '기록하기'와 '고치기'가 겹치지 않게 (2026-11-22)
   - 칸마다 연필 버튼(그 칸을 바로 고치는 화면으로). 칸 제목 줄을 눌러도 같음
   - 고칠 칸이 하나도 없는 날만 위에 '기록하기' ===== */
(function(){
  const det=renderCalendarDetail;
  renderCalendarDetail=function(){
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
  };
})();

/* ===== 자정이 지나도 '오늘'이 맞게 (2026-11-23)
   앱을 켜 둔 채 날짜가 바뀌면 '오늘'이 어제로 남아 '오늘로'를 눌러도 어제로 가던 문제.
   앱으로 돌아올 때·1분마다 날짜를 확인해서, 오늘을 보고 있었다면 새 오늘로 넘어감 ===== */
function lgRefreshToday(){
  const t=getLocalDateKey(new Date());
  if(t===todayKey)return false;
  const wasToday=activeDateKey===todayKey;
  todayKey=t;
  try{const dp=document.getElementById('datePicker');if(dp){dp.max=t;if(wasToday)dp.value=t;}}catch(e){}
  try{const ti=document.getElementById('tdInput');if(ti)ti.max=t;}catch(e){}
  if(wasToday){try{backToToday();}catch(e){}}
  try{renderLifeGuide();}catch(e){}try{tdSync();}catch(e){}try{renderLifeCalendar();}catch(e){}
  return true;
}
(function(){
  const b=backToToday;backToToday=function(){lgRefreshToday();return b.apply(this,arguments);};
  const o=openTodayForDate;openTodayForDate=function(){lgRefreshToday();return o.apply(this,arguments);};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')lgRefreshToday();});
  window.addEventListener('focus',lgRefreshToday);
  setInterval(lgRefreshToday,60000);
})();
/* 달력 '루틴으로 보기' 편집 버튼도 같은 연필 아이콘으로 */
(function(){try{const b=document.getElementById('calendarChipEditBtn');if(b){b.innerHTML=appIconSvg('pencil');b.setAttribute('aria-label','표시할 루틴 고르기');b.classList.add('calPenBtn');}}catch(e){}})();


/* ===== 누를 때 나오는 버튼 정리 (2026-11-23)
   원칙: 큰 버튼은 1개(지금 가장 할 법한 일), 나머지는 작은 글자, 지우는 일(체크 해제·삭제)은 맨 아래 작은 글자.
   맨 위에는 지금 기록을 한 줄로 보여줌(opts.summary).
   여러 기록 중 하나를 고르는 경우(목록)는 줄 목록으로 보여줌. ===== */
showRoutineActionSheet=function(title,actions,opts){
  opts=opts||{};actions=(actions||[]).filter(Boolean);
  const sheet=document.getElementById('routineActionSheet'),titleEl=document.getElementById('routineActionTitle'),box=document.getElementById('routineActionButtons');
  if(!sheet||!titleEl||!box)return;
  titleEl.textContent=title||'';
  box.innerHTML='';box.className='routineActionButtons rasNew';
  const run=a=>()=>{closeRoutineActionSheet();a.run();};
  const isItem=a=>a.kind==='item'||/^수정 · /.test(a.label||'');
  const listMode=opts.list||(!actions.some(a=>a.kind==='primary'||a.kind==='danger')&&actions.length>=2);
  if(opts.summary){const s=document.createElement('div');s.className='rasSum';s.textContent=opts.summary;box.appendChild(s);}
  const items=listMode?actions.filter(a=>a.kind!=='primary'&&a.kind!=='danger'):actions.filter(isItem);
  if(items.length){
    const l=document.createElement('div');l.className='rasList';
    items.forEach(a=>{const b=document.createElement('button');b.type='button';b.className='rasItem';
      b.innerHTML=`<span>${escapeLife(String(a.label||'').replace(/^수정 · /,''))}</span><i aria-hidden="true">›</i>`;b.onclick=run(a);l.appendChild(b);});
    box.appendChild(l);
  }
  const rest=actions.filter(a=>!items.includes(a));
  const prim=rest.find(a=>a.kind==='primary')||(!listMode&&rest.find(a=>a.kind!=='danger'));
  if(prim){const b=document.createElement('button');b.type='button';b.className='primary rasMain';b.textContent=prim.label;b.onclick=run(prim);box.appendChild(b);}
  const links=rest.filter(a=>a!==prim&&a.kind!=='danger'),dangers=rest.filter(a=>a.kind==='danger');
  if(links.length||dangers.length){
    const row=document.createElement('div');row.className='rasLinks';
    links.concat(dangers).forEach((a,i)=>{
      if(i)row.insertAdjacentHTML('beforeend','<i aria-hidden="true">·</i>');
      const b=document.createElement('button');b.type='button';b.textContent=a.label;b.className=a.kind==='danger'?'rasDanger':'';b.onclick=run(a);row.appendChild(b);
    });
    box.appendChild(row);
  }
  sheet.classList.remove('hide');
};
function rasIsReading(r){return !!r&&(r.id==='free_read'||String(r.name||'').trim()==='독서');}
function rasBooksOf(k){try{const rows=Array.isArray(loadReadingLogs()[k])?loadReadingLogs()[k]:[];return [...new Set(rows.map(x=>readingTitleOf(x.bookId)).filter(t=>t&&!/삭제된 책/.test(t)))].join(', ');}catch(e){return '';}}
/* 시간 루틴(독서 포함) */
openTimeRoutineActions=function(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  if(isTimerRunningFor(id)){
    showRoutineActionSheet(r.name,[{label:'종료하고 기록',kind:'primary',run:()=>stopActivityTimer()},{label:'타이머 취소',kind:'danger',run:()=>cancelActivityTimer()}],{summary:'타이머가 돌아가는 중이에요'});
    return;
  }
  const log=getLifeDayLogs().find(x=>x.routineId===id),min=log?Number(log.duration)||0:0;
  if(!(min>0)){
    showRoutineActionSheet(r.name,[{label:'타이머 시작',kind:'primary',run:()=>startActivityTimer(id)},{label:'시간 직접 입력',run:()=>setRoutineMinutes(id,'replace')}]);
    return;
  }
  const k=lifeLogKey(),books=rasIsReading(r)?rasBooksOf(k):'';
  const acts=[{label:'타이머 이어서',kind:'primary',run:()=>startActivityTimer(id)},{label:'고치기',run:()=>rasEditTime(id)}];
  acts.push({label:'체크 해제',kind:'danger',run:()=>clearRoutineTimeRecord(id)});
  showRoutineActionSheet(r.name,acts,{summary:`${lifeLogKey()===getLocalDateKey(new Date())?'오늘':'이 날'} ${formatDurationMin(min)}${books?' · '+books:''}`});
};
/* '고치기': 시간 한 칸 + 빠른 더하기, 독서면 책별 기록으로 가는 줄 */
let rasEditId=null;
function rasEditTime(id){
  rasEditId=id;setRoutineMinutes(id,'replace');
  setTimeout(()=>{
    try{
      const sheet=document.getElementById('routineInputSheet');if(!sheet||sheet.classList.contains('hide'))return;
      sheet.querySelector('.rasQuick')?.remove();
      const inp=sheet.querySelector('input[type="number"],input[inputmode="numeric"],input[inputmode="decimal"]');if(!inp)return;
      const r=loadLifeRoutines().find(x=>x.id===id);
      const w=document.createElement('div');w.className='rasQuick';
      w.innerHTML=[10,30,60].map(n=>`<button type="button" data-n="${n}">+${n}분</button>`).join('')+(rasIsReading(r)?`<button type="button" class="rasBook">책별 기록 ›</button>`:'');
      w.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{inp.value=String((Number(inp.value)||0)+Number(b.dataset.n));inp.dispatchEvent(new Event('input',{bubbles:true}));});
      const bk=w.querySelector('.rasBook');if(bk)bk.onclick=()=>{try{closeRoutineInputSheet();}catch(e){}openReadingEntries(lifeLogKey());};
      document.getElementById('routineInputWrap')?.appendChild(w);
    }catch(e){}
  },60);
}
openRunningTimerActions=function(){
  const t=loadActivityTimer();if(!t||!t.startedAt)return;
  const r=loadLifeRoutines().find(x=>x.id===t.routineId);
  showRoutineActionSheet(r?.name||'진행 중인 활동',[{label:'종료하고 기록',kind:'primary',run:()=>stopActivityTimer()},{label:'타이머 취소',kind:'danger',run:()=>cancelActivityTimer()}],{summary:'타이머가 돌아가는 중이에요'});
};
/* 자유 기록·식사 */
(function(){
  const base=openFreeRoutineActions;
  openFreeRoutineActions=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    const log=getLifeDayLogs().find(x=>x.routineId===id);
    if(!r||!log)return base.apply(this,arguments);
    const ents=freeLogEntries(log),sum=ents.length?(ents.length>1?`${ents[0]} 외 ${ents.length-1}개`:ents[0]):'';
    if(isMealFreeRoutine(r)){
      showRoutineActionSheet(r.name,[{label:'고치기',kind:'primary',run:()=>recordFreeRoutine(id)},{label:'체크 해제',kind:'danger',run:()=>clearFreeRoutineRecord(id)}],{summary:[sum,log.place].filter(Boolean).join(' · ')});
      return;
    }
    showRoutineActionSheet(r.name,[
      {label:'기록 추가',kind:'primary',run:()=>addFreeEntry(id)},
      {label:'고치기',run:()=>ents.length>1?pickFreeEntryToEdit(id):recordFreeRoutine(id)},
      {label:'체크 해제',kind:'danger',run:()=>clearFreeRoutineRecord(id)}],{summary:sum});
  };
})();
/* 여러 개 기록하는 QUICK LOG: 오늘 기록 목록 + [추가] */
(function(){
  const sr=showRoutineActionSheet;
  showRoutineActionSheet=function(title,actions,opts){
    try{
      /* 데일리케어 숫자: [더하기] · 오늘 값 고치기 */
      if(!opts&&Array.isArray(actions)&&actions.some(a=>a.label==='오늘 기록 수정')){
        const m=/^(.*) · 오늘 (.+)$/.exec(String(title||''));
        actions=actions.map(a=>a.label==='오늘 기록 수정'?Object.assign({},a,{label:'오늘 값 고치기',kind:undefined}):/더하기/.test(a.label)?Object.assign({},a,{label:'더하기',kind:'primary'}):a);
        if(m){title=m[1];opts={summary:'오늘 '+m[2]};}else opts={};
        /* 더하기 아래에 '고치기 · 삭제', 그 아래 취소 (2026-11-24) */
        actions=actions.map(a=>a.label==='오늘 값 고치기'?Object.assign({},a,{label:'고치기'}):a);
        try{const nm=String(title||'').replace(/⟪[a-z0-9_]+⟫\s*/g,'').trim();const d=loadDailyCareDefinitions().find(x=>String(x.name||'').trim()===nm&&x.type==='numeric');
          if(d)actions.push({label:'삭제',kind:'danger',run:async()=>{await dcClearNumeric(d.id);try{renderOneOffQuick();renderOneOffTodayLogs();renderLifeGuide();}catch(e){}}});}catch(e){}
      }
      if(!opts&&Array.isArray(actions)&&actions.some(a=>/^수정 · /.test(a.label||''))){
        actions=actions.map(a=>a.kind==='primary'&&/새 기록 추가/.test(a.label)?Object.assign({},a,{label:'추가'}):a);
        title=String(title||'').replace(/ · 오늘$/,'');
        opts={summary:'오늘 남긴 기록'};
      }
    }catch(e){}
    return sr.call(this,title,actions,opts);
  };
})();

/* ===== 프리다이빙 (2026-11-23): 이름 정리 · 메뉴 2개로 ===== */
(function(){
  try{
    const defs=loadOneOffDefinitions();let ch=false;
    defs.forEach(d=>{if(d&&d.type==='static'&&String(d.name||'').trim()==='숨참기'){d.name='프리다이빙';ch=true;}});
    if(ch){saveOneOffDefinitions(defs);try{renderOneOffQuick();renderOneOffSettings();}catch(e){}}
  }catch(e){}
  openStaticMenu=function(){
    const k=lifeLogKey(),ss=stSessions(k);
    const acts=[{label:'훈련 시작',kind:'primary',run:()=>openStatic()},{label:'기록 추가',run:()=>openStManual(stManual&&stManual.last?'dive':'co2')}];
    if(ss.length)acts.push({label:`기록 보기 · ${ss.length}`,run:()=>openStLog()});
    showRoutineActionSheet('프리다이빙',acts,{summary:ss.length?stDayText(ss):''});
  };
  /* 기록 추가 화면 위쪽: [훈련 | 다이빙] → 훈련이면 CO2 · O2 · 내 테이블 · 숨참기 */
  const rm=stRenderManual;
  stRenderManual=function(){
    const r=rm.apply(this,arguments);
    try{
      const dive=stManual.kind==='dive';
      const top=`<div class="stTop2"><button type="button" class="${dive?'':'on'}" onclick="stSetManualKind(stManual.kind==='dive'?(stManual.lastTrain||'co2'):stManual.kind)">훈련</button><button type="button" class="${dive?'on':''}" onclick="if(stManual.kind!=='dive')stManual.lastTrain=stManual.kind;stSetManualKind('dive')">다이빙</button></div>`;
      const sub=dive?'':`<div class="stSub2">${[['co2','CO2'],['o2','O2'],['custom','내 테이블'],['hold','숨참기']].map(x=>`<button type="button" class="${stManual.kind===x[0]?'on':''}" onclick="stSetManualKind('${x[0]}')">${x[1]}</button>`).join('')}</div>`;
      const el=document.getElementById('stManualKinds');if(el){el.innerHTML=top+sub;el.classList.add('stKinds2');el.hidden=!!stManual.editing;}
      const head=document.querySelector('#stManualModal .lifeSheetHead b');if(head)head.textContent=stManual.editing?`다이빙 기록 고치기 · ${String(stManual.editing.k).slice(5).replace('-','.')}`:'프리다이빙 기록 추가';
    }catch(e){}
    return r;
  };
  /* 달력·기록 보기 제목 */
  const det=renderCalendarDetail;
  renderCalendarDetail=function(){
    const r=det.apply(this,arguments);
    try{document.querySelectorAll('#calendarDetail .stCalRow .rc-routine-name').forEach(n=>{if(n.textContent==='숨참기')n.textContent='프리다이빙';});}catch(e){}
    return r;
  };
  const sr=showRoutineActionSheet;
  showRoutineActionSheet=function(title,a,o){if(title==='숨참기 · 훈련 기록')title='프리다이빙 · 기록';return sr.call(this,title,a,o);};
})();


/* ===== 기록을 다른 날로 옮기기 · 다이빙 기록 고치기 (2026-11-23)
   - 루틴 기록(시간·메모·식사): '고치기' 화면 아래 '다른 날로 옮기기'
   - 체크 루틴: 달력에서 그 기록을 누르면 '다른 날로 옮기기'
   - 간식·QUICK LOG 기록: 고치는 화면 아래 '다른 날로 옮기기'
   - 프리다이빙 기록: 기록 상세에서 '고치기'(다이빙) · '다른 날로 옮기기'
   데일리케어 숫자(물·단백질 등)는 하루 합계라 옮기지 않고, 시간 기록(수면 등)은 기록 날짜를 골라 저장 ===== */
function lgMD(k){const p=String(k||'').split('-');return p.length===3?`${+p[1]}.${+p[2]}`:k;}
function lgPickDate(title,cur){
  return new Promise(res=>{
    document.getElementById('lgDatePick')?.remove();
    const t=getLocalDateKey(new Date());
    const o=document.createElement('div');o.id='lgDatePick';o.className='routineActionOverlay';
    o.innerHTML=`<div class="routineActionCard"><div class="routineActionTitle">${escapeLife(title||'어느 날로 옮길까요?')}</div>
      <div class="lgdpRow"><input type="date" id="lgdpIn" value="${cur||t}" max="${t}"></div>
      <div class="lgdpQuick"><button type="button" data-d="-1">어제</button><button type="button" data-d="1">다음 날</button><button type="button" data-d="0">오늘</button></div>
      <div class="routineInputActions"><button type="button" data-x="0">취소</button><button type="button" class="primary" data-x="1">옮기기</button></div></div>`;
    const done=v=>{o.remove();res(v);};
    o.addEventListener('click',e=>{if(e.target===o)done(null);});
    o.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.d),i=o.querySelector('#lgdpIn');i.value=n===0?t:periodAddDays(cur||t,n);if(i.value>t)i.value=t;});
    o.querySelector('[data-x="0"]').onclick=()=>done(null);
    o.querySelector('[data-x="1"]').onclick=()=>{const v=o.querySelector('#lgdpIn').value;if(!v)return;if(v>t){appAlert('미래 날짜로는 옮길 수 없어요.');return;}done(v);};
    document.body.appendChild(o);
  });
}
function lgAfterMove(){
  try{renderLifeGuide();}catch(e){}try{renderLifeCalendar();}catch(e){}try{renderCalendarDetail(calendarSelectedKey);}catch(e){}
  try{renderRecordDashboard();}catch(e){}try{update();}catch(e){}try{oneOffLogsRefresh();}catch(e){}try{renderTodayHero();}catch(e){}
}
/* 루틴 기록 옮기기 */
function lgMoveLifeLog(from,id,to){
  if(!from||!to||from===to)return false;
  const all=loadLifeLogs(),src=Array.isArray(all[from])?all[from]:[],i=src.findIndex(x=>x&&x.routineId===id);
  if(i<0)return false;
  const log=src[i],r=loadLifeRoutines().find(x=>x.id===id),meal=isMealFreeRoutine(r);
  const dst=Array.isArray(all[to])?all[to]:[],ex=dst.find(x=>x&&x.routineId===id);
  if(ex&&meal){appAlert(`${lgMD(to)}에 이미 ${r?r.name:'이 식사'} 기록이 있어요.\n그 기록을 먼저 지우고 옮겨 주세요.`);return false;}
  if(meal)try{mealAdjustAll(from,log,-1);}catch(e){}
  src.splice(i,1);if(src.length)all[from]=src;else delete all[from];
  if(ex){
    if(Number(log.duration)>0)ex.duration=(Number(ex.duration)||0)+Number(log.duration);
    const ents=freeLogEntries(ex).concat(freeLogEntries(log));
    if(ents.length){ex.memo=ents[0];if(ents.length>1)ex.extra=ents.slice(1);else delete ex.extra;}
    ex.completed=true;
  }else{dst.push(log);all[to]=dst;}
  saveLifeLogs(all);
  if(meal)try{mealAdjustAll(to,log,1);}catch(e){}
  if(rasIsReading(r)){try{const rl=loadReadingLogs();if(Array.isArray(rl[from])&&rl[from].length){rl[to]=(Array.isArray(rl[to])?rl[to]:[]).concat(rl[from]);delete rl[from];saveReadingLogs(rl);}}catch(e){}}
  return true;
}
async function lgMoveRoutine(from,id){
  const r=loadLifeRoutines().find(x=>x.id===id);
  const to=await lgPickDate(`${r?r.name:'기록'} · ${lgMD(from)} 기록을 어느 날로 옮길까요?`,from);
  if(!to||to===from)return;
  if(lgMoveLifeLog(from,id,to)){lgAfterMove();appToast(`${lgMD(to)}로 옮겼어요`);}
}
/* 고치는 화면 아래 '날짜 · 다른 날로 옮기기' */
(function(){
  const op=openRoutineInputSheet;
  openRoutineInputSheet=function(ctx){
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
  };
})();
async function lgMoveSnack(from,idx){
  const to=await lgPickDate('어느 날로 옮길까요?',from);if(!to||to===from)return;
  const all=loadSnackRecords(),src=all[from]||[],x=src[idx];if(!x)return;
  src.splice(idx,1);if(src.length)all[from]=src;else delete all[from];
  (all[to]=Array.isArray(all[to])?all[to]:[]).push(x);
  try{saveSnackRecords(all);}catch(e){appAlert('저장하지 못했어요.');return;}
  lgAfterMove();appToast(`${lgMD(to)}로 옮겼어요`);
}
/* 달력: 체크 루틴 기록 시트에 '다른 날로 옮기기' · 자유 기록 시트에도 */
(function(){
  const sr=showRoutineActionSheet;
  showRoutineActionSheet=function(title,actions,opts){
    try{
      const ck=(actions||[]).find(a=>a&&a.label==='체크 해제'&&/removeCalendarCheckRecord\((.*?),(.*?)\)/.test(String(a.run)));
      if(ck&&window.__lgCalMove){const m=window.__lgCalMove;actions=[{label:'다른 날로 옮기기',run:()=>lgMoveRoutine(m.k,m.id)}].concat(actions);}
    }catch(e){}
    return sr.call(this,title,actions,opts);
  };
  if(typeof editCalendarRoutineRecord==='function'){
    const ec=editCalendarRoutineRecord;
    editCalendarRoutineRecord=function(k,id){window.__lgCalMove={k,id};try{return ec.apply(this,arguments);}finally{setTimeout(()=>{window.__lgCalMove=null;},0);}};
  }
  if(typeof editCalendarFreeEntry==='function'){
    const ef=editCalendarFreeEntry;
    editCalendarFreeEntry=function(k,id){
      const o=showRoutineActionSheet;
      showRoutineActionSheet=function(t,a,op){showRoutineActionSheet=o;return o.call(this,t,(a||[]).concat([{label:'다른 날로 옮기기',run:()=>lgMoveRoutine(k,id)}]),op);};
      try{return ef.apply(this,arguments);}finally{showRoutineActionSheet=o;}
    };
  }
})();
/* QUICK LOG 기록 */
(function(){
  const op=openOneOffLog;
  openOneOffLog=function(defId,idx,dateKey){
    const r=op.apply(this,arguments);
    try{
      const m=document.getElementById('oneOffLogModal');m.querySelector('.lgMoveRow')?.remove();
      if(olCtx&&olCtx.idx!=null){
        const row=document.createElement('div');row.className='lgMoveRow';
        row.innerHTML=`<span>${lgMD(olCtx.k)} 기록</span><button type="button">다른 날로 옮기기</button>`;
        row.querySelector('button').onclick=async()=>{
          const c=olCtx;if(!c)return;const to=await lgPickDate('어느 날로 옮길까요?',c.k);if(!to||to===c.k)return;
          const all=loadOneOffLogs(),src=all[c.k]||[],x=src[c.idx];if(!x)return;
          src.splice(c.idx,1);if(src.length)all[c.k]=src;else delete all[c.k];
          (all[to]=Array.isArray(all[to])?all[to]:[]).push(x);
          if(!saveOneOffLogs(all))return;closeOneOffLog();lgAfterMove();appToast(`${lgMD(to)}로 옮겼어요`);
        };
        m.querySelector('.lifeActions')?.before(row);
      }
    }catch(e){}
    return r;
  };
})();
/* 프리다이빙 기록 상세: 고치기 · 다른 날로 옮기기 */
(function(){
  const os=openStaticSession;
  openStaticSession=function(k,i){
    const r=os.apply(this,arguments);
    try{
      const s=stSessions(k)[i];const m=document.getElementById('staticSessionModal');m.querySelector('.lgMoveRow')?.remove();
      const head=document.getElementById('staticSessionHead');if(head)head.textContent=head.textContent.replace(/^숨참기/,'프리다이빙');
      if(!s)return r;
      const row=document.createElement('div');row.className='lgMoveRow';
      row.innerHTML=`<span>${lgMD(k)} 기록</span>${s.type==='dive'?'<button type="button" data-a="edit">고치기</button><i>·</i>':''}<button type="button" data-a="move">다른 날로 옮기기</button>`;
      row.querySelector('[data-a="move"]').onclick=async()=>{
        const to=await lgPickDate('어느 날로 옮길까요?',k);if(!to||to===k)return;
        const all=stAllLogs(),src=all[k]||[],x=src[i];if(!x)return;
        src.splice(i,1);if(src.length)all[k]=src;else delete all[k];
        (all[to]=Array.isArray(all[to])?all[to]:[]).push(x);
        try{localStorage.setItem(ST_LOG_KEY,JSON.stringify(all));}catch(e){appAlert('저장하지 못했어요.');return;}
        closeStaticSession();lgAfterMove();appToast(`${lgMD(to)}로 옮겼어요`);
      };
      const ed=row.querySelector('[data-a="edit"]');
      if(ed)ed.onclick=()=>{
        closeStaticSession();
        stManual={kind:'dive',disc:s.disc,last:s.disc,place:s.place||'',memo:s.memo||'',editing:{k,i}};
        const dd=diveDisc(s.disc);if(dd[2]==='time'){stManual.min=String(Math.floor(s.val/60));stManual.sec=String(s.val%60);}else stManual.m=String(s.val);
        stRenderManual();document.getElementById('stManualModal').classList.remove('hide');
        const h=document.querySelector('#stManualModal .lifeSheetHead b');if(h)h.textContent=`다이빙 기록 고치기 · ${lgMD(k)}`;
      };
      m.querySelector('.lifeActions')?.before(row);
    }catch(e){}
    return r;
  };
  const cm=closeStManual;
  closeStManual=function(){const r=cm.apply(this,arguments);try{if(stManual&&stManual.editing&&document.getElementById('stManualModal').classList.contains('hide'))stManual.editing=null;}catch(e){}return r;};
})();


/* ===== 프로젝트 새창 (2026-11-23)
   프로젝트를 누르면 팝업 편집창 대신 전체 화면으로 열림: 할 일을 보면서 바로 체크, 바로 추가(앞에 '11.30'을 쓰면 마감일).
   이름·기간·순서·메모 같은 큰 수정은 오른쪽 위 연필 → 편집창. 새 프로젝트는 처음부터 편집창. ===== */
let pjvId=null,pjvShowDone=false,pjvHist=null;
function pjvScreen(){
  let o=document.getElementById('pjView');
  if(!o){
    o=document.createElement('div');o.id='pjView';o.className='tdsScreen pjViewScreen hide';
    o.innerHTML=`<div class="tdsTop"><button type="button" class="tdsBack" aria-label="닫기" onclick="pjvClose()">‹</button><div class="tdsTT"><b id="pjvTitle"></b><small id="pjvSub"></small></div><div class="tdsTopAct"><button type="button" class="pjvEdit" aria-label="프로젝트 편집" onclick="pjvEdit()">${appIconSvg('pencil')}</button></div></div><div id="pjvBody" class="pjvBody"></div>`;
    document.body.appendChild(o);
    window.addEventListener('popstate',()=>{if(pjvId&&!(history.state&&history.state.__pj)){pjvHist=null;pjvClose(true);}});
  }
  return o;
}
function pjvOpen(id){
  const p=pjLoad().find(x=>x.id===id);if(!p)return;
  pjvId=id;pjvShowDone=false;
  const o=pjvScreen();const was=o.classList.contains('hide');
  pjvRender();o.classList.remove('hide');o.scrollTop=0;document.body.classList.add('tdsOn');
  if(was){pjvHist='pj_'+Date.now();try{history.pushState({...history.state,__pj:pjvHist},'',location.href);}catch(e){}}
}
function pjvClose(fromPop){
  const o=document.getElementById('pjView');if(!o)return;
  o.classList.add('hide');pjvId=null;
  if(!document.querySelector('.tdsScreen:not(.hide)'))document.body.classList.remove('tdsOn');
  if(!fromPop&&pjvHist&&history.state&&history.state.__pj===pjvHist){pjvHist=null;try{history.back();}catch(e){}}
  try{renderProjects();}catch(e){}
}
function pjvEdit(){if(pjvId)pjEditOrig(pjvId);}
function pjvDueChip(due,done){
  if(!due)return '';const n=pjDays(due),md=due.slice(5).replace('-','.');
  const cls=done?'':n<0?' over':n<=2?' soon':'';
  const tx=done?md:n===0?'오늘':n<0?`${md} 지남`:n<=7?`D-${n}`:md;
  return `<span class="pjvDue${cls}">${tx}</span>`;
}
function pjvRender(){
  const p=pjLoad().find(x=>x.id===pjvId);if(!p){pjvClose();return;}
  const ts=p.tasks||[],done=ts.filter(t=>t.done),todo=ts.filter(t=>!t.done);
  const st=(PJ_STATUS.find(x=>x[0]===p.status)||[,''])[1];
  document.getElementById('pjvTitle').textContent=p.name||'프로젝트';
  const range=[p.start?p.start.slice(5).replace('-','.'):'',p.due?p.due.slice(5).replace('-','.'):''].filter(Boolean).join(' – ');
  document.getElementById('pjvSub').textContent=[st,range,pjDueLabel(p.due)].filter(Boolean).join(' · ');
  const order=todo.map((t,i)=>[t,i]).sort((a,b)=>{const x=a[0].due||'9999',y=b[0].due||'9999';return x<y?-1:x>y?1:a[1]-b[1];}).map(x=>x[0]);
  const pct=ts.length?Math.round(done.length/ts.length*100):0;
  const row=t=>`<div class="pjvRow${t.done?' done':''}"><button type="button" class="pjvChk" aria-label="${t.done?'완료 취소':'완료'}" onclick="pjvToggle('${t.id}')">${t.done?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9"/></svg>':''}</button><span class="pjvTx">${escapeLife(t.text)}</span>${pjvDueChip(t.due,t.done)}</div>`;
  let h=`<div class="pjvCard"><div class="pjvProg"><div class="pjBar"><i style="width:${pct}%"></i></div><span>${done.length}/${ts.length}</span></div>`;
  h+=order.length?`<div class="pjvList">${order.map(row).join('')}</div>`:`<div class="pjvEmpty">${ts.length?'할 일을 모두 마쳤어요':'아직 할 일이 없어요'}</div>`;
  h+=`<div class="pjvAdd"><input id="pjvNew" maxlength="80" placeholder="할 일 추가 · 예: 11.30 포스터 완성" onkeydown="if(event.key==='Enter'){event.preventDefault();pjvAdd();}"><button type="button" aria-label="추가" onclick="pjvAdd()">＋</button></div></div>`;
  if(done.length)h+=`<button type="button" class="pjvDoneTgl" onclick="pjvShowDone=!pjvShowDone;pjvRender()">마친 일 ${done.length}개 ${pjvShowDone?'접기':'보기'}</button>${pjvShowDone?`<div class="pjvCard pjvDoneList">${done.map(row).join('')}</div>`:''}`;
  if(String(p.note||'').trim())h+=`<div class="pjvNote"><b>메모</b><p>${escapeLife(p.note)}</p></div>`;
  document.getElementById('pjvBody').innerHTML=h;
}
function pjvToggle(tid){
  const list=pjLoad(),p=list.find(x=>x.id===pjvId);if(!p)return;const t=(p.tasks||[]).find(x=>x.id===tid);if(!t)return;
  if(!t.done){
    const el=[...document.querySelectorAll('#pjvBody .pjvRow')].find(r=>r.querySelector(`[onclick="pjvToggle('${tid}')"]`));
    if(el){el.classList.add('done','pjvJust');setTimeout(()=>pjToggle(pjvId,tid),380);return;}
  }
  pjToggle(pjvId,tid);
}
function pjvAdd(){
  const inp=document.getElementById('pjvNew');let v=String(inp?.value||'').trim();if(!v)return;
  const list=pjLoad(),p=list.find(x=>x.id===pjvId);if(!p)return;
  let due='';const m=v.match(/^(?:(\d{4})[./-])?(\d{1,2})(?:[./-]|월\s*)(\d{1,2})일?\s+(.+)$/);
  if(m){const y=m[1]||(p.due||p.start||getLocalDateKey(new Date())).slice(0,4),mo=String(m[2]).padStart(2,'0'),d=String(m[3]).padStart(2,'0');if(+mo>=1&&+mo<=12&&+d>=1&&+d<=31){due=`${y}-${mo}-${d}`;v=m[4].trim();}}
  (p.tasks=p.tasks||[]).push({id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),text:v,done:false,...(due?{due}:{})});
  if(p.status==='done')p.status='active',delete p.doneAt;
  if(!pjStore(list))return;
  renderProjects();pjvRender();
  setTimeout(()=>document.getElementById('pjvNew')?.focus(),30);
}
const pjEditOrig=openProject;
(function(){
  openProject=function(id){if(id&&pjLoad().some(x=>x.id===id)){document.getElementById('projectManageModal')?.classList.add('hide');return pjvOpen(id);}return pjEditOrig.apply(this,arguments);};
  const tg=pjToggle;pjToggle=function(){const r=tg.apply(this,arguments);try{if(pjvId)pjvRender();}catch(e){}return r;};
  const sv=pjSave;pjSave=function(){const id=pjDraft&&pjDraft.id;const r=sv.apply(this,arguments);try{if(pjvId&&pjvId===id)pjvRender();}catch(e){}return r;};
  const dl=pjDelete;pjDelete=async function(){const id=pjDraft&&pjDraft.id;const r=await dl.apply(this,arguments);try{if(pjvId===id&&!pjLoad().some(x=>x.id===id))pjvClose();}catch(e){}return r;};
})();

/* 프로젝트 편집창 아래: [복제 · 삭제]는 작은 글자, 저장만 크게 (2026-11-23) */
(function(){
  try{
    const acts=document.querySelector('#projectModal .lifeActions');if(!acts||acts.querySelector('.pjFootLinks'))return;
    const del=document.getElementById('pjDel'),cancel=[...acts.querySelectorAll('button')].find(b=>/closeProject/.test(b.getAttribute('onclick')||''));
    if(cancel)cancel.classList.add('pjCancelBtn');
    const links=document.createElement('div');links.className='pjFootLinks';
    const dup=document.createElement('button');dup.type='button';dup.id='pjDupLink';dup.textContent='복제';dup.onclick=()=>pjDuplicate();
    links.appendChild(dup);if(del)links.appendChild(del);
    acts.prepend(links);
    document.getElementById('pjDupBtn')?.classList.add('pjDupTop');
  }catch(e){console.warn(e);}
})();

/* ===== 독서 타이머를 끝낼 때 책 고르기 (2026-11-23)
   '읽고있어' 책만 보여서 다른 상태의 책은 연결할 수 없던 문제 → 직접 입력할 때와 같은 책 목록(읽는 중인 책 먼저) ===== */

(function(){try{const b=document.querySelector('#readingBookModal .modalHead button');if(b){b.className='lifeClose';b.setAttribute('aria-label','닫기');b.textContent='×';}}catch(e){}})();

/* ===== FREE TIME · QUICK LOG 같은 모양으로 (2026-11-23)
   - 오늘 한 항목은 칸 색이 바뀜(두 곳 모두)
   - 오늘 남긴 기록은 칸 아래 캡슐로(두 곳 모두). 캡슐을 누르면 그 기록으로
   - 최근 7일 요약은 색 점 + 이름 ===== */
function qlTodayCount(btn,k){
  const oc=btn.getAttribute('onclick')||'';
  try{
    if(/openSnackRecord\(/.test(oc))return {n:(loadSnackRecords()[k]||[]).length};
    const m=/openOneOffQuick\('([^']+)'\)/.exec(oc);if(!m)return {n:0};
    const id=m[1],d=loadOneOffDefinitions().find(x=>x.id===id);if(!d)return {n:0};
    if(d.type==='static')return {n:stSessions(k).length};
    if(d.type==='numeric'){const v=dailyCareNumericValue(k,id);if(v===null||v===undefined||!(Number(v)>0))return {n:0};const def=normalizeDailyCareDefinition(dailyCareDef(id)||d);return {n:1,t:`${formatDailyCareNumber(v)}${def.unit||''}`};}
    return {n:oneOffLogsOn(k,id).length};
  }catch(e){return {n:0};}
}
function qlMarkDone(){
  const row=document.getElementById('oneOffQuickRow');if(!row)return;const k=lifeLogKey();
  row.querySelectorAll('.snackQuickBtn').forEach(b=>{
    b.querySelector('.qMeta')?.remove();
    const c=qlTodayCount(b,k),on=c.n>0;b.classList.toggle('qlDone',on);
    if(on)b.insertAdjacentHTML('beforeend',`<span class="qMeta">${escapeLife(c.t||(c.n>1?c.n+'개':'오늘'))}</span>`);
  });
}
function ftTodayChips(){
  document.querySelectorAll('.freeGrid').forEach(grid=>{
    const sec=grid.closest('section')||grid.parentElement;sec.querySelector('.ftTodayLogs')?.remove();
    const k=lifeLogKey(),logs=(loadLifeLogs()[k]||[]);const rs=loadLifeRoutines();
    const chips=[];
    [...grid.querySelectorAll('.freeChipWrap')].forEach(w=>{
      const id=w.dataset.routineId,r=rs.find(x=>x.id===id),log=logs.find(x=>x&&x.routineId===id);if(!r||!log)return;
      let t='';
      if(Number(log.duration)>0){t=formatDurationMin(Number(log.duration));if(rasIsReading(r)){const bk=rasBooksOf(k);if(bk)t+=' · '+bk;}}
      const ents=freeLogEntries(log);if(ents.length)t=t?t+' · '+ents[0]:ents[0];
      if(!t)t='했어요';
      chips.push(`<button type="button" class="olChip" onclick="handleRoutineRowTap(null,'${id}')">${escapeLife([r.icon,r.name].filter(Boolean).join(' '))}<span>${escapeLife(t)}</span></button>`);
    });
    if(chips.length)grid.insertAdjacentHTML('afterend',`<div class="oneOffTodayLogs ftTodayLogs">${chips.join('')}</div>`);
    const ftl=sec.querySelector('.ftTodayLogs');if(ftl)try{qlWatch(ftl);}catch(e){}
  });
}
(function(){
  const lg=renderLifeGuide;
  renderLifeGuide=function(){const r=lg.apply(this,arguments);try{ftTodayChips();qlMarkDone();}catch(e){}return r;};
  const q=renderOneOffQuick;
  renderOneOffQuick=function(){const r=q.apply(this,arguments);try{qlMarkDone();}catch(e){}return r;};
  const tl=renderOneOffTodayLogs;
  renderOneOffTodayLogs=function(){const r=tl.apply(this,arguments);try{qlMarkDone();}catch(e){}return r;};
  try{ftTodayChips();qlMarkDone();}catch(e){}
})();

/* ===== 독서 타이머 후 책 고르기 (2026-11-23 v2)
   '읽고있어' 책만 먼저 보여주고, 아래 작은 글자로: 다른 책 · 새 책 추가 · 책 연결 없이 기록 ===== */
let rbShowAll=false,rbNewFlow=false;
chooseBookForReadingTimer=function(dateKey,minutes){
  pendingReadingTimer={dateKey,minutes};readingPickCtx=null;
  const all=readingBooksSorted(),reading=all.filter(b=>b.status==='읽고있어'),list=rbShowAll?all:reading;
  document.getElementById('readingBookDuration').textContent=`독서 ${formatDurationMin(minutes)}`;
  const item=b=>`<button class="readingPickBtn" onclick="linkPendingReading('${b.id}')">⟪book⟫ ${escapeLife(b.title)}<div class="bookAuthor">${escapeLife(b.author||'')}${rbShowAll&&b.status?`${b.author?' · ':''}${escapeLife(b.status)}`:''}</div></button>`;
  const links=[];
  if(!rbShowAll&&all.length>reading.length)links.push(`<button type="button" onclick="rbShowAll=true;chooseBookForReadingTimer(pendingReadingTimer.dateKey,pendingReadingTimer.minutes)">다른 책</button>`);
  links.push(`<button type="button" onclick="rbAddNew()">새 책 추가</button>`);
  links.push(`<button type="button" class="rbSkip" onclick="closeReadingBookModal()">책 연결 없이 기록</button>`);
  document.getElementById('readingPickList').innerHTML=(list.length?list.map(item).join(''):`<div class="rbEmpty">읽고 있는 책이 없어요</div>`)
    +`<div class="rbLinks">${links.join('<i>·</i>')}</div>`;
  document.getElementById('readingBookModal').classList.remove('hide');
};
(function(){
  const cl=closeReadingBookModal;
  closeReadingBookModal=function(){rbShowAll=false;return cl.apply(this,arguments);};
})();
function rbAddNew(){
  if(!pendingReadingTimer)return;
  rbNewFlow=true;document.getElementById('readingBookModal').classList.add('hide');
  const before=new Set(loadBooks().map(b=>b.id));window.__rbBefore=before;
  openBookModal();
}
(function(){
  const sv=saveBook;
  saveBook=function(){
    const r=sv.apply(this,arguments);
    const after=()=>{
      try{
        if(!rbNewFlow||!pendingReadingTimer)return;
        if(!document.getElementById('bookModal').classList.contains('hide'))return; /* 저장이 안 됨(필수 칸 등) */
        rbNewFlow=false;
        const nb=loadBooks().find(b=>!window.__rbBefore.has(b.id));
        if(nb){linkPendingReading(nb.id);appToast(`${nb.title}에 연결했어요`);}
        else chooseBookForReadingTimer(pendingReadingTimer.dateKey,pendingReadingTimer.minutes);
      }catch(e){}
    };
    if(r&&typeof r.then==='function')r.then(after);else setTimeout(after,0);
    return r;
  };
  const cb=closeBookModal;
  closeBookModal=function(){
    const r=cb.apply(this,arguments);
    setTimeout(()=>{try{if(rbNewFlow&&pendingReadingTimer){rbNewFlow=false;chooseBookForReadingTimer(pendingReadingTimer.dateKey,pendingReadingTimer.minutes);}}catch(e){}},0);
    return r;
  };
})();

/* ===== QUICK LOG 색도 FREE TIME처럼 항목마다 돌아가며, 칸 오른쪽 아래에 같은 색 점 (2026-11-23) ===== */
function qlOrderNames(){return [...document.querySelectorAll('#oneOffQuickRow .snackQuickBtn .qTx')].map(x=>x.textContent.trim());}
function qlColorByName(n){const i=qlOrderNames().indexOf(String(n||'').trim());return i<0?'':ftDotHex(ftColorOfIndex(i));}
function ftDots(){
  document.querySelectorAll('.freeChipWrap[data-routine-id]').forEach(w=>{
    const c=w.querySelector('.freeChip');if(!c)return;c.querySelector('.ftDot')?.remove();
    const col=ftDotHex(ftColorById(w.dataset.routineId));if(col)c.insertAdjacentHTML('beforeend',`<i class="ftDot" style="background:${col}"></i>`);
  });
  document.querySelectorAll('#oneOffQuickRow .snackQuickBtn').forEach((b,i)=>{
    b.querySelector('.ftDot')?.remove();const col=ftDotHex(ftColorOfIndex(i));if(col)b.insertAdjacentHTML('beforeend',`<i class="ftDot" style="background:${col}"></i>`);
  });
}
(function(){
  const lg=renderLifeGuide;renderLifeGuide=function(){const r=lg.apply(this,arguments);try{ftDots();}catch(e){}return r;};
  const q=renderOneOffQuick;renderOneOffQuick=function(){const r=q.apply(this,arguments);try{ftDots();}catch(e){}return r;};
  setTimeout(()=>{try{ftDots();}catch(e){}},500);
})();

(function(){const r=renderStLog;renderStLog=function(){const x=r.apply(this,arguments);try{const h=document.getElementById('stLogHead');h.textContent=h.textContent.replace('숨참기 기록','프리다이빙 · 기록');}catch(e){}return x;};})();

(function(){const r=renderStLog;renderStLog=function(){const x=r.apply(this,arguments);try{const h=document.getElementById('stLogHead');h.textContent=h.textContent.replace('프리다이빙 · 기록 ·','프리다이빙 기록 ·');}catch(e){}return x;};})();

/* ===== 색이 겹치지 않게 (2026-11-23): 7가지 테마 색 다음은 따로 고른 색, 그 뒤로는 고르게 나눈 색 ===== */
const FT_EXTRA=[['#7fd3d6','#4fb5b9'],['#a5aef2','#7a86e0'],['#c2dc7a','#9cbf4a'],['#e09ae6','#c56fcf'],['#d8b48f','#b88f66'],['#a9b6c6','#8796aa']];
(function(){
  const oi=ftColorOfIndex,oh=ftHex;
  
  ftHex=function(c,k){
    const m=/^x(\d+)$/.exec(String(c||''));if(!m)return oh.apply(this,arguments);
    let dark=false;try{const md=themeMode();dark=md==='dark'||(md==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);}catch(e){}
    const n=+m[1];if(n<FT_EXTRA.length)return FT_EXTRA[n][dark?1:0];
    const h=Math.round((n*137.5+20)%360);return `hsl(${h} ${dark?50:62}% ${dark?60:74}%)`;
  };
  try{renderLifeGuide();renderOneOffQuick();}catch(e){}
})();

/* ===== 지금 시간대 루틴 캡슐: 시간 기록이면 이름 아래 작은 글씨로 기록 시간 (2026-11-23) ===== */
function lbPeekTimes(){
  const k=lifeLogKey(),logs=loadLifeLogs()[k]||[];
  document.querySelectorAll('.lbPeek button').forEach(b=>{
    const m=/handleRoutineRowTap\(null,'([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(!m)return;
    b.querySelector('.pkCol')?.replaceWith(...(b.querySelector('.pkCol .pkNm')?.childNodes||[]));
    b.classList.remove('pkHasTm');
    const log=logs.find(x=>x&&x.routineId===m[1]);const d=log&&Number(log.duration);if(!(d>0))return;
    const col=document.createElement('span');col.className='pkCol';const nm=document.createElement('span');nm.className='pkNm';
    [...b.childNodes].filter(n=>n.nodeType===3&&n.nodeValue.trim()).forEach(n=>nm.appendChild(n));
    col.appendChild(nm);col.insertAdjacentHTML('beforeend',`<small class="pkTm">${escapeLife(formatDurationMin(d))}</small>`);
    b.appendChild(col);b.classList.add('pkHasTm');
  });
}
(function(){const lg=renderLifeGuide;renderLifeGuide=function(){const r=lg.apply(this,arguments);try{lbPeekTimes();}catch(e){}return r;};try{lbPeekTimes();}catch(e){}})();

/* 추가 색: 옅은 테마색과 섞이지 않게 진한 색으로 (2026-11-23 v2) */
FT_EXTRA.splice(0,FT_EXTRA.length,['#3e5c9e','#7f9be0'],['#a0704b','#c99a72'],['#2b9196','#56c0c4'],['#8a9a2c','#b5c454'],['#b3418f','#d978b8'],['#6f7a85','#a3adb8']);
try{renderLifeGuide();renderOneOffQuick();}catch(e){}

/* 시간대 루틴 캡슐의 시간 표시: 어떤 경로로 다시 그려져도 항상 붙도록 (2026-11-23) */
(function(){
  let busy=false,q=0;
  const run=()=>{q=0;busy=true;try{lbPeekTimes();}catch(e){}busy=false;};
  new MutationObserver(ms=>{
    if(busy||q)return;
    if(ms.some(m=>m.target.closest&&m.target.closest('.lbPeek')||[...m.addedNodes].some(n=>n.nodeType===1&&(n.matches('.lbPeek')||n.querySelector('.lbPeek')))))q=requestAnimationFrame(run);
  }).observe(document.body,{childList:true,subtree:true});
  setTimeout(run,0);
})();

/* ===== DAILY CARE 카드 정리 (2026-11-23)
   - 모든 카드: 아이콘 · 이름 · 기록(목표는 작은 글씨로 따로) · 버튼
   - 수치형도 한 칸에 하나, '기록' 버튼
   - 카드 아래 '초기화'·'기록 삭제'는 없애고, 오른쪽 위 ··· 에서 '기록 지우기'·'항목 고치기' ===== */
function dcDefOf(id){try{return normalizeDailyCareDefinition(dailyCareDef(id)||{id});}catch(e){return dailyCareDef(id)||{id};}}
function dcFmt(v){try{return formatDailyCareNumber(v);}catch(e){return String(v);}}
function dcHasRecord(id,card){
  const d=dcDefOf(id);
  try{
    if(id==='sleep'){const x=calendarDaySleepRecord(activeDateKey);return Number.isFinite(x.dur)||!!loadSleepSession()?.startAt;}
    if(id==='protein'||id==='water'){const t=(card.querySelector('.dailyCareMeta')?.textContent||'').trim();return !/^0(\D|$)/.test(t);}
    if(d.type==='duration'){const raw=readDailyCareMetricValue(activeDateKey,id);return !!raw||!!getDailyCareDurationSession(id)?.startAt;}
    const v=dailyCareNumericValue(activeDateKey,id);return v!==null&&v!==undefined&&!(d.type!=='numeric'&&Number(v)===0);
  }catch(e){return false;}
}
async function dcClearNumeric(id){
  const d=dcDefOf(id);
  if(!await appConfirm(`오늘 ${d.name||'이 항목'} 기록을 지울까요?`,{ok:'지우기',cancel:'취소'}))return;
  const all=getDailyCareValues();if(all[activeDateKey]){delete all[activeDateKey][id];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}
  renderCustomDailyCare();try{renderDailyCareDashboard();}catch(e){}
}
function dcMoreMenu(id){
  const card=document.querySelector(`#viewToday .dailyCareItemCard[data-daily-care-id="${CSS.escape(id)}"]`);
  const d=dcDefOf(id),acts=[];
  if(card&&card.classList.contains('dailyCareNumericCard'))acts.push({label:dcHasRecord(id,card)?'기록 고치기':'기록하기',kind:'primary',run:()=>{const b=card.querySelector('.dcNumAct button');b&&b.click();}});
  if(id==='sleep')acts.push({label:'직접 기록',kind:'primary',run:()=>manualSleep()});
  else if(d.type==='duration')acts.push({label:'직접 기록',kind:'primary',run:()=>openCustomDailyCareDurationModal(id)});
  if(card&&dcHasRecord(id,card)){
    const rb=card.querySelector('.dailyCareReset');
    acts.push({label:'오늘 기록 지우기',kind:'danger',run:()=>{if(rb)rb.click();else dcClearNumeric(id);}});
  }
  acts.push({label:'항목 설정',run:()=>{try{openDailyCareItemEditor(id);}catch(e){openDailyCareSettings();}}});
  showRoutineActionSheet(d.name||'',acts);
}
function dcDecorate(){
  const grid=document.querySelector('#viewToday .dailyCareGrid');if(!grid)return;
  grid.querySelectorAll('.dailyCareItemCard[data-daily-care-id]').forEach(card=>{
    const id=card.dataset.dailyCareId,d=dcDefOf(id),meta=card.querySelector('.dailyCareMeta');
    if(!card.querySelector('.dcMore'))card.insertAdjacentHTML('beforeend',`<button type="button" class="dcMore routineEditDots" aria-label="${escapeLife(d.name||'')} 메뉴" onclick="event.stopPropagation();dcMoreMenu('${escapeLife(id)}')">···</button>`);
    if(!meta)return;
    const two=(val,goal)=>{const html=`<span class="dcVal${val?'':' dcNone'}">${val||'기록 없음'}</span>${goal?`<small class="dcGoal">목표 ${goal}</small>`:''}`;if(meta.innerHTML!==html)meta.innerHTML=html;meta.classList.add('dcTwo');};
    try{
      if(card.classList.contains('dailyCareNumericCard')){
        card.classList.add('dcNumFull');
        const mood=typeof lgIsMood==='function'&&lgIsMood(d);
        if(!mood){
          const v=dailyCareNumericValue(activeDateKey,id),t=Number(d.target)||0,u=escapeLife(d.unit||'');
          two(v===null||v===undefined?'':`${dcFmt(v)}${u}`,t?`${dcFmt(t)}${u}`:'');
        }
        if(!card.querySelector('.dcNumAct')){
          const has=dcHasRecord(id,card);
          card.insertAdjacentHTML('beforeend',`<div class="dailyCareActions dcNumAct"><button type="button" onclick="event.stopPropagation();${mood?`lgOpenMood('${id}')`:`openCustomDailyCareNumericPopup('${id}')`}">${has?'고치기':'기록'}</button></div>`);
        }
        return;
      }
      if(id==='sleep'){
        if(loadSleepSession()?.startAt)return meta.classList.remove('dcTwo');
        const x=calendarDaySleepRecord(activeDateKey),t=Number(d.target)||0;
        two(Number.isFinite(x.dur)?formatDailyCareDuration(x.dur):'',t?formatDailyCareDuration(Math.round(t*60)):'');return;
      }
      if(d.type==='duration'){
        if(getDailyCareDurationSession(id)?.startAt)return meta.classList.remove('dcTwo');
        const raw=readDailyCareMetricValue(activeDateKey,id),val=raw&&typeof raw==='object'?raw:null,g=Number(d.durationGoalMinutes)||0;
        if(val&&!Number.isFinite(Number(val.minutes)))return meta.classList.remove('dcTwo'); /* 시각만 기록하는 항목은 그대로 */
        two(val?formatDailyCareDuration(Number(val.minutes)):'',g?formatDailyCareDuration(g):'');
      }
    }catch(e){}
  });
}
/* 수치형도 짝지어 위아래로 쌓지 않고 한 칸에 하나 */
dcLayout=function(){
  const grid=document.querySelector('.dailyCareGrid');if(!grid)return;
  const cards=dcAllCards();cards.forEach(c=>{c.style.order='';});
  grid.querySelectorAll('.dailyCareNumPair').forEach(w=>{[...w.children].forEach(c=>grid.insertBefore(c,w));w.remove();});
  const map=new Map(cards.map(c=>[String(c.dataset.dailyCareId),c]));
  const order=normalizedDailyCareTodayOrder().filter(id=>map.has(id));
  cards.forEach(c=>{if(!order.includes(String(c.dataset.dailyCareId)))order.push(String(c.dataset.dailyCareId));});
  const holder=document.getElementById('customDailyCareGrid');
  order.forEach(id=>grid.insertBefore(map.get(id),holder||null));
};
(function(){
  let busy=false,q=0;
  const run=()=>{q=0;busy=true;try{dcDecorate();}catch(e){}busy=false;};
  new MutationObserver(ms=>{
    if(busy||q)return;
    if(ms.some(m=>{const t=m.target.nodeType===3?m.target.parentElement:m.target;return t&&t.closest&&t.closest('#viewToday .dailyCareGrid');}))q=requestAnimationFrame(run);
  }).observe(document.body,{childList:true,subtree:true,characterData:true});
  try{applyDailyCareTodayOrder();}catch(e){}
  setTimeout(run,0);
})();

/* ===== QUICK LOG 칸 안에는 내용을 적지 않음 (아래 캡슐에 이미 보이니까) — 칸 크기가 늘 같게 ===== */
qlMarkDone=function(){
  const row=document.getElementById('oneOffQuickRow');if(!row)return;const k=lifeLogKey();
  row.querySelectorAll('.snackQuickBtn').forEach(b=>{b.querySelector('.qMeta')?.remove();b.classList.toggle('qlDone',qlTodayCount(b,k).n>0);});
};
try{qlMarkDone();}catch(e){}

/* ===== DAILY CARE 누적형도 같은 서식: 기록(단위 포함) + 작은 '목표' (2026-11-23 v2) ===== */
(function(){
  const base=dcDecorate;
  dcDecorate=function(){
    base.apply(this,arguments);
    document.querySelectorAll('#viewToday .dailyCareGrid .dailyCareItemCard[data-daily-care-id]').forEach(card=>{
      try{
        const id=card.dataset.dailyCareId,d=dcDefOf(id),meta=card.querySelector('.dailyCareMeta');if(!meta||meta.querySelector('.dcVal'))return;
        if(card.classList.contains('dailyCareNumericCard')||id==='sleep'||d.type==='duration'||(typeof lgIsMood==='function'&&lgIsMood(d)))return;
        const tx=(meta.textContent||'').trim();let v=null,u='',t=null,done=false,m;
        if(m=/^([\d,.]+)\s*([^\d\s/·]*)\s*\/\s*([\d,.]+)\s*(\S*)$/.exec(tx)){v=m[1];t=m[3];u=m[4]||m[2];}
        else if(m=/^([\d,.]+)\s*([^\d\s·]*)\s*·\s*달성/.exec(tx)){v=m[1];u=m[2];done=true;const n=Number(d.target)||0;t=n?(id==='water'?Math.round(n).toLocaleString():dcFmt(n)):null;}
        else if(m=/^([\d,.]+)\s*([^\d\s·/]*)$/.exec(tx)){v=m[1];u=m[2];}
        else return;
        const html=`<span class="dcVal">${escapeLife(v+u)}</span>${t?`<small class="dcGoal">목표 ${escapeLife(t+u)}${done?' · 달성':''}</small>`:''}`;
        meta.innerHTML=html;meta.classList.add('dcTwo');
      }catch(e){}
    });
  };
  try{dcDecorate();}catch(e){}
})();

/* ===== FREE TIME · QUICK LOG 기준을 화면 문구로 분명히 (2026-11-23) =====
   DAILY CARE: 매일 챙기는 것(목표) / FREE TIME: 시간을 들여 한 활동 / QUICK LOG: 가끔 생기는 일·가끔 재는 수치 */
try{SEC_SUB['FREE TIME']='시간을 들여 한 활동';SEC_SUB['QUICK LOG']='가끔 생기는 일';}catch(e){}
try{TDS_SUB.freetime='시간을 들여 한 활동';TDS_SUB.quicklog='가끔 생기는 일 · 가끔 재는 수치';}catch(e){}
document.querySelectorAll('.lifeBlockHead').forEach(h=>{try{const t=h.querySelector('.lifeBlockTitle,h2,b')?.textContent.trim();const s=h.querySelector('.secSub');if(s&&SEC_SUB[t])s.textContent=SEC_SUB[t];}catch(e){}});
(function(){
  const u=updateOneOffEditorFields;
  updateOneOffEditorFields=function(){
    const r=u.apply(this,arguments);
    const t=document.getElementById('oneOffEditType')?.value,h=document.getElementById('oneOffTypeHint');
    if(h&&t==='numeric')h.textContent='가끔 재는 수치를 남겨요. 매일 잰다면 DAILY CARE에 두세요. DAILY CARE에 같은 이름이 있으면 RECORD에서 한 그래프로 합쳐 보여요.';
    return r;
  };
})();

/* ===== RECORD 수치 그래프: QUICK LOG와 DAILY CARE에 같은 이름이 있으면 하나로 ===== */
(function(){
  const baseDefs=rrNumericDefs;
  rrNumericDefs=function(){
    const list=baseDefs.apply(this,arguments),by=new Map();
    list.forEach(d=>{const k=String(d.name||'').trim();if(!by.has(k))by.set(k,[]);by.get(k).push(d);});
    return [...by.values()].map(g=>{
      g.sort((a,b)=>(a.oneOff?1:0)-(b.oneOff?1:0)); /* DAILY CARE 쪽을 대표로 */
      const rep={...g[0]};if(g.length>1)rep._group=g.map(x=>x.id);
      if(!rep.unit)rep.unit=(g.find(x=>x.unit)||{}).unit||'';
      return rep;
    });
  };
  const baseEnsure=rrEnsureNumericMetric;
  rrEnsureNumericMetric=function(){
    const defs=rrNumericDefs();if(!defs.length){rrNumericMetric='';return null;}
    const d=defs.find(x=>x.id===rrNumericMetric||(x._group||[]).includes(rrNumericMetric))||defs[0];
    rrNumericMetric=d.id;return d;
  };
  const basePoint=dailyCareStoredPoint;
  dailyCareStoredPoint=function(def,dateKey){
    if(def&&Array.isArray(def._group)){
      for(const id of def._group){const p=basePoint.call(this,{...def,id,_group:undefined},dateKey);if(p&&p.recorded)return p;}
      return basePoint.call(this,{...def,_group:undefined},dateKey);
    }
    return basePoint.apply(this,arguments);
  };
})();

/* ===== RECORD FREE TIME 그래프: 활동마다 TODAY와 같은 색, 활동이 많아도 모두 색으로 ===== */
function rrFreeColor(name,j){
  try{
    const n=String(name||'').trim(),rs=loadLifeRoutines().filter(r=>r.block==='free');
    const r=rs.find(x=>String(x.name||'').trim()===n)||(n==='독서'?rs.find(x=>x.id==='free_read'):null);
    if(r)return ftHex(ftColorById(r.id),'g');
    return ftHex(ftColorOfIndex(rs.length+j),'g');
  }catch(e){return RR_FREE_COLORS[j%RR_FREE_COLORS.length];}
}
(function(){
  const fix=html=>String(html);
  const bs=rrLeisureStackedSvg;
  rrLeisureStackedSvg=function(buckets,labels,top){
    const all=rrLeisureRows(buckets); /* 위 3개만이 아니라 모든 활동 */
    let html=bs.call(this,buckets,labels,all);
    /* 이름 순서대로 색을 다시 칠함 */
    return html.replace(/<rect([^>]*?)fill="[^"]*"([^>]*)><title>([^<]*?) · /g,(m,a,b,t)=>{const nm=t.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");const j=all.findIndex(x=>x.name===nm);return `<rect${a}fill="${rrFreeColor(nm,j<0?0:j)}"${b}><title>${t} · `;});
  };
  const su=rrLeisureSummary;
  rrLeisureSummary=function(buckets){
    const html=su.apply(this,arguments),rows=rrLeisureRows(buckets);
    const box=document.createElement('div');box.innerHTML=html;
    box.querySelectorAll('.rr-leisure-item').forEach(it=>{
      const nm=it.querySelector('span')?.textContent.trim(),j=rows.findIndex(x=>x.name===nm),sw=it.querySelector('.rr-leisure-swatch');
      if(sw)sw.style.background=rrFreeColor(nm,j<0?0:j);
    });
    return box.innerHTML;
  };
})();
try{renderRecordDashboard();}catch(e){}

document.querySelectorAll('.secSub').forEach(s=>{const m={'여유 있을 때':'시간을 들여 한 활동','필요할 때 한 줄':'가끔 생기는 일'};if(m[s.textContent])s.textContent=m[s.textContent];});

/* ===== RECORD FREE TIME: 그래프와 색은 많이 한 5개까지, 나머지는 '다른 활동'으로 (2026-11-24) ===== */
(function(){
  const bs=rrLeisureStackedSvg;
  rrLeisureStackedSvg=function(buckets,labels,top){
    const keep=rrLeisureRows;
    rrLeisureRows=function(){return keep.apply(this,arguments).slice(0,5);};
    try{return bs.apply(this,arguments);}finally{rrLeisureRows=keep;}
  };
  const su=rrLeisureSummary;
  rrLeisureSummary=function(){
    const html=su.apply(this,arguments);
    const box=document.createElement('div');box.innerHTML=html;
    const main=box.querySelector('.rr-leisure-list'),det=box.querySelector('.rr-leisure-more');
    if(main&&det){
      const extra=[...det.querySelectorAll('.rr-leisure-item')];
      extra.slice(0,Math.max(0,5-main.children.length)).forEach(it=>main.appendChild(it));
      const rest=det.querySelectorAll('.rr-leisure-item');
      rest.forEach(it=>{const sw=it.querySelector('.rr-leisure-swatch');if(sw)sw.style.background='var(--rc-line2)';});
      if(!rest.length)det.remove();else{const s=det.querySelector('summary');if(s)s.textContent=`다른 활동 ${rest.length}개 보기`;}
    }
    return box.innerHTML;
  };
})();
/* ===== RECORD BODY 그래프: 항목마다 다른 색 (선·점·고른 칩) ===== */
function rrBodyColor(id){
  try{const defs=rrNumericDefs(),i=Math.max(0,defs.findIndex(d=>d.id===id||(d._group||[]).includes(id)));const c=ftColorOfIndex(i);return {line:ftHex(c,'gs')||ftHex(c,'g'),soft:ftHex(c,'gl')||ftHex(c,'g')};}catch(e){return {line:'#f28fa2',soft:'#fde3e8'};}
}
function rrBodyPaint(){
  document.querySelectorAll('.rr-numeric-card').forEach(card=>{
    const cur=rrNumericMetric,col=rrBodyColor(cur);
    card.querySelectorAll('polyline').forEach(p=>{p.setAttribute('stroke',col.line);p.style.setProperty('stroke',col.line,'important');});card.querySelectorAll('.rr-point').forEach(c=>{c.style.setProperty('fill',col.line,'important');c.style.setProperty('stroke',col.line,'important');});
    card.querySelectorAll('.rr-hit circle, circle').forEach(c=>{if(c.getAttribute('fill')&&c.getAttribute('fill')!=='transparent')c.setAttribute('fill',col.line);if(c.getAttribute('stroke')&&c.getAttribute('stroke')!=='transparent')c.setAttribute('stroke',col.line);});
    card.querySelectorAll('.rr-metric-chip').forEach(ch=>{
      const m=/rrSetNumericMetric\('([^']+)'\)/.exec(ch.getAttribute('onclick')||'');if(!m)return;
      const c=rrBodyColor(m[1]);ch.querySelector('.rrBodyDot')?.remove();
      ch.insertAdjacentHTML('afterbegin',`<i class="rrBodyDot" style="background:${c.line}"></i>`);
      if(ch.classList.contains('on')){ch.style.borderColor=c.line;ch.style.background=c.soft;}
    });
  });
}
(function(){const r=renderRecordDashboard;renderRecordDashboard=function(){const x=r.apply(this,arguments);try{rrBodyPaint();}catch(e){}return x;};try{renderRecordDashboard();}catch(e){}})();

/* ===== 숨김으로 말 통일 (2026-11-24): DAILY CARE도 목록에서 바로 숨기기·다시 보이기. 삭제는 항목 안에서 ===== */
function dcToggleHidden(id){
  const defs=loadDailyCareDefinitions(),d=defs.find(x=>x.id===id);
  if(!d){/* 기본 항목(단백질·물·수면)은 저장 목록에 없을 수 있음 */const n=normalizeDailyCareDefinition(dailyCareDef(id)||{id});n.enabled=false;defs.push(n);}
  else d.enabled=d.enabled===false;
  saveDailyCareDefinitions(defs);
  try{renderDailyCareSettings();renderCustomDailyCare();renderDailyCareDashboard();renderLifeGuide();}catch(e){}
}

/* ===== FREE TIME · QUICK LOG 창에서 바로 항목 고치기·숨기기·삭제 (2026-11-24)
   칸 오른쪽 위 ··· → [고치기] / 숨기기 · 삭제 (설정까지 가지 않아도 됨) ===== */
function ftItemMenu(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r)return;
  showRoutineActionSheet(r.name,[
    {label:'항목 고치기',kind:'primary',run:()=>openRoutineModal(id)},
    {label:'숨기기',run:()=>{setRoutineEnabledFromManager(id,false);appToast(`${r.name}을(를) 숨겼어요 · 설정 › 루틴 관리 › 숨김에서 다시 보이기`);}},
    {label:'삭제',kind:'danger',run:()=>deleteRoutineFromManager(id)}
  ],{summary:'FREE TIME 항목'});
}
function qlItemMenu(defId){
  const snack=defId==='__snack',d=snack?snackBtn():loadOneOffDefinitions().find(x=>x.id===defId);if(!d)return;
  const acts=[{label:'항목 고치기',kind:'primary',run:()=>openOneOffRecordEditor(defId)},
    {label:'숨기기',run:()=>{toggleOneOffHidden(defId);try{renderOneOffQuick();}catch(e){}appToast(`${d.name}을(를) 숨겼어요 · 설정 › QUICK LOG에서 다시 보이기`);}}];
  if(!snack)acts.push({label:'삭제',kind:'danger',run:async()=>{await deleteOneOffRecord(defId);try{renderOneOffQuick();}catch(e){}}});
  showRoutineActionSheet(d.name,acts,{summary:'QUICK LOG 항목'});
}
function qlMoreDots(){
  document.querySelectorAll('#oneOffQuickRow .snackQuickBtn').forEach(b=>{
    if(b.querySelector('.qlMore'))return;
    const oc=b.getAttribute('onclick')||'';let id=null,m;
    if(/openSnackRecord\(/.test(oc))id='__snack';
    else if(m=/\('([^']+)'/.exec(oc))id=m[1];
    if(!id)return;
    b.insertAdjacentHTML('beforeend',`<span class="qlMore routineEditDots" role="button" aria-label="항목 메뉴" onclick="event.stopPropagation();qlItemMenu('${id}')">···</span>`);
  });
  document.querySelectorAll('.freeChipWrap .freeEditBtn').forEach(b=>{
    const m=/openRoutineModal\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(m)b.setAttribute('onclick',`event.stopPropagation();ftItemMenu('${m[1]}')`);
  });
}
(function(){
  const q=renderOneOffQuick;renderOneOffQuick=function(){const r=q.apply(this,arguments);try{qlMoreDots();}catch(e){}return r;};
  const lg=renderLifeGuide;renderLifeGuide=function(){const r=lg.apply(this,arguments);try{qlMoreDots();}catch(e){}return r;};
  setTimeout(()=>{try{qlMoreDots();}catch(e){}},400);
})();

/* ===== 항목 편집 화면 통일 (2026-11-24): DAILY CARE · 루틴 · QUICK LOG
   1) 맨 위 한 줄: [아이콘] [이름]   2) 기록 방식: 칩으로 고르기 + 한 줄 설명   3) 방식별 칸(목표·단위 등)
   4) 언제(시간대·반복)   5) TODAY에 보이기 스위치   6) 자주 안 쓰는 설정은 '더 보기'
   7) 아래: 작은 글씨 삭제 · 취소 + 큰 저장
   빠른 버튼(누적형): 칩으로 보고 ×로 지우기, 추천 값 누르기, 원하는 값 직접 넣기
   — 입력칸 id는 그대로라 저장 방식은 바뀌지 않음 ===== */
const UF_SPEC={
  dailyCareItemModal:{name:'dailyCareEditName',icon:'dailyCareEditIcon',type:'dailyCareEditType',enabledSel:'dailyCareEditEnabled',more:['#dailyCareEditColor'],quick:'dailyCareQuickValues',unit:'dailyCareEditUnit'},
  routineModal:{name:'rName',icon:'rIcon',type:'rType',enabledChk:'rEnabled',more:['#rPauseWrap']},
  oneOffRecordModal:{name:'oneOffEditName',icon:'oneOffEditIcon',type:'oneOffEditType'}
};
function ufWrapOf(el){return el?el.closest('label,.lifeField')||el.parentElement:null;}
function ufIcoHTML(v){v=String(v||'').trim();const m=/^⟪([a-z0-9_]+)⟫$/.exec(v);if(m&&appIconSvg(m[1]))return `<span class="appIco">${appIconSvg(m[1])}</span>`;if(v)return `<span class="ufEmo">${escapeLife(v)}</span>`;return `<span class="ufPlus">+</span>`;}
function ufSyncIcon(mid){const sp=UF_SPEC[mid],b=document.querySelector(`#${mid} .ufIco`),inp=document.getElementById(sp.icon);if(b&&inp)b.innerHTML=ufIcoHTML(inp.value);}
function ufTypeSync(mid){
  const sp=UF_SPEC[mid],sel=document.getElementById(sp.type),box=document.querySelector(`#${mid} .ufChips`);if(!sel||!box)return;
  box.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===sel.value));
  const o=[...sel.options].find(x=>x.value===sel.value),h=document.querySelector(`#${mid} .ufTypeHint`);
  if(h)h.textContent=o&&o.textContent.includes(' · ')?o.textContent.split(' · ').slice(1).join(' · '):'';
}
function ufSetType(mid,v){const sel=document.getElementById(UF_SPEC[mid].type);if(!sel)return;sel.value=v;sel.dispatchEvent(new Event('change',{bubbles:true}));ufTypeSync(mid);}
function ufApply(mid){
  const sp=UF_SPEC[mid],m=document.getElementById(mid);if(!sp||!m)return;
  const sheet=m.querySelector('.lifeSheet');if(!sheet)return;
  if(!m.dataset.uf){
    m.dataset.uf='1';m.classList.add('ufForm');
    const name=document.getElementById(sp.name),icon=document.getElementById(sp.icon),nw=ufWrapOf(name),iw=ufWrapOf(icon);
    /* 1) 아이콘 · 이름 한 줄 */
    const row=document.createElement('div');row.className='ufNameRow';
    row.innerHTML=`<button type="button" class="ufIco" aria-label="아이콘 고르기"></button><div class="ufNameField"><div class="ufLabel">이름</div></div>`;
    row.querySelector('.ufNameField').appendChild(name);
    row.querySelector('.ufIco').onclick=e=>{e.preventDefault();const ob=icon&&icon._icRow&&icon._icRow.querySelector('.icOpenBtn');if(ob)ob.click();};
    const head=sheet.querySelector('.lifeSheetHead');
    const anchor=sheet.querySelector('.dailyCareFormGrid,.life2col,.lifeField');
    (anchor||head).parentElement.insertBefore(row,anchor||head.nextSibling);
    if(nw&&nw!==row)nw.classList.add('ufGone');
    if(iw)iw.classList.add('ufGone');
    if(icon)icon.addEventListener('input',()=>ufSyncIcon(mid));
    /* 2) 기록 방식 칩 */
    const sel=document.getElementById(sp.type),sw=ufWrapOf(sel);
    if(sel&&sw){
      const box=document.createElement('div');box.className='ufTypeBox';
      box.innerHTML=`<div class="ufLabel">기록 방식</div><div class="ufChips"></div><div class="ufTypeHint"></div>`;
      const chips=box.querySelector('.ufChips');
      const renderChips=()=>{chips.innerHTML=[...sel.options].filter(o=>!o.hidden&&!o.disabled).map(o=>`<button type="button" data-v="${o.value}">${escapeLife(o.textContent.split(' · ')[0])}</button>`).join('');
        chips.querySelectorAll('button').forEach(b=>b.onclick=()=>ufSetType(mid,b.dataset.v));ufTypeSync(mid);};
      renderChips();box._render=renderChips;
      sw.parentElement.insertBefore(box,sw);sw.classList.add('ufGone');
      sel.addEventListener('change',()=>ufTypeSync(mid));
      /* 루틴: 시간대 칸이 혼자 남으면 한 줄 전체로 */
      const two=sw.closest('.life2col');if(two)two.classList.add('ufOne');
    }
    /* 이름 바꾸기: 하루 목표 → 목표 */
    m.querySelectorAll('label,.lifeField>label').forEach(l=>{const t=l.firstChild;if(t&&t.nodeType===3){const s=t.nodeValue.trim();if(s==='하루 목표')t.nodeValue='목표';if(s==='항목명')t.nodeValue='이름';}});
    /* 5) TODAY에 보이기 스위치 */
    const swRow=document.createElement('div');swRow.className='ufSwitch';swRow.setAttribute('role','switch');swRow.tabIndex=0;
    swRow.innerHTML=`<div><b>TODAY에 보이기</b><small>끄면 숨김 · 기록은 그대로 남아요</small></div><span class="svSw" aria-hidden="true"></span>`;
    if(sp.enabledSel){const s=document.getElementById(sp.enabledSel),w=ufWrapOf(s);if(s&&w){w.parentElement.insertBefore(swRow,w);w.classList.add('ufGone');swRow.onclick=()=>{s.value=s.value==='false'?'true':'false';ufSwitchSync(mid);};}}
    else if(sp.enabledChk){const c=document.getElementById(sp.enabledChk),w=ufWrapOf(c);if(c&&w){w.parentElement.insertBefore(swRow,w);w.classList.add('ufGone');swRow.onclick=()=>{c.checked=!c.checked;ufSwitchSync(mid);};}}
    else swRow.remove();
    /* 6) 더 보기 */
    const moreEls=(sp.more||[]).map(q=>m.querySelector(q)).filter(Boolean).map(ufWrapOf).filter(Boolean);
    if(moreEls.length){
      const det=document.createElement('details');det.className='ufMore';det.innerHTML='<summary>더 보기</summary><div class="ufMoreBody"></div>';
      const act=sheet.querySelector('.lifeActions');sheet.insertBefore(det,act);
      moreEls.forEach(e=>det.querySelector('.ufMoreBody').appendChild(e));
    }
    /* 빠른 버튼: 칩 편집 */
    if(sp.quick)ufQuickMount(mid);
  }
  ufSyncIcon(mid);ufTypeSync(mid);ufSwitchSync(mid);if(sp.quick)ufQuickRender(mid);
  const tb=m.querySelector('.ufTypeBox');if(tb&&tb._render)tb._render();
}
function ufSwitchSync(mid){
  const sp=UF_SPEC[mid],r=document.querySelector(`#${mid} .ufSwitch`);if(!r)return;let on=true;
  if(sp.enabledSel)on=document.getElementById(sp.enabledSel)?.value!=='false';
  if(sp.enabledChk)on=!!document.getElementById(sp.enabledChk)?.checked;
  r.classList.toggle('on',on);r.setAttribute('aria-checked',String(on));
}
/* --- 빠른 버튼 칩 --- */
function ufQuickVals(mid){const inp=document.getElementById(UF_SPEC[mid].quick);return String(inp?.value||'').split(/[,\s]+/).map(x=>x.trim()).filter(Boolean).map(Number).filter(n=>Number.isFinite(n)&&n!==0);}
function ufQuickSet(mid,arr){const inp=document.getElementById(UF_SPEC[mid].quick);if(!inp)return;const u=[...new Set(arr)].sort((a,b)=>a-b);inp.value=u.map(n=>n>0?`+${n}`:String(n)).join(', ');inp.dispatchEvent(new Event('input',{bubbles:true}));ufQuickRender(mid);}
function ufQuickMount(mid){
  const inp=document.getElementById(UF_SPEC[mid].quick),w=ufWrapOf(inp);if(!inp||!w)return;
  const box=document.createElement('div');box.className='ufQuick';box.id=mid+'Quick';
  box.innerHTML=`<div class="ufLabel">빠른 버튼 <span>TODAY 카드에 보이는 버튼</span></div><div class="ufQChips"></div><div class="ufQSug"></div>
    <div class="ufQAdd"><input type="number" step="any" inputmode="decimal" placeholder="직접 넣기 (빼기는 -5처럼)"><button type="button">추가</button></div>`;
  w.parentElement.insertBefore(box,w);w.classList.add('ufGone');
  const ni=box.querySelector('.ufQAdd input');
  const add=()=>{const n=Number(String(ni.value).replace(',','.'));if(Number.isFinite(n)&&n!==0){ufQuickSet(mid,ufQuickVals(mid).concat([n]));ni.value='';}};
  box.querySelector('.ufQAdd button').onclick=add;ni.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add();}});
  const u=document.getElementById(UF_SPEC[mid].unit);if(u)u.addEventListener('input',()=>ufQuickRender(mid));
}
function ufQuickSuggest(unit){
  const u=String(unit||'').trim().toLowerCase();
  if(/^ml$/.test(u))return [120,250,500];if(/^l$/.test(u))return [0.5,1];
  if(/^g$/.test(u))return [5,10,20];if(/^kg$/.test(u))return [0.1,0.5,1];
  if(/^(잔|개|회|알|번|컵|병|정)$/.test(u))return [1,2];
  if(/^(분|min)$/.test(u))return [5,10,30];if(/^(걸음|보)$/.test(u))return [1000,5000];
  return [1,5,10];
}
function ufQuickRender(mid){
  const box=document.getElementById(mid+'Quick');if(!box)return;
  const vals=ufQuickVals(mid),unit=document.getElementById(UF_SPEC[mid].unit)?.value||'';
  const f=n=>`${n>0?'+':''}${formatDailyCareNumber(n)}`;
  box.querySelector('.ufQChips').innerHTML=vals.length?vals.map(n=>`<span class="ufQChip">${f(n)}<button type="button" aria-label="${f(n)} 지우기" data-n="${n}">×</button></span>`).join(''):'<span class="ufQEmpty">버튼이 없어요 · 아래에서 골라 주세요</span>';
  box.querySelectorAll('.ufQChip button').forEach(b=>b.onclick=()=>ufQuickSet(mid,ufQuickVals(mid).filter(x=>x!==Number(b.dataset.n))));
  const sug=ufQuickSuggest(unit).flatMap(n=>[n,-n]).filter(n=>!vals.includes(n));
  box.querySelector('.ufQSug').innerHTML=sug.length?`<span>추천</span>${sug.map(n=>`<button type="button" data-n="${n}">${f(n)}${escapeLife(unit)}</button>`).join('')}`:'';
  box.querySelectorAll('.ufQSug button').forEach(b=>b.onclick=()=>ufQuickSet(mid,ufQuickVals(mid).concat([Number(b.dataset.n)])));
  /* 누적형일 때만 */
  const t=document.getElementById(UF_SPEC[mid].type)?.value;box.hidden=!!t&&t!=='cumulative';
}
(function(){
  const wrap=(fn,mid)=>{const o=window[fn];if(typeof o!=='function')return;window[fn]=function(){const r=o.apply(this,arguments);setTimeout(()=>{try{ufApply(mid);}catch(e){console.warn(e);}},0);return r;};};
  wrap('openDailyCareItemEditor','dailyCareItemModal');
  wrap('openRoutineModal','routineModal');
  wrap('openOneOffRecordEditor','oneOffRecordModal');
  const u=updateDailyCareEditorFields;updateDailyCareEditorFields=function(){const r=u.apply(this,arguments);try{ufQuickRender('dailyCareItemModal');}catch(e){}return r;};
})();

/* ===== 색은 기본 7가지로 (2026-11-24 되돌림)
   잠깐 쓰였던 18색 이름(c_…)이나 추가 색이 저장돼 있으면 가까운 기본 색으로 바꿔 둠 ===== */
(function(){
  const M={c_red:'red',c_orange:'orange',c_yellow:'yellow',c_lime:'green',c_green:'green',c_blue:'blue',c_cyan:'blue',c_purple:'purple',c_pink:'pink',c_coral:'red',c_tangerine:'orange',c_lemon:'yellow',c_mint:'green',c_leaf:'green',c_sky:'blue',c_lavender:'purple',c_rose:'pink',c_gray:'green',lime:'green',teal:'blue',brown:'orange',coral:'red',indigo:'purple',olive:'green',berry:'pink',sky:'blue'};
  try{const v=localStorage.getItem(THEME_KEY);if(v&&M[v]){localStorage.setItem(THEME_KEY,M[v]);applyThemeColor();}}catch(e){}
  try{const ds=loadDailyCareDefinitions();let ch=false;ds.forEach(d=>{if(d&&d.color&&M[d.color]){d.color=M[d.color];ch=true;}});if(ch){saveDailyCareDefinitions(ds);try{renderCustomDailyCare();}catch(e){}}}catch(e){}
})();

/* 순환 색도 기본 7가지만 (8번째부터 쓰던 추가 색은 쓰지 않음, 2026-11-24) */
ftColorOfIndex=function(i){let st=FT_CYC.indexOf(getThemeColor());if(st<0)st=3;return FT_CYC[(st+i)%FT_CYC.length];};
try{renderLifeGuide();renderOneOffQuick();renderRecordDashboard();}catch(e){}

/* ===== 라이트/다크를 직접 고른 경우, 나중에 만들어지는 색 표(테마 색·DAILY CARE 색)도 그 모드를 따르게 (2026-11-25)
   (예전엔 폰이 다크면 라이트로 골라도 테마 색 표만 다크 바탕을 썼음 — 초록은 바탕을 안 바꿔서 멀쩡해 보였음) ===== */
(function(){
  let q=0;
  const fix=()=>{q=0;try{if(themeMode()!=='system')applyThemeMode();}catch(e){}};
  new MutationObserver(()=>{if(!q)q=requestAnimationFrame(fix);}).observe(document.head,{childList:true,subtree:true,characterData:true});
  const a=applyThemeColor;applyThemeColor=function(){const r=a.apply(this,arguments);fix();return r;};
  fix();
})();


/* ===== FREE TIME · QUICK LOG 점 색 (2026-11-25): 파스텔에서 채도는 그대로, 밝기만 7% 낮춤
   그래프(RECORD)는 예전 파스텔 그대로 ===== */
const ftDotCache={};
function ftDotHex(c){
  const v=ftHex(c,'g');if(!/^#[0-9a-f]{6}$/i.test(v||''))return v;
  if(ftDotCache[v])return ftDotCache[v];
  let [r,g,b]=[1,3,5].map(k=>parseInt(v.slice(k,k+2),16)/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let H=0,S=0,L=(mx+mn)/2;
  if(mx!==mn){const d=mx-mn;S=L>.5?d/(2-mx-mn):d/(mx+mn);H=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;H/=6;}
  L=Math.max(0,L-.07);
  const f=n=>{const k=(n+H*12)%12,a=S*Math.min(L,1-L);return L-a*Math.max(-1,Math.min(k-3,9-k,1));};
  return ftDotCache[v]='#'+[f(0),f(8),f(4)].map(x=>Math.round(Math.max(0,Math.min(1,x))*255).toString(16).padStart(2,'0')).join('');
}
try{renderLifeGuide();renderOneOffQuick();}catch(e){}

/* 저장을 한 번 눌러도 안 되던 문제: 글자 입력 중(키보드가 떠 있을 때) 버튼을 누르면
   키보드가 먼저 내려가면서 화면이 움직여 누른 자리가 버튼에서 벗어남 → 버튼을 누를 땐 입력칸 초점을 유지해서 화면이 안 움직이게 */
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest&&e.target.closest('button,[role="button"]');if(!b||b.disabled)return;
  const a=document.activeElement;if(!a||!/^(INPUT|TEXTAREA)$/.test(a.tagName))return;
  if(/^(checkbox|radio|range|color|file|date|time|datetime-local|month)$/i.test(a.type||''))return;
  if(b.contains(a))return;
  e.preventDefault();
},true);

/* 여러 개 입력칸(태그): 빈 칸에서 지우기(←)를 누르면 마지막 것을 지움 */
document.addEventListener('keydown',e=>{
  const t=e.target;if(!t||!t.classList||!t.classList.contains('tplAdd')||t.value!=='')return;
  if(e.key!=='Backspace'&&e.keyCode!==8)return;
  const m=(t.getAttribute('oninput')||'').match(/tplFilterChips\((\d+)/);if(!m||typeof tplS==='undefined'||!tplS)return;
  const i=+m[1],a=tplS.vals[i];if(!Array.isArray(a)||!a.length)return;
  e.preventDefault();tplMultiDel(i,a.length-1);
  setTimeout(()=>{const n=[...document.querySelectorAll('.tplAdd')].find(x=>(x.getAttribute('oninput')||'').includes('tplFilterChips('+i+','));n&&n.focus();},30);
});

/* ===== 기록 종류 통일 1단계 (2026-11-29)
   일상 루틴 · 프리타임에서도 숫자 · 상태 · 프리다이빙 기록을 쓸 수 있게.
   저장은 퀵로그 방식 그대로(숨은 퀵로그 항목 rl_루틴id)에 하고, 루틴은 '했음'만 따라감 → 기존 기록은 손대지 않음 ===== */
const LT_TYPES={numeric:'숫자 · 잰 값을 기록',mood:'상태 · 1~5단계와 메모',static:'프리다이빙 · 훈련 타이머와 다이빙 기록'};
const ltDefId=rid=>'rl_'+rid;
function ltOf(r){return r&&r.lt&&LT_TYPES[r.lt]?r.lt:'';}
function ltEnsureDef(r){
  const lt=ltOf(r);if(!lt)return;
  const defs=loadOneOffDefinitions(),id=ltDefId(r.id),i=defs.findIndex(d=>d.id===id);
  const d={...(i>=0?defs[i]:{}),id,icon:r.icon||'',name:r.name,type:lt,unit:lt==='numeric'?String(r.ltUnit||''):'',hidden:true};
  if(i>=0)defs[i]=d;else defs.push(d);
  saveOneOffDefinitions(defs);
  if(lt==='numeric'){try{syncOneOffNumericDefs();}catch(e){}}
}
function ltDropDef(rid){
  const defs=loadOneOffDefinitions(),id=ltDefId(rid);if(!defs.some(d=>d.id===id))return;
  saveOneOffDefinitions(defs.filter(d=>d.id!==id));try{syncOneOffNumericDefs();}catch(e){}
}
/* 그날 기록이 있는지 (퀵로그와 같은 기준) */
function ltCount(r,k){
  const lt=ltOf(r),id=ltDefId(r.id);
  try{
    if(lt==='static')return {n:stSessions(k).length};
    if(lt==='numeric'){const v=dailyCareNumericValue(k,id);if(v===null||v===undefined||v===''||!isFinite(Number(v)))return {n:0};return {n:1,t:`${formatDailyCareNumber(v)}${r.ltUnit||''}`};}
    const a=oneOffLogsOn(k,id);
    if(!a.length)return {n:0};
    const x=a[a.length-1].x;return {n:a.length,t:lt==='mood'?(MOOD_LABELS[x.value]||''):''};
  }catch(e){return {n:0};}
}
/* 루틴의 '했음'을 퀵로그 기록에 맞춤 */
let ltSyncing=false;
function ltSync(keys){
  if(ltSyncing)return;ltSyncing=true;
  try{
    const rs=loadLifeRoutines().filter(ltOf);if(!rs.length)return;
    const all=loadLifeLogs();let ch=false;
    (keys||[lifeLogKey()]).filter(Boolean).forEach(k=>{
      const arr=Array.isArray(all[k])?all[k]:[];
      rs.forEach(r=>{
        const c=ltCount(r,k),i=arr.findIndex(x=>x&&x.routineId===r.id);
        if(c.n>0){
          const memo=c.t||'';
          if(i<0){arr.push({routineId:r.id,completed:true,value:null,duration:null,memo,loggedAt:new Date().toISOString(),linked:true});ch=true;}
          else if(arr[i].linked&&(arr[i].memo!==memo||!arr[i].completed)){arr[i]={...arr[i],completed:true,memo};ch=true;}
        }else if(i>=0&&arr[i].linked){arr.splice(i,1);ch=true;}
      });
      all[k]=arr;
    });
    if(ch)saveLifeLogs(all);
  }catch(e){}finally{ltSyncing=false;}
}
(function(){
  /* 루틴 편집창: 기록 종류에 숫자 · 상태 · 프리다이빙 추가 */
  const sel=document.getElementById('rType');
  if(sel)Object.keys(LT_TYPES).forEach(v=>{if(!sel.querySelector(`option[value="${v}"]`)){const o=document.createElement('option');o.value=v;o.textContent=LT_TYPES[v];sel.appendChild(o);}});
  const co=document.getElementById('rCountOptions');
  if(co&&!document.getElementById('rLtUnitWrap')){
    const w=document.createElement('div');w.id='rLtUnitWrap';w.className='lifeField hide';
    w.innerHTML='<label>단위 (선택)</label><input id="rLtUnit" maxlength="8" placeholder="kg">';
    co.after(w);
  }
  const tf=toggleRoutineTypeFields;toggleRoutineTypeFields=function(){const r=tf.apply(this,arguments);try{document.getElementById('rLtUnitWrap')?.classList.toggle('hide',document.getElementById('rType').value!=='numeric');}catch(e){}return r;};
  const om=RW_ORIG_OPEN;
  /* 편집창을 열 때: 숨은 기록 종류를 다시 보여 줌 */
  const op=openRoutineModal;openRoutineModal=function(id){
    const r=op.apply(this,arguments);
    try{const rt=id&&loadLifeRoutines().find(x=>x.id===id);if(rt&&ltOf(rt)){document.getElementById('rType').value=rt.lt;const u=document.getElementById('rLtUnit');if(u)u.value=rt.ltUnit||'';toggleRoutineTypeFields();}}catch(e){}
    return r;
  };
  /* 저장: 숫자·상태·프리다이빙은 '체크' 루틴으로 저장하고 기록 종류를 따로 붙임 */
  const sv=saveRoutineFromModal;saveRoutineFromModal=function(){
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
  };
  /* 루틴을 지우면 숨은 퀵로그 항목도 정리 (기록은 그대로 남음) */
  const dl=deleteRoutineFromModal;deleteRoutineFromModal=async function(){
    const id=document.getElementById('rId')?.value;const r=await dl.apply(this,arguments);
    try{if(id&&!loadLifeRoutines().some(x=>x.id===id))ltDropDef(id);}catch(e){}
    return r;
  };
  /* 누르면: 그 기록 종류의 입력창 */
  const tap=handleRoutineRowTap;handleRoutineRowTap=function(ev,id){
    if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,a'))return tap.apply(this,arguments);
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&ltOf(r)){ltEnsureDef(r);openOneOffQuick(ltDefId(id));return;}
    return tap.apply(this,arguments);
  };
  const tg=toggleLifeRoutine;toggleLifeRoutine=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&ltOf(r)){ltEnsureDef(r);openOneOffQuick(ltDefId(id));return;}
    return tg.apply(this,arguments);
  };
  /* 퀵로그 목록·설정에는 숨은 항목(rl_)을 안 보이게 */
  let hideLinked=0;
  const ld=loadOneOffDefinitions;loadOneOffDefinitions=function(){const a=ld.apply(this,arguments);return hideLinked?a.filter(d=>!String(d.id).startsWith('rl_')):a;};
  ['renderOneOffSettings','renderOneOffQuick'].forEach(n=>{const f=window[n];if(typeof f!=='function')return;window[n]=function(){hideLinked++;try{return f.apply(this,arguments);}finally{hideLinked--;}};});
  /* 화면을 그릴 때마다 '했음' 맞추기 */
  const rg=renderLifeGuide;renderLifeGuide=function(){try{ltSync([lifeLogKey(),typeof activeDateKey!=='undefined'?activeDateKey:null]);}catch(e){}return rg.apply(this,arguments);};
  const so=saveOneOffLogs;saveOneOffLogs=function(){const r=so.apply(this,arguments);setTimeout(()=>{try{ltSync([lifeLogKey(),typeof activeDateKey!=='undefined'?activeDateKey:null]);renderLifeGuide();}catch(e){}},0);return r;};
  try{const ks=[];for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);ks.push(getLocalDateKey(d));}ltSync(ks);}catch(e){}
  /* 위젯: 이런 루틴은 체크 대신 기록창(프리다이빙은 앱) */
  if(typeof lgWidgetData==='function'){
    const wd=lgWidgetData;lgWidgetData=function(){
      const d=wd.apply(this,arguments);
      try{const rs=loadLifeRoutines();(d.blocks||[]).forEach(b=>(b.items||[]).forEach(it=>{const r=rs.find(x=>x.id===it.id);const lt=ltOf(r);if(lt)it.kind=lt==='static'?'app':'input';}));}catch(e){}
      return d;
    };
  }
})();

/* 루틴 추가 단계 화면에도 숫자 · 상태 · 프리다이빙 */
(function(){
  if(typeof RW_TYPES==='undefined')return;
  [{id:'numeric',ic:'pulse',name:'숫자',desc:'잰 값을 기록',ex:'체중 52.3kg'},
   {id:'mood',ic:'heart',name:'상태',desc:'1~5단계와 메모',ex:'컨디션 좋음'},
   {id:'static',ic:'wind',name:'프리다이빙',desc:'훈련 타이머와 다이빙 기록',ex:'CO2 8세트'}].forEach(t=>{if(!RW_TYPES.some(x=>x.id===t.id))RW_TYPES.push(t);});
})();

/* 숫자 기록·프리다이빙 기록 뒤에도 루틴 '했음' 맞추기 */
(function(){
  const run=()=>setTimeout(()=>{try{ltSync([lifeLogKey(),typeof activeDateKey!=='undefined'?activeDateKey:null]);renderLifeGuide();}catch(e){}},0);
  ['saveCustomDailyCareNumericPopup','clearCustomDailyCareNumericPopup'].forEach(n=>{const f=window[n];if(typeof f==='function')window[n]=function(){const r=f.apply(this,arguments);run();return r;};});
  const rq=renderOneOffQuick;renderOneOffQuick=function(){const r=rq.apply(this,arguments);try{ltSync([lifeLogKey()]);}catch(e){}return r;};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')run();});
})();

/* ===== 기록 종류 통일 1단계 (2) 퀵로그에도 횟수 · 시간 (2026-11-29)
   저장은 퀵로그 '숫자' 방식 그대로(그날 합계) → 단위만 회/분. 어떤 종류인지는 qlKinds_v1에 따로 ===== */
const QK_KEY='qlKinds_v1',QT_KEY='qlTimer_v1';
function qkAll(){try{return JSON.parse(localStorage.getItem(QK_KEY)||'{}')||{};}catch(e){return {};}}
function qkOf(id){return qkAll()[id]||'';}
function qkSet(id,k){const a=qkAll();if(k)a[id]=k;else delete a[id];try{localStorage.setItem(QK_KEY,JSON.stringify(a));}catch(e){}}
function qtGet(){try{const t=JSON.parse(localStorage.getItem(QT_KEY)||'null');return t&&t.id&&t.start?t:null;}catch(e){return null;}}
function qtSet(t){try{if(t)localStorage.setItem(QT_KEY,JSON.stringify(t));else localStorage.removeItem(QT_KEY);}catch(e){}}
function qkAdd(id,delta){
  const k=lifeLogKey(),cur=Number(dailyCareNumericValue(k,id))||0;
  writeDailyCareMetricValue(k,id,Math.max(0,cur+Number(delta||0)));
  try{renderOneOffQuick();renderCustomDailyCare();renderDailyCareDashboard();renderLifeGuide();}catch(e){}
  return Math.max(0,cur+Number(delta||0));
}
(function(){
  const sel=document.getElementById('oneOffEditType');
  if(sel){
    [['count','횟수 · 몇 번 했는지 기록'],['time','시간 · 몇 분 했는지 기록 (타이머 가능)']].forEach(([v,t])=>{if(!sel.querySelector(`option[value="${v}"]`)){const o=document.createElement('option');o.value=v;o.textContent=t;const st=sel.querySelector('option[value="static"]');sel.insertBefore(o,st||null);}});
  }
  const uf=updateOneOffEditorFields;updateOneOffEditorFields=function(){
    const r=uf.apply(this,arguments);
    try{
      const t=document.getElementById('oneOffEditType')?.value,unit=document.getElementById('oneOffUnitField'),h=document.getElementById('oneOffTypeHint');
      if(t==='count'){if(unit)unit.hidden=false;if(h)h.textContent='누를 때마다 +1, 그날 합계로 보여요. 단위를 적지 않으면 \'회\'예요.';}
      if(t==='time'){if(unit)unit.hidden=true;if(h)h.textContent='타이머로 재거나 몇 분 했는지 직접 적어요. 그날 합계로 보여요.';}
    }catch(e){}
    return r;
  };
  const oe=openOneOffRecordEditor;openOneOffRecordEditor=function(id){
    const r=oe.apply(this,arguments);
    try{const k=id&&qkOf(id);if(k){document.getElementById('oneOffEditType').value=k;if(k==='time')document.getElementById('oneOffEditUnit').value='분';updateOneOffEditorFields();}}catch(e){}
    return r;
  };
  const se=saveOneOffRecordEditor;saveOneOffRecordEditor=function(){
    const t=document.getElementById('oneOffEditType'),u=document.getElementById('oneOffEditUnit');
    const kind=t?t.value:'',id=document.getElementById('oneOffEditId')?.value||'',name=(document.getElementById('oneOffEditName')?.value||'').trim();
    const isK=kind==='count'||kind==='time';
    if(isK){t.value='numeric';if(kind==='time')u.value='분';else if(!u.value.trim())u.value='회';}
    const before=new Set(loadOneOffDefinitions().map(d=>d.id));
    const r=se.apply(this,arguments);
    if(isK){t.value=kind;}
    try{
      let did=id;
      if(!did){const nd=loadOneOffDefinitions().filter(d=>!before.has(d.id)&&d.name===name);did=nd.length?nd[nd.length-1].id:'';}
      if(did)qkSet(did,isK?kind:'');
      renderOneOffQuick();
    }catch(e){}
    return r;
  };
  /* 누르면: 횟수 = +1 / 시간 = 타이머 시작·종료 (직접 입력도 가능) */
  const oq=openOneOffQuick;openOneOffQuick=function(id){
    const k=qkOf(id);if(!k)return oq.apply(this,arguments);
    const d=loadOneOffDefinitions().find(x=>x.id===id);if(!d)return;
    try{syncOneOffNumericDefs();}catch(e){}
    const nm=[d.icon&&!/^⟪/.test(d.icon)?d.icon:'',d.name].filter(Boolean).join(' ');
    const today=Number(dailyCareNumericValue(lifeLogKey(),id))||0;
    if(k==='count'){
      showRoutineActionSheet(`${nm} · 오늘 ${formatDailyCareNumber(today)}${d.unit||'회'}`,[
        {label:'+1',kind:'primary',run:()=>{const n=qkAdd(id,1);try{appToast(`${d.name} ${formatDailyCareNumber(n)}${d.unit||'회'}`);}catch(e){}}},
        {label:'직접 고치기',run:()=>openCustomDailyCareNumericPopup(id)}]);
      return;
    }
    const t=qtGet();
    if(t&&t.id===id){
      const min=Math.max(1,Math.round((Date.now()-t.start)/60000));
      showRoutineActionSheet(`${nm} · ${min}분째 재는 중`,[
        {label:`종료하고 ${min}분 기록`,kind:'primary',run:()=>{qtSet(null);const n=qkAdd(id,min);try{appToast(`${d.name} 오늘 ${formatDailyCareNumber(n)}분`);}catch(e){}}},
        {label:'타이머 취소',run:()=>{qtSet(null);renderOneOffQuick();}}]);
      return;
    }
    const acts=[];
    if(t&&t.id!==id){const od=loadOneOffDefinitions().find(x=>x.id===t.id);acts.push({label:`${od?od.name:'다른 기록'} 재는 중 · 그대로 두기`,run:()=>{}});}
    else acts.push({label:'타이머 시작',kind:'primary',run:()=>{qtSet({id,start:Date.now()});renderOneOffQuick();try{appToast(`${d.name} 타이머를 시작했어요`);}catch(e){}}});
    acts.push({label:'몇 분 했는지 적기',run:()=>openCustomDailyCareNumericPopup(id)});
    showRoutineActionSheet(`${nm} · 오늘 ${formatDailyCareNumber(today)}분`,acts);
  };
  /* 재는 중이면 버튼에 표시 */
  const rq=renderOneOffQuick;renderOneOffQuick=function(){
    const r=rq.apply(this,arguments);
    try{
      const t=qtGet();
      document.querySelectorAll('#oneOffQuickRow .snackQuickBtn').forEach(b=>{
        const m=/openOneOffQuick\('([^']+)'\)/.exec(b.getAttribute('onclick')||'');if(!m)return;
        b.classList.toggle('qtRun',!!(t&&t.id===m[1]));
        b.querySelector('.qtTag')?.remove();
        if(t&&t.id===m[1])b.insertAdjacentHTML('beforeend','<span class="qMeta qtTag">재는 중</span>');
      });
    }catch(e){}
    return r;
  };
  try{renderOneOffQuick();}catch(e){}
})();

/* ===== 기록 방식 4가지 + 세부 방식 (2026-11-30)
   일상 루틴 · 프리타임 · 퀵로그 · 데일리케어가 같은 고르기 화면을 씀. 저장은 각자 쓰던 방식 그대로. ===== */
const RM_M=[['check','star','체크','했는지만'],['num','scale','숫자','값을 남겨요'],['time','timer','시간','얼마나 했는지'],['memo','pencil','메모','기록 틀로 적어요']];
const RM_S={
  check:[['','했는지만','톡 눌러 표시','영양제 ✓']],
  num:[['once','한 번 재기','잰 날에 값 하나','체중 52.3kg'],['add','더해 가기','누를 때마다 더해요','물 1,200ml'],['level','단계 고르기','1~5 중에 골라요','기분 4']],
  time:[['dur','얼마나','타이머 또는 몇 분','독서 30분'],['range','시작~끝','시작과 끝 시각','수면 23:30~07:00'],['train','훈련 타이머','CO2·O2 표 따라','프리다이빙']],
  memo:[['','기록 틀로 적기','메뉴 · 장소 · 누구랑','점심: 비빔밥']]};
const RM_MAP={
  rt:{'check':'check','num.once':'numeric','num.add':'count','num.level':'mood','time.dur':'time','time.range':'range','time.train':'static','memo':'free'},
  ql:{'check':'check','num.once':'numeric','num.add':'count','num.level':'mood','time.dur':'time','time.range':'range','time.train':'static','memo':'meal'},
  dc:{'check':'check','num.once':'numeric','num.add':'cumulative','num.level':'mood','time.dur':'durmin','time.range':'duration','memo':'memo'}};
function rmKey(m,s){return RM_S[m].length>1?`${m}.${s}`:m;}
function rmFromType(cat,type){
  const e=Object.entries(RM_MAP[cat]).find(([k,v])=>v===type);
  const k=e?e[0]:(cat==='dc'?'num.add':cat==='ql'?'memo':'check');
  const [m,s]=k.split('.');return {m,s:s||''};
}
function rmAllowed(cat,m,s){
  if(cat==='dc'&&m==='time'&&s==='train')return false;
  if(cat==='dc'&&m==='num'&&s==='level'&&typeof lgIsMood!=='function')return false;
  return true;
}
let RMS=null;
function rmHtml(){
  const st=RMS,ic=n=>typeof obIcon==='function'?obIcon(n):'';
  const subs=RM_S[st.m].filter(([s])=>rmAllowed(st.cat,st.m,s));
  let h=`<div class="rmGrid">${RM_M.map(([id,i,n,d])=>`<button type="button" class="rmM${st.m===id?' on':''}" onclick="rmPick('${id}')"><span class="rmIc">${ic(i)}</span><b>${n}</b><small>${d}</small>${st.m===id?'<span class="rmCk">✓</span>':''}</button>`).join('')}</div>`;
  h+=`<div class="rmSec">${st.m==='memo'?'기록 틀':'세부 방식'}</div><div class="rmSubs">${subs.map(([s,n,d,e])=>`<button type="button" class="rmS${st.s===s?' on':''}" onclick="rmSub('${s}')"><span class="rmR"></span><span class="rmT"><b>${n}</b><small>${d}</small></span><em>${e}</em></button>`).join('')}</div>`;
  if(st.extra)h+=st.extra(rmKey(st.m,st.s))||'';
  return h;
}
function rmRender(){if(!RMS)return;const b=document.getElementById(RMS.box);if(b)b.innerHTML=rmHtml();}
function rmPick(m){if(!RMS)return;RMS.m=m;const subs=RM_S[m].filter(([s])=>rmAllowed(RMS.cat,m,s));if(!subs.some(([s])=>s===RMS.s))RMS.s=subs[0][0];rmApply();}
function rmSub(s){if(!RMS)return;RMS.s=s;rmApply();}
function rmApply(){const t=RM_MAP[RMS.cat][rmKey(RMS.m,RMS.s)];RMS.apply(t);rmRender();}
function rmMount(box,cat,type,apply,extra){
  const v=rmFromType(cat,type);RMS={box,cat,m:v.m,s:v.s,apply,extra};
  if(!rmAllowed(cat,v.m,v.s)){RMS.m='num';RMS.s='add';}
  rmRender();
}
/* 편집창: 고르기 상자를 select 대신 보여 주고 select 값만 바꿈 */
function rmSelect(selId,cat,boxId,getType){
  const sel=document.getElementById(selId);if(!sel)return;
  sel.classList.add('rmHidden');
  let box=document.getElementById(boxId);
  const ss=sel.closest('.subSel');if(ss)ss.classList.add('rmHidden');
  const md=sel.closest('.lifeModal,.modal')||document,tb=md.querySelector('.ufTypeBox');
  if(tb){tb.querySelector('.ufChips')?.classList.add('rmHidden');tb.querySelector('.ufTypeHint')?.classList.add('rmHidden');}
  if(box&&tb&&box.parentElement!==tb)tb.appendChild(box);
  if(!box){box=document.createElement('div');box.id=boxId;box.className='rmBox rmCompact';if(tb)tb.appendChild(box);else{const lb=sel.closest('label');(ss||lb||sel).after(box);}}
  const ensure=v=>{if(!sel.querySelector(`option[value="${v}"]`)){const o=document.createElement('option');o.value=v;o.textContent=v;sel.appendChild(o);}};
  const t0=getType?getType():sel.value;
  if(t0&&t0!==sel.value){ensure(t0);sel.value=t0;try{sel.dispatchEvent(new Event('change'));}catch(e){}}
  rmMount(boxId,cat,t0,t=>{ensure(t);sel.value=t;try{sel.dispatchEvent(new Event('change'));}catch(e){}});
}

/* ---------- 일상 루틴 · 프리타임 ---------- */
function rtTypeOf(r){if(!r)return 'check';if(r.range)return 'range';if(r.lt)return r.lt;return r.type||'check';}
(function(){
  /* 단계 화면: 종류 고르기 */
  const rr=rwRender;rwRender=function(){
    const r=rr.apply(this,arguments);
    try{
      const list=document.querySelector('#rwRoot .obList, .obList');
      if(list&&/rwSet\('type'/.test(list.innerHTML)){
        const box=document.createElement('div');box.id='rmBoxRw';box.className='rmBox';list.replaceWith(box);
        if(!rw.type)rw.type='check';
        if(rw.isFree&&!rw._rmInit){rw._rmInit=1;if(rw.type==='check'&&!rw.fromPreset)rw.type='time';}
        rmMount('rmBoxRw','rt',rw.type,t=>{rw.type=t;},k=>{
          if(k==='time.dur')return `<div class="rmExtra">목표 <input type="number" inputmode="numeric" min="1" value="${escapeLife(rw.target||'')}" placeholder="없음" oninput="rw.target=this.value"> 분</div>`;
          if(k==='num.add')return `<div class="rmExtra">목표 <input type="number" inputmode="numeric" min="1" value="${escapeLife(rw.target||'')}" placeholder="없음" oninput="rw.target=this.value"> <input class="rmUnit" maxlength="6" value="${escapeLife(rw.unit||'')}" placeholder="회" oninput="rw.unit=this.value"></div>`;
          if(k==='num.once')return `<div class="rmExtra">단위 <input class="rmUnit" maxlength="6" value="${escapeLife(rw.ltUnit||'')}" placeholder="kg" oninput="rw.ltUnit=this.value"></div>`;
          return '';
        });
      }
    }catch(e){}
    return r;
  };
  /* 단계 화면에서 저장할 때 단위·시작~끝 넘기기 */
  const rs=rwSave;rwSave=function(){
    const t=rw.type,nm=String(rw.name||'').trim(),lu=rw.ltUnit,isR=t==='range';
    if(isR)rw.type='time';
    const r=rs.apply(this,arguments);
    try{
      const list=loadLifeRoutines(),it=[...list].reverse().find(x=>x.name===nm);
      if(it){
        let ch=false;
        if(isR){it.range=true;it.type='time';ch=true;}
        if(t==='numeric'&&lu){it.ltUnit=String(lu).trim();ch=true;}
        if(ch){saveLifeRoutines(list);if(it.lt)ltEnsureDef(it);renderLifeGuide();}
      }
    }catch(e){}
    if(rw)rw.type=t;
    return r;
  };
  /* 편집창 */
  const om=openRoutineModal;openRoutineModal=function(id){
    const r=om.apply(this,arguments);
    try{
      if(!document.getElementById('routineModal')?.classList.contains('hide')||id){
        const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
        if(rt&&rt.range){const s=document.getElementById('rType');if(s&&!s.querySelector('option[value="range"]')){const o=document.createElement('option');o.value='range';o.textContent='시작~끝';s.appendChild(o);}s.value='range';}
        setTimeout(()=>rmSelect('rType','rt','rmBoxRt'),0);
      }
    }catch(e){}
    return r;
  };
  const tf=toggleRoutineTypeFields;toggleRoutineTypeFields=function(){
    const sel=document.getElementById('rType');let back=null;
    if(sel&&sel.value==='range'){back='range';sel.value='time';}
    const r=tf.apply(this,arguments);
    if(back)sel.value=back;
    return r;
  };
  const sv=saveRoutineFromModal;saveRoutineFromModal=function(){
    const sel=document.getElementById('rType'),isR=sel&&sel.value==='range';
    const idEl=document.getElementById('rId');if(idEl&&!idEl.value)idEl.value=`life_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
    const id=idEl?idEl.value:'';
    if(isR)sel.value='time';
    const r=sv.apply(this,arguments);
    if(isR)sel.value='range';
    try{const list=loadLifeRoutines(),i=list.findIndex(x=>x.id===id);if(i>=0){if(isR&&!list[i].range){list[i]={...list[i],range:true,type:'time'};saveLifeRoutines(list);}else if(!isR&&list[i].range){const n={...list[i]};delete n.range;list[i]=n;saveLifeRoutines(list);}}}catch(e){}
    return r;
  };
  /* 시작~끝 루틴: 누르면 시작·끝 시각 입력 */
  const tap=handleRoutineRowTap;handleRoutineRowTap=function(ev,id){
    if(ev&&ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,a'))return tap.apply(this,arguments);
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&r.range){rmRangeOpen(r.name,rtRangeGet(id),v=>rtRangeSave(id,v));return;}
    return tap.apply(this,arguments);
  };
  const tg=toggleLifeRoutine;toggleLifeRoutine=function(id){
    const r=loadLifeRoutines().find(x=>x.id===id);
    if(r&&r.range){rmRangeOpen(r.name,rtRangeGet(id),v=>rtRangeSave(id,v));return;}
    return tg.apply(this,arguments);
  };
})();
function rtRangeGet(id){const k=typeof activeDateKey!=='undefined'?activeDateKey:lifeLogKey();const x=(loadLifeLogs()[k]||[]).find(l=>l&&l.routineId===id);if(!x)return null;const m=/^(\d\d:\d\d)~(\d\d:\d\d)/.exec(x.memo||'');return m?{start:m[1],end:m[2]}:null;}
function rtRangeSave(id,v){
  const k=typeof activeDateKey!=='undefined'?activeDateKey:lifeLogKey(),all=loadLifeLogs(),arr=Array.isArray(all[k])?all[k]:[],i=arr.findIndex(l=>l&&l.routineId===id);
  if(!v){if(i>=0)arr.splice(i,1);}
  else{const row={routineId:id,completed:true,value:null,duration:v.minutes,memo:`${v.start}~${v.end}`,loggedAt:new Date().toISOString()};if(i>=0)arr[i]={...arr[i],...row};else arr.push(row);}
  all[k]=arr;saveLifeLogs(all);try{renderLifeGuide();renderLifeCalendar();}catch(e){}
}
/* 시작~끝 입력창 (공통) */
function rmRangeOpen(title,init,onSave){
  let el=document.getElementById('rmRangeSheet');
  if(!el){el=document.createElement('div');el.id='rmRangeSheet';el.className='routineActionOverlay hide';el.onclick=e=>{if(e.target===el)rmRangeClose();};document.body.appendChild(el);}
  const now=new Date(),hh=n=>String(n).padStart(2,'0');
  const s=init&&init.start||`${hh(Math.max(0,now.getHours()-1))}:00`,e=init&&init.end||`${hh(now.getHours())}:${hh(now.getMinutes())}`;
  el.innerHTML=`<div class="routineInputCard rmRangeCard" role="dialog" aria-modal="true"><div class="routineActionTitle">${escapeLife(title)}</div>
    <div class="rmRangeRow"><label>시작<input type="time" id="rmRS" value="${s}" class="routineInputText"></label><span>~</span><label>끝<input type="time" id="rmRE" value="${e}" class="routineInputText"></label></div>
    <div class="rmRangeSum" id="rmRSum"></div>
    <div class="routineInputActions rmRangeBtns">${init?'<button type="button" class="rmDel" onclick="rmRangeDone(true)">지우기</button>':''}<button type="button" onclick="rmRangeClose()">취소</button><button type="button" class="primary" onclick="rmRangeDone()">저장</button></div></div>`;
  window._rmRangeCb=onSave;
  const upd=()=>{const v=rmRangeVal();document.getElementById('rmRSum').textContent=v?`${Math.floor(v.minutes/60)?Math.floor(v.minutes/60)+'시간 ':''}${v.minutes%60?v.minutes%60+'분':''}`.trim()||'0분':'';};
  el.querySelectorAll('input').forEach(x=>x.addEventListener('input',upd));upd();
  el.classList.remove('hide');
}
function rmRangeVal(){const s=document.getElementById('rmRS')?.value,e=document.getElementById('rmRE')?.value;if(!s||!e)return null;const t=x=>{const[a,b]=x.split(':').map(Number);return a*60+b;};let m=t(e)-t(s);if(m<0)m+=1440;return {start:s,end:e,minutes:m};}
function rmRangeDone(del){const cb=window._rmRangeCb;const v=del?null:rmRangeVal();if(!del&&!v)return;rmRangeClose();if(cb)cb(v);}


/* ---------- 퀵로그 ---------- */
(function(){
  /* 단계 화면 */
  const sr=typeof swRender==='function'?swRender:null;
  if(sr){swRender=function(){
    const r=sr.apply(this,arguments);
    try{
      const list=document.querySelector('.obList');
      if(list&&/swSet\('type'/.test(list.innerHTML)&&sw&&(sw.kind==='ql'||sw.kind==='dc')){
        const cat=sw.kind,box=document.createElement('div');box.id='rmBoxSw';box.className='rmBox';list.replaceWith(box);
        if(!sw.d.type)sw.d.type=cat==='dc'?'cumulative':'numeric';
        rmMount('rmBoxSw',cat,sw.d.type,t=>{sw.d.type=t;},k=>{
          const v=key=>escapeLife(sw.d[key]||'');
          if(k==='num.once'||k==='num.add')return `<div class="rmExtra">단위 <input class="rmUnit" maxlength="6" value="${v('unit')}" placeholder="${k==='num.add'?'회':'kg'}" oninput="sw.d.unit=this.value"></div>`;
          return '';
        });
      }
    }catch(e){}
    return r;
  };}
  /* 편집창 */
  const oe=openOneOffRecordEditor;openOneOffRecordEditor=function(id){
    const r=oe.apply(this,arguments);
    try{const k=id&&qkOf(id);setTimeout(()=>rmSelect('oneOffEditType','ql','rmBoxQl',()=>k||document.getElementById('oneOffEditType').value),0);}catch(e){}
    return r;
  };
  /* 저장: 시작~끝은 '분' 숫자로 저장 + 시각은 따로 */
  const se=saveOneOffRecordEditor;saveOneOffRecordEditor=function(){
    const t=document.getElementById('oneOffEditType'),u=document.getElementById('oneOffEditUnit');
    const kind=t?t.value:'',id=document.getElementById('oneOffEditId')?.value||'',name=(document.getElementById('oneOffEditName')?.value||'').trim();
    if(kind!=='range')return se.apply(this,arguments);
    t.value='numeric';u.value='분';
    const before=new Set(loadOneOffDefinitions().map(d=>d.id));
    const r=se.apply(this,arguments);t.value='range';
    try{let did=id;if(!did){const nd=loadOneOffDefinitions().filter(d=>!before.has(d.id)&&d.name===name);did=nd.length?nd[nd.length-1].id:'';}if(did)qkSet(did,'range');renderOneOffQuick();}catch(e){}
    return r;
  };
  const uf=updateOneOffEditorFields;updateOneOffEditorFields=function(){
    const r=uf.apply(this,arguments);
    try{const t=document.getElementById('oneOffEditType')?.value,unit=document.getElementById('oneOffUnitField'),h=document.getElementById('oneOffTypeHint');
      if(t==='range'){if(unit)unit.hidden=true;if(h)h.textContent='';}
      if(h&&t!=='static')h.textContent='';}catch(e){}
    return r;
  };
  const oq=openOneOffQuick;openOneOffQuick=function(id){
    if(qkOf(id)!=='range')return oq.apply(this,arguments);
    const d=loadOneOffDefinitions().find(x=>x.id===id);if(!d)return;
    try{syncOneOffNumericDefs();}catch(e){}
    const k=lifeLogKey(),map=qrAll(),init=(map[id]||{})[k]||null;
    rmRangeOpen(d.name,init,v=>{
      const m=qrAll();m[id]=m[id]||{};
      if(v){m[id][k]={start:v.start,end:v.end};writeDailyCareMetricValue(k,id,v.minutes);}
      else{delete m[id][k];const all=getDailyCareValues();if(all[k]){delete all[k][id];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}}
      try{localStorage.setItem('qlRange_v1',JSON.stringify(m));}catch(e){}
      try{renderOneOffQuick();renderLifeGuide();}catch(e){}
    });
  };
})();
function qrAll(){try{return JSON.parse(localStorage.getItem('qlRange_v1')||'{}')||{};}catch(e){return {};}}

/* ---------- 데일리케어 ---------- */
const DC_SP={check:1,memo:1};
function dcTypeOf(d){if(!d)return 'cumulative';if(d.special==='check')return 'check';if(d.special==='memo')return 'memo';if(typeof lgIsMood==='function'&&lgIsMood(d))return 'mood';
  if(d.type==='duration'&&d.durationTrackMinutes&&!d.durationTrackStart&&!d.durationTrackEnd)return 'durmin';return d.type||'cumulative';}
const dcMemoDef=id=>'dm_'+id;
(function(){
  const od=openDailyCareItemEditor;openDailyCareItemEditor=function(id){
    const r=od.apply(this,arguments);
    try{const d=id?loadDailyCareDefinitions().find(x=>x.id===id):null;setTimeout(()=>rmSelect('dailyCareEditType','dc','rmBoxDc',()=>d?dcTypeOf(normalizeDailyCareDefinition(d)):document.getElementById('dailyCareEditType').value||'cumulative'),0);}catch(e){}
    return r;
  };
  const uf=updateDailyCareEditorFields;updateDailyCareEditorFields=function(){
    const sel=document.getElementById('dailyCareEditType');const v=sel?.value;let back=null;
    if(v==='check'||v==='memo'||v==='mood'){back=v;sel.value=v==='mood'?'numeric':'cumulative';}
    if(v==='durmin'){back=v;sel.value='duration';}
    const r=uf.apply(this,arguments);
    if(back){sel.value=back;
      const wrap=document.getElementById('dailyCareItemModal');
      if(wrap){wrap.classList.toggle('dcSpCheck',back==='check');wrap.classList.toggle('dcSpMemo',back==='memo');wrap.classList.toggle('dcSpMood',back==='mood');wrap.classList.toggle('dcSpDurmin',back==='durmin');}
    }else{const wrap=document.getElementById('dailyCareItemModal');wrap&&wrap.classList.remove('dcSpCheck','dcSpMemo','dcSpMood','dcSpDurmin');}
    return r;
  };
  const sv=saveDailyCareItemEditor;saveDailyCareItemEditor=function(){
    const sel=document.getElementById('dailyCareEditType'),v=sel?.value;
    const oldId=document.getElementById('dailyCareEditId')?.value||'',name=(document.getElementById('dailyCareEditName')?.value||'').trim();
    const before=new Set(loadDailyCareDefinitions().map(d=>d.id));
    const set=(id,x)=>{const el=document.getElementById(id);if(el){if(el.type==='checkbox')el.checked=x;else el.value=x;}};
    if(v==='check'||v==='memo'){sel.value='cumulative';set('dailyCareEditUnit',v==='check'?'회':'개');set('dailyCareEditTarget',v==='check'?'1':'');set('dailyCareQuickValues','');}
    if(v==='mood'){sel.value='numeric';set('dailyCareEditUnit','');set('dailyCareEditTarget','');}
    if(v==='durmin'){sel.value='duration';set('dailyCareDurationTrackStart',false);set('dailyCareDurationTrackEnd',false);set('dailyCareDurationTrackMinutes',true);}
    if(v==='duration'){set('dailyCareDurationTrackStart',true);set('dailyCareDurationTrackEnd',true);}
    const r=sv.apply(this,arguments);
    if(sel)sel.value=v;
    try{
      const defs=loadDailyCareDefinitions();
      let d=oldId?defs.find(x=>x.id===oldId):[...defs].reverse().find(x=>!before.has(x.id)&&x.name===name);
      if(d){
        const was=d.special;
        if(v==='check'||v==='memo')d.special=v;else if(v==='mood')d.special='mood';else if(d.special==='check'||d.special==='memo'||(d.special==='mood'&&v!=='mood'))delete d.special;
        saveDailyCareDefinitions(defs);
        if(v==='memo'){const qd=loadOneOffDefinitions(),i=qd.findIndex(x=>x.id===dcMemoDef(d.id)),nd={...(i>=0?qd[i]:{}),id:dcMemoDef(d.id),icon:d.icon||'',name:d.name,type:'meal',unit:'',hidden:true};if(i>=0)qd[i]=nd;else qd.push(nd);saveOneOffDefinitions(qd);}
        renderCustomDailyCare();
      }
    }catch(e){}
    return r;
  };
  /* 카드: 체크 · 메모 */
  const rc=renderCustomDailyCare;renderCustomDailyCare=function(){
    const r=rc.apply(this,arguments);
    try{
      loadDailyCareDefinitions().filter(d=>d.special==='check'||d.special==='memo').forEach(d=>{
        const card=document.querySelector(`.dailyCareItemCard[data-daily-care-id="${d.id}"]`);if(!card)return;
        const meta=card.querySelector('.dailyCareMeta'),acts=card.querySelector('.dailyCareActions');
        card.classList.add('dcSp');
        if(d.special==='check'){
          const on=(Number(dailyCareNumericValue(activeDateKey,d.id))||0)>0;
          if(meta)meta.innerHTML=on?'<span class="dcOn">했어요 ✓</span>':'아직';
          if(acts)acts.innerHTML=`<button type="button" onclick="event.stopPropagation();dcCheckToggle('${d.id}')">${on?'취소':'했어요'}</button>`;
          card.classList.toggle('dcDone',on);
        }else{
          const a=oneOffLogsOn(activeDateKey,dcMemoDef(d.id));
          const last=a.length?a[a.length-1].x:null;
          const txt=last?String(last.memo||last.text||last.value||'').replace(/\s+/g,' ').trim():'';
          if(meta)meta.innerHTML=a.length?`<span class="dcOn dcLine">${escapeLife(txt||'기록함')}</span>`:'기록 없음';
          if(acts)acts.innerHTML=`<button type="button" onclick="event.stopPropagation();openOneOffQuick('${dcMemoDef(d.id)}')">적기</button>`;
          card.classList.toggle('dcDone',a.length>0);
        }
        card.onclick=e=>{if(e.target.closest('button'))return;d.special==='check'?dcCheckToggle(d.id):openOneOffQuick(dcMemoDef(d.id));};
      });
    }catch(e){}
    return r;
  };
  try{renderCustomDailyCare();}catch(e){}
})();
function dcCheckToggle(id){
  const on=(Number(dailyCareNumericValue(activeDateKey,id))||0)>0;
  if(on){const all=getDailyCareValues();if(all[activeDateKey]){delete all[activeDateKey][id];localStorage.setItem(DAILY_CARE_VALUES_KEY,JSON.stringify(all));}}
  else writeDailyCareMetricValue(activeDateKey,id,1);
  renderCustomDailyCare();try{renderDailyCareDashboard();}catch(e){}
}
/* 메모 카드 기록 뒤 카드 다시 그리기 */
(function(){const so=saveOneOffLogs;saveOneOffLogs=function(){const r=so.apply(this,arguments);setTimeout(()=>{try{renderCustomDailyCare();}catch(e){}},0);return r;};})();

/* 새 방식에 필요한 선택지를 미리 넣어 둠 (단계 화면에서 바로 저장할 때도 값이 맞게) */
(function(){
  const add=(id,vals)=>{const s=document.getElementById(id);if(!s)return;vals.forEach(v=>{if(!s.querySelector(`option[value="${v}"]`)){const o=document.createElement('option');o.value=v;o.textContent=v;s.appendChild(o);}});};
  add('rType',['range']);add('oneOffEditType',['range','count','time']);add('dailyCareEditType',['check','memo','mood','durmin']);
  /* 데일리케어 단계 화면: 체크·메모·단계·얼마나는 단위를 묻지 않고 바로 추가 */
  const nx=swNext;swNext=function(){
    if(sw&&sw.kind==='dc'&&sw.step===1&&['check','memo','mood','durmin'].includes(sw.d.type)){
      const d={...sw.d};swClose();Promise.resolve(SW_DEFS.dc.save(d)).catch(e=>console.warn(e));return;
    }
    return nx.apply(this,arguments);
  };
})();

/* ===== 자세히 쓰기: 체크·숫자·시간 루틴도 기록한 뒤 기록 틀(메모)을 이어서 적기 (2026-11-30) ===== */
function rtTplOpen(id){
  const r=loadLifeRoutines().find(x=>x.id===id);if(!r||!r.tpl)return;
  setTimeout(()=>{try{openRoutineInputSheet({mode:'free',id,title:r.name,hint:'',value:((loadLifeLogs()[lifeLogKey()]||[]).find(l=>l&&l.routineId===id)||{}).memo||''});}catch(e){}},250);
}
(function(){
  /* 고르기 화면에 '자세히 쓰기' 스위치 (루틴 · 프리타임, 메모가 아닐 때) */
  const html=rmHtml;rmHtml=function(){
    let h=html.apply(this,arguments);
    if(RMS&&RMS.cat==='rt'&&RMS.m!=='memo'&&RMS.tplGet)h+=`<button type="button" class="rmTpl${RMS.tplGet()?' on':''}" onclick="rmTplToggle()"><span><b>자세히 쓰기</b><small>기록 틀로 내용도 함께</small></span><i class="rmSw"></i></button>`;
    return h;
  };
  window.rmTplToggle=function(){if(!RMS||!RMS.tplSet)return;RMS.tplSet(!RMS.tplGet());rmRender();};
  /* 단계 화면 */
  const rr=rwRender;rwRender=function(){
    const r=rr.apply(this,arguments);
    try{if(RMS&&RMS.box==='rmBoxRw'&&document.getElementById('rmBoxRw')){RMS.tplGet=()=>!!rw.tpl;RMS.tplSet=v=>{rw.tpl=v;};rmRender();}}catch(e){}
    return r;
  };
  const rs=rwSave;rwSave=function(){
    const tpl=!!(rw&&rw.tpl),nm=String(rw&&rw.name||'').trim();
    const r=rs.apply(this,arguments);
    if(tpl)try{const list=loadLifeRoutines(),it=[...list].reverse().find(x=>x.name===nm);if(it&&it.type!=='free'){it.tpl=true;saveLifeRoutines(list);}}catch(e){}
    return r;
  };
  /* 편집창 */
  let edTpl=false,edId='';
  const om=openRoutineModal;openRoutineModal=function(id){
    const r=om.apply(this,arguments);
    edId=id||'';edTpl=!!(id&&(loadLifeRoutines().find(x=>x.id===id)||{}).tpl);
    setTimeout(()=>{try{if(RMS&&RMS.box==='rmBoxRt'){RMS.tplGet=()=>edTpl;RMS.tplSet=v=>{edTpl=v;};rmRender();}}catch(e){}},30);
    return r;
  };
  const sv=saveRoutineFromModal;saveRoutineFromModal=function(){
    const id=document.getElementById('rId')?.value||edId,tpl=edTpl;
    const r=sv.apply(this,arguments);
    try{const id2=id||document.getElementById('rId')?.value;const list=loadLifeRoutines(),i=list.findIndex(x=>x.id===id2);
      if(i>=0){const t=tpl&&list[i].type!=='free';if(!!list[i].tpl!==t){if(t)list[i].tpl=true;else delete list[i].tpl;saveLifeRoutines(list);}}}catch(e){}
    return r;
  };
  /* 기록한 뒤 이어서 */
  const si=saveRoutineInputSheet;saveRoutineInputSheet=function(){
    const c=routineInputContext;const r=si.apply(this,arguments);
    try{if(c&&c.id&&c.mode!=='free'&&c.mode!=='snack'){const l=(loadLifeLogs()[lifeLogKey()]||[]).find(x=>x&&x.routineId===c.id);if(l&&l.completed)rtTplOpen(c.id);}}catch(e){}
    return r;
  };
  const tg=toggleLifeRoutine;toggleLifeRoutine=function(id){
    const was=!!((loadLifeLogs()[lifeLogKey()]||[]).find(x=>x&&x.routineId===id&&x.completed));
    const r=tg.apply(this,arguments);
    try{const now=!!((loadLifeLogs()[lifeLogKey()]||[]).find(x=>x&&x.routineId===id&&x.completed));if(!was&&now)rtTplOpen(id);}catch(e){}
    return r;
  };
  const rgs=rtRangeSave;rtRangeSave=function(id,v){const r=rgs.apply(this,arguments);if(v)rtTplOpen(id);return r;};
})();

/* ===== 프로젝트 할 일: 누르면 그 할 일만 고치기 ===== */
function pjvTaskEdit(tid){
  const p=pjLoad().find(x=>x.id===pjvId);if(!p)return;const t=(p.tasks||[]).find(x=>x.id===tid);if(!t)return;
  let el=document.getElementById('pjTaskSheet');
  if(!el){el=document.createElement('div');el.id='pjTaskSheet';el.className='routineActionOverlay hide';el.onclick=e=>{if(e.target===el)pjvTaskClose();};document.body.appendChild(el);}
  el.innerHTML=`<div class="routineInputCard pjTaskCard" role="dialog" aria-modal="true"><div class="routineActionTitle">할 일</div>
    <input id="pjtText" class="routineInputText" maxlength="80" value="${escapeLife(t.text||'')}">
    <label class="pjtDue">날짜<input type="date" id="pjtDue" class="routineInputText" value="${escapeLife(t.due||'')}"></label>
    <div class="routineInputActions pjtBtns"><button type="button" class="pjtDel" onclick="pjvTaskDel('${tid}')">삭제</button><button type="button" onclick="pjvTaskClose()">취소</button><button type="button" class="primary" onclick="pjvTaskSave('${tid}')">저장</button></div></div>`;
  el.classList.remove('hide');
}
function pjvTaskClose(){document.getElementById('pjTaskSheet')?.classList.add('hide');}
function pjvTaskSave(tid){
  const v=String(document.getElementById('pjtText')?.value||'').trim();if(!v){document.getElementById('pjtText')?.focus();return;}
  const due=document.getElementById('pjtDue')?.value||'';
  const list=pjLoad(),p=list.find(x=>x.id===pjvId);if(!p)return;const t=(p.tasks||[]).find(x=>x.id===tid);if(!t)return;
  t.text=v;if(due)t.due=due;else delete t.due;
  if(!pjStore(list))return;pjvTaskClose();renderProjects();pjvRender();
}
async function pjvTaskDel(tid){
  if(!await appConfirm('이 할 일을 지울까요?'))return;
  const list=pjLoad(),p=list.find(x=>x.id===pjvId);if(!p)return;p.tasks=(p.tasks||[]).filter(x=>x.id!==tid);
  if(!pjStore(list))return;pjvTaskClose();renderProjects();pjvRender();
}
document.addEventListener('click',e=>{
  const row=e.target.closest&&e.target.closest('#pjvBody .pjvRow');if(!row||e.target.closest('.pjvChk'))return;
  const m=/pjvToggle\('([^']+)'\)/.exec(row.querySelector('.pjvChk')?.getAttribute('onclick')||'');if(m)pjvTaskEdit(m[1]);
});

/* ===== RECORD 그래프 정리 (2026-11-30): 기록 방식이 같으면 어느 구분이든 같은 그래프로
   - 숫자·더해 가기 / 시간 → 막대 그래프 (데일리케어 + 루틴 + 프리타임 + 퀵로그)
   - 숫자·한 번 재기 → BODY 선 그래프
   저장은 그대로 두고, 그래프가 여러 저장소에서 같은 모양으로 읽어 옴 ===== */
(function(){
  let lc=null,lcAt=0;
  const logs=()=>{const n=Date.now();if(!lc||n-lcAt>800){lc=loadLifeLogs();lcAt=n;}return lc;};
  const qkMap=()=>{try{return typeof qkAll==='function'?qkAll():{};}catch(e){return {};}};
  function virtualDefs(){
    const out=[];
    try{
      const rs=loadLifeRoutines().filter(r=>r.enabled!==false&&!r.lt);
      const day=rs.filter(r=>r.block!=='free'),free=rs.filter(r=>r.block==='free');
      [...day,...free].forEach(r=>{
        if(r.type==='time')out.push(normalizeDailyCareDefinition({id:'v:rt:'+r.id,name:r.name,icon:r.icon||'',type:'duration',durationGoalMinutes:Number(r.target)||0,target:0,_rt:r.id,_k:'dur',enabled:true}));
        else if(r.type==='count')out.push(normalizeDailyCareDefinition({id:'v:rt:'+r.id,name:r.name,icon:r.icon||'',type:'cumulative',unit:r.unit||'회',target:Number(r.target)||0,_rt:r.id,_k:'val',enabled:true}));
      });
      const km=qkMap();
      loadOneOffDefinitions().filter(d=>km[d.id]&&d.hidden!==true).forEach(d=>{
        const k=km[d.id];
        out.push(normalizeDailyCareDefinition(k==='count'
          ?{id:'v:ql:'+d.id,name:d.name,icon:d.icon||'',type:'cumulative',unit:d.unit||'회',target:0,_dc:d.id,enabled:true}
          :{id:'v:ql:'+d.id,name:d.name,icon:d.icon||'',type:'duration',durationGoalMinutes:0,target:0,_dc:d.id,enabled:true}));
      });
    }catch(e){}
    return out;
  }
  const bt=rrTrackableMetricDefs;
  rrTrackableMetricDefs=function(){
    const base=bt.apply(this,arguments).filter(d=>d.special!=='check'&&d.special!=='memo');
    return [...base,...virtualDefs()];
  };
  const bn=rrNumericDefs;
  rrNumericDefs=function(){
    const km=qkMap();
    return bn.apply(this,arguments).filter(d=>!km[d.id]&&!(Array.isArray(d._group)&&d._group.some(id=>km[id]))&&d.special!=='check'&&d.special!=='memo');
  };
  const bv=rrMetricValueForDate;
  rrMetricValueForDate=function(def,dateKey){
    if(def&&def._rt){
      const x=(logs()[dateKey]||[]).find(l=>l&&l.routineId===def._rt);if(!x)return null;
      const n=Number(def._k==='dur'?x.duration:x.value);return Number.isFinite(n)&&n>0?n:null;
    }
    if(def&&def._dc){const v=dailyCareNumericValue(dateKey,def._dc);const n=Number(v);return v!==null&&v!==undefined&&Number.isFinite(n)&&n>0?n:null;}
    return bv.apply(this,arguments);
  };
  /* 칩이 많아지면 한 줄로 밀어서 보기 */
})();

/* 고른 그래프 칩이 보이게 가로 위치 맞추기 */
(function(){const rd=renderRecordDashboard;renderRecordDashboard=function(){const r=rd.apply(this,arguments);try{document.querySelectorAll('.rr-metric-chips').forEach(w=>{const on=w.querySelector('.on');if(on)w.scrollLeft=Math.max(0,on.offsetLeft-w.clientWidth/2+on.offsetWidth/2);});}catch(e){}return r;};})();

/* ===== HOBBY (2026-11-30, 12-01 감상·활동): 취미별로 모아보기 — BOOKS 자리
   취미 = FREE TIME 활동 · QUICK LOG 항목 · 책 목록을 묶는 이름 (기록 저장은 그대로, 읽기만 함)
   기록은 TODAY와 같은 기록창으로만 ===== */
(function(){
  if(typeof LG_WQ!=='undefined'&&LG_WQ)return;
  const HK='hobbies_v1';
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const WD=['일','월','화','수','목','금','토'];
  const fts=()=>loadLifeRoutines().filter(r=>r.block==='free'&&!r.lt);
  const qls=()=>loadOneOffDefinitions().filter(x=>!String(x.id).startsWith('rl_')&&!String(x.id).startsWith('dm_'));
  const isRead=r=>r.id==='free_read'||String(r.name||'').trim()==='독서';
  const hasBooks=()=>{try{return loadBooks().length>0;}catch(e){return false;}};
  /* 감상(작품) · 활동(장소·기록) */
  const WK_KEY='hobbyWorks_v1',WATCH_RE=/독서|책|웹툰|영화|시리즈|드라마|애니|만화|웹소설/;
  const ST=['보고 싶어','보는 중','다 봄','쉬는 중'];
  const BK_ST={'읽고싶어':'보고 싶어','읽고있어':'보는 중','완독':'다 봄'};
  const groupOf=h=>h.group||(h.books||WATCH_RE.test(h.name||'')?'watch':'act');
  const SHOW_DEF={where:true,by:true,star:true,status:true,memo:false};
  const showOf=h=>Object.assign({},SHOW_DEF,h.show||{});
  function wkAll(){try{return JSON.parse(localStorage.getItem(WK_KEY)||'{}')||{};}catch(e){return {};}}
  function wkSave(v){try{localStorage.setItem(WK_KEY,JSON.stringify(v));}catch(e){}}
  const norm=t=>String(t||'').replace(/\s+/g,' ').trim().toLowerCase();
  const starN=r=>{const m=String(r||'').match(/★/g);return m?m.length:(Number(r)||0);};
  const lab=f=>String(f&&f.label||'').trim();
  const TPL_STD={
    watch:{fields:[{type:'pick',label:'어디서'},{type:'bar'},{type:'text',label:'제목'},{type:'bar'},{type:'text',label:'작가·감독'},{type:'bar'},{type:'text',label:'메모'}]},
    act:{fields:[{type:'text',label:'활동 이름'},{type:'bar'},{type:'pick',label:'장소'},{type:'time',label:'시간'},{type:'bar'},{type:'text',label:'메모'}]}
  };
  function raw(){try{const v=JSON.parse(localStorage.getItem(HK)||'null');return v&&Array.isArray(v.list)?v:null;}catch(e){return null;}}
  function save(v){try{localStorage.setItem(HK,JSON.stringify(v));}catch(e){}}
  /* 새로 생긴 FREE TIME 활동은 취미로 자동 추가 (한 번 본 활동은 다시 넣지 않음) */
  function load(){
    let v=raw(),ch=false;
    if(!v){v={list:[],seen:[]};ch=true;}
    v.seen=v.seen||[];
    fts().filter(r=>r.enabled!==false&&!v.seen.includes(r.id)).forEach(r=>{
      v.seen.push(r.id);ch=true;
      if(v.list.some(h=>(h.ft||[]).includes(r.id)))return;
      v.list.push({id:'hb_'+r.id,name:r.name,ft:[r.id],ql:[],books:isRead(r),pin:false,col:null,best:true});
    });
    if(!v.seen.includes('__books')&&hasBooks()){
      v.seen.push('__books');ch=true;
      if(!v.list.some(h=>h.books))v.list.push({id:'hb_books',name:'독서',ft:[],ql:[],books:true,pin:false,col:null,best:true});
    }
    if(ch)save(v);
    return v;
  }
  const getH=id=>load().list.find(h=>h.id===id);
  function putH(h){const v=load(),i=v.list.findIndex(x=>x.id===h.id);if(i>=0)v.list[i]=h;else v.list.push(h);save(v);}

  /* ---------- 기록 모으기 (최신 순) ---------- */
  function entries(h){
    const out=[],R=loadLifeRoutines(),L=loadLifeLogs(),ft=new Set(h.ft||[]);
    let RL={},B=[];
    if(h.books){try{RL=loadReadingLogs();B=loadBooks();}catch(e){}}
    Object.keys(L).forEach(k=>{(Array.isArray(L[k])?L[k]:[]).forEach(log=>{
      if(!log||!ft.has(log.routineId))return;
      try{if(!calendarRoutineLogIsRecorded(log))return;}catch(e){}
      const r=R.find(x=>x.id===log.routineId);
      if(h.books&&r&&isRead(r)&&Array.isArray(RL[k])&&RL[k].length)return; /* 책 기록과 겹치는 날은 책 기록으로 */
      const ents=freeLogEntries(log),dur=Number(log.duration)||0;
      if(ents.length)ents.forEach((t,i)=>out.push({k,rid:log.routineId,src:r?r.name:'',text:t,dur:i?0:dur}));
      else out.push({k,rid:log.routineId,src:r?r.name:'',text:dur?formatDurationMin(dur):'했어요',dur});
    });});
    const ql=new Set(h.ql||[]);
    if(ql.size){
      const D=qls(),O=loadOneOffLogs();
      Object.keys(O).forEach(k=>(Array.isArray(O[k])?O[k]:[]).forEach(x=>{
        if(!x||!ql.has(x.defId))return;const d=D.find(z=>z.id===x.defId);
        out.push({k,q:x.defId,src:d?d.name:'',text:oneOffLogText(x,d)||'기록함',dur:0});
      }));
      if(D.some(d=>ql.has(d.id)&&d.type==='static')){
        let S={};try{S=JSON.parse(localStorage.getItem(ST_LOG_KEY)||'{}')||{};}catch(e){}
        const sd=D.find(d=>ql.has(d.id)&&d.type==='static');
        Object.keys(S).forEach(k=>(Array.isArray(S[k])?S[k]:[]).forEach(s=>{let t='';try{t=stSessionLine(s);}catch(e){}if(t)out.push({k,q:sd.id,src:sd.name,text:t,st:s,dur:0});}));
      }
    }
    if(h.books){
      Object.keys(RL).forEach(k=>(Array.isArray(RL[k])?RL[k]:[]).forEach(x=>{
        const b=B.find(z=>z.id===x.bookId),m=Number(x.minutes)||0;
        out.push({k,src:'독서',book:x.bookId,text:(b?b.title:'독서')+(m?' · '+formatDurationMin(m):''),dur:m});
      }));
    }
    return out.sort((a,b)=>a.k<b.k?1:a.k>b.k?-1:0);
  }
  const dayDiff=k=>Math.round((parseDateKeyLocal(getLocalDateKey(new Date()))-parseDateKeyLocal(k))/864e5);
  /* 최근 2주에 기록한 날이 많은 순 · 고정은 맨 앞 */
  function ordered(){
    const v=load();
    const sc=v.list.map((h,i)=>{const e=entries(h);const recent=new Set(e.filter(x=>dayDiff(x.k)<14).map(x=>x.k)).size;return {h,i,recent,last:e[0]?e[0].k:''};});
    return sc.sort((a,b)=>(!!b.h.pin-!!a.h.pin)||(b.recent-a.recent)||(a.last<b.last?1:a.last>b.last?-1:0)||(a.i-b.i)).map(x=>x.h);
  }

  /* ---------- 모아볼 기준: 기록 틀의 칸 ---------- */
  function colOptions(h){
    const opts=[];
    (h.ft||[]).forEach(rid=>{const t=tplGet(rid);if(!t)return;t.fields.forEach(f=>{if(f.type==='bar'||f.type==='time')return;const l=String(f.label||'').trim();if(l&&!opts.includes(l))opts.push(l);});});
    return opts;
  }
  function colKey(h){
    if(h.col===''||h.col==='__none')return '';
    if(h.col)return h.col;
    const o=colOptions(h);
    return o.includes('제목')?'제목':'';
  }
  function collect(h,key){
    const map=new Map();
    entries(h).forEach(e=>{
      let vals=[];
      if(key==='__text'){vals=[e.text];}
      else{
        if(!e.rid)return;const t=tplGet(e.rid);if(!t)return;
        const idx=t.fields.findIndex(f=>String(f.label||'').trim()===key);if(idx<0)return;
        let v;try{v=tplParse(t,e.text)[idx];}catch(x){v='';}
        vals=Array.isArray(v)?v:[v];
      }
      vals.map(x=>String(x||'').trim()).filter(Boolean).forEach(x=>{
        let g=map.get(x);if(!g){g={v:x,days:new Set(),first:e.k,last:e.k,rows:[]};map.set(x,g);}
        g.days.add(e.k);if(e.k<g.first)g.first=e.k;if(e.k>g.last)g.last=e.k;g.rows.push(e);
      });
    });
    return [...map.values()].sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:b.days.size-a.days.size);
  }

  /* ---------- 감상: 작품 모으기 ---------- */
  function titleKey(h,t){
    const ls=t.fields.map(lab);
    if(h.col&&!h.col.startsWith('__')&&ls.includes(h.col))return h.col;
    for(const n of ['제목','작품','세부 내용'])if(ls.includes(n))return n;
    const f=t.fields.find(f=>f.type==='text');return f?lab(f):'';
  }
  function works(h){
    const W=wkAll()[h.id]||{},out=new Map(),byBook=new Map();
    const get=title=>{const k=norm(title);let w=out.get(k);if(!w){const s=W[k]||{};w={k,title:s.title||String(title).trim(),by:s.by||'',where:s.where||'',status:s.status||'',star:s.star||0,memo:s.memo||'',rows:[],days:new Set(),last:'',auto:false};out.set(k,w);}return w;};
    const es=entries(h);
    es.forEach(e=>{
      if(!e.rid)return;const t=tplGet(e.rid);if(!t)return;
      let v={};try{v=tplParse(t,e.text);}catch(x){}
      const tk=titleKey(h,t),ti=t.fields.findIndex(f=>lab(f)===tk);if(ti<0)return;
      const val=names=>{const i=t.fields.findIndex(f=>names.includes(lab(f)));if(i<0)return '';const x=v[i];return Array.isArray(x)?x.join(' · '):String(x||'').trim();};
      const wh=val(['어디서','보는 곳','플랫폼']),by=val(['작가·감독','작가','감독','작가/감독']);
      (Array.isArray(v[ti])?v[ti]:[v[ti]]).map(x=>String(x||'').trim()).filter(Boolean).forEach(x=>{
        const w=get(x);w.rows.push(e);w.days.add(e.k);if(e.k>w.last)w.last=e.k;if(!w.where&&wh)w.where=wh;if(!w.by&&by)w.by=by;
      });
    });
    if(h.books){try{loadBooks().forEach(b=>{if(!b||!b.title)return;const w=get(b.title),s=W[w.k]||{};w.book=b.id;byBook.set(b.id,w);
      if(!s.by&&!w.by)w.by=b.author||'';if(!s.where&&!w.where)w.where=b.source||b.format||'';if(!s.status)w.status=BK_ST[b.status]||w.status;if(!s.star&&!w.star)w.star=starN(b.rating);
      if(b.finishDate&&b.finishDate>w.last)w.last=b.finishDate;});}catch(e){}
      es.forEach(e=>{if(!e.book)return;const w=byBook.get(e.book);if(!w)return;w.rows.push(e);w.days.add(e.k);if(e.k>w.last)w.last=e.k;});
    }
    Object.keys(W).forEach(k=>{if(!out.has(k)&&W[k]&&W[k].title)get(W[k].title);});
    out.forEach(w=>{if(!w.status&&w.last&&dayDiff(w.last)<14){w.status='보는 중';w.auto=true;}});
    const ord={'보는 중':0,'':1,'다 봄':2,'쉬는 중':3,'보고 싶어':4};
    return [...out.values()].sort((a,b)=>(ord[a.status]-ord[b.status])||(a.last<b.last?1:a.last>b.last?-1:0)||a.title.localeCompare(b.title));
  }
  const stars=n=>n?'★'.repeat(n)+'<i>'+'★'.repeat(5-n)+'</i>':'';

  /* ---------- 최고 기록 ---------- */
  function best(h,es){
    const out=[];
    const D=qls();
    if(D.some(d=>(h.ql||[]).includes(d.id)&&d.type==='static')){
      try{const b=JSON.parse(localStorage.getItem(ST_BEST_KEY)||'null');if(b&&b.sec>0)out.push(`스태틱 ${Math.floor(b.sec/60)}:${String(b.sec%60).padStart(2,'0')}`);}catch(e){}
      try{const t=stDiveText(es.filter(x=>x.st).map(x=>x.st));if(t)out.push(t);}catch(e){}
    }
    const mx=es.filter(x=>x.rid&&x.dur>0).reduce((m,x)=>Math.max(m,x.dur),0);
    if(mx>0)out.push('가장 길게 '+formatDurationMin(mx));
    return out;
  }
  function graphDef(h){
    try{const ids=new Set(rrTrackableMetricDefs().map(d=>d.id));
      for(const rid of (h.ft||[]))if(ids.has('v:rt:'+rid))return 'v:rt:'+rid;
      for(const q of (h.ql||[]))if(ids.has('v:ql:'+q))return 'v:ql:'+q;
    }catch(e){}
    return '';
  }

  /* ---------- 화면 ---------- */
  const S={sel:null,tab:'log',more:false,n:40,open:null};
  function view(){
    let v=document.getElementById('viewHobby');
    if(!v){const b=document.getElementById('viewBooks');if(!b)return null;v=document.createElement('div');v.id='viewHobby';v.className='hide section hbView';b.parentNode.insertBefore(v,b.nextSibling);}
    return v;
  }
  function parkBooks(){
    const b=document.getElementById('viewBooks'),v=document.getElementById('viewHobby');if(!b||!v)return;
    if(b.parentNode!==v.parentNode){v.parentNode.insertBefore(b,v);}
    b.classList.remove('hbEmbed');b.classList.add('hide');b.style.display='';
  }
  function md(k){const d=parseDateKeyLocal(k);return `${d.getMonth()+1}/${d.getDate()} (${WD[d.getDay()]})`;}
  function md2(k){const d=parseDateKeyLocal(k);return `${d.getMonth()+1}/${d.getDate()}`;}
  window.hbRender=function(){
    const v=view();if(!v)return;
    parkBooks(); /* 책 목록을 먼저 밖으로 (다시 그릴 때 지워지지 않게) */
    const list=ordered();
    if(!list.length){parkBooks();
      v.innerHTML=`<div class="booksHead"><div><div class="booksTitle">HOBBY</div><div class="booksSub">취미별로 모아보기</div></div></div><div class="hbEmpty">FREE TIME에 활동을 추가하면 여기에 취미로 모여요.<button type="button" onclick="hbAdd()">+ 취미 추가</button></div>`;return;}
    if(!S.sel||!list.some(h=>h.id===S.sel))S.sel=list[0].id;
    const h=list.find(x=>x.id===S.sel);
    let shown=S.more?list:list.slice(0,6);if(!shown.includes(h))shown=shown.slice(0,5).concat([h]);
    const chips=shown.map(x=>`<button type="button" class="hbChip${x.id===h.id?' on':''}${x.pin?' pin':''}" onclick="hbPick('${x.id}')">${esc(x.name)}</button>`).join('')
      +(list.length>6?`<button type="button" class="hbChip ghost" onclick="hbMore()">${S.more?'접기':'더보기'}</button>`:'')
      +`<button type="button" class="hbChip ghost" onclick="hbAdd()">+ 추가</button>`;
    const es=entries(h),now=new Date(),ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const mon=es.filter(e=>e.k.startsWith(ym)),days=new Set(mon.map(e=>e.k)).size,mins=mon.reduce((s,e)=>s+(e.dur||0),0);
    const bs=h.best!==false?best(h,es):[],gd=graphDef(h);
    const sum=`<div class="hbSum"><div class="hbSumHd"><b>이번 달</b><button type="button" class="hbDots" onclick="hbEdit('${h.id}')" aria-label="취미 설정">⋯</button></div>
      <div class="hbRow"><span>기록한 날</span><b class="big">${days}일</b></div>
      ${mins>0?`<div class="hbRow"><span>쓴 시간</span><b>${formatDurationMin(mins)}</b></div>`:''}
      ${bs.map((t,i)=>`<div class="hbRow"><span>${i?'':'최고 기록'}</span><b>${esc(t)}</b></div>`).join('')}
      ${gd?`<button type="button" class="hbLink" onclick="hbGraph('${gd}')">그래프 보기 ›</button>`:''}</div>`;
    const tabs=`<div class="hbTabs"><button type="button" class="${S.tab==='log'?'on':''}" onclick="hbTab('log')">기록</button><button type="button" class="${S.tab==='col'?'on':''}" onclick="hbTab('col')">모아보기</button><button type="button" class="hbAddRec" onclick="hbRecord('${h.id}')">+ 기록</button></div>`;
    let body='';
    if(S.tab==='log'){
      const multi=new Set(es.map(e=>e.src)).size>1;
      body=es.length?`<div class="hbTl">${es.slice(0,S.n).map(e=>`<button type="button" class="hbTlRow" onclick="hbDay('${e.k}')"><span class="d">${md(e.k)}</span><span class="t">${multi&&e.src?`<em>${esc(e.src)}</em>`:''}${esc(e.text)}</span></button>`).join('')}</div>${es.length>S.n?`<button type="button" class="hbMoreBtn" onclick="hbMoreRows()">더 보기</button>`:''}`
        :`<div class="hbNone">아직 기록이 없어요.</div>`;
    }
    v.innerHTML=`<div class="booksHead"><div><div class="booksTitle">HOBBY</div><div class="booksSub">취미별로 모아보기</div></div></div><div class="hbChips">${chips}</div>${sum}${tabs}<div class="hbBody">${body}</div>`;
    if(S.tab==='col'){
      const box=v.querySelector('.hbBody');
      parkBooks();
      if(groupOf(h)==='watch'){renderWorks(box,h);return;}
      const key=colKey(h);
      if(!key){box.innerHTML=`<div class="hbNone">무엇을 모아볼지 고르면 여기에 모여요.<button type="button" onclick="hbEdit('${h.id}')">모아볼 기준 고르기</button></div>`;return;}
      const g=collect(h,key);
      box.innerHTML=g.length?`<div class="hbColHd">${esc(key==='__text'?'기록 내용':key)} · ${g.length}개</div><div class="hbCol">${g.map((x,i)=>{
        const span=x.first===x.last?md2(x.last):`${md2(x.first)}~${md2(x.last)}`,now14=dayDiff(x.last)<14,op=S.open===x.v;
        return `<div class="hbColItem${op?' open':''}"><button type="button" class="hbColRow" data-i="${i}" onclick="hbOpen(this)"><span class="n">${esc(x.v)}</span><span class="m">${x.days.size}일 · ${span}</span>${now14?'<span class="s">요즘</span>':''}</button>${op?`<div class="hbColSub">${x.rows.map(e=>`<button type="button" onclick="hbDay('${e.k}')"><span>${md(e.k)}</span>${esc(e.text)}</button>`).join('')}</div>`:''}</div>`;}).join('')}</div>`
        :`<div class="hbNone">'${esc(key)}' 칸에 적은 기록이 아직 없어요.</div>`;
      box._groups=g;
    }else parkBooks();
  };
  function renderWorks(box,h){
    const all=works(h),sh=showOf(h),f=S.wf||'';
    const cnt=st=>all.filter(w=>w.status===st).length;
    const list=f?all.filter(w=>w.status===f):all;
    const chips=`<div class="hbWf"><button type="button" class="${f?'':'on'}" onclick="hbWf('')">전체 ${all.length}</button>${ST.map(st=>`<button type="button" class="${f===st?'on':''}" onclick="hbWf('${st}')">${st} ${cnt(st)}</button>`).join('')}</div>`;
    const rows=list.map((w,i)=>{
      const sub=[sh.by&&w.by,sh.where&&w.where].filter(Boolean).map(esc).join(' · ');
      const meta=w.days.size?`${w.days.size}일 · ${md2(w.last)}`:'';
      return `<button type="button" class="hbWk" data-i="${i}" onclick="hbWork(this)"><span class="a"><b>${esc(w.title)}</b>${sub?`<small>${sub}</small>`:''}${sh.memo&&w.memo?`<small class="mm">${esc(w.memo)}</small>`:''}</span><span class="z">${sh.status&&w.status?`<em class="st${w.auto?' auto':''}">${w.status}</em>`:''}${sh.star&&w.star?`<span class="stars">${stars(w.star)}</span>`:''}${meta?`<small>${meta}</small>`:''}</span></button>`;
    }).join('');
    box.innerHTML=chips+(list.length?`<div class="hbWks">${rows}</div>`:`<div class="hbNone">${f?`'${f}' 작품이 없어요.`:'기록에 제목을 적으면 작품별로 모여요.'}</div>`)+`<button type="button" class="hbMoreBtn" onclick="hbWorkNew('${h.id}')">+ ${h.books?'책':'작품'} 추가</button>`;
    box._works=list;
  }
  window.hbWf=function(f){S.wf=f;const y=window.scrollY;hbRender();window.scrollTo(0,y);};
  let WE=null;
  window.hbWork=function(btn){const box=btn.closest('.hbBody'),w=box&&box._works&&box._works[Number(btn.dataset.i)];if(w)workSheet(S.sel,w);};
  window.hbWorkNew=function(id){
    const h=getH(id);if(!h)return;
    if(h.books){const b=document.getElementById('viewBooks');if(b){b.classList.remove('hide');b.style.display='none';}try{openBookModal();}catch(e){}return;}
    workSheet(id,{k:'',title:'',by:'',where:'',status:'보고 싶어',star:0,memo:'',rows:[],days:new Set(),last:''});
  };
  function workSheet(hid,w){
    WE={hid,k:w.k,title:w.title,by:w.by,where:w.where,status:w.auto?'':w.status,star:w.star||0,memo:w.memo||'',book:w.book||null};
    let s=document.getElementById('hbSheet');
    if(!s){s=document.createElement('div');s.id='hbSheet';s.className='routineActionOverlay hide';s.onclick=e=>{if(e.target===s)hbClose();};document.body.appendChild(s);}
    const rows=(w.rows||[]).slice(0,30).map(e=>`<div class="hbWkRow"><span>${md(e.k)}</span>${esc(e.text)}</div>`).join('');
    s.innerHTML=`<div class="routineInputCard hbCard" role="dialog" aria-modal="true">
      <div class="routineActionTitle">${w.k?'작품':'작품 추가'}</div>
      <div class="hbF"><span>제목</span><input type="text" value="${esc(WE.title)}" oninput="hbWE('title',this.value)" ${w.book?'readonly':''}></div>
      <div class="hbF"><span>작가·감독</span><input type="text" value="${esc(WE.by)}" oninput="hbWE('by',this.value)"></div>
      <div class="hbF"><span>어디서</span><input type="text" value="${esc(WE.where)}" oninput="hbWE('where',this.value)"></div>
      <div class="hbSec">상태</div><div class="hbStc">${ST.map(st=>`<button type="button" class="${(WE.status||(w.auto?w.status:''))===st?'on':''}" onclick="hbWE('status','${st}',this)">${st}</button>`).join('')}</div>
      <div class="hbSec">별점</div><div class="hbStar">${[1,2,3,4,5].map(n=>`<button type="button" class="${n<=WE.star?'on':''}" onclick="hbWE('star',${n},this)">★</button>`).join('')}</div>
      <div class="hbF"><span>메모</span><input type="text" value="${esc(WE.memo)}" oninput="hbWE('memo',this.value)" placeholder="한 줄 메모"></div>
      ${rows?`<div class="hbSec">기록 ${w.days.size}일</div><div class="hbWkRows">${rows}</div>`:''}
      ${w.book?`<button type="button" class="hbLink" onclick="hbBookInfo('${w.book}')">책 정보 열기 ›</button>`:''}
      <div class="routineInputActions">${w.k&&!w.book&&!(w.rows||[]).length?`<button type="button" class="hbDel" onclick="hbWorkDel()">지우기</button>`:'<span></span>'}<button type="button" onclick="hbClose()">취소</button><button type="button" class="primary" onclick="hbWorkSave()">저장</button></div>
    </div>`;
    s.classList.remove('hide');
  }
  window.hbWE=function(k,v,btn){if(!WE)return;
    if(k==='star'){WE.star=WE.star===v?0:v;btn.parentNode.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',i<WE.star));return;}
    if(k==='status'){WE.status=WE.status===v?'':v;btn.parentNode.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.textContent===WE.status));return;}
    WE[k]=v;};
  window.hbBookInfo=function(id){const b=document.getElementById('viewBooks');if(b){b.classList.remove('hide');b.style.display='none';}hbClose();try{openBookModal(id);}catch(e){}};
  window.hbWorkSave=function(){
    if(!WE)return;const title=String(WE.title||'').trim();if(!title){appAlert('제목을 적어 주세요.');return;}
    const all=wkAll(),m=all[WE.hid]=all[WE.hid]||{},k=norm(title);
    if(WE.k&&WE.k!==k&&m[WE.k])delete m[WE.k];
    m[k]={title,by:String(WE.by||'').trim(),where:String(WE.where||'').trim(),status:WE.status||'',star:WE.star||0,memo:String(WE.memo||'').trim()};
    wkSave(all);
    if(WE.book){try{const B=loadBooks(),b=B.find(x=>x.id===WE.book);if(b){b.rating=WE.star?'★'.repeat(WE.star):'';saveBooks(B);}}catch(e){}}
    hbClose();const y=window.scrollY;hbRender();window.scrollTo(0,y);
  };
  window.hbWorkDel=function(){if(!WE)return;const all=wkAll();if(all[WE.hid])delete all[WE.hid][WE.k];wkSave(all);hbClose();hbRender();};
  window.hbPick=function(id){S.sel=id;S.wf='';S.n=40;S.open=null;window.scrollTo(0,0);hbRender();};
  window.hbMore=function(){S.more=!S.more;hbRender();};
  window.hbTab=function(t){S.tab=t;S.open=null;hbRender();};
  window.hbMoreRows=function(){S.n+=40;hbRender();};
  window.hbOpen=function(btn){const box=btn.closest('.hbBody'),g=box&&box._groups&&box._groups[Number(btn.dataset.i)];if(!g)return;S.open=S.open===g.v?null:g.v;const y=window.scrollY;hbRender();window.scrollTo(0,y);};
  window.hbDay=function(k){try{const d=parseDateKeyLocal(k);calendarCursor=new Date(d.getFullYear(),d.getMonth(),1);calendarSelectedKey=k;try{if(localStorage.getItem('lgCalMode_v1')==='sched')localStorage.setItem('lgCalMode_v1','routine');}catch(e){}lifeNavigate('calendar');window.scrollTo(0,0);}catch(e){}};
  window.hbGraph=function(id){lifeNavigate('record');setTimeout(()=>{try{rrSetMetric(id);}catch(e){}setTimeout(()=>{const c=[...document.querySelectorAll('#viewAll_v2 .rr-metric-chip.on')][0];if(c)c.closest('.rr-card')?.scrollIntoView({block:'start',behavior:'smooth'});},120);},60);};
  /* 기록: TODAY와 같은 기록창 */
  window.hbRecord=function(id){
    const h=getH(id);if(!h)return;
    const R=loadLifeRoutines(),D=qls(),acts=[];
    (h.ft||[]).forEach(rid=>{const r=R.find(x=>x.id===rid&&x.enabled!==false);if(r)acts.push({label:r.name,run:()=>setTimeout(()=>{try{handleRoutineRowTap(null,r.id);}catch(e){}},60)});});
    (h.ql||[]).forEach(q=>{const d=D.find(x=>x.id===q);if(d)acts.push({label:d.name,run:()=>setTimeout(()=>{try{openOneOffQuick(d.id);}catch(e){}},60)});});
    if(h.books)acts.push({label:'책 추가',run:()=>hbWorkNew(h.id)});
    if(!acts.length){hbEdit(id);return;}
    if(acts.length===1){acts[0].run();return;}
    showRoutineActionSheet(h.name+' 기록',acts);
  };

  /* ---------- 취미 설정 ---------- */
  let E=null;
  window.hbAdd=function(){try{rwOpen('free');return;}catch(e){}hbAddOld();};
  window.hbAddOld=async function(){
    let name='';try{name=await appPrompt('새 취미 이름','');}catch(e){}
    name=String(name||'').trim();if(!name)return;
    const h={id:'hb_'+Date.now().toString(36),name,ft:[],ql:[],books:false,pin:false,col:null,best:true};
    putH(h);S.sel=h.id;hbRender();hbEdit(h.id);
  };
  window.hbEdit=function(id,draft){
    const h=draft||getH(id);if(!h)return;E=draft||JSON.parse(JSON.stringify(h));
    E.ft=E.ft||[];E.ql=E.ql||[];
    let s=document.getElementById('hbSheet');
    if(!s){s=document.createElement('div');s.id='hbSheet';s.className='routineActionOverlay hide';s.onclick=e=>{if(e.target===s)hbClose();};document.body.appendChild(s);}
    const v=load(),owner=rid=>v.list.find(x=>x.id!==h.id&&(x.ft||[]).includes(rid));
    const qowner=q=>v.list.find(x=>x.id!==h.id&&(x.ql||[]).includes(q));
    const opts=colOptions(E),key=colKey(E),grp=groupOf(E),sh=showOf(E);
    const R0=loadLifeRoutines();
    const tplRows=E.ft.map(rid=>{const r=R0.find(x=>x.id===rid);if(!r)return '';const t=tplGet(rid);
      if(!t)return `<div class="hbTpl"><span>${esc(r.name)}: 기록 틀 없음</span><button type="button" onclick="hbTplMake('${rid}')">${grp==='watch'?'감상':'활동'} 기록 틀 만들기</button></div>`;
      if(grp==='watch'){const ls=t.fields.map(lab),miss=['작가·감독','메모'].filter(n=>!ls.includes(n)&&!(n==='작가·감독'&&(ls.includes('작가')||ls.includes('감독'))));
        if(miss.length)return `<div class="hbTpl"><span>${esc(r.name)}: ${miss.join(', ')} 칸 없음</span><button type="button" onclick="hbTplAdd('${rid}')">칸 더하기</button></div>`;}
      return '';}).join('');
    const ftRows=fts().map(r=>{const o=owner(r.id);return `<label class="hbCk"><input type="checkbox" ${E.ft.includes(r.id)?'checked':''} onchange="hbSet('ft','${r.id}',this.checked)"><span>${esc(r.name)}${o&&o.name!==r.name?`<small>${esc(o.name)}</small>`:''}</span></label>`;}).join('');
    const qlRows=qls().map(d=>{const o=qowner(d.id);return `<label class="hbCk"><input type="checkbox" ${E.ql.includes(d.id)?'checked':''} onchange="hbSet('ql','${d.id}',this.checked)"><span>${esc(d.name)}${o&&o.name!==d.name?`<small>${esc(o.name)}</small>`:''}</span></label>`;}).join('');
    s.innerHTML=`<div class="routineInputCard hbCard" role="dialog" aria-modal="true">
      <div class="routineActionTitle">취미 설정</div>
      <div class="hbStc hbGrpPick"><button type="button" class="${grp==='watch'?'on':''}" onclick="hbSetV('group','watch')">감상<small>책 · 웹툰 · 영화 · 시리즈</small></button><button type="button" class="${grp==='act'?'on':''}" onclick="hbSetV('group','act')">활동<small>운동 · 게임 · 뜨개 · 여행</small></button></div>
      <div class="hbF"><span>이름</span><input type="text" value="${esc(E.name)}" oninput="hbName(this.value)" maxlength="20"></div>
      <label class="hbTg"><span>맨 앞에 고정</span><input type="checkbox" ${E.pin?'checked':''} onchange="hbSetV('pin',this.checked)"></label>
      <div class="hbSec">함께 모을 기록</div>
      ${ftRows?`<div class="hbGrp">FREE TIME</div>${ftRows}`:''}
      ${qlRows?`<div class="hbGrp">QUICK LOG</div>${qlRows}`:''}
      ${hasBooks()||E.books?`<label class="hbTg"><span>책 목록</span><input type="checkbox" ${E.books?'checked':''} onchange="hbSetV('books',this.checked)"></label>`:''}
      <div class="hbSec">모아보기</div>
      ${grp==='watch'?`<div class="hbF"><span>작품 이름</span><select onchange="hbSetV('col',this.value)"><option value="" ${!E.col||String(E.col).startsWith('__')?'selected':''}>자동</option>${opts.map(o=>`<option value="${esc(o)}" ${E.col===o?'selected':''}>${esc(o)} 칸</option>`).join('')}</select></div>
      <div class="hbGrp">보여줄 항목</div>
      ${[['where','어디서'],['by','작가·감독'],['star','별점'],['status','상태'],['memo','메모']].map(([k,l])=>`<label class="hbCk"><input type="checkbox" ${sh[k]?'checked':''} onchange="hbShow('${k}',this.checked)"><span>${l}</span></label>`).join('')}`
      :`<div class="hbF"><span>기준</span><select onchange="hbSetV('col',this.value)"><option value="__none" ${!key?'selected':''}>고르지 않음</option>${opts.map(o=>`<option value="${esc(o)}" ${key===o?'selected':''}>${esc(o)}</option>`).join('')}<option value="__text" ${key==='__text'?'selected':''}>기록 내용 그대로</option></select></div>
      <label class="hbTg"><span>최고 기록 보기</span><input type="checkbox" ${E.best!==false?'checked':''} onchange="hbSetV('best',this.checked)"></label>`}
      ${tplRows}
      <div class="routineInputActions"><button type="button" class="hbDel" onclick="hbDel()">취미 지우기</button><button type="button" onclick="hbClose()">취소</button><button type="button" class="primary" onclick="hbSave()">저장</button></div>
    </div>`;
    s.classList.remove('hide');
  };
  window.hbName=v=>{if(E)E.name=v;};
  window.hbShow=function(k,on){if(!E)return;E.show=Object.assign({},showOf(E),{[k]:on});};
  /* 기록 틀: 없으면 만들고, 감상에 빠진 칸은 뒤에 따로 더함 (지난 기록은 그대로 읽혀요) */
  window.hbTplMake=function(rid){if(!E)return;if(!tplGet(rid))tplSet(rid,JSON.parse(JSON.stringify(TPL_STD[groupOf(E)])));hbEditDraw(E);appToast&&appToast('기록 틀을 만들었어요');};
  window.hbTplAdd=function(rid){if(!E)return;const t=tplGet(rid);if(!t)return;const ls=t.fields.map(lab);
    if(!ls.includes('작가·감독')&&!ls.includes('작가')&&!ls.includes('감독'))t.fields.push({type:'bar'},{type:'text',label:'작가·감독'});
    if(!ls.includes('메모'))t.fields.push({type:'bar'},{type:'text',label:'메모'});
    tplSet(rid,t);hbEditDraw(E);try{appToast('칸을 더했어요');}catch(e){}};
  window.hbSetV=function(k,val){if(!E)return;E[k]=val;if(k==='books'||k==='group'){if(k==='group')E.col=null;hbEditDraw(E);}};
  window.hbSet=function(k,id,on){if(!E)return;const a=E[k]=E[k]||[];const i=a.indexOf(id);if(on&&i<0)a.push(id);if(!on&&i>=0)a.splice(i,1);if(k==='ft')hbEditDraw(E);};
  function hbEditDraw(d){const c=document.querySelector('#hbSheet .hbCard'),y=c?c.scrollTop:0;hbEdit(d.id,d);const c2=document.querySelector('#hbSheet .hbCard');if(c2)c2.scrollTop=y;}
  window.hbClose=function(){document.getElementById('hbSheet')?.classList.add('hide');E=null;};
  window.hbSave=function(){
    if(!E)return;E.name=String(E.name||'').trim()||'취미';
    const v=load();
    v.list.forEach(x=>{if(x.id===E.id)return;x.ft=(x.ft||[]).filter(r=>!E.ft.includes(r));x.ql=(x.ql||[]).filter(q=>!E.ql.includes(q));});
    const i=v.list.findIndex(x=>x.id===E.id);if(i>=0)v.list[i]=E;else v.list.push(E);
    save(v);S.sel=E.id;hbClose();hbRender();
  };
  window.hbDel=async function(){
    if(!E)return;let ok=false;try{ok=await appConfirm(`'${E.name}' 취미를 지울까요?\n기록은 그대로 남아요.`);}catch(e){}
    if(!ok)return;const v=load();v.list=v.list.filter(x=>x.id!==E.id);save(v);S.sel=null;hbClose();hbRender();
  };

  /* ---------- 새 취미: FREE TIME 활동 + 기록 틀 + 취미를 한 번에 ---------- */
  let NEW=null;
  window.hbAfterNewFt=function(rid){
    const r=loadLifeRoutines().find(x=>x.id===rid);if(!r)return;
    load();const h=load().list.find(x=>(x.ft||[]).includes(rid));if(!h)return;
    NEW={rid,hid:h.id,group:WATCH_RE.test(r.name||'')?'watch':'act'};
    let s=document.getElementById('hbSheet');
    if(!s){s=document.createElement('div');s.id='hbSheet';s.className='routineActionOverlay hide';s.onclick=e=>{if(e.target===s)hbNewDone(null);};document.body.appendChild(s);}
    const draw=()=>{s.innerHTML=`<div class="routineInputCard hbCard" role="dialog" aria-modal="true">
      <div class="routineActionTitle">'${esc(r.name)}'은 어떤 취미예요?</div>
      <div class="hbHint" style="text-align:center;margin-bottom:6px">고른 대로 기록 칸이 만들어지고 HOBBY에 모여요.</div>
      <div class="hbStc hbGrpPick"><button type="button" class="${NEW.group==='watch'?'on':''}" onclick="hbNewPick('watch')">감상<small>어디서 · 제목 · 작가·감독 · 메모</small></button><button type="button" class="${NEW.group==='act'?'on':''}" onclick="hbNewPick('act')">활동<small>활동 이름 · 장소 · 시간 · 메모</small></button></div>
      <div class="routineInputActions"><button type="button" onclick="hbNewDone(null)">나중에</button><button type="button" class="primary" onclick="hbNewDone(NEW_G())">좋아요</button></div></div>`;};
    window.NEW_G=()=>NEW&&NEW.group;
    window.hbNewPick=g=>{if(NEW){NEW.group=g;draw();}};
    draw();s.classList.remove('hide');
  };
  window.hbNewDone=function(g){
    const n=NEW;NEW=null;document.getElementById('hbSheet')?.classList.add('hide');if(!n)return;
    const h=getH(n.hid);if(!h)return;
    if(g){h.group=g;putH(h);if(!tplGet(n.rid))tplSet(n.rid,JSON.parse(JSON.stringify(TPL_STD[g])));}
    S.sel=h.id;
    const v=document.getElementById('viewHobby');if(v&&!v.classList.contains('hide'))hbRender();
  };
  /* ---------- 메뉴 ---------- */
  const nb=document.getElementById('navBooks');
  if(nb){
    nb.setAttribute('onclick',"lifeNavigate('hobby')");
    const sp=nb.querySelector('span');if(sp)sp.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7.9-5.6-4-3.9 5.6-.8z"/></svg>';
    [...nb.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim())n.textContent=n.textContent.trim()==='책'?'취미':'HOBBY';});
  }
  const ln=lifeNavigate;
  lifeNavigate=function(w){
    if(w==='books'){S.tab='col';const b=load().list.find(h=>h.books);if(b)S.sel=b.id;w='hobby';}
    const r=ln.call(this,w);
    const v=view();
    if(w==='hobby'){
      document.getElementById('navBooks')?.classList.add('on');
      if(v){v.classList.remove('hide');}
      try{hbRender();}catch(e){console.warn(e);}
    }else{v?.classList.add('hide');parkBooks();}
    return r;
  };
  /* TODAY 등에서 기록을 저장하면 취미 화면도 새로 */
  let tm=0;const later=()=>{const v=document.getElementById('viewHobby');if(!v||v.classList.contains('hide'))return;clearTimeout(tm);tm=setTimeout(()=>{const y=window.scrollY;try{hbRender();}catch(e){}window.scrollTo(0,y);},120);};
  ['renderRecordDashboard','renderLifeGuide'].forEach(fn=>{try{const o=window[fn];if(typeof o!=='function')return;const w=function(){const r=o.apply(this,arguments);later();return r;};window[fn]=w;}catch(e){}});
  /* RECORD의 FREE TIME 카드 → 취미 */
  const rd=renderRecordDashboard;
  renderRecordDashboard=function(){const r=rd.apply(this,arguments);try{document.querySelectorAll('#viewAll_v2 .rr-free-card').forEach(c=>{if(c.querySelector('.hbGo'))return;const b=document.createElement('button');b.type='button';b.className='hbGo';b.textContent='취미별로 보기 ›';b.onclick=()=>lifeNavigate('hobby');c.appendChild(b);});}catch(e){}return r;};
  try{if(typeof MENU_COACH==='object'){MENU_COACH.hobby=[{sel:()=>document.querySelector('#viewHobby .hbChips')||document.getElementById('viewHobby'),t:'취미',p:'FREE TIME · QUICK LOG 기록을 취미별로 모아 봐요. ⋯ 에서 함께 모을 기록과 모아볼 기준을 고를 수 있어요.'}];}}catch(e){}
})();

/* 캘린더 검색: QUICK LOG (프리다이빙 세션 포함) · 데일리케어 메모도 찾기 */
(function(){
  function qlHits(k,q){
    const out=[];
    try{
      const D=loadOneOffDefinitions(),O=loadOneOffLogs(),a=Array.isArray(O[k])?O[k]:[];
      a.forEach(x=>{
        if(!x)return;const d=D.find(z=>z.id===x.defId);if(String(x.defId||'').startsWith('rl_'))return;
        let name=d?String(d.name||''):'';if(String(x.defId||'').startsWith('dm_')){try{name=(dailyCareDef(String(x.defId).slice(3))||{}).name||name;}catch(e){}}
        let t='';try{t=oneOffLogText(x,d)||'';}catch(e){}
        if((name+' '+t).toLowerCase().includes(q))items(out,name,t,q);
      });
      D.filter(z=>z.type==='numeric'&&String(z.name||'').toLowerCase().includes(q)).forEach(z=>{try{const v=Number(dailyCareNumericValue(k,z.id))||0;if(v>0)items(out,z.name,typeof formatDailyCareNumber==='function'?formatDailyCareNumber(v)+(z.unit?z.unit:''):String(v),q);}catch(e){}});
      const sd=D.find(z=>z.type==='static');
      let S={};try{S=JSON.parse(localStorage.getItem(ST_LOG_KEY)||'{}')||{};}catch(e){}
      (Array.isArray(S[k])?S[k]:[]).forEach(s=>{let t='';try{t=stSessionLine(s)||'';}catch(e){}const name=sd?String(sd.name||''):'';if(t&&(name+' '+t).toLowerCase().includes(q))items(out,name,t,q);});
    }catch(e){}
    return out;
  }
  function items(out,name,t,q){out.push((name?escapeLife(name)+' · ':'')+calHitMark(String(t).replace(/\s+/g,' '),q));}
  const dm=calendarDateMatchesText;
  calendarDateMatchesText=function(k,q){if(dm.apply(this,arguments))return true;const s=String(q||'').trim().toLowerCase();return !!s&&qlHits(k,s).length>0;};
  const h=calendarSearchHits;
  calendarSearchHits=function(raw){
    const q=String(raw||'').trim().toLowerCase();const res=h.apply(this,arguments);if(!q)return res;
    const map=new Map(res.map(r=>[r.k,r]));
    const keys=new Set();try{Object.keys(loadOneOffLogs()).forEach(k=>keys.add(k));}catch(e){}
    try{Object.keys(JSON.parse(localStorage.getItem(ST_LOG_KEY)||'{}')||{}).forEach(k=>keys.add(k));}catch(e){}
    try{if(loadOneOffDefinitions().some(z=>z.type==='numeric'&&String(z.name||'').toLowerCase().includes(q)))for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^\d{4}-\d{2}-\d{2}$/.test(k))keys.add(k);}}catch(e){}
    keys.forEach(k=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(k))return;const it=qlHits(k,q);if(!it.length)return;
      const r=map.get(k);if(r){r.items=r.items.filter(x=>x!=='루틴 기록');it.forEach(x=>{if(!r.items.includes(x))r.items.push(x);});}else map.set(k,{k,items:it});});
    return [...map.values()].sort((a,b)=>a.k<b.k?1:a.k>b.k?-1:0);
  };
})();

/* 간식: 다른 QUICK LOG 항목과 똑같이 — 같은 편집창 · 삭제 · 기록 방식 바꾸기 (지난 간식 기록은 그대로) */
(function(){
  const op=openOneOffRecordEditor;
  openOneOffRecordEditor=function(id){
    const r=op.apply(this,arguments);
    if(id==='__snack'){
      try{
        const sel=document.getElementById('oneOffEditType');if(sel)sel.disabled=false;
        const t=document.getElementById('oneOffEditorTitle');if(t)t.textContent='퀵로그 항목 편집';
        const del=document.getElementById('oneOffDeleteBtn');
        if(del){del.classList.remove('hide');del.dataset.snack='1';}
      }catch(e){}
    }else{try{const del=document.getElementById('oneOffDeleteBtn');if(del)delete del.dataset.snack;}catch(e){}}
    return r;
  };
  const dl=deleteEditingOneOffRecord;
  deleteEditingOneOffRecord=async function(){
    if(document.getElementById('oneOffEditId')?.value==='__snack'){
      if(!await appConfirm(`'${snackBtn().name}' 항목을 삭제할까요?\n지난 기록은 그대로 남아요.`))return;
      try{localStorage.setItem('snackButtonDeleted_v1','1');}catch(e){}
      try{closeOneOffRecordEditor();}catch(e){}
      try{renderOneOffSettings();}catch(e){}try{renderOneOffQuick();}catch(e){}
      return;
    }
    return dl.apply(this,arguments);
  };
  const sv=saveOneOffRecordEditor;
  saveOneOffRecordEditor=function(){
    const idEl=document.getElementById('oneOffEditId'),sel=document.getElementById('oneOffEditType');
    if(idEl&&idEl.value==='__snack'&&sel&&sel.value&&sel.value!=='meal'){
      /* 기록 방식을 바꾸면: 같은 이름 · 아이콘으로 새 항목을 만들고 간식 버튼은 내려놓음 */
      const name=(document.getElementById('oneOffEditName')?.value||'').trim();
      if(!name)return appAlert('항목명을 입력해 주세요.');
      idEl.value='';
      const r=sv.apply(this,arguments);
      try{if(loadOneOffDefinitions().some(d=>d.name===name)){localStorage.setItem('snackButtonDeleted_v1','1');renderOneOffSettings();renderOneOffQuick();}}catch(e){}
      return r;
    }
    return sv.apply(this,arguments);
  };
})();

/* 입력 창 다듬기 (2026-12-01): 같은 머리(아이콘 · 이름 · 날짜) · 같은 버튼 줄 · 덜 쓰는 칸 접기 · 수치는 크게 + −/+ (창 위치는 가운데 그대로) */
(function(){
  const WD=['일','월','화','수','목','금','토'];
  const IDS=['routineInputSheet','oneOffLogModal','dailyCareNumericModal','routineActionSheet'];
  const TITLE={routineInputSheet:'routineInputTitle',oneOffLogModal:'olTitle',dailyCareNumericModal:'dailyCareNumericModalTitle',routineActionSheet:'routineActionTitle'};
  function dayLabel(k){try{const d=parseDateKeyLocal(k),t=getLocalDateKey(new Date());return (k===t?'오늘 · ':'')+`${d.getMonth()+1}/${d.getDate()} ${WD[d.getDay()]}`;}catch(e){return '';}}
  function curKey(id){try{if(id==='routineInputSheet'&&routineInputContext&&routineInputContext.dateKey)return routineInputContext.dateKey;}catch(e){}try{return lifeLogKey();}catch(e){return getLocalDateKey(new Date());}}
  function iconOf(id){
    try{if((id==='routineInputSheet'||id==='routineActionSheet')&&typeof routineInputContext!=='undefined'){
      const rid=(id==='routineInputSheet'?routineInputContext&&routineInputContext.id:window.__ipActRid);
      const r=rid&&loadLifeRoutines().find(x=>x.id===rid);if(r&&r.icon)return r.icon;}}catch(e){}
    try{if(window.__ipActQl&&(id==='routineActionSheet'||id==='oneOffLogModal')){const d=loadOneOffDefinitions().find(x=>x.id===window.__ipActQl);if(d&&d.icon)return d.icon;}}catch(e){}
    return '';
  }
  function head(el,id){
    const t=document.getElementById(TITLE[id]);if(!t)return;
    let hd=el.querySelector('.ipHd');
    if(!hd){hd=document.createElement('div');hd.className='ipHd';t.parentNode.insertBefore(hd,t);hd.appendChild(t);
      const ic=document.createElement('span');ic.className='ipIc';hd.insertBefore(ic,t);
      const ch=document.createElement('span');ch.className='ipDay';hd.appendChild(ch);
      const sh=t.closest('.lifeSheetHead');if(sh)sh.classList.add('ipHasHd');}
    const ic=hd.querySelector('.ipIc');
    /* 제목 앞 아이콘은 동그라미로 */
    const first=t.firstElementChild;
    let icon=iconOf(id);
    if(!icon&&first&&first.tagName==='svg'&&!t.textContent.trim().startsWith(first.textContent)){icon='';ic.innerHTML='';ic.appendChild(first);}
    else if(icon){ic.textContent=icon;}
    else if(!ic.firstChild)ic.textContent='';
    ic.classList.toggle('hide',!ic.firstChild&&!ic.textContent.trim());
    hd.querySelector('.ipDay').textContent=id==='routineActionSheet'?'':dayLabel(curKey(id));
  }
  /* 덜 쓰는 칸 접기 (값이 있으면 펼친 채로) */
  let more=false;
  const FOLD_L=['메모','작가·감독','작가','감독'];
  function fold(){
    const root=document.getElementById('routineInputWrap');if(!root)return;
    root.querySelectorAll('.ipFold').forEach(x=>x.classList.remove('ipFold'));
    let btn=root.parentNode.querySelector('.ipMore');
    if(more){btn&&btn.remove();return;}
    const labs=[];
    const empty=f=>![...f.querySelectorAll('input,select,textarea')].some(x=>x.type!=='button'&&String(x.value||'').trim())&&!f.querySelector('.tplTag,.tplChip.on');
    const fs=[...root.querySelectorAll('.tplBox .tplF')];
    const hasTitle=fs.some(f=>(f.querySelector('.tplLab')?.textContent||'').trim()==='제목');let isM=false;try{isM=!!(tplS&&tplS.tpl&&tplS.tpl.m);}catch(e){}
    if(!isM)fs.forEach(f=>{const l=(f.querySelector('.tplLab')?.textContent||'').trim();if(empty(f)&&(['작가·감독','작가','감독'].includes(l)||(l==='메모'&&hasTitle))){f.classList.add('ipFold');labs.push(l);}});
    root.querySelectorAll('.tplBox .tplBar').forEach(b=>{const n=b.nextElementSibling;if(n&&n.classList.contains('ipFold'))b.classList.add('ipFold');});
    if(!root.classList.contains('mtMeal'))root.querySelectorAll('.mealExtraField:not(.mealNumField):not(.mealRecallField)').forEach(f=>{if(empty(f)){f.classList.add('ipFold');const l=(f.querySelector('label,span')?.textContent||'').trim();if(l&&l.length<8)labs.push(l);}});
    if(!labs.length){btn&&btn.remove();return;}
    if(!btn){btn=document.createElement('button');btn.type='button';btn.className='ipMore';btn.onclick=()=>{more=true;fold();};root.after(btn);}
    btn.textContent='+ '+[...new Set(labs)].slice(0,3).join(' · ')+' 더 적기';
  }
  /* 수치: 크게 + −/+ */
  function stepOf(unit,val){
    const u=String(unit||'').trim();
    if(/kg|%|km|cm|시간/.test(u)||/\.\d/.test(String(val||'')))return 0.1;
    if(/ml/.test(u))return 50;if(/^g$|kcal/.test(u))return 5;if(/분/.test(u))return 5;
    return 1;
  }
  function steps(el){
    const inp=el.querySelector('#dailyCareNumericPopupInput')||(el.id==='routineInputSheet'&&routineInputContext&&(routineInputContext.mode==='number'||routineInputContext.mode==='time')?el.querySelector('#routineInputValue'):null);
    el.querySelectorAll('.ipSteps').forEach(x=>x.remove());
    if(!inp)return;
    el.classList.add('ipNum');
    const unit=(el.querySelector('#dailyCareNumericPopupUnit,.routineInputUnit')||{}).textContent||'';
    const s=stepOf(unit,inp.value||inp.placeholder);
    const row=document.createElement('div');row.className='ipSteps';
    const f=n=>String(Math.round(n*100)/100);
    [[-s,'−'],[s,'+']].forEach(([d,sym])=>{const b=document.createElement('button');b.type='button';b.textContent=sym+f(s);
      b.onpointerdown=e=>e.preventDefault();
      b.onclick=()=>{const cur=Number(inp.value||0)||0;inp.value=f(Math.max(0,cur+d));inp.dispatchEvent(new Event('input',{bubbles:true}));};row.appendChild(b);});
    const wrap=inp.closest('.dailyCarePopupInputWrap,.routineInputUnitRow')||inp;
    wrap.after(row);
  }
  function decorate(el){
    const id=el.id;
    try{head(el,id);}catch(e){}
    if(id==='routineInputSheet'){more=false;el.classList.remove('ipNum');setTimeout(()=>{try{fold();}catch(e){}},0);}
    if(id==='dailyCareNumericModal'||id==='routineInputSheet'){el.classList.remove('ipNum');try{steps(el);}catch(e){}}
    if(id==='routineActionSheet'){const c=el.querySelector('.routineActionCancel');if(c)c.textContent='닫기';
      const bs=el.querySelectorAll('#routineActionButtons button');el.classList.toggle('ipTwo',bs.length===2&&!el.querySelector('#routineActionButtons.rasOne'));}
  }
  const watch=()=>IDS.forEach(id=>{const el=document.getElementById(id);if(!el||el.__ip)return;el.__ip=1;
    let was=el.classList.contains('hide');
    new MutationObserver(()=>{const h=el.classList.contains('hide');if(was&&!h)decorate(el);was=h;}).observe(el,{attributes:true,attributeFilter:['class']});});
  watch();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);
  /* 기록 틀 칸을 다시 그릴 때도 접기 유지 */
  try{const tr=tplRender;tplRender=function(){const r=tr.apply(this,arguments);try{if(!document.getElementById('routineInputSheet')?.classList.contains('hide'))fold();}catch(e){}return r;};}catch(e){}
  /* 고르기 창: 어떤 루틴인지 기억 (아이콘용) */
  try{const hr=handleRoutineRowTap;handleRoutineRowTap=function(ev,id){window.__ipActRid=id||null;return hr.apply(this,arguments);};}catch(e){}
  try{const oq=openOneOffQuick;openOneOffQuick=function(id){window.__ipActRid=null;window.__ipActQl=id||null;return oq.apply(this,arguments);};}catch(e){}
})();

/* FREE TIME 새 활동을 만들면 바로 '감상 / 활동'을 물어서 기록 틀과 취미를 같이 만들기 */
(function(){
  if(typeof rwSave!=='function')return;
  const o=rwSave;
  rwSave=function(){
    const r=rw,isFree=!!(r&&r.isFree),name=r&&r.name,before=new Set(loadLifeRoutines().map(x=>x.id));
    const res=o.apply(this,arguments);
    if(isFree&&name)setTimeout(()=>{try{const n=loadLifeRoutines().find(x=>!before.has(x.id)&&x.block==='free');if(n&&typeof hbAfterNewFt==='function')hbAfterNewFt(n.id);}catch(e){}},250);
    return res;
  };
})();

/* 관리 화면 (2026-12-01): 루틴·데일리케어 목록에 '삭제' · 여러 개 골라 삭제 · 루틴 복제 */
(function(){
  const idOf=row=>{const m=/\('([^']+)'\)/.exec(row.getAttribute('onclick')||'');return m?m[1]:'';};
  const SEL={rt:null,dc:null};
  const CONF={
    rt:{root:'inactiveRoutineManagerList',row:'.routineManagerRow',acts:'.routineManagerActions',
      name:id=>(loadLifeRoutines().find(x=>x.id===id)||{}).name||'',
      del1:id=>deleteRoutineFromManager(id),
      delMany:ids=>{saveLifeRoutines(loadLifeRoutines().filter(x=>!ids.includes(x.id)));try{renderLifeGuide();}catch(e){}try{renderCalendarSearchControls();}catch(e){}},
      redraw:()=>renderInactiveRoutineManager()},
    dc:{root:'dailyCareSettingsList',row:'.dailyCareSettingRow',acts:'.dailyCareSettingActions',
      name:id=>(dailyCareDef(id)||{}).name||'',
      del1:id=>deleteDailyCareItem(id),
      delMany:ids=>{const ds=ids.map(id=>dailyCareDef(id)).filter(Boolean);try{archiveDailyCareDefinitions(ds);}catch(e){}const dl=loadDailyCareDeletedIds();ids.forEach(i=>dl.add(i));saveDailyCareDeletedIds(dl);saveDailyCareDefinitions(loadDailyCareDefinitions().filter(x=>!ids.includes(x.id)));try{update();}catch(e){}},
      redraw:()=>renderDailyCareSettings()}
  };
  function deco(k){
    const c=CONF[k],root=document.getElementById(c.root);if(!root)return;
    const sel=SEL[k];
    let bar=root.parentNode.querySelector('.mgTop[data-k="'+k+'"]');
    if(!bar){bar=document.createElement('div');bar.className='mgTop';bar.dataset.k=k;root.parentNode.insertBefore(bar,root);}
    bar.innerHTML=sel?`<span>${sel.size}개 골랐어요</span><button type="button" class="mgCancel">취소</button><button type="button" class="mgDelMany" ${sel.size?'':'disabled'}>삭제</button>`:`<button type="button" class="mgPick">여러 개 고르기</button>`;
    bar.querySelector('.mgPick')&&(bar.querySelector('.mgPick').onclick=()=>{SEL[k]=new Set();deco(k);});
    bar.querySelector('.mgCancel')&&(bar.querySelector('.mgCancel').onclick=()=>{SEL[k]=null;c.redraw();});
    bar.querySelector('.mgDelMany')&&(bar.querySelector('.mgDelMany').onclick=async()=>{
      const ids=[...SEL[k]];if(!ids.length)return;
      if(!await appConfirm(`${ids.length}개를 삭제할까요?\n지난 기록은 그대로 보관해요.`,{ok:'삭제'}))return;
      c.delMany(ids);SEL[k]=null;c.redraw();try{appToast(`${ids.length}개 삭제했어요`);}catch(e){}
    });
    root.classList.toggle('mgSelecting',!!sel);
    root.querySelectorAll(c.row).forEach(row=>{
      const id=idOf(row);if(!id)return;
      row.querySelectorAll('.mgCk').forEach(x=>x.remove());
      const acts=row.querySelector(c.acts);
      if(acts&&!acts.querySelector('.mgDel')){const b=document.createElement('button');b.type='button';b.className='oneOffVisBtn mgDel';b.textContent='삭제';b.onclick=e=>{e.stopPropagation();c.del1(id);};const chev=acts.querySelector('.manageChev');acts.insertBefore(b,chev||null);}
      if(sel){const ck=document.createElement('span');ck.className='mgCk'+(sel.has(id)?' on':'');row.insertBefore(ck,row.firstChild);row.classList.toggle('mgOn',sel.has(id));}
      else row.classList.remove('mgOn');
      if(!row.__mg){row.__mg=1;row.addEventListener('click',e=>{const s=SEL[k];if(!s)return;e.stopImmediatePropagation();e.preventDefault();s.has(id)?s.delete(id):s.add(id);deco(k);},true);}
    });
  }
  const r1=renderInactiveRoutineManager;renderInactiveRoutineManager=function(){const r=r1.apply(this,arguments);try{deco('rt');}catch(e){}return r;};
  const r2=renderDailyCareSettings;renderDailyCareSettings=function(){const r=r2.apply(this,arguments);try{deco('dc');}catch(e){}return r;};
  try{const c1=closeInactiveRoutineManager;closeInactiveRoutineManager=function(){SEL.rt=null;return c1.apply(this,arguments);};}catch(e){}
  try{const c2=closeDailyCareSettings;closeDailyCareSettings=function(){SEL.dc=null;return c2.apply(this,arguments);};}catch(e){}

  /* 루틴 복제: 편집 창의 [삭제] 옆 */
  window.duplicateRoutineFromModal=function(){
    const id=document.getElementById('rId')?.value;const all=loadLifeRoutines(),r=all.find(x=>x.id===id);if(!r)return;
    const nid='life_'+Date.now()+'_'+Math.random().toString(36).slice(2,6);
    const copy=JSON.parse(JSON.stringify(r));copy.id=nid;copy.name=r.name+' 복사';copy.order=(Number(r.order)||0)+1;
    all.splice(all.indexOf(r)+1,0,copy);saveLifeRoutines(all);
    try{const t=tplGet(id);if(t)tplSet(nid,JSON.parse(JSON.stringify(t)));}catch(e){}
    try{closeRoutineModal();}catch(e){}
    try{renderLifeGuide();}catch(e){}try{renderInactiveRoutineManager();}catch(e){}
    setTimeout(()=>{try{openRoutineModal(nid);}catch(e){}},80);
    try{appToast(`'${copy.name}'을 만들었어요`);}catch(e){}
  };
  const om=openRoutineModal;
  openRoutineModal=function(id){
    const r=om.apply(this,arguments);
    try{const del=document.getElementById('routineDeleteBtn');let d=document.getElementById('routineDupBtn');
      if(del&&!d){d=document.createElement('button');d.type='button';d.id='routineDupBtn';d.className='lifeDelete';d.textContent='복제';d.onclick=()=>duplicateRoutineFromModal();del.after(d);}
      if(d)d.classList.toggle('hide',!id);}catch(e){}
    return r;
  };
})();

/* 입력 창 통일 2 (2026-12-01): 아이콘 늘 같은 모양(없으면 기록 방식 아이콘) · 시작~끝 창도 같은 틀 · 뻔한 안내 숨김
   · '시간 얼마나'의 직접 입력에서 시작~끝으로도 적기 · 기록 방식 고르기에서 '시작~끝'은 '얼마나' 안으로 */
(function(){
  const WD=['일','월','화','수','목','금','토'];
  const TYPE_IC={check:'⟪checkc⟫',time:'⟪clock⟫',range:'⟪clock⟫',count:'⟪n1⟫',numeric:'⟪scale⟫',mood:'⟪smile⟫',free:'⟪pencil⟫',static:'⟪divemask⟫'};
  const GENERIC=/^(오늘의? 기록|직접 수치를 입력해 주세요\.?|값을 입력해 주세요\.?)$/;
  function fix(el){
    if(!el)return;
    const ic=el.querySelector('.ipIc');
    if(ic&&(ic.classList.contains('hide')||!ic.textContent.trim()&&!ic.querySelector('svg'))){
      let t='check';try{const rid=(typeof routineInputContext!=='undefined'&&routineInputContext&&routineInputContext.id)||window.__ipActRid;const r=rid&&loadLifeRoutines().find(x=>x.id===rid);if(r)t=rtTypeOf(r);else if(routineInputContext&&routineInputContext.mode)t={number:'numeric',count:'count',time:'time',mood:'mood'}[routineInputContext.mode]||'free';}catch(e){}
      ic.textContent=TYPE_IC[t]||'⟪pencil⟫';ic.classList.remove('hide');
    }
    el.querySelectorAll('.routineInputHint,.dailyCareNumericPopupHint,#olHint').forEach(h=>{h.classList.toggle('ipGen',GENERIC.test((h.textContent||'').trim()));});
    const cnt=el.id==='routineInputSheet'&&typeof routineInputContext!=='undefined'&&routineInputContext&&routineInputContext.mode==='count';
    if(cnt)el.classList.add('ipNum');
  }
  IDSWATCH();
  function IDSWATCH(){['routineInputSheet','oneOffLogModal','dailyCareNumericModal','routineActionSheet'].forEach(id=>{const el=document.getElementById(id);if(!el||el.__ip2)return;el.__ip2=1;let was=el.classList.contains('hide');new MutationObserver(()=>{const h=el.classList.contains('hide');if(was&&!h)setTimeout(()=>{fix(el);timeLink(el);},0);was=h;}).observe(el,{attributes:true,attributeFilter:['class']});});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',IDSWATCH);
  /* 시작~끝 창: 같은 머리 */
  try{const ro=rmRangeOpen;}catch(e){}
  /* 시간 얼마나: 직접 입력 창에서 '시작~끝으로 적기' */
  function timeLink(el){
    if(el.id!=='routineInputSheet')return;
    el.querySelectorAll('.ipRange').forEach(x=>x.remove());
    try{return; /* 일상 루틴은 시작~끝 안 씀 (2026-12-02) */const c=routineInputContext;if(!c||c.mode!=='time'||!c.id)return;const r=loadLifeRoutines().find(x=>x.id===c.id);if(!r||r.block==='free'&&false)return;
      const b=document.createElement('button');b.type='button';b.className='ipRange';b.textContent='시작~끝 시각으로 적기 ›';
      b.onclick=()=>{try{closeRoutineInputSheet();}catch(e){}rmRangeOpen(r.name,rtRangeGet(r.id),v=>rtRangeSave(r.id,v));};
      const w=el.querySelector('.ipSteps')||el.querySelector('.routineInputUnitRow');(w||el.querySelector('#routineInputWrap')).after(b);}catch(e){}
  }
  /* 기록 방식: '시작~끝'은 일상 루틴에서 '얼마나'로 합침 (이미 시작~끝인 항목은 그대로 보임) */
  try{const sub=RM_S.time.find(x=>x[0]==='dur');if(sub){sub[1]='얼마나';sub[2]='타이머 · 몇 분 · 시작~끝';}}catch(e){}
  try{const al=rmAllowed;rmAllowed=function(cat,m,s){if(cat==='rt'&&m==='time'&&s==='range'&&!(RMS&&RMS.cat==='rt'&&RMS.m==='time'&&RMS.s==='range'))return false;return al.apply(this,arguments);};}catch(e){}
})();

/* 편집 창: '더 보기' 안의 칸은 늘 펼쳐서 바로 보이게 */
(function(){
  const openMore=()=>document.querySelectorAll('.lifeModal details.ufMore').forEach(d=>{d.open=true;});
  ['openRoutineModal','openOneOffRecordEditor','openDailyCareItemEditor'].forEach(fn=>{try{const o=window[fn];if(typeof o!=='function')return;window[fn]=function(){const r=o.apply(this,arguments);setTimeout(openMore,30);setTimeout(openMore,200);return r;};}catch(e){}});
})();

/* 일상 루틴 추가·수정 창 정리 (2026-12-01): 구분·세부 이름, 세부가 하나면 숨김, 숫자는 목표·단위·그래프를 바로 아래,
   반복 이름·드롭박스 통일, 자유 활동은 FREE TIME에서만, 반복·잠시 쉬기 한 줄, 메모 칸 정리 */
(function(){
  const $=id=>document.getElementById(id);
  const REC={daily:'매일',weekdays:'요일 정해서 · 월·수·금처럼',intervalWeeks:'몇 주마다 · 2주에 한 번처럼',intervalMonths:'몇 달마다 · 한 달에 한 번처럼',free:'자유 활동 · 시간대 없이 할 때만'};
  function recur(){
    const s=$('rRecurrence');if(!s)return;
    [...s.options].forEach(o=>{if(REC[o.value])o.textContent=REC[o.value];});
    const blk=$('rBlock')?.value,fo=[...s.options].find(o=>o.value==='free');
    if(blk&&blk!=='free'&&fo){s._free=fo;const was=s.value==='free';fo.remove();if(was){s.value='daily';s.dispatchEvent(new Event('change',{bubbles:true}));}}
    else if(blk==='free'&&!fo&&s._free)s.appendChild(s._free);
    try{enhanceSubSelect(s);s._refresh&&s._refresh();}catch(e){}
  }
  function el(tag,cls,html){const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;}
  function build(){
    const m=$('routineModal');if(!m)return;
    /* 숫자 한 번 재기: 목표(선택) + 단위 한 줄 */
    const lw=$('rLtUnitWrap');
    if(lw&&!$('rLtTarget')){
      const unitIn=$('rLtUnit'),row=el('div','edRow2');
      const f1=el('div','edF','<label>목표 <span class="fieldHint">선택</span></label><input id="rLtTarget" type="number" inputmode="decimal" step="any" placeholder="예: 50">');
      const f2=el('div','edF','<label>단위</label>');f2.appendChild(unitIn);
      [...lw.children].forEach(c=>{if(c!==unitIn)c.remove();});lw.appendChild(row);row.appendChild(f1);row.appendChild(f2);
    }
    /* 더해 가기: 이름·설명 정리 */
    const co=$('rCountOptions');
    if(co&&!co.__ed){co.__ed=1;co.querySelectorAll('.fieldHint').forEach(h=>h.remove());const lb=co.querySelectorAll('.countOptRow>label');if(lb[0])lb[0].firstChild.textContent='목표 ';}
    /* 숫자 그래프 */
    if(!$('rNumGraphRow')){const g=el('div','lifeField hide','<label class="edChk"><input id="rNumGraph" type="checkbox" checked>그래프에 보이기</label><div class="edHint">기록 화면에서 날짜별로 볼 수 있어요.</div>');g.id='rNumGraphRow';(co||lw)?.after(g);}
    /* 시간: 목표 + 그래프 한 줄 */
    const to=$('rTimeOptions');
    if(to&&!to.__ed){to.__ed=1;const cb=$('rShowGraph');const lab=cb&&cb.closest('label');to.querySelectorAll('.fieldHint').forEach(h=>{if(!h.closest('label'))h.remove();});
      if(lab){lab.className='edChk';lab.lastChild.textContent='그래프에 보이기';lab.removeAttribute('style');}
      const t=$('rTarget'),tl=t&&t.previousElementSibling,row=el('div','edRow2');const f1=el('div','edF');if(tl)f1.appendChild(tl);if(t)f1.appendChild(t);const f2=el('div','edF edF2');if(lab)f2.appendChild(lab);
      to.innerHTML='';to.appendChild(row);row.appendChild(f1);row.appendChild(f2);to.appendChild(el('div','edHint','그래프는 기록 화면에서 날짜별로 볼 수 있어요.'));}
    /* 메모: 기본 기록 내용 빼고, 식사 기록 + 캘린더 이름만 짧게 */
    const fo=$('rFreeOptions');
    if(fo&&!fo.__ed){fo.__ed=1;const dn=$('rDefaultNote');const kids=[...fo.children];
      kids.forEach(c=>{if(c===dn||c.classList.contains('fieldHint'))c.classList.add('edGone');if(c.tagName==='LABEL'&&/기본 기록 내용/.test(c.textContent))c.classList.add('edGone');});
      const ml=$('rIsMeal')?.closest('label');if(ml){ml.className='edChk';ml.removeAttribute('style');ml.lastChild.textContent='식사 기록으로도 보기';}
      const cl=[...fo.querySelectorAll('label')].find(l=>/캘린더 표시 이름/.test(l.textContent));if(cl){cl.innerHTML='캘린더에 보일 짧은 이름 <span class="fieldHint">선택</span>';cl.removeAttribute('style');cl.classList.add('edCalLab');}
      $('rIsMeal')?.addEventListener('change',mealVis);}
    /* 반복 + 잠시 쉬기 한 줄 */
    const rr=$('rRecurrence')?.closest('.lifeField'),pw=$('rPauseWrap');
    if(rr&&pw&&!rr.parentElement.classList.contains('edRow2')){const row=el('div','edRow2 edRecRow');rr.before(row);row.appendChild(rr);row.appendChild(pw);}
    $('rBlock')?.addEventListener('change',()=>setTimeout(recur,0));
  }
  function mealVis(){const on=$('rIsMeal')?.checked;const cl=document.querySelector('#rFreeOptions .edCalLab');if(cl)cl.classList.toggle('edGone',!on);$('rCalendarLabel')?.classList.toggle('edGone',!on);}
  /* 숫자 그래프 칸: 한 번 재기·더해 가기일 때만 */
  function numVis(){const g=$('rNumGraphRow');if(!g)return;let on=false;try{on=RMS&&RMS.cat==='rt'&&RMS.m==='num'&&(RMS.s==='once'||RMS.s==='add');}catch(e){}g.classList.toggle('hide',!on);
    const tb=document.querySelector('#routineModal .ufTypeBox');if(tb){let a=tb;['rLtUnitWrap','rCountOptions','rTimeOptions','rFreeOptions','rNumGraphRow'].forEach(id=>{const e=$(id);if(!e)return;if(a.nextElementSibling!==e)a.after(e);a=e;});}}
  function relabel(){
    const tb=document.querySelector('#routineModal .ufTypeBox .ufLabel');if(tb&&/기록 방식/.test(tb.textContent))tb.textContent='구분';
    document.querySelectorAll('.rmBox').forEach(b=>{const subs=b.querySelectorAll(':scope>.rmSubs>.rmS');b.classList.toggle('rmOne',subs.length<=1);b.querySelectorAll('.rmSec').forEach(s=>{if(/세부 방식/.test(s.textContent))s.textContent='세부';});});
  }
  try{const rr=rmRender;rmRender=function(){const r=rr.apply(this,arguments);try{relabel();numVis();}catch(e){}return r;};}catch(e){}
  const om=openRoutineModal;
  openRoutineModal=function(id){
    const r=om.apply(this,arguments);
    const go=()=>{try{build();recur();relabel();numVis();mealVis();
      const rt=id?loadLifeRoutines().find(x=>x.id===id):null;
      const lt=$('rLtTarget');if(lt)lt.value=rt&&rt.lt==='numeric'&&rt.target?rt.target:'';
      const ng=$('rNumGraph');if(ng)ng.checked=!(rt&&rt.showGraph===false);
      document.querySelectorAll('#routineModal .ufTypeBox .ufLabel').forEach(x=>{if(/기록 방식/.test(x.textContent))x.textContent='구분';});}catch(e){console.warn(e);}};
    setTimeout(go,40);setTimeout(go,250);
    return r;
  };
  const sv=saveRoutineFromModal;
  saveRoutineFromModal=function(){
    const editId=$('rId')?.value||'',before=new Set(loadLifeRoutines().map(x=>x.id));
    const tgt=$('rLtTarget')?.value,ng=$('rNumGraph')?.checked;
    const r=sv.apply(this,arguments);
    try{const L=loadLifeRoutines(),t=editId?L.find(x=>x.id===editId):L.find(x=>!before.has(x.id));
      if(t){let ch=false;if(t.lt==='numeric'){const n=Number(tgt);t.target=n>0?n:null;ch=true;}
        if(t.lt==='numeric'||t.type==='count'){t.showGraph=ng!==false;ch=true;}if(ch)saveLifeRoutines(L);}}catch(e){}
    return r;
  };
  /* 그래프에 보이기를 끈 숫자 루틴은 그래프 목록에서 빼기 */
  try{const td=rrTrackableMetricDefs;rrTrackableMetricDefs=function(){const a=td.apply(this,arguments);try{const L=loadLifeRoutines();return a.filter(d=>{const m=/^v:rt:(.+)$/.exec(String(d.id||''));if(!m)return true;const t=L.find(x=>x.id===m[1]);return !(t&&(t.lt==='numeric'||t.type==='count')&&t.showGraph===false);});}catch(e){return a;}};}catch(e){}
})();

/* 일상 루틴 창 3 (2026-12-01): 숫자 = 단위 | 목표 | 그래프 한 줄, 시간 = 목표 시간 | 그래프 한 줄, 잠시 쉬기 화살표를 드롭박스와 같은 ▾ */
(function(){
  const $=id=>document.getElementById(id);
  function cell(lab,inner,cls){const d=document.createElement('div');d.className='edF '+(cls||'');d.innerHTML=`<label>${lab}</label>`;if(inner)d.appendChild(inner);return d;}
  function graphCell(id){const d=document.createElement('div');d.className='edF edG';d.innerHTML=`<label>그래프</label><label class="edGBox"><input type="checkbox" id="${id}"></label>`;return d;}
  function build(){
    /* 한 번 재기 */
    const lw=$('rLtUnitWrap');
    if(lw&&!lw.__v3&&$('rLtUnit')&&$('rLtTarget')){lw.__v3=1;const u=$('rLtUnit'),t=$('rLtTarget'),row=document.createElement('div');row.className='edRow3';
      row.appendChild(cell('단위',u));row.appendChild(cell('목표 <span class="fieldHint">선택</span>',t));row.appendChild(graphCell('rNumGraphA'));
      lw.innerHTML='';lw.appendChild(row);lw.insertAdjacentHTML('beforeend','<div class="edHint">그래프: 기록 화면에서 보기</div>');}
    /* 더해 가기 */
    const co=$('rCountOptions');
    if(co&&!co.__v3&&$('rCountUnit')&&$('rCountTarget')){co.__v3=1;const u=$('rCountUnit'),t=$('rCountTarget'),row=document.createElement('div');row.className='edRow3';
      row.appendChild(cell('단위',u));row.appendChild(cell('목표 <span class="fieldHint">선택</span>',t));row.appendChild(graphCell('rNumGraphB'));
      co.innerHTML='';co.appendChild(row);co.insertAdjacentHTML('beforeend','<div class="edHint">그래프: 기록 화면에서 보기</div>');}
    /* 시간 */
    const to=$('rTimeOptions');
    if(to&&!to.__v3&&$('rTarget')){to.__v3=1;const t=$('rTarget'),g=$('rShowGraph'),row=document.createElement('div');row.className='edRow73';
      row.appendChild(cell('목표 시간 <span class="fieldHint">분 · 선택</span>',t));const gc=graphCell('__tmpG');row.appendChild(gc);const box=gc.querySelector('.edGBox');box.innerHTML='';if(g)box.appendChild(g);
      to.innerHTML='';to.appendChild(row);to.insertAdjacentHTML('beforeend','<div class="edHint">그래프: 기록 화면에서 보기</div>');}
    $('rNumGraphRow')?.classList.add('edGone');
    /* 잠시 쉬기: ▾ */
    const p=$('rPauseUntil');if(p&&!p.parentElement.classList.contains('edDate')){const w=document.createElement('span');w.className='edDate';p.before(w);w.appendChild(p);}
  }
  /* 두 칸(한 번 재기·더해 가기)의 그래프 체크는 같은 값 */
  function syncFrom(src){const v=src.checked;['rNumGraphA','rNumGraphB','rNumGraph'].forEach(i=>{const e=$(i);if(e&&e!==src)e.checked=v;});}
  document.addEventListener('change',e=>{if(e.target&&/^rNumGraph[AB]?$/.test(e.target.id))syncFrom(e.target);},true);
  const om=openRoutineModal;
  openRoutineModal=function(id){const r=om.apply(this,arguments);const go=()=>{try{build();const ng=$('rNumGraph');if(ng)syncFrom(ng);}catch(e){console.warn(e);}};setTimeout(go,60);setTimeout(go,300);return r;};
})();

/* 일상 루틴 창 4 (2026-12-01): 그래프 20%(설명은 체크 옆), 반복·잠시 쉬기 같은 너비, '식사 기록에 넣기',
   메모의 세부 = 한 줄 메모 · 여러 개 고르기 · 골라서 적기 + 함께 적기(언제 · 어디서 · 누구랑) → 기록 틀을 만들어 줌 */
(function(){
  const $=id=>document.getElementById(id);
  function tidy(){
    document.querySelectorAll('#routineModal .edG .edGBox').forEach(b=>{if(!b.querySelector('.edGT')){const s=document.createElement('span');s.className='edGT';s.textContent='기록 화면';b.appendChild(s);}});
    ['rLtUnitWrap','rCountOptions','rTimeOptions'].forEach(id=>$(id)?.querySelectorAll(':scope>.edHint').forEach(h=>h.remove()));
    const pw=$('rPauseWrap'),lb=pw&&pw.querySelector(':scope>label');if(lb&&!lb.__v4){lb.__v4=1;lb.innerHTML='잠시 쉬기 <span class="fieldHint">이 날까지</span>';}
    const ml=$('rIsMeal')?.closest('label');if(ml&&ml.lastChild&&ml.lastChild.nodeType===3)ml.lastChild.textContent='식사 기록에 넣기';
  }
  /* --- 메모 세부 --- */
  const MT=[['free','한 줄 메모','자유롭게 적어요'],['list','여러 개 고르기','적었던 것을 칩으로 담아요'],['kind','골라서 적기','하나 고르고 내용을 적어요']];
  const TG=[['when','언제'],['where','어디서'],['who','누구랑']];
  let MS=null;
  const isWhere=f=>f.type==='pick'&&/어디서|장소/.test(f.label||'');
  function infer(rid){
    const s={k:'free',when:false,where:false,who:false,dirty:false,custom:false};const t=rid&&tplGet(rid);if(!t)return s;
    const fs=t.fields.filter(f=>f.type!=='bar');s.when=fs.some(f=>f.type==='time');s.who=fs.some(f=>f.type==='people');s.where=fs.some(isWhere);
    const core=fs.filter(f=>!(f.type==='time'||f.type==='people'||isWhere(f)));
    if(core.length===1&&core[0].type==='text')s.k='free';else if(core.length===1&&core[0].type==='multi')s.k='list';
    else if(core.length===2&&core[0].type==='pick'&&/^(multi|text)$/.test(core[1].type))s.k='kind';else s.custom=true;
    return s;
  }
  function fieldsOf(s){
    const g=[];if(s.k==='kind')g.push({type:'pick',label:'종류'});if(s.when)g.push({type:'time',label:'언제'});if(s.where)g.push({type:'pick',label:'어디서'});
    g.push(s.k==='free'?{type:'text',label:'메모'}:{type:'multi',label:'내용'});if(s.who)g.push({type:'people',label:'누구랑'});
    if(s.k==='free'&&!s.when&&!s.where&&!s.who)return null;
    const out=[];g.forEach((f,i)=>{if(i)out.push({type:'bar'});out.push(f);});return {fields:out};
  }
  function memoHtml(){
    if(!MS)MS=infer($('rId')?.value||'');
    return `<div class="mtBox"><div class="mtSec">세부</div><div class="rmSubs mtSubs">${MT.map(([k,n,d])=>`<button type="button" class="rmS${!MS.custom&&MS.k===k?' on':''}" onclick="mtPick('${k}')"><span class="rmR"></span><span class="rmT"><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>
      <div class="mtSec">함께 적기</div><div class="mtTg">${TG.map(([k,n])=>`<button type="button" class="${MS[k]?'on':''}" onclick="mtTog('${k}')">${n}</button>`).join('')}</div>
      ${MS.custom?'<div class="edHint">직접 만든 기록 틀을 쓰고 있어요. 위에서 고르면 바뀌어요.</div>':''}</div>`;
  }
  window.mtPick=k=>{if(!MS)return;MS.k=k;MS.custom=false;MS.dirty=true;rmRender();};
  window.mtTog=k=>{if(!MS)return;MS[k]=!MS[k];if(MS.custom){MS.custom=false;}MS.dirty=true;rmRender();};
  const rh=rmHtml;rmHtml=function(){let h=rh.apply(this,arguments);try{if(RMS&&RMS.cat==='rt'&&RMS.m==='memo'&&RMS.box==='rmBoxRt')h+=memoHtml();}catch(e){}return h;};
  const om=openRoutineModal;
  openRoutineModal=function(id){MS=null;const r=om.apply(this,arguments);setTimeout(tidy,80);setTimeout(()=>{tidy();try{if(RMS&&RMS.m==='memo')rmRender();}catch(e){}},320);return r;};
  const sv=saveRoutineFromModal;
  saveRoutineFromModal=function(){
    const editId=$('rId')?.value||'',before=new Set(loadLifeRoutines().map(x=>x.id)),memo=$('rType')?.value==='free',st=MS;
    const r=sv.apply(this,arguments);
    try{if(memo&&st&&st.dirty){const L=loadLifeRoutines(),t=editId?L.find(x=>x.id===editId):L.find(x=>!before.has(x.id));if(t)tplSet(t.id,fieldsOf(st));}}catch(e){}
    return r;
  };
  try{const rr=rmRender;rmRender=function(){const r=rr.apply(this,arguments);try{tidy();}catch(e){}return r;};}catch(e){}
})();

/* 메모 기록 다시 (2026-12-01): 태그 기록 · 항목별 기록 · 자유 기록 + 함께 적기(언제 · 어디서 · 누구랑)
   입력 창은 메모 칸 먼저, 함께 적기 칸은 고른 것만 · 펼친 채로 · 작게, 언제는 시작 시각 하나
   캘린더: 왼쪽 '메모 | 메모 with 누구랑', 오른쪽 '장소 | 시간' · 기록 틀 만들기 창도 같은 방식 */
(function(){
  const $=id=>document.getElementById(id);
  const KINDS=[['tag','태그 기록','여러 개 골라 담기'],['item','항목별 기록','항목을 고른 뒤 골라 담기'],['free','자유 기록','원하는 내용을 자유롭게']];
  const WITH=[['when','언제'],['where','어디서'],['who','누구랑']];
  const isWhere=f=>f.type==='pick'&&/어디서|장소/.test(f.label||'');
  window.mtInfer=function(t){
    const s={k:'free',when:false,where:false,who:false,custom:false};if(!t)return s;
    if(t.m){s.k=t.mk||'free';s.when=!!t.mw;s.where=!!t.mp;s.who=!!t.mh;return s;}
    const fs=t.fields.filter(f=>f.type!=='bar');s.when=fs.some(f=>f.type==='time');s.who=fs.some(f=>f.type==='people');s.where=fs.some(isWhere);
    const core=fs.filter(f=>!(f.type==='time'||f.type==='people'||isWhere(f)));
    if(core.length===1&&core[0].type==='text')s.k='free';else if(core.length===1&&core[0].type==='multi')s.k='tag';
    else if(core.length===2&&core[0].type==='pick'&&/^(multi|text)$/.test(core[1].type))s.k='item';else s.custom=true;
    return s;
  };
  
  /* 캘린더에 보일 모양 */
  
  /* 일상 루틴 창의 메모 세부: 새 이름 · 순서 */
  const MT_OLD=window.mtPick;
  let S=null;
  function sheetState(){const rid=$('rId')?.value||'';if(!S)S=Object.assign(mtInfer(rid&&tplGet(rid)),{dirty:false});return S;}
  function memoHtml2(){
    const s=sheetState();
    return `<div class="mtBox"><div class="mtSec">세부</div><div class="rmSubs mtSubs">${KINDS.map(([k,n,d])=>`<button type="button" class="rmS${!s.custom&&s.k===k?' on':''}" onclick="mtPick2('${k}')"><span class="rmR"></span><span class="rmT"><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>
      <div class="mtSec">함께 적기</div><div class="mtTg">${WITH.map(([k,n])=>`<button type="button" class="${s[k]?'on':''}" onclick="mtTog2('${k}')">${n}</button>`).join('')}</div>
      ${s.custom?'<div class="edHint">직접 만든 기록 틀을 쓰고 있어요. 위에서 고르면 바뀌어요.</div>':''}</div>`;
  }
  window.mtPick2=k=>{const s=sheetState();s.k=k;s.custom=false;s.dirty=true;rmRender();};
  window.mtTog2=k=>{const s=sheetState();s[k]=!s[k];s.custom=false;s.dirty=true;rmRender();};
  const rh=rmHtml;rmHtml=function(){let h=rh.apply(this,arguments);try{if(RMS&&RMS.cat==='rt'&&RMS.m==='memo'&&RMS.box==='rmBoxRt'){h=h.replace(/<div class="mtBox">[\s\S]*$/,'');h+=memoHtml2();}}catch(e){}return h;};
  /* 다시 그릴 때 화면이 맨 위로 올라가지 않게 */
  const rr=rmRender;rmRender=function(){
    const box=(typeof RMS!=='undefined'&&RMS&&$(RMS.box))||null;const keep=[];let p=box&&box.parentElement;while(p&&p!==document.body){if(p.scrollTop>0)keep.push([p,p.scrollTop]);p=p.parentElement;}
    const r=rr.apply(this,arguments);keep.forEach(([e,y])=>{e.scrollTop=y;});requestAnimationFrame(()=>keep.forEach(([e,y])=>{e.scrollTop=y;}));return r;};
  const om=openRoutineModal;openRoutineModal=function(){S=null;return om.apply(this,arguments);};
  const sv=saveRoutineFromModal;saveRoutineFromModal=function(){
    const editId=$('rId')?.value||'',before=new Set(loadLifeRoutines().map(x=>x.id)),memo=$('rType')?.value==='free',st=S;
    const r=sv.apply(this,arguments);
    try{if(memo&&st&&st.dirty){const L=loadLifeRoutines(),t=editId?L.find(x=>x.id===editId):L.find(x=>!before.has(x.id));if(t)tplSet(t.id,mtFields(st));}}catch(e){}
    return r;};
  /* 기록 창: 이 방식으로 만든 틀은 작게, 접지 않고 */
  const tr=tplRender;tplRender=function(){const r=tr.apply(this,arguments);try{const box=document.querySelector('#routineInputWrap .tplBox')||document.querySelector('.tplBox');if(box&&tplS&&tplS.tpl&&tplS.tpl.m){box.classList.add('tplCompact');box.querySelectorAll('.ipFold').forEach(x=>x.classList.remove('ipFold'));const mb=document.querySelector('#routineInputSheet .ipMore');mb&&mb.remove();}}catch(e){}return r;};
  /* 캘린더: 왼쪽 · 오른쪽 */
  const rc=renderCalendarDetail;renderCalendarDetail=function(k){const r=rc.apply(this,arguments);try{fixCal(k);}catch(e){}return r;};
  function fixCal(k){
    const root=$('calendarDetail');if(!root)return;
    (loadLifeLogs()[k]||[]).forEach(l=>{const t=tplGet(l.routineId);if(!t||!t.m)return;try{if(isMealFreeRoutine(loadLifeRoutines().find(x=>x.id===l.routineId)))return;}catch(e){}const raw=String(l.memo||'').trim();if(!raw)return;const f=mtFormat(t,raw);
      const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const hits=[];while(w.nextNode()){if(w.currentNode.nodeValue.includes(raw))hits.push(w.currentNode);}
      hits.forEach(n=>{const sp=document.createElement('span');sp.className='mtCal';sp.innerHTML=`<span class="mtL">${escapeLife(f.left)}</span>${f.right?`<span class="mtR">${escapeLife(f.right)}</span>`:''}`;
        const parts=n.nodeValue.split(raw);const frag=document.createDocumentFragment();parts.forEach((p,i)=>{if(p)frag.appendChild(document.createTextNode(p));if(i<parts.length-1)frag.appendChild(sp.cloneNode(true));});n.replaceWith(frag);});});
  }
  /* 기록 틀 만들기 창: 같은 방식 (칸 직접 고치기는 작게) */
  const te=tplEdit;window.tplEditAdvanced=te;
  tplEdit=function(rid){
    const cur=tplGet(rid),s=Object.assign(mtInfer(cur),{});
    let el=$('mtEdSheet');if(!el){el=document.createElement('div');el.id='mtEdSheet';el.className='routineActionOverlay';document.body.appendChild(el);el.onclick=e=>{if(e.target===el)el.remove();};}
    const draw=()=>{el.innerHTML=`<div class="routineInputCard mtEdCard" role="dialog" aria-modal="true"><div class="routineActionTitle">기록 틀</div>
      <div class="mtSec" style="margin-top:4px">세부</div><div class="rmSubs mtSubs">${KINDS.map(([k,n,d])=>`<button type="button" class="rmS${!s.custom&&s.k===k?' on':''}" data-k="${k}"><span class="rmR"></span><span class="rmT"><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>
      <div class="mtSec">함께 적기</div><div class="mtTg">${WITH.map(([k,n])=>`<button type="button" class="${s[k]?'on':''}" data-w="${k}">${n}</button>`).join('')}</div>
      ${s.custom?'<div class="edHint">직접 만든 기록 틀이에요. 위에서 고르면 바뀌어요.</div>':''}
      <button type="button" class="mtAdv">칸 직접 고치기 ›</button>
      <div class="routineInputActions"><button type="button" class="mtNo">취소</button><button type="button" class="primary mtOk">저장</button></div></div>`;
      el.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{s.k=b.dataset.k;s.custom=false;draw();});
      el.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{s[b.dataset.w]=!s[b.dataset.w];s.custom=false;draw();});
      el.querySelector('.mtNo').onclick=()=>el.remove();
      el.querySelector('.mtAdv').onclick=()=>{el.remove();te(rid);};
      el.querySelector('.mtOk').onclick=()=>{if(!s.custom)tplSet(rid,mtFields(s));el.remove();try{tplMount(rid);}catch(e){}};};
    draw();
  };
})();

/* 메모 기록 틀(m:1) 저장 모양: '메모 with 누구 | 장소 | 19:00' — 빈 칸이 있어도 섞이지 않게 */
(function(){
  const idx=(t,l)=>t.fields.findIndex(f=>f.label===l);
  const P=tplParse,C=tplCompose;
  tplParse=function(t,text){
    if(!t||!t.m)return P.apply(this,arguments);
    const v={};t.fields.forEach((f,i)=>{if(f.type==='multi'||f.type==='people'||f.type==='time')v[i]=[];else if(f.type!=='bar')v[i]='';});
    const segs=String(text||'').split(/\s*\|\s*/);let core=segs.shift()||'';
    const who=[];const grab=s=>{const m=s.match(/(?:^|\s+)with\s+(.+)$/i);if(m){who.push(...m[1].split(/\s*[·,]\s*/).filter(Boolean));return s.slice(0,m.index);}return s;};
    core=grab(core).trim();
    segs.forEach(s=>{s=grab(s).trim();if(!s)return;const tm=s.match(/^(\d{1,2}:\d{2})(?:\s*[-~]\s*\d{1,2}:\d{2})?$/);
      if(tm&&idx(t,'언제')>=0)v[idx(t,'언제')]=[tm[1].padStart(5,'0')];else if(idx(t,'어디서')>=0)v[idx(t,'어디서')]=s;else core=(core+' '+s).trim();});
    if(idx(t,'누구랑')>=0)v[idx(t,'누구랑')]=who;
    if(t.mk==='tag')v[idx(t,'태그')]=core.split(/\s*·\s*/).filter(Boolean);
    else if(t.mk==='item'){const m=core.match(/^(\S+)\s*(.*)$/)||[];v[idx(t,'항목')]=m[1]||'';v[idx(t,'내용')]=(m[2]||'').split(/\s*·\s*/).filter(Boolean);}
    else v[idx(t,'메모')]=core;
    return v;
  };
  tplCompose=function(t,vals){
    if(!t||!t.m)return C.apply(this,arguments);
    const g=l=>{const i=idx(t,l);return i<0?undefined:vals[i];},arr=x=>(Array.isArray(x)?x:(x?[x]:[])).map(s=>String(s).trim()).filter(Boolean);
    let core='';
    if(t.mk==='tag')core=arr(g('태그')).join(' · ');
    else if(t.mk==='item'){const a=String(g('항목')||'').trim().replace(/\s+/g,'_'),b=arr(g('내용')).join(' · ');core=[a,b].filter(Boolean).join(' ');}
    else core=String(g('메모')||'').trim();
    const who=arr(g('누구랑'));if(who.length)core=(core?core+' ':'')+'with '+who.join(' · ');
    const tm=arr(g('언제')).map(x=>(x.match(/\d{1,2}:\d{2}/)||[''])[0]).filter(Boolean)[0]||'';
    return [core,String(g('어디서')||'').trim(),tm].filter(Boolean).join(' | ');
  };
  mtFields=function(s){
    if(s.k==='free'&&!s.when&&!s.where&&!s.who)return null;
    const f=[];
    if(s.k==='tag')f.push({type:'multi',label:'태그'});
    else if(s.k==='item')f.push({type:'pick',label:'항목'},{type:'multi',label:'내용'});
    else f.push({type:'text',label:'메모'});
    if(s.when)f.push({type:'time',label:'언제',one:true});
    if(s.where)f.push({type:'pick',label:'어디서'});
    if(s.who)f.push({type:'people',label:'누구랑'});
    return {fields:f,m:1,mk:s.k,mw:s.when?1:0,mp:s.where?1:0,mh:s.who?1:0};
  };
  mtFormat=function(t,raw){
    const v=tplParse(t,raw),g=l=>{const i=idx(t,l);return i<0?undefined:v[i];},arr=x=>Array.isArray(x)?x.filter(Boolean):(x?[String(x)]:[]);
    let left='';
    if(t.mk==='tag')left=arr(g('태그')).join(' · ');
    else if(t.mk==='item'){const a=String(g('항목')||'').replace(/_/g,' ').trim(),b=arr(g('내용')).join(' · ');left=[a,b].filter(Boolean).join(' | ');}
    else left=String(g('메모')||'').trim();
    const who=arr(g('누구랑'));if(who.length)left=(left?left+' ':'')+'with '+who.join(', ');
    const right=[String(g('어디서')||'').trim(),arr(g('언제'))[0]||''].filter(Boolean).join(' | ');
    return {left,right};
  };
})();


/* 메모 기록 틀: 언제 · 어디서 한 줄 + 루틴 목록 표시를 식사처럼 (왼쪽 메모 with 누구 / 오른쪽 장소 | 시간) */
(function(){
  const tr=tplRender;tplRender=function(){const r=tr.apply(this,arguments);try{const box=document.querySelector('.tplBox.tplCompact');if(box&&tplS&&tplS.tpl&&tplS.tpl.m){const fs=[...box.querySelectorAll(':scope>.tplF')];const lab=f=>(f.querySelector('.tplLab')?.textContent||'').trim();const w=fs.find(f=>lab(f)==='언제'),p=fs.find(f=>lab(f)==='어디서');if(w&&p){w.classList.add('tplHalf');p.classList.add('tplHalf');}}}catch(e){}return r;};
  const lm=lifeMetaHTML;lifeMetaHTML=function(r){
    try{const t=r&&tplGet(r.id);if(t&&t.m&&!isMealFreeRoutine(r)&&!timerElapsedForRoutine(r.id)){const log=getLifeDayLogs().find(x=>x.routineId===r.id);const raw=String(log?.memo||'').trim();
      if(raw){const f=mtFormat(t,raw),i=raw.split(/\s*\|\s*/),parts=f.right.split(' | ');const pl=t.mp?String(tplParse(t,raw)[t.fields.findIndex(x=>x.label==='어디서')]||'').trim():'';const tm=t.mw?((tplParse(t,raw)[t.fields.findIndex(x=>x.label==='언제')]||[])[0]||''):'';
        const right=(pl||tm)?`<span class="mealMetaR">${pl?`<span class="mealPl">${escapeLife(pl)}</span>`:''}${pl&&tm?'<span class="mealSep">|</span>':''}${tm?`<span class="mealTm">${escapeLife(tm)}</span>`:''}</span>`:'';
        return `<div class="lifeRoutineMeta mealMetaLine mtMeta"><span class="mealMetaL">${escapeLife(f.left)}</span>${right}</div>`;}}}catch(e){}
    return lm.apply(this,arguments);};
})();
