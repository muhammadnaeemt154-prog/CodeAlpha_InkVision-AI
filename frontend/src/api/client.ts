import type {
  ClassPerformanceResponse,
  ConfusionMatrixResponse,
  HealthResponse,
  MetricsResponse,
  ModelInfo,
  PredictionResponse,
  TrainingHistoryResponse,
} from '../types/api'

const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '')
const API_BASE = `${configuredBase ?? ''}/api`

export class ApiError extends Error {
  status: number
  code: string

  constructor(
    message: string,
    status: number,
    code = 'api_error',
  ) {
    super(message)
    this.status = status
    this.code = code
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function assertPrediction(value: unknown): asserts value is PredictionResponse {
  if (!isRecord(value)) throw new ApiError('Invalid prediction response', 502)
  if (
    !Number.isInteger(value.predicted_digit) ||
    Number(value.predicted_digit) < 0 ||
    Number(value.predicted_digit) > 9 ||
    typeof value.confidence !== 'number' ||
    !Number.isFinite(value.confidence) ||
    value.confidence < 0 ||
    value.confidence > 1 ||
    !isRecord(value.probability_distribution) ||
    !Array.isArray(value.top_three) ||
    typeof value.inference_time_ms !== 'number' ||
    !Number.isFinite(value.inference_time_ms) ||
    value.inference_time_ms < 0 ||
    typeof value.model_version !== 'string' ||
    !isRecord(value.uncertainty) ||
    typeof value.single_digit_only !== 'boolean'
  ) {
    throw new ApiError('Invalid prediction response', 502)
  }
  const probabilities = Object.entries(value.probability_distribution)
  if (
    probabilities.length !== 10 ||
    probabilities.some(([digit, score]) => {
      const index = Number(digit)
      return !Number.isInteger(index) || index < 0 || index > 9 ||
        typeof score !== 'number' || !Number.isFinite(score) ||
        score < 0 || score > 1
    })
  ) {
    throw new ApiError('Invalid probability distribution', 502)
  }
  const probabilitySum = probabilities.reduce(
    (sum, [, score]) => sum + (typeof score === 'number' ? score : 0),
    0,
  )
  if (Math.abs(probabilitySum - 1) > 1e-5) {
    throw new ApiError('Invalid probability distribution', 502)
  }
  if (
    value.top_three.length !== 3 ||
    value.top_three.some((item) =>
      !isRecord(item) ||
      !Number.isInteger(item.digit) ||
      Number(item.digit) < 0 ||
      Number(item.digit) > 9 ||
      typeof item.confidence !== 'number' ||
      !Number.isFinite(item.confidence) ||
      item.confidence < 0 ||
      item.confidence > 1,
    ) ||
    new Set(value.top_three.map((item) =>
      isRecord(item) ? item.digit : null,
    )).size !== 3
  ) {
    throw new ApiError('Invalid top-three predictions', 502)
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<T> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  const externalSignal = init.signal
  const abortFromExternal = () => controller.abort()
  externalSignal?.addEventListener('abort', abortFromExternal)

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...init.headers,
      },
    })
    const text = await response.text()
    let payload: unknown = null
    try {
      payload = text ? JSON.parse(text) : null
    } catch {
      throw new ApiError('The server returned an invalid response', 502)
    }
    if (!response.ok) {
      const error = isRecord(payload) && isRecord(payload.error)
        ? payload.error
        : null
      throw new ApiError(
        typeof error?.message === 'string'
          ? error.message
          : 'The backend request failed',
        response.status,
        typeof error?.code === 'string' ? error.code : 'api_error',
      )
    }
    return payload as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (controller.signal.aborted) {
      throw new ApiError('The request timed out or was cancelled', 408)
    }
    throw new ApiError('Unable to reach the InkVision backend', 0)
  } finally {
    window.clearTimeout(timeout)
    externalSignal?.removeEventListener('abort', abortFromExternal)
  }
}

export const api = {
  health: () => request<HealthResponse>('/health'),
  modelInfo: () => request<ModelInfo>('/model/info'),
  metrics: () => request<MetricsResponse>('/model/metrics'),
  confusionMatrix: () => request<ConfusionMatrixResponse>('/model/confusion-matrix'),
  trainingHistory: () => request<TrainingHistoryResponse>('/model/training-history'),
  classPerformance: () => request<ClassPerformanceResponse>('/model/class-performance'),
  predict: async (file: Blob, signal?: AbortSignal) => {
    const form = new FormData()
    form.append('file', file, 'handwriting.png')
    const result = await request<PredictionResponse>(
      '/predict',
      { method: 'POST', body: form, signal },
      30_000,
    )
    assertPrediction(result)
    return result
  },
}
