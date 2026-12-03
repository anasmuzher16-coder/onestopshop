"""Write store/catalog/live/batch4-colognes-2026-12-03.sql: the colognes the owner added to the Google Drive folder "One stop
batch 4" later on 2026-12-03 ("Batch 4 has been updated we need all of those colognes up on the site asap"), each on the listing
photo the owner picked (or "Photo coming soon"), Price TBD.

  python store/tools/catalog/live_batch4_colognes.py

New rows from OSS-160087 on (src_shop_cologne4.ITEMS, the shop-home master, SKUs pinned after batch 4's OSS-160086), in Cologne,
Price TBD, in the shop, stock not counted, Needs info. The file is exactly the lines `catalog.py seed` writes for those SKUs
(live_drive2.part: the INSERT OR IGNORE, the supplier-column UPDATE where a value differs, the row's 'dropped' guard while it is
on view), with no whole-supplier sweep and no import row; test_catalog.py (TestBatch4Colognes) checks it still matches the master.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_cologne4 as K4  # noqa: E402

OUT = C.CATALOG / "live" / "batch4-colognes-2026-12-03.sql"
SKUS = [it[0] for it in K4.ITEMS]
FIRST, LAST = SKUS[0], SKUS[-1]

HEADER = f"""-- The owner's Drive folder "One stop batch 4", updated 2026-12-03 (owner: "Batch 4 has been updated we need all of those
-- colognes up on the site asap"): {len(SKUS)} colognes not on the site, new rows {FIRST} to {LAST} (supplier shop-home, batch 4's
-- block OSS-16NNNN, after OSS-160086), section Cologne, Price TBD (off sale until the shop prices it and switches it on), in the
-- shop, stock not counted, weight unknown (pickup or local delivery until weighed; ship class ground only), each on the listing
-- photo the owner picked, cut out and framed (720 px, no 1440), or "Photo coming soon" where that photo carried another shop's
-- watermark or was too small; every name is on the back office's Needs info list. Names, brand, size and kind come only from
-- the print on the bottle and box in the photo. Never writes price_cents or stock on an existing row.
-- Exactly the lines `catalog.py seed --supplier shop-home` writes for these SKUs (store/tools/catalog/live_batch4_colognes.py;
-- test_catalog.py TestBatch4Colognes checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Safe to run twice (INSERT OR IGNORE; the UPDATE changes a row only where a supplier column differs). Run after every earlier
-- file (after batch5b-2026-12-03.sql). Needs store/public/img/pc/cologne/*.webp and store/src/img-versions.json deployed with
-- the same commit.
-- Rollback (name: batch4-colognes-rollback). These rows are exactly R = (SELECT sku FROM products WHERE supplier_id = 'shop-home'
-- AND family LIKE 'cologne4-%') (a text BETWEEN on SKUs would also catch 4-digit back-office numbers). First check nothing has been
-- sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku IN R;   SELECT COUNT(*) FROM products WHERE sku IN R AND price_cents > 0;
-- if either is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku IN R.
-- Otherwise: DELETE FROM product_photos WHERE sku IN R; DELETE FROM favourites WHERE sku IN R;
--   DELETE FROM stock_alerts WHERE sku IN R; DELETE FROM stock_moves WHERE sku IN R;
--   DELETE FROM products WHERE supplier_id = 'shop-home' AND family LIKE 'cologne4-%'.
"""


def sql() -> str:
    return HEADER + D.part("shop-home", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print(OUT, len(SKUS), "rows")
