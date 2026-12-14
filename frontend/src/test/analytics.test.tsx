import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useModelData } from '../hooks/useModelData'
import { ModelAnalytics } from '../pages/ModelAnalytics'

vi.mock('../hooks/useModelData', () => ({ useModelData: vi.fn() }))

describe('model analytics', () => {
  beforeEach(() => vi.mocked(useModelData).mockReset())

  it('renders actual metrics and unavailable states', () => {
    vi.mocked(useModelData).mockReturnValue({
      loading: false,
      error: '',
      metrics: {
        test_loss: 0.0265114959,
        accuracy: 0.9906,
        macro_precision: 0.9906802012,
        weighted_precision: 0.9906147188,
        macro_recall: 0.9905059926,
        weighted_recall: 0.9906,
        macro_f1: 0.9905796962,
        weighted_f1: 0.9905939099,
        classification_report: {},
      },
      modelInfo: {
        project: 'InkVision AI',
        model_version: 'inkvision_mnist.keras',
        model_file: 'inkvision_mnist.keras',
        checksum: 'abc',
        checksum_verified: true,
        created_at_utc: '2026-01-01',
        input_shape: [28, 28, 1],
        classes: [0,1,2,3,4,5,6,7,8,9],
        normalization: {},
        architecture: { layers: [] },
        training_configuration: {
          optimizer: 'Adam',
          loss: 'sparse_categorical_crossentropy',
          epochs_completed: 3,
          validation_split: 'stratified',
        },
        library_versions: {},
        single_digit_only: true,
      },
      confusion: {
        labels: [0,1,2,3,4,5,6,7,8,9],
        matrix: Array.from({ length: 10 }, () => Array(10).fill(0)),
      },
      history: {
        history: [
          { epoch: 1, accuracy: .94, loss: .19, val_accuracy: .75, val_loss: .71, learning_rate: .001 },
        ],
      },
      classPerformance: {
        classes: Array.from({ length: 10 }, (_, digit) => ({
          digit,
          precision: .99,
          recall: .99,
          f1_score: .99,
          support: 1000,
        })),
        accuracy: .9906,
        macro_average: { precision: .99, recall: .99, f1_score: .99, support: 10000 },
        weighted_average: { precision: .99, recall: .99, f1_score: .99, support: 10000 },
      },
    })

    render(<ModelAnalytics />)
    expect(screen.getAllByText('99.06%').length).toBeGreaterThan(0)
    expect(screen.getByText('Weighted precision')).toBeInTheDocument()
    expect(screen.getByText('Weighted recall')).toBeInTheDocument()
    expect(screen.getByText('Training & validation accuracy')).toBeInTheDocument()
    expect(screen.getByText('Official test distribution')).toBeInTheDocument()
  })

  it('shows explicit unavailable model data', () => {
    vi.mocked(useModelData).mockReturnValue({
      loading: false,
      error: 'Model data unavailable',
      metrics: null,
      modelInfo: null,
      confusion: null,
      history: null,
      classPerformance: null,
    })
    render(<ModelAnalytics />)
    expect(screen.getByRole('alert')).toHaveTextContent('Model data unavailable')
  })
})
