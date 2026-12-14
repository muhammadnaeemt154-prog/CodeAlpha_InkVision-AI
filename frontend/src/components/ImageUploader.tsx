import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { validateImageFile } from '../api/imageValidation'

interface Props {
  onFile: (file: Blob) => void
  onRemove: () => void
}

export function ImageUploader({ onFile, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [validating, setValidating] = useState(false)
  const previewRef = useRef('')

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
  }, [])

  const acceptFile = async (file?: File) => {
    setError('')
    if (!file) return
    setValidating(true)
    try {
      await validateImageFile(file)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      previewRef.current = URL.createObjectURL(file)
      setPreview(previewRef.current)
      onFile(file)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The image is invalid.')
    } finally {
      setValidating(false)
    }
  }

  const remove = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    setPreview('')
    setError('')
    onRemove()
  }

  return (
    <div className="upload-panel">
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        aria-label="Upload PNG or JPEG"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        onChange={(event) => {
          void acceptFile(event.target.files?.[0])
          event.currentTarget.value = ''
        }}
      />
      {preview ? (
        <div className="image-preview">
          <img src={preview} alt="Uploaded handwritten digit preview" />
          <div className="preview-actions">
            <button type="button" className="secondary-button" disabled={validating} onClick={() => inputRef.current?.click()}>
              <ImagePlus size={17} /> Replace
            </button>
            <button type="button" className="secondary-button danger" onClick={remove}>
              <Trash2 size={17} /> Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={dragging ? 'dropzone dragging' : 'dropzone'}
          onDragEnter={(event) => { event.preventDefault(); setDragging(true) }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            void acceptFile(event.dataTransfer.files[0])
          }}
          disabled={validating}
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={28} />
          <strong>{validating ? 'Validating image…' : 'Drop a PNG or JPEG here'}</strong>
          <span>or choose a file • maximum 5 MB</span>
        </button>
      )}
      {error && <p className="inline-error" role="alert">{error}</p>}
    </div>
  )
}
