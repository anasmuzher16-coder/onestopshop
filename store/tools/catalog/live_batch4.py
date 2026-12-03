"""Write store/catalog/live/batch4-2026-12-03.sql: the products of the owner's Drive folder "One stop batch 4" (2026-12-03) that
were not on the site yet, each on its own photo, Price TBD.

  python store/tools/catalog/live_batch4.py

The folder's 303 photos (every row in C:/dev/oss-work/batch4/PLAN.csv): 86 kitchen and serving pieces, new rows OSS-160001 to
OSS-160086 (src_shop_home.ITEMS, shop-home master, SKUs pinned), in Misc, Price TBD, in the shop, stock not counted, Needs info;
the Majalis 69 tub (IMG_4039) is the listed OSS-9683 and is not added; five photos show no new product (src_shop_home.NOT_PRODUCT).
The file is exactly the lines `catalog.py seed` writes for those SKUs (live_drive2.part: the INSERT OR IGNORE, the supplier-column
UPDATE where a value differs, the row's 'dropped' guard while it is on view), with no whole-supplier sweep and no import row;
test_catalog.py (TestBatch4) checks it still matches the master.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_home as H  # noqa: E402

OUT = C.CATALOG / "live" / "batch4-2026-12-03.sql"
SKUS = [it[0] for it in H.ITEMS]
FIRST, LAST = SKUS[0], SKUS[-1]

HEADER = f"""-- The owner's Drive folder "One stop batch 4" (2026-12-03; owner: every product on the site with its photo, prices from the shop
-- later, the clean-up later): {len(SKUS)} kitchen and serving pieces not on the site, new rows {FIRST} to {LAST} (supplier shop-home,
-- block OSS-16NNNN), section Misc, Price TBD (off sale until the shop prices it and switches it on), in the shop, stock not
-- counted, weight unknown, each on the shop's own photo cut out and framed (720 px, no 1440); every name is on the back office's
-- Needs info list. Every colour is its own listing (owner 2026-11-30). The Majalis 69 tub in the folder is the listed OSS-9683.
-- Exactly the lines `catalog.py seed --supplier shop-home` writes for these SKUs (store/tools/catalog/live_batch4.py;
-- test_catalog.py TestBatch4 checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Safe to run twice (INSERT OR IGNORE; the UPDATE changes a row only where a supplier column differs). Run after every earlier
-- file. Needs store/public/img/pc/home/*.webp and store/src/img-versions.json deployed with the same commit.
-- Rollback (name: batch4-rollback). First check nothing has been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   SELECT COUNT(*) FROM products WHERE supplier_id = 'shop-home' AND price_cents > 0;
-- if either is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE supplier_id = 'shop-home'.
-- Otherwise: DELETE FROM product_photos WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM favourites WHERE sku BETWEEN '{FIRST}' AND '{LAST}'; DELETE FROM stock_alerts WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM stock_moves WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM products WHERE sku BETWEEN '{FIRST}' AND '{LAST}' AND supplier_id = 'shop-home';
"""


def sql() -> str:
    return HEADER + D.part("shop-home", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT.name, len(SKUS), "rows")
