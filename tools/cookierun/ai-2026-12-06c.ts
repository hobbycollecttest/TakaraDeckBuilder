// FROZEN COPY of src/sim/cr/ai.ts as published 2026-12-07 (Jeff's first reviews), for lab comparisons (@pub). Refresh it after every publish that changes ai.ts; older copies are in git history.
// The CookieRun computer players. Built like the HORO-BEAT ones:
// Beginner, Easy and Normal play by habits (rules of thumb, below). Hard and Expert think ahead:
// they imagine the cards they cannot see, play sample games with the Normal habits for each choice,
// and pick the choice that wins most (src/sim/search.ts, shared by all games).
import { Match, isCookie, type Opt, type Side } from '../../src/sim/cr/engine.js'
import type { Cost, Step } from '../../src/sim/cr/text.js'
import { EFFORT, LEVELS, searchChoice, shuffleSlots, type Effort, type Level, type SearchGame } from '../../src/sim/search.js'
export { EFFORT, LEVELS, type Level }

const other = (p: Side) => (1 - p) as Side
/** The weights of the habits below, found by playing many games on Jeff's eight decks (tools/cookierun/lab.ts). */
export const W: Record<string, number> = { riskPlay: 160, riskReplace: 120, focus: 1, lvKill: 20, dmg: 8, atkCost: 0.5, trapSave: 6, trapDies: 25, flipCost: 1, fx: 1, supMax: 8, supFrom: 3, startLv: 3, playBase: 60, restLeave: 1, takeLv: 2, tgtLv: 2, tgtHp: 1.5, endHold: 0, refresh: 6, stageKeep: 3, bringFirst: 1, trapKeep: 4, tuckLate: 1, bounce: 9, engine: 0, soloReplace: 25, enginePlay: 1, takeHit: 8, loopHold: 30, rules: 1, bigLate: 1, flipStrict: 1, loopHand: 1, loopWork: 1, takeSmall: 12, bounceBack: 0.2, loopTrap: 3, startBig: 40, solo: 1, noPass: 1, soloFx: 6, cardFx: 2, tuckHeal: 3, tuckSwap: 6, tuckLoop: 4, tuckSmart: 1, doubtBad: 1, swapSup: 4, flipBody: 25, flipKeep: 0, brk: 60, deckOut: 150, then: 0.5, flipIdle: 1, supOne: 6, takeWork: 1, takeKill: 30, trashBack: 14, legStage: 1, saveFirst: 1, expose: 10, lastBig: 1, chipSkip: 1, flipBig: 3, obey: 1, trustRules: 1, mullFlip: 1, supDup: 1, supLater: 1, supLate: 3, skillWork: 1, drawFirst: 1, flipSafe: 1, legSave: 1, trapWaste: 3, chipBehind: 1, tuckKill: 1, trapAtt: 1, repKill: 1, refreshLow: 1, chipAtk: 1, takeTrap: 1, extraIdle: 1, hkSupport: 1, hkDiscard: 1, hkDraw: 1, hkTake: 1, hkTarget: 1, hkTrap: 1, hkOptional: 1, hkFlip: 1 }
const costOf = (m: Match, uid: number, a: number) => m.rl(uid).attacks[a].costs.reduce((n, c) => n + (c.k === 'energy' ? c.c.length : 1), 0)

/** How much a card in hand is worth keeping (higher: keep). Used to pick what to discard or put in the support area. */
function keep(m: Match, p: Side, uid: number): number {
  const d = m.def(uid)
  const P = m.P(p)
  const cookies = P.hand.filter((u) => isCookie(m.def(u))).length
  const copies = P.hand.filter((u) => m.def(u).name === d.name).length
  let v = 0
  if (isCookie(d)) v = cookies <= 2 ? 9 : 5 - d.lv * 0.5 + (d.type === 'FLIP' ? -1 - W.flipKeep : 0)
  else if (d.type === 'Trap') v = W.trapKeep + (playsFromSupport(m, p) ? W.loopTrap : 0)
  else if (d.type === 'Item') v = 3.5 + (playsFromSupport(m, p) ? W.loopTrap : 0)
  // The Stage of a deck that plays Cookies out of the support area is the piece everything turns on: it is never given up.
  else v = P.stage ? 1 : playsFromSupport(m, p) && /"from":"support"|playShown/.test(JSON.stringify(m.rl(uid).skills)) ? 20 : W.stageKeep
  // A Cookie that does something when it is played from hand is worth more there than as energy.
  if (isCookie(d) && cookies > 2 && m.rl(uid).onPlay.some((ab) => !ab.from)) v += W.cardFx + (tucks(m, uid) ? 2 : 0)
  // Cards of a color the support area cannot pay for yet are the first to become support themselves.
  const mine = P.support.filter((s) => m.def(s.uid).color === d.color).length
  if (!isCookie(d) && mine === 0) v -= 1
  return v - (copies - 1) * 0.6
}

