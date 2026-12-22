import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const MIN_COMPRESS_BYTES = 1_024

export interface CompressedPayload {
  encoding: 'br' | 'gzip'
  body: Buffer
}

export function compressPayload(
  acceptEncoding: string | string[] | undefined,
  body: string | Buffer,
): CompressedPayload | null {
  const header = Array.isArray(acceptEncoding)
    ? acceptEncoding.join(', ')
    : (acceptEncoding ?? '')
  if (!header) return null

  const raw = typeof body === 'string' ? Buffer.from(body, 'utf8') : body
  if (raw.byteLength < MIN_COMPRESS_BYTES) return null

  if (/\bbr\b/i.test(header)) {
    return {
      encoding: 'br',
      body: brotliCompressSync(raw, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 4 },
      }),
    }
  }

  if (/\bgzip\b/i.test(header)) {
    return {
      encoding: 'gzip',
      body: gzipSync(raw, { level: 6 }),
    }
  }

  return null
}
