import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import AccountChip from '../AccountChip'
import { LangMenu } from '../LangPicker'
import { GAMES, GamesBar, SiteMenu } from '../game'
import { Leaderboard } from './Ranked'
import '../styles.css'
import './play.css'
import '../theme.css'
import './lobby.css'

// The Leaderboard tab (Jeff 2026-12-19): one page for every game, at /<game>/leaderboard.
inject()

const key = (location.pathname.split('/')[1] || 'cookierun') as 'horobeat' | 'cookierun' | 'haikyu' | 'marvel'
const game = GAMES.find((g) => g.key === key) || GAMES[0]
const PLAY: Record<string, string> = { horobeat: '/play', cookierun: '/cookierun/play', haikyu: '/haikyu/play', marvel: '/marvel/play' }
document.title = `${game.title} Ranked Leaderboard | TCGsimu`

function Page() {
  return (
    <div className="app play">
      <GamesBar current={game.key} />
      <header className="top">
        <a className="brand" href={game.path}>
          <span className="brand-game">{game.title}</span>
          <span className="brand-tool">Leaderboard</span>
        </a>
        <LangMenu />
        <AccountChip />
      </header>
      <SiteMenu game={game.key} current={`/${game.key}/leaderboard`} />
      <main className="lobby" data-lob="2">
        <h1>{game.title} Leaderboard</h1>
        <Leaderboard game={game.key} playHref={PLAY[game.key]} />
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
