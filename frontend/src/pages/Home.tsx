import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  ImageIcon,
  Layers3,
  Lock,
  MousePointer2,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import { api } from '../api/client'
import { DrawingCanvas, type DrawingCanvasHandle } from '../components/DrawingCanvas'
import { MetricCard } from '../components/MetricCard'
import type { MetricsResponse, PredictionResponse } from '../types/api'

function LivePreview() {
  const canvasRef = useRef<DrawingCanvasHandle>(null)
  const [result, setResult] = useState<PredictionResponse | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const predict = async () => {
    if (loading) return
    if (canvasRef.current?.isBlank()) {
      setError('Draw one digit before predicting.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const blob = await canvasRef.current?.exportPng()
      if (!blob) throw new Error('Canvas unavailable')
      setResult(await api.predict(blob))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Prediction failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="preview-card">
      <div className="preview-heading">
        <span><Sparkles size={16} /> Live recognition</span>
        <small>Draw a single digit</small>
      </div>
      <DrawingCanvas ref={canvasRef} />
      <button className="primary-button full" type="button" onClick={predict} disabled={loading}>
        {loading ? 'Recognizing…' : 'Predict this digit'}
      </button>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {result && (
        <div className="preview-result">
          <strong>{result.predicted_digit}</strong>
          <span>{(result.confidence * 100).toFixed(1)}% model score</span>
        </div>
      )}
    </div>
  )
}

export function Home() {
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null)
  const [metricsError, setMetricsError] = useState('')

  useEffect(() => {
    api.metrics().then(setMetrics).catch((reason: unknown) =>
      setMetricsError(reason instanceof Error ? reason.message : 'Metrics unavailable'),
    )
  }, [])

  return (
    <>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow"><Sparkles size={15} /> CNN-powered digit recognition</span>
          <h1>Turn handwritten digits into <em>instant insight.</em></h1>
          <p>
            A polished, privacy-conscious recognition workspace powered by a verified
            MNIST CNN. Draw or upload one digit from 0–9 and receive transparent model scores.
          </p>
          <div className="hero-actions">
            <Link className="primary-button" to="/recognize">Start Recognizing <ArrowRight size={18} /></Link>
            <Link className="secondary-button" to="/model">Explore Model</Link>
          </div>
          <div className="hero-trust">
            <span><ShieldCheck size={17} /> Checksum verified</span>
            <span><Lock size={17} /> No image storage</span>
          </div>
        </div>
        <LivePreview />
      </section>

      <section className="section metrics-section">
        <div className="section-heading">
          <span className="eyebrow">Verified performance</span>
          <h2>Actual held-out test results</h2>
          <p>Metrics are retrieved from the FastAPI evaluation endpoint—not sample values.</p>
        </div>
        {metricsError && <p className="inline-error" role="alert">{metricsError}</p>}
        {metrics ? (
          <div className="metric-grid">
            <MetricCard label="Test accuracy" value={`${(metrics.accuracy * 100).toFixed(2)}%`} detail="Official MNIST test set" icon={CheckCircle2} />
            <MetricCard label="Macro precision" value={`${(metrics.macro_precision * 100).toFixed(2)}%`} detail="Unweighted class average" icon={Zap} />
            <MetricCard label="Macro recall" value={`${(metrics.macro_recall * 100).toFixed(2)}%`} detail="Unweighted class average" icon={MousePointer2} />
            <MetricCard label="Macro F1" value={`${(metrics.macro_f1 * 100).toFixed(2)}%`} detail="Balanced class score" icon={BrainCircuit} />
          </div>
        ) : !metricsError ? <p className="loading-state">Loading verified metrics…</p> : null}
      </section>

      <section className="section">
        <div className="section-heading">
          <span className="eyebrow">How it works</span>
          <h2>From pixels to probability in four clear stages</h2>
        </div>
        <div className="process-grid">
          {[
            [ImageIcon, '01', 'Capture', 'Draw or upload a single handwritten digit.'],
            [Cpu, '02', 'Preprocess', 'Convert to grayscale, resize, center and normalize.'],
            [Layers3, '03', 'Infer', 'A verified CNN evaluates all ten digit classes.'],
            [BrainCircuit, '04', 'Explain', 'Review probabilities, top predictions and latency.'],
          ].map(([Icon, number, title, copy]) => {
            const IconComponent = Icon as typeof ImageIcon
            return (
              <article className="process-card" key={String(number)}>
                <span>{String(number)}</span>
                <IconComponent size={26} />
                <h3>{String(title)}</h3>
                <p>{String(copy)}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="section feature-band">
        <div>
          <span className="eyebrow">Product features</span>
          <h2>Built for clarity, control and accessibility.</h2>
        </div>
        <div className="feature-list">
          <span><CheckCircle2 /> Mouse, touch and stylus drawing</span>
          <span><CheckCircle2 /> PNG/JPEG upload with validation</span>
          <span><CheckCircle2 /> Transparent probability distribution</span>
          <span><CheckCircle2 /> Session-only prediction history</span>
          <span><CheckCircle2 /> Light and dark themes</span>
          <span><CheckCircle2 /> Responsive, keyboard-accessible controls</span>
        </div>
      </section>
    </>
  )
}
