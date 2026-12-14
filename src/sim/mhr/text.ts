// Reads MARVEL HERO RUSH card text and turns it into steps the rules engine can carry out.
//
// Card text comes in a small set of sentence shapes ("When this card enters the field by calling, ...",
// "1 of your opponent's characters in BATTLE gets Power-1000 in this turn.") that combine with
// "If you do, ...". Each shape is read by one rule below. A line the reader does not understand is kept
// as text and marked as not automated, so the card still plays with its Level, R, Power and keywords,
// and the board says plainly that the rest of its text is not run yet.

export type Op = '>=' | '<=' | '='
export type Filt = { lv?: [Op, number]; origLv?: [Op, number]; color?: string; trait?: string[]; notThis?: boolean; lvX?: '<=' }
/** Where a choice is made from. field = BATTLE and BASE. */
export type Place = 'battle' | 'field' | 'front' | 'wing' | 'back' | 'base' | 'retreat' | 'hand'
export type Sel = { who: 'you' | 'opp'; n: number; place: Place; f: Filt; all?: boolean }
/** Who an effect lands on. that = the character the trigger was about (the attacker, the loser...). */
export type Tgt = { k: 'this' } | { k: 'that' } | { k: 'sel'; sel: Sel } | { k: 'oppSlot'; slot: 'front' | 'back' | 'wing' } | { k: 'all'; sel: Sel }
export type XKind = 'yourSet' | 'oppBattle' | 'yourBattle' | 'thisPower' | 'oppPowerPick' | 'paid' | 'retreatLv' | 'yourRetreat' | 'oppBase'
export type Num = { n: number; x?: XKind; mult?: number }
export type Stat = 'power' | 'r' | 'lv'
export type Step =
  | { k: 'draw'; n: number }
  | { k: 'mod'; t: Tgt; stat: Stat; v: Num; sign: 1 | -1 }
  | { k: 'retreat'; t: Tgt }
  | { k: 'prune'; t: Tgt }
  | { k: 'toOppBase'; t: Tgt }
  | { k: 'discard'; n: number; f: Filt }
  | { k: 'discardThis' }
  | { k: 'mill'; n: number }
  | { k: 'setTop'; n: number }
  | { k: 'cover' }
  | { k: 'grant'; t: Tgt; kw: string }
  | { k: 'retreatBase'; n: number; set?: boolean }
  | { k: 'pruneRetreat'; n: number; f: Filt }
  | { k: 'revive'; n: number; f: Filt; to: 'base' | 'field'; down?: boolean }
  | { k: 'selfPlace'; to: 'field' | 'battle' }
  | { k: 'returnSet'; n: number }
  | { k: 'bbMove'; n: number }
  | { k: 'toDeckBottom' }
export type Cond =
  | { k: 'fewerBattle' }
  | { k: 'oppHas'; place: Place; f: Filt }
  | { k: 'targetLv'; op: Op; n: number }
  | { k: 'onlyThis' }
  | { k: 'oppBattlePhase' }
  | { k: 'yourTurn' }
  | { k: 'oppTurn' }
  | { k: 'oppFrontR'; n: number }
  | { k: 'count'; who: 'you' | 'opp'; place: Place; f: Filt; n: number }
export type Trig = 'callEnter' | 'enter' | 'attack' | 'move' | 'turnEnd' | 'turnEndAny' | 'retreatField' | 'attacked' | 'yourWin' | 'yourAttack' | 'yourAttacked' | 'oppEnter' | 'yourCallEnter' | 'turnStart' | 'oppTurnStart' | 'retreatByCall' | 'discarded'
export type Kind = 'TRIG' | 'AUTO' | 'ACTI' | 'CACTI'
export type Zone = 'FIELD' | 'BATTLE' | 'BASE' | 'FRONT' | 'WING' | 'BACK' | 'HAND' | 'RETREAT' | 'VOID'
/** A continuous effect (AUTO). */
export type Aura =
  | { k: 'stat'; t: { k: 'this' } | { k: 'oppSlot'; slot: 'front' | 'back' | 'wing' }; stat: Stat; v: Num; sign: 1 | -1 }
  | { k: 'kw'; kw: string }
  | { k: 'noBothLose' }
  | { k: 'noCall' }
