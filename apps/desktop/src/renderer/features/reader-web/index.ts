import { registerSlot } from '../../registries/slots'
import { WebPane } from './WebPane'
import './reader-web.css'

registerSlot('reader.webview', 'web', WebPane)
