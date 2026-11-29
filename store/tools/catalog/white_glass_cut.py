"""Cut a hookah off a plain white studio backdrop with its clear glass see-through, from the photo's own pixels.

  python store/tools/catalog/white_glass_cut.py SRC_DIR OUT_DIR NAME [NAME ...]

SRC_DIR holds NAME.png or NAME.jpg (RGB, the hookah on a white or pale grey studio backdrop). OUT_DIR gets NAME.png,
the RGBA cut-out at the photo's size, then framed like the Ace hookahs with frame_cutouts.py --glass.

Why. A background remover keeps clear glass as a solid: its pixels are the white backdrop seen through the glass, so
on a coloured section the base reads as milky white glass (OSS-100093 and OSS-100096, the Amotion Flash Bang,
2026-11-28: alpha 254 over the whole base).

The method is a backdrop division, as in clear_glass2.py, but the backdrop here is plain, so no inpainting is needed:
  - the backdrop B is read off the pixels round the product (pale, near-neutral, joined to the photo's border) and
    spread in under the product with a wide normalised blur, keeping its own falloff and shadows;
  - the product is every pixel that differs from B by more than EDGE_T, closed and filled;
  - in the glass rows (PHOTOS[NAME]["glass"]) each pixel P is the glass over B: P = a C + (1 - a) B. The glass is taken
    as darkening B towards its own dark tone (a from how much darker than B the pixel is, against DARK_L), and C is
    solved so that over B it is exactly the photo again; a pixel brighter than B (a reflection) is a white layer.
    So the glass's edges, rim, thickness and bottom are the photo's own; between them the section colour shows;
  - opaque parts stay as shot: everything outside the glass rows, the downstem (PHOTOS[NAME]["stem"], seen through
    the glass but metal) and anything darker than DARK_KEEP (the black grommet);
  - then glass_legible.legible gives the glass its floor and outline where the photo's own lines are too faint for
    the section colours at phone size.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

import glass_legible as GL

EDGE_T = 14.0     # a pixel differing from the backdrop by more than this is product
DARK_L = 110.0    # the glass's own darkest tone over the backdrop (a wall seen edge-on): a pixel this dark is opaque glass
DARK_KEEP = 70.0
NOISE_D, NOISE_H = 3.0, 3.0    # levels of difference from the backdrop read as nothing (dark side, bright side)
RING_A = 0.5      # the foot ring's own pixels kept at up to this opacity (more reads as milky glass)
HI_K = 1.0        # a reflection's white layer at most this strong

# Pixels of each photo as received (gen/OSS-*.png): glass rows [y0, y1], the downstem box [x0, y0, x1, y1], the
# base's axis cx (the downstem's centre) and the thick foot ring's height in px. Read off the photo with a grid overlay.
PHOTOS = {
    "OSS-100093": {"glass": [1240, 2278], "stem": [400, 1385, 496, 1882], "cx": 448, "ring": 95},
    "OSS-100096": {"glass": [918, 1714], "stem": [662, 1018, 738, 1408], "cx": 700, "ring": 72},
}
BOTTOM = 160      # rows at the foot where the outline follows the photo closely
GRAD_T = 2.0      # the glass's outer wall: the first column, from outside in, whose brightness changes this fast


def glass_profile(P: np.ndarray, cfg: dict) -> np.ndarray:
    """The clear base's outline. Its walls are nearly the backdrop's colour, so they are found by their edge (the
    brightness gradient), not their colour: on each side of the axis cx, the outermost column whose brightness changes
    faster than GRAD_T. Each side's half-width is median-filtered over 91 rows and smoothed, so a shadow or a speck on
    the table cannot pull the outline out; the two sides are measured apart (the photo is not quite square on). Where a
    side reads nothing, it takes the other side's width."""
    h, w = P.shape[:2]
    y0, y1 = cfg["glass"]; cx = cfg["cx"]
    Lg = nd.gaussian_filter(lum(P), 1.5)
    g = np.hypot(nd.sobel(Lg, 0), nd.sobel(Lg, 1)) / 8
    hl, hr = np.zeros(y1 - y0), np.zeros(y1 - y0)
    for i, y in enumerate(range(y0, y1)):
        xs = np.flatnonzero(g[y, max(0, cx - 520):cx - 20] > GRAD_T)
        hl[i] = cx - (max(0, cx - 520) + xs[0]) if len(xs) else 0
        xs = np.flatnonzero(g[y, cx + 20:min(w, cx + 520)] > GRAD_T)
        hr[i] = xs[-1] + 20 if len(xs) else 0
    hl = np.where(hl > 0, hl, hr); hr = np.where(hr > 0, hr, hl)
    # coarse smoothing up the body; near the bottom the foot curves in fast, so the last BOTTOM rows follow a finer
    # smoothing (blended in), and the curve is not cut off flat
    n = y1 - y0
    q = np.clip((np.arange(n) - (n - BOTTOM)) / (BOTTOM / 2), 0, 1)
    sm = lambda v: (1 - q) * nd.gaussian_filter1d(nd.median_filter(v, 91, mode="nearest"), 16, mode="nearest")         + q * nd.gaussian_filter1d(nd.median_filter(v, 9, mode="nearest"), 3, mode="nearest")
    hl, hr = sm(hl), sm(hr)
    k = max(0, n - BOTTOM)                     # down the foot the outline only ever comes in (a shadow cannot push it out)
    hl[k:] = np.minimum.accumulate(hl[k:]); hr[k:] = np.minimum.accumulate(hr[k:])
    xx = np.arange(w)[None, :]
    m = np.zeros((h, w), bool)
    m[y0:y1] = ((xx <= cx) & (cx - xx <= hl[:, None])) | ((xx > cx) & (xx - cx <= hr[:, None]))
    return m


