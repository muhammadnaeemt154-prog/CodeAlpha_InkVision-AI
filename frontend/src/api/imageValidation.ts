export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export class ImageValidationError extends Error {}

function hasPngSignature(bytes: Uint8Array) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  return signature.every((value, index) => bytes[index] === value)
}

function hasJpegSignature(bytes: Uint8Array) {
  return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
}

async function decodeFile(file: File) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    bitmap.close()
    return
  }

  await new Promise<void>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve()
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('The image is corrupt or cannot be decoded'))
    }
    image.src = objectUrl
  })
}

export async function validateImageFile(file: File): Promise<void> {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ImageValidationError('The image exceeds the 5 MB upload limit.')
  }
  if (file.size === 0) {
    throw new ImageValidationError('The selected file is empty.')
  }

  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (!hasPngSignature(bytes) && !hasJpegSignature(bytes)) {
    throw new ImageValidationError('Choose a valid PNG or JPEG image.')
  }

  try {
    await decodeFile(file)
  } catch {
    throw new ImageValidationError('The image is corrupt or cannot be decoded.')
  }
}
