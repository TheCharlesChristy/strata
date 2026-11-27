import type { StrataApi } from '../../../shared/api'
import { notImplemented } from '../../ipc'

export const importer: StrataApi['import'] = { doi: notImplemented('Import by DOI') }
