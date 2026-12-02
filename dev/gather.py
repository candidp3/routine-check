"""영역 덩어리를 영역 파일로 옮기기 (원래 순서 그대로, 옮겨도 동작이 같을 때만)
사용: python3 dev/gather.py <영역> "<머리말 정규식>" [--names "<함수 이름 정규식>"] [--dry]
  예: python3 dev/gather.py widget "위젯|widget" --names "^lgWidget|Widget"
- js/ 의 맨 위 덩어리를 머리말(/* ===== … */) 단위 '구역'으로 나누고, 머리말이 정규식에 맞거나
  --names 에 맞는 전역 함수를 다시 정의하는 구역을 고름.
- 옮길 수 있는 조건(남는 코드에 영향 없음):
  · 그 구역보다 뒤에 남는 코드가 그 구역이 정의/감싸는 함수를 다시 감싸거나 붙잡지(값으로 읽지) 않음
  · 그 구역이 불러오는 중에 붙잡는 함수를 뒤에 남는 코드가 다시 정의하지 않음
  · (불러오는 중에 '부르기만' 하는 건 막지 않음 — 다시 그리기 등. 차이는 compare.py 로 확인)
  · 앞에 남는 코드가 그 구역의 function 선언(끌어올림)을 불러오는 중에 쓰지 않음
- 옮긴 구역은 js/<영역>.js 끝에 원래 순서대로 붙고, index.html·sw.js 에 등록(맨 뒤에 불러옴).
- 옮긴 뒤 꼭 dev/compare.py 로 확인. 문제 구역은 --skip "줄번호들" 로 빼고 다시."""
import sys, os, re, json, subprocess
area, hre = sys.argv[1], sys.argv[2]
nre = sys.argv[sys.argv.index('--names') + 1] if '--names' in sys.argv else None
dry = '--dry' in sys.argv
skip = set(sys.argv[sys.argv.index('--skip') + 1].split(',')) if '--skip' in sys.argv else set()
idx = open('index.html', encoding='utf8').read()
order = re.findall(r'<script src="(js/[^"]+)"></script>', idx)
target = f'js/{area}.js'
srcs = [f for f in order if f != target]
B = json.loads(subprocess.run(['node', 'dev/blocks.js', *srcs], capture_output=True, text=True, check=True).stdout)
text = {f: open(f, encoding='utf8').read().split('\n') for f in srcs}
HDR = re.compile(r'^/\* =====\s*(.*?)(?:=====\s*\*/|$)')
# 구역 나누기
secs = []  # {file, s, e, title, stmts:[...]}
for f in srcs:
    L = text[f]; heads = [i + 1 for i, l in enumerate(L) if HDR.match(l)]
    bounds = [1] + heads + [len(L) + 1]
    bounds = sorted(set(bounds))
    for a, b in zip(bounds, bounds[1:]):
        t = ''
        if HDR.match(L[a - 1]):
            m = HDR.match(L[a - 1]); t = m.group(1).strip().rstrip('=').strip() or (L[a].strip() if a < len(L) else '')
        st = [x for x in B[f] if x['s'] >= a and x['s'] < b]
        secs.append({'file': f, 's': a, 'e': b - 1, 'title': t, 'stmts': st, 'head': bool(t)})
# 구역 경계를 넘는 덩어리 있으면 그 구역은 못 옮김
for sc in secs:
    sc['ok_bound'] = all(x['e'] <= sc['e'] for x in sc['stmts'])
def U(sc, k): return set().union(*[set(x[k]) for x in sc['stmts']]) if sc['stmts'] else set()
for sc in secs:
    sc['A'] = U(sc, 'assigns') | U(sc, 'decls'); sc['R'] = U(sc, 'reads'); sc['F'] = U(sc, 'fdecl')
