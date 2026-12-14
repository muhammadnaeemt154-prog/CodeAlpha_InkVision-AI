import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DrawingCanvas } from '../components/DrawingCanvas'

describe('drawing canvas', () => {
  it('uses white paint for erasing instead of transparent pixels', () => {
    render(<DrawingCanvas />)
    const canvas = screen.getByRole('img', {
      name: 'Handwritten digit drawing canvas',
    })
    const context = vi.mocked(HTMLCanvasElement.prototype.getContext).mock.results[0]
      .value as CanvasRenderingContext2D

    fireEvent.click(screen.getByRole('button', { name: /eraser/i }))
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      clientX: 20,
      clientY: 20,
    })

    expect(context.globalCompositeOperation).toBe('source-over')
    expect(context.strokeStyle).toBe('#ffffff')
  })

  it('reports canvas edits to the workspace', () => {
    const onInputChange = vi.fn()
    render(<DrawingCanvas onInputChange={onInputChange} />)
    fireEvent.pointerDown(
      screen.getByRole('img', { name: 'Handwritten digit drawing canvas' }),
      { pointerId: 1, clientX: 10, clientY: 10 },
    )
    expect(onInputChange).toHaveBeenCalled()
  })
})
