// Deck skills (Jeff, 2026-12-19: "each deck gameplan now has its own set of skills but some skills will have effect on other decks just for general learning
// and overall growth, but it will mostly affect the deck it is for").
//
// Each skill is one thing Jeff does with one of EcoEco's decks, read from his recorded games against Expert (his good plays, and Expert's misplays with the
// same deck) and from his own game plan for the deck (tools/cookierun/DECK-SKILLS.md). A skill never forces a move: it adds a few win-chance points to an
// option (one choice) or to a whole-turn plan that makes that choice, and the sample games still decide. A skill counts in full for the deck it was learned
// on, and at `spill` (a quarter) for every other deck: general learning. Skills marked for every deck ('*') count in full everywhere.
import { Match, isCookie, type Side, type Opt, tagOf } from './engine.js'

/** EcoEco's 19 decks as Jeff saved them on the site (2026-12-19), by card number without the alternate-art suffix. A deck is recognised when at least
 * 60% of its card numbers match (alternate builds of the same deck still count). */
export const ECO_DECKS: Record<string, string> = {
  'Red Arena': 'p-106 p-163 p-175 bs1-022 bs3-021 bs6-020 bs7-002 bs7-011 bs7-019 bs7-021 p-103 st1-020 st6-017 bs12-002 bs12-004 bs12-013 bs12-015 bs12-016',
  'Arena Blue': 'p-117 p-178 bs6-085 bs7-067 bs7-070 bs7-072 bs7-078 bs7-084 bs9-093 p-105 st9-018 bs11-065 bs12-058 bs12-060 bs12-066 bs12-070 bs12-072 bs12-073',
  'Purple Arena': 'p-120 p-121 bs2-079 bs4-089 bs4-107 bs7-088 bs7-096 bs7-100 bs9-117 bs12-078 bs12-080 bs12-085 bs12-087 bs12-088 bs12-089 bs12-090 bs12-091 bs12-092 bs12-093',
  'Black Arena': 'bs11-103 bs11-106 bs11-110 bs11-114 bs12-095 bs12-096 bs12-098 bs12-099 bs12-100 bs12-102 bs12-105 bs12-107 bs12-108 bs12-109 bs12-110 bs12-111 bs12-112',
  'Black DEC': 'p-156 p-162 bs11-092 bs11-094 bs11-100 bs11-101 bs11-103 bs11-104 bs11-106 bs11-108 bs11-110 bs11-111 bs11-112 bs11-113 bs11-114 bs11-115',
  Purple: 'p-155 p-161 bs2-062 bs2-079 bs2-080 bs4-098 bs4-107 bs5-100 bs9-117 st5-008 st5-020 bs10-116 bs10-120 bs11-089 st10-002 st10-006 st10-007 st10-008 st10-013 bs10-122',
  'Arena Green': 'p-115 bs1-056 bs4-049 bs7-046 bs7-049 bs7-056 bs7-057 bs7-059 bs7-062 bs7-064 bs8-059 p-104 st3-016 st3-020 st8-018 bs10-053 bs12-042 bs12-047 bs12-048',
  'BS13 Standard Red': 'bs3-006 bs6-010 st1-020 st6-002 st6-005 st6-008 bs13-001 bs13-004 bs13-010 bs13-011 bs13-013 bs13-014 bs13-015 bs13-016 bs13-017 bs13-019',
  'BS13 Hollyberry': 'bs3-006 bs3-017 bs3-019 bs3-021 bs6-010 bs9-017 st1-020 st6-002 st6-005 st6-008 st6-018 bs11-003 bs11-005 bs11-014 bs11-017 bs13-010 bs13-015 bs13-017',
  'BS13 Hound Deck': 'bs1-026 bs8-010 bs8-012 bs8-013 bs8-016 bs8-017 bs8-022 st1-020 st6-005 bs10-003 bs11-005 bs11-014 bs11-018 bs13-001 bs13-010 bs13-011 bs13-017',
  'BS13 Red Shadow Milk': 'bs1-009 bs3-021 bs4-004 bs6-010 bs7-006 bs9-012 bs9-015 bs9-023 st1-020 st6-005 bs10-003 bs11-005 bs13-001 bs13-011 bs13-013 bs13-017',
  'Arena Yellow': 'p-110 p-111 p-176 bs7-030 bs7-038 bs7-042 st2-016 st7-005 st7-017 bs12-020 bs12-022 bs12-029 bs12-032 bs12-033 bs12-034 bs12-035 bs12-037',
  'BS13 Millennial Tree': 'p-097 bs1-050 bs3-028 bs3-045 bs4-024 bs4-038 bs4-042 bs6-025 bs9-025 bs9-031 bs9-032 bs9-041 bs9-044 bs9-046 st2-016 st7-008 bs10-049 bs11-035 bs11-036',
  'BS13 Yam Time': 'bs1-050 st7-005 st7-006 st7-017 bs10-049 bs11-036 bs13-023 bs13-024 bs13-025 bs13-028 bs13-030 bs13-031 bs13-033 bs13-034 bs13-035 bs13-036 bs13-037',
  'BS13 Cheese': 'bs1-050 bs3-025 bs3-028 bs3-043 bs4-042 bs8-026 bs8-032 bs8-034 bs8-050 bs9-024 bs9-025 bs9-031 bs9-032 bs9-041 bs9-046 st2-016 st7-017 bs10-049 bs11-034',
  'BS13 ESC': 'p-129 bs1-037 bs1-050 bs9-025 bs9-032 bs9-044 bs9-046 st2-016 st7-017 bs10-038 bs10-040 bs10-043 bs10-046 bs10-047 bs10-049 bs11-036 bs9-041 st2-014',
  'BS13 Bamboo': 'bs1-057 bs4-049 bs8-059 bs9-060 st8-007 st8-009 st8-018 bs10-072 bs13-039 bs13-041 bs13-042 bs13-045 bs13-048 bs13-049 bs13-052 bs13-053 bs13-054 bs13-055 st3-020',
  'BS13 Flour': 'bs1-078 bs6-044 bs8-052 bs8-059 bs8-060 bs8-067 bs8-072 bs9-069 st3-019 st8-007 st8-009 st8-017 st8-018 bs11-053 bs13-041 bs13-042 bs13-052',
  'BS13 Green Shadow Milk': 'bs6-044 bs6-051 bs8-052 bs8-067 bs8-072 bs9-050 bs9-060 bs9-069 bs9-070 st3-019 st3-020 st8-007 st8-009 bs11-046 bs13-041 bs13-042 bs13-052 bs8-059',
}
const SETS = Object.fromEntries(Object.entries(ECO_DECKS).map(([k, v]) => [k, new Set(v.split(' '))]))
const base = (id: string) => (id.split('-').length === 3 ? id.replace(/-\d+$/, '') : id)
const known = new WeakMap<object, (string | null)[]>()
/** Which of EcoEco's decks a player is using, or null for any other deck. */
export function ecoDeck(m: Match, p: Side): string | null {
  let v = known.get(m.setup)
  if (!v) {
    v = [0, 1].map((q) => {
      const s = new Set((m.setup.decks[q] as string[]).map(base))
      let best: string | null = null, sc = 0
      for (const [k, set] of Object.entries(SETS)) {
        let both = 0
        for (const x of s) if (set.has(x)) both++
        const j = both / (s.size + set.size - both)
        if (j > sc) { sc = j; best = k }
      }
      return sc >= 0.6 ? best : null
    })
    known.set(m.setup, v)
  }
  return v[p]
}

/** One skill: the deck it was learned on ('*' for every deck), what Jeff does, and the win-chance points it adds to an option (negative: Jeff avoids it). */
/** Switches for the lab (tools/cookierun/ab.ts can't reach these through W): 0 turns a rule or skill off. */
export const DSW: Record<string, number> = { yamStart: 1, yamStageUse: 1, yamStageBeforeKaymak: 1, bambooStart: 1, bambooSwapUse: 1, bambooSwapFirst: 1, safeChip: 1, sureKo: 1, hitSomebody: 1, breakMath: 1, keepPaidTrap: 1, trapIdle: 1, attackThenHit: 1, snapHand: 1, emptyFirm: 1, grimoire: 1, purpleStart: 1, lateFill: 1, lateDraw: 1, trapSomebody: 1, goneTarget: 1, handHit: 1, timekeeperLast: 1, glitterSecond: 1, raSecondOut: 1, tuckTarget: 1, tuckOwn: 1, lateSmall: 1, jujubeKeepCookie: 1, flourIdle: 1, mtSugarFirst: 1, boardRethink: 1, parfaitCombo: 1, milkTrade: 1, selfFaint: 1, jewelFirst: 1, ownFaint: 1, velvetTurn: 1, stageFirst: 1, ownHit: 1, tkCase: 1, flipFinish: 1, trapTwo: 1, extraDraws: 1, malaBack: 1, dancheongTurn: 1, twinKey: 1, koRethink: 1, planIdle: 1, smallKo: 1, lastLifeHp: 1, awakenTimekeeper: 1, houndRefill: 1, reviveIdle: 1, flipKo: 1, lateItem: 1, lastSmall: 1, trapExtra: 1, mendPlan: 1, jujubeTurn: 1, holdTurn: 1, skillKo: 1, houndBack: 0.02, redSupport: 1, healWaste: 1, fullHit: 1, cheapKo: 1, jujubeTrap: 1, jujubeDuel: 1 }

export type DeckSkill = { id: string; deck: string; why: string; pts: (m: Match, x: Opt, p: Side) => number }

const nm = (m: Match, u?: number) => (u == null ? '' : m.def(u).name)
const no = (m: Match, u?: number) => (u == null ? '' : m.def(u).no)
const mine = (m: Match, p: Side, name: string) => m.cookies(p).some((c) => m.def(c.uid).name === name)
const inBrk = (m: Match, p: Side, f: (u: number) => boolean) => m.P(p).brk.some(f)
const kind = (m: Match) => m.req!.kind
const isArena = (m: Match, u?: number) => u != null && tagOf(m.def(u)) === 'Arena'
const myTurn = (m: Match, p: Side) => m.s.active === p
/** An On Play that works when the Cookie comes down now (not one marked [Your Turn] on the other player's turn). */
const usefulOnPlay = (m: Match, u: number, p: Side) => m.rl(u).onPlay.some((ab) => !ab.from && (!ab.yourTurn || myTurn(m, p)))
const attackLeft = (m: Match) => m.req!.opts.some((y) => y.t === 'attack')
/** Kaymak Cookie's skill now would leave my Cookies short of 3 face-up HP cards, so its +1 HP would not come. */
const kaymakShort = (m: Match, u: number, p: Side) => {
  const up = m.cookies(p).reduce((n, c) => n + c.hp.filter((h) => h.up).length, 0)
  const c = m.cookies(p).find((y) => y.uid === u)
  return up + (c && c.hp.some((h) => !h.up) ? 1 : 0) < 3
}
/** A move still open this turn that turns my HP cards face-up first: The Halite Monastery placed or used, or the Halite Gauntlet Item. */
const upSource = (m: Match, y: Opt, p: Side) => monasteryUse(m, y, p) || ((y.t === 'stage' || y.t === 'item') && /^(The Halite Monastery|Halite Gauntlet)$/.test(nm(m, y.uid)))
/** Shadow Milk Cookie BS9-010 waits in the Extra Deck, none is out yet, and a second LV.1 faint on this turn of the other player would let it come out next turn. */
const milkWaits = (m: Match, p: Side) => !myTurn(m, p) && m.P(p).extra.some((u) => no(m, u) === 'BS9-010') && !m.cookies(p).some((c) => no(m, c.uid) === 'BS9-010') && m.breakLv(p) <= 6
const paysOwnHp = (m: Match, u: number) => /\[On Play\] <Place 1 card from the top of this Cookie's HP into the trash\.>/.test(m.def(u).text ?? '')
const JEWEL_CARD = 'Blooming Dancheong Jewel'
/** Not Jewel first (replay roYSJ8745 turn 6, 3 support): the support would then be short for Shadow Milk Cookie (BS9-010) to hit their Shadow Milk Cookie and take 1 HP from it,
 * whether mine is out already or can still come out of the Extra Deck this turn. `up`: the support ready this turn. */
const milkFirst = (m: Match, p: Side, up: number): boolean => {
  const o = (1 - p) as Side
  if (!DSW.milkTrade || m.breakLv(o) >= 7 || !m.cookies(o).some((c) => no(m, c.uid) === 'BS9-010')) return false
  const c = m.cookies(p).find((k) => no(m, k.uid) === 'BS9-010' && !k.rested)
  const u = c?.uid ?? (m.cookies(p).length < 2 ? m.P(p).extra.find((x) => { const e = m.rl(x).extra?.c; return no(m, x) === 'BS9-010' && (!e || m.holds(e, { p, self: x, sel: [] })) }) : undefined)
  if (u == null) return false
  const hit = energyOf(m.atkCosts(p, u, 0))
  return up >= hit && up - 1 < Math.min(up, hit + 1)
}
/** Jeff, 2026-12-30: "usually jewel is better before attacking anyway, case to case basis still". The option that uses Blooming Dancheong Jewel now, when one of their Cookies has
 * the 3 HP it needs and the support pays for it and for an attack that is open; on its target question, the lowest HP Cookie it can hit. Null when there is nothing to lean to. */
export function jewelStep(m: Match): number | null {
  const r = m.req
  if (!r || !DSW.jewelFirst || !myTurn(m, r.p as Side)) return null
  const p = r.p as Side, theirs = m.cookies((1 - p) as Side)
  if (r.kind === 'target' && r.text.startsWith(JEWEL_CARD)) {
    const hp = (u?: number) => theirs.find((c) => c.uid === u)?.hp.length ?? 99
    const i = r.opts.reduce((b, y, j) => (hp(y.uid) < hp(r.opts[b].uid) ? j : b), 0)
    return hp(r.opts[i].uid) < 99 ? i : null
  }
  if (r.kind !== 'main' || !theirs.some((c) => c.hp.length >= 3) || milkFirst(m, p, m.active(p).length)) return null
  const j = r.opts.findIndex((y) => y.t === 'item' && nm(m, y.uid) === JEWEL_CARD), e = m.active(p).length
  const cost = (y: Opt) => m.atkCosts(p, y.uid!, y.a ?? 0).reduce((n, k) => n + (k.k === 'energy' ? k.c.length : 0), 0)
  return j >= 0 && r.opts.some((y) => y.t === 'attack' && cost(y) < e) ? j : null
}
/** The same, looked for from the start of the turn (the support card is still to come). */
export const mayJewel = (m: Match): boolean => { const p = m.req?.p as Side; return !!DSW.jewelFirst && !!m.req && myTurn(m, p) && m.P(p).hand.some((u) => nm(m, u) === JEWEL_CARD) && m.cookies((1 - p) as Side).some((c) => c.hp.length >= 3) && !milkFirst(m, p, m.active(p).length + (m.req.kind === 'support' ? 1 : 0)) }
/** A 1 HP Cookie whose faint effect works on my own turn, after which it goes to the trash and not my break area (the Cake Hounds, Pomegranate Cake Shaman). */
const cycles = (m: Match, u: number) => isCookie(m.def(u)) && m.def(u).type !== 'FLIP' && m.def(u).hp <= 1 && m.rl(u).onFaint.some((q) => q.yourTurn)
const VELVET = 'BS8-010', SHAMAN = 'BS8-013', CHOCO = 'BS8-016', OASIS = 'Desert Oasis'
/** An attack that makes 1 of my own Cookies faint, or takes its last HP, after it (Red Velvet Cookie, Nutmeg Tiger Cookie). */
const eatsOwn = (m: Match, u: number) => [VELVET, 'BS11-014'].includes(no(m, u))
/** Desert Oasis is out and ready. */
const oasisReady = (m: Match, p: Side) => { const g = m.P(p).stage; return !!g && !g.rested && nm(m, g.uid) === OASIS }
/** Jeff's turn with Red Velvet Cookie (replay jfAjWch7Q, every turn from 6 to 16; his yes 2026-12-30), one step at a time: a Cake Hound or Pomegranate Cake Shaman comes down
 * first, Desert Oasis gives +1 (a Shaman pays the HP and brings a Cake Hound from the trash), the attack, the Cake Hound faints for its effect, then Red Velvet Cookie's skill
 * for 1 more damage. With another attacker out it is the same without the last two steps. Null: nothing to lean to here. */
export function houndStep(m: Match): number | null {
  const r = m.req
  if (!r || !DSW.velvetTurn || !myTurn(m, r.p as Side)) return null
  const p = r.p as Side, P = m.P(p), out = m.cookies(p), up = m.active(p).length
  const at = (f: (y: Opt) => boolean) => { const i = r.opts.findIndex(f); return i >= 0 ? i : null }
  const hero = out.filter((c) => !cycles(m, c.uid)).sort((a, b) => Number(no(m, b.uid) === VELVET) - Number(no(m, a.uid) === VELVET) || Number(a.rested) - Number(b.rested))[0]
  if (!hero) return null
  if (r.kind === 'discard' && /pay HP from/.test(r.text)) return at((y) => y.uid != null && cycles(m, y.uid))
  if (r.kind === 'target' && r.text.startsWith(OASIS)) return at((y) => y.uid === hero.uid)
  if (r.kind === 'take' && r.text.startsWith('Pomegranate Cake Shaman')) return (hero.hp.length <= 4 ? at((y) => no(m, y.uid) === CHOCO) : null) ?? at((y) => y.uid != null && cycles(m, y.uid))
  if (r.kind !== 'main') return null
  const attacks = r.opts.map((y, i) => ({ y, i })).filter(({ y }) => y.t === 'attack' && y.uid === hero.uid)
  if (!attacks.length) {
    // The attack is done and one of mine fainted: the 1 damage of Red Velvet Cookie's skill.
    return no(m, hero.uid) === VELVET && m.s.faintLog.some((f) => f.p === p && f.turn === m.s.turn) ? at((y) => y.t === 'skill' && y.uid === hero.uid) : null
  }
  const small = out.find((c) => cycles(m, c.uid)), eats = eatsOwn(m, hero.uid)
  const back = P.trash.some((u) => cycles(m, u) && no(m, u) !== SHAMAN)
  const ready = oasisReady(m, p)
  if (!small && out.length < 2) {
    const shaman = ready && back ? at((y) => y.t === 'play' && no(m, y.uid) === SHAMAN) : null
    const hound = at((y) => y.t === 'play' && y.uid != null && cycles(m, y.uid) && no(m, y.uid) !== SHAMAN)
    const i = shaman ?? (eats || ready ? hound : null)
    if (i != null) return i
  }
  // Desert Oasis is placed first when the attack can still be paid after it.
  const cost = energyOf(m.atkCosts(p, hero.uid, attacks[0].y.a ?? 0))
  const place = at((y) => y.t === 'stage' && nm(m, y.uid) === OASIS)
  if (place != null && !P.stage && up >= cost + 2) return place
  if (ready && small && (!eats || (no(m, small.uid) === SHAMAN && back) || P.hand.some((u) => cycles(m, u)))) { const i = at((y) => y.t === 'skill' && y.uid === P.stage!.uid); if (i != null) return i }
  // The highest Cookie this turn can still knock out, else the one closest to it.
  const extra = eats && no(m, hero.uid) === VELVET && small ? 1 : 0
  const val = (y: Opt) => { const c = m.cookies((1 - p) as Side).find((k) => k.uid === y.target); if (!c) return -99; const left = c.hp.length - m.damage(y.uid!, y.a ?? 0, c.uid) - extra; return left <= 0 ? 10 + (m.def(c.uid).lv ?? 1) : -left }
  return attacks.reduce((b, z) => (val(z.y) > val(b.y) ? z : b)).i
}
/** Whether that turn can be looked for at all: Red Velvet Cookie, or Desert Oasis with any attacker, and a Cake Hound to go with it. */
export const mayHound = (m: Match): boolean => {
  const p = m.req?.p as Side
  if (!m.req || !DSW.velvetTurn || !myTurn(m, p) || m.s.turn < 2) return false
  const P = m.P(p), have = [...P.hand, ...m.cookies(p).map((c) => c.uid)]
  return have.some((u) => cycles(m, u)) && m.cookies(p).some((c) => !c.rested && !cycles(m, c.uid) && (eatsOwn(m, c.uid) || oasisReady(m, p) || P.hand.some((u) => nm(m, u) === OASIS)))
}
/** An attack that knocks its target out by itself needs no Jewel first. */
const attackKills = (m: Match, x: Opt) => { const c = m.cookies((1 - m.req!.p) as Side).find((k) => k.uid === x.target); return !!c && m.damage(x.uid!, x.a ?? 0, c.uid) >= c.hp.length }
/** The Halite Monastery's own skill (rest it: turn 1 HP card face-up), while one of my Cookies still has a face-down HP card. */
const monasteryUse = (m: Match, x: Opt, p: Side) => x.t === 'skill' && x.uid != null && m.P(p).stage?.uid === x.uid && !m.P(p).stage!.rested && nm(m, x.uid) === 'The Halite Monastery' && m.cookies(p).some((c) => c.hp.some((h) => !h.up))

/** Jeff, 2026-12-19: Yellow Shadow Milk may come out before break LV.6 to close out a game, when the opponent's break area is at LV.6 or higher. */
const shadowClose = (m: Match, p: Side) => m.breakLv((1 - p) as Side) >= 6