let freed = 0
/** A rough worth of what an effect does, in the same units as an attack (one damage is about 8). */
function worth(m: Match, p: Side, steps: Step[], spend: number, self = -1): number {
  const o = other(p)
  let v = 0
  // A boost to attack damage only matters if a Cookie can still attack with it after this is paid for.
  const left = m.active(p).length - spend
  const canStillAttack = m.s.turn > 1 && m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => at.costs.reduce((n, c2) => n + (c2.k === 'energy' ? c2.c.length : 0), 0) <= left))
  // "That Cookie" is worth nothing when there was nobody to select.
  let none = false
  let selWho: string | undefined
  // Count the deck: an effect that takes its last card forces a Refresh.
  const out = (n: number) => deckRisk(m, p, n) * W.deckOut
  for (const st of steps) {
    if (st.k === 'select') { none = !m.targets(st.sel, { p, self, sel: [] }).length; selWho = st.sel.who; continue }
    if (none && 't' in st && st.t === 'that') continue
    switch (st.k) {
      case 'dmg': v += m.cookies(o).length ? st.n * 9 : 0; break
      case 'heal': v += st.n * 5; break
      case 'atk': v += st.n > 0 ? (canStillAttack ? st.n * 7 : -3) : -st.n * 5; break
      case 'def': v += st.n * 4; break
      case 'draw': v += st.n * 4 - (st.upto ? 0 : out(st.n)); break
      case 'mill': v += -(st.upto ? 0 : out(st.n)); break
      case 'hpTrash': v += st.n * 8; break
      case 'trashStage': v += m.P(o).stage ? 6 : -3; break
      case 'bounce': case 'faint': case 'trash': v += st.t === 'this' ? -12 : 10; break
      case 'oppDiscard': v += st.n * 4; break
      case 'oppRestSupport': v += st.n * 3; break
      case 'activeSupport': v += st.n * 3; break
      case 'deckToSupport': v += st.n * 5 - out(st.n); break
      case 'handToSupport': v += st.n * 5; break
      case 'recover': v += st.n * 5; break
      case 'revive': {
        // Only worth something with a free place in the battle area and a Cookie to bring.
        const P = m.P(p)
        const pool = st.from === 'support' ? P.support.map((x) => x.uid) : st.from === 'trash' ? P.trash : st.from === 'brk' ? P.brk : P.hand
        v += m.cookies(p).length - freed < 2 && pool.some((u) => m.fits(u, st.f)) ? 8 : 0
        break
      }
      case 'freeze': v += 6; break
      case 'scry': v += 1; break
      case 'hpArrange': v += 0.5; break
      case 'supportKeep': v += 0; break
      case 'supportToHp': v += 3; break
      case 'restSupport': v += 0; break
      case 'oppTrashToBreak': v += 6; break
      case 'ward': v += 4; break
      case 'handToHp': v += 2; break
      case 'hpToDeck': v += st.n * 6; break
      case 'oppSupportFreeze': v += 3; break
      case 'splitDmg': v += (st.a + st.b) * 6; break
      case 'noFlip': v += 1; break
      case 'eitherMill': v += 1; break
      case 'oppBrkToTrash': v -= 4; break
      case 'defFx': v += 2; break
      case 'capAtk': v += 3; break
      case 'noHeal': v += 2; break
      case 'atTurnEnd': v += worth(m, p, st.steps, spend, self) * 0.8; break
      case 'oppHandToBottom': v += st.n * 4; break
      case 'oppSupportSelfTrash': v += st.n * 7; break
      case 'handToDeckAll': v -= 6; break
      case 'peekHand': v += 0.5; break
      case 'recycleBoth': v += 1; break
      case 'hpSteal': v += st.n * 9; break
      case 'handSteal': v += st.n * 6; break
      case 'shownToBreak': v -= 6; break
      case 'shownFlip': v += 3; break
      case 'hpMove': v += 1; break
      case 'handToBreak': v -= 8; break
      case 'ownTrashToBreak': v -= 3; break
      case 'oppDraw': v -= st.n * 4; break
      case 'selectEach': break
      case 'peekHp': v += 0.3; break
      case 'noAttack': v += 6; break
      case 'cookieOrStage': v += 10; break
      case 'hpToSupport': v += 2; break
      case 'noOnPlay': v += 1; break
      case 'stageToBottom': v -= 3; break
      case 'massMove': v += 4; break
      case 'afterBattle': v += worth(m, p, st.steps, spend, self) * 0.5; break
      case 'atkUntilMyNext': v += st.n * 3; break
      case 'attackPrice': v += 5; break
      case 'costAnyTurn': v += 1; break
      case 'deckSplit': v += st.n * 4; break
      case 'playShown': v += 6; break
      case 'branch': v += Math.max(worth(m, p, st.a, spend, self), worth(m, p, st.b, spend, self)) * 0.7; break
      case 'revealBranch': v += 3; break
      case 'discardAny': break
      case 'brkPick': v += 5; break
      case 'bottomSort': v += 2; break
      case 'stageToTrash': v -= 4; break
      case 'selfTrashToBreak': v -= 3; break
      case 'payEither': v -= 5; break
      case 'sumPick': v += 3; break
      case 'onPlaySwap': v += 1; break
      case 'unequip': v += 5; break
      case 'selectLvAbove': break
      case 'win': v += 1000; break
      case 'noop': break
      case 'setLv': v += 0.5; break
      case 'skillPrice': v += 3; break
      case 'extraAtkFx': v += 5; break
      case 'extraUse': v += 4; break
      case 'extraPlay': v += 30; break
      case 'revealBottom': v += 3 + worth(m, p, st.steps, spend, self) * 0.4; break
      case 'oppSupport': v += st.n * (st.act === 'trash' ? 7 : 3); break
      case 'recycle': v += 2; break
      case 'cost': v += st.n < 0 ? 4 : 4; break
      case 'redirect': v += 6; break
      case 'topOrBottom': v -= 8; break
      case 'toBreak': v += st.t === 'that' ? 14 : -20; break
      case 'toDeckTop': v -= 10; break
      case 'supportOut': v -= st.to === 'hand' ? 4 : 9; break
      case 'oppRandomDiscard': case 'oppMill': v += st.n * 3; break
      case 'equip': v += 10; break
      case 'ban': v += 3; break
      case 'reveal': v += worth(m, p, st.steps, spend, self) * 0.3; break
      case 'dig': v += st.take * 4; break
      case 'reorderTop': v += 1; break
      case 'choose': v += Math.max(...st.options.map((o) => worth(m, p, o, spend, self))); break
      case 'drawTo': v += Math.max(0, st.n - m.P(p).hand.length) * 4; break
      case 'brkToTrash': v += 12; break
      case 'hpToHand': v += 2; break
      case 'toSupport': {
        // Moving one of my own hurt Cookies to the support area keeps it safe, adds energy, and gives it fresh HP cards when it is played again.
        if (st.t === 'this') { v -= 10; break }
        const hurt = Math.max(0, ...m.cookies(p).filter((c) => c.uid !== self).map((c) => m.def(c.uid).hp - c.hp.length))
        if (selWho !== 'you') { v += 8 + hurt * W.tuckHeal; break }
        // Only a LV.2 or lower Cookie can usually be moved, and one that still has its attack this turn should make it first.
        const mine = m.cookies(p).filter((c) => c.uid !== self && (!W.tuckSmart || m.def(c.uid).lv <= 2))
        if (!mine.length) break
        const one = (c: (typeof mine)[number]) => {
          // A Cookie that still has its attack makes it first, unless it is badly hurt and the energy does not stretch to both: then it is moved to safety.
          const hurtBad = W.saveFirst > 0 && m.def(c.uid).hp - c.hp.length >= 2
          if (W.tuckSmart && !c.rested && m.s.active === p && m.s.turn > 1 && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) <= m.active(p).length - (hurtBad ? spend : 0))) return 2
          let w = 8 + (W.tuckSmart ? m.def(c.uid).hp - c.hp.length : hurt) * W.tuckHeal
          // It comes into the support area ready to pay (for a Trap in the opponent's turn), which makes up for a support card paid to move it,
          // and with a Stage that plays Cookies from the support area, the place it leaves is where the next one comes in.
          if (!st.rested) w += W.tuckSwap
          if (m.P(p).stage && playsFromSupport(m, p)) w += W.tuckLoop
          return w
        }
        v += Math.max(...mine.map(one))
        break
      }
      case 'toDeckBottom': v += st.t === 'this' ? -10 : 8; break
      // A Cookie from the trash into the support area: worth a support card when the deck plays Cookies from there and one that does something on the way out is in the trash (Jeff pays for it 4 of 4).
      case 'trashToSupport': v += m.P(p).trash.some((u) => m.fits(u, st.f)) ? (W.trashBack && playsFromSupport(m, p) && m.P(p).trash.some((u) => m.fits(u, st.f) && supportStar(m, u)) ? W.trashBack : 4) : 0; break
      case 'selfToSupport': v += 5; break
      case 'if': if (m.holds(st.c, { p, self: -1, sel: [] })) { if (st.steps[0]?.k === 'select') none = !m.targets(st.steps[0].sel, { p, self, sel: [] }).length; else v += worth(m, p, st.steps, spend, self) } else if (st.steps[0]?.k === 'select') none = true; break
      case 'opt': {
        // Jeff (2026-12-07): an extra cost paid only for 1 more damage is skipped when that damage faints nothing ("if the extra 1 damage won't kill the Cookie").
        if (idleChip(m, p, st.costs, st.steps)) break
        // A cost that takes this Cookie off the table frees its place for the Cookie the effect brings in: the Cookie is swapped, not lost.
        const leaves = W.legStage > 0 && st.costs.some((c) => c.k === 'trashThis') && !!findRevive(st.steps)
        if (leaves) freed++
        v += Math.max(0, worth(m, p, st.steps, spend, self) + (leaves ? 8 : 0) - price(st.costs, m, p, self))
        if (leaves) freed--
        break
      }
      default: break
    }
  }
  return v
}
/** What paying a cost gives up. Energy is cheap (it comes back next turn); cards and HP are not. */
function price(costs: Cost[], m?: Match, p?: Side, self = -1): number {
  let v = 0
  // Putting my own Cookie in the break area is paid for in levels: cheap early, the whole game at LV.10.
  const brk = (lv: number) => (m && p != null ? (m.breakLv(p) + lv >= 10 ? 1000 : stake(m, p, lv) * W.brk) : 14)
  for (const c of costs) {
    switch (c.k) {
      case 'energy': v += c.c.length * 1.5; break
      case 'either': v += 3; break
      case 'discard': v += c.n * 4; break
      case 'trashSupport': v += c.n * 12; break
      case 'bounceSupport': {
        // Taking back a Cookie that does something when it is played from hand is hardly a price: it comes down again next turn.
        const back = m && p != null && W.bounceBack < 1 && m.P(p).support.some((v) => tucks(m, v.uid))
        v += c.n * W.bounce * (back ? W.bounceBack : 1)
        break
      }
      case 'hpTop': case 'hpTopAny': v += c.n * 7; break
      case 'brkThisToTrash': v -= 6; break
      case 'recycle': v += 2; break
      case 'hpTopToHand': v += 1; break
      case 'restSupport': break
      case 'restThis': v += 6; break
      case 'handToBreak': { const lvs = m && p != null ? m.P(p).hand.filter((u) => u !== self && m.fits(u, c.f)).map((u) => m.def(u).lv).sort((a, b) => a - b).slice(0, c.n) : []; v += 4 * c.n + (lvs.length ? lvs.reduce((a, l) => a + brk(l), 0) : 14); break }
      case 'mill': v += c.n * 2; break
      case 'discardAll': v += 14; break
      case 'ownCookie': { const lvs = m && p != null ? m.cookies(p).filter((k) => (!c.other || k.uid !== self) && m.fits(k.uid, c.f)).map((k) => m.def(k.uid).lv) : []; v += c.to === 'hand' ? 8 : c.to === 'trash' || c.to === 'bottom' ? 12 : 8 + (lvs.length ? brk(Math.min(...lvs)) : 20); break }
      case 'faintThis': case 'thisToBreak': v += 10 + (m && self >= 0 ? brk(m.def(self).lv) : 12); break
      default: v += 14
    }
  }
  return v
}
const energy = (costs: Cost[]) => costs.reduce((n, c) => n + (c.k === 'energy' ? c.c.length : 0), 0)

/** Does this player's deck play Cookies out of the support area (Arena Green)? Then which cards go there, and which are rested, matters more. */
const fromSupportDeck = new WeakMap<object, [boolean, boolean]>()
function playsFromSupport(m: Match, p: Side): boolean {
  let v = fromSupportDeck.get(m.setup)
  if (!v) { const has = (q: Side) => m.s.cards.some((id, uid) => m.own(uid) === q && /"k":"playShown"|"from":"support"/.test(JSON.stringify(m.rl(uid)))); v = [has(0), has(1)]; fromSupportDeck.set(m.setup, v) }
  return v[p]
}
/** Does this player's deck pay for Special Plays (or other costs) with its own Cookies in the battle area? Then Cookies on the table are material, and holding them back is wrong. */
const bodiesDeck = new WeakMap<object, [boolean, boolean]>()
function needsBodies(m: Match, p: Side): boolean {
  let v = bodiesDeck.get(m.setup)
  if (!v) { const has = (q: Side) => m.s.cards.some((id, uid) => m.own(uid) === q && !!m.rl(uid).special?.some((c) => c.k === 'ownCookie')); v = [has(0), has(1)]; bodiesDeck.set(m.setup, v) }
  return v[p]
}
/** The color most of a player's deck has. */
const colorDeck = new WeakMap<object, [string, string]>()
function deckColor(m: Match, p: Side): string {
  let v = colorDeck.get(m.setup)
  if (!v) { const top = (q: Side) => { const n: Record<string, number> = {}; m.s.cards.forEach((_, uid) => { if (m.own(uid) === q) { const c = m.def(uid).color; n[c] = (n[c] || 0) + 1 } }); return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' }; v = [top(0), top(1)]; colorDeck.set(m.setup, v) }
  return v[p]
}
/** Jeff's rulebook: one Cookie on the table is the normal. Red decks (as much damage as possible in one turn) and decks that pay with their own Cookies want two. */
const blockDeck = new WeakMap<object, [boolean, boolean]>()
function hasBlockers(m: Match, p: Side): boolean {
  let v = blockDeck.get(m.setup)
  if (!v) { const has = (q: Side) => m.s.cards.filter((_, uid) => m.own(uid) === q && !!m.rl(uid).blocker).length >= 4; v = [has(0), has(1)]; blockDeck.set(m.setup, v) }
  return v[p]
}
const twoDeck = (m: Match, p: Side) => needsBodies(m, p) || (W.rules > 0 && hasBlockers(m, p))
/** A Cookie that does something extra when it is played from the support area. */
const supportStar = (m: Match, uid: number) => isCookie(m.def(uid)) && m.rl(uid).onPlay.some((ab) => ab.from === 'support')
/** The level of the opponent's biggest Cookie that this Cookie's effect faints when it is played from the support area (0: none). */
function bringKill(m: Match, p: Side, uid: number): number {
  let lv = 0
  for (const ab of m.rl(uid).onPlay) {
    if (ab.from !== 'support') continue
    ab.steps.forEach((st, i) => {
      const prev = ab.steps[i - 1]
      if (st.k !== 'dmg' || st.t !== 'that' || prev?.k !== 'select' || prev.sel.who !== 'opp') return
      for (const c of m.cookies(other(p))) if (c.hp.length <= st.n && m.fits(c.uid, prev.sel.f)) lv = Math.max(lv, m.def(c.uid).lv)
    })
  }
  return lv
}
/** Does a Cookie waiting in my support area have work if it is brought into the battle area now, with `spend` energy already gone: an attack it can pay for,
 * an effect that faints a Cookie, or an effect that moves a hurt Cookie of mine to safety? Jeff brings a Cookie out for one of these, not to stand there. */
function bringWork(m: Match, p: Side, uid: number, spend: number): boolean {
  const sup = m.P(p).support.find((v) => v.uid === uid)
  if (!sup) return false
  // Not a Cookie that would likely faint and take my break area to LV.10 with it.
  if (W.expose && danger(m, p, uid, m.def(uid).hp) * stake(m, p, m.def(uid).lv) >= 0.5 && m.breakLv(other(p)) + bringKill(m, p, uid) < 10) return false
  const left = m.active(p).length - spend - (sup.rested ? 0 : 1)
  if (m.s.active === p && m.s.turn > 1 && m.rl(uid).attacks.some((_, a2) => energy(m.atkCosts(p, uid, a2)) <= left)) return true
  // A faint by effect is work for a small Cookie at any time; a LV.3 (it cannot be moved back to the support area) comes out for it late, when the faint takes them to LV.6 or more.
  const kl = bringKill(m, p, uid)
  if (kl > 0 && (m.def(uid).lv <= 2 || m.breakLv(other(p)) + kl >= 6)) return true
  // It moves one of my Cookies to the support area as it comes in: work when it stands there with more HP than the one it relieves (the turn ends with a fresh Cookie out and the other one safe).
  const moves = m.rl(uid).onPlay.some((ab) => ab.from === 'support' && ab.steps.some((st) => st.k === 'toSupport' && st.t === 'that'))
  return moves && m.cookies(p).some((c) => m.def(c.uid).lv <= 2 && c.hp.length < m.def(uid).hp)
}
/** A Cookie whose skill puts itself in the trash to bring a Cookie out of the support area: a Stage on legs (Jeff: "Truffle is another Stage"). */
const legStage = (m: Match, uid: number) => m.rl(uid).skills.some((ab) => /"k":"trashThis"/.test(JSON.stringify(ab)) && /"k":"revive"[^}]*"from":"support"/.test(JSON.stringify(ab)))
/** One of my small Cookies that is badly hurt (2 or more HP cards gone), has not attacked yet, and cannot pay for its attack on top of `cost`:
 * Jeff moves it to safety instead of attacking with it (Moon Rabbit Cookie, Ancient Healer's Gaze or the Stadium first: 6 of 6 when he cannot pay for both). */
function saveNow(m: Match, p: Side, cost: number): boolean {
  if (!W.saveFirst || m.s.active !== p) return false
  // A LV.1 gives up little if it faints, so it is not worth the move (Jeff, review: Truffle "is just a level 1, so it won't hurt as much").
  return m.cookies(p).some((c) => !c.rested && m.def(c.uid).lv === 2 && m.def(c.uid).hp - c.hp.length >= 2 && !m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + cost <= m.active(p).length))
}
/** Jeff (2026-12-07): an extra cost paid only for more damage is skipped when that damage faints nothing ("if the extra 1 damage won't kill the Cookie"),
 * unless the cost itself brings back a card worth having in hand. */
