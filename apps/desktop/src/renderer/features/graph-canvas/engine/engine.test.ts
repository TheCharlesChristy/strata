import { describe, expect, it } from 'vitest'
import type { Edge, GraphData, GraphNode } from '@strata/core'
import { anchorSlot } from '../model/lens'
import { Layout } from './layoutCore'
import { layoutJob, newScene, syncScene } from './scene'

const rq = (i: number): GraphNode => ({
  id: `rq:${i}`,
  kind: 'rq',
  label: `RQ${i}`,
  degree: 0,
  ghost: false,
})
const paper = (i: number): GraphNode => ({
  id: `paper:${i}`,
  kind: 'paper',
  label: `Paper ${i}`,
  degree: 1,
  ghost: false,
})

/** `n` papers spread over `k` research questions, nothing real in it. */
function fictional(n: number, k: number): GraphData {
  const nodes = [
    ...Array.from({ length: k }, (_, i) => rq(i)),
    ...Array.from({ length: n }, (_, i) => paper(i)),
  ]
  const edges: Edge[] = Array.from({ length: n }, (_, i) => ({
    source: `paper:${i}`,
    target: `rq:${i % k}`,
    kind: 'informs',
    status: 'confirmed',
  }))
  return { nodes, edges }
}

describe('scene', () => {
  it('keeps existing nodes in place and seeds new ones next to their neighbours', () => {
    const scene = newScene()
    const data = fictional(5, 2)
    syncScene(scene, data, { kind: 'rq' })
    scene.mergeNodeAttributes('rq:0', { x: 500, y: 500 })
    scene.mergeNodeAttributes('paper:0', { x: 520, y: 480 })
    const before = scene.getNodeAttributes('paper:2')

    const next = fictional(7, 2)
    const fresh = syncScene(scene, next, { kind: 'rq' })

    expect(fresh.sort()).toEqual(['paper:5', 'paper:6'])
    expect(scene.getNodeAttributes('paper:2')).toMatchObject({ x: before.x, y: before.y })
    const anchor = scene.getNodeAttributes('rq:1')
    const seeded = scene.getNodeAttributes('paper:5') // linked to rq:1
    expect(Math.hypot(seeded.x - anchor.x, seeded.y - anchor.y)).toBeLessThan(60)
  })

  it('drops removed nodes and their edges', () => {
    const scene = newScene()
    syncScene(scene, fictional(4, 2), { kind: 'rq' })
    syncScene(scene, fictional(2, 2), { kind: 'rq' })
    expect(scene.order).toBe(4)
    expect(scene.size).toBe(2)
  })
})

describe('layout core', () => {
  it('lays out 1,000 papers around fixed anchors, in small steps the worker can yield between', () => {
    const k = 8
    const data = fictional(1000, k)
    const scene = newScene()
    syncScene(scene, data, { kind: 'rq' })
    data.nodes.slice(0, k).forEach((n, i) => {
      const s = anchorSlot(i)
      scene.mergeNodeAttributes(n.id, { x: s.x, y: s.y })
    })
    const free = new Set(data.nodes.slice(k).map((n) => n.id))
    const job = layoutJob(scene, free, 400)
    const layout = new Layout(job)

    let worstStep = 0
    let xy = job.xy
    for (let done = 0; done < job.iterations; done += 8) {
      const t = performance.now()
      xy = layout.step(8)
      worstStep = Math.max(worstStep, performance.now() - t)
    }

    // Anchors did not move.
    for (let i = 0; i < k; i++) {
      const s = anchorSlot(i)
      expect([xy[2 * job.ids.indexOf(`rq:${i}`)], xy[2 * job.ids.indexOf(`rq:${i}`) + 1]]).toEqual([
        Math.fround(s.x),
        Math.fround(s.y),
      ])
    }
    // Papers sit nearer to their own RQ than to the others.
    let near = 0
    for (let p = 0; p < 1000; p++) {
      const at = job.ids.indexOf(`paper:${p}`)
      const dist = (r: number) => {
        const j = job.ids.indexOf(`rq:${r}`)
        return Math.hypot(xy[2 * at]! - xy[2 * j]!, xy[2 * at + 1]! - xy[2 * j + 1]!)
      }
      const own = p % k
      if (Array.from({ length: k }, (_, r) => r).every((r) => r === own || dist(own) < dist(r)))
        near++
    }
    expect(near / 1000).toBeGreaterThan(0.9)
    // A step is short enough for the worker to take a cancel between steps (generous bound: CI is noisy).
    expect(worstStep).toBeLessThan(1000)
  }, 60_000)
})
