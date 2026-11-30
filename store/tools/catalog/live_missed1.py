"""Write store/catalog/live/missed1-2026-11-30.sql: the product from the owner's Drive folder "One stop potential missed"
(2026-11-30) that was not on the site yet.

  python store/tools/catalog/live_missed1.py

The folder's 15 photos (verdicts in C:/dev/oss-work/missed1/RESULT.csv): 13 show items already listed, one (IMG_3879, a 38 mm
Zanobia box) is held for the owner (the 2026-11-29 ruling retired the 38 mm box, OSS-9116), and one is missing: the LT
Aluminium Foil box, OSS-150002 (src_shop_charcoal.MISSED1, shop-charcoal master), Heat, Price TBD, stock not counted, Needs info.
The file is exactly the lines `catalog.py seed` writes for that SKU (live_drive2.part: the INSERT OR IGNORE, the supplier-column
UPDATE where a value differs, the row's 'dropped' guard while it is on view); test_catalog.py (TestMissed1) checks it still
matches the master.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402

OUT = C.CATALOG / "live" / "missed1-2026-11-30.sql"
SKUS = ["OSS-150002"]

HEADER = """-- The owner's Drive folder "One stop potential missed" (2026-11-30): every product in it on the site. Of its 15 photos, 13 show
-- items already listed, one (IMG_3879, a Zanobia box printed 38mm) is held for the owner because the 2026-11-29 ruling retired
-- the 38 mm box (OSS-9116; drop-9116-2026-11-29.sql), and one is not on the site: the LT Aluminium Foil box, OSS-150002.
-- New row, Heat (family foil-...), Price TBD (off sale until the shop prices it and switches it on), in the shop, stock not
-- counted, on the box photo from the folder cut out and framed (720 px, no 1440); its name is on the back office's Needs info
-- list (brand read from the logo; count, size and thickness not printed on the front).
-- Exactly the lines `catalog.py seed --supplier shop-charcoal` writes for this SKU (store/tools/catalog/live_missed1.py;
-- test_catalog.py TestMissed1 checks they still match); no whole-supplier sweep, no import row, no other row touched.
-- Run once, after every earlier file. Needs store/public/img/pc/shop/lt-aluminium-foil*.webp and store/src/img-versions.json
-- deployed with the same commit.
-- Rollback. First check nothing has been sold: SELECT COUNT(*) FROM order_items WHERE sku = 'OSS-150002';
-- if that is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku = 'OSS-150002'.
-- Otherwise: DELETE FROM product_photos WHERE sku = 'OSS-150002'; DELETE FROM favourites WHERE sku = 'OSS-150002';
--   DELETE FROM stock_alerts WHERE sku = 'OSS-150002'; DELETE FROM stock_moves WHERE sku = 'OSS-150002';
--   DELETE FROM products WHERE sku = 'OSS-150002' AND supplier_id = 'shop-charcoal';
"""


def sql() -> str:
    return HEADER + D.part("shop-charcoal", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT.name, len(SKUS), "row")
