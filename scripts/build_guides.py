"""Turns the article text in content/*.html into the static guide pages in public/ (HORO-BEAT, Haikyu and CookieRun).
Run from the repo root:  python3 scripts/build_guides.py"""
import html, json, re

SITE = 'https://tcgsimu.vercel.app'
PAGES = {
    'how-to-play': dict(title='How to Play HORO-BEAT', nav='How to play',
                        desc='Learn HORO-BEAT in twelve steps: deck, battlefield, setup, rounds, Ena, battles, damage, Triggers, Waza and Overbeat.'),
    'horobeat/story': dict(title='The HORO-BEAT Story', nav='Story', src='horobeat-story',
                desc='Who are Jin, Leo, Hinata and Sho? The HORO-BEAT manga story in plain English: the world, the characters, both mangas to read in English, and the cards they became.'),
    'horobeat/manga/chapter-1': dict(title='HORO-BEAT Strange Tale, Chapter 1 in English', nav='Story', manga='1', name='The contract',
                desc='Read chapter 1 of HORO-BEAT: Kaii Soukon Kitan in English. Jin makes a contract with Leo to save Hinata.'),
    'horobeat/manga/chapter-2': dict(title='HORO-BEAT Strange Tale, Chapter 2 in English', nav='Story', manga='2', name='The second fight',
                desc='Read chapter 2 of HORO-BEAT: Kaii Soukon Kitan in English. Leo explains the Horo-Beat, and a new rival shows up.'),
    'rules': dict(title='HORO-BEAT Comprehensive Rules in English', nav='Rules',
                  desc='The full HORO-BEAT Comprehensive Rules translated into English: card types, zones, setup, turn flow, battles, effects and keywords.'),
    'faq': dict(title='HORO-BEAT FAQ: Official Rulings in English', nav='FAQ',
                desc='Official HORO-BEAT FAQ rulings from Takara Tomy in English: battle order, Ena colors for Boost and Overbeat, triggers, and card-specific answers.'),
    'haikyu/rules': dict(title='Haikyu!! VOBACA!! BREAK Official Rules', nav='Rules', src='haikyu-rules',
                         desc='Official English rules for Haikyu!! VOBACA!! BREAK from Takara Tomy: rule sheet, how to play videos, deck rules and rulings by topic.'),
    'haikyu/comprehensive-rules': dict(title='Haikyu!! VOBACA!! BREAK Comprehensive Rules', nav='Comprehensive rules', src='haikyu-comprehensive',
                         desc='The Haikyu!! VOBACA!! BREAK Comprehensive Rules ver. 1.06 in English: terms, card details, zones, setup, phases, skills, keywords and appendices.'),
    'haikyu/faq': dict(title='Haikyu!! VOBACA!! BREAK FAQ', nav='FAQ', src='haikyu-faq',
                       desc='Official English questions and answers for Haikyu!! VOBACA!! BREAK from Takara Tomy, by topic.'),
    'haikyu/learn-to-play': dict(title='Learn to Play Haikyu!! VOBACA!! BREAK', nav='Learn to play', src='haikyu-learn-to-play',
                         desc='Learn Haikyu!! VOBACA!! BREAK: play a guided match with the Karasuno or Nekoma Starter Deck, then read the official rule sheet and watch the how to play videos.'),
    'cookierun/learn-to-play': dict(title='Learn to Play CookieRun: Braverse', nav='Learn to play', src='cookierun-learn-to-play',
                       desc='Learn CookieRun: Braverse in twelve steps: the goal, the 60 card deck, zones, setup, the turn, costs, attacks, HP and FLIP, fainting and keywords.'),
    'cookierun/rules': dict(title='CookieRun: Braverse Rules', nav='Rules', src='cookierun-rules',
                       desc='CookieRun: Braverse rules on one page: deck building, winning and losing, setup checklist, turn structure, battle steps, glossary and keywords.'),
    'cookierun/comprehensive-rules': dict(title='CookieRun: Braverse Comprehensive Rules ver. 1.8 in English', nav='Comprehensive rules', src='cookierun-comprehensive',
                       desc='The official CookieRun: Braverse TCG Comprehensive Rules ver. 1.8 in English: card information, zones, setup, turn, battle, effects and keywords.'),
    'cookierun/faq': dict(title='CookieRun: Braverse FAQ: Official Rulings', nav='FAQ', src='cookierun-faq',
                       desc='All official CookieRun: Braverse FAQ rulings from Devsisters, grouped by topic: keywords, general rules, then card rulings set by set.'),
}
# The main HORO-BEAT series, chapter by chapter: our own short name for it, and what happens
MAIN = [
    ('Jin and Leo', 'Jin sees yokai everywhere, and a school trip goes very wrong.'),
    ('The yokai restaurant', 'Hinata wins a fancy dinner, and the chef has other plans.'),
    ('The hungry guests', 'Three powerful yokai arrive for dinner, and Hinata is on the menu.'),
    ('The firebird', 'A stranger walks in and calls everyone weak.'),
    ('The six-sided hall', 'Jin finds a hall full of Horo Talismans, and Iroha wants all of them.'),
    ('Uzaki and the mouse', 'A classmate who feels left out finds a talisman of his own.'),
    ('The mirror yokai', 'Jin studies hard to be the strongest Horobeat user, then meets a yokai that reflects every attack.'),
]
for n, (name, what) in enumerate(MAIN, 1):
    PAGES[f'horobeat/manga/main/chapter-{n}'] = dict(title=f'HORO-BEAT Manga, Chapter {n} in English', nav='Story', manga=f'main-{n}', name=name,
                desc=f'Read chapter {n} of the main HORO-BEAT manga in English. {what}')
