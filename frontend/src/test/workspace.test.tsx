import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { Workspace } from '../pages/Workspace'
import type { PredictionResponse } from '../types/api'

const prediction: PredictionResponse = {
  predicted_digit: 7,
  confidence: 0.981895506,
  probability_distribution: {
    '0': 0.0000039, '1': 0.000492, '2': 0.016393, '3': 0.001129,
    '4': 0.000008, '5': 0.0000031, '6': 0.0000004, '7': 0.9818955,
    '8': 0.0000486, '9': 0.0000259,
  },
  top_three: [
    { digit: 7, confidence: 0.981895506 },
    { digit: 2, confidence: 0.016393 },
    { digit: 3, confidence: 0.001129 },
  ],
  model_version: 'inkvision_mnist.keras',
  inference_time_ms: 390.7,
  uncertainty: {
    confidence_is_model_score: true,
    notice: 'Confidence is a softmax model score, not a guaranteed probability of correctness.',
    top_prediction_margin: 0.9655,
  },
  single_digit_only: true,
}

function validPngFile(name = 'digit.png') {
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  return new File([signature], name, { type: 'image/png' })
}

describe('recognition workspace', () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('rejects a blank canvas', () => {
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Predict Digit' })).toBeDisabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('validates unsupported image types', async () => {
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: 'Upload' }))
    const input = screen.getByLabelText('Upload PNG or JPEG')
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array([71, 73, 70, 56])], 'digit.gif', { type: 'image/gif' })] },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('PNG or JPEG')
  })

  it('renders a successful prediction and clears session history', async () => {
    vi.spyOn(api, 'predict').mockResolvedValue(prediction)
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: 'Upload' }))
    const input = screen.getByLabelText('Upload PNG or JPEG')
    fireEvent.change(input, { target: { files: [validPngFile()] } })
    await screen.findByAltText('Uploaded handwritten digit preview')
    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))

    expect(await screen.findByText('Prediction complete')).toBeInTheDocument()
    expect(screen.getAllByText('98.2%').length).toBeGreaterThan(0)
    expect(screen.getByText('Probability distribution')).toBeInTheDocument()
    expect(screen.getByText('Session history')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /clear history/i }))
    await waitFor(() => expect(screen.getByText('No predictions in this browser session.')).toBeInTheDocument())
  })

  it('shows prediction failure without fake results', async () => {
    vi.spyOn(api, 'predict').mockRejectedValue(new Error('Backend unavailable'))
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: 'Upload' }))
    fireEvent.change(screen.getByLabelText('Upload PNG or JPEG'), {
      target: { files: [validPngFile()] },
    })
    await screen.findByAltText('Uploaded handwritten digit preview')
    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Backend unavailable')
    expect(screen.queryByText('Prediction complete')).not.toBeInTheDocument()
  })

  it('clears a previous result when an upload is replaced or removed', async () => {
    vi.spyOn(api, 'predict').mockResolvedValue(prediction)
    render(<MemoryRouter><Workspace /></MemoryRouter>)
    fireEvent.click(screen.getByRole('tab', { name: 'Upload' }))
    fireEvent.change(screen.getByLabelText('Upload PNG or JPEG'), {
      target: { files: [validPngFile('first.png')] },
    })
    await screen.findByAltText('Uploaded handwritten digit preview')
    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))
    await screen.findByText('Prediction complete')

    fireEvent.change(screen.getByLabelText('Upload PNG or JPEG'), {
      target: { files: [validPngFile('replacement.png')] },
    })
    await waitFor(() => expect(screen.queryByText('Prediction complete')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Predict Digit' }))
    await screen.findByText('Prediction complete')
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.queryByText('Prediction complete')).not.toBeInTheDocument()
  })
})
