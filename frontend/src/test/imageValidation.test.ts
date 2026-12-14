import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_IMAGE_BYTES,
  validateImageFile,
} from '../api/imageValidation'

function fileWithBytes(bytes: number[], name = 'digit.png', type = 'image/png') {
  return new File([new Uint8Array(bytes)], name, { type })
}

describe('frontend image validation', () => {
  beforeEach(() => {
    vi.mocked(createImageBitmap).mockReset()
    vi.mocked(createImageBitmap).mockResolvedValue({
      close: vi.fn(),
    } as unknown as ImageBitmap)
  })

  it('accepts valid PNG and JPEG signatures', async () => {
    await expect(validateImageFile(fileWithBytes([137,80,78,71,13,10,26,10]))).resolves.toBeUndefined()
    await expect(validateImageFile(fileWithBytes([255,216,255,224], 'digit.jpg', 'image/jpeg'))).resolves.toBeUndefined()
  })

  it('accepts a valid file exactly at the 5 MB limit', async () => {
    const exact = new File(
      [new Uint8Array(MAX_IMAGE_BYTES)],
      'exact.png',
      { type: 'image/png' },
    )
    const bytes = new Uint8Array(await exact.slice(0, 12).arrayBuffer())
    bytes.set([137,80,78,71,13,10,26,10])
    const exactWithSignature = new File(
      [bytes, new Uint8Array(MAX_IMAGE_BYTES - bytes.length)],
      'exact.png',
      { type: 'image/png' },
    )
    await expect(validateImageFile(exactWithSignature)).resolves.toBeUndefined()
  })

  it('rejects unsupported and corrupted file content', async () => {
    await expect(validateImageFile(fileWithBytes([71,73,70,56], 'digit.gif', 'image/gif')))
      .rejects.toThrow('PNG or JPEG')
    vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error('decode failed'))
    await expect(validateImageFile(fileWithBytes([137,80,78,71,13,10,26,10])))
      .rejects.toThrow('corrupt')
  })

  it('rejects files above the 5 MB limit', async () => {
    const oversized = new File(
      [new Uint8Array(MAX_IMAGE_BYTES + 1)],
      'large.png',
      { type: 'image/png' },
    )
    await expect(validateImageFile(oversized)).rejects.toThrow('5 MB')
  })
})