export type Line = {
  kind: Kind; zone: Zone; times: number; text: string; ok: boolean
  on?: Trig; f?: Filt; cond?: Cond; steps: Step[]; ifDo: boolean[]; may: boolean[]; auras?: Aura[]
}
export type Rules = { unique: boolean; counter: boolean; block: boolean; kws: string[]; lines: Line[]; ok: boolean; noCall: boolean }

const KWS = ['Double Attack', 'ASSAULT', 'AIR ATTACK', 'AIR STRIKE', 'QUICK ATTACK', 'ONSLAUGHT']
const norm = (s: string) => s.replace(/：/g, ':').replace(/（/g, '(').replace(/）/g, ')').replace(/\s+/g, ' ').replace(/ ?\. ?/g, '. ').trim()
const num = (s: string) => (s === 'a' || s === 'the top card' ? 1 : Number(s))

/** "with Lv3 or below", "with 【Human】 in their features", "red" ... into a filter. */
function filt(color: string | undefined, rest: string): Filt | null {
  const f: Filt = {}
  if (color) f.color = color[0].toUpperCase() + color.slice(1)
  let r = rest.trim()
  if (!r) return f
  const m = /^with (original )?Lv(\d+|X)( or (below|above))?( and 【([^】]+)】 in (their|its) features?)?$/.exec(r)
  if (m) {
    const op: Op = m[4] === 'below' ? '<=' : m[4] === 'above' ? '>=' : '='
    if (m[2] === 'X') f.lvX = '<='
    else if (m[1]) f.origLv = [op, Number(m[2])]
    else f.lv = [op, Number(m[2])]
    if (m[6]) f.trait = [m[6]]
    return f
  }
  const t = /^with 【([^】]+)】 in (their|its) features?$/.exec(r)
  if (t) { f.trait = [t[1]]; return f }
  r = r.replace(/ except this card$/, '')
  return null
}
const COLORS = 'red|yellow|green|blue|orange|purple'
const PLACE: Record<string, Place> = { BATTLE: 'battle', 'the field': 'field', FRONT: 'front', WING: 'wing', BACK: 'back', BASE: 'base', RETREAT: 'retreat', HAND: 'hand' }

