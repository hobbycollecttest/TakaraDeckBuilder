"""Cuts two-page manga scans into single web pages for the HORO-BEAT reader.
Run from the repo root:  python3 scripts/build_manga.py <chapter> <folder of scans>
<chapter> is 1, 2... for the Strange Tale (Kaii Soukon Kitan) and main-1, main-2... for the main series.
Main series scans come out of each chapter's PDF:  pdfimages -j "HORO-BEAT Ch 1 English.pdf" folder/p
Writes public/manga/horobeat/<chapter>/NN.webp and updates content/horobeat-manga.json. Then run build_guides.py."""
import glob, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

H = 1400  # page height on the site: sharp on a phone and on a desktop spread, still light to load
WIDE = {38}  # scans that are one picture across both pages, kept whole
SKIP = {(61, 'L'), (64, 'R')}  # ad pages, not part of the story
# The viewer leaves a thin grey strip at the edge of each scan: (start, middle, end) of the real pages.
CUT = {64: (16, 1868, 3676)}
COVER = {'2': 3, 'main-4': 4}  # page used for the chapter's tile when it isn't the first
# Main series, by place in the chapter (0 = first scan). First scan: magazine ad on the right, cover on the left.
# Last scan: story on the right, card ad on the left. Chapter 7 opens with its cover on the right, so nothing is cut there.
MAIN_WIDE = {1: {4, 9, 26, 29, 30}, 2: {15, 17, 18}, 3: {2, 11}, 4: {9}, 5: {2, 3, 7}, 6: {10}, 7: {13}}
MAIN_NO_AD = {7}

def layout(ch, k, last, f, w, h):
    """(whole spread?, sides to leave out, (start, middle, end, bottom) of the real pages) for one scan"""
    if ch.startswith('main-'):
        c = int(ch[5:])
        skip = {'L'} if k == last else {'R'} if k == 0 and c not in MAIN_NO_AD else set()
        return k in MAIN_WIDE.get(c, ()), skip, (round(w * 22 / 2778), round(w * 1383 / 2778), round(w * 2742 / 2778), h - 6)
    n = int(re.search(r'page-(\d+)', f).group(1))
    return n in WIDE, {s for m, s in SKIP if m == n}, (*CUT.get(n, (0, 1846, w - 12)), h)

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
    scans = sorted(glob.glob(f'{folder}/*.png') + glob.glob(f'{folder}/*.jpg'))
    for k, f in enumerate(scans):
        with Image.open(f) as im: w, h = im.size
        wide, skip, (a, m, b, h) = layout(ch, k, len(scans) - 1, f, w, h)
        parts = [('W', (a, 0, b, h))] if wide else [(s, x) for s, x in (('R', (m, 0, b, h)), ('L', (a, 0, m, h))) if s not in skip]
        row = []
        for _, box in parts:
            jobs.append((f, box, f'{out}/{len(jobs) + 1:02d}.webp')); row.append(len(jobs) - 1)
        spreads.append(row)
    with ProcessPoolExecutor() as ex: done = list(ex.map(save, jobs))
    cover = Image.open(jobs[COVER.get(ch, 1) - 1][2]); cover.resize((round(cover.width * 420 / H), 420), Image.LANCZOS).save(f'{out}/cover.webp', 'WEBP', quality=72, method=6)  # the tile on the Story page
    path = 'content/horobeat-manga.json'
    data = json.load(open(path)) if os.path.exists(path) else {}
    data[ch] = [[done[i] for i in row] for row in spreads]
    json.dump(data, open(path, 'w'), indent=0)
    print(ch, len(jobs), 'pages', sum(os.path.getsize(j[2]) for j in jobs) // 1024, 'KB')
