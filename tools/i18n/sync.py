"""Keeps the English source lists up to date.
   python3 tools/i18n/sync.py ui      (after changing page text)
   python3 tools/i18n/sync.py game    (after changing what the game engines write)
Each line of tools/i18n/en/<part>.tsv is:  id <tab> English text.  Ids never change once given, so the
translations in tools/i18n/<language>/<part>.tsv (same ids) stay matched. New text gets a new id at the end;
text that is gone is dropped. Extra text that the scan cannot see goes in tools/i18n/en/<part>.extra.txt."""
import json, os, re, subprocess, sys
part = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
JUNK = re.compile(r"px \{1\}$|^translate\(|^Bearer |cubic-bezier|^'IBM|^Li$|^, public$|^\{1\} \{2\} (first|the set)$|^&[a-z]+;$")
found = json.loads(subprocess.run(['npx', 'tsx', os.path.join(here, 'extract.ts'), part, '--json'], capture_output=True, text=True, check=True).stdout)
extra = os.path.join(here, 'en', part + '.extra.txt')
if os.path.exists(extra): found += [l.strip() for l in open(extra, encoding='utf8') if l.strip() and not l.startswith('#')]
found = [t for t in dict.fromkeys(found) if not JUNK.search(t)]
path = os.path.join(here, 'en', part + '.tsv')
old = {}
if os.path.exists(path):
    for l in open(path, encoding='utf8'):
        i, t = l.rstrip('\n').split('\t', 1); old[t] = i
prefix = part[0]
n = max([int(i[1:]) for i in old.values()] or [0])
rows = []
for t in found:
    if t in old: rows.append((old[t], t))
    else: n += 1; rows.append((f'{prefix}{n:04d}', t))
rows.sort()
os.makedirs(os.path.dirname(path), exist_ok=True)
open(path, 'w', encoding='utf8').write(''.join(f'{i}\t{t}\n' for i, t in rows))
print(part, len(rows), 'texts,', len([1 for t in found if t not in old]), 'new,', len([1 for t in old if t not in found]), 'gone')