function idleChip(m: Match, p: Side, costs: Cost[], steps: Step[]): boolean {
  if (!W.chipSkip || !costs.length || !steps.length || !steps.every((y) => y.k === 'dmg')) return false
  // Paying by taking a card back from the support area is itself worth it when that card is one to play again from hand (Moon Rabbit Cookie: he pays 16 of 22 times with one there).
  // Unless that would leave me no longer ahead in support cards (Jeff, review: "I don't want to be behind in support").
  if (costs.some((c) => c.k === 'bounceSupport') && m.P(p).support.some((v) => tucks(m, v.uid)) && !(W.chipBehind && m.P(p).support.length - 1 <= m.P(other(p)).support.length)) return false
  const ds = steps as Extract<Step, { k: 'dmg' }>[]
  const n = Math.max(...ds.map((y) => y.n))
  const aimed = ds.every((y) => y.t === 'battle') && m.fight ? [m.fight.target] : m.cookies(other(p)).map((c) => c.uid)
  return !aimed.some((u) => { const f = m.find(u); return !!f && f.p !== p && f.c.hp.length <= n })
}
/** The "play a Cookie from the support area" step of an effect, wherever it sits in the text. */
function findRevive(steps: Step[]): Extract<Step, { k: 'revive' }> | undefined {
  for (const st of steps) {
    if (st.k === 'revive' && st.from === 'support') return st
    const inner = (st as { steps?: Step[] }).steps
    const f = inner ? findRevive(inner) : undefined
    if (f) return f
  }
  return undefined
}
/** My Stage can bring a Cookie out of the support area, and one is waiting there. Then a place in the battle area is worth keeping free for it. */
function engineReady(m: Match, p: Side, now: boolean): boolean {
  const P = m.P(p)
  if (!P.stage || (now && P.stage.rested)) return false
  return m.rl(P.stage.uid).skills.some((ab) => ab.steps.some((st) => st.k === 'revive' && st.from === 'support' && P.support.some((v) => m.fits(v.uid, st.f))))
}
/** A Cookie whose On Play effect moves one of my other Cookies out of the battle area into the support area. */
const tucks = (m: Match, uid: number) => m.rl(uid).onPlay.some((ab) => !ab.from && ab.steps.some((st, i) => st.k === 'toSupport' && st.t === 'that' && ab.steps[i - 1]?.k === 'select' && (ab.steps[i - 1] as Extract<Step, { k: 'select' }>).sel.who === 'you'))
/** How much attack damage a Trap or effect takes off the attacker, as far as its text can be read ahead. */
function cut(m: Match, p: Side, steps: Step[]): number {
  let n = 0
  for (const st of steps) {
    if (st.k === 'atk' && st.n < 0) n -= st.n
    else if (st.k === 'if') { if (m.holds(st.c, { p, self: -1, sel: [] })) n += cut(m, p, st.steps) }
    else if (st.k === 'opt') { if (m.canPay(st.costs, { p, self: -1, sel: [] })) n += cut(m, p, st.steps) }
  }
  return n
}
/** The damage each of a player's Cookies could do to one target with one attack each, biggest first, within the energy they have. `ready` counts every Cookie and every support card as active (their next turn). */
function hits(m: Match, by: Side, target: number, ready: boolean, skip = -1): number[] {
  const P = m.P(by)
  let left = ready ? P.support.length + 1 : m.active(by).length
  const best = m.cookies(by).filter((c) => c.uid !== skip && (ready || !c.rested)).map((c) => {
    let top = { d: 0, e: 0 }
    m.rl(c.uid).attacks.forEach((at, a) => { const e = energy(m.atkCosts(by, c.uid, a)); const d = m.damage(c.uid, a, target); if (d > top.d || (d === top.d && e < top.e)) top = { d, e } })
    return top
  }).sort((x, y) => y.d - x.d)
  const out: number[] = []
  for (const b of best) if (b.d > 0 && b.e <= left) { left -= b.e; out.push(b.d) }
  return out
}
/** What taking `n` cards off my deck risks, from 0 to 1: nothing while cards are left over, otherwise the Refresh that follows (a Cookie from the trash goes to the break area; with none there, the game is lost). */
function deckRisk(m: Match, p: Side, n: number): number {
  const P = m.P(p)
  if (n < P.deck.length) return 0
  if (m.cookies(p).some((k) => m.rl(k.uid).statics.some((st) => st.k === 'freeRefresh'))) return 0
  const lvs = P.trash.filter((u) => isCookie(m.def(u)) && m.def(u).lv >= 1).map((u) => m.def(u).lv)
  if (!lvs.length) return 1
  return stake(m, p, Math.min(...lvs))
}
/** What it would cost me if this Cookie of mine fainted: everything if it takes my break area to LV.10, otherwise its share of the way there. */
function stake(m: Match, p: Side, lv: number): number {
  let b = m.breakLv(p)
  // Jeff (2026-12-06, game 44): count my own position first. With the deck nearly out, the Refresh is coming and puts a Cookie from my trash in the break area,
  // so my break area already counts as that much higher (the bot put a LV.1 with 1 HP down at LV.8 with 7 cards left: that faint plus the Refresh was LV.10).
  if (W.expose && m.P(p).deck.length <= W.expose && !m.cookies(p).some((k) => m.rl(k.uid).statics.some((st) => st.k === 'freeRefresh'))) {
    const lvs = m.P(p).trash.filter((u) => isCookie(m.def(u)) && m.def(u).lv >= 1).map((u) => m.def(u).lv)
    if (lvs.length) b += Math.min(...lvs)
  }
  return b + lv >= 10 ? 1 : (lv / (10 - b)) * 0.45
}
/** How likely one of my Cookies (on the table or about to be played) is to faint before my next turn, from 0 to 1. */
function danger(m: Match, p: Side, uid: number, hp: number): number {
  const o = other(p)
  // In the opponent's own turn only their Cookies that are still active can attack; otherwise they all get a turn.
  const h = hits(m, o, uid, m.s.active !== o)
  const one = h[0] || 0
  const all = h.reduce((a, b) => a + b, 0)
  // Traps and FLIPs save a Cookie now and then; effects reach a Cookie that attacks cannot.
  if (one >= hp) return 0.8
  if (all >= hp) return 0.55
  if (all + 2 >= hp) return 0.2
  return 0.06
}

