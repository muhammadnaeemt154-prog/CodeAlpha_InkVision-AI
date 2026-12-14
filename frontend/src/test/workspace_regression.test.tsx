import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { Workspace } from '../pages/Workspace'
import type { PredictionResponse } from '../types/api'

vi.mock('../components/DrawingCanvas', async () => {
  const React = await import('react')
  return {
    DrawingCanvas: React.forwardRef<
      {
        exportPng: () => Promise<Blob>
        clear: () => void
        isBlank: () => boolean
      },
      {
        onBlankChange?: (blank: boolean) => void
        onInputChange?: () => void
      }
    >(function MockCanvas(props, ref) {
      React.useImperativeHandle(ref, () => ({
        exportPng: async () => new Blob(['png'], { type: 'image/png' }),
        clear: () => undefined,
        isBlank: () => false,
      }))
      return (
        <div>
          <button type="button" onClick={() => props.onBlankChange?.(false)}>Make canvas valid</button>
          <button type="button" onClick={() => props.onInputChange?.()}>Edit canvas</button>
          <button type="button" onClick={() => props.onInputChange?.()}>Erase canvas</button>
          <button type="button" onClick={() => props.onInputChange?.()}>Undo canvas</button>
          <button type="button" onClick={() => props.onInputChange?.()}>Redo canvas</button>
          <button type="button" onClick={() => props.onInputChange?.()}>Clear canvas</button>
        </div>
      )
    }),
  }
})

const prediction: PredictionResponse = {
  predicted_digit: 7,
  confidence: 0.981895506,
  probability_distribution: {
    '0': 0, '1': 0, '2': 0, '3': 0, '4': 0,
    '5': 0, '6': 0, '7': 1, '8': 0, '9': 0,
  },
  top_three: [
    { digit: 7, confidence: 1 },
    { digit: 2, confidence: 0 },
    { digit: 3, confidence: 0 },
  ],
  model_version: 'inkvision_mnist.keras',
  inference_time_ms: 100,
  uncertainty: {
    confidence_is_model_score: true,
    notice: 'Confidence is a softmax model score.',
    top_prediction_margin: 1,
  },
  single_digit_only: true,
}

describe('workspace input invalidation', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it.each([
    'Edit canvas',
    'Erase canvas',
    'Undo canvas',
    'Redo canvas',
    'Clear canvas',
  ])('clears a previous result after %s', async (action) => {
    vi.spyOn(api, 'predict').mockResolvedValue(prediction)
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Make canvas valid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))
    await screen.findByText('Prediction complete')

    fireEvent.click(screen.getByRole('button', { name: action }))
    expect(screen.queryByText('Prediction complete')).not.toBeInTheDocument()
  })

  it('clears a previous result when switching modes', async () => {
    vi.spyOn(api, 'predict').mockResolvedValue(prediction)
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Make canvas valid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))
    await screen.findByText('Prediction complete')

    fireEvent.click(screen.getByRole('tab', { name: 'Upload' }))
    expect(screen.queryByText('Prediction complete')).not.toBeInTheDocument()
  })

  it('ignores an outdated response after input changes', async () => {
    let resolvePrediction!: (value: PredictionResponse) => void
    vi.spyOn(api, 'predict').mockImplementation(() =>
      new Promise((resolve) => {
        resolvePrediction = resolve
      }),
    )
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Make canvas valid' }))
    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))
    await waitFor(() => expect(api.predict).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: 'Edit canvas' }))
    resolvePrediction(prediction)

    await waitFor(() => {
      expect(screen.queryByText('Prediction complete')).not.toBeInTheDocument()
    })
  })

  it('disables prediction until canvas input is valid', () => {
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Predict Digit' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Make canvas valid' }))
    expect(screen.getByRole('button', { name: 'Predict Digit' })).toBeEnabled()
  })
})
