import { toast } from '../../toasts/toasts'

/** Adds OpenAlex ids and citation links to freshly imported papers; best effort and silent on failure. */
export async function enrichInBackground(paperIds: readonly string[]): Promise<void> {
  for (const id of new Set(paperIds)) await window.strata.importNet.enrich(id)
}

/** Downloads a legal open-access PDF for a paper and says how it went. */
export async function fetchOpenAccessPdf(paperId: string): Promise<void> {
  toast('Looking for an open-access PDF…')
  const res = await window.strata.importNet.fetchPdf(paperId)
  toast(
    res.ok
      ? 'PDF saved to your library. Double-click the paper to read it'
      : res.error.kind === 'no-open-access'
        ? 'No open-access PDF found. Add one by dropping the file into the window'
        : `Could not fetch the PDF: ${res.error.message}`,
  )
}
