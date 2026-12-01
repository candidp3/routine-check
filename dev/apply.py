"""수정 덩어리 붙이기 (2026-12-02 파일 나눈 뒤)
사용: python3 dev/apply.py <저장소 폴더> <붙일 js 또는 -> [붙일 css] [--to 영역]
- 기본: js/input.js · css/input.css 끝에 붙임 (입력창 영역)
- --to calendar 처럼 주면 js/calendar.js · css/calendar.css 끝에 붙임 (파일이 없으면 만들고 index.html·sw.js에 등록)
  새 영역 파일은 늘 맨 뒤(input 다음)에 불러와서 앞 코드보다 나중에 실행됨"""
import sys, os, re
args = [a for a in sys.argv[1:] if a != '--to']
area = 'input'
if '--to' in sys.argv: area = sys.argv[sys.argv.index('--to') + 1]; args.remove(area)
root, js = args[0], args[1]
css = args[2] if len(args) > 2 else None
if os.path.isfile(root): root = os.path.dirname(os.path.abspath(root)) or '.'  # 예전처럼 index.html 경로를 줘도 됨

def ensure(kind, ext):
    p = f'{kind}/{area}.{ext}'
    full = os.path.join(root, p)
    if not os.path.exists(full):
        open(full, 'w', encoding='utf8').write('')
        idx = os.path.join(root, 'index.html'); s = open(idx, encoding='utf8').read()
        if ext == 'js':
            last = list(re.finditer(r'<script src="js/[^"]+"></script>', s))[-1]
            s = s[:last.end()] + f'\n<script src="{p}"></script>' + s[last.end():]
        else:
            last = list(re.finditer(r'<link rel="stylesheet" href="css/[^"]+">', s))[-1]
            s = s[:last.end()] + f'\n<link rel="stylesheet" href="{p}">' + s[last.end():]
        open(idx, 'w', encoding='utf8').write(s)
        sw = os.path.join(root, 'sw.js'); w = open(sw, encoding='utf8').read()
        w = re.sub(r"const ASSETS=\[(.*?)\];", lambda m: f"const ASSETS=[{m.group(1)},'./{p}'];", w, count=1)
        open(sw, 'w', encoding='utf8').write(w)
    return full

if js != '-':
    f = ensure('js', 'js'); open(f, 'a', encoding='utf8').write('\n' + open(js, encoding='utf8').read().strip('\n') + '\n')
if css:
    f = ensure('css', 'css'); open(f, 'a', encoding='utf8').write('\n' + open(css, encoding='utf8').read().strip('\n') + '\n')
print('붙임:', area)
