// 겹겹이 감싼 함수를 '기본 + 번호 붙은 감싸기'로 바꿈 (모양 상관없이 그대로 옮김)
// 사용: node dev/wraps.js <함수이름> <영역파일 js/xxx.js> [--dry]
//  - 층 X=F; F=function(…){… X.apply(this,arguments) …}  →  lgWrap('F', 번호, function(X){return function(…){…}})
//    (몸통 글자 그대로. 번호 = 예전 순서, 실행할 때 번호 순서대로 다시 감쌈 → 동작 같음)
//  - 그 자리 지역 변수를 안 쓰는 층은 영역 파일로, 쓰는 층은 그 자리에서 lgWrap 으로 등록
//  - 기본 function 선언은 영역 파일의 lgBase('F', function(…){…}) 로 (a.js 보다 먼저 불러옴)
//  - 이름을 문자열로 감싸는 코드(window[이름]=…)가 있으면 멈추고 알려 줌 → 손으로 바꿔야 함
const fs = require('fs'), acorn = require('acorn');
const [FN, AREA] = process.argv.slice(2); const dry = process.argv.includes('--dry');
const idx = fs.readFileSync('index.html', 'utf8');
const ALL = [...idx.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
const files = ALL.filter(f => f !== AREA && f !== 'js/core.js');
// 번호 = (불러오는 순서 번호)*100000 + 줄  → 이름으로 감싸는 곳(LGPOS_파일+줄)과 같은 규칙
const POS = (f, line) => (ALL.indexOf(f) + 1) * 100000 + line;
const src = {}, ast = {};
for (const f of files) { src[f] = fs.readFileSync(f, 'utf8'); ast[f] = acorn.parse(src[f], { ecmaVersion: 'latest', locations: true }); }
const dyn = files.flatMap(f => [...src[f].matchAll(new RegExp(`['"]${FN}['"]`, 'g'))].map(m => ({ f, line: src[f].slice(0, m.index).split('\n').length })).filter(x => !/lgWrapAny|lgWrap\(|lgBase\(|lgStep\(|lgRun\(/.test(src[x.f].split('\n')[x.line - 1]) && !/^\s*wrap\(/.test(src[x.f].split('\n')[x.line - 1])).map(x => `${x.f}:${x.line}`));
const layers = []; let base = null;
function walkDecl(n, s) { if (!n || typeof n.type !== 'string') return; if (n.type === 'VariableDeclaration') n.declarations.forEach(d => d.id.type === 'Identifier' && s.add(d.id.name)); if (n.type === 'FunctionDeclaration') { s.add(n.id.name); return; } if (n.type === 'ClassDeclaration') s.add(n.id.name); if (/Function/.test(n.type)) return; if (n.type === 'CatchClause' && n.param && n.param.type === 'Identifier') s.add(n.param.name); for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && walkDecl(x, s)); else if (v && typeof v.type === 'string') walkDecl(v, s); } }
function scopeNames(stack) { const s = new Set(); for (const fnode of stack) { (fnode.params || []).forEach(p => p.type === 'Identifier' && s.add(p.name)); walkDecl(fnode.body, s); } return s; }
function ids(n, out) { if (!n || typeof n.type !== 'string') return out; if (n.type === 'Identifier') out.add(n.name); if (n.type === 'MemberExpression') { ids(n.object, out); if (n.computed) ids(n.property, out); return out; } if (n.type === 'Property' && !n.computed) { ids(n.value, out); return out; } for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && ids(x, out)); else if (v && typeof v.type === 'string') ids(v, out); } return out; }
for (const f of files) {
  (function walk(n, stack, parent, blk) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'FunctionDeclaration' && n.id.name === FN && stack.length === 0) base = { f, node: n };
    if (n.type === 'AssignmentExpression' && n.operator === '=' && /Function/.test(n.right.type)) {
      const nm = n.left.type === 'Identifier' ? n.left.name : (n.left.type === 'MemberExpression' && !n.left.computed && n.left.object.name === 'window' ? n.left.property.name : null);
      if (nm === FN) layers.push({ f, node: n, stack: stack.slice(), parent, blk });
    }
    const isFn = /Function/.test(n.type);
    const nb = n.type === 'BlockStatement' || n.type === 'Program' ? n : blk;
    for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; const st = isFn ? stack.concat([n]) : stack;
      if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && walk(x, st, n, nb)); else if (v && typeof v.type === 'string') walk(v, st, n, nb); }
  })(ast[f], [], null, null);
}
if (!base) { console.log('기본 function 선언을 못 찾음:', FN); process.exit(1); }
const out = [];
layers.forEach((L, i) => {
  const blk = L.blk || ast[L.f]; let cap = null, decl = null;
  // 같은 블록에서 이 층보다 앞의 'const X=FN' 또는 'const X=window.FN'
  for (const st of (blk.body || [])) {
    if (st.start >= L.node.start) break;
    if (st.type === 'VariableDeclaration') st.declarations.forEach(d => { const it = d.init; if (it && ((it.type === 'Identifier' && it.name === FN) || (it.type === 'MemberExpression' && !it.computed && it.object.name === 'window' && it.property.name === FN))) { cap = d.id.name; decl = st.declarations.length === 1 ? st : null; } });
  }
  const used = ids(L.node.right.body, new Set());
  if (cap && !used.has(cap)) cap = null;
  // cap 이 이 층 말고 다른 데서도 쓰이면 선언은 남김
  if (cap && decl) { const all = new Set(); (blk.body || []).forEach(st => { if (st === decl) return; if (st.start <= L.node.start && st.end >= L.node.end) { ids(L.node.left, all); return; } ids(st, all); }); if (all.has(cap)) decl = null; }
  const local = scopeNames(L.stack); if (cap) local.delete(cap);
  const own = new Set(); (function w(n) { if (!n || typeof n.type !== 'string') return; if (/Function/.test(n.type)) (n.params || []).forEach(p => ids(p, own)); if (n.type === 'VariableDeclarator') ids(n.id, own); if (n.type === 'FunctionDeclaration' && n.id) own.add(n.id.name); if (n.type === 'CatchClause' && n.param) ids(n.param, own); for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(w); else if (v && typeof v.type === 'string') w(v); } })(L.node.right);
  const closure = [...used].filter(x => local.has(x) && !own.has(x));
  out.push({ L, n: POS(L.f, L.node.loc.start.line), cap, decl, closure, move: closure.length === 0 });
});
console.log(`${FN}: 기본 ${base.f}:${base.node.loc.start.line}, 층 ${layers.length}` + (dyn.length ? `  ⚠ 이름 문자열 ${dyn.join(' ')}` : ''));
out.forEach(o => console.log(`  ${String(o.n).padStart(2)}. ${o.L.f}:${o.L.node.loc.start.line}  ${o.move ? '영역 파일로' : '그 자리 (지역: ' + o.closure.slice(0, 4).join(',') + ')'}${o.cap ? '' : '  (앞 것을 안 씀: 통째로 바꿈)'}`));
if (dry) process.exit(0);
if (dyn.length && !process.argv.includes('--force')) { console.log('이름을 문자열로 다루는 곳이 있어 멈춤 (--force 로 무시)'); process.exit(2); }
const edits = {}; files.forEach(f => edits[f] = []);
const areaParts = [];
out.forEach(o => {
  const L = o.L, s = src[L.f];
  const fx = `function(${o.cap || '_prev'}){return ${s.slice(L.node.right.start, L.node.right.end)};}`;
  const reg = `lgWrap('${FN}',${o.n},${fx});`;
  const stmt = L.parent && L.parent.type === 'ExpressionStatement' ? L.parent : null;
  const range = stmt ? [stmt.start, stmt.end] : [L.node.start, L.node.end];
  if (o.move) { const on = `lgOn('${FN}',${o.n});`; edits[L.f].push([range[0], range[1], stmt ? on : `(${on.slice(0, -1)})`]); areaParts.push(`/* ${o.n}. 예전 ${L.f}:${L.node.loc.start.line} (그 자리의 lgOn 에서 켜짐) */\n${reg.slice(0, -2)},true);`); }
  else edits[L.f].push([range[0], range[1], stmt ? reg : `(${reg.slice(0, -1)})`]);
  if (o.decl) edits[L.f].push([o.decl.start, o.decl.end, '']);
});
const b = base.node, bs = src[base.f];
edits[base.f].push([b.start, b.end, `/* ${FN} 기본은 ${AREA} */`]);
for (const f of files) { if (!edits[f].length) continue; let s = src[f]; for (const [a, z, t] of edits[f].sort((x, y) => y[0] - x[0])) s = s.slice(0, a) + t + s.slice(z); fs.writeFileSync(f, s); }
let area = fs.existsSync(AREA) ? fs.readFileSync(AREA, 'utf8') : '';
area += `\n/* ----- ${FN}: 기본 + 감싸기 (번호 = 예전 순서, 번호 순서로 감쌈) ----- */\nlgBase('${FN}',${bs.slice(b.start, b.end).replace(/^function\s+\w+/, 'function')});\n` + areaParts.join('\n') + '\n';
fs.writeFileSync(AREA, area);
console.log('→ 바꿈');