/** Which rule decided the last score (for the review page: "why this move"). The text is the rule's own comment in this file. */
let whyNow = ''
const say = (v: number, why: string) => { whyNow = why; return v }
/** Every option's score by the rules and the rule that decided it, best first. */
export function explainChoice(m: Match): { i: number; score: number; why: string }[] {
  return m.req!.opts.map((x, i) => { whyNow = ''; const s = score(m, x, i); return { i, score: s, why: whyNow } }).sort((a, b) => b.score - a.score)
}
/** The Normal player's score for one option. The highest score is played. */
function score(m: Match, x: Opt, i: number): number {
  const r = m.req!
  const p = r.p
  const P = m.P(p)
  const o = other(p)
  switch (r.kind) {
    case 'mulligan': {
      // Jeff (review, 2026-12-07): redraw a hand with too many FLIP cards (3 or more) or no good opening Cookie (a LV.1 or LV.2 that is not a FLIP card).
      const flips = P.hand.filter((u) => m.def(u).type === 'FLIP').length
      const opener = P.hand.some((u) => m.def(u).type === 'Cookie' && m.def(u).lv >= 1 && m.def(u).lv <= 2)
      const bad = W.mullFlip ? flips >= 3 || !opener : P.hand.filter((u) => isCookie(m.def(u))).length <= 1
      const why = bad ? `Redraw: ${!opener ? 'no good opening Cookie (a LV.1 or LV.2 that is not a FLIP card)' : `${flips} FLIP cards in hand`}.` : 'Keep: a good opening Cookie and fewer than 3 FLIP cards.'
      return say(x.t === 'keep' ? 1 : bad ? 2 : 0, why)
    }
    case 'start': { const d = m.def(x.uid!); return say(d.hp * 2 - d.lv * W.startLv - (d.type === 'FLIP' ? W.flipBody : 0) - (d.lv >= 3 ? W.startBig : 0), 'Rulebook: the first Cookie is a LV.1 or LV.2 with high HP; a FLIP card before a LV.3; a LV.3 is the worst start.') }
    // Jeff (review, 2026-12-07): the Cookie placed in the break area on a Refresh is almost always a LV.1; a higher level only when aiming at a break-area number.
    case 'refresh': {
      if (!W.refreshLow || x.uid == null) return say(0, 'No rule for this choice.')
      const d = m.def(x.uid)
      return say(10 - d.lv * 3 - (m.breakLv(p) + d.lv >= 10 ? 100 : 0) - (d.type === 'FLIP' ? 0.5 : 0), d.lv <= 1 ? 'Refresh: a LV.1 goes to the break area (almost always, Jeff).' : 'Refresh: the lowest level available goes to the break area.')
    }
    // Jeff 2026-12-06: with only a LV.3 and FLIP cards to start with, the FLIP card is the smaller commitment (it can be tucked later); a LV.3 on turn 1 is the worst start.
    case 'support': {
      if (x.t === 'none') return say(P.support.length >= W.supMax ? 6 : 0, 'Placing nothing only with a full support area.')
      // The first color placed should be the color the Cookies in hand attack with.
      const d = m.def(x.uid!)
      const wanted = P.hand.filter((u) => isCookie(m.def(u)) && m.def(u).color === d.color).length
      // In a deck that plays Cookies out of the support area, the Cookies that do something when played from there belong in it.
      // Shadowing Jeff: one LV.3 waiting in the support area to be played from there is enough (Choco Drizzle Cookie: 7 of 13 with none there, 0 of 13 with one there).
      // It is not the first card to go there either (he starts with a LV.2 or a FLIP card: 2 of 2).
      const there = P.support.some((v) => m.def(v.uid).name === d.name)
      const star = playsFromSupport(m, p) && supportStar(m, x.uid!)
      const waits = W.supOne && d.lv >= 3 && star && (there || P.support.length < 1) ? W.supOne : 0
      // A smaller one of those goes there while none is waiting (8 of 12) or with a second copy in hand (7 of 8); the last copy in hand mostly stays there when one is already waiting.
      const last = W.supOne && star && d.lv <= 2 && there && P.hand.filter((u) => m.def(u).name === d.name).length < 2
      // Rulebook: a second Stage is the first card to discard. It stays in hand for that; it is not support (in game 6 Jeff held it for six turns).
      // Jeff (2026-12-07): a FLIP card with 3 HP that hits for 3 (Shine Muscat Cookie) is a body for the most dire turns. It is not put in the support area
      // (it can still be the card discarded, as he often does).
      const bigFlip = W.flipBig && d.type === 'FLIP' && d.hp >= 3 && Math.max(0, ...m.rl(x.uid!).attacks.map((at) => at.dmg)) >= 3 ? W.flipBig : 0
      const spare = W.supOne && d.type === 'Stage' && P.stage && P.hand.filter((u) => m.def(u).type === 'Stage').length < 2 ? 6 : 0
      // Jeff (reviews, 2026-12-07): a second copy in hand goes first ("I already have 2 Strawberry Crepe in hand"); a card whose effect needs more support cards
      // than I have is fine to let go for now (Beautiful Harmony at 7); an Item like Ancient Healer's Gaze is rarely played late, so late it is support;
      // the only copy of a LV.3 finisher stays in hand ("Mystic Flour is one of the best game enders, so we keep").
      const copies = P.hand.filter((u) => m.def(u).name === d.name).length
      const needs = Number(/if there are (\d+) cards or more in your support area/i.exec(d.text)?.[1] ?? 0)
      const dup = W.supDup && copies >= 2 ? W.supDup : 0
      const later = W.supLater && needs > P.support.length + 1 ? W.supLater : 0
      const late = W.supLate && d.type === 'Item' && P.support.length >= 6 ? W.supLate : 0
      const finisher = W.supDup && d.lv >= 3 && copies === 1 && !star ? W.supDup : 0
      const why = [dup && 'a second copy is in hand', later && `its effect needs ${needs} support cards, so it can go for now`, late && 'an Item like this is rarely played this late', finisher && '', spare && '', bigFlip && ''].filter(Boolean)
      const base = 10 - keep(m, p, x.uid!) + (P.support.length < 3 ? wanted * 0.5 : 0) + (star && !last ? W.supFrom : 0) - waits - spare - bigFlip + dup + later + late - finisher
      return say(base, why.length ? `Support: ${d.name}, because ${why.join(', ')}.` : star && !last ? `Support: ${d.name} does something when played from the support area, so it waits there.` : `Support: ${d.name} is the card least worth keeping in hand (finishers, a second Stage and big FLIP cards stay in hand).`)
    }
    case 'main': {
      if (x.t === 'end') return say(0, 'Ending the turn is the baseline: any move must score above it to be played.')
      if (x.t === 'play') {
        // A Cookie that moves another of my Cookies to the support area when it is played comes after that Cookie has attacked.
        const tk = tucks(m, x.uid!) ? m.rl(x.uid!).onPlay.find((q) => !q.from) : undefined
        if (tk && m.active(p).length >= energy(tk.costs) && saveNow(m, p, energy(tk.costs))) return say(55, 'A Cookie that moves another of my Cookies to the support area when it is played comes after that Cookie has attacked.')
        if (W.tuckLate && tucks(m, x.uid!) && r.opts.some((y, j) => y.t === 'attack' && score(m, y, j) > 0) && (!W.tuckKill || m.cookies(p).some((c) => m.def(c.uid).lv === 2 && c.hp.length < m.def(c.uid).hp))) return say(8, 'A Cookie that moves another Cookie to the support area comes after the Cookies already out have attacked.')
        // Learned from Jeff's recorded games, for every deck: a second Cookie comes down when it has work to do this turn, not to fill the table.
        // One Cookie on the table is one target; the others are safer in hand, and the place stays free for effects that bring a Cookie in.
        // The free place belongs to the Cookie my Stage can bring out of the support area this turn.
        if (W.enginePlay && m.cookies(p).length >= 1 && engineReady(m, p, true) && !tucks(m, x.uid!)) return say(-1, 'Learned from Jeff\'s recorded games, for every deck: a second Cookie comes down when it has work to do this turn, not to fill the table. One Cookie on the table is one target; the others are safer in hand, and the place stays free for effects that bring a Cookie in. The free place belongs to the Cookie my Stage can bring out of the support area this turn.')
        // Rulebook: a Cookie whose skill trashes itself to bring one out of the support area is another Stage. It comes down next to a Cookie when its skill can be used at once
        // and a Cookie waiting in the support area has work (Jeff: Truffle Cookie, 3 times, each for a second Cookie brought out in the same turn).
        if (W.legStage && m.cookies(p).length === 1 && !twoDeck(m, p) && legStage(m, x.uid!)) {
          const ab = m.rl(x.uid!).skills.find((q) => /"k":"trashThis"/.test(JSON.stringify(q)))!
          const rv = findRevive(ab.steps)
          const open = ab.steps.every((st) => st.k !== 'if' || m.holds(st.c, { p, self: x.uid!, sel: [] })) && m.active(p).length >= energy(ab.costs)
          return say(open && rv && P.support.some((sv) => m.fits(sv.uid, rv.f) && bringWork(m, p, sv.uid, energy(ab.costs))) ? 20 : -1, 'Rulebook: a Cookie whose skill trashes itself to bring one out of the support area is another Stage. It comes down next to a Cookie when its skill can be used at once and a Cookie waiting in the support area has work (Jeff: Truffle Cookie, 3 times, each for a second Cookie brought out in the same turn).')
        }
        // Jeff (review): a Cookie whose skill draws comes down next to my Cookie to use that skill at once ("Crepe for draw").
        if (W.skillWork && m.cookies(p).length === 1 && !twoDeck(m, p) && m.s.turn > 1 && !r.opts.some((y, j) => y.t === 'attack' && score(m, y, j) > 0)) {
          const on = m.rl(x.uid!).onPlay.find((q) => !q.from)
          const sk = m.rl(x.uid!).skills.find((q) => /"k":"draw"/.test(JSON.stringify(q.steps)) && !/"k":"trashThis"/.test(JSON.stringify(q)) && energy(q.costs) + (on ? energy(on.costs) : 0) <= m.active(p).length)
          // Its draw has to really happen (Strawberry Crepe draws with 6 cards or fewer in hand), and no Cookie already out can draw instead.
          const works = sk && sk.steps.every((st) => st.k !== 'if' || m.holds(st.c, { p, self: x.uid!, sel: [] }))
          const already = m.cookies(p).some((c) => m.rl(c.uid).skills.some((q) => /"k":"draw"/.test(JSON.stringify(q.steps)) && !/"k":"trashThis"/.test(JSON.stringify(q))))
          if (sk && works && !already && P.support.length <= W.swapSup && m.canPay(sk.costs.filter((c) => c.k !== 'energy'), { p, self: x.uid!, sel: [] })) return say(W.playBase - 10, 'A Cookie whose skill draws comes down to use that skill at once (Jeff: "Crepe for draw").')
        }
        // In such a deck the Cookies that come down from hand next to another are the ones that move it to the support area (Jeff: Moon Rabbit Cookie 9 of 15 plays from hand).
        if (W.loopHand && m.cookies(p).length >= 1 && playsFromSupport(m, p) && !tucks(m, x.uid!)) return say(-1, 'In such a deck the Cookies that come down from hand next to another are the ones that move it to the support area (Jeff: Moon Rabbit Cookie 9 of 15 plays from hand).')
        if (W.solo && m.cookies(p).length >= 1 && !twoDeck(m, p)) {
          // First let the Cookies already there attack.
          if (r.opts.some((y, j) => y.t === 'attack' && score(m, y, j) > 0)) return say(8, 'First let the Cookies already there attack.')
          const ab = m.rl(x.uid!).onPlay.find((q) => !q.from)
          if (tucks(m, x.uid!)) {
            // It moves one of my Cookies to the support area, which also gives that Cookie fresh HP cards when it comes back: worth it for one that has attacked or is hurt.
            const paid = m.active(p).length >= energy(ab!.costs)
            // Shadowing Jeff: it comes down for a hurt Cookie. With a full-HP Cookie that has attacked he never plays it (0 of 7).
            // A LV.1 is not worth the move (Jeff: "just a level 1, so it won't hurt as much").
            const use = m.cookies(p).some((c) => (W.tuckKill ? m.def(c.uid).lv === 2 : m.def(c.uid).lv <= 2) && (W.saveFirst ? c.hp.length < m.def(c.uid).hp : c.rested || c.hp.length < m.def(c.uid).hp))
            // Jeff (reviews): it also comes down when its own attack, after its On Play cost, faints a Cookie: the kill with the least resources, and the turn still ends with one Cookie.
            const left = m.active(p).length - energy(ab!.costs)
            const kill = W.tuckKill && m.s.turn > 1 && m.rl(x.uid!).attacks.some((at, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= left && m.cookies(o).some((c) => at.dmg >= c.hp.length))
            if (paid && kill) return say(32, 'It moves my Cookie to the support area and its own attack faints one of theirs: the kill with the least resources, ending the turn with one Cookie (Jeff).')
            return say(paid && use ? 30 : -1, paid && use ? 'It moves my hurt Cookie to the support area (fresh HP when it comes back).' : 'It would move a Cookie that is not hurt: not worth it.')
          }
          const left = m.active(p).length - (ab ? energy(ab.costs) : 0)
          const canHit = m.s.turn > 1 && m.rl(x.uid!).attacks.some((_, a) => energy(m.atkCosts(p, x.uid!, a)) <= left)
          // A Cookie whose On Play effect is worth its cost is also work done.
          const fx = ab && m.canPay(ab.costs, { p, self: x.uid!, sel: [] }) ? worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs, m, p, x.uid!) : 0
          // Jeff (review): a Cookie whose skill draws comes down to use that skill at once ("Crepe for draw").
          const sk = W.skillWork ? m.rl(x.uid!).skills.find((q) => /"k":"draw"/.test(JSON.stringify(q.steps)) && energy(q.costs) + (ab ? energy(ab.costs) : 0) <= m.active(p).length && !q.costs.some((c) => c.k === 'trashThis')) : undefined
          if (sk && m.s.turn > 1) return say(W.playBase - 10, 'A Cookie whose skill draws comes down to use that skill at once (Jeff: "Crepe for draw").')
          if (!canHit && fx < W.soloFx) return say(-1, 'A Cookie whose On Play effect is worth its cost is also work done.')
        }
        const d = m.def(x.uid!)
        if (W.lastBig && !m.cookies(p).length && m.breakLv(p) >= 8) return say(500 + d.hp * 10 + d.lv, 'Jeff: with my last Cookie gone at LV.8 or more, the next one down is the biggest body, not a LV.1 as bait.')
        const risk = danger(m, p, x.uid!, d.hp) * stake(m, p, d.lv)
        // With no Cookie at all there is no choice; otherwise a Cookie that would likely hand over the game stays in hand.
        // Jeff: a FLIP card is not a real Cookie. It has less HP than other Cookies of its level, so it gives up its level too easily. Other Cookies come first, and the smallest ones stay in hand.
        const flip = d.type === 'FLIP' ? W.flipBody : 0
        // Rulebook: a FLIP card comes down next to a Cookie only when it can be moved to the support area the same turn (a Cookie in the battle area whose attack does that), or to end the game.
        if (flip && W.flipStrict && !needsBodies(m, p) && m.cookies(p).length && !m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => /"k":"toSupport"/.test(JSON.stringify(at.then)))) && m.breakLv(o) < 8) return say(-1, 'Rulebook: a FLIP card comes down next to a Cookie only when it can be moved to the support area the same turn (a Cookie in the battle area whose attack does that), or to end the game.')
        return say((m.cookies(p).length ? W.playBase : 500) + d.hp * 2 - d.lv - risk * W.riskPlay - (m.cookies(p).length ? deckRisk(m, p, d.hp) * W.deckOut : 0) - flip, 'A Cookie from hand: worth its HP and level, minus the chance it faints and hands over levels, minus the risk of emptying my deck.')
      }
      if (x.t === 'extra') {
        // Jeff (review): an Extra Deck Cookie that cannot attack this turn and does nothing when it comes out would just stand there.
        if (W.extraIdle) {
          const can = m.s.turn > 1 && m.rl(x.uid!).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= m.active(p).length)
          if (!can && !m.rl(x.uid!).onPlay.length) return say(-1, 'It cannot attack this turn and does nothing when it comes out: it would just stand there (Jeff).')
        }
        // Shadowing Jeff: an Extra Deck Cookie next to another Cookie is one more body. It comes out when it can attack this turn and be moved to the support area afterwards
        // (a Cookie in the battle area whose attack does that, with the energy for both), or at once in a deck that wants two Cookies.
        if (W.loopWork && m.cookies(p).length >= 1 && !twoDeck(m, p)) {
          const mine = Math.min(...m.rl(x.uid!).attacks.map((_, a2) => energy(m.atkCosts(p, x.uid!, a2))))
          const mover = m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at, a2) => /"k":"toSupport"/.test(JSON.stringify(at.then)) && energy(m.atkCosts(p, c.uid, a2)) + mine <= m.active(p).length))
          if (!mover && m.breakLv(o) < 7) return say(-1, 'Shadowing Jeff: an Extra Deck Cookie next to another Cookie is one more body. It comes out when it can attack this turn and be moved to the support area afterwards (a Cookie in the battle area whose attack does that, with the energy for both), or at once in a deck that wants two Cookies.')
        }
        return say(70, 'An Extra Deck Cookie that can come out and do work is played.')
      }
      if (x.t === 'awaken') return say(75, 'Awakening a Cookie is almost always worth it.')
      if (x.t === 'brkPlay') return say(65, 'Playing a Cookie from the break area is a free body.')
      if (x.t === 'brkSwap') return say(4, 'Swapping with the break area is a small gain.')
      if (x.t === 'stage') return say(P.stage ? -5 : playsFromSupport(m, p) ? 80 : 40, 'A Stage early (turns 1 to 4), above all in a deck that plays Cookies from the support area; never a second Stage over the first.')
      if (x.t === 'item' || x.t === 'skill') {
        const ab = x.t === 'item' ? m.rl(x.uid!).play! : m.rl(x.uid!).skills[x.a!]
        let v = worth(m, p, ab.steps, energy(ab.costs), x.uid!) * W.fx - price(ab.costs, m, p, x.uid!)
        // A support card paid and a support card gained is a swap, not a loss, and the card drawn on top is profit. Jeff uses such skills (Strawberry Crepe Cookie) in the early turns,
        // while the support area is still being built; later the energy is for attacks.
        if (W.swapSup && P.support.length <= W.swapSup && ab.costs.some((c) => c.k === 'trashSupport') && ab.steps.some((st) => st.k === 'deckToSupport' || (st.k === 'if' && st.steps.some((y) => y.k === 'deckToSupport')))) v += 12
        if (v <= 0) return say(-5, 'A support card paid and a support card gained is a swap, not a loss, and the card drawn on top is profit. Jeff uses such skills (Strawberry Crepe Cookie) in the early turns, while the support area is still being built; later the energy is for attacks.')
        // Boosts go before the attack they help; everything else waits until the attacks are done, so it never takes their energy.
        // An effect that brings a Cookie into the battle area also goes first: that Cookie can still attack this turn.
        // An effect that brings a Cookie into the battle area: after the Cookies already there have attacked (the new one may move them out), and before the turn ends, so it can still attack.
        // Jeff (review): a Cookie that will likely faint next turn uses its skill that takes it off the table first ("Truffle was 1 HP left and will die next turn for sure, so I tucked it first").
        if (W.legSave && x.t === 'skill' && m.s.active === p && /"k":"trashThis"/.test(JSON.stringify(ab)) && m.find(x.uid!) && v > 0) {
          const me = m.find(x.uid!)!.c
          if (danger(m, p, x.uid!, me.hp.length) >= 0.55) return say(125, 'This Cookie will likely faint next turn: use its skill that takes it off the table first (Jeff: Truffle at 1 HP).')
        }
        // Jeff (review): drawing comes before attacking ("drawing for Crepe first is important, then we can attack if that is the best move after").
        if (W.drawFirst && x.t === 'skill' && /"k":"draw"/.test(JSON.stringify(ab.steps)) && !/"k":"trashThis"/.test(JSON.stringify(ab)) && !findRevive(ab.steps) && r.opts.some((y) => y.t === 'attack')) return say(47 + Math.min(v, 6), 'Draw first: the cards drawn can change the best attack (Jeff).')
        const leaves = W.legStage > 0 && legStage(m, x.uid!) && /"k":"trashThis"/.test(JSON.stringify(ab))
        const brings = W.bringFirst && JSON.stringify(ab.steps).match(/"k":"(revive|playShown|extraPlay)"/) && m.cookies(p).length - (leaves ? 1 : 0) < 2
        if (brings && W.loopWork && m.cookies(p).length >= 1 && !twoDeck(m, p)) {
          // Shadowing Jeff: a Cookie is brought out next to another only when it has work this turn. He ends the turn instead 17 times where the bot brought one out to stand there.
          const rv = W.takeWork ? findRevive(ab.steps) : (ab.steps.find((st) => st.k === 'revive' && st.from === 'support') as Extract<Step, { k: 'revive' }> | undefined)
          const cost = energy(ab.costs)
          const can = !rv || P.support.some((sv) => m.fits(sv.uid, rv.f) && (W.takeWork ? bringWork(m, p, sv.uid, cost) : m.s.turn > 1 && m.rl(sv.uid).attacks.some((_, a2) => energy(m.atkCosts(p, sv.uid, a2)) <= m.active(p).length - cost - (sv.rested ? 0 : 1))))
          if (!can) return say(-5, 'Shadowing Jeff: a Cookie is brought out next to another only when it has work this turn. He ends the turn instead 17 times where the bot brought one out to stand there.')
        }
        // Moving a badly hurt Cookie to safety comes before its attack when the energy does not stretch to both: an Item or skill that moves it,
        // or the Stage bringing out a Cookie that moves it and can attack in its place.
        const movesMine = ab.steps.some((st, k) => st.k === 'toSupport' && st.t === 'that' && ab.steps[k - 1]?.k === 'select' && (ab.steps[k - 1] as Extract<Step, { k: 'select' }>).sel.who === 'you')
        if (movesMine && v > 0 && saveNow(m, p, energy(ab.costs))) return say(50 + Math.min(v, 6), 'Moving a badly hurt Cookie to safety comes before its attack when the energy does not stretch to both: an Item or skill that moves it, or the Stage bringing out a Cookie that moves it and can attack in its place.')
        if (brings && m.cookies(p).length === 1 && !twoDeck(m, p)) {
          const rv = findRevive(ab.steps)
          const cost = energy(ab.costs)
          const swap = rv && P.support.some((sv) => m.fits(sv.uid, rv.f) && m.rl(sv.uid).onPlay.some((q) => q.from === 'support' && q.steps.some((st) => st.k === 'toSupport' && st.t === 'that'))
            && m.rl(sv.uid).attacks.some((_, a2) => energy(m.atkCosts(p, sv.uid, a2)) <= m.active(p).length - cost - (sv.rested ? 0 : 1)) && saveNow(m, p, cost + Math.min(...m.rl(sv.uid).attacks.map((_, a2) => energy(m.atkCosts(p, sv.uid, a2)))) + (sv.rested ? 0 : 1)))
          if (swap) return say(50 + Math.min(v, 6), 'Bring a Cookie out of the support area that moves my badly hurt Cookie to safety and attacks in its place.')
        }
        if (brings) return say(9 + Math.min(v, 6), 'An effect that brings a Cookie into the battle area, used after the Cookies already out have attacked, so the new one can still attack.')
        return say(ab.steps.some((st) => st.k === 'atk' && st.n > 0) ? 45 + v : 3 + Math.min(v, 6), 'An effect worth more than its cost: a boost goes before the attack it helps, anything else after the attacks.')
      }
      if (x.t === 'attack') {
        const t = m.find(x.target!)!
        const dmg = m.damage(x.uid!, x.a!, x.target!)
        if (dmg <= 0) return say(-10, 'An attack that does no damage is not made.')
        const lv = m.def(x.target!).lv
        const kills = dmg >= t.c.hp.length
        // A faint is worth its level; a faint that ends the game is worth everything.
        // What the attack does afterwards counts too, above all when it would empty my own deck.
        const then = m.rl(x.uid!).attacks[x.a!].then
        const after = then.length ? worth(m, p, then, energy(m.atkCosts(p, x.uid!, x.a!)), x.uid!) : 0
        const extra = after < -20 ? after : after * W.then
        if (kills) return say((m.breakLv(o) + lv >= 10 ? 1000 : 100) + lv * W.lvKill - costOf(m, x.uid!, x.a!) + (m.breakLv(o) + lv >= 10 ? 0 : extra), 'A faint is worth its level; a faint that ends the game is worth everything. What the attack does afterwards counts too, above all when it would empty my own deck.')
        // Two attacks on the same Cookie: damage that my other Cookies can finish this turn is worth part of the faint.
        const rest = hits(m, p, x.target!, false, x.uid!).reduce((a, b) => a + b, 0)
        const finish = dmg + rest >= t.c.hp.length ? ((m.breakLv(o) + lv >= 10 ? 300 : 60) + lv * W.lvKill) * W.focus : 0
        // All out, or keep energy for a Trap? An attack that only chips away is worth less when it would leave a Trap in hand unpayable while one of my Cookies is in real danger.
        let hold = 0
        if (W.endHold) {
          const after = m.active(p).length - energy(m.atkCosts(p, x.uid!, x.a!))
          const traps = P.hand.filter((u) => m.def(u).type === 'Trap').map((u) => energy(m.playCosts(p, u)))
          if (traps.length && Math.min(...traps) > after && Math.min(...traps) <= m.active(p).length) hold = Math.max(0, ...m.cookies(p).map((c) => danger(m, p, c.uid, c.hp.length) * stake(m, p, m.def(c.uid).lv))) * W.endHold * 40
        }
        // An attack that can afterwards move one of my small Cookies to the support area goes last, so that Cookie attacks first.
        let wait = 0
        if (W.tuckSmart && /"k":"toSupport"/.test(JSON.stringify(then))) {
          const mineCost = energy(m.atkCosts(p, x.uid!, x.a!))
          if (m.cookies(p).some((c) => c.uid !== x.uid && !c.rested && m.def(c.uid).lv <= 2 && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + mineCost <= m.active(p).length))) wait = 40
        }
        // Jeff (reviews): "2 support for 1 damage with no Then effect is a bad move", and a 1-damage attack is not worth the energy a Trap in hand needs ("end turn just in case they have a big play, I have my traps").
        if (W.chipAtk && !finish && !then.length) {
          const cost = energy(m.atkCosts(p, x.uid!, x.a!))
          if (cost >= dmg * 2) return say(-2, `${cost} support for ${dmg} damage with no Then effect and no faint: a bad trade, keep the energy (Jeff).`)
          const traps = P.hand.filter((u) => m.def(u).type === 'Trap').map((u) => energy(m.playCosts(p, u)))
          if (dmg <= 1 && traps.length && Math.min(...traps) <= m.active(p).length) return say(-2, 'A 1-damage attack with no faint is not worth the energy the Traps in hand need: keep it for them (Jeff: "end turn just in case they have a big play, I have my Traps").')
        }
        return say(10 + dmg * W.dmg - t.c.hp.length - costOf(m, x.uid!, x.a!) * W.atkCost + finish - hold + extra - wait, 'An attack that can afterwards move one of my small Cookies to the support area goes last, so that Cookie attacks first.')
      }
      return say(1, 'Any other move scores just above ending the turn.')
    }
    case 'trap': {
      const f = m.fight!
      const t = m.find(f.target)
      if (!t) return say(x.t === 'none' ? 1 : 0, 'The attacked Cookie is gone: no Trap needed.')
      const att = m.find(f.att)!
      const dmg = Math.max(...m.rl(f.att).attacks.map((_, a) => (att ? m.damage(f.att, a, f.target) : 0)))
      const dies = dmg >= t.c.hp.length
      if (x.t === 'none') return say(10, 'Not using a Trap is the baseline: a Trap must save the Cookie or enough HP to be used.')
      if (x.t === 'react') { const ab = m.rl(x.uid!).onAttacked[x.a!]; const v = worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs, m, p, x.uid!); return dies ? 22 + v : v > 3 ? 11 : 0 }
      if (x.t === 'block') { const b = m.find(x.uid!)!; return dies && b.c.hp.length > dmg ? 30 + m.def(f.target).lv * 5 : 0 }
      // A Trap that takes damage off: worth it when it saves the Cookie, or for the HP cards it keeps. The energy is free in the opponent's turn.
      const off = Math.min(dmg, cut(m, p, m.rl(x.uid!).play?.steps ?? []))
      if (dies) return say(off > 0 && dmg - off >= t.c.hp.length ? 3 : W.trapDies + m.def(f.target).lv * 5, 'A Trap that takes damage off: worth it when it saves the Cookie, or for the HP cards it keeps. The energy is free in the opponent\'s turn.')
      // Jeff (review): a Trap that takes off more than the attack does is wasted on it; it is kept for a bigger attack ("-2 on a 1-damage attack is a waste").
      const full = cut(m, p, m.rl(x.uid!).play?.steps ?? [])
      const waste = W.trapWaste && full > dmg ? (full - dmg) * W.trapWaste : 0
      if (W.trapWaste && dmg <= 1) return say(6, 'A 1-damage attack that cannot faint is not worth a Trap: keep it for a bigger attack (Jeff).')
      return say(4 + off * W.trapSave - waste, waste ? `It takes off ${full} from a ${dmg}-damage attack: wasted, kept for a bigger attack (Jeff).` : 'A Trap that does not save the Cookie is worth the HP cards it keeps.')
    }
    case 'flip': {
      if (x.t !== 'yes') return say(0, 'Saying no is the baseline.')
      const fl = m.rl(x.uid!).flip!
      // A FLIP whose condition is not met does nothing: skipped (Jeff skips the draw FLIP with a full hand, 12 of 16).
      if (W.flipIdle && fl.steps.length && fl.steps.every((st) => st.k === 'if' && !m.holds(st.c, { p, self: x.uid!, sel: [] }))) return say(-1, 'A FLIP whose condition is not met does nothing: skipped (Jeff skips the draw FLIP with a full hand, 12 of 16).')
      if (!fl.costs.length) return say(5, 'A FLIP with no cost is always used.')
      // Jeff (review): a FLIP that costs a discard to add HP is skipped when my Cookies are not in danger this turn ("Truffle won't die this turn; it would be a waste of a card").
      // His recorded games: he does pay it for his LV.2 Cookies (12 times), so this is for a LV.1, which gives up little and is moved out soon anyway.
      if (W.flipSafe && fl.costs.some((c) => c.k === 'discard') && m.s.active !== p && (m.fight && m.find(m.fight.target)?.p === p ? [m.find(m.fight.target)!.c] : m.cookies(p)).every((c) => m.def(c.uid).lv <= 1 && danger(m, p, c.uid, c.hp.length) < 0.55) && !/draw/i.test(JSON.stringify(fl.steps))) return say(-1, 'My Cookie is a LV.1 that will not faint this turn: a discard for +HP would be a wasted card (Jeff).')
      if (P.hand.length <= 1 && fl.costs.some((c) => c.k === 'discard')) return say(-1, 'A FLIP that costs a discard is not used with one card or none in hand.')
      return say(worth(m, p, fl.steps, 0, x.uid!) - price(fl.costs, m, p, x.uid!) * W.flipCost + 0.5, 'A FLIP with a cost is used when what it does is worth more than what it costs.')
    }
    case 'optional': {
      const of = m.offer
      if (x.t !== 'yes') return say(0, 'Saying no is the baseline.')
      if (!of) return say(5, 'A free extra effect is taken.')
      if (idleChip(m, p, of.costs, of.steps)) return say(-1, 'Jeff: an extra cost paid only for damage is skipped when the damage faints nothing.')
      const leaves = W.legStage > 0 && of.costs.some((c) => c.k === 'trashThis') && !!findRevive(of.steps)
      if (leaves) freed++
      const v = worth(m, p, of.steps, energy(of.costs), x.uid ?? -1) + (leaves ? 8 : 0) - price(of.costs, m, p, x.uid ?? -1)
      if (leaves) freed--
      return say(v - 0.05, 'An extra effect is paid for when what it does is worth more than its cost.')
    }
    case 'mode': return m.modes?.[i] ? worth(m, p, m.modes[i], 0) : -i
    case 'draw': {
      // Count the deck: taking its last card means a Refresh, and a Refresh puts a Cookie from the trash in the break area.
      const n = r.opts.length - 1 - i
      const mine = /your deck/.test(r.text) && !/opponent's deck/.test(r.text)
      if (mine && n > 0 && n >= P.deck.length) {
        if (m.cookies(p).some((k) => m.rl(k.uid).statics.some((st) => st.k === 'freeRefresh'))) return say(-i, 'Count the deck: taking its last card means a Refresh, and a Refresh puts a Cookie from the trash in the break area.')
        const lvs = P.trash.filter((u) => isCookie(m.def(u)) && m.def(u).lv >= 1).map((u) => m.def(u).lv)
        if (!lvs.length || m.breakLv(p) + Math.min(...lvs) >= 10) return say(-100 - n, 'Drawing the last card of my deck would force a Refresh that loses the game.')
        return say(-i - (stake(m, p, Math.min(...lvs)) * W.refresh), 'Drawing the last card of my deck forces a Refresh: weighed by the levels it would put in my break area.')
      }
      return say(-i, 'Draw as many as allowed while the deck has cards left.')
    }
    case 'replace': {
      // A Cookie in the battle area can attack, and takes hits that would otherwise all land on the other one. It is also one more Cookie that can faint.
      if (x.t === 'none') {
        if (!m.cookies(p).length) return say(-1000, 'A Cookie in the battle area can attack, and takes hits that would otherwise all land on the other one. It is also one more Cookie that can faint.')
        // With a Stage that brings a Cookie out of the support area and one waiting there, the empty place is kept for it:
        // that Cookie costs no card from hand, comes in with its effect, and can attack the turn it arrives.
        if (W.engine && engineReady(m, p, false)) return say(W.engine, 'With a Stage that brings a Cookie out of the support area and one waiting there, the empty place is kept for it: that Cookie costs no card from hand, comes in with its effect, and can attack the turn it arrives.')
        // Seen in 6 of Jeff's Arena Green wins (he ended 47 of 52 turns with one Cookie and left the place empty 33 of 38 times in his own turn):
        // a deck that plays Cookies out of the support area keeps the second place for them.
        if (W.loopHold && playsFromSupport(m, p)) return say(W.loopHold, 'Seen in 6 of Jeff\'s Arena Green wins (he ended 47 of 52 turns with one Cookie and left the place empty 33 of 38 times in his own turn): a deck that plays Cookies out of the support area keeps the second place for them.')
        // In the opponent's turn a second Cookie is only one more target (the lesson from Jeff's games, as for playing from hand).
        // Rulebook: with a Cookie still out, a fainted one is almost never replaced right away (Yellow decks aside); the better play shows on my own turn.
        // In my own turn the place I just emptied stays empty too, unless a Cookie in hand scores higher than this.
        // Red decks keep filling the table: there, holding back from hand measured better (54% of 2,000 mirror games), holding back a replacement was not tried.
        // Not yet for decks that play Cookies out of the support area: until the bot can run their whole loop, one Cookie only costs it its second attacker (28% of 4,000 Arena Green mirrors).
        if (W.soloReplace && !twoDeck(m, p) && !playsFromSupport(m, p) && deckColor(m, p) !== 'Red' && (m.s.active === p || deckColor(m, p) !== 'Yellow')) return say(W.soloReplace, 'In the opponent\'s turn a second Cookie is only one more target (the lesson from Jeff\'s games, as for playing from hand). Rulebook: with a Cookie still out, a fainted one is almost never replaced right away (Yellow decks aside); the better play shows on my own turn. In my own turn the place I just emptied stays empty too, unless a Cookie in hand scores higher than this. Red decks keep filling the table: there, holding back from hand measured better (54% of 2,000 mirror games), holding back a replacement was not tried. Not yet for decks that play Cookies out of the support area: until the bot can run their whole loop, one Cookie only costs it its second attacker (28% of 4,000 Arena Green mirrors).')
        return say(0, 'A fainted Cookie is replaced when no rule says to leave the place empty.')
      }
      const d = m.def(x.uid!)
      // Jeff (review): with the opponent out of active support (no Traps, no heals), the replacement that can faint one of theirs next turn comes down
      // ("Sting Durian can attack Choco Drizzle to kill it without the fear of heal FLIPs, and we can tuck it next turn").
      if (W.repKill && m.s.active !== p && m.active(o).length === 0) {
        // The kill is surer with damage to spare (a +1 HP FLIP cannot save it), cheaper with a cheap attack, and a low level Cookie can be moved back next turn.
        let best = -Infinity
        m.rl(x.uid!).attacks.forEach((at, a2) => { const c = m.cookies(o).filter((k) => at.dmg >= k.hp.length); if (c.length) best = Math.max(best, 40 + (c.some((k) => at.dmg > k.hp.length) ? 5 : 0) - energy(m.atkCosts(p, x.uid!, a2)) * 2 - d.lv * 2) })
        if (best > -Infinity) return say(best, 'They have no active support left: this one faints their Cookie next turn with no Trap or heal to stop it, with damage to spare, a cheap attack, and a low level to move back later (Jeff).')
      }
      // Jeff (2026-12-07): my last Cookie gone at LV.8 or more, the next one down is the biggest body, not a LV.1 as bait.
      if (W.lastBig && !m.cookies(p).length && m.breakLv(p) >= 8) return say(500 + d.hp * 10 + d.lv, 'Jeff (2026-12-07): my last Cookie gone at LV.8 or more, the next one down is the biggest body, not a LV.1 as bait.')
      const risk = danger(m, p, x.uid!, d.hp) * stake(m, p, d.lv)
      const hit = Math.max(0, ...m.rl(x.uid!).attacks.map((at) => at.dmg))
      // Rulebook: a LV.3 is not the Cookie that takes a fainted one's place. It cannot be tucked and gives up 3 levels. A LV.2 with high HP comes first;
      // the LV.3 only late in the game as a big body, or with nothing smaller in hand.
      if (W.bigLate && d.lv >= 3 && m.breakLv(p) < 6 && P.hand.some((u) => isCookie(m.def(u)) && m.def(u).lv <= 2)) return say(m.cookies(p).length ? -1 : 1, 'Rulebook: a LV.3 is not the Cookie that takes a fainted one\'s place. It cannot be tucked and gives up 3 levels. A LV.2 with high HP comes first; the LV.3 only late in the game as a big body, or with nothing smaller in hand.')
      // With no Cookie left and only FLIP cards and a LV.3 to choose from, the FLIP card with the most HP comes down before the LV.3.
      if (W.bigLate && d.type === 'FLIP' && !m.cookies(p).length && m.breakLv(p) < 6 && !P.hand.some((u) => m.def(u).type === 'Cookie' && m.def(u).lv <= 2)) return say(2 + d.hp, 'With no Cookie left and only FLIP cards and a LV.3 to choose from, the FLIP card with the most HP comes down before the LV.3.')
      // A FLIP card takes the place only when there is no Cookie left at all.
      if (W.flipStrict && !needsBodies(m, p) && d.type === 'FLIP' && m.cookies(p).length) return say(-1, 'A FLIP card takes the place only when there is no Cookie left at all.')
      return say(6 + hit * 2 + d.hp - risk * W.riskReplace - deckRisk(m, p, d.hp) * W.deckOut - (d.type === 'FLIP' ? W.flipBody : 0), 'The replacement: the Cookie with the most HP and damage, minus the chance it faints and hands over levels.')
    }
    case 'discard': {
      if (x.uid == null) return say(0, 'Choosing nothing is the baseline.')
      // A support card that has to go: one that is already rested, and not one that was put there to be played.
      if (/break area/.test(r.text)) return say(10 - m.def(x.uid).lv * 3 - (m.breakLv(p) + m.def(x.uid).lv >= 10 ? 100 : 0), 'A support card that has to go: one that is already rested, and not one that was put there to be played.')
      const sup = P.support.find((v) => v.uid === x.uid)
      if (sup) return say(5 + (sup.rested ? 3 : 0) + (W.rules && sup.rested && m.def(x.uid).type === 'FLIP' ? 4 : 0) - (supportStar(m, x.uid) ? 2 : 0) - m.def(x.uid).lv * 0.3 + (/hand/.test(r.text) && tucks(m, x.uid) ? 6 : 0), 'A support card that must go: a rested one first, a rested FLIP card before others, not a Cookie waiting to be played from there.')
      return say(10 - keep(m, p, x.uid), 'Discard the card least worth keeping: FLIP cards, a second Stage, extra copies; keep Cookies when there are few.')
    }
    case 'pay': {
      // Rest first the cards that are about to leave the support area anyway (Cookies waiting there to be played), so the ones that stay keep their energy.
      if (!playsFromSupport(m, p)) return say(-i * 0.01, 'Rest first the cards that are about to leave the support area anyway (Cookies waiting there to be played), so the ones that stay keep their energy.')
      return say((x.uids ?? []).reduce((n, u) => n + (isCookie(m.def(u)) ? W.restLeave * (supportStar(m, u) ? 1.5 : 1) : 0), 0) - i * 0.01, 'Rest first the cards about to leave the support area anyway.')
    }
    case 'take': {
      if (x.uid == null) return say(0.2, 'Taking nothing is the baseline.')
      const d = m.def(x.uid)
      const t = r.text
      const lvv = isCookie(d) || d.type === 'Extra' ? d.lv : 0
      if (/opponent's break area to place in their trash|in your trash to place in your break area|takes its place in the break area/.test(t)) return say(5 - lvv, 'Moving a Cookie to their trash or my break area: the lowest level.')
      if (/opponent's trash to place in their break area|from your break area in your trash/.test(t)) return say(5 + lvv, 'Moving a Cookie to their break area or out of mine: the highest level.')
      if (/play up to 1 Cookie/.test(t)) {
        // From the support area on my own turn: the Cookie that can attack right away with the energy left once it has gone from the support area.
        const sup = P.support.find((v) => v.uid === x.uid)
        const now = W.takeHit && sup && m.s.active === p && m.s.turn > 1 && m.rl(x.uid).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= m.active(p).length - (sup.rested ? 0 : 1)) ? W.takeHit : 0
        // Shadowing Jeff: next to a Cookie of mine, one is brought out of the support area only when it has work this turn; otherwise he takes none (4 of 4).
        if (W.takeWork && sup && m.s.active === p && m.cookies(p).length >= 1 && !twoDeck(m, p) && !bringWork(m, p, x.uid, 0)) return say(0.1, 'Shadowing Jeff: next to a Cookie of mine, one is brought out of the support area only when it has work this turn; otherwise he takes none (4 of 4).')
        // Rulebook: the Cookie whose effect faints one of theirs as it comes in is the one to bring (Choco Drizzle Cookie's 2 damage), and it ends the game when that faint does.
        // Not when a smaller Cookie waiting there can make a faint with its attack this turn: Jeff brings that one and keeps his loop going (5 of 7).
        const hitKill = (u: number) => { const sv = P.support.find((v) => v.uid === u); return !!sv && m.def(u).lv <= 2 && m.s.active === p && m.s.turn > 1 && m.cookies(o).some((c) => m.rl(u).attacks.some((_, a2) => energy(m.atkCosts(p, u, a2)) <= m.active(p).length - (sv.rested ? 0 : 1) && m.rl(u).attacks[a2].dmg >= c.hp.length)) }
        const kl = W.takeKill && sup ? bringKill(m, p, x.uid) : 0
        // Jeff (review): with a Trap in hand the effect kill comes first, since it costs no attack energy ("leaving us with 3 active support with a Trap in hand").
        if (kl && (m.breakLv(o) + kl >= 10 || (W.takeTrap && P.hand.some((u) => m.def(u).type === 'Trap')) || !r.opts.some((y) => y.uid != null && y.uid !== x.uid && hitKill(y.uid)))) return say((m.breakLv(o) + kl >= 10 ? 1000 : 40) + W.takeKill + kl * W.lvKill, 'Rulebook: the Cookie whose effect faints one of theirs as it comes in is the one to bring (Choco Drizzle Cookie\'s 2 damage), and it ends the game when that faint does. Not when a smaller Cookie waiting there can make a faint with its attack this turn: Jeff brings that one and keeps his loop going (5 of 7).')
        return say(4 + d.hp + lvv * W.takeLv + (supportStar(m, x.uid) && /support area/.test(t) ? 4 : 0) + now + (sup && d.lv <= 2 ? W.takeSmall : 0) - danger(m, p, x.uid, d.hp) * stake(m, p, d.lv) * W.riskReplace, 'The Cookie to bring in: most HP and level, one that can attack now, a small one that can be moved back, minus the chance it faints.')
      }
      // A Cookie back from the trash into the support area: in a deck that plays Cookies from there, the one that does something when it comes out, the biggest first.
      if (W.trashBack && /from your trash in your support area/.test(t) && playsFromSupport(m, p) && supportStar(m, x.uid)) return say(6 + lvv - i * 0.01, 'A Cookie back from the trash into the support area: in a deck that plays Cookies from there, the one that does something when it comes out, the biggest first.')
      return say(3 - i * 0.01, 'No rule prefers one card here: the first is taken.')
    }
    case 'target': {
      if (x.t === 'none') return say(0.5, 'Choosing no target is the baseline.')
      const f = m.find(x.uid!)
      if (!f) return say(0, 'That Cookie is gone.')
      const lv = m.def(x.uid!).lv
      // Moving my own Cookie off the table (to the support area, hand or deck): one that has already attacked, or one that is about to faint. Never one that still has its attack.
      const nx = m.after
      // Jeff (review): an attack-damage cut during a battle goes on the Cookie that is attacking ("most of the time you Trap the one that attacked").
      if (W.trapAtt && nx && nx.k === 'atk' && (nx as Extract<Step, { k: 'atk' }>).n < 0 && m.fight && f.p !== p) return say(x.uid === m.fight.att ? 50 : 1, x.uid === m.fight.att ? 'The cut goes on the Cookie that is attacking (Jeff).' : 'Not the attacker.')
      if (f.p === p && nx && (nx.k === 'toSupport' || nx.k === 'bounce' || nx.k === 'toDeckBottom' || nx.k === 'topOrBottom')) {
        const canHit = !f.c.rested && m.s.active === p && m.s.turn > 1 && (!W.tuckSmart || m.rl(x.uid!).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= m.active(p).length))
        const tv = (canHit ? -2 : 6) + (m.def(x.uid!).hp - f.c.hp.length) * 1.5 + danger(m, p, x.uid!, f.c.hp.length) * stake(m, p, lv) * 20
        // Once the move to the support area has been paid for, it is not thrown away by choosing nobody.
        return say(W.tuckSmart && nx.k === 'toSupport' && m.offer?.costs.length ? Math.max(1, tv) : tv, 'Once the move to the support area has been paid for, it is not thrown away by choosing nobody.')
      }
      // Harm goes to the Cookie closest to fainting, help to the one most worth saving.
      return say(f.p === p ? 5 + lv * 2 - f.c.hp.length : 5 + lv * W.tgtLv - f.c.hp.length * W.tgtHp, 'Harm goes to the Cookie closest to fainting, help to the one most worth saving.')
    }
  }
  return 0
}

