// Haikyu's computer thinking, off the page's main thread. Its own worker with only its own brain in it (see cpu-worker-hb.ts).
import { HQ } from './hq/engine'
import { cpuChoice } from './hq/ai'
import { serve } from './cpu-serve'

serve((setup, answers, level) => cpuChoice(HQ.replay(setup as never, answers), level))
