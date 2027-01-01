// The CookieRun computer players. Built like the HORO-BEAT ones:
// Beginner, Easy and Normal play by habits (rules of thumb, below). Hard and Expert think ahead:
// they imagine the cards they cannot see, play sample games with the Normal habits for each choice,
// and pick the choice that wins most (src/sim/cr/search.ts, CookieRun's own).
import { Match, isCookie, type Opt, type Side } from './engine.js'
import { solveWin, solvedFirst, optId, solveStats } from './solve.js'
import type { Cost, Filt, Step } from './text.js'
import { readDeck, type DeckPlan } from './plan.js'
import { SKILL_W } from './skill-weights.js'
import { sureKo, sureKoStep, spareHit, deckSkillPts, deckRule, swapGain, sweepSoon, emptyFirm, grimoireWaste, lateFill, drawLoses, trapNobody, goneTarget, trapExtraIdle, ownHit, handHitSteps, mayHandHit, jewelStep, mayJewel, houndStep, mayHound, flourIdle, reviveIdle, DSW, finishFlips, extraDraws, malaBack, mayDancheong, dancheongStep, hitItem, lastSmall, mendSteps, mayJujube, jujubeLean, jujubeStep, mayHold, holdStep, maySkillKo, skillKoStep, skillKoUsed, takeForKo, hitFalls, trapHolds, healWaste, supportOff, cheapKoStep } from './deck-skills.js'
import { JUDGE_NET } from './judge-net.js'
import { JUDGE_NET_EXPERT } from './judge-net-expert.js'
// Expert, which sees every card, reads the board with a judge that learned from much stronger games (2026-12-31); Hard keeps the first one.
const defNet = (): typeof JUDGE_NET => (sighted && W.expertNet ? JUDGE_NET_EXPERT : JUDGE_NET)
import { look, facts } from './learned-habit.js'
import { EFFORT, LEVELS, onClock, clockLeft, rng, searchChoice, shuffleSlots, planEffort, turnChoice, turnGuide, guideTook, turnLeft, turnSpend, type TurnGame, type Effort, type Level, type SearchGame } from './search.js'
export { EFFORT, LEVELS, type Level }

const other = (p: Side) => (1 - p) as Side
/** The weights of the habits below, found by playing many games on Jeff's eight decks (tools/cookierun/lab.ts). */
export const W: Record<string, number> = { fill: 1, habitHeat: 0.3, sureWin: 1, sureWinMs: 1500, sureLoss: 1, sureLossMs: 120, sureDeepMs: 400, sharpMs: 0, sureDodge: 1, dodgeMs: 3000, writeShare: 0.28, expertNet: 1, lethalMs: 2000, finals: 6, finalGames: 150, finalShare: 0.25, findTurns: 3, findShare: 0.17, findLines: 150, emptyBoard: 1, deckRules: 1, deckSkills: 1, skillSpill: 0.25, skillRank: 400, multiStyle: 1, opener: 0, mullOpen: 0, finHold: 0, finGo: 70, tgtThreat: 2, atkThreat: 3, oppThink: 1, oppTop: 2, thrOut: 0, turnPlan: 1, guideFav: 1, riskPlay: 160, riskReplace: 120, focus: 1, lvKill: 20, dmg: 8, atkCost: 0.5, trapSave: 6, trapDies: 25, flipCost: 1, fx: 1, supMax: 8, supFrom: 3, startLv: 3, playBase: 60, restLeave: 1, takeLv: 2, tgtLv: 2, tgtHp: 1.5, endHold: 0, refresh: 6, stageKeep: 3, bringFirst: 1, trapKeep: 4, tuckLate: 1, bounce: 9, engine: 0, soloReplace: 25, enginePlay: 1, takeHit: 8, loopHold: 30, rules: 1, bigLate: 1, flipStrict: 1, loopHand: 1, loopWork: 1, takeSmall: 12, bounceBack: 0.2, loopTrap: 3, startBig: 40, solo: 1, noPass: 1, soloFx: 6, cardFx: 2, tuckHeal: 3, tuckSwap: 6, tuckLoop: 4, tuckSmart: 1, doubtBad: 1, swapSup: 4, flipBody: 25, flipKeep: 0, brk: 60, deckOut: 150, then: 0.5, flipIdle: 1, supOne: 6, takeWork: 1, takeKill: 30, trashBack: 14, legStage: 1, saveFirst: 1, expose: 15, lastBig: 1, chipSkip: 1, flipBig: 3, obey: 1, trustRules: 1, hkSupport: 1, hkDiscard: 1, hkDraw: 1, hkTake: 0, hkTarget: 1, hkTrap: 1, hkOptional: 1, hkFlip: 1, trapHold: 1, drawFirst: 1, bigHand: 6, mullFlip: 3, lateTrap: 0.5, skillPlay: 1, flipNeed: 1, safeFirst: 1, legFix: 1, ruleTop: 2, trapAtt: 1, weakHit: 1, trapWaste: 1, supRace: 1, dupSup: 0.5, extraWork: 1, refreshLow: 1, repKill: 1, takeTrap: 1, tuckKill: 1, supLate: 3, supLevel: 0, yFill: 1, yPick: 1, ySwap: 1, yRefresh: 1, planLines: 1, bTank: 0, bTuck: 1, bReveal: 1, bPlace: 1, bTrapMid: 1, bChain: 1, bBig: 13, gOpen: 0, gBuild: 1, gLate: 1, gFaerie: 0, gTarget: 1, gBreak: 0, gStart: 5, rTwo: 0, rAgain: 1, rBomb: 1, kDEC: 0, kSpecial: 0, pMoon: 1, pBonbon: 1, uTrade: 0, yKouign: 0, xOpen: 0, yExtra: 0, yBig: 0, rBacon: 0, rRuin: 0, kStage: 0, kMush: 0, kAwaken: 0, yMull: 3, yStart: 1, rStart: 1, redSolo: 1, pairFirst: 1, ySolo: 1, gEndLv: 0, xRead: 1, xTop: 4, xTrust: 0, gChip: 3, exSwap: 1, exOut: 1, idleBig: 2, ifSel: 1, saveSelf: 8, trapIdle: 1, bigBack: 3, soloLv: 6, supDeck: 4, costFirst: 1, hitTgt: 0, drawCap: 7, supPay: 12, blockSmart: 15, blockFaint: 20, blockHp: 8, flipPlan: 1, brkTen: 30, tuckHurt: 1, lastStand: 1, lethal: 1, holdMid: 1, holdTurn: 1, holdDmg: 0, idleSkill: 1, holdFaint: 1, boostFirst: 300, holdPlan: 1, faintPick: 4, planHold: 1, holdTwo: 0, trapEnd: 1, healSave: 1, fireStart: 1, extraWait: 1, lowStand: 1, lowWin: 1, lastBody: 0, planStyles: 1, ownPay: 2, splashLast: 1, passKill: 2, overkill: 2, passEnd: 1, bigKill: 1, chipSpare: 6, bigVeto: 1, passVeto: 1, payFaint: 1, endTen: 1, houndSkill: 1, houndLeft: 1, houndFirst: 1, seeAll: 1, seeNoise: 4, oppLines: 1, exposeTwo: 0, endOpen: 0, tuckRisk: 0, holdWeigh: 0, skills: 0.15, reviveTen: 1, pairKill: 1, idlePay: 1, recoverPool: 1, hitAim: 1, repHold: 1, endBody: 1, houndFaint: 1, drawFaint: 1, signpost: 15, emptyRecover: 1, yTen: 1, yTenHold: 1, yTenFlip: 1, hSac: 1, hRep: 1, hStart: 1, cRise: 1, fSwap: 2, fAgain: 1, fMode: 1, rSwarm: 1, eHeal: 1, eTax: 1, yUp: 1, hAnc: 1, mtBack: 1, mtPay: 1, hpNone: 1, taxEnd: 1, endOpenPos: 0 }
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
      // drawCap (2026-12-15, made-up card tests): cards past a full hand are worth little; a LV.2 that came down just to draw 4 was a 2-level gift.
      case 'draw': { const room = W.drawCap ? Math.max(0, W.drawCap - m.P(p).hand.length) : st.n; v += Math.min(st.n, room) * 4 + Math.max(0, st.n - room) - (st.upto ? 0 : out(st.n)); break }
      case 'mill': v += -(st.upto ? 0 : out(st.n)); break
      case 'hpTrash': v += st.n * 8; break
      case 'trashStage': v += m.P(o).stage ? 6 : -3; break
      case 'bounce': {
        // saveSelf (2026-12-10, Leek Cookie BS5-025 "if this Cookie's remaining HP is 1, you can return this Cookie to your hand"): my own Cookie that would
        // most likely faint before my next turn is better back in my hand: it keeps the card, and it does not go to my break area. Said no 5 times, -46 each.
        if (st.t === 'this' && W.saveSelf && !(W.exOut && playout) && self >= 0) { const f = m.find(self); if (f && f.p === p && danger(m, p, self, f.c.hp.length) >= 0.55) { v += W.saveSelf; break } }
        v += st.t === 'this' ? -12 : 10; break
      }
      case 'faint': case 'trash': v += st.t === 'this' ? -12 : 10; break
      case 'oppDiscard': v += st.n * 4; break
      case 'oppRestSupport': v += st.n * 3; break
      case 'activeSupport': v += st.n * 3; break
      case 'deckToSupport': v += st.n * 5 - out(st.n); break
      case 'handToSupport': v += st.n * 5; break
      // Batch 2 (replay eHN8JdUvB turn 1: Cake Hound's Crown with an empty trash brought nothing back): only the cards that are there to take count.
      case 'recover': { const P = m.P(p); const zone = (st as any).from === 'brk' ? P.brk : P.trash; v += (W.recoverPool ? Math.min(st.n, zone.filter((u) => m.fits(u, (st as any).f)).length) : st.n) * 5; break }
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
      case 'hpUp': v += st.n; break
      case 'flipSwap': v += st.n * 3; break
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
          // tuckHurt (Jeff, 2026-12-15: "Tucking Cookies, especially when its damaged"; in his recorded games he moved a damaged LV.2 to the support area
          // with Moon Rabbit Cookie 20 of 20 times, also when it could still attack): a damaged Cookie is moved, not kept out for its attack.
          const hurtAny = W.tuckHurt > 0 && c.hp.length < m.def(c.uid).hp
          if (W.tuckSmart && !hurtAny && !c.rested && m.s.active === p && m.s.turn > 1 && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) <= m.active(p).length - (hurtBad ? spend : 0))) return 2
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
      // ifSel (2026-12-10): "If ..., select ... That Cookie receives 2 damage." When the If holds, what follows the select is counted too. Before, an If that
      // started with a select was worth nothing, so the bot never paid for Stormbringer Cookie's 2 damage or its On Play (4 times -26, and more).
      case 'if': if (m.holds(st.c, { p, self: -1, sel: [] })) { if (st.steps[0]?.k === 'select') { none = !m.targets(st.steps[0].sel, { p, self, sel: [] }).length; if (W.ifSel && !(W.exOut && playout)) v += worth(m, p, st.steps, spend, self) } else v += worth(m, p, st.steps, spend, self) } else if (st.steps[0]?.k === 'select') none = true; break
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
      case 'trashSupport': v += c.n * W.supPay; break
      case 'bounceSupport': {
        // Taking back a Cookie that does something when it is played from hand is hardly a price: it comes down again next turn.
        const back = m && p != null && W.bounceBack < 1 && m.P(p).support.some((v) => tucks(m, v.uid))
        v += c.n * W.bounce * (back ? W.bounceBack : 1)
        break
      }
      case 'hpTop': case 'hpTopAny': v += c.n * 7; break
      // BS13 Yellow: turning HP cards face-up only shows them; turning them back down gives up what face-up cards count for.
      case 'hpUp': v += c.n * 0.5; break
      case 'handTrashToDeck': v += 6; break
      case 'hpDown': v += c.n * 2; break
      case 'brkThisToTrash': v -= 6; break
      case 'recycle': v += 2; break
      case 'hpTopToHand': v += 1; break
      case 'restSupport': break
      case 'restThis': v += 6; break
      case 'handToBreak': {
        const lvs = m && p != null ? m.P(p).hand.filter((u) => u !== self && m.fits(u, c.f)).map((u) => m.def(u).lv).sort((a, b) => a - b).slice(0, c.n) : []
        // Break-area engine (plan.ts): while my break area is short of the plan's number, a LV.1 placed there is a step of the plan, not a loss (and the step that switches the engine on is worth a card).
        if (W.yFill && m && p != null && lvs.length === c.n && lvs.every((l) => l === 1) && m.breakLv(p) + c.n < 8) { const short = brkShort(m, p); if (short > 0) { v += c.n * (1 - W.yFill * 2) - (short <= c.n ? W.yFill * 4 : 0); break } }
        v += 4 * c.n + (lvs.length ? lvs.reduce((a, l) => a + brk(l), 0) : 14); break
      }
      case 'mill': v += c.n * 2; break
      case 'discardAll': v += 14; break
      case 'ownCookie': { const lvs = m && p != null ? m.cookies(p).filter((k) => (!c.other || k.uid !== self) && m.fits(k.uid, c.f)).map((k) => (W.ownPay && c.to === 'faint' && m.s.active === p && m.rl(k.uid).onFaint.some((q) => q.yourTurn && q.costs.some((y: any) => y.k === 'brkThisToTrash')) ? 0 : m.def(k.uid).lv)) : []; v += c.to === 'hand' ? 8 : c.to === 'trash' || c.to === 'bottom' ? 12 : 8 + (lvs.length ? brk(Math.min(...lvs)) : 20); break }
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
  if (!W.supDeck) return false
  let v = fromSupportDeck.get(m.setup)
  // supDeck (2026-12-15, made-up card tests): a deck counts only when it also has at least supDeck cards that put Cookies into the support area. Before, one card that
  // plays a Cookie from there switched a plain deck to the Arena Green loop habits (keep the second place empty, no Cookies from hand) and it lost 34 to 53 points.
  if (!v) { const n = (q: Side, re: RegExp) => m.s.cards.filter((id, uid) => m.own(uid) === q && re.test(JSON.stringify(m.rl(uid)))).length
    const has = (q: Side) => n(q, /"k":"playShown"|"from":"support"/) > 0 && (W.supDeck <= 1 || n(q, /"k":"(toSupport|handToSupport|deckToSupport|trashToSupport|selfToSupport|moveToSupport|hpToSupport)"/) >= W.supDeck)
    v = [has(0), has(1)]; fromSupportDeck.set(m.setup, v) }
  return v[p]
}
/** The game plan this player's deck asks for, read from its cards before the game (plan.ts). */
const planDeck = new WeakMap<object, [DeckPlan, DeckPlan]>()
export function deckPlan(m: Match, p: Side): DeckPlan {
  let v = planDeck.get(m.setup)
  if (!v) { const of = (q: Side) => readDeck(m.s.cards.filter((_, uid) => m.own(uid) === q)); v = [of(0), of(1)]; planDeck.set(m.setup, v) }
  return v[p]
}
/** Does this player's deck fit this style (plan.ts STYLES)? With `multiStyle` 0 only its main style counts (the bot before 2026-12-11's change). */
export function fits(m: Match, p: Side, style: string): boolean {
  const pl = deckPlan(m, p)
  return W.multiStyle ? pl.styles.includes(style) : pl.name === style
}
/** Jeff (2026-12-07): "first figure out what deck you are playing and what it wants to do", and test lines in mirror matches, "fighting the same deck with different gameplays".
 * The lines each kind of plan plays, where they differ from the bot's general weights. Each one was chosen in mirror matches of a deck with that plan (tools/cookierun/mirror-sweep.ts; NOTES.md).
 * The plan of the player who is choosing decides (in sample games, each side plays its own). `planLines` 0 turns this off, for comparisons. */
export const PLAN_LINES: Record<string, Record<string, number>> = {
  // Purple: a fainted Cookie is replaced right away (mirror 60.1% of 6,000 against holding the place empty).
  'Sacrifice engine': { soloReplace: 0 },
  // Purple Arena: a LV.3 may take a fainted Cookie's place early (55.5% of 6,000).
  'Blocker wall': { bigLate: 0 },
  // Arena Blue: play Cookies from hand even with a fair chance they faint (53.0% of 6,000).
  'Tuck and reveal': { riskPlay: 60 },
  // Black DEC 52.9%, Black Arena 50.1% (6,000 each).
  'Special Play bodies': { riskPlay: 60 },
  'Special Play boss': { riskPlay: 60 },
}
/** Matchups (Jeff, 2026-12-18: "dont we have gameplans for each deck? and each opponent deck?"). The opponent's deck is read like my own (plan.ts), and
 * sorted into a few kinds by what it does to my damage and my board. Each kind brings lines that change how I play against it, on top of my own plan's
 * lines (my own plan wins where both set the same thing). Every line was chosen in Normal games against decks of that kind, 100 games a test
 * (tools/cookierun/matchup.ts; NOTES.md, 2026-12-18). `oppLines` 0 turns this off. */
export type OppKind = 'wipe' | 'rush' | 'wall' | 'slow'
export function oppKinds(m: Match, p: Side): OppKind[] {
  const o = deckPlan(m, other(p)), k: OppKind[] = []
  // wipe: it takes my damage away (tucks, plays Cookies out of its support area for fresh HP, heals a lot).
  if (o.tuck >= 6 || o.fromSupport.length > 0 || o.sustain.length >= 6 || o.styles.includes('Heal engine')) k.push('wipe')
  // rush: it deals as much damage as it can, early (Red decks, LV.1 swarms, Cake Hounds).
  if (o.color === 'Red' || o.styles.some((s) => s === 'All-out damage' || s === 'LV.1 swarm' || s === 'Cake Hound sacrifice')) k.push('rush')
  // wall: Blockers.
  if (o.blockers >= 4) k.push('wall')
  // slow: it needs set-up before it is dangerous (break-area engines, Special Plays, sacrifices).
  if (o.styles.some((s) => /break area|Break-area|Special Play|Sacrifice/.test(s))) k.push('slow')
  return k
}
export const OPP_LINES: Record<OppKind, Record<string, number>> = { wipe: {}, rush: {}, wall: {}, slow: {} }
export function withLines<T>(m: Match, f: () => T): T {
  if (!W.planLines || !m.req) return f()
  const pl = deckPlan(m, m.req.p)
  // Every style the deck fits brings its lines; where two disagree, the main style's line wins. The opponent's kind comes first, so my own plan wins over it.
  let o: Record<string, number> | undefined
  if (W.oppLines) for (const k of oppKinds(m, m.req.p)) if (Object.keys(OPP_LINES[k]).length) o = { ...o, ...OPP_LINES[k] }
  for (const st of W.multiStyle ? [...pl.styles].reverse() : [pl.name]) if (PLAN_LINES[st]) o = { ...o, ...PLAN_LINES[st] }
  if (!o) return f()
  const was: Record<string, number> = {}
  for (const k in o) { was[k] = W[k]; W[k] = o[k] }
  try { return f() } finally { Object.assign(W, was) }
}
/** Break-area engine: how many of the Cookies the plan counts are in my break area now, and how many more it wants (0: engine on, or no engine). */
function brkHave(m: Match, p: Side): number {
  const pl = deckPlan(m, p)
  return m.P(p).brk.filter((u) => m.fits(u, { type: 'Cookie', ...(pl.brkTag ? { tag: pl.brkTag } : {}) } as Filt)).length
}
function brkShort(m: Match, p: Side): number {
  const pl = deckPlan(m, p)
  return pl.brkGoal ? Math.max(0, pl.brkGoal - brkHave(m, p)) : 0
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
/** The energy the cheapest Trap in my hand needs (at least 1), or 0 with no Trap there. */
function trapNeed(m: Match, p: Side): number {
  const costs = m.P(p).hand.filter((u) => m.def(u).type === 'Trap').map((u) => energy(m.rl(u).play?.costs ?? []))
  return costs.length ? Math.max(1, Math.min(...costs)) : 0
}
/** A Cookie in my hand has a skill that draws a card and that I could pay for right after playing it. */
function drawSkillNow(m: Match, p: Side, uid: number): boolean {
  const P = m.P(p)
  return m.rl(uid).skills.some((ab) => /"k":"draw"/.test(JSON.stringify(ab.steps)) && !/"k":"(revive|playShown|extraPlay)"/.test(JSON.stringify(ab.steps))
    && energy(ab.costs) <= m.active(p).length
    && ab.costs.every((c) => c.k === 'energy' || (c.k === 'trashSupport' && P.support.some((v) => m.fits(v.uid, c.f))))
    && ab.steps.every((st) => st.k !== 'if' || m.holds(st.c, { p, self: uid, sel: [] })))
}
/** My Cookie that is taking damage right now (the last "takes N damage" line of the log), if it is still on the table. */
function hitCookie(m: Match, p: Side): number | null {
  const last = m.lastHit()
  return last ? m.cookies(p).find((c) => last.text.startsWith(m.def(c.uid).name))?.uid ?? null : null
}
/** While one of my Cookies is taking damage: could it still faint this turn without a heal? The hit in progress may have HP cards left to take (at most its damage minus the one just taken),
 * and their other Cookies may still attack with the energy they have left. */
function healNeeded(m: Match, p: Side): boolean {
  const last = m.lastHit()
  const more = last ? Math.max(0, Number(/ takes (\d+) damage/.exec(last.text)![1]) - 1) : 9
  return m.cookies(p).some((c) => { const left = c.hp.length - (last && last.text.startsWith(m.def(c.uid).name) ? more : 0); return left <= 0 || hits(m, other(p), c.uid, false).reduce((a, b) => a + b, 0) >= left })
}
/** Does a Cookie waiting in my support area have work if it is brought into the battle area now, with `spend` energy already gone: an attack it can pay for,
 * an effect that faints a Cookie, or an effect that moves a hurt Cookie of mine to safety? Jeff brings a Cookie out for one of these, not to stand there. */
function bringWork(m: Match, p: Side, uid: number, spend: number): boolean {
  const sup = m.P(p).support.find((v) => v.uid === uid)
  if (!sup) return false
  // Not a Cookie that would likely faint and take my break area to LV.10 with it.
  if (W.expose && danger(m, p, uid, m.def(uid).hp) * stake(m, p, m.def(uid).lv) >= 0.5 && m.breakLv(other(p)) + bringKill(m, p, uid) < 10) return false
  const left = m.active(p).length - spend - (sup.rested ? 0 : 1)
  // Jeff ends his turn with energy left for the Traps in his hand: a second Cookie is brought out for its attack only when a Trap can still be paid for afterwards,
  // or the attack makes a faint (his recorded wins: with one Cookie out that has attacked, a Trap in hand and 3 or fewer ready support cards he ends the turn 5 times of 6; with 4 or more he brings one out).
  const hold = W.trapHold && m.cookies(p).length >= 1 ? trapNeed(m, p) : 0
  if (m.s.active === p && m.s.turn > 1 && m.rl(uid).attacks.some((at, a2) => { const e = energy(m.atkCosts(p, uid, a2)); return e <= left && (e + hold <= left || m.cookies(other(p)).some((c) => c.hp.length <= at.dmg)) })) return true
  // A faint by effect is work for a small Cookie at any time; a LV.3 (it cannot be moved back to the support area) comes out for it late, when the faint takes them to LV.6 or more.
  const kl = bringKill(m, p, uid)
  if (kl > 0 && (m.def(uid).lv <= 2 || m.breakLv(other(p)) + kl >= 6)) return true
  // It moves one of my Cookies to the support area as it comes in: work when it stands there with more HP than the one it relieves (the turn ends with a fresh Cookie out and the other one safe).
  const moves = m.rl(uid).onPlay.some((ab) => ab.from === 'support' && ab.steps.some((st) => st.k === 'toSupport' && st.t === 'that'))
  return moves && m.cookies(p).some((c) => m.def(c.uid).lv <= 2 && c.hp.length < m.def(uid).hp)
}
/** A Cookie whose skill puts itself in the trash to bring a Cookie out of the support area: a Stage on legs (Jeff: "Truffle is another Stage"). */
// (Until 2026-12-07 this looked for the words in the card's data with a pattern that could not cross the Cookie filter in between, so it never matched Truffle Cookie and the rule was asleep. `legFix` 0 puts that back, for comparisons.)
const legStage = (m: Match, uid: number) => W.legFix > 0 && m.rl(uid).skills.some((ab) => /"k":"trashThis"/.test(JSON.stringify(ab)) && !!findRevive(ab.steps))
/** One of my small Cookies that is badly hurt (2 or more HP cards gone), has not attacked yet, and cannot pay for its attack on top of `cost`:
 * Jeff moves it to safety instead of attacking with it (Moon Rabbit Cookie, Ancient Healer's Gaze or the Stadium first: 6 of 6 when he cannot pay for both). */
function saveNow(m: Match, p: Side, cost: number): boolean {
  if (!W.saveFirst || m.s.active !== p) return false
  return m.cookies(p).some((c) => !c.rested && m.def(c.uid).lv <= 2 && m.def(c.uid).hp - c.hp.length >= 2 && !m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + cost <= m.active(p).length))
}
/** Jeff (2026-12-07): an extra cost paid only for more damage is skipped when that damage faints nothing ("if the extra 1 damage won't kill the Cookie"),
 * unless the cost itself brings back a card worth having in hand. */
function idleChip(m: Match, p: Side, costs: Cost[], steps: Step[]): boolean {
  if (!W.chipSkip || !costs.length || !steps.length || !steps.every((y) => y.k === 'dmg')) return false
  // Paying by taking a card back from the support area is itself worth it when that card is one to play again from hand (Moon Rabbit Cookie: he pays 16 of 22 times with one there).
  // Jeff, review of game 178 ("Choco Drizzle will not die yet and I do not want to be behind in support"): not when that would leave me with fewer support cards than the opponent. (Skipping whenever it only leaves me level, as in that game, broke 4 of his recorded choices, so the rule stops at "behind".)
  if (costs.some((c) => c.k === 'bounceSupport') && m.P(p).support.some((v) => tucks(m, v.uid)) && !(W.supRace && m.P(p).support.length - 1 < m.P(other(p)).support.length + (W.supLevel ? 1 : 0)) /* supLevel 1: also skip when it only leaves me level (game 178 review: +2 of 35 there, but -4 of his recorded choices; asked Jeff) */) return false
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
  const b = brkSoon(m, p)
  return b + lv >= 10 ? 1 : (lv / (10 - b)) * 0.45
}
/** My break area as it will soon stand. Jeff (2026-12-06, game 44): count my own position first. With the deck nearly out, the Refresh is coming and puts a
 * Cookie from my trash in the break area, so my break area already counts as that much higher (the bot put a LV.1 with 1 HP down at LV.8 with 7 cards
 * left: that faint plus the Refresh was LV.10). Jeff (2026-12-15): "Or any combination of deck refresh+ board. To reach exactly 10."
 * expose: the Refresh counts from 15 cards left (Jeff, 2026-12-15: "15 is better play it safer"; it was 10). */
function brkSoon(m: Match, p: Side): number {
  let b = m.breakLv(p)
  if (W.expose && m.P(p).deck.length <= W.expose && !m.cookies(p).some((k) => m.rl(k.uid).statics.some((st) => st.k === 'freeRefresh'))) {
    const lvs = m.P(p).trash.filter((u) => isCookie(m.def(u)) && m.def(u).lv >= 1).map((u) => m.def(u).lv)
    if (lvs.length) b += Math.min(...lvs)
  }
  return b
}
/** brkTen (Jeff, 2026-12-15: "reaching exactly 10 with the cookies on board is just bad. the best way to play cookierun is to reach break 11 or 12"; half
 * the bot's losses at exactly 10 in his recorded games came from a LV.3 played at break 7 or a LV.2 at 8). A Cookie whose faint would take my break area
 * (with a coming deck Refresh counted) to 10, while a smaller Cookie in hand would not, waits in hand. The habit still plays it when nothing else is left. */
function brkWaste(m: Match, p: Side, lv: number): number {
  const b = brkSoon(m, p)
  if (!W.brkTen || b + lv < 10 || b >= 9) return 0
  return m.P(p).hand.some((u) => isCookie(m.def(u)) && m.def(u).type !== 'FLIP' && b + (m.def(u).lv ?? 1) < 10) ? W.brkTen : 0
}
/** lastStand (Jeff, 2026-12-15: "if there is only 1 cookie on your board and it would make the break area 11 or 12 when fainting. Dont be afraid to place
 * another big threat cookie of the same level or higher. Only if it make sense of course, either from playing or extra deck. A lower sized cookie is okay as
 * long as it can tuck immediately"). With one Cookie out whose faint already ends the game past 10, a second one of its level or higher adds no risk to the
 * break area, so its own risk is not counted. A smaller one counts as free only when a Cookie out can move it to the support area this turn. */
function lastStand(m: Match, p: Side, uid: number): boolean {
  const out = m.cookies(p)
  if (!W.lastStand || out.length !== 1) return false
  const lv0 = m.def(out[0].uid).lv
  if (brkSoon(m, p) + lv0 < 11) return false
  const d = m.def(uid)
  if (d.lv >= lv0 && d.type !== 'FLIP') return true
  return out.some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => /"k":"toSupport"/.test(JSON.stringify(at.then))))
}
let inWin = false
/** Does this step win the game this turn? The rest of the turn played by the rules in four deals of the other player's hidden cards; wins in three. */
function winsNow(m: Match, i: number): boolean {
  // Not inside the sample games of Hard and Expert's thinking (their hidden cards are already dealt again, so the game cannot be replayed from its start).
  if (inWin || playout || !m.req || m.req.kind !== 'main') return false
  inWin = true
  try {
    const me = m.req.p, turn = m.s.turn
    const hide = searchGameHide(m, me, new Set<number>(m.req.show ?? []))
    let wins = 0
    for (let v = 0; v < 4 && wins + (4 - v) >= 3; v++) {
      let c: Match
      try { c = m.copy() } catch { return false }
      if (c.s.turn !== turn || c.req?.opts.map((o) => o.label).join('|') !== m.req.opts.map((o) => o.label).join('|')) return false
      hide(c, rng(4241 + v * 977))
      c.answer(i)
      const r = rng(77 + v)
      for (let st = 0; c.req && c.s.turn === turn && c.s.winner == null && st < 300; st++) c.answer(habit(c, 'normal', r))
      if (c.s.winner === me) wins++
    }
    return wins >= 3
  } finally { inWin = false }
}
/** lowStand (Jeff, 2026-12-15, the other half of lastStand: "A lower sized cookie is okay as long as it can tuck immediately"). With one Cookie out whose faint
 * already takes my break area past 10, a smaller Cookie whose own faint would land on exactly 10 (now, or once the coming Refresh is counted) waits in hand
 * unless a Cookie out can move it to the support area this turn. Game 1096, turn 17: at break LV.8 with Dark Choco Cookie (LV.3) alone and 6 cards in the deck,
 * Expert played Stardust Cookie (LV.2); Jeff fainted it for exactly LV.10. */
