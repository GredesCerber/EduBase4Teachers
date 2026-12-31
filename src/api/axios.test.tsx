import { afterEach, describe, expect, it } from 'vitest'
import { addForumPostApi, api, createMaterial, getMaterials, replaceMaterialFile, serverUrl, uploadExtraFiles, uploadMainFiles } from '@/api/axios'

const originalAdapter = api.defaults.adapter
const originalBaseURL = api.defaults.baseURL

afterEach(() => {
  api.defaults.adapter = originalAdapter
  api.defaults.baseURL = originalBaseURL
})

describe('request timeout', () => {
  it('does not limit file uploads, only other requests', async () => {
    const timeouts: Array<number | undefined> = []
    api.defaults.adapter = (config) => {
      timeouts.push(config.timeout)
      return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config })
    }
    const file = new File(['x'], 'plan.pdf', { type: 'application/pdf' })
    const fields = { title: 'T', subject: 'S', grade: '5', type: 'Конспект' }

    await createMaterial({ ...fields, file })
    await replaceMaterialFile(1, { ...fields, file })
    await uploadMainFiles(1, [file])
    await uploadExtraFiles(1, [file])
    await addForumPostApi(1, { content: '', files: [file] })
    expect(timeouts).toEqual([0, 0, 0, 0, 0])

    await getMaterials()
    expect(timeouts[5]).toBeGreaterThan(0)
  })
})

describe('serverUrl', () => {
  it('keeps a path on the address of the page, or puts it on the address of the API', () => {
    api.defaults.baseURL = '/api'
    expect(serverUrl('/uploads/C%23.pdf')).toBe('/uploads/C%23.pdf')
    expect(serverUrl('/api/files/3/download')).toBe('/api/files/3/download')
    api.defaults.baseURL = 'https://api.example.com/api'
    expect(serverUrl('/uploads/C%23.pdf')).toBe('https://api.example.com/uploads/C%23.pdf')
    api.defaults.baseURL = 'https://api.example.com/api/'
    expect(serverUrl('/api/files/3/download')).toBe('https://api.example.com/api/files/3/download')
  })
})
