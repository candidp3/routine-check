// 자바스크립트 파일들을 순서대로 읽어서, 앞 파일이 '불러올 때 바로' 뒤 파일의 함수를 부르는지 검사
// 사용: node dev/jscheck.js js/a.js js/b.js ...   (index.html에 넣는 순서대로)
// 한 파일 안에서는 함수 선언이 맨 위로 끌어올려지지만, 파일이 다르면 그렇지 않아서 이런 경우 오류가 남.
const fs = require('fs');
const acorn = require('acorn'); // 없으면: npm i -g acorn  (또는 NODE_PATH 지정)
const files = process.argv.slice(2);
const decl = new Map(); // 이름 → 파일 번호 (맨 위 함수 선언)
const asts = files.map((f, i) => {
  const ast = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: false });
  for (const st of ast.body) if (st.type === 'FunctionDeclaration') {
    if (decl.has(st.id.name) && decl.get(st.id.name) !== i) console.log(`같은 이름 함수가 두 파일에: ${st.id.name} (${files[decl.get(st.id.name)]} / ${f})`);
    decl.set(st.id.name, i);
  }
  return ast;
});
let bad = 0;
function walk(node, fi, f, run) {
  if (!node || typeof node.type !== 'string') return;
  if (/Function/.test(node.type)) return; // 나중에 불리는 함수 안은 건너뜀 (바로 실행하는 함수는 아래에서 따로)
  if (node.type === 'CallExpression' && /Function/.test(node.callee.type)) { // 바로 실행 (IIFE)
    walk(node.callee.body, fi, f, true); node.arguments.forEach(a => walk(a, fi, f, false)); return;
  }
  if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && /Function/.test(node.callee.object.type) && /^(call|apply)$/.test(node.callee.property.name || '')) {
    walk(node.callee.object.body, fi, f, true); return;
  }
  if (node.type === 'Identifier' && decl.has(node.name) && decl.get(node.name) > fi) {
    console.log(`앞 파일이 불러올 때 뒤 파일 함수를 씀: ${node.name} — ${f} → ${files[decl.get(node.name)]}`); bad++;
  }
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && walk(x, fi, f, run));
    else if (v && typeof v.type === 'string') walk(v, fi, f, run);
  }
}
asts.forEach((ast, fi) => ast.body.forEach(st => { if (st.type !== 'FunctionDeclaration') walk(st, fi, files[fi], true); }));
console.log(bad ? `문제 ${bad}곳` : '문제 없음');
process.exit(bad ? 1 : 0);