/** An On Play that would do something now: one that hits only LV.1 Cookies needs an opponent's LV.1 Cookie in play (Mala Longxia Cookie). */
const onPlayNow = (m: Match, u: number, p: Side) => usefulOnPlay(m, u, p) && (!/opponent's LV\.1 Cookies/.test(m.def(u).text ?? '') || m.cookies((1 - p) as Side).some((c) => m.def(c.uid).lv === 1))
/** trapTwo (Jeff, 2026-12-30, replay XfKChiRso turn 16: Shadow Milk Cookie, 6 HP, took 3 and then 3 again with a payable Trap in hand): the attacks still coming this turn
 * would knock out my LV.3 Cookie together, and this Trap would keep it in play. Which of the attacks gets the Trap is case by case ("sometimes i trap on the 2nd attack for them
 * to waste their support"), so the plus is small and the same on every attack: only letting all of them through loses by it. */
function trapTwo(m: Match, x: Opt, p: Side): boolean {
  const f = m.fight
  if (!DSW.trapTwo || kind(m) !== 'trap' || x.t !== 'trap' || x.uid == null || !f || f.p === p || (m.def(f.target).lv ?? 0) < 3) return false
  const o = (1 - p) as Side, t = m.find(f.target)
  if (!t || t.p !== p) return false
  type S = { k: string; n?: number; c?: unknown; steps?: S[] }
  const sum = (steps: S[], q: Side, sign: 1 | -1): number => steps.reduce((n, s) => n + (s.k === 'atk' ? Math.max(0, (s.n ?? 0) * sign) : s.k === 'if' && m.holds(s.c as Parameters<Match['holds']>[0], { p: q, self: -1, sel: [] }) ? sum(s.steps ?? [], q, sign) : 0), 0)
  const now = m.damage(f.att, f.a ?? 0, f.target)
  // The other attackers, with the attack boosts of their own skills (Cream Ferret Cookie hits for 3, not 1), as far as their support goes.
  let left = m.active(o).length
  let more = 0
  for (const c of m.cookies(o)) {
    if (c.uid === f.att || c.rested) continue
    const boost = m.rl(c.uid).skills.reduce((n, ab) => n + (ab.costs.length ? 0 : sum(ab.steps as unknown as S[], o, 1)), 0)
    const best = m.rl(c.uid).attacks.map((_, a) => ({ d: m.damage(c.uid, a, f.target) + boost, e: energyOf(m.atkCosts(o, c.uid, a)) })).filter((h) => h.e <= left).sort((a, b) => b.d - a.d)[0]
    if (best) { left -= best.e; more += best.d }
  }
  const hp = t.c.hp.length, steps = (m.rl(x.uid).play?.steps ?? []) as unknown as S[]
  const cut = steps.some((s) => s.k === 'redirect') ? (m.cookies(p).length > 1 ? now : 0) : Math.min(now, sum(steps, p, -1))
  return cut > 0 && (now + more >= hp || hitFalls(m, f.target, now + more)) && !hitFalls(m, f.target, now + more - cut)
}

/** flipFinish (Jeff, 2026-12-30, replay XfKChiRso turn 15: Shadow Milk Cookie BS9-030 left Cream Ferret Cookie on 1 HP with Pistachio Cookie in hand; asked if he would throw
 * Pistachio Cookie away to finish it: "yes i would"). On my turn, with "discard a FLIP Cookie, activate its FLIP" on offer: the cards in hand whose FLIP costs nothing more and
 * deals enough damage to knock out one of their Cookies. */
export function finishFlips(m: Match, p: Side): number[] {
  const of = m.offer
  if (!DSW.flipFinish || !of || m.s.active !== p || !of.steps.some((s) => s.k === 'shownFlip')) return []
  const cost = of.costs.find((c) => c.k === 'discard') as { f?: Parameters<Match['fits']>[1] } | undefined
  const least = Math.min(...m.cookies((1 - p) as Side).map((c) => c.hp.length))
  const deals = (steps: NonNullable<Match['offer']>['steps']): number => Math.max(0, ...steps.map((s) => (s.k === 'dmg' && s.t === 'that' ? s.n : s.k === 'if' && s.c.k === 'myTurn' ? deals(s.steps) : 0)))
  return m.P(p).hand.filter((u) => { const fl = m.rl(u).flip; return !!fl && !fl.costs.length && (!cost?.f || m.fits(u, cost.f)) && deals(fl.steps) >= least })
}

/** Jeff, 2026-12-22 (all 182 replays: Expert filled a fainted Cookie's place on the other player's turn 163 of 457 times with one Cookie still out, people 29 of 332):
 * the empty-spot rule is firm. On the opponent's turn, with a Cookie of mine still out, a Cookie whose On Play does nothing then stays in hand. It is only
 * weighed (fillOnMyTurn) once either break area is at LV.6 or more, where filling was clearly right in the replays, and for Purple Arena (3 of 12 with the
 * firm rule, 5 of 12 without). houndRefill (Jeff's yes, 2026-12-30, replay JGhdjdrJo turns 12 and 14: Choco Cake Hound filled the place on his turn, where its
 * faint effect does not work): for the Hound Deck it is firm late in the game too. */
export const emptyFirm = (m: Match, x: Opt, p: Side): boolean => !!DSW.emptyFirm && kind(m) === 'replace' && !myTurn(m, p) && m.cookies(p).length >= 1
  && x.t === 'pick' && x.uid != null && isCookie(m.def(x.uid)) && !usefulOnPlay(m, x.uid, p)
  && (DSW.emptyFirm > 1 || (!!DSW.houndRefill && ecoDeck(m, p) === 'BS13 Hound Deck') || (m.breakLv(p) < 6 && m.breakLv((1 - p) as Side) < 6)) && ecoDeck(m, p) !== 'Purple Arena'
/** Late in the game (either break area at LV.6 or more) Expert weighs filling that spot in its sample games instead of leaving it out because the habits hold the
 * Cookie back (Jeff's yes, 2026-12-22: "firm early, the bot decides late"; in the replays the late refills it never looked at were right 5 times). */
export const lateFill = (m: Match, p: Side): boolean => !!DSW.lateFill && kind(m) === 'replace' && !myTurn(m, p) && m.cookies(p).length >= 1 && (m.breakLv(p) >= 6 || m.breakLv((1 - p) as Side) >= 6)
/** Jeff, 2026-12-22: an attack on a Cookie the opponent can trash to pay for a Trap (Forbidden Grimoire trashes a Purple LV.1) does nothing at all: 57 of 57
 * such attacks in the replays. True for that attack when Expert sees such a Trap in hand, ready to be paid, that takes away attack damage. */
function trashTrap(m: Match, u: number, o: Side): number {
  let cut = 0
  for (const t of m.P(o).hand) {
    if (m.def(t).type !== 'Trap') continue
    const pl = m.rl(t).play as any
    const own = (pl?.costs ?? []).find((c: any) => c.k === 'ownCookie' && c.to === 'trash')
    if (!own || (own.n ?? 1) !== 1 || !m.fits(u, own.f)) continue
    const minus = (pl.steps as any[]).find((st) => st.k === 'atk' && st.n < 0)
    if (!minus || !m.canPay(pl.costs, { p: o, self: t, sel: [] })) continue
    cut = Math.max(cut, -minus.n)
  }
  return cut
}
/** That attack, while another of theirs, which the Trap cannot make vanish, can be attacked instead (13 of 22 such attacks were stopped, not all). */
export function grimoireWaste(m: Match, x: Opt, p: Side): boolean {
  if (!DSW.grimoire || kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'attack' || x.uid == null || x.target == null) return false
  const cut = trashTrap(m, x.target, (1 - p) as Side)
  return cut > 0 && m.req!.opts.some((y) => y.t === 'attack' && y.target != null && y.target !== x.target && !trashTrap(m, y.target, (1 - p) as Side) && m.damage(y.uid!, y.a!, y.target) > 0)
}
const energyOf = (costs: readonly unknown[]) => costs.reduce((n: number, c) => { const k = c as { k: string; c?: { length: number } }; return n + (k.k === 'energy' && k.c ? k.c.length : 0) }, 0)
/** Jeff, 2026-12-21 (replay ZBkTqjgCr turn 2: support was held for a Trap when his one attack that hurt cost more than he could pay next turn). Can the
 * opponent really hit for 2 or more next turn? Expert sees every card: their Cookies out, the ones in hand and the two they draw, paid with all their support plus one. */
function realAttackNext(m: Match, p: Side): boolean {
  const o = (1 - p) as Side, pay = m.P(o).support.length + 1
  const next = m.P(o).deck.slice(-2)
  return [...m.cookies(o).map((c) => c.uid), ...m.P(o).hand, ...next].some((u) => isCookie(m.def(u)) && hitsOf(m, u).some((h) => h.key.endsWith(':atk') && h.e <= pay && h.d >= 2))
}
/** The support a Trap in hand needs (the cheapest one), 0 with no Trap or, on my own turn, when no attack worth a Trap can come next turn. */
const trapCost = (m: Match, p: Side) => { const cs = m.P(p).hand.filter((u) => m.def(u).type === 'Trap').map((u) => energyOf(m.rl(u).play?.costs ?? [])); return cs.length && !(DSW.trapIdle && myTurn(m, p) && !realAttackNext(m, p)) ? Math.max(1, Math.min(...cs)) : 0 }
/** The damage a Cookie can deal in one turn, one entry per attack (its base damage plus any damage in its Then; key 'atk' so only one attack counts)
 * and per damage skill, with the support each needs. A rough reach, not the exact damage on a given Cookie. */
function hitsOf(m: Match, u: number): { d: number; e: number; key: string }[] {
  const dmgIn = (steps: readonly unknown[]) => [...JSON.stringify(steps).matchAll(/"k":"dmg"[^}]*"n":(\d+)/g)].reduce((a, g) => a + Number(g[1]), 0)
  const out: { d: number; e: number; key: string }[] = []
  for (const at of m.rl(u).attacks) out.push({ d: at.dmg + dmgIn(at.then), e: energyOf(at.costs), key: `${u}:atk` })
  m.rl(u).skills.forEach((ab, i) => { const d = dmgIn(ab.steps); if (d) out.push({ d, e: energyOf(ab.costs), key: `${u}:sk${i}` }) })
  return out
}

/** lastLifeHp (Jeff's yes, 2026-12-30, replay NfvBkoR55 turn 15: at break LV.8 Fire Spirit Cookie paid 1 HP for 2 more damage on a Cookie with 4 HP left). My attacking Cookie's
 * faint would lose the game, and paying its HP for more damage cannot end in a knockout of that target this turn, counting the skills and attacks I can still pay for. */
function lastLifePay(m: Match, p: Side): boolean {
  const of = m.offer, f = m.fight
  if (!of || !f || f.p !== p || !myTurn(m, p) || !of.costs.some((c) => c.k === 'hpTop')) return false
  const t = m.cookies((1 - p) as Side).find((c) => c.uid === f.target)
  if (!t || m.breakLv(p) + m.def(f.att).lv < 10) return false
  let hp = t.hp.length - of.steps.reduce((n, s) => n + (s.k === 'dmg' ? ((s as { n?: number }).n ?? 0) : 0), 0)
  let left = m.active(p).length
  const more = m.cookies(p).flatMap((c) => hitsOf(m, c.uid).filter((h) => (h.key.endsWith(':atk') ? !c.rested && c.uid !== f.att : !c.once.includes(h.key.split(':sk')[1])))).sort((a, b) => b.d - a.d)
  for (const h of more) if (h.e <= left) { left -= h.e; hp -= h.d }
  return hp > 0
}

/** BS13 Bamboo's FLIP swap (Mystical Bamboo Forest, Leek Cookie's skill, Gim and Scallion Kimchi Cookie): how many FLIP cards a swap would add to the
 * opponent's support area for good (a FLIP card from their trash for a rested card of the same color there that is not a FLIP card). */
export function swapGain(m: Match, p: Side): number {
  const O = m.P((1 - p) as Side)
  const cols = new Map<string, number>()
  for (const v of O.support) if (v.rested && m.def(v.uid).type !== 'FLIP') { const c = m.def(v.uid).color; cols.set(c, (cols.get(c) || 0) + 1) }
  let n = 0
  for (const [c, k] of cols) n += Math.min(k, O.trash.filter((u) => m.def(u).type === 'FLIP' && m.def(u).color === c).length)
  return n
}
/** Jeff, 2026-12-21 (replay r2ucqWhWJ turn 19): Bamboo Blade Cookie's attack hits every one of the opponent's Cookies for 1 more once a card went into their
 * support area this turn. True while no card has gone in yet, a swap can put one in, and my Bamboo Blade Cookie can still attack with `spare` support
 * left after paying `cost`. */
export function sweepSoon(m: Match, p: Side, cost = 0): boolean {
  const o = (1 - p) as Side
  if (m.s.active !== p || (m.s.seen.n[o].supIn || 0) > 0 || !m.cookies(o).length) return false
  if (!m.P(o).trash.some((u) => m.def(u).type === 'FLIP') || !m.P(o).support.some((v) => v.rested)) return false
  const bb = m.cookies(p).find((c) => m.def(c.uid).name === 'Bamboo Blade Cookie')
  if (!bb || bb.rested) return false
  const atk = m.rl(bb.uid).attacks[0]
  return !!atk && m.active(p).length - cost >= energyOf(atk.costs)
}
const isSwap = (m: Match, x: Opt) => x.t === 'skill' && x.uid != null && x.a != null && /"k":"flipSwap"/.test(JSON.stringify(m.rl(x.uid).skills[x.a]?.steps ?? []))
/** A skill with no cost that deals damage. */
/** Jeff, 2026-12-19: "only use the skill when it is able to actually do something." Steps that would do nothing now: the first choice of Cookies has nothing to choose, or every step waits on a condition that is not met. */
function idleSteps(m: Match, u: number, steps: readonly unknown[]): boolean {
  const x = { p: m.own(u) as Side, self: u, sel: [] as number[] }
  const st = steps as { k: string; sel?: never; c?: never }[]
  if (!st.length) return false
  const first = st.find((s) => s.k === 'select')
  if (first && first.sel) { try { if (!m.targets(first.sel, x as never).length) return true } catch { /* unknown shape: not idle */ } }
  try { return st.every((s) => s.k === 'if' && s.c && !m.holds(s.c, x as never)) } catch { return false }
}
/** Jeff, 2026-12-30: "stop it" (replays CcmhEEoAk turns 7 and 9, ujJ8EYsya turn 11): the LV.2 Mystic Flour Cookie BS11-053 paid 1 support for its skill, which trashes the top HP
 * card of every opposing Cookie with 5 or more HP, when no Cookie of theirs had 5 HP. Never used then (vetoed, ai.ts). */
export function flourIdle(m: Match, x: Opt): boolean {
  return !!DSW.flourIdle && kind(m) === 'main' && x.t === 'skill' && no(m, x.uid) === 'BS11-053' && !m.cookies((1 - m.own(x.uid!)) as Side).some((c) => c.hp.length >= 5)
}
/** reviveIdle (Jeff's yes, 2026-12-30, replay JGhdjdrJo turns 5 and 13: support paid for Cake Monster Army Cookie's skill with no 1 HP Cookie in the trash, then with no free place):
 * a skill that costs only support, and whose whole effect hangs on playing a Cookie from my trash, is not used with no such Cookie there or no free place. */
export function reviveIdle(m: Match, x: Opt): boolean {
  if (!DSW.reviveIdle || kind(m) !== 'main' || x.t !== 'skill' || x.uid == null || x.a == null) return false
  const ab = m.rl(x.uid).skills[x.a], p = m.own(x.uid) as Side
  const first = ab?.steps[0] as { k: string; from?: string; f?: Parameters<Match['fits']>[1] } | undefined
  if (!first || first.k !== 'revive' || first.from !== 'trash' || ab.costs.some((c) => c.k !== 'energy')) return false
  if (!ab.steps.slice(1).every((st) => st.k === 'if' && (st.c as { k: string }).k === 'did')) return false
  return m.cookies(p).length >= 2 || !m.P(p).trash.some((u) => m.fits(u, first.f ?? {}))
}
const freeHit = (m: Match, u: number, a: number) => { const ab = m.rl(u).skills[a]; return !!ab && !(ab.costs ?? []).length && /"k":"dmg"/.test(JSON.stringify(ab.steps)) && !idleSteps(m, u, ab.steps) }

/** The double check of a whole-turn plan (Jeff, 2026-12-30, replay xsYwSGyjx turn 3: "It played Xitang for no reason, since it should have used Xitang skill first before fire
 * spirit skill. the bot still has a habbit of making silly plays like this"). Other choices worth a plan of their own at a step where the plan chose option i: a free damage skill
 * before anything else, their Cookie instead of nobody, no second Cookie. Weighed like any plan, never forced. `ranked` is the rules' order. */
export function mendSteps(m: Match, i: number, ranked: number[]): number[] {
  const r = m.req
  if (!DSW.mendPlan || !r) return []
  const p = r.p as Side, x = r.opts[i]
  if (!myTurn(m, p)) return []
  const isFree = (y: Opt) => y.t === 'skill' && y.uid != null && y.a != null && m.find(y.uid)?.p === p && freeHit(m, y.uid, y.a)
  // A second Cookie coming down: the same turn without it, unless the rules' next choices already are that.
  if (r.kind === 'main' && x.t === 'play' && m.cookies(p).length) { const j = ranked.findIndex((k) => r.opts[k].t !== 'play'); return j >= 3 ? [ranked[j]] : [] }
  const cheap = cheapKo(m, i)
  if (cheap != null) return [...(isFree(x) ? [] : ranked.filter((j) => isFree(r.opts[j])).slice(0, 1)), cheap]
  if (r.kind === 'main') return isFree(x) || !['skill', 'attack', 'item', 'end'].includes(x.t) ? [] : ranked.filter((j) => isFree(r.opts[j])).slice(0, 1)
  if (r.kind === 'target' && !m.fight && (m.after as HitStep | null)?.k === 'dmg' && x.t === 'none') return ranked.filter((j) => { const u = r.opts[j].uid; return u != null && m.find(u)?.p === 1 - p }).slice(0, 1)
  return []
}
const JUJUBE = 'BS13-016'
/** General Jujube Cookie's double attack (Jeff, 2026-12-30, replay xsYwSGyjx turn 9: "jujube is a good play even i didnt see that", "case to case basis that the bot should think
 * about"): with support for one big attack only, its knockout and skill ready 2 support, so my other Cookie attacks too. A plan to weigh; over the saved games it is often not the best.
 * jujubeTrap (Jeff, 2026-12-31, replay aQkPeAYWD turn 5: "jujube could have killed a cookie and activate its skill to activate 2 support and pass the turn now the bot would have had
 * enough for trap, this is always a case to case basis"): also with 3 support, when the 2 readied ones pay for a Trap in hand. jujubeDuel: this turn is played off against the one picked. */
export function mayJujube(m: Match): boolean {
  const p = m.req?.p as Side
  if (!DSW.jujubeTurn || !m.req || !myTurn(m, p) || m.s.turn < 2) return false
  const own = m.cookies(p), out = own.some((c) => no(m, c.uid) === JUJUBE && !c.rested), up = m.active(p).length + (m.req.kind === 'support' ? 1 : 0)
  return (out ? own.length === 2 : own.length === 1 && m.P(p).hand.some((u) => no(m, u) === JUJUBE)) && (up >= 4 || (!!DSW.jujubeTrap && up === 3 && trapCost(m, p) > 0 && trapCost(m, p) <= 2)) && up <= 5 && m.P(p).hand.length >= 3 && m.cookies((1 - p) as Side).some((c) => c.hp.length <= 4)
}
/** The jujubeTrap case (3 support): over 26 saved spots it was clearly better in 3 and clearly worse in 10, so only the play-off can choose it. */
export const jujubeLean = (m: Match): boolean => m.active(m.req!.p as Side).length + (m.req!.kind === 'support' ? 1 : 0) <= 3
export function jujubeStep(m: Match): number | null {
  const r = m.req, p = r?.p as Side
  if (!r || !DSW.jujubeTurn || !myTurn(m, p)) return null
  const at = (f: (x: Opt) => boolean) => { const i = r.opts.findIndex(f); return i >= 0 ? i : null }
  if (r.kind === 'optional' && m.fight?.p === p && no(m, m.fight.att) === JUJUBE) { const c = m.find(m.fight.target)?.c; return c && c.hp.length ? at((x) => x.t === (c.hp.length <= 1 ? 'yes' : 'no')) : null }
  if (r.kind !== 'main') return null
  const j = m.cookies(p).find((c) => no(m, c.uid) === JUJUBE)
  if (!j) return at((x) => x.t === 'play' && no(m, x.uid) === JUJUBE)
  const skill = at((x) => x.t === 'skill' && x.uid === j.uid && x.a != null && !idleSteps(m, j.uid, m.rl(j.uid).skills[x.a].steps))
  if (skill != null) return skill
  const hit = (own: (u: number) => boolean) => {
    const xs = r.opts.map((_, i) => i).filter((i) => r.opts[i].t === 'attack' && own(r.opts[i].uid!) && r.opts[i].target != null)
    const left = (i: number) => { const x = r.opts[i]; return Math.max(0, m.find(x.target!)!.c.hp.length - m.damage(x.uid!, x.a!, x.target!)) }
    const hp = (i: number) => m.find(r.opts[i].target!)!.c.hp.length
    return xs.length ? xs.sort((a, b) => left(a) - left(b) || hp(a) - hp(b))[0] : null
  }
  return hit((u) => u === j.uid) ?? hit((u) => u !== j.uid)
}
/** The turn that uses the damage skills and keeps support for a Trap instead of attacking (Jeff, 2026-12-30, replay xsYwSGyjx turn 5: "its still case to case basis but I see why it
 * would be better or worse"): the attack went into Overhydrated Dough Swamp and left no support for my own Traps. A plan to weigh. */
export function mayHold(m: Match): boolean {
  const p = m.req?.p as Side
  return !!DSW.holdTurn && !!m.req && myTurn(m, p) && m.s.turn > 1 && trapCost(m, p) > 0 && m.cookies(p).some((c) => m.rl(c.uid).skills.some((ab) => /"k":"dmg"/.test(JSON.stringify(ab.steps)) && !idleSteps(m, c.uid, ab.steps)))
}
export function holdStep(m: Match, ranked: number[]): number | null {
  const r = m.req, p = r?.p as Side
  if (!r || !DSW.holdTurn || !myTurn(m, p)) return null
  if (r.kind === 'target' && !m.fight && (m.after as HitStep | null)?.k === 'dmg') return ranked.find((j) => { const u = r.opts[j].uid; return u != null && m.find(u)?.p === 1 - p }) ?? null
  if (r.kind !== 'main') return null
  const need = trapCost(m, p), up = m.active(p).length
  const cost = (j: number) => energyOf(m.rl(r.opts[j].uid!).skills[r.opts[j].a!].costs)
  const hits = ranked.filter((j) => { const x = r.opts[j]; if (x.t !== 'skill' || x.uid == null || x.a == null || m.find(x.uid)?.p !== p) return false; const ab = m.rl(x.uid).skills[x.a]; return !!ab && /"k":"dmg"/.test(JSON.stringify(ab.steps)) && !idleSteps(m, x.uid, ab.steps) && up - cost(j) >= need }).sort((a, b) => cost(a) - cost(b))
  if (hits.length) return hits[0]
  const e = r.opts.findIndex((x) => x.t === 'end')
  return e >= 0 ? e : null
}

/** A skill's damage and then an attack that together knock out a Cookie no attack knocks out alone (Jeff, 2026-12-31, "do all"; replay c3cpijfkF turn 11: Cake Monster Army's
 * skill brings back Raspberry Mousse Cookie and does 1 to Red Velvet Cookie, 3 HP, and Raspberry Mousse Cookie attacks for 2). Every deck. A plan to weigh, never forced. */
