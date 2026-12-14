import { useCallback, useEffect, useRef, useState } from 'react'
import { History, RotateCcw, Sparkles } from 'lucide-react'
import { api, ApiError } from '../api/client'
import { DrawingCanvas, type DrawingCanvasHandle } from '../components/DrawingCanvas'
import { ImageUploader } from '../components/ImageUploader'
import { PredictionResult } from '../components/PredictionResult'
import type { PredictionHistoryEntry, PredictionResponse } from '../types/api'

export function Workspace() {
  const canvasRef = useRef<DrawingCanvasHandle>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const requestRef = useRef(0)
  const [mode, setMode] = useState<'canvas' | 'upload'>('canvas')
  const [uploaded, setUploaded] = useState<Blob | null>(null)
  const [canvasBlank, setCanvasBlank] = useState(true)
  const [result, setResult] = useState<PredictionResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<PredictionHistoryEntry[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem('inkvision-history') ?? '[]') as PredictionHistoryEntry[]
    } catch {
      return []
    }
  })

  const invalidatePrediction = useCallback(() => {
    requestRef.current += 1
    controllerRef.current?.abort()
    controllerRef.current = null
    setResult(null)
    setLoading(false)
    setError('')
  }, [])

  useEffect(() => () => {
    requestRef.current += 1
    controllerRef.current?.abort()
  }, [])

  const saveHistory = (next: PredictionHistoryEntry[]) => {
    setHistory(next)
    sessionStorage.setItem('inkvision-history', JSON.stringify(next))
  }

  const changeMode = (nextMode: 'canvas' | 'upload') => {
    if (nextMode === mode) return
    invalidatePrediction()
    setMode(nextMode)
  }

  const handleUploadedFile = (file: Blob) => {
    invalidatePrediction()
    setUploaded(file)
  }

  const handleUploadRemoved = () => {
    invalidatePrediction()
    setUploaded(null)
  }

  const canPredict = mode === 'canvas'
    ? !canvasBlank
    : uploaded !== null

  const predict = async () => {
    if (loading) return
    if (mode === 'canvas' && canvasBlank) {
      setError('Draw one digit before predicting.')
      return
    }

    if (mode === 'upload' && !uploaded) {
      setError('Choose a PNG or JPEG image before predicting.')
      return
    }
    const requestId = ++requestRef.current
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const blob = mode === 'canvas'
        ? await canvasRef.current?.exportPng()
        : uploaded
      if (!blob) throw new Error('No image available')
      const prediction = await api.predict(blob, controller.signal)
      if (requestId !== requestRef.current) return
      setResult(prediction)
      saveHistory([
        {
          id: crypto.randomUUID(),
          predicted_digit: prediction.predicted_digit,
          confidence: prediction.confidence,
          timestamp: new Date().toISOString(),
          input_method: mode,
        },
        ...history,
      ].slice(0, 10))
    } catch (reason) {
      if (requestId !== requestRef.current) return
      setError(
        reason instanceof ApiError || reason instanceof Error
          ? reason.message
          : 'Prediction failed',
      )
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }

  return (
    <section className="page-section workspace-page">
      <div className="page-heading">
        <span className="eyebrow"><Sparkles size={15} /> Recognition workspace</span>
        <h1>Recognize a handwritten digit</h1>
        <p>Use one clear digit from 0–9. The model supports single digits only.</p>
      </div>
      <div className="workspace-grid">
        <div className="workspace-input">
          <div className="segmented-control" role="tablist">
            <button role="tab" aria-selected={mode === 'canvas'} className={mode === 'canvas' ? 'active' : ''} onClick={() => changeMode('canvas')}>Draw</button>
            <button role="tab" aria-selected={mode === 'upload'} className={mode === 'upload' ? 'active' : ''} onClick={() => changeMode('upload')}>Upload</button>
          </div>
          {mode === 'canvas' ? (
            <DrawingCanvas
              ref={canvasRef}
              onBlankChange={setCanvasBlank}
              onInputChange={invalidatePrediction}
            />
          ) : (
            <ImageUploader onFile={handleUploadedFile} onRemove={handleUploadRemoved} />
          )}
          <button className="primary-button predict-button" type="button" onClick={predict} disabled={loading || !canPredict}>
            {loading ? 'Recognizing…' : 'Predict Digit'}
          </button>
          {error && <p className="inline-error" role="alert">{error}</p>}
        </div>
        <div>
          {loading && <div className="loading-card"><span className="spinner" /><strong>Running CNN inference…</strong><p>Preprocessing and scoring all ten classes.</p></div>}
          {!loading && result && <PredictionResult result={result} />}
          {!loading && !result && <div className="empty-result"><Sparkles /><h2>Your result will appear here</h2><p>Draw or upload a single digit, then predict.</p></div>}
        </div>
      </div>
      <section className="history-section">
        <div className="history-heading">
          <h2><History size={20} /> Session history</h2>
          {history.length > 0 && (
            <button className="text-button" type="button" onClick={() => saveHistory([])}><RotateCcw size={15} /> Clear history</button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="muted">No predictions in this browser session.</p>
        ) : (
          <div className="history-list">
            {history.map((entry) => (
              <article key={entry.id}>
                <strong>{entry.predicted_digit}</strong>
                <span>{(entry.confidence * 100).toFixed(1)}% model score</span>
                <small>{entry.input_method} • {new Date(entry.timestamp).toLocaleString()}</small>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  )
}
