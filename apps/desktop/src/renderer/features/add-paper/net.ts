import type { PaperMeta } from '@strata/core'

/**
 * The one place that talks to the import-net API: `importNet.lookup(doiOrUrl)` resolves a DOI or
 * a landing-page URL to metadata. Typed locally so this feature does not depend on that slice's
 * file; when `importNet` has no `lookup`, the DOI/URL tab says so instead of failing.
 */
type Lookup = (input: string) => Promise<PaperMeta>

export const netLookup = (): Lookup | null =>
  (window.strata.importNet as unknown as { lookup?: Lookup }).lookup ?? null
