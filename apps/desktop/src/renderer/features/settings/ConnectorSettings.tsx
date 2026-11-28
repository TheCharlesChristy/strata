import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import type { ConnectorInfo } from '@shared/api/ai'
import { toast } from '../../toasts/toasts'

const quote = (s: string) => (/[\s"'\\$`]/.test(s) ? `"${s.replace(/(["\\$`])/g, '\\$1')}"` : s)

/**
 * Setup for using Strata from Claude Desktop or Claude Code through the connector (MCP). Claude runs
 * it with the user's own Claude plan; Strata never sees their Claude sign-in.
 */
export function ConnectorSettings() {
  const [info, setInfo] = useState<ConnectorInfo | null>(null)
  useEffect(() => void window.strata.ai.connector().then(setInfo), [])
  if (!info) return null

  const copy = (text: string, what: string) =>
    void navigator.clipboard.writeText(text).then(
      () => toast(`${what} copied`),
      () => toast('Could not copy; select the text instead'),
    )
  const ready = info.script && info.vault
  const env = Object.entries(info.env)
  const code = ready
    ? [
        'claude mcp add strata',
        ...env.map(([k, v]) => `-e ${k}=${quote(v)}`),
        `-- ${quote(info.command)} ${quote(info.script!)} --vault ${quote(info.vault!)}`,
      ].join(' ')
    : ''
  const server = {
    command: info.command,
    args: [info.script, '--vault', info.vault],
    ...(env.length ? { env: info.env } : {}),
  }
  const desktop = ready ? JSON.stringify({ mcpServers: { strata: server } }, null, 2) : ''

  return (
    <div className="settings-section settings-ai">
      <h2>Use Strata from Claude Desktop or Claude Code</h2>
      <small>
        The Strata connector lets Claude, signed in with your own Claude plan, read this vault and
        write summaries and suggested values back. Suggestions wait for you in the paper panel, and
        nothing touches your notes. It runs on this computer only while Claude uses it.
      </small>
      {!info.vault && <p className="settings-value">Open a vault first.</p>}
      {!info.script && (
        <p className="settings-value">
          Build the connector once: <code>pnpm --filter @strata/mcp build</code>, then reopen
          Settings.
        </p>
      )}
      {ready && (
        <>
          <label className="settings-field">
            <span>Claude Code: run this in a terminal</span>
            <pre className="settings-code">{code}</pre>
            <span className="settings-row">
              <Button onClick={() => copy(code, 'Command')}>Copy command</Button>
            </span>
          </label>
          <label className="settings-field">
            <span>Claude Desktop: add to claude_desktop_config.json, then restart Claude</span>
            <pre className="settings-code">{desktop}</pre>
            <span className="settings-row">
              <Button onClick={() => copy(desktop, 'Configuration')}>Copy configuration</Button>
            </span>
            <small>
              In Claude Desktop: Settings → Developer → Edit Config. If the file already has an
              "mcpServers" section, add the "strata" entry inside it.
            </small>
          </label>
          <small>
            Then ask Claude things like “Summarise the papers I haven’t read in my Strata vault” or
            “Suggest Methodology values for uncoded papers”.
            {info.command === 'node' && ' Node.js must be installed.'}
          </small>
        </>
      )}
    </div>
  )
}