cand = []
for i, sc in enumerate(secs):
    if not sc['head'] or f"{sc['file']}:{sc['s']}" in skip: continue
    hit = re.search(hre, sc['title'], re.I) or (nre and any(re.search(nre, n) for n in sc['A']))
    if hit: cand.append(i)
moved = set(); why = {}
for i in cand:  # 앞에서부터: 앞 구역이 옮겨지면 뒤 구역 판단에 반영
    sc = secs[i]
    if not sc['ok_bound']: why[i] = '경계를 넘는 덩어리'; continue
    bad = None
    for j in range(i + 1, len(secs)):
        if j in moved or j in cand and j > i and False: continue
        if j in moved: continue
        y = secs[j]
        if j in cand: continue  # 같이 옮길 후보는 일단 같은 편으로 보고, 아래에서 다시 확인
        x1 = sc['A'] & (y['A'] | y['R'])
        x2 = sc['R'] & y['A'] - sc['A']
        if x1 or x2: bad = f"뒤에 남는 {y['file']}:{y['s']} 와 겹침 {sorted(x1 | x2)[:4]}"; break
    if not bad and sc['F']:
        for j in range(0, i):
            if j in moved: continue
            if secs[j]['R'] & sc['F']: bad = f"앞 {secs[j]['file']}:{secs[j]['s']} 가 끌어올림으로 씀 {sorted(secs[j]['R'] & sc['F'])[:3]}"; break
    if bad: why[i] = bad
    else: moved.add(i)
# 후보끼리도 확인: 옮기지 못한 후보가 옮긴 후보 뒤에서 겹치면 옮긴 것 취소 (반복)
changed = True
while changed:
    changed = False
    for i in sorted(moved):
        for j in cand:
            if j > i and j not in moved:
                y = secs[j]; sc = secs[i]
                if (sc['A'] & (y['A'] | y['R'])) or (sc['R'] & y['A'] - sc['A']):
                    moved.discard(i); why[i] = f"못 옮기는 후보 {y['file']}:{y['s']} 와 겹침"; changed = True; break
            if changed: break
print(f'후보 {len(cand)} · 옮김 {len(moved)} · 못 옮김 {len(cand) - len(moved)}')
for i in cand:
    sc = secs[i]; n = sc['e'] - sc['s'] + 1
    print(('  옮김  ' if i in moved else '  남김  ') + f"{sc['file']}:{sc['s']} ({n}줄) {sc['title'][:50]}" + ('' if i in moved else f"  ← {why.get(i, '')}"))
if dry or not moved: sys.exit(0)
# 옮기기
add = []
for i in sorted(moved, key=lambda i: (srcs.index(secs[i]['file']), secs[i]['s'])):
    sc = secs[i]; L = text[sc['file']]
    add.append('\n'.join(L[sc['s'] - 1:sc['e']]).rstrip('\n'))
    for k in range(sc['s'] - 1, sc['e']): L[k] = None
for f in srcs:
    open(f, 'w', encoding='utf8').write('\n'.join(l for l in text[f] if l is not None).rstrip('\n') + '\n')
prev = open(target, encoding='utf8').read() if os.path.exists(target) else f'/* ===== {area} 영역 (dev/gather.py 로 모음, 원래 순서 그대로) ===== */\n'
open(target, 'w', encoding='utf8').write(prev.rstrip('\n') + '\n\n' + '\n\n'.join(add) + '\n')
if f'<script src="{target}"></script>' not in idx:
    last = list(re.finditer(r'<script src="js/[^"]+"></script>', idx))[-1]
    idx = idx[:last.end()] + f'\n<script src="{target}"></script>' + idx[last.end():]
    open('index.html', 'w', encoding='utf8').write(idx)
    sw = open('sw.js', encoding='utf8').read()
    sw = re.sub(r"const ASSETS=\[(.*?)\];", lambda m: f"const ASSETS=[{m.group(1)},'./{target}'];", sw, count=1)
    open('sw.js', 'w', encoding='utf8').write(sw)
print('→', target)
