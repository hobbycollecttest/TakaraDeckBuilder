"""Builds the dictionary files the site loads (public/i18n/<language>.json) from the translation lists.
   python3 tools/i18n/build.py
Reports any translation whose {1}, {2}… do not match the English, and how much is still untranslated."""
import glob, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
LANGS = ['id', 'es', 'pt', 'de', 'fr', 'it', 'vi', 'th', 'zh-Hant']
HTML_PARTS = {'guide'}
def rows(path):
    out = {}
    if not os.path.exists(path): return out
    for n, l in enumerate(open(path, encoding='utf8'), 1):
        l = l.rstrip('\n')
        if not l.strip() or l.startswith('#'): continue
        if '\t' not in l: sys.exit(f'{path}:{n}: no tab')
        i, t = l.split('\t', 1); out[i.strip()] = t.strip()
    return out
en = {os.path.basename(p)[:-4]: rows(p) for p in sorted(glob.glob(os.path.join(here, 'en', '*.tsv')))}
slots = lambda s: sorted(set(re.findall(r'\{\d+\}', s)))
bad = 0
for lang in LANGS:
    d = {'s': {}, 'p': [], 'h': {}}
    done = total = 0
    for part, src in en.items():
        tr = rows(os.path.join(here, lang, part + '.tsv'))
        for i in tr:
            if i not in src: print(f'{lang}/{part}: {i} is not in the English list'); bad += 1
        for i, e in src.items():
            total += 1
            t = tr.get(i)
            if not t: continue
            done += 1
            if slots(e) != slots(t) and not (set(slots(t)) <= set(slots(e)) and part != 'guide' and '{' in e):
                print(f'{lang}/{part} {i}: placeholders differ\n   {e}\n   {t}'); bad += 1; continue
            if t == e: continue
            if part in HTML_PARTS:
                d['h'][e] = t
                if '<' not in e: d['s'][e] = t   # headings also appear as plain text in the page's contents list
            elif '{' in e: d['p'].append([e, t])
            else: d['s'][e] = t
    out = os.path.join(here, '..', '..', 'public', 'i18n', lang + '.json')
    json.dump(d, open(out, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{lang}: {done}/{total} translated, {os.path.getsize(out) // 1024} KB')
sys.exit(1 if bad else 0)
