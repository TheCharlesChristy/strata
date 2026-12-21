import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { openVault } from '../vault/session'
import * as web from './view'

const readerWeb: StrataApi['readerWeb'] = {
  show: web.show,
  setBounds: web.setBounds,
  hide: web.hide,
  state: web.state,
  control: web.control,
  openExternal: web.openExternal,
  openPdfLink: web.openPdfLink,
  savePdf: (paperId) => web.savePdf(paperId, openVault()?.path ?? null),
}

export const handlers: Handlers = { readerWeb }