const hurts = (m: Match, u: number) => m.rl(u).skills.some((ab) => /"k":"dmg"/.test(JSON.stringify(ab.steps)))
export function maySkillKo(m: Match): boolean {
  const p = m.req?.p as Side
  if (!DSW.skillKo || !m.req || !myTurn(m, p) || m.s.turn < 2 || !m.cookies((1 - p) as Side).length) return false
  const g = m.P(p).stage
  return m.cookies(p).some((c) => hurts(m, c.uid)) || (!!g && !g.rested && hurts(m, g.uid))
}
/** The attacks open now that knock their target out, the highest Cookie first. */
const koAttacks = (m: Match) => (m.req?.kind !== 'main' ? [] : m.req.opts.map((y, i) => ({ y, i })).filter(({ y }) => { const c = y.t === 'attack' && y.target != null ? m.find(y.target)?.c : null; return !!c && m.damage(y.uid!, y.a ?? 0, c.uid) >= c.hp.length })
  .map(({ y, i }) => ({ i, lv: m.def(y.target!).lv ?? 1 })).sort((a, b) => b.lv - a.lv))
/** The highest Cookie that falls when option i is taken now: by the skill's own damage, or by an attack right after it. The other player lets it happen. */
function koAfter(m: Match, i: number, tries: { n: number }): number {
  const p = m.req!.p as Side, o = (1 - p) as Side, was = m.breakLv(o)
  const go = (answers: number[]): number => {
    if (tries.n-- <= 0) return 0
    const w = Match.replay(m.setup, answers)
    for (let st = 0; st < 30 && w.req && w.s.winner == null && w.s.active === p; st++) {
      const q = w.req, none = q.opts.findIndex((y) => y.t === 'none' || y.t === 'no')
      if (q.p === p && q.kind === 'main') break
      if (q.p === p && (q.kind === 'take' || q.kind === 'target')) {
        const at = [...w.answers]
        return q.opts.reduce((b, y, j) => (y.uid == null ? b : Math.max(b, go([...at, j]))), 0)
      }
      w.answer(q.p === p ? 0 : Math.max(0, none))
    }
    return Math.max(w.breakLv(o) - was, koAttacks(w)[0]?.lv ?? 0)
  }
  try { return go([...m.answers, i]) } catch { return 0 }
}
/** The Cookie to bring back is not settled by the rule "a Cake Hound, not a FLIP card" (Jeff, 2026-12-16) when another one knocks out a higher Cookie this turn: the plan goes on. */
export function takeForKo(m: Match, fav: number): boolean {
  if (!DSW.skillKo || m.req?.kind !== 'take' || !myTurn(m, m.req.p as Side)) return false
  const tries = { n: 60 }, now = koAfter(m, fav, tries)
  return m.req.opts.some((y, j) => j !== fav && y.uid != null && koAfter(m, j, tries) > now)
}
/** The copies of the game in which that skill was used and its choices or the attack are still to come. */
const koLine = new WeakSet<Match>(), koUsed = new WeakSet<Match>()
/** The rules' turn with the cheaper knockout in it (plan style). */
export function cheapKoStep(m: Match, i: number): number | null { const j = cheapKo(m, i); if (j != null) koUsed.add(m); return j }
export const skillKoUsed = (m: Match): boolean => koUsed.has(m)
export function skillKoStep(m: Match): number | null {
  const r = m.req, p = r?.p as Side
  if (!r || !DSW.skillKo || !myTurn(m, p)) return null
  const best = (list: number[], floor: number) => {
    const tries = { n: 60 }
    let top = floor, pick: number | null = null
    for (const i of list) { const lv = koAfter(m, i, tries); if (lv > top) { top = lv; pick = i } }
    return pick
  }
  if (r.kind === 'main') {
    const now = koAttacks(m)[0], on = koLine.delete(m)
    const i = best(r.opts.map((_, j) => j).filter((j) => { const y = r.opts[j]; return y.t === 'skill' && y.uid != null && y.a != null && /"k":"dmg"/.test(JSON.stringify(m.rl(y.uid).skills[y.a]?.steps ?? [])) }), now?.lv ?? 0)
    if (i != null) { koLine.add(m); koUsed.add(m); return i }
    return on && now ? now.i : null
  }
  return koLine.has(m) && !m.fight && (r.kind === 'take' || r.kind === 'target') ? best(r.opts.map((_, j) => j).filter((j) => r.opts[j].uid != null), 0) : null
}

/** A step that raises an opposing Cookie's attack cost until the end of its next turn (Eternal Sugar Cookie BS11-036). */
const taxStep = (st: unknown) => { const j = JSON.stringify(st ?? null); return /"k":"cost"/.test(j) && /"dur":"oppTurn"/.test(j) }
/** True when my Cookies still able to attack this turn can knock out Cookie t (with the support I have left). */
function killableNow(m: Match, p: Side, t: number): boolean {
  const f = m.find(t)
  if (!f) return false
  let left = m.active(p).length, sum = 0
  const best = m.cookies(p).filter((c) => !c.rested).map((c) => {
    let top = { d: 0, e: 0 }
    m.rl(c.uid).attacks.forEach((_, a) => { const e = energyOf(m.atkCosts(p, c.uid, a)); const d = m.damage(c.uid, a, t); if (d > top.d || (d === top.d && e < top.e)) top = { d, e } })
    return top
  }).sort((x, y) => y.d - x.d)
  for (const b of best) if (b.d > 0 && b.e <= left) { left -= b.e; sum += b.d }
  return m.s.turn > 1 && sum >= f.c.hp.length
}
/** Millennial Tree Cookie BS4-038: its On Play (pay 1) plays a Yellow LV.2 or lower Cookie from my break area. */
const mtBack = (m: Match, p: Side) => inBrk(m, p, (u) => isCookie(m.def(u)) && m.def(u).color === 'Yellow' && m.def(u).lv <= 2)

/** Damage in a list of steps that lands on the Cookie it is aimed at: the direct hits, and those behind a cost in my own HP (Fire Spirit Cookie's Then). */
type HitStep = { k: string; n?: number; t?: string; sel?: { who?: string; f?: never }; costs?: { k: string; n?: number }[]; steps?: HitStep[]; dur?: string }
const hitSum = (steps: readonly unknown[]) => (steps as HitStep[]).reduce((n, s) => n + (s.k === 'dmg' && (s.t === 'that' || s.t === 'battle') ? s.n ?? 0 : 0), 0)
const discards = (costs: readonly unknown[]) => (costs as { k: string; n?: number }[]).reduce((n, c) => n + (c.k === 'discard' ? c.n ?? 1 : 0), 0)
/** The support a card costs to play (a Cookie with no play cost of its own: 0). */
const playE = (m: Match, p: Side, u: number) => (m.rl(u).play ? energyOf(m.playCosts(p, u)) : 0)
type KoMove = { i: number; uid: number; kind: 'attack' | 'hit' | 'play'; e: number; disc: number; d: number; sure: number; f?: unknown; next?: KoMove[] }
type SureKo = { target: number; first: Set<number>; cost: number; lv: number; steps: number; /** Support left once it is paid. */ left: number; /** It needs a FLIP Cookie put next to another Cookie this turn (flipKo). */ flip: boolean }
/** Jeff, 2026-12-30 (replay roYSJ8745 turn 6: Affogato Cookie and Blooming Dancheong Jewel went into Knight Cookie, BS9-012): "knight cookie was going to die by its own
 * effect anyway". True when this Cookie of the player who waits faints at the end of this turn by its own text, as the board stands now (two Cookies out). */
export function selfFaints(m: Match, u: number): boolean {
  const f = m.find(u)
  if (!DSW.selfFaint || !f || f.p === m.s.active) return false
  const steps = (m.rl(u).onOppTurnEnd ?? []) as unknown as { k: string; c?: { k: string; who?: string; n?: number }; steps?: HitStep[] }[]
  return steps.some((s) => s.k === 'if' && s.c?.k === 'cookies' && s.c.who === 'you' && m.cookies(f.p).length === s.c.n && (s.steps ?? []).some((d) => d.k === 'dmg' && d.t === 'this' && (d.n ?? 0) >= f.c.hp.length))
}
/** Jeff's yes, 2026-12-30 (replay roYSJ8745 turn 6): the support Shadow Milk Cookie (BS9-010) needs to hit their Shadow Milk Cookie, and to take 1 HP from it when
 * there is support for that too; 0 when it cannot attack it. A LV.1 knockout that leaves less than this is no longer pushed by sureKo: the bot weighs the two. */
export function milkTrade(m: Match, p: Side): number {
  const r = m.req
  if (!DSW.milkTrade || r?.kind !== 'main') return 0
  const x = r.opts.find((y) => y.t === 'attack' && y.uid != null && y.a != null && y.target != null && no(m, y.uid) === 'BS9-010' && no(m, y.target) === 'BS9-010')
  if (!x) return 0
  const hit = energyOf(m.atkCosts(p, x.uid!, x.a!)), up = m.active(p).length
  return up < hit ? 0 : Math.min(up, hit + 1)
}
/** lateItem (Jeff's yes, 2026-12-30, replay Lnpf9hZCu turn 13: Blooming Dancheong Jewel went to support at break LV.8): an Item that deals damage to an opposing Cookie.
 * Jeff's "rarely played this late" was about Ancient Healer's Gaze, a heal, not about these. */
export function hitItem(m: Match, u: number): boolean {
  if (!DSW.lateItem || m.def(u).type !== 'Item') return false
  const st = (m.rl(u).play?.steps ?? []) as unknown as HitStep[]
  return st[0]?.k === 'select' && st[0].sel?.who === 'opp' && hitSum(st) > 0
}
/** lastSmall (Jeff, 2026-12-30, replay QPknagXp8 turn 10: "case to case"): my battle area is empty on the other player's turn from break LV.8 on, the biggest body's faint would end
 * the game, and the Cookies they can still attack with could make it faint this turn. The Cookies in hand whose own faint would not, when another one can follow; else null. */
export function lastSmall(m: Match): Set<number> | null {
  const r = m.req
  if (!DSW.lastSmall || r?.kind !== 'replace') return null
  const p = r.p as Side, o = (1 - p) as Side, b = m.breakLv(p)
  if (m.s.active !== o || m.cookies(p).length || b < 8) return null
  const mine = r.opts.filter((x) => x.uid != null && isCookie(m.def(x.uid))).map((x) => x.uid!)
  const small = mine.filter((u) => b + m.def(u).lv < 10), big = mine.filter((u) => b + m.def(u).lv >= 10)
  if (!small.length || !big.length) return null
  let left = m.active(o).length, reach = 0
  // Their damage this turn: attacks and skills of the Cookies out, damage Items in hand (Expert sees them), as far as their support goes.
  const all = [...m.cookies(o).flatMap((c) => hitsOf(m, c.uid).filter((h) => (h.key.endsWith(':atk') ? !c.rested : !c.once.includes(h.key.split(':sk')[1])))), ...m.P(o).hand.filter((u) => hitItem(m, u)).map((u) => ({ d: hitSum(m.rl(u).play!.steps), e: energyOf(m.rl(u).play!.costs), key: '' }))].sort((x, y) => y.d / Math.max(1, y.e) - x.d / Math.max(1, x.e))
  for (const h of all) if (h.e <= left) { left -= h.e; reach += h.d }
  return reach >= Math.max(...big.map((u) => m.def(u).hp ?? 1)) ? new Set(small) : null
}
const koSeen = new WeakMap<Match, { at: number; v: SureKo[] }>()
/** Jeff, 2026-12-21 (replay ZBkTqjgCr turn 8): the knockout that cannot fail this turn, adding up free skills, damage skills, Items, On Plays, attacks and a
 * Cookie still in hand, against the Traps the opponent holds and can pay for (Expert sees them) and the heal FLIPs in that Cookie's HP. Gives the options
 * that start the cheapest such line on their highest Cookie (`cheap`: on the Cookie that costs the least), or null. */
export function sureKo(m: Match, cheap = false): SureKo | null {
  let seen = koSeen.get(m)
  if (!seen || seen.at !== m.answers.length) koSeen.set(m, seen = { at: m.answers.length, v: findSureKo(m) })
  return [...seen.v].sort((a, b) => (cheap ? a.cost - b.cost || b.lv - a.lv : b.lv - a.lv || a.cost - b.cost))[0] ?? null
}
/** The next step of the sure knockout, for the whole-turn plan written from it (style 'sureKo' in ai.ts): the line's next move, its hits aimed at that
 * Cookie, and yes to the attack's extra damage. Null when no such line is open; the plan goes on by the rules then. `aim` remembers the Cookie per game copy. */
const aim = new WeakMap<Match, number>()
export function sureKoStep(m: Match, cheap = false): number | null {
  const r = m.req
  if (!DSW.sureKo || !r) return null
  if (r.kind === 'main') {
    const k = sureKo(m, cheap)
    if (!k) { aim.delete(m); return null }
    aim.set(m, k.target)
    return [...k.first][0]
  }
  const t = aim.get(m)
  if (t == null || !m.find(t)) return null
  if (r.kind === 'target' && (m.after as HitStep | null)?.k === 'dmg') { const i = r.opts.findIndex((x) => x.uid === t); return i >= 0 ? i : null }
  if (r.kind === 'optional' && m.fight?.target === t) { const i = r.opts.findIndex((x) => x.t === 'yes'); return i >= 0 ? i : null }
  return null
}
/** Jeff, 2026-12-30 (replay qg7iUQg3Y; "case to case"): an Extra Deck Cookie whose On Play draws cards does something the moment it comes down, attack or not (Blooming Dancheong
 * Cookie BS13-018 draws 2 next to another Red Cookie). True when that draw would work now and its own faint would not hand over the last break levels. */
export function extraDraws(m: Match, u: number, p: Side): boolean {
  if (!DSW.extraDraws || m.breakLv(p) + (m.def(u).lv ?? 0) >= 10) return false
  return m.rl(u).onPlay.some((ab) => !ab.from && !(ab.costs ?? []).length && /"k":"draw"/.test(JSON.stringify(ab.steps)) && !idleSteps(m, u, ab.steps)) && !drawLoses(m, p)
}
/** The Extra Deck Cookies of mine that come out after a Cookie of theirs fainted this turn (Blooming Dancheong Cookie: a LV.3), and whether that has happened. */
type AfterFaint = { k: string; f?: never }
const faintExtras = (m: Match, p: Side) => m.P(p).extra.filter((u) => /^oppFainted/.test((m.rl(u).extra?.c as AfterFaint | undefined)?.k ?? ''))
const extraReady = (m: Match, u: number, p: Side) => { const ex = m.rl(u).extra; return !!ex && !!ex.c && m.holds(ex.c, { p, self: u, sel: [] } as never) }
const readyDraw = (m: Match, p: Side) => myTurn(m, p) && faintExtras(m, p).some((u) => extraReady(m, u, p) && extraDraws(m, u, p))
/** Jeff's yes, 2026-12-30 (replay qg7iUQg3Y turn 8: Mala Longxia Cookie knocked out Fire Spirit Cookie and stayed out, resting): "return this Cookie to your hand" after its knockout,
 * when that makes room for an Extra Deck Cookie that can come out and draw. Returning it only to play it again for its On Play is left to the sample games, as before:
 * a plus for that too lost 5 Red Shadow Milk lab games the live version won, and won none it lost. */
export function malaBack(m: Match, x: Opt): boolean {
  const r = m.req
  if (!DSW.malaBack || !r || r.kind !== 'optional' || x.t !== 'yes' || !m.offer || m.offer.costs.length) return false
  const p = r.p as Side, st = m.offer.steps as unknown as HitStep[]
  if (!myTurn(m, p) || !st.length || !st.every((y) => y.k === 'bounce' && y.t === 'this')) return false
  return readyDraw(m, p)
}
/** The whole-turn plan written from Jeff's "good play" (2026-12-30, replay qg7iUQg3Y turns 6 and 8; weighed, "case to case"): the sure knockout on a Cookie that lets an Extra Deck
 * Cookie out, the free spot kept for it, its draw, then its attack. */
export function mayDancheong(m: Match): boolean {
  const p = m.req!.p as Side
  if (!DSW.dancheongTurn || !myTurn(m, p) || m.s.turn < 2) return false
  return faintExtras(m, p).some((u) => extraReady(m, u, p) || m.cookies((1 - p) as Side).some((c) => { const f = (m.rl(u).extra!.c as unknown as AfterFaint).f; return !f || m.fits(c.uid, f, c.hp.length) }))
}
export function dancheongStep(m: Match): number | null {
  const r = m.req
  if (!r || !DSW.dancheongTurn) return null
  const p = r.p as Side
  if (!myTurn(m, p)) return null
  const at = (f: (x: Opt) => boolean) => { const i = r.opts.findIndex(f); return i >= 0 ? i : null }
  const ready = faintExtras(m, p).some((u) => extraReady(m, u, p))
  if (r.kind === 'optional' && ready && m.offer && !m.offer.costs.length && (m.offer.steps as unknown as HitStep[]).some((y) => y.k === 'bounce' && y.t === 'this')) return at((x) => x.t === 'yes')
  if (r.kind === 'replace' && ready && m.cookies(p).length) return at((x) => x.t === 'none')
  if (r.kind === 'main') {
    const out = at((x) => x.t === 'extra' && faintExtras(m, p).includes(x.uid!))
    if (out != null) return out
    if (!ready) { const k = sureKo(m); if (!k || !faintExtras(m, p).some((u) => { const f = (m.rl(u).extra!.c as unknown as AfterFaint).f; return !f || m.fits(k.target, f, m.find(k.target)!.c.hp.length) })) return null }
    else {
      // Out already: its attack that knocks one out.
      return at((x) => { const c = x.t === 'attack' && x.target != null ? m.find(x.target)?.c : undefined; return !!c && m.damage(x.uid!, x.a!, x.target!) >= c.hp.length })
    }
  }
  return sureKoStep(m)
}
function findSureKo(m: Match): SureKo[] {
  const r = m.req
  if (!r || r.kind !== 'main') return []
  const p = r.p as Side, o = (1 - p) as Side, room = m.cookies(p).length < 2
  const up = m.active(p).length, hand = m.P(p).hand.length
  const buff = m.cookies(p).some((c) => no(m, c.uid) === 'BS3-006') ? 1 : 0
  // Their Traps that lower attack damage, the strongest first, and the support to pay them.
  const cut = (steps: readonly unknown[]): number => (steps as HitStep[]).reduce((n, s) => n + (s.k === 'atk' ? Math.max(0, -(s.n ?? 0)) : s.k === 'opt' ? cut(s.steps ?? []) : 0), 0)
  const traps = m.P(o).hand.filter((u) => m.def(u).type === 'Trap').map((u) => ({ e: energyOf(m.rl(u).play?.costs ?? []), n: cut(m.rl(u).play?.steps ?? []) })).filter((t) => t.n > 0).sort((a, b) => b.n - a.n)
  const all: SureKo[] = []
  for (const c of m.cookies(o)) {
    const lv = m.def(c.uid).lv ?? 1
    let best = null as SureKo | null
    const heals = m.P(o).hand.length ? c.hp.reduce((n, h) => n + ((m.rl(h.uid).flip?.steps ?? []) as unknown as HitStep[]).reduce((k, s) => k + (s.k === 'heal' ? s.n ?? 1 : 0), 0), 0) : 0
    const hit = (i: number, uid: number, costs: readonly unknown[], steps: readonly unknown[]): KoMove | null => {
      const st = steps as HitStep[]
      if (st[0]?.k !== 'select' || st[0].sel?.who !== 'opp') return null
      const d = hitSum(st)
      return d > 0 ? { i, uid, kind: 'hit', e: energyOf(costs), disc: discards(costs), d, sure: d, f: st[0].sel.f } : null
    }
    const strike = (i: number, uid: number, a: number, d: number, costs: readonly unknown[], hp: number): KoMove => {
      let sure = 0, disc = 0
      for (const s of m.rl(uid).attacks[a].then as unknown as HitStep[]) {
        if (s.k === 'dmg' && s.t === 'battle') sure += s.n ?? 0
        const cost = s.costs?.[0]
        if (s.k === 'opt' && s.costs?.length === 1 && cost?.k === 'hpTop' && hp > (cost.n ?? 1)) sure += hitSum(s.steps ?? [])
      }
      return { i, uid, kind: 'attack', e: energyOf(costs), disc, d, sure }
    }
    const moves: KoMove[] = []
    r.opts.forEach((x, i) => {
      if (x.uid == null) return
      if (x.t === 'attack' && x.target === c.uid && x.a != null) moves.push(strike(i, x.uid, x.a, m.damage(x.uid, x.a, c.uid), m.atkCosts(p, x.uid, x.a), m.cookies(p).find((y) => y.uid === x.uid)?.hp.length ?? 0))
      else if (x.t === 'skill' && x.a != null && m.find(x.uid)?.p === p) { const ab = m.rl(x.uid).skills[x.a], h = ab && hit(i, x.uid, ab.costs, ab.steps); if (h) moves.push(h) }
      else if (x.t === 'item') { const pl = m.rl(x.uid).play, h = pl && hit(i, x.uid, m.playCosts(p, x.uid), pl.steps); if (h && !moves.some((y) => y.uid !== x.uid && no(m, y.uid) === no(m, x.uid) && y.kind === 'hit' && m.def(y.uid).type === 'Item')) moves.push(h) }
      else if (x.t === 'play' && room && isCookie(m.def(x.uid)) && !moves.some((y) => y.kind === 'play' && no(m, y.uid) === no(m, x.uid))) {
        const u = x.uid, rl = m.rl(u), on = rl.onPlay.filter((ab) => !ab.from).map((ab) => hit(i, u, ab.costs, ab.steps)).find((h) => h && m.fits(c.uid, h.f as never, c.hp.length))
        const next: KoMove[] = []
        rl.skills.forEach((ab) => { const h = hit(-1, u, ab.costs, ab.steps); if (h) next.push(h) })
        if (m.s.turn > 1) rl.attacks.forEach((at, a) => next.push(strike(-1, u, a, at.dmg + ((m.def(u).lv ?? 1) >= 2 ? buff : 0), at.costs, m.def(u).hp ?? 1)))
        if (on || next.length) moves.push({ i, uid: u, kind: 'play', e: playE(m, p, u) + (on ? on.e : 0), disc: on ? on.disc : 0, d: 0, sure: on ? on.d : 0, next })
      }
    })
    // flipKo: a FLIP Cookie from hand (or one that came down this turn) that this step uses, unless the knockout ends the game. A line without one is always taken first.
    const small = (mv: KoMove) => !!DSW.flipKo && m.breakLv(o) + lv < 10 && m.def(mv.uid).type === 'FLIP' && (mv.kind === 'play' || (m.cookies(p).length > 1 && m.cookies(p).some((y) => y.uid === mv.uid && y.at === m.s.turn)))
    const go = (left: KoMove[], hp: number, need: number, e: number, disc: number, tr: typeof traps, pay: number, first: number, n: number, played: boolean, cost: number, flip: boolean) => {
      if (need <= 0) {
        if (!best || (best.flip && !flip) || (best.flip === flip && cost < best.cost - 1e-6)) best = { target: c.uid, first: new Set([first]), cost, lv, steps: n, left: e, flip }
        else if (best.flip === flip && Math.abs(cost - best.cost) < 1e-6) best.first.add(first)
        return
      }
      if (n >= 5) return
      for (const mv of left) {
        if (mv.e > e || mv.disc > disc || (mv.kind === 'play' && played)) continue
        if (mv.kind === 'hit' && !m.fits(c.uid, mv.f as never, hp)) continue
        let d = mv.sure, ts = tr, b = pay
        if (mv.kind === 'attack') { const t = tr.find((y) => y.e <= pay); d += Math.max(0, mv.d - (t?.n ?? 0)); if (t && mv.d > 0) { ts = tr.filter((y) => y !== t); b -= t.e } }
        const rest = left.filter((y) => y !== mv && !(mv.kind === 'attack' && y.kind === 'attack' && y.uid === mv.uid)).concat(mv.next ?? [])
        go(rest, hp - d, need - d, e - mv.e, disc - mv.disc - (mv.kind === 'play' || (mv.kind === 'hit' && m.def(mv.uid).type === 'Item') ? 1 : 0), ts, b, first < 0 ? mv.i : first, n + 1, played || mv.kind === 'play', cost + mv.e + mv.disc * 0.5 + 0.1, flip || small(mv))
      }
    }
    go(moves, c.hp.length, c.hp.length + heals, up, hand, traps, m.active(o).length, -1, 0, false, 0, false)
    if (best && !(m.breakLv(o) + lv < 10 && (selfFaints(m, c.uid) || (lv === 1 && best.left < milkTrade(m, p))))) all.push(best)
  }
  return all
}