# Each game's header, section menu and display font. The look itself comes from /tokens.css, switched by <html data-game>.
GAMES = {
    'horobeat': dict(name='HORO-BEAT', home='/horobeat', theme='#c8201a',
                     font='Cinzel:wght@600;700;800',
                     menu=[('Deck builder', '/horobeat'), ('Public decks', '/horobeat?show=decks'), ('Matchups', '/horobeat?show=matchups'), ('Play', '/play'), ('Learn to play', '/how-to-play'), ('Story', '/horobeat/story'), ('Leaderboard', '/horobeat/leaderboard'), ('Rules', '/rules')],
                     rules=[('Comprehensive rules', '/rules'), ('FAQ', '/faq')]),
    'haikyu': dict(name='HAIKYU!!', home='/haikyu', theme='#ffffff',
                   font='Barlow+Condensed:ital,wght@0,700;1,700;1,800',
                   menu=[('Deck builder', '/haikyu'), ('Public decks', '/haikyu?show=decks'), ('Matchups', '/haikyu?show=matchups'), ('Play', '/haikyu/play'), ('Learn to play', '/haikyu/learn-to-play'), ('Leaderboard', '/haikyu/leaderboard'), ('Rules', '/haikyu/rules')],
                   rules=[('Rules', '/haikyu/rules'), ('Comprehensive rules', '/haikyu/comprehensive-rules'), ('FAQ', '/haikyu/faq')]),
    'cookierun': dict(name='CookieRun', home='/cookierun', theme='#f47b00',
                      font='Fredoka:wght@500;600;700',
                      menu=[('Deck builder', '/cookierun'), ('Public decks', '/cookierun?show=decks'), ('Matchups', '/cookierun?show=matchups'), ('Play', '/cookierun/play'), ('Learn to play', '/cookierun/learn-to-play'), ('Leaderboard', '/cookierun/leaderboard'), ('Rules', '/cookierun/rules')],
                      rules=[('Rules', '/cookierun/rules'), ('Comprehensive rules', '/cookierun/comprehensive-rules'), ('FAQ', '/cookierun/faq')]),
}
game_of = lambda key: key.split('/')[0] if key.split('/')[0] in ('haikyu', 'cookierun') else 'horobeat'
strip = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).strip()
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', strip(s).lower()).strip('-')[:60]

