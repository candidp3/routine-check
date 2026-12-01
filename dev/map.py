"""코드 지도 만들기 → dev/CODEMAP.md
사용: python3 dev/map.py   (저장소 폴더에서)
- js/*.js 의 '/* =====' 머리말을 영역별로 모으고, 여러 번 다시 정의된 주요 함수(겹친 층 수)를 적음"""
import re, os, glob, collections
AREAS = [  # 위에서부터 먼저 맞는 영역으로 (구체적인 것부터)
  ('위젯', r'위젯|widget|알림바'),
  ('데일리케어', r'데일리케어|DAILY CARE|수면|단백질|체중|생리|PERIOD'),
  ('퀵로그 · 숨참기', r'QUICK LOG|퀵로그|단발성|숨참기|프리다이빙|간식|스낵'),
  ('캘린더 · 일정', r'캘린더|CALENDAR|일정|달력'),
  ('그래프 · RECORD', r'그래프|RECORD|차트|chart|graph|통계'),
  ('책 · 취미 · 프로젝트 · 노트', r'책|BOOK|독서|HOBBY|취미|프로젝트|PROJECT|NOTE|사진'),
  ('설정 · 백업 · 테마 · 앱', r'설정|백업|테마|안드로이드|온보딩|첫 실행|판매|저장 공간|화면 표시|글자|backup|dialog'),
  ('입력창 · 기록 창', r'입력|기록 창|기록창|틀|메모|tpl|다시 눌렀|팝업|시트|sheet|드롭박스|수치|단계|누적|시작~끝|빠른 버튼|편집'),
  ('일상 루틴 · 프리타임 · TODAY', r'루틴|ROUTINE|프리타임|FREE TIME|시간대|BLOCK|체크|타이머|TODAY|식사'),
]
rows = collections.OrderedDict((a, []) for a, _ in AREAS); rows['기타'] = []
for f in sorted(glob.glob('js/*.js')):
    L = open(f, encoding='utf8').read().split('\n')
    for i, l in enumerate(L, 1):
        m = re.match(r'^\s*/\* =====\s*(.*?)(?:=====\s*\*/|$)', l)
        if not m: continue
        t = m.group(1).strip().rstrip('=').strip()
        if not t and i < len(L): t = L[i].strip().strip('*/= ').strip()  # 머리말이 다음 줄에 있는 경우
        if not t: continue
        area = next((a for a, p in AREAS if re.search(p, t, re.I)), '기타')
        rows[area].append(f'- `{f}:{i}` {t}')
src = {f: open(f, encoding='utf8').read() for f in glob.glob('js/*.js')}
names = collections.Counter()
for f, s in src.items():
    for n in re.findall(r'(?<![\w.$])([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function\b', s): names[n] += 1
    for n in re.findall(r'^function\s+([A-Za-z_$][\w$]*)', s, re.M): names[n] += 1
out = ['# 코드 지도 (자동 생성: python3 dev/map.py)', '',
       '영역별로 머리말(/* ===== … */)이 있는 곳. 같은 영역이 여러 파일·여러 곳에 흩어져 있으면 그 영역을 고치기 전에 한 파일로 모음(→ ARCHITECTURE.md).', '']
out.append('## 여러 번 다시 정의된 함수 (층이 많을수록 고칠 때 조심)')
for n, c in names.most_common(30):
    if c >= 3: out.append(f'- `{n}` {c}층')
out.append('')
for a, lst in rows.items():
    out.append(f'## {a} ({len(lst)})'); out += lst; out.append('')
open('dev/CODEMAP.md', 'w', encoding='utf8').write('\n'.join(out))
print('dev/CODEMAP.md', sum(len(v) for v in rows.values()), '곳')