/** Jeff's yes, 2026-12-22 (replay bqcmXXVCA turn 16: break LV.9 with 6 cards left, Yoga Cookie's FLIP drew 2, and the Refresh two turns later lost the game; drawing
 * nothing won 16 of 16 practice finishes, drawing 2 won none). True when my next Refresh loses the game and it is close: no card that can be turned down is drawn. */
export function drawLoses(m: Match, p: Side): boolean {
  const P = m.P(p)
  if (!DSW.lateDraw || P.deck.length > 8 || m.cookies(p).some((k) => m.rl(k.uid).statics.some((st) => st.k === 'freeRefresh'))) return false
  const lvs = P.trash.filter((u) => isCookie(m.def(u)) && m.def(u).lv >= 1).map((u) => m.def(u).lv)
  return !lvs.length || m.breakLv(p) + Math.min(...lvs) >= 10
}
/** Jeff's yes, 2026-12-22 (replay bqcmXXVCA turn 14: Overhydrated Dough Swamp was paid for, then aimed at nobody): a Trap that takes attack damage off goes on the attacker. */
export function trapNobody(m: Match, x: Opt): boolean {
  const a = m.after as HitStep | null
  return !!DSW.trapSomebody && kind(m) === 'target' && !!m.fight && a?.k === 'atk' && (a.n ?? 0) < 0 && m.req!.opts.some((y) => y.uid === m.fight!.att) && x.uid !== m.fight.att
}
/** Replays jfAjWch7Q turn 13 and eHN8JdUvB turn 11: Cake Monster Army's 1 damage went on Cake Monster Army itself. Damage from my own card on my turn, outside an attack, on a Cookie of
 * mine that lives through it does nothing for me. Never chosen (vetoed, ai.ts); my own Cake Hound, which faints for its effect, is fine. */
export function ownHit(m: Match, x: Opt): boolean {
  const r = m.req
  if (!DSW.ownHit || !r || r.kind !== 'target' || !myTurn(m, r.p as Side) || m.fight || m.after?.k !== 'dmg' || x.uid == null || r.opts.length < 2) return false
  const c = m.cookies(r.p as Side).find((k) => k.uid === x.uid)
  return !!c && c.hp.length > ((m.after as { n?: number }).n ?? 1)
}
/** Jeff's yes, 2026-12-22 (replay goM8eAKB2 turn 12: General Jujube Cookie discarded Eternal Vow for 1 more damage on a Cookie that had already fainted): nothing is
 * paid for more battle damage once the attacked Cookie is gone. Paying with a Cookie of my own is left alone: its faint can be the point (Cake Hounds). */
export function goneTarget(m: Match, x: Opt): boolean {
  if (!DSW.goneTarget || kind(m) !== 'optional' || x.t !== 'yes' || !m.offer || !m.fight) return false
  const { costs, steps } = m.offer as unknown as { costs: { k: string }[]; steps: HitStep[] }
  return costs.length > 0 && costs.every((c) => c.k !== 'ownCookie') && steps.length > 0 && steps.every((s) => s.k === 'dmg' && s.t === 'battle') && !m.find(m.fight.target)?.c.hp.length
}
/** fullHit (Jeff, 2026-12-31, replay aQkPeAYWD turn 12: "should be fixed a general logic"; "there is damage it can trap as attack damage and damage it cannot trap as effect damage
 * read properly still"): Fire Spirit Cookie attacks for 1 (attack damage, a Trap lowers it) and pays 1 HP for 2 more (effect damage, a Trap does not), and only the 1 was counted.
 * What the attack's Then does to Cookie `target` after an attack for `hit`, for every card: damage to the attacked Cookie, to one Cookie of the attacker's choice or to all of them,
 * HP cards trashed and "make that Cookie faint", when the condition is met and the attacker can pay. Does the Cookie faint, both kinds of damage together? */
type ThenStep = HitStep & { c?: Parameters<Match['holds']>[0]; per?: Parameters<Match['fits']>[1]; every?: number; byCount?: boolean; byBrkDiff?: boolean }
export function hitFalls(m: Match, target: number, hit: number): boolean {
  const f = m.fight, t = m.find(target)?.c
  if (!t) return false
  let left = t.hp.length - hit
  if (left <= 0) return true
  if (!DSW.fullHit || !f || f.a == null || !m.find(f.att)) return false
  if (m.rl(target).statics.some((st) => st.k === 'muteAtk' && st.lv === m.lvOf(f.att))) return false
  const x = { p: f.p, self: f.att, sel: [], battle: f.target }
  // aimed: the Then may be pointed at this Cookie ("select up to 1 of your opponent's Cookies" with this one fitting, by its HP after the hit).
  const run = (steps: ThenStep[]) => {
    let aimed = false
    for (const s of steps) {
      if (s.k === 'select') aimed = s.sel?.who === 'opp' && m.fits(target, s.sel.f ?? {}, left)
      else if (s.k === 'if') { if (s.c && m.holds(s.c, x)) run((s.steps ?? []) as ThenStep[]) }
      else if (s.k === 'opt') { if (m.canPay((s.costs ?? []) as unknown as Parameters<Match['canPay']>[0], x)) run((s.steps ?? []) as ThenStep[]) }
      else if (s.t === 'allOpp' || (s.t === 'battle' && target === f.target) || (s.t === 'that' && aimed)) {
        if (s.k === 'faint') left = 0
        else if (s.k === 'dmg' || s.k === 'hpTrash') left -= s.byCount || s.byBrkDiff ? 0 : s.per ? (s.n ?? 0) * Math.floor(m.P(f.p).brk.filter((u) => m.fits(u, s.per!)).length / (s.every ?? 1)) : s.n ?? 0
      }
    }
  }
  try { run((m.rl(f.att).attacks[f.a]?.then ?? []) as unknown as ThenStep[]) } catch { return false }
  return left <= 0
}
/** The answers to the attack going on after which my attacked Cookie is still there, played out by the engine itself on the real cards (Expert sees them), so every card does what its text
 * says: attack damage a Trap lowers, effect damage it does not, heals, FLIP cards. The attacker makes the worst choices for me. Null: too much to look through. */
export function trapHolds(m: Match): Set<number> | null {
  const r = m.req, f = m.fight
  if (!DSW.fullHit || r?.kind !== 'trap' || !f) return null
  const p = r.p as Side, brk = m.breakLv(p)
  let tries = 60
  // Each choice that matters is looked at, for both players; how a cost is paid is not.
  const wide = new Set(['target', 'optional', 'flip'])
  const holds = (answers: number[]): boolean => {
    if (tries-- <= 0) throw new Error('too long')
    const w = Match.replay(m.setup, answers)
    for (let st = 0; st < 60; st++) {
      if (w.s.winner != null) return w.s.winner === p
      const q = w.req
      if (!q || !w.fight || q.kind === 'main' || q.kind === 'replace') break
      if (wide.has(q.kind) && q.opts.length > 1) {
        const at = [...w.answers], next = q.opts.map((_, j) => j)
        return q.p === p ? next.some((j) => holds([...at, j])) : next.every((j) => holds([...at, j]))
      }
      w.answer(0)
    }
    return w.s.winner == null && w.breakLv(p) === brk
  }
  try { return new Set(r.opts.map((_, i) => i).filter((i) => holds([...m.answers, i]))) } catch { return null }
}
/** healWaste (Jeff, 2026-12-31, replay aQkPeAYWD turns 6 and 10: "the expert bot can see every hidden card it should have known if the top deck is another heal or not"): a FLIP that
 * only heals, for a cost, on a Cookie that faints in this same hit anyway. Played out on the real cards until the other player has a choice to make: only a Cookie gone by then
 * is a waste (when they still have to pay to finish it, the heal did its work), and not when a card drawn into its HP brings another FLIP. Expert only. */
export function healWaste(m: Match, x: Opt): boolean {
  const r = m.req
  if (!DSW.healWaste || !r || r.kind !== 'flip' || x.t !== 'yes' || x.uid == null) return false
  const fl = m.rl(x.uid).flip, p = r.p as Side
  if (!fl || !fl.costs.length || !fl.steps.length || !fl.steps.every((s) => s.k === 'select' || s.k === 'heal') || !fl.steps.some((s) => s.k === 'heal')) return false
  const own = m.cookies(p).map((c) => c.uid)
  try {
    const w = Match.replay(m.setup, [...m.answers, r.opts.indexOf(x)])
    for (let st = 0; st < 30 && w.req && w.s.winner == null && w.s.turn === m.s.turn; st++) {
      const q = w.req
      if (q.p !== p || q.kind === 'main' || q.kind === 'replace') break
      if (q.kind === 'flip') return false
      w.answer(0)
    }
    const gone = own.filter((u) => !w.cookies(p).some((c) => c.uid === u))
    if (!gone.length) return false
    // The same Cookie also has to be lost without paying.
    const v = Match.replay(m.setup, [...m.answers, r.opts.findIndex((y) => y.t === 'no')])
    for (let st = 0; st < 30 && v.req && v.s.winner == null && v.s.turn === m.s.turn; st++) {
      const q = v.req
      if (q.p !== p || q.kind === 'main' || q.kind === 'replace' || q.kind === 'flip') break
      v.answer(0)
    }
    return own.filter((u) => !v.cookies(p).some((c) => c.uid === u)).length === gone.length
  } catch { return false }
}
/** redSupport (Jeff, 2026-12-31, replay aQkPeAYWD turns 3, 5, 7 and 9: the only General Jujube Cookie, Spoiler Raid and Eternal Vow went to support with Peppercorn Cookie in hand; "It also put
 * doughswamp early thats still the best trap for red"): with a Red FLIP card in hand that is the support card, and Overhydrated Dough Swamp stays in hand. The player in his saved Standard Red
 * games: a FLIP 87 of 100, Dough Swamp 0 of 73. Returns the options that go against it, or null when the hand gives no such choice (the last bodies are in hand). */
const SWAMP = 'ST1-020'
export function supportOff(m: Match): Set<number> | null {
  const r = m.req
  if (!DSW.redSupport || !r || r.kind !== 'support' || !myTurn(m, r.p as Side)) return null
  const os = r.opts.map((y, i) => ({ y, i })).filter(({ y }) => y.uid != null)
  const flip = (u: number) => m.def(u).type === 'FLIP' && m.def(u).color === 'Red'
  const bodies = os.filter(({ y }) => isCookie(m.def(y.uid!))).length
  // Only for a Red deck's own cards: a card of another colour may be the energy that is missing.
  if (!os.length || os.some(({ y }) => m.def(y.uid!).color !== 'Red')) return null
  const flips = bodies > 2 && os.some(({ y }) => flip(y.uid!))
  const off = os.filter(({ y }) => (flips ? !flip(y.uid!) : no(m, y.uid!) === SWAMP))
  return off.length && off.length < os.length ? new Set(off.map(({ i }) => i)) : null
}
/** cheapKo (Jeff, 2026-12-31, replay aQkPeAYWD turn 9: "attacking bloomign would have been better cheaper and stronger while having enough for a trap"): the attack that knocks the same Cookie
 * out for less support, when that leaves enough for a Trap in hand and the planned one does not. A plan to weigh (a plan style of its own, written only when it comes up, and a correction in mendSteps), never forced. */
export function cheapKo(m: Match, i: number): number | null {
  const r = m.req!, p = r.p as Side, x = r.opts[i]
  if (!DSW.cheapKo || r.kind !== 'main' || x.t !== 'attack' || x.uid == null || x.target == null) return null
  const hp = m.find(x.target)?.c.hp.length ?? 0, need = trapCost(m, p), up = m.active(p).length
  const cost = (y: Opt) => energyOf(m.atkCosts(p, y.uid!, y.a ?? 0)), falls = (y: Opt) => m.damage(y.uid!, y.a ?? 0, x.target!) >= hp
  if (!need || !falls(x) || up - cost(x) >= need) return null
  const best = r.opts.map((y, j) => ({ y, j })).filter(({ y }) => y.t === 'attack' && y.target === x.target && y.uid != null && falls(y) && up - cost(y) >= need).sort((a, b) => cost(a.y) - cost(b.y))[0]
  return best ? best.j : null
}
/** Jeff, 2026-12-30: "one silly play i noticed is using the additional skill of spoiler raid on fire spirit who just deals 1 since the additional 2 damage is not affected by traps".
 * A Trap's extra cost that only takes more attack damage off (Spoiler Raid, Tower of Frozen Waves) is not paid when the attacker's attack is already at 0. Left to the sample games:
 * one of my LV.1 Cookies can lose the HP while Shadow Milk Cookie BS9-010 waits for a second LV.1 faint. (Also refusing it with 1 damage left lost in the lab, see NOTES.) */
export function trapExtraIdle(m: Match, x: Opt): boolean {
  const r = m.req, f = m.fight
  if (!DSW.trapExtra || !r || r.kind !== 'optional' || x.t !== 'yes' || !m.offer || !f || f.a == null || m.s.active === r.p || !m.find(f.target)) return false
  const { costs, steps } = m.offer as unknown as { costs: { k: string }[]; steps: HitStep[] }, p = r.p as Side
  if (!costs.length || !steps.length || !steps.every((s) => s.k === 'atk' && s.t === 'that' && (s.n ?? 0) < 0)) return false
  // "That Cookie" is the one the Trap was aimed at: it has to be the attacker.
  if ([...m.s.mods].reverse().find((k) => k.k === 'atk' && k.n < 0 && k.by === p)?.on !== f.att) return false
  if (costs.some((c) => c.k === 'hpTopAny') && milkWaits(m, p) && m.cookies(p).some((c) => m.def(c.uid).lv === 1 && c.hp.length >= 2)) return false
  return m.damage(f.att, f.a, f.target) <= 0
}
/** General Jujube Cookie BS13-016 is out, a card is being discarded on my own turn outside an attack, my hand is down to two Cookies or fewer, and there is something else to discard. */
function jujubeLast(m: Match, p: Side): boolean {
  if (!DSW.jujubeKeepCookie || !myTurn(m, p) || m.fight || !m.cookies(p).some((c) => no(m, c.uid) === 'BS13-016')) return false
  const n = m.P(p).hand.filter((u) => isCookie(m.def(u))).length
  return n > 0 && n <= 2 && n < m.P(p).hand.length
}
/** Damage a Cookie in hand deals for free the moment it comes down (Xitang Cookie's skill, Mala Longxia Cookie's On Play), with a Cookie of theirs it can hit. */
function comesHitting(m: Match, u: number, p: Side): boolean {
  if (m.def(u).type !== 'Cookie') return false
  return [...m.rl(u).onPlay.filter((ab) => !ab.from), ...m.rl(u).skills].some((ab) => {
    const st = ab.steps as unknown as HitStep[]
    return !(ab.costs ?? []).length && st[0]?.k === 'select' && st[0].sel?.who === 'opp' && hitSum(st) > 0 && m.cookies((1 - p) as Side).some((c) => m.fits(c.uid, st[0].sel!.f as never, c.hp.length))
  })
}
/** Jeff's yes, 2026-12-22 (replay goM8eAKB2 turn 10: 9 cards in hand and a free spot, and Expert attacked with a nearly gone Shadow Milk Cookie and passed; Xitang
 * Cookie first won 22 of 24 practice finishes, that turn 9). The Cookies in hand that hit for free and can still attack this turn, as options of this choice. */
export function handHits(m: Match): number[] {
  const r = m.req!, p = r.p as Side
  if (!DSW.handHit || r.kind !== 'main' || !myTurn(m, p) || m.cookies(p).length !== 1 || m.s.turn < 2) return []
  return r.opts.map((_, i) => i).filter((i) => {
    const x = r.opts[i]
    return x.t === 'play' && x.uid != null && comesHitting(m, x.uid, p) && m.rl(x.uid).attacks.some((at) => energyOf(at.costs) + playE(m, p, x.uid!) <= m.active(p).length)
  })
}
/** At the start of the turn's planning: one Cookie out and such a Cookie in hand, so a plan that brings it down first is worth writing. */
export const mayHandHit = (m: Match): boolean => {
  const p = m.req!.p as Side
  return !!DSW.handHit && myTurn(m, p) && m.s.turn > 1 && m.cookies(p).length === 1 && m.P(p).hand.some((u) => comesHitting(m, u, p))
}
/** The next steps of that plan (style 'handHit' in ai.ts), best first: the Cookie from hand, its free hit on the Cookie an attack can finish, then that knockout. */
export function handHitSteps(m: Match, by: readonly number[]): number[] {
  const r = m.req!, p = r.p as Side, o = (1 - p) as Side
  const top = (xs: number[]) => [...xs].sort((i, j) => (by[j] ?? 0) - (by[i] ?? 0))
  const lvOf = (u?: number) => (u == null ? 0 : m.def(u).lv ?? 0)
  if (r.kind === 'main') {
    const play = handHits(m)
    if (play.length) return top(play)
    const free = r.opts.map((_, i) => i).filter((i) => { const x = r.opts[i]; return x.t === 'skill' && x.uid != null && x.a != null && m.find(x.uid)?.p === p && freeHit(m, x.uid, x.a) })
    if (free.length) return top(free)
    const ko = r.opts.map((_, i) => i).filter((i) => { const x = r.opts[i], c = x.t === 'attack' && x.target != null ? m.find(x.target)?.c : undefined; return !!c && m.damage(x.uid!, x.a!, x.target!) >= c.hp.length })
    // The cheapest attack that does it: the support left over pays for a Trap.
    const cost = (i: number) => energyOf(m.atkCosts(p, r.opts[i].uid!, r.opts[i].a!))
    return top(ko).sort((i, j) => lvOf(r.opts[j].target) - lvOf(r.opts[i].target) || cost(i) - cost(j))
  }
  const hit = m.after as HitStep | null
  if (r.kind === 'target' && hit?.k === 'dmg' && !m.fight) {
    const pay = m.active(p).length
    const falls = (u: number) => {
      const hp = (m.find(u)?.c.hp.length ?? 0) - (hit.n ?? 0)
      return hp > 0 && m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((_, a) => energyOf(m.atkCosts(p, c.uid, a)) <= pay && m.damage(c.uid, a, u) >= hp))
    }
    return top(r.opts.map((_, i) => i).filter((i) => r.opts[i].uid != null && m.find(r.opts[i].uid!)?.p === o && falls(r.opts[i].uid!))).sort((i, j) => lvOf(r.opts[j].uid) - lvOf(r.opts[i].uid))
  }
  return []
}
/** Red Timekeeper Cookie only keeps the other player from moving Cookies out of the battle area: a deck that tucks (or trashes its own Cookies as a cost) is what it is for. */
const movers = new WeakMap<object, [boolean, boolean]>()
export function movesCookies(m: Match, p: Side): boolean {
  let v = movers.get(m.setup)
  if (!v) {
    const has = (q: Side) => m.s.cards.some((_, u) => {
      if (m.own(u) !== q) return false
      const own: { k: string; to?: string; t?: string }[] = []
      // What a Cookie does as it faints happens in the break area, out of Timekeeper's reach (the Cake Hounds).
      JSON.stringify(m.rl(u), (k, y) => { if (k === 'onFaint') return undefined; if (y && typeof y === 'object' && 'k' in y) own.push(y as never); return y })
      return own.some((y) => (y.k === 'ownCookie' && y.to !== 'faint') || y.k === 'trashThis' || y.k === 'thisToDeckBottom' || y.k === 'thisToBreak' || ((y.k === 'toSupport' || y.k === 'toDeckBottom' || y.k === 'bounce') && y.t !== 'this'))
    })
    v = [has(0), has(1)]; movers.set(m.setup, v)
  }
  return v[p]
}

/** Snapdragon Cookie's attack waits: a bigger Red Cookie in hand can come down and attack this turn, and the support does not cover both attacks or the big one goes first anyway. */
const snapWaits = (m: Match, x: Opt, p: Side) => !!DSW.snapHand && kind(m) === 'main' && x.t === 'attack' && no(m, x.uid) === 'BS3-006' && m.s.turn > 1 && m.cookies(p).length < 2
  && m.req!.opts.some((y) => y.t === 'play' && y.uid != null && m.def(y.uid).type === 'Cookie' && m.def(y.uid).lv >= 2 && m.rl(y.uid).attacks.some((at) => energyOf(at.costs) + playE(m, p, y.uid!) <= m.active(p).length))

