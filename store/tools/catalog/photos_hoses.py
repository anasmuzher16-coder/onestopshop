"""Publish the shop's hose photos: each cut-out master (IMG_xxxx.png, 720x900 RGBA: the hose in its bag, the bag kept as
see-through film, on transparency) -> store/public/img/pc/hose/<name>.webp, -m, -s, the same sizes and quality settings as
every catalogue photo (photos.save_set). The creased film is detailed, so these files come out about 4x heavier than the Ace
cut-outs at the same size (-s median about 64 KB against about 18 KB). The masters stay outside the repo; only the web sizes are kept.

  python store/tools/catalog/photos_hoses.py CROPS_DIR [IMG_xxxx ...]   (only those photos when named)
  node store/tools/photo-versions.mjs          then, so each photo gets its version
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from PIL import Image  # noqa: E402

import catlib as C  # noqa: E402
import photos  # noqa: E402
import src_shop_hoses  # noqa: E402


# owner rule 2026-11-28: never a counter shot (hoses on top of the glass counter) as a photo. Counter shots are the
# IMG_20261125_* group photos (and the "Star_buzz_are..." named file); the hoses' own shots are IMG_NNNN, so only those pass
# (breaker, 2026-11-28: a startswith("IMG_") test let the green Simba's counter shot through). A generated render made from a
# counter shot goes in by hose_drawnbag (gencut.py), never here. test_catalog.TestHosePhotoGuard checks it.
def own_shot(photo: str) -> bool:
    return len(photo) == 8 and photo.startswith("IMG_") and photo[4:].isdigit() and photo not in src_shop_hoses.GENERATED


def main(crops: Path, only: set[str] | None = None):
    done, seen = 0, set()
    for name, _cap, _len, _brand, shots, _why in src_shop_hoses.HOSES:
        for photo, colour, _ in shots:
            if only and photo not in only:
                continue
            if not own_shot(photo):
                print(f"skipped {name} {colour}: {photo} is a counter shot, never published (no photo of its own yet)")
                continue
            im = Image.open(crops / f"{photo}.png").convert("RGBA")
            if im.size != (photos.W, photos.H):
                raise SystemExit(f"{photo}.png is {im.size}, not the {photos.W}x{photos.H} frame")
            photos.save_set(im, C.STORE / "public" / "img" / "pc" / src_shop_hoses.photo_name(name, colour))
            done += 1
            seen.add(photo)
    print(f"{done} hose photos published to store/public/img/pc/hose/")
    if only and only - seen:
        raise SystemExit(f"not a hose photo: {' '.join(sorted(only - seen))} (names as in src_shop_hoses.HOSES, e.g. IMG_0565)")


if __name__ == "__main__":
    main(Path(sys.argv[1]), set(sys.argv[2:]) or None)
