// 뒤에서 통째로 다시 정의되어 한 번도 쓰이지 않는 함수 찾기 (후보만 알려 줌)
// 사용: node dev/deadfn.js js/a.js js/b.js js/input.js  → dev/deadfn.json
// dev/deadfn-keep.json 이름은 빼고 알려 줌 (불러오는 중에 쓰이거나 앱에서만 다시 정의되는 것)
// 후보 = 맨 위 'function X' 또는 'X=function' 정의 중, 다음 재정의(X=function…) 전에 불러오는 동안 X를 읽는 곳이 없는 것
//        (X를 붙잡아 감싸는 'const o=X' 같은 코드가 있으면 살아 있음). 지운 뒤에는 dev/compare.py 로 꼭 확인.
const fs = require('fs'), acorn = require('acorn');
const files = process.argv.slice(2);
const ev = []; // {name, kind:'def'|'assign'|'read', file, start, end, line}
function addEv(o) { ev.push(o); }
files.forEach((f, fi) => {
  const src = fs.readFileSync(f, 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  const order = (n) => fi * 1e9 + n.start;
  // 맨 위 함수 선언: 파일 시작부터 유효
  for (const st of ast.body) if (st.type === 'FunctionDeclaration')
    addEv({ name: st.id.name, kind: 'def', file: f, start: st.start, end: st.end, line: st.loc.start.line, endLine: st.loc.end.line, ord: fi * 1e9 - 1 + 0 * st.start, decl: true });
  function walk(n, exec) {
    if (!n || typeof n.type !== 'string') return;
    if (/Function/.test(n.type)) return;
    if (n.type === 'CallExpression' && /Function/.test(n.callee.type)) { walkBody(n.callee.body); n.arguments.forEach(a => walk(a, exec)); return; }
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && /Function/.test(n.callee.object.type) && /^(call|apply)$/.test(n.callee.property.name || '')) { walkBody(n.callee.object.body); return; }
    if (n.type === 'AssignmentExpression' && n.operator === '=') {
      let nm = null;
      if (n.left.type === 'Identifier') nm = n.left.name;
      else if (n.left.type === 'MemberExpression' && n.left.object.type === 'Identifier' && n.left.object.name === 'window' && !n.left.computed) nm = n.left.property.name;
      if (nm && /Function/.test(n.right.type)) {
        addEv({ name: nm, kind: 'assign', file: f, start: n.right.start, end: n.right.end, line: n.right.loc.start.line, endLine: n.right.loc.end.line, ord: order(n), assignStart: n.start, assignEnd: n.end });
        return; // 오른쪽 함수 몸통은 나중에 실행
      }
      walk(n.right, exec); if (n.left.type !== 'Identifier') walk(n.left, exec); return;
    }
    if (n.type === 'Identifier') { addEv({ name: n.name, kind: 'read', file: f, ord: order(n), line: n.loc.start.line }); return; }
    if (n.type === 'MemberExpression') { walk(n.object, exec); if (n.computed) walk(n.property, exec); return; }
    if (n.type === 'Property') { if (n.computed) walk(n.key, exec); walk(n.value, exec); return; }
    for (const k of Object.keys(n)) { if (k === 'type' || k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && walk(x, exec)); else if (v && typeof v.type === 'string') walk(v, exec); }
  }
  function walkBody(b) { if (b.type === 'BlockStatement') b.body.forEach(s => walk(s, true)); else walk(b, true); }
  ast.body.forEach(st => { if (st.type !== 'FunctionDeclaration') walk(st, true); });
});
ev.sort((a, b) => a.ord - b.ord);
const byName = {};
for (const e of ev) (byName[e.name] = byName[e.name] || []).push(e);
let KEEP=[];try{KEEP=JSON.parse(fs.readFileSync('dev/deadfn-keep.json','utf8'));}catch(e){}
const dead = [];
for (const [name, list] of Object.entries(byName)) {
  const defs = list.filter(e => e.kind === 'def' || e.kind === 'assign');
  if (defs.length < 2) continue;
  for (let i = 0; i < defs.length - 1; i++) {
    const d = defs[i], nx = defs[i + 1];
    // 같은 파일 안의 선언이 둘이면 뒤 것이 이김 → 앞 선언은 죽음 (끌어올림)
    const between = list.filter(e => e.kind === 'read' && e.ord > d.ord && e.ord < nx.ord);
    if (!between.length && !KEEP.includes(name)) dead.push({ name, file: d.file, line: d.line, endLine: d.endLine, kind: d.kind, start: d.start, end: d.end, assignStart: d.assignStart, assignEnd: d.assignEnd, replacedAt: nx.file + ':' + nx.line });
  }
}
fs.writeFileSync('dev/deadfn.json', JSON.stringify(dead, null, 1));
const lines = dead.reduce((s, d) => s + (d.endLine - d.line + 1), 0);
console.log(`후보 ${dead.length}개, 약 ${lines}줄`);
dead.slice(0, 60).forEach(d => console.log(`${d.name}  ${d.file}:${d.line}-${d.endLine} (${d.kind}) → ${d.replacedAt}`));
