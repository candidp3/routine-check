// 겹겹이 감싼 함수를 '기본 + 번호 붙은 단계'로 바꿈 (dev/ARCHITECTURE.md '단계' 참고)
// 사용: node dev/steps.js <함수이름> <영역파일 js/xxx.js> [--dry]
//  - 함수의 기본 정의(function 선언)와 감싸기 층(X=F; F=function(){const r=X.apply(this,arguments); …; return r;})을 찾음
//  - 앞에서부터 '기본을 먼저 부르고 뒤에 덧붙이는' 모양의 층만 단계로 바꿈 (모양이 다른 층이 나오면 거기서 멈춤 → 그 뒤 층은 그대로 감싸기)
//  - 그 자리 지역 변수를 안 쓰는 단계 → 영역 파일로 옮김 / 쓰는 단계 → 그 자리에서 lgStep(…)으로 등록
//  - 단계 실행 순서 = 예전 층 순서 (번호). 기본 정의는 영역 파일로 옮겨서 a.js 보다 먼저 불러옴
const fs = require('fs'), acorn = require('acorn');
const [FN, AREA] = process.argv.slice(2); const dry = process.argv.includes('--dry');
const idx = fs.readFileSync('index.html', 'utf8');
const files = [...idx.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]).filter(f => f !== AREA);
const src = {}, ast = {};
for (const f of files) { src[f] = fs.readFileSync(f, 'utf8'); ast[f] = acorn.parse(src[f], { ecmaVersion: 'latest', locations: true }); }
// 층 모으기 (파일 순서 + 위치 순서)
const layers = []; let base = null;
function scopeNames(stack) { const s = new Set(); for (const fnode of stack) { (fnode.params || []).forEach(p => p.type === 'Identifier' && s.add(p.name)); walkDecl(fnode.body, s); } return s; }
function walkDecl(n, s) { if (!n || typeof n.type !== 'string') return; if (n.type === 'VariableDeclaration') n.declarations.forEach(d => d.id.type === 'Identifier' && s.add(d.id.name)); if (n.type === 'FunctionDeclaration') { s.add(n.id.name); return; } if (/Function/.test(n.type)) return; for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && walkDecl(x, s)); else if (v && typeof v.type === 'string') walkDecl(v, s); } }
for (const f of files) {
  (function walk(n, stack, parent) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'FunctionDeclaration' && n.id.name === FN && stack.length === 0) base = { f, node: n };
    if (n.type === 'AssignmentExpression' && n.operator === '=' && /Function/.test(n.right.type)) {
      const nm = n.left.type === 'Identifier' ? n.left.name : (n.left.type === 'MemberExpression' && !n.left.computed && n.left.object.name === 'window' ? n.left.property.name : null);
      if (nm === FN) layers.push({ f, node: n, stack: stack.slice(), parent });
    }
    const isFn = /Function/.test(n.type);
    for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; const st = isFn ? stack.concat([n]) : stack;
      if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && walk(x, st, n)); else if (v && typeof v.type === 'string') walk(v, st, n); }
  })(ast[f], [], null);
}
if (!base) { console.log('기본 function 선언을 못 찾음'); process.exit(1); }
// 층 분석
function ids(n, out) { if (!n || typeof n.type !== 'string') return out; if (n.type === 'Identifier') out.add(n.name); if (n.type === 'MemberExpression') { ids(n.object, out); if (n.computed) ids(n.property, out); return out; } if (n.type === 'Property' && !n.computed) { ids(n.value, out); return out; } for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && ids(x, out)); else if (v && typeof v.type === 'string') ids(v, out); } return out; }
const res = []; let stop = false;
layers.forEach((L, i) => {
  const fnode = L.node.right, body = fnode.body.type === 'BlockStatement' ? fnode.body.body : null;
  let why = null, cap = null, rname = null, stmts = null;
  if (!body || !body.length) why = '몸통 모양';
  else {
    const s0 = body[0];
    let call = null;
    if (s0.type === 'VariableDeclaration' && s0.declarations.length === 1 && s0.declarations[0].init && s0.declarations[0].init.type === 'CallExpression') { call = s0.declarations[0].init; rname = s0.declarations[0].id.name; }
    else if (s0.type === 'ExpressionStatement' && s0.expression.type === 'CallExpression') call = s0.expression;
    if (!call || call.callee.type !== 'MemberExpression' || call.callee.property.name !== 'apply' || call.callee.object.type !== 'Identifier' || !call.arguments[1] || call.arguments[1].name !== 'arguments') why = '처음에 기본을 부르지 않음';
    else {
      cap = call.callee.object.name;
      stmts = body.slice(1);
      const last = stmts[stmts.length - 1];
      if (last && last.type === 'ReturnStatement' && last.argument && last.argument.type === 'Identifier' && last.argument.name === rname) stmts = stmts.slice(0, -1);
      // 몸통이 기본 함수를 다시 쓰면 안 됨
      const used = new Set(); stmts.forEach(s => ids(s, used));
      if (used.has(cap)) why = '기본을 또 씀';
      if (used.has('arguments')) why = 'arguments 씀';
      if (used.has('this')) {}
      // 반환값을 바꾸는 return 이 있으면 안 됨
      const rets = []; stmts.forEach(s => (function w(n) { if (!n || typeof n.type !== 'string' || /Function/.test(n.type)) return; if (n.type === 'ReturnStatement' && n.argument && !(n.argument.type === 'Identifier' && n.argument.name === rname)) rets.push(n); for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(w); else if (v && typeof v.type === 'string') w(v); } })(s));
      if (rets.length) why = '다른 값을 돌려줌';
      if (!why) {
        const local = scopeNames(L.stack); local.delete(cap);
        L.closure = [...used].filter(x => local.has(x) && x !== rname);
      }
    }
  }
  if (why || stop) { stop = true; res.push({ i, f: L.f, line: L.node.loc.start.line, keep: true, why: why || '앞 층이 멈춤' }); return; }
  L.cap = cap; L.rname = rname || '_r'; L.stmts = stmts; L.params = fnode.params.map(p => src[L.f].slice(p.start, p.end));
  res.push({ i, f: L.f, line: L.node.loc.start.line, move: !L.closure.length, closure: L.closure });
});
console.log(`${FN}: 기본 ${base.f}:${base.node.loc.start.line}, 층 ${layers.length}`);
res.forEach(r => console.log(`  ${String(r.i + 1).padStart(2)}. ${r.f}:${r.line}  ${r.keep ? '그대로 (' + r.why + ')' : r.move ? '영역 파일로' : '그 자리 단계 (지역: ' + r.closure.slice(0, 4).join(',') + ')'}`));
if (dry) process.exit(0);
// 바꾸기
const edits = {}; files.forEach(f => edits[f] = []);
const areaSteps = [];
const bodyText = (L) => L.stmts.map(s => src[L.f].slice(s.start, s.end)).join('\n');
const stepFn = (L, n) => `function(${[L.rname].concat(L.params).join(',')}){\n${bodyText(L)}\n}`;
layers.forEach((L, i) => {
  const r = res[i]; if (r.keep) return;
  const n = i + 1;
  // const X=FN 선언 지우기 (같은 블록 안, 그 이름을 다른 데서 안 쓰면)
  const blockNodes = (L.stack.length ? L.stack[L.stack.length - 1].body.body : ast[L.f].body) || [];
  let declRange = null;
  for (const st of blockNodes) if (st.type === 'VariableDeclaration' && st.declarations.length === 1 && st.declarations[0].id.name === L.cap && st.declarations[0].init && st.declarations[0].init.type === 'Identifier' && st.declarations[0].init.name === FN) declRange = [st.start, st.end];
  // 'const X=FN;FN=function(){}' 가 VariableDeclaration 여러 개로 묶인 경우 등은 선언을 남겨 둠 (쓰이지 않는 변수일 뿐)
  const stmt = L.parent && L.parent.type === 'ExpressionStatement' ? L.parent : null;
  const range = stmt ? [stmt.start, stmt.end] : [L.node.start, L.node.end];
  if (r.move) {
    edits[L.f].push([range[0], range[1], '']);
    areaSteps.push(`/* ${n}. 예전 ${L.f}:${L.node.loc.start.line} */\nlgStep('${FN}',${n},${stepFn(L, n)});`);
  } else {
    edits[L.f].push([range[0], range[1], `lgStep('${FN}',${n},${stepFn(L, n)});`]);
  }
  if (declRange) edits[L.f].push([declRange[0], declRange[1], '']);
});
// 기본 정의 옮기기
const b = base.node, bsrc = src[base.f];
const params = b.params.map(p => bsrc.slice(p.start, p.end)).join(',');
const baseBody = bsrc.slice(b.body.start + 1, b.body.end - 1);
edits[base.f].push([b.start, b.end, `/* ${FN} 는 ${AREA} */`]);
for (const f of files) {
  if (!edits[f].length) continue;
  let s = src[f]; const E = edits[f].sort((a, b) => b[0] - a[0]);
  for (const [a, b2, t] of E) s = s.slice(0, a) + t + s.slice(b2);
  fs.writeFileSync(f, s);
}
let area = fs.existsSync(AREA) ? fs.readFileSync(AREA, 'utf8') : '';
area += `\n/* ----- ${FN}: 기본 + 단계 (번호 = 예전 층 순서) ----- */\nfunction ${FN}(${params}){\n  const _r=(function(${params}){${baseBody}}).apply(this,arguments);\n  lgRun('${FN}',this,arguments,_r);\n  return _r;\n}\n` + areaSteps.join('\n') + '\n';
fs.writeFileSync(AREA, area);
console.log('→ 바꿈');
