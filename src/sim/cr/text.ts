// Reads CookieRun: Braverse card text and turns it into steps the rules engine can carry out.
//
// Card text is written in a small set of sentence shapes ("Select up to 1 of your opponent's
// Cookies.", "That Cookie receives 1 damage.") that combine freely. Each shape is read by one rule
// below. A card is only allowed into the simulator when every sentence on it was understood, so a
// half-understood card can never play wrongly: it is simply listed as "not in the simulator yet".

export type Filt = {
  color?: string; lv?: [op: '=' | '>=' | '<=', n: number]; hp?: [op: '=' | '>=' | '<=', n: number]
  name?: string; arena?: boolean; lacks?: string; flip?: boolean; type?: string
}
export type Sel = { who: 'opp' | 'you' | 'any'; other?: boolean; n: number; upto: boolean; f: Filt }
export type Tgt = 'that' | 'this' | 'attached' | 'battle' | 'allOpp' | 'allOther' | 'allYou'
export type Cond =
  | { k: 'breakLv'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'hand'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'support'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'trash'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'supportLess' }
  | { k: 'thisHp'; op: '>=' | '<=' | '='; n: number }
  | { k: 'has'; who: 'you' | 'opp'; other: boolean; f: Filt }
  | { k: 'second' }
  | { k: 'and'; a: Cond; b: Cond }
export type Cost =
  | { k: 'energy'; c: string }
  | { k: 'discard'; n: number; f: Filt }
  | { k: 'restThis' }
  | { k: 'trashSupport'; n: number; f: Filt }
  | { k: 'bounceSupport'; n: number; f: Filt }
  | { k: 'hpTop'; n: number }
  | { k: 'mill'; n: number }
  | { k: 'trashThis' }
  | { k: 'handToBreak'; n: number; f: Filt }
export type Dur = 'turn' | 'battle' | 'oppTurn'
export type Step =
  | { k: 'select'; sel: Sel }
  | { k: 'dmg'; t: Tgt; n: number }
  | { k: 'heal'; t: Tgt; n: number }
  | { k: 'atk'; t: Tgt; n: number; dur: Dur }
  | { k: 'def'; t: Tgt; n: number; dur: Dur }
  | { k: 'draw'; n: number; upto: boolean }
  | { k: 'discard'; n: number }
  | { k: 'mill'; n: number; upto: boolean }
  | { k: 'trashStage'; n: number }
  | { k: 'bounce'; t: Tgt }
  | { k: 'faint'; t: Tgt }
  | { k: 'trash'; t: Tgt }
  | { k: 'active'; t: Tgt }
  | { k: 'rest'; t: Tgt }
  | { k: 'hpTrash'; t: Tgt; n: number; upto: boolean }
  | { k: 'oppDiscard'; n: number }
  | { k: 'oppRestSupport'; n: number }
  | { k: 'activeSupport'; n: number }
  | { k: 'deckToSupport'; n: number; rested: boolean }
  | { k: 'flipToHand' }
  | { k: 'if'; c: Cond; steps: Step[] }
  | { k: 'opt'; costs: Cost[]; steps: Step[] }
export type Ability = { costs: Cost[]; steps: Step[]; once?: boolean; text: string }
export type Attack = { costs: Cost[]; name: string; dmg: number; then: Step[]; text: string }
export type Static =
  | { k: 'atk'; n: number; c?: Cond; mult?: boolean }
  | { k: 'defLv'; n: number; lv: number }
export type Compiled = {
  ok: boolean
  /** The sentences that were not understood, for the coverage report. */
  why: string[]
  attacks: Attack[]
  skills: Ability[]
  onPlay: Ability[]
  onFaint: Ability[]
  flip: Ability | null
  blocker: Cost[] | null
  statics: Static[]
  /** What an Item or Trap does, or the cost of placing a Stage. */
  play: Ability | null
}

class Miss extends Error {}
const miss = (s: string): never => { throw new Miss(s) }
const N = (s: string) => Number(s)
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3 }
const num = (s: string) => (s in WORDS ? WORDS[s] : N(s))
const cmp = (s: string | undefined): '>=' | '<=' | '=' => (!s ? '=' : /more|higher/.test(s) ? '>=' : '<=')
const LETTER = '[RYGBPKN]'