export function habit(m: Match, level: Level, rnd: () => number): number {
  const opts = m.req!.opts
  if (opts.length <= 1) return 0
  // Beginner plays at random half the time; Easy misjudges a little.
  if (level === 'beginner' && rnd() < 0.5) return Math.floor(rnd() * opts.length)
  const noise = level === 'beginner' ? 30 : level === 'easy' ? 12 : 0.01
  let best = 0
  let top = -Infinity
  opts.forEach((x, i) => {
    const v = score(m, x, i) + rnd() * noise
    if (v > top) { top = v; best = i }
  })
  return best
}

export function searchGame(real: Match): SearchGame<Match> {
  const me = real.req!.p
  const shown = new Set<number>(real.req!.show ?? [])
  let bad: boolean[] | undefined
  return {
    copy: () => Match.replay(real.setup, real.answers),
    hide: (m, rnd) => {
      m.rand = rnd
      for (const side of [0, 1] as Side[]) {
        const P = m.P(side)
        const slots: { get: () => number; set: (u: number) => void }[] = []
        const list = (arr: number[]) => arr.forEach((u, i) => { if (!shown.has(u)) slots.push({ get: () => arr[i], set: (v) => { arr[i] = v } }) })
        list(P.deck)
        // HP cards are face down for both players.
        for (const c of P.battle) if (c) c.hp.forEach((h) => { if (!h.up) slots.push({ get: () => h.uid, set: (v) => { h.uid = v } }) })
        if (side !== me) list(P.hand)
        shuffleSlots(slots, rnd)
      }
    },
    // Ending the turn while a Cookie could still attack is usually a mistake (seen in Jeff's recorded games: the bot passed to keep energy for a Trap that could not save its Cookie).
    // It is still thought about, and chosen only when the sample games show it clearly ahead of the best attack.
    // The same goes for a move the habits call a mistake (a Cookie played with nothing to do, an effect that does nothing): thought about, taken only when clearly ahead.
    doubt: (c) => {
      const q = real.req!
      // Rulebook over thinking: putting a Cookie in a fainted one's place when the habits would leave it empty is doubted the same way.
      if (q.kind === 'replace' && W.doubtBad) { const none = q.opts.findIndex((o) => o.t === 'none'); return none >= 0 && c !== none && score(real, q.opts[none], none) > score(real, q.opts[c], c) }
      if (q.kind !== 'main') return false
      if (W.noPass > 0 && q.opts[c]?.t === 'end' && q.opts.some((o) => o.t === 'attack')) return true
      if (!W.doubtBad || q.opts[c]?.t === 'end') return false
      bad ??= q.opts.map((o, j) => score(real, o, j) < 0)
      return bad[c]
    },
    // Jeff (2026-12-07): "Hard thinks plus the rules." A move the rules reject is not thought about at all by Hard and Expert:
    // a Cookie in a fainted one's place that the habits would leave empty, a Cookie or FLIP card from hand with nothing to do, an effect that does nothing.
    // (In his recorded games the old Hard and Expert put a replacement down 30 of 36 times with a Cookie still out; Normal now holds all 36.)
    skip: (c) => {
      if (!W.obey) return false
      const q = real.req!
      if (q.kind === 'replace') { const none = q.opts.findIndex((o) => o.t === 'none'); return none >= 0 && c !== none && score(real, q.opts[none], none) > score(real, q.opts[c], c) }
      if (q.kind !== 'main' || q.opts[c]?.t === 'end') return false
      bad ??= q.opts.map((o, j) => score(real, o, j) < 0)
      return bad[c]
    },
    mine: (x) => !!x.req && x.req.p === me,
    open: (m) => !!m.req,
    options: (m) => m.req!.opts.length,
    answer: (m, i) => m.answer(i),
    habit: (m, rnd) => habit(m, 'normal', rnd),
    result: (m) => {
      if (m.s.winner != null) return m.s.winner === me ? 1 : 0
      const diff = m.breakLv(other(me)) - m.breakLv(me)
      return 0.5 + Math.max(-0.4, Math.min(0.4, diff * 0.05))
    },
  }
}

