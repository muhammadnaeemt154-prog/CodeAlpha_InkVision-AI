import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { BrainCircuit, Menu, Moon, Sun, X } from 'lucide-react'
import { useTheme } from '../theme/context'

const links = [
  ['/', 'Home'],
  ['/recognize', 'Recognize'],
  ['/model', 'Model'],
  ['/architecture', 'Architecture'],
  ['/about', 'About'],
] as const

export function Layout() {
  const [open, setOpen] = useState(false)
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="InkVision AI home">
          <span className="brand-mark"><BrainCircuit size={22} /></span>
          <span>InkVision <strong>AI</strong></span>
        </Link>
        <button
          className="icon-button menu-button"
          type="button"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={open ? 'site-nav open' : 'site-nav'} aria-label="Primary navigation">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <button
          className="icon-button theme-button"
          type="button"
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          onClick={toggleTheme}
        >
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
      </header>
      <main><Outlet /></main>
      <footer className="site-footer">
        <div>
          <strong>InkVision AI</strong>
          <p>Single handwritten digit recognition powered by a verified CNN.</p>
        </div>
        <p>Built for the CodeAlpha Machine Learning internship.</p>
      </footer>
    </div>
  )
}
