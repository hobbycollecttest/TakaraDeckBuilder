import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import CRPlay from './CRPlay'
import '../../styles.css'
import '../play.css'
import './cr.css'
import '../../theme.css'
import '../match.css'

// Vercel Web Analytics: counts page views (no cookies).
inject()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CRPlay />
  </StrictMode>,
)