/** Jeff, 2026-12-21 (replay ZBkTqjgCr turn 2): a damage skill I can still pay for with support nothing else needs (no Trap that could matter next turn), and a
 * Cookie of theirs it hits without turning over a FLIP card that helps them (Expert sees the HP cards), unless it knocks that Cookie out. Then ending the turn wastes it. */
export function spareHit(m: Match, x: Opt, p: Side, least = 1): boolean {
  if (!DSW.trapIdle || x.t !== 'skill' || x.uid == null || x.a == null || m.find(x.uid)?.p !== p) return false
  const ab = m.rl(x.uid).skills[x.a], st = (ab?.steps ?? []) as unknown as HitStep[]
  if (!ab || st[0]?.k !== 'select' || st[0].sel?.who !== 'opp' || (ab.costs as { k: string }[]).some((c) => c.k !== 'energy')) return false
  const d = hitSum(st), need = trapCost(m, p)
  if (d < least || (need && m.active(p).length - energyOf(ab.costs) < need)) return false
  return m.cookies((1 - p) as Side).some((c) => m.fits(c.uid, st[0].sel!.f as never, c.hp.length) && (d >= c.hp.length || !c.hp.slice(-d).some((h) => m.def(h.uid).type === 'FLIP')))
}

/** stageFirst's weight on an attack made while Desert Oasis could still go first (the lab can change it). */
export const STAGE_W = { w: 0.12 }
export const DECK_SKILLS: DeckSkill[] = [
  // ---- Every deck ----
  { id: 'fillOnMyTurn', deck: '*', why: 'A Cookie fainted on the other player\'s turn and one of mine is still out: the gap is filled on my own turn, not now, unless the new Cookie\'s On Play does something right away (Jeff, 2026-12-19; RULEBOOK "almost never replace it right away"). In the replays Jeff said no 285 times of 506, Expert said yes 235 times, 134 of them with no On Play.',
    pts: (m, x, p) => (kind(m) === 'replace' && !myTurn(m, p) && m.cookies(p).length >= 1 && x.t === 'pick' && x.uid != null && isCookie(m.def(x.uid)) && !usefulOnPlay(m, x.uid, p) ? -0.06 : 0) },
  { id: 'refillOnPlayNow', deck: '*', why: 'Jeff, 2026-12-19 (replay UVHxduRbC, his turn 5): when the battle area is empty on the other player\'s turn and a Cookie must come down, it is one whose On Play hits right away (Mala Longxia Cookie on his LV.1), not one that does nothing (Timekeeper Cookie).',
    pts: (m, x, p) => (kind(m) !== 'replace' || myTurn(m, p) || m.cookies(p).length > 0 || x.t !== 'pick' || x.uid == null || !isCookie(m.def(x.uid)) ? 0 : onPlayNow(m, x.uid, p) ? 0.05 : 0) },
  { id: 'skillBeforeAttack', deck: '*', why: 'Jeff, 2026-12-19 (replay UVHxduRbC, turn 10): a free skill that deals damage (Xitang Cookie: 1 damage to a Cookie with 4 or more HP) is used before attacking, while its target still qualifies.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      const free = m.req!.opts.filter((y) => y.t === 'skill' && y.uid != null && y.a != null && m.find(y.uid)?.p === p && freeHit(m, y.uid, y.a))
      if (!free.length) return 0
      return x.t === 'attack' ? -0.05 : free.includes(x) ? 0.03 : 0
    } },
  { id: 'noIdleUse', deck: '*', why: 'Jeff, 2026-12-19: "only use the skill when it is able to actually do something, not just use it blindly; you use a lot of skills or cards that don\'t do anything." A skill or Item whose choice has nothing to choose, or whose condition is not met, is weighed down (a consideration, not a ban).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || x.uid == null || !myTurn(m, p)) return 0
      if (x.t === 'skill' && x.a != null) { const ab = m.rl(x.uid).skills[x.a]; return ab && idleSteps(m, x.uid, ab.steps) ? -0.08 : 0 }
      if (x.t === 'item') { const pl = m.rl(x.uid).play; return pl && idleSteps(m, x.uid, pl.steps) ? -0.08 : 0 }
      return 0
    } },
  { id: 'damageSkillUse', deck: '*', why: 'Jeff, 2026-12-20 (replay ox7nca8pv: Fire Spirit\'s 1 damage skill skipped on the CPU\'s turn 1): a skill that deals damage and has a target is worth using, most of all on the first player\'s turn 1 ("almost nothing can be done on the first turn", and the opponent has no support for a Trap yet). Going second, holding the support for a Trap like Overhydrated Dough Swamp is also fair, so there is no plus when the skill would leave a Trap in hand unpaid. Case by case.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'skill' || x.uid == null || x.a == null) return 0
      const ab = m.rl(x.uid).skills[x.a]
      if (!ab || !/"k":"dmg"/.test(JSON.stringify(ab.steps)) || idleSteps(m, x.uid, ab.steps)) return 0
      if (m.s.turn === 1) return 0.06
      const need = trapCost(m, p)
      // No Trap needs the support (none in hand, or no real attack can come): it would go unused.
      if (DSW.trapIdle && !need) {
        const up = m.active(p).length, left = up - energyOf(ab.costs)
        return m.req!.opts.some((y) => y.t === 'attack' && y.uid != null && y.a != null && y.target != null && energyOf(m.atkCosts(p, y.uid, y.a)) > left && m.damage(y.uid, y.a, y.target) >= 2) ? 0.02 : 0.12
      }
      return need && m.active(p).length - energyOf(ab.costs) < need ? 0 : 0.02
    } },
  { id: 'healFlipSpare', deck: '*', why: 'Jeff, 2026-12-20 (replay cAR5DdNSA turns 3 and 7: the CPU skipped Agar Agar Cookie\'s FLIP twice with 4 and 5 cards in hand, once on Xitang Cookie left at 1 HP, which Fire Spirit\'s 1 damage skill then finished): "you missed a couple of heal flips you could have taken because you had enough cards to discard." A heal FLIP that costs a discard is worth it with cards to spare, more so when the Cookie is low enough for a small hit to finish it.',
    pts: (m, x, p) => {
      if (kind(m) !== 'flip' || x.t !== 'yes' || x.uid == null) return 0
      const fl = m.rl(x.uid).flip
      if (!fl || !fl.costs.some((c) => c.k === 'discard') || !fl.steps.some((st) => /"k":"heal"/.test(JSON.stringify(st)))) return 0
      const hand = m.P(p).hand.length
      if (hand < 3) return 0
      const last = [...m.log].reverse().find((l) => / takes \d+ damage/.test(l.text))
      const c = last ? m.cookies(p).find((k) => last.text.startsWith(m.def(k.uid).name)) : null
      const low = !!c && c.hp.length > 0 && c.hp.length <= 2
      return (hand >= 4 ? 0.06 : 0.02) + (low ? 0.04 : 0)
    } },
  { id: 'exposeForChip', deck: '*', why: 'Jeff, 2026-12-20 (replay cAR5DdNSA turn 2: Xitang Cookie came down only to use its free 1 damage skill on a Fire Spirit Cookie with 6 HP; Fire Spirit hit it down to 1 HP and finished it next turn): "you were very vulnerable to the counter attack of Fire Spirit." A LV.2 or bigger Cookie that comes down next to my Cookie when it can knock nothing out this turn, and the opponent\'s board can knock it out or leave it at 1 HP next turn, is weighed down. Not when my battle area is empty or its On Play does something now.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'play' || x.uid == null) return 0
      const d = m.def(x.uid)
      if (d.type !== 'Cookie' || d.lv < 2 || !m.cookies(p).length || onPlayNow(m, x.uid, p)) return 0
      const o = (1 - p) as Side
      const theirs = m.cookies(o)
      if (!theirs.length) return 0
      // Can it knock out a Cookie this turn (its attack or a damage skill, with the support I have untapped)?
      const mine = Math.max(0, ...hitsOf(m, x.uid).filter((h) => h.e <= m.active(p).length).map((h) => h.d))
      if (theirs.some((c) => c.hp.length <= mine)) return 0
      // Their reach next turn: each Cookie's best attack plus damage skills, paid from all their support and one more card.
      let left = m.P(o).support.length + 1, reach = 0
      const all = theirs.flatMap((c) => hitsOf(m, c.uid)).sort((a, b) => b.d - a.d || a.e - b.e)
      const used = new Set<string>()
      for (const h of all) if (h.e <= left && !used.has(h.key)) { left -= h.e; reach += h.d; used.add(h.key) }
      return reach >= d.hp ? -0.1 : reach >= d.hp - 1 ? -0.07 : 0
    } },
  { id: 'safeChip', deck: '*', why: 'Jeff, 2026-12-21 (replay r2ucqWhWJ turns 15 and 17: Leek Cookie could hit Bamboo Blade Cookie for 3 with 6 and 7 support out and only 1-cost Traps in hand, and the CPU ended the turn): "there are times you did not attack but you could have and still have enough support for protection." An attack that deals damage and still leaves the support the Traps in hand need gets a plus. The other side of keepTrapPay.',
    pts: (m, x, p) => {
      if (!DSW.safeChip || kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'attack' || x.uid == null || x.a == null || x.target == null) return 0
      const t = m.find(x.target)
      if (!t) return 0
      const left = m.active(p).length - energyOf(m.atkCosts(p, x.uid, x.a))
      if (left < 0 || left < trapCost(m, p)) return 0
      let d = 0
      try { d = m.damage(x.uid, x.a, x.target) } catch { return 0 }
      return d > 0 ? 0.04 : 0
    } },
  { id: 'sureKo', deck: '*', why: 'Jeff, 2026-12-21 (replay ZBkTqjgCr): turn 8, Xitang Cookie\'s free skill, Blooming Dancheong Jewel and Xitang\'s attack knocked out his Xitang Cookie whatever he answered, and the CPU split its damage instead; turn 12, Mala Longxia Cookie\'s On Play would have finished a 1 HP LV.1 for free. A knockout that cannot fail this turn, adding up every source of damage against the Traps they can pay for, gets a plus on its next step; spending the support it needs elsewhere, or ending the turn, gets a minus.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      // One plain attack that does it alone is left to the usual knockout rules.
      const lines = [sureKo(m), sureKo(m, true)].filter((k): k is SureKo => !!k && !k.flip && !(k.steps === 1 && [...k.first].every((i) => m.req!.opts[i].t === 'attack')))
      if (!lines.length) return 0
      if (lines.some((k) => k.first.has(m.req!.opts.indexOf(x)))) return 0.08
      if (x.t === 'end') return -0.08
      if (x.uid == null) return 0
      const e = x.t === 'attack' && x.a != null ? energyOf(m.atkCosts(p, x.uid, x.a)) : x.t === 'item' || x.t === 'stage' || x.t === 'play' ? playE(m, p, x.uid) : x.t === 'skill' && x.a != null ? energyOf(m.rl(x.uid).skills[x.a]?.costs ?? []) : 0
      // smallKo (Jeff's yes, 2026-12-31, replay xBXmRJRwN turn 8: both attacks went on Fire Spirit Cookie and his 1 HP Snapdragon Cookie stayed out, +1 for his next attack): an attack that
      // knocks out another Cookie by itself is no waste of support. No plus for it either: which knockout comes first is left to the sample games.
      if (DSW.smallKo && x.t === 'attack' && x.a != null && x.target != null && m.damage(x.uid, x.a, x.target) >= (m.cookies((1 - p) as Side).find((c) => c.uid === x.target)?.hp.length ?? 99)) return 0
      return x.t === 'attack' || m.active(p).length - e < Math.floor(Math.min(...lines.map((k) => k.cost))) ? -0.08 : 0
    } },
  { id: 'flipKo', deck: '*', why: 'Jeff\'s yes, 2026-12-30 (replays QPknagXp8 and etgbtsvrn turn 9: Agar Agar Cookie, 1 HP, came down next to another Cookie to finish Fire Spirit Cookie, and he won the exchange). A knockout that needs a FLIP Cookie from hand came out even over 261 such spots in the saved games, so the usual plus for a knockout is taken back on that Cookie. It is weighed case by case, and one that ends the game keeps its plus.',
    pts: (m, x, p) => (DSW.flipKo && kind(m) === 'main' && myTurn(m, p) && x.t === 'play' && x.uid != null && m.cookies(p).length > 0 && m.def(x.uid).type === 'FLIP' && [sureKo(m), sureKo(m, true)].some((k) => k?.flip) ? -0.08 : 0) },
  { id: 'lastSmall', deck: '*', why: 'Jeff, 2026-12-30: "case to case" (replay QPknagXp8 turn 10: at break LV.8 Timekeeper Cookie, LV.2, came down over Yeot Cookie, LV.1, with four support cards still active on his side, and its faint was the last one). When the big body\'s faint would end the game this turn and a smaller Cookie\'s would not, with another Cookie in hand to follow it, the smaller one leans ahead. Weighed, not a rule.',
    pts: (m, x) => (lastSmall(m)?.has(x.uid ?? -1) ? 0.05 : 0) },
  { id: 'selfFaint', deck: '*', why: 'Jeff, 2026-12-30 (replay roYSJ8745 turn 6: Blooming Dancheong Jewel finished Knight Cookie): "it killed Knight Cookie even if Knight Cookie was going to die by its own effect anyway". Next to a second Cookie, Knight Cookie faints by itself at the end of the turn, so damage goes on the other Cookie. Weighed, not a hard rule: a knockout that wins the game counts as before.',
    pts: (m, x, p) => {
      if (!myTurn(m, p) || !['main', 'target'].includes(kind(m)) || (kind(m) === 'main' ? x.t !== 'attack' : (m.after as HitStep | null)?.k !== 'dmg')) return 0
      const u = kind(m) === 'main' ? x.target : x.uid
      return u != null && m.breakLv((1 - p) as Side) + (m.def(u).lv ?? 1) < 10 && selfFaints(m, u) ? -0.35 : 0
    } },
  { id: 'hitSomebody', deck: '*', why: 'Jeff, 2026-12-21 (replay ZBkTqjgCr turn 6: Fire Spirit Cookie\'s skill was paid for, then aimed at nobody): damage that is already paid for always goes on one of their Cookies, best of all one it finishes or that can still be knocked out this turn.',
    pts: (m, x, p) => {
      if (kind(m) !== 'target' || (m.after as HitStep | null)?.k !== 'dmg') return 0
      const theirs = m.req!.opts.filter((y) => y.uid != null && m.find(y.uid)?.p === ((1 - p) as Side))
      if (!theirs.length) return 0
      if (x.t === 'none') return -0.12
      const t = x.uid == null ? null : m.find(x.uid)
      return t && t.p !== p && (m.after as HitStep).n! >= t.c.hp.length ? 0.04 : 0
    } },
  { id: 'tuckTarget', deck: '*', why: 'Jeff, 2026-12-30 (replay WYRmm4diX turn 4: Starfruit Cookie trashed its own Cookie, then chose nobody with Xitang Cookie on 4 HP there): tucking with Starfruit Cookie and Little Star is good, but the target is case by case: "when the opponent is already low HP why would you trash it, but if its high HP its good to trash." A Cookie with 3 HP or more is taken, the one with the most HP first; when all of them are lower, it is left to the sample games.',
    pts: (m, x, p) => {
      if (!DSW.tuckTarget || kind(m) !== 'target' || (m.after as HitStep | null)?.k !== 'trash') return 0
      const hp = (y: Opt) => { const f = y.uid == null ? null : m.find(y.uid); return f && f.p !== p ? f.c.hp.length : 0 }
      const top = Math.max(0, ...m.req!.opts.map(hp))
      if (top < 3) return 0
      return x.t === 'none' ? -0.15 : hp(x) === top ? 0.06 : hp(x) >= 3 ? 0.03 : -0.06
    } },
  { id: 'tuckOwn', deck: '*', why: 'Jeff, 2026-12-30: Starfruit Cookie "tucks your cookie following the tuck rules, but it trashes your opponents high HP cookies." Its own Cookie to tuck is one that is hurt, has already attacked, or does something on its way to the trash (Yogurt Cream Cookie). With nobody of theirs to trash (LV.3 only), a Cookie at full HP that has not attacked stays out (replay 2MBXqDT7Y turn 10: a fresh Starfruit Cookie went to the trash for nothing).',
    pts: (m, x, p) => {
      if (!DSW.tuckOwn || kind(m) !== 'optional' || x.t !== 'yes' || no(m, x.uid) !== 'BS2-062' || !myTurn(m, p)) return 0
      if (m.cookies((1 - p) as Side).some((c) => m.def(c.uid).lv <= 2)) return 0
      const own = m.cookies(p).filter((c) => c.uid !== x.uid && m.def(c.uid).lv <= 2)
      return own.length && own.every((c) => !c.rested && c.hp.length >= m.def(c.uid).hp && !m.rl(c.uid).onTrashed.length) ? -0.3 : 0
    } },
  { id: 'handHit', deck: '*', why: 'Jeff\'s yes, 2026-12-22 (replay goM8eAKB2 turn 10): with one Cookie out and a free spot, a Cookie in hand that deals damage for free when it comes down (Xitang, Mala Longxia) and can still attack this turn comes down before the turn attacks or ends. Weighed, not a rule.',
    pts: (m, x) => {
      const hs = handHits(m)
      if (!hs.length) return 0
      return hs.includes(m.req!.opts.indexOf(x)) ? 0.06 : x.t === 'end' ? -0.06 : 0
    } },
  { id: 'timekeeperLast', deck: '*', why: 'Jeff, 2026-12-22: "misplays by playing Timekeeper over Xitang and alike. Timekeeper is only good [against] decks that tuck" (the opponent\'s deck). Red Timekeeper Cookie BS6-010 is the last choice while the opponent\'s deck does not move its Cookies and another Cookie can come down. FLIP cards and Snapdragon do not count as another Cookie: Jeff himself picked Timekeeper over those.',
    pts: (m, x, p) => {
      if (no(m, x.uid) !== 'BS6-010' || !((kind(m) === 'main' && x.t === 'play') || (kind(m) === 'replace' && x.t === 'pick')) || movesCookies(m, (1 - p) as Side)) return 0
      return m.req!.opts.some((y) => (y.t === 'play' || y.t === 'pick') && y.uid != null && m.def(y.uid).type === 'Cookie' && !['BS6-010', 'BS3-006'].includes(no(m, y.uid))) ? -0.15 : 0
    } },
  { id: 'glitterSecond', deck: 'Red Arena', why: 'Jeff\'s yes, 2026-12-22 (replays yW6zBvq4a and bqcmXXVCA: he brought Shining Glitter out of the Extra Deck all 3 times he could, going second both games; from his turns 8 and 12 it won 17 and 16 of 24 practice finishes, Expert\'s own turn none). Going second its attack hits a second Cookie for 1. Only when the support pays for that attack; going first it was worse than passing.',
    pts: (m, x, p) => (kind(m) === 'main' && myTurn(m, p) && x.t === 'extra' && no(m, x.uid) === 'BS12-018' && m.s.first !== p && m.active(p).length >= 4 ? 0.15 : 0) },
  { id: 'attackThenHit', deck: '*', why: 'Jeff, 2026-12-21 (replay ZBkTqjgCr turn 6): "wasted 1 damage from Fire Spirit by doing the effect first before attacking." When an attack is sure to knock its target out alone, against the Traps they hold and can pay for, a damage skill that costs support comes after it and goes on the Cookie that is left.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || (x.t !== 'skill' && x.t !== 'attack')) return 0
      const k = sureKo(m)
      if (!k || k.steps !== 1) return 0
      const hitting = [...k.first].map((i) => m.req!.opts[i]).filter((y) => y.t === 'attack' && y.a != null)
      if (!hitting.length) return 0
      const need = Math.min(...hitting.map((y) => energyOf(m.atkCosts(p, y.uid!, y.a!))))
      const later = (y: Opt) => {
        if (y.t !== 'skill' || y.uid == null || y.a == null) return false
        const ab = m.rl(y.uid).skills[y.a], st = (ab?.steps ?? []) as unknown as HitStep[]
        return !!ab && energyOf(ab.costs) > 0 && st[0]?.k === 'select' && st[0].sel?.who === 'opp' && hitSum(st) > 0 && need + energyOf(ab.costs) <= m.active(p).length
          && m.cookies((1 - p) as Side).some((c) => c.uid !== k.target && m.fits(c.uid, st[0].sel!.f as never, c.hp.length))
      }
      if (x.t === 'skill') return later(x) ? -0.06 : 0
      return hitting.includes(x) && m.req!.opts.some(later) ? 0.03 : 0
    } },
  { id: 'breakMath', deck: '*', why: 'Jeff, 2026-12-21 (replay ZBkTqjgCr turn 12: at break LV.7 the CPU put Timekeeper Cookie, LV.2, next to a 1 HP Snapdragon Cookie, LV.1, exactly LV.10, and lost both next turn): a Cookie that makes my two Cookies out worth the last levels of my break area, while the one already out is nearly gone, is weighed down. A lower level that keeps the total under LV.10 is fine. Weighed, not a rule.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'play' || x.uid == null || !isCookie(m.def(x.uid))) return 0
      const mates = m.cookies(p), b = m.breakLv(p), lv = m.def(x.uid).lv ?? 1
      if (mates.length !== 1) return 0
      const mate = m.def(mates[0].uid).lv ?? 1
      if (b + mate >= 10 || b + lv >= 10 || b + mate + lv < 10) return 0
      return mates[0].hp.length <= 2 ? -0.06 : -0.02
    } },
  { id: 'keepPaidTrap', deck: '*', why: 'Jeff, 2026-12-21 (replay ZBkTqjgCr turn 3: a heal FLIP was paid with Overhydrated Dough Swamp, the only Trap 1 support could pay for, with two General Jujube Cookies in hand): the only Trap my support can pay for is not the card discarded; an extra copy of a Cookie goes first.',
    pts: (m, x, p) => {
      if (kind(m) !== 'discard' || x.uid == null || !m.P(p).hand.includes(x.uid)) return 0
      if (jujubeLast(m, p)) return 0
      const h = m.P(p).hand, n = m.P(p).support.length
      if (m.def(x.uid).type === 'Trap') return h.filter((u) => m.def(u).type === 'Trap' && energyOf(m.rl(u).play?.costs ?? []) <= n).every((u) => u === x.uid) && energyOf(m.rl(x.uid).play?.costs ?? []) <= n ? -0.08 : 0
      return isCookie(m.def(x.uid)) && h.filter((u) => no(m, u) === no(m, x.uid)).length > 1 ? 0.03 : 0
    } },
  { id: 'jujubeKeepCookie', deck: '*', why: 'Jeff\'s yes, 2026-12-30 (replay q3yR3o6aP turn 11: General Jujube Cookie\'s skill was paid with one of the last two Cookies in hand, Overhydrated Dough Swamp was kept, and next turn there was no Cookie left to play): with two Cookies or fewer in hand, that discard is a Trap or another card, not a Cookie.',
    pts: (m, x, p) => (jujubeLast(m, p) && kind(m) === 'discard' && x.uid != null && m.P(p).hand.includes(x.uid) ? (isCookie(m.def(x.uid)) ? -0.25 : 0.04) : 0) },
  { id: 'lateSmall', deck: '*', why: 'Jeff\'s yes, 2026-12-30 (replay WYRmm4diX turn 10: at break LV.6 with 4 cards left in the deck, Skater Cookie, 1 HP, came down next to Dark Cacao Cookie just to attack for 1; ending the turn won 139 of 300 practice finishes, playing it 56): once my break area is LV.6 or higher, a 1 HP Cookie does not join the one already out unless it can knock something out this turn or its On Play works.',
    pts: (m, x, p) => {
      if (!DSW.lateSmall || kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'play' || x.uid == null || !isCookie(m.def(x.uid)) || m.def(x.uid).hp > 1) return 0
      if (m.breakLv(p) < 6 || !m.cookies(p).length || onPlayNow(m, x.uid, p)) return 0
      const mine = Math.max(0, ...hitsOf(m, x.uid).filter((h) => h.e <= m.active(p).length).map((h) => h.d))
      return m.cookies((1 - p) as Side).some((c) => c.hp.length <= mine) ? 0 : -0.1
    } },
  { id: 'keepTrapPay', deck: '*', why: 'Jeff, 2026-12-19 (replay UVHxduRbC, turns 8 and 10): "you used all your support, you should have saved for a Trap since the opponent can severely punish you; you didn\'t even get any advantage since you didn\'t kill any Cookie." Spending the support a Trap in hand needs, on a move that makes no Cookie faint, is weighed down.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.uid == null) return 0
      const need = trapCost(m, p)
      if (!need) return 0
      const left = m.active(p).length
      if (x.t === 'attack' && x.a != null && x.target != null) {
        const cost = energyOf(m.atkCosts(p, x.uid, x.a)), t = m.find(x.target)
        if (left - cost >= need || !t) return 0
        return m.damage(x.uid, x.a, x.target) >= t.c.hp.length ? 0 : -0.06
      }
      if (x.t === 'item' || x.t === 'stage') return left - energyOf(m.playCosts(p, x.uid)) < need ? -0.03 : 0
      return 0
    } },
  { id: 'redFlipToSupport', deck: '*', why: 'Jeff, 2026-12-19 (replay UVHxduRbC, turn 8): in Red a FLIP card goes to the support area before a Trap ("in red you barely refresh your deck"); the Trap stays in hand.',
    pts: (m, x, p) => {
      if (kind(m) !== 'support' || x.uid == null || m.def(x.uid).color !== 'Red') return 0
      const flipThere = m.req!.opts.some((y) => y.uid != null && m.def(y.uid).type === 'FLIP' && m.def(y.uid).color === 'Red')
      if (!flipThere) return 0
      return m.def(x.uid).type === 'Trap' ? -0.04 : m.def(x.uid).type === 'FLIP' ? 0.02 : 0
    } },
  { id: 'redSupport', deck: '*', why: 'Jeff, 2026-12-31 (replay aQkPeAYWD: the only General Jujube Cookie, then two Traps went to support with Peppercorn Cookie in hand, and Overhydrated Dough Swamp on turn 3): "still the best trap for red". In Red a FLIP card is the support card, and Dough Swamp stays in hand; another card only when it is clearly better.',
    pts: (m, x) => { const off = supportOff(m); return off?.has(m.req!.opts.indexOf(x)) ? -0.04 : 0 } },
  { id: 'cheapKo', deck: '*', why: 'Jeff, 2026-12-31 (replay aQkPeAYWD turn 9: Timekeeper Cookie knocked out Snapdragon Cookie for 3 support, and nothing was left for a Trap): "attacking bloomign would have been better cheaper and stronger while having enough for a trap". The dearer attack on a Cookie that a cheaper one also knocks out, when only the cheaper one leaves support for a Trap.',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'attack' && cheapKo(m, m.req!.opts.indexOf(x)) != null ? -0.12 : 0) },
  { id: 'snapdragonLast', deck: '*', why: 'Jeff, 2026-12-19 (replay UVHxduRbC, turn 8): Snapdragon Cookie (BS3-006) gives my LV.2+ Red Cookies +1 just by being out, so the bigger Cookie attacks first, and Snapdragon\'s own 1 damage attack comes last or not at all. 2026-12-21 (replay ZBkTqjgCr turns 8, 10 and 12): also when the bigger Cookie is still in hand and can come down and attack this turn.',
    pts: (m, x, p) => (kind(m) === 'main' && x.t === 'attack' && no(m, x.uid) === 'BS3-006' && m.req!.opts.some((y) => y.t === 'attack' && y.uid != null && y.uid !== x.uid && (m.def(y.uid).lv ?? 1) >= 2) ? -0.05 : snapWaits(m, x, p) ? -0.05 : 0) },
  // ---- BS13 Cheese ----
  { id: 'cheeseTakeBack', deck: 'BS13 Cheese', why: 'Smoked Cheese / Burnt Cheese: say yes, and take Golden Cheese Cookie back out of the break area (Expert said no in 4 of Jeff\'s 7 games).',
    pts: (m, x) => ((kind(m) === 'optional' && x.t === 'yes' && /Smoked Cheese|Burnt Cheese/.test(nm(m, x.uid))) || (kind(m) === 'take' && x.t === 'pick' && nm(m, x.uid) === 'Golden Cheese Cookie') ? 0.08 : 0) },
  { id: 'cheesePayJunk', deck: 'BS13 Cheese', why: 'Paying Smoked/Burnt Cheese from hand: a junk card when a Golden Cheese Cookie is already in the break area, so the Golden Cheese in hand is kept.',
    pts: (m, x, p) => {
      if (kind(m) !== 'discard' || x.uid == null || !/break area/.test(m.req!.text) || !myTurn(m, p)) return 0
      const there = inBrk(m, p, (u) => m.def(u).name === 'Golden Cheese Cookie')
      return nm(m, x.uid) === 'Golden Cheese Cookie' ? (there ? -0.05 : 0.03) : 0
    } },
  { id: 'cheeseSetUpFirst', deck: 'BS13 Cheese', why: 'Before attacking: City of Eternal Gold on the Golden Cheese just played from the break area, then Awaken it, then attack (Jeff\'s order in every Cheese game).',
    pts: (m, x) => (kind(m) !== 'main' ? 0 : x.t === 'awaken' && /Golden Cheese/.test(nm(m, x.uid)) ? 0.06 : x.t === 'skill' && nm(m, x.uid) === 'City of Eternal Gold' ? 0.04 : x.t === 'brkSwap' && /Golden Cheese/.test(nm(m, x.uid)) ? 0.03 : 0) },
  { id: 'cheeseGodOfRiches', deck: 'BS13 Cheese', why: 'Golden Cheese Cookie BS9: yes to the extra 1 damage (an HP card back to hand), then Golden Shield to heal it back.',
    pts: (m, x) => (no(m, x.uid) === 'BS9-024' && ((kind(m) === 'optional' && x.t === 'yes') || (kind(m) === 'main' && x.t === 'skill')) ? 0.05 : 0) },
  { id: 'cheeseShadowMilkLate', deck: 'BS13 Cheese', why: 'Yellow Shadow Milk Cookie from the Extra Deck when the break area is LV.6 or higher (Jeff), or earlier when it helps close out a game (the opponent\'s break area at LV.6 or higher; Jeff, 2026-12-19).',
    pts: (m, x, p) => (kind(m) === 'main' && x.t === 'extra' && no(m, x.uid) === 'BS9-030' ? (m.breakLv(p) >= 6 ? 0.03 : shadowClose(m, p) ? 0.02 : -0.06) : 0) },
  { id: 'cheeseShadowFirst', deck: 'BS13 Cheese', why: 'Jeff, 2026-12-19 (replay 9tACj6BzB turn 14: 66% against 3%): when Yellow Shadow Milk Cookie is coming out this turn, it comes out before any attack.',
    pts: (m, x, p) => (kind(m) === 'main' && x.t === 'attack' && myTurn(m, p) && m.req!.opts.some((y) => y.t === 'extra' && no(m, y.uid) === 'BS9-030') && (m.breakLv(p) >= 6 || shadowClose(m, p)) ? -0.06 : 0) },
  { id: 'cheeseSmokedFirst', deck: 'BS13 Cheese', why: 'Jeff, 2026-12-19: "smoked cheese attacking and then using the effect to bring back golden cheese from break: should have used the skill first and attacked with Golden Cheese for more damage."',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || !m.req!.opts.some((y) => y.t === 'skill' && nm(m, y.uid) === 'Smoked Cheese Cookie')) return 0
      return x.t === 'attack' ? -0.06 : x.t === 'skill' && nm(m, x.uid) === 'Smoked Cheese Cookie' ? 0.03 : 0
    } },
  { id: 'cheeseNoSmallLeft', deck: 'BS13 Cheese', why: 'Jeff, 2026-12-19: a LV.1 or LV.2 Cookie is never left on the board when my turn ends. Burnt or Smoked Cheese may come down only to use its skill at once (or when the battle area is empty on the other player\'s turn, to tuck it on my turn and bring Golden Cheese back).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      const small = (u: number) => isCookie(m.def(u)) && m.def(u).lv <= 2
      if (x.t === 'end' && m.cookies(p).some((c) => small(c.uid))) return -0.12
      if (x.t === 'play' && x.uid != null && small(x.uid)) {
        const rises = /Burnt Cheese|Smoked Cheese/.test(nm(m, x.uid)) && inBrk(m, p, (u) => isCookie(m.def(u))) && (inBrk(m, p, (u) => m.def(u).name === 'Golden Cheese Cookie') || m.P(p).hand.some((u) => u !== x.uid && m.def(u).name === 'Golden Cheese Cookie'))
        return rises ? 0 : -0.08
      }
      return 0
    } },
  { id: 'cheeseGoldEarly', deck: 'BS13 Cheese', why: 'Jeff, 2026-12-19: Golden Cheese Cookie goes out early (not the 1 HP BS3 one from hand).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'play' && nm(m, x.uid) === 'Golden Cheese Cookie' && no(m, x.uid) !== 'BS3-025' && m.s.turn <= 6 ? 0.04 : 0) },
  // ---- Every Yellow deck ----
  { id: 'sugarLv3Late', deck: '*', why: 'Jeff, 2026-12-19, every Yellow deck: the LV.3 Eternal Sugar Cookie (BS10-049) waits until my break area is LV.5 or higher, where its effect works.',
    pts: (m, x, p) => (no(m, x.uid) === 'BS10-049' && ((kind(m) === 'main' && x.t === 'play') || (kind(m) === 'replace' && x.t === 'pick')) && m.breakLv(p) < 5 ? -0.06 : 0) },
  // ---- BS13 Hound Deck ----
  { id: 'houndBodies', deck: 'BS13 Hound Deck', why: 'The Cookie that comes down is a Cake Hound (its faint effect is the plan), not a second Red Velvet Cookie. With none out Red Velvet Cookie comes down (Jeff\'s yes 2026-12-30, replay jfAjWch7Q: his one Red Velvet Cookie won the game).',
    pts: (m, x, p) => ((kind(m) === 'main' && x.t === 'play') || kind(m) === 'replace' ? (DSW.velvetTurn && !mine(m, p, 'Red Velvet Cookie') && (kind(m) !== 'replace' || !myTurn(m, p)) && (nm(m, x.uid) === 'Red Velvet Cookie' || !myTurn(m, p))
      ? (nm(m, x.uid) === 'Red Velvet Cookie' ? 0.04 : 0)
      : /Cake Hound/.test(nm(m, x.uid)) ? (DSW.houndRefill && kind(m) === 'replace' && !myTurn(m, p) && m.cookies(p).length ? 0 : 0.04) : nm(m, x.uid) === 'Red Velvet Cookie' ? -0.03 : 0) : 0) },
  { id: 'houndNotVelvet', deck: 'BS13 Hound Deck', why: 'My own Cookie made to faint is a Cake Hound, never Red Velvet Cookie (Jeff left the target empty 3 times rather than pick it).',
    pts: (m, x, p) => (kind(m) === 'target' && myTurn(m, p) && x.uid != null && m.find(x.uid)?.p === p && nm(m, x.uid) === 'Red Velvet Cookie' ? -0.05 : 0) },
  { id: 'houndSpiceIdle', deck: 'BS13 Hound Deck', why: 'Burning Spice Cookie\'s "make a Cookie faint" only when a Cake Hound is the one to faint (Expert said yes twice where no was better).',
    pts: (m, x, p) => (kind(m) === 'optional' && x.t === 'yes' && nm(m, x.uid) === 'Burning Spice Cookie' && !m.cookies(p).some((c) => /Cake Hound/.test(nm(m, c.uid))) ? -0.04 : 0) },
  // ---- BS13 Standard Red ----
  { id: 'redStageKept', deck: 'BS13 Standard Red', why: 'Jeff, 2026-12-20 (replay eWLJL4fDF: Plum Blossom Palace went to support on turns 5 and 11 with no Stage out, and the CPU ran out of cards): in Standard Red the Stage matters, so with no Stage out it stays in hand and is placed; it draws a card when it comes down and more after knockouts.',
    pts: (m, x, p) => {
      if (m.P(p).stage || x.uid == null || nm(m, x.uid) !== 'Plum Blossom Palace') return 0
      if (kind(m) === 'support') return -0.05
      if (kind(m) === 'main' && x.t === 'stage') return 0.03
      return 0
    } },
  { id: 'redKeepPressure', deck: 'BS13 Standard Red', why: 'Early pressure (Jeff): the turn does not end while a Cookie or the Blooming Dancheong Extra can still come down (Expert\'s biggest leak with this deck).',
    pts: (m, x, p) => (kind(m) === 'main' && myTurn(m, p) && x.t === 'end' && m.req!.opts.some((y) => (y.t === 'play' || y.t === 'extra') && y.uid != null && isCookie(m.def(y.uid))) ? -0.04 : 0) },
  // ---- BS13 Hollyberry ----
  { id: 'hollyPair', deck: 'BS13 Hollyberry', why: 'Two Hollyberry Cookies together: the one that comes down is a Hollyberry when another is out.',
    pts: (m, x, p) => (kind(m) === 'main' && x.t === 'play' && nm(m, x.uid) === 'Hollyberry Cookie' && mine(m, p, 'Hollyberry Cookie') ? 0.05 : 0) },
  { id: 'hollyJamFirst', deck: 'BS13 Hollyberry', why: 'Soul Jam: Light of Passion before the attacks, not after.',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'item' && nm(m, x.uid) === 'Soul Jam: Light of Passion' && attackLeft(m) ? 0.03 : 0) },
  { id: 'hollyTigerLess', deck: 'BS13 Hollyberry', why: 'Nutmeg Tiger Cookie attacks less: Hollyberry or Fire Spirit usually did more (Expert\'s misplays).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'attack' && nm(m, x.uid) === 'Nutmeg Tiger Cookie' && m.req!.opts.some((y) => y.t === 'attack' && /Hollyberry|Fire Spirit/.test(nm(m, y.uid))) ? -0.02 : 0) },
  // ---- BS13 Red Shadow Milk ----
  { id: 'rsmLv1Bodies', deck: 'BS13 Red Shadow Milk', why: 'Red LV.1 Cookies come down (they feed Red Shadow Milk when they faint on the other player\'s turn), not Timekeeper Cookie.',
    pts: (m, x) => ((kind(m) === 'main' && x.t === 'play') || kind(m) === 'replace' ? (x.uid != null && isCookie(m.def(x.uid)) && m.def(x.uid).color === 'Red' && m.def(x.uid).lv === 1 ? 0.03 : nm(m, x.uid) === 'Timekeeper Cookie' ? -0.02 : 0) : 0) },
  { id: 'rsmShadowMilk', deck: 'BS13 Red Shadow Milk', why: 'Red Shadow Milk Cookie comes out of the Extra Deck as soon as it can (Jeff\'s plan).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'extra' && no(m, x.uid) === 'BS9-010' ? 0.05 : 0) },
  // ---- BS13 Bamboo / Flour / Green Shadow Milk ----
  { id: 'flourSkillFirst', deck: 'BS13 Bamboo', why: 'Mystic Flour Cookie uses its skill before it attacks.',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'skill' && nm(m, x.uid) === 'Mystic Flour Cookie' && m.req!.opts.some((y) => y.t === 'attack' && y.uid === x.uid) ? 0.05 : 0) },
  { id: 'bambooOneFlour', deck: 'BS13 Bamboo', why: 'Elder Faerie, Gim or Herb Cookie before a second Mystic Flour Cookie.',
    pts: (m, x, p) => (kind(m) !== 'main' || x.t !== 'play' ? 0 : nm(m, x.uid) === 'Mystic Flour Cookie' && mine(m, p, 'Mystic Flour Cookie') ? -0.03 : /Elder Faerie|Gim Cookie|Herb Cookie/.test(nm(m, x.uid)) ? 0.02 : 0) },
  { id: 'bambooHoldBlade', deck: 'BS13 Bamboo', why: 'Bamboo Blade is kept for a turn where it matters (Jeff ended turns holding it).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'item' && nm(m, x.uid) === 'Bamboo Blade' ? -0.02 : 0) },
  { id: 'bambooSwapUse', deck: 'BS13 Bamboo', why: 'Jeff, 2026-12-21 (replay r2ucqWhWJ: turn 11 the CPU paid for Mystical Bamboo Forest and placed nothing; turn 17 Leek Cookie and the Stage only traded a FLIP card for another FLIP card): "you missed played the stage effect." A swap is used when it does something: the opponent\'s FLIP count goes up, or my Bamboo Blade Cookie attacks after it this turn (its +1 to every Cookie). Otherwise it is weighed down, more when it costs support.',
    pts: (m, x, p) => {
      if (!DSW.bambooSwapUse || kind(m) !== 'main' || !myTurn(m, p) || !isSwap(m, x)) return 0
      const cost = energyOf(m.rl(x.uid!).skills[x.a!].costs ?? [])
      if (swapGain(m, p) > 0) return 0.03
      if (sweepSoon(m, p, cost)) return 0.05
      return cost ? -0.05 : -0.01
    } },
  { id: 'bambooSwapFirst', deck: 'BS13 Bamboo', why: 'Jeff, 2026-12-21 (replay r2ucqWhWJ turn 19: Bamboo Blade Cookie attacked with the Stage unused, so its "all of your opponent\'s Cookies receive 1 damage" never happened): a swap goes before Bamboo Blade Cookie\'s attack, and the swap places a card even when it trades a FLIP card for a FLIP card.',
    pts: (m, x, p) => {
      if (!DSW.bambooSwapFirst || !myTurn(m, p)) return 0
      if (kind(m) === 'main' && x.t === 'attack' && nm(m, x.uid) === 'Bamboo Blade Cookie' && sweepSoon(m, p)) {
        const swap = m.req!.opts.some((y) => isSwap(m, y) && energyOf(m.rl(y.uid!).skills[y.a!].costs ?? []) + energyOf(m.atkCosts(p, x.uid!, x.a!)) <= m.active(p).length)
        return swap ? -0.05 : 0
      }
      if (kind(m) === 'take' && /FLIP in your opponent's trash to place in their support area/.test(m.req!.text) && sweepSoon(m, p)) return x.uid != null ? 0.04 : 0
      return 0
    } },
  { id: 'flourEarly', deck: 'BS13 Flour', why: 'Peach Blossom and Oyster Cookie early; Awakening Ancient Forest goes in the support area; the skills are used before the turn ends.',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'play' && /Peach Blossom|Oyster Cookie/.test(nm(m, x.uid)) ? 0.04
      : kind(m) === 'support' && nm(m, x.uid) === 'Awakening Ancient Forest' ? 0.03
      : kind(m) === 'main' && x.t === 'skill' && /Mystic Flour|Peach Blossom/.test(nm(m, x.uid)) ? 0.03 : 0) },
  { id: 'gsmWindArcher', deck: 'BS13 Green Shadow Milk', why: 'Yes to Wind Archer Cookie\'s effect, every time; Roguefort Cookie comes down and uses its skill.',
    pts: (m, x) => (kind(m) === 'optional' && x.t === 'yes' && nm(m, x.uid) === 'Wind Archer Cookie' ? 0.06
      : kind(m) === 'optional' && x.t === 'yes' && nm(m, x.uid) === 'Roguefort Cookie' ? 0.03
      : kind(m) === 'main' && x.t === 'play' && nm(m, x.uid) === 'Roguefort Cookie' ? 0.02 : 0) },
  // ---- Arena Yellow ----
  { id: 'ayEarlyBodies', deck: 'Arena Yellow', why: 'Madeleine and Sour Belt Cookie early, the Clotted Cream Extra when it can come out, Sugarfly Cookie around break LV.5 (Jeff).',
    pts: (m, x, p) => (kind(m) !== 'main' ? 0 : x.t === 'play' && /Madeleine|Sour Belt/.test(nm(m, x.uid)) && m.s.turn <= 6 ? 0.03
      : x.t === 'extra' && nm(m, x.uid) === 'Clotted Cream Cookie' ? 0.04
      : x.t === 'play' && nm(m, x.uid) === 'Sugarfly Cookie' ? (m.breakLv(p) >= 4 && m.breakLv(p) <= 6 ? 0.04 : -0.02) : 0) },
  { id: 'ayMadeleineLate', deck: 'Arena Yellow', why: 'Late in the game (break LV.6+) Madeleine Cookie\'s cost of a Cookie into the break area is skipped (Jeff, twice).',
    pts: (m, x, p) => (kind(m) === 'optional' && x.t === 'yes' && nm(m, x.uid) === 'Madeleine Cookie' && m.breakLv(p) >= 6 ? -0.05 : 0) },
  // ---- BS13 Yam Time ----
  { id: 'yamCandied', deck: 'BS13 Yam Time', why: 'Candied Yam Cookie out early with the Halite Monastery; Halite Gauntlet is kept for when it matters.',
    pts: (m, x) => (kind(m) !== 'main' ? 0 : x.t === 'play' && nm(m, x.uid) === 'Candied Yam Cookie' ? 0.04 : x.t === 'stage' && nm(m, x.uid) === 'The Halite Monastery' ? 0.02 : x.t === 'item' && nm(m, x.uid) === 'Halite Gauntlet' ? -0.02 : 0) },
  { id: 'yamStageKept', deck: 'BS13 Yam Time', why: 'Jeff, 2026-12-19 (replay kEBoqHauf turn 3, 68% against 52%): with no Stage out yet, The Halite Monastery is kept in hand and Broken Signpost goes to the support area instead.',
    pts: (m, x, p) => (kind(m) === 'support' && x.uid != null && nm(m, x.uid) === 'The Halite Monastery' && !m.P(p).stage ? -0.03 : 0) },
  { id: 'yamManggaeLate', deck: 'BS13 Yam Time', why: 'Jeff, 2026-12-19 ("questionable depending on the situation"): Manggae Rice Cake Cookie\'s +1 HP FLIP costs a card, so it is weighed down a little when cards are short (deck empty or two cards or fewer in hand).',
    pts: (m, x, p) => (kind(m) === 'flip' && x.t === 'yes' && no(m, x.uid) === 'BS13-023' && (m.P(p).deck.length === 0 || m.P(p).hand.length <= 2) ? -0.02 : 0) },
  { id: 'yamStageUse', deck: 'BS13 Yam Time', why: 'Jeff, 2026-12-20 (replay MXwpp8rMt turn 4: the CPU placed The Halite Monastery and ended the turn without using it): the Stage is free, so it is used every turn while an HP card can still turn face-up.',
    pts: (m, x, p) => {
      if (kind(m) === 'main' && myTurn(m, p) && monasteryUse(m, x, p)) return 0.06
      // Once used, it turns a card on one of my Cookies, never on none (the sample games sometimes chose none for the last face-down card).
      if (kind(m) === 'target' && /^The Halite Monastery:/.test(m.req!.text) && m.cookies(p).some((c) => c.hp.some((h) => !h.up))) return x.t === 'none' ? -0.06 : 0
      return 0
    } },
  { id: 'yamStageBeforeKaymak', deck: 'BS13 Yam Time', why: 'Jeff, 2026-12-20 (replay MXwpp8rMt turn 6: Kaymak Cookie\'s skill went before the Stage, so it saw only 2 face-up HP cards and missed its +1 HP): The Halite Monastery goes first, then Kaymak Cookie\'s skill, so the skill reaches 3 face-up cards. Kaymak\'s discard for +1 HP is almost always paid.',
    pts: (m, x, p) => {
      if (kind(m) === 'main' && myTurn(m, p) && x.t === 'skill' && nm(m, x.uid) === 'Kaymak Cookie' && kaymakShort(m, x.uid!, p) && m.req!.opts.some((y) => upSource(m, y, p))) return -0.05
      if (kind(m) === 'optional' && myTurn(m, p) && x.t === 'yes' && nm(m, x.uid) === 'Kaymak Cookie') return 0.08
      return 0
    } },
  // ---- BS13 Millennial Tree / ESC ----
  { id: 'taxSurvivor', deck: '*', why: 'Jeff, 2026-12-20 (replay isCrP3buz turn 4: Eternal Sugar Cookie raised the attack cost of his Cream Ferret Cookie, then the CPU knocked out that same Cookie): "why would you target something that you will kill with the skill?" A raised attack cost goes on a Cookie that will still be there on the opponent\'s turn; if every one of them is about to be knocked out, attack first. Case by case: "use free skills before attacking" does not apply here. 2026-12-21 (replay eujHiDfN4 turn 6): never used and then aimed at nobody while a Cookie of theirs will still be standing.',
    pts: (m, x, p) => {
      if (!myTurn(m, p)) return 0
      if (kind(m) === 'target' && taxStep(m.after) && x.uid != null && m.find(x.uid)?.p !== p) return killableNow(m, p, x.uid) ? -0.08 : 0.06
      // Jeff, 2026-12-21 (replay eujHiDfN4 turn 6: the skill was used, then "None" was picked; the turn plan saw no worth in the raised cost): never use it on nobody.
      if (kind(m) === 'target' && taxStep(m.after) && x.t === 'none') return m.cookies((1 - p) as Side).some((c) => !killableNow(m, p, c.uid)) ? -0.12 : 0
      if (kind(m) === 'main' && x.t === 'skill' && x.uid != null && x.a != null && (m.rl(x.uid).skills[x.a]?.steps ?? []).some(taxStep)) {
        const opp = m.cookies((1 - p) as Side)
        return opp.length && opp.every((c) => killableNow(m, p, c.uid)) ? -0.05 : 0
      }
      return 0
    } },
  { id: 'mtRefill', deck: '*', why: 'Jeff, 2026-12-20 (replay isCrP3buz turns 5 and 15): Millennial Tree Cookie (BS4-038) is usually played on the opponent\'s turn, when my battle area is empty and a Cookie must come down: pay its 1 and bring a LV.2 back from the break area (Elder Faerie Cookie most of all). That heals the break area and fills two spots.',
    pts: (m, x, p) => (kind(m) === 'replace' && !myTurn(m, p) && m.cookies(p).length === 0 && x.t === 'pick' && no(m, x.uid) === 'BS4-038' && m.active(p).length >= 1 && mtBack(m, p) ? 0.06 : 0) },
  { id: 'mtSugarFirst', deck: 'BS13 Millennial Tree', why: 'Jeff, 2026-12-30 (replay hZF4kACZt turn 9: with the battle area empty after a faint, the CPU brought out Mozzarella Cookie BS3-028): "Eternal Sugar would be better." Eternal Sugar Cookie LV.2 (BS11-036) comes down before Mozzarella Cookie, unless Millennial Tree Cookie BS4-038 can come down and pay its On Play.',
    pts: (m, x, p) => {
      if (!DSW.mtSugarFirst || kind(m) !== 'replace' || myTurn(m, p) || m.cookies(p).length || x.t !== 'pick') return 0
      const has = (n: string) => m.req!.opts.some((y) => y.t === 'pick' && no(m, y.uid) === n)
      if (!has('BS11-036') || !has('BS3-028') || (has('BS4-038') && m.active(p).length >= 1 && mtBack(m, p))) return 0
      return no(m, x.uid) === 'BS11-036' ? 0.1 : no(m, x.uid) === 'BS3-028' ? -0.1 : 0
    } },
  { id: 'mtOnPlayYes', deck: '*', why: 'Jeff, 2026-12-20 (replay isCrP3buz turn 6: the CPU skipped the On Play to attack): Millennial Tree Cookie (BS4-038) heals the break area, so its On Play is used when a Cookie can come back, unless that 1 support is the one a knockout this turn needs.',
    pts: (m, x, p) => {
      if (kind(m) !== 'optional' || x.t !== 'yes' || no(m, x.uid) !== 'BS4-038' || !mtBack(m, p)) return 0
      if (!myTurn(m, p)) return 0.05
      const left = m.active(p).length
      const needAll = m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((_, a) => energyOf(m.atkCosts(p, c.uid, a)) === left && m.cookies((1 - p) as Side).some((t) => m.damage(c.uid, a, t.uid) >= t.hp.length)))
      return needAll ? 0 : 0.1
    } },
  { id: 'mtFaerieBack', deck: '*', why: 'Jeff, 2026-12-20: the Cookie Millennial Tree brings back from the break area is Elder Faerie Cookie most of all (its On Play then trashes a LV.1 from the break area), then Eternal Sugar Cookie.',
    pts: (m, x, p) => {
      if (x.uid == null || m.find(x.uid) || !m.P(p).brk.includes(x.uid) || !/Millennial Tree/.test(m.req!.text)) return 0
      const n = nm(m, x.uid)
      return n === 'Elder Faerie Cookie' ? (inBrk(m, p, (u) => isCookie(m.def(u)) && m.def(u).lv === 1) ? 0.05 : 0.03) : n === 'Eternal Sugar Cookie' ? 0.02 : 0
    } },
  { id: 'mtKeepOne', deck: '*', why: 'Jeff, 2026-12-20: holding Millennial Tree Cookie (BS4-038) with a LV.2 to bring back, 1 support is kept unused on my turn when one of my Cookies could be knocked out next turn, so it can come down and pay on the opponent\'s turn. Not for a move that knocks a Cookie out. (2026-12-21, replay eujHiDfN4: was only when every Cookie of mine was at 3 HP or less.)',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.uid == null || !m.P(p).hand.some((u) => no(m, u) === 'BS4-038') || !mtBack(m, p)) return 0
      // Jeff, 2026-12-21 (replay eujHiDfN4 turns 8-9): the refill chance comes when ANY of my Cookies faints, so 1 support is kept when any of them could be knocked out
      // by the opponent's best attack next turn (was: only when every one of them was at 3 HP or less).
      const oppBest = Math.max(0, ...m.cookies((1 - p) as Side).flatMap((oc) => m.cookies(p).flatMap((mc) => m.rl(oc.uid).attacks.map((_, a) => m.damage(oc.uid, a, mc.uid)))))
      if (!m.cookies(p).some((c) => c.hp.length <= oppBest + 1)) return 0
      const left = m.active(p).length
      if (x.t === 'attack' && x.a != null && x.target != null) {
        const t = m.find(x.target)
        if (!t || m.damage(x.uid, x.a, x.target) >= t.c.hp.length) return 0
        return left - energyOf(m.atkCosts(p, x.uid, x.a)) < 1 ? -0.04 : 0
      }
      if (x.t === 'item' || x.t === 'stage') return left - energyOf(m.playCosts(p, x.uid)) < 1 ? -0.03 : 0
      if (x.t === 'skill' && x.a != null) { const ab = m.rl(x.uid).skills[x.a]; return ab && left - energyOf(ab.costs ?? []) < 1 ? -0.03 : 0 }
      return 0
    } },
  { id: 'mtCombo', deck: 'BS13 Millennial Tree', why: 'Millennial Tree Cookie brings a Cookie back out of the break area; Elder Faerie Cookie then trashes a LV.1 there (Jeff\'s combo).',
    pts: (m, x, p) => (kind(m) !== 'main' || x.t !== 'play' ? 0 : nm(m, x.uid) === 'Millennial Tree Cookie' && inBrk(m, p, (u) => isCookie(m.def(u)) && m.def(u).lv <= 2) && m.P(p).battle.filter((k) => !k).length >= 2 ? 0.04
      : nm(m, x.uid) === 'Elder Faerie Cookie' && inBrk(m, p, (u) => isCookie(m.def(u)) && m.def(u).lv === 1) && (mine(m, p, 'Millennial Tree Cookie') || inBrk(m, p, (u) => m.def(u).name === 'Millennial Tree Cookie')) ? 0.04 : 0) },
  { id: 'mtOneOut', deck: 'BS13 Millennial Tree', why: 'Jeff, 2026-12-21 (replay eujHiDfN4: "you keep forcing to have 2 cookies at all times, that\'s why Millennial Tree can\'t come down with its On Play"; "for Millennial Tree decks it\'s best to do the Millennial - Elder gameplan really"): one Cookie stays out, so when it faints Millennial Tree comes down, pays 1 and plays Elder Faerie back from the break area. A second Cookie comes down only to knock one out that turn, or for an On Play that does something right away. Tested (114 games each): the refill part helped (60 wins against live 57); also holding back a second Cookie on my own turn lost (50 against 56), so that part is off (MT1.main 0) until Jeff decides.',
    pts: (m, x, p) => {
      if ((x.t !== 'pick' && x.t !== 'play') || ecoDeck(m, p) !== 'BS13 Millennial Tree') return 0
      if (x.uid == null || !isCookie(m.def(x.uid)) || m.cookies(p).length !== 1 || no(m, x.uid) === 'BS4-038' || m.breakLv(p) >= 8) return 0
      const k = kind(m), mine2 = myTurn(m, p)
      if (!((MT1.main && k === 'main' && mine2 && x.t === 'play') || (k === 'replace' && !mine2))) return 0
      const hold = m.P(p).hand.some((u) => no(m, u) === 'BS4-038') ? 1 : MT1.noHold
      const faerieIdle = no(m, x.uid) === 'ST7-008' && !inBrk(m, p, (u) => isCookie(m.def(u)) && m.def(u).lv === 1)
      if (usefulOnPlay(m, x.uid, p) && !faerieIdle && !m.rl(x.uid).onPlay.every((ab) => idleSteps(m, x.uid!, ab.steps))) return -0.02 * hold
      if (mine2) {
        const left = m.active(p).length
        const kills = m.rl(x.uid).attacks.some((_, a) => energyOf(m.atkCosts(p, x.uid!, a)) <= left && m.cookies((1 - p) as Side).some((t) => m.damage(x.uid!, a, t.uid) >= t.hp.length))
        if (kills) return 0
      }
      return -MT1.w * hold
    } },
  { id: 'flipFinish', deck: '*', why: 'Jeff, 2026-12-30 (replay XfKChiRso turn 15, asked if Shadow Milk Cookie should throw Pistachio Cookie away to finish a 1 HP Cookie): "yes i would". Paying it when the FLIP\'s damage knocks one out gets a plus.',
    pts: (m, x, p) => (kind(m) === 'optional' && x.t === 'yes' && finishFlips(m, p).length ? 0.1 : 0) },
  { id: 'malaBack', deck: '*', why: 'Jeff\'s yes, 2026-12-30 (replay qg7iUQg3Y turn 8): Mala Longxia Cookie returns to hand after its knockout when that makes room for an Extra Deck Cookie that draws. The spot is then kept for that Extra Deck Cookie.',
    pts: (m, x, p) => (malaBack(m, x) ? 0.08 : DSW.malaBack && kind(m) === 'replace' && x.t === 'none' && m.cookies(p).length > 0 && readyDraw(m, p) ? 0.04 : 0) },
  { id: 'trapTwo', deck: '*', why: 'Jeff, 2026-12-30 (replay XfKChiRso turn 16: two attacks for 3 knocked out Shadow Milk Cookie, 6 HP, and no Trap was used): "case to case basis sometimes i trap on the 2nd attack for them to waste their support". A Trap that keeps a LV.3 Cookie from fainting to the attacks of this turn gets a small plus on either attack.',
    pts: (m, x, p) => (trapTwo(m, x, p) ? 0.05 : 0) },
  // tkCase (Jeff, 2026-12-30, replay XfKChiRso turn 11, where it came down on its own turn for 5 of 6 support and fainted on turn 14): "case to case for time keeper
  // during your turn or opp turn". Neither moment gets a plus any more; the sample games weigh it against the other Cookies.
  { id: 'escTimekeeper', deck: 'BS13 ESC', why: 'Timekeeper Cookie on my turn or as the refill on theirs is case by case (Jeff, 2026-12-30), so it gets no plus; Eternal Sugar\'s skill is used; yes to Wedding Cake Cookie\'s heal.',
    pts: (m, x, p) => (kind(m) === 'main' && x.t === 'play' && no(m, x.uid) === 'BS1-037' && inBrk(m, p, (u) => isCookie(m.def(u)) && m.def(u).lv === 2) ? (DSW.tkCase ? 0 : 0.04)
      : kind(m) === 'replace' && no(m, x.uid) === 'BS1-037' ? (DSW.tkCase ? 0 : 0.03)
      : kind(m) === 'main' && x.t === 'skill' && nm(m, x.uid) === 'Eternal Sugar Cookie' ? 0.02
      : kind(m) === 'optional' && x.t === 'yes' && nm(m, x.uid) === 'Wedding Cake Cookie' ? 0.03 : 0) },
  // ---- Red Arena / Arena Blue / Purple / Black Arena / Arena Green ----
  { id: 'raActiveAgain', deck: 'Red Arena', why: 'Red Arena synergy: Strawberry Mochi, Bacon Roll and Limited Edition Record set an Arena Cookie active again for another attack.',
    pts: (m, x) => (kind(m) === 'main' && ((x.t === 'skill' && /Strawberry Mochi|Bacon Roll/.test(nm(m, x.uid))) || (x.t === 'item' && nm(m, x.uid) === 'Limited Edition Record')) ? 0.03 : 0) },
  { id: 'raSecondOut', deck: 'Red Arena', why: 'Jeff\'s yes 2026-12-26 (replay fTctohtVs turns 3 and 7: it passed with one Cookie out and Arena Cookies in hand, and lost): Red Arena works in pairs, so early, with one Cookie out on my turn, a second one from hand comes down instead of passing. Weighed, not a rule: once either break area is LV.5+ it no longer counts (replay bqcmXXVCA turn 13, where passing was right).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || m.cookies(p).length !== 1 || m.s.turn < 3 || Math.max(m.breakLv(p), m.breakLv((1 - p) as Side)) >= 5) return 0
      if (!m.req!.opts.some((y) => y.t === 'play' && isArena(m, y.uid))) return 0
      return x.t === 'play' && isArena(m, x.uid) ? 0.15 : x.t === 'end' ? -0.15 : 0
    } },
  { id: 'abPeppermint', deck: 'Arena Blue', why: 'Yes to Peppermint Cookie\'s FLIP (Jeff, 3 times; Expert skipped it).',
    pts: (m, x) => (kind(m) === 'flip' && x.t === 'yes' && nm(m, x.uid) === 'Peppermint Cookie' ? 0.05 : 0) },
  { id: 'purpleSilentSalt', deck: 'Purple', why: 'Silent Salt Cookie is the big play when it can come down.',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'play' && nm(m, x.uid) === 'Silent Salt Cookie' ? 0.04 : 0) },
  { id: 'baSupport', deck: 'Black Arena', why: 'Blueberry Cake Hound and Licorice Cookie go in the support area; the Poison Mushroom Extra comes out.',
    pts: (m, x) => (kind(m) === 'support' && /Blueberry Cake Hound|Licorice Cookie/.test(nm(m, x.uid)) ? 0.03 : kind(m) === 'main' && x.t === 'extra' && nm(m, x.uid) === 'Poison Mushroom Cookie' ? 0.03 : 0) },
  { id: 'agGreenTea', deck: 'Arena Green', why: 'Green Tea Mousse Cookie comes down (Expert passed on it where it was best).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'play' && nm(m, x.uid) === 'Green Tea Mousse Cookie' ? 0.02 : 0) },
  // ---- Deck by deck study (2026-12-22): Hound Deck, Cheese, Purple, Bamboo, Yam Time ----
  { id: 'houndBack', deck: 'BS13 Hound Deck', why: 'Jeff 2026-12-31 (replay c3cpijfkF turn 11): a Cake Hound is still the better Cookie to bring back in this deck; another one, even for a knockout this turn, scores lower ("score it lower"), weighed and not banned.',
    pts: (m, x, p) => {
      const hound = (u?: number) => u != null && isCookie(m.def(u)) && m.rl(u).onFaint.some((q) => q.yourTurn)
      return kind(m) === 'take' && myTurn(m, p) && /play up to 1 Cookie/.test(m.req!.text) && x.uid != null && !hound(x.uid) && m.req!.opts.some((y) => hound(y.uid)) ? -DSW.houndBack : 0
    } },
  { id: 'houndMilkOut', deck: 'BS13 Hound Deck', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Red Shadow Milk Cookie comes out of the Extra Deck when it can (missed in replays jPG2E4ZhB turn 11 and nXAxvXgF7 turn 13, the clearest misses of this deck).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'extra' && no(m, x.uid) === 'BS9-010' ? 0.12 : 0) },
  { id: 'houndCycle', deck: 'BS13 Hound Deck', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): people play about 4 Cake Hounds and Shamans a game, Expert fewer than 1. The free spot goes to one of them on my own turn, most of all when something out or in hand can make it faint this turn, so its effect works; Pomegranate Cake Shaman counts too.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'play' || x.uid == null || !m.rl(x.uid).onFaint.some((q) => q.yourTurn)) return 0
      const sac = (u: number) => /"to":"faint"/.test(JSON.stringify([m.rl(u).skills, m.rl(u).attacks, m.rl(u).play?.costs ?? []])) || /make up to 1 of your Cookies faint/i.test(m.def(u).text ?? '')
      return m.cookies(p).some((c) => !c.rested && sac(c.uid)) || m.P(p).hand.some((u) => m.def(u).type === 'Item' && sac(u) && playE(m, p, u) <= m.active(p).length) ? 0.05 : 0.02
    } },
  { id: 'cheeseAwakenFirst', deck: 'BS13 Cheese', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Golden Cheese Cookie is Awakened before any attack (replay 6dErmBRqo turn 8).',
    pts: (m, x, p) => (kind(m) === 'main' && myTurn(m, p) && x.t === 'attack' && m.req!.opts.some((y) => y.t === 'awaken' && /Golden Cheese/.test(nm(m, y.uid))) ? -0.15 : 0) },
  { id: 'cheeseGoldAttacks', deck: 'BS13 Cheese', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Golden Cheese Cookie attacks 4.4 times a game for Expert and 6.6 for people. The turn does not end with that attack open, and a Golden Cheese that can be played from hand comes before Burnt Cheese Cookie\'s skill (replay C5fcbmiba turn 10).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      const gold = (y: Opt) => nm(m, y.uid) === 'Golden Cheese Cookie'
      if (x.t === 'end') return m.req!.opts.some((y) => y.t === 'attack' && gold(y)) ? -0.05 : 0
      const play = (y: Opt) => y.t === 'play' && gold(y) && no(m, y.uid) !== 'BS3-025'
      if (mine(m, p, 'Golden Cheese Cookie')) return 0
      return play(x) ? 0.03 : x.t === 'skill' && nm(m, x.uid) === 'Burnt Cheese Cookie' && m.req!.opts.some(play) ? -0.03 : 0
    } },
  { id: 'purpleSaltBack', deck: 'Purple', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): early on, Salt Cellar Cookie is the one taken back or brought down, not Silent Salt Cookie (replay h62vgzH5T turn 9), and Starfruit Cookie before Stardust Cookie (replay aFxwHvZtp turn 2).',
    pts: (m, x, p) => {
      if (m.breakLv(p) >= 6 || x.uid == null) return 0
      if (kind(m) === 'take') return nm(m, x.uid) === 'Salt Cellar Cookie' ? 0.04 : 0
      if (kind(m) === 'replace') return /Salt Cellar|Starfruit/.test(nm(m, x.uid)) ? 0.02 : nm(m, x.uid) === 'Stardust Cookie' ? -0.03 : 0
      return 0
    } },
  { id: 'bambooBladeOut', deck: 'BS13 Bamboo', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Bamboo Blade Cookie needs 8 FLIP cards in both support areas and no LV.3 Cookie of mine out. Expert got it out in 2 games of 6, people in 5 of 9. My FLIP cards go to support until then, no LV.3 blocks it when it is close, and it comes out and attacks when it can.',
    pts: (m, x, p) => {
      const blade = (u: number | undefined) => nm(m, u) === 'Bamboo Blade Cookie'
      if (kind(m) === 'main' && myTurn(m, p)) {
        if (x.t === 'extra' && blade(x.uid)) return 0.08
        if (x.t === 'attack' && blade(x.uid)) return 0.02
        if (x.t === 'end' && m.req!.opts.some((y) => (y.t === 'attack' || y.t === 'extra') && blade(y.uid))) return -0.05
      }
      if (x.uid == null || !m.P(p).extra.some((u) => blade(u)) || mine(m, p, 'Bamboo Blade Cookie')) return 0
      const flips = ([0, 1] as Side[]).reduce((n: number, q) => n + m.P(q).support.filter((v) => m.def(v.uid).type === 'FLIP').length, 0)
      if (kind(m) === 'support' && flips < 8) return m.def(x.uid).type === 'FLIP' ? 0.04 : 0
      if (((kind(m) === 'main' && x.t === 'play') || (kind(m) === 'replace' && x.t === 'pick')) && m.def(x.uid).lv === 3 && flips >= 6) return -0.05
      return 0
    } },
  { id: 'bambooScallionFirst', deck: 'BS13 Bamboo', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Scallion Kimchi Cookie comes down before Elder Faerie Cookie\'s skill is used (replay i2wDjhCRE turn 8).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'play' && nm(m, x.uid) === 'Scallion Kimchi Cookie' && m.req!.opts.some((y) => y.t === 'skill' && nm(m, y.uid) === 'Elder Faerie Cookie') ? 0.06 : 0) },
  { id: 'yamRoles', deck: 'BS13 Yam Time', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Sikhye Cookie is support, not a body: Expert filled the empty spot 22 of 41 times, often with it. Candied Yam and Kaymak Cookie come down and attack (replays vJoFwCmcC turn 6, boQJsDtJa turn 4).',
    pts: (m, x, p) => {
      const n = nm(m, x.uid)
      if (kind(m) === 'support') return n === 'Sikhye Cookie' ? 0.03 : no(m, x.uid) === 'BS11-036' ? -0.03 : 0
      if (kind(m) === 'replace') return n === 'Candied Yam Cookie' ? 0.05 : n === 'Sikhye Cookie' ? -0.04 : 0
      if (kind(m) === 'main' && myTurn(m, p) && x.t === 'attack' && /Candied Yam|Kaymak/.test(n)) return 0.02
      return 0
    } },
  { id: 'yamKaymakEarly', deck: 'BS13 Yam Time', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): with room for it, Kaymak Cookie comes down before The Halite Monastery is placed (replay 4VgWcBGvc turn 3; missed 10 times).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || m.s.turn > 6) return 0
      const kay = (y: Opt) => y.t === 'play' && nm(m, y.uid) === 'Kaymak Cookie'
      return kay(x) && m.cookies(p).length < 2 && !mine(m, p, 'Kaymak Cookie') ? 0.04 : x.t === 'stage' && m.req!.opts.some(kay) ? -0.03 : 0
    } },
  // ---- Deck by deck study (2026-12-22), the other decks ----
  { id: 'redFireSpiritLeads', deck: 'BS13 Standard Red', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Fire Spirit Cookie is the main attacker: people attack with it 2.7 times a game, Expert 1.3. The turn does not end with that attack open, and with an empty board late in the game Fire Spirit is the last stand, not Mala Longxia Cookie (replay fmKjeZAAo turn 16).',
    pts: (m, x, p) => {
      const fire = (y: Opt) => nm(m, y.uid) === 'Fire Spirit Cookie'
      if (kind(m) === 'main' && myTurn(m, p)) return x.t === 'attack' && fire(x) ? 0.02 : x.t === 'end' && m.req!.opts.some((y) => y.t === 'attack' && fire(y)) ? -0.04 : 0
      if (kind(m) === 'replace' && m.cookies(p).length === 0 && m.breakLv(p) >= 6 && x.uid != null && m.req!.opts.some(fire)) return fire(x) && m.breakLv(p) + 3 >= 10 ? 0.12 : 0
      return 0
    } },
  { id: 'hollyFirst', deck: 'BS13 Hollyberry', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Hollyberry Cookie comes down before Nutmeg Tiger Cookie (replay rABspYLsC turn 3).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || x.t !== 'play') return 0
      const holly = (y: Opt) => y.t === 'play' && nm(m, y.uid) === 'Hollyberry Cookie'
      return holly(x) ? 0.04 : nm(m, x.uid) === 'Nutmeg Tiger Cookie' && m.req!.opts.some(holly) ? -0.05 : 0
    } },
  { id: 'lastLifeHp', deck: '*', why: 'Jeff\'s yes 2026-12-30 (replay NfvBkoR55 turn 15): when losing the attacking Cookie would lose the game, paying its HP for damage that cannot become a knockout this turn is weighed down (Fire Spirit Cookie). Weighed, not a rule: with a knockout in reach nothing changes (replays BHKwrK8hF turn 15 and p9gGoBt3n turn 13, where paying was right).',
    pts: (m, x, p) => (kind(m) === 'optional' && x.t === 'yes' && lastLifePay(m, p) ? -DSW.lastLifeHp * 0.2 : 0) },
  { id: 'awakenTimekeeper', deck: 'BS13 Hollyberry', why: 'Jeff, 2026-12-30 (replay NfvBkoR55 turn 13, asked if Timekeeper Cookie goes before a LV.3 Hollyberry Cookie as the discard to Awaken): "case by case". A light lean only, and none against a deck that moves Cookies.',
    pts: (m, x, p) => (kind(m) === 'discard' && m.byRule && myTurn(m, p) && no(m, x.uid) === 'BS6-010' && !movesCookies(m, (1 - p) as Side) && m.req!.opts.some((y) => no(m, y.uid) === 'BS3-017') ? 0.03 : 0) },
  { id: 'hollyPalaceFirst', deck: 'BS13 Hollyberry', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): a knockout already made this turn means Plum Blossom Palace draws a card, so it is used before the next attack (replay 3in2Qr3L4 turn 5).',
    pts: (m, x, p) => (kind(m) === 'main' && myTurn(m, p) && x.t === 'skill' && nm(m, x.uid) === 'Plum Blossom Palace' && m.s.faintLog.some((f) => f.p !== p && f.turn === m.s.turn) ? 0.06 : 0) },
  { id: 'rsmJewelLater', deck: 'BS13 Red Shadow Milk', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): an attack that is open goes before Blooming Dancheong Jewel is spent (replay xvW99XqCH turn 6), and Shadow Milk Cookie comes out as soon as it can: people 2 times a game, Expert once in 2 games.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      if (x.t === 'extra' && no(m, x.uid) === 'BS9-010') return 0.05
      return !DSW.jewelFirst && x.t === 'item' && nm(m, x.uid) === JEWEL_CARD && attackLeft(m) ? -0.05 : 0
    } },
  { id: 'jewelFirst', deck: '*', why: 'Jeff, 2026-12-30: "usually jewel is better before attacking anyway, case to case basis still". Blooming Dancheong Jewel needs a Cookie with 3 HP or more, so an attack that does not knock out by itself is weighed down a little while the Jewel could go first. Replaces the Jewel half of rsmJewelLater (2026-12-22).',
    pts: (m, x) => (x.t === 'attack' && kind(m) === 'main' && jewelStep(m) != null && !attackKills(m, x) ? -0.03 : 0) },
  { id: 'parfaitCombo', deck: 'BS13 Red Shadow Milk', why: 'Jeff\'s yes 2026-12-30 (his replay M2iAC7Sdp turn 6; the bot missed it on turn 11, 138 of 700 practice finishes against 75): when Parfait Cookie faints on the other player\'s turn, the LV.1 it brings in faints too (a 1 HP Cookie, or Basil Pesto or Mala Sauce Cookie with its On Play), so Shadow Milk Cookie comes out next turn. Weighed only with no Shadow Milk Cookie out: with one out it did worse (turn 12, 185 against 237 of 300).',
    pts: (m, x, p) => {
      if (!DSW.parfaitCombo || x.uid == null || !milkWaits(m, p)) return 0
      const d = m.def(x.uid)
      if (kind(m) === 'take') return /^Parfait Cookie: play up to 1/.test(m.req!.text) && isCookie(d) && d.lv === 1 && d.color === 'Red' && (d.hp === 1 || (d.hp === 2 && paysOwnHp(m, x.uid))) ? 0.12 : 0
      return kind(m) === 'optional' && x.t === 'yes' && d.lv === 1 && d.hp === 2 && paysOwnHp(m, x.uid) && m.s.faintLog.some((f) => f.p === p && f.turn === m.s.turn) ? 0.12 : 0
    } },
  { id: 'mtTwoLate', deck: 'BS13 Millennial Tree', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): one Cookie out early, but with both break areas at LV.6 or more the empty spot is filled (replays JWBCZtNoc turn 19 and Dk88LqxS3 turn 20).',
    pts: (m, x, p) => (kind(m) === 'replace' && !myTurn(m, p) && m.cookies(p).length === 1 && x.t === 'pick' && x.uid != null && m.breakLv(p) >= 6 && m.breakLv((1 - p) as Side) >= 6
      && m.breakLv(p) + m.def(x.uid).lv < 10 ? 0.08 : 0) },
  { id: 'escTimekeeperAttacks', deck: 'BS13 ESC', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Timekeeper Cookie is the everyday attacker too: people attack with it 7 times a game, Expert 2.7.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      const tk = (y: Opt) => y.t === 'attack' && no(m, y.uid) === 'BS1-037'
      return tk(x) ? 0.03 : x.t === 'end' && m.req!.opts.some(tk) ? -0.04 : 0
    } },
  { id: 'ayAttackers', deck: 'Arena Yellow', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Madeleine Cookie attacks (Jeff 5 times a game, Expert never), Clotted Cream Cookie comes out of the Extra Deck by the middle of the game, and late on Shadow Milk Cookie comes before Financier Cookie (replay 7nocyfDY9 turn 12).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      if (x.t === 'attack') return nm(m, x.uid) === 'Madeleine Cookie' ? 0.03 : 0
      if (x.t === 'extra' && nm(m, x.uid) === 'Clotted Cream Cookie') return 0.04
      const milk = (y: Opt) => y.t === 'extra' && no(m, y.uid) === 'BS9-030'
      if (m.s.turn < 10 || !m.req!.opts.some(milk)) return 0
      return milk(x) ? 0.03 : x.t === 'play' && nm(m, x.uid) === 'Financier Cookie' ? -0.03 : 0
    } },
  { id: 'agMousseFirst', deck: 'Arena Green', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Green Tea Mousse Cookie comes down before Strawberry Crepe Cookie attacks (replay 53XiBLVH2 turn 15).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      const tea = (y: Opt) => y.t === 'play' && nm(m, y.uid) === 'Green Tea Mousse Cookie'
      return x.t === 'attack' && nm(m, x.uid) === 'Strawberry Crepe Cookie' && m.req!.opts.some(tea) ? -0.04 : tea(x) ? 0.02 : 0
    } },
  { id: 'agWindmill', deck: 'Arena Green', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): with both in hand, Cookie Windmill is used and not Piercing Arrow of Purity (replay 53XiBLVH2 turn 14).',
    pts: (m, x) => (kind(m) === 'trap' && x.uid != null && m.req!.opts.some((y) => nm(m, y.uid) === 'Cookie Windmill') && m.req!.opts.some((y) => nm(m, y.uid) === 'Piercing Arrow of Purity')
      ? (nm(m, x.uid) === 'Cookie Windmill' ? 0.03 : nm(m, x.uid) === 'Piercing Arrow of Purity' ? -0.03 : 0) : 0) },
  { id: 'flourBodies', deck: 'BS13 Flour', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Mystic Flour, Peach Blossom and Oyster Cookie come down every game (Jeff won 3 of 3 that way). None goes to support while another card can.',
    pts: (m, x) => {
      const core = (u?: number) => /^(Mystic Flour|Peach Blossom|Oyster) Cookie$/.test(nm(m, u))
      if (!core(x.uid)) return 0
      return kind(m) === 'support' ? (m.req!.opts.some((y) => y.uid != null && !core(y.uid)) ? -0.04 : 0) : kind(m) === 'main' && x.t === 'play' ? 0.03 : 0
    } },
  { id: 'abMousseLate', deck: 'Arena Blue', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): late in the game Raspberry Mousse Cookie comes down instead of ending the turn (replay 2VEbGZJqr turn 14).',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p) || m.s.turn < 12 || m.cookies(p).length >= 2) return 0
      const mousse = (y: Opt) => y.t === 'play' && nm(m, y.uid) === 'Raspberry Mousse Cookie'
      return mousse(x) ? 0.04 : x.t === 'end' && m.req!.opts.some(mousse) ? -0.04 : 0
    } },
  { id: 'paBonbonSupport', deck: 'Purple Arena', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Chocolate Bonbon Cookie goes to support before the Trap Coming To An Understanding (replay 78ZCNNfj7 turn 12).',
    pts: (m, x) => {
      if (kind(m) !== 'support') return 0
      const bon = (y: Opt) => nm(m, y.uid) === 'Chocolate Bonbon Cookie'
      return nm(m, x.uid) === 'Coming To An Understanding' ? (m.req!.opts.some(bon) ? -0.05 : 0) : bon(x) && m.req!.opts.some((y) => nm(m, y.uid) === 'Coming To An Understanding') ? 0.03 : 0
    } },
  { id: 'velvetTurn', deck: 'BS13 Hound Deck', why: 'Jeff\'s yes 2026-12-30 (replay jfAjWch7Q turn 7: Red Velvet Cookie went to support with none out): with no Red Velvet Cookie out, the last one in hand does not go to support while another card can. The turn itself (Cake Hound first, attack, the Cake Hound faints, then its skill) is a whole-turn plan of its own (houndStep).',
    pts: (m, x, p) => (kind(m) === 'support' && no(m, x.uid) === VELVET && !mine(m, p, 'Red Velvet Cookie') && m.P(p).hand.filter((u) => no(m, u) === VELVET).length === 1 && m.req!.opts.some((y) => y.uid != null && no(m, y.uid) !== VELVET) ? -0.05 : 0) },
  { id: 'stageFirst', deck: '*', why: 'Jeff\'s yes 2026-12-30 (replay jfAjWch7Q turns 7, 9 and 13: Desert Oasis was placed or used for its +1 attack damage after the only attack): Desert Oasis usually goes before the attack, placed first too when the support pays for both. Weighed case by case. People used it before an attack 18 times and never after the last one.',
    pts: (m, x, p) => {
      if (kind(m) !== 'main' || !myTurn(m, p)) return 0
      const use = (y: Opt) => y.t === 'skill' && y.uid === m.P(p).stage?.uid && oasisReady(m, p)
      const place = (y: Opt) => y.t === 'stage' && nm(m, y.uid) === OASIS && !m.P(p).stage
      if (use(x)) return attackLeft(m) ? 0.03 : -0.05
      // Counted once a turn, on the first attack, and the same for passing with that attack open, so the leaning is about the order and never a reason to skip the attack.
      if (m.cookies(p).some((c) => c.rested) || (x.t === 'attack' ? attackKills(m, x) : x.t !== 'end')) return 0
      const up = m.active(p).length, ready = m.req!.opts.some(use), room = m.req!.opts.some(place)
      const open = m.req!.opts.some((y) => (x.t === 'end' ? y.t === 'attack' : y === x) && (ready || (room && up >= energyOf(m.atkCosts(p, y.uid!, y.a ?? 0)) + 2)))
      return open ? -STAGE_W.w : 0
    } },
  { id: 'baLicoriceFirst', deck: 'Black Arena', why: 'Jeff\'s yes 2026-12-22 (deck by deck study of 165 games): Licorice Cookie attacks before Skelecake Bomber (replay eMbm4MbMr turn 12).',
    pts: (m, x) => (kind(m) === 'main' && x.t === 'attack' && nm(m, x.uid) === 'Skelecake Bomber' && m.req!.opts.some((y) => y.t === 'attack' && nm(m, y.uid) === 'Licorice Cookie') ? -0.05 : 0) },
]

