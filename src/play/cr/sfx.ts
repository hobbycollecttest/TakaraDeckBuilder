// Small synthesized sound effects for the CookieRun table. No audio files: every sound is a few oscillators or a burst of noise.
let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(freq: number, dur: number, opt: { type?: OscillatorType; to?: number; gain?: number; at?: number } = {}) {
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime + (opt.at || 0)
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = opt.type || 'sine'
  o.frequency.setValueAtTime(freq, t)
  if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(opt.gain ?? 0.25, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function noise(dur: number, opt: { type?: BiquadFilterType; from?: number; to?: number; gain?: number; at?: number } = {}) {
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime + (opt.at || 0)
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = opt.type || 'bandpass'
  f.frequency.setValueAtTime(opt.from ?? 1200, t)
  if (opt.to) f.frequency.exponentialRampToValueAtTime(opt.to, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(opt.gain ?? 0.2, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(master)
  src.start(t)
}

const SOUNDS: Record<string, () => void> = {
  draw: () => noise(0.11, { type: 'highpass', from: 2200, to: 5200, gain: 0.12 }),
  place: () => { tone(190, 0.1, { to: 85, gain: 0.3 }); noise(0.05, { type: 'lowpass', from: 900, gain: 0.14 }) },
  attack: () => noise(0.24, { from: 380, to: 2400, gain: 0.26 }),
  hit: () => { tone(130, 0.2, { to: 48, gain: 0.42 }); noise(0.13, { type: 'lowpass', from: 700, gain: 0.3 }) },
  block: () => { tone(880, 0.3, { type: 'triangle', gain: 0.2 }); tone(1320, 0.34, { type: 'triangle', gain: 0.14, at: 0.02 }) },
  flip: () => { tone(660, 0.09, { type: 'triangle', gain: 0.2 }); tone(990, 0.14, { type: 'triangle', gain: 0.2, at: 0.09 }) },
  effect: () => tone(520, 0.24, { to: 800, type: 'triangle', gain: 0.18 }),
  trap: () => { tone(300, 0.12, { type: 'square', gain: 0.1 }); tone(450, 0.2, { type: 'square', gain: 0.1, at: 0.1 }) },
  heal: () => [600, 800, 1000].forEach((f, i) => tone(f, 0.16, { gain: 0.14, at: i * 0.07 })),
  faint: () => tone(320, 0.42, { to: 70, type: 'sawtooth', gain: 0.14 }),
  discard: () => noise(0.12, { type: 'highpass', from: 3200, to: 1400, gain: 0.1 }),
  turn: () => { tone(440, 0.3, { type: 'triangle', gain: 0.16 }); tone(660, 0.42, { type: 'triangle', gain: 0.16, at: 0.12 }) },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.2, at: i * 0.13 })),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.36, { type: 'triangle', gain: 0.18, at: i * 0.18 })),
  tick: () => tone(900, 0.04, { type: 'triangle', gain: 0.08 }),
}

export function sfx(kind: string) {
  try { SOUNDS[kind]?.() } catch { /* sound is never worth breaking the game for */ }
}
