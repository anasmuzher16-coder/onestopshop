"""Write store/catalog/live/batch5-2026-12-03.sql: the products of the owner's Drive folder "One stop batch 5" (2026-12-03) that
were not on the site yet, each on its own photo, Price TBD.

  python store/tools/catalog/live_batch5.py

The folder's 291 photos (every row in C:/dev/oss-work/batch5/PLAN.csv): 80 home pieces (wall mirrors and clocks, glassware and tea
sets, cutlery, framed wall art, side tables, pressure cookers, lidded boxes), new rows OSS-170001 to OSS-170080 (src_shop_home5.ITEMS,
shop-home5 master, SKUs pinned), in Misc, Price TBD, in the shop, stock not counted, Needs info; the Dalebrook coffee warmer set
(IMG_4610..4616) is batch 4's OSS-160009 and is not added; IMG_4803 (forks on a card with another company's brand) and IMG_4868..4872
(a decorative sword) are held for the owner (src_shop_home5.HELD).
The file is exactly the lines `catalog.py seed` writes for those SKUs (live_drive2.part: the INSERT OR IGNORE, the supplier-column
UPDATE where a value differs, the row's 'dropped' guard while it is on view), with no whole-supplier sweep and no import row;
test_catalog.py (TestBatch5) checks it still matches the master.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_home5 as H  # noqa: E402

OUT = C.CATALOG / "live" / "batch5-2026-12-03.sql"
SKUS = [f"OSS-17{n:04d}" for n in range(1, 81)]   # the 80 rows run live on 2026-12-03; later rows and changes are batch5b's
LATER = {"OSS-170013"}   # its facts changed after this file ran (live_batch5b.py): the file keeps what ran
FIRST, LAST = SKUS[0], SKUS[-1]

HEADER = f"""-- The owner's Drive folder "One stop batch 5" (2026-12-03; owner: every product on the site with its photo, prices from the shop
-- later, the clean-up later): {len(SKUS)} home pieces not on the site, new rows {FIRST} to {LAST} (supplier shop-home5, block
-- OSS-17NNNN), section Misc, Price TBD (off sale until the shop prices it and switches it on), in the shop, stock not counted,
-- weight unknown, each on the shop's own photo cut out or cropped and framed (720 px, no 1440); every name is on the back office's
-- Needs info list. Every colour is its own listing (owner 2026-11-30). Mirror and wall-art sizes are the owner's measurements.
-- The Dalebrook set in the folder is batch 4's OSS-160009; a fork card and a decorative sword are held for the owner.
-- Exactly the lines `catalog.py seed --supplier shop-home5` writes for these SKUs (store/tools/catalog/live_batch5.py;
-- test_catalog.py TestBatch5 checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Safe to run twice (INSERT OR IGNORE; the UPDATE changes a row only where a supplier column differs). Run after every earlier
-- file (after batch4-2026-12-03.sql). Needs store/public/img/pc/home5/*.webp and store/src/img-versions.json deployed with the same commit.
-- Rollback (name: batch5-rollback). First check nothing has been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   SELECT COUNT(*) FROM products WHERE supplier_id = 'shop-home5' AND price_cents > 0;
-- if either is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE supplier_id = 'shop-home5'.
-- Otherwise: DELETE FROM product_photos WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM favourites WHERE sku BETWEEN '{FIRST}' AND '{LAST}'; DELETE FROM stock_alerts WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM stock_moves WHERE sku BETWEEN '{FIRST}' AND '{LAST}';
--   DELETE FROM products WHERE sku BETWEEN '{FIRST}' AND '{LAST}' AND supplier_id = 'shop-home5';
"""


def sql() -> str:
    return HEADER + D.part("shop-home5", SKUS)


if __name__ == "__main__":
    # the file ran live on 2026-12-03 and stays as it ran; later changes go in their own files (live_batch5b.py)
    raise SystemExit(f"{OUT.name} is frozen as it ran live (2026-12-03); not rewritten. Write a new dated file instead.")
