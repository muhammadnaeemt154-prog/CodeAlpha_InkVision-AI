import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Layout } from '../components/Layout'
import { ThemeProvider } from '../theme/ThemeProvider'

describe('navigation', () => {
  it('renders primary links and navigates to recognition', () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<p>Home page</p>} />
              <Route path="recognize" element={<p>Recognition page</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    )

    expect(screen.getByText('Home page')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Recognize' }))
    expect(screen.getByText('Recognition page')).toBeInTheDocument()
  })
})
