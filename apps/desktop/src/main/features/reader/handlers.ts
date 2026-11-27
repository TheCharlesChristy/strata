import type { StrataApi } from '../../../shared/api'
import { notImplemented } from '../../ipc'

export const reader: StrataApi['reader'] = { open: notImplemented('Reader') }
