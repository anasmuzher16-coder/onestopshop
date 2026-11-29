"""Make see-through glass read as glass on every section colour, at phone size.

  python store/tools/catalog/glass_legible.py STEM [STEM ...]          rewrites store/public/img/pc/STEM{-l,,-m,-s}.webp
  python store/tools/catalog/glass_legible.py --check STEM [STEM ...]  prints the glass numbers only, writes nothing

Why (owner, 2026-11-28, on his iPhone): "The bases are basically impossible to see on some of these." clear_glass2.py
draws clear glass as the photo's own glass detail over the tile: a dark layer and a white layer read off the photo, a
rim 3.5 px wide and a body at alpha 0.05, all in pixels of a 2600 px photo. Framed to 810 px and shown about 390 px tall
on a phone, the rim shrinks under one pixel and the body is gone: on the green, pink and blue sections only the stem shows.

What this does, to each size of the framed cut-out on its own (s is found on the largest and used for all, so the
sizes match; the smaller sizes are never remade from the larger, which would move the product by a pixel):
  - the glass is every pixel of the product that is see-through (alpha under 0.85), away from the opaque parts;
  - its own detail is lifted, the broad wash in it lowered: alpha splits into a smooth part (the even fill) and the
    detail on top (reflections, bubbles, ridges, rim and wall lines). The fill is kept at FILL of itself, so the inside
    stays within a few per cent of the section colour, never milky, never a slab; the detail goes to 1 - (1 - a)^k,
    colour kept (k from GAIN, more for dark detail than light). Nothing new is drawn inside the glass;
  - the outline, where the glass meets the tile, gets a lit edge about 2 px wide at phone size whatever size the file
    is: a thin line in the darker half of the image's own rim colour with a thin white highlight on top of it, both
    following the photo's own edge (strong where the photo's rim is strong, fading where it is faint), so it reads on
    light tiles and on ruby and cobalt without becoming an even drawn loop;
  - k is set per photo so the glass stands TARGET off the section colours and off their white mist (the product page
    backdrop is the section colour with soft white clouds), as a mean colour distance over the glass.
Opaque parts (stem, bowl, tray, hose, logo) and every pixel outside the product stay exactly as they were.
A photo whose glass already reads (FLOOR) or that has too little glass (MIN_GLASS) is left as it is, and every photo
done is listed in glass_legible.json with the hash of what it wrote, which a later run refuses (it would lift the
glass twice); --redo takes a stem off the list, and refuses while its files are still the ones this tool wrote.
A photo whose glass cannot reach TARGET within s = 3 (drawn glass that is a faint white sheen with no dark detail) gets
its photo-led outline strengthened, up to EDGE_MAX times; if that still falls short it is written so and reported. The files are lossy WebP at the qualities frame_cutouts.py uses, so opaque
pixels change by the re-encode only (a few levels); their alpha and geometry do not move.
Every rewritten photo is looked at on its section colours at 390 and 1440 before it ships (the before/after sheet).
Run node store/tools/photo-versions.mjs after it.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

PC = Path(__file__).resolve().parents[2] / "public" / "img" / "pc"
SIZES = (("-l", (1440, 1800), 86), ("", (720, 900), 86), ("-m", (540, 675), 84), ("-s", (360, 450), 82))
GAIN = (2.6, 1.8)  # the glass's own detail: a -> 1 - (1 - a)^k, k = 1 + s (GAIN - 1): dark detail (refraction lines)
                   # by the first, light detail (sheen, highlights) by the second
FILL = 0.55       # the share of the glass's even fill that is kept (a wash lifted would read as frosted glass)
EDGE_D = 0.36     # the outline's dark line at its strongest: strength and width (e-folding, a share of the product's height)
EDGE_W = 0.0024
EDGE_H = 0.26     # the white highlight on it, at its strongest
EDGE_MAX = 2.0    # how far the outline may be strengthened when the glass's own detail cannot reach TARGET
DONE = Path(__file__).with_name("glass_legible.json")
OPAQUE = 0.85


def glass_mask(a: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(silhouette, glass): the product with its small holes filled (not the space inside a hose loop), and the
    see-through part of it away from the opaque parts."""
    S = a > 0.02
    holes = nd.binary_fill_holes(S) & ~S
    lab, k = nd.label(holes)
    if k:
        sizes = nd.sum(holes, lab, range(1, k + 1))
        S = S | np.isin(lab, 1 + np.flatnonzero(sizes < 0.004 * S.sum()))
    lab, k = nd.label(S)
    if k > 1:
        sizes = nd.sum(S, lab, range(1, k + 1))
        S = np.isin(lab, 1 + np.flatnonzero(sizes >= 0.01 * sizes.max()))
    h = np.flatnonzero((a > 0.16).any(1))
    ph = (h[-1] - h[0]) if len(h) else a.shape[0]
    near = nd.binary_dilation(a >= OPAQUE, iterations=max(1, round(ph * 0.0015)))
    G = S & (a < OPAQUE) & (a > 0.004) & ~near          # a hole filled for the outline (a gap between parts) is not glass
    G = nd.binary_opening(G, iterations=1)
    return S, G


