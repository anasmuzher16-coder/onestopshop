"""Write store/catalog/live/batch5c-2026-12-04.sql: the third filigree box of "One stop batch 5" (owner, 2026-12-04).

  python store/tools/catalog/live_batch5c.py

The shop photographed three different boxes under OSS-170079 (IMG_4846..4853). The owner ruled (2026-12-04): each other box is
its own listing, Price TBD, off, photo not approved. This file adds the star-lattice box (IMG_4853, IMG_4852) as OSS-170082 (the next number in block 17).
The second jewelled box (the $59.99 sticker, IMG_4850/4851, about 29 x 23 cm) waits: its only photos are tape-measure shots,
and which open shots belong to it is a question for the owner (oss-work/gallery/phone/q-170079-three-boxes.jpg).
Exactly the lines `catalog.py seed --supplier shop-home5` writes for this SKU (live_drive2.part).
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402

OUT = C.CATALOG / "live" / "batch5c-2026-12-04.sql"
SKUS = ["OSS-170082"]

HEADER = """-- The third filigree box of the Drive folder "One stop batch 5" (owner, 2026-12-04): the shop's eight photos under OSS-170079
-- are three different boxes, not eight angles of one. New row OSS-170082 (supplier shop-home5): the box with star-lattice sides
-- and no jewels (IMG_4853, open; IMG_4852, from above), section Misc, Price TBD (off sale until the shop prices it and switches
-- it on), photo not approved (photo_ok stays 0), on the Needs info list. No size: there is no tape shot of this box.
-- OSS-170079 itself is not touched here (name, price, stock, photo). Its open shots wait on the owner's answer.
-- Exactly the lines `catalog.py seed --supplier shop-home5` writes for this SKU (store/tools/catalog/live_batch5c.py); no
-- whole-supplier sweep, no other row touched. Run after batch5-2026-12-03.sql. Needs store/public/img/pc/home5/*-0082*.webp and
-- store/src/img-versions.json deployed with the same commit.
-- Rollback (name: batch5c-rollback). First check the box has not been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku = 'OSS-170082';
--   SELECT price_cents FROM products WHERE sku = 'OSS-170082';
-- if either shows a sale or a price, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku = 'OSS-170082'.
-- Otherwise: DELETE FROM product_photos WHERE sku = 'OSS-170082'; DELETE FROM favourites WHERE sku = 'OSS-170082';
--   DELETE FROM stock_alerts WHERE sku = 'OSS-170082'; DELETE FROM stock_moves WHERE sku = 'OSS-170082';
--   DELETE FROM products WHERE sku = 'OSS-170082' AND supplier_id = 'shop-home5';
"""


def sql() -> str:
    return HEADER + D.part("shop-home5", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT.name, len(SKUS), "rows")
