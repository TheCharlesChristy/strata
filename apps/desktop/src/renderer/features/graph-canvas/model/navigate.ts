export interface Spot {
  id: string
  x: number
  y: number
}

/** Keyboard navigation: the nearest node in the direction of an arrow key (within a ~60 degree cone). */
export function nextInDirection(
  spots: readonly Spot[],
  fromId: string,
  dx: number,
  dy: number,
): string | null {
  const from = spots.find((s) => s.id === fromId)
  if (!from) return spots[0]?.id ?? null
  let best: { id: string; d: number } | null = null
  for (const s of spots) {
    if (s.id === fromId) continue
    const [vx, vy] = [s.x - from.x, s.y - from.y]
    const d = Math.hypot(vx, vy)
    if (d === 0 || (vx * dx + vy * dy) / d < 0.5) continue
    if (!best || d < best.d) best = { id: s.id, d }
  }
  return best?.id ?? null
}
