export interface HealthResponse {
  status: string
  application: string
  model_ready: boolean
  model_version: string | null
  checksum_verified: boolean
  single_digit_only: boolean
  model_error: string | null
}

export interface ModelInfo {
  project: string
  model_version: string
  model_file: string
  checksum: string
  checksum_verified: boolean
  created_at_utc: string
  input_shape: number[]
  classes: number[]
  normalization: Record<string, unknown>
  architecture: {
    name?: string
    layers?: Array<{
      class_name?: string
      name?: string
      config?: Record<string, unknown>
    }>
  }
  training_configuration: Record<string, unknown>
  library_versions: Record<string, unknown>
  single_digit_only: boolean
}

export interface MetricsResponse {
  test_loss: number
  accuracy: number
  macro_precision: number
  weighted_precision: number
  macro_recall: number
  weighted_recall: number
  macro_f1: number
  weighted_f1: number
  classification_report: Record<string, unknown>
}

export interface ConfusionMatrixResponse {
  labels: number[]
  matrix: number[][] 
}

export interface TrainingHistoryEntry {
  epoch: number
  accuracy: number
  loss: number
  val_accuracy: number
  val_loss: number
  learning_rate: number
}

export interface TrainingHistoryResponse {
  history: TrainingHistoryEntry[]
}

export interface ClassPerformance {
  digit: number
  precision: number
  recall: number
  f1_score: number
  support: number
}

export interface ClassPerformanceResponse {
  classes: ClassPerformance[]
  accuracy: number
  macro_average: {
    precision: number
    recall: number
    f1_score: number
    support: number
  }
  weighted_average: {
    precision: number
    recall: number
    f1_score: number
    support: number
  }
}

export interface PredictionResponse {
  predicted_digit: number
  confidence: number
  probability_distribution: Record<string, number>
  top_three: Array<{ digit: number; confidence: number }>
  model_version: string
  inference_time_ms: number
  uncertainty: {
    confidence_is_model_score: boolean
    notice: string
    top_prediction_margin: number
  }
  single_digit_only: boolean
}

export interface PredictionHistoryEntry {
  id: string
  predicted_digit: number
  confidence: number
  timestamp: string
  input_method: 'canvas' | 'upload'
}
