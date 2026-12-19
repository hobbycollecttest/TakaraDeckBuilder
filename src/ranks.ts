// Ranked tiers (Jeff 2026-12-19): animals that hatch from eggs. Everyone starts as an Egg at 1000 points. Egg has
// no Bronze, Silver or Gold; from Chick up each animal has all three. Every step up is 50 points, so Chick Bronze
// is 1050 and the top, Dragon Gold, is 2050.
export const ANIMALS = [
  { name: 'Chick', icon: '🐣' },
  { name: 'Duck', icon: '🦆' },
  { name: 'Turtle', icon: '🐢' },
  { name: 'Snake', icon: '🐍' },
  { name: 'Eagle', icon: '🦅' },
  { name: 'Dinosaur', icon: '🦖' },
  { name: 'Dragon', icon: '🐉' },
] as const
export const EGG = { name: 'Egg', icon: '🥚' }
export const METALS = ['Bronze', 'Silver', 'Gold'] as const
export const START = 1000
export const STEP = 50
const TOP = ANIMALS.length * METALS.length

export type Tier = { animal: string; icon: string; metal: (typeof METALS)[number] | ''; label: string; step: number; next: number | null }
/** The tier for a rating: step 0 is Egg (1000 and below), then each animal's Bronze, Silver and Gold. `next` is the rating of the next tier up. */
export function tierOf(rating: number): Tier {
  const step = Math.max(0, Math.min(TOP, Math.floor((rating - START) / STEP)))
  const next = step < TOP ? START + (step + 1) * STEP : null
  if (step === 0) return { animal: EGG.name, icon: EGG.icon, metal: '', label: EGG.name, step, next }
  const a = ANIMALS[Math.floor((step - 1) / METALS.length)]
  const metal = METALS[(step - 1) % METALS.length]
  return { animal: a.name, icon: a.icon, metal, label: `${a.name} ${metal}`, step, next }
}