function lowStand(m: Match, p: Side, uid: number, i?: number): boolean {
  const out = m.cookies(p)
  if (!W.lowStand || out.length !== 1 || !isCookie(m.def(uid))) return false
  const lv0 = m.def(out[0].uid).lv, lv = m.def(uid).lv ?? 1, b = m.breakLv(p), bs = brkSoon(m, p)
  if (lv >= lv0 || bs + lv0 < 11 || (b + lv !== 10 && bs + lv !== 10)) return false
  // Jeff, 2026-12-16: "or is the winning play". When a Cookie of theirs whose faint ends the game can be knocked out by an attack of this Cookie that it
  // can pay for this turn (m.damage reads 0 for a Cookie not out yet, so its printed damage), it goes down.
  const o = other(p), deadly = m.cookies(o).filter((t) => m.breakLv(o) + (m.def(t.uid).lv ?? 1) >= 10)
  // Only in real choices: inside the sample games of Hard and Expert's thinking the old rule stays (with the quick attack check there, Hard won 284 of 600).
  if (W.lowWin && !playout && deadly.length) {
    const r = m.rl(uid), x = { p, self: uid, sel: [] as number[] }
    if (m.s.turn !== 1 && r.attacks.some((_, a) => m.canPay(m.atkCosts(p, uid, a), x) && deadly.some((t) => (m.find(uid) ? m.damage(uid, a, t.uid) : r.attacks[a].dmg - m.s.mods.reduce((n, d) => n + (d.k === 'def' && d.on === t.uid ? d.n : 0), 0)) >= t.hp.length))) return false
    // A longer line (this Cookie brings back the one that wins, say): play the turn out in four deals of their hidden cards and let it go down when it wins in three.
    if (i != null && winsNow(m, i)) return false
  }
  return !out.some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => /"k":"toSupport"/.test(JSON.stringify(at.then))))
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
  return withLines(m, () => m.req!.opts.map((x, i) => { whyNow = ''; const s = score(m, x, i); return { i, score: s, why: whyNow } }).sort((a, b) => b.score - a.score))
}
// ---- Arena Blue's lines, from Jeff (2026-12-07) and the bot's reading of the deck ("Tuck and reveal" plan in plan.ts). Each line has its own weight, tested in mirror matches. ----
// Jeff: "tucking damaged Cookies early and doing multiple attacks late"; "Early: a LV.2 to tank some hits (trap so it stays longer, attack if it is safe), tuck it with another Cookie
// when it is about to die. Middle: attack and trap. Mid-late: attack-attack-tuck-trap. Late: multiple attacks, a big body for finishing." Ideal break area: only LV.2s, one LV.1 FLIP from a Refresh.
// LV.3s "almost never go down unless it is the last turn"; Pudding puts only LV.2s on the bottom, and a heal FLIP on top.
type Stage = 'early' | 'middle' | 'midlate' | 'late'
/** Where the game is for this player: by the break areas first (LV.6 or more on either side is late), then by the size of my support area. */
function stageOf(m: Match, p: Side): Stage {
  if (m.breakLv(p) >= 6 || m.breakLv(other(p)) >= 6) return 'late'
  const n = m.P(p).support.length
  return n <= 3 ? 'early' : n <= 5 ? 'middle' : 'midlate'
}
const isTuckPlan = (m: Match, p: Side) => fits(m, p, 'Tuck and reveal')
/** The bottom card of my deck when I know it (I put it there or saw it revealed, and it is still there); -1 when I do not. */
function knownBottom(m: Match, p: Side): number { const u = m.P(p).deck[0]; return u != null && (m as { bottomSeen?: number[] }).bottomSeen?.[p] === u ? u : -1 }
/** Chance that a bottom reveal takes the card back: 1 or 0 when I know the bottom card, otherwise the share of my deck that fits. */
function revealOdds(m: Match, p: Side, f: Filt): number {
  const P = m.P(p)
  if (!P.deck.length) return 0
  const k = knownBottom(m, p)
  if (k >= 0) return m.fits(k, f) ? 1 : 0
  return P.deck.filter((u) => m.fits(u, f)).length / P.deck.length
}
/** A Cookie whose attack can tuck another of my Cookies afterwards. */
const tucksByAttack = (m: Match, uid: number) => m.rl(uid).attacks.some((at) => /"k":"ownCookie","n":\d+,"f":\{[^}]*\},"to":"bottom"|"who":"you","other":true,[^}]*\}+,\{"k":"toDeckBottom"/.test(JSON.stringify(at.then)))
/** My Cookie that is about to faint: it would likely not live through their next turn. */
const dying = (m: Match, p: Side, uid: number) => { const c = m.find(uid)!.c; return c.hp.length <= 1 || danger(m, p, uid, c.hp.length) >= 0.5 }
const isBig = (m: Match, uid: number) => m.def(uid).lv >= 3 && m.def(uid).type !== 'FLIP'
/** Does this big Cookie's attack this turn finish the game, or is this my last turn? (Jeff: LV.3s go down only then.) */
function bigNow(m: Match, p: Side, uid: number, spend: number): boolean {
  const o = other(p)
  if (m.breakLv(p) >= 8) return true
  if (m.s.active !== p || m.s.turn <= 1) return false
  const left = m.active(p).length - spend
  // (`bBig` 8: late in the game, any faint is enough.)
  const late = (W.bBig & 8) && stageOf(m, p) === 'late'
  return m.rl(uid).attacks.some((at, a2) => energy(m.atkCosts(p, uid, a2)) <= left && m.cookies(o).some((c) => at.dmg >= c.hp.length && (late || m.breakLv(o) + m.def(c.uid).lv >= 10)))
}
/**
 * Finishers (Jeff, 2026-12-11): "Cookies you would usually play when the game ends this turn or the next, but making sure it doesn't die."
 * A finisher (plan.ts: a LV.3 or Extra Deck Cookie with a big attack) next to a Cookie of mine is held (finHold) until the game can end:
 * one faint of theirs takes their break area to LV.10, or mine is at LV.8 or more (my last turns). Then it comes down (finGo) when it ends the
 * game with its own attack this turn, or when it can attack this turn and is unlikely to faint before my next turn; otherwise the other rules decide.
 */
function finisherCall(m: Match, p: Side, x: Opt): number | null {
  if ((!W.finHold && !W.finGo) || x.uid == null || !m.cookies(p).length) return null
  const d = m.def(x.uid)
  if (!deckPlan(m, p).finisherIds.includes(d.id)) return null
  const o = other(p)
  const ends = m.breakLv(o) >= 9 || m.cookies(o).some((c) => m.breakLv(o) + m.def(c.uid).lv >= 10) || m.breakLv(p) >= 8
  if (!ends) return W.finHold ? say(-1, `Finisher: ${d.name} waits in hand until the game can end this turn or the next.`) : null
  const cost = x.t === 'play' && m.rl(x.uid).play ? energy(m.playCosts(p, x.uid)) : 0
  const left = m.active(p).length - cost
  const winsNow = m.s.active === p && m.s.turn > 1 && m.rl(x.uid).attacks.some((at, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= left && m.cookies(o).some((c) => at.dmg >= c.hp.length && m.breakLv(o) + m.def(c.uid).lv >= 10))
  // It must be able to attack this turn: a finisher that only sits there is a target (game 316: Black Lemonade Cookie swapped in, unable to attack).
  const canHit = m.s.active === p && m.s.turn > 1 && m.rl(x.uid).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= left)
  if (winsNow || (canHit && danger(m, p, x.uid, d.hp) < 0.5)) return W.finGo ? say(W.finGo + d.hp, winsNow ? `Finisher: ${d.name} comes down and its attack ends the game.` : `Finisher: the game can end soon and ${d.name} will not faint first, so it comes down.`) : null
  return W.finHold ? say(-1, `Finisher: the game can end soon, but ${d.name} cannot attack this turn or would likely faint first; it waits.`) : null
}
/**
 * How dangerous one of their Cookies is to me (Jeff, 2026-12-11: "add to the target choice the threat level of the card"), from 0 up:
 * what its best attack, paid with all of its side's support cards, does to my Cookies next turn (a faint counts by what that faint costs me,
 * up to the game), plus 1 when it is one of its deck's finishers.
 */
function threat(m: Match, p: Side, uid: number): number {
  const o = other(p)
  const budget = m.P(o).support.length + 1
  let t = 0
  for (const c of m.cookies(p)) {
    m.rl(uid).attacks.forEach((_, a) => {
      if (energy(m.atkCosts(o, uid, a)) > budget) return
      const d = m.damage(uid, a, c.uid)
      const v = d >= c.hp.length ? 1 + stake(m, p, m.def(c.uid).lv) * 5 : (d / Math.max(1, c.hp.length)) * 0.5
      if (v > t) t = v
    })
  }
  return t + (deckPlan(m, o).finisherIds.includes(m.def(uid).id) ? 1 : 0)
}
let inBlue = false
function blueLine(m: Match, x: Opt, i: number): number | null {
  const r = m.req!
  const p = r.p, o = other(p), P = m.P(p)
  const st = stageOf(m, p)
  switch (r.kind) {
    case 'main': {
      // bBig: Dark Choco Cookie, the Extra Deck LV.3s and Avatar of Destiny come down only to finish, or on my last turn.
      if ((W.bBig & 1) && (x.t === 'play' || x.t === 'extra') && isBig(m, x.uid!) && m.cookies(p).length) {
        const cost = x.t === 'play' ? (m.rl(x.uid!).play ? energy(m.playCosts(p, x.uid!)) : 0) : 0
        if (!bigNow(m, p, x.uid!, cost)) return say(-3, 'Game plan (Arena Blue): a LV.3 comes down only to finish the game or on my last turn (Jeff: "all level 3s almost never go down unless it is the last turn").')
        return say(150, 'Game plan (Arena Blue): this big Cookie finishes the game now.')
      }
      if (x.t === 'play' && isCookie(m.def(x.uid!)) && m.cookies(p).length === 1 && m.s.turn > 1) {
        const mine = m.cookies(p)[0]
        const after = m.active(p).length - (m.rl(x.uid!).play ? energy(m.playCosts(p, x.uid!)) : 0)
        const canAtk = m.rl(x.uid!).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= after)
        const fits = m.def(mine.uid).lv <= 2 && m.fits(mine.uid, { tag: 'Arena' } as Filt)
        // bTuck: early and middle, my Cookie is about to faint: a fresh LV.2 whose attack tucks it comes down, attacks, and tucks the hurt one (fresh HP when it comes back).
        if (W.bTuck && (st === 'early' || st === 'middle') && fits && mine.hp.length < m.def(mine.uid).hp && dying(m, p, mine.uid) && tucksByAttack(m, x.uid!) && canAtk && m.def(x.uid!).type !== 'FLIP')
          return say(90 + m.def(x.uid!).hp, `Game plan (Arena Blue, ${st}): my Cookie is about to faint, so a fresh LV.2 comes down to attack and tuck it.`)
        // bChain: mid-late and late, after my Cookie has attacked: a second LV.2 attacks and tucks the first (attack, attack, tuck, and a Trap if the energy is left).
        if (W.bChain && (st === 'midlate' || st === 'late') && fits && (mine.rested || !m.rl(mine.uid).attacks.some((_, a2) => energy(m.atkCosts(p, mine.uid, a2)) <= m.active(p).length)) && tucksByAttack(m, x.uid!) && canAtk && m.def(x.uid!).type !== 'FLIP') {
          const keep = st === 'late' ? 0 : trapNeed(m, p)
          const cost = Math.min(...m.rl(x.uid!).attacks.map((_, a2) => energy(m.atkCosts(p, x.uid!, a2))))
          if (after - cost >= keep) return say(88 + m.def(x.uid!).hp, `Game plan (Arena Blue, ${st}): attack, attack again with a Cookie that tucks the first${keep ? ', and keep a Trap' : ''}.`)
        }
      }
      // bReveal: Mozzarella Cookie's or DJ Miya's On Play reveal is played when the bottom card is known to be a LV.2 Arena Cookie, and waits while a tuck can still come first this turn.
      if (W.bReveal && x.t === 'play') {
        const rv = m.rl(x.uid!).onPlay.find((q) => !q.from && q.steps.some((y) => y.k === 'revealBottom'))
        if (rv) {
          const f = (rv.steps.find((y) => y.k === 'revealBottom') as Extract<Step, { k: 'revealBottom' }>).f
          const odds = revealOdds(m, p, f)
          if (odds === 1 && m.cookies(p).length === 0) return null
          if (odds === 1) return null
          const tuckFirst = r.opts.some((y) => y.t === 'attack' && tucksByAttack(m, y.uid!)) || r.opts.some((y) => y.t === 'skill' && /"k":"toDeckBottom"/.test(JSON.stringify(m.rl(y.uid!).skills[y.a!]?.steps)))
          if (tuckFirst && m.cookies(p).length) return say(2, 'Game plan (Arena Blue): a tuck can come first this turn, then this Cookie\'s bottom reveal is sure to hit.')
        }
      }
      // bTuck: Cream Soda Cookie's skill tucks my Cookie that is about to faint; it is not used on a Cookie at full HP.
      if (W.bTuck && x.t === 'skill') {
        const ab = m.rl(x.uid!).skills[x.a!]
        if (ab.steps.some((y) => y.k === 'toDeckBottom')) {
          const hurt = m.cookies(p).filter((c) => c.uid !== x.uid && m.def(c.uid).lv <= 2 && c.hp.length < m.def(c.uid).hp)
          if (!hurt.length) return say(-5, 'Game plan (Arena Blue): no hurt Cookie to tuck, so the skill waits.')
          if (hurt.some((c) => dying(m, p, c.uid)) && (st === 'early' || st === 'middle') && !r.opts.some((y) => y.t === 'attack')) return say(60, 'Game plan (Arena Blue): my hurt Cookie is about to faint; tuck it now.')
        }
      }
      if (x.t === 'attack') {
        const t = m.find(x.target!)!
        const dmg = m.damage(x.uid!, x.a!, x.target!)
        if (dmg >= t.c.hp.length) return null
        const cost = energy(m.atkCosts(p, x.uid!, x.a!))
        // bTank: early and middle, an attack that faints nothing is made only when a Trap in hand can still be paid for afterwards ("attack if it is safe").
        if (W.bTank && (st === 'early' || st === 'middle') && trapNeed(m, p) > 0 && m.active(p).length - cost < trapNeed(m, p) && m.cookies(p).some((c) => dying(m, p, c.uid) || c.hp.length >= 2))
          return say(-1, `Game plan (Arena Blue, ${st}): this attack would leave the Trap in hand unpaid; tank and keep the Trap.`)
        // bReveal: Stardust Cookie's attack when its reveal is sure to hit (1 damage to all their Cookies).
        if (W.bReveal && m.rl(x.uid!).attacks[x.a!].then.some((y) => y.k === 'revealBottom')) {
          const f = (m.rl(x.uid!).attacks[x.a!].then.find((y) => y.k === 'revealBottom') as Extract<Step, { k: 'revealBottom' }>).f
          if (revealOdds(m, p, f) === 1) { inBlue = true; try { return say(score(m, x, i) + 15, 'Game plan (Arena Blue): the bottom card is a LV.2 Arena Cookie I put there, so this reveal is sure to hit.') } finally { inBlue = false } }
        }
      }
      return null
    }
    case 'optional': {
      if (x.t !== 'yes') return null
      const of = m.offer
      // The tuck after an attack (Earl Grey, Raspberry Mousse, Mozzarella Cookie): early and middle only for a hurt Cookie; later for one that has attacked, to attack again.
      if (W.bTuck && of && (of.costs.some((c) => c.k === 'ownCookie' && c.to === 'bottom') || of.steps.some((y) => y.k === 'toDeckBottom' && y.t === 'that'))) {
        const cands = m.cookies(p).filter((c) => c.uid !== x.uid && m.def(c.uid).lv <= 2)
        const hurt = cands.some((c) => c.hp.length < m.def(c.uid).hp)
        if (st === 'early' || st === 'middle') return say(hurt ? 8 : -1, hurt ? 'Game plan (Arena Blue): tuck the hurt Cookie; it comes back with fresh HP.' : 'Game plan (Arena Blue): never tuck a Cookie at full HP this early.')
        return say(hurt || cands.some((c) => c.rested) ? 8 : -1, 'Game plan (Arena Blue, late): tuck the Cookie that has attacked or is hurt, so another can attack and Popping Candy can come out.')
      }
      // bReveal: a card paid for a bottom reveal (Cream Soda Cookie's attack) only when the reveal is likely to hit.
      if (W.bReveal && of && of.costs.length && of.steps[0]?.k === 'revealBottom') {
        const odds = revealOdds(m, p, (of.steps[0] as Extract<Step, { k: 'revealBottom' }>).f)
        return say(odds >= 0.5 ? 6 * odds : -1, odds === 1 ? 'Game plan (Arena Blue): the bottom card is a LV.2 Arena Cookie I put there, so the reveal is sure to hit.' : `Game plan (Arena Blue): only about ${Math.round(odds * 100)}% that the reveal hits${odds < 0.5 ? ', not worth a card' : ''}.`)
      }
      return null
    }
    case 'discard': {
      if (x.uid == null) return null
      // Which of my Cookies pays for a tuck: the most hurt, then one that has attacked.
      if (/of your Cookies to pay/.test(r.text) && W.bTuck) { const c = m.find(x.uid)?.c; if (c) return say(10 + (m.def(x.uid).hp - c.hp.length) * 3 + (c.rested ? 2 : 0), 'Game plan (Arena Blue): tuck the most hurt Cookie.') }
      // bPlace: Pudding a la Mode puts a LV.2 Arena Cookie on the bottom for the next reveal, or a heal FLIP on top when my Cookie is hurt; Peppermint Cookie's FLIP puts a LV.2 Arena Cookie on the bottom.
      if (W.bPlace && /on the (top|bottom) of your deck/.test(r.text)) {
        const d = m.def(x.uid)
        const lv2 = isCookie(d) && d.type !== 'FLIP' && d.lv === 2 && m.fits(x.uid, { tag: 'Arena' } as Filt)
        const heal = d.type === 'FLIP' && /"k":"heal"/.test(JSON.stringify(m.rl(x.uid).flip))
        const hurt = m.cookies(p).some((c) => c.hp.length < m.def(c.uid).hp)
        const copies = P.hand.filter((u) => m.def(u).name === d.name).length
        return say((lv2 ? 8 + copies : 0) + (heal && hurt && /top/.test(r.text) ? 9 : 0) - keep(m, p, x.uid) * 0.2, lv2 ? 'Game plan (Arena Blue): a LV.2 Arena Cookie on the bottom, for the next reveal.' : heal && hurt ? 'Game plan (Arena Blue): a heal FLIP on top, to draw it next turn.' : 'The least useful card.')
      }
      return null
    }
    case 'mode': {
      // bPlace: Pudding's "top or bottom": a LV.2 Arena Cookie goes to the bottom, anything else on top.
      const nm = /^(.*): top or bottom of your deck\?$/.exec(r.text)?.[1]
      if (W.bPlace && nm) {
        const u = P.hand.find((v) => m.def(v).name === nm) ?? [...P.deck].reverse().find((v) => m.def(v).name === nm)
        const lv2 = u != null && m.def(u).type !== 'FLIP' && m.def(u).lv === 2 && m.fits(u, { tag: 'Arena' } as Filt)
        return say((i === 1) === lv2 ? 5 : 0, lv2 ? 'Game plan (Arena Blue): a LV.2 Arena Cookie goes to the bottom, for the next reveal.' : 'Game plan (Arena Blue): anything else goes on top, to draw it next.')
      }
      return null
    }
    case 'trap': {
      if (x.t !== 'trap' || x.uid == null) return null
      const ab = m.rl(x.uid).play
      if (!ab) return null
      // bReveal: Perfect Ending Pose works only when the bottom card is a LV.2 Arena Cookie: sure when I put one there, worthless when I know it is not.
      const rv = ab.steps.find((y) => y.k === 'revealBottom') as Extract<Step, { k: 'revealBottom' }> | undefined
      if (W.bReveal && rv) {
        const odds = revealOdds(m, p, rv.f)
        if (odds === 0) return say(0, 'Game plan (Arena Blue): the bottom card is not a LV.2 Arena Cookie, so this Trap would do nothing.')
        if (odds < 1) { inBlue = true; try { return say(score(m, x, i) * odds, `Game plan (Arena Blue): about ${Math.round(odds * 100)}% that the bottom card is a LV.2 Arena Cookie.`) } finally { inBlue = false } }
      }
      // bTrapMid: the cheap Traps first; Reversed Prophecy only when its draw works (5 cards or fewer in hand).
      if (W.bTrapMid) {
        inBlue = true
        try {
          const base = score(m, x, i)
          const draws = ab.steps.some((y) => y.k === 'if' && y.c.k === 'hand' && !m.holds(y.c, { p, self: x.uid!, sel: [] }))
          return say(base - energy(ab.costs) * 2 - (draws ? 2 : 0), 'Game plan (Arena Blue): the cheapest Trap that does the job, so energy is left for attacks.')
        } finally { inBlue = false }
      }
      return null
    }
    case 'support': {
      // bBig: Dark Choco Cookie is energy until it is the finisher.
      if ((W.bBig & 2) && x.uid != null && isBig(m, x.uid) && st !== 'late') return say(30, 'Game plan (Arena Blue): Dark Choco Cookie goes down only as the finisher, so until then it is energy.')
      return null
    }
    case 'replace': {
      // bBig: a LV.3 does not take a fainted Cookie's place unless it finishes or it is my last turn.
      if ((W.bBig & 4) && x.uid != null && isBig(m, x.uid) && m.breakLv(p) < 8) return say(-50, 'Game plan (Arena Blue): a LV.3 never takes a fainted Cookie\'s place early; only LV.2s should go to the break area.')
      return null
    }
  }
  return null
}
// ---- Arena Green's lines (Jeff, 2026-12-07), for a "Support-area loop" deck. Stages by the support area: early under 5, middle 5 or 6 (the loop starts), mid-late 7 or more; late when either break area is LV.6 or more. ----
// Ideal break area (Jeff): two LV.2s, Choco Drizzle Cookie and one LV.1 from a Refresh; the game ends with Choco Drizzle Cookie on the board.
function greenStage(m: Match, p: Side): Stage {
  if (m.breakLv(p) >= 6 || m.breakLv(other(p)) >= 6) return 'late'
  const n = m.P(p).support.length
  return n < W.gStart ? 'early' : n <= 6 ? 'middle' : 'midlate'
}
const isLoopPlan = (m: Match, p: Side) => fits(m, p, 'Support-area loop')
/** A big body that comes out of the support area and hits as it lands (Choco Drizzle Cookie). */
const landsHit = (m: Match, uid: number) => m.rl(uid).onPlay.some((q) => q.from === 'support' && q.steps.some((y) => y.k === 'dmg')) && m.def(uid).lv >= 3
function greenLine(m: Match, x: Opt, i: number): number | null {
  const r = m.req!
  const p = r.p, o = other(p), P = m.P(p)
  const st = greenStage(m, p)
  switch (r.kind) {
    case 'start': {
      // gOpen: a LV.2 with high HP takes the early hits (Strawberry Crepe Cookie first); not Truffle Cookie, Moon Rabbit Cookie, a LV.3 or a FLIP card when such a LV.2 is in hand.
      if (!W.gOpen || x.uid == null) return null
      const d = m.def(x.uid)
      const good = (u: number) => m.def(u).type === 'Cookie' && m.def(u).lv === 2 && m.def(u).hp >= 4 && !tucks(m, u)
      if (!r.opts.some((y) => y.uid != null && good(y.uid))) return null
      return say(good(x.uid) ? 20 + d.hp : 0, good(x.uid) ? `Game plan (Arena Green, early): ${d.name}, a LV.2 with ${d.hp} HP, takes the early hits.` : 'Game plan (Arena Green): a high-HP LV.2 starts instead.')
    }
    case 'main': {
      // gBuild: before 5 support cards no Cookie comes out of the support area (the Stadium, Truffle Cookie), unless it makes a faint or my battle area is empty.
      if (W.gBuild && st === 'early' && (x.t === 'skill' || x.t === 'stage') && x.uid != null) {
        const ab = x.t === 'skill' ? m.rl(x.uid).skills[x.a!] : null
        // (Not a Cookie down to its last HP card that takes itself off the table: Jeff, review of game 178, "Truffle was at 1 HP, so I tucked it in first".)
        const saving = /"k":"trashThis"/.test(JSON.stringify(ab)) && (m.find(x.uid)?.c.hp.length ?? 9) <= 1
        if (ab && !saving && findRevive(ab.steps) && m.cookies(p).length && !P.support.some((v) => isCookie(m.def(v.uid)) && bringKill(m, p, v.uid) > 0)) return say(-1, 'Game plan (Arena Green, early): the loop starts at 5 support cards; until then the support area is built, not spent.')
      }
      // gLate: Mystic Flour Cookie's skill (2 HP cards off every one of their Cookies) when it faints a Cookie.
      if (W.gLate && x.t === 'skill' && x.uid != null && m.rl(x.uid).skills[x.a!]?.steps.some((y) => y.k === 'if' && y.steps.some((z) => z.k === 'hpTrash'))) {
        const n = m.cookies(o).filter((c) => c.hp.length <= 2).length
        if (n) return say(n >= 2 || m.cookies(o).some((c) => c.hp.length <= 2 && m.breakLv(o) + m.def(c.uid).lv >= 10) ? 160 : 110, `Game plan (Arena Green, late): Mystic Flour Cookie's skill faints ${n} of their Cookies.`)
      }
      // gFaerie: mid-late, Apple Faerie Cookie comes out first, when it can attack this turn.
      if (W.gFaerie && x.t === 'extra' && x.uid != null && (st === 'midlate' || st === 'late') && m.def(x.uid).lv <= 2 && m.s.turn > 1 && m.rl(x.uid).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= m.active(p).length))
        return say(95, 'Game plan (Arena Green, mid-late): the Extra Deck Cookie comes out first for its extra damage.')
      return null
    }
    case 'take': {
      // gTarget: the Cookie brought out of the support area is Green Tea Mousse Cookie; Choco Drizzle Cookie only when its 2 damage faints a Cookie, or late as the end board.
      if (!W.gTarget || x.uid == null || !/play up to 1/.test(r.text)) return null
      if (!P.support.some((v) => v.uid === x.uid)) return null
      if (landsHit(m, x.uid)) {
        if (bringKill(m, p, x.uid) > 0) return null
        // gEndLv (0: off): an earlier try kept Choco Drizzle Cookie for when their break area is LV.8 or more, copying Jeff. The win chances of every play disagreed
        // (2026-12-08, swing.ts: which Cookie to bring out, 16 of 43 winning plays with it, 26 without and with gChip), so it is off.
        if (st === 'late' && m.breakLv(o) >= W.gEndLv) return say(70, 'Game plan (Arena Green, late): Choco Drizzle Cookie comes out as the end board, once their break area is LV.8 or more.')
        // gChip (daily study 2026-12-08, win chances of every play in the recorded games): its 2 damage as it lands is worth bringing it before a faint is possible
        // when it leaves their Cookie in range of my next attack (the Cookie it hits has no more HP than 2 plus my best attack), or when they have no Trap energy to answer.
        if (W.gChip) {
          const myHit = Math.max(0, ...m.cookies(p).flatMap((c) => m.rl(c.uid).attacks.map((at) => at.dmg)))
          const set = m.cookies(o).some((c) => c.hp.length <= 2 + myHit)
          if (set || (W.gChip >= 2 && m.active(o).length === 0)) return say(W.gChip >= 3 ? 65 : 61, 'Game plan (Arena Green): Choco Drizzle Cookie\'s 2 damage as it lands sets up a faint with my next attack, so it comes out now.')
        }
        return say(1, 'Game plan (Arena Green): Choco Drizzle Cookie waits until its 2 damage faints a Cookie, or until the end.')
      }
      if (/Green Tea Mousse/.test(m.def(x.uid).name)) return say(60 + (m.def(x.uid).no === 'P-104' ? 2 : 0), 'Game plan (Arena Green): Green Tea Mousse Cookie comes out of the support area.')
      return null
    }
    case 'replace': {
      // gBreak: Moon Rabbit Cookie is not a body to faint (it belongs in hand); late, Choco Drizzle Cookie is the end board.
      if (!W.gBreak || x.uid == null) return null
      if ((W.gBreak & 1) && /Moon Rabbit/.test(m.def(x.uid).name) && r.opts.some((y) => y.uid != null && !/Moon Rabbit/.test(m.def(y.uid).name))) return say(-20, 'Game plan (Arena Green): Moon Rabbit Cookie belongs in hand for the loop, not in the break area.')
      if ((W.gBreak & 2) && st === 'late' && /Choco Drizzle/.test(m.def(x.uid).name)) return say(450, 'Game plan (Arena Green, late): Choco Drizzle Cookie is the end board.')
      return null
    }
  }
  return null
}
// ---- Lines for the other plans (2026-12-07), written the way Jeff planned Arena Blue and Arena Green: stages, then the moves each stage wants. Each one tested in 100 mirror games of its own deck. ----
function planLine(m: Match, x: Opt, i: number): number | null {
  const r = m.req!
  const p = r.p, o = other(p), P = m.P(p)
  const is = (style: string) => fits(m, p, style)
  const st = stageOf(m, p)
  const actSteps = (u: number) => (x.t === 'item' ? m.rl(u).play?.steps : x.t === 'skill' ? m.rl(u).skills[x.a!]?.steps : undefined) ?? []
  { const v = bs13Line(m, x, i); if (v != null) return v }
  if (r.kind === 'main') {
    // All-out damage (Red Arena). rTwo: two Cookies on the table is the normal ("the one deck where two Cookies is the normal").
    if (is('All-out damage') && W.rTwo && (W.rTwo < 2 || st !== 'early') && x.t === 'play' && m.cookies(p).length === 1 && m.def(x.uid!).type === 'Cookie' && m.def(x.uid!).lv <= 2 && m.fits(x.uid!, { tag: 'Arena' } as Filt))
      return say(75 + m.def(x.uid!).hp, 'Game plan (Red Arena): two Cookies on the table, so both can attack and be set active again.')
    // rAgain: an effect that sets my Cookie active (Strawberry Mochi Cookie, Limited Edition Record, Bacon Roll Cookie) goes on one that has attacked and can pay to attack again.
    if (is('All-out damage') && W.rAgain && (x.t === 'item' || x.t === 'skill') && actSteps(x.uid!).some((y) => y.k === 'active')) {
      const cost = x.t === 'item' ? energy(m.rl(x.uid!).play!.costs) : energy(m.rl(x.uid!).skills[x.a!].costs)
      const again = m.cookies(p).some((c) => c.rested && c.uid !== x.uid && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) <= m.active(p).length - cost))
      return say(again ? 80 : -2, again ? 'Game plan (Red Arena): set a Cookie that has attacked active, and attack again.' : 'Game plan (Red Arena): no Cookie could attack again yet, so this waits.')
    }
    // rBomb: Giant Cherry Bomb (3 damage) only when it faints a Cookie.
    if (is('All-out damage') && W.rBomb && x.t === 'item' && actSteps(x.uid!).some((y) => y.k === 'dmg' && y.n >= 3)) {
      const kill = m.cookies(o).some((c) => c.hp.length <= 3)
      return say(kill ? 120 : -3, kill ? 'Game plan (Red Arena): the 3 damage faints a Cookie.' : 'Game plan (Red Arena): 3 damage that faints nothing is saved for a faint.')
    }
    // Special Play bodies (Black DEC). kDEC: Dark Enchantress Cookie comes out by Special Play as soon as it can, above all with 4 or more cards in their support area (1 damage to all of theirs).
    if (is('Special Play boss') && W.kDEC && x.t === 'play' && /^Special Play/.test(x.label ?? '') && m.def(x.uid!).lv >= 3)
      return say(m.P(o).support.length >= 4 ? 130 : W.kDEC >= 2 ? -1 : 90, 'Game plan (Black DEC): get Dark Enchantress Cookie out, best with 4 or more cards in their support area (1 damage to all of theirs).')
    // kSpecial: the Special Play Cookies come out by trading a LV.1 body, in every stage: the deck wants bodies out.
    if (is('Special Play bodies') && W.kSpecial && x.t === 'play' && /^Special Play/.test(x.label ?? ''))
      return say(85 + m.def(x.uid!).hp, 'Game plan (Special Play): trade a LV.1 body for a bigger Special Play Cookie.')
    // Blocker wall (Purple Arena). pMoon: Moonlight Cookie when they have two Cookies out (it trashes one of them).
    if (is('Blocker wall') && W.pMoon && x.t === 'play' && m.rl(x.uid!).onPlay.some((q) => q.steps.some((y) => y.k === 'if' && y.c.k === 'oppCookies')) && m.cookies(o).length >= 2)
      return say(130, 'Game plan (Purple Arena): Moonlight Cookie trashes one of their two Cookies.')
    // Sacrifice engine (Purple). uTrade: Little Star trades my LV.1 for one of their LV.2 Cookies.
    if (is('Sacrifice engine') && W.uTrade && x.t === 'item' && m.rl(x.uid!).play?.costs.some((c) => c.k === 'ownCookie' && c.to === 'trash')) {
      const big = m.cookies(o).some((c) => m.def(c.uid).lv === 2)
      return say(big ? 110 : -2, big ? 'Game plan (Purple): my LV.1 for their LV.2.' : 'Game plan (Purple): no LV.2 of theirs to trade for.')
    }
    // Break-area engine (Arena Yellow). yKouign: once the engine is on, Kouign-Amann Cookie comes down for its 2 damage.
    if (is('Break-area engine') && W.yKouign && x.t === 'play' && brkShort(m, p) === 0 && m.rl(x.uid!).onPlay.some((q) => !q.from && q.steps.some((y) => y.k === 'dmg') && energy(q.costs) <= m.active(p).length))
      return say(80, 'Game plan (Arena Yellow): the engine is on, so Kouign-Amann Cookie comes down for its 2 damage.')
  }
  // yMull (Jeff, review of game 226: "Arena Yellow wants to play effective level 1s early"; in game 229 he redrew his own Arena Yellow hand with two): a break-area engine redraws a hand
  // with fewer than three LV.1 Cookies that are not FLIP cards. They are its attackers and what it places in the break area.
  if (r.kind === 'mulligan' && is('Break-area engine') && W.yMull && P.hand.filter((u) => m.def(u).type === 'Cookie' && m.def(u).lv === 1).length < W.yMull)
    return say(x.t === 'keep' ? 1 : 2, 'Jeff, review of game 226: Arena Yellow wants to play effective LV.1 Cookies early, so a hand with fewer than three of them (FLIP cards not counted) is redrawn.')
  // yStart (Jeff, review of game 226: "Level 1 is better in Arena Yellow") and rStart (his Red Arena wins: Rye Cookie starts, 3 of 3, over Choco Drizzle Cookie and Parfait Cookie):
  // in a break-area engine and in an all-out damage deck the first Cookie is a LV.1 that is not a FLIP card. It gives up one level, and the LV.2s stay in hand for the turn they attack.
  // Among the LV.1s, one whose attack places a Cookie in my break area starts the engine (Clotted Cream Cookie, his start in games 226 and 229).
  // Jeff, 2026-12-16: "Fire Spirit is a great starter for red" (only Fire Spirit Cookie, not other LV.3s). He starts it 23 times of 24 when it is in his opening hand.
  if (r.kind === 'start' && x.uid != null && W.fireStart && r.opts.some((y) => y.uid != null && fireSpirit(m, y.uid))) return say(fireSpirit(m, x.uid) ? 100 : 0, 'Jeff: Fire Spirit Cookie is a great starter for Red.')
  if (r.kind === 'start' && x.uid != null && ((is('Break-area engine') && W.yStart) || (is('All-out damage') && W.rStart))) {
    const one = (u: number) => m.def(u).type === 'Cookie' && m.def(u).lv === 1
    if (r.opts.some((y) => y.uid != null && one(y.uid))) {
      const d = m.def(x.uid)
      const fills = /"k":"handToBreak"/.test(JSON.stringify(m.rl(x.uid).attacks.map((at) => at.then)))
      const back = /"k":"recover"/.test(JSON.stringify(m.rl(x.uid).attacks.map((at) => at.then)))
      return say(one(x.uid) ? 30 + d.hp + (fills ? 4 : 0) + (back ? 1 : 0) : 0, one(x.uid) ? `Jeff: in this deck a LV.1 starts (${d.name}); it gives up only one level and the bigger Cookies stay in hand.` : 'Jeff: in this deck a LV.1 starts, not a bigger Cookie.')
    }
  }
  if (r.kind === 'start' && W.xOpen && x.uid != null && ['All-out damage', 'Special Play bodies', 'Special Play boss', 'Break-area engine'].some(is)) {
    // xOpen: the first Cookie is the LV.2 (or LV.1) with the most HP that is not a FLIP card or a LV.3.
    const d = m.def(x.uid)
    return say(d.type === 'FLIP' || d.lv >= 3 ? -10 : d.hp * 3 + d.lv, `Game plan: ${d.name} (${d.hp} HP) starts and takes the early hits.`)
  }
  // yTen (Jeff, 2026-12-15: "Arena Yellow should also avoid going to 10, should aim to go 11 or 12, by placing Level 3 or 2 from hand or utilizing the extra deck"):
  // from break LV.8 (a coming Refresh counted), the Cookie that comes down is one whose faint takes the break area past 10, a LV.3 at 8 and a LV.2 or LV.3 at 9, from hand or the
  // Extra Deck; one whose faint lands on exactly 10 waits while such a Cookie can come down instead.
  if (W.yTen && is('Break-area engine') && (r.kind === 'replace' || (r.kind === 'main' && (x.t === 'play' || x.t === 'extra'))) && x.uid != null && isCookie(m.def(x.uid)) && brkSoon(m, p) >= 8 && brkSoon(m, p) < 10) {
    const b = W.yTen >= 2 ? brkSoon(m, p) : m.breakLv(p)
    const up = (u: number) => b + m.def(u).lv >= 11 && (!W.yTenFlip || m.def(u).type !== 'FLIP')
    const alt = r.opts.some((y) => y.uid != null && y.uid !== x.uid && (y.t === x.t || r.kind === 'replace' || y.t === 'play' || y.t === 'extra') && isCookie(m.def(y.uid)) && up(y.uid))
    if (!up(x.uid) && alt && (r.kind === 'replace' || W.yTenHold)) return say(r.kind === 'replace' ? -60 : -4, 'Jeff: Arena Yellow avoids landing on exactly 10. From break LV.8 a LV.2 or LV.3 that takes it past 10 comes down instead of this one.')
    if (up(x.uid) && (r.kind === 'replace' || !m.cookies(p).length || lastStand(m, p, x.uid))) return say(r.kind === 'replace' ? 600 + m.def(x.uid).hp : 520 + m.def(x.uid).hp, 'Jeff: Arena Yellow aims for 11 or 12. From break LV.8 the Cookie that comes down is a LV.2 or LV.3 whose faint takes the break area past 10.')
  }
  if (r.kind === 'main' && is('Break-area engine')) {
    // yExtra: Clotted Cream Cookie from the Extra Deck once the engine is on, when it can attack this turn.
    if (W.yExtra && x.t === 'extra' && m.def(x.uid!).lv <= 2 && m.s.turn > 1 && m.rl(x.uid!).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= m.active(p).length))
      return say(90, 'Game plan (Arena Yellow, middle): the Extra Deck LV.2 comes out with the engine on and attacks.')
    // yBig: a LV.3 (Financier Cookie, Strawberry Stick Cookie, the Extra Deck LV.3s) comes down only late or to finish; the break area is for LV.1s.
    if (W.yBig && (x.t === 'play' || x.t === 'extra') && isBig(m, x.uid!) && m.cookies(p).length && st !== 'late' && !bigNow(m, p, x.uid!, 0))
      return say(-3, 'Game plan (Arena Yellow): a LV.3 comes down late or to finish; the break area is for LV.1s.')
  }
  if (r.kind === 'replace' && is('Break-area engine') && W.yBig && x.uid != null && isBig(m, x.uid) && m.breakLv(p) < 8 && st !== 'late')
    return say(-50, 'Game plan (Arena Yellow): a LV.3 does not take a fainted Cookie\'s place early.')
  if (r.kind === 'main' && is('All-out damage')) {
    // rBacon: Bacon Roll Cookie comes down when one of my Cookies has attacked, so its skill (+1 and set active) gives an extra attack at once.
    if (W.rBacon && x.t === 'play' && isBig(m, x.uid!) && m.rl(x.uid!).skills.some((ab) => ab.steps.some((y) => y.k === 'active'))) {
      const again = m.cookies(p).some((c) => c.rested && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + 1 <= m.active(p).length))
      if (again) return say(85, 'Game plan (Red Arena): Bacon Roll Cookie comes down to set a Cookie that has attacked active again.')
      if (st === 'early') return say(-3, 'Game plan (Red Arena): Bacon Roll Cookie waits until a Cookie has attacked.')
    }
    // rRuin: Avatar of Ruin as soon as it can come out (1 damage to all of theirs).
    if (W.rRuin && x.t === 'extra' && m.rl(x.uid!).onPlay.some((q) => q.steps.some((y) => y.k === 'dmg' && y.t === 'allOpp'))) return say(120, 'Game plan (Red Arena, late): Avatar of Ruin comes out and hits all of theirs.')
  }
  if (r.kind === 'main' && (is('Special Play bodies') || is('Special Play boss'))) {
    // kStage: the Stage (Coffee Truck, Dark Enchantress's Castle) early.
    if (W.kStage && x.t === 'stage' && !P.stage) return say(90, 'Game plan (Black): the Stage goes down early.')
    // kMush: Poison Mushroom Cookie from the Extra Deck as soon as it can (+1 attack for the others).
    if (W.kMush && x.t === 'extra' && m.rl(x.uid!).statics.some((y) => y.k === 'aura')) return say(110, 'Game plan (Black Arena): Poison Mushroom Cookie comes out for +1 attack on the others.')
    // kAwaken: awaken Dark Enchantress Cookie into LV.5 whenever it can.
    if (W.kAwaken && x.t === 'awaken') return say(200, 'Game plan (Black DEC): awaken Dark Enchantress Cookie.')
  }
  if (r.kind === 'optional' && x.t === 'yes' && is('Sacrifice engine') && W.uTrade && m.offer?.steps.some((y) => y.k === 'select' && y.sel.who === 'you')) {
    // uTrade: Starfruit Cookie's On Play, my LV.1 for their LV.2.
    const big = m.cookies(o).some((c) => m.def(c.uid).lv === 2)
    const mine = m.cookies(p).some((c) => c.uid !== x.uid && m.def(c.uid).lv === 1)
    return say(big && mine ? 12 : -1, 'Game plan (Purple): trade my LV.1 for their LV.2, not more.')
  }
  if (r.kind === 'target' && is('Blocker wall') && W.pBonbon && x.t !== 'none' && x.uid != null && m.after?.k === 'trash' && m.find(x.uid)?.p === p) {
    // pBonbon: Chocolate Bonbon Cookie trashes my hurt LV.2 or lower Cookie (it is fresh again later), not a healthy one.
    const c = m.find(x.uid)!.c
    const hurt = m.def(x.uid).hp - c.hp.length
    return say(hurt ? 6 + hurt : 0.3, hurt ? 'Game plan (Purple Arena): Chocolate Bonbon Cookie trashes my hurt Cookie.' : 'Game plan (Purple Arena): not a healthy Cookie.')
  }
  return null
}
// ---- Gameplans for EcoEco's BS13 decks (Jeff, 2026-12-18: "make gameplans for each deck"; he picked all 9). Each one checked against the same deck without it. ----
const houndC = (m: Match, u: number) => isCookie(m.def(u)) && m.def(u).type !== 'FLIP' && m.def(u).hp <= 1 && m.rl(u).onFaint.some((q) => q.yourTurn)
const faintCost = (costs?: Cost[]) => !!costs?.some((c) => c.k === 'ownCookie' && c.to === 'faint')
/** An option this turn that makes one of my own Cookies faint on purpose (Burning Spice Cookie's skill, Cake Hound's Crown, an attack that makes my Cookie faint). */
function faintWay(m: Match, x: Opt): boolean {
  if (x.uid == null) return false
  const rl = m.rl(x.uid)
  if (x.t === 'skill') return faintCost(rl.skills[x.a!]?.costs)
  if (x.t === 'item') return faintCost(rl.play?.costs)
  if (x.t === 'attack') { const at = rl.attacks[x.a!]; return !!at && /"to":"faint"|"k":"faint"/.test(JSON.stringify(at.then)) }
  return false
}
/** A skill that puts this Cookie (and a Cookie from hand) in my break area, then plays a named Cookie from my break area (Burnt Cheese Cookie, Smoked Cheese Cookie).
 * What the whole move adds to my break level, or null when it brings nothing back or could take my break area to 10 on the way. */
