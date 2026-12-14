import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ThemeProvider } from './theme/ThemeProvider'

const Home = lazy(() => import('./pages/Home').then((module) => ({ default: module.Home })))
const Workspace = lazy(() => import('./pages/Workspace').then((module) => ({ default: module.Workspace })))
const ModelAnalytics = lazy(() => import('./pages/ModelAnalytics').then((module) => ({ default: module.ModelAnalytics })))
const Architecture = lazy(() => import('./pages/Architecture').then((module) => ({ default: module.Architecture })))
const About = lazy(() => import('./pages/About').then((module) => ({ default: module.About })))

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="loading-page">Loading InkVision AI…</div>}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="recognize" element={<Workspace />} />
              <Route path="model" element={<ModelAnalytics />} />
              <Route path="architecture" element={<Architecture />} />
              <Route path="about" element={<About />} />
              <Route path="*" element={<Home />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  )
}
