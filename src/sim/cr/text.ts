// Reads CookieRun: Braverse card text and turns it into steps the rules engine can carry out.
//
// Card text is written in a small set of sentence shapes ("Select up to 1 of your opponent's
// Cookies.", "That Cookie receives 1 damage.") that combine freely. Each shape is read by one rule
// below. A card is only allowed into the simulator when every sentence on it was understood, so a
// half-understood card can never play wrongly: it is simply listed as "not in the simulator yet".

export type Filt = {
  color?: string; lv?: [op: '=' | '>=' | '<=', n: number]; hp?: [op: '=' | '>=' | '<=', n: number]
  name?: string; tag?: string; rested?: boolean; special?: boolean; notName?: string; group?: string; blocker?: boolean; or?: Filt[]; /** Played from the break area this turn. */ fromBrk?: boolean; noFlip?: boolean; nonCookie?: boolean; printedHp?: [op: '=' | '>=' | '<=', n: number]; lacks?: string; flip?: boolean; type?: string
  /** Played by an effect during this turn (BS13 Black). */ fxPlayed?: boolean
}
export type Zone = 'hand' | 'support' | 'trash' | 'brk'
export type Sel = { who: 'opp' | 'you' | 'any'; other?: boolean; n: number; upto: boolean; f: Filt; /** The opponent makes the choice. */ byOpp?: boolean }
export type Tgt = 'that' | 'this' | 'attached' | 'battle' | 'allOpp' | 'allOther' | 'allYou' | 'all'
export type Cond =
  | { k: 'breakLv'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'hand'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'support'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'trash'; who: 'you' | 'opp'; op: '>=' | '<='; n: number }
  | { k: 'supportLess'; by: number; exact?: boolean }
  | { k: 'count'; who: 'you' | 'opp'; zone: Zone; f: Filt; op: '>=' | '<=' | '='; n: number; active?: boolean; restedOnly?: boolean }
  | { k: 'refreshed' }
  | { k: 'brkHigher'; by: number }
  | { k: 'battleLv'; n: number; op?: '>=' | '<=' }
  | { k: 'battleHp'; n: number; op: '>=' | '<=' }
  | { k: 'youAllRested' }
  | { k: 'turnFaintedF'; n: number; f: Filt }
  | { k: 'killed' }
  | { k: 'turnFainted'; n: number }
  | { k: 'myTurn' }
  | { k: 'did' }
  | { k: 'seen'; key: string; n: number }
  | { k: 'prevFainted'; n: number; f: Filt }
  | { k: 'stage'; name: string }
  | { k: 'not'; c: Cond }
  | { k: 'or'; a: Cond; b: Cond }
  | { k: 'oppCookies'; n: number }
  | { k: 'turn'; what: 'oppFainted' | 'youFainted' | 'healed' | 'arenaBroke' }
  | { k: 'thisHp'; op: '>=' | '<=' | '='; n: number }
  | { k: 'has'; who: 'you' | 'opp'; other: boolean; f: Filt }
  | { k: 'second' }
  | { k: 'oppAllRested' }
  | { k: 'never' }
  | { k: 'heroes'; n: number }
  | { k: 'bigAttack'; n: number }
  | { k: 'shownHas'; f: Filt }
  | { k: 'selHas'; f: Filt }
  | { k: 'kindsIn'; zone: Zone; f: Filt; n: number }
  | { k: 'refreshes'; n: number }
  | { k: 'restedCookies'; n: number }
  | { k: 'lostHp' }
  | { k: 'selfGone' }
  | { k: 'stolenHp' }
  | { k: 'thatHp'; n: number }
  | { k: 'overHp' }
  | { k: 'lvSum'; n: number }
  | { k: 'kinds'; name: string; battle: number; support: number }
  | { k: 'cookies'; who: 'you' | 'opp' | 'any'; f: Filt; n: number; exact?: boolean }
  | { k: 'supportVs'; op: '=' | '<=' }
  | { k: 'woke' }
  | { k: 'and'; a: Cond; b: Cond }
  /** Face-up HP cards (BS13 Yellow): on this Cookie, on all your Cookies together, on any one of your Cookies, or all of the selected Cookie's HP. */
  | { k: 'faceUp'; scope: 'this' | 'total' | 'any' | 'thatAll'; n: number }
  /** This Cookie was played by an effect during this turn. */
  | { k: 'fxPlayed' }
  /** During this turn, an opposing Cookie fainted from this Cookie's attack or effect. */
  | { k: 'slewAny' }
  /** During this turn, an opposing Cookie that fits fainted. */
  | { k: 'oppFaintedF'; f: Filt }
  /** Cards that have FLIP in both players' support areas together. */
  | { k: 'flipBoth'; n: number }
  /** During this turn, a card has been placed in your opponent's support area. */
  | { k: 'oppSupIn' }
export type Cost =
  | { k: 'energy'; c: string }
  | { k: 'discard'; n: number; f: Filt; more?: boolean }
  | { k: 'hpTopToHand'; n: number }
  | { k: 'restSupport'; n: number }
  | { k: 'restThis' }
  | { k: 'trashSupport'; n: number; f: Filt }
  | { k: 'bounceSupport'; n: number; f: Filt }
  | { k: 'hpTop'; n: number }
  | { k: 'mill'; n: number }
  | { k: 'trashThis' }
  | { k: 'handToBreak'; n: number; f: Filt }
  | { k: 'thisToDeckBottom' }
  | { k: 'faintThis' }
  | { k: 'thisToBreak' }
  | { k: 'discardAll' }
  | { k: 'ownCookie'; n: number; f: Filt; to: 'trash' | 'hand' | 'faint' | 'bottom' | 'brk'; other?: boolean; upto?: boolean }
  | { k: 'both'; a: Cost; b: Cost }
  | { k: 'moveToSupport'; from: 'hand' | 'trash'; f: Filt; rested: boolean }
  | { k: 'hpTotal'; n: number; f: Filt }
  | { k: 'pickSupport'; f: Filt }
  | { k: 'cookieOrStage'; f: Filt }
  | { k: 'hpDownTo1' }
  | { k: 'wakeCookies'; n: number; f: Filt }
  | { k: 'trashToBreak'; n: number; f: Filt }
  | { k: 'show'; n: number; f: Filt }
  | { k: 'handToDeckBottom'; n: number; f: Filt }
  | { k: 'restCookies'; n: number; f: Filt }
  | { k: 'hpTopAny'; n: number; f?: Filt; other?: boolean; toHand?: boolean; /** The Cookie that paid is not the "that Cookie" of the text. */ keepSel?: boolean }
  | { k: 'brkThisToTrash' }
  | { k: 'recycle'; n: number; f: Filt; bottom?: boolean }
  | { k: 'either'; a: Cost; b: Cost }
  /** Turn this Cookie's face-down HP cards face-up (BS13 Yellow). */
  | { k: 'hpUp'; n: number }
  /** Turn face-up HP cards of your Cookies face-down. */
  | { k: 'hpDown'; n: number; other?: boolean }
  /** Return all cards from your hand and trash to your deck and shuffle it (P-174). */
  | { k: 'handTrashToDeck' }
export type Dur = 'turn' | 'battle' | 'oppTurn'
export type Step =
  | { k: 'select'; sel: Sel }
  | { k: 'dmg'; t: Tgt; n: number; per?: Filt; /** As much damage as cards were rested by this effect. */ byCount?: boolean; notName?: string; minHp?: number; /** One lot of damage for every so many matching cards. */ every?: number; /** As much as your break area level is above the opponent's. */ byBrkDiff?: boolean }
  | { k: 'heal'; t: Tgt; n: number; per?: Filt; maxHp?: number; every?: number; /** "the LV.2 or higher Cookie with this card attached": only a Cookie of at least this level gains HP. */ minLv?: number }
  | { k: 'atk'; t: Tgt; n: number; dur: Dur; /** Once for every so many break area levels. */ perBrk?: number; per?: Filt; every?: number }
  | { k: 'def'; t: Tgt; n: number; dur: Dur }
  | { k: 'draw'; n: number; upto: boolean; per?: Filt; perFaint?: boolean; perCookies?: Filt; byCount?: boolean }
  | { k: 'discard'; n: number }
  | { k: 'mill'; n: number; upto: boolean }
  | { k: 'trashStage'; n: number }
  | { k: 'bounce'; t: Tgt }
  | { k: 'faint'; t: Tgt }
  | { k: 'trash'; t: Tgt }
  | { k: 'active'; t: Tgt }
  | { k: 'rest'; t: Tgt }
  | { k: 'hpTrash'; t: Tgt; n: number; upto: boolean; minHp?: number }
  | { k: 'oppDiscard'; n: number }
  | { k: 'oppRestSupport'; n: number }
  | { k: 'activeSupport'; n: number; upto?: boolean; f?: Filt }
  | { k: 'deckToSupport'; n: number; rested: boolean; upto?: boolean }
  | { k: 'flipToHand' }
  | { k: 'recover'; n: number; f: Filt; from: 'trash' | 'brk'; must?: boolean; notShown?: boolean; /** A different card number than the Cookie just placed as the cost. */ diffShown?: boolean }
  | { k: 'revive'; n: number; f: Filt; from: 'trash' | 'support' | 'hand' | 'brk'; setHp?: number; /** Not the Cookie that was just placed there as the cost. */ notShown?: boolean; diffShown?: boolean }
  | { k: 'handToSupport'; n: number; rested: boolean; f?: Filt; must?: boolean; byCount?: boolean }
  | { k: 'millBoth'; n: number }
  | { k: 'oppMill'; n: number; upto?: boolean }
  | { k: 'freeze'; t: Tgt; unless?: number }
  | { k: 'topOrBottom'; t: Tgt }
  | { k: 'redirect' }
  | { k: 'toBreak'; t: Tgt }
  | { k: 'toDeckTop'; t: Tgt }
  | { k: 'supportOut'; n: number; to: 'hand' | 'trash'; f?: Filt; upto?: boolean }
  | { k: 'oppRandomDiscard'; n: number }
  | { k: 'drawTo'; n: number; oppHand?: boolean }
  | { k: 'toDeckBottom'; t: Tgt }
  | { k: 'bothSupportTrash'; n: number }
  | { k: 'toSupport'; t: Tgt; rested: boolean }
  | { k: 'hpToHand'; t: Tgt; n: number; upto: boolean }
  | { k: 'brkToTrash'; n: number; f: Filt; sameLvShown?: boolean }
  | { k: 'selfToSupport'; rested: boolean }
  | { k: 'choose'; options: Step[][]; labels: string[] }
  | { k: 'reveal'; f: Filt; steps: Step[] }
  | { k: 'equip'; f: Filt; grant: Grant }
  | { k: 'ban'; what: 'trap' | 'flip' | 'blocker' }
  | { k: 'banTurn'; what: 'blocker' }
  | { k: 'handToDeckTop'; n: number; either?: boolean }
  | { k: 'trashToSupport'; n: number; f: Filt; rested: boolean; must?: boolean }
  | { k: 'floor'; t: Tgt }
  | { k: 'hpSteal'; n: number; to: 'this' | 'yours' }
  | { k: 'handSteal'; n: number }
  | { k: 'shownToBreak' }
  | { k: 'shownFlip' }
  | { k: 'extraAtkFx'; name: string }
  | { k: 'extraUse'; name: string }
  | { k: 'extraPlay'; name: string }
  | { k: 'win' }
  | { k: 'setLv'; t: Tgt; n: number }
  | { k: 'skillPrice'; t: Tgt; n: number }
  | { k: 'noop' }
  | { k: 'sumPick'; zone: 'brk' | 'hand'; f: Filt; sum: number; to: 'hand' | 'brk' }
  | { k: 'onPlaySwap'; steps: Step[]; text: string }
  | { k: 'unequip' }
  | { k: 'selectLvAbove'; by: number }
  | { k: 'branch'; c: Cond; a: Step[]; b: Step[] }
  | { k: 'revealBranch'; a: Step[]; b: Step[] }
  | { k: 'discardAny'; f: Filt }
  | { k: 'brkPick'; n: number; max: number }
  | { k: 'bottomSort' }
  | { k: 'stageToTrash' }
  | { k: 'selfTrashToBreak' }
  | { k: 'payEither'; f: Filt }
  | { k: 'afterBattle'; f: Filt; steps: Step[] }
  | { k: 'atkUntilMyNext'; t: Tgt; n: number }
  | { k: 'attackPrice'; t: Tgt; n: number }
  | { k: 'costAnyTurn'; t: Tgt }
  | { k: 'deckSplit'; n: number; active: number }
  | { k: 'playShown' }
  | { k: 'cookieOrStage'; f: Filt; stage: 'opp' | 'either'; to: 'trash' | 'bottom'; upto?: boolean }
  | { k: 'hpToSupport'; t: Tgt; n: number; rested: boolean }
  | { k: 'noOnPlay'; lv: number }
  | { k: 'stageToBottom' }
  | { k: 'massMove'; f: Filt; to: 'trash' | 'bottom' }
  | { k: 'noAttack'; t: Tgt }
  | { k: 'hpMove'; from: 'that' | 'this' | 'choose'; to: 'this' | 'other'; n: number; upto?: boolean }
  | { k: 'handToBreak'; n: number; f: Filt }
  | { k: 'oppDraw'; n: number; /** The opponent may draw fewer. */ upto?: boolean }
  | { k: 'selectEach' }
  | { k: 'peekHp'; t: Tgt }
  | { k: 'ownTrashToBreak'; n: number; f: Filt }
  | { k: 'defFx'; t: Tgt; n: number; oppTurn?: boolean }
  | { k: 'capAtk'; t: Tgt; min: number; to: number }
  | { k: 'noHeal' }
  | { k: 'atTurnEnd'; steps: Step[] }
  | { k: 'handToHp'; n: number; t: Tgt; f?: Filt; up?: boolean; must?: boolean }
  | { k: 'hpToDeck'; n: number; t: Tgt }
  | { k: 'oppSupportFreeze'; n: number }
  | { k: 'splitDmg'; a: number; b: number }
  | { k: 'oppBrkToTrash'; n: number }
  | { k: 'eitherMill'; n: number }
  | { k: 'noFlip'; t: Tgt }
  | { k: 'scry'; opp?: boolean }
  | { k: 'oppHandToBottom'; n: number }
  | { k: 'oppSupportSelfTrash'; n: number }
  | { k: 'handToDeckAll' }
  | { k: 'peekHand' }
  | { k: 'recycleBoth' }
  | { k: 'hpArrange'; t: Tgt }
  | { k: 'supportKeep'; n: number }
  | { k: 'supportToHp'; n: number; f: Filt; t?: Tgt }
  | { k: 'restSupport'; n: number; f: Filt }
  | { k: 'oppTrashToBreak'; n: number; f: Filt }
  | { k: 'ward'; what: 'fx' | 'cap'; n: number; min?: number; f: Filt }
  | { k: 'revealBottom'; f: Filt; steps: Step[]; /** Instead of taking it into the hand: pay and play it. */ play?: Cost[] }
  | { k: 'oppSupport'; n: number; act: 'rest' | 'trash' | 'hand'; rested?: boolean }
  | { k: 'recycle'; n: number; f: Filt; to: 'shuffle' | 'bottom'; all?: boolean }
  | { k: 'cost'; t: Tgt; n: number; color: string; dur: Dur }
  | { k: 'reorderTop'; n: number }
  | { k: 'dig'; n: number; take: number; f: Filt; to: 'hand' | 'support' | 'play'; plusHp?: number }
  | { k: 'digRest'; to: 'trash' | 'bottom' | 'top' }
  | { k: 'if'; c: Cond; steps: Step[] }
  | { k: 'opt'; costs: Cost[]; steps: Step[] }
  /** Turn HP cards of a Cookie face-up (BS13 Yellow). */
  | { k: 'hpUp'; t: Tgt; n: number; upto: boolean }
  /** Place cards that have FLIP from the opponent's trash in their support area as rested, then the same number of their rested cards of the same color from there into their trash (BS13 Green). */
  | { k: 'flipSwap'; n: number }
/** What an equipped card gives its Cookie (10-1-7). `hp` is gained once, when it is equipped. */
export type Grant = { atk?: number; hp?: number; onAttack?: Step[]; low?: { hp: number; atk: number; def: number }; handGuard?: { hand: number; n: number }; noTrap?: boolean; noSelect?: boolean; noTrash?: boolean }
export type Ability = {
  costs: Cost[]; steps: Step[]; once?: boolean; yourTurn?: boolean; text: string
  /** "You can": the player may decline. */ may?: boolean
  /** Only when the Cookie was played from this place. */ from?: 'trash' | 'support' | 'brk'
  /** A reaction to an attack that only works when this Cookie is the one attacked. */ selfOnly?: boolean
}
export type Attack = { costs: Cost[]; name: string; dmg: number; then: Step[]; text: string }
export type Static =
  | { k: 'atk'; n: number; c?: Cond; mult?: boolean; yourTurn?: boolean }
  | { k: 'defLv'; n: number; lv: number; once?: boolean }
  /** Damage of `min` or more is brought down to `to` (Hollyberry Cookie). */
  | { k: 'cap'; min: number; to: number; c?: Cond }
  /** While this Cookie is in the battle area, your Cookies that fit gain attack damage. */
  | { k: 'aura'; f: Filt; n: number; other?: boolean; /** Only while this holds (Dark Spirit Helmet: 15 cards or more in your trash). */ c?: Cond }
  | { k: 'costAny'; c: Cond }
  | { k: 'costTaxBig'; min: number; n: number }
  | { k: 'freeRefresh' }
  | { k: 'muteAtk'; lv: number }
  | { k: 'oppSelfTrash'; steps: Step[] }
  | { k: 'atkVsHp'; min: number; n: number }
  | { k: 'oppRefresh'; n: number }
  | { k: 'guard' }
  | { k: 'itemTax'; n: number }
  | { k: 'immune'; what: 'fx' | 'all'; c: Cond; yourTurn?: boolean }
  | { k: 'atkPerTrash'; every: number; n: number }
  /** Cookies that effects cannot take out of the battle area. who: whose effects are stopped. */
  | { k: 'noMove'; scope: 'all' | 'this' | 'name'; name?: string; who: 'opp' | 'both'; c?: Cond }
  | { k: 'allyAttack'; name: string; steps: Step[] }
  | { k: 'cantAttack'; c: Cond }
  /** Your opponent's Cookies can only attack this Cookie. */
  | { k: 'taunt'; c: Cond }
  /** Not set as active in the Active Phase while the condition holds. */
  | { k: 'noUntap'; c: Cond }
  /** This Cookie's attacks cost one less of a color, or the opponent's attacks cost one more. */
  | { k: 'costSelf'; n: number; color: string; c?: Cond }
  | { k: 'costOpp'; n: number; c?: Cond }
  /** A Stage that makes the attacks of one Cookie cheaper. */
  | { k: 'costAura'; n: number; color: string; name: string; c: Cond }
  /** Your Cookies of a kind deal more effect damage. */
  | { k: 'fxAura'; f: Filt; n: number }
  /** While this Cookie is rested, the opponent must discard this many cards to attack. */
  | { k: 'attackTax'; n: number }
export type Compiled = {
  ok: boolean
  /** The sentences that were not understood, for the coverage report. */
  why: string[]
  attacks: Attack[]
  skills: Ability[]
  onPlay: Ability[]
  onFaint: Ability[]
  /** "When your turn ends" effects of a Cookie or Stage in play (6-6-1-1). */
  onTurnEnd: Ability[]
  /** "When this Cookie is placed from your battle area into your trash". */
  onTrashed: Ability[]
  /** "When your opponent's Cookie attacks": may be used in the Trap Step instead of a Trap or Blocker (7-1-2-1-2). */
  onAttacked: Ability[]
  flip: Ability | null
  blocker: Cost[] | null
  /** "When this Cookie is placed from your hand into your trash by the effect of your [X]". */
  onDiscardBy?: { name: string; steps: Step[] }
  /** "If this Cookie remains in the battle area after receiving damage". */
  onHurt?: Step[]
  /** Placed in the break area by an [Arena] card effect on its owner's turn. */
  onBroken?: Step[]
  /** "When one of your Cookies faints". */
  onAllyFaint?: Step[]
  /** "When a card is placed from your support area into your trash", once on your turn. */
  onSupTrashed?: Step[]
  /** "When this Cookie attacks": before damage. */
  onAttack?: Step[]
  /** "At the end of your opponent's turn". */
  onOppTurnEnd?: Step[]
  /** An Item or Trap that costs less while a condition holds. */
  playCut?: { c: Cond; n: number; color: string; any?: boolean }
  statics: Static[]
  /** Special Play: what has to be given up to play this Cookie, in your own Main Phase only (4-10). */
  special: Cost[] | null
  /** Extra Deck Cookie: when it may be played and what that costs (6-5-2-2). */
  extra: { c?: Cond; costs: Cost[] } | null
  /** Awakened Cookie (4-9): which of your Cookies it goes on, where that Cookie must have been played from this turn, and any other condition. */
  awaken: { f: Filt; from?: 'trash' | 'brk'; c?: Cond; costs?: Cost[] } | null
  /** Used from the break area in your own Main Phase: this Cookie plays itself. */
  brkPlay?: { costs: Cost[]; hp?: number; oncePerGame?: boolean; sum?: number }
  /** Used from the break area: this card goes to the trash and a named Cookie from the trash takes its place. */
  brkSwap?: { name: string }
  /** A Stage whose effect both players can use. */
  shared?: boolean
  /** What an Item or Trap does, or the cost of placing a Stage. */
  play: Ability | null
}

