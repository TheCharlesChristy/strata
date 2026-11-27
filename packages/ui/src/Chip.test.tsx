import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Chip } from './Chip'

describe('Chip', () => {
  it('renders the label and design colour for each status', () => {
    const html = renderToStaticMarkup(<Chip status="to-read" />)
    expect(html).toContain('To read')
    expect(html).toContain('var(--toread-bg)')
    expect(renderToStaticMarkup(<Chip status="read" />)).toContain('var(--read-fg)')
  })
})
