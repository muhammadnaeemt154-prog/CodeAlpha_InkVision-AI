import { useEffect, useState } from 'react'
import { ArrowDown, BrainCircuit, Cpu, Grid2X2, ScanLine, Sparkles } from 'lucide-react'
import { api } from '../api/client'
import type { ModelInfo } from '../types/api'

export function Architecture() {
  const [model, setModel] = useState<ModelInfo | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.modelInfo().then(setModel).catch((reason: unknown) =>
      setError(reason instanceof Error ? reason.message : 'Architecture unavailable'),
    )
  }, [])

  const layers = model?.architecture.layers ?? []

  return (
    <section className="page-section architecture-page">
      <div className="page-heading">
        <span className="eyebrow"><BrainCircuit size={15} /> CNN architecture</span>
        <h1>How the model sees a digit</h1>
        <p>Every stage below reflects the actual saved Keras model configuration.</p>
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="architecture-flow">
        {[
          [ScanLine, 'Input', '28 × 28 × 1', 'A normalized grayscale image.'],
          [Grid2X2, 'Convolution', '32 → 64 filters', 'Learn edges, curves and stroke patterns.'],
          [Sparkles, 'Activation', 'ReLU', 'Keep useful positive feature responses.'],
          [Cpu, 'Pooling', '2 × 2 max pool', 'Reduce spatial size while preserving features.'],
          [BrainCircuit, 'Classification', 'Dense + softmax', 'Score all ten digit classes.'],
        ].map(([Icon, title, detail, copy], index) => {
          const IconComponent = Icon as typeof ScanLine
          return (
            <div className="architecture-stage" key={String(title)}>
              <span><IconComponent size={26} /></span>
              <div><strong>{String(title)}</strong><em>{String(detail)}</em><p>{String(copy)}</p></div>
              {index < 4 && <ArrowDown className="flow-arrow" />}
            </div>
          )
        })}
      </div>
      <article className="layer-card">
        <h2>Actual saved layer configuration</h2>
        {model ? (
          <div className="layer-list">
            {layers.map((layer, index) => (
              <div key={`${layer.name}-${index}`}>
                <span>{index + 1}</span>
                <strong>{layer.class_name ?? 'Layer'}</strong>
                <em>{layer.name ?? 'unnamed'}</em>
                <small>
                  {layer.class_name === 'Conv2D'
                    ? `${String(layer.config?.filters ?? '')} filters • kernel ${JSON.stringify(layer.config?.kernel_size ?? '')} • ${String(layer.config?.activation ?? '')}`
                    : layer.class_name === 'Dense'
                      ? `${String(layer.config?.units ?? '')} units • ${String(layer.config?.activation ?? '')}`
                      : layer.class_name === 'Dropout'
                        ? `rate ${String(layer.config?.rate ?? '')}`
                        : layer.class_name === 'MaxPooling2D'
                          ? `pool ${JSON.stringify(layer.config?.pool_size ?? '')}`
                          : String(layer.config?.activation ?? layer.class_name)}
                </small>
              </div>
            ))}
          </div>
        ) : !error ? <p className="loading-state">Loading architecture…</p> : null}
      </article>
    </section>
  )
}