/** The win-chance points the deck skills give option `i` of the current choice, for its player: in full for the player's own deck and for every-deck
 * skills, `spill` for a skill learned on another deck. */
/** mtOneOut's weight, and the share of it that holds with no Millennial Tree in hand. */
export const MT1 = { w: 0.15, noHold: 0.5, main: 0 }
export function deckSkillPts(m: Match, i: number, spill: number): number {
  const r = m.req
  if (!r) return 0
  const x = r.opts[i], p = r.p as Side
  if (!x) return 0
  const mineDeck = ecoDeck(m, p)
  let v = 0
  for (const s of DECK_SKILLS) {
    const k = DSW[s.id] === 0 ? 0 : s.deck === '*' || s.deck === mineDeck ? 1 : spill
    if (!k) continue
    let d = 0
    try { d = s.pts(m, x, p) } catch { d = 0 }
    v += k * d
  }
  return v
}

/** Jeff, 2026-12-20 (replay cAR5DdNSA: the CPU started Snapdragon Cookie with Xiaolongbao Cookie in hand, and Fire Spirit plus Mala Longxia's On Play nearly
 * fainted it on turn 1): in Standard Red, Fire Spirit Cookie is the best first Cookie; Xiaolongbao, Xitang and Mala Longxia Cookie are good ones;
 * "Time Keeper and Snapdragon are not the best starter options". General Jujube Cookie (not named) sits after the good ones; FLIP cards last. */