const ZONE0: Record<string, Zone> = { hand: 'hand', 'support area': 'support', trash: 'trash', 'break area': 'brk' }
class Miss extends Error {}
const miss = (s: string): never => { throw new Miss(s) }
const N = (s: string) => Number(s)
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3 }
const num = (s: string) => (s in WORDS ? WORDS[s] : N(s))
const cmp = (s: string | undefined): '>=' | '<=' | '=' => (!s ? '=' : /more|higher/.test(s) ? '>=' : '<=')
const LETTER = '[RYGBPKN]'

/** Reads a description of Cookies ("your opponent's LV.1 Cookies", "your other [R] Cookies whose remaining HP is 2 or less"). */
function target(src: string): { who: 'opp' | 'you' | 'any'; other: boolean; f: Filt } {
  let s = ` ${src} `
  const f: Filt = {}
  let who: 'opp' | 'you' | 'any' = 'you'
  let other = false
  const take = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    const m = re.exec(s)
    if (m) { fn(m); s = s.replace(m[0], ' ') }
  }
  take(/(?:in|from) either player's battle area/, () => { who = 'any' })
  take(/(?:in|from) your opponent's battle area|your opponent's|of your opponent's/, () => { who = 'opp' })
  take(/from their battle area/, () => {})
  take(/that has (\d+) HP remaining/, (m) => { f.hp = ['=', N(m[1])] })
  s = s.replace(/ and is (?=LV\.)/, ' ')
  take(/that was played from your break area during this turn/, () => { f.fromBrk = true })
  take(/in the battle area/, () => { who = 'any' })
  take(/that has \[(Arena|Ancient|Beast|Dragon)\]/, (m) => { f.tag = m[1] })
  take(/\[([^\]]+ Cookie)\] or \[(Arena|Ancient|Beast|Dragon)\] Cookie/, (m) => { f.or = [{ name: m[1] }, { tag: m[2] }] })
  take(/(?:other than|that is not|except) \[([^\]]+)\]/, (m) => { f.notName = m[1] })
  take(/\b(?:an)?other\b/, () => { other = true })
  take(/\brested\b/, () => { f.rested = true })
  take(/that does not have \[(\w[\w ]*)\]/, (m) => { f.lacks = m[1] })
  take(/(?:with|whose|that has|that have) (\d+) or (less|more) HP remaining/, (m) => { f.hp = [cmp(m[2]), N(m[1])] })
  take(/(?:with|that has|that have) (\d+) or (less|more) remaining HP/, (m) => { f.hp = [cmp(m[2]), N(m[1])] })
  take(/,? that (?:has|have) been played by an effect during this turn,?/, () => { f.fxPlayed = true })
  take(/with (\d+) HP remaining/, (m) => { f.hp = ['=', N(m[1])] })
  take(/(?:whose|with a?) remaining HP (?:is|of) (\d+)(?: or (less|more))?/, (m) => { f.hp = [cmp(m[2]), N(m[1])] })
  take(/(?:that (?:is|are) )?LV\.(\d+)(?: or (higher|lower))?/, (m) => { f.lv = [cmp(m[2]), N(m[1])] })
  take(new RegExp(`\\[(${LETTER})\\]`), (m) => { f.color = m[1] })
  take(/\[(Arena|Ancient|Beast|Dragon)\]/, (m) => { f.tag = m[1] })
  take(/that (?:has|have) FLIP/, () => { f.flip = true })
  take(/that (?:has|have) \[?Special Play\]?/, () => { f.special = true })
  take(/that (?:has|have) \[Blocker\]/, () => { f.blocker = true })
  take(/\[([^\]]+)\]/, (m) => { f.name = m[1] })
  if (s.replace(/\b(of|your|cookies?|in|from|the|battle|area)\b/gi, ' ').trim()) miss(`target: ${src}`)
  return { who, other, f }
}

/** Reads a description of cards in hand or in the support area ("1 [R] [Arena] card", "2 cards"). */
function cardFilter(src: string): Filt {
  let s = ` ${src} `
  const f: Filt = {}
  s = s.replace(new RegExp(`\\[(${LETTER})\\]`), (_, c) => { f.color = c; return ' ' })
  s = s.replace(/\[(Arena|Ancient|Beast|Dragon)\]/, (_, t) => { f.tag = t; return ' ' })
  s = s.replace(/LV\.(\d+)(?: or (higher|lower))?/, (_, n, o) => { f.lv = [cmp(o), N(n)]; return ' ' })
  s = s.replace(/,? that (?:has|have) been played by an effect during this turn,?/, () => { f.fxPlayed = true; return ' ' })
  s = s.replace(/that (?:has|have) FLIP/, () => { f.flip = true; return ' ' })
  s = s.replace(/that (?:has|have) Special Play/, () => { f.special = true; return ' ' })
  s = s.replace(/\[([^\]]{6,})\] or \[([^\]]{6,})\]/, (_, a, b) => { f.or = [{ name: a }, { name: b }]; return ' ' })
  s = s.replace(/\[Soul Jam\]/, () => { f.group = 'Soul Jam'; return ' ' })
  s = s.replace(/that (?:has|have) \[Blocker\]/, () => { f.blocker = true; return ' ' })
  s = s.replace(/(?:that has|with) (\d+) HP/, (_, n) => { f.printedHp = ['=', N(n)]; return ' ' })
  s = s.replace(/that do(?:es)? not have FLIP/, () => { f.noFlip = true; return ' ' })
  s = s.replace(/\bnon-Cookie\b/, () => { f.nonCookie = true; return ' ' })
  s = s.replace(/(?:that is not|other than|except) \[([^\]]+)\]/, (_, n) => { f.notName = n; return ' ' })
  s = s.replace(/(?:that is |that are )/, ' ')
  s = s.replace(/with (\d+) or (less|more) HP/, (_, n, o) => { f.printedHp = [cmp(o), N(n)]; return ' ' })
  s = s.replace(/\[([^\]]+ Cookie[^\]]*)\]/, (_, n) => { f.name = n; f.type = f.type || 'Cookie'; return ' ' })
  s = s.replace(/\b(Cookie|Item|Trap|Stage)s?\b/i, (_, t) => { f.type = t[0].toUpperCase() + t.slice(1).toLowerCase(); return ' ' })
  if (!f.name) s = s.replace(/\[([A-Z][^\]]{3,})\]/, (_, n) => { f.name = n; return ' ' })
  if (s.replace(/\bcards?\b/gi, ' ').trim()) miss(`cards: ${src}`)
  return f
}

