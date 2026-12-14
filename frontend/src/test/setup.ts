import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

Object.defineProperty(window, 'ResizeObserver', {
  writable: true,
  value: ResizeObserverMock,
})

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

Object.defineProperty(URL, 'createObjectURL', {
  writable: true,
  value: vi.fn(() => 'blob:test-preview'),
})
Object.defineProperty(URL, 'revokeObjectURL', {
  writable: true,
  value: vi.fn(),
})

Object.defineProperty(globalThis, 'createImageBitmap', {
  writable: true,
  value: vi.fn(async () => ({ close: vi.fn() })),
})

const context = {
  setTransform: vi.fn(),
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  putImageData: vi.fn(),
  getImageData: vi.fn(() => ({
    data: new Uint8ClampedArray(300 * 300 * 4).fill(255),
    width: 300,
    height: 300,
  })),
  globalCompositeOperation: 'source-over',
  strokeStyle: '#111827',
  lineCap: 'round',
  lineJoin: 'round',
  lineWidth: 16,
}

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  writable: true,
  value: vi.fn(() => context),
})
Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
  writable: true,
  value: vi.fn((callback: BlobCallback) =>
    callback(new Blob(['png'], { type: 'image/png' })),
  ),
})
Object.defineProperty(HTMLCanvasElement.prototype, 'setPointerCapture', {
  writable: true,
  value: vi.fn(),
})
Object.defineProperty(HTMLCanvasElement.prototype, 'getBoundingClientRect', {
  writable: true,
  value: vi.fn(() => ({
    width: 300,
    height: 300,
    top: 0,
    left: 0,
    right: 300,
    bottom: 300,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })),
})
