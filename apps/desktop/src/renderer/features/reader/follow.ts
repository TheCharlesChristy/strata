import { createStore } from '../../lib/store'

/**
 * A request to bring a page of an open paper into view, for features that follow along in the PDF
 * (read aloud). The viewer of that paper scrolls there when the page is off screen.
 */
export const showPage = createStore<{ paperId: string; page: number } | null>(null)