function cost(src: string): Cost {
  const s = src.trim().replace(/\.$/, '')
  let m: RegExpExecArray | null
  if ((m = new RegExp(`^((?:\\[${LETTER}\\])+)$`).exec(s))) return { k: 'energy', c: m[1].replace(/[[\]]/g, '') }
  if ((m = new RegExp(`^can be used as ((?:\\[${LETTER}\\])+)$`, 'i').exec(s))) return { k: 'energy', c: m[1].replace(/[[\]]/g, '') }
  if (/^rest this (card|cookie)$/i.test(s)) return { k: 'restThis' }
  if (/^return all cards from your hand and trash to your deck and shuffle it$/i.test(s)) return { k: 'handTrashToDeck' }
  if ((m = /^turn (\d+) of this Cookie's HP cards of your choice face-up$/i.exec(s))) return { k: 'hpUp', n: N(m[1]) }
  if ((m = /^turn (\d+) of your (other )?Cookie's HP cards of your choice face-down$/i.exec(s))) return { k: 'hpDown', n: N(m[1]), ...(m[2] ? { other: true } : {}) }
  if ((m = /^place (\d+) cards? from the top of the HP of one of your Cookies with (\d+) or more HP remaining into your trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]), f: { hp: ['>=', N(m[2])] }, keepSel: true }
  if ((m = /^discard (\d+) cards? or more$/i.exec(s))) return { k: 'discard', n: N(m[1]), f: {}, more: true }
  if ((m = /^discard (\d+) or more (.*)$/i.exec(s))) return { k: 'discard', n: N(m[1]), f: cardFilter(m[2]), more: true }
  if ((m = /^place this Cookie and (\d+) cards? from your support area into (?:the|your) trash$/i.exec(s))) return { k: 'both', a: { k: 'trashThis' }, b: { k: 'trashSupport', n: N(m[1]), f: {} } }
  if ((m = /^place this Cookie and a (Cookie.*?) from your hand into your break area$/i.exec(s))) return { k: 'both', a: { k: 'thisToBreak' }, b: { k: 'handToBreak', n: 1, f: cardFilter(m[1].replace(/or above/, 'or higher')) } }
  if ((m = /^place (\d+) (.*?) from your battle area into your break area$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2].replace(/\bof your\b|\bother\b/g, ' ')), to: 'brk', other: /\bother\b/.test(m[2]) }
  if ((m = /^place (\d+) (.*?) from your trash into your break area$/i.exec(s))) return { k: 'trashToBreak', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) } }
  if ((m = /^reveal (\d+) (.*?) from your hand and place it on the bottom of your deck$/i.exec(s))) return { k: 'handToDeckBottom', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^reveal (\d+) (.*?) (?:in|from) your hand$/i.exec(s))) return { k: 'show', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^set (\d+) (.*?) in your battle area as rested$/i.exec(s))) return { k: 'restCookies', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^place (\d+) cards? from the top of one of your other Cookies' HP into (?:the|your) trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]), other: true }
  if ((m = /^place (\d+) (.*?) from your trash on the bottom of your deck in any order$/i.exec(s))) return { k: 'recycle', n: N(m[1]), f: cardFilter(m[2]), bottom: true }
  if (/^card rests$/i.test(s)) return { k: 'restThis' }
  if ((m = /^place 1 (.*?) from your hand or your trash in your support area as (rested|active)$/i.exec(s))) return { k: 'either', a: { k: 'moveToSupport', from: 'hand', f: cardFilter(m[1]), rested: m[2] === 'rested' }, b: { k: 'moveToSupport', from: 'trash', f: cardFilter(m[1]), rested: m[2] === 'rested' } }
  if ((m = /^place a total of (\d+) cards from the top of your (.*?)Cookies' HP into your trash$/i.exec(s))) return { k: 'hpTotal', n: N(m[1]), f: cardFilter(m[2] + 'Cookie') }
  if ((m = /^select 1 (.*?) from your support area$/i.exec(s))) return { k: 'pickSupport', f: cardFilter(m[1]) }
  if ((m = /^place (\d+) (.*?) from your hand or battle area into your break area$/i.exec(s))) return { k: 'either', a: { k: 'handToBreak', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) } }, b: { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2]), to: 'brk' } }
  if ((m = /^select 1 (.*?Cookie) from your opponent's battle area or 1 stage from either player's stage area and place it on the bottom of the owner's deck$/i.exec(s))) return { k: 'cookieOrStage', f: target(m[1]).f }
  if ((m = /^return (\d+) cards? from the top of your (.*?)Cookie's HP to your hand$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]), f: cardFilter(m[2] + 'Cookie'), toHand: true }
  if (/^place 1 of your Cookies' HP cards in the trash until the Cookie's HP reaches 1$/i.test(s)) return { k: 'hpDownTo1' }
  if ((m = /^set (\d+) (.*?) in your battle area as active$/i.exec(s))) return { k: 'wakeCookies', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^place (\d+) (.*?) from your battle area in your break area$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2].replace(/\bof your\b|\bother\b/g, ' ')), to: 'brk', other: /\bother\b/.test(m[2]) }
  if ((m = /^place (\d+) (.*?) from your trash into the break area$/i.exec(s))) return { k: 'trashToBreak', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) } }
  if ((m = /^discard an? (.*?) from your hand$/i.exec(s))) return { k: 'discard', n: 1, f: cardFilter(m[1]) }
  if ((m = /^place (\d+) cards? from your hand at the bottom of your deck$/i.exec(s))) return { k: 'handToDeckBottom', n: N(m[1]), f: {} }
  if ((m = /^rest (\d+) Cookies? in your battle area$/i.exec(s))) return { k: 'restCookies', n: N(m[1]), f: {} }
  if ((m = /^select (\d+) (.*?) from your trash and place them on the bottom of your deck in any order$/i.exec(s))) return { k: 'recycle', n: N(m[1]), f: cardFilter(m[2]), bottom: true }
  if ((m = /^select (\d+) (.*?) from your battle area and return them to the bottom of your deck$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2]), to: 'bottom' }
  if ((m = /^place (\d+) cards? from the top of 1 of your (.*?Cookie)s' HP into (?:the|your) trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^return up to (\d+) (.*?) from your battle area to your hand$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2]), to: 'hand', upto: true }
  if ((m = /^place (\d+) cards? from the top of your other Cookie's HP into (?:the|your) trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]), other: true }
  if ((m = /^return (\d+) cards? from the top of this Cookie's HP to your hand$/i.exec(s))) return { k: 'hpTopToHand', n: N(m[1]) }
  if ((m = /^rest up to (\d+) cards? in your support area$/i.exec(s))) return { k: 'restSupport', n: N(m[1]) }
  if ((m = /^discard (\d+) (.*?)(?: from your hand)?$/i.exec(s))) return { k: 'discard', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^place (\d+) (.*?) from your support area in(?:to)? (?:the|your) trash$/i.exec(s))) return { k: 'trashSupport', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^return (\d+) (.*?) from your support area to your hand$/i.exec(s))) return { k: 'bounceSupport', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^place (\d+) cards? from the top of this Cookie's HP(?: card)? into (?:the|your) trash$/i.exec(s))) return { k: 'hpTop', n: N(m[1]) }
  if ((m = /^place (\d+) cards? from the top of your deck into (?:the|your) trash$/i.exec(s))) return { k: 'mill', n: N(m[1]) }
  if (/^place this (cookie|card) in (the|your) trash$/i.test(s)) return { k: 'trashThis' }
  if ((m = /^place (\d+) (.*?) from your hand into (?:the|your) break area$/i.exec(s))) return { k: 'handToBreak', n: N(m[1]), f: cardFilter(m[2]) }
  if (/^place this Cookie from the break area into the trash$/i.test(s)) return { k: 'brkThisToTrash' }
  if ((m = /^return (\d+) (.*?) from your trash to your deck and shuffle it$/i.exec(s))) return { k: 'recycle', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^select (\d+) (.*?) from your trash(.*?); return them to your deck and shuffle it$/i.exec(s))) return { k: 'recycle', n: N(m[1]), f: cardFilter(m[2] + m[3]) }
  if ((m = /^return (\d+) (.*?) from your trash (that do not have FLIP) to your deck and shuffle it$/i.exec(s))) return { k: 'recycle', n: N(m[1]), f: cardFilter(m[2] + ' ' + m[3]) }
  if ((m = /^place (\d+) cards? from the top of (?:one of )?your (.*?Cookie)'s HP(?: in your battle area)? into (?:the|your) trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]), f: cardFilter(m[2]) }
  if (/^place this Cookie on the bottom of (your|the) deck$/i.test(s)) return { k: 'thisToDeckBottom' }
  if (/^make this Cookie faint$/i.test(s)) return { k: 'faintThis' }
  if (/^place this Cookie in your break area$/i.test(s)) return { k: 'thisToBreak' }
  if (/^discard your entire hand$/i.test(s)) return { k: 'discardAll' }
  if ((m = /^place (\d+) of your Cookies' HP cards in (?:the|your) trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]) }
  if ((m = /^place (\d+) (.*?) from your battle area in(?:to)? (?:the|your) trash$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2].replace(/\bof your\b|\bother\b/g, ' ')), to: 'trash', other: /\bother\b/.test(m[2]) }
  if ((m = /^place (\d+) (.*?) from your battle area on the bottom of your deck$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2].replace(/\bof your\b|\bother\b/g, ' ')), to: 'bottom', other: /\bother\b/.test(m[2]) }
  if ((m = /^return (\d+) (.*?) from your battle area to your hand$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2].replace(/\bof your\b|\bother\b/g, ' ')), to: 'hand', other: /\bother\b/.test(m[2]) }
  if ((m = /^make (\d+) of your (.*?)Cookies faint$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2] + 'Cookie'), to: 'faint' }
  if ((m = /^place (\d+) cards? from the top of 1 of your Cookies' HP into (?:the|your) trash$/i.exec(s))) return { k: 'hpTopAny', n: N(m[1]) }
  // BS13 wordings, tried only after everything above.
  if ((m = /^place (\d+) of your (.*?Cookies?.*?) in (?:the|your) trash$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2]), to: 'trash' }
  if ((m = /^place (\d+) (.*?Cookie.*?) in your battle area(,? that has been played by an effect during this turn,?)? in(?:to)? (?:the|your) trash$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: { ...cardFilter(m[2]), ...(m[3] ? { fxPlayed: true } : {}) }, to: 'trash' }
  if ((m = /^place (\d+) (.*?Cookie.*?) in your battle area on the bottom of your deck$/i.exec(s))) return { k: 'ownCookie', n: N(m[1]), f: cardFilter(m[2]), to: 'bottom' }
  return miss(`cost: ${src}`)
}

function cond(src: string): Cond {
  const s = src.trim().replace(/ (and|or),? (?:if,? )?(during this turn,)/i, ' $1 $2').replace(/^(.+?), (during this turn, .*)$/i, '$1 and $2').replace(/, and /g, ' and ').replace(/, or if /g, ' or ')
  let m: RegExpExecArray | null
  // "A and B" only when both halves are conditions on their own.
  if ((m = /^(?:if, )?during this turn, (.*)$/i.exec(s))) {
    const h = m[1]
    let n: RegExpExecArray | null
    if (/^an Item card was activated$/.test(h)) return { k: 'seen', key: 'item', n: 1 }
    if (/^this Cookie has been played by an effect$/.test(h)) return { k: 'fxPlayed' }
    if ((n = /^you (?:have )?discarded (?:(\d+) cards or more|cards) (?:from your hand )?by your Cookie's effect$/.exec(h))) return { k: 'seen', key: 'discFx', n: n[1] ? N(n[1]) : 1 }
    if (/^your opponent has discarded a card from their hand by your effect$/.test(h)) return { k: 'seen', key: 'oppDisc', n: 1 }
    if (/^your opponent's Cookie fainted from this Cookie's attack or effect$/.test(h)) return { k: 'slewAny' }
    if (/^a card has been placed in your opponent's support area$/.test(h)) return { k: 'oppSupIn' }
    if (/^you played a Cookie via Special Play$/.test(h)) return { k: 'seen', key: 'special', n: 1 }
    if ((n = /^(\d+) cards? or more (?:were|have been) placed from your support area into your trash$/.exec(h))) return { k: 'seen', key: 'supTrashed', n: N(n[1]) }
    if (/^an \[Arena\] Cookie has been placed in your break area$/.test(h)) return { k: 'turn', what: 'arenaBroke' }
    if (/^any of your Cookies gained HP$/.test(h)) return { k: 'turn', what: 'healed' }
    if (/^your opponent's Cookie fainted$/.test(h)) return { k: 'turn', what: 'oppFainted' }
    if (/^your Cookie fainted$/.test(h)) return { k: 'turn', what: 'youFainted' }
    if ((n = /^an? (?:LV\.(\d+) )?Cookie (?:was|has been) played from your (trash|break area|support area)$/.exec(h))) return { k: 'seen', key: `from:${n[2] === 'trash' ? 'trash' : n[2] === 'break area' ? 'brk' : 'support'}${n[1] ? ':' + n[1] : ''}`, n: 1 }
    // About this Cookie only (Herb Cookie BS12-055), not any Cookie of yours.
    if (/^this Cookie has been played from your support area$/.test(h)) return { k: 'seen', key: 'self:support', n: 1 }
    if ((n = /^(\d+) or more cards in your support area were placed in your trash$/.exec(h))) return { k: 'seen', key: 'supTrashed', n: N(n[1]) }
    if ((n = /^(\d+) or more of your (.*?Cookies) fainted$/.exec(h))) return { k: 'turnFaintedF', n: N(n[1]), f: cardFilter(n[2]) }
  }
  // Looks back over the turn, written at the end instead of the front.
  if ((m = /^(this Cookie has been played by an effect|your opponent has discarded a card from their hand by your effect) during this turn$/.exec(s))) return cond('during this turn, ' + m[1])
  if (/^this Cookie has been played by an effect$/.test(s)) return { k: 'fxPlayed' }
  if ((m = /^this Cookie has (\d+) or more face-up HP cards$/.exec(s))) return { k: 'faceUp', scope: 'this', n: N(m[1]) }
  if (/^your Cookies have a face-up HP card$/.test(s)) return { k: 'faceUp', scope: 'total', n: 1 }
  if ((m = /^your Cookies have (\d+) or more face-up HP cards$/.exec(s))) return { k: 'faceUp', scope: 'total', n: N(m[1]) }
  if ((m = /^your Cookie has (\d+) or more face-up HP cards$/.exec(s))) return { k: 'faceUp', scope: 'any', n: N(m[1]) }
  if (/^all of that Cookie's HP cards are face-up$/.test(s)) return { k: 'faceUp', scope: 'thatAll', n: 1 }
  if ((m = /^that Cookie is LV\.(\d+)$/.exec(s))) return { k: 'selHas', f: { lv: ['=', N(m[1])] } }
  if ((m = /^your opponent's LV\.(\d+) Cookie fainted during this turn$/.exec(s))) return { k: 'oppFaintedF', f: { lv: ['=', N(m[1])] } }
  if ((m = /^there are (\d+) cards or more that have FLIP in your( opponent's)? support area$/.exec(s))) return { k: 'count', who: m[2] ? 'opp' : 'you', zone: 'support', f: { flip: true }, op: '>=', n: N(m[1]) }
  if ((m = /^the total number of cards that have FLIP in both players' support areas is (\d+) or more$/.exec(s))) return { k: 'flipBoth', n: N(m[1]) }
  if ((m = /^there is no (LV\.\d+ Cookie) in your battle area$/.exec(s))) return { k: 'not', c: { k: 'has', who: 'you', other: false, f: target(m[1]).f } }
  if ((m = /^there is a Cookie in your battle area, that has been played by an effect during this turn$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { fxPlayed: true } }
  if ((m = /^there is a Cookie that is LV\.(\d+) or higher or a Cookie that has Special Play in your battle area$/.exec(s))) return { k: 'or', a: { k: 'has', who: 'you', other: false, f: { lv: ['>=', N(m[1])] } }, b: { k: 'has', who: 'you', other: false, f: { special: true } } }
  if ((m = /^your support area contains (\d+) or more active cards$/.exec(s)) || (m = /^there are (\d+) active cards or more in your support area$/.exec(s))) return { k: 'count', who: 'you', zone: 'support', f: {}, op: '>=', n: N(m[1]), active: true }
  if ((m = /^there is an? ((?:(?! or | in your ).)*?) in your support area$/.exec(s))) return { k: 'count', who: 'you', zone: 'support', f: cardFilter(m[1]), op: '>=', n: 1 }
  // "A and B" only when both halves are conditions on their own.
  const and = /^(.*?) and (there (?:is|are) .*)$/.exec(s)
  if (and) { try { return { k: 'and', a: cond(and[1]), b: cond(and[2]) } } catch (e) { if (!(e instanceof Miss)) throw e } }
  if ((m = /^your( opponent's)? break area is LV\.(\d+) or (higher|lower)$/.exec(s))) return { k: 'breakLv', who: m[1] ? 'opp' : 'you', op: cmp(m[3]) as '>=' | '<=', n: N(m[2]) }
  if (/^all cards in your opponent's support area are rested$/.test(s)) return { k: 'oppAllRested' }
  if (/^your Cookie has an opponent's card as HP$/.test(s)) return { k: 'stolenHp' }
  if ((m = /^that Cookie's remaining HP is (\d+)$/.exec(s))) return { k: 'thatHp', n: N(m[1]) }
  if (/^all cards in your support area are rested$/.test(s)) return { k: 'youAllRested' }
  if (/^today is your birthday$/.test(s)) return { k: 'never' }
  if ((m = /^your battle area and support area contain (\d+) different \[Ancient\] Cookies and \1 different \[Soul Jam\] cards$/.exec(s))) return { k: 'heroes', n: N(m[1]) }
  if ((m = /^1 of your opponent's Cookies attacks more than (\d+) damage$/.exec(s))) return { k: 'bigAttack', n: N(m[1]) }
  if ((m = /^an? (.*?) was among the placed cards$/.exec(s))) return { k: 'shownHas', f: cardFilter(m[1]) }
  if ((m = /^that card is an? (.*?)$/.exec(s))) return { k: 'shownHas', f: cardFilter(m[1]) }
  if ((m = /^\[([^\]]+)\] was played by this effect$/.exec(s))) return { k: 'shownHas', f: { name: m[1] } }
  if ((m = /^a selected Cookie is LV\.(\d+)$/.exec(s))) return { k: 'selHas', f: { lv: ['=', N(m[1])] } }
  if ((m = /^there are (\d+) rested cards or more in your support area$/.exec(s))) return { k: 'count', who: 'you', zone: 'support', f: {}, op: '>=', n: N(m[1]), restedOnly: true }
  if ((m = /^there are (\d+) or more (.*?) with different names in your trash$/.exec(s))) return { k: 'kindsIn', zone: 'trash', f: cardFilter(m[2]), n: N(m[1]) }
  if ((m = /^you refreshed (\d+) or more times during this game$/.exec(s))) return { k: 'refreshes', n: N(m[1]) }
  if ((m = /^there are (\d+) rested Cookies or more in the battle area$/.exec(s))) return { k: 'restedCookies', n: N(m[1]) }
  if (/^during this turn, a Cookie from your battle area was placed on the top or bottom of your deck$/i.test(s)) return { k: 'seen', key: 'decked', n: 1 }
  if (/^during this turn, this Cookie's HP was reduced$/i.test(s)) return { k: 'lostHp' }
  if (/^this Cookie's HP reached 0$/.test(s)) return { k: 'selfGone' }
  if ((m = /^an? LV\.(\d+) \[([^\]]+)\] is in your battle area$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { name: m[2], lv: ['=', N(m[1])] } }
  if ((m = /^there is (\d+) (.*?) or (less|more) in your( opponent's)? break area$/.exec(s))) return { k: 'count', who: m[4] ? 'opp' : 'you', zone: 'brk', f: cardFilter(m[2]), op: cmp(m[3]), n: N(m[1]) }
  if (/^the number of cards in your support area has decreased during this turn$/.test(s)) return { k: 'seen', key: 'supDown', n: 1 }
  if ((m = /^your break area is LV\.(\d+) or higher$/i.exec(s)) && /Break Area/.test(s)) return { k: 'breakLv', who: 'you', op: '>=', n: N(m[1]) }
  if ((m = /^the attacked Cookie is LV\.(\d+) or (lower|higher)$/.exec(s))) return { k: 'battleLv', n: N(m[1]), op: cmp(m[2]) as '>=' | '<=' }
  if ((m = /^the attacked Cookie's remaining HP is (\d+) or (more|less)$/.exec(s))) return { k: 'battleHp', n: N(m[1]), op: cmp(m[2]) as '>=' | '<=' }
  if ((m = /^your battle area contains (\d+) (.*?Cookies)$/.exec(s))) return { k: 'cookies', who: 'you', f: target(m[2]).f, n: N(m[1]) }
  if ((m = /^your trash contains (\d+) cards or more that have FLIP$/.exec(s))) return { k: 'count', who: 'you', zone: 'trash', f: { flip: true }, op: '>=', n: N(m[1]) }
  if ((m = /^there is (\d+) Cookie in your battle area$/.exec(s))) return { k: 'cookies', who: 'you', f: {}, n: N(m[1]), exact: true }
  if ((m = /^one of your (.*?Cookies) has (\d+) HP remaining$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { ...target(m[1]).f, hp: ['=', N(m[2])] } }
  if (/^your opponent's Cookie fainted from this Cookie's attack$/.test(s)) return { k: 'killed' }
  if (/^your break area LV\. is higher than your opponent's$/.test(s)) return { k: 'brkHigher', by: 1 }
  if ((m = /^there are (\d+) cards or more in both players' trash$/.exec(s))) return { k: 'and', a: { k: 'trash', who: 'you', op: '>=', n: N(m[1]) }, b: { k: 'trash', who: 'opp', op: '>=', n: N(m[1]) } }
  if ((m = /^this Cookie's HP is less than (\d+)$/.exec(s))) return { k: 'thisHp', op: '<=', n: N(m[1]) - 1 }
  if ((m = /^there is an? (.*?) in either player's battle area$/.exec(s))) { const f = target(m[1]).f; return { k: 'cookies', who: 'any', f, n: 1 } }
  if ((m = /^there are no (.*?) in your opponent's battle area$/.exec(s))) return { k: 'not', c: { k: 'cookies', who: 'opp', f: target(m[1]).f, n: 1 } }
  if ((m = /^there are (\d+) Cookies or more that have \[Blocker\] in your (trash|break area)$/.exec(s))) return { k: 'count', who: 'you', zone: m[2] === 'trash' ? 'trash' : 'brk', f: { type: 'Cookie', blocker: true }, op: '>=', n: N(m[1]) }
  if (/^a Cookie has more remaining HP than its original HP$/.test(s)) return { k: 'overHp' }
  if ((m = /^the total LV\. sum of the Cookies in your battle area is (\d+) or higher$/.exec(s))) return { k: 'lvSum', n: N(m[1]) }
  if ((m = /^you have (\d+) different kinds of \[([^\]]+)\] cards in your battle area and (\d+) different kinds of \[\2\] cards in your support area$/.exec(s))) return { k: 'kinds', name: m[2], battle: N(m[1]), support: N(m[3]) }
  if ((m = /^your (.*?Cookie) fainted during your opponent's previous turn$/.exec(s))) return { k: 'prevFainted', n: 1, f: cardFilter(m[1]) }
  if ((m = /^there is an? \[([^\]]+)\] or \[([^\]]+)\] in your battle area$/.exec(s))) return { k: 'or', a: { k: 'has', who: 'you', other: false, f: { name: m[1] } }, b: { k: 'has', who: 'you', other: false, f: { name: m[2] } } }
  if (/^the number of cards in both support areas match$/.test(s)) return { k: 'supportVs', op: '=' }
  if (/^the number of cards in your support area is the same or less than your opponent's support area$/.test(s)) return { k: 'supportVs', op: '<=' }
  if (/^during this turn, this Cookie has been set as active by an effect$/i.test(s)) return { k: 'woke' }
  if (/^during this turn, HP has been added to your Cookie$/i.test(s)) return { k: 'turn', what: 'healed' }
  if (/^during this turn, your \[Arena\] Cookie has dealt effect damage$/i.test(s)) return { k: 'seen', key: 'arenaFx', n: 1 }
  if ((m = /^\[([^\]]+)\] or \[([^\]]+)\] (?:is|are) in your battle area$/.exec(s))) return { k: 'or', a: { k: 'has', who: 'you', other: false, f: { name: m[1] } }, b: { k: 'has', who: 'you', other: false, f: { name: m[2] } } }
  if ((m = /^\[([^\]]+)\] is in your battle area or (?:your )?(trash|support area|break area)$/.exec(s))) return { k: 'or', a: { k: 'has', who: 'you', other: false, f: { name: m[1] } }, b: { k: 'count', who: 'you', zone: m[2] === 'trash' ? 'trash' : m[2] === 'break area' ? 'brk' : 'support', f: { name: m[1] }, op: '>=', n: 1 } }
  if ((m = /^there are (\d+) (.*?Cookies.*?) in your( opponent's)? battle area$/.exec(s))) return { k: 'cookies', who: m[3] ? 'opp' : 'you', f: target(m[2]).f, n: N(m[1]) }
  if ((m = /^your break area contains (\d+) (.*?) or more$/.exec(s))) return { k: 'count', who: 'you', zone: 'brk', f: cardFilter(m[2]), op: '>=', n: N(m[1]) }
  if ((m = /^there (?:is|are) (\d+) cards? or (less|more) in your( opponent's)? (hand|support area|trash)$/.exec(s))) {
    return { k: m[4] === 'hand' ? 'hand' : m[4] === 'trash' ? 'trash' : 'support', who: m[3] ? 'opp' : 'you', op: cmp(m[2]) as '>=' | '<=', n: N(m[1]) }
  }
  if ((m = /^there is (\d+) less cards? in your support area than your opponent's support area$/.exec(s))) return { k: 'supportLess', by: N(m[1]), exact: true }
  if (/^there are less cards in your support area than your opponent's support area$/.test(s)) return { k: 'supportLess', by: 1 }
  if ((m = /^your support area has (\d+) or more cards less than your opponent's support area$/.exec(s))) return { k: 'supportLess', by: N(m[1]) }
  if (/^you refreshed during this game$/.test(s)) return { k: 'refreshed' }
  if (/^activated during your turn$/.test(s)) return { k: 'myTurn' }
  if (/^you (?:did|do)$/.test(s)) return { k: 'did' }
  if ((m = /^your( opponent's)? break area is LV\.(\d+)$/.exec(s))) return { k: 'and', a: { k: 'breakLv', who: m[1] ? 'opp' : 'you', op: '>=', n: N(m[2]) }, b: { k: 'breakLv', who: m[1] ? 'opp' : 'you', op: '<=', n: N(m[2]) } }
  if ((m = /^there is no other \[(Arena|Ancient|Beast|Dragon)\] Cookie in your battle area$/.exec(s))) return { k: 'not', c: { k: 'has', who: 'you', other: true, f: { tag: m[1] } } }
  if ((m = /^another \[(Arena|Ancient|Beast|Dragon)\] Cookie is in your battle area$/.exec(s))) return { k: 'has', who: 'you', other: true, f: { tag: m[1] } }
  if ((m = /^(\d+) or more of your (.*?Cookies) fainted during your opponent's previous turn$/.exec(s))) return { k: 'prevFainted', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^\[([^\]]+)\] is in your stage area$/.exec(s))) return { k: 'stage', name: m[1] }
  if ((m = /^during this turn, an \[Arena\] Cookie was placed from your battle area on the bottom of your deck$/.exec(s))) return { k: 'seen', key: 'bottomedArena', n: 1 }
  if ((m = /^this Cookie has (\d+) HP remaining$/.exec(s))) return { k: 'thisHp', op: '=', n: N(m[1]) }
  if ((m = /^there is no other \[([^\]]+)\] in your battle area$/.exec(s))) return { k: 'not', c: { k: 'has', who: 'you', other: true, f: { name: m[1] } } }
  if ((m = /^(.*?) or (there (?:is|are) .*)$/.exec(s))) return { k: 'or', a: cond(m[1]), b: cond(m[2]) }
  if ((m = /^your opponent has (\d+) Cookies in their battle area$/.exec(s))) return { k: 'oppCookies', n: N(m[1]) }
  if ((m = /^both players' break areas are LV\.(\d+) or higher and there are (\d+) cards or less in both players' hands$/.exec(s))) return { k: 'and', a: { k: 'and', a: { k: 'breakLv', who: 'you', op: '>=', n: N(m[1]) }, b: { k: 'breakLv', who: 'opp', op: '>=', n: N(m[1]) } }, b: { k: 'and', a: { k: 'hand', who: 'you', op: '<=', n: N(m[2]) }, b: { k: 'hand', who: 'opp', op: '<=', n: N(m[2]) } } }
  if ((m = /^another \[([^\]]+)\] is not in your battle area$/.exec(s))) return { k: 'not', c: { k: 'has', who: 'you', other: true, f: { name: m[1] } } }
  if ((m = /^a LV\.(\d+) \[([^\]]+)\] is in your battle area or break area$/.exec(s))) return { k: 'or', a: { k: 'has', who: 'you', other: false, f: { name: m[2], lv: ['=', N(m[1])] } }, b: { k: 'count', who: 'you', zone: 'brk', f: { name: m[2], lv: ['=', N(m[1])] }, op: '>=', n: 1 } }
  if ((m = /^(\d+) or more of your Cookies fainted this turn$/.exec(s))) return { k: 'turnFainted', n: N(m[1]) }
  if ((m = /^there are (\d+) cards or more in each player's trash$/.exec(s))) return { k: 'and', a: { k: 'trash', who: 'you', op: '>=', n: N(m[1]) }, b: { k: 'trash', who: 'opp', op: '>=', n: N(m[1]) } }
  if ((m = /^(.*?) and, during this turn, any of your Cookies gained HP$/.exec(s))) return { k: 'and', a: cond(m[1]), b: { k: 'turn', what: 'healed' } }
  if ((m = /^there is a Cookie that has Special Play in your battle area$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { special: true } }
  if (/^your break area(?:'s)? LV\. is higher than your opponent's break area LV\.$/.test(s)) return { k: 'brkHigher', by: 1 }
  if ((m = /^your break area's LV\. is (\d+) or more levels higher than your opponent's break area LV\.$/.exec(s))) return { k: 'brkHigher', by: N(m[1]) }
  if ((m = /^your( opponent's)? break area is LV\.(\d+) or above$/.exec(s))) return { k: 'breakLv', who: m[1] ? 'opp' : 'you', op: '>=', n: N(m[2]) }
  if ((m = /^the attacked Cookie is LV\.(\d+)$/.exec(s))) return { k: 'battleLv', n: N(m[1]) }
  if (/^your opponent's Cookie faints from this Cookie's attack$/.test(s)) return { k: 'killed' }
  const ZONE: Record<string, Zone> = { hand: 'hand', 'support area': 'support', trash: 'trash', 'break area': 'brk' }
  if ((m = /^you have (\d+) cards? or (less|more) in your (hand|trash)$/.exec(s))) return { k: 'count', who: 'you', zone: ZONE[m[3]], f: {}, op: cmp(m[2]), n: N(m[1]) }
  if ((m = /^your opponent has (\d+) cards? or (less|more) in their (hand|trash)$/.exec(s))) return { k: 'count', who: 'opp', zone: ZONE[m[3]], f: {}, op: cmp(m[2]), n: N(m[1]) }
  if ((m = /^your( opponent's)? (hand|support area|trash) contains (\d+)(?: or (more|less))? (.*?)(?: or (more|less))?$/.exec(s)) && (m[4] || m[6])) return { k: 'count', who: m[1] ? 'opp' : 'you', zone: ZONE[m[2]], f: cardFilter(m[5]), op: cmp(m[4] || m[6]), n: N(m[3]) }
  if ((m = /^there are (\d+) cards in your( opponent's)? (hand|support area|trash)$/.exec(s))) return { k: 'count', who: m[2] ? 'opp' : 'you', zone: ZONE[m[3]], f: {}, op: '=', n: N(m[1]) }
  if ((m = /^there are (\d+) (?:or (more|less) )?(.*?)(?: or (more|less))? in your( opponent's)? (hand|support area|trash|break area)$/.exec(s)) && (m[2] || m[4]) && m[3].trim() !== 'cards' && m[3].trim() !== 'card') return { k: 'count', who: m[5] ? 'opp' : 'you', zone: ZONE[m[6]], f: cardFilter(m[3]), op: cmp(m[2] || m[4]), n: N(m[1]) }
  if ((m = /^there is an? (.*?) in your break area$/.exec(s))) return { k: 'count', who: 'you', zone: 'brk', f: cardFilter(m[1]), op: '>=', n: 1 }
  if ((m = /^(another )?\[([^\]]+)\] is in your battle area$/.exec(s))) return { k: 'has', who: 'you', other: !!m[1], f: { name: m[2] } }
  if ((m = /^this Cookie has (\d+) or (less|more) HP remaining$/.exec(s))) return { k: 'thisHp', op: cmp(m[2]), n: N(m[1]) }
  if ((m = /^there are (\d+) or (less|more) cards in your( opponent's)? (hand|support area|trash)$/.exec(s))) return { k: 'count', who: m[3] ? 'opp' : 'you', zone: ZONE0[m[4]], f: {}, op: cmp(m[2]), n: N(m[1]) }
  if ((m = /^this Cookie's remaining HP is (\d+)(?: or (less|more))?$/.exec(s))) return { k: 'thisHp', op: cmp(m[2]), n: N(m[1]) }
  if ((m = /^there is (a|an|another) (.*?) in your( opponent's)? battle area$/.exec(s))) {
    const t = target(m[2])
    return { k: 'has', who: m[3] ? 'opp' : 'you', other: m[1] === 'another', f: t.f }
  }
  // Official FAQ (White Choco BS2-075): "if one of your opponent's Cookies is LV.1, deals 3 damage" needs the attacked Cookie to be LV.1.
  if ((m = /^one of your opponent's Cookies is LV\.(\d+)$/.exec(s))) return { k: 'battleLv', n: N(m[1]) }
  if ((m = /^one of your Cookies is LV\.(\d+)$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { lv: ['=', N(m[1])] } }
  if ((m = /^(?:the remaining HP of )?one of your Cookies(?:'s remaining HP)? is (\d+)$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { hp: ['=', N(m[1])] } }
  if ((m = /^(\d+) of your Cookies has (\d+) HP$/.exec(s))) return { k: 'has', who: 'you', other: false, f: { hp: ['=', N(m[2])] } }
  if (/^you started the game going second$/.test(s)) return { k: 'second' }
  // "A and B" / "A or B", when both halves are conditions on their own.
  for (const [word, kind] of [[' and ', 'and'], [' or ', 'or']] as const) {
    for (let i = s.indexOf(word); i >= 0; i = s.indexOf(word, i + 1)) {
      try { return { k: kind, a: cond(s.slice(0, i)), b: cond(s.slice(i + word.length).replace(/^if,? /, '')) } } catch (e) { if (!(e instanceof Miss)) throw e }
    }
  }
  return miss(`if: ${src}`)
}

const who = (s: string): Tgt | null =>
  /^th(at|ose) Cookies?$/i.test(s) ? 'that' : /^this Cookie$/i.test(s) ? 'this' : /^the (?:LV\.\d+ or higher )?Cookie (?:with this card attached for HP|that used this card as HP)$/i.test(s) ? 'attached' : null

/** One sentence, without its "Then," or "If ..., " opening. */
function act(src: string, attack: boolean): Step {
  const s = src.trim()
  let m: RegExpExecArray | null
  let t: Tgt | null
  if (/^Select 1 Cookie from each player\.$/i.test(s)) return { k: 'selectEach' }
  if (/^Select up to 1 of your opponent's stage cards\. Place that card in your opponent's trash\.$/i.test(s)) return { k: 'trashStage', n: 1 }
  if ((m = /^Select up to 1 (.*?Cookie) in your opponent's battle area or 1 stage card from either player's stage area\. Place that card on the bottom of its owner's deck\.$/i.exec(s))) return { k: 'cookieOrStage', f: target(m[1]).f, stage: 'either', to: 'bottom', upto: true }
  if ((m = /^Select (\d+) cards to keep in your support area and return the rest to your hand\.$/i.exec(s))) return { k: 'supportKeep', n: N(m[1]) }
  if ((m = /^(Th(?:at|ose) Cookies?|This Cookie) receives? (\d+) damage(?: each)?\.$/i.exec(s))) return { k: 'dmg', t: who(m[1])!, n: N(m[2]) }
  if ((m = /^Deals (\d+) damage to each of those Cookies\.$/i.exec(s))) return { k: 'dmg', t: 'that', n: N(m[1]) }
  if ((m = /^All of your opponent's Cookies receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'allOpp', n: N(m[1]) }
  if ((m = /^Deals? (\d+) damage to all of your opponent's Cookies\.$/i.exec(s))) return { k: 'dmg', t: 'allOpp', n: N(m[1]) }
  if ((m = /^Deals (\d+) damage to all Cookies other than this Cookie\.$/i.exec(s))) return { k: 'dmg', t: 'allOther', n: N(m[1]) }
  if ((m = /^All other Cookies receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'allOther', n: N(m[1]) }
  if (attack && (m = /^Deals (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'battle', n: N(m[1]) }
  if ((m = /^(.*?) gains? \+(\d+) HP\.$/i.exec(s)) && (t = who(m[1]))) { const lv = /^the LV\.(\d+) or higher Cookie/i.exec(m[1]); return lv ? { k: 'heal', t, n: N(m[2]), minLv: N(lv[1]) } : { k: 'heal', t, n: N(m[2]) } }
  if ((m = /^For each (\d+) levels your break area has reached, during this turn, this Cookie gains \+(\d+) attack damage\.$/i.exec(s))) return { k: 'atk', t: 'this', n: N(m[2]), dur: 'turn', perBrk: N(m[1]) }
  if ((m = /^That Cookie receives damage equal to the number of cards rested by this (?:card|effect)\.$/i.exec(s))) return { k: 'dmg', t: 'that', n: 0, byCount: true }
  if ((m = /^Set up to (\d+) (.*?) in your support area as rested\.$/i.exec(s))) return { k: 'restSupport', n: N(m[1]), f: cardFilter(m[2]) }
  if (/^View 1 card from the top of your deck and place it on the top or bottom of your deck\.$/i.test(s)) return { k: 'scry' }
  if (/^View all of that Cookie's HP cards and rearrange them in any order\.$/i.test(s)) return { k: 'hpArrange', t: 'that' }
  if ((m = /^Select (\d+) cards to keep in your support area and return the rest to your hand\.$/i.exec(s))) return { k: 'supportKeep', n: N(m[1]) }
  if ((m = /^Place up to (\d+) (.*?) from your support area to the top of this Cookie's HP\.$/i.exec(s))) return { k: 'supportToHp', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^Until the end of your opponent's turn, all of your Cookies receive -(\d+) damage from effects\.$/i.exec(s))) return { k: 'ward', what: 'fx', n: N(m[1]), f: {} }
  if ((m = /^Until the end of your opponent's turn, any time your (.*?) Cookie would receive (\d+) or more damage, the damage is reduced to (\d+)\.$/i.exec(s))) return { k: 'ward', what: 'cap', n: N(m[3]), min: N(m[2]), f: target(m[1] + ' Cookie').f }
  if ((m = /^Place (\d+) cards? from the top of your deck in(?:to)? your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested' }
  if ((m = /^Place (\d+) cards? from the top of the HP of all your opponent's Cookies with (\d+) or more remaining HP into your opponent's trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'allOpp', n: N(m[1]), upto: false, minHp: N(m[2]) }
  if ((m = /^Your opponent (?:must place|places|discards) (\d+) cards?(?: from their hand(?: in(?:to)? (?:the|their) trash)?)?\.$/i.exec(s))) return { k: 'oppDiscard', n: N(m[1]) }
  if ((m = /^Discard (\d+) random cards? from your opponent's hand\.$/i.exec(s))) return { k: 'oppRandomDiscard', n: N(m[1]) }
  if ((m = /^Turn (up to )?(\d+) of (that|this) Cookie's HP cards of your choice face-up\.$/i.exec(s))) return { k: 'hpUp', t: m[3].toLowerCase() === 'this' ? 'this' : 'that', n: N(m[2]), upto: !!m[1] }
  if ((m = /^Place up to (\d+) cards? that (?:has|have) FLIP from your opponent's trash in your opponent's support area as rested,? and place (?:\1|the same number of) rested cards? of the same color as the placed cards? from there into your opponent's trash\.$/i.exec(s))) return { k: 'flipSwap', n: N(m[1]) }
  // Without an attack, "Deals N damage" hits the Cookie just selected.
  if (!attack && (m = /^Deals (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'that', n: N(m[1]) }
  if (/^Return all cards from your trash to your deck and shuffle it\.$/i.test(s)) return { k: 'recycle', n: 999, f: {}, to: 'shuffle', all: true }
  if ((m = /^Set up to (\d+) (?:of )?cards? (?:from|in) your support area as active\.$/i.exec(s))) return { k: 'activeSupport', n: N(m[1]), upto: true }
  if ((m = /^(?:Place|Add) up to (\d+) cards? from your hand to the top of (that|this) Cookie's HP\.$/i.exec(s))) return { k: 'handToHp', n: N(m[1]), t: m[2].toLowerCase() === 'that' ? 'that' : 'this' }
  if ((m = /^Place (\d+) cards? from the top of that Cookie's HP on the bottom of (?:your opponent's|its owner's|the owner's|their) deck\.$/i.exec(s))) return { k: 'hpToDeck', n: N(m[1]), t: 'that' }
  if ((m = /^Rest (\d+) cards? in your opponent's support area\.$/i.exec(s))) return { k: 'oppSupport', n: N(m[1]), act: 'rest' }
  if ((m = /^Deals (\d+) damage to 1 of the Cookies and (\d+) damage to the other\.$/i.exec(s))) return { k: 'splitDmg', a: N(m[1]), b: N(m[2]) }
  if (/^During this turn, that Cookie's HP-attached FLIP effects? cannot be activated\.$/i.test(s)) return { k: 'noFlip', t: 'that' }
  if ((m = /^Place up to (\d+) cards? from the top of either player's deck into the trash\.$/i.exec(s))) return { k: 'eitherMill', n: N(m[1]) }
  if ((m = /^Place (\d+) Cookies? from your opponent's break area into the trash\.$/i.exec(s))) return { k: 'oppBrkToTrash', n: N(m[1]) }
  if (/^Rest this Cookie\.$/i.test(s)) return { k: 'rest', t: 'this' }
  if ((m = /^Reveal up to 1 \[([^\]]+)\] from your Extra Deck\. Activate that Cookie's attack effect\.$/i.exec(s))) return { k: 'extraAtkFx', name: m[1] }
  if ((m = /^Place 1 \[([^\]]+)\] from your Extra Deck into your trash\. Activate that Cookie's \[On Play\] or \[Activate\]\.$/i.exec(s))) return { k: 'extraUse', name: m[1] }
  if ((m = /^Play \[([^\]]+)\] from your Extra Deck, ignoring its play requirements\.$/i.exec(s))) return { k: 'extraPlay', name: m[1] }
  if (/^You win the game\.$/i.test(s)) return { k: 'win' }
  if (/^Receive a happy birthday congratulation from your opponent\.$/i.test(s)) return { k: 'noop' }
  if ((m = /^During this turn, the LV\. of this Cookie in your battle area becomes (\d+)\.$/i.exec(s))) return { k: 'setLv', t: 'this', n: N(m[1]) }
  if ((m = /^Until the end of your opponent's next turn, that Cookie's \[Activate\] cannot be activated unless your opponent discards (\d+) cards? from their hand\.$/i.exec(s))) return { k: 'skillPrice', t: 'that', n: N(m[1]) }
  if ((m = /^Select (.*?) from your (break area|hand) until their total LV\. sum reaches LV\.(\d+)\. (Return those Cookies to your hand|Place those Cookies in your break area)\.$/i.exec(s))) return { k: 'sumPick', zone: m[2] === 'hand' ? 'hand' : 'brk', f: { ...cardFilter(m[1]), type: 'Cookie' }, sum: N(m[3]), to: /hand/.test(m[4]) ? 'hand' : 'brk' }
  if (/^Place this Cookie into your break area\.$/i.test(s)) return { k: 'toBreak', t: 'this' }
  if ((m = /^During this turn, your opponent's Cookies' \[On Play\] become "<\[N\]> (.*?)"\.$/i.exec(s))) return { k: 'onPlaySwap', steps: steps(m[1] + '.', false), text: m[1] }
  if (/^Select up to 1 of your opponent's Equipped \[Soul Jam\]\. Place that card on top of the Equipped Cookie's HP\.$/i.test(s)) return { k: 'unequip' }
  if ((m = /^Select up to 1 Cookie in your opponent's battle area that is (\d+) LV\. higher than that Cookie\.$/i.exec(s))) return { k: 'selectLvAbove', by: N(m[1]) }
  if (/^Place the selected Cookie in your opponent's break area\.$/i.test(s)) return { k: 'toBreak', t: 'that' }
  if ((m = /^Play up to (\d+) (.*?) with a different card number than the Cookie placed in your break area\.$/i.exec(s))) return { k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) }, from: 'brk', diffShown: true }
  if ((m = /^Discard any number of (.*?) from your hand\.$/i.exec(s))) return { k: 'discardAny', f: cardFilter(m[1]) }
  if (/^Draw as many cards from your deck as you discarded\.$/i.test(s)) return { k: 'draw', n: 0, upto: false, byCount: true }
  if ((m = /^Select any number of (.*?) in your support area\. Return those cards to your hand\.$/i.exec(s))) return { k: 'supportOut', n: 99, to: 'hand', f: cardFilter(m[1]), upto: true }
  if ((m = /^Place up to (\d+) Cookies? with the same LV\. as that Cookie from your break area into your trash\.$/i.exec(s))) return { k: 'brkToTrash', n: N(m[1]), f: { type: 'Cookie' }, sameLvShown: true }
  if ((m = /^Select (\d+) Cookies in your break area with a total LV\. sum of (\d+) or lower\. Return those Cookies to your hand\.$/i.exec(s))) return { k: 'brkPick', n: N(m[1]), max: N(m[2]) }
  if (/^Reveal up to 1 card from the bottom of your deck\. If that card is a Cookie, place that card on the top of your deck\. If it is non-Cookie card, add that card to your hand\.$/i.test(s)) return { k: 'bottomSort' }
  if ((m = /^View (\d+) cards? from the top of your deck and play up to (\d+) (.*?)\.$/i.exec(s))) return { k: 'dig', n: N(m[1]), take: N(m[2]), f: { type: 'Cookie', ...cardFilter(m[3]) }, to: 'play' }
  if ((m = /^View (\d+) cards? from the top of your deck and select up to (\d+) (.*?) from the viewed cards\. Play that Cookie with \+(\d+) HP\.$/i.exec(s))) return { k: 'dig', n: N(m[1]), take: N(m[2]), f: { type: 'Cookie', ...cardFilter(m[3]) }, to: 'play', plusHp: N(m[4]) }
  if (/^Place this card in the trash\.$/i.test(s)) return { k: 'stageToTrash' }
  if (/^Place this card in your break area\.$/i.test(s)) return { k: 'selfTrashToBreak' }
  if ((m = /^Discard 1 (.*?) from your hand or place 1 card from the top of this Cookie's HP into your trash\.$/i.exec(s))) return { k: 'payEither', f: cardFilter(m[1]) }
  if ((m = /^Until the end of your next turn, that Cookie gains \+(\d+) attack damage\.$/i.exec(s))) return { k: 'atkUntilMyNext', t: 'that', n: N(m[1]) }
  if ((m = /^Until the end of your opponent's next turn, that Cookie cannot attack unless your opponent discards (\d+) cards? from their hand\.$/i.exec(s))) return { k: 'attackPrice', t: 'that', n: N(m[1]) }
  if (/^During this turn, that Cookie's attack costs are all changed to \[N\]\.$/i.test(s)) return { k: 'costAnyTurn', t: 'that' }
  if ((m = /^Reveal up to (\d+) cards from the top of your deck, place up to (\d+) of them in your support area as active, and place the rest in your support area as rested\.$/i.exec(s))) return { k: 'deckSplit', n: N(m[1]), active: N(m[2]) }
  if ((m = /^Place the same number of (.*?) from your hand into your support area as (rested|active)\.$/i.exec(s))) return { k: 'handToSupport', n: 0, rested: m[2] === 'rested', f: cardFilter(m[1]), must: true, byCount: true }
  if ((m = /^Place (\d+) (.*?) from your hand face-up on the top of that Cookie's HP\.$/i.exec(s))) return { k: 'handToHp', n: N(m[1]), t: 'that', f: cardFilter(m[2]), up: true, must: true }
  if (/^Play that Cookie\.$/i.test(s)) return { k: 'playShown' }
  if ((m = /^Take the top card from your deck and place it in your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: 1, rested: m[1] === 'rested' }
  if ((m = /^Place (\d+) cards? from your hand in your support area as (rested|active)\.$/i.exec(s))) return { k: 'handToSupport', n: N(m[1]), rested: m[2] === 'rested', must: true }
  if ((m = /^Draw up to (\d+) cards? from the top of your deck and place it in your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested', upto: true }
  if ((m = /^Place (?:either )?1 of your opponent's (.*?Cookies.*?) from their battle area or 1 stage card from their stage area into the trash\.$/i.exec(s))) return { k: 'cookieOrStage', f: target(m[1]).f, stage: 'opp', to: 'trash' }
  if ((m = /^Select up to 1 (.*?Cookie) in your opponent's battle area or 1 stage card from either player's stage area\. Place that card on the bottom of its owner's deck\.$/i.exec(s))) return { k: 'cookieOrStage', f: target(m[1]).f, stage: 'either', to: 'bottom', upto: true }
  if (/^Select up to 1 of your opponent's stage cards\. Place that card in your opponent's trash\.$/i.test(s)) return { k: 'trashStage', n: 1 }
  if ((m = /^Place (\d+) of their attached HP cards in your support area as (rested|active)\.$/i.exec(s))) return { k: 'hpToSupport', t: 'that', n: N(m[1]), rested: m[2] === 'rested' }
  if ((m = /^During this turn, your opponent cannot activate \[On Play\](?: for Cookies that are LV\.(\d+) or higher)?\.$/i.exec(s))) return { k: 'noOnPlay', lv: m[1] ? N(m[1]) : 0 }
  if (/^Place this card at the bottom of your deck\.$/i.test(s)) return { k: 'stageToBottom' }
  if ((m = /^Place all (.*?Cookies) (?:from|in) both battle areas (into the trash|on the bottom of each deck)\.$/i.exec(s))) return { k: 'massMove', f: target(m[1]).f, to: /trash/.test(m[2]) ? 'trash' : 'bottom' }
  if (/^That Cookie cannot attack (?:until the start of the next turn|during the next turn)\.$/i.test(s)) return { k: 'noAttack', t: 'that' }
  if ((m = /^Gain \+(\d+) HP\.$/i.exec(s))) return { k: 'heal', t: 'this', n: N(m[1]) }
  if ((m = /^During this turn, that Cookie gains \+(\d+) attack damage for every (\d+) (.*?) in your break area\.$/i.exec(s))) return { k: 'atk', t: 'that', n: N(m[1]), dur: 'turn', per: cardFilter(m[3]), every: N(m[2]) }
  if ((m = /^During this turn, that Cookie gains \+(\d+) attack damage for each (.*?) in your break area\.$/i.exec(s))) return { k: 'atk', t: 'that', n: N(m[1]), dur: 'turn', per: cardFilter(m[2]) }
  if ((m = /^For every (\d+) (.*?) in your break area, this Cookie gains \+(\d+) HP\.$/i.exec(s))) return { k: 'heal', t: 'this', n: N(m[3]), per: cardFilter(m[2]), every: N(m[1]) }
  if ((m = /^Place (\d+) (.*?) from your hand into your break area\.$/i.exec(s))) return { k: 'handToBreak', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^Draw up to (\d+) cards? for each of your opponent's Cookies that fainted during this turn\.$/i.exec(s))) return { k: 'draw', n: N(m[1]), upto: true, perFaint: true }
  if ((m = /^Draw up to (\d+) cards? from your deck for each (.*?) in either battle area\.$/i.exec(s))) return { k: 'draw', n: N(m[1]), upto: true, perCookies: target(m[2]).f }
  if (/^Draw the same number of cards you returned to your deck\.$/i.test(s)) return { k: 'draw', n: 0, upto: false, byCount: true }
  if ((m = /^Your opponent draws (up to )?(\d+) cards? from their deck\.$/i.exec(s))) return { k: 'oppDraw', n: N(m[2]), ...(m[1] ? { upto: true } : {}) }
  if ((m = /^Take (\d+) cards? from the top of that Cookie's HP and place it to the top of this Cookie's HP\.$/i.exec(s))) return { k: 'hpMove', from: 'that', to: 'this', n: N(m[1]) }
  if ((m = /^Take (\d+) cards? from the top of this Cookie's HP and add it to the top of your other Cookie's HP\.$/i.exec(s))) return { k: 'hpMove', from: 'this', to: 'other', n: N(m[1]) }
  if ((m = /^Add up to (\d+) cards? from the top of 1 of your Cookie's HP to the top of your other Cookie's HP\.$/i.exec(s))) return { k: 'hpMove', from: 'choose', to: 'other', n: N(m[1]), upto: true }
  if ((m = /^During this turn, those Cookies gain \+(\d+) attack damage each\.$/i.exec(s))) return { k: 'atk', t: 'that', n: N(m[1]), dur: 'turn' }
  if (/^Select 1 Cookie from each player\.$/i.test(s)) return { k: 'selectEach' }
  if ((m = /^Choose (\d+) of your opponent's Cookies\.$/i.exec(s))) return { k: 'select', sel: { who: 'opp', other: false, n: N(m[1]), upto: false, f: {} } }
  if ((m = /^Choose (\d+) (.*?) from your trash and place them in your break area\.$/i.exec(s))) return { k: 'ownTrashToBreak', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) } }
  if (/^This Cookie takes no damage from effects until the start of the player's next turn\.$/i.test(s)) return { k: 'defFx', t: 'this', n: 99, oppTurn: true }
  if (/^Return all cards in your trash to your deck and shuffle it\.$/i.test(s)) return { k: 'recycle', n: 999, f: {}, to: 'shuffle', all: true }
  if (/^(?:Place|Return) the remaining cards at the bottom of your deck in any order\.$/i.test(s)) return { k: 'digRest', to: 'bottom' }
  if ((m = /^Add (\d+) cards? from the top of that Cookie's HP face-up to the bottom of (this|your) Cookie's HP\.$/i.exec(s))) return { k: 'hpSteal', n: N(m[1]), to: m[2].toLowerCase() === 'this' ? 'this' : 'yours' }
  if ((m = /^Add up to (\d+) cards? from your opponent's hand face-up to the bottom of this Cookie's HP\.$/i.exec(s))) return { k: 'handSteal', n: N(m[1]) }
  if (/^Place the revealed Cookie in your break area\.$/i.test(s)) return { k: 'shownToBreak' }
  if (/^Activate the discarded card's FLIP effect\.$/i.test(s)) return { k: 'shownFlip' }
  if ((m = /^It gains an additional \+(\d+) HP\.$/i.exec(s))) return { k: 'heal', t: 'that', n: N(m[1]) }
  if ((m = /^Play up to (\d+) (.*?) from your break area and set its HP to (\d+)\.$/i.exec(s))) return { k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) }, from: 'brk', setHp: N(m[3]) }
  if ((m = /^All (?:of )?your Cookies that have (\d+) or less HP gain \+(\d+) HP\.$/i.exec(s))) return { k: 'heal', t: 'allYou', n: N(m[2]), maxHp: N(m[1]) }
  if ((m = /^All your Cookies gain \+(\d+) HP\.$/i.exec(s))) return { k: 'heal', t: 'allYou', n: N(m[1]) }
  if ((m = /^Deals (\d+) damage to all Cookies\.$/i.exec(s))) return { k: 'dmg', t: 'all', n: N(m[1]) }
  if ((m = /^All Cookies with (\d+) or more HP remaining receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'all', n: N(m[2]), minHp: N(m[1]) }
  if ((m = /^Place (\d+) (.*?) from your trash into your support area as (rested|active)\.$/i.exec(s))) return { k: 'trashToSupport', n: N(m[1]), f: cardFilter(m[2]), rested: m[3] === 'rested', must: true }
  if ((m = /^Return (\d+) (.*?) from your (trash|break area) to your hand\.$/i.exec(s))) return { k: 'recover', n: N(m[1]), f: cardFilter(m[2]), from: m[3] === 'trash' ? 'trash' : 'brk', must: true }
  if ((m = /^Discard (\d+) cards? from your hand\.$/i.exec(s))) return { k: 'discard', n: N(m[1]) }
  if ((m = /^During this turn, (those Cookies|that Cookie) deals? \+(\d+) (?:attack )?damage\.$/i.exec(s))) return { k: 'atk', t: 'that', n: N(m[2]), dur: 'turn' }
  if ((m = /^Return (\d+) cards? from the top of this Cookie's HP to your hand\.$/i.exec(s))) return { k: 'hpToHand', t: 'this', n: N(m[1]), upto: false }
  if (/^Place that Cookie in (?:your|the owner's|its owner's) break area\.$/i.test(s)) return { k: 'toBreak', t: 'that' }
  if (/^Place this Cookie in the break area\.$/i.test(s)) return { k: 'toBreak', t: 'this' }
  if ((m = /^Place (\d+) cards? from the top of this Cookie's HP cards into (?:the|your) trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'this', n: N(m[1]), upto: false }
  if (/^During this turn, (?:those Cookies' HP-attached FLIP effects|the FLIP effects of that Cookie's HP cards) cannot be activated\.$/i.test(s)) return { k: 'noFlip', t: 'that' }
  if ((m = /^Place up to (\d+) random cards? from your opponent's hand into the(?:ir)? trash\.$/i.exec(s))) return { k: 'oppRandomDiscard', n: N(m[1]) }
  if ((m = /^Place (\d+) cards? from the top of that Cookie's HP in the trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'that', n: N(m[1]), upto: false }
  if ((m = /^Place up to (\d+) of that Cookie's top HP cards? in the trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'that', n: N(m[1]), upto: true }
  if ((m = /^Place the top (\d+) HP cards? of each of your opponent's Cookies into the trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'allOpp', n: N(m[1]), upto: false }
  if ((m = /^Your opponent must place (\d+) cards? from their hand on the bottom of their deck\.$/i.exec(s))) return { k: 'oppHandToBottom', n: N(m[1]) }
  if (/^Place that Cookie on the bottom of your opponent's deck\.$/i.test(s)) return { k: 'toDeckBottom', t: 'that' }
  if ((m = /^Both players place the top (\d+) cards from their decks into the trash\.$/i.exec(s))) return { k: 'millBoth', n: N(m[1]) }
  if (/^Return that Cookie to your opponent's hand\.$/i.test(s)) return { k: 'bounce', t: 'that' }
  if ((m = /^Draw up to (\d+) cards? from your deck for each (.*?) in your break area\.$/i.exec(s))) return { k: 'draw', n: N(m[1]), upto: true, per: cardFilter(m[2]) }
  if ((m = /^Place up to (\d+) of your opponent's stages in the trash\.$/i.exec(s))) return { k: 'trashStage', n: N(m[1]) }
  if ((m = /^Set up to (\d+) (.*?) from your support area as active\.$/i.exec(s))) return { k: 'activeSupport', n: N(m[1]), upto: true, f: cardFilter(m[2]) }
  if ((m = /^Place up to (\d+) (.*?) from your hand in your support area as (rested|active)\.$/i.exec(s))) return { k: 'handToSupport', n: N(m[1]), rested: m[3] === 'rested', f: cardFilter(m[2]) }
  if ((m = /^Your opponent places (\d+) cards? from their support area into their trash\.$/i.exec(s))) return { k: 'oppSupportSelfTrash', n: N(m[1]) }
  if ((m = /^During this turn, your opponent's Cookies deal -(\d+) attack damage\.$/i.exec(s))) return { k: 'atk', t: 'allOpp', n: -N(m[1]), dur: 'turn' }
  if ((m = /^The selected Cookie receives (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'that', n: N(m[1]) }
  if ((m = /^Place that Cookie into your opponent's support area as (active|rested)\.$/i.exec(s))) return { k: 'toSupport', t: 'that', rested: m[1] === 'rested' }
  if ((m = /^Place (\d+) cards? from the top of your deck into the support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested' }
  if ((m = /^During this turn, all of your Cookies gain \+(\d+) attack damage\.$/i.exec(s)) || (m = /^All Cookies currently in your battle area gain \+(\d+) attack damage during this turn\.$/i.exec(s))) return { k: 'atk', t: 'allYou', n: N(m[1]), dur: 'turn' }
  if ((m = /^Return up to (\d+) cards? from your opponent's support area to your opponent's hand\.$/i.exec(s))) return { k: 'oppSupport', n: N(m[1]), act: 'hand' }
  if ((m = /^Place up to (\d+) of your opponent's rested cards from their support area into their trash\.$/i.exec(s))) return { k: 'oppSupport', n: N(m[1]), act: 'trash', rested: true }
  if (/^Return all cards in your hand to your deck and shuffle it\.$/i.test(s)) return { k: 'handToDeckAll' }
  if ((m = /^This Cookie receives -(\d+) attack damage until the end of your opponent's turn\.$/i.exec(s))) return { k: 'def', t: 'this', n: N(m[1]), dur: 'oppTurn' }
  if (/^During this battle, this Cookie's HP cannot reach 0\.$/i.test(s)) return { k: 'floor', t: 'this' }
  if (/^Draw cards from your deck until the number of cards in your hand equals the number of cards in your opponent's hand\.$/i.test(s)) return { k: 'drawTo', n: 0, oppHand: true }
  if (/^View all cards in your opponent's hand\.$/i.test(s)) return { k: 'peekHand' }
  if (/^View 1 card from the top of your opponent's deck and place that card on the top or bottom of their deck\.$/i.test(s)) return { k: 'scry', opp: true }
  if (/^Return all cards from both players' trash to their decks and shuffle them\.$/i.test(s)) return { k: 'recycleBoth' }
  if ((m = /^(?:Place|Add) up to (\d+) (.*?) from your support area to the top of that Cookie's HP\.$/i.exec(s))) return { k: 'supportToHp', n: N(m[1]), f: cardFilter(m[2]), t: 'that' }
  if (/^Return that Cookie to the hand\.$/i.test(s)) return { k: 'bounce', t: 'that' }
  if ((m = /^That Cookie deals -(\d+) attack damage\.$/i.exec(s))) return { k: 'atk', t: 'that', n: -N(m[1]), dur: 'turn' }
  if ((m = /^During this turn, that Cookie receives -(\d+) effect damage\.$/i.exec(s))) return { k: 'defFx', t: 'that', n: N(m[1]) }
  if ((m = /^Attack damage of (\d+) or more received by this Cookie is reduced to (\d+) until the end of your opponent's turn\.$/i.exec(s))) return { k: 'capAtk', t: 'this', min: N(m[1]), to: N(m[2]) }
  if (/^During this turn, your opponent cannot add HP to Cookies via card effects\.$/i.test(s)) return { k: 'noHeal' }
  if ((m = /^Place (\d+) cards? from your hand into your support area as (rested|active)\.$/i.exec(s))) return { k: 'handToSupport', n: N(m[1]), rested: m[2] === 'rested', must: true }
  if ((m = /^Take (\d+) cards? from the top your deck and place (?:it|them) in your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested' }
  if ((m = /^Place up to (\d+) (.*?) from your trash in your support area as (rested|active)\.$/i.exec(s))) return { k: 'trashToSupport', n: N(m[1]), f: cardFilter(m[2]), rested: m[3] === 'rested' }
  if ((m = /^That Cookie receives (\d+) damage for every (\d+) (.*?) in your break area\.$/i.exec(s))) return { k: 'dmg', t: 'that', n: N(m[1]), per: cardFilter(m[3]), every: N(m[2]) }
  if ((m = /^During this turn, that Cookie deals -(\d+) attack damage for each (.*?) in your break area\.$/i.exec(s))) return { k: 'atk', t: 'that', n: -N(m[1]), dur: 'turn', per: cardFilter(m[2]) }
  if (attack && (m = /^Deals (\d+) damage for each (.*?) in your break area\.$/i.exec(s))) return { k: 'dmg', t: 'battle', n: N(m[1]), per: cardFilter(m[2]) }
  if (/^That Cookie receives damage equal to the difference in LV\.$/i.test(s)) return { k: 'dmg', t: 'that', n: 0, byBrkDiff: true }
  if ((m = /^Your opponent selects (\d+) of their Cookies\.$/i.exec(s))) return { k: 'select', sel: { who: 'opp', other: false, n: N(m[1]), upto: false, f: {}, byOpp: true } }
  if ((m = /^When your turn ends, (.*)$/i.exec(s))) return { k: 'atTurnEnd', steps: many(m[1][0].toUpperCase() + m[1].slice(1), false) }
  if ((m = /^During this battle, your opponent cannot activate (traps|FLIP|\[Blocker\])\.$/i.exec(s))) return { k: 'ban', what: m[1] === 'traps' ? 'trap' : m[1] === 'FLIP' ? 'flip' : 'blocker' }
  if ((m = /^Place (?:them|those Cookies) in your support area as (active|rested)\.$/i.exec(s))) return { k: 'toSupport', t: 'that', rested: m[1] === 'rested' }
  if (/^Place that Cookie on the top of (?:the|its) owner's deck\.$/i.test(s)) return { k: 'toDeckTop', t: 'that' }
  if ((m = /^Place that Cookie in your opponent's support area as (active|rested)\.$/i.exec(s))) return { k: 'toSupport', t: 'that', rested: m[1] === 'rested' }
  if ((m = /^During this (turn|battle), (.*?) gains? \+(\d+) attack damage\.$/i.exec(s)) && (t = who(m[2]))) return { k: 'atk', t, n: N(m[3]), dur: m[1] as Dur }
  if ((m = /^During this (turn|battle), (.*?) deals? (?:an additional )?-(\d+) attack damage\.$/i.exec(s)) && (t = who(m[2]))) return { k: 'atk', t, n: -N(m[3]), dur: m[1] as Dur }
  if ((m = /^(.*?) deals an additional -(\d+) attack damage\.$/i.exec(s)) && (t = who(m[1]))) return { k: 'atk', t, n: -N(m[2]), dur: 'turn' }
  if ((m = /^During your opponent's next turn, (.*?) receives? -(\d+) attack damage\.$/i.exec(s)) && (t = who(m[1]))) return { k: 'def', t, n: N(m[2]), dur: 'oppTurn' }
  if ((m = /^(.*?) receives? -(\d+) attack damage during this battle\.$/i.exec(s)) && (t = who(m[1]))) return { k: 'def', t, n: N(m[2]), dur: 'battle' }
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
  if ((m = /^Place (up to )?(\d+) cards? from the top of that Cookie's HP into (?:the|your|your opponent's|its owner's) trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'that', n: N(m[2]), upto: !!m[1] }
  if ((m = /^Your opponent places (\d+) cards? from their hand into their trash\.$/i.exec(s))) return { k: 'oppDiscard', n: N(m[1]) }
  if ((m = /^Your opponent rests (\d+) active cards? in their support area\.$/i.exec(s))) return { k: 'oppRestSupport', n: N(m[1]) }
  if ((m = /^Set up to (\d+) cards? (?:from|in) your support area as active\.$/i.exec(s))) return { k: 'activeSupport', n: N(m[1]), upto: true }
  if ((m = /^Take (\d+) cards? from the top of your deck and place (?:it|them) in your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested' }
  if (/^Return this Cookie to your hand\.$/i.test(s)) return { k: 'bounce', t: 'this' }
  if ((m = /^(That Cookie|This Cookie) receives (\d+) damage for each (.*?) in your break area\.$/i.exec(s))) return { k: 'dmg', t: who(m[1])!, n: N(m[2]), per: cardFilter(m[3]) }
  if ((m = /^(That Cookie|This Cookie) gains \+(\d+) HP for each (.*?) in your break area\.$/i.exec(s))) return { k: 'heal', t: who(m[1])!, n: N(m[2]), per: cardFilter(m[3]) }
  if (/^During this turn, your opponent cannot activate \[Blocker\]\.$/i.test(s)) return { k: 'banTurn', what: 'blocker' }
  if (/^Place that Cookie in the break area\.$/i.test(s)) return { k: 'toBreak', t: 'that' }
  if (/^Place that Cookie on the bottom of (?:the|its owner's|their) deck\.$/i.test(s)) return { k: 'toDeckBottom', t: 'that' }
  if ((m = /^Those Cookies deal -(\d+) attack damage each during your opponent's next turn\.$/i.exec(s))) return { k: 'atk', t: 'that', n: -N(m[1]), dur: 'oppTurn' }
  if ((m = /^Rest up to (\d+) cards? in your opponent's support area\.$/i.exec(s))) return { k: 'oppSupport', n: N(m[1]), act: 'rest' }
  if ((m = /^Return (up to )?(\d+) (.*?) from your support area to your hand\.$/i.exec(s))) return { k: 'supportOut', n: N(m[2]), to: 'hand', f: cardFilter(m[3]), upto: !!m[1] }
  if ((m = /^All Cookies that are not \[([^\]]+)\] receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'all', n: N(m[2]), notName: m[1] }
  if ((m = /^During this turn, all of your opponent's Cookies deal -(\d+) attack damage\.$/i.exec(s))) return { k: 'atk', t: 'allOpp', n: -N(m[1]), dur: 'turn' }
  if ((m = /^During this turn, the attack cost of (that|this) Cookie is (reduced|increased) by (\d+) \[([RYGBPKN])\]\.$/i.exec(s))) return { k: 'cost', t: m[1].toLowerCase() === 'that' ? 'that' : 'this', n: (m[2] === 'reduced' ? -1 : 1) * N(m[3]), color: m[4], dur: 'turn' }
  if ((m = /^Until the end of your opponent's next turn, the attack cost of that Cookie is increased by (\d+) \[([RYGBPKN])\]\.$/i.exec(s))) return { k: 'cost', t: 'that', n: N(m[1]), color: m[2], dur: 'oppTurn' }
  if ((m = /^Place up to (\d+) cards? from the top of each of your opponent's Cookies' HP into the trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'allOpp', n: N(m[1]), upto: true }
  if ((m = /^Place up to (\d+) cards? from the top of each Cookie's HP into the trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'that', n: N(m[1]), upto: true }
  if ((m = /^That opponent's Cookie deals an additional -(\d+) attack damage\.$/i.exec(s))) return { k: 'atk', t: 'that', n: -N(m[1]), dur: 'turn' }
  if ((m = /^Both players place (\d+) cards? from the top of their decks into their trash\.$/i.exec(s))) return { k: 'millBoth', n: N(m[1]) }
  if ((m = /^Draw up to (\d+) additional cards?\.$/i.exec(s))) return { k: 'draw', n: N(m[1]), upto: true }
  if ((m = /^Place (\d+) cards? from the top of all of your opponent's Cookies' HP into the trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'allOpp', n: N(m[1]), upto: false }
  if ((m = /^Place (\d+) cards? from your hand on the top of your deck\.$/i.exec(s))) return { k: 'handToDeckTop', n: N(m[1]) }
  if ((m = /^Place (\d+) cards? from your hand on the top or bottom of your deck(?: in any order)?\.$/i.exec(s))) return { k: 'handToDeckTop', n: N(m[1]), either: true }
  if ((m = /^The selected Cookie deals an additional -(\d+) attack damage\.$/i.exec(s))) return { k: 'atk', t: 'that', n: -N(m[1]), dur: 'turn' }
  if ((m = /^Place (\d+) cards? from the top of your opponent's deck in(?:to)? the(?:ir)? trash\.$/i.exec(s))) return { k: 'oppMill', n: N(m[1]) }
  if ((m = /^Place up to (\d+) (.*?) from your trash into your support area as (rested|active)\.$/i.exec(s))) return { k: 'trashToSupport', n: N(m[1]), f: cardFilter(m[2]), rested: m[3] === 'rested' }
  if (/^That Cookie's HP cannot reach 0 during this battle\.$/i.test(s)) return { k: 'floor', t: 'that' }
  if ((m = /^View (\d+) cards? from the top of your deck(?:;| and) (?:place|return) them (?:back )?(?:to|on) the top of (?:your|the) deck in any order\.$/i.exec(s))) return { k: 'reorderTop', n: N(m[1]) }
  if ((m = /^View (\d+) cards? from the top of your deck, reveal up to (\d+) (.*?)(?: from the viewed cards)?,? and add (?:it|that card|those|them) to your hand\.$/i.exec(s))) return { k: 'dig', n: N(m[1]), take: N(m[2]), f: cardFilter(m[3]), to: 'hand' }
  if ((m = /^View (\d+) cards? from the top of your deck and place up to (\d+) (?:of them|(.*?) from those) in your support area as rested\.$/i.exec(s))) return { k: 'dig', n: N(m[1]), take: N(m[2]), f: m[3] ? cardFilter(m[3]) : {}, to: 'support' }
  if (/^Place the remaining cards in (?:the|your) trash\.$/i.test(s)) return { k: 'digRest', to: 'trash' }
  if (/^(?:Place|Return) the remaining cards (?:on|to) the bottom of your deck in any order\.$/i.test(s)) return { k: 'digRest', to: 'bottom' }
  if (/^(?:Place|Return) the remaining cards (?:on|to) the top of your deck in any order\.$/i.test(s)) return { k: 'digRest', to: 'top' }
  if ((m = /^All of your Cookies gain \+(\d+) HP\.$/i.exec(s))) return { k: 'heal', t: 'allYou', n: N(m[1]) }
  if ((m = /^Draw cards from your deck until there are (\d+) cards in your hand\.$/i.exec(s))) return { k: 'drawTo', n: N(m[1]) }
  if (/^Place this Cookie on the bottom of (?:your|the) deck\.$/i.test(s)) return { k: 'toDeckBottom', t: 'this' }
  if ((m = /^Place (\d+) cards? from each player's support area into their trash\.$/i.exec(s))) return { k: 'bothSupportTrash', n: N(m[1]) }
  if ((m = /^Place (up to )?(\d+) cards? from the top of your opponent's deck into the(?:ir)? trash\.$/i.exec(s))) return { k: 'oppMill', n: N(m[2]), upto: !!m[1] }
  if ((m = /^Place (that|this) Cookie in your support area as (active|rested)\.$/i.exec(s))) return { k: 'toSupport', t: m[1].toLowerCase() === 'that' ? 'that' : 'this', rested: m[2] === 'rested' }
  if ((m = /^Place this card in your support area as (active|rested)\.$/i.exec(s))) return { k: 'selfToSupport', rested: m[1] === 'rested' }
  if ((m = /^Return (up to )?(\d+) cards? from the top of that Cookie's HP to your hand\.$/i.exec(s))) return { k: 'hpToHand', t: 'that', n: N(m[2]), upto: !!m[1] }
  if ((m = /^Place up to (\d+) (.*?) from your break area into (?:the|your) trash\.$/i.exec(s))) return { k: 'brkToTrash', n: N(m[1]), f: cardFilter(m[2]) }
  if ((m = /^All Cookies receive (\d+) damage\.$/i.exec(s))) return { k: 'dmg', t: 'all', n: N(m[1]) }
  if ((m = /^During this turn, those Cookies deal -(\d+) attack damage(?: each)?\.$/i.exec(s))) return { k: 'atk', t: 'that', n: -N(m[1]), dur: 'turn' }
  if ((m = /^Return up to (\d+) (.*?) from your (trash|break area) to your hand\.$/i.exec(s))) return { k: 'recover', n: N(m[1]), f: cardFilter(m[2]), from: m[3] === 'trash' ? 'trash' : 'brk' }
  if ((m = /^Play (?:up to )?(\d+) (.*?) from your (trash|support area|hand|break area)\.$/i.exec(s))) return { k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) }, from: m[3] === 'trash' ? 'trash' : m[3] === 'hand' ? 'hand' : m[3] === 'break area' ? 'brk' : 'support' }
  if ((m = /^Place up to (\d+) cards? from the top of your deck in(?:to)? your support area as (rested|active)\.$/i.exec(s))) return { k: 'deckToSupport', n: N(m[1]), rested: m[2] === 'rested', upto: true }
  if ((m = /^Place up to (\d+) (.*?) from your hand into your support area as (rested|active)\.$/i.exec(s))) return { k: 'handToSupport', n: N(m[1]), rested: m[3] === 'rested', f: cardFilter(m[2]) }
  if ((m = /^Both players place (\d+) cards? from the top of their decks into the trash\.$/i.exec(s))) return { k: 'millBoth', n: N(m[1]) }
  if ((m = /^Place (\d+) cards? from the top of your opponent's deck into your opponent's trash\.$/i.exec(s))) return { k: 'oppMill', n: N(m[1]) }
  if (/^That Cookie is not set as active during your opponent's next Active Phase\.$/i.test(s)) return { k: 'freeze', t: 'that' }
  if ((m = /^During your opponent's next Active Phase, that Cookie is not set as active unless your opponent discards (\d+) cards? from their hand\.$/i.exec(s))) return { k: 'freeze', t: 'that', unless: N(m[1]) }
  if (/^Place this Cookie on the top or bottom of your deck\.$/i.test(s)) return { k: 'topOrBottom', t: 'this' }
  if (/^Redirect your opponent's attack to a different Cookie of your own\.$/i.test(s)) return { k: 'redirect' }
  if (/^Select another of your Cookies\.$/i.test(s)) return { k: 'select', sel: { who: 'you', other: true, n: 1, upto: false, f: {} } }
  if ((m = /^Take (\d+) cards? from your support area to your hand\.$/i.exec(s))) return { k: 'supportOut', n: N(m[1]), to: 'hand' }
  if (/^Place that Cookie in your opponent's break area\.$/i.test(s)) return { k: 'toBreak', t: 'that' }
  if (/^Place this Cookie in (?:the|your) trash\.$/i.test(s)) return { k: 'trash', t: 'this' }
  if (/^Place this Cookie in your break area\.$/i.test(s)) return { k: 'toBreak', t: 'this' }
  if (/^Place this Cookie on the top of your deck\.$/i.test(s)) return { k: 'toDeckTop', t: 'this' }
  if ((m = /^Set (\d+) cards? from your support area as active\.$/i.exec(s))) return { k: 'activeSupport', n: N(m[1]) }
  if ((m = /^Return (\d+) cards? from your support area to your hand\.$/i.exec(s))) return { k: 'supportOut', n: N(m[1]), to: 'hand' }
  if ((m = /^Place (\d+) cards? from your support area into (?:the|your) trash\.$/i.exec(s))) return { k: 'supportOut', n: N(m[1]), to: 'trash' }
  if ((m = /^Place (\d+) cards? from the top of this Cookie's HP into (?:the|your) trash\.$/i.exec(s))) return { k: 'hpTrash', t: 'this', n: N(m[1]), upto: false }
  if ((m = /^Place (\d+) random cards? from your opponent's hand into the(?:ir)? trash\.$/i.exec(s))) return { k: 'oppRandomDiscard', n: N(m[1]) }
  // The plain "Select N of ..." comes last, so that longer sentences starting the same way are read first.
  if ((m = /^Select (up to )?(\d+) (?:of )?(.*)\.$/i.exec(s))) {
    const x = target(m[3])
    return { k: 'select', sel: { who: x.who, other: x.other, n: N(m[2]), upto: !!m[1], f: x.f } }
  }
  return miss(src)
}

/** One sentence that does two things in a row. */
function many(s: string, attack: boolean): Step[] {
  let m: RegExpExecArray | null
  if (/^You can (?!draw)/i.test(s)) { const rest = s.replace(/^You can /i, ''); return [{ k: 'opt', costs: [], steps: many(rest[0].toUpperCase() + rest.slice(1), attack) }] }
  if ((m = /^Place (?:either )?1 of your opponent's (.*?Cookies.*?) from their battle area or 1 stage card from their stage area into the trash\.$/i.exec(s))) return [{ k: 'cookieOrStage', f: target(m[1]).f, stage: 'opp', to: 'trash' }]
  if (/^You can draw up to \d+ cards? from (?:your deck and discard|the top of your deck and place)/i.test(s)) return many(s.replace(/^You can d/i, 'D'), attack)
  if (/^You can draw cards from your deck until there are \d+ cards in your hand\.$/i.test(s)) return [{ k: 'opt', costs: [], steps: [act(s.replace(/^You can d/i, 'D'), attack)] }]
  if ((m = /^Draw up to (\d+) cards and place (\d+) cards? from your hand on the top of your deck\.$/i.exec(s))) return [{ k: 'draw', n: N(m[1]), upto: true }, { k: 'handToDeckTop', n: N(m[2]) }]
  // Official FAQ: Dragon's Breath (BS2-078) can target either player's Cookie, though its text says "your battle area".
  if ((m = /^Place (\d+) (.*?) from your battle area into the trash\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'any', other: x.other, n: N(m[1]), upto: false, f: x.f } }, { k: 'trash', t: 'that' }] }
  if ((m = /^Return up to (\d+) (.*?) from your opponent's battle area to their hand\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'opp', other: false, n: N(m[1]), upto: true, f: target(m[2]).f } }, { k: 'bounce', t: 'that' }]
  if ((m = /^Deals (\d+) damage for each 1 (.*?) in your break area to (\d+) of your opponent's Cookies\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'opp', other: false, n: N(m[3]), upto: false, f: {} } }, { k: 'dmg', t: 'that', n: N(m[1]), per: cardFilter(m[2]) }]
  if ((m = /^Place (\d+) Cookies? from your battle area into your break area, then play up to (\d+) (.*?) from your break area\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: false, f: {} } }, { k: 'toBreak', t: 'that' }, { k: 'revive', n: N(m[2]), f: { type: 'Cookie', ...cardFilter(m[3]) }, from: 'brk' }]
  if ((m = /^Select up to (\d+) of (your opponent's Cookies.*?) and place them at the bottom of the deck\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'opp', other: false, n: N(m[1]), upto: true, f: target(m[2]).f } }, { k: 'toDeckBottom', t: 'that' }]
  if ((m = /^Select up to (\d+) (.*?) in your battle area and set them as active\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'you', other: x.other, n: N(m[1]), upto: true, f: x.f } }, { k: 'active', t: 'that' }] }
  if ((m = /^Select up to (\d+) of your (other )?(.*?) in your break area and play them\.$/i.exec(s))) return [{ k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[3].replace(/Cookies/, 'Cookie')) }, from: 'brk', notShown: !!m[2] }]
  if ((m = /^Select up to (\d+) of your (.*?) from your support area and play them\.$/i.exec(s))) return [{ k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2].replace(/Cookies/, 'Cookie')) }, from: 'support' }]
  if ((m = /^Select up to (\d+) (.*?) from your break area\. Play that Cookie\.$/i.exec(s))) return [{ k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) }, from: 'brk' }]
  if ((m = /^Return up to (\d+) cards? from the top of 1 of your Cookies' HP to your hand\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: 1, upto: true, f: {} } }, { k: 'hpToHand', t: 'that', n: N(m[1]), upto: false }]
  if ((m = /^Your opponent selects (\d+) active cards? from their support area\. Rest that card\.$/i.exec(s))) return [{ k: 'oppRestSupport', n: N(m[1]) }]
  if ((m = /^Select up to (\d+) of your Cookies and place (\d+) of their HP attached cards in your trash\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: true, f: {} } }, { k: 'hpTrash', t: 'that', n: N(m[2]), upto: false }]
  if ((m = /^Select up to (\d+) (.*?) from your break area and place them in your trash\.$/i.exec(s))) return [{ k: 'brkToTrash', n: N(m[1]), f: cardFilter(m[2]) }]
  if ((m = /^Select up to (\d+) of your Cookies and view all its HP cards\.(?: \(You cannot switch the order of HP cards\.\))?$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: true, f: {} } }, { k: 'peekHp', t: 'that' }]
  if ((m = /^Set this Cookie and (\d+) cards? in your support area as active\.$/i.exec(s))) return [{ k: 'active', t: 'this' }, { k: 'activeSupport', n: N(m[1]) }]
  if ((m = /^Optionally select 1 Cookie from each player\. Those Cookies receive (\d+) damage\.$/i.exec(s))) return [{ k: 'opt', costs: [], steps: [{ k: 'selectEach' }, { k: 'dmg', t: 'that', n: N(m[1]) }] }]
  if ((m = /^Select up to (\d+) (.*?) in your break area other than the placed Cookie\. Return that Cookie to your hand\.$/i.exec(s))) return [{ k: 'recover', n: N(m[1]), f: cardFilter(m[2]), from: 'brk', notShown: true }]
  if ((m = /^Return (\d+) (.*?) from your battle area to your hand and play (\d+) (\[[^\]]+\]) from your hand\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: false, f: target(m[2]).f } }, { k: 'bounce', t: 'that' }, { k: 'revive', n: N(m[3]), f: { type: 'Cookie', ...cardFilter(m[4]) }, from: 'hand' }]
  if ((m = /^Make up to (\d+) of your Cookies faint\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: true, f: {} } }, { k: 'faint', t: 'that' }]
  if ((m = /^Place up to (\d+) (.*?) from your opponent's battle area on the bottom of (?:your opponent's|their) deck\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'opp', other: false, n: N(m[1]), upto: true, f: target(m[2]).f } }, { k: 'toDeckBottom', t: 'that' }]
  if ((m = /^(\d+) of your (\[[^\]]+\]) gains \+(\d+) HP\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: false, f: target(m[2]).f } }, { k: 'heal', t: 'that', n: N(m[3]) }]
  if ((m = /^Select up to (\d+) (.*?) from your break area and play (?:them|it)\.$/i.exec(s))) return [{ k: 'revive', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) }, from: 'brk' }]
  if ((m = /^Select (up to )?(\d+) (.*?) from your battle area and return (?:them|it) to your hand\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[2]), upto: !!m[1], f: target(m[3]).f } }, { k: 'bounce', t: 'that' }]
  if ((m = /^Select (\d+) of your Cookies and place (\d+) of their HP cards in the trash\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: false, f: {} } }, { k: 'hpTrash', t: 'that', n: N(m[2]), upto: false }]
  if ((m = /^Place up to (\d+) (.*?) from your battle area on the top or bottom of your deck\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'you', other: x.other, n: N(m[1]), upto: true, f: x.f } }, { k: 'topOrBottom', t: 'that' }] }
  if ((m = /^Place up to (\d+) (.*?) from your battle area in your support area as (rested|active)\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'you', other: x.other, n: N(m[1]), upto: true, f: x.f } }, { k: 'toSupport', t: 'that', rested: m[3] === 'rested' }] }
  if ((m = /^Draw (up to )?(\d+) cards? from your deck and place (\d+) cards? from your hand on the top or bottom of your deck\.$/i.exec(s))) return [{ k: 'draw', n: N(m[2]), upto: !!m[1] }, { k: 'handToDeckTop', n: N(m[3]), either: true }]
  if ((m = /^Select up to (\d+) (.*?) from your hand\. Place those cards in your support area as (active|rested)\.$/i.exec(s))) return [{ k: 'handToSupport', n: N(m[1]), rested: m[3] === 'rested', f: cardFilter(m[2]) }]
  if ((m = /^Select up to (\d+) (.*?) from your opponent's trash\. Place that Cookie in your opponent's break area\.$/i.exec(s))) return [{ k: 'oppTrashToBreak', n: N(m[1]), f: { type: 'Cookie', ...cardFilter(m[2]) } }]
  if ((m = /^Select up to (\d+) (.*?) (?:from|in) your break area and place it in the trash\.$/i.exec(s))) return [{ k: 'brkToTrash', n: N(m[1]), f: cardFilter(m[2]) }]
  if ((m = /^(\d+) of your other Cookies gains \+(\d+) HP\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: true, n: N(m[1]), upto: false, f: {} } }, { k: 'heal', t: 'that', n: N(m[2]) }]
  if ((m = /^Select up to (\d+) cards? in your opponent's support area\. (?:Rest those cards|Rest that card|Set that card as rested)\.$/i.exec(s))) return [{ k: 'oppSupport', n: N(m[1]), act: 'rest' }]
  if ((m = /^Select up to (\d+) cards? in your opponent's support area\. That card is not set as active during your opponent's next Active Phase\.$/i.exec(s))) return [{ k: 'oppSupportFreeze', n: N(m[1]) }]
  if ((m = /^Select up to (\d+) cards? in your support area\. Set (?:that card|those cards) as active\.$/i.exec(s))) return [{ k: 'activeSupport', n: N(m[1]), upto: true }]
  if ((m = /^Place up to (\d+) of (your opponent's .*?Cookies.*?) from their battle area on the bottom of their deck\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'opp', other: false, n: N(m[1]), upto: true, f: x.f } }, { k: 'toDeckBottom', t: 'that' }] }
  if ((m = /^Place up to (\d+) (.*?) from your battle area on the bottom of your deck\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'you', other: x.other, n: N(m[1]), upto: true, f: x.f } }, { k: 'toDeckBottom', t: 'that' }] }
  if ((m = /^Place up to (\d+) (.*?) from your battle area into your trash\.$/i.exec(s)) || (m = /^Place up to (\d+) of (your .*?Cookies.*?) in your trash\.$/i.exec(s))) { const x = target(m[2]); return [{ k: 'select', sel: { who: 'you', other: x.other, n: N(m[1]), upto: true, f: x.f } }, { k: 'trash', t: 'that' }] }
  if ((m = /^Other than this Cookie, you can place (\d+) (.*?) from your battle area into (?:the|your) trash\.$/i.exec(s))) return [{ k: 'opt', costs: [], steps: [{ k: 'select', sel: { who: 'you', other: true, n: N(m[1]), upto: false, f: cardFilter(m[2]) } }, { k: 'trash', t: 'that' }] }]
  if ((m = /^Return (up to )?(\d+) (.*?Cookies?.*?)(?: from your battle area)? to your hand\.$/i.exec(s)) && !/trash|break area|support area|\bcards?\b|^th(at|ose)|^this/i.test(m[3])) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[2]), upto: !!m[1], f: target(m[3]).f } }, { k: 'bounce', t: 'that' }]
  if ((m = /^Select up to (\d+) active cards? from your opponent's support area\. (Rest that card|Place that card in the trash)\.$/i.exec(s))) return [{ k: 'oppSupport', n: N(m[1]), act: /^Rest/.test(m[2]) ? 'rest' : 'trash' }]
  if ((m = /^Select up to (\d+) (.*?) from your trash(.*?)(?:\. Return those cards to your deck and shuffle it|, return them to your deck, and shuffle it)\.$/i.exec(s))) return [{ k: 'recycle', n: N(m[1]), f: cardFilter(m[2] + m[3]), to: 'shuffle' }]
  if ((m = /^Select up to (\d+) (.*?) from your trash(.*?)\. Place them on the bottom of your deck in any order\.$/i.exec(s))) return [{ k: 'recycle', n: N(m[1]), f: cardFilter(m[2] + m[3]), to: 'bottom' }]
  if ((m = /^Place up to (\d+) (.*?) from your trash on the bottom of your deck in any order\.$/i.exec(s))) return [{ k: 'recycle', n: N(m[1]), f: cardFilter(m[2]), to: 'bottom' }]
  if ((m = /^This Cookie gains \+(\d+) HP, and draw up to (\d+) cards? from your deck\.$/i.exec(s))) return [{ k: 'heal', t: 'this', n: N(m[1]) }, { k: 'draw', n: N(m[2]), upto: true }]
  if ((m = /^Draw (\d+) cards? from your deck and place (\d+) cards? from the top of your deck in your support area as (rested|active)\.$/i.exec(s))) return [{ k: 'draw', n: N(m[1]), upto: false }, { k: 'deckToSupport', n: N(m[2]), rested: m[3] === 'rested' }]
  if ((m = /^Draw (up to )?(\d+) cards? from your deck and (select .*)$/i.exec(s))) return [{ k: 'draw', n: N(m[2]), upto: !!m[1] }, act(m[3][0].toUpperCase() + m[3].slice(1), attack)]
  if ((m = /^Draw (up to )?(\d+) cards? from your deck and place (\d+) cards? from your hand on the top of your deck\.$/i.exec(s))) return [{ k: 'draw', n: N(m[2]), upto: !!m[1] }, { k: 'handToDeckTop', n: N(m[3]) }]
  if ((m = /^Select (\d+) Cookie from your battle area (that is LV\.\d+(?: or (?:lower|higher))?) and place it in your support area as (active|rested)\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: false, f: target(m[2] + ' Cookie').f } }, { k: 'toSupport', t: 'that', rested: m[3] === 'rested' }]
  if ((m = /^Place (up to )?(\d+) (.*?) from your opponent's battle area into the(?:ir)? trash\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'opp', other: false, n: N(m[2]), upto: !!m[1], f: target(m[3]).f } }, { k: 'trash', t: 'that' }]
  if ((m = /^Set up to (\d+) of your (.*?Cookies) as active\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: N(m[1]), upto: true, f: target(m[2]).f } }, { k: 'active', t: 'that' }]
  if ((m = /^Return up to (\d+) cards? from the top of your Cookie's HP to your hand\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: 1, upto: true, f: {} } }, { k: 'hpToHand', t: 'that', n: N(m[1]), upto: false }]
  if ((m = /^One of your (.*?Cookies) gains \+(\d+) HP\.$/i.exec(s))) return [{ k: 'select', sel: { who: 'you', other: false, n: 1, upto: false, f: target(m[1]).f } }, { k: 'heal', t: 'that', n: N(m[2]) }]
  if ((m = /^Draw (up to )?(\d+) cards? from your deck and discard (\d+) cards?(?: from your hand)?\.$/i.exec(s))) return [{ k: 'draw', n: N(m[2]), upto: !!m[1] }, { k: 'discard', n: N(m[3]) }]
  if ((m = /^Place (up to )?(\d+) of (your opponent's .*?Cookies.*?)(?: from their battle area)? in(?:to)? the(?:ir)? trash\.$/i.exec(s))) {
    const x = target(m[3])
    return [{ k: 'select', sel: { who: x.who, other: x.other, n: N(m[2]), upto: !!m[1], f: x.f } }, { k: 'trash', t: 'that' }]
  }
  // Two things joined in one sentence: both halves must read on their own.
  if ((m = /^This Cookie takes -(\d+) damage until the end of the turn\.$/i.exec(s))) return [{ k: 'def', t: 'this', n: N(m[1]), dur: 'turn' }, { k: 'defFx', t: 'this', n: N(m[1]) }]
  if ((m = /^Until the end of your opponent's next turn, this Cookie receives -(\d+) from all damage\.$/i.exec(s))) return [{ k: 'def', t: 'this', n: N(m[1]), dur: 'oppTurn' }, { k: 'defFx', t: 'this', n: N(m[1]), oppTurn: true }]
  for (const re of [/^(Draw (?:up to )?\d+ cards? from your deck) and (.+)$/i, /^(.+?), and (.+)$/i, /^(.+?) and (select .+)$/i]) {
    if ((m = re.exec(s))) {
      try { return [act(m[1] + '.', attack), ...many(m[2][0].toUpperCase() + m[2].slice(1), attack)] } catch (e) { if (!(e instanceof Miss)) throw e }
    }
  }
  return [act(s, attack)]
}

/** The part after a condition. It may open with its own optional cost. */
const sub = (s: string, attack: boolean): Step[] => (s.startsWith('<') ? steps(s, attack) : many(s, attack))

/** Splits a line into sentences. "LV.2" is not the end of a sentence. A section sign marks two sentences that are read as one. */
const sentences = (s: string) => s.split(/(?<=\.)\s+(?=[A-Z<[(])/).map((x) => x.trim().replace(/§/g, '.')).filter(Boolean)

/** A run of sentences: what an Item does, or what follows an attack. */
function steps(src: string, attack: boolean): Step[] {
  // "Select 1 of the following." with its bullet points (joined onto the line with a pilcrow by compile()).
  const br = /^Apply the effect below based on the number of cards in your trash\.\s*¶\s*(\d+) cards or less: (.*?)¶\s*\d+ cards or more: (.*)$/.exec(src)
  if (br) return [{ k: 'branch', c: { k: 'trash', who: 'you', op: '<=', n: N(br[1]) }, a: steps(br[2].trim(), attack), b: steps(br[3].trim(), attack) }]
  const rb = /^Reveal 1 card from the top of your deck and apply the effect below based on that card's type\.\s*¶\s*Cookie: (.*?)¶\s*Non-Cookie: (.*)$/.exec(src)
  if (rb) return [{ k: 'revealBranch', a: steps(rb[1].trim(), attack), b: steps(rb[2].trim(), attack) }]
  const modal = /^(.*?)(?:Then, s|S|, s| and s)elect 1 of the following\.\s*¶(.*)$/.exec(src)
  if (modal) {
    const labels = modal[2].split('¶').map((x) => x.trim()).filter(Boolean).map((x) => (/[.>]$/.test(x) ? x : x + '.'))
    const gate = /^If (.*)$/.exec(modal[1].trim())
    if (gate && /, select 1 of the following/.test(src)) return [{ k: 'if', c: cond(gate[1]), steps: [{ k: 'choose', options: labels.map((l) => steps(l, attack)), labels }] }]
    return [...(modal[1].trim() ? steps(/[.>]$/.test(modal[1].trim()) ? modal[1].trim() : modal[1].trim() + '.', attack) : []), { k: 'choose', options: labels.map((l) => steps(l, attack)), labels }]
  }
  src = src.replace(/(View \d+ cards? from the top of your deck)\. Out of the \d+ cards, /gi, '$1, ')
  src = src.replace(/((?:from|in) your break area)\. Place that Cookie in the trash\./gi, '$1 and place it in the trash.')
  src = src.replace(/(from your hand)\. (Place those cards in your support area as (?:active|rested))\./gi, '$1§ $2.').replace(/(from your opponent's trash)\. (Place that Cookie in your opponent's break area)\./gi, '$1§ $2.')
  src = src.replace(/(active cards? from your opponent's support area)\. (Rest that card|Place that card in the trash)\./gi, '$1§ $2.').replace(/(from your trash(?: that do not have FLIP)?)\. (Return those cards to your deck and shuffle it|Place them on the bottom of your deck in any order)\./gi, '$1§ $2.')
  src = src.replace(/(cards? in your opponent's support area)\. (Rest those cards|Rest that card|Set that card as rested|That card is not set as active during your opponent's next Active Phase)\./gi, '$1§ $2.').replace(/(cards? in your support area)\. (Set (?:that card|those cards) as active)\./gi, '$1§ $2.')
  src = src.replace(/View the top (\d+) cards of your deck\. Out of the \d+ cards, select (\d+) (.*?), show it to your opponent, and place that card in your hand\./gi, 'View $1 cards from the top of your deck, reveal up to $2 $3 from the viewed cards, and add it to your hand.')
  src = src.replace(/(from your break area)\. (Play that Cookie)\./gi, '$1§ $2.').replace(/(active cards? from their support area)\. (Rest that card)\./gi, '$1§ $2.').replace(/(view all its HP cards)\. (\(You cannot switch the order of HP cards\.\))/gi, '$1§ $2')
  src = src.replace(/View the top (\d+) cards of your deck; you can draw (\d+) of them to your hand\./gi, 'View $1 cards from the top of your deck, reveal up to $2 card from the viewed cards, and add it to your hand.')
  src = src.replace(/<select 1 Cookie from each player\.>\s*(Those Cookies receive \d+ damage\.)/gi, 'Optionally select 1 Cookie from each player§ $1')
  src = src.replace(/\bwhen your opponent's Cookie faints from this Cookie's attack, /gi, "if your opponent's Cookie faints from this Cookie's attack, ")
  src = src.replace(/(or 1 stage card from either player's stage area)\. (Place that card on the bottom of its owner's deck)\./gi, '$1§ $2.').replace(/(of your opponent's stage cards)\. (Place that card in your opponent's trash)\./gi, '$1§ $2.')
  src = src.replace(/When this makes the Cookie's HP reach 0, /gi, "If this Cookie's HP reached 0, ").replace(/During this turn, if (your support area contains [^,]*?), (this Cookie gains)/gi, 'If $1, during this turn, $2')
  src = src.replace(/During this turn, if (a Cookie from your battle area was placed on the top or bottom of your deck|this Cookie's HP was reduced), /gi, 'If during this turn, $1, ')
  src = src.replace(/(in your break area other than the placed Cookie)\. (Return that Cookie to your hand)\./gi, '$1§ $2.')
  src = src.replace(/(Select any number of [^.]*? in your support area)\. (Return those cards to your hand)\./gi, '$1§ $2.').replace(/(with a total LV\. sum of \d+ or lower)\. (Return those Cookies to your hand)\./gi, '$1§ $2.')
  src = src.replace(/(Reveal up to 1 card from the bottom of your deck)\. (If that card is a Cookie, place that card on the top of your deck)\. (If it is non-Cookie card, add that card to your hand)\./gi, '$1§ $2§ $3.')
  src = src.replace(/(from the viewed cards)\. (Play that Cookie with \+\d+ HP)\./gi, '$1§ $2.')
  src = src.replace(/View (\d+) cards from the top of your deck\. Add up to (\d+) of them to your hand and return the remaining cards to the top of your deck in any order\./gi, 'View $1 cards from the top of your deck, reveal up to $2 card from the viewed cards, and add it to your hand. Return the remaining cards to the top of your deck in any order.')
  src = src.replace(/place the remaining cards and this card in the trash\./gi, 'place the remaining cards in the trash. Place this card in the trash.')
  src = src.replace(/(until their total LV\. sum reaches LV\.\d+)\. (Return those Cookies to your hand|Place those Cookies in your break area)( and place this Cookie into your break area)?\./gi, (_, a, b, c) => `${a}§ ${b}.${c ? ' Place this Cookie into your break area.' : ''}`)
  src = src.replace(/(of your opponent's Equipped \[Soul Jam\])\. (Place that card on top of the Equipped Cookie's HP)\./gi, '$1§ $2.')
  src = src.replace(/(from your Extra Deck)\. (Activate that Cookie's attack effect)\./gi, '$1§ $2.').replace(/(from your Extra Deck into your trash)\. (Activate that Cookie's \[On Play\] or \[Activate\])\./gi, '$1§ $2.')
  const out: Step[] = []
  let into = out
  let revealing = false
  let bottom = false
  let locked = false
  let equipping: { grant: Grant } | null = null
  for (let s of sentences(src)) {
    // "Reveal 1 card from the top of your deck. If that card is a ..., ...": everything up to the next "Then," depends on the card.
    if (/^(?:Then, )?reveal 1 card from the top of your deck\.$/i.test(s)) { revealing = true; if (!locked) into = out; continue }
    if (/^(?:Then, )?reveal 1 card from the bottom of your deck\.$/i.test(s)) { bottom = true; into = out; continue }
    if (bottom) {
      // Everything after depends on the revealed card, "Then," parts too (official FAQ, DJ MIYA).
      const pl = /^If that card is an? (.*?), ((?:<[^>]+>\s*)*)Play that Cookie\.$/i.exec(s)
      if (pl) {
        bottom = false
        const pc: Cost[] = []
        let rest = pl[2]
        let cm: RegExpExecArray | null
        while ((cm = /^<([^>]+)>\s*/.exec(rest))) { pc.push(cost(cm[1])); rest = rest.slice(cm[0].length) }
        into.push({ k: 'revealBottom', f: cardFilter(pl[1]), steps: [], play: pc })
        continue
      }
      const r = /^If that card is an? (.*?), add it to your hand(?:,? and (.*)|\.)$/i.exec(s)
      if (!r) miss(`after a reveal: ${s}`)
      bottom = false
      const rv: Step = { k: 'revealBottom', f: cardFilter(r![1]), steps: r![2] ? many(r![2][0].toUpperCase() + r![2].slice(1), attack) : [] }
      into.push(rv)
      into = rv.steps
      locked = true
      continue
    }
    if (equipping) {
      // The sentence after an Equip says what the Cookie gets.
      let g: RegExpExecArray | null
      if ((g = /^That Cookie gains \+(\d+) attack damage\.$/i.exec(s))) equipping.grant.atk = N(g[1])
      else if ((g = /^If that Cookie's remaining HP is (\d+) or less, that Cookie gains \+(\d+) attack damage and receives -(\d+) attack damage\.$/i.exec(s))) equipping.grant.low = { hp: N(g[1]), atk: N(g[2]), def: N(g[3]) }
      else if ((g = /^If there are (\d+) cards or less in your hand, during your turn, that Cookie receives -(\d+) damage\.$/i.exec(s))) equipping.grant.handGuard = { hand: N(g[1]), n: N(g[2]) }
      else if (/^That Cookie is unaffected by your opponent's trap effects\.$/i.test(s)) equipping.grant.noTrap = true
      else if (/^That Cookie cannot be selected by your opponent's effects and cannot be trashed\.$/i.test(s)) { equipping.grant.noSelect = true; equipping.grant.noTrash = true }
      else if ((g = /^That Cookie gains \+(\d+) HP\.$/i.exec(s))) equipping.grant.hp = N(g[1])
      else if ((g = /^When that Cookie attacks, (.*)$/i.exec(s))) {
        const ban = /^(?:if (.*?), )?during this battle, your opponent cannot activate (traps|FLIP|\[Blocker\])\.$/i.exec(g[1])
        if (ban) { const b: Step = { k: 'ban', what: ban[2] === 'traps' ? 'trap' : ban[2] === 'FLIP' ? 'flip' : 'blocker' }; equipping.grant.onAttack = ban[1] ? [{ k: 'if', c: cond(ban[1]), steps: [b] }] : [b] }
        const ban2 = /^your opponent cannot activate (FLIP|\[Blocker\]) during this battle\.$/i.exec(g[1])
        if (ban) { /* handled above */ } else if (ban2) equipping.grant.onAttack = [{ k: 'ban', what: ban2[1] === 'FLIP' ? 'flip' : 'blocker' }]
        else equipping.grant.onAttack = steps(g[1][0].toUpperCase() + g[1].slice(1), false)
      } else miss(`equip: ${s}`)
      equipping = null
      continue
    }
    if (revealing) {
      const r = /^If that card is an? (.*?), (.*)$/i.exec(s)
      if (!r) miss(`after a reveal: ${s}`)
      revealing = false
      const rv: Step = { k: 'reveal', f: cardFilter(r![1]), steps: many(r![2][0].toUpperCase() + r![2].slice(1), attack) }
      into.push(rv)
      into = rv.steps
      continue
    }
    let home = out
    if (/^Then,\s*/i.test(s)) {
      s = s.replace(/^Then,\s*/i, '')
      s = s[0].toUpperCase() + s.slice(1)
      // Jeff's ruling 2026-12-06: in "If X, do A. Then, do B." the "Then" part also depends on X. So it goes inside the last "If", along with anything written after that "If".
      let li = -1
      for (let i = out.length - 1; i >= 0; i--) if (out[i].k === 'if') { li = i; break }
      if (li >= 0) { const host = out[li] as Extract<Step, { k: 'if' }>; host.steps.push(...out.splice(li + 1)); home = host.steps }
      // The same for a cost paid in the middle: "<cost> Do A. Then, do B." B is part of what was paid for.
      for (let last = home[home.length - 1]; last && last.k === 'opt' && last.costs.length; last = home[home.length - 1]) home = last.steps
      if (!locked) into = home
    }
    // A cost in the middle of the text is optional and covers the rest of that thought.
    const costs: Cost[] = []
    let m: RegExpExecArray | null
    while ((m = /^<([^>]+)>\s*/.exec(s))) { costs.push(cost(m[1])); s = s.slice(m[0].length) }
    if (costs.length) {
      const o: Step = { k: 'opt', costs, steps: [] }
      home.push(o)
      into = o.steps
      if (!s) continue
      s = s.replace(/^Then,\s*/i, '')
      s = s[0].toUpperCase() + s.slice(1)
      if (/^Reveal 1 card from the top of your deck\.$/i.test(s)) { revealing = true; continue }
      if (/^Reveal 1 card from the bottom of your deck\.$/i.test(s)) { bottom = true; continue }
    }
    // Traps that wait for a Cookie to faint in this battle.
    const ab = /^During this battle, if (?:1|any) of your (.*?Cookies) faints?, (.*)$/i.exec(s) || /^If (?:one|any) of your (.*?Cookies) faint(?:s|ed) during this battle, (.*)$/i.exec(s) || /^If your (Cookie) faints during this battle, (.*)$/i.exec(s)
    if (ab) { into.push({ k: 'afterBattle', f: target(ab[1]).f, steps: sub(ab[2][0].toUpperCase() + ab[2].slice(1), false) }); continue }
    // Some cards say "When" for a plain condition, and some put the look-back first.
    s = s.replace(/^During this turn, if your opponent's Cookie faints from this Cookie's attack, /i, "If your opponent's Cookie faints from this Cookie's attack, ")
    s = s.replace(/^During this turn, if (this Cookie has been played by an effect|you (?:have )?discarded (?:\d+ cards or more|cards) (?:from your hand )?by your Cookie's effect|your opponent has discarded a card from their hand by your effect|your opponent's Cookie fainted from this Cookie's attack or effect|a card has been placed in your opponent's support area), /i, 'If during this turn, $1, ')
    s = s.replace(/^When (?=\[|another )/, 'If ').replace(/^During this turn, if (HP has been added to your Cookie|this Cookie has been set as active by an effect|your \[Arena\] Cookie has dealt effect damage), /i, 'If during this turn, $1, ')
    if (/^During this turn, if (?:an? (?:LV\.\d+ )?Cookie (?:was|has been) played from your|this Cookie has been played from your|\d+ or more cards in your support area were|\d+ or more of your .*?Cookies fainted|an \[Arena\] Cookie was placed from your battle area)/i.test(s)) s = s.replace(/^During this turn, if /i, 'If during this turn, ')
    // "During this turn, if your opponent's Cookie fainted, ..." looks back over the turn so far.
    const SEEN: [RegExp, string, number][] = [[/^During this turn, if an Item card was activated, /i, 'item', 1], [/^During this turn, if you played a Cookie via Special Play, /i, 'special', 1]]
    const sn = SEEN.find(([re]) => re.test(s)) || (() => { const x = /^During this turn, if (\d+) cards? or more were placed from your support area into your trash, /i.exec(s); return x ? [new RegExp('^' + x[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), 'supTrashed', N(x[1])] as [RegExp, string, number] : undefined })()
    if (sn) {
      const rest = s.replace(sn[0], '')
      into.push({ k: 'if', c: { k: 'seen', key: sn[1], n: sn[2] }, steps: sub(rest[0].toUpperCase() + rest.slice(1), attack) })
      continue
    }
    const HIST: [RegExp, 'oppFainted' | 'youFainted' | 'healed' | 'arenaBroke'][] = [
      [/^During this turn, if your opponent's Cookie fainted, /i, 'oppFainted'], [/^During this turn, if your Cookie fainted, /i, 'youFainted'],
      [/^During this turn, if any of your Cookies gained HP, /i, 'healed'], [/^During this turn, if an \[Arena\] Cookie has been placed in your break area, /i, 'arenaBroke'],
    ]
    const eq = /^(You can )?\[(?:mou|Equip)\] this (?:card|Cookie) to (?:your \[([^\]]+)\]|one of your \[(Dragon|Arena|Ancient|Beast)\] Cookies)\.$/i.exec(s)
    if (eq) {
      const st: Step & { k: 'equip' } = { k: 'equip', f: eq[2] ? { name: eq[2] } : { tag: eq[3] }, grant: {} }
      equipping = st
      // "You can" and a cost in front both make it a choice; it is only offered when there is a Cookie to equip.
      // Inside an "If" it stays a choice too (Soul Jam: Light of Apathy BS8-072).
      if (eq[1] && !(costs.length && into.length === 0)) { const o: Step = { k: 'opt', costs: [], steps: [st] }; into.push(o) } else into.push(st)
      continue
    }
    const nf = /^During this turn, if (\d+) or more of your Cookies fainted, /i.exec(s)
    const h = HIST.find(([re]) => re.test(s))
    if (nf) {
      const rest = s.slice(nf[0].length)
      into.push({ k: 'if', c: { k: 'turnFainted', n: N(nf[1]) }, steps: sub(rest[0].toUpperCase() + rest.slice(1), attack) })
    } else if (/^You can (?!draw)/i.test(s)) {
      // "You can ...": the player is asked.
      const rest = s.replace(/^You can /i, '')
      into.push({ k: 'opt', costs: [], steps: many(rest[0].toUpperCase() + rest.slice(1), attack) })
    } else if (h) {
      const rest = s.replace(h[0], '')
      into.push({ k: 'if', c: { k: 'turn', what: h[1] }, steps: sub(rest[0].toUpperCase() + rest.slice(1), attack) })
    } else if (/^If /i.test(s)) {
      // The condition ends at the first comma after which the rest still reads as a condition and an effect.
      let done = false
      let err: unknown = null
      for (let i = s.indexOf(', '); i >= 0 && !done; i = s.indexOf(', ', i + 1)) {
        try {
          const c = cond(s.slice(3, i))
          const rest = s.slice(i + 2)
          into.push({ k: 'if', c, steps: sub(rest[0].toUpperCase() + rest.slice(1), attack) })
          done = true
        } catch (e) { if (!(e instanceof Miss)) throw e; err = err || e }
      }
      if (!done) throw err || new Miss(s)
    } else {
      // "If X, select up to 1 Cookie. During this turn, that Cookie deals -1 attack damage.": the sentence about "that Cookie" belongs to the If that selected it
      // (Valiant Victor's Salvation: without 3 [Arena] Cookies in the break area there is no second Cookie, so no second -1).
      // The same for any sentence that acts on what that If selected ("Place that Cookie in the trash.", "Those Cookies gain +1 HP.": Moonlight Cookie, Strawberry Stick Cookie, Jeff 2026-12-08),
      // also when the selection sits inside a paid step within the If (Currant Cream Cookie: "If ..., <place this Cookie in your trash.> Select ... That Cookie receives 1 damage.").
      let host: Step | undefined = into[into.length - 1]
      const hostIsIf = host?.k === 'if'
      while (host && (host.k === 'if' || host.k === 'opt')) { const last: Step | undefined = host.steps[host.steps.length - 1]; if (last && (last.k === 'if' || last.k === 'opt')) host = last; else break }
      if (!/^If /i.test(s) && /\b(that|those) (Cookies?|cards?)\b/i.test(s) && hostIsIf && host && (host.k === 'if' || host.k === 'opt') && host.steps[host.steps.length - 1]?.k === 'select') host.steps.push(...many(s, attack))
      else into.push(...many(s, attack))
    }
  }
  if (revealing) miss('a reveal with nothing after it')
  if (equipping) miss('an Equip that gives nothing')
  // Cards that were looked at must all be put somewhere.
  const flat = JSON.stringify(out)
  if (flat.includes('"k":"dig"') !== flat.includes('"k":"digRest"')) miss('viewed cards with nowhere to go')
  return out
}

const TAG = /^\[(Activate|Once Per Turn|On Play|Your Turn|Blocker|EXTRA|Special Play|Awaken|Equip|Skill)\]\s*/

export function compile(type: string, text: string): Compiled {
  const c: Compiled = { ok: true, why: [], attacks: [], skills: [], onPlay: [], onFaint: [], onTurnEnd: [], onTrashed: [], onAttacked: [], flip: null, blocker: null, statics: [], play: null, special: null, extra: null, awaken: null }
  const cookie = type === 'Cookie' || type === 'FLIP' || type === 'Extra'
  // Tidy up quirks of the official card list before reading: a cost alone on its line belongs to the next line,
  // attack names sometimes come wrapped as "<Name<", and the Your Turn icon is sometimes written "{mt)" or "[mt]".
  text = text.replace(/(^|\n)((?:\[(?:Activate|Once Per Turn|On Play|Your Turn)\]\s*)+(?:<[^>\n]+>\s*)+)\n(?=If |Select |Draw |Place )/g, '$1$2 ').replace(/(^|\n)((?:<(?:\[[RYGBPKN]\])+>\s*)+)\n/g, '$1$2 ').replace(/<([A-Z][^<>[\]\n]*?)<\s*(\d+)/g, ' $1 $2').replace(/\{mt\)|\[mt\]/g, '[Your Turn]')
  text = text.replace(/<[Rr]eveal 1 card from the bottom of your deck\.>\s*/g, 'Reveal 1 card from the bottom of your deck. ').replace(/^(<(?:\[[RYGBPKN]\])+) (?=[A-Z])/gm, '$1> ')
  text = text.replace(/’/g, "'").replace(/Can be activated when one of your opponent's Cookies attacks\. (\w)/g, (_, a) => `When one of your opponent's Cookies attacks, ${a.toLowerCase()}`).replace(/<Select 1 Cookie from each player\.>\s*(?=Those)/g, 'Select 1 Cookie from each player. ').replace(/(^|\n)If this Cookie has fainted, /g, '$1When this Cookie faints, ').replace(/(^|\n)\d+\\*% [A-Za-z]+(?=\n)/, '$1')
  // Jeff 2026-12-11 (Pirate Cookie BS5-085): the sentence after "if your opponent's Cookie faints from this Cookie's attack, ..." also needs the faint.
  text = text.replace(/(if your opponent's Cookie faints from this Cookie's attack, [^.\n]*\.) (Draw [^.\n]*\.)/g, '$1 Then, $2')
  let lines = text.replace(/\n\s*・\s*/g, ' ¶').split('\n').map((l) => l.trim()).filter(Boolean)
  if (type === 'FLIP' && !lines.some((l) => /^FLIP:/.test(l))) lines = lines.flatMap((l) => { const x = /^(<(?:\[[RYGBPKN]\])+>\s*[^<>]*?\d+)\s+((?:<Discard \d+ cards?\.>\s*)?(?:The Cookie with this card attached for HP gains \+\d+ HP\.|Draw up to \d+ cards? from your deck\.))$/.exec(l); return x ? [x[1], `FLIP: ${x[2]}`] : [l] })
  // A FLIP card always has a FLIP effect. When the list left the label off, it is the one line that is not an attack.
  if (type === 'FLIP' && !lines.some((l) => /^FLIP:/.test(l))) {
    const loose = lines.filter((l) => !/^<(?:\[[RYGBPKN]\])+>\s*(?:Deals \d+ damage|[^<>]*\d+(?:\s|$))/.test(l) && !/^Then,/.test(l) && !/^\[/.test(l))
    if (loose.length === 1 && /The Cookie with this card attached for HP|^Draw up to \d+ cards? from your deck\.$/.test(loose[0])) lines = lines.map((l) => (l === loose[0] ? `FLIP: ${l}` : l))
  }
  // Some FLIP cards carry their FLIP text twice, once without its label.
  lines = lines.filter((l) => !lines.includes(`FLIP: ${l}`))
  let first = true
  const kill: Step[] = []
  for (const line of lines) {
    try {
      let s = line
      const tags = new Set<string>()
      let m: RegExpExecArray | null
      while ((m = TAG.exec(s))) { tags.add(m[1]); s = s.slice(m[0].length) }
      for (const t of ['Awaken', 'Equip', 'Skill']) if (tags.has(t)) miss(`[${t}]`)
      if (tags.has('Special Play')) { c.special = [cost(s)]; continue }
      if (tags.has('EXTRA')) {
        const aw = /^During this turn, if \[([^\]]+)\] was played from your (break area|trash), you can \[Awaken\] that Cookie\.$/.exec(s)
        const aw2 = /^During this turn, if a Cookie was placed from your battle area on the bottom of your deck, you can \[Awaken\] \[([^\]]+)\]\.$/.exec(s)
        if (aw) { c.awaken = { f: { name: aw[1] }, from: aw[2] === 'trash' ? 'trash' : 'brk' }; continue }
        if (aw2) { c.awaken = { f: { name: aw2[1] }, c: { k: 'seen', key: 'bottomed', n: 1 } }; continue }
        const aw3 = /^If (.*), you can \[Awaken\] your (.*)\.$/.exec(s)
        if (aw3) { c.awaken = { f: target(aw3[2]).f, c: cond(aw3[1]) }; continue }
        const aw4 = /^((?:<[^>]+>\s*)+)You can \[Awaken\] your (.*)\.$/.exec(s)
        if (aw4) { const ac: Cost[] = []; let r4 = aw4[1]; let c4: RegExpExecArray | null; while ((c4 = /^<([^>]+)>\s*/.exec(r4))) { ac.push(cost(c4[1])); r4 = r4.slice(c4[0].length) } c.awaken = { f: target(aw4[2]).f, costs: ac }; continue }
        if (/\[Awaken\]/.test(s)) miss('[Awaken]')
        const x: { c?: Cond; costs: Cost[] } = { costs: [] }
        s = s.replace(/^During this turn, if (.*?), (?=<)/, 'If during this turn, $1, ')
        if ((m = /^Can be played if,? (.*)\.$/.exec(s))) x.c = cond(m[1])
        else {
          if ((m = /^If (.*?), (?=<|you can play this Cookie|this Cookie can be played)/.exec(s))) { x.c = cond(m[1]); s = s.slice(m[0].length) }
          while ((m = /^<([^>]+)>\s*/.exec(s))) { x.costs.push(cost(m[1])); s = s.slice(m[0].length) }
          if (!/^(Play this Cookie|you can play this Cookie|this Cookie can be played)\.$/i.test(s)) miss(`[EXTRA] ${s}`)
        }
        c.extra = x
        continue
      }
      if (/^FLIP:\s*/.test(s)) {
        s = s.replace(/^FLIP:\s*/, '')
        const costs: Cost[] = []
        while ((m = /^<([^>]+)>\s*/.exec(s))) { costs.push(cost(m[1])); s = s.slice(m[0].length) }
        if (/^Return this Cookie to your hand\.$/.test(s)) c.flip = { costs, steps: [{ k: 'flipToHand' }], text: line }
        // "The Cookie with this card attached for HP gains +N HP. If activated during your turn, you can select another of your Cookies." (Mala Sauce
        // Cookie BS9-025): in your own turn the +N HP can go to any of your Cookies (the one it was attached to or another); in the opponent's turn
        // it goes to the Cookie it was attached to. Before 2026-12-10 the other Cookie was selected and then nothing happened to it.
        else if ((m = /^The Cookie with this card attached for HP gains \+(\d+) HP\. If activated during your turn, you can select another of your Cookies\.$/.exec(s))) {
          const n = N(m[1])
          c.flip = { costs, text: line, steps: [
            { k: 'if', c: { k: 'not', c: { k: 'myTurn' } }, steps: [{ k: 'heal', t: 'attached', n }] },
            { k: 'if', c: { k: 'myTurn' }, steps: [{ k: 'select', sel: { who: 'you', n: 1, upto: false, f: {} } }, { k: 'heal', t: 'that', n }] },
          ] }
        }
        else c.flip = { costs, steps: steps(s[0].toUpperCase() + s.slice(1), false), text: line }
        continue
      }
      if (/^Then,/i.test(s) && c.attacks.length && !tags.size) {
        c.attacks[c.attacks.length - 1].then.push(...steps(s, true))
        c.attacks[c.attacks.length - 1].text += ' ' + line
        continue
      }
      // Newer cards print a title above an effect ("Pterosaur Flight"). It has no meaning in play.
      if (cookie && !tags.size && !/[<[\d]/.test(s) && (!/\.$/.test(s) || /\.\.\.$/.test(s) || (first && lines.length > 1 && s.split(' ').length <= 3)) && s.length <= 48) continue
      // Effects that wait for a moment: the end of your turn, being played from somewhere, fainting under a condition.
      const trashed = /^When this Cookie is placed from (?:the|your) battle area into (?:the|your) trash, (.*)$/.exec(s)
      if (trashed && cookie && [...tags].every((t) => t === 'Your Turn')) {
        let rest = trashed[1]
        const tc: Cost[] = []
        while ((m = /^<([^>]+)>\s*/.exec(rest))) { tc.push(cost(m[1])); rest = rest.slice(m[0].length) }
        const may = /^you can /i.test(rest)
        if (may) rest = rest.replace(/^you can /i, '')
        c.onTrashed.push({ costs: tc, steps: steps(rest[0].toUpperCase() + rest.slice(1), false), may, yourTurn: tags.has('Your Turn'), text: line })
        continue
      }
      if ((m = /^If this Cookie was played from your (trash|support area), (.*)$/.exec(s)) && cookie && !tags.size) {
        c.onPlay.push({ costs: [], steps: steps(m[2][0].toUpperCase() + m[2].slice(1), false), from: m[1] === 'trash' ? 'trash' : 'support', text: line })
        continue
      }
      const yt = tags.size === 1 && tags.has('Your Turn') && /^When this Cookie is played from/.test(s)
      const when = /^When your turn ends, (.*)$/.exec(s) || /^When this Cookie is played from (?:the |your )?(trash|support area|break area), (.*)$/.exec(s) || /^When this Cookie faints and (.*?), (.*)$/.exec(s)
      if (when && (!tags.size || yt) && (type !== 'Stage' || !first)) {
        let rest = when[when.length - 1]
        const wc: Cost[] = []
        while ((m = /^<([^>]+)>\s*/.exec(rest))) { wc.push(cost(m[1])); rest = rest.slice(m[0].length) }
        const may = /^you can /i.test(rest)
        if (may) rest = rest.replace(/^you can /i, '')
        rest = rest[0].toUpperCase() + rest.slice(1)
        const made: Ability = { costs: wc, steps: steps(rest, false), may, text: line, yourTurn: yt || undefined }
        if (/^When your turn ends/.test(s)) c.onTurnEnd.push(made)
        else if (/^When this Cookie is played/.test(s)) { if (!cookie) miss(s); c.onPlay.push({ ...made, from: when[1] === 'trash' ? 'trash' : when[1] === 'support area' ? 'support' : 'brk' }) }
        else { if (!cookie) miss(s); c.onFaint.push({ ...made, steps: [{ k: 'if', c: cond(when[1]), steps: made.steps }] }) }
        continue
      }
      if ((m = /^When this Cookie is placed from your hand into your trash by the effect of your \[([^\]]+)\], (.*)$/.exec(s)) && cookie && !tags.size) { c.onDiscardBy = { name: m[1], steps: steps(m[2][0].toUpperCase() + m[2].slice(1), false) }; continue }
      if ((m = /^If this Cookie remains in the battle area after receiving damage, (.*)$/.exec(s)) && cookie && !tags.size) { c.onHurt = steps(m[1][0].toUpperCase() + m[1].slice(1), false); continue }
      if ((m = /^If your opponent's Cookie faints from this Cookie's attack, (.*)$/.exec(s)) && cookie && !tags.size) { kill.push(...steps(m[1][0].toUpperCase() + m[1].slice(1), true)); continue }
      if ((m = /^If (.*?), this Cookie takes no damage( from effects)?\.$/.exec(s)) && cookie && [...tags].every((t) => t === 'Your Turn')) { c.statics.push({ k: 'immune', what: m[2] ? 'fx' : 'all', c: cond(m[1]), yourTurn: tags.has('Your Turn') }); continue }
      if ((m = /^For every (\d+) cards in your trash, this Cookie gains \+(\d+) attack damage\.$/.exec(s)) && cookie && !tags.size) { c.statics.push({ k: 'atkPerTrash', every: N(m[1]), n: N(m[2]) }); continue }
      if ((m = /^During this battle, if your opponent's LV\.(\d+) Cookie faints, (.*)$/.exec(s)) && cookie && !tags.size && c.attacks.length) { c.attacks[c.attacks.length - 1].then.push({ k: 'if', c: { k: 'and', a: { k: 'killed' }, b: { k: 'battleLv', n: N(m[1]) } }, steps: steps(m[2][0].toUpperCase() + m[2].slice(1), true) }); continue }
      if ((m = /^When this Cookie is placed in your break area by an \[Arena\] card effect, (.*)$/.exec(s)) && cookie && [...tags].every((t) => t === 'Your Turn')) { c.onBroken = steps(m[1][0].toUpperCase() + m[1].slice(1), false); continue }
      if ((m = /^When one of your Cookies faints, (.*)$/.exec(s)) && cookie && !tags.size) { c.onAllyFaint = steps(m[1][0].toUpperCase() + m[1].slice(1), false); continue }
      if ((m = /^When a card is placed from your support area into your trash, (.*)$/.exec(s)) && cookie && [...tags].every((t) => t === 'Your Turn' || t === 'Once Per Turn')) { c.onSupTrashed = steps(m[1][0].toUpperCase() + m[1].slice(1), false); continue }
      if ((m = /^During this turn, when this Cookie attacks your opponent's Cookie whose remaining HP is (\d+) or more, this Cookie gains \+(\d+) attack damage\.$/.exec(s)) && cookie && !tags.size) { c.statics.push({ k: 'atkVsHp', min: N(m[1]), n: N(m[2]) }); continue }
      if ((m = /^Can be activated when your turn ends\. During this turn, if (.*?), (.*)$/.exec(s)) && cookie && !tags.size) { c.onTurnEnd.push({ costs: [], steps: [{ k: 'if', c: cond('during this turn, ' + m[1]), steps: steps(m[2][0].toUpperCase() + m[2].slice(1), false) }], may: true, text: line }); continue }
      if ((m = /^This skill can only be used once per game\. If this Cookie is in your break area, ((?:<[^>]+>\s*)*)Play this Cookie in your battle area with (\d+) HP\.$/.exec(s)) && cookie && [...tags].every((t) => t === 'Your Turn')) {
        const bc: Cost[] = []; let rb = m[1]; let cb: RegExpExecArray | null
        while ((cb = /^<([^>]+)>\s*/.exec(rb))) { bc.push(cost(cb[1])); rb = rb.slice(cb[0].length) }
        c.brkPlay = { costs: bc, hp: N(m[2]), oncePerGame: true }; continue
      }
      if ((m = /^If this Cookie is in your break area, <reveal Cookies from your hand with a total LV\. sum of (\d+)\.> Play this Cookie\. Then, place the revealed Cookies in your break area\.$/.exec(s)) && cookie && !tags.size) { c.brkPlay = { costs: [], sum: N(m[1]) }; continue }
      if ((m = /^If this Cookie is in your break area, <select 1 \[([^\]]+)\] in your trash\.> Place this Cookie in the trash\. Then, place that Cookie in the break area\.$/.exec(s)) && !tags.size) { c.brkSwap = { name: m[1] }; continue }
      if ((m = /^When this Cookie battles, your opponent cannot activate attack effects of LV\.(\d+) Cookies during this battle\.$/.exec(s)) && cookie && !tags.size) { c.statics.push({ k: 'muteAtk', lv: N(m[1]) }); continue }
      if ((m = /^When this Cookie attacks, (.*)$/.exec(s)) && cookie && !tags.size) { c.onAttack = steps(m[1][0].toUpperCase() + m[1].slice(1), false); continue }
      if ((m = /^At the end of your opponent's turn, (.*)$/.exec(s)) && cookie && !tags.size) { c.onOppTurnEnd = steps(m[1][0].toUpperCase() + m[1].slice(1), false); continue }
      const react = /^When your opponent attacks this Cookie, (.*)$/.exec(s) || /^When (?:one of )?your opponent's Cookies? attacks, (.*)$/.exec(s)
      if (react && cookie && [...tags].every((t) => t === 'Once Per Turn')) {
        let rest = react[1]
        const rc: Cost[] = []
        while ((m = /^<([^>]+)>\s*/.exec(rest))) { rc.push(cost(m[1])); rest = rest.slice(m[0].length) }
        c.onAttacked.push({ costs: rc, steps: steps(rest[0].toUpperCase() + rest.slice(1), false), once: tags.has('Once Per Turn'), selfOnly: /attacks this Cookie/.test(s), text: line })
        continue
      }
      const costs: Cost[] = []
      while ((m = /^<([^>]+)>\s*/.exec(s))) {
        s = s.slice(m[0].length)
        const alt = /^or <([^>]+)>\s*/.exec(s)
        if (alt) { costs.push({ k: 'either', a: cost(m[1]), b: cost(alt[1]) }); s = s.slice(alt[0].length) } else costs.push(cost(m[1]))
      }
      const ab = (): Ability => ({ costs, steps: steps(s, false), once: tags.has('Once Per Turn'), yourTurn: tags.has('Your Turn'), text: line })
      if (!cookie) {
        if (type === 'Stage') {
          if (first) {
            const sd = /^Place in your stage area and draw (\d+) cards? from your deck\.$/.exec(s)
            if (!sd && !/^Place in your stage area\.$/.test(s)) miss(s)
            c.play = { costs, steps: sd ? [{ k: 'draw', n: N(sd[1]), upto: false }] : [], text: line }
          } else {
            // Only an effect printed with Activate can be used at will. Anything else on a Stage is not read yet.
            if ((m = /^If (.*?), the attack cost of your \[([^\]]+)\] is reduced by (\d+) \[([RYGBPKN])\]\.$/.exec(s)) && !tags.size) { c.statics.push({ k: 'costAura', c: cond(m[1]), name: m[2], n: N(m[3]), color: m[4] }); continue }
            if ((m = /^Players with (\d+) cards or more in their support area have all their attack costs increased by (\d+) \[N\]\.$/.exec(s)) && !tags.size) { c.statics.push({ k: 'costTaxBig', min: N(m[1]), n: N(m[2]) }); continue }
            if ((m = /^Your \[([^\]]+)\] cannot be moved from the battle area by either player's effects\.$/.exec(s)) && !tags.size) { c.statics.push({ k: 'noMove', scope: 'name', name: m[1], who: 'both' }); continue }
            if ((m = /^When your \[([^\]]+)\] attacks, (.*)$/.exec(s)) && !tags.size) { c.statics.push({ k: 'allyAttack', name: m[1], steps: steps(m[2][0].toUpperCase() + m[2].slice(1), false) }); continue }
            if (/^Both players can use the effect below\.$/.test(s) && !tags.size) { c.shared = true; continue }
            if ((m = /^When your opponent places a Cookie from their battle area into the trash by effect, (.*)$/.exec(s)) && !tags.size) { c.statics.push({ k: 'oppSelfTrash', steps: steps(m[1], false) }); continue }
            if (/^Both players/.test(s) || !tags.has('Activate')) miss(s)
            c.skills.push(ab())
          }
        } else {
          const cut = /^(During this turn, if|If) (.*), the cost to activate this card is reduced by (\d+) \[([RYGBPKN])\]\.$/.exec(s)
          const anyc = /^During this turn, if your Cookie fainted, this card's activation cost becomes \[N\]\.$/.exec(s)
          if (anyc && !costs.length) { c.playCut = { c: { k: 'turn', what: 'youFainted' }, n: 0, color: 'N', any: true }; continue }
          if (cut && !costs.length) { c.playCut = { c: cond((/^During/.test(cut[1]) ? 'during this turn, ' : '') + cut[2]), n: N(cut[3]), color: cut[4] }; continue }
          if (c.play) miss(s)
          c.play = ab()
        }
        continue
      }
      if (/^\(When one of your opponent's Cookies attacks, you can redirect the attack to this Cookie\.\)$/.test(s)) { c.blocker = costs; continue }
      // Newer cards print Blocker with only its cost.
      if (tags.has('Blocker') && !s && costs.length) { c.blocker = costs; continue }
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
        if ((m = /^([^<>]*?[^<>\s])\s+(\d+)(?:\s+((?:Then,|If ).*))?$/.exec(s)) && !/\bdamage\b|^(Select|Draw|Place|Return|If|During)\b.*\b(cards?|Cookies?|deck|hand)\b/.test(m[1])) {
          c.attacks.push({ costs, name: m[1], dmg: N(m[2]), then: m[3] ? steps(m[3], true) : [], text: line })
          continue
        }
      }
      if (tags.has('Activate')) { c.skills.push(ab()); continue }
      // A cost with no label could be On Play or Activate. Guessing would play the card wrongly, so it stays out.
      if (costs.length) miss(`no label: ${s}`)
      if (tags.has('Once Per Turn') && !/^This Cookie receives -\d+ attack damage from LV\.\d+ Cookies\.$/.test(s)) miss(`[Once Per Turn] ${s}`)
      // No cost and no label: a rule that is always on.
      if ((m = /^If (.*?), this Cookie gains ([+x])(\d+) attack damage\.$/.exec(s))) { c.statics.push({ k: 'atk', n: N(m[3]), c: cond(m[1]), mult: m[2] === 'x', yourTurn: tags.has('Your Turn') }); continue }
      if (tags.has('Your Turn') && /^If this Cookie is in your battle area, your Cookies take no damage from your opponent\.$/.test(s)) { c.statics.push({ k: 'guard' }); continue }
      if (tags.has('Your Turn')) miss(`[Your Turn] ${s}`)
      if (/^If this Cookie is in the battle area, your opponent cannot use effects to move either player's Cookies from the battle area\.$/.test(s)) { c.statics.push({ k: 'noMove', scope: 'all', who: 'opp' }); continue }
      if ((m = /^(?:If (.*?), t|T)his Cookie cannot be moved from the battle area by your opponent's effects\.$/.exec(s))) { c.statics.push({ k: 'noMove', scope: 'this', who: 'opp', c: m[1] ? cond(m[1]) : undefined }); continue }
      if ((m = /^Other (.*?Cookies) in your battle area gain \+(\d+) attack damage\.$/.exec(s))) { c.statics.push({ k: 'aura', f: target(m[1]).f, n: N(m[2]), other: true }); continue }
      if ((m = /^If (.*), each cost required for this Cookie's attack becomes \[N\]\.$/.exec(s))) { c.statics.push({ k: 'costAny', c: cond(m[1]) }); continue }
      if ((m = /^If this Cookie is in your battle area, your opponent must place (\d+) Cookies in their break area when refreshing\.$/.exec(s))) { c.statics.push({ k: 'oppRefresh', n: N(m[1]) }); continue }
      if ((m = /^If this Cookie is in your battle area, your opponent cannot activate Items unless they discard (\d+) cards?\.$/.exec(s))) { c.statics.push({ k: 'itemTax', n: N(m[1]) }); continue }
      if (/^If this Cookie is in your battle area, you do not need to place Cookies in your break area when refreshing\.$/.test(s)) { c.statics.push({ k: 'freeRefresh' }); continue }
      if ((m = /^If this Cookie is in the battle area, your (.*?Cookies.*?) deal \+(\d+) effect damage\.$/.exec(s))) { c.statics.push({ k: 'fxAura', f: target(m[1]).f, n: N(m[2]) }); continue }
      if ((m = /^If (.*?), your opponent's Cookies can only attack this Cookie\.$/.exec(s))) { c.statics.push({ k: 'taunt', c: cond(m[1]) }); continue }
      if ((m = /^During the Active Phase, if (.*?), this Cookie is not set as active\.$/.exec(s))) { c.statics.push({ k: 'noUntap', c: cond(m[1]) }); continue }
      if ((m = /^If (.*?), the attack cost of this Cookie is reduced by (\d+) \[([RYGBPKN])\]\.$/.exec(s))) { c.statics.push({ k: 'costSelf', n: -N(m[2]), color: m[3], c: cond(m[1]) }); continue }
      if ((m = /^If (.*?), the attack cost of your opponent's Cookies is increased by (\d+) \[N\]\.$/.exec(s))) { c.statics.push({ k: 'costOpp', n: N(m[2]), c: cond(m[1]) }); continue }
      if ((m = /^If (.*?), this Cookie cannot attack\.$/.exec(s))) { c.statics.push({ k: 'cantAttack', c: cond(m[1]) }); continue }
      if ((m = /^If this Cookie is rested in the battle area, your opponent cannot attack without discarding (\d+) cards? from their hand\.$/.exec(s))) { c.statics.push({ k: 'attackTax', n: N(m[1]) }); continue }
      if ((m = /^If (.*?), any time this Cookie would receive (\d+) or more damage, the damage is reduced to (\d+)\.$/.exec(s))) { c.statics.push({ k: 'cap', min: N(m[2]), to: N(m[3]), c: cond(m[1]) }); continue }
      if ((m = /^If (.*?), this Cookie deals \+(\d+) attack damage\.$/.exec(s))) { c.statics.push({ k: 'atk', n: N(m[2]), c: cond(m[1]) }); continue }
      if ((m = /^Any damage of (\d+) or more received by this Cookie is reduced to (\d+)\.$/.exec(s))) { c.statics.push({ k: 'cap', min: N(m[1]), to: N(m[2]) }); continue }
      // Dark Spirit Helmet (BS11-077): "If there are 15 cards or more in your trash, your [Dark Choco Cookie] gains +1 attack damage."
      if ((m = /^If (.*?), your \[([^\]]+)\] gains \+(\d+) attack damage\.$/.exec(s)) && cookie && !tags.size) { c.statics.push({ k: 'aura', f: { name: m[2] }, n: N(m[3]), c: cond(m[1]) }); continue }
      if ((m = /^If this Cookie is in the battle area, your (.*?Cookies) gain \+(\d+) attack damage\.$/.exec(s))) { c.statics.push({ k: 'aura', f: target(m[1]).f, n: N(m[2]) }); continue }
      if ((m = /^This Cookie receives -(\d+) attack damage from LV\.(\d+) Cookies\.$/.exec(s))) { c.statics.push({ k: 'defLv', n: N(m[1]), lv: N(m[2]), once: tags.has('Once Per Turn') }); continue }
      miss(s)
    } catch (e) {
      if (!(e instanceof Miss)) throw e
      c.ok = false
      c.why.push(e.message)
    } finally {
      first = false
    }
  }
  if (kill.length) for (const a of c.attacks) a.then.push({ k: 'if', c: { k: 'killed' }, steps: kill })
  // "If the attacked Cookie is LV.1, that Cookie receives 1 damage": with nothing selected, "that Cookie" is the attacked one.
  const onBattle = (q: Cond): boolean => q.k === 'battleLv' || q.k === 'battleHp' || ((q.k === 'and' || q.k === 'or') && (onBattle(q.a) || onBattle(q.b)))
  const retarget = (list: Step[], inside: boolean) => {
    for (const st of list) {
      if (st.k === 'select') return
      if (inside && 't' in st && st.t === 'that') (st as { t: string }).t = 'battle'
      if (st.k === 'if') retarget(st.steps, inside || onBattle(st.c))
      else if (st.k === 'opt') retarget(st.steps, inside)
    }
  }
  for (const a of c.attacks) retarget(a.then, false)
  // On an Item, Trap or Stage, "this Cookie" can only be the Cookie selected just before (Ring of Eternal Flame, Passionate Hollyberry Kingdom).
  const selected = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(selected)
    else if (v && typeof v === 'object') { const o = v as Record<string, unknown>; if (o.t === 'this' && typeof o.k === 'string') o.t = 'that'; Object.values(o).forEach(selected) }
  }
  const afterSelect = (list?: Step[]) => { const i = (list || []).findIndex((st) => st.k === 'select'); if (i >= 0) selected(list!.slice(i + 1)) }
  if (!cookie) { afterSelect(c.play?.steps); for (const ab of c.skills) afterSelect(ab.steps) }
  // "If one of your Cookies faints during this battle, select ... That Cookie receives 2 damage": everything after the condition waits for the faint (Battle on the Edge).
  if (c.play) { const i = c.play.steps.findIndex((st) => st.k === 'afterBattle'); if (i >= 0 && i < c.play.steps.length - 1) { const w = c.play.steps[i] as Extract<Step, { k: 'afterBattle' }>; w.steps.push(...c.play.steps.splice(i + 1)) } }
  if (cookie && !c.attacks.length) { c.ok = false; c.why.push('no attack found') }
  if (type === 'Extra' && !c.extra && !c.awaken && c.ok) { c.ok = false; c.why.push('no Extra Deck condition found') }
  return c
}