const RED_START = ['Fire Spirit Cookie', 'Xiaolongbao Cookie', 'Xitang Cookie', 'Mala Longxia Cookie', 'General Jujube Cookie', 'Timekeeper Cookie', 'Snapdragon Cookie']
function redStart(m: Match): number | null {
  const r = m.req!
  let best = -1, bestRank = 99
  r.opts.forEach((o, i) => {
    if (o.uid == null) return
    const d = m.def(o.uid)
    const k = d.type === 'FLIP' ? 50 : RED_START.indexOf(d.name) < 0 ? 40 : RED_START.indexOf(d.name)
    if (k < bestRank) { best = i; bestRank = k }
  })
  return best >= 0 && bestRank < 40 ? best : null
}

/** Deck rules Jeff gave as rules, not weights, for the opening choices (no sample games are played there). Returns the option to take, or null.
 * BS13 Cheese (Jeff, 2026-12-19): "we aim to always start with golden cheese": a hand with no Golden Cheese Cookie (other than BS3-025, the 1 HP one) is
 * redrawn, and the first Cookie is a Golden Cheese Cookie, not BS3-025, the one with the most HP. */
/** BS13 Bamboo's first Cookie (Jeff, 2026-12-21, replay r2ucqWhWJ: the CPU started Gim Cookie with Scallion Kimchi Cookie in hand; "Scallion Kimchi would have
 * been a better starter over Gim"): Scallion Kimchi Cookie (its faint draws a card and swaps a FLIP card in), then Gim Cookie, then Herb or Bellflower Cookie.
 * FLIP cards last: with none of these the usual start rule decides. */