# the section colours a product photo sits on (store/public/tokens.css jewels, oklch converted to sRGB)
TILES = np.array([(244, 122, 129), (89, 205, 198), (128, 163, 240), (248, 154, 86), (108, 208, 146), (232, 195, 101),
                  (200, 158, 226), (195, 214, 112), (196, 188, 182), (233, 220, 200)], float)
MIN_GLASS = 0.15  # see-through share of the product under which there is no glass part to treat (a fringe, a shadow)
FLOOR = 22.0      # glass that already stands this far off the tiles (mean colour distance) is left as it is
TARGET = 27.0     # the treatment is set, per photo, so the glass stands this far off them


MIST = TILES * 0.25 + 255 * 0.75   # the same colours under the page's white mist


def contrast(rgb: np.ndarray, a: np.ndarray, G: np.ndarray) -> float:
    """How far the glass stands off the section colours: the mean RGB distance between the glass composited on each
    tile (and on each tile under the white mist) and the bare tile, over the glass pixels."""
    C, A = rgb[G], a[G][:, None]
    return float(np.mean([np.sqrt((((C - t) * A) ** 2).sum(1)).mean() for t in np.r_[TILES, MIST]]))


def _parts(rgba: np.ndarray, edge: bool = True):
    rgb = rgba[..., :3].astype(float)
    a = rgba[..., 3].astype(float) / 255
    S, G = glass_mask(a)
    if G.sum() < 50:
        return None
    h = np.flatnonzero((a > 0.16).any(1))
    ph = float(h[-1] - h[0]) if len(h) else float(a.shape[0])
    w = max(0.8, EDGE_W * ph)
    g = nd.gaussian_filter(G.astype(float), 0.8) * S                # soft weight of the treatment
    L = rgb @ np.array([0.299, 0.587, 0.114])
    kdark = np.clip((170 - L) / 90, 0, 1)                           # 1 for the glass's dark detail, 0 for its light
    # the even fill: the glass's alpha smoothed over 3% of the product's height (its lower envelope, so a line is detail)
    ag = np.where(G, a, 0)
    fill = np.minimum(a, nd.gaussian_filter(nd.grey_erosion(ag, size=max(3, int(0.012 * ph))), 0.03 * ph))
    detail = np.clip((a - fill) / np.maximum(1 - fill, 1e-6), 0, 1)
    d = nd.distance_transform_edt(S)
    rim = G & (d < 6 * w) & (a > 0.04)
    if rim.any():                       # the darker half of the rim's own pixels: the refraction line, not the sheen
        dark = rim & (L <= np.median(L[rim]))
        wt = a[dark]
        Ce = (rgb[dark] * wt[:, None]).sum(0) / max(wt.sum(), 1e-6)
    else:
        Ce = np.array([40.0, 46, 52])
    if edge:
        # the photo's own edge strength along the outline: its rim alpha, spread along the outline, as a share of its
        # strong parts (a quarter where the photo shows no edge at all, so the outline never vanishes)
        band = G & (d < 6 * w)
        ra = nd.gaussian_filter(np.where(band, a, 0), 4 * w) / np.maximum(nd.gaussian_filter(band.astype(float), 4 * w), 1e-4)
        q = np.percentile(ra[band], 90) if band.any() else 1.0
        m = np.clip(ra / max(q, 1e-4), 0.25, 1.0)
        e_d = EDGE_D * m * np.exp(-np.maximum(d - 0.5, 0) / w)
        e_h = EDGE_H * m * np.exp(-((d - 1.4 * w) / (0.8 * w)) ** 2)
    else:
        e_d = e_h = np.zeros_like(a)
    return rgb, a, S, G, g, kdark, fill, detail, Ce, e_d * G, e_h * G


def _apply(p, s: float, eg: float = 1.0):
    rgb, a, S, G, g, kdark, fill, detail, Ce, e_d, e_h = p
    e_d, e_h = np.clip(e_d * eg, 0, 0.9), np.clip(e_h * eg, 0, 0.9)
    k = 1 + s * (GAIN[1] - 1 + (GAIN[0] - GAIN[1]) * kdark)
    det = 1 - (1 - detail) ** k
    a1 = 1 - (1 - FILL * fill) * (1 - det)                          # the glass's own pixels: fill lowered, detail lifted
    # layers, bottom to top: the outline's dark line, the glass's own pixels, the highlight inside the outline
    A = 1 - (1 - e_d) * (1 - a1)
    C = (Ce * (e_d * (1 - a1))[..., None] + rgb * a1[..., None]) / np.maximum(A, 1e-4)[..., None]
    A2 = 1 - (1 - A) * (1 - e_h)
    C = (C * (A * (1 - e_h))[..., None] + 250.0 * e_h[..., None]) / np.maximum(A2, 1e-4)[..., None]
    out_a = a * (1 - g) + A2 * g
    out_rgb = rgb * (1 - g[..., None]) + C * g[..., None]
    return np.where(out_a[..., None] > 0, out_rgb, 0).clip(0, 255), out_a.clip(0, 1)


