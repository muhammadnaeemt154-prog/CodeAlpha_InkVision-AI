import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '../api/client'

describe('typed API client', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('validates malformed prediction responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ predicted_digit: 7 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    await expect(api.predict(new Blob(['png']))).rejects.toBeInstanceOf(ApiError)
  })

  it('maps backend errors to structured API errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'invalid_image', message: 'Invalid image' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    await expect(api.predict(new Blob(['bad']))).rejects.toMatchObject({
      status: 400,
      code: 'invalid_image',
    })
  })

  it('rejects an invalid probability sum', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        predicted_digit: 7,
        confidence: 0.9,
        probability_distribution: {
          '0': 0, '1': 0, '2': 0, '3': 0, '4': 0,
          '5': 0, '6': 0, '7': 0.9, '8': 0, '9': 0,
        },
        top_three: [
          { digit: 7, confidence: 0.9 },
          { digit: 2, confidence: 0.05 },
          { digit: 3, confidence: 0.05 },
        ],
        model_version: 'inkvision_mnist.keras',
        inference_time_ms: 100,
        uncertainty: {
          confidence_is_model_score: true,
          notice: 'Model score',
          top_prediction_margin: 0.85,
        },
        single_digit_only: true,
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ))
    await expect(api.predict(new Blob(['png']))).rejects.toMatchObject({
      code: 'api_error',
      message: 'Invalid probability distribution',
    })
  })
})