const BAMBOO_START = [['Scallion Kimchi Cookie'], ['Gim Cookie'], ['Herb Cookie', 'Bellflower Cookie']]
function bambooStart(m: Match): number | null {
  const r = m.req!
  for (const tier of BAMBOO_START) {
    let best = -1
    r.opts.forEach((o, i) => { if (o.uid != null && m.def(o.uid).type === 'Cookie' && tier.includes(m.def(o.uid).name) && (best < 0 || m.def(o.uid).hp > m.def(r.opts[best].uid!).hp)) best = i })
    if (best >= 0) return best
  }
  return null
}

export function deckRule(m: Match): number | null {
  const r = m.req
  if (!r) return null
  const p = r.p as Side
  if (r.kind === 'start' && ecoDeck(m, p) === 'BS13 Standard Red') return redStart(m)
  if (DSW.yamStart && ecoDeck(m, p) === 'BS13 Yam Time' && r.kind === 'start') return yamStart(m)
  if (DSW.purpleStart && ecoDeck(m, p) === 'Purple' && r.kind === 'start') return purpleStart(m)
  if (DSW.bambooStart && ecoDeck(m, p) === 'BS13 Bamboo' && r.kind === 'start') return bambooStart(m)
  if (ecoDeck(m, p) !== 'BS13 Cheese') return null
  const gold = (u: number) => m.def(u).name === 'Golden Cheese Cookie' && m.def(u).no !== 'BS3-025' && isCookie(m.def(u))
  if (r.kind === 'mulligan') {
    const redraw = r.opts.findIndex((o) => o.t === 'redraw'), keep = r.opts.findIndex((o) => o.t === 'keep')
    if (redraw < 0 || keep < 0) return null
    return m.P(p).hand.some(gold) ? keep : redraw
  }
  if (r.kind === 'start') {
    let best = -1
    r.opts.forEach((o, i) => { if (o.uid != null && gold(o.uid) && (best < 0 || m.def(o.uid).hp > m.def(r.opts[best].uid!).hp)) best = i })
    return best >= 0 ? best : null
  }
  return null
}

/** Purple's first Cookie (deck by deck study, Jeff's yes 2026-12-22): people start Salt Cellar Cookie in 23 of 42 games and won 37; Expert started it in 1 of 9
 * (Stardust Cookie in 3) and won none. Then Yogurt Cream, Starfruit or Blueberry Pie Cookie; with none of these the usual start rule decides. */
const PURPLE_START = ['Salt Cellar Cookie', 'Yogurt Cream Cookie', 'Starfruit Cookie', 'Blueberry Pie Cookie']
function purpleStart(m: Match): number | null {
  for (const n of PURPLE_START) {
    const i = m.req!.opts.findIndex((o) => o.uid != null && m.def(o.uid).name === n)
    if (i >= 0) return i
  }
  return null
}
/** BS13 Yam Time's first Cookie (Jeff, 2026-12-20, replay MXwpp8rMt: the CPU started Kaymak Cookie over Braised Pork Cookie): Eternal Sugar Cookie first
 * (his own start in every Yam game where he had it), then a LV.1 that attacks early (Lotus Root Phantom or Braised Pork Cookie), then Sikhye Cookie.
 * Kaymak Cookie stays in hand. With none of these, the usual start rule decides. */
const YAM_START = [['BS11-036'], ['BS13-033', 'BS13-028'], ['BS13-025']]
function yamStart(m: Match): number | null {
  const r = m.req!
  for (const tier of YAM_START) {
    const i = r.opts.findIndex((o) => o.uid != null && tier.includes(m.def(o.uid).no))
    if (i >= 0) return i
  }
  return null
}
