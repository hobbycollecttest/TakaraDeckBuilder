// CookieRun's computer thinking, off the page's main thread. Its own worker with only its own brain in it (see cpu-worker-hb.ts).
import { Match, type Setup } from './cr/engine'
import { cpuChoice } from './cr/ai'
import { open, table } from './cr/super/brain'
import { serve } from './cpu-serve'

// The super bot is Expert. Until its brain is here (or if it can not be fetched) the older Expert answers.
const brain = fetch(new URL('./cr/super/brain.bin', import.meta.url))
  .then((r) => { if (!r.ok) throw new Error(`brain ${r.status}`); return r.arrayBuffer() })
  .then((b) => table(open(b)))
  .catch((e) => { console.warn('super bot not loaded', e); return null })

serve(async (setup, answers, level) => {
  const m = Match.replay(setup as never, answers), old = () => cpuChoice(m, level), k = m.req?.kind
  if (level !== 'expert' || k === 'rps' || k === 'toss') return old()
  const b = await brain
  if (!b) return old()
  try { return b(setup as Setup, answers) } catch (e) { console.warn('super bot failed', e); return old() }
})