def legible(rgba: np.ndarray, s: float | None = None, edge: bool = True, force: bool = False,
            eg: float | None = None) -> tuple[np.ndarray, dict]:
    """The photo with its glass made legible, and its numbers. With no s, s is found (0..3) so the glass's contrast
    meets TARGET. A photo whose glass already meets FLOOR, or with too little glass, comes back unchanged unless force."""
    p = _parts(rgba, edge)
    if p is None:
        return rgba, {"glass": 0.0, "changed": False}
    rgb, a, S, G = p[:4]
    c0 = contrast(rgb, a, G)
    stats = {"glass": float(G.sum() / S.sum()), "contrast_before": c0, "low_before": low_share(a)}
    if not force and (c0 >= FLOOR or stats["glass"] < MIN_GLASS):
        return rgba, dict(stats, changed=False)
    if s is None:
        lo, hi = 0.0, 3.0
        if contrast(*_apply(p, 0.0), G) >= TARGET:
            hi = 0.0
        for _ in range(10 if hi else 0):
            mid = (lo + hi) / 2
            if contrast(*_apply(p, mid), G) < TARGET:
                lo = mid
            else:
                hi = mid
        s = hi
    if eg is None:                       # glass with too little of its own detail to reach TARGET at the cap: its
        eg = 1.0                         # photo-led outline is strengthened instead, up to EDGE_MAX times
        if contrast(*_apply(p, s), G) < TARGET - 0.5:
            lo, hi = 1.0, EDGE_MAX
            for _ in range(8):
                mid = (lo + hi) / 2
                if contrast(*_apply(p, s, mid), G) < TARGET:
                    lo = mid
                else:
                    hi = mid
            eg = hi
    out_rgb, out_a = _apply(p, s, eg)
    out = np.dstack([out_rgb, out_a * 255]).round().astype(np.uint8)
    stats.update(changed=True, s=float(s), eg=float(eg), contrast_after=contrast(out_rgb, out_a, G), low_after=low_share(out_a),
                 glass_a_before=float(a[G].mean()), glass_a_after=float(out_a[G].mean()))
    return out, stats


def low_share(a: np.ndarray) -> float:
    m = a > 0.02
    return float(((a < 0.35) & m).sum() / max(m.sum(), 1))


def done() -> dict:
    import json
    return json.loads(DONE.read_text(encoding="utf-8")) if DONE.exists() else {}


def _save_done(d: dict):
    import json
    DONE.write_text(json.dumps(dict(sorted(d.items())), indent=1) + "\n", encoding="utf-8")


def _hash(stem: str) -> str:
    import hashlib
    h = hashlib.sha256()
    for suf, _, _ in SIZES:
        f = PC / f"{stem}{suf}.webp"
        if f.exists():
            h.update(suf.encode()); h.update(f.read_bytes())
    return h.hexdigest()[:16]


def run(stem: str, write: bool = True) -> dict:
    if write and stem in done():
        raise SystemExit(f"{stem}: already done (glass_legible.json); put its original files back and use --redo")
    have = [(suf, size, q) for suf, size, q in SIZES if (PC / f"{stem}{suf}.webp").exists()]
    if not have:
        raise SystemExit(f"{stem}: no photo under {PC}")
    src = PC / f"{stem}{have[0][0]}.webp"
    big = np.asarray(Image.open(src).convert("RGBA"))
    _, stats = legible(big)
    if write and stats.get("changed"):
        for suf, size, q in have:                      # each size from its own file, at the s found on the largest
            f = PC / f"{stem}{suf}.webp"
            im = np.asarray(Image.open(f).convert("RGBA"))
            out, _ = legible(im, s=stats["s"], eg=stats["eg"], force=True)
            Image.fromarray(out, "RGBA").save(f, "WEBP", quality=q, method=4)
        d = done()
        d[stem] = {"s": round(stats["s"], 3), "edge": round(stats["eg"], 3), "contrast": [round(stats["contrast_before"], 1), round(stats["contrast_after"], 1)],
                   "target_met": bool(stats["contrast_after"] >= TARGET - 0.5), "written": _hash(stem)}
        _save_done(d)
    stats["from"] = src.name
    return stats


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("stems", nargs="+")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--redo", action="store_true", help="take the stems off glass_legible.json first (their original files must be back)")
    o = ap.parse_args()
    if o.redo and not o.check:
        d = done()
        for s in o.stems:
            if s in d and d[s].get("written") == _hash(s):
                raise SystemExit(f"{s}: its files are still the ones this tool wrote; put the originals back first")
            d.pop(s, None)
        _save_done(d)
    for s in o.stems:
        st = run(s, write=not o.check)
        if st.get("changed") and st["contrast_after"] < TARGET - 0.5:
            st["note"] = "target not reached at the strength cap"
        print(s, " ".join(f"{k}={v:.3f}" if isinstance(v, float) else f"{k}={v}" for k, v in st.items()), flush=True)
