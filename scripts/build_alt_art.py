"""Builds src/alt-art.json: for each game, every alternate art printing and the normal printing it stands in for.

Alternate art (Jeff 2026-12-19) is any other printing with the same card number:
- CookieRun and Marvel: the printing with the lowest `alt` is normal, the rest are alternate art.
- HORO-BEAT: the lowest rarity is normal (C, UC, R, SR); DR and SEC prints of the same number are alternate art.
- Haikyu: the plain rarity is normal; the P and A versions (SP, Summit P, RA...) and higher prints of the same number are alternate art.
Cards with only one printing under their number are never locked. Run: python3 scripts/build_alt_art.py
"""
import collections, json, os, re

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src')
HB_ORDER = ['C', 'UC', 'R', 'SR', 'PR', 'DR', 'SEC']
HQ_ORDER = ['N', 'R', 'D', 'S', 'P', 'Summit', 'Ultimate', 'Secret']


def rank(game, c):
    if game in ('cookierun', 'marvel'):
        return c['alt']
    if game == 'horobeat':
        r = c['rarity']
        return HB_ORDER.index(r) if r in HB_ORDER else 99
    r = c['r']
    if r in HQ_ORDER:
        return HQ_ORDER.index(r)
    return 100  # a P or A version


out = {}
for game in ['cookierun', 'horobeat', 'haikyu', 'marvel']:
    cards = json.load(open(os.path.join(ROOT, f'{game}.json')))
    groups = collections.defaultdict(list)
    for c in cards:
        # Two CookieRun cards can share a number (Mango and Greenbell): the name keeps them apart.
        groups[(c['no'].upper(), re.sub(r'\s*\(Alt Art[^)]*\)$', '', c['name']))].append(c)
    alts = {}
    for g in groups.values():
        if len(g) < 2:
            continue
        base = min(g, key=lambda c: (rank(game, c), g.index(c)))
        for c in g:
            if c['id'] != base['id']:
                alts[c['id']] = base['id']
    out[game] = alts
    print(game, len(alts), 'alternate art printings')

with open(os.path.join(ROOT, 'alt-art.json'), 'w') as f:
    json.dump(out, f, separators=(',', ':'), sort_keys=True)
    f.write('\n')