function riseCost(m: Match, p: Side, uid: number, steps?: Step[]): number | null {
  const js = JSON.stringify(steps ?? [])
  if (!/"k":"thisToBreak"/.test(js) || !/"k":"revive"[^\]]*"from":"brk"/.test(js)) return null
  const name = /"k":"revive","n":\d+,"f":\{[^}]*"name":"([^"]+)"/.exec(js)?.[1]
  const fs = /"k":"handToBreak","n":\d+,"f":(\{[^}]*\})/.exec(js)?.[1]
  if (!name || !fs) return null
  const P = m.P(p)
  if (!P.brk.some((u) => isCookie(m.def(u)))) return null
  const f = JSON.parse(fs) as Filt
  const pay = P.hand.filter((u) => u !== uid && isCookie(m.def(u)) && m.fits(u, f))
  if (!pay.length) return null
  const lv = m.def(uid).lv
  // Best: the Cookie paid from hand is the one played back out (net: only this Cookie's level). Else one is already in the break area, and the cheapest hand Cookie pays.
  const back = pay.some((u) => m.def(u).name === name) || P.brk.some((u) => m.def(u).name === name)
  if (!back) return null
  const payLv = pay.some((u) => m.def(u).name === name) ? Math.max(...pay.filter((u) => m.def(u).name === name).map((u) => m.def(u).lv)) : Math.min(...pay.map((u) => m.def(u).lv))
  // On the way the break area holds this Cookie and the paid one at once (checked before the Cookie comes back out).
  if (m.breakLv(p) + lv + payLv >= 10) return null
  return lv + (pay.some((u) => m.def(u).name === name) ? 0 : payLv)
}
const oppFlips = (m: Match, p: Side) => m.P(other(p)).support.filter((v) => m.def(v.uid).type === 'FLIP').length
function bs13Line(m: Match, x: Opt, i: number): number | null {
  const r = m.req!
  const p = r.p, o = other(p)
  const is = (style: string) => fits(m, p, style)
  if (is('Play from break area') && W.cRise) {
    // cRise (BS13 Cheese): Burnt Cheese Cookie and Smoked Cheese Cookie put themselves and a Golden Cheese Cookie from hand in the break area, then play Golden Cheese Cookie
    // (LV.3) from there: a big Cookie for the price of a small one. Done whenever the break area stays clear of 10 (a coming Refresh counted).
    if (r.kind === 'main' && x.t === 'skill' && x.uid != null) {
      const add = riseCost(m, p, x.uid, m.rl(x.uid).skills[x.a!]?.steps)
      const big = m.cookies(p).some((c) => c.uid !== x.uid && m.def(c.uid).lv >= 3)
      const hurt = (() => { const c = m.find(x.uid!)?.c; return !!c && c.hp.length < m.def(x.uid!).hp })()
      const gate = W.cRise === 1 || (W.cRise === 2 && !big) || (W.cRise === 3 && !big && (hurt || m.breakLv(p) >= 5)) || (W.cRise === 4 && !big && add === 1)
      if (add != null && gate && brkSoon(m, p) + add < 10 && m.breakLv(p) + add <= 8) return say(105 - add * 5, 'Game plan (Cheese): put this Cookie in the break area and play Golden Cheese Cookie from there.')
    }
    if (r.kind === 'optional' && x.t === 'yes' && m.offer?.costs.some((c) => c.k === 'both' && (c as any).a?.k === 'thisToBreak')) {
      const self = m.offer && m.req && (m as any).asking
      void self
      const js = JSON.stringify(m.offer.costs) + JSON.stringify(m.offer.steps)
      if (/"k":"revive"[^\]]*"from":"brk"/.test(js)) {
        const src = m.cookies(p).map((c) => c.uid).find((u) => m.rl(u).skills.some((ab) => JSON.stringify(ab.steps).includes(JSON.stringify(m.offer!.steps))))
        const add = src != null ? riseCost(m, p, src, m.rl(src).skills.find((ab) => JSON.stringify(ab.steps).includes(JSON.stringify(m.offer!.steps)))?.steps) : null
        return say(add != null && brkSoon(m, p) + add < 10 ? 15 : -1, 'Game plan (Cheese): pay with Golden Cheese Cookie, then play it back out of the break area.')
      }
    }
    // The Cookie paid from hand is a Golden Cheese Cookie, so the same card comes back out.
    if (r.kind === 'discard' && x.uid != null && /from your hand into your break area to pay/.test(r.text) && m.s.active === p) {
      const gold = (u: number) => m.def(u).name === 'Golden Cheese Cookie' && isCookie(m.def(u))
      if (r.opts.some((y) => y.uid != null && gold(y.uid))) return say(gold(x.uid) ? 50 + m.def(x.uid).hp : 5 - m.def(x.uid).lv, 'Game plan (Cheese): Golden Cheese Cookie goes in, to come straight back out.')
    }
    // City of Eternal Gold heals the LV.3 played from the break area this turn.
    if (r.kind === 'main' && x.t === 'skill' && x.uid != null && m.P(p).stage?.uid === x.uid && /"fromBrk":true/.test(JSON.stringify(m.rl(x.uid).skills[x.a!]?.steps)) && m.cookies(p).some((c) => c.from === 'brk' && c.at === m.s.turn && m.def(c.uid).lv === 3))
      return say(70, 'Game plan (Cheese): City of Eternal Gold heals the Golden Cheese Cookie that just came out of the break area.')
  }
  if (is('Cake Hound sacrifice') && W.hSac) {
    const mineH = m.cookies(p).filter((c) => houndC(m, c.uid))
    if (r.kind === 'main' && m.s.active === p) {
      // hSac: a Cake Hound comes down on my turn only when something can make it faint this turn (its effect, and it leaves the break area for the trash).
      if (x.t === 'play' && x.uid != null && houndC(m, x.uid) && m.cookies(p).length) {
        const way = r.opts.some((y) => y !== x && faintWay(m, y))
        return say(way ? 95 : -4, way ? 'Game plan (Cake Hound): a Cake Hound comes down to be made to faint this turn, for its effect.' : 'Game plan (Cake Hound): nothing can make it faint this turn, so the Cake Hound waits in hand (on 1 HP it is a free knockout).')
      }
      // A skill or item that makes my own Cookie faint is used on a Cake Hound.
      if ((x.t === 'skill' || x.t === 'item') && faintWay(m, x) && mineH.length) {
        if (x.t === 'item' && /"k":"recover"/.test(JSON.stringify(m.rl(x.uid!).play?.steps)) && !m.P(p).trash.some((u) => m.def(u).type === 'Cookie' && m.def(u).lv === 1)) return null
        return say(110, 'Game plan (Cake Hound): make a Cake Hound faint on my turn, for this effect and its own.')
      }
    }
    // hStart: the first Cookie is not a Cake Hound (on 1 HP it faints in the opponent's first turn, for nothing).
    if (W.hStart && r.kind === 'start' && x.uid != null && r.opts.some((y) => y.uid != null && isCookie(m.def(y.uid)) && m.def(y.uid).type !== 'FLIP' && !houndC(m, y.uid))) {
      const d = m.def(x.uid)
      if (houndC(m, x.uid) || d.type === 'FLIP' || d.lv >= 3) return say(-10, 'Game plan (Cake Hound): a Cake Hound does not start.')
      return say(W.hStart >= 2 ? 20 + d.hp * 3 : 20 + (d.lv === 1 ? 10 : 0) + d.hp, `Game plan (Cake Hound): ${d.name} starts and takes the early hits.`)
    }
    // hRep: in the opponent's turn, a fainted Cookie's place goes to a Cookie that is not a Cake Hound (one on 1 HP there is their free knockout, its effect wasted).
    if (W.hRep && r.kind === 'replace' && m.s.active !== p && x.uid != null && houndC(m, x.uid) && r.opts.some((y) => y.uid != null && isCookie(m.def(y.uid)) && !houndC(m, y.uid)))
      return say(-40, 'Game plan (Cake Hound): not a Cake Hound in the opponent\'s turn; it would faint there for nothing.')
    // The extra cost of an attack (make one of my Cookies faint) is paid with a Cake Hound.
    if (r.kind === 'optional' && x.t === 'yes' && m.s.active === p && faintCost(m.offer?.costs) && mineH.length) return say(12, 'Game plan (Cake Hound): a Cake Hound pays, and its faint effect works on my turn.')
  }
  if (is('LV.1 swarm') && W.rSwarm) {
    const P = m.P(p)
    const act = P.support.filter((v) => !v.rested).length
    if (r.kind === 'main' && m.s.active === p) {
      // Shadow Milk Cookie comes out as soon as it can (two LV.1 Cookies fainted in the opponent's turn): it takes a card from their hand as HP.
      if (x.t === 'extra' && x.uid != null && /"k":"prevFainted"/.test(JSON.stringify(m.rl(x.uid).extra ?? null)) && m.breakLv(p) + m.def(x.uid).lv < 10)
        return say(90, 'Game plan (LV.1 swarm): Shadow Milk Cookie comes out after two LV.1 Cookies fainted.')
      // Atelier of Lies: +1 attack damage to two Cookies once one of mine holds an opponent's card as HP, when an attack can still be paid after it.
      if (W.rSwarm >= 1 && x.t === 'skill' && x.uid != null && P.stage?.uid === x.uid) {
        const ab = m.rl(x.uid).skills[x.a!]
        const st = ab?.steps[0]
        if (st?.k === 'if' && st.c.k === 'stolenHp' && m.holds(st.c, { p, self: x.uid, sel: [] } as any)) {
          const left = act - energy(ab.costs)
          const can = m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((_, a) => energy(m.atkCosts(p, c.uid, a)) <= left))
          if (can && m.cookies(o).length) return say(95, 'Game plan (LV.1 swarm): Atelier of Lies adds 1 damage before attacking.')
        }
      }
    }
  }
  // eTax: Eternal Sugar Cookie BS11 raises an opposing Cookie's attack cost for their next turn, for free (it was never used: 0 of 2,640 chances in BS13 Yam Time).
  if (W.eTax && r.kind === 'main' && m.s.active === p && x.t === 'skill' && x.uid != null && m.cookies(o).length) {
    const ab = m.rl(x.uid).skills[x.a!]
    if (ab && !ab.costs.length && /"k":"cost","t":"that","n":1,"color":"N","dur":"oppTurn"/.test(JSON.stringify(ab.steps))) {
      const st = ab.steps[0]
      if (st.k !== 'if' || m.holds(st.c, { p, self: x.uid, sel: [] } as any)) return say(85, 'Eternal Sugar Cookie makes the opponent\'s attack cost 1 more next turn, for free.')
    }
  }
  if (is('Face-up HP') && W.yUp && r.kind === 'main' && m.s.active === p) {
    // yUp (BS13 Yam Time): The Halite Monastery turns an HP card face-up for free; Candied Yam Cookie, Kaymak Cookie and Halite Gauntlet Cookie spend them.
    const down = m.cookies(p).some((c) => c.hp.some((h) => !h.up))
    if (x.t === 'skill' && x.uid != null && m.P(p).stage?.uid === x.uid && down) {
      const ab = m.rl(x.uid).skills[x.a!]
      if (ab && !ab.costs.some((c) => c.k === 'energy') && /"k":"hpUp"/.test(JSON.stringify(ab.steps))) return say(88, 'Game plan (Face-up HP): The Halite Monastery turns an HP card face-up.')
    }
    if (x.t === 'extra' && x.uid != null && /"k":"faceUp"/.test(JSON.stringify(m.rl(x.uid).extra ?? null)) && m.breakLv(p) + m.def(x.uid).lv < 10)
      return say(88, 'Game plan (Face-up HP): Halite Gauntlet Cookie comes out once 3 HP cards are face-up.')
  }
  if (is('Heal engine') && W.eHeal && r.kind === 'main' && m.s.active === p) {
    // eHeal (BS13 ESC): Sugar Paradise trades an HP card for a fresh one, which counts as HP added this turn and switches on Cream Ferret Cookie (+2 damage),
    // Sugarfly Cookie (draw), Wedding Cake Cookie (+1 HP) and Warden of the Heart (extra, break area LV.5 or higher).
    const healed = m.holds({ k: 'turn', what: 'healed' } as any, { p, self: x.uid ?? -1, sel: [] } as any)
    const payoff = (y: Opt) => y.t === 'skill' && y.uid != null && /"k":"turn","what":"healed"/.test(JSON.stringify(m.rl(y.uid).skills[y.a!]?.steps ?? []))
    const ab = x.t === 'skill' && x.uid != null ? m.rl(x.uid).skills[x.a!] : undefined
    if (ab && !healed && ab.costs.some((c) => c.k === 'hpTopAny') && m.cookies(p).some((c) => c.hp.length >= 2 && m.def(c.uid).color === 'Yellow')) {
      const warden = m.P(p).extra.some((u) => /"what":"healed"/.test(JSON.stringify(m.rl(u).extra ?? null))) && m.breakLv(p) >= 5 && m.cookies(p).length < 2
      if (r.opts.some((y) => y !== x && payoff(y)) || warden) return say(92, 'Game plan (Heal engine): Sugar Paradise adds HP, to switch on the Cookies that need it.')
    }
    if (healed && payoff(x)) return say(93, 'Game plan (Heal engine): HP was added this turn, so this skill works now.')
  }
  if (W.hAnc && r.kind === 'main' && m.s.active === p && x.t === 'play' && x.uid != null && m.def(x.uid).type !== 'FLIP' && isCookie(m.def(x.uid))) {
    // hAnc (BS13 Hollyberry): a second Ancient Cookie joins the first when a Hollyberry Cookie on the table or in play gets +2 damage for it
    // (Passion's Protection BS9, Song of the Aegis BS11): the synergy Jeff's hold rule allows.
    const anc = (u: number) => m.fits(u, { tag: 'Ancient' } as Filt)
    const two = (u: number) => /"k":"has","who":"you","other":true,"f":\{"tag":"Ancient"\}/.test(JSON.stringify(m.rl(u)))
    const mine = m.cookies(p)
    if (anc(x.uid) && mine.length === 1 && anc(mine[0].uid) && (two(x.uid) || two(mine[0].uid)) && brkSoon(m, p) + m.def(x.uid).lv < 10 && m.breakLv(p) + m.def(x.uid).lv < 10)
      return say(85, 'Game plan (Ancients): a second Ancient Cookie, for the Hollyberry Cookie +2 damage.')
  }
  if (is('FLIP flood') && W.fSwap) {
    const P = m.P(p)
    const act = P.support.filter((v) => !v.rested).length
    // fSwap: Leek Cookie and Mystical Bamboo Forest move FLIP cards into the opponent's support area before attacking (Herb Cookie, Bamboo Blade, the traps
    // and Bamboo Blade Cookie's extra all count them; Bamboo Blade Cookie's attack hits every opponent Cookie once a card went in this turn).
    if (r.kind === 'main' && m.s.active === p && x.t === 'skill' && x.uid != null) {
      const ab = m.rl(x.uid).skills[x.a!]
      const g = swapGain(m, p)
      // Jeff, 2026-12-21 (replay r2ucqWhWJ turn 19): also right before Bamboo Blade Cookie attacks, for its +1 to every Cookie.
      const sweep = !!DSW.bambooSwapFirst && !!ab && sweepSoon(m, p, energy(ab.costs))
      if (ab && /"k":"flipSwap"/.test(JSON.stringify(ab.steps)) && (g > 0 || sweep)) {
        const pay = energy(ab.costs)
        const attacker = m.cookies(p).some((c) => !c.rested)
        if (!pay) return say(100, 'Game plan (FLIP flood): move a FLIP card into the opponent\'s support area before attacking.')
        if (W.fSwap === 1 || act - pay >= 3 || !attacker) return say(96, 'Game plan (FLIP flood): Mystical Bamboo Forest moves FLIP cards into the opponent\'s support area.')
      }
      // fAgain: Bamboo Blade Cookie sets itself active after attacking, to attack again.
      if (W.fAgain && ab && ab.steps.length === 1 && ab.steps[0].k === 'active' && (ab.steps[0] as any).t === 'this' && m.find(x.uid)?.c.rested && act >= 3 && m.cookies(other(p)).length)
        return say(90, 'Game plan (FLIP flood): Bamboo Blade Cookie stands back up to attack again.')
    }
    if (r.kind === 'take' && x.uid != null && /FLIP in your opponent's trash to place in their support area/.test(r.text)) {
      const O = m.P(o), c = m.def(x.uid).color
      if (DSW.bambooSwapFirst && sweepSoon(m, p)) return say(10, 'Game plan (FLIP flood): a card placed in their support area turns on Bamboo Blade Cookie\'s +1 to every Cookie.')
      return say(O.support.some((v) => v.rested && m.def(v.uid).type !== 'FLIP' && m.def(v.uid).color === c) ? 10 : -5, 'Game plan (FLIP flood): a FLIP card of a color that can push out a normal card.')
    }
    if (r.kind === 'target' && x.uid != null && /rested card of the same color as .* in your opponent's support area to place in their trash/.test(r.text))
      return say(m.def(x.uid).type === 'FLIP' ? -10 : 10, 'Game plan (FLIP flood): the card that goes is not a FLIP card, so the FLIP count grows.')
    // fMode: Bamboo Blade deals 2 damage once the opponent has 4 FLIP cards in support; until then it rests a card.
    if (W.fMode && r.kind === 'mode' && /: choose one\.$/.test(r.text) && r.opts.length === 2 && /Rest that card/.test(r.opts[0].label ?? '') && /receives 2 damage/.test(r.opts[1].label ?? '')) {
      const dmg = oppFlips(m, p) >= 4 && act >= 1 && m.cookies(o).length > 0
      return say((i === 1) === dmg ? 5 : 0, dmg ? 'Game plan (FLIP flood): Bamboo Blade deals 2 damage.' : 'Game plan (FLIP flood): Bamboo Blade rests a card (the damage needs 4 FLIP cards).')
    }
  }
  return null
}
/** The Normal player's score for one option. The highest score is played. */
function score(m: Match, x: Opt, i: number): number {
  const r = m.req!
  const p = r.p
  if (r.kind === 'main' && x.t === 'skill' && x.uid != null && usedIdle(m, x)) return say(-30, 'Jeff 2026-12-20 (Sikhye Cookie looped): this skill already did nothing this turn, so it is not used again.')
  if (r.kind === 'main' && x.t === 'skill' && x.uid != null && idleSkill(m, x.uid, x.a!)) return say(-20, 'Jeff: a skill that does nothing right now is not used (Dark Choco Cookie BS7 when it is already active, General Jujube Cookie before it has fainted anything).')
  // A deck with its own lines (Arena Blue so far) plays them first; anything they do not cover falls through to the general rules.
  if (!inBlue && isTuckPlan(m, p)) { const v = blueLine(m, x, i); if (v != null) return v }
  if (!inBlue && isLoopPlan(m, p)) { const v = greenLine(m, x, i); if (v != null) return v }
  if (!inBlue) { const v = planLine(m, x, i); if (v != null) return v }
  const P = m.P(p)
  const o = other(p)
  switch (r.kind) {
    // Coin toss: going first lays the first support card and starts the race to the break area.
    case 'toss': return x.t === 'first' ? 1 : 0
    // Which HP card to turn face-up: the lowest stays on the Cookie longest, so the face-up count lasts (Jeff, 2026-12-20: "flip over a card that is still
    // DEEP in the damage line"). Turning none is the last choice: before, it tied with the second card from the bottom and beat any card above it, so
    // Kaymak Cookie's skill turned nothing up and missed its 3 face-up HP cards (replay MXwpp8rMt turn 6).
    case 'hpPick': return x.t === 'none' ? (W.hpNone ? -100 : -1) : -(x.a ?? 0)
    case 'mulligan': {
      // Rulebook, and Jeff's review of game 178 ("too many FLIPs with 3 in hand and no good starting Cookie"): redraw with too many FLIP cards, not enough Cookies, or no opening Cookie (a LV.1 or LV.2 that is not a FLIP card).
      const cookies = P.hand.filter((u) => isCookie(m.def(u)))
      const flips = P.hand.filter((u) => m.def(u).type === 'FLIP').length
      // mullOpen: the opening Cookie must be one of the deck's own openers (plan.ts), not just any LV.1 or LV.2.
      const opener = W.mullOpen ? cookies.some((u) => deckPlan(m, p).openerIds.includes(m.def(u).id)) : cookies.some((u) => m.def(u).type !== 'FLIP' && m.def(u).lv <= 2)
      const redraw = cookies.length <= 1 || (W.mullFlip > 0 && (flips >= W.mullFlip || !opener))
      return say(x.t === 'keep' ? 1 : redraw ? 2 : 0, 'Rulebook: redraw with too many FLIP cards (3 or more), one Cookie or none, or no opening Cookie (a LV.1 or LV.2 that is not a FLIP card); keep any other hand.')
    }
    // Jeff, review of game 178: the Cookie put in the break area on a Refresh is "almost always a LV.1"; a higher level only when aiming at a break-area number.
    case 'refresh': {
      if (!W.refreshLow || x.uid == null) return say(0, 'No rule for this choice.')
      const d = m.def(x.uid)
      // Break-area engine (plan.ts): among the LV.1s, one the plan counts while it is short (Jeff: "unless we are aiming for a specific number on the break area").
      const pl = deckPlan(m, p)
      const aim = W.yRefresh && pl.brkGoal && brkShort(m, p) > 0 && (!pl.brkTag || m.fits(x.uid, { tag: pl.brkTag } as Filt)) ? 1 : 0
      return say(10 - d.lv * 3 - (m.breakLv(p) + d.lv >= 10 ? 100 : 0) - (d.type === 'FLIP' ? 0.5 : 0) + aim, aim ? 'Refresh: a LV.1 the game plan counts goes to the break area.' : 'Jeff, review of game 178: on a Refresh a LV.1 goes to the break area, almost always.')
    }
    case 'start': {
      const d = m.def(x.uid!)
      // opener (Jeff, 2026-12-11: "take note of openers, good Cookies to start with"): the deck's openers (plan.ts), best first, read from its cards and styles.
      const rank = W.opener ? deckPlan(m, p).openerIds.indexOf(d.id) : -1
      if (rank >= 0) return say(d.hp * 2 - d.lv * W.startLv + W.opener * (3 - rank), `Game plan: ${d.name} is one of this deck's openers (number ${rank + 1}).`)
      return say(d.hp * 2 - d.lv * W.startLv - (d.type === 'FLIP' ? W.flipBody : 0) - (d.lv >= 3 ? W.startBig : 0), 'Rulebook: the first Cookie is a LV.1 or LV.2 with high HP; a FLIP card before a LV.3; a LV.3 is the worst start.')
    }
    // Jeff 2026-12-06: with only a LV.3 and FLIP cards to start with, the FLIP card is the smaller commitment (it can be tucked later); a LV.3 on turn 1 is the worst start.
    case 'support': {
      if (x.t === 'none') return say(P.support.length >= W.supMax ? 6 : 0, 'Jeff 2026-12-06: with only a LV.3 and FLIP cards to start with, the FLIP card is the smaller commitment (it can be tucked later); a LV.3 on turn 1 is the worst start.')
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
// In a deck that plays Cookies out of the support area, a LV.3 that does nothing when played from there stays in hand: it is the big body or the finisher played from hand late
      // (Mystic Flour Cookie and Wind Archer Cookie: he puts one there 2 times of 60 with one in hand. Jeff, review of game 178: "Mystic Flour is one of the best game enders so we keep").
      const bigHand = W.bigHand && isCookie(d) && d.lv >= 3 && !star && playsFromSupport(m, p) ? W.bigHand : 0
      // Jeff, review of game 178 ("I already have 2 Strawberry Crepe in hand, I do not need more than that"; "Gaze would have been better since we have 2 already"): a card I hold two or more of goes first.
      const dup = W.dupSup && P.hand.filter((u) => m.def(u).name === d.name).length >= 2 ? W.dupSup : 0
      // Jeff, review of game 178: a Trap whose extra effect needs a big support area ("Beautiful Harmony comes into play at 7 support so we can let go of that for now") is the Trap to place while the support area is small.
      const lateTrap = W.lateTrap && d.type === 'Trap' && (m.rl(x.uid!).play?.steps ?? []).some((st) => st.k === 'if' && st.c.k === 'support' && st.c.n >= P.support.length + 3) ? W.lateTrap : 0
      // Jeff, review of game 178: "Ancient Healer's Gaze is rarely played this late", so late an Item is support.
      const late = W.supLate && d.type === 'Item' && !hitItem(m, x.uid!) && P.support.length >= 6 ? W.supLate : 0
      return say(10 - keep(m, p, x.uid!) + (P.support.length < 3 ? wanted * 0.5 : 0) + (star && !last ? W.supFrom : 0) - waits - spare - bigFlip - bigHand + lateTrap + dup + late, 'Rulebook: a second Stage is the first card to discard. It stays in hand for that; it is not support (in game 6 Jeff held it for six turns). Jeff (2026-12-07): a FLIP card with 3 HP that hits for 3 (Shine Muscat Cookie) is a body for the most dire turns. It is not put in the support area (it can still be the card discarded, as he often does).')
    }
    case 'main': {
      if (x.t === 'end') return say(0, 'Ending the turn is the baseline: any move must score above it to be played.')
      if (x.t === 'play' || x.t === 'extra') { const fin = finisherCall(m, p, x); if (fin != null) return fin }
      if (x.t === 'play') {
        // A Cookie that moves another of my Cookies to the support area when it is played comes after that Cookie has attacked.
        const tk = tucks(m, x.uid!) ? m.rl(x.uid!).onPlay.find((q) => !q.from) : undefined
        if (tk && m.active(p).length >= energy(tk.costs) && saveNow(m, p, energy(tk.costs))) return say(55, 'A Cookie that moves another of my Cookies to the support area when it is played comes after that Cookie has attacked.')
        if (W.tuckLate && tucks(m, x.uid!) && r.opts.some((y, j) => y.t === 'attack' && (!W.tuckKill || score(m, y, j) > 0)) && (!W.tuckKill || m.cookies(p).some((c) => m.def(c.uid).lv === 2 && c.hp.length < m.def(c.uid).hp))) return say(8, 'A Cookie that moves another Cookie to the support area comes after the Cookies already out have attacked.')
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
        // Jeff, review of game 178 ("Crepe for draw"): a Cookie whose skill draws a card and can be used at once comes down next to another one for that, while the support area is still being built.
        if (W.skillPlay && m.cookies(p).length === 1 && P.support.length <= W.swapSup && drawSkillNow(m, p, x.uid!) && danger(m, p, x.uid!, m.def(x.uid!).hp) * stake(m, p, m.def(x.uid!).lv) < 0.5) return say(86, 'Jeff, review of game 178 ("Crepe for draw"): a Cookie whose skill draws a card and can be used at once comes down next to another one for that, while the support area is still being built.')
        // In such a deck the Cookies that come down from hand next to another are the ones that move it to the support area (Jeff: Moon Rabbit Cookie 9 of 15 plays from hand).
        if (W.loopHand && m.cookies(p).length >= 1 && playsFromSupport(m, p) && !tucks(m, x.uid!)) return say(-1, 'In such a deck the Cookies that come down from hand next to another are the ones that move it to the support area (Jeff: Moon Rabbit Cookie 9 of 15 plays from hand).')
        // pairFirst (Jeff's Red Arena wins: Rye Cookie and Parfait Cookie deal 1 more "if there is another [Arena] Cookie in your battle area"): with one Cookie out whose attack does more
        // with another of my Cookies next to it, a Cookie from hand comes down BEFORE that attack. The one that adds the most damage this turn, the smaller one when equal.
        if (W.pairFirst && m.cookies(p).length === 1 && m.s.turn > 1 && isCookie(m.def(x.uid!))) {
          const mate = m.cookies(p)[0]
          const E = m.active(p).length
          const pairIf = (at: { then: Step[] }): Step | undefined => { let f: Step | undefined; const walk = (ss: Step[]) => { for (const y of ss) { if (y.k === 'if' && y.c.k === 'has' && y.c.who === 'you' && y.c.other && !(y.c.f as any)?.rested) f = y; if ((y as any).steps) walk((y as any).steps) } }; walk(at.then); return f }
          const optCost = (at: { then: Step[] }) => at.then.reduce((n, y) => n + (y.k === 'opt' && /"k":"has","who":"you","other":true/.test(JSON.stringify(y)) ? energy(y.costs) : 0), 0)
          const waits = !mate.rested && m.rl(mate.uid).attacks.some((at, a2) => { const c = pairIf(at); return !!c && c.k === 'if' && c.c.k === 'has' && m.fits(x.uid!, c.c.f) && !m.holds(c.c, { p, self: mate.uid, sel: [] }) && energy(m.atkCosts(p, mate.uid, a2)) + optCost(at) <= E })
          if (waits) {
            // Damage the two can deal this turn with the energy there is: the new Cookie's attack (if it can pay), then the Cookie already there with what is left.
            const best = (u: number, e: number, paired: boolean) => Math.max(0, ...m.rl(u).attacks.map((at, a2) => { const c0 = energy(m.atkCosts(p, u, a2)); if (c0 > e) return 0; const more = paired && pairIf(at) && c0 + optCost(at) <= e ? 1 : 0; return at.dmg + more }))
            const costOfBest = (u: number, e: number) => { let b = 0, c = 0; m.rl(u).attacks.forEach((at, a2) => { const c0 = energy(m.atkCosts(p, u, a2)); if (c0 <= e && at.dmg > b) { b = at.dmg; c = c0 + (pairIf(at) && c0 + optCost(at) <= e ? optCost(at) : 0) } }); return c }
            const mine = best(x.uid!, E, true)
            const total = Math.max(best(mate.uid, E, true), mine + best(mate.uid, E - costOfBest(x.uid!, E), true))
            return say(40 + total * 2 - m.def(x.uid!).lv, 'Jeff\'s Red Arena games: my Cookie\'s attack does more with another Cookie next to it, so a Cookie from hand comes down before it attacks.')
          }
        }
        // Jeff, 2026-12-16 (replay, turn 10): "if you were going to play snap dragon you should have played it before attacking your other cookie, so it gets a boosted attack".
        // A Cookie whose always-on boost covers a Cookie of mine that can still attack this turn (with the energy for both) comes down before that attack.
        const first = W.boostFirst && m.cookies(p).some((c) => c.uid !== x.uid && !c.rested && m.rl(x.uid!).statics.some((st) => st.k === 'aura' && m.fits(c.uid, st.f, c.hp.length))
          && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + energy(m.rl(x.uid!).play?.costs ?? []) <= m.active(p).length)) ? W.boostFirst : 0
        // Jeff, 2026-12-16 (replay, turn 12: "if you kill Fire Spirit the extra deck play would have been better, Xiaolongbao was the wrong play"): while a knockout this turn
        // would let an Extra Deck Cookie come down (Blooming Dancheong Cookie after their LV.3 faints), no Cookie from hand comes down before that knockout.
        if (extraWait(m, x)) return say(-2, 'Jeff: first knock out their Cookie, then the Extra Deck Cookie it lets come down, not a Cookie from hand.')
        if (W.solo && m.cookies(p).length >= 1 && !twoDeck(m, p)) {
          // First let the Cookies already there attack.
          const ab = m.rl(x.uid!).onPlay.find((q) => !q.from)
          // Jeff's game 569, turn 8: Pitaya Dragon Cookie's On Play makes a LV.1 of theirs faint, so it came down first and then attacked. An On Play that knocks out or moves off one of theirs is a knockout, not an extra body.
          const out = W.holdFaint && !!ab && m.canPay(ab.costs, { p, self: x.uid!, sel: [] }) && removesTheirs(m, o, ab.steps)
          // Jeff, 2026-12-16: the hold rule holds before the attacks too, so the whole-turn plan (Expert) does not put down a second Cookie that is kept in hand after them (replay 1160, Burning Spice Cookie next to Cake Monster Army Cookie, no knockout).
          if (W.holdPlan && W.holdMid && m.cookies(p).length === 1 && m.s.turn >= W.holdTurn && m.breakLv(o) < 7 && m.breakLv(p) < 7 && !first && !out && !lastStand(m, p, x.uid!) && holdsBack(m, p, o, x)) return say(HOLD, 'Jeff: hold the Cookie unless it can knock out a Cookie by its attack or skill, has synergy with the Cookie on board, or has a blanket effect that is useful right now.')
          if (r.opts.some((y) => y.t === 'attack') && !first && !out) return say(8, 'First let the Cookies already there attack.')
          if (tucks(m, x.uid!)) {
            // It moves one of my Cookies to the support area, which also gives that Cookie fresh HP cards when it comes back: worth it for one that has attacked or is hurt.
            const paid = m.active(p).length >= energy(ab!.costs)
            // Shadowing Jeff: it comes down for a hurt Cookie. With a full-HP Cookie that has attacked he never plays it (0 of 7).
            const use = m.cookies(p).some((c) => (W.tuckKill ? m.def(c.uid).lv === 2 : m.def(c.uid).lv <= 2) && (W.saveFirst ? c.hp.length < m.def(c.uid).hp : c.rested || c.hp.length < m.def(c.uid).hp))
            // Jeff, review of game 178 ("Moon Rabbit can tuck and deal 1 damage for 1 support to kill Choco Drizzle using minimal resources, keeping my board with just 1 Cookie"):
            // it also comes down when its own attack, after its On Play cost, faints one of theirs.
            const left0 = m.active(p).length - energy(ab!.costs)
            const kill = W.tuckKill && m.s.turn > 1 && m.rl(x.uid!).attacks.some((at, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= left0 && m.cookies(o).some((c) => at.dmg >= c.hp.length))
            if (paid && kill) return say(32, 'Jeff, review of game 178: it moves my Cookie to the support area and its own attack faints one of theirs, the kill with the least resources, ending the turn with one Cookie.')
            return paid && use ? 30 : -1
          }
          const left = m.active(p).length - (ab ? energy(ab.costs) : 0)
          // hitTgt (2026-12-15): it can only hit when they still have a Cookie out to hit.
          const canHit = m.s.turn > 1 && (!W.hitTgt || m.cookies(o).length > 0) && m.rl(x.uid!).attacks.some((_, a) => energy(m.atkCosts(p, x.uid!, a)) <= left)
          // A Cookie whose On Play effect is worth its cost is also work done.
  const fx = ab && m.canPay(ab.costs, { p, self: x.uid!, sel: [] }) ? worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs, m, p, x.uid!) : 0
          // soloLv (2026-12-15, made-up card tests): the On Play must be worth more for a bigger Cookie, because the body stays on the table and hands over its levels
          // when it faints. Before, a LV.3 came down next to my Cookie just to draw 2 cards (worth 8, the bar was 6), and the deck lost 20 points of its 70.
          const need = W.soloFx + W.soloLv * (m.def(x.uid!).lv - 1)
          if (!canHit && fx < need && !out) return say(-1, 'A Cookie whose On Play effect is worth its cost is also work done.')
        }
        const d = m.def(x.uid!)
        // idleBig (daily study 2026-12-09, the decks outside the test set): in a deck that wants two Cookies (Blockers, or a sacrifice engine), a Cookie of this level
        // or higher that cannot attack this turn and whose On Play is not worth its cost only sits there with its levels in reach of their attacks. It waits.
        // Flames of Immortality (ST6): Habanero Cookie before Devil Cookie and Capsaicin Cookie; Jeff's Purple Arena variant: Werewolf Cookie waits.
        // Normal: 1,491 to 1,496 winning plays of 2,483 (main 541 to 546). At 3 (LV.3 only) 1,490. Not for Special Play decks, whose bodies pay for their big Cookies
        // (Black DEC lost 4 winning plays with it). Kept out of the sample games inside Hard and Expert (exOut): with it there Expert found 1,611 instead of 1,620.
        if (W.idleBig && !(W.exOut && playout) && m.cookies(p).length >= 1 && twoDeck(m, p) && !deckPlan(m, p).bodies.length && d.lv >= W.idleBig && d.type !== 'FLIP') {
          const ab = m.rl(x.uid!).onPlay.find((q) => !q.from)
          const canHit = m.s.turn > 1 && m.rl(x.uid!).attacks.some((_, a) => energy(m.atkCosts(p, x.uid!, a)) <= m.active(p).length - (ab ? energy(ab.costs) : 0))
          const fx = ab && m.canPay(ab.costs, { p, self: x.uid!, sel: [] }) ? worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs, m, p, x.uid!) : 0
          if (!canHit && fx < W.soloFx) return say(-1, 'In a deck that wants two Cookies, a big Cookie that cannot attack this turn and whose On Play does little waits in hand: on the table it only puts its levels in reach.')
        }
        if (W.lastBig && !m.cookies(p).length && m.breakLv(p) >= 8) return say(500 + d.hp * 10 + d.lv, 'Jeff: with my last Cookie gone at LV.8 or more, the next one down is the biggest body, not a LV.1 as bait.')
        if (lowStand(m, p, x.uid!, i)) return say(-2, 'Jeff: with one Cookie out whose faint takes the break area past 10, a smaller Cookie that would land on exactly 10 waits, unless it can be moved to the support area this turn or is the winning play.')
        const stand = lastStand(m, p, x.uid!)
        const risk = stand ? 0 : danger(m, p, x.uid!, d.hp) * stake(m, p, d.lv)
        // holdMid (Jeff, 2026-12-15: "It is generally a bad habit to keep 2 cookies on board especially if one didnt do anything or does not impact anything";
        // "the bot places 2 cards without synergy with each other"). With one Cookie out, a second Cookie that does nothing this turn stays in hand with the energy:
        // its attack this turn faints nothing that would not faint anyway, its On Play is not worth its cost, and neither Cookie gains from the other (Arena Red pairs, "another Cookie in your battle area").
        // Not in a deck that wants two Cookies (Blockers, bodies), not for the last-stand Cookie, not late (either break area LV.7 or more).
        // Jeff, 2026-12-15 (his rule): "Hold out cookie unless it can knock out a cookie via attack or skill, or it has synergy with the cookie on board (playing snap dragon to
        // boost the other cookies attack) (Arena Red) or has a blanket effect that is usefull in the current situation, Red Time Keeper to stop a damaged cookie from tucking".
        // Whole-turn comparison with his won games, mid-game with one Cookie out: Normal played a second Cookie where he kept one in 47 turns, 41 with this.
        // Tested with the idleSkill and yTen fixes: Normal 5,937 of 12,000 (49.5%), Hard 196 of 400 (49%), about even.
        if (W.holdMid && !stand && m.cookies(p).length === 1 && (!twoDeck(m, p) || W.holdTwo) && m.s.turn >= W.holdTurn && m.breakLv(o) < 7 && m.breakLv(p) < 7) {
          if (holdsBack(m, p, o, x)) return say(HOLD, 'Jeff: hold the Cookie unless it can knock out a Cookie by its attack or skill, has synergy with the Cookie on board (Snapdragon, Arena Red), or has a blanket effect that is useful right now (Red Timekeeper against a tucking deck).')
        }
        // With no Cookie at all there is no choice; otherwise a Cookie that would likely hand over the game stays in hand.
        // Jeff: a FLIP card is not a real Cookie. It has less HP than other Cookies of its level, so it gives up its level too easily. Other Cookies come first, and the smallest ones stay in hand.
        const flip = d.type === 'FLIP' ? W.flipBody : 0
        // Rulebook: a FLIP card comes down next to a Cookie only when it can be moved to the support area the same turn (a Cookie in the battle area whose attack does that), or to end the game.
        if (flip && W.flipStrict && !needsBodies(m, p) && m.cookies(p).length && !m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => /"k":"toSupport"/.test(JSON.stringify(at.then)))) && m.breakLv(o) < 8) return say(-1, 'Rulebook: a FLIP card comes down next to a Cookie only when it can be moved to the support area the same turn (a Cookie in the battle area whose attack does that), or to end the game.')
        const base = (m.cookies(p).length ? W.playBase : 500) + d.hp * 2 - d.lv - risk * W.riskPlay - (m.cookies(p).length ? deckRisk(m, p, d.hp) * W.deckOut : 0) - flip - (stand ? 0 : brkWaste(m, p, d.lv))
        if (first && base > 0) return say(base + first, 'Jeff: a Cookie that boosts the attack of a Cookie of mine comes down before that Cookie attacks (Snapdragon Cookie).')
        return say(base, 'A Cookie from hand: worth its HP and level, minus the chance it faints and hands over levels, minus the risk of emptying my deck.')
      }
      if (x.t === 'extra') {
        // Shadowing Jeff: an Extra Deck Cookie next to another Cookie is one more body. It comes out when it can attack this turn and be moved to the support area afterwards
        // (a Cookie in the battle area whose attack does that, with the energy for both), or at once in a deck that wants two Cookies.
        // Jeff, 2026-12-30 (replay qg7iUQg3Y, "case to case"): not one whose On Play draws now (Blooming Dancheong Cookie). It was skipped on 13 of the 19 turns it could come out.
        if (W.loopWork && m.cookies(p).length >= 1 && !twoDeck(m, p) && !extraDraws(m, x.uid!, p)) {
          const mine = Math.min(...m.rl(x.uid!).attacks.map((_, a2) => energy(m.atkCosts(p, x.uid!, a2))))
          const mover = m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at, a2) => /"k":"toSupport"/.test(JSON.stringify(at.then)) && energy(m.atkCosts(p, c.uid, a2)) + mine <= m.active(p).length))
          // Jeff, review of game 178 ("What will Apple Faerie do when played? Nothing, just sit there with only 1 support left"): not even late when it cannot pay for its own attack.
          if (W.extraWork && mine > m.active(p).length) return say(-1, 'Jeff, review of game 178: an Extra Deck Cookie that cannot pay for its attack this turn would just sit there; it is not played.')
          if (!mover && m.breakLv(o) < 7 && !lastStand(m, p, x.uid!)) return say(-1, 'Shadowing Jeff: an Extra Deck Cookie next to another Cookie is one more body. It comes out when it can attack this turn and be moved to the support area afterwards (a Cookie in the battle area whose attack does that, with the energy for both), or at once in a deck that wants two Cookies.')
        }
        // exSwap (daily study 2026-12-09, games 316, 320 and 334): an Extra Deck Cookie whose cost takes one of my Cookies off the battle area is a swap, not one
        // more body. When it cannot pay for its own attack this turn (and every Cookie it could replace has at least exSwap HP: 1 = always), the swap does nothing
        // for the turn and puts a higher level in reach of their attacks. Game 316: Black Lemonade Cookie for Werewolf Cookie (5 HP) or Caramel Arrow Cookie (1 HP)
        // won 11 and 0 of 100 sample games, ending the turn 96 and 97. At 2 (a 1-HP Cookie may still be swapped) it found the same plays but gave away more.
        // exOut: the sample games inside Hard and Expert's thinking keep the old habit; with it on there, Expert found 26 fewer winning plays of 2,483
        // (the stored win chances were measured with the old habit), and 100 games are the proof still to come.
        if (W.exSwap && !(W.exOut && playout)) {
          const ex = m.rl(x.uid!).extra
          const own = ex?.costs.find((c) => c.k === 'ownCookie') as { f?: any } | undefined
          if (own) {
            const mine = Math.min(...m.rl(x.uid!).attacks.map((_, a2) => energy(m.atkCosts(p, x.uid!, a2))))
            const idle = m.s.turn === 1 || !(mine <= m.active(p).length)
            const swapped = m.cookies(p).filter((c) => c.uid !== x.uid && m.fits(c.uid, own.f))
            if (idle && swapped.length && swapped.every((c) => c.hp.length >= W.exSwap)) return say(-1, 'An Extra Deck Cookie that replaces one of my healthy Cookies and cannot attack this turn is a swap that does nothing now: it waits.')
          }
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
        // Draw first, then decide (Jeff, review of game 178: "Drawing for Crepe first is important, then we can attack if that is the best move after"; in his recorded wins he uses
        // Strawberry Crepe Cookie's skill before placing the Stadium 5 of 5 times): a skill that draws a card goes before the attacks and before the Stage.
        if (W.drawFirst && x.t === 'skill' && /"k":"draw"/.test(JSON.stringify(ab.steps)) && !/"k":"(revive|playShown|extraPlay)"/.test(JSON.stringify(ab.steps))) return say(85 + Math.min(v, 6), 'Draw first, then decide (Jeff): a skill that draws a card goes before the attacks and before the Stage is placed.')
        // Boosts go before the attack they help; everything else waits until the attacks are done, so it never takes their energy.
        // An effect that brings a Cookie into the battle area also goes first: that Cookie can still attack this turn.
        // An effect that brings a Cookie into the battle area: after the Cookies already there have attacked (the new one may move them out), and before the turn ends, so it can still attack.
        const leaves = W.legStage > 0 && legStage(m, x.uid!) && /"k":"trashThis"/.test(JSON.stringify(ab))
        const brings = W.bringFirst && JSON.stringify(ab.steps).match(/"k":"(revive|playShown|extraPlay)"/) && m.cookies(p).length - (leaves ? 1 : 0) < 2
        // Jeff, review of game 178 ("Truffle was at 1 HP and will die next turn for sure, so I tucked it in first"): a Cookie down to its last HP card that can take itself off the table
        // to bring another one out does that before the other attacks.
        if (W.safeFirst && leaves && brings && (m.find(x.uid!)?.c.hp.length ?? 9) <= 1) {
          const rv0 = findRevive(ab.steps)
          if (!rv0 || P.support.some((sv) => m.fits(sv.uid, rv0.f))) return say(125 + Math.min(v, 6), 'Jeff, review of game 178: a Cookie down to its last HP card that can take itself off the table to bring another one out does that first, before the other attacks.')
        }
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
        // costFirst (2026-12-15, made-up card tests): a skill that makes this Cookie's attack cheaper this turn is a boost too. Before, it was used after the attack, where it does nothing.
        if (W.costFirst && x.t === 'skill' && m.s.turn > 1 && !m.find(x.uid!)?.c.rested && ab.steps.some((st) => st.k === 'cost' && st.n < 0 && st.t === 'this')) return say(45 + Math.max(v, 1), 'A skill that makes this Cookie\'s attack cheaper this turn goes before its attack.')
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
        // atkThreat: between targets, the attack goes to the Cookie that threatens mine the most next turn (Jeff, 2026-12-11).
        const thr = W.atkThreat && !(W.thrOut && playout) ? W.atkThreat * threat(m, p, x.target!) : 0
        // Jeff, 2026-12-16 (replay DPNUmdiZV, turn 14: Avatar of Ruin's attack hits all other Cookies for 1 and fainted Choco Cake Hound before it had attacked;
        // Poison Mushroom Cookie lived on 1 HP). An attack that also hits my own Cookies goes after the attacks of my Cookies that it would make faint.
        let splash = 0
        if (W.splashLast && then.some((st: any) => st.k === 'dmg' && (st.t === 'allOther' || st.t === 'all'))) {
          const mineCost = energy(m.atkCosts(p, x.uid!, x.a!))
          if (m.cookies(p).some((c) => c.uid !== x.uid && !c.rested && c.hp.length <= 1 && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + mineCost <= m.active(p).length))) splash = 300
        }
        // Jeff, 2026-12-16 (replay DPNUmdiZV, turn 10: Gnaw 1 on Cake Hound, then Red Velvet Cookie's 3 on the same Cake Hound, where it could knock out the 2 HP Pomegranate Cookie
        // and leave Cake Hound on 1 HP): between knockouts, the one that wastes less damage, so damage already done this turn is not thrown away.
        const waste = W.overkill ? Math.max(0, dmg - t.c.hp.length) * W.overkill : 0
        if (kills) return say((m.breakLv(o) + lv >= 10 ? 1000 : 100 - splash) + lv * W.lvKill - costOf(m, x.uid!, x.a!) + (m.breakLv(o) + lv >= 10 ? 0 : extra - waste) + thr, 'A faint is worth its level; a faint that ends the game is worth everything. What the attack does afterwards counts too, above all when it would empty my own deck.')
        // Two attacks on the same Cookie: damage that my other Cookies can finish this turn is worth part of the faint.
        const rest = hits(m, p, x.target!, false, x.uid!).reduce((a, b) => a + b, 0)
        let finish = dmg + rest >= t.c.hp.length ? ((m.breakLv(o) + lv >= 10 ? 300 : 60) + lv * W.lvKill) * W.focus : 0
        // Batch 1 of the recorded-game review (game 1060, turns 11 and 15: Mint Wafer Cookie chipped the Cookie that Clotted Cream or Madeleine Cookie then knocked out alone):
        // a chip on a Cookie that another of mine, out or in hand, can knock out by itself this turn is thrown away; it goes to another Cookie of theirs.
        if (W.chipSpare && m.cookies(o).length > 1 && spareKill(m, p, x.uid!, energy(m.atkCosts(p, x.uid!, x.a!)), x.target!)) { finish = 0; finish -= W.chipSpare }
        // All out, or keep energy for a Trap? An attack that only chips away is worth less when it would leave a Trap in hand unpayable while one of my Cookies is in real danger.
        let hold = 0
        if (W.endHold) {
          const after = m.active(p).length - energy(m.atkCosts(p, x.uid!, x.a!))
          const traps = P.hand.filter((u) => m.def(u).type === 'Trap').map((u) => energy(m.playCosts(p, u)))
          if (traps.length && Math.min(...traps) > after && Math.min(...traps) <= m.active(p).length) hold = Math.max(0, ...m.cookies(p).map((c) => danger(m, p, c.uid, c.hp.length) * stake(m, p, m.def(c.uid).lv))) * W.endHold * 40
        }
        // Jeff, review of game 178: "usually 2 support for 1 damage with no Then effects is a bad move." Such an attack is the last thing to do, and it is not made at all
        // when it would leave a Trap in my hand unpayable ("end turn, just in case they have a big play next turn I have my Traps").
        if (W.weakHit && finish === 0 && dmg <= 1 && !then.length && energy(m.atkCosts(p, x.uid!, x.a!)) >= 2) return say(trapNeed(m, p) > 0 && m.active(p).length - energy(m.atkCosts(p, x.uid!, x.a!)) < trapNeed(m, p) ? -1 : 1, 'Jeff, review of game 178: "usually 2 support for 1 damage with no Then effects is a bad move." It is the last thing to do, and not done at all when it would leave a Trap in hand unpayable.')
        // An attack that can afterwards move one of my small Cookies to the support area goes last, so that Cookie attacks first.
        let wait = 0
        if (W.tuckSmart && /"k":"toSupport"/.test(JSON.stringify(then))) {
          const mineCost = energy(m.atkCosts(p, x.uid!, x.a!))
          if (m.cookies(p).some((c) => c.uid !== x.uid && !c.rested && m.def(c.uid).lv <= 2 && m.rl(c.uid).attacks.some((_, a2) => energy(m.atkCosts(p, c.uid, a2)) + mineCost <= m.active(p).length))) wait = 40
        }
        return say(10 + dmg * W.dmg - t.c.hp.length - costOf(m, x.uid!, x.a!) * W.atkCost + finish - hold + extra - wait - splash + thr, 'An attack that can afterwards move one of my small Cookies to the support area goes last, so that Cookie attacks first.')
      }
      return say(1, 'Any other move scores just above ending the turn.')
    }
    case 'trap': {
      const f = m.fight!
      const t = m.find(f.target)
      if (!t) return say(x.t === 'none' ? 1 : 0, 'The attacked Cookie is gone: no Trap needed.')
      const att = m.find(f.att)!
      const dmg = hitNow(m)
      // fullHit (Jeff, 2026-12-31): the effect damage of the Then counts for the faint too; a Trap only takes the attack damage off.
      const dies = hitFalls(m, f.target, dmg)
      if (x.t === 'none') return say(10, 'Not using a Trap is the baseline: a Trap must save the Cookie or enough HP to be used.')
      if (x.t === 'react') { const ab = m.rl(x.uid!).onAttacked[x.a!]; const v = worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs, m, p, x.uid!); return dies ? 22 + v : v > 3 ? 11 : 0 }
      if (x.t === 'block') {
        const b = m.find(x.uid!)!
        // blockSmart (2026-12-15, Jeff's 41 recorded games scored play by play): a Blocker is weighed by what each Cookie would lose: the attacked Cookie
        // or the Blocker. Before, it blocked only when the Blocker lived through the hit, so it never gave a small Cookie to save a big one (Caramel Arrow
        // Cookie for Dark Cacao Cookie: 8 positions, 16 to 100 points of win chance each). Normal mirrors: 50.5% of 32,000 games on the test decks,
        // 50.0% of 16,000 on the decks of Jeff's recorded games; Hard 52.5% of 200.
        if (W.blockSmart) {
          const lose = (u: number, d: number) => { const lv = m.def(u).lv ?? 1; return hitFalls(m, u, d) ? (m.breakLv(p) + lv >= 10 ? 1000 : W.blockFaint + lv * W.lvKill) : d * (2 + lv * W.blockHp) }
          const dT = m.damage(f.att, f.a ?? 0, f.target), dB = m.damage(f.att, f.a ?? 0, x.uid!)
          const gain = lose(f.target, dT) - lose(x.uid!, dB)
          return say(10 + gain - W.blockSmart, 'A Blocker is weighed by what each Cookie would lose: the attacked Cookie or the Blocker.')
        }
        return dies && !hitFalls(m, x.uid!, dmg) ? 30 + m.def(f.target).lv * 5 : 0
      }
      // signpost (Jeff, 2026-12-19: "it redirects hits, so mostly you save your best Cookie and redirect damage to a lesser Cookie, or a 3 damage attack onto a Cookie
      // with just 1 HP so the attack is wasted"): Broken Signpost is weighed like a Blocker, by what the attacked Cookie would lose against the cheapest other Cookie
      // to take the hit. Before, it was used whenever the attacked Cookie would faint, and the hit then went to my highest level Cookie.
      if (W.signpost && isRedirect(m, x.uid!)) {
        if (trapEnd(m, i)) return say(200, 'Jeff: this faint would end the game, so the Trap is used anyway.')
        const others = m.cookies(p).map((c) => c.uid).filter((u) => u !== f.target)
        if (!others.length) return say(0, 'Broken Signpost with no other Cookie to take the hit does nothing.')
        const gain = hitLoss(m, p, f.target) - Math.min(...others.map((u) => hitLoss(m, p, u)))
        return say(10 + gain - W.signpost, 'Jeff: Broken Signpost moves the hit off my better Cookie onto a lesser one (or one so low the extra damage is wasted); it is used only when that saves enough.')
      }
      // A Trap that takes damage off: worth it when it saves the Cookie, or for the HP cards it keeps. The energy is free in the opponent's turn.
      const off = Math.min(dmg, cut(m, p, m.rl(x.uid!).play?.steps ?? []))
      // Jeff, review of game 178: "Piercing Arrow will -2 at 5 support; it would be a waste to -2 a 1 damage attack, I would rather save it for a potential bigger attack."
      // A Trap is not spent on a 1 damage hit the Cookie lives through, nor when it would take off more than the hit deals (in his recorded wins: 13 times of 14 on a 1 damage hit he does nothing).
      // Jeff, 2026-12-16 (replay, turn 15): when this faint would end the game, the Trap is used anyway ("you might get a heal flip"): a saved Trap is worth nothing then.
      if (trapEnd(m, i)) return say(DSW.fullHit && !hitFalls(m, f.target, dmg - off) ? 210 : 200, 'Jeff: this faint would end the game, so the Trap is used anyway: the last HP card may be a heal FLIP.')
      if (W.trapWaste && !dies && (dmg <= 1 || cut(m, p, m.rl(x.uid!).play?.steps ?? []) > dmg)) return say(2, 'Jeff, review of game 178: a Trap is not spent on a 1 damage hit the Cookie lives through, nor when it would take off more than the hit deals; it is saved for a bigger attack.')
      // trapIdle (2026-12-10): a Trap that takes nothing off this hit right now (its condition is not met: Winding Key Shield needs my break area at LV.5)
      // does not save the Cookie either: it is weighed like any Trap that does not save, by what else it does. (Played 3 times on a Cookie it could not save, -26 each.)
      const tsteps = m.rl(x.uid!).play?.steps ?? []
      // Only a Trap whose work is taking damage off (an attack damage minus somewhere in its text) and whose condition is not met: Traps that save the Cookie
      // another way (moving it, redirecting the attack) are not this rule's business (counting them in cost Arena Blue 45 and 39 of 100 mirror games).
      if (W.trapIdle && !(W.exOut && playout) && dies && off <= 0 && /"k":"atk"[^{}]*"n":-\d/.test(JSON.stringify(tsteps)) && !/"redirect"|"toSupport"|"bounce"|"toDeck|[Rr]eveal|"shown/.test(JSON.stringify(m.rl(x.uid!).play ?? {}))) return say(4 + Math.max(0, worth(m, p, tsteps, 0, x.uid!)) * 0.3, 'A Trap that takes nothing off this hit right now does not save the Cookie: it is weighed by what else it does.')
      if (dies) return say(off > 0 && hitFalls(m, f.target, dmg - off) ? 3 : W.trapDies + m.def(f.target).lv * 5, 'A Trap that takes damage off: worth it when it saves the Cookie, or for the HP cards it keeps. The energy is free in the opponent\'s turn.')
      return say(4 + off * W.trapSave, 'A Trap that does not save the Cookie is worth the HP cards it keeps.')
    }
    case 'flip': {
      if (x.t !== 'yes') return say(0, 'Saying no is the baseline.')
      const fl = m.rl(x.uid!).flip!
      // A FLIP whose condition is not met does nothing: skipped (Jeff skips the draw FLIP with a full hand, 12 of 16).
      if (W.flipIdle && fl.steps.length && fl.steps.every((st) => st.k === 'if' && !m.holds(st.c, { p, self: x.uid!, sel: [] }))) return say(-1, 'A FLIP whose condition is not met does nothing: skipped (Jeff skips the draw FLIP with a full hand, 12 of 16).')
      if (!fl.costs.length) return say(5, 'A FLIP with no cost is always used.')
      // Jeff, 2026-12-16 (replay, turn 9: "heal against Fire Spirit so that Fire Spirit is forced to use more resources"): a heal that keeps the Cookie alive through this hit
      // is used, even with the last card in hand: the opponent has to spend more (another attack, a skill, its own HP) to finish it.
      if (healSave(m, i)) return say(30, 'Jeff: the heal keeps this Cookie alive through the hit, so the opponent has to spend more to finish it.')
      // Jeff, review of game 178 ("it would be a waste of a card to discard for the FLIP, Truffle will not die this turn anyway, I will just tuck it next turn"): a FLIP that only heals,
      // for a discard, is not spent on a Cookie that takes itself off the table with its own skill (Truffle Cookie) when it lives through this turn without it. (He skips it for Truffle 3 times of 3;
      // for his other Cookies he uses it 19 times of 22, in danger or not, so the rule stops there.)
      if (W.flipNeed && fl.costs.some((c) => c.k === 'discard') && fl.steps.every((st) => st.k === 'select' || st.k === 'heal') && hitCookie(m, p) != null && legStage(m, hitCookie(m, p)!) && !healNeeded(m, p)) return say(-1, 'Jeff, review of game 178: a FLIP that only heals, for a discard, is a waste of a card on a Cookie that takes itself off the table with its own skill (Truffle Cookie) and lives through this turn without it.')
      if (P.hand.length <= 1 && fl.costs.some((c) => c.k === 'discard')) return say(-1, 'A FLIP that costs a discard is not used with one card or none in hand.')
      return say(worth(m, p, fl.steps, 0, x.uid!) - price(fl.costs, m, p, x.uid!) * W.flipCost + 0.5, 'A FLIP with a cost is used when what it does is worth more than what it costs.')
    }
    case 'optional': {
      const of = m.offer
      if (x.t !== 'yes') return say(0, 'Saying no is the baseline.')
      if (!of) return say(5, 'A free extra effect is taken.')
      if (trapExtraIdle(m, x)) return say(-1, 'Jeff, 2026-12-30: a Trap\'s extra cost is not paid when the attack is already at 0.')
      if (malaBack(m, x)) return say(15, 'Jeff, 2026-12-30: Mala Longxia Cookie returns to hand after its knockout when that makes room for a better play.')
      if (finishFlips(m, p).length) return say(20, 'Jeff, 2026-12-30: a FLIP Cookie is thrown away when its 1 damage finishes one of their Cookies.')
      if (idleChip(m, p, of.costs, of.steps)) return say(-1, 'Jeff: an extra cost paid only for damage is skipped when the damage faints nothing.')
      const leaves = W.legStage > 0 && of.costs.some((c) => c.k === 'trashThis') && !!findRevive(of.steps)
      if (leaves) freed++
      // Break-area engine (plan.ts): placing a LV.1 from hand to take back a LV.1 the plan counts (Clotted Cream Cookie) keeps the break area level and gets back a Cookie
      // whose On Play hits (Kouign-Amann Cookie) or lands one that does something there (Espresso Cookie, Caramel Choux Cookie).
      if (W.ySwap && deckPlan(m, p).brkGoal && of.costs.some((c) => c.k === 'handToBreak') && of.steps.some((st) => st.k === 'recover' && st.from === 'brk')) {
        const hand1 = P.hand.filter((u) => u !== x.uid && isCookie(m.def(u)) && m.def(u).lv === 1)
        const back = P.brk.filter((u) => m.def(u).lv === 1 && m.rl(u).onPlay.some((ab) => !ab.from && /"k":"dmg"/.test(JSON.stringify(ab.steps))))
        const lands = hand1.some((u) => !!m.rl(u).onBroken?.length)
        if (hand1.length && (back.length || lands)) return say(2 + W.ySwap * (back.length ? 3 : 0) + (lands ? 2 : 0), `Game plan (break-area engine): a LV.1 into the break area for ${back.length ? `${m.def(back[0]).name} back to hand` : 'a LV.1 back to hand'}; the break area stays the same level.`)
      }
      // mtBack (Jeff, 2026-12-20, replay isCrP3buz turn 6): Millennial Tree Cookie BS4-038's On Play heals the break area (a Yellow LV.2 or lower Cookie comes back into play),
      // so it is used when there is one to bring back, unless its 1 support is the one a knockout this turn needs.
      if (W.mtBack && x.uid != null && m.def(x.uid).no === 'BS4-038' && of.steps.some((st) => st.k === 'revive') && P.brk.some((u) => isCookie(m.def(u)) && m.def(u).color === 'Yellow' && m.def(u).lv <= 2)) {
        const left = m.active(p).length
        const needAll = m.s.active === p && m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((_, a) => energy(m.atkCosts(p, c.uid, a)) === left && m.cookies(o).some((t) => m.damage(c.uid, a, t.uid) >= t.hp.length)))
        if (!needAll) { if (leaves) freed--; return say(10, 'Jeff: Millennial Tree Cookie\'s On Play heals the break area: a LV.2 comes back into play.') }
      }
      const v = worth(m, p, of.steps, energy(of.costs), x.uid ?? -1) + (leaves ? 8 : 0) - price(of.costs, m, p, x.uid ?? -1)
      if (leaves) freed--
      return say(v - 0.05, 'An extra effect is paid for when what it does is worth more than its cost.')
    }
    case 'mode': return m.modes?.[i] ? worth(m, p, m.modes[i], 0) : -i
    case 'draw': {
      // Count the deck: taking its last card means a Refresh, and a Refresh puts a Cookie from the trash in the break area.
      const n = r.opts.length - 1 - i
      // HP cards off my own Cookie: into the trash, none; back to my hand (Miniature Dragon Boat), as many as leave it 2 HP.
      if (/ HP cards? of /.test(r.text) && r.show?.length) {
        if (/in the trash/.test(r.text)) return say(-n, 'HP cards of my own Cookie are not thrown away.')
        const hp = m.find(r.show[0])?.c.hp.length ?? 0
        const best = Math.max(0, Math.min(r.opts.length - 1, hp - 2))
        return say(-Math.abs(n - best), 'HP cards back to my hand, as many as leave the Cookie 2 HP.')
      }
      const mine = /your deck/.test(r.text) && !/opponent's deck/.test(r.text)
      if ((mine || /draw up to/.test(r.text)) && n > 0 && drawLoses(m, p)) return say(-100 - n, 'Jeff\'s yes, 2026-12-22: the next Refresh loses the game, so no card is drawn that can be turned down.')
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
        // redSolo (Jeff's Red Arena wins, games 231, 232 and 234: with a Cookie still out he left the place empty 9 times of 9 in the opponent's turn): an all-out damage deck
        // brings its second Cookie down on its own turn, right before the two attack together, so the opponent gets no turn to hit it first.
        if (m.s.active !== p && ((W.redSolo && fits(m, p, 'All-out damage')) || (W.ySolo && fits(m, p, 'Break-area engine') && !P.hand.some((u) => isCookie(m.def(u)) && m.rl(u).onPlay.some((q) => !q.from && !q.yourTurn && q.steps.some((st) => st.k === 'if') && q.steps.every((st) => st.k !== 'if' || m.holds(st.c, { p, self: u, sel: [] }))))))) return say(60, 'Jeff\'s Red Arena and Arena Yellow games: the place stays empty in the opponent\'s turn; the second Cookie comes down on my own turn, right before it attacks.')
        if (W.soloReplace && !twoDeck(m, p) && !playsFromSupport(m, p) && deckColor(m, p) !== 'Red' && (m.s.active === p || deckColor(m, p) !== 'Yellow')) return say(W.soloReplace, 'In the opponent\'s turn a second Cookie is only one more target (the lesson from Jeff\'s games, as for playing from hand). Rulebook: with a Cookie still out, a fainted one is almost never replaced right away (Yellow decks aside); the better play shows on my own turn. In my own turn the place I just emptied stays empty too, unless a Cookie in hand scores higher than this. Red decks keep filling the table: there, holding back from hand measured better (54% of 2,000 mirror games), holding back a replacement was not tried. Not yet for decks that play Cookies out of the support area: until the bot can run their whole loop, one Cookie only costs it its second attacker (28% of 4,000 Arena Green mirrors).')
        return say(0, 'A fainted Cookie is replaced when no rule says to leave the place empty.')
      }
      const d = m.def(x.uid!)
      // Batch 2 (replay eHN8JdUvB, turns 7 and 9: after its own Cookie fainted, Expert put Nutmeg Tiger and then a 1 HP Cake Wolf next to Cake Monster Army with nothing to do, and Jeff
      // knocked each out for free). Jeff's hold rule counts on my own turn for a replacement too: with a Cookie still out, the place stays empty unless the new one knocks out a Cookie,
      // has synergy or a useful blanket effect.
      if (W.repHold && m.s.active === p && m.cookies(p).length >= 1 && m.breakLv(o) < 7 && m.breakLv(p) < 7 && !lastStand(m, p, x.uid!) && (holdsBack(m, p, o, x) || !m.cookies(o).length)) return say(HOLD, 'Jeff\'s hold rule on my own turn: with a Cookie still out, the empty place stays empty unless the new Cookie knocks out a Cookie, has synergy or a useful blanket effect.')
      // Jeff (2026-12-07): my last Cookie gone at LV.8 or more, the next one down is the biggest body, not a LV.1 as bait.
      // Jeff, review of game 178: with the opponent out of active support (no Traps, no heals), the replacement that can faint one of theirs next turn comes down
      // ("Sting Durian can attack Choco Drizzle to kill it without the fear of heal FLIPs, and we can tuck it next turn"): damage to spare, a cheap attack, a low level.
      if (W.repKill && m.s.active !== p && m.active(o).length === 0) {
        let best = -Infinity
        m.rl(x.uid!).attacks.forEach((at, a2) => { const c = m.cookies(o).filter((k) => at.dmg >= k.hp.length); if (c.length) best = Math.max(best, 40 + (c.some((k) => at.dmg > k.hp.length) ? 5 : 0) - energy(m.atkCosts(p, x.uid!, a2)) * 2 - d.lv * 2) })
        if (best > -Infinity) return say(best, 'Jeff, review of game 178: they have no active support left, so this one faints their Cookie next turn with no Trap or heal to stop it.')
      }
      if (W.lastBig && !m.cookies(p).length && m.breakLv(p) >= 8 && !(sighted && lastSmall(m))) return say(500 + d.hp * 10 + d.lv, 'Jeff (2026-12-07): my last Cookie gone at LV.8 or more, the next one down is the biggest body, not a LV.1 as bait.')
      const risk = danger(m, p, x.uid!, d.hp) * stake(m, p, d.lv)
      const hit = Math.max(0, ...m.rl(x.uid!).attacks.map((at) => at.dmg))
      // Rulebook: a LV.3 is not the Cookie that takes a fainted one's place. It cannot be tucked and gives up 3 levels. A LV.2 with high HP comes first;
      // the LV.3 only late in the game as a big body, or with nothing smaller in hand.
      // bigBack (daily study 2026-12-11, games 443 and 461): a LV.3 whose On Play takes one of my Cookies back out of my break area (plays it, or returns it
      // to hand) gives those levels back and brings a second body or card with it, so the rule above does not hold for it; it is weighed like any other.
      // mtPay (Jeff, 2026-12-21, replay eujHiDfN4 turn 9: Millennial Tree Cookie came down with no support to pay its On Play, and next to another Cookie, so nothing came back):
      // the On Play counts only when it can be paid and, for a Cookie played back into the battle area, when a spot is still free after this one comes down.
      const freeSpots = P.battle.filter((k) => !k).length - 1
      const back = W.bigBack > 0 && !(W.exOut && playout) && m.rl(x.uid!).onPlay.some((ab) => !ab.from && (!W.mtPay || energy(ab.costs ?? []) <= m.active(p).length) && ab.steps.some((st: any) => (st.k === 'revive' || st.k === 'recover') && st.from === 'brk' && (!W.mtPay || st.k !== 'revive' || freeSpots >= 1) && P.brk.some((u) => m.fits(u, st.f))))
      if (back) return say(6 + hit * 2 + d.hp - risk * W.riskReplace - deckRisk(m, p, d.hp) * W.deckOut + W.bigBack, 'A LV.3 whose On Play takes one of my Cookies back out of my break area gives those levels back and brings another card with it.')
      if (W.bigLate && d.lv >= 3 && m.breakLv(p) < 6 && P.hand.some((u) => isCookie(m.def(u)) && m.def(u).lv <= 2)) return say(m.cookies(p).length ? -1 : 1, 'Rulebook: a LV.3 is not the Cookie that takes a fainted one\'s place. It cannot be tucked and gives up 3 levels. A LV.2 with high HP comes first; the LV.3 only late in the game as a big body, or with nothing smaller in hand.')
      // With no Cookie left and only FLIP cards and a LV.3 to choose from, the FLIP card with the most HP comes down before the LV.3.
      if (W.bigLate && d.type === 'FLIP' && !m.cookies(p).length && m.breakLv(p) < 6 && !P.hand.some((u) => m.def(u).type === 'Cookie' && m.def(u).lv <= 2)) return say(2 + d.hp, 'With no Cookie left and only FLIP cards and a LV.3 to choose from, the FLIP card with the most HP comes down before the LV.3.')
      // A FLIP card takes the place only when there is no Cookie left at all.
      if (W.flipStrict && !needsBodies(m, p) && d.type === 'FLIP' && m.cookies(p).length) return say(-1, 'A FLIP card takes the place only when there is no Cookie left at all.')
      return say(6 + hit * 2 + d.hp - risk * W.riskReplace - deckRisk(m, p, d.hp) * W.deckOut - (d.type === 'FLIP' ? W.flipBody : 0) - brkWaste(m, p, d.lv), 'The replacement: the Cookie with the most HP and damage, minus the chance it faints and hands over levels.')
    }
    case 'discard': {
      if (x.uid == null) return say(0, 'Choosing nothing is the baseline.')
      // A support card that has to go: one that is already rested, and not one that was put there to be played.
      if (/break area/.test(r.text)) {
        const base = 10 - m.def(x.uid).lv * 3 - (m.breakLv(p) + m.def(x.uid).lv >= 10 ? 100 : 0)
        // Break-area engine (plan.ts): the Cookie placed there is one the plan counts, one that does something when it lands (Espresso Cookie draws, Caramel Choux Cookie heals), and otherwise the least useful in hand.
        if (W.yPick && deckPlan(m, p).brkGoal) {
          const pl = deckPlan(m, p)
          const counts = !pl.brkTag || m.fits(x.uid, { tag: pl.brkTag } as Filt)
          const lands = m.s.active === p && !!m.rl(x.uid).onBroken?.length
          return say(base + (counts && brkShort(m, p) > 0 ? 2 : 0) + (lands ? 3 * W.yPick : 0) - keep(m, p, x.uid) * 0.3, `Game plan (break-area engine): ${lands ? `${m.def(x.uid).name} does something when it lands in the break area` : counts ? 'a LV.1 the plan counts' : 'the least useful LV.1'}.`)
        }
        return say(base, 'The Cookie placed in my break area: the lowest level.')
      }
      // Jeff, 2026-12-16 (replay DPNUmdiZV, turn 14: Burning Spice Cookie's skill made Burning Spice Cookie itself faint, break area 6 to 8, where Choco Cake Hound
      // would have gone to the trash on its way and cost nothing). My own Cookie that faints or goes to the break area to pay a cost: the one that costs the fewest
      // break levels (a Cake Hound that leaves the break area for the trash on my turn costs none), never one that ends the game, then the one with the least HP left.
      const out = W.ownPay && (r.to === 'faint' || r.to === 'brk') ? m.cookies(p).find((c) => c.uid === x.uid) : undefined
      if (out) {
        const leaves = r.to === 'faint' && m.s.active === p && m.rl(x.uid).onFaint.some((q) => q.yourTurn && q.costs.some((c: any) => c.k === 'brkThisToTrash'))
        const lv = leaves ? 0 : m.def(x.uid).lv ?? 1
        return say(30 - lv * 8 - (m.breakLv(p) + lv >= 10 ? 200 : 0) - out.hp.length * 0.5 + (leaves ? 2 : 0), `My own Cookie to pay with: ${leaves ? 'it leaves the break area for the trash, so it costs no break level' : `it costs ${lv} break level${lv === 1 ? '' : 's'}`}.`)
      }
      const sup = P.support.find((v) => v.uid === x.uid)
      if (sup) return say(5 + (sup.rested ? 3 : 0) + (W.rules && sup.rested && m.def(x.uid).type === 'FLIP' ? 4 : 0) - (supportStar(m, x.uid) ? 2 : 0) - m.def(x.uid).lv * 0.3 + (/hand/.test(r.text) && tucks(m, x.uid) ? 6 : 0), 'A support card that must go: a rested one first, a rested FLIP card before others, not a Cookie waiting to be played from there.')
      if (finishFlips(m, p).includes(x.uid)) return say(40 - keep(m, p, x.uid) * 0.1, 'Jeff, 2026-12-30: the FLIP Cookie whose damage finishes one of their Cookies is the one to throw away.')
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
      // (Tried 2026-12-07: keeping the plan's Cookies in the break area instead of trimming them with Sugarfly Cookie lost 1 point of Arena Yellow games; trimming is the sustain.)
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
        if (kl && (m.breakLv(o) + kl >= 10 || (W.takeTrap && P.hand.some((u) => m.def(u).type === 'Trap')) || !r.opts.some((y) => y.uid != null && y.uid !== x.uid && hitKill(y.uid)))) return say((m.breakLv(o) + kl >= 10 ? 1000 : 40) + W.takeKill + kl * W.lvKill, 'Rulebook: the Cookie whose effect faints one of theirs as it comes in is the one to bring (Choco Drizzle Cookie\'s 2 damage), and it ends the game when that faint does. Not when a smaller Cookie waiting there can make a faint with its attack this turn: Jeff brings that one and keeps his loop going (5 of 7).')
        // Jeff, 2026-12-16 (replay 1160, turn 7: Cake Monster Army Cookie brought back a LV.1 FLIP): "flips can attack for higher but when they die they die. cake hounds and like have skills when they faint on your turn and should be the standard play for cake hound decks".
        // A Cookie with a [Your Turn] faint effect (most of them also leave the break area for the trash, so the faint gives up no level) beats a FLIP card from the trash.
        const fr = W.faintPick && !sup && m.s.active === p ? m.rl(x.uid).onFaint.filter((q) => q.yourTurn) : []
        const fp = !W.faintPick || sup ? 0 : fr.length ? W.faintPick + (fr.some((q) => q.costs.some((c: any) => c.k === 'brkThisToTrash')) ? 2 : 0) + Math.min(3, Math.max(0, ...fr.map((q) => worth(m, p, q.steps, 0, x.uid!)))) * 0.5 : d.type === 'FLIP' ? -W.faintPick : 0
        if (fp) return say(4 + d.hp + lvv * W.takeLv + fp - danger(m, p, x.uid, d.hp) * stake(m, p, d.lv) * W.riskReplace, 'Jeff: a Cookie with a [Your Turn] faint effect (Cake Hounds) is the one to bring back from the trash, not a FLIP card, which gives nothing when it faints.')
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
      if (f.p === p && nx && (nx.k === 'toSupport' || nx.k === 'bounce' || nx.k === 'toDeckBottom' || nx.k === 'topOrBottom')) {
        const canHit = !f.c.rested && m.s.active === p && m.s.turn > 1 && (!W.tuckSmart || m.rl(x.uid!).attacks.some((_, a2) => energy(m.atkCosts(p, x.uid!, a2)) <= m.active(p).length))
        const tv = (canHit ? -2 : 6) + (m.def(x.uid!).hp - f.c.hp.length) * 1.5 + danger(m, p, x.uid!, f.c.hp.length) * stake(m, p, lv) * 20
        // Once the move to the support area has been paid for, it is not thrown away by choosing nobody.
        return say(W.tuckSmart && nx.k === 'toSupport' && m.offer?.costs.length ? Math.max(1, tv) : tv, 'Once the move to the support area has been paid for, it is not thrown away by choosing nobody.')
      }
      // ownFaint (Jeff's yes, 2026-12-30, replay jfAjWch7Q): "make up to 1 of your Cookies faint" (Red Velvet Cookie's attack) is for a Cake Hound, whose faint effect works on my turn, or for
      // nobody. The last line of this case scored it as help, so the sample games made Red Velvet Cookie itself faint (8 of 16 recorded spots; people and Expert never).
      if (DSW.ownFaint && f.p === p && m.s.active === p && nx?.k === 'faint') {
        const fr = m.rl(x.uid!).onFaint.filter((q) => q.yourTurn)
        return fr.length ? say(8 + Math.min(3, Math.max(0, ...fr.map((q) => worth(m, p, q.steps, 0, x.uid!)))) * 0.5, 'My own Cookie with a faint effect is the one to faint on my own turn.') : say(-10 - lv, 'My own Cookie does not faint for nothing.')
      }
      // Jeff, review of game 178: "most of the time you trap the one that attacks." A Trap that makes a Cookie deal less attack damage is aimed at the attacker.
      // signpost (Jeff, 2026-12-19): the attack redirected by Broken Signpost goes to the Cookie that loses the least, never to a better one.
      if (W.signpost && m.fight && m.fight.p !== p && f.p === p && /takes the attack instead/.test(r.text)) return say(50 - hitLoss(m, p, x.uid!), 'Jeff: a redirected attack goes to the Cookie that loses the least: a lesser Cookie, or one so low the extra damage is wasted.')
      if (W.trapAtt && f.p !== p && m.fight && m.fight.p !== p && nx && nx.k === 'atk' && nx.n < 0) return say(x.uid === m.fight.att ? 20 : 1, 'Jeff, review of game 178: "most of the time you trap the one that attacks." A Trap that makes a Cookie deal less attack damage is aimed at the attacker.')
      // Batch 2 (replay eHN8JdUvB, turns 7 and 11: Cake Monster Army's 1 damage went on its own Choco Cake Hound while Jeff's Nutmeg Tiger on 2 HP could then be knocked out,
      // and on Jeff's Red Velvet while its own Cake Hound on 1 HP was left out as a free knockout). Damage on my turn: first a knockout of theirs, now or by my attacks after it;
      // then my own Cookie that faints on my turn with a faint effect (a Cake Hound goes to the trash, not the break area); never my own Cookie for nothing.
      // The same during my own attack (Shadow Milk Cookie's Pistachio Cookie): the fight kept the rule below from looking, and the damage could go on a 6 HP Cookie.
      if (DSW.flipFinish && nx && nx.k === 'dmg' && m.s.active === p && m.fight?.p === p && f.p !== p && f.c.hp.length <= ((nx as any).n ?? 1)) return say(20 + lv * 2, 'The damage knocks out their Cookie.')
      if (W.hitAim && nx && nx.k === 'dmg' && m.s.active === p && !m.fight) {
        const n = (nx as any).n ?? 1
        if (f.p === p) {
          const fr = m.rl(x.uid!).onFaint.filter((q) => q.yourTurn)
          if (f.c.hp.length <= n && fr.length) return say(7 + Math.min(3, Math.max(0, ...fr.map((q) => worth(m, p, q.steps, 0, x.uid!)))) * 0.5, 'My own Cookie with a faint effect faints on my own turn: it gives the opponent no knockout and its effect works.')
          return say(-2, 'Damage on my own Cookie that does not make it faint for its effect is wasted.')
        }
        const after = f.c.hp.length - n
        if (after <= 0) return say(20 + lv * 2, 'The damage knocks out their Cookie.')
        if (hits(m, p, x.uid!, false).reduce((a, b) => a + b, 0) >= after) return say(14 + lv, 'The damage lets my Cookies knock out their Cookie this turn.')
      }
      // tuckTarget (Jeff, 2026-12-30, replay WYRmm4diX turn 4: Starfruit Cookie trashed its own Cream Unicorn Cookie and then chose nobody, with Xitang Cookie on 4 HP there): "when the
      // opponent is already low HP why would you trash it, but if its high HP its good to trash." The rule below likes the lowest HP, the wrong way round for a Cookie
      // that leaves for the trash and gives no break level. A Cookie on 1 HP scores just under choosing nobody: case by case, the sample games decide.
      if (DSW.tuckTarget && f.p !== p && nx?.k === 'trash') return say(f.c.hp.length <= 1 ? 0.3 : 1 + (f.c.hp.length - 1) * 2 + lv, 'Jeff, 2026-12-30: a Cookie with high HP is the one to put in the trash; one that is already low can be knocked out instead.')
      // Harm goes to the Cookie closest to fainting, help to the one most worth saving.
      // tgtThreat: harm also goes to the Cookie that threatens mine the most next turn.
      return say(f.p === p ? 5 + lv * 2 - f.c.hp.length : 5 + lv * W.tgtLv - f.c.hp.length * W.tgtHp + (W.tgtThreat && !(W.thrOut && playout) ? W.tgtThreat * threat(m, p, x.uid!) : 0) - (W.tuckRisk && sighted ? W.tuckRisk * tuckable(m, f.p, f.c) : 0), 'Harm goes to the Cookie closest to fainting (and, with tgtThreat, the one most dangerous to mine), help to the one most worth saving.')
    }
  }
  return 0
}

