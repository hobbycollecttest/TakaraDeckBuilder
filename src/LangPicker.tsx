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

/** Text drawn by code rather than placed on the page (pictures, copied text) goes through this. */
export const tx = (s: string) => i18n()?.t(s) ?? s
