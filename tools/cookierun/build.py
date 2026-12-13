"""Builds src/cookierun.json from the Hobby Collect card database (hobbycollect.co/singles/cookierun).

    python3 tools/cookierun/build.py            fetch the list and write src/cookierun.json
    python3 tools/cookierun/build.py all.json   use a list saved earlier

Card pictures are the official ones on cookierunbraverse.com; only the picture's name is kept here.
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API = 'https://hobbycollect.co/api/singles?game=cookierun&pageSize=100&page=%d'


def fetch():
    items, page = [], 1
    while True:
        out = subprocess.run(['curl', '-s', API % page], capture_output=True, text=True, check=True).stdout
        got = json.loads(out)
        if not got['items']:
            break
        items += got['items']
        if len(items) >= got['total']:
            break
        page += 1
    return items


def clean(text):
    # The site stores costs as [R] and keywords in a few bracket styles; one style reads better.
    t = (text or '').replace('《', '<').replace('》', '>').replace('【', '[').replace('】', ']')
    return '\n'.join(re.sub(r'[ \t]+', ' ', line).strip() for line in t.split('\n')).strip()


def main():
    items = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else fetch()
    cards, seen = [], set()
    for it in items:
        no = it['card_number'].strip()
        cid = re.sub(r'[^a-z0-9]+', '-', no.lower()).strip('-')
        if cid in seen or not (3 <= len(cid) <= 24):
            raise SystemExit(f'bad or repeated card id: {no}')
        seen.add(cid)
        pic = re.search(r'/([^/]+)\.webp$', it['image_url'] or '')
        cards.append({
            'id': cid, 'no': no.split('@')[0], 'alt': int(no.split('@')[1]) if '@' in no else 0,
            'name': it['name'].strip(), 'jp': '', 'set': it['set_name'].strip().strip('[]'), 'rarity': it['rarity'] or '',
            'type': it['card_type'] or '', 'artist': '', 'color': it['color'] or '', 'lv': it['level'], 'hp': it['hp'],
            'text': clean(it['effect']), 'pic': pic.group(1) if pic else '',
        })
    # FLIP is a rule about deck building (16 at most), so every printing of a FLIP Cookie must say so.
    flip = {(c['no'], c['name']) for c in cards if c['type'] == 'Flip' or re.search(r'(^|\n)FLIP:', c['text'])}
    for c in cards:
        if c['type'] in ('Flip', 'Cookie') and (c['no'], c['name']) in flip:
            c['type'] = 'FLIP'
        elif c['type'] == 'Flip':
            c['type'] = 'FLIP'
    # Corrections read from the official card list and card pictures, then the icons older cards print.
    fixes = json.loads((ROOT / 'tools' / 'cookierun' / 'fixes.json').read_text())
    # Printings listed under the wrong name, then level and HP the list has wrong (stats.json, checked against the card pictures).
    stats = json.loads((ROOT / 'tools' / 'cookierun' / 'stats.json').read_text())
    for c in cards:
        if c['id'] in stats['names']: c['name'] = stats['names'][c['id']]
    # A fix is keyed by card number, or by "number|name" where two cards share a number (P-104 Buttercup and Green Tea Mousse).
    for c in cards:
        k = f"{c['no']}|{c['name']}"
        if k in fixes: c['text'] = fixes[k]
        elif c['no'] in fixes: c['text'] = fixes[c['no']]
    for c in cards:
        for key, v in stats['stats'].get(c['no'], {}).items(): c[key] = v
    # Card types the official list has wrong (a FLIP card always has the FLIP bar at the bottom: ruling from Jeff).
    types = json.loads((ROOT / 'tools' / 'cookierun' / 'types.json').read_text())
    for c in cards:
        if c['no'] in types: c['type'] = types[c['no']]
    import icons
    icons.label(cards)
    order = lambda c: (re.sub(r'\d+', lambda m: m.group(0).zfill(4), c['no']), c['alt'])
    cards.sort(key=order)
    (ROOT / 'src' / 'cookierun.json').write_text(json.dumps(cards, ensure_ascii=False, separators=(',', ':')))
    print(len(cards), 'cards written')


main()
