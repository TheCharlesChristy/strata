/**
 * Strata connector for Claude Desktop and Claude Code (MCP over stdio). Usage:
 *   strata-mcp --vault /path/to/vault
 * Claude starts this process and talks to it over stdin/stdout; nothing listens on the network.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { openLibrary } from './library'
import { createServer } from './tools'

const at = process.argv.indexOf('--vault')
const vault = at > 0 ? process.argv[at + 1] : process.env['STRATA_VAULT']
if (!vault) {
  process.stderr.write('Usage: strata-mcp --vault /path/to/your/strata/vault\n')
  process.exit(1)
}
const server = createServer(await openLibrary(vault))
await server.connect(new StdioServerTransport())
