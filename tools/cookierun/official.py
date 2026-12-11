"""Turns cards from the official card list (cookierunbraverse.com /data/json/cardList_en.json) into our card format.

The site is only reachable through the built-in browser, so the cards are saved first as a compact list with these
fields: no, pic, name, type, r, lv, hp, col, set, sn (skill name), st (skill text), at (attack text, the Chinese part
cut off), fl (FLIP text), kw (tag such as Arena), ex (Extra deck).

    python3 tools/cookierun/official.py add saved.json     add the cards that are not in src/cookierun.json yet
    python3 tools/cookierun/official.py diff saved.json    compare the cards we already have, line by line
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TYPES = {'COOKIE': 'Cookie', 'FLIP': 'FLIP', 'TRAP': 'Trap', 'ITEM': 'Item', 'STAGE': 'Stage', 'EXTRA': 'Extra'}
ICONS = {'ap': '[On Play]', 'mob': '[Activate]', 't1': '[Once Per Turn]', 'mt': '[Your Turn]', 'bl': '[Blocker]', 'mou': '[Equip]'}


def words(t):
    t = unicodedata.normalize('NFKC', t or '').replace('\r', '')
    t = re.sub(r'\{([RYGBPKNW])\}', r'[\1]', t)
    t = re.sub(r'\{(ap|mob|t1|mt|bl|mou)\}', lambda m: ICONS[m.group(1)], t)
    t = t.replace('【', '[').replace('】', ']').replace('《', '<').replace('》', '>')
    t = re.sub(r'\{da\}\s*', '', t).replace('{sk}', '')
    t = re.sub(r'^・\s*', '・', t, flags=re.M)
    lines = [re.sub(r'[ \t]+', ' ', l).strip() for l in t.split('\n')]
    return '\n'.join(l for l in lines if l)


def card(o):
    no, alt = (o['no'].split('@') + ['0'])[:2]
    parts = [words(o.get('sn')), words(o.get('st')), words(o.get('at'))]
    if o.get('fl'):
        parts.append('FLIP: ' + words(o['fl']))
    num = lambda v: int(unicodedata.normalize('NFKC', v)) if str(v or '').strip() else None
    typ = TYPES[o['type']]
    return {
        'id': (no.lower() + ('-' + alt if alt != '0' else '')), 'no': no, 'alt': int(alt), 'name': o['name'].strip(), 'jp': '',
        'set': o['set'].strip(), 'rarity': o['r'], 'type': typ, 'artist': '', 'color': o['col'].capitalize(),
        'lv': num(o['lv']), 'hp': num(o['hp']), 'text': '\n'.join(p for p in parts if p), 'pic': o['pic'],
    }


def main():
    mode, path = sys.argv[1], sys.argv[2]
    got = [card(o) for o in json.load(open(path))]
    tags = {o['no'].split('@')[0]: o['kw'] for o in json.load(open(path)) if o.get('kw')}
    cards = json.loads((ROOT / 'src' / 'cookierun.json').read_text())
    have = {(c['no'], c['alt']): c for c in cards}
    if mode == 'diff':
        for g in got:
            h = have.get((g['no'], g['alt']))
            if not h:
                print('NEW', g['no'], g['alt'], g['name']); continue
            for k in ('name', 'type', 'color', 'lv', 'hp', 'rarity', 'text'):
                if h[k] != g[k]:
                    print(f"{g['no']}@{g['alt']} {k}:\n  ours {h[k]!r}\n  off  {g[k]!r}")
        return
    new = [g for g in got if (g['no'], g['alt']) not in have]
    # New cards of a booster set go right after the last booster set; anything else goes after its own set.
    new.sort(key=lambda c: (c['no'], c['alt']))
    for g in new:
        pre = g['no'].split('-')[0]
        same = [i for i, c in enumerate(cards) if c['no'].split('-')[0] == pre]
        boost = [i for i, c in enumerate(cards) if re.match(r'BS\d+-', c['no'])]
        at = (same[-1] + 1) if same else (boost[-1] + 1)
        cards.insert(at, g)
    (ROOT / 'src' / 'cookierun.json').write_text(json.dumps(cards, ensure_ascii=False, separators=(',', ':')))
    tp = ROOT / 'src' / 'sim' / 'cr' / 'tags.json'
    t = json.loads(tp.read_text())
    more = {k: v.capitalize() for k, v in tags.items() if k not in t}
    if more:
        t.update(more)
        tp.write_text(json.dumps(t, ensure_ascii=False, separators=(',', ':')))
    print(f'added {len(new)} cards')


if __name__ == '__main__':
    main()
