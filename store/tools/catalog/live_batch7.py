"""Write store/catalog/live/batch7-2026-12-13.sql: the products of the owner's Drive upload "One stop everything" (2026-12-12)
that were not on the site yet, each on its own photo, Price TBD.

  python store/tools/catalog/live_batch7.py

The upload's 38 photos (src_shop_batch7.ITEMS; IMG_5130 is a hang tag read only, TAG_ONLY): 14 bukhoor boxes and 8 incense burners
(Home and hosting > Incense and burners) and 3 saucepans and 3 cooking pots (Home and hosting > Kitchen), all in section Misc,
new rows OSS-190001 to OSS-190028 (shop-batch7 master, block OSS-19NNNN, SKUs pinned), Price TBD, in the shop, stock not counted,
Needs info. The file is exactly the lines `catalog.py seed` writes for those SKUs (live_drive2.part: the INSERT OR IGNORE, the
supplier-column UPDATE where a value differs, the row's 'dropped' guard while it is on view), with no whole-supplier sweep and no
import row; test_catalog.py (TestBatch7) checks it still matches the master.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_batch7 as S  # noqa: E402

OUT = C.CATALOG / "live" / "batch7-2026-12-13.sql"
SKUS = [it[0] for it in S.ITEMS]
FIRST, LAST = SKUS[0], SKUS[-1]

HEADER = f"""-- The owner's Drive upload "One stop everything" (2026-12-12 night): {len(SKUS)} products not on the site, new rows {FIRST} to
-- {LAST} (supplier shop-batch7, its own block OSS-19NNNN): 14 bukhoor boxes and 8 incense burners (Home and hosting, sub-shelf
-- Incense and burners) and 3 saucepans and 3 cooking pots (Home and hosting, Kitchen), section Misc, Price TBD (off sale until
-- the shop prices it and switches it on), in the shop, stock not counted, weight unknown, each on the shop's own photo cut out
-- and framed (720 px, no 1440); every name is on the back office's Needs info list. Names come only from the print on the
-- product or its box; where nothing is printed the name describes the photo. Every colour is its own listing (owner 2026-11-30).
-- photo_ok is not set: nothing here reaches theonestopshop.ca.
-- Exactly the lines `catalog.py seed --supplier shop-batch7` writes for these SKUs (store/tools/catalog/live_batch7.py;
-- test_catalog.py TestBatch7 checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Never writes price_cents or stock. Safe to run twice (INSERT OR IGNORE; the UPDATE changes a row only where a supplier column
-- differs). Run after every earlier file (seed-files.mjs runs it after photo-ok-n41). Needs store/public/img/pc/home7/*.webp,
-- store/src/img-versions.json, store/src/shelf-map.json and store/public/shelves.js deployed with the same commit.
-- Rollback (name: batch7-rollback). First check nothing has been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   SELECT COUNT(*) FROM products WHERE supplier_id = 'shop-batch7' AND price_cents > 0;
--   SELECT COUNT(*) FROM stock_moves WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
-- if any is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE supplier_id = 'shop-batch7'.
-- Otherwise: DELETE FROM product_photos WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM favourites WHERE sku BETWEEN '{FIRST}' AND '{LAST}'; DELETE FROM stock_alerts WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM stock_moves WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM products WHERE sku BETWEEN '{FIRST}' AND '{LAST}' AND supplier_id = 'shop-batch7'.
"""


def sql() -> str:
    return HEADER + D.part("shop-batch7", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print(OUT, len(SKUS))
