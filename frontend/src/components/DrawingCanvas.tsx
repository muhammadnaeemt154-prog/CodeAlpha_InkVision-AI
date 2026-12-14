import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Eraser, Redo2, Trash2, Undo2 } from 'lucide-react'

export interface DrawingCanvasHandle {
  exportPng: () => Promise<Blob>
  clear: () => void
  isBlank: () => boolean
}

interface Props {
  onBlankChange?: (blank: boolean) => void
  onInputChange?: () => void
}

export const DrawingCanvas = forwardRef<DrawingCanvasHandle, Props>(
  function DrawingCanvas({ onBlankChange, onInputChange }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const drawingRef = useRef(false)
    const initializedRef = useRef(false)
    const lastPointRef = useRef<{ x: number; y: number } | null>(null)
    const undoRef = useRef<ImageData[]>([])
    const redoRef = useRef<ImageData[]>([])
    const [brushSize, setBrushSize] = useState(16)
    const [eraser, setEraser] = useState(false)
    const [blank, setBlank] = useState(true)

    const getContext = () => {
      const canvas = canvasRef.current
      return canvas ? canvas.getContext('2d', { willReadFrequently: true }) : null
    }

    const updateBlank = () => {
      const context = getContext()
      const canvas = canvasRef.current
      if (!context || !canvas) return
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      let hasInk = false
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] < 245 || pixels[i + 1] < 245 || pixels[i + 2] < 245) {
          hasInk = true
          break
        }
      }
      setBlank(!hasInk)
      onBlankChange?.(!hasInk)
    }

    const initializeCanvas = useCallback(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.max(1, window.devicePixelRatio || 1)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) return
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, rect.width, rect.height)
      context.lineCap = 'round'
      context.lineJoin = 'round'
      undoRef.current = []
      redoRef.current = []
      if (initializedRef.current) onInputChange?.()
      initializedRef.current = true
      setBlank(true)
      onBlankChange?.(true)
    }, [onBlankChange, onInputChange])

    useEffect(() => {
      initializeCanvas()
      const observer = new ResizeObserver(initializeCanvas)
      if (canvasRef.current) observer.observe(canvasRef.current)
      return () => observer.disconnect()
    }, [initializeCanvas])

    const snapshot = () => {
      const context = getContext()
      const canvas = canvasRef.current
      if (!context || !canvas) return
      undoRef.current.push(context.getImageData(0, 0, canvas.width, canvas.height))
      if (undoRef.current.length > 20) undoRef.current.shift()
      redoRef.current = []
    }

    const pointForEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = event.currentTarget.getBoundingClientRect()
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      }
    }

    const drawTo = (point: { x: number; y: number }) => {
      const context = getContext()
      const previous = lastPointRef.current
      if (!context || !previous) return
      context.globalCompositeOperation = 'source-over'
      context.strokeStyle = eraser ? '#ffffff' : '#111827'
      context.lineWidth = eraser ? brushSize * 1.8 : brushSize
      context.beginPath()
      context.moveTo(previous.x, previous.y)
      context.lineTo(point.x, point.y)
      context.stroke()
      lastPointRef.current = point
    }

    const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      onInputChange?.()
      snapshot()
      drawingRef.current = true
      lastPointRef.current = pointForEvent(event)
      drawTo(lastPointRef.current)
    }

    const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current) return
      event.preventDefault()
      drawTo(pointForEvent(event))
    }

    const handlePointerUp = () => {
      drawingRef.current = false
      lastPointRef.current = null
      updateBlank()
    }

    const clear = () => {
      const context = getContext()
      const canvas = canvasRef.current
      if (!context || !canvas) return
      onInputChange?.()
      snapshot()
      context.save()
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.restore()
      setBlank(true)
      onBlankChange?.(true)
    }

    const undo = () => {
      const context = getContext()
      const canvas = canvasRef.current
      const previous = undoRef.current.pop()
      if (!context || !canvas || !previous) return
      onInputChange?.()
      redoRef.current.push(context.getImageData(0, 0, canvas.width, canvas.height))
      context.putImageData(previous, 0, 0)
      updateBlank()
    }

    const redo = () => {
      const context = getContext()
      const canvas = canvasRef.current
      const next = redoRef.current.pop()
      if (!context || !canvas || !next) return
      onInputChange?.()
      undoRef.current.push(context.getImageData(0, 0, canvas.width, canvas.height))
      context.putImageData(next, 0, 0)
      updateBlank()
    }

    useImperativeHandle(ref, () => ({
      clear,
      isBlank: () => blank,
      exportPng: () => new Promise((resolve, reject) => {
        const canvas = canvasRef.current
        if (!canvas) return reject(new Error('Canvas unavailable'))
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png')
      }),
    }))

    return (
      <div className="canvas-panel">
        <div className="canvas-toolbar" aria-label="Canvas tools">
          <label>
            Brush
            <input
              type="range"
              min="6"
              max="32"
              value={brushSize}
              onChange={(event) => setBrushSize(Number(event.target.value))}
            />
          </label>
          <button className={eraser ? 'tool-button active' : 'tool-button'} type="button" onClick={() => setEraser((value) => !value)}>
            <Eraser size={17} /> Eraser
          </button>
          <button className="tool-button" type="button" onClick={undo}><Undo2 size={17} /> Undo</button>
          <button className="tool-button" type="button" onClick={redo}><Redo2 size={17} /> Redo</button>
          <button className="tool-button" type="button" onClick={clear}><Trash2 size={17} /> Clear</button>
        </div>
        <canvas
          ref={canvasRef}
          className="drawing-canvas"
          aria-label="Handwritten digit drawing canvas"
          role="img"
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
        <p className="canvas-hint">Draw one digit from 0–9. Mouse, touch, and stylus are supported.</p>
      </div>
    )
  },
)