/** signpost (Jeff, 2026-12-19, Broken Signpost): what my Cookie u loses if it takes this attack: its HP cards, or the faint and its level in my break area (the game when that reaches LV.10). */
function hitLoss(m: Match, p: Side, u: number): number {
  const f = m.fight!, c = m.find(u)
  if (!c) return 0
  const lv = m.def(u).lv ?? 1, d = m.damage(f.att, f.a ?? 0, u)
  return hitFalls(m, u, d) ? (m.breakLv(p) + lv >= 10 ? 1000 : W.blockFaint + lv * W.lvKill) : d * (2 + lv * W.blockHp)
}
/** True when this Trap's whole work is redirecting the attack (Broken Signpost). */
const isRedirect = (m: Match, u: number) => { const st = m.rl(u).play?.steps ?? []; return st.length > 0 && st.every((x) => x.k === 'redirect') }

/** True while the habits play a sample game on to its end (inside Hard and Expert's thinking, and the swing tools' playouts). */
let playout = false
let rollNoise = 0
/** The learned weights the quick players use now (learned-habit.ts), or none: the rules alone. */
let habitW: Float32Array | null = null
export const withHabit = <T>(w: Float32Array | null, f: () => T): T => { const was = habitW; habitW = w; try { return f() } finally { habitW = was } }
/** Choices settled by the rules alone. */
export const NO_HABIT = new Set(['mulligan', 'start', 'pay', 'toss', 'hpPick', 'refresh', 'payway', 'order', 'rps'])
/** The rules' scores of all options of the choice now. */
export const scoresNow = (m: Match) => withLines(m, () => m.req!.opts.map((x, i) => score(m, x, i)))
export function habit(m: Match, level: Level, rnd: () => number): number { return withLines(m, () => habitRaw(m, level, rnd)) }
function habitRaw(m: Match, level: Level, rnd: () => number): number {
  const opts = m.req!.opts
  if (opts.length <= 1) return 0
  // Beginner plays at random half the time; Easy misjudges a little.
  if (level === 'beginner' && rnd() < 0.5) return Math.floor(rnd() * opts.length)
  // rollNoise: inside Expert's sample games when it sees every card (seeAll), the habits wobble a little so its sample games differ
  // (with nothing dealt again, plain habits would play the same game every time).
  const noise = level === 'beginner' ? 30 : level === 'easy' ? 12 : Math.max(0.01, rollNoise)
  let best = 0
  let top = -Infinity
  if (habitW && level === 'normal' && !NO_HABIT.has(m.req!.kind)) {
    const sc = opts.map((x, i) => score(m, x, i)), L = look(m, sc), f: number[] = []
    opts.forEach((x, i) => {
      let v = -Math.log(-Math.log(rnd() * 0.999998 + 1e-6)) * W.habitHeat
      for (const k of facts(m, L, x, sc[i], f)) v += habitW![k]
      if (v > top) { top = v; best = i }
    })
    return best
  }
  opts.forEach((x, i) => {
    const v = score(m, x, i) + rnd() * noise
    if (v > top) { top = v; best = i }
  })
  return best
}

