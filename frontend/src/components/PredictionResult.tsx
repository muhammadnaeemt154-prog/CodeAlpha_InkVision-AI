import { CheckCircle2, Gauge, Timer } from 'lucide-react'
import type { PredictionResponse } from '../types/api'

export function PredictionResult({ result }: { result: PredictionResponse }) {
  const scores = Array.from({ length: 10 }, (_, digit) => ({
    digit,
    score: result.probability_distribution[String(digit)] ?? 0,
  }))

  return (
    <section className="result-card" aria-live="polite">
      <div className="result-hero">
        <div>
          <span className="eyebrow"><CheckCircle2 size={15} /> Prediction complete</span>
          <p className="result-label">Predicted digit</p>
          <strong className="result-digit">{result.predicted_digit}</strong>
        </div>
        <div className="confidence-ring" style={{ '--confidence': `${result.confidence * 360}deg` } as React.CSSProperties}>
          <div>
            <strong>{(result.confidence * 100).toFixed(1)}%</strong>
            <span>model score</span>
          </div>
        </div>
      </div>
      <p className="uncertainty-note">{result.uncertainty.notice}</p>
      <div className="result-meta">
        <span><Timer size={16} /> {result.inference_time_ms.toFixed(1)} ms</span>
        <span><Gauge size={16} /> {result.model_version}</span>
      </div>
      <div className="probability-section">
        <h3>Probability distribution</h3>
        <div className="probability-bars">
          {scores.map(({ digit, score }) => (
            <div className="probability-row" key={digit}>
              <span>{digit}</span>
              <div className="bar-track"><i style={{ width: `${score * 100}%` }} /></div>
              <strong>{(score * 100).toFixed(1)}%</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="top-predictions">
        <h3>Top three</h3>
        {result.top_three.map((item, index) => (
          <div key={item.digit}>
            <span>{index + 1}</span>
            <strong>{item.digit}</strong>
            <em>{(item.confidence * 100).toFixed(1)}%</em>
          </div>
        ))}
      </div>
    </section>
  )
}
