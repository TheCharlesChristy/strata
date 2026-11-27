export interface Point {
  x: number
  y: number
}

/** Stable pseudo-random number in [0, 1) from a string and a salt (no Math.random: layouts must be repeatable). */
export function hash01(s: string, salt = 0): number {
  let h = 2166136261 ^ salt
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 100000) / 100000
}

/** Where a new node first appears: next to the mean of its already-placed neighbours, jittered. */
export function seedPosition(id: string, neighbours: readonly Point[]): Point {
  const angle = hash01(id) * Math.PI * 2
  const r = 18 + hash01(id, 1) * 30
  const spread = neighbours.length ? 1 : 6
  const n = neighbours.length || 1
  const cx = neighbours.reduce((s, p) => s + p.x, 0) / n
  const cy = neighbours.reduce((s, p) => s + p.y, 0) / n
  return { x: cx + Math.cos(angle) * r * spread, y: cy + Math.sin(angle) * r * spread }
}