const dealSeed = new WeakMap<Match, number>()
const thought = new WeakMap<Match, number>()
let deep = false
/** The hiding step of searchGame on its own (oppThink deals the same imagined cards again from a seed). */
function searchGameHide(real: Match, me: Side, shown: Set<number>) {
  return (m: Match, rnd: () => number) => {
    if (sighted) return
    m.rand = rnd
    for (const side of [0, 1] as Side[]) {
      const P = m.P(side)
      const slots: { get: () => number; set: (u: number) => void }[] = []
      const list = (arr: number[]) => arr.forEach((u, i) => { if (!shown.has(u)) slots.push({ get: () => arr[i], set: (v) => { arr[i] = v } }) })
      list(P.deck)
      for (const c of P.battle) if (c) c.hp.forEach((h) => { if (!h.up) slots.push({ get: () => h.uid, set: (v) => { h.uid = v } }) })
      if (side !== me) list(P.hand)
      shuffleSlots(slots, rnd)
    }
  }
}
/** A plan step's description: what is done, with which card, at what (the same in any imagined deal). */
/** CookieRun Expert on the site (Jeff, 2026-12-13: "turn on the turn planner"; up to 7.5 s a turn, 10 s since 2026-12-18): Expert writes its own plans, each step by 150 sample games. */
/** The score of a Cookie that Jeff's hold rule keeps in hand (holdMid): below zero like any rejected move, and marked so the whole-turn planner leaves it out (holdPlan). */
const HOLD = -1.25
export const CR_PLAN = { turnMs: 10000, planThink: 150 }
/** After the turn is planned, one choice may use at most this share of what is left of the turn's time, so the later choices still get some. */
const LEFT_SHARE = 0.35
/** Two copies of one card in the battle area read the same in a plan, so the plan's hit always landed on the first (Jeff's replay NfvBkoR55 turn 9: Fire Spirit Cookie's
 * skill went to the Hollyberry Cookie on 4 HP, not the copy on 1 HP). The second and later copies carry their place among that player's copies; the first is unmarked. */
