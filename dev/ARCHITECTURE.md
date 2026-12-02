# 코드 구조와 작업 방식 (2026-12-02 정리)

> routine-check(개인용 PWA)는 `js/a.js` 하나 + `js/input.js`. 나머지 규칙·도구는 logonly와 같음. 자세한 인수인계는 logonly 저장소 `dev/HANDOFF.md`.

## 파일
| 파일 | 내용 |
|---|---|
| `index.html` | 화면 뼈대(HTML)와 시작용 작은 스크립트(화면 모드 · 저장 공간 지킴이 · 시작 오류 알림)만 |
| `css/base.css` | 기본 스타일 (예전 첫 번째 `<style>`) |
| `css/app.css` | 뒤에 덧붙인 스타일 (예전 두 번째 `<style>`) |
| `css/input.css` | 입력창 · 기록 창 · 다시 눌렀을 때 창 (영역 파일) |
| `js/core.js` | 맨 먼저: 감싸기 정리 도우미 `lgBase · lgWrap · lgOn · lgWrapAny` (+ `lgStep · lgRun`) |
| `js/calendar.js` | 캘린더 영역: `renderLifeCalendar` · `renderCalendarDetail` 기본 + 감싸기 |
| `js/record.js` | RECORD 영역: `renderRecordDashboard` 기본 + 감싸기 |
| `js/input-base.js` | 입력창 영역 기본: `openRoutineModal` · `saveRoutineFromModal` · `openRoutineInputSheet` · `saveRoutineInputSheet` · `tplRender` · `handleRoutineRowTap` · `toggleLifeRoutine` · `lifeMetaHTML` |
| `js/routine.js` | 오늘 화면 루틴 목록: `renderLifeGuide` 기본 + 감싸기 |
| `js/a.js` | 기본 앱 + 뒤에 덧붙인 수정 (routine-check는 b.js 없이 여기 다 있음) |
| `js/input.js` | 입력창 영역 이번 수정 (메모 틀 · 숫자 · 누적 · 다시 눌렀을 때 창 · 삭제 확인 · 드롭박스) |

불러오는 순서: `core → calendar → record → input-base → routine → a → input`.
`sw.js`의 ASSETS, `native/copy-web.js`(css·js 폴더 통째로), 빌드 트리거(`css/** js/**`)에 반영되어 있음.

## 꼭 지킬 것
1. **한 스크립트 파일을 중간에서 자르지 않기.** 한 파일 안에서는 `function X(){}` 가 맨 위로 끌어올려져서,
   앞쪽 코드가 불러오는 중에 뒤쪽 함수를 부름. 자르면 그게 깨짐 (a.js를 잘랐을 때 실제로 깨졌음).
   파일 경계를 바꿀 땐 `node dev/jscheck.js js/*.js` + `dev/compare.py` 둘 다.
2. **영역 함수는 '기본 + 번호 붙은 감싸기'로 되어 있다.** (`js/core.js`)
   - `lgBase('F', 기본)` · `lgWrap('F', 번호, 앞함수=>새함수)` — 번호 = 불러오는 순서×100000 + 예전 줄. 번호 순서로 감쌈.
   - 영역 파일로 옮긴 감싸기는 꺼진 채 등록되고, 예전 그 자리에 남은 한 줄 `lgOn('F', 번호)` 가 실행될 때 켜짐
     → 불러오는 도중 먼저 그려지는 화면도 예전과 똑같음. (`lgOn` 줄은 지우지 말 것)
   - 그 자리 지역 변수를 쓰는 감싸기는 a.js/b.js/input.js 에 `lgWrap(…)` 으로 남아 있음.
   - 이름(문자열)으로 여러 함수를 감싸는 곳은 `lgWrapAny('F', 앞함수=>새함수)` — 그 시점 켜진 것 바로 다음에 끼움.
   - 영역을 고칠 땐: 영역 파일의 해당 감싸기를 직접 고치거나, 맨 뒤 번호(예: 9000000)로 `lgWrap` 하나 추가.
     지금 어떤 감싸기가 있는지: 브라우저 콘솔에서 `LG_WRAPS['F'].list`.
   - 아직 안 모은 함수를 모을 땐 `node dev/wraps.js F js/<영역>.js --dry` 로 보고, `--dry` 빼고 실행 → compare.py.
3. **시키지 않은 화면은 바꾸지 않기.** 공통 창(`showRoutineActionSheet`, `openRoutineInputSheet`)을 고칠 땐
   어떤 경우에만 바꾸는지 조건을 둔다 (예: `window.__reTap` = 오늘 기록이 있는 일상 루틴을 다시 누를 때만).
