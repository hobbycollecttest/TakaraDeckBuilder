import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import App from './App'
import './styles.css'
import './theme.css'
import './public-decks.css'

// Vercel Web Analytics: counts page views (no cookies).
inject()

// Each game's card list is loaded only when that game is opened.
const at = (path: string) => location.pathname.startsWith(path)
const key = at('/haikyu') ? 'haikyu' : at('/cookierun') ? 'cookierun' : at('/marvel') ? 'marvel' : 'horobeat'
document.documentElement.dataset.game = key
// Preview only: three looks to choose from, switched with the buttons at the bottom of the page.
document.documentElement.dataset.ui = '3'
const load = key === 'haikyu' ? import('./games/haikyu') : key === 'cookierun' ? import('./games/cookierun') : key === 'marvel' ? import('./games/marvel') : import('./games/horobeat')
load.then(({ default: game }) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App game={game} />
    </StrictMode>,
  )
})