/** Reads a description of Cookies ("your opponent's LV.1 Cookies", "your other [R] Cookies whose remaining HP is 2 or less"). */
function target(src: string): { who: 'opp' | 'you'; other: boolean; f: Filt } {
  let s = ` ${src} `
  const f: Filt = {}
  let who: 'opp' | 'you' = 'you'
  let other = false
  const take = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    const m = re.exec(s)
    if (m) { fn(m); s = s.replace(m[0], ' ') }
  }
  take(/(?:in|from) your opponent's battle area|your opponent's|of your opponent's/, () => { who = 'opp' })
  take(/\b(?:an)?other\b/, () => { other = true })
  take(/that does not have \[(\w[\w ]*)\]/, (m) => { f.lacks = m[1] })
  take(/(?:with|whose|that has|that have) (\d+) or (less|more) HP remaining/, (m) => { f.hp = [cmp(m[2]), N(m[1])] })
  take(/(?:whose|with a?) remaining HP (?:is|of) (\d+)(?: or (less|more))?/, (m) => { f.hp = [cmp(m[2]), N(m[1])] })
  take(/LV\.(\d+)(?: or (higher|lower))?/, (m) => { f.lv = [cmp(m[2]), N(m[1])] })
  take(new RegExp(`\\[(${LETTER})\\]`), (m) => { f.color = m[1] })
  take(/\[Arena\]/, () => { f.arena = true })
  take(/that (?:has|have) FLIP/, () => { f.flip = true })
  take(/\[([^\]]+)\]/, (m) => { f.name = m[1] })
  if (s.replace(/\b(of|your|cookies?|in|from|the|battle|area)\b/gi, ' ').trim()) miss(`target: ${src}`)
  return { who, other, f }
}

/** Reads a description of cards in hand or in the support area ("1 [R] [Arena] card", "2 cards"). */
function cardFilter(src: string): Filt {
  let s = ` ${src} `
  const f: Filt = {}
  s = s.replace(new RegExp(`\\[(${LETTER})\\]`), (_, c) => { f.color = c; return ' ' })
  s = s.replace(/\[Arena\]/, () => { f.arena = true; return ' ' })
  s = s.replace(/LV\.(\d+)(?: or (higher|lower))?/, (_, n, o) => { f.lv = [cmp(o), N(n)]; return ' ' })
  s = s.replace(/that has FLIP/, () => { f.flip = true; return ' ' })
  s = s.replace(/\b(Cookie|Item|Trap|Stage)s?\b/, (_, t) => { f.type = t; return ' ' })
  if (s.replace(/\bcards?\b/gi, ' ').trim()) miss(`cards: ${src}`)
  return f
}

function cost(src: string): Cost {
  const s = src.trim().replace(/\.$/, '')
  let m: RegExpExecArray | null
  if ((m = new RegExp(`^((?:\\[${LETTER}\\])+)$`).exec(s))) return { k: 'energy', c: m[1].replace(/[[\]]/g, '') }
  if ((m = new RegExp(`^can be used as ((?:\\[${LETTER}\\])+)$`, 'i').exec(s))) return { k: 'energy', c: m[1].replace(/[[\]]/g, '') }
  if (/^rest this (card|cookie)$/i.test(s)) return { k: 'restThis' }
  if ((m = /^discard (\d+) (.*?)(?: from your hand)?$/i.exec(s))) return { k: 'discard', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^place (\d+) (.*?) from your support area into (?:the|your) trash$/i.exec(s))) return { k: 'trashSupport', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^return (\d+) (.*?) from your support area to your hand$/i.exec(s))) return { k: 'bounceSupport', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^place (\d+) cards? from the top of this Cookie's HP into (?:the|your) trash$/i.exec(s))) return { k: 'hpTop', n: N(m[1]) }
  if ((m = /^place (\d+) cards? from the top of your deck into (?:the|your) trash$/i.exec(s))) return { k: 'mill', n: N(m[1]) }
  if (/^place this (cookie|card) in (the|your) trash$/i.test(s)) return { k: 'trashThis' }
  if ((m = /^place (\d+) (.*?) from your hand into (?:the|your) break area$/i.exec(s))) return { k: 'handToBreak', n: N(m[1]), f: cardFilter(m[2]) }
  return miss(`cost: ${src}`)
}

