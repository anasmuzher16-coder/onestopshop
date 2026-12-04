"""Write store/catalog/live/batch4-colognes2-2026-12-04.sql: five more colognes the owner added to the Google Drive folder "One stop
batch 4" at 2026-12-03 22:16-22:20 UTC, after batch4-colognes-2026-12-03.sql was made (found 2026-12-04), each on the listing photo
the owner picked, Price TBD.

  python store/tools/catalog/live_batch4_colognes2.py

New rows OSS-160295 to OSS-160299 (src_shop_cologne4.LATE, the shop-home master, SKUs pinned after OSS-160294): 20 ml
"OUD COLLECTION" pocket sprays, each with its box, in Cologne, Price TBD, in the shop, stock not counted, Needs info. Every file is
in C:/dev/oss-work/batch4/update-2026-12-04/PLAN.csv. The file is exactly the lines `catalog.py seed` writes for those SKUs
(live_drive2.part), with no whole-supplier sweep and no import row; test_catalog.py (TestBatch4Colognes2) checks it still matches.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_cologne4 as K4  # noqa: E402

OUT = C.CATALOG / "live" / "batch4-colognes2-2026-12-04.sql"
SKUS = [it[0] for it in K4.LATE]
FIRST, LAST = SKUS[0], SKUS[-1]

HEADER = f"""-- Five more colognes in the owner's Drive folder "One stop batch 4" (link shares added 2026-12-03 22:16-22:20 UTC, after
-- batch4-colognes-2026-12-03.sql was made; found 2026-12-04): {len(SKUS)} new rows {FIRST} to {LAST} (supplier shop-home, batch 4's
-- block OSS-16NNNN, after OSS-160294), 20 ml OUD COLLECTION pocket sprays with their boxes (every size its own listing: OSS-160089
-- is the 100 ml Bint Hooran bottle), section Cologne, Price TBD (off sale until the shop prices it and switches it on), in the
-- shop, stock not counted, weight unknown (ship class ground only), each on the listing photo the owner picked, cut out and framed
-- (720 px, no 1440); every name is on the back office's Needs info list. Names, size and kind come only from the print on the
-- box and bottle in the photo (no maker is printed). Never writes price_cents or stock on an existing row.
-- Exactly the lines `catalog.py seed --supplier shop-home` writes for these SKUs (store/tools/catalog/live_batch4_colognes2.py;
-- test_catalog.py TestBatch4Colognes2 checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Safe to run twice (INSERT OR IGNORE; the UPDATE changes a row only where a supplier column differs). Run after every earlier
-- file (after batch6-2026-12-03.sql). Needs store/public/img/pc/cologne/oud-collection-*.webp and store/src/img-versions.json
-- deployed with the same commit.
-- Rollback (name: batch4-colognes2-rollback). R = ('{"', '".join(SKUS)}'). First check nothing has been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku IN R;   SELECT COUNT(*) FROM products WHERE sku IN R AND price_cents > 0;
-- if either is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku IN R.
-- Otherwise: DELETE FROM product_photos WHERE sku IN R; DELETE FROM favourites WHERE sku IN R;
--   DELETE FROM stock_alerts WHERE sku IN R; DELETE FROM stock_moves WHERE sku IN R;
--   DELETE FROM products WHERE supplier_id = 'shop-home' AND sku IN R.
"""


def sql() -> str:
    return HEADER + D.part("shop-home", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print(OUT, len(SKUS), "rows")
