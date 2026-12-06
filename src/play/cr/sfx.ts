// Small synthesized sound effects for the CookieRun table. No audio files: every sound is a few oscillators or a burst of noise.
// The set below is the one Jeff picked by ear from the samples page (2026-12-06).
let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.55
    master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

type T = { type?: OscillatorType; to?: number; gain?: number; at?: number; attack?: number }
function tone(freq: number, dur: number, o: T = {}) {
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime + (o.at || 0)
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = o.type || 'sine'
  osc.frequency.setValueAtTime(freq, t)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.25, t + (o.attack ?? 0.012))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(master)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

type N = { type?: BiquadFilterType; q?: number; from?: number; to?: number; gain?: number; at?: number; attack?: number }
function noise(dur: number, o: N = {}) {
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime + (o.at || 0)
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = o.type || 'bandpass'
  f.Q.value = o.q ?? 1
  f.frequency.setValueAtTime(o.from ?? 1200, t)
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + (o.attack ?? 0.004))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(master)
  src.start(t)
}

const SOUNDS: Record<string, () => void> = {
  // Draw 2: a papery swish with a tiny snap
  draw: () => { noise(0.13, { q: 0.7, from: 1800, to: 6500, gain: 0.16, attack: 0.03 }); noise(0.025, { type: 'highpass', from: 4000, gain: 0.12, at: 0.11 }) },
  // Play or place 1
  place: () => { tone(190, 0.1, { to: 85, gain: 0.3 }); noise(0.05, { type: 'lowpass', from: 900, gain: 0.14 }) },
  // Attack 3: a rising arcade sweep
  attack: () => tone(200, 0.22, { to: 1400, type: 'square', gain: 0.1 }),
  // Hit 2: sub drop, crack and rumble
  hit: () => { tone(160, 0.3, { to: 38, gain: 0.6 }); noise(0.04, { type: 'highpass', from: 2500, gain: 0.3 }); noise(0.22, { type: 'lowpass', from: 900, to: 120, gain: 0.4 }); tone(70, 0.35, { to: 40, type: 'triangle', gain: 0.3, at: 0.02 }) },
  // Block 2: a shield ring
  block: () => { noise(0.03, { type: 'highpass', from: 5000, gain: 0.25 }); [1180, 1770, 2360, 2950].forEach((f, i) => tone(f, 0.55 - i * 0.08, { gain: 0.13 - i * 0.02 })); tone(300, 0.12, { to: 160, gain: 0.25 }) },
  // FLIP 2: a card turning over with a sparkle
  flip: () => { noise(0.08, { from: 2500, to: 5000, gain: 0.14 }); [784, 1175, 1568].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.14, at: 0.06 + i * 0.05 })) },
  // Effect or Item 1
  effect: () => tone(520, 0.24, { to: 800, type: 'triangle', gain: 0.18 }),
  // Trap 2: a snap and a warning sting
  trap: () => { noise(0.03, { type: 'highpass', from: 3500, gain: 0.3 }); tone(220, 0.16, { type: 'sawtooth', gain: 0.14 }); tone(311, 0.3, { type: 'sawtooth', gain: 0.14, at: 0.12 }); tone(110, 0.32, { gain: 0.25, at: 0.12 }) },
  // Heal 4: three soft bells
  heal: () => { tone(880, 0.7, { gain: 0.12, attack: 0.02 }); tone(1320, 0.6, { gain: 0.07, at: 0.12 }); tone(1760, 0.5, { gain: 0.04, at: 0.24 }) },
  // Cookie faints 2
  faint: () => { tone(420, 0.55, { to: 60, type: 'sawtooth', gain: 0.13 }); tone(210, 0.6, { to: 40, gain: 0.3 }); noise(0.4, { type: 'lowpass', from: 1200, to: 150, gain: 0.2, at: 0.1 }) },
  // An HP card or a discard sliding to the trash (not on the samples page)
  discard: () => noise(0.12, { type: 'highpass', from: 3200, to: 1400, gain: 0.1 }),
  // New turn 1
  turn: () => { tone(440, 0.3, { type: 'triangle', gain: 0.16 }); tone(660, 0.42, { type: 'triangle', gain: 0.16, at: 0.12 }) },
  // You win 2
  win: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, 0.5, { type: 'triangle', gain: 0.17, at: i * 0.1 }); tone(f / 2, 0.5, { gain: 0.1, at: i * 0.1 }) }); [1047, 1319, 1568].forEach((f) => tone(f, 1.2, { gain: 0.1, at: 0.65, attack: 0.05 })) },
  // You lose 4: a low held chord
  lose: () => { [220, 262, 311].forEach((f) => tone(f, 1.6, { gain: 0.13, attack: 0.06 })); tone(110, 1.8, { gain: 0.2, attack: 0.1 }) },
  tick: () => tone(900, 0.04, { type: 'triangle', gain: 0.08 }),
}

export function sfx(kind: string) {
  try { SOUNDS[kind]?.() } catch { /* sound is never worth breaking the game for */ }
}
