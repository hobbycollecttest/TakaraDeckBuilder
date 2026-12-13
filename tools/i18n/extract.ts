// Lists every piece of English text the site can show, so it can be translated.
//   npx tsx tools/i18n/extract.ts ui      -> text in the pages (menus, buttons, play screen, tips)
//   npx tsx tools/i18n/extract.ts game    -> text the two game engines write (log lines, questions, choices)
// Plain text is printed as-is. Text with changing parts is printed with {1}, {2}… where the parts go.
import ts from 'typescript'
import fs from 'node:fs'
import path from 'node:path'

const SETS: Record<string, string[]> = {
  ui: ['src/App.tsx', 'src/game.tsx', 'src/games/horobeat.tsx', 'src/games/haikyu.tsx', 'src/auth.ts', 'src/cloud.ts', 'src/stats.ts', 'src/deckImage.ts', 'src/play/Play.tsx', 'src/play/tutor.tsx', 'src/play/online.ts', 'src/play/replay.ts', 'src/play/motion.tsx', 'src/play/hq/HQPlay.tsx', 'src/play/hq/tutor.tsx', 'src/play/hq/online.ts', 'src/play/cr/CRPlay.tsx', 'src/sim/cr/tutorial.ts'],
  game: ['src/sim/engine.ts', 'src/sim/scripts.ts', 'src/sim/hq/engine.ts', 'src/sim/hq/scripts.ts', 'src/sim/hq/kit.ts'],
  server: ['api/match.ts', 'api/decks.ts', 'api/public-decks.ts', 'api/stats.ts', 'lib/server.ts'],
}
const which = process.argv[2] || 'ui'
const SKIP_ATTR = new Set(['className', 'key', 'type', 'href', 'src', 'role', 'style', 'id', 'name', 'htmlFor', 'rel', 'target', 'value', 'data-mm', 'viewBox', 'd', 'fill', 'stroke', 'method', 'inputMode', 'autoComplete', 'loading', 'decoding'])
const SKIP_CALL = /^(console\.|fetch|store\.(get|set)|localStorage|sessionStorage|document\.|window\.|matchMedia|new RegExp|RegExp|require|import|addEventListener|removeEventListener|createElement|querySelector|classList|setAttribute|getAttribute|startsWith|endsWith|includes|indexOf|replace|split|join|test|exec|match|padStart|toLocale|sql|play|sfx|sound)/
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
const wordy = (s: string) => /[A-Za-z]{2}/.test(s) && (/\s/.test(s) || /^[A-Z][a-z]+[.!?…]?$/.test(s) || /^[A-Z][a-z]+ ?[A-Za-z]*$/.test(s))
const looksCode = (s: string) => /^[a-z0-9_.:/#?=&%-]+$/i.test(s) && !/^[A-Z][a-z]+$/.test(s) || /^(https?:|\/|\.|#|@)/.test(s) || /[{};]|=>|\bpx\b|rgba?\(/.test(s) || /^[a-z-]+( [a-z-]+)*$/.test(s) && !/\s(the|a|to|of|your|you|is|for|and|in|on)\s/.test(' ' + s + ' ')

const out = new Map<string, Set<string>>()
const add = (text: string, file: string, shown = false) => {
  const t = norm(text)
  const plain = t.replace(/\{\d+\}/g, 'X')
  // Text written straight into the page is always real text. Text in code is checked, since much of it is not.
  if (!t || (shown ? !/[A-Za-z]{2}/.test(plain) : !wordy(plain) || looksCode(plain))) return
  if (!out.has(t)) out.set(t, new Set())
  out.get(t)!.add(path.basename(file))
}
for (const file of SETS[which]) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const skip = (n: ts.Node): boolean => {
    for (let p: ts.Node | undefined = n.parent; p; p = p.parent) {
      if (ts.isImportDeclaration(p) || ts.isTypeNode(p) || ts.isJsxAttribute(p) && SKIP_ATTR.has(p.name.getText())) return true
      if (ts.isCallExpression(p) && p.arguments.includes(n as ts.Expression) && SKIP_CALL.test(p.expression.getText().replace(/^.*\.(?=[a-zA-Z]+$)/, (m) => (/(console|store|document|window|classList)\.$/.test(m) ? m : '')))) return true
      if (ts.isBinaryExpression(p) && /^(===|!==|==|!=)$/.test(p.operatorToken.getText())) return true
      if (ts.isCaseClause(p) && p.expression === n) return true
      if (ts.isPropertyAssignment(p) && p.name === n) return true
      if (ts.isElementAccessExpression(p) && p.argumentExpression === n) return true
      if (ts.isPropertyAssignment(p) && /^(t|kind|via|id|key|className|type|src|href|color|hex|img|path|font|fill|stroke|method|mode|status)$/.test(p.name.getText())) return true
      if (ts.isBlock(p) || ts.isSourceFile(p)) break
    }
    return false
  }
  const walk = (n: ts.Node) => {
    if (ts.isJsxText(n)) add(n.getText(), file, true)
    else if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !skip(n)) add(n.text, file)
    else if (ts.isTemplateExpression(n) && !skip(n)) {
      let t = n.head.text
      n.templateSpans.forEach((s, i) => { t += `{${i + 1}}` + s.literal.text })
      add(t, file)
    }
    ts.forEachChild(n, walk)
  }
  walk(src)
}
const rows = [...out.entries()].sort((a, b) => a[0].localeCompare(b[0]))
if (process.argv.includes('--json')) console.log(JSON.stringify(rows.map((r) => r[0]), null, 0))
else for (const [t, f] of rows) console.log(`${t}\t${[...f].join(',')}`)
console.error(`${rows.length} strings`)
