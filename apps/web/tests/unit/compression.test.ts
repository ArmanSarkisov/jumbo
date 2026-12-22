import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { compressPayload } from '../../server/utils/compression'

describe('compressPayload', () => {
  const largePayload = JSON.stringify({
    stores: Array.from({ length: 100 }, (_, i) => ({ id: i, open: true })),
  })

  it('compresses payloads >= 1 KiB with Brotli when accepted', () => {
    const compressed = compressPayload('gzip, deflate, br', largePayload)

    expect(compressed).not.toBeNull()
    expect(compressed!.encoding).toBe('br')
    expect(compressed!.body.byteLength).toBeLessThan(Buffer.byteLength(largePayload))
    expect(brotliDecompressSync(compressed!.body).toString('utf8')).toBe(largePayload)
  })

  it('falls back to gzip when Brotli is not accepted', () => {
    const compressed = compressPayload('gzip, deflate', largePayload)

    expect(compressed).not.toBeNull()
    expect(compressed!.encoding).toBe('gzip')
    expect(gunzipSync(compressed!.body).toString('utf8')).toBe(largePayload)
  })

  it('skips compression for small payloads or clients without Accept-Encoding', () => {
    expect(compressPayload('br, gzip', '{"ok":true}')).toBeNull()
    expect(compressPayload(undefined, largePayload)).toBeNull()
  })
})
