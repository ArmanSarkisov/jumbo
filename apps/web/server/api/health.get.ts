export default defineEventHandler((event) => {
  setResponseHeader(event, 'cache-control', 'no-store')

  return {
    status: 'ok',
    service: 'jumbo-web',
    version: process.env.APP_VERSION || '1.0.0',
    revision: process.env.BUILD_SHA || 'dev',
  }
})
