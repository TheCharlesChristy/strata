import { registerNodePanel } from '../../registries/nodePanels'
import { ClaimPanel } from './ClaimPanel'
import { ConceptPanel } from './ConceptPanel'
import { PaperPanel } from './PaperPanel'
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