def manga(page):
    """The reader: two-page spreads read right to left on a wide screen, one page at a time down a phone."""
    ch = page['manga']; main = ch.startswith('main-'); c = int(ch.split('-')[-1])
    base = 'horobeat/manga/main' if main else 'horobeat/manga'; series = 'HORO-BEAT' if main else 'HORO-BEAT: Kaii Soukon Kitan'
    art = 'Akira Tsuruta' if main else 'Natsuo Sai'; spreads = json.load(open('content/horobeat-manga.json'))[ch]
    total = sum(len(r) for r in spreads); n = 0; rows = ''
    for k, row in enumerate(spreads):
        imgs = ''
        for name, w in row:
            n += 1
            imgs += f'<img src="/manga/horobeat/{ch}/{name}.webp" alt="Chapter {c}, page {n} of {total}" width="{w}" height="1400"{"" if k < 2 else ' loading="lazy"'} />'
        rows += f'<div class="spread{" wide" if len(row) == 1 and row[0][1] > 1400 else ""}" data-last="{n}">{imgs}</div>\n'
    has = lambda x: f'{base}/chapter-{x}' in PAGES
    link = lambda x, label: f'<a class="btn{" ghost" if x < c else ""}" href="/{base}/chapter-{x}">{label}</a>' if has(x) else ''
    end = (link(c + 1, 'Next chapter') or '<a class="btn" href="/play">Play HORO-BEAT</a>') + link(c - 1, 'Previous chapter') + '<a class="btn ghost" href="/horobeat/story">Back to Story</a>'
    return f'''<div class="reader-bar"><a href="/horobeat/story">Story</a><b>Chapter {c}: {page["name"]}</b><span class="count" data-noi18n><i>1</i> / {total}</span><span class="step"><button type="button" data-step="1" aria-label="Next pages">&#8592;</button><button type="button" data-step="-1" aria-label="Previous pages">&#8594;</button></span></div>
<p class="hint">Read right to left, like the Japanese book. On a computer you can also use the left and right arrow keys.</p>
<div class="reader">
{rows}</div>
<p class="cta">{end}</p>
<p class="credit">{series}. Original work by Shigenobu Matsumoto, scenario by Tsutomu Sato, art by {art}, character design drafts by Akira Amano. © Shogakukan / TOMY. Shown with permission. Please don\'t repost these pages.</p>
<script>(function () {{
  var all = function (q) {{ return [].slice.call(document.querySelectorAll(q)) }}, spreads = all('.spread'), pages = all('.spread img'), phone = matchMedia('(max-width: 760px)')
  var s = spreads, out = document.querySelector('.count i'), at = 0
  function where() {{ s = phone.matches ? pages : spreads; var y = innerHeight * 0.5; at = 0; for (var i = 0; i < s.length; i++) if (s[i].getBoundingClientRect().top < y) at = i; out.textContent = s[at].dataset.last || at + 1 }}
  function step(d) {{ where(); var t = s[at + d]; if (t) t.scrollIntoView({{ block: 'start' }}) }}
  addEventListener('scroll', function () {{ requestAnimationFrame(where) }}, {{ passive: true }})
  document.querySelector('.step').addEventListener('click', function (e) {{ var b = e.target.closest('button'); if (b) step(+b.dataset.step) }})
  addEventListener('keydown', function (e) {{ if (e.altKey || e.ctrlKey || e.metaKey || /^(SELECT|INPUT)$/.test(e.target.tagName)) return; var d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (d) {{ e.preventDefault(); step(d) }} }})
  where()
}})()</script>'''