const twinMark = (m: Match, uid?: number) => {
  const f = DSW.twinKey && uid != null ? m.find(uid) : null
  const i = f ? m.cookies(f.p).filter((c) => m.s.cards[c.uid] === m.s.cards[uid!]).findIndex((c) => c.uid === uid) : 0
  return f ? `|P${f.p}${i > 0 ? `#${i}` : ''}` : ''
}
export const planKey = (m: Match, i: number) => { const o = m.req!.opts[i]; return `${m.req!.kind}|${o.t}|${o.label}|${o.uid != null ? m.s.cards[o.uid] : ''}|${o.a ?? ''}|${o.target ?? ''}${twinMark(m, o.uid)}` }
/** The whole-turn plan guiding this choice's sample games (planGuide), and how far each sample game has followed it. */
let guideNow: { me: Side; turn: number; keys: string[] } | null = null
const guidePtr = new WeakMap<Match, number>()
function guided(m: Match): number {
  const g = guideNow!
  const ptr = guidePtr.get(m) ?? 0
  if (ptr >= g.keys.length) return -1
  const ks = m.req!.opts.map((_, i) => planKey(m, i))
  // The plan's next step that can be done here (a step the deal made impossible is passed over).
  for (let j = ptr; j < g.keys.length; j++) { const i = ks.indexOf(g.keys[j]); if (i >= 0) { guidePtr.set(m, j + 1); return i } }
  return -1
}
export function searchGame(real: Match, free = false, turns = 0, net = defNet()): SearchGame<Match> {
  const me = real.req!.p
  const until = real.s.turn + turns
  const shown = new Set<number>(real.req!.show ?? [])
  let bad: boolean[] | undefined
  let far: boolean[] | undefined
  const oppLook = (m: Match, rnd: () => number): number => {
    thought.set(m, (thought.get(m) ?? 0) + 1)
    const q = m.req!, opp = q.p
    const v = q.opts.map((o, j) => score(m, o, j))
    const order = v.map((_, j) => j).sort((a, b) => v[b] - v[a]).slice(0, Math.max(1, W.oppTop))
    if (order.length < 2) return order[0]
    const seed = dealSeed.get(m)!
    const path = m.answers.slice(real.answers.length)
    let best = order[0], top = -1
    for (const j of order) {
      // Expert sees every card, so the sample game itself is copied as it stands.
      const c = sighted ? m.copy() : real.copy()
      // The same imagined deal: the hidden cards dealt again from the same seed, and the sample game's moves so far played again.
      const hide = searchGameHide(real, me, shown)
      hide(c, rng(seed))
      if (!sighted) for (const a of path) c.answer(a)
      c.answer(j)
      deep = true
      try { for (let st = 0; c.req && st < 400 && !(turns > 0 && c.s.turn > until); st++) c.answer(habit(c, 'normal', rnd)) } finally { deep = false }
      const r = c.s.winner != null ? (c.s.winner === opp ? 1 : 0) : turns > 0 && net.b1.length ? 1 - judge(c, me, net) : 0.5
      if (r > top) { top = r; best = j }
    }
    return best
  }
  return {
    copy: () => real.copy(),
    hide: (m, rnd) => {
      // oppThink: the imagined deal is remembered (a seed for the dice), so the opponent can look ahead inside it.
      if (W.oppThink && sighted) { const seed = Math.floor(rnd() * 2 ** 31); dealSeed.set(m, seed); rnd = rng(seed) }
      // Expert sees every card: the real match, nothing dealt again (cpuChoice, seeAll).
      if (sighted) return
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
      if (sighted && lateFill(real, me)) return false
      // The rules come first: only the choices the rules rate highest (`ruleTop` of them, ties included) are thought about at all.
      const top = free ? W.xTop : W.ruleTop
      if (top > 0) {
        if (!far) { const v = real.req!.opts.map((o, j) => score(real, o, j)); const cut = [...v].sort((x, y) => y - x)[Math.min(v.length, top) - 1]; far = v.map((x) => x < cut) }
        if (far[c]) return true
      }
      if (!W.obey) return false
      const q = real.req!
      // Expert reading the position (xRead): a move the rules reject is still weighed (it is doubted, see `doubt`), not skipped, except a Cookie put on the table
      // that does nothing for the turn (Jeff, 2026-12-07: "a replacement Cookie that does nothing ... is a mistake even if the game is won").
      if (free && q.kind === 'main' && q.opts[c]?.t !== 'play' && q.opts[c]?.t !== 'extra') return false
      // holdWeigh (study of the EcoEco games, 2026-12-18: 29 times the CPU left a fainted Cookie's place empty where filling it was clearly better): when Expert
      // sees every card, a Cookie the hold rule would keep back is weighed in the sample games (doubted: it must win clearly), not left out.
      if (q.kind === 'replace' && W.holdWeigh && sighted) return false
      if (q.kind === 'replace') { const none = q.opts.findIndex((o) => o.t === 'none'); return none >= 0 && c !== none && score(real, q.opts[none], none) > score(real, q.opts[c], c) }
      if (q.kind !== 'main' || q.opts[c]?.t === 'end') return false
      bad ??= q.opts.map((o, j) => score(real, o, j) < 0)
      return bad[c]
    },
    mine: (x) => !!x.req && x.req.p === me,
    open: (m) => !!m.req,
    options: (m) => m.req!.opts.length,
    answer: (m, i) => m.answer(i),
    habit: (m, rnd) => {
      playout = true
      try {
        // oppThink (Jeff, 2026-12-11: "the imagined opponent should also play like Expert"): in a sample game, the other player's first oppThink choices
        // in its own turn are not left to habit. Each of its rules' oppTop best moves is played out in the same imagined game to the judge's horizon, and it takes the best for itself.
        // On since 2026-12-22 for Expert, which sees every card (Jeff's yes to more realistic practice games): its first choice of each sample game, the best 2 of its rules.
        if (W.oppThink && sighted && !deep && m.req!.p !== me && m.req!.kind === 'main' && m.s.active !== me && (thought.get(m) ?? 0) < W.oppThink) return oppLook(m, rnd)
        // planGuide: the rest of the planning player's own turn follows the whole-turn plan; anything the plan did not foresee goes by habit.
        if (guideNow && guideNow.me === me && m.req!.p === me && m.s.active === me && m.s.turn === guideNow.turn && !RULED.has(m.req!.kind)) { const i = guided(m); if (i >= 0) return i }
        if (sighted) { rollNoise = W.seeNoise; try { return habit(m, 'normal', rnd) } finally { rollNoise = 0 } }
        return habit(m, 'normal', rnd)
      } finally { playout = false }
    },
    // The position judge: with turns > 0 a sample game stops at the start of that later turn and the board is read instead of played on.
    stop: turns > 0 ? (m) => m.s.turn > until && m.s.winner == null : undefined,
    result: (m) => {
      if (m.s.winner != null) return m.s.winner === me ? 1 : 0
      if (turns > 0 && net.b1.length) return judge(m, me, net)
      const diff = m.breakLv(other(me)) - m.breakLv(me)
      return 0.5 + Math.max(-0.4, Math.min(0.4, diff * 0.05))
    },
  }
}

/** A habit that is loose now and then (`eps`): another move than its first choice, the better ones more often. */
export function loose(m: Match, eps: number, rnd: () => number): number {
  const opts = m.req!.opts, n = opts.length
  if (n <= 1) return 0
  const v = opts.map((x, i) => score(m, x, i) + rnd() * 0.01), order = v.map((_, i) => i).sort((a, b) => v[b] - v[a])
  if (rnd() >= eps || RULED.has(m.req!.kind)) return order[0]
  let k = 1
  while (k < n - 1 && rnd() < 0.5) k++
  return order[k]
}
/**
 * The smarter practice player that makes the games Expert's judge learns from (tools/cookierun/judge-smart.ts; Jeff, 2026-12-31: practice players that see strong replies and winning turns coming). At the start of a turn it plays the whole turn `tries` times,
 * first by the habits and then loosely, lets the other player answer each by habit, and keeps the turn the judge likes best then; a turn that wins on the spot is taken at once.
 * Returns the match as that turn leaves it, or null when none could be played. It wins 83 of 100 full games against the plain habits with 10 tries.
 */
export function smartTurn(m: Match, tries: number, ahead: number, rnd: () => number, net = defNet()): Match | null {
  const me = m.s.active, T = m.s.turn, make = m.fork(), seen = new Set<string>()
  let best: Match | null = null, top = -1
  for (let k = 0; k < tries; k++) {
    const c = make()
    c.marks = true
    try {
      for (let st = 0; c.req && c.s.turn === T && st < 300; st++) c.answer(k && c.req.p === me ? withLines(c, () => loose(c, 0.3, rnd)) : habit(c, 'normal', rnd))
      let v: number
      if (c.s.winner != null) v = c.s.winner === me ? 1 : 0
      else {
        const id = c.boardKey()
        if (seen.has(id)) continue
        seen.add(id)
        const e = ahead ? c.copy() : c
        while (ahead && e.req && e.s.turn < T + 1 + ahead) e.answer(habit(e, 'normal', rnd))
        v = e.s.winner != null ? (e.s.winner === me ? 1 : 0) : judge(e, me, net)
      }
      if (v > top) { top = v; best = c }
      if (v === 1) break
    } catch { /* a turn that could not be played is left out */ }
  }
  return best
}
/** CookieRun for whole-turn planning: a turn is one player's turn; plans branch on the rules' best choices. Choices settled by the rules alone are not branched on. */
const RULED = new Set(['mulligan', 'start', 'pay', 'toss', 'hpPick', 'draw', 'refresh', 'payway', 'order'])
// Jeff, 2026-12-15 ("2 cookies on board is generally a bad habit"; whole-turn check vs his 633 winning turns, Dec 16: Expert ended with a second Cookie and no more
// damage or knockouts than him in 104 turns, e.g. game 176 turn 2: Cookie Games Stadium's skill put Choco Drizzle Cookie next to Truffle Cookie).
// Mid-game, with a Cookie already out, a step that puts another Cookie down (from hand, the Extra Deck, or by a skill or Stage) and that the rules reject
// is not part of a whole-turn plan. A step the rules like (a knockout, synergy, a useful blanket effect) still is.
function planHeld(m: Match, x: Opt): boolean {
  const p = m.req!.p, o = other(p)
  if (m.s.active !== p || m.cookies(p).length !== 1 || m.breakLv(o) >= 7 || m.breakLv(p) >= 7 || x.uid == null) return false
  if (x.t === 'play' || x.t === 'extra') return isCookie(m.def(x.uid)) || m.def(x.uid).type === 'Extra'
  if (x.t === 'skill') { const ab = m.rl(x.uid).skills[x.a!]; return !!ab && /"k":"(revive|playShown|extraPlay)"/.test(JSON.stringify(ab.steps)) }
  return false
}
/** The plan style written from the knockout that cannot fail this turn (sureKoStep, deck-skills.ts), on their highest Cookie or on the one that costs the least. */
const SURE_KO = 'sureKo', FREE_KO = 'freeKo'
/** The plan style that brings a Cookie from hand down first when it hits for free (handHits, deck-skills.ts), so that turn is always among those weighed. */
const HAND_HIT = 'handHit'
/** The plan styles that use Blooming Dancheong Jewel before attacking (jewelStep, deck-skills.ts), so that turn is always among those weighed: the rest by the rules, or with one Cookie out. */
const JEWEL = 'jewelFirst', JEWEL_ONE = 'jewelFirstOne'
/** The plan style that plays Jeff's Red Velvet Cookie and Cake Hound turn (houndStep, deck-skills.ts), so that turn is always among those weighed. */
const HOUND = 'houndTurn'
/** The plan style that knocks out the Cookie an Extra Deck Cookie waits for and brings that one out (dancheongStep, deck-skills.ts), so that turn is always among those weighed. */
const DANCHEONG = 'dancheongTurn'
/** General Jujube Cookie's double attack, and the turn that keeps support for my own Traps (jujubeStep and holdStep, deck-skills.ts): always among those weighed, never forced. */
const JUJUBE_TURN = 'jujubeTurn', HOLD_TURN = 'holdTurn'
/** The plan style that knocks a Cookie out with a skill's damage and an attack together (skillKoStep, deck-skills.ts), so that turn is always among those weighed. */
const SKILL_KO = 'skillKo'
/** The plan style that takes a knockout with the cheaper attack when that leaves support for a Trap (cheapKo, deck-skills.ts). */
const CHEAP_KO = 'cheapKo'
function planStyles(real: Match): string[] | undefined {
  const own = sighted ? [...(DSW.sureKo && sureKo(real) ? [SURE_KO, FREE_KO] : []), ...(mayHandHit(real) ? [HAND_HIT] : []), ...(mayJewel(real) ? [JEWEL, JEWEL_ONE] : []), ...(mayHound(real) ? [HOUND] : []), ...(mayDancheong(real) ? [DANCHEONG] : []), ...(mayJujube(real) ? [JUJUBE_TURN] : []), ...(mayHold(real) ? [HOLD_TURN] : []), ...(maySkillKo(real) ? [SKILL_KO] : []), ...(DSW.cheapKo && real.s.turn > 1 && real.P(real.req!.p).hand.some((u) => real.def(u).type === 'Trap') ? [CHEAP_KO] : [])] : []
  const all = [...own, ...(W.planStyles ? PLAN_STYLES : [])]
  return all.length ? all : undefined
}
/** koRethink (replay NfvBkoR55 turn 9): the plan had Hollyberry Cookie knocked out by the attack and aimed Fire Spirit Cookie's skill at the other one; a Trap and a heal FLIP left
 * it on 1 HP, and the skill still went to the other. True when the damage being aimed would knock out one of theirs, but not the one the plan picks. */
function koPassed(m: Match, i: number): boolean {
  const r = m.req!, st = m.after as { k?: string; n?: number; t?: string } | null
  if (!DSW.koRethink || r.kind !== 'target' || st?.k !== 'dmg' || st.t !== 'that') return false
  const foes = m.cookies(other(r.p as Side)), falls = (u?: number) => foes.some((c) => c.uid === u && c.hp.length <= (st.n ?? 0))
  return !falls(r.opts[i].uid) && r.opts.some((y) => falls(y.uid))
}
/** planIdle (Jeff's yes, 2026-12-31, replay xBXmRJRwN turn 6): the plan had General Jujube Cookie's knockout, Spoiler Raid stopped it, and the skill still discarded a card for nothing.
 * A planned skill that does nothing any more is not used; the rest of the turn is planned again. */
function idleNow(m: Match, i: number): boolean {
  return !!DSW.planIdle && m.req!.kind === 'main' && m.req!.opts[i].t === 'skill' && wasted(m, m.req!.opts[i])
}
/** Both decks in another order for a sample game of the play-off (search.ts playOff); hands and HP cards stay. The other player goes by habit there (no oppLook, which replays the real order). */
function shuffleDecks(m: Match, rnd: () => number) {
  thought.set(m, Infinity)
  for (const q of [0, 1] as Side[]) { const d = m.P(q).deck; for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]] } }
}
export function turnGame(real: Match, free: boolean, turns: number, net = defNet()): TurnGame<Match> {
  const me = real.req!.p
  return {
    ...searchGame(real, free, turns, net),
    me,
    history: real.answers,
    id: `cr|${real.setup.seed}`,
    turn: (m) => (m.req && m.s.winner == null && m.s.active === me && !['mulligan', 'start', 'toss'].includes(m.req.kind) ? String(m.s.turn) : null),
    mine: (m) => !!m.req && m.req.p === me,
    rank: (m, rnd, style) => withLines(m, () => {
      playout = true
      try {
        const q = m.req!
        const fav = habit(m, 'normal', rnd)
        if (RULED.has(q.kind) || ownPayQ(m)) return [fav]
        const v = q.opts.map((o, j) => score(m, o, j))
        // Deck skills (deck-skills.ts) also steer which moves the whole-turn plans are written from, so a plan that uses a skill is among those weighed.
        if (W.deckSkills && W.skillRank && sighted) for (let j = 0; j < v.length; j++) { const d = deckSkillPts(m, j, W.skillSpill); if (d) v[j] += W.skillRank * d * W.deckSkills }
        // Jeff, 2026-12-16 (Expert played Timekeeper Cookie next to Hollyberry Cookie on turn 2): a Cookie his hold rule keeps in hand is not part of any whole-turn plan.
        const order = v.map((_, j) => j).filter((j) => j !== fav && !wasted(m, q.opts[j]) && !(W.holdPlan && !(W.holdWeigh && sighted) && v[j] === HOLD) && !(W.planHold && v[j] < 0 && planHeld(m, q.opts[j])) && !extraWait(m, q.opts[j]) && !(W.lowStand && q.opts[j].t === 'play' && q.opts[j].uid != null && lowStand(m, q.p, q.opts[j].uid!, j))).sort((a, b) => v[b] - v[a])
        // redSupport (Jeff, 2026-12-31): in Red the plans start from a FLIP card in the support area, and not from Overhydrated Dough Swamp.
        const off = sighted ? supportOff(m) : null
        const list = off ? [fav, ...order].sort((a, b) => Number(off.has(a)) - Number(off.has(b))) : [fav, ...order]
        if (!style) return list
        // Jeff, 2026-12-21 (replay ZBkTqjgCr turn 8): one whole-turn plan is always written from the knockout that cannot fail, so it is among those weighed.
        if (style === SURE_KO || style === FREE_KO) { const i = sureKoStep(m, style === FREE_KO); return i == null ? list : [i, ...list.filter((j) => j !== i)] }
        if (style === HAND_HIT) { const hs = handHitSteps(m, v); return [...hs, ...list.filter((j) => !hs.includes(j))] }
        if (style === JEWEL || style === JEWEL_ONE) { const i = jewelStep(m); if (i != null) return [i, ...list.filter((j) => j !== i)]; if (style === JEWEL) return list; style = 'one' }
        if (style === HOUND) { const i = houndStep(m); return i == null ? list : [i, ...list.filter((j) => j !== i)] }
        if (style === JUJUBE_TURN || style === HOLD_TURN) { const i = style === HOLD_TURN ? holdStep(m, list) : jujubeStep(m); return i == null ? list : [i, ...list.filter((j) => j !== i)] }
        if (style === SKILL_KO) { const i = skillKoStep(m); return i == null ? list : [i, ...list.filter((j) => j !== i)] }
        if (style === CHEAP_KO) { const i = q.kind === 'main' ? cheapKoStep(m, list[0]) : null; return i == null ? list : [i, ...list.filter((j) => j !== i)] }
        if (style === DANCHEONG) { const i = dancheongStep(m); return i == null ? list : [i, ...list.filter((j) => j !== i)] }
        const as = style, b = list.map((j) => styleBias(m, q.opts[j], as))
        return list.map((j, k) => [j, k]).sort((x, y) => b[y[1]] - b[x[1]] || x[1] - y[1]).map((x) => x[0])
      } finally { playout = false }
    }),
    key: planKey,
    foes: (m) => (DSW.boardRethink ? m.cookies(other(me)).map((c) => c.uid) : undefined),
    stale: (m, i) => koPassed(m, i) || idleNow(m, i),
    styles: planStyles(real),
    passes: W.passKill ? (m, i, open) => passKill(m, i, open) : undefined,
    killOpen: W.passKill ? (m) => !!m.req && m.req.kind === 'main' && (killAt(m) || (W.passEnd >= 1 && handKill(m)) || (W.pairKill >= 1 && pairKill(m))) : undefined,
    passDrop: W.passKill >= 2,
    mend: sighted && DSW.mendPlan ? (m, i, ranked) => mendSteps(m, i, ranked) : undefined,
    keepStyle: [...(W.findTurns ? ['found'] : []), ...(DSW.jujubeTurn ? [JUJUBE_TURN] : []), ...(DSW.holdTurn ? [HOLD_TURN] : []), ...(DSW.skillKo ? [SKILL_KO] : []), ...(DSW.dancheongTurn ? [DANCHEONG] : []), ...(DSW.handHit ? [HAND_HIT] : []), ...(DSW.jewelFirst ? [JEWEL, JEWEL_ONE] : []), ...(DSW.velvetTurn ? [HOUND] : [])],
    fairStyles: DSW.jewelFirst || DSW.velvetTurn ? [...(DSW.jewelFirst ? [JEWEL, JEWEL_ONE] : []), ...(DSW.velvetTurn ? [HOUND] : [])] : undefined,
    quiet: { styles: [SKILL_KO, CHEAP_KO], used: skillKoUsed },
    duel: DSW.jujubeDuel ? { styles: [JUJUBE_TURN], games: 120, share: 0.25, only: jujubeLean(real), deal: shuffleDecks } : undefined,
    deal: shuffleDecks,
    finals: W.finals && sighted ? { keep: W.fill ? 8 : W.finals, games: W.fill ? 1000 : W.finalGames, share: W.finalShare, fill: !!W.fill } : undefined,
    find: W.findTurns && sighted ? { share: W.fill ? 0.25 : W.findShare, lines: W.findLines, keep: W.fill ? 5 : W.findTurns, rounds: W.fill ? 10 : 3, fork: (m) => m.fork(), board: (m) => m.boardKey() } : undefined,
    sharp: W.sharpMs && sighted ? (m) => {
      if (m.req!.kind !== 'support' || m.req!.p !== m.s.active) return null
      const p = m.req!.p, o = other(p)
      return fallRisk(m, o) >= 0.7 && solveWin(m.fork(), W.sharpMs).v === 1 ? (p === me ? 1 : 0) : null
    } : undefined,
    keepMarks: W.sharpMs && sighted ? (m) => { m.marks = true } : undefined,
    lost: W.sureLoss && sighted ? { at: (m, ms) => !!m.req && m.s.active !== me && solveWin(m.fork(), ms * fallRisk(m, me)).v === 1, ms: W.sureLossMs, share: 0.06, deep: W.sureDeepMs, deepShare: 0.1, write: W.writeShare } : undefined,
    passForced: W.passEnd >= 1,
    weaker: W.bigKill || W.endOpen ? (m, i) => (!!W.bigKill && weakerKill(m, i)) || (!!W.endOpen && endOpen(m, i)) || (!!W.holdWeigh && sighted && !!m.req && m.req.kind === 'main' && score(m, m.req.opts[i], i) === HOLD) : undefined,
    leaves: W.houndLeft || W.exposeTwo ? (m) => (!!W.houndLeft && houndLeft(m, me)) || (!!W.exposeTwo && exposedTwo(m, me)) : undefined,
    skills: (W.skills || W.deckSkills) && sighted ? (m, path) => skillScore(m, path) : undefined,
  }
}
/** houndLeft (Jeff, 2026-12-18, his change 1 for the 1 HP Cake Hound): a plan that ends my turn with a Cookie on its last HP whose faint effect works only on my turn
 * (the Cake Hounds) out next to another of my Cookies gives the opponent a free knockout: +1 to my break area and its effect wasted. Such a plan has to come out
 * clearly ahead of the best plan that does not (a Cake Hound alone on the board, early in the game, is not counted). */
/** Jeff's list, 2026-12-18 (4 and 7): the other player's counter attack next turn, from the cards they really hold (Expert sees every card). Which of my
 * Cookies they can knock out next turn: every attack of a Cookie on their table or in their hand, paid with all their support cards plus the one they add. */
function koNext(m: Match, p: Side): Set<number> {
  const o = other(p), budget = m.P(o).support.length + 1, out = new Set<number>()
  const mine = m.cookies(p)
  const tryAtk = (uid: number, board: boolean) => m.rl(uid).attacks.forEach((at, a) => {
    if (energy(m.atkCosts(o, uid, a)) > budget) return
    for (const c of mine) { let d = at.dmg; if (board) { try { d = m.damage(uid, a, c.uid) } catch { /* the printed damage */ } } if (d >= c.hp.length) out.add(c.uid) }
  })
  for (const c of m.cookies(o)) tryAtk(c.uid, true)
  for (const u of m.P(o).hand) if (isCookie(m.def(u))) tryAtk(u, false)
  return out
}
/** exposeTwo (study of the EcoEco games, 2026-12-18: the CPU ended 592 turns with two Cookies out and lost one the next turn 63% of the time, Jeff 47%):
 * a whole-turn plan that ends with two Cookies out, one of which the other player can knock out next turn, gives a knockout away. Like houndLeft it is
 * weighed, not forbidden: such a plan has to win clearly in the sample games. */
function exposedTwo(m: Match, p: Side): boolean {
  if (m.s.winner != null) return false
  const mine = m.cookies(p)
  return mine.length >= 2 && koNext(m, p).size > 0
}
/** Jeff's skills (2026-12-18: "teach these skills to add to the bot, so that each skill (turn gameplan) gets considered while choosing what to do ... only 1 move
 * is ideal"). Every whole-turn plan Expert writes is read for each skill, from the real position (Expert sees every card) to the end of the turn; the skills'
 * weights (SKILL_W) say how much each counts and were learned from the EcoEco replays (the turn Jeff played against the plans Expert would have weighed,
 * tools/cookierun/skill-data.ts and skill-fit.py). The sum is added to the plan's sample games, so no skill decides alone: a plan wins on its total. */
export const SKILLS = ['judge', 'koLv', 'focus', 'spread', 'trapReady', 'counter', 'nextKo', 'dmgWipe', 'counterRush', 'pass', 'weak', 'endOpen', 'leave', 'tuckWaste', 'drain', 'deck'] as const
/** Each skill's weight, in the judge's units (a win chance), learned from the replays (skill-weights.ts). Jeff (2026-12-18): "each learning is its own ... it applies to
 * all but mostly the deck and deck archetype it was seen in": a weight for everywhere, plus one for each deck (`deck:` colour|archetype), each archetype
 * (`style:`) and each opponent archetype (`opp:`) it was learned in. */
/** The deck a player is using, as the skill weights know it: its main colour and archetype (plan.ts). */
export function deckKey(m: Match, p: Side): string { const d = deckPlan(m, p); return `${d.color}|${d.name}` }
const skillW = new WeakMap<object, [number[], number[]]>()
function skillWeights(m: Match, p: Side): number[] {
  let v = skillW.get(m.setup)
  if (!v) {
    const of = (q: Side) => SKILLS.map((k) => {
      let w = SKILL_W.global[k] ?? 0
      for (const g of [`deck:${deckKey(m, q)}`, `style:${deckPlan(m, q).name}`, `opp:${deckPlan(m, other(q)).name}`]) w += SKILL_W.groups[g]?.[k] ?? 0
      // endOpen is a warning (a plan that ends the turn while a Cookie play is still open has to win clearly), but its learned weight came out at +1.4,
      // a bonus of about 0.2 win chance for ending the turn before attacking (the plays still look good until the Cookies out have attacked). Jeff, 2026-12-21
      // (replay r2ucqWhWJ turns 15 and 17): "there are times you did not attack but you could have." It may only count against a plan now.
      if (k === 'endOpen' && !W.endOpenPos) w = Math.min(0, w)
      return w
    })
    v = [of(0), of(1)]; skillW.set(m.setup, v)
  }
  return v[p]
}
/** Read a whole turn: play `path` from `S` (the player to answer at S is the one taking the turn) until the turn is over, and read each skill. */
export function skillRead(S: Match, path: number[]): number[] {
  const p = S.req!.p as Side, o = other(p)
  const m = S.copy()
  let pass = 0, weak = 0, endO = 0, open = false, deckPts = 0
  const was = playout
  playout = true
  try {
    for (const a of path) {
      if (!m.req || m.s.winner != null || m.s.active !== p) break
      if (m.req.p === p && m.req.kind === 'main') {
        if (killAt(m) || handKill(m) || pairKill(m)) open = true
        if (passKill(m, a, open)) pass = 1
        if (weakerKill(m, a)) weak = 1
        if (endOpen(m, a)) endO = 1
      }
      if (m.req.p === p && W.deckSkills) deckPts += deckSkillPts(m, a, W.skillSpill)
      m.answer(a)
    }
  } finally { playout = was }
  const before = new Map(S.cookies(o).map((c) => [c.uid, c.hp.length]))
  let focus = 0, spread = 0, dmg = 0, tuckW = 0
  for (const c of m.cookies(o)) {
    const b = before.get(c.uid)
    if (b == null) continue
    const lost = Math.max(0, b - c.hp.length)
    if (!lost) continue
    focus = Math.max(focus, lost); spread++; dmg += lost
    if (tuckable(m, o, c)) tuckW += lost
  }
  const kinds = oppKinds(S, p)
  const trash0 = new Set(S.P(o).trash)
  let drain = 0
  for (const u of m.P(o).trash) if (!trash0.has(u)) { const k = cardKind(m, u); if (k[0] || k[1]) drain++ }
  let traps = 0
  for (const u of m.P(p).hand) traps += cardKind(m, u)[0]
  const over = m.s.winner != null
  const counter = over ? 0 : koNext(m, p).size
  const j = m.s.winner != null ? (m.s.winner === p ? 0.999 : 0.001) : Math.min(0.999, Math.max(0.001, judge(m, p)))
  return [Math.log(j / (1 - j)), m.breakLv(o) - S.breakLv(o), focus, spread, traps && m.active(p).length ? 1 : 0, counter, over ? 0 : koNext(m, o).size,
    kinds.includes('wipe') ? dmg : 0, kinds.includes('rush') ? counter : 0, pass, weak, endO, !over && houndLeft(m, p) ? 1 : 0, tuckW, drain, deckPts]
}
/** What a whole turn's skills are worth together (0 while every weight is 0). */
function skillScore(S: Match, path: number[]): number {
  if (!W.skills && !W.deckSkills) return 0
  const f = skillRead(S, path), w = skillWeights(S, S.req!.p as Side)
  const last = SKILLS.indexOf('deck')
  let v = 0
  for (let i = 1; i < f.length; i++) if (i !== last) v += w[i] * f[i]
  // Deck skills are already in win-chance points: the sum of every choice of the turn that one of them speaks to (deck-skills.ts).
  return v * W.skills + f[last] * W.deckSkills
}
/** For the skill study: think as Expert does (seeing every card) while `f` runs. */
export function asExpert<T>(f: () => T): T { const was = sighted; sighted = !!W.seeAll; try { return f() } finally { sighted = was } }
function houndLeft(m: Match, p: Side): boolean {
  if (m.s.winner != null) return false
  const mine = m.cookies(p)
  return mine.length >= 2 && mine.some((c) => c.hp.length === 1 && m.rl(c.uid).onFaint.some((q) => q.yourTurn))
}
/** Jeff, 2026-12-16 (replay DPNUmdiZV, turn 4: Expert played Cherry Cola Cookie and ended its turn, keeping [R][R] for Eternal Vow, where Cherry Cola Cookie
 * could knock out his 2 HP Cake Hound and he had no energy). Ending the turn while one of my Cookies can still knock out one of theirs with the energy I have. */
/** Which of my own Cookies faints (or goes to the break area) to pay a cost: settled by the rules (W.ownPay in score), not by sample games, which gave away
 * Burning Spice Cookie itself (LV.2, break area 6 to 8) where Choco Cake Hound leaves the break area for the trash (replay DPNUmdiZV turn 14). */
function ownPayQ(m: Match): boolean {
  const r = m.req
  return W.ownPay >= 2 && !!r && r.kind === 'discard' && (r.to === 'faint' || r.to === 'brk') && r.opts.some((x) => x.uid != null && m.cookies(r.p as 0 | 1).some((c) => c.uid === x.uid))
}
function passKill(m: Match, i: number, open = false): boolean {
  const q = m.req
  if (!q || q.kind !== 'main' || q.opts[i]?.t !== 'end') return false
  const p = q.p as 0 | 1
  // A knockout that was open earlier this turn and was spent on something else (a 1-damage chip) counts as passed too, unless one of theirs fainted this turn.
  // flipKo: nor when the knockout was tried and their Trap took the damage off (both turn 9 plans that attacked without the FLIP Cookie were dropped for that).
  const trapped = sighted && !!DSW.flipKo && m.s.mods.some((x) => x.k === 'atk' && x.n < 0 && x.by === other(p) && m.cookies(p).some((c) => c.uid === x.on && c.rested))
  return killAt(m) || (W.passEnd >= 1 && handKill(m)) || (open && !trapped && m.s.seen.fainted[other(p)] === 0)
}
/** Another of my Cookies, out and ready or playable from hand, can knock out `target` by itself with the energy left after an attack costing `cost`. */
function spareKill(m: Match, p: 0 | 1, att: number, cost: number, target: number): boolean {
  const left = m.active(p).length - cost
  const hp = m.find(target)?.c.hp.length ?? 99
  if (m.cookies(p).some((c) => c.uid !== att && !c.rested && m.rl(c.uid).attacks.some((_, a) => energy(m.atkCosts(p, c.uid, a)) <= left && m.damage(c.uid, a, target) >= hp))) return true
  const q = m.req
  return !!q && q.opts.some((x) => x.t === 'play' && x.uid != null && isCookie(m.def(x.uid)) && m.rl(x.uid).attacks.some((at, a) => energy(m.rl(x.uid!).play?.costs ?? []) + energy(m.atkCosts(p, x.uid!, a)) <= left && at.dmg >= hp))
}
/** A Cookie I can still play from hand this turn could knock out one of theirs with its attack (replay of game 1060 turn 7: Madeleine Cookie in hand, turn ended after a chip). */
function handKill(m: Match): boolean {
  const q = m.req!, p = q.p as 0 | 1, o = other(p)
  const E = m.active(p).length
  return q.opts.some((x) => {
    if (x.t !== 'play' || x.uid == null || !isCookie(m.def(x.uid))) return false
    // flipKo (Jeff's yes, 2026-12-30, replays QPknagXp8 and etgbtsvrn turn 9): a FLIP Cookie put next to another one for a knockout that does not end the game is weighed: a turn without it is not dropped.
    const flip = sighted && !!DSW.flipKo && m.cookies(p).length > 0 && m.def(x.uid).type === 'FLIP'
    const left = E - energy(m.rl(x.uid).play?.costs ?? [])
    return left >= 0 && m.rl(x.uid).attacks.some((at, a) => energy(m.atkCosts(p, x.uid!, a)) <= left && m.cookies(o).some((c) => at.dmg >= c.hp.length && (!flip || m.breakLv(o) + m.def(c.uid).lv >= 10)))
  })
}
/** Batch 1 of the recorded-game review (game 1043 turn 8): option i is an attack of a Cookie that could knock out a bigger Cookie of theirs with another of its attacks
 * or at another target, but goes for a smaller one or only chips. Jeff: "kill Fire Spirit first". The planner keeps such a turn only when it comes out clearly ahead. */
