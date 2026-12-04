"""Write store/catalog/live/batch6-2026-12-03.sql: the products of the owner's Drive folder "One stop Batch 6" (2026-12-03) that
were not on the site yet, each on its own photo, Price TBD.

  python store/tools/catalog/live_batch6.py

The folder's 66 files (every one in C:/dev/oss-work/batch6/PLAN.csv, with the owner's answers of 2026-12-04): 44 bowls and bowl
sets (Bowls) and 13 colognes (Cologne: nine 35 ml pen sprays on the shop's own photos, four on listing photos the owner picked),
new rows OSS-180001 to OSS-180057
(src_shop_batch6.ITEMS, shop-batch6 master, block OSS-18NNNN, SKUs pinned), Price TBD, in the shop, stock not counted, Needs info.
One bowl is already on the site (src_shop_batch6.LISTED) and one link share is a display box the shop does not sell (NOT_SOLD).
The file is exactly the lines `catalog.py seed` writes for those SKUs (live_drive2.part: the INSERT OR IGNORE, the supplier-column
UPDATE where a value differs, the row's 'dropped' guard while it is on view), with no whole-supplier sweep and no import row;
test_catalog.py (TestBatch6) checks it still matches the master.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_batch6 as S  # noqa: E402

OUT = C.CATALOG / "live" / "batch6-2026-12-03.sql"
SKUS = [it[0] for it in S.ITEMS]
FIRST, LAST = SKUS[0], SKUS[-1]

HEADER = f"""-- The owner's Drive folder "One stop Batch 6" (2026-12-03; list it on the preview): {len(SKUS)} products not on the site, new rows
-- {FIRST} to {LAST} (supplier shop-batch6, its own block OSS-18NNNN): 44 bowls and bowl sets in Bowls and 13 colognes (35 ml pen
-- sprays and one bottle) in Cologne, Price TBD (off sale until the shop prices it and switches it on), in the shop, stock not
-- counted, weight unknown, each on the shop's own photo (or the listing photo the owner picked) cut out and framed (720 px, no
-- 1440); every name is on the back office's Needs info list. Names come only from the print or stamp on the product or its box.
-- Every colour is its own listing (owner 2026-11-30). photo_ok is not set: nothing here reaches theonestopshop.ca.
-- Exactly the lines `catalog.py seed --supplier shop-batch6` writes for these SKUs (store/tools/catalog/live_batch6.py;
-- test_catalog.py TestBatch6 checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Never writes price_cents or stock. Safe to run twice (INSERT OR IGNORE; the UPDATE changes a row only where a supplier column
-- differs). Run after every earlier file (after photo-pending-bs-2026-12-04.sql). Needs store/public/img/pc/bowl6/*.webp,
-- store/public/img/pc/cologne/*-18NNNN photos, store/src/img-versions.json and store/src/shelf-map.json deployed with the same commit.
-- Rollback (name: batch6-rollback). First check nothing has been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   SELECT COUNT(*) FROM products WHERE supplier_id = 'shop-batch6' AND price_cents > 0;
-- if either is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE supplier_id = 'shop-batch6'.
-- Otherwise: DELETE FROM product_photos WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM favourites WHERE sku BETWEEN '{FIRST}' AND '{LAST}'; DELETE FROM stock_alerts WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM stock_moves WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM products WHERE sku BETWEEN '{FIRST}' AND '{LAST}' AND supplier_id = 'shop-batch6'.
"""


def sql() -> str:
    return HEADER + D.part("shop-batch6", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print(OUT, len(SKUS))
