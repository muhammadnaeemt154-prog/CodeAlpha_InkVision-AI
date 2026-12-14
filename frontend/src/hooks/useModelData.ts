import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type {
  ClassPerformanceResponse,
  ConfusionMatrixResponse,
  MetricsResponse,
  ModelInfo,
  TrainingHistoryResponse,
} from '../types/api'

export function useModelData() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null)
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null)
  const [confusion, setConfusion] = useState<ConfusionMatrixResponse | null>(null)
  const [history, setHistory] = useState<TrainingHistoryResponse | null>(null)
  const [classPerformance, setClassPerformance] = useState<ClassPerformanceResponse | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      api.metrics(),
      api.modelInfo(),
      api.confusionMatrix(),
      api.trainingHistory(),
      api.classPerformance(),
    ])
      .then(([metricData, info, matrix, training, performance]) => {
        if (controller.signal.aborted) return
        setMetrics(metricData)
        setModelInfo(info)
        setConfusion(matrix)
        setHistory(training)
        setClassPerformance(performance)
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Unable to load model data')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  return {
    loading,
    error,
    metrics,
    modelInfo,
    confusion,
    history,
    classPerformance,
  }
}