/** endOpen (study of the EcoEco games, 2026-12-18: 34 times the CPU ended its turn where a Cookie from hand or an Extra Deck Cookie was clearly better):
 * ending the turn while the rules like a Cookie or Extra Deck play that is still open. Weighed: such a plan has to win clearly. */
function endOpen(m: Match, i: number): boolean {
  const q = m.req
  if (!q || q.kind !== 'main' || q.opts[i]?.t !== 'end') return false
  return q.opts.some((o, j) => (o.t === 'extra' || o.t === 'play') && o.uid != null && (o.t === 'extra' || isCookie(m.def(o.uid))) && score(m, o, j) > 0)
}
function weakerKill(m: Match, i: number): boolean {
  const q = m.req
  if (!q || q.kind !== 'main') return false
  const o = q.opts[i]
  if (o?.t !== 'attack' || o.uid == null || o.target == null) return false
  const p = q.p as 0 | 1
  const killLv = (x: Opt) => { const t = m.find(x.target!); return t && t.p !== p && m.damage(x.uid!, x.a!, x.target!) >= t.c.hp.length ? m.def(x.target!).lv : 0 }
  const mine = killLv(o)
  return q.opts.some((x, j) => j !== i && x.t === 'attack' && x.uid === o.uid && x.target != null && killLv(x) > mine)
}
/** Batch 2 of the recorded-game review (game 330 turn 16: two Choco Drizzle Cookies, 3 damage each, and Green Tea Mousse Cookie on 4 HP; Expert placed a Stage
 * and ended its turn. Game 316 turn 15: Parfait and Bacon Roll Cookie, 3 each, split on two 5 HP Cookies and knocked out neither). Two or more of my ready
 * Cookies can knock out one of theirs together with the energy I have. */
function pairKill(m: Match): boolean {
  const q = m.req!, p = q.p as 0 | 1
  if (m.cookies(p).filter((c) => !c.rested).length < 2) return false
  return m.cookies(other(p)).some((t) => { const d = hits(m, p, t.uid, false); return d.length >= 2 && d.reduce((a, b) => a + b, 0) >= t.hp.length })
}
function killAt(m: Match): boolean {
  const q = m.req!, p = q.p as 0 | 1
  return q.opts.some((x) => x.t === 'attack' && x.uid != null && x.target != null && (() => { const t = m.find(x.target!); return !!t && t.p !== p && m.damage(x.uid!, x.a!, x.target!) >= t.c.hp.length })())
}
/** Jeff, 2026-12-16: "that list is a list of options what the bot should do in its turn". Each turn Expert writes one whole-turn plan for each of these
 * besides the rules' own and its variations, and weighs them all in sample games that play the turn out and the other player's answer turn
 * (so whether they can kill mine, and whether I can punish next turn, is in every plan's result):
 * focus: hit the Cookie that faints (or one already hit this turn); spread: hit a fresh Cookie for a double kill next turn;
 * tuck: use the effects that tuck my Cookies; noTuck: leave them; trap: keep energy and cards for a Trap on their turn (place no Trap as support, use no Item or skill);
 * one: end the turn with one Cookie out; two: put a second Cookie down. Steps the rules leave out (held Cookies, wasted cards) stay out in every plan. */
const PLAN_STYLES = ['focus', 'spread', 'tuck', 'noTuck', 'trap', 'one', 'two']
const tuckSteps = (x: unknown) => /"k":"toSupport"|"k":"ownCookie"|"who":"you","other":true/.test(JSON.stringify(x))
function styleBias(m: Match, x: Opt, style: string): number {
  const q = m.req!, p = q.p
  const mine = m.cookies(p).length
  const cookie = x.uid != null && (x.t === 'play' || x.t === 'extra') && (isCookie(m.def(x.uid)) || m.def(x.uid).type === 'Extra')
  if (q.kind === 'main') {
    if (x.t === 'attack' && x.uid != null && x.target != null && (style === 'focus' || style === 'spread')) {
      const t = m.find(x.target)
      if (!t) return 0
      const kill = m.damage(x.uid, x.a!, x.target) >= t.c.hp.length, hit = t.c.lost === m.s.turn
      return style === 'focus' ? (kill ? 2 : hit ? 1 : 0) : !kill && !hit ? 1 : 0
    }
    if (style === 'tuck' || style === 'noTuck') {
      let t = false
      if (x.uid != null && x.t === 'play') t = tucks(m, x.uid)
      else if (x.uid != null && x.t === 'attack') t = tucksByAttack(m, x.uid) || tuckSteps(m.rl(x.uid).attacks[x.a!]?.then)
      else if (x.uid != null && x.t === 'skill') t = tuckSteps(m.rl(x.uid).skills[x.a!]?.steps)
      return t ? (style === 'tuck' ? 1 : -1) : 0
    }
    if (style === 'trap') return x.t === 'item' || x.t === 'skill' ? -1 : 0
    if (style === 'one') return cookie && mine >= 1 ? -1 : 0
    if (style === 'two') return cookie && mine === 1 ? 1 : 0
    return 0
  }
  if (q.kind === 'support' && style === 'trap') return x.uid != null && m.def(x.uid).type === 'Trap' ? -1 : 0
  if (q.kind === 'replace' && (style === 'one' || style === 'two')) {
    const pick = x.uid != null
    if (style === 'one') return mine >= 1 ? (pick ? -1 : 1) : 0
    return mine === 1 && pick ? 1 : 0
  }
  return 0
}
/** Winning-turn finder (Jeff, 2026-12-15: "can I punish next turn", and his list: "focus damage for a kill vs spread", "whether I can punish").
 * In his 80 recorded wins Jeff ended the game on the spot in 27 turns where the bot, from the same position, did not (Hard found 5 of them, Expert 4):
 * the lines that win use a Cookie from hand or the Extra Deck, a skill, or two attacks on the one Cookie whose faint takes their break area to LV.10,
 * and the rules rate those steps low one at a time (game 44, turn 17: Apple Faerie Cookie from the Extra Deck, two attacks and Mystic Flour Cookie's skill
 * on Choco Drizzle Cookie for LV.11, where the bot fainted the LV.1 Plantain Cookie for LV.9).
 * At the start of its turn, when a faint could end the game, Hard and Expert play their own turn out in imagined deals (the other player's hidden cards
 * dealt again each time), with their steps picked loosely around the rules' favourites, and keep a line that ends the game this turn in at least
 * three of four other deals. They then follow that line. If the real game leaves it (a Trap), or no line was found, they look again whenever the board,
 * hand or energy has changed, within the turn's time for this (Hard 1 s, Expert 2 s). Measured on Jeff's 27 game-ending turns: Hard 5 before, 14 with this. */
const lethalMemo = new WeakMap<object, Map<string, { keys: string[]; at: number; tries: number; spent: number; sig: string }>>()
export const lethalStats = { looked: 0, found: 0, followed: 0, left: 0, tries: 0, ms: 0 }
function lethalChoice(m: Match, rnd: () => number, ms: number): number | null {
  if (!W.lethal) return null
  const q = m.req!, me = q.p, o = other(me)
  if (m.s.active !== me || m.s.winner != null) return null
  let memo = lethalMemo.get(m.setup); if (!memo) { memo = new Map(); lethalMemo.set(m.setup, memo) }
  const id = `${m.s.turn}|${me}`
  const line = memo.get(id)
  const ks = q.opts.map((_, i) => planKey(m, i))
  if (line && line.at < line.keys.length) {
    const i = ks.indexOf(line.keys[line.at])
    if (i >= 0) { line.at++; lethalStats.followed++; return i }
    // The real game left the line (a Trap, or a hidden card that was not as imagined).
    lethalStats.left++
    line.keys = []; line.at = 0
  }
  if (q.kind !== 'main') return null
  // Only when a faint could end the game: their break area plus the levels of their Cookies out reaches 10, or they could run out of Cookies
  // (emptyBoard, Jeff's yes 2026-12-26, replay HtddEP4w3 turn 14): none left in the battle area and none in hand to play loses the game too.
  // Expert sees the hand: at most one Cookie in it. Hard only knows how many cards it holds: none.
  const few = sighted ? m.P(o).hand.filter((u) => isCookie(m.def(u))).length <= 1 : m.P(o).hand.length === 0
  if (m.breakLv(o) + m.cookies(o).reduce((a, c) => a + (m.def(c.uid).lv ?? 1), 0) < 10 && !(W.emptyBoard && few)) return null
  // Look again only when the board, hand or energy changed since the last look, within the turn's time for this (ms).
  const sig = [m.P(me).hand.length, m.active(me).length, m.cookies(me).map((c) => c.uid + ':' + c.hp.length + (c.rested ? 'r' : '')).join(','),
    m.cookies(o).map((c) => c.uid + ':' + c.hp.length).join(','), m.breakLv(o)].join('|')
  if (line && (line.sig === sig || line.spent >= ms)) return null
  // Within the turn's 10 seconds too (onClock, search.ts).
  const left = Math.min(ms - (line?.spent ?? 0), clockLeft() * LEFT_SHARE)
  lethalStats.looked++
  const tries = (line?.tries ?? 0) + 1
  const spent0 = line?.spent ?? 0
  const shown = new Set<number>(q.show ?? [])
  const hide = searchGameHide(m, me, shown)
  const t0 = Date.now()
  const turn = m.s.turn
  // Play my turn out in one imagined deal; my steps follow `pick` (or a fixed list of keys). Returns my keys and whether the game was won this turn.
  const run = (seed: number, pick: ((c: Match) => number) | string[]): { keys: string[]; won: boolean } => {
    const c = m.copy()
    hide(c, rng(seed))
    const r2 = rng(seed + 1)
    const keys: string[] = []
    let ptr = 0
    for (let st = 0; c.req && c.s.turn === turn && st < 300; st++) {
      if (c.req.p !== me) { c.answer(habit(c, 'normal', r2)); continue }
      let i: number
      if (Array.isArray(pick)) {
        const ck = c.req.opts.map((_, j) => planKey(c, j))
        i = ptr < pick.length ? ck.indexOf(pick[ptr]) : -1
        if (i < 0) return { keys, won: false }
        ptr++
      } else i = pick(c)
      keys.push(planKey(c, i))
      c.answer(i)
    }
    return { keys, won: c.s.winner === me }
  }
  // Loose picks: mostly the rules' favourite, but ending the turn gives way to any other step, attacks and targets go to a Cookie whose faint ends the game,
  // and some steps are picked at random (more often in later tries), so lines the rules rate low one step at a time are tried too.
  const loose = (r: () => number, eps: number) => (c: Match): number => {
    const cq = c.req!
    const fav = habit(c, 'normal', r)
    if (RULED.has(cq.kind) || cq.opts.length <= 1) return fav
    const deadly = (u: number | undefined) => u != null && c.own(u) === o && c.breakLv(o) + (c.def(u).lv ?? 1) >= 10 && c.cookies(o).some((k) => k.uid === u)
    const win = cq.opts.map((x, j) => (deadly(x.t === 'attack' ? x.target : x.uid) ? j : -1)).filter((j) => j >= 0)
    if (win.length && r() < 0.7) return win[Math.floor(r() * win.length)]
    const any = cq.opts.map((x, j) => (x.t === 'end' || x.t === 'none' ? -1 : j)).filter((j) => j >= 0)
    if (any.length && r() < eps) return any[Math.floor(r() * any.length)]
    if (cq.kind === 'main' && cq.opts[fav].t === 'end' && any.length && r() < 0.7) {
      let best = any[0], bv = -Infinity
      for (const j of any) { const v = score(c, cq.opts[j], j); if (v > bv) { bv = v; best = j } }
      return best
    }
    return fav
  }
  let found: string[] | null = null
  for (let k = 0; k < 400 && Date.now() - t0 < Math.max(Math.min(150, clockLeft()), left) && !found; k++) {
    const seed = 1000 + k * 7919
    lethalStats.tries++
    const r = rng(seed + 3)
    const tryOne = run(seed, k === 0 ? (c) => habit(c, 'normal', r) : loose(r, k < 20 ? 0.1 : k < 60 ? 0.25 : 0.4))
    if (!tryOne.won) continue
    // Check the line in four other deals: it has to win in three.
    let wins = 0
    for (let v = 0; v < 4; v++) if (run(50000 + k * 31 + v * 977, tryOne.keys).won) wins++
    if (wins >= 3) found = tryOne.keys
  }
  lethalStats.ms += Date.now() - t0
  const spent = spent0 + Date.now() - t0
  const i = found ? ks.indexOf(found[0]) : -1
  if (!found || i < 0) { memo.set(id, { keys: [], at: 0, tries, spent, sig }); return null }
  lethalStats.found++
  memo.set(id, { keys: found, at: 1, tries, spent, sig })
  lethalStats.followed++
  return i
}
/** Expert sees every card (Jeff, 2026-12-18: "the bot should no longer guess, instead the bot now knows all the hidden cards"; Expert only, deck order too).
 * While Expert thinks, its sample games start from the real match as it is: the other player's hand, both decks in their real order and every face-down
 * HP card, with the match's own dice for later shuffles. Nothing is dealt again. `seeAll` 0 brings back the guessing. Hard still guesses. */
let sighted = false
export function cpuChoice(m: Match, level: Level, rnd: () => number = Math.random, effort?: Effort): number {
  const was = sighted
  sighted = !!W.seeAll && level === 'expert'
  try { return withLines(m, () => { onLethal = false; const i = cpuChoiceRaw(m, level, rnd, effort); if (m.req!.opts[i] && trapExtraIdle(m, m.req!.opts[i])) return Math.max(0, m.req!.opts.findIndex((o) => o.t === 'no')); if (level !== 'hard' && level !== 'expert') return i; const j = unveto(m, i); return level === 'expert' && !effort && m.req!.opts.length > 1 ? onClock(clockId(m), m.answers, () => dodge(m, j)) : dodge(m, j) }) }
  finally { sighted = was }
}
/** Batch 2 of the recorded-game review: two moves that the whole-turn plan can still pick after a surprise (a Trap, a FLIP), weighed out by the rules and taken back here.
 * idlePay (replay FcihEK7zE turn 5): making one of my own Cookies faint for 1 more damage that knocks out nothing, when none of my Cookies has a faint effect (Jeff, 2026-12-07:
 * "if the extra 1 damage won't kill the Cookie"). endBody (replay eHN8JdUvB turn 13, Avatar of Ruin at break LV.7): with a Cookie out whose faint does not end the game,
 * a Cookie whose faint would take my break area to 10 waits (Jeff: another big Cookie comes down when the one out would already end it). A winning turn is found before this. */
export function vetoed(m: Match, i: number): boolean {
  const r = m.req!, x = r.opts[i], p = r.p as 0 | 1
  if (!x) return false
  if (r.kind === 'main' && x.t === 'skill' && usedIdle(m, x)) return true
  // emptyFirm and grimoire (Jeff, 2026-12-22, deck-skills.ts): the empty spot stays empty on the opponent's turn; no attack on a Cookie a ready Forbidden Grimoire
  // would trash. The second reads the opponent's real hand, so only while Expert sees it.
  // trapNobody and goneTarget (Jeff's yes, 2026-12-22, deck-skills.ts): a paid Trap goes on the attacker; nothing is paid for more damage on a Cookie already gone.
  // trapExtraIdle (Jeff's yes, 2026-12-30): Spoiler Raid's extra is not paid for nothing.
  if (trapNobody(m, x) || goneTarget(m, x) || trapExtraIdle(m, x) || ownHit(m, x) || flourIdle(m, x) || reviveIdle(m, x)) return true
  // healWaste (Jeff, 2026-12-31): no discard for a heal on a Cookie that faints in this same hit anyway.
  if (sighted && healWaste(m, x)) return true
  if (emptyFirm(m, x, p) || (sighted && grimoireWaste(m, x, p))) return true
  if (W.idlePay && r.kind === 'optional' && x.t === 'yes' && m.offer && m.offer.costs.some((c: any) => c.k === 'ownCookie' && c.to === 'faint') && idleChip(m, p, m.offer.costs, m.offer.steps) && !m.cookies(p).some((c) => m.rl(c.uid).onFaint.some((q) => q.yourTurn))) return true
  if (W.endBody && r.kind === 'main' && m.s.active === p && (x.t === 'play' || x.t === 'extra') && x.uid != null && isCookie(m.def(x.uid))) {
    const B = m.breakLv(p), mine = m.cookies(p)
    if (mine.length && mine.every((c) => B + m.def(c.uid).lv < 10) && B + m.def(x.uid).lv >= 10) return true
  }
  // houndFaint (replay eHN8JdUvB turns 7 and 11: Cake Monster Army's 1 damage went on Jeff's Red Velvet for nothing, and the Cake Hound it had just brought back stayed out on 1 HP for Jeff
  // to knock out). With my own Cookie that this damage makes faint on my turn for its faint effect (Jeff: "cake hounds have skills when they faint on your turn and should be the standard
  // play for cake hound decks"), the damage is not spent on nobody or on a chip that sets up no knockout this turn.
  if (W.houndFaint && r.kind === 'target' && m.s.active === p && !m.fight && m.after?.k === 'dmg') {
    const n = (m.after as any).n ?? 1
    const hound = r.opts.some((y) => { if (y.uid == null) return false; const f = m.find(y.uid); return !!f && f.p === p && f.c.hp.length <= n && m.rl(y.uid).onFaint.some((q) => q.yourTurn) })
    if (hound) {
      if (x.t === 'none') return true
      const f = x.uid != null ? m.find(x.uid) : null
      if (f && f.p !== p) { const after = f.c.hp.length - n; if (after > 0 && hits(m, p, x.uid!, false).reduce((a, b) => a + b, 0) < after) return true }
    }
  }
  // drawFaint (replay FcihEK7zE turn 5, checked again: Burning Spice Cookie made itself faint, a healthy LV.2 with no faint effect, only to draw 2, break 0 to 2).
  // Making a Cookie faint just to draw is for a Cookie whose faint effect works on my turn (the Cake Hounds) or one about to faint anyway, not a healthy LV.2 or LV.3.
  if (W.drawFaint && r.kind === 'main' && x.t === 'skill' && x.uid != null && m.s.active === p) {
    const ab = m.rl(x.uid).skills[x.a!]
    const own = ab?.costs?.find((c: any) => c.k === 'ownCookie' && c.to === 'faint') as any
    if (own && !/"k":"(dmg|revive|playShown|extraPlay|take|recover)"/.test(JSON.stringify(ab.steps))) {
      const pool = m.cookies(p).filter((k) => (!own.other || k.uid !== x.uid) && m.fits(k.uid, own.f))
      if (pool.length && pool.every((k) => m.def(k.uid).lv >= 2 && k.hp.length >= 2 && !m.rl(k.uid).onFaint.some((q) => q.yourTurn))) return true
    }
  }
  // emptyRecover (replay eHN8JdUvB turn 1: Cake Hound's Crown was played with nothing in the trash, so it returned nothing; the Crown is worth 2 Cake Hounds later).
  // A card whose only effect brings Cookies back is not played while there is nothing it can bring back.
  if (W.emptyRecover && r.kind === 'main' && (x.t === 'item' || x.t === 'skill') && x.uid != null) {
    const steps = (x.t === 'item' ? m.rl(x.uid).play?.steps : m.rl(x.uid).skills[x.a!]?.steps) ?? []
    if (steps.length && steps.every((st: any) => st.k === 'recover')) {
      const P = m.P(p)
      if (steps.every((st: any) => !(st.from === 'brk' ? P.brk : P.trash).some((u) => u !== x.uid && m.fits(u, st.f)))) return true
    }
  }
  // bigVeto (Jeff, 2026-12-17, yes to both: game 1012 turn 7, Silent Salt Cookie knocked out Snapdragon Cookie (LV.1) where it could knock out Fire Spirit Cookie
  // (LV.3); game 310 turn 12, the same with Cilantro Cobra Swordsman (LV.1) over Timekeeper Cookie). When the same attacker can knock out a bigger Cookie, it does,
  // unless the smaller knockout wins the game or my other Cookies can still knock out the bigger one this turn.
  if (W.bigVeto && r.kind === 'main' && m.s.active === p && weakerKill(m, i)) {
    const tl = m.def(x.target!).lv, o = other(p)
    if (m.breakLv(o) + tl < 10) {
      const big = r.opts.filter((y) => y.t === 'attack' && y.uid === x.uid && y.target != null && (() => { const t = m.find(y.target!); return !!t && t.p !== p && m.damage(y.uid!, y.a!, y.target!) >= t.c.hp.length && m.def(y.target!).lv > tl })())
      if (big.some((y) => hits(m, p, y.target!, false, x.uid!).reduce((a, b) => a + b, 0) < m.find(y.target!)!.c.hp.length)) return true
    }
  }
  // passVeto (game 390 turn 10: Muscle Cookie took Madeleine Cookie to 1 HP and the turn ended with Red Panna Cotta Cookie ready to knock it out, 1 try in 3;
  // the same kind of pass Jeff caught in replay DPNUmdiZV turn 4). The turn does not end while one of my ready Cookies can knock out one of theirs, unless that attack
  // would empty my deck.
  if (W.passVeto && r.kind === 'main' && m.s.active === p && x.t === 'end' && killAt(m) && m.P(p).deck.length > 5) return true
  // taxEnd (Jeff, 2026-12-21, replay JWBCZtNoc turns 4 and 8: "Bot still misses the Eternal Sugar Cookie effect"). Eternal Sugar Cookie BS11-036's skill is free and only
  // raises an opposing Cookie's attack cost for their next turn, so ending the turn without it, while one of theirs is still out, can never help (strictly dominated).
  // The whole-turn plan sometimes ended the turn without it (1 try in 4 here). taxSurvivor (deck-skills.ts) still decides when in the turn it is used and on whom.
  if (W.taxEnd && r.kind === 'main' && m.s.active === p && x.t === 'end' && m.cookies(other(p)).length
    && r.opts.some((y) => y.t === 'skill' && y.uid != null && y.a != null && !usedIdle(m, y) && !(m.rl(y.uid).skills[y.a]?.costs ?? []).length && JSON.stringify(m.rl(y.uid).skills[y.a]?.steps ?? []).includes('"dur":"oppTurn"') && /"k":"cost"/.test(JSON.stringify(m.rl(y.uid).skills[y.a]?.steps ?? [])))) return true
  // The same skill, once used, is aimed at one of theirs, never at nobody (try 6 of 8 at turn 4 of that replay picked "None" with their Cream Ferret Cookie still out).
  if (W.taxEnd && r.kind === 'target' && m.s.active === p && x.t === 'none' && m.after && /"k":"cost"/.test(JSON.stringify(m.after)) && /"dur":"oppTurn"/.test(JSON.stringify(m.after))
    && r.opts.some((y) => y.uid != null && m.find(y.uid)?.p === other(p))) return true
  // spareHit (Jeff, 2026-12-21, replay ZBkTqjgCr turn 2: Fire Spirit Cookie's 1 damage skill left unused, its support held for a Trap no attack could call for): the
  // turn does not end while such a skill is still open. Read from the opponent's real cards, so only while Expert sees them.
  if (W.seeAll && r.kind === 'main' && m.s.active === p && x.t === 'end' && r.opts.some((y) => spareHit(m, y, p))) return true
  // Nor does that support go to an attack that hits no harder than the skill and knocks nothing out (Snapdragon Cookie for 1): a Trap can stop the attack, not the skill.
  if (W.seeAll && r.kind === 'main' && m.s.active === p && x.t === 'attack' && x.uid != null && x.a != null && x.target != null && !m.rl(x.uid).attacks[x.a].then.length) {
    const d = m.damage(x.uid, x.a, x.target), e = energy(m.atkCosts(p, x.uid, x.a)), t = m.find(x.target)
    if (t && d < t.c.hp.length && r.opts.some((y) => spareHit(m, y, p, d) && e + energy(m.rl(y.uid!).skills[y.a!].costs) > m.active(p).length)) return true
  }
  // payFaint (Jeff, 2026-12-17, replay c3cpijfkF turn 13: Cake Hound's Crown was paid by making its own Cake Monster Army faint, LV.2 on 5 HP, break 5 to 7, to get back
  // two LV.1 Cookies). Jeff: "Crown and similar costs: never faint a healthy LV.2 or LV.3 to pay. Use a 1 HP Hound, or a faint that wins." A faint that wins is a line
  // that ends the game this turn, which no veto overrides (onLethal).
  if (W.payFaint && m.s.active === p) {
    const healthy = (u: number) => { const f = m.find(u); return !!f && f.p === p && m.def(u).lv >= 2 && f.c.hp.length >= 2 }
    if (r.kind === 'main' && x.uid != null && (x.t === 'item' || x.t === 'skill' || x.t === 'attack' || x.t === 'extra')) {
      const R = m.rl(x.uid)
      const costs: any[] = (x.t === 'item' ? R.play?.costs : x.t === 'skill' ? R.skills[x.a!]?.costs : x.t === 'attack' ? m.atkCosts(p, x.uid, x.a!) : R.extra?.costs) ?? []
      for (const c of costs) {
        if (c.k !== 'ownCookie' || c.to !== 'faint' || c.upto) continue
        const pool = m.cookies(p).filter((k) => (!c.other || k.uid !== x.uid) && m.fits(k.uid, c.f))
        if (pool.filter((k) => !healthy(k.uid)).length < (c.n ?? 1)) return true
      }
    }
    if (r.kind === 'discard' && (r as any).to === 'faint' && x.uid != null && healthy(x.uid) && r.opts.some((y) => y.uid != null && !healthy(y.uid) && m.find(y.uid)?.p === p)) return true
  }
  // endTen (Jeff, 2026-12-17, replay c3cpijfkF turn 13: at break 7 with Cake Wolf (LV.1) out, a second Cake Monster Army (LV.2) went out too, and Jeff knocked out both
  // for exactly 10). All my Cookies on the board count together: no Cookie is played that makes my break plus all their levels exactly 10.
  if (W.endTen && r.kind === 'main' && m.s.active === p && (x.t === 'play' || x.t === 'extra') && x.uid != null && isCookie(m.def(x.uid))) {
    const mine = m.cookies(p)
    const swaps = x.t === 'extra' && (m.rl(x.uid).extra?.costs ?? []).some((c: any) => c.k === 'ownCookie')
    // Except a Cookie that knocks out one of theirs this turn (Jeff's yes, game 310 turn 12: Silent Salt Cookie out next to Moonlight Cookie at break 4 to knock out Timekeeper Cookie).
    if (mine.length && !swaps && m.breakLv(p) + mine.reduce((n, c) => n + m.def(c.uid).lv, 0) + m.def(x.uid).lv === 10 && !holdsBack(m, p, other(p), x, true)) return true
  }
  // houndSkill (Jeff, 2026-12-17, replay c3cpijfkF turn 11: the turn ended with 3 energy left and Cake Monster Army's skill unused, with a Pomegranate Cake Hound in the
  // trash that draws a card when it faints on my turn). With energy left over, a skill that brings back a 1 HP Cookie whose faint draws on my turn is used before the turn ends.
  if (W.houndSkill && r.kind === 'main' && m.s.active === p && x.t === 'end' && m.P(p).deck.length > 5) {
    const P = m.P(p)
    if (r.opts.some((y) => y.t === 'skill' && y.uid != null && (m.rl(y.uid).skills[y.a!]?.steps ?? []).some((st: any) => st.k === 'revive' && st.from === 'trash' && P.trash.some((u) => m.fits(u, st.f) && m.rl(u).onFaint.some((q) => q.yourTurn && JSON.stringify(q.steps).includes('"draw"')))))) return true
  }
  // reviveTen (Jeff, 2026-12-18, his change 4 for the 1 HP Cake Hound: replay eHN8JdUvB turn 13, at break 7 Cake Monster Army (LV.2) brought back a Cake Hound (LV.1) from the trash,
  // so knocking out both made exactly 10). A Cookie brought back from the trash by a skill or an Item counts toward exactly 10 like one played from hand (endTen), with the same
  // exception: one that knocks out a Cookie of theirs this turn.
  if (W.reviveTen && r.kind === 'main' && m.s.active === p && (x.t === 'skill' || x.t === 'item') && x.uid != null) {
    const R = m.rl(x.uid), ab = x.t === 'skill' ? R.skills[x.a!] : R.play
    const st = findRevive(ab?.steps ?? []), mine = m.cookies(p)
    if (st && st.from === 'trash' && mine.length) {
      const pool = m.P(p).trash.filter((u) => isCookie(m.def(u)) && m.fits(u, st.f))
      const left = m.active(p).length - energy(ab?.costs ?? [])
      const kills = (u: number) => m.rl(u).attacks.some((at) => at.dmg > 0 && m.cookies(other(p)).some((c) => c.hp.length <= at.dmg) && energy(at.costs) <= left)
      const B = m.breakLv(p) + mine.reduce((n, c) => n + m.def(c.uid).lv, 0)
      if (pool.length && pool.every((u) => B + m.def(u).lv === 10) && !pool.some(kills)) return true
    }
  }
  // houndFirst (Jeff, 2026-12-18, his change 3 for the 1 HP Cake Hound: replays c3cpijfkF turn 13, eHN8JdUvB turns 11 and 13, DPNUmdiZV turn 10). A Cookie on its last HP
  // whose faint effect works on my turn (the Cake Hounds), left out next to another of my Cookies, is a free knockout for the opponent: on their turn it goes to my break
  // area and its effect does nothing. When I can make it faint on my own turn (Cake Hound's Crown, a skill that makes one of my Cookies faint, damage I can aim at it),
  // that comes before ending the turn, so it goes to the trash with its effect.
  if (W.houndFirst && r.kind === 'main' && m.s.active === p && x.t === 'end') {
    const mine = m.cookies(p)
    const h = mine.filter((c) => c.hp.length === 1 && m.rl(c.uid).onFaint.some((q) => q.yourTurn)).map((c) => c.uid)
    if (mine.length >= 2 && h.length && r.opts.some((y) => houndOut(m, p, y, h))) return true
  }
  return false
}
/** Option y can make one of the Cookies `h` (mine, on 1 HP, with a faint effect on my turn) faint now: a cost that makes my Cookie faint that one of them can pay,
 * or damage aimed by my choice that is not tied to bringing another Cookie back. */
function houndOut(m: Match, p: Side, y: Opt, h: number[]): boolean {
  if (y.uid == null || !(y.t === 'item' || y.t === 'skill' || y.t === 'extra')) return false
  const R = m.rl(y.uid), ab: any = y.t === 'item' ? R.play : y.t === 'skill' ? R.skills[y.a!] : R.extra
  if (!ab) return false
  const costs: any[] = ab.costs ?? []
  if (costs.some((c) => c.k === 'ownCookie' && c.to === 'faint' && h.some((u) => (!c.other || u !== y.uid) && m.fits(u, c.f)))) return true
  const js = JSON.stringify(ab.steps ?? [])
  return !findRevive(ab.steps ?? []) && /"k":"dmg"/.test(js) && /"who":"(you|any)"/.test(js)
}
/** Player `p` may lose next turn: the Cookies out, or one more from hand, can take the break area to 10, or there is hardly a Cookie left in hand. 207 of the 208 sure wins found in 261 saved games. */
const mayFall = (m: Match, p: Side) => fallRisk(m, p) > 0
/** How much of the time a look at it is worth: the Cookies out are enough (196 of 235 sure wins), one more would do, or it takes something rare. */
export function fallRisk(m: Match, p: Side): number {
  const lv = (u: number) => m.def(u).lv ?? 1, hand = m.P(p).hand.filter((u) => isCookie(m.def(u))).map(lv), B = m.breakLv(p) + m.cookies(p).reduce((a, c) => a + lv(c.uid), 0)
  return B >= 10 || !hand.length ? 1 : B + Math.min(...hand) >= 10 ? 0.7 : hand.length <= 1 || B + Math.max(...hand) >= 10 ? 0.25 : 0
}
/** sureWin (Jeff, 2027-01-01: "it already has an advantage of seeing hidden cards"): a turn that wins whatever the other player answers, worked out on the real cards (solve.ts). Once found, every
 * later choice of the turn is worked out again from where the game stands, so their Trap or FLIP is answered too. */