export function cpuChoice(m: Match, level: Level, rnd: () => number = Math.random, effort?: Effort): number {
  const n = m.req!.opts.length
  if (n <= 1) return 0
  const fav = habit(m, level === 'hard' || level === 'expert' ? 'normal' : level, rnd)
  const e = effort ?? EFFORT[level]
  if (!e) return fav
  // The hidden opening choices are not worth sample games. Which support cards to rest is settled by habit: sample games never showed a difference worth the time.
  if (m.req!.kind === 'mulligan' || m.req!.kind === 'start' || m.req!.kind === 'pay') return fav
  // Choices where Jeff's own play is matched better by the rules than by sample games (shadow test, 2026-12-07) are settled by the rules.
  const k = m.req!.kind
  if ((k === 'support' && W.hkSupport) || (k === 'discard' && W.hkDiscard) || (k === 'draw' && W.hkDraw) || (k === 'take' && W.hkTake) || (k === 'target' && W.hkTarget) || (k === 'trap' && W.hkTrap) || (k === 'optional' && W.hkOptional) || (k === 'flip' && W.hkFlip)) return fav
  const g = searchGame(m)
  // Thinking plus the rules: the rules' own choice stands unless the sample games show another one clearly ahead of it.
  if (W.trustRules) g.doubt = (c) => c !== fav
  const pick = searchChoice(g, n, fav, e, rnd)
  // A move that cannot do anything (the Stage used to bring a Cookie out with no free place in the battle area) is never taken, whatever the sample games say.
  return wasted(m, m.req!.opts[pick]) ? fav : pick
}
/** Strictly dominated: an effect whose only point is to bring a Cookie into the battle area, used with no free place there. It only rests the card. */
function wasted(m: Match, o: Opt): boolean {
  const q = m.req!
  if (q.kind !== 'main' || o.t !== 'skill' || o.uid == null) return false
  const ab = m.rl(o.uid).skills[o.a!]
  if (!ab) return false
  const brings = ab.steps.filter((st) => st.k === 'revive' || st.k === 'playShown')
  const self = ab.costs.some((c) => c.k === 'trashThis' || c.k === 'faintThis' || c.k === 'thisToBreak')
  return brings.length > 0 && m.cookies(q.p).length >= 2 && !self && ab.steps.every((st) => st.k === 'revive' || st.k === 'playShown' || st.k === 'if' || st.k === 'draw')
}
