import type { Handlers } from '../../ipc'
import { notImplemented } from '../../ipc'

export const handlers: Handlers = { reader: { open: notImplemented('Reader') } }
