import { register } from '../../commands/registry'
import type { RouteDef } from '../../shell/routes'
import { navigate } from '../../shell/router'
import { GetPdfsScreen } from './GetPdfsScreen'
import './get-pdfs.css'

register({ id: 'get-pdfs.open', title: 'Get missing PDFs…', run: () => navigate('get-pdfs') })

export const route: RouteDef = {
  id: 'get-pdfs',
  label: 'Get PDFs',
  component: GetPdfsScreen,
  order: 36,
  parent: 'papers',
}
