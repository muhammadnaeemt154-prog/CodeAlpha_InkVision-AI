import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Activity, Database, Gauge, Layers3, ShieldCheck } from 'lucide-react'
import { useModelData } from '../hooks/useModelData'
import { MetricCard } from '../components/MetricCard'

export function ModelAnalytics() {
  const data = useModelData()

  if (data.loading) return <section className="page-section loading-page">Loading actual model evaluation…</section>
  if (data.error) return <section className="page-section"><div className="error-card" role="alert">{data.error}</div></section>
  if (!data.metrics || !data.modelInfo || !data.confusion || !data.history || !data.classPerformance) {
    return <section className="page-section"><div className="error-card">Some model data is unavailable.</div></section>
  }

  const training = data.history.history
  const performance = data.classPerformance
  const confusionMax = Math.max(...data.confusion.matrix.flat())

  return (
    <section className="page-section analytics-page">
      <div className="page-heading">
        <span className="eyebrow"><Activity size={15} /> Model analytics</span>
        <h1>Verified evaluation dashboard</h1>
        <p>Actual held-out test metrics and training history from the FastAPI backend.</p>
      </div>
      <div className="metric-grid">
        <MetricCard label="Test accuracy" value={`${(data.metrics.accuracy * 100).toFixed(2)}%`} detail="Official test set" icon={Gauge} />
        <MetricCard label="Test loss" value={data.metrics.test_loss.toFixed(4)} detail="Sparse categorical crossentropy" icon={Activity} />
        <MetricCard label="Macro precision" value={`${(data.metrics.macro_precision * 100).toFixed(2)}%`} detail="Unweighted class average" icon={ShieldCheck} />
        <MetricCard label="Macro recall" value={`${(data.metrics.macro_recall * 100).toFixed(2)}%`} detail="Unweighted class average" icon={Activity} />
        <MetricCard label="Macro F1" value={`${(data.metrics.macro_f1 * 100).toFixed(2)}%`} detail="Balanced class metric" icon={Layers3} />
        <MetricCard label="Weighted precision" value={`${(data.metrics.weighted_precision * 100).toFixed(2)}%`} detail="Support-weighted average" icon={ShieldCheck} />
        <MetricCard label="Weighted recall" value={`${(data.metrics.weighted_recall * 100).toFixed(2)}%`} detail="Support-weighted average" icon={Activity} />
        <MetricCard label="Weighted F1" value={`${(data.metrics.weighted_f1 * 100).toFixed(2)}%`} detail="Support-weighted average" icon={Database} />
      </div>

      <div className="analytics-grid">
        <article className="chart-card">
          <h2>Training & validation accuracy</h2>
          <ResponsiveContainer width="100%" height={290}>
            <LineChart data={training}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="epoch" />
              <YAxis domain={[0, 1]} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="accuracy" name="Training" stroke="#2f81ff" strokeWidth={3} />
              <Line type="monotone" dataKey="val_accuracy" name="Validation" stroke="#38d6c8" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </article>
        <article className="chart-card">
          <h2>Training & validation loss</h2>
          <ResponsiveContainer width="100%" height={290}>
            <LineChart data={training}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="epoch" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="loss" name="Training" stroke="#2f81ff" strokeWidth={3} />
              <Line type="monotone" dataKey="val_loss" name="Validation" stroke="#38d6c8" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </article>
      </div>

      <article className="chart-card full-chart">
        <h2>Per-class performance</h2>
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={performance.classes}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="digit" />
            <YAxis domain={[0, 1]} />
            <Tooltip />
            <Legend />
            <Bar dataKey="precision" fill="#2f81ff" />
            <Bar dataKey="recall" fill="#38d6c8" />
            <Bar dataKey="f1_score" fill="#a17cff" />
          </BarChart>
        </ResponsiveContainer>
      </article>

      <div className="analytics-grid">
        <article className="chart-card">
          <h2>Confusion matrix</h2>
          <div className="confusion-grid" role="img" aria-label="Held-out test confusion matrix">
            {data.confusion.matrix.flatMap((row, rowIndex) =>
              row.map((count, columnIndex) => (
                <span
                  key={`${rowIndex}-${columnIndex}`}
                  title={`True ${rowIndex}, predicted ${columnIndex}: ${count}`}
                  style={{ '--heat': count / confusionMax } as React.CSSProperties}
                >
                  {count}
                </span>
              )),
            )}
          </div>
          <p className="chart-caption">Rows: true digit • Columns: predicted digit</p>
        </article>
        <article className="chart-card">
          <h2>Official test distribution</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={performance.classes}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="digit" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="support" name="Test images" fill="#2f81ff" />
            </BarChart>
          </ResponsiveContainer>
          <p className="chart-caption">Support counts from the actual classification report.</p>
        </article>
      </div>

      <article className="config-card">
        <h2>Model configuration</h2>
        <dl>
          <div><dt>Model</dt><dd>{data.modelInfo.model_file}</dd></div>
          <div><dt>Input shape</dt><dd>{data.modelInfo.input_shape.join(' × ')}</dd></div>
          <div><dt>Classes</dt><dd>{data.modelInfo.classes.join(', ')}</dd></div>
          <div><dt>Optimizer</dt><dd>{String(data.modelInfo.training_configuration.optimizer ?? 'Unavailable')}</dd></div>
          <div><dt>Loss</dt><dd>{String(data.modelInfo.training_configuration.loss ?? 'Unavailable')}</dd></div>
          <div><dt>Epochs completed</dt><dd>{String(data.modelInfo.training_configuration.epochs_completed ?? 'Unavailable')}</dd></div>
          <div><dt>Validation split</dt><dd>{String(data.modelInfo.training_configuration.validation_split ?? 'Unavailable')}</dd></div>
          <div><dt>Checksum</dt><dd className="checksum">{data.modelInfo.checksum}</dd></div>
        </dl>
      </article>
    </section>
  )
}
