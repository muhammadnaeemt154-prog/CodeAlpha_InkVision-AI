import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { About } from '../pages/About'

describe('about page', () => {
  it('does not claim deployment or invent developer details', () => {
    render(<About />)
    expect(screen.getByText(/local API and frontend application/i)).toBeInTheDocument()
    expect(screen.queryByText(/deployed/i)).not.toBeInTheDocument()
    expect(screen.getByText(/personal details are intentionally omitted/i)).toBeInTheDocument()
  })
})