function cond(src: string): Cond {
  const s = src.trim()
  let m: RegExpExecArray | null
  // "A and B" only when both halves are conditions on their own.
  const and = /^(.*?) and (there (?:is|are) .*)$/.exec(s)
  if (and) return { k: 'and', a: cond(and[1]), b: cond(and[2]) }
  if ((m = /^your( opponent's)? break area is LV\.(\d+) or (higher|lower)$/.exec(s))) return { k: 'breakLv', who: m[1] ? 'opp' : 'you', op: cmp(m[3]) as '>=' | '<=', n: N(m[2]) }
  if ((m = /^there are (\d+) cards? or (less|more) in your( opponent's)? (hand|support area|trash)$/.exec(s))) {
    return { k: m[4] === 'hand' ? 'hand' : m[4] === 'trash' ? 'trash' : 'support', who: m[3] ? 'opp' : 'you', op: cmp(m[2]) as '>=' | '<=', n: N(m[1]) }
  }
  if (/^there are less cards in your support area than your opponent's support area$/.test(s)) return { k: 'supportLess' }
  if ((m = /^this Cookie's remaining HP is (\d+)(?: or (less|more))?$/.exec(s))) return { k: 'thisHp', op: cmp(m[2]), n: N(m[1]) }
  if ((m = /^there is (a|an|another) (.*?) in your( opponent's)? battle area$/.exec(s))) {
    const t = target(m[2])
    return { k: 'has', who: m[3] ? 'opp' : 'you', other: m[1] === 'another', f: t.f }
  }
  if ((m = /^one of your( opponent's)? Cookies is LV\.(\d+)$/.exec(s))) return { k: 'has', who: m[1] ? 'opp' : 'you', other: false, f: { lv: ['=', N(m[2])] } }
  if ((m = /^(?:the remaining HP of )?one of your Cookies(?:'s remaining HP)? is (\d+)$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { hp: ['=', N(m[1])] } }
  if ((m = /^(\d+) of your Cookies has (\d+) HP$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { hp: ['=', N(m[2])] } }
  if (/^you started the game going second$/.test(s)) return { k: 'second' }
  return miss(`if: ${src}`)
}

const who = (s: string): Tgt | null =>
  /^th(at|ose) Cookies?$/i.test(s) ? 'that' : /^this Cookie$/i.test(s) ? 'this' : /^the (?:LV\.\d+ or higher )?Cookie with this card attached for HP$/i.test(s) ? 'attached' : null

/** One sentence, without its "Then," or "If ..., " opening. */
function act(src: string, attack: boolean): Step {
  const s = src.trim()
  let m: RegExpExecArray | null
  let t: Tgt | null
  if ((m = /^Select (up to )?(\d+) (?:of )?(.*)\.$/i.exec(s))) {
    const x = target(m[3])
    return { k: 'select', sel: { who: x.who, other: x.other, n: N(m[2]), upto: !!m[1], f: x.f } }
  }
  if ((m = /^(Th(?:at|ose) Cookies?|This Cookie) receives? (\d+) damage(?: each)?\.$/i.exec(s))) return { k: 'dmg', t: who(m[1])!, n: N(m[2]) }
  if ((m = /^Deals (\d+) damage to each of those Cookies\.$/i.exec(s))) return { k: 'dmg', t: 'that', n: N(m[1]) }
  if ((m = /^All of your opponent's Cookies receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'allOpp', n: N(m[1]) }
  if ((m = /^Deals (\d+) damage to all of your opponent's Cookies\.$/i.exec(s))) return { k: 'dmg', t: 'allOpp', n: N(m[1]) }
  if ((m = /^All other Cookies receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'allOther', n: N(m[1]) }
  if (attack && (m = /^Deals (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'battle', n: N(m[1]) }
  if ((m = /^(.*?) gains? \+(\d+) HP\.$/i.exec(s)) && (t = who(m[1]))) return { k: 'heal', t, n: N(m[2]) }
  if ((m = /^During this (turn|battle), (.*?) gains? \+(\d+) attack damage\.$/i.exec(s)) && (t = who(m[2]))) return { k: 'atk', t, n: N(m[3]), dur: m[1] as Dur }
  if ((m = /^During this (turn|battle), (.*?) deals? (?:an additional )?-(\d+) attack damage\.$/i.exec(s)) && (t = who(m[2]))) return { k: 'atk', t, n: -N(m[3]), dur: m[1] as Dur }
  if ((m = /^(.*?) deals an additional -(\d+) attack damage\.$/i.exec(s)) && (t = who(m[1]))) return { k: 'atk', t, n: -N(m[2]), dur: 'turn' }
  if ((m = /^During your opponent's next turn, (.*?) receives? -(\d+) attack damage\.$/i.exec(s)) && (t = who(m[1]))) return { k: 'def', t, n: N(m[2]), dur: 'oppTurn' }
  if ((m = /^During this (turn|battle), (.*?) receives? -(\d+) attack damage\.$/i.exec(s)) && (t = who(m[2]))) return { k: 'def', t, n: N(m[3]), dur: m[1] as Dur }
  if ((m = /^(?:You can )?draw (up to )?(\d+) cards?(?: from your deck)?\.$/i.exec(s))) return { k: 'draw', n: N(m[2]), upto: !!m[1] || /^You can/i.test(s) }
  if ((m = /^Discard (\d+) cards?\.$/i.exec(s))) return { k: 'discard', n: N(m[1]) }
  if ((m = /^Place (up to )?(\d+) cards? from the top of your deck into (?:the|your) trash\.$/i.exec(s))) return { k: 'mill', n: N(m[2]), upto: !!m[1] }
  if ((m = /^Place up to (\d+) of your opponent's stage cards in the trash\.$/i.exec(s))) return { k: 'trashStage', n: N(m[1]) }
  if ((m = /^Return (th(?:at|ose) Cookies?|this Cookie) to (?:your|its owner's|their) hand\.$/i.exec(s))) return { k: 'bounce', t: who(m[1])! }
  if ((m = /^Make (th(?:at|ose) Cookies?|this Cookie) faint\.$/i.exec(s))) return { k: 'faint', t: who(m[1])! }
  if ((m = /^Place (th(?:at|ose) Cookies?) in(?:to)? (?:the|your opponent's|its owner's) trash\.$/i.exec(s))) return { k: 'trash', t: 'that' }
  if ((m = /^Set (th(?:at|ose) Cookies?|this Cookie) as active\.$/i.exec(s))) return { k: 'active', t: who(m[1])! }
  if ((m = /^(?:Rest|Set) (th(?:at|ose) Cookies?)(?: as rested)?\.$/i.exec(s))) return { k: 'rest', t: 'that' }
  if ((m = /^Place (up to )?(\d+) cards? from the top of that Cookie's HP into (?:the|your opponent's|its owner's) trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'that', n: N(m[2]), upto: !!m[1] }
  if ((m = /^Your opponent places (\d+) cards? from their hand into their trash\.$/i.exec(s))) return { k: 'oppDiscard', n: N(m[1]) }
  if ((m = /^Your opponent rests (\d+) active cards? in their support area\.$/i.exec(s))) return { k: 'oppRestSupport', n: N(m[1]) }
  if ((m = /^Set up to (\d+) cards? (?:from|in) your support area as active\.$/i.exec(s))) return { k: 'activeSupport', n: N(m[1]) }
  if ((m = /^Take (\d+) cards? from the top of your deck and place (?:it|them) in your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested' }
  if (/^Return this Cookie to your hand\.$/i.test(s)) return { k: 'bounce', t: 'this' }
  return miss(src)
}

/** Splits a line into sentences. "LV.2" is not the end of a sentence. */
const sentences = (s: string) => s.split(/(?<=\.)\s+(?=[A-Z<[(])/).map((x) => x.trim()).filter(Boolean)

/** A run of sentences: what an Item does, or what follows an attack. */
function steps(src: string, attack: boolean): Step[] {
  const out: Step[] = []
  let into = out
  for (let s of sentences(src)) {
    if (/^Then,\s*/i.test(s)) {
      s = s.replace(/^Then,\s*/i, '')
      s = s[0].toUpperCase() + s.slice(1)
      into = out
    }
    // A cost in the middle of the text is optional and covers the rest of that thought.
    const costs: Cost[] = []
    let m: RegExpExecArray | null
    while ((m = /^<([^>]+)>\s*/.exec(s))) { costs.push(cost(m[1])); s = s.slice(m[0].length) }
    if (costs.length) {
      const o: Step = { k: 'opt', costs, steps: [] }
      out.push(o)
      into = o.steps
      if (!s) continue
      s = s[0].toUpperCase() + s.slice(1)
    }
    if ((m = /^If (.*?), (.*)$/i.exec(s))) {
      const rest = m[2][0].toUpperCase() + m[2].slice(1)
      into.push({ k: 'if', c: cond(m[1]), steps: [act(rest, attack)] })
    } else into.push(act(s, attack))
  }
  return out
}

const TAG = /^\[(Activate|Once Per Turn|On Play|Your Turn|Blocker|EXTRA|Special Play|Awaken|Equip|Skill)\]\s*/

export function compile(type: string, text: string): Compiled {
  const c: Compiled = { ok: true, why: [], attacks: [], skills: [], onPlay: [], onFaint: [], flip: null, blocker: null, statics: [], play: null }
  const cookie = type === 'Cookie' || type === 'FLIP' || type === 'Extra'
  if (type === 'Extra') { c.ok = false; c.why.push('Extra Deck cards are not in the simulator yet') }
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  let first = true
  for (const line of lines) {
    try {
      let s = line
      const tags = new Set<string>()
      let m: RegExpExecArray | null
      while ((m = TAG.exec(s))) { tags.add(m[1]); s = s.slice(m[0].length) }
      for (const t of ['EXTRA', 'Special Play', 'Awaken', 'Equip', 'Skill', 'Your Turn']) if (tags.has(t)) miss(`[${t}]`)
      if (/^FLIP:\s*/.test(s)) {
        s = s.replace(/^FLIP:\s*/, '')
        const costs: Cost[] = []
        while ((m = /^<([^>]+)>\s*/.exec(s))) { costs.push(cost(m[1])); s = s.slice(m[0].length) }
        if (/^Return this Cookie to your hand\.$/.test(s)) c.flip = { costs, steps: [{ k: 'flipToHand' }], text: line }
        else c.flip = { costs, steps: steps(s[0].toUpperCase() + s.slice(1), false), text: line }
        continue
      }
      if (/^Then,/i.test(s) && c.attacks.length && !tags.size) {
        c.attacks[c.attacks.length - 1].then.push(...steps(s, true))
        c.attacks[c.attacks.length - 1].text += ' ' + line
        continue
      }
      // Newer cards print a title above an effect ("Pterosaur Flight"). It has no meaning in play.
      if (cookie && !tags.size && !/[<[\d]/.test(s) && (!/\.$/.test(s) || /\.\.\.$/.test(s)) && s.length <= 48) continue
      const costs: Cost[] = []
      while ((m = /^<([^>]+)>\s*/.exec(s))) { costs.push(cost(m[1])); s = s.slice(m[0].length) }
      const ab = (): Ability => ({ costs, steps: steps(s, false), once: tags.has('Once Per Turn'), text: line })
      if (!cookie) {
        if (type === 'Stage') {
          if (first) {
            if (!/^Place in your stage area\.$/.test(s)) miss(s)
            c.play = { costs, steps: [], text: line }
          } else {
            if (/^Both players/.test(s)) miss(s)
            c.skills.push(ab())
          }
        } else {
          if (!first) miss(s)
          c.play = ab()
        }
        continue
      }
      if (/^\(When one of your opponent's Cookies attacks, you can redirect the attack to this Cookie\.\)$/.test(s)) { c.blocker = costs; continue }
      if (tags.has('Blocker')) miss(s)
      if (tags.has('On Play')) { c.onPlay.push(ab()); continue }
      if ((m = /^When this Cookie faints, (.*)$/.exec(s))) {
        s = m[1]
        while ((m = /^<([^>]+)>\s*/.exec(s))) { costs.push(cost(m[1])); s = s.slice(m[0].length) }
        s = s[0].toUpperCase() + s.slice(1)
        c.onFaint.push(ab())
        continue
      }
      if (costs.length && costs[0].k === 'energy' && !tags.has('Activate')) {
        if ((m = /^Deals (\d+) damage\.\s*(.*)$/.exec(s))) {
          c.attacks.push({ costs, name: '', dmg: N(m[1]), then: m[2] ? steps(m[2], true) : [], text: line })
          continue
        }
        // Newer cards name their attacks: "Flying Pick 4".
        if ((m = /^([^<>]*?[^\d<>\s])\s+(\d+)(?:\s+(Then,.*))?$/.exec(s)) && !/\bdamage\b|^(Select|Draw|Place|Return|If|During)\b/.test(m[1])) {
          c.attacks.push({ costs, name: m[1], dmg: N(m[2]), then: m[3] ? steps(m[3], true) : [], text: line })
          continue
        }
      }
      if (costs.length || tags.has('Activate')) { c.skills.push(ab()); continue }
      // No cost and no label: a rule that is always on.
      if ((m = /^If (.*?), this Cookie gains ([+x])(\d+) attack damage\.$/.exec(s))) { c.statics.push({ k: 'atk', n: N(m[3]), c: cond(m[1]), mult: m[2] === 'x' }); continue }
      if ((m = /^This Cookie receives -(\d+) attack damage from LV\.(\d+) Cookies\.$/.exec(s))) { c.statics.push({ k: 'defLv', n: N(m[1]), lv: N(m[2]) }); continue }
      miss(s)
    } catch (e) {
      if (!(e instanceof Miss)) throw e
      c.ok = false
      c.why.push(e.message)
    } finally {
      first = false
    }
  }
  if (cookie && type !== 'Extra' && !c.attacks.length) { c.ok = false; c.why.push('no attack found') }
  return c
}
