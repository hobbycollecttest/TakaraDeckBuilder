import { useEffect, useRef, useState } from 'react'

// The site language menu. The translating itself is done by /i18n/i18n.js, which every page loads.
type I18n = { lang: string; langs: [string, string][]; set: (code: string) => void; t: (s: string) => string }
const i18n = () => (window as unknown as { TDi18n?: I18n }).TDi18n

export function LangPicker() {
  const api = i18n()
  if (!api) return null
  return (
    <select className="lang-pick" aria-label="Language" data-noi18n="" value={api.lang} onChange={(e) => api.set(e.target.value)}>
      {api.langs.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
    </select>
  )
}

type View = 'en' | 'jp'

/** One button for both languages: the site's words, and the printing shown on the cards (when the game has both). */
export function LangMenu({ view, setView }: { view?: View; setView?: (v: View) => void }) {
  const api = i18n()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open])
  if (!api && !setView) return null
  const code = (api?.lang || 'en').slice(0, 2).toUpperCase()
  return (
    <div className="lang-menu" ref={box}>
      <button className="lang-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} title="Language">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" /></svg>
        <span data-noi18n>{code}</span>
        {setView ? <span className="lang-cards" data-noi18n>{view === 'jp' ? '日本語' : 'EN'}</span> : null}
      </button>
      {open ? (
        <div className="lang-pop" role="dialog" aria-label="Language">
          {api ? (
            <label>
              <span>Site language</span>
              <select aria-label="Site language" data-noi18n="" value={api.lang} onChange={(e) => api.set(e.target.value)}>
                {api.langs.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
              </select>
            </label>
          ) : null}
          {setView ? (
            <div className="lang-row">
              <span>Card pictures</span>
              <div className="seg small" role="group" aria-label="Card language">
                <button className={view === 'en' ? 'on' : ''} onClick={() => setView('en')}>English</button>
                <button className={view === 'jp' ? 'on' : ''} onClick={() => setView('jp')} data-noi18n>日本語</button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** Text drawn by code rather than placed on the page (pictures, copied text) goes through this. */
export const tx = (s: string) => i18n()?.t(s) ?? s
