import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { AiModel, AiResult } from '../../../shared/api'
import { SYSTEM } from './prompts'

type Content = Anthropic.Beta.BetaContentBlockParam[]

/**
 * Request options shared by every call. Opus and Sonnet get the server-side fallback, so a
 * request a safety classifier declines is retried on a suitable model instead of failing;
 * Haiku has no server-side fallback, so it is sent without it.
 */
function base(model: AiModel) {
  const fallback = model !== 'claude-haiku-5-5'
  return {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    ...(fallback
      ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
      : {}),
  }
}

const text = (m: Anthropic.Beta.BetaMessage) =>
  m.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('\n')
    .trim()

/** Turns API errors into a sentence the user can act on; the API key is never echoed. */
export function explain(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError)
    return 'The API key was rejected. Check it in Settings.'
  if (err instanceof Anthropic.PermissionDeniedError)
    return 'This API key is not allowed to use that model.'
  if (err instanceof Anthropic.RateLimitError)
    return 'Claude is busy or your rate limit was reached. Try again in a minute.'
  if (err instanceof Anthropic.BadRequestError)
    return `Claude could not process the request: ${err.message}`
  if (err instanceof Anthropic.APIConnectionError)
    return 'Could not reach Claude. Check your internet connection.'
  if (err instanceof Anthropic.APIError)
    return `Claude returned an error (${err.status}). Try again later.`
  return err instanceof Error ? err.message : String(err)
}

export function client(apiKey: string): Anthropic {
  return new Anthropic({ apiKey })
}

async function guard<T>(run: () => Promise<T>): Promise<AiResult<T>> {
  try {
    return { ok: true, value: await run() }
  } catch (err) {
    return { ok: false, message: explain(err) }
  }
}

const declined = 'Claude declined this request.'

export const ping = (c: Anthropic, model: AiModel) =>
  guard(async () => {
    await c.beta.messages.create({
      ...base(model),
      max_tokens: 16,
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: 'Reply with the word ok.' }],
    })
    return null
  })

export const summarise = (c: Anthropic, model: AiModel, paper: Content, task: string) =>
  guard(async () => {
    const m = await c.beta.messages.create({
      ...base(model),
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: [...paper, { type: 'text', text: task }] }],
    })
    if (m.stop_reason === 'refusal') throw new Error(declined)
    const out = text(m)
    if (!out) throw new Error('Claude returned an empty summary.')
    return out
  })

/** Structured output: the response is validated against `schema` by the SDK. */
export const extract = <T>(
  c: Anthropic,
  model: AiModel,
  paper: Content,
  task: string,
  schema: Parameters<typeof betaZodOutputFormat>[0],
) =>
  guard(async () => {
    const m = await c.beta.messages.parse({
      ...base(model),
      output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
      messages: [{ role: 'user', content: [...paper, { type: 'text', text: task }] }],
    })
    if (m.stop_reason === 'refusal') throw new Error(declined)
    if (!m.parsed_output) throw new Error('Claude returned an answer Strata could not read.')
    return m.parsed_output as T
  })
