import { register } from '../../commands/registry'
import { registerNodePanel } from '../../registries/nodePanels'
import { getSelection } from '../../stores/selection'
import { ClaimPanel } from './ClaimPanel'
import { ConceptPanel } from './ConceptPanel'
import { PaperPanel, setPaperStatus, STATUSES } from './PaperPanel'
import { ProjectPanel } from './ProjectPanel'
import { RqPanel } from './RqPanel'
import { DimensionPanel, ValuePanel } from './ValuePanel'
import './graph-panel.css'

registerNodePanel('paper', PaperPanel)
registerNodePanel('rq', RqPanel)
registerNodePanel('value', ValuePanel)
registerNodePanel('dimension', DimensionPanel)
registerNodePanel('claim', ClaimPanel)
registerNodePanel('concept', ConceptPanel)
registerNodePanel('project', ProjectPanel)

// Keyboard path for the status control: command palette entries acting on the selected paper.
for (const s of STATUSES)
  register({
    id: `paper.mark-${s.id}`,
    title: `Mark selected paper as ${s.label}`,
    run() {
      const { projectId, nodeIds } = getSelection()
      const node = nodeIds[0]
      if (projectId && node?.startsWith('paper:'))
        void setPaperStatus(node.slice('paper:'.length), projectId, s.id)
    },
  })