4. 바꾼 뒤엔 `dev/compare.py`로 '바꾸려던 화면만 다른지' 확인.

## 도구 (dev/)
| 도구 | 쓰임 |
|---|---|
| `compare.py <기준URL> <새URL> <폴더>` | 같은 시각·같은 데이터로 두 버전을 열어 시작 오류 · 전역 함수 · 처음 HTML · 위젯 데이터 · 화면 19곳(픽셀) 비교 |
| `jscheck.js js/*.js` | 앞 파일이 불러오는 중에 뒤 파일 함수를 부르는지 |
| `deadfn.js js/*.js` | 뒤에서 통째로 다시 정의되어 안 쓰이는 함수 후보 (`deadfn-keep.json` 은 제외: 불러오는 중에 쓰이거나 앱에서만 다시 정의되는 것) |
| `map.py` | `dev/CODEMAP.md` (영역별 머리말 위치 + 겹친 층 많은 함수) |
| `apply.py <저장소> <js|-> [css] [--to 영역]` | 수정 덩어리를 영역 파일 끝에 붙임 (기본 input). 새 영역이면 파일 만들고 index.html·sw.js 등록 |
| `check.sh <저장소>` | 문법 검사 (index.html 안 스크립트 + js/*.js) |
| `wraps.js F js/영역.js [--dry]` | 겹친 함수 F 를 '기본 + 번호 감싸기'로 바꿈 (모양 상관없이 몸통 그대로 옮김). 이름 문자열로 감싸는 곳이 있으면 멈추고 알려 줌 |
| `steps.js` · `blocks.js` · `gather.py` | 예전 방식 도구(단계형 바꾸기 · 구역 분석). 지금은 wraps.js 를 씀 |
| `split.py` | index.html → css/·js/ 나누기 (이미 함. 다시 쓸 일 거의 없음) |
| `srv.sh` | 8771=logonly, 8772=routine-check 로컬 서버 |
`acorn` 필요: `npm i -g acorn` 또는 `NODE_PATH=…/node_modules`.

## 이번 점검 결과
- 한 파일 22,000줄 → 위 7개 파일. 동작은 정리 전과 같음(비교 도구로 확인).
- 뒤에서 통째로 다시 정의되어 안 쓰이던 함수 50개(약 390줄) 지움 (routine-check 47개).
- 입력창 영역: 이번에 덧붙인 8개 수정을 `js/input.js`·`css/input.css` 로 모으고,
  뒤에서 대체된 것(칸 고치기 창 첫 판, 빠른 버튼 첫 판, 시작~끝 이름 칸, 목표 문구 첫 판, 시작~끝 창 첫 판, 두 단계 '다시 눌렀을 때' 정리) 지움.
- 겹친 층이 많은 곳(고칠 때 먼저 모을 곳): 루틴 목록 그리기 22층, 캘린더 상세 18층, 일상 루틴 편집 창 16층, 화면 이동 15층,
  퀵로그 11층, 캘린더 11층, 데일리케어 10층, RECORD 그래프 10층, 위젯 데이터 9층.

## 영역 모으기 (2026-12-02 2차)
- 모은 함수: 캘린더 `renderLifeCalendar` · `renderCalendarDetail`, RECORD `renderRecordDashboard`, 루틴 목록 `renderLifeGuide`(21층),
  입력창 `openRoutineModal`(15층) · `saveRoutineFromModal` · `openRoutineInputSheet` · `saveRoutineInputSheet` · `tplRender` · `handleRoutineRowTap` · `toggleLifeRoutine` · `lifeMetaHTML`.
- 확인: compare.py(오류 · 전역 함수 · 처음 HTML · 위젯 · 화면 19곳) + 캘린더 4날짜·필터·검색 HTML + 루틴 전부의 편집 창 · 처음 누름 · 다시 누름 창 · 저장 결과 모두 같음.
- 남은 겹친 함수(필요할 때 wraps.js 로): `rmRender`(편집 창 안쪽), `tplParse` · `tplCompose`, 화면 이동, 퀵로그, 데일리케어 편집 창(`openDailyCareItemEditor`).

## 앞으로 영역별 순서 (사용자 계획)
1. 입력창 통합 · 입력 방식별 특성화 → `js/input-base.js`(기본) + `js/input.js`(이번 수정) · `css/input.css`
2. 기록값 그래프 → `js/record.js`
3. 루틴 캘린더 · 일정 캘린더 → `js/calendar.js`
4. 위젯 → routine-check 엔 위젯 없음 (로그온리만)
