#!/bin/bash
# 문법 검사: index.html 안 스크립트 + js/*.js 모두 (사용: bash dev/check.sh <저장소 폴더 또는 index.html>)
p=$1; [ -f "$p" ] && p=$(dirname "$p"); d=$(mktemp -d)
python3 - "$p/index.html" "$d" <<'P'
import re,sys
s=open(sys.argv[1],encoding='utf8').read()
for n,m in enumerate(re.finditer(r'<script(?![^>]*src)[^>]*>([\s\S]*?)</script>',s)):
    open(f"{sys.argv[2]}/s{n}.js",'w').write(m.group(1))
P
for x in $d/*.js "$p"/js/*.js; do node --check "$x" 2>&1 | head -5; done; echo "checked $p"