def lum(rgb):
    return rgb @ np.array([0.299, 0.587, 0.114])


def _spread(P: np.ndarray, bg: np.ndarray) -> np.ndarray:
    w = bg.astype(float)
    sig = max(P.shape[:2]) / 80
    den = nd.gaussian_filter(w, sig)
    B = np.dstack([nd.gaussian_filter(P[..., i] * w, sig) for i in range(3)]) / np.maximum(den, 1e-6)[..., None]
    return nd.gaussian_filter(np.where(bg[..., None], P, B), (3, 3, 0))


def _main(S: np.ndarray) -> np.ndarray:
    lab, k = nd.label(S)
    return lab == (1 + np.argmax(nd.sum(S, lab, range(1, k + 1)))) if k > 1 else S


def silhouette(P: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(S, B): the product, and the backdrop spread in under it. Clear glass is pale like the backdrop and its walls
    may not close, so the backdrop is first read from the pale pixels joined to the border (which may run into the
    glass), the product's outline found against that, closed and filled; then the backdrop is read again from outside
    that outline only."""
    L, sat = lum(P), P.max(2) - P.min(2)
    pale = (L > 190) & (sat < 30)
    lab, _ = nd.label(pale)
    edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
    bg0 = nd.binary_erosion(np.isin(lab, edge[edge > 0]), iterations=3)
    B0 = _spread(P, bg0)
    D0 = np.abs(P - B0).max(2)
    S = _main(nd.binary_fill_holes(nd.binary_closing(D0 > EDGE_T, iterations=15)))
    S = nd.binary_opening(S, iterations=3)
    bg = pale & ~nd.binary_dilation(S, iterations=3)
    return S, _spread(P, bg)


def cut(P: np.ndarray, cfg: dict) -> np.ndarray:
    h, w = P.shape[:2]
    S, B = silhouette(P)
    gp = glass_profile(P, cfg)
    above = np.zeros((h, w), bool); above[:cfg["glass"][0] + 40] = True
    S = (S & above) | gp                                         # opaque top as found, the base by its outline
    S = _main(nd.binary_fill_holes(S))
    sil = nd.gaussian_filter(S.astype(float), 1.0)               # a soft 1-2 px outline
    y0, y1 = cfg["glass"]
    rows = np.zeros((h, w), bool); rows[y0:y1] = True
    L, Lb = lum(P), lum(B)
    keep = rows & (L <= DARK_KEEP)                               # in the glass rows only these stay as shot: rubber,
    sx0, sy0, sx1, sy1 = cfg["stem"]                             # and the downstem
    keep[sy0:sy1, sx0:sx1] = True
    keep = nd.binary_opening(keep, iterations=2)
    lab, k = nd.label(keep)                                      # dark specks in the foot are reflections: glass
    if k:
        keep = np.isin(lab, 1 + np.flatnonzero(nd.sum(keep, lab, range(1, k + 1)) >= 400)) | (keep & ~rows)
    keep[sy0:sy1, sx0:sx1] = rows[sy0:sy1, sx0:sx1]
    glass = rows & S & ~keep
    # weight of the see-through treatment: the whole glass rows (also the soft outline, which would otherwise keep the
    # backdrop's own pixels as a pale halo) less what stays as shot
    gw = rows.astype(float) * (1 - nd.gaussian_filter(keep.astype(float), 1.0))
    # the glass over its backdrop: a dark layer (a_d, colour solved from the photo) and a white layer (hi)
    # dead zones (NOISE_D, NOISE_H) so the backdrop's own grain and banding, and a plate a few levels off, read as
    # clear glass, not as contour lines
    Ls = nd.gaussian_filter(L, 0.8)
    a_d = np.clip((Lb - Ls - NOISE_D) / np.maximum(Lb - DARK_L, 1), 0, 1)
    C = (P - (1 - a_d)[..., None] * B) / np.maximum(a_d, 1e-3)[..., None]
    C = np.where(a_d[..., None] > 1e-3, C, 0).clip(0, 255)
    hi = HI_K * np.clip(1.6 * (Ls - Lb - NOISE_H) / np.maximum(255 - Lb - NOISE_H, 1), 0, 1)   # the photo's white rim and foot ring
    A = 1 - (1 - a_d) * (1 - hi)
    Cg = (C * (a_d * (1 - hi))[..., None] + 255 * hi[..., None]) / np.maximum(A, 1e-4)[..., None]
    # clear glass with nothing read in it keeps a trace (alpha 0.025 in the backdrop's own tone, so it neither darkens
    # nor whitens the tile), so glass_legible still knows the outline
    t = np.clip((0.025 - A) / 0.025, 0, 1)
    Cg = Cg * (1 - t[..., None]) + B * t[..., None]
    A = np.maximum(A, 0.025)
    rw = np.zeros((h, w))
    if cfg.get("ring", 0) > 0:          # the thick foot ring: solid glass seen edge-on, as bright as the photo shows it.
        T = cfg["ring"]                  # A band T px tall that follows the base's bottom edge column by column (eased in
        Si = nd.binary_erosion(S, iterations=4)   # over its top third), kept 30 px in from the sides (the outline there
        Sx = nd.binary_erosion(S, structure=np.ones((1, 61)))   # may hold backdrop); only in the glass rows
        has = Si.any(0)
        yb = np.where(has, h - 1 - np.argmax(Si[::-1], axis=0), -1).astype(float)
        yb = nd.median_filter(yb, 15)
        up = yb[None, :] - np.arange(h, dtype=float)[:, None]          # px above the bottom edge
        rw = RING_A * np.clip(up / 4, 0, 1) * np.clip((T - up) / (T / 3), 0, 1) * nd.gaussian_filter(Sx.astype(float), 6) * rows
        rw = nd.gaussian_filter(rw, 2.0) * nd.binary_erosion(S, iterations=3)   # never past the outline
    out_rgb = P * (1 - gw[..., None]) + Cg * gw[..., None]
    out_a = (1 - gw) + A * gw
    out_a = out_a * sil
    out = np.dstack([out_rgb.clip(0, 255), (out_a * 255).clip(0, 255)]).round().astype(np.uint8)
    out[out[..., 3] == 0] = 0
    return out, rw


def run(src: Path, cfg: dict) -> tuple[np.ndarray, dict]:
    P = np.asarray(Image.open(src).convert("RGB"), float)
    rgba, rw = cut(P, cfg)
    out, st = GL.legible(rgba)
    # the foot ring goes on last, over glass_legible's result, so it neither changes that tool's reading of the glass
    # nor gets lifted by it: the photo's own brightness at up to RING_A over whatever the glass is there
    A = out[..., 3].astype(float) / 255
    C = out[..., :3].astype(float)
    A2 = 1 - (1 - A) * (1 - rw)
    Pl = np.repeat(lum(P)[..., None], 3, axis=2)                 # its brightness only: the backdrop shows through, not a tint
    C2 = (C * (A * (1 - rw))[..., None] + Pl * rw[..., None]) / np.maximum(A2, 1e-4)[..., None]
    out = np.dstack([np.where(A2[..., None] > 0, C2, 0).clip(0, 255), (A2 * 255).clip(0, 255)]).round().astype(np.uint8)
    return out, st


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("out"); ap.add_argument("names", nargs="+")
    o = ap.parse_args()
    out = Path(o.out); out.mkdir(parents=True, exist_ok=True)
    for n in o.names:
        src = next((p for p in (Path(o.src) / f"{n}.png", Path(o.src) / f"{n}.jpg") if p.exists()), None)
        if src is None or n not in PHOTOS:
            raise SystemExit(f"{n}: no photo in {o.src} or no PHOTOS entry")
        rgba, st = run(src, PHOTOS[n])
        Image.fromarray(rgba, "RGBA").save(out / f"{n}.png")
        print(n, " ".join(f"{k}={v:.3f}" if isinstance(v, float) else f"{k}={v}" for k, v in st.items()), flush=True)