const sureMemo = new WeakMap<object, { turn: number; spent: number; won: boolean; sig: string }>()
function sureWin(m: Match): number | null {
  const q = m.req!, me = q.p
  if (!W.sureWin || m.s.active !== me || !mayFall(m, other(me))) return null
  let c = sureMemo.get(m.setup)
  if (!c || c.turn !== m.s.turn || m.answers.length < +c.sig.split('|')[0]) { c = { turn: m.s.turn, spent: 0, won: false, sig: '0|' }; sureMemo.set(m.setup, c) }
  if (!c.won && q.kind !== 'main' && q.kind !== 'support') return null
  const sig = m.boardKey()
  if (!c.won && (c.spent >= W.sureWinMs || c.sig.endsWith(sig))) return null
  c.sig = `${m.answers.length}|${sig}`
  if (c.won && solvedFirst(q.kind)) return 0
  const s = solveWin(m.fork(), Math.min(c.won ? 4000 : W.sureWinMs - c.spent, clockLeft() * 0.8), 9)
  c.spent += s.ms
  c.won = s.v === 1
  if (!c.won) return null
  const i = q.opts.findIndex((_, j) => `${q.kind}|${optId(m, j)}` === s.line[0])
  return i >= 0 ? i : null
}
/** sureDodge: on the other player's turn, an answer of mine (a Trap, a FLIP, the next Cookie) after which they win for sure is swapped for the rules' best one that does not lose. */
function dodge(m: Match, i: number): number {
  const q = m.req!, p = q.p
  if (!sighted || !W.sureDodge || m.s.turn < 2 || m.s.active === p || q.opts.length < 2 || !mayFall(m, p)) return i
  const until = performance.now() + Math.min(1500, clockLeft())
  const loses = (j: number) => { const c = m.copy(); c.answer(j); if (!c.req) return c.s.winner !== p; return c.s.active !== p && solveWin(c.fork(), Math.min(250, Math.max(0, until - performance.now()))).v === 1 }
  if (!loses(i)) return i
  const seen = new Set([optId(m, i)])
  for (const j of q.opts.map((_, k) => k).sort((a, b) => score(m, q.opts[b], b) - score(m, q.opts[a], a))) {
    const id = optId(m, j)
    if (seen.has(id)) continue
    seen.add(id)
    if (performance.now() > until) break
    if (!loses(j)) { solveStats.dodged++; return j }
  }
  return i
}
/** Set when the last pick came from a line that ends the game this turn: no veto overrides a winning line (game 1180 turn 13, Hollyberry Cookie at break 8 won). */
let onLethal = false
function unveto(m: Match, i: number): number {
  if (onLethal) return i
  if (!vetoed(m, i)) return i
  const alt = explainChoice(m).find((e) => !vetoed(m, e.i))
  return alt ? alt.i : i
}
/** One clock a turn for each player: everything Expert thinks in it counts, the check of its answers on the other player's turn too. */
const clockId = (m: Match) => `cr|${m.setup.seed}|${m.s.turn}|${m.req!.p}`
function cpuChoiceRaw(m: Match, level: Level, rnd: () => number, effort?: Effort): number {
  // Expert on the site: everything it thinks in one turn (the winning line, the plan, each choice after it) is on one clock of 10 seconds.
  if (level !== 'expert' || effort || m.req!.opts.length <= 1) return thinkChoice(m, level, rnd, effort)
  // On the other player's turn the last look at an answer (dodge) keeps some of the time, or the thinking before it would use it all.
  const hold = W.sureDodge && m.s.active !== m.req!.p && mayFall(m, m.req!.p) ? W.dodgeMs : 0
  return onClock(clockId(m), m.answers, () => thinkChoice(m, level, rnd), hold)
}
function thinkChoice(m: Match, level: Level, rnd: () => number, effort?: Effort): number {
  const n = m.req!.opts.length
  if (n <= 1) return 0
  // Deck rules for the opening (deck-skills.ts deckRule: BS13 Cheese starts with a Golden Cheese Cookie, Jeff 2026-12-19).
  if (W.deckRules) { const d = deckRule(m); if (d != null) return d }
  // Rock paper scissors (Jeff, 2026-12-15): a fair random throw, never a search.
  if (m.req!.kind === 'rps') return Math.floor(Math.random() * n) % n
  const fav = habit(m, level === 'hard' || level === 'expert' ? 'normal' : level, rnd)
  const e = effort ?? EFFORT[level]
  if (!e) return fav
  const share = (x: Effort) => ({ ...x, ms: Math.min(x.ms, clockLeft() * LEFT_SHARE) })
  const sw = level === 'expert' && sighted ? sureWin(m) : null
  if (sw != null) { onLethal = true; return sw }
  // lethal: a line that ends the game this turn comes first (lethalChoice). Up to 1 s of looking at Hard, 2 s at Expert, only when a faint could end the game.
  const lt = lethalChoice(m, rnd, level === 'expert' ? W.lethalMs : 1000)
  if (lt != null) { onLethal = true; return lt }
  if (W.faintPick && m.req!.kind === 'take' && faintTake(m, fav) && !(sighted && takeForKo(m, fav))) return fav
  // fullHit (Jeff, 2026-12-31): this faint would end the game, and only some answers stop it: one of those, the rules' best.
  if (sighted && m.req!.kind === 'trap' && m.fight && m.breakLv(m.req!.p) + (m.def(m.fight.target).lv ?? 1) >= 10) {
    const ok = trapHolds(m), none = m.req!.opts.findIndex((o) => o.t === 'none')
    if (ok?.size && !ok.has(none)) return ok.has(fav) ? fav : [...ok].sort((a, b) => score(m, m.req!.opts[b], b) - score(m, m.req!.opts[a], a))[0]
  }
  if (trapEnd(m, fav) || healSave(m, fav) || lastBody(m, fav)) return fav
  // Whole-turn planning (Expert, Jeff 2026-12-11): at its own turn Expert weighs whole turns, not one choice at a time (search.ts turnChoice).
  const pe = level === 'expert' ? planEffort(e, !!effort, W.turnPlan > 0, CR_PLAN) : null
  if (pe && !pe.planGuide) {
    const tg = turnGame(m, W.xRead > 0, e.turns ?? 0, (e.judgeNet as typeof JUDGE_NET | undefined) ?? defNet())
    // The plan may use what the clock has left, on top of what it has used itself.
    const mine = turnLeft(m, tg, pe)
    const lim = clockLeft() + (mine == null ? 0 : (pe.turnMs ?? 5000) - mine)
    const t = turnChoice(m, tg, { ...pe, turnMs: Math.min(pe.turnMs ?? 5000, lim) }, rnd)
    if (t != null) return t
    // Off the plan with the turn's planning time used up: one choice at a time, within what is left of the turn (at least 0.1 s a choice).
    const left = turnLeft(m, tg, pe)
    if (left != null) {
      const t0 = Date.now()
      try { return choose(m, level, rnd, share({ ...e, ms: Math.min(e.ms, Math.max(100, left)) }), fav, null) } finally { turnSpend(m, tg, Date.now() - t0) }
    }
  }
  // The plan as a guide (2026-12-13): thinking stays one choice at a time, but the sample games play the rest of the turn by the best whole-turn plan.
  if (pe?.planGuide) {
    const tg = turnGame(m, W.xRead > 0, e.turns ?? 0, (e.judgeNet as typeof JUDGE_NET | undefined) ?? defNet())
    const keys = turnGuide(m, tg, pe, rnd)
    if (keys) {
      const me = m.req!.p
      guideNow = { me, turn: m.s.turn, keys }
      let pick: number
      try { pick = choose(m, level, rnd, e, fav, keys) } finally { guideNow = null }
      guideTook(`${tg.id}|${me}`, planKey(m, pick))
      return pick
    }
  }
  return choose(m, level, rnd, share(e), fav, null)
}
/** One choice, thought about in sample games (Hard and Expert). With a whole-turn plan (`keys`), the plan's next step is the favourite. */
/** Jeff, 2026-12-16: on my turn, an Extra Deck Cookie that needs one of their Cookies to faint this turn is still waiting, and my Cookies out can knock out such a Cookie
 * now (an attack or a skill, with the energy I have): a Cookie from hand waits until after the knockout. */
function extraWait(m: Match, x: Opt): boolean {
  if (!W.extraWait || x.t !== 'play' || x.uid == null || !isCookie(m.def(x.uid))) return false
  const p = m.req!.p as 0 | 1, o = other(p)
  if (m.s.active !== p || !m.cookies(p).length) return false
  const E = m.active(p).length
  const want = m.P(p).extra.filter((u) => { const c = m.rl(u).extra?.c as any; return c && /^oppFainted/.test(c.k) && !m.holds(c, { p, self: u, sel: [] }) })
  if (!want.length) return false
  return m.cookies(o).some((t) => want.some((u) => { const c = m.rl(u).extra!.c as any; return !c.f || m.fits(t.uid, c.f, t.hp.length) }) && m.cookies(p).some((k) => {
    const atk = k.rested ? 0 : Math.max(0, ...m.rl(k.uid).attacks.map((_, a) => energy(m.atkCosts(p, k.uid, a)) <= E ? m.damage(k.uid, a, t.uid) : 0))
    const sk = m.rl(k.uid).skills.reduce((n, q) => n + (m.canPay(q.costs, { p, self: k.uid, sel: [] }) ? q.steps.reduce((a, st) => a + (st.k === 'dmg' ? st.n : 0), 0) : 0), 0)
    return atk + sk >= t.hp.length
  }))
}
/** lastBody (game 1189, Dec 16, mirror of Cake Hound decks): with two Cookie cards in hand (FLIP cards count, they are bodies too), Expert put one of them in the support area,
 * ran out of Cookies two turns later and lost at break LV.8 ("CPU has no Cookie in the battle area and none in hand to play"). The rules already keep the last two
 * bodies in hand (keep: 9); when their pick for the support area is not a Cookie, the sample games do not swap it for one.
 * Off since 2026-12-31 (Jeff: "Yes, code it"): it answered before the turn was planned, so a good Trap went to support with a FLIP Cookie in hand (replays LYPNCWWwq turn 7,
 * m7r4AmGQj turn 8). It was behind 8 of the 24 misplays found in 261 saved games. The whole turn decides now. */
function lastBody(m: Match, i: number): boolean {
  const r = m.req!
  if (!W.lastBody || r.kind !== 'support') return false
  const x = r.opts[i]
  if (x?.uid != null && isCookie(m.def(x.uid))) return false
  // lateItem: with a damage Item in hand at break LV.8 or more, what to give up is thought about (replay Lnpf9hZCu turn 13).
  if (m.breakLv(r.p) >= 8 && m.P(r.p).hand.some((u) => hitItem(m, u))) return false
  return m.P(r.p).hand.filter((u) => isCookie(m.def(u))).length <= 2 && r.opts.some((y) => y.uid != null && isCookie(m.def(y.uid)))
}
const fireSpirit = (m: Match, u: number) => m.def(u).name === 'Fire Spirit Cookie'
/** The damage of the attack going on: of the attack chosen, not the Cookie's biggest one. */
function hitNow(m: Match): number {
  const f = m.fight!
  if (!m.find(f.att)) return 0
  return DSW.fullHit && f.a != null ? m.damage(f.att, f.a, f.target) : Math.max(...m.rl(f.att).attacks.map((_, a) => m.damage(f.att, a, f.target)))
}
/** Jeff, 2026-12-16: a Trap that takes damage off is used when the attacked Cookie would faint and that faint ends the game for me (a heal FLIP may still come up). */
function trapEnd(m: Match, i: number): boolean {
  const r = m.req!, x = r.opts[i], p = r.p as 0 | 1, f = m.fight
  if (!W.trapEnd || r.kind !== 'trap' || x?.t !== 'trap' || !f) return false
  const t = m.find(f.target), att = m.find(f.att)
  if (!t || !att || t.p !== p) return false
  if (!hitFalls(m, f.target, hitNow(m)) || m.breakLv(p) + m.def(f.target).lv < 10) return false
  return cut(m, p, m.rl(x.uid!).play?.steps ?? []) > 0
}
/** Jeff, 2026-12-16: a heal FLIP whose Cookie is at 0 HP after this hit (it would faint) keeps it alive, so the opponent has to spend more to finish it. */
function healSave(m: Match, i: number): boolean {
  const r = m.req!, x = r.opts[i], p = r.p as 0 | 1
  if (!W.healSave || r.kind !== 'flip' || x?.t !== 'yes' || x.uid == null) return false
  const fl = m.rl(x.uid).flip
  if (!fl || !fl.steps.some((st) => st.k === 'heal') || !m.canPay(fl.costs, { p, self: x.uid, sel: [] })) return false
  const u = hitCookie(m, p)
  const c = u != null ? m.cookies(p).find((k) => k.uid === u) : null
  return !!c && c.hp.length <= 0
}
function faintTake(m: Match, i: number): boolean {
  const r = m.req!, x = r.opts[i], p = r.p as 0 | 1
  if (x?.uid == null || !/play up to 1 Cookie/.test(r.text) || m.s.active !== p || m.P(p).support.some((v) => v.uid === x.uid)) return false
  return m.rl(x.uid).onFaint.some((q) => q.yourTurn) && r.opts.some((y) => y.uid != null && m.def(y.uid).type === 'FLIP')
}
function choose(m: Match, level: Level, rnd: () => number, e: Effort, fav: number, keys: string[] | null): number {
  // Jeff, 2026-12-16: a Cake Hound (a [Your Turn] faint effect) is the standard Cookie to bring back from the trash, not a FLIP card. Sample games favour the FLIP's bigger attack and miss what the faint gives later.
  if (W.faintPick && m.req!.kind === 'take' && faintTake(m, fav) && !(sighted && takeForKo(m, fav))) return fav
  if (trapEnd(m, fav) || healSave(m, fav)) return fav
  if (keys && W.guideFav) { const ks = m.req!.opts.map((_, i) => planKey(m, i)); for (const k of keys) { const i = ks.indexOf(k); if (i >= 0) { fav = i; break } } }
  // The hidden opening choices are not worth sample games. Which support cards to rest is settled by habit: sample games never showed a difference worth the time.
  if (m.req!.kind === 'mulligan' || m.req!.kind === 'start' || m.req!.kind === 'pay' || m.req!.kind === 'toss' || m.req!.kind === 'hpPick' || ownPayQ(m)) return fav
  // Choices where Jeff's own play is matched better by the rules than by sample games (shadow test, 2026-12-07) are settled by the rules.
  // Which Cookie to bring out is thought about again since the daily study of 2026-12-07: with the thinking kept to the rules' two best choices (`ruleTop`) Hard matches Jeff
  // on 37 of 53 of those, the rules alone on 36. Targets stay with the rules (103 of 108 since "trap the one that attacks"; thinking: 100).
  const k = m.req!.kind
  // Jeff, 2026-12-08: "learn the WINNING PLAYS ... always read the cards and situation." Expert reads the position (xRead): every kind of choice is thought about
  // in sample games, over the rules' xTop best moves; a move the rules reject is weighed too and taken only when clearly ahead; the rules' move is not favoured (xTrust 0).
  // In Jeff's recorded games the best move was rarely the same twice: it depends on the Cookies on the board, which fixed rules cannot cover.
  const free = level === 'expert' && W.xRead > 0
  // Drawing and the Refresh stay with the rules: reading them in sample games found fewer winning plays (draw 9 to 6 of 11, Refresh 5 to 3 of 5).
  if (free && (k === 'draw' || k === 'refresh')) return fav
  if (!free && ((k === 'support' && W.hkSupport) || (k === 'discard' && W.hkDiscard) || (k === 'draw' && W.hkDraw) || (k === 'take' && W.hkTake) || (k === 'target' && W.hkTarget) || (k === 'trap' && W.hkTrap) || (k === 'optional' && W.hkOptional) || (k === 'flip' && W.hkFlip))) return fav
  const g = searchGame(m, free, e.turns ?? 0, (e.judgeNet as typeof JUDGE_NET | undefined) ?? defNet())
  // Thinking plus the rules: the rules' own choice stands unless the sample games show another one clearly ahead of it.
  if (free ? W.xTrust : W.trustRules) { const was = g.doubt; g.doubt = (c) => c !== fav || !!was?.(c) }
  // The plan's next step is always thought about, even when the rules rate it below their best few.
  if (keys) { const was = g.skip; g.skip = (c) => c !== fav && !!was?.(c) }
  // Deck skills (deck-skills.ts): each option's points are added to its sample games, so a skill tips a close choice but never overrules a clear one.
  if (W.deckSkills && sighted) {
    const pts = m.req!.opts.map((_, i) => deckSkillPts(m, i, W.skillSpill) * W.deckSkills)
    if (pts.some((d) => d !== 0)) { const was = g.prior; g.prior = (c) => (pts[c] ?? 0) + (was ? was(c) : 0) }
  }
  const pick = searchChoice(g, m.req!.opts.length, fav, e, rnd)
  // A move that cannot do anything (the Stage used to bring a Cookie out with no free place in the battle area) is never taken, whatever the sample games say.
  return wasted(m, m.req!.opts[pick]) ? fav : pick
}
/** A deck that moves its own Cookies out of the battle area (back to the support area or the deck): the kind Red Timekeeper Cookie stops. */
const tuckDecks = new WeakMap<object, [boolean, boolean]>()
/** Steps that make one of the other player's Cookies faint or take it off the battle area (faint, break area, trash, bounce, deck), when a Cookie of theirs fits the selection. */
// Jeff's hold rule (2026-12-15): the second Cookie stays in hand unless it knocks out a Cookie, has synergy with the one out, or has a blanket effect useful now.
function holdsBack(m: Match, p: 0 | 1, o: 0 | 1, x: Opt, killsOnly = false): boolean {
  const ab = m.rl(x.uid!).onPlay.find((q) => !q.from)
  const left = m.active(p).length - energy(m.rl(x.uid!).play?.costs ?? []) - (ab ? energy(ab.costs) : 0)
  const mate = m.cookies(p)[0]
  const E = m.active(p).length
  // What the one already out can still deal this turn, and what the new one adds: the new one counts only when it faints a Cookie, by its attack or its effect.
  const hits = (u: number, e: number) => m.rl(u).attacks.map((at, a) => ({ dmg: at.dmg, c: energy(m.atkCosts(p, u, a)) })).filter((h) => h.c <= e)
  const mateHits = mate.rested ? [] : hits(mate.uid, E)
  const mateBest = Math.max(0, ...mateHits.map((h) => h.dmg))
  const falls = (dmg: number, cost: number) => m.cookies(o).some((c) => dmg >= c.hp.length || (mateBest < c.hp.length && mateHits.some((g) => g.c + cost <= E && g.dmg + dmg >= c.hp.length)))
  let kills = hits(x.uid!, left).some((h) => falls(h.dmg, h.c))
  for (const q of [...m.rl(x.uid!).onPlay.filter((q) => !q.from), ...m.rl(x.uid!).skills]) {
    const dmg = q.steps.reduce((n, st) => n + (st.k === 'dmg' ? st.n : 0), 0)
    if (dmg > 0 && energy(q.costs) <= E && m.canPay(q.costs, { p, self: x.uid!, sel: [] }) && falls(dmg, energy(q.costs))) kills = true
    // An effect that makes one of their Cookies faint or moves it off the battle area (Pitaya Dragon Cookie's On Play on a LV.1) is a knockout too, when a Cookie of theirs fits.
    if (W.holdFaint && energy(q.costs) <= E && m.canPay(q.costs, { p, self: x.uid!, sel: [] }) && removesTheirs(m, o, q.steps)) kills = true
  }
  if (killsOnly) return kills
  const fx = ab && m.canPay(ab.costs, { p, self: x.uid!, sel: [] }) ? worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs, m, p, x.uid!) : 0
  // Synergy (Jeff: "playing Snapdragon to boost the other Cookie's attack", Arena Red pairs): an always-on boost that covers the Cookie out, or an effect that asks for another Cookie.
  const pairs = (u: number) => /"k":"has","who":"you","other":true/.test(JSON.stringify(m.rl(u)))
  const boosts = m.rl(x.uid!).statics.some((st) => st.k === 'aura' && m.fits(mate.uid, st.f, mate.hp.length)) || m.rl(mate.uid).statics.some((st) => st.k === 'aura' && m.fits(x.uid!, st.f, m.def(x.uid!).hp))
  // A blanket effect useful right now (Jeff: Red Timekeeper stops a hurt Cookie of theirs from being tucked, against a tucking deck), or one that keeps my Cookies from taking damage.
  const theyTuck = m.cookies(o).some((c) => c.hp.length < m.def(c.uid).hp) && tuckDeck(m, o)
  const blanket = m.rl(x.uid!).statics.some((st) => (st.k === 'noMove' && st.who !== 'both' && theyTuck) || st.k === 'guard')
  const big = W.holdDmg > 0 && hits(x.uid!, left).some((h) => h.dmg >= W.holdDmg)
  return !!(m.cookies(o).length && !kills && !big && fx < W.soloFx && !pairs(x.uid!) && !pairs(mate.uid) && !boosts && !blanket)
}
function removesTheirs(m: Match, o: 0 | 1, steps: any[]): boolean {
  let sel: any = null
  for (const st of steps) {
    if (st.k === 'select') sel = st.sel
    else if (sel && sel.who === 'opp' && MOVES_OFF.has(st.k) && m.cookies(o).some((c) => m.fits(c.uid, sel.f ?? {}, c.hp.length))) return true
    else if (st.k === 'if' && removesTheirs(m, o, st.steps ?? [])) return true
  }
  return false
}
const MOVES_OFF = new Set(['faint', 'toBreak', 'trash', 'bounce', 'toDeckBottom', 'toDeckTop', 'topOrBottom'])
function tuckDeck(m: Match, p: Side): boolean {
  let v = tuckDecks.get(m.setup)
  if (!v) { const has = (q: Side) => m.s.cards.some((_, uid) => m.own(uid) === q && /"k":"(toSupport|toDeckBottom|ownCookie)"/.test(JSON.stringify(m.rl(uid)))); v = [has(0), has(1)]; tuckDecks.set(m.setup, v) }
  return v[p]
}
/** idleSkill (Jeff, 2026-12-15: "the bot sometimes uses a skill even if it is pointless, like Dark Choco BS7 Arena's skill even if it was already active, it just wasted 1 support ...
 * it also uses Jujube's skill even if Jujube didn't kill anything"): a skill whose every step does nothing right now. A condition that is not met (and that paying cannot change),
 * or setting a Cookie that is already active as active. Strictly dominated by not using it. */
/** A skill used this turn that changed nothing: never used again that turn (Jeff 2026-12-20, the bot used Sikhye Cookie's skill without end). */
function usedIdle(m: Match, x: Opt): boolean { return m.idleUse.includes(`${m.s.turn}:${x.uid}:${x.a}`) }
function idleSkill(m: Match, uid: number, a: number): boolean {
  const ab = m.rl(uid).skills[a]
  if (!W.idleSkill || !ab) return false
  const ctx = { p: m.own(uid), self: uid, sel: [] as number[] }
  const paysCards = ab.costs.some((c) => c.k !== 'energy')
  const noop = (steps: Step[]): boolean => steps.length > 0 && steps.every((st) => {
    if (st.k === 'if') return (!(paysCards && /"k":"(hand|trash|support|deck)"/.test(JSON.stringify(st.c))) && !m.holds(st.c, ctx)) || noop(st.steps)
    if (st.k === 'active' && st.t === 'this') return !m.find(uid)?.c.rested
    return false
  })
  return noop(ab.steps)
}
/** A FLIP card played next to a Cookie that nothing can move to the support area this turn, in a deck that does not pay with its own Cookies, while the
 * opponent's break area is below LV.8 (so it is not the last push to end the game). */
function pointlessFlip(m: Match, p: Side): boolean {
  const o = other(p)
  if (!W.flipStrict || needsBodies(m, p) || !m.cookies(p).length || m.breakLv(o) >= 8) return false
  return !m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => /"k":"toSupport"/.test(JSON.stringify(at.then))))
}
/** Strictly dominated: an effect whose only point is to bring a Cookie into the battle area, used with no free place there. It only rests the card. */
function wasted(m: Match, o: Opt): boolean {
  const q = m.req!
  // flipPlan (Jeff, 2026-12-15: "Stop playing pointless flips. Some flips are okay because they can be tucked immediately, but the bot likes to play
  // flips just to deal additional damage"): Hard and Expert keep to the rulebook line their habits already follow. A FLIP card comes down next to a
  // Cookie only when a Cookie in the battle area can move it to the support area this turn, in a deck that pays with its own Cookies, or to end the game.
  if (W.flipPlan && o.uid != null && ((q.kind === 'main' && o.t === 'play') || q.kind === 'replace') && m.def(o.uid).type === 'FLIP' && pointlessFlip(m, q.p)) return true
  if (q.kind !== 'main' || o.t !== 'skill' || o.uid == null) return false
  if (idleSkill(m, o.uid, o.a!)) return true
  const ab = m.rl(o.uid).skills[o.a!]
  if (!ab) return false
  const brings = ab.steps.filter((st) => st.k === 'revive' || st.k === 'playShown')
  const self = ab.costs.some((c) => c.k === 'trashThis' || c.k === 'faintThis' || c.k === 'thisToBreak')
  return brings.length > 0 && m.cookies(q.p).length >= 2 && !self && ab.steps.every((st) => st.k === 'revive' || st.k === 'playShown' || st.k === 'if' || st.k === 'draw')
}

/**
 * The CookieRun position judge (Jeff, 2026-12-11: a smarter board reader, CookieRun first). At the start of a turn, from player p's side, for each side:
 * break area level (and how near 10), the Cookies in the battle area (how many, HP left, levels, the biggest attack, how many of the other side's Cookies
 * that attack could faint), support area cards and how many are active, the Stage, the hand (Cookies, FLIP cards, others), deck, trash, Extra Deck.
 * Jeff's questions for CookieRun (2026-12-11), read from the cards each side's deck list holds (being familiar with the opponent's deck is key):
 * "how many support cards does my opponent have on his next turn, how much damage can he do" (nextDmg: the biggest attack each Cookie can pay with all its
 * support cards active, and how many of the other side's Cookies that faints); "does my opponent have traps I have to be wary about" (Traps not yet used);
 * "do I take my chances of consecutive heal FLIPs" (heal FLIP cards not yet used); "will the opponent be able to tuck this if it survives" (cards that put
 * their own Cookie back in the support area, not yet used); "is my opponent going to remove my Cookies or discard my hand as his win condition" (cards that
 * remove an opposing Cookie or make the opponent discard, not yet used); and the deck's game plan (plan.ts). Then whose turn it is and the turn.
 * A small network (judge-net.ts) turns that into the chance to win (tools/cookierun/judge-data.ts, tools/bot-lab/judge-fit.py).
 */
const PLANS = ['Fair fight', 'Break-area engine', 'Support-area loop', 'Special Play boss', 'Special Play bodies', 'Sacrifice engine', 'Tuck and reveal', 'Blocker wall', 'All-out damage']
/** Styles added after the judge of 2026-12-11 (the EcoEco decks, 2026-12-18). A judge trained with the extended reading (EXT) knows them by name. */
const PLANS2 = ['Play from break area', 'Break-area recycle', 'FLIP flood', 'Cake Hound sacrifice', 'Face-up HP', 'Heal engine', 'LV.1 swarm']
/** How many numbers the judge read before the extended reading; a judge with more inputs gets the extended reading. */
const BASE_FEATURES = 2 * (29 + PLANS.length) + 2
const kinds = new Map<string, number[]>()
/** What a card is, for the judge: [Trap, heal FLIP, tucks its own Cookie, removes an opposing Cookie, makes the opponent discard]. */
/** tuckRisk (Jeff's list, 8, 2026-12-18; study: against Arena Blue 27% of all damage went on a Cookie that was tucked before the next turn): when Expert
 * sees every card, harm on a Cookie that is not about to faint counts for less when its player holds a card that tucks it and has support cards to use it. */
function tuckable(m: Match, q: Side, c: { uid: number; hp: unknown[] }): number {
  if (c.hp.length <= 1 || !m.P(q).support.length) return 0
  return m.P(q).hand.some((u) => cardKind(m, u)[2]) ? 1 : 0
}
function cardKind(m: Match, uid: number) {
  const id = m.s.cards[uid]
  let k = kinds.get(id)
  if (!k) {
    const d = m.def(uid), js = JSON.stringify(m.rl(uid))
    k = [d.type === 'Trap' ? 1 : 0, d.type === 'FLIP' && /"k":"heal"/.test(js) ? 1 : 0, tucks(m, uid) ? 1 : 0,
      /"who":"opp".*?"k":"(trash|toBreak|bounce|toDeckBottom)","t":"that"/.test(js) ? 1 : 0,
      /"k":"(oppRandomDiscard|oppMill)"|"k":"discard"[^}]*"who":"opp"/.test(js) ? 1 : 0]
    kinds.set(id, k)
  }
  return k
}
/** The judge's reading of the board. `ext` (Jeff's list, 6 and 9, 2026-12-18): also both decks' newer gameplans, and what each player really holds to answer with
 * (Expert sees every card): Traps in hand and whether support cards are ready to pay for one, heal FLIP cards among its Cookies' HP cards, tuck cards in hand. */
export function judgeFeatures(m: Match, p: Side, ext = true): number[] {
  const side = (q: Side) => {
    const Q = m.P(q), r = other(q)
    const brk = m.breakLv(q)
    const mine = m.cookies(q), theirs = m.cookies(r)
    const energyNext = Q.support.length
    let hp = 0, lv = 0, maxHp = 0, atk = 0, ready = 0, next = 0
    for (const c of mine) {
      hp += c.hp.length; lv += m.def(c.uid).lv; maxHp = Math.max(maxHp, c.hp.length)
      const ats = m.rl(c.uid).attacks
      atk = Math.max(atk, 0, ...ats.map((a) => a.dmg)); if (!c.rested) ready++
      ats.forEach((at, a) => { if (energy(m.atkCosts(q, c.uid, a)) <= energyNext) next = Math.max(next, at.dmg) })
    }
    const kills = theirs.filter((c) => c.hp.length <= atk).length
    const nextKills = theirs.filter((c) => c.hp.length <= next).length
    let cookies = 0, flips = 0, others = 0
    for (const u of Q.hand) { const d = m.def(u); if (d.type === 'Cookie') cookies++; else if (d.type === 'FLIP') flips++; else others++ }
    // Cards of this deck not yet used up (in hand, deck or face-down HP): what the other player has to be wary of.
    const left = [0, 0, 0, 0, 0]
    const gone = new Set<number>([...Q.trash, ...Q.brk])
    for (let uid = 0; uid < m.s.cards.length; uid++) {
      if (m.own(uid) !== q || gone.has(uid)) continue
      const k = cardKind(m, uid)
      for (let i = 0; i < 5; i++) left[i] += k[i]
    }
    // The judge was trained on the first nine styles; a newer style reads as the old one it grew out of (Play from break area was a Break-area engine).
    const dp = deckPlan(m, q)
    const plan = dp.styles.find((n) => PLANS.includes(n)) ?? (dp.styles.includes('Play from break area') ? 'Break-area engine' : 'Fair fight')
    return [brk, brk >= 6 ? 1 : 0, brk >= 8 ? 1 : 0, brk >= 9 ? 1 : 0, mine.length, hp, lv, maxHp, atk, ready, kills, next, nextKills,
      Q.support.length, m.active(q).length, Q.stage ? 1 : 0, Q.hand.length, cookies, flips, others, Q.deck.length / 10, Q.trash.length / 10,
      Q.extraPlayed ? 0 : Q.extra.length, Q.deck.length <= 5 ? 1 : 0, ...left, ...PLANS.map((n) => (n === plan ? 1 : 0)),
      ...(ext ? extra(q, dp) : [])]
  }
  const extra = (q: Side, dp: DeckPlan) => {
    const Q = m.P(q)
    let traps = 0, tucksH = 0
    for (const u of Q.hand) { const k = cardKind(m, u); traps += k[0]; tucksH += k[2] }
    let heals = 0
    for (const c of m.cookies(q)) for (const h of c.hp) if (!h.up && cardKind(m, h.uid)[1]) heals++
    return [traps, traps && m.active(q).length ? 1 : 0, heals, tucksH, ...PLANS2.map((n) => (dp.styles.includes(n) ? 1 : 0))]
  }
  return [...side(p), ...side(other(p)), m.s.active === p ? 1 : 0, m.s.turn / 10]
}
export function judge(m: Match, p: Side, J = defNet()) {
  if (m.s.winner != null) return m.s.winner === p ? 1 : 0
  const f = judgeFeatures(m, p, J.mean.length > BASE_FEATURES).map((x, i) => (x - J.mean[i]) / J.std[i])
  let z = J.b2
  for (let j = 0; j < J.b1.length; j++) {
    let h = J.b1[j]
    for (let i = 0; i < f.length; i++) h += J.w1[j][i] * f[i]
    z += J.w2[j] * Math.tanh(h)
  }
  return 1 / (1 + Math.exp(-z))
}
