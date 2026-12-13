// MARVEL HERO RUSH's computer thinking, off the page's main thread. Its own worker with only its own brain in it (see cpu-worker-hb.ts).
import { MHR } from './mhr/engine'
import { cpuChoice } from './mhr/ai'
import { serve } from './cpu-serve'

serve((setup, answers, level) => cpuChoice(MHR.replay(setup as never, answers), level))
