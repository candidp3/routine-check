"""index.html 을 css/·js/ 파일로 나눔 (순서·동작 그대로)
사용: python3 dev/split.py <저장소 폴더>
- 큰 <style> 두 개 → css/base.css, css/app.css (같은 자리에 <link>)
- 큰 <script> 두 개 → js/ 아래 여러 파일 (같은 자리에 <script src> 를 순서대로)
  자르는 곳은 맨 위 문장 사이의 '/* =====' 머리말 앞만 (함수·블록 중간은 자르지 않음)
- 작은 시작용 스크립트(화면 모드 · 저장 공간 · 시작 오류)는 그대로 index.html 에"""
import sys, os, re, json, subprocess

ROOT = sys.argv[1]
src = open(os.path.join(ROOT, 'index.html'), encoding='utf8').read()
TARGET = 10**9  # 스크립트 안에서는 자르지 않음 (함수 끌어올림 때문에 동작이 달라짐)

def top_cuts(js):
    """맨 위 문장 사이에 있는 '/* =====' 머리말 시작 위치들"""
    code = r"""
const acorn=require('acorn');const fs=require('fs');
const t=fs.readFileSync(0,'utf8');const cm=[];
const ast=acorn.parse(t,{ecmaVersion:'latest',sourceType:'script',locations:true,onComment:(b,txt,s,e,ls)=>{if(b&&/^\s*=====/.test(txt)&&ls.column===0)cm.push([s,ls.line]);}});
const st=ast.body.map(x=>[x.start,x.end]);const ok=[];
for(const [c,l] of cm){const inside=st.some(([s,e])=>c>s&&c<e);if(!inside)ok.push(l);}
process.stdout.write(JSON.stringify(ok));"""
    r = subprocess.run(['node', '-e', code], input=js, capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr)
    return json.loads(r.stdout)

def chunks(js):
    cuts = top_cuts(js)  # 머리말이 시작하는 줄 번호(1부터)
    L = js.split('\n')
    out, start = [], 0
    for ln in cuts:
        i = ln - 1
        if i - start >= TARGET:
            out.append('\n'.join(L[start:i]) + '\n'); start = i
    out.append('\n'.join(L[start:]))
    if len(out) > 1 and out[-1].count('\n') < TARGET // 3:  # 마지막 조각이 너무 작으면 앞에 붙임
        out[-2] += out.pop()
    return out

os.makedirs(os.path.join(ROOT, 'css'), exist_ok=True)
os.makedirs(os.path.join(ROOT, 'js'), exist_ok=True)
files = []

# 큰 style
styles = [m for m in re.finditer(r'<style>(.*?)</style>', src, re.S) if len(m.group(1)) > 50000]
names = ['base', 'app', 'app2']
assert 1 <= len(styles) <= 3, len(styles)
# 큰 script (src 없는 것 중 큰 것)
scripts = [m for m in re.finditer(r'<script>(.*?)</script>', src, re.S) if len(m.group(1)) > 100000]
assert 1 <= len(scripts) <= 3, len(scripts)

rep = []  # (start, end, 바꿀 글)
for m, n in zip(styles, names):
    css = m.group(1).replace("url('pretendard-sub.woff2')", "url('../pretendard-sub.woff2')").replace('url("pretendard-sub.woff2")', 'url("../pretendard-sub.woff2")').replace('url(pretendard-sub.woff2)', 'url(../pretendard-sub.woff2)')
    p = f'css/{n}.css'; open(os.path.join(ROOT, p), 'w', encoding='utf8').write(css.strip('\n') + '\n'); files.append(p)
    rep.append((m.start(), m.end(), f'<link rel="stylesheet" href="{p}">'))
seq = 0
for gi, m in enumerate(scripts):
    tags = []
    for part in chunks(m.group(1)):
        seq += 1
        p = 'js/' + 'abc'[gi] + '.js'
        open(os.path.join(ROOT, p), 'w', encoding='utf8').write(part.strip('\n') + '\n'); files.append(p)
        tags.append(f'<script src="{p}"></script>')
    rep.append((m.start(), m.end(), '\n'.join(tags)))
out = src
for s, e, t in sorted(rep, reverse=True):
    out = out[:s] + t + out[e:]
# 빈 style·script 없앰
out = out.replace('<style>\n</style>\n', '').replace('<script>\n</script>\n', '')
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf8').write(out)
json.dump(files, open(os.path.join(ROOT, 'dev', 'files.json'), 'w'), ensure_ascii=False, indent=1)
print('\n'.join(f'{p}  {open(os.path.join(ROOT,p),encoding="utf8").read().count(chr(10))}줄' for p in files))
