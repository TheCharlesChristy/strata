import { createNetImporter } from '@strata/core'
import { readJson } from '../../jsonStore'
import { nodeNetEnv } from './env'

/** Contact email is read from settings.json per request so a change in Settings applies at once. */
let contactEmail = ''
export const net = createNetImporter(nodeNetEnv, () => contactEmail)
export const refreshEmail = async () =>
  void (contactEmail =
    (await readJson<{ contactEmail?: string }>('settings.json', {})).contactEmail?.trim() ?? '')
