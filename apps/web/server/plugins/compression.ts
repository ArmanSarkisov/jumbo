import { compressPayload } from '../utils/compression'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    if (typeof response.body !== 'string') return
    if (response.headers['content-encoding']) return

    const compressed = compressPayload(getRequestHeader(event, 'accept-encoding'), response.body)
    if (!compressed) return

    response.body = compressed.body
    response.headers['vary'] = 'Accept-Encoding'
    response.headers['content-encoding'] = compressed.encoding
    delete response.headers['content-length']
  })
})
