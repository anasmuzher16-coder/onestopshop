"""Cut the hose and its printed card out of a generated studio image of the shop's hose photo (the bag film dropped),
for compose.py. Owner, 2026-11-28: held photos may be re-rendered by image generation from the shop's own photo.
  HOSE_WORK/src/<SKU>.png      the generated image;  HOSE_WORK/src/<SKU>-bag.png  rembg birefnet-general-lite cut of it
  writes HOSE_WORK/hose-drawnbag/cut/<SKU>.png and HOSE_WORK/check/<SKU>-cut.jpg
  python gencut.py SKU [dark_L chroma_white_dL chroma]   (OSS-120016: 120 200 14)
Kept: pixels darker than dark_L (cv2 Lab L, 0..255), or more colourful than the background plate by chroma, or brighter by
white_dL; closed, holes filled, specks dropped; cfg.d/<SKU>.json "gen_fill"/"gen_drop" polygons (generated-image pixels)
are taken whole or removed (a printed card's light edge); "gen_drop_light" boxes [x0,y0,x1,y1] remove only light neutral pixels; "gen_hole_max" (fraction of the bag, default 0.06) caps the enclosed gaps that are filled."""
import sys, numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
import os
H = os.environ.get("HOSE_WORK", ".")
s = sys.argv[1]; TD = float(sys.argv[2]) if len(sys.argv) > 2 else 14; TW = float(sys.argv[3]) if len(sys.argv) > 3 else 22; TC = float(sys.argv[4]) if len(sys.argv) > 4 else 9
I = np.asarray(Image.open(f"{H}/src/{s}.png").convert("RGB"))
A = np.asarray(Image.open(f"{H}/src/{s}-bag.png"))[..., 3]
M = A > 100
h, w = M.shape
# background plate: the image with the bag filled from around it, at 1/8 size
k = 8
small = cv2.resize(I, (w // k, h // k), interpolation=cv2.INTER_AREA)
ms = cv2.resize(cv2.dilate(M.astype(np.uint8), np.ones((41, 41), np.uint8)), (w // k, h // k), interpolation=cv2.INTER_NEAREST)
Bs = cv2.inpaint(small, ms, 25, cv2.INPAINT_TELEA)
B = cv2.GaussianBlur(cv2.resize(Bs, (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), 15)
LI = cv2.cvtColor(I, cv2.COLOR_RGB2LAB).astype(np.float32); LB = cv2.cvtColor(B, cv2.COLOR_RGB2LAB).astype(np.float32)
dL = LI[..., 0] - LB[..., 0]
dC = np.hypot(LI[..., 1] - LB[..., 1], LI[..., 2] - LB[..., 2])
# local texture: film is smooth-ish sheen; print/hose has edges
LA = LI[..., 0]
prod = M & ((LA < TD) | (dC > TC) | (dL > TW))
prod = cv2.morphologyEx(prod.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))) > 0
lab, n = nd.label(prod)
if n:
    sz = nd.sum(prod, lab, range(1, n + 1)); prod = np.isin(lab, [i + 1 for i, z in enumerate(sz) if z >= 0.002 * M.sum()])
import json as _j, os as _o
_cf = str(__import__('pathlib').Path(__file__).parent / 'cfg.d' / f'{s}.json')
HOLE = _j.load(open(_cf)).get('gen_hole_max', 0.06) if _o.path.exists(_cf) else 0.06
holes = nd.binary_fill_holes(prod) & ~prod
hl, hn = nd.label(holes)
if hn:
    hs = nd.sum(holes, hl, range(1, hn + 1)); prod |= np.isin(hl, [i + 1 for i, z in enumerate(hs) if z < HOLE * M.sum()])
import json, os
fj = str(__import__('pathlib').Path(__file__).parent / 'cfg.d' / f'{s}.json')
if os.path.exists(fj):
    from PIL import ImageDraw
    fm = Image.new('L', (w, h), 0); d = ImageDraw.Draw(fm)
    for p in json.load(open(fj)).get('gen_fill', []): d.polygon([tuple(q) for q in p], fill=255)
    prod |= np.asarray(fm) > 0
    dm = Image.new('L', (w, h), 0); d = ImageDraw.Draw(dm)
    for p in json.load(open(fj)).get('gen_drop', []): d.polygon([tuple(q) for q in p], fill=255)
    prod &= ~(np.asarray(dm) > 0)
    for x0, y0, x1, y1 in json.load(open(fj)).get('gen_drop_light', []):   # light neutral pixels only (a pale strip, backdrop)
        z = np.zeros_like(prod); z[y0:y1, x0:x1] = True
        prod &= ~(z & (LA > 150) & (dC < 15))
    dk = Image.new('L', (w, h), 0); d = ImageDraw.Draw(dk)   # "gen_dark": a dark part the render wrapped in film: kept whole, its light film streaks inpainted from the part around them
    for p in json.load(open(fj)).get('gen_dark', []): d.polygon([tuple(q) for q in p], fill=255)
    dk = np.asarray(dk) > 0
    if dk.any():
        prod |= dk; M = M | dk
        ys, xs = np.nonzero(dk); y0, y1, x0, x1 = max(ys.min() - 20, 0), ys.max() + 21, max(xs.min() - 20, 0), xs.max() + 21
        sub = dk[y0:y1, x0:x1]; film = sub & (LA[y0:y1, x0:x1] > 60)   # only the part's own dark pixels are the known ones
        unk = (~sub | cv2.dilate(film.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)).astype(np.uint8) * 255
        fix = cv2.inpaint(np.ascontiguousarray(I[y0:y1, x0:x1]), unk, 6, cv2.INPAINT_TELEA)
        I = I.copy(); I[y0:y1, x0:x1][sub] = fix[sub]
a = cv2.GaussianBlur((prod & M).astype(np.float32), (0, 0), 1.2)
out = np.dstack([I, (np.clip(a, 0, 1) * 255).astype(np.uint8)])
Image.fromarray(out, "RGBA").save(f"{H}/hose-drawnbag/cut/{s}.png")
t = Image.new("RGBA", (w, h), (0xc6, 0xd8, 0x6c, 255)); t.alpha_composite(Image.fromarray(out, "RGBA"))
src = Image.fromarray(I); both = Image.new("RGB", (w * 2, h)); both.paste(src, (0, 0)); both.paste(t.convert("RGB"), (w, 0))
both.thumbnail((1400, 900)); both.save(f"{H}/check/{s}-cut.jpg", quality=88)
print(s, "kept", round(float(prod.sum()) / M.sum(), 3), "of the bag")
