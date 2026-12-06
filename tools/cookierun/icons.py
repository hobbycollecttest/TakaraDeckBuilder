"""Puts the effect icons back on older cards.

Cards up to BS4 print On Play, Activate, Once Per Turn, Your Turn and Blocker as small icons, and the
card text in the Hobby Collect database lost them. icons.json was read from the official card list
(cookierunbraverse.com, 2026-12-06): for each icon set, the card number and the start of the line it sits on.
Run on its own to patch src/cookierun.json, or call label(cards) from build.py.
"""
import json, os, re
HERE = os.path.dirname(__file__)
NAMES = {'ap': '[On Play]', 'mob': '[Activate]', 't1': '[Once Per Turn]', 'mt': '[Your Turn]', 'bl': '[Blocker]'}

def label(cards):
    by = json.load(open(os.path.join(HERE, 'icons.json')))
    want = {}
    for icons, keys in by.items():
        tags = [NAMES[i] for i in icons.split() if i in NAMES]
        if not tags: continue
        for k in keys:
            no, start = k.split('|', 1)
            no = re.sub(r'-(\d+)$', lambda m: '-' + m.group(1).zfill(3), no)
            want.setdefault(no, []).append((start.strip(), tags))
    done, missed = 0, []
    for c in cards:
        if c['no'] not in want: continue
        lines = c['text'].split('\n')
        for start, tags in want[c['no']]:
            hit = False
            for i, l in enumerate(lines):
                bare = re.sub(r'^(\[(On Play|Activate|Once Per Turn|Your Turn|Blocker)\]\s*)+', '', l)
                if bare.startswith(start) or re.sub(r'\s+', ' ', bare).startswith(start):
                    have = [t for t in tags if t in l[:len(l) - len(bare)]]
                    add = [t for t in tags if t not in have]
                    if add: lines[i] = ' '.join(add) + ' ' + l
                    hit = True
                    break
            if hit: done += 1
            else: missed.append((c['no'], start))
        c['text'] = '\n'.join(lines)
    return done, sorted(set(missed))

if __name__ == '__main__':
    path = os.path.join(HERE, '..', '..', 'src', 'cookierun.json')
    cards = json.load(open(path))
    done, missed = label(cards)
    json.dump(cards, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(done, 'lines labelled;', len(missed), 'not found:', missed[:40])
