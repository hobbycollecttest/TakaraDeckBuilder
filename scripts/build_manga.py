"""Cuts two-page manga scans into single web pages for the HORO-BEAT reader.
Run from the repo root:  python3 scripts/build_manga.py <chapter> <folder of scans>
Writes public/manga/horobeat/<chapter>/NN.webp and updates content/horobeat-manga.json. Then run build_guides.py."""
import glob, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

H = 1400  # page height on the site: sharp on a phone and on a desktop spread, still light to load
WIDE = {38}  # scans that are one picture across both pages, kept whole
SKIP = {(61, 'L'), (64, 'R')}  # ad pages, not part of the story
# The viewer leaves a thin grey strip at the edge of each scan: (start, middle, end) of the real pages.
CUT = {64: (16, 1868, 3676)}

def save(job):
    src, box, out = job
    im = Image.open(src).convert('RGB').crop(box)
    im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    im.save(out, 'WEBP', quality=68, method=6)
    return [os.path.basename(out)[:-5], im.width]

if __name__ == '__main__':
    ch, folder = sys.argv[1], sys.argv[2]
    out = f'public/manga/horobeat/{ch}'; os.makedirs(out, exist_ok=True)
    spreads, jobs = [], []
    for f in sorted(glob.glob(f'{folder}/*.png')):
        n = int(re.search(r'page-(\d+)', f).group(1))
        with Image.open(f) as im: w, h = im.size
        a, m, b = CUT.get(n, (0, 1846, w - 12))
        parts = [('W', (a, 0, b, h))] if n in WIDE else [(s, x) for s, x in (('R', (m, 0, b, h)), ('L', (a, 0, m, h))) if (n, s) not in SKIP]
        row = []
        for _, box in parts:
            jobs.append((f, box, f'{out}/{len(jobs) + 1:02d}.webp')); row.append(len(jobs) - 1)
        spreads.append(row)
    with ProcessPoolExecutor() as ex: done = list(ex.map(save, jobs))
    path = 'content/horobeat-manga.json'
    data = json.load(open(path)) if os.path.exists(path) else {}
    data[ch] = [[done[i] for i in row] for row in spreads]
    json.dump(data, open(path, 'w'), indent=0)
    print(ch, len(jobs), 'pages', sum(os.path.getsize(j[2]) for j in jobs) // 1024, 'KB')
