import { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios'
import type { DemoApi } from './api'

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Hands the requests of the ordinary API client to the demo API instead of the network. */
export function demoAdapter(api: DemoApi, delay = 120): AxiosAdapter {
  return async (config) => {
    const upload = config.data instanceof FormData
    // A short wait, so that the pages show the same loading states as with a server
    for (const part of upload ? [0.35, 0.8, 1] : [1]) {
      await pause(delay)
      if (upload) config.onUploadProgress?.({ loaded: part * 100, total: 100, bytes: 0, lengthComputable: true })
    }
    const auth = String(config.headers.get('Authorization') ?? '')
    const { status, data } = await api.handle({
      method: config.method ?? 'get',
      path: String(config.url),
      params: config.params,
      body: upload || config.data === undefined ? config.data : JSON.parse(config.data),
      token: auth.startsWith('Bearer ') ? auth.slice(7) : null,
    })
    const response: AxiosResponse = { data, status, statusText: '', headers: {}, config, request: null }
    if (!config.validateStatus || config.validateStatus(status)) return response
    throw new AxiosError(`Request failed with status code ${status}`, AxiosError.ERR_BAD_REQUEST, config, null, response)
  }
}
