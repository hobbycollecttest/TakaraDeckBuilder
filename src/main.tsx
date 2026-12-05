import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import App from './App'
import './styles.css'

// Vercel Web Analytics: counts page views (no cookies).
inject()

// Each game's card list is loaded only when that game is opened.
const at = (path: string) => location.pathname.startsWith(path)
const key = at('/haikyu') ? 'haikyu' : at('/cookierun') ? 'cookierun' : 'horobeat'
document.documentElement.dataset.game = key
// Preview only: three looks to choose from, switched with the buttons at the bottom of the page.
let ui = '1'
try { ui = new URLSearchParams(location.search).get('ui') || localStorage.getItem('td.ui') || '1' } catch { /* private window */ }
document.documentElement.dataset.ui = ui
const load = key === 'haikyu' ? import('./games/haikyu') : key === 'cookierun' ? import('./games/cookierun') : import('./games/horobeat')
load.then(({ default: game }) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App game={game} />
    </StrictMode>,
  )
})
