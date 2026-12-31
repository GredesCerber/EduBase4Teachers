import { afterEach, describe, expect, it } from 'vitest'
import { addForumPostApi, api, createMaterial, getMaterials, replaceMaterialFile, uploadExtraFiles, uploadMainFiles } from '@/api/axios'

const originalAdapter = api.defaults.adapter

afterEach(() => {
  api.defaults.adapter = originalAdapter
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