def build(key):
    page = PAGES[key]
    g = game_of(key); G = GAMES[g]
    body = manga(page) if 'manga' in page else open(f'content/{page.get("src", key)}.html', encoding='utf8').read()
    body = body.replace('href="/blog/horo-beat-faq"', 'href="/faq"').replace('href="/blog/horo-beat-comprehensive-rules"', 'href="/rules"')
    toc, used = [], set()
    def anchor(m):
        tag, inner = m.group(1), m.group(2)
        i = slug(inner); n = 2
        while i in used: i = f'{slug(inner)}-{n}'; n += 1
        used.add(i)
        if tag == 'h2': toc.append((i, strip(inner)))
        return f'<{tag} id="{i}">{inner}</{tag}>'
    body = re.sub(r'<(h[23])>(.*?)</\1>', anchor, body, flags=re.S)
    extra = ''
    if key in ('faq', 'cookierun/faq'):  # lets Google show the questions directly in search results
        qa = re.findall(r'<h3 id="[^"]*">(.*?)</h3>(.*?)(?=<h[23] |\Z)', body, flags=re.S)
        extra = '<script type="application/ld+json">' + json.dumps({
            '@context': 'https://schema.org', '@type': 'FAQPage',
            'mainEntity': [{'@type': 'Question', 'name': strip(q), 'acceptedAnswer': {'@type': 'Answer', 'text': re.sub(r'\s+', ' ', strip(a))}} for q, a in qa],
        }, ensure_ascii=False) + '</script>'
    # Comprehensive rules and FAQ live inside Rules (Jeff 2026-12-19): the Rules tab stays lit on all of them,
    # and a second row of tabs switches between them.
    rule_pages = [h for _, h in G['rules']]
    here = '/' + key
    lit = lambda h: h == here or (here in rule_pages and h == G['menu'][-1][1]) or ('manga' in page and h == '/horobeat/story')
    menu = ''.join(f'<a href="{h}"{' class="on"' if lit(h) else ''}{' aria-current="page"' if h == here else ''}>{l}</a>' for l, h in G['menu'])
    subtabs = f'<nav class="subtabs" aria-label="Rules pages">' + ''.join(f'<a href="{h}"{' class="on" aria-current="page"' if h == here else ''}>{l}</a>' for l, h in G['rules']) + '</nav>\n' if here in rule_pages and len(rule_pages) > 1 else ''
    contents = ''.join(f'<li><a href="#{i}">{html.escape(t)}</a></li>' for i, t in toc)
    out = f'''<!doctype html>
<html lang="en" data-game="{g}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{page["title"]} | TCGsimu</title>
    <meta name="description" content="{page["desc"]}" />
    <link rel="canonical" href="{SITE}/{key}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <script src="/i18n/i18n.js"></script>
    <meta name="theme-color" content="{G["theme"]}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="TCGsimu" />
    <meta property="og:title" content="{page["title"]}" />
    <meta property="og:description" content="{page["desc"]}" />
    <meta property="og:url" content="{SITE}/{key}" />
    <meta property="og:image" content="{SITE}/share.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&family=IBM+Plex+Sans+Condensed:wght@500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,800&family={G["font"]}&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/tokens.css" />
    <link rel="stylesheet" href="/guide.css" />
    <script type="module" src="/account.js"></script>
    <script>window.va = window.va || function () {{ (window.vaq = window.vaq || []).push(arguments) }}</script>
    <script defer src="/_vercel/insights/script.js"></script>
    {extra}
  </head>
  <body>
    <nav class="games" aria-label="Choose a game"><a class="home" href="/" data-noi18n>TCGsimu</a><a href="/cookierun"{' class="on"' if g == 'cookierun' else ''}><img src="/logos/cookierun.webp" alt="CookieRun: Braverse" /></a><a href="/horobeat"{' class="on"' if g == 'horobeat' else ''}><img src="/logos/horobeat.svg" alt="HORO-BEAT" /></a><a href="/haikyu"{' class="on"' if g == 'haikyu' else ''}><img src="/logos/haikyu.svg" alt="Haikyu!! VOBACA!! BREAK" /></a><a href="/marvel"><img src="/logos/marvel.webp" alt="Marvel Hero Rush" /></a></nav>
    <header class="top">
      <a class="brand" href="{G["home"]}"><span class="brand-game">{G["name"]}</span><span class="brand-tool">Deck Builder</span></a>
      <nav class="links"><span data-i18n-picker></span><span data-account></span></nav>
    </header>
    <nav class="tabs" aria-label="Sections">{menu}</nav>
    <script>(function () {{ var t = document.querySelector('.tabs'), a = t && t.querySelector('.on'); if (a && t.scrollWidth > t.clientWidth) t.scrollLeft = a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2 }})()</script>
    <div class="wrap{' reading' if 'manga' in page else ''}">
      {'' if 'manga' in page else f'<aside class="toc"><h2>On this page</h2><ol>{contents}</ol></aside>'}
      <main class="doc" data-i18n-html>
        {subtabs}<h1>{page["title"]}</h1>
{body}
      </main>
    </div>
  </body>
</html>
'''
    __import__('os').makedirs(__import__('os').path.dirname(f'public/{key}.html'), exist_ok=True)
    open(f'public/{key}.html', 'w', encoding='utf8').write(out)
    print(key, len(out), len(toc))

for k in PAGES: build(k)
