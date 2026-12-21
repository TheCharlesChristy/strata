// `strata update`, `strata update --check`, `strata version` and `strata help`.
import { app } from 'electron'
import { cliArgs } from './release'
import { check, install, installKind } from './updater'

const COMMANDS = ['update', 'version', 'help'] as const
type Command = (typeof COMMANDS)[number]

const HELP = `Usage: strata [command]

  (no command)        open Strata
  update              install the newest version of Strata
  update --check      only say whether a newer version exists
  version             print the installed version
  help                show this help
`

/** The CLI command on the command line, or null to open the app as usual. */
export function cliCommand(): { command: Command; checkOnly: boolean } | null {
  const args = cliArgs(process.argv, app.isPackaged)
  const first = args.find((a) => a !== '--check')
  if (!first || !(COMMANDS as readonly string[]).includes(first)) return null
  return { command: first as Command, checkOnly: args.includes('--check') }
}

const out = (line: string) => process.stdout.write(`${line}\n`)

/** Runs a CLI command without opening a window and returns the exit code. */
export async function runCli(cmd: { command: Command; checkOnly: boolean }): Promise<number> {
  if (cmd.command === 'help') return (out(HELP.trimEnd()), 0)
  if (cmd.command === 'version') return (out(`Strata ${app.getVersion()}`), 0)

  const info = await check()
  if (info.error) return (out(info.error), 1)
  if (!info.available) return (out(`Strata ${info.current} is up to date.`), 0)
  out(`Strata ${info.latest} is available (you have ${info.current}).`)
  if (cmd.checkOnly) return (out('Run "strata update" to install it.'), 0)
  if (installKind() === 'source') {
    out('This copy runs from source. Update it with: git pull && pnpm install')
    return 1
  }
  try {
    const result = await install({ terminal: true, log: out })
    out(result.message)
    if (result.ok && result.restart) out('Close Strata if it is open, then start it again.')
    return result.ok ? 0 : 1
  } catch (err) {
    out(err instanceof Error ? err.message : String(err))
    return 1
  }
}
