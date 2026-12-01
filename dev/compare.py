"""정리 전·후 비교 점검 (동작이 그대로인지)
사용: python3 dev/compare.py <기준 URL> <새 URL> <결과 폴더>
  예: python3 dev/compare.py http://localhost:8781/index.html http://localhost:8782/index.html /tmp/cmp
- 같은 시각(2026-12-02 10:00)·같은 테스트 데이터로 두 버전을 열어
  1) 시작 중 오류  2) 전역 함수 내용  3) 처음 화면 HTML  4) 화면·창 스크린샷(픽셀)  5) 위젯 데이터
  를 비교하고 다른 점만 적어 줌. 스크린샷은 결과 폴더에 a_*.png / b_*.png 로 남음."""
import sys, os, json, hashlib
from playwright.sync_api import sync_playwright

A, B, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)

SEED = r"""(()=>{
  localStorage.setItem('onboardingDone_v1','1');
  document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}';document.head.appendChild(st);});
})()"""

DATA = r"""(()=>{
  const L=loadLifeRoutines();const b=JSON.parse(JSON.stringify(L.find(x=>x.type==='free')||L[0]));
  const add=(o)=>L.push(Object.assign({},b,{isMeal:false,enabled:true,block:'afternoon'},o));
  add({id:'cmpTag',name:'태그메모',type:'free'});add({id:'cmpItem',name:'항목메모',type:'free'});add({id:'cmpFree',name:'자유메모',type:'free'});
  add({id:'cmpTime',name:'독서',type:'time',target:30});add({id:'cmpMeal',name:'점심',type:'free',isMeal:true});
  add({id:'cmpCnt',name:'물',type:'count',target:2000,unit:'ml',quick:[250,500]});add({id:'cmpChk',name:'영양제',type:'check'});
  saveLifeRoutines(L);
  tplSet('cmpTag',mtFields({k:'tag',when:true,where:true,who:true}));tplSet('cmpItem',mtFields({k:'item'}));
  const all=loadLifeLogs(),k=lifeLogKey();
  all[k]=(all[k]||[]).concat([{routineId:'cmpTag',completed:true,memo:'산책 with 최준 | 집 | 19:00'},{routineId:'cmpItem',completed:true,memo:'운동 스쿼트'},
    {routineId:'cmpTime',completed:true,duration:20.5},{routineId:'cmpMeal',completed:true,memo:'비빔밥',mealTime:'12:30',place:'회사'},{routineId:'cmpCnt',completed:true,value:250}]);
  saveLifeLogs(all);
  const mk=(sub,name)=>{window.__lgDirect=1;openRoutineModal(null,'afternoon');window.__lgDirect=0;rmPick('num');rmSub(sub);document.getElementById('rName').value=name;saveRoutineFromModal();return loadLifeRoutines().find(r=>r.name===name).id;};
  window.__cmpNum=mk('once','몸무게');window.__cmpMood=mk('level','컨디션');
})()"""

# (이름, 여는 JS, 찍을 곳)
TOUR = [
  ("today", "", "body"),
  ("num_first", "handleRoutineRowTap(null,__cmpNum)", "#dailyCareNumericModal .lifeSheet"),
  ("mood_first", "handleRoutineRowTap(null,__cmpMood)", "#oneOffLogModal .lifeSheet"),
  ("routine_screen", "tdsOpen('routine')", "body"),
  ("re_tag", "handleRoutineRowTap(null,'cmpTag')", "#routineActionSheet .routineActionCard"),
  ("re_time", "handleRoutineRowTap(null,'cmpTime')", "#routineActionSheet .routineActionCard"),
  ("re_meal", "handleRoutineRowTap(null,'cmpMeal')", "#routineActionSheet .routineActionCard"),
  ("first_free", "handleRoutineRowTap(null,'cmpFree')", "#routineInputSheet .routineInputCard"),
  ("cnt", "handleRoutineRowTap(null,'cmpCnt')", "#routineInputSheet .routineInputCard"),
  ("memo_tag_input", "openRoutineInputSheet({mode:'free',id:'cmpTag',title:'태그메모',hint:'',value:''})", "#routineInputSheet .routineInputCard"),
  ("tpl_edit", "tplEditAdvanced('cmpTag')", "#tplEdRoot .routineInputCard"),
  ("rt_editor_new", "window.__lgDirect=1;openRoutineModal(null,'afternoon');window.__lgDirect=0", "#routineModal .lifeSheet"),
  ("rt_editor_memo", "window.__lgDirect=1;openRoutineModal('cmpTag');window.__lgDirect=0", "#routineModal .lifeSheet"),
  ("rt_editor_time", "window.__lgDirect=1;openRoutineModal('cmpTime');window.__lgDirect=0", "#routineModal .lifeSheet"),
  ("dc_editor", "window.__lgDirect=1;openDailyCareItemEditor('water');window.__lgDirect=0", "#dailyCareItemModal .lifeSheet"),
  ("dc_sleep", "openCustomDailyCareDurationModal('sleep')", "#routineInputSheet .routineInputCard"),
  ("calendar", "lifeNavigate&&lifeNavigate('calendar')", "body"),
  ("record", "lifeNavigate&&lifeNavigate('record')", "body"),
  ("settings", "lifeNavigate&&lifeNavigate('settings')", "body"),
]

