import type { LucideIcon } from 'lucide-react'

interface Props {
  label: string
  value: string
  detail: string
  icon: LucideIcon
}

export function MetricCard({ label, value, detail, icon: Icon }: Props) {
  return (
    <article className="metric-card">
      <span className="metric-icon"><Icon size={20} /></span>
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  )
}
