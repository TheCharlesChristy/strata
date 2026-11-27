import { registerSlot } from '../../registries/slots'
import { AiPaperPanel } from './AiPaperPanel'
import './ai.css'

registerSlot('paper.panel', 'claude', AiPaperPanel)
