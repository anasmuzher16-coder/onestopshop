"""Write store/catalog/live/batch5b-2026-12-03.sql: the owner's answers on "One stop batch 5" (chat, 2026-12-03).

  python store/tools/catalog/live_batch5b.py

- the decorative sword (IMG_4868..4872), held at first, is listed: new row OSS-170081 (shop-home5, Misc, Price TBD, in the shop,
  stock not counted, Needs info), named only "Decorative Sword with Wall Plaque";
- the YIERLE pressure cooker OSS-170013 gets its size, 31 L, 38 cm across, read from the model code printed on the pot
  (AL38-31-70); only its supplier columns change (facts_known), never its name, price or stock;
- the forks on a card with another brand's logo (IMG_4803) were photographed by accident and are never listed: nothing to write.
Exactly the lines `catalog.py seed --supplier shop-home5` writes for these two SKUs (live_drive2.part); test_catalog.TestBatch5b
checks they still match.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402

OUT = C.CATALOG / "live" / "batch5b-2026-12-03.sql"
SKUS = ["OSS-170013", "OSS-170081"]
NEW = ["OSS-170081"]

HEADER = """-- The owner's answers on the Drive folder "One stop batch 5" (chat, 2026-12-03; DECISIONS.md RULING 2026-12-03):
-- 1. the decorative sword is listed: new row OSS-170081 (supplier shop-home5), section Misc, Price TBD (off sale until the shop
--    prices it and switches it on), in the shop, stock not counted, weight unknown, on the shop's own photo (IMG_4868, cut out),
--    on the Needs info list;
-- 2. OSS-170013 (YIERLE pressure cooker, AL38-31-70) gets size "31 L, 38 cm" in facts_known, read from the model code printed on
--    the pot; its name, price and stock are not touched;
-- 3. the forks photographed by accident (IMG_4803) are never listed: nothing here.
-- Exactly the lines `catalog.py seed --supplier shop-home5` writes for these two SKUs (store/tools/catalog/live_batch5b.py);
-- no whole-supplier sweep, no import row, no other row touched. Run after batch5-2026-12-03.sql. Safe to run twice (INSERT OR
-- IGNORE; the UPDATE changes a row only where a supplier column differs). Needs store/public/img/pc/home5/*-0081*.webp and
-- store/src/img-versions.json deployed with the same commit.
-- Rollback (name: batch5b-rollback). First check the sword has not been sold or priced:
--   SELECT COUNT(*) FROM order_items WHERE sku = 'OSS-170081';
--   SELECT price_cents FROM products WHERE sku = 'OSS-170081';
-- if either shows a sale or a price, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku = 'OSS-170081'.
-- Otherwise: DELETE FROM product_photos WHERE sku = 'OSS-170081'; DELETE FROM favourites WHERE sku = 'OSS-170081';
--   DELETE FROM stock_alerts WHERE sku = 'OSS-170081'; DELETE FROM stock_moves WHERE sku = 'OSS-170081';
--   DELETE FROM products WHERE sku = 'OSS-170081' AND supplier_id = 'shop-home5';
-- The cooker's size and its note, back to what batch5 wrote:
--   UPDATE products SET facts_known = json_set(json_remove(facts_known, '$.size'), '$.confirm_why', 'the owner''s big pressure cooker (JD reference): the shop photo is this YIERLE pot, model AL38-31-70; ''pressure cooker'' is ours (the print is Chinese); the photo is a close view of the pot''s side: a full shot is wanted; check the name and the size') WHERE sku = 'OSS-170013' AND supplier_id = 'shop-home5';
"""


def sql() -> str:
    return HEADER + D.part("shop-home5", SKUS)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT.name, len(SKUS), "rows")
