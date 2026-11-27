import { Welcome } from './features/welcome'
import { useVault } from './lib/vault'
import { GlobalUi, Shell } from './shell/Shell'

export function App() {
  const vault = useVault()
  return (
    <>
      {vault ? <Shell /> : <Welcome />}
      <GlobalUi />
    </>
  )
}
