# Site languages

The pages are written in English. `public/i18n/i18n.js` (loaded by every page) swaps the text on screen
for the visitor's language using `public/i18n/<language>.json`. Anything it does not know stays English.
Card names, deck names and player names are never translated.

Languages: Indonesian (id), Spanish (es), Portuguese (pt), German (de), French (fr), Italian (it),
Vietnamese (vi), Thai (th), Traditional Chinese (zh-Hant).

## Files

- `en/<part>.tsv`: the English text, one line each: `id <tab> text`. `{1}`, `{2}` mark changing parts.
  - `ui`: menus, buttons, play screen controls, tutorial tips (scanned from the page code)
  - `guide`: the How to Play page, one paragraph per line (with its links and bold text)
  - `game`: what the game engines write during a match (log lines, questions, choices)
- `<language>/<part>.tsv`: the translations, same ids. A missing id stays English.
- `en/<part>.extra.txt`: text the scan cannot see.

## Commands

- `python3 tools/i18n/sync.py ui` (or `game`): refresh the English list after changing text. Ids are kept.
- `python3 tools/i18n/build.py`: rebuild the dictionaries and check every `{1}` matches.

## Kept in English on purpose

Words printed on the cards, so players can match the screen to the card: Horobeat, Waza, Ena, Overbeat,
Boost, the Trigger names, keywords (Double Damage, Barrier, Resonance), Guts, the Haikyu Areas and Points,
Center/Side Blocker, Declare Lost, Score.

## Checking coverage

In the browser console: `localStorage.setItem('td.i18n.miss', '1')`, reload, click around, then look at
`window.TDi18nMiss` for text that was shown without a translation.
