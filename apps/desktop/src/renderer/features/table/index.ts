import { register } from '../../commands/registry'
import { registerLens, setActiveLens } from '../../registries/lenses'
import { navigate } from '../../shell/router'
import { TableLens } from './Table'

registerLens({ id: 'table', label: 'Table', order: 20, component: TableLens })
register({
  id: 'open-table',
  title: 'Open table view',
  run: () => {
    setActiveLens('table')
    navigate('graph')
  },
})