CLOSE = """try{closeRoutineInputSheet()}catch(e){};try{closeRoutineActionSheet()}catch(e){};try{tplEdClose()}catch(e){};
document.querySelectorAll('.lifeModal').forEach(m=>m.classList.add('hide'));try{tdsClose&&tdsClose()}catch(e){};
document.querySelectorAll('.tdsScreen').forEach(x=>x.classList.add('hide'));try{lifeNavigate&&lifeNavigate('today')}catch(e){}"""

def run(url, tag):
    res = {"errors": [], "shots": {}}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1)
        ctx.add_init_script(SEED)
        pg = ctx.new_page()
        pg.clock.set_fixed_time("2026-12-02T10:00:00+09:00")
        pg.on('pageerror', lambda e: res["errors"].append(str(e)[:300]))
        pg.goto(url); pg.wait_for_timeout(1800)
        res["globals"] = pg.evaluate("""(()=>{const o={};for(const k of Object.getOwnPropertyNames(window)){let v;try{v=window[k];}catch(e){continue;}
          if(typeof v==='function'&&!/\\[native code\\]/.test(Function.prototype.toString.call(v)))o[k]=Function.prototype.toString.call(v);}return o;})()""")
        res["dom0"] = pg.evaluate("(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('script,style,link').forEach(x=>x.remove());return c.innerHTML.replace(/\\s+/g,' ');})()")
        pg.evaluate(DATA); pg.evaluate("try{renderLifeGuide()}catch(e){}"); pg.wait_for_timeout(300)
        try: res["widget"] = pg.evaluate("JSON.stringify(typeof lgWidgetData==='function'?lgWidgetData():null)")
        except Exception as e: res["widget"] = "ERR " + str(e)[:100]
        for name, js, sel in TOUR:
            try:
                pg.evaluate(CLOSE); pg.wait_for_timeout(150)
                if js: pg.evaluate(js)
                pg.wait_for_timeout(600); pg.evaluate('document.activeElement&&document.activeElement.blur&&document.activeElement.blur()'); pg.wait_for_timeout(100)
                el = pg.query_selector(sel)
                path = f"{OUT}/{tag}_{name}.png"
                if el and el.is_visible():
                    (el.screenshot(path=path) if sel != 'body' else pg.screenshot(path=path))
                    res["shots"][name] = hashlib.md5(open(path, 'rb').read()).hexdigest()
                else:
                    res["shots"][name] = "missing"
            except Exception as e:
                res["shots"][name] = "ERR " + str(e)[:120]
        b.close()
    return res

ra, rb = run(A, 'a'), run(B, 'b')
diff = []
if ra["errors"] != rb["errors"]: diff.append(f"시작 오류 다름\n  A:{ra['errors']}\n  B:{rb['errors']}")
ga, gb = ra["globals"], rb["globals"]
only_a = sorted(set(ga) - set(gb)); only_b = sorted(set(gb) - set(ga))
changed = sorted(k for k in set(ga) & set(gb) if ga[k] != gb[k])
if only_a: diff.append(f"A에만 있는 전역 함수 {len(only_a)}: {only_a[:30]}")
if only_b: diff.append(f"B에만 있는 전역 함수 {len(only_b)}: {only_b[:30]}")
if changed: diff.append(f"내용이 다른 전역 함수 {len(changed)}: {changed[:40]}")
if ra["dom0"] != rb["dom0"]: diff.append("처음 화면 HTML 다름")
import re as _re
_n=lambda w:_re.sub(r'life_\d+_[a-z0-9]{4}','life_ID',w or '')
if _n(ra["widget"]) != _n(rb["widget"]): diff.append("위젯 데이터 다름")
from PIL import Image, ImageChops
def px(k):
    try:
        a=Image.open(f"{OUT}/a_{k}.png").convert('RGB'); b=Image.open(f"{OUT}/b_{k}.png").convert('RGB')
        if a.size!=b.size: return 10**9
        d=ImageChops.difference(a,b).convert('L').point(lambda v:255 if v>40 else 0)
        return sum(1 for v in d.getdata() if v)
    except Exception: return 10**9
for k in ra["shots"]:
    if ra["shots"][k] != rb["shots"].get(k):
        n = px(k)
        if n >= 50: diff.append(f"화면 다름: {k} (다른 점 {n if n<10**9 else '크기·없음'}개)")
json.dump({"changed": changed, "only_a": only_a, "only_b": only_b}, open(f"{OUT}/globals.json", "w"), ensure_ascii=False, indent=1)
print("A 오류:", ra["errors"][:3]); print("B 오류:", rb["errors"][:3])
print("같음" if not diff else "\n".join(diff))
