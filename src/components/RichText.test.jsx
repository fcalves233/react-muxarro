import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import RichText from './RichText.jsx'

const html = (text) => render(<RichText>{text}</RichText>).container.innerHTML

describe('RichText', () => {
  it('draws each mark', () => {
    expect(html('a **b** c *d* e ==f== g\nh'))
      .toBe('a <strong>b</strong> c <em>d</em> e <span class="hl">f</span> g<br>h')
  })

  it('leaves plain text and stray marks alone, and never reads HTML', () => {
    expect(html('2 * 3 = 6')).toBe('2 * 3 = 6')
    expect(html('<b>x</b>')).toBe('&lt;b&gt;x&lt;/b&gt;')
  })
})
