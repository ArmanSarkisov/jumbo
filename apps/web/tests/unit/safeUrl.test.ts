import { describe, expect, it } from 'vitest'
import { toSafeExternalUrl } from '../../app/utils/safeUrl'

describe('toSafeExternalUrl (CR-008)', () => {
  it('allows valid http and https URLs', () => {
    expect(toSafeExternalUrl('https://www.jumbo.com/winkels/jumbo-eindhoven')).toBe(
      'https://www.jumbo.com/winkels/jumbo-eindhoven',
    )
    expect(toSafeExternalUrl('  http://example.com/store  ')).toBe('http://example.com/store')
  })

  it('blocks unsafe protocols and malformed URLs', () => {
    expect(toSafeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(toSafeExternalUrl('JAVASCRIPT:void(0)')).toBeNull()
    expect(toSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(toSafeExternalUrl('not-a-url')).toBeNull()
    expect(toSafeExternalUrl('')).toBeNull()
    expect(toSafeExternalUrl(null)).toBeNull()
  })
})
