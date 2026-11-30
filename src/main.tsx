import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { LazyMotion, MotionConfig } from 'framer-motion'
import App from './App.tsx'
import { initializeMarketing } from './utils/public-marketing'

const loadMotionFeatures = () => import('./utils/motion-features').then(module => module.default);

initializeMarketing();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user"><LazyMotion features={loadMotionFeatures}><App /></LazyMotion></MotionConfig>
  </StrictMode>,
)