/** "1 of your opponent's characters with Lv5 or below in BATTLE" */
function sel(s: string): Sel | null {
  const m = new RegExp(`^(\\d+|all) of (your|your opponent's) (?:(${COLORS}) )?characters?(.*?) (?:in|on) (BATTLE|the field|FRONT|WING|BACK|BASE|RETREAT)$`).exec(s)
  if (!m) return null
  const f = filt(m[3], m[4])
  if (!f) return null
  return { who: m[2] === 'your' ? 'you' : 'opp', n: m[1] === 'all' ? 99 : Number(m[1]), place: PLACE[m[5]], f, all: m[1] === 'all' }
}
function tgt(s: string): Tgt | null {
  if (s === 'this card') return { k: 'this' }
  if (s === 'that character') return { k: 'that' }
  const o = /^your opponent's character in (FRONT|BACK)$/.exec(s)
  if (o) return { k: 'oppSlot', slot: o[1].toLowerCase() as 'front' | 'back' }
  const a = new RegExp(`^all (your|your opponent's) (?:(${COLORS}) )?characters(.*?) in (BATTLE|the field|WING|FRONT|BACK)$`).exec(s)
  if (a) {
    const f = filt(a[2], a[3])
    return f ? { k: 'all', sel: { who: a[1] === 'your' ? 'you' : 'opp', n: 99, place: PLACE[a[4]], f, all: true } } : null
  }
  const x = sel(s)
  return x ? { k: 'sel', sel: x } : null
}
function value(s: string): Num | null {
  if (/^\d+$/.test(s)) return { n: Number(s) }
  if (s === 'X') return { n: 0, x: 'paid', mult: 1 }
  const m = /^X(0+)$/.exec(s)
  if (m) return { n: 0, x: 'paid', mult: 10 ** m[1].length }
  return null
}
const XDEF: [RegExp, XKind][] = [
  [/^X is the number of your set cards in BASE$/, 'yourSet'],
  [/^X is the number of your opponent's characters in BATTLE$/, 'oppBattle'],
  [/^X is the number of your characters in BATTLE$/, 'yourBattle'],
  [/^X is the Power of this card$/, 'thisPower'],
  [/^X is the Power of 1 of your opponent's characters in the field$/, 'oppPowerPick'],
  [/^X is the number of (?:the )?cards in your RETREAT$/, 'yourRetreat'],
  [/^X is the number of your opponent's cards in BASE$/, 'oppBase'],
]

/** One effect sentence, without its "If you do," or "you may". */
function step(s0: string): Step | null {
  const s = s0.replace(/^you /, '')
  let m: RegExpExecArray | null
  if ((m = /^draw (\d+) cards?$/.exec(s))) return { k: 'draw', n: Number(m[1]) }
  if ((m = /^(.+?) gets? (Power|R|Lv)([+-])(\d+|X0*|X) (?:in )?this turn$/.exec(s0))) {
    const t = tgt(m[1]); const v = value(m[4])
    return t && v ? { k: 'mod', t, stat: m[2].toLowerCase() as Stat, v, sign: m[3] === '+' ? 1 : -1 } : null
  }
  if ((m = /^(retreat|prune) (.+)$/.exec(s))) {
    if (/^(this card|that character)( in (the field|HAND|RETREAT))?$/.test(m[2])) return { k: m[1] as 'retreat', t: { k: m[2].startsWith('this') ? 'this' : 'that' } }
    const r = /^(\d+) of your (?:(${COLORS}) )?characters(.*?) in RETREAT$/.exec(m[2].replace('${COLORS}', COLORS))
    const rr = new RegExp(`^(\\d+) of your (?:(${COLORS}) )?characters(.*?) in RETREAT$`).exec(m[2])
    if (m[1] === 'prune' && (r || rr)) { const g = (r || rr)!; const f = filt(g[2], g[3]); return f ? { k: 'pruneRetreat', n: Number(g[1]), f } : null }
    const b = /^(\d+) of your (set )?cards in BASE$/.exec(m[2])
    if (m[1] === 'retreat' && b) return { k: 'retreatBase', n: Number(b[1]), set: Boolean(b[2]) }
    const t = tgt(m[2])
    return t && t.k !== 'this' ? { k: m[1] as 'retreat', t } : null
  }
  if ((m = /^discard (\d+) of your (?:cards|characters(.*?)) in HAND( except this card)?$/.exec(s))) {
    const f = filt(undefined, m[2] || '')
    return f ? { k: 'discard', n: Number(m[1]), f: { ...f, notThis: Boolean(m[3]) } } : null
  }
  if (/^discard this card in HAND$/.test(s)) return { k: 'discardThis' }
  if ((m = /^discard the top (\d+) cards? of your deck$/.exec(s))) return { k: 'mill', n: Number(m[1]) }
  if ((m = /^place the top (?:(\d+) cards|card) of your deck face down into your BASE$/.exec(s))) return { k: 'setTop', n: m[1] ? Number(m[1]) : 1 }
  if (/^(you )?cover this card$/.test(s0) || s === 'cover this card') return { k: 'cover' }
  if ((m = /^(.+?) gets the ability 【([^】]+)】\(.*?\)?(?: in this turn)?$/.exec(s0))) {
    const t = tgt(m[1]); const kw = KWS.find((k) => k.toLowerCase() === m![2].toLowerCase())
    return t && kw ? { k: 'grant', t, kw } : null
  }
  if ((m = /^place (\d+) of your characters(.*?) from RETREAT (face down )?into your (BASE|field)$/.exec(s))) {
    const f = filt(undefined, m[2])
    return f ? { k: 'revive', n: Number(m[1]), f, to: m[4] === 'BASE' ? 'base' : 'field', down: Boolean(m[3]) } : null
  }
  if ((m = /^place this card from HAND into your (field|BATTLE)$/.exec(s))) return { k: 'selfPlace', to: m[1] === 'BATTLE' ? 'battle' : 'field' }
  if ((m = /^move (\d+) of your set cards from BASE back to your HAND$/.exec(s))) return { k: 'returnSet', n: Number(m[1]) }
  if ((m = /^(\d+) of your characters in the field takes BATTLE-BASE Move once$/.exec(s0))) return { k: 'bbMove', n: Number(m[1]) }
  if ((m = /^move (.+?) from (?:BATTLE|WING|FRONT|BACK) to your opponent's BASE$/.exec(s))) {
    const t = tgt(m[1].replace(/ with (Lv\d+ or (?:below|above))$/, ' with $1') + ' in BATTLE')
    return t ? { k: 'toOppBase', t } : null
  }
  if (/^move this card from RETREAT back to the bottom of your deck$/.test(s)) return { k: 'toDeckBottom' }
  return null
}

function cond(s: string): Cond | null {
  let m: RegExpExecArray | null
  if (s === 'the number of your characters in BATTLE is less than your opponent\'s') return { k: 'fewerBattle' }
  if ((m = /^your opponent has characters? with Lv(\d+) or (above|below) in (BATTLE|the field)$/.exec(s))) return { k: 'oppHas', place: PLACE[m[3]], f: { lv: [m[2] === 'above' ? '>=' : '<=', Number(m[1])] } }
  if ((m = /^its target is the character with Lv(\d+) or (above|below)$/.exec(s))) return { k: 'targetLv', op: m[2] === 'above' ? '>=' : '<=', n: Number(m[1]) }
  if (s === 'you have only this card in BATTLE') return { k: 'onlyThis' }
  if ((m = /^the R of your opponent's character in FRONT is (\d+)$/.exec(s))) return { k: 'oppFrontR', n: Number(m[1]) }
  if ((m = new RegExp(`^you have (\\d+) or more (?:(${COLORS}) )?(?:characters|cards)(.*?) in (RETREAT|BASE|BATTLE|the field|HAND)$`).exec(s))) {
    const f = filt(m[2], m[3]); return f ? { k: 'count', who: 'you', place: PLACE[m[4]], f, n: Number(m[1]) } : null
  }
  return null
}
const TRIGS: [RegExp, Trig][] = [
  [/^When this card enters the field by calling$/, 'callEnter'],
  [/^When this card enters the field$/, 'enter'],
  [/^When this card attacks$/, 'attack'],
  [/^When this card takes BATTLE-BASE Move$/, 'move'],
  [/^When the turn ends$/, 'turnEndAny'],
  [/^When your turn ends$/, 'turnEnd'],
  [/^When this card enters RETREAT from the field$/, 'retreatField'],
  [/^When this card is attacked$/, 'attacked'],
  [/^When your character wins the fight$/, 'yourWin'],
  [/^When your turn starts$/, 'turnStart'],
  [/^When your opponent's turn starts$/, 'oppTurnStart'],
  [/^When this card enters RETREAT from the field by calling$/, 'retreatByCall'],
  [/^When this card enters RETREAT by discarding of effect$/, 'discarded'],
]

/** Splits "a. If you do, b. X is ..." into effect steps. */
function body(text: string, line: Line): boolean {
  const sentences = text.split(/\. (?=[A-Z])|\.$/).map((s) => s.trim()).filter(Boolean)
  let x: XKind | null = null
  const parts: string[] = []
  for (const s of sentences) {
    const d = XDEF.find(([re]) => re.test(s))
    if (d) x = d[1]
    else if (/^X is /.test(s)) return false
    else parts.push(s)
  }
  for (let s of parts) {
    s = s.replace(/^You /, 'you ').replace(/^Cover /, 'cover ')
    let ifDo = false
    let may = false
    if (/^If you do, /.test(s)) { ifDo = true; s = s.slice(11) }
    if (/^you may /.test(s)) { may = true; s = 'you ' + s.slice(8) }
    // "you draw 1 card, and cover this card"
    const pieces = s.split(/, and (?=you |cover )/)
    for (let i = 0; i < pieces.length; i++) {
      const st = step(pieces[i])
      if (!st) return false
      if ('v' in st && st.v.x === 'paid') { if (!x) return false; st.v.x = x }
      line.steps.push(st); line.ifDo.push(i === 0 ? ifDo : true); line.may.push(i === 0 ? may : false)
    }
  }
  return line.steps.length > 0
}

function aura(text: string, line: Line): boolean {
  const sentences = text.split(/\. (?=[A-Z])|\.$/).map((s) => s.trim()).filter(Boolean)
  let x: XKind | null = null
  for (const s of sentences) { const d = XDEF.find(([re]) => re.test(s)); if (d) x = d[1] }
  const out: Aura[] = []
  for (let s of sentences) {
    if (XDEF.some(([re]) => re.test(s))) continue
    if (/^X is /.test(s)) return false
    let m: RegExpExecArray | null
    if (/^In your opponent's Battle Phase, /.test(s)) { line.cond = { k: 'oppBattlePhase' }; s = s.replace(/^In your opponent's Battle Phase, /, '') }
    else if (/^In your turn, /.test(s)) { line.cond = { k: 'yourTurn' }; s = s.replace(/^In your turn, /, '') }
    else if (/^In your opponent's turn, /.test(s)) { line.cond = { k: 'oppTurn' }; s = s.replace(/^In your opponent's turn, /, '') }
    else if ((m = /^If (.+?), (this card|your opponent's) (.+)$/.exec(s))) { const c = cond(m[1]); if (!c) return false; line.cond = c; s = `${m[2]} ${m[3]}` }
    if (/^This card is not going to be retreated by Both Lose$/i.test(s)) { out.push({ k: 'noBothLose' }); continue }
    if (/^This card cannot be called$/i.test(s)) { out.push({ k: 'noCall' }); continue }
    if ((m = /^this card gets the ability 【([^】]+)】/i.exec(s))) { const kw = KWS.find((k) => k.toLowerCase() === m![1].toLowerCase()); if (!kw) return false; out.push({ k: 'kw', kw }); continue }
    if ((m = /^(This card|this card|Your opponent's character in (FRONT|BACK)|your opponent's character in (FRONT|BACK)|All your opponent's characters in WING) gets? (Power|R|Lv)([+-])(\d+|X0*|X)( and (Power|R)([+-])(\d+|X0*|X))?$/.exec(s))) {
      const slot = (m[2] || m[3] || (m[1].includes('WING') ? 'WING' : ''))?.toLowerCase() as 'front' | 'back' | 'wing' | ''
      const t = slot ? { k: 'oppSlot' as const, slot } : { k: 'this' as const }
      const add = (stat: string, sign: string, v0: string) => {
        const v = value(v0)
        if (!v || (v.x === 'paid' && !x)) return false
        if (v.x === 'paid') v.x = x!
        out.push({ k: 'stat', t, stat: stat.toLowerCase() as Stat, v, sign: sign === '+' ? 1 : -1 })
        return true
      }
      if (!add(m[4], m[5], m[6])) return false
      if (m[7] && !add(m[8], m[9], m[10])) return false
      continue
    }
    return false
  }
  line.auras = out
  return out.length > 0
}

function parseLine(raw: string, r: Rules): void {
  let t = norm(raw)
  // Keywords written as 【UNIQUE】【COUNTER】... at the start, with or without their reminder text.
  for (;;) {
    const m = /^【(UNIQUE|COUNTER|BLOCK|QUICK ATTACK|ONSLAUGHT|ASSAULT|AIR ATTACK|AIR STRIKE|Double Attack)】\s*/.exec(t)
    if (!m) break
    take(m[1], r)
    t = t.slice(m[0].length).replace(/^\((?:[^()]|\([^()]*\))*\)\s*/, '')
  }
  // One or more keywords on their own ("UNIQUE BLOCK", "COUNTER (...)").
  const kw = /^((?:(?:UNIQUE|COUNTER|BLOCK|AIR ATTACK|AIR STRIKE|QUICK ATTACK|ONSLAUGHT|ASSAULT|Double Attack)\s*)+)(\(.*\))?$/.exec(t)
  if (kw) { for (const k of kw[1].match(/UNIQUE|COUNTER|BLOCK|AIR ATTACK|AIR STRIKE|QUICK ATTACK|ONSLAUGHT|ASSAULT|Double Attack/g) || []) take(k, r); return }
  if (!t || /^\)?$/.test(t) || /^This effect can ?not be lost\.?\)?$/.test(t) || /^You can ?not have another (character|card) with the same name/.test(t)) return
  const m = /^(COUNTER·ACTI|TRIG|AUTO|ACTI)【([A-Z]+)(?:\/(ONCE|TWICE) PER TURN)?】\s*:\s*(.*)$/.exec(t)
  const line: Line = { kind: 'AUTO', zone: 'FIELD', times: 0, text: t, ok: false, steps: [], ifDo: [], may: [] }
  r.lines.push(line)
  if (!m) return
  line.kind = m[1] === 'COUNTER·ACTI' ? 'CACTI' : (m[1] as Kind)
  line.zone = m[2] as Zone
  line.times = m[3] === 'ONCE' ? 1 : m[3] === 'TWICE' ? 2 : 0
  const rest = m[4]
  if (line.kind === 'AUTO') { line.ok = aura(rest, line); return }
  if (line.kind === 'TRIG') {
    const w = /^(When [^,]+), (?:if (.+?), )?(.*)$/.exec(rest)
    if (!w) return
    const tr = TRIGS.find(([re]) => re.test(w[1]))
    const who = new RegExp(`^When your (opponent's )?(?:(${COLORS}) )?character(.*?) (attacks|is attacked|enters the field by calling|enters the field)$`).exec(w[1])
    if (tr) line.on = tr[1]
    else if (who) {
      const f = filt(who[2], who[3].replace(/ in its feature$/, ' in its features'))
      if (!f) return
      line.f = f
      line.on = who[1] ? (who[4] === 'attacks' ? 'oppAttack' as Trig : who[4].startsWith('enters') ? 'oppEnter' : 'oppAttacked' as Trig) : who[4] === 'attacks' ? 'yourAttack' : who[4] === 'is attacked' ? 'yourAttacked' : who[4] === 'enters the field by calling' ? 'yourCallEnter' : 'yourEnter' as Trig
      if (!['oppEnter', 'yourAttack', 'yourAttacked', 'yourCallEnter'].includes(line.on)) return
    } else return
    if (w[2]) { const c = cond(w[2]); if (!c) return; line.cond = c }
    line.ok = body(w[3], line)
    return
  }
  line.ok = body(rest, line)
}
function take(k: string, r: Rules) {
  if (k === 'UNIQUE') r.unique = true
  else if (k === 'COUNTER') r.counter = true
  else if (k === 'BLOCK') r.block = true
  else { const kw = KWS.find((x) => x.toLowerCase() === k.toLowerCase()); if (kw && !r.kws.includes(kw)) r.kws.push(kw) }
}

export function parse(text: string): Rules {
  const r: Rules = { unique: false, counter: false, block: false, kws: [], lines: [], ok: true, noCall: false }
  // A keyword's reminder text can run over two lines: join lines inside brackets first.
  const lines: string[] = []
  let depth = 0
  for (const l of text.split('\n')) {
    if (depth > 0 && lines.length) lines[lines.length - 1] += ' ' + l
    else lines.push(l)
    for (const ch of l) depth += ch === '(' || ch === '（' ? 1 : ch === ')' || ch === '）' ? -1 : 0
    if (depth < 0) depth = 0
  }
  for (const l of lines) if (l.trim()) parseLine(l, r)
  for (const l of r.lines) if (l.auras?.some((a) => a.k === 'noCall')) r.noCall = true
  r.ok = r.lines.every((l) => l.ok)
  return r
}
