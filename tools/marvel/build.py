"""Builds src/marvel.json, the Marvel Hero Rush card list, from the Hobby Collect card database.

The cards come from the `singles_marvel` table that hobbycollect.co keeps in step with the official
card list (server.marvelherorush.com). Export it as JSON (rows with the columns below) and run:

    python3 tools/marvel/build.py export.json

Rush Point cards are left out: every player uses 9 of them as the Rush Deck, so they are not deck picks.
"""
import json
import re
import sys

src = json.load(open(sys.argv[1]))
rows = src['data']['rows'] if isinstance(src, dict) and 'data' in src else src

# Set names as printed, shortest first so the list reads well.
def set_label(name):
    return re.sub(r'\s+', ' ', name or '').strip()

out = []
seen = {}
for r in sorted(rows, key=lambda r: (r['card_number'], r['id'])):
    if r['name'] == 'RUSH POINT' or not r['color']:
        continue
    no = r['card_number']
    alt = seen.get(no, 0)
    seen[no] = alt + 1
    pic = re.search(r'/images/([0-9a-f]{20,64})\.webp$', r['image_url'] or '')
    if not pic:
        continue
    text = (r['effect'] or '').replace('\r', '').strip()
    out.append({
        'id': no if alt == 0 else f'{no}_{alt}',
        'no': no,
        'alt': alt,
        'name': r['name'].strip(),
        'jp': '',
        'set': set_label(r['set_name']),
        'rarity': r['rarity'],
        'type': 'Character',
        'artist': '',
        'color': r['color'],
        'lv': r['level'],
        'r': r['attack_range'],
        'power': r['power'],
        'trait': r['trait'] or '',
        'text': text,
        'pic': pic.group(1),
    })

json.dump(out, open('src/marvel.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'printings of', len(seen), 'cards')
