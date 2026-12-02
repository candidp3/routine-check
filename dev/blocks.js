// 맨 위 문장(덩어리)마다: 줄 범위, 불러올 때 다시 정의하는 전역 함수, 선언하는 이름,
// 불러올 때 값으로 읽는 이름(reads: 붙잡기·typeof 등), 불러올 때 부르기만 하는 이름(calls)
// 사용: node dev/blocks.js js/a.js js/b.js ... > 결과.json   (dev/gather.py 가 씀)
const fs = require('fs'), acorn = require('acorn');
const out = {};
for (const f of process.argv.slice(2)) {
  const src = fs.readFileSync(f, 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  const list = [];
  for (const st of ast.body) {
    const b = { s: st.loc.start.line, e: st.loc.end.line, col: st.loc.start.column, assigns: new Set(), decls: new Set(), reads: new Set(), calls: new Set(), fdecl: [] };
    if (st.type === 'FunctionDeclaration') { b.decls.add(st.id.name); b.fdecl.push(st.id.name); }
    else if (st.type === 'VariableDeclaration') st.declarations.forEach(d => { if (d.id.type === 'Identifier') b.decls.add(d.id.name); walk(d.init, b); });
    else if (st.type === 'ClassDeclaration') b.decls.add(st.id.name);
    else walk(st, b);
    list.push({ s: b.s, e: b.e, col: b.col, assigns: [...b.assigns], decls: [...b.decls], reads: [...b.reads], calls: [...b.calls], fdecl: b.fdecl });
  }
  out[f] = list;
}
function walk(n, b) {
  if (!n || typeof n.type !== 'string') return;
  if (/Function/.test(n.type)) return;
  if (n.type === 'CallExpression' && /Function/.test(n.callee.type)) { body(n.callee.body, b); n.arguments.forEach(a => walk(a, b)); return; }
  if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && /Function/.test(n.callee.object.type) && /^(call|apply)$/.test(n.callee.property.name || '')) { body(n.callee.object.body, b); return; }
  if (n.type === 'CallExpression' && n.callee.type === 'Identifier') { b.calls.add(n.callee.name); n.arguments.forEach(a => walk(a, b)); return; }
  if (n.type === 'AssignmentExpression') {
    let nm = null;
    if (n.left.type === 'Identifier') nm = n.left.name;
    else if (n.left.type === 'MemberExpression' && !n.left.computed && n.left.object.type === 'Identifier' && n.left.object.name === 'window') nm = n.left.property.name;
    if (nm) b.assigns.add(nm); else walk(n.left, b);
    walk(n.right, b); return;
  }
  if (n.type === 'Identifier') { b.reads.add(n.name); return; }
  if (n.type === 'MemberExpression') { walk(n.object, b); if (n.computed) walk(n.property, b); return; }
  if (n.type === 'Property') { if (n.computed) walk(n.key, b); walk(n.value, b); return; }
  for (const k of Object.keys(n)) { if (k === 'type' || k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && walk(x, b)); else if (v && typeof v.type === 'string') walk(v, b); }
}
function body(x, b) { if (x.type === 'BlockStatement') x.body.forEach(s => {
  if (s.type === 'FunctionDeclaration') return; // IIFE 안 함수 선언은 그 안에서만
  if (s.type === 'VariableDeclaration') { s.declarations.forEach(d => walk(d.init, b)); return; }
  walk(s, b); }); else walk(x, b); }
process.stdout.write(JSON.stringify(out));
