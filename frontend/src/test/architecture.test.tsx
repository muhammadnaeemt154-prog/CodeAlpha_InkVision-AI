import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { Architecture } from '../pages/Architecture'

describe('architecture page', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('renders the actual saved Keras layer configuration', async () => {
    vi.spyOn(api, 'modelInfo').mockResolvedValue({
      project: 'InkVision AI',
      model_version: 'inkvision_mnist.keras',
      model_file: 'inkvision_mnist.keras',
      checksum: 'abc',
      checksum_verified: true,
      created_at_utc: '2026-01-01',
      input_shape: [28, 28, 1],
      classes: [0,1,2,3,4,5,6,7,8,9],
      normalization: {},
      architecture: {
        layers: [
          {
            class_name: 'Conv2D',
            name: 'conv_1',
            config: { filters: 32, kernel_size: [3, 3], activation: 'relu' },
          },
          {
            class_name: 'Dense',
            name: 'digit_probabilities',
            config: { units: 10, activation: 'softmax' },
          },
        ],
      },
      training_configuration: {},
      library_versions: {},
      single_digit_only: true,
    })

    render(<Architecture />)
    expect(await screen.findByText('32 filters • kernel [3,3] • relu')).toBeInTheDocument()
    expect(screen.getByText('10 units • softmax')).toBeInTheDocument()
  })
})
