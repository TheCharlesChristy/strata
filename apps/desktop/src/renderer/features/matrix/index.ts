import { register } from '../../commands/registry'
import { registerLens, setActiveLens } from '../../registries/lenses'
import { navigate } from '../../shell/router'
import { MatrixLens } from './Matrix'

registerLens({ id: 'matrix', label: 'Matrix', order: 40, component: MatrixLens })
register({
  id: 'open-matrix',
  title: 'Open matrix view',
  run: () => {
    setActiveLens('matrix')
    navigate('graph')
  },
})
