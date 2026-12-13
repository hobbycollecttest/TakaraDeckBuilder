import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import MHRPlay from './MHRPlay'
import '../../styles.css'
import '../play.css'
import './mhr.css'
import '../../theme.css'
import './last.css'

// Vercel Web Analytics: counts page views (no cookies).
inject()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MHRPlay />
  </StrictMode>,
)
