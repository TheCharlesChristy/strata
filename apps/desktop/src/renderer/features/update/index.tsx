import { useEffect } from 'react'
import { registerSlot } from '../../registries/slots'
import { navigate } from '../../shell/router'
import { toast } from '../../toasts/toasts'

/** Once per launch, a few seconds in: say so when a newer Strata is out. Silent on any error. */
function UpdateNotice() {
  useEffect(() => {
    const timer = setTimeout(() => {
      void window.strata.update
        .check(true)
        .then((info) => {
          if (info.available && info.installKind !== 'source')
            toast(`Strata ${info.latest} is available`, {
              label: 'Update',
              run: () => navigate('settings'),
            })
        })
        .catch(() => {})
    }, 5000)
    return () => clearTimeout(timer)
  }, [])
  return null
}

registerSlot('app.overlay', 'update-notice', UpdateNotice)
