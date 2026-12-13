// CookieRun's computer thinking, off the page's main thread. Its own worker with only its own brain in it (see cpu-worker-hb.ts).
import { Match } from './cr/engine'
import { cpuChoice } from './cr/ai'
import { serve } from './cpu-serve'

serve((setup, answers, level) => cpuChoice(Match.replay(setup as never, answers), level))
