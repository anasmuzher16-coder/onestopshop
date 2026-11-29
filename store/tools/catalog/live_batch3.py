"""Write store/catalog/live/batch3-2026-11-29.sql: the hookahs from the shop's Google Drive folder "One stop batch 2"
(src_shop_hookahs.BATCH_3) whose photo has passed the audit, as new rows only.

  python store/tools/catalog/live_batch3.py

Each part is the lines `catalog.py seed` writes for those SKUs and nothing else: the INSERT OR IGNORE, the supplier-column
UPDATE that only fires where a value differs, and the 'dropped' guard of that one row (as live_drive2.py). The seed's
whole-supplier lines (the 'dropped' sweep and the catalog_imports row) are left out, so no existing row is touched.
test_catalog.py (TestBatch3) checks the file still matches the master. Re-run after `catalog.py build --only shop` whenever
more of the batch passes (BATCH_3 grows; the file then carries the new rows too, the earlier ones unchanged).
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
import src_shop_hookahs as S  # noqa: E402
from catlib import slug  # noqa: E402

OUT = C.CATALOG / "live" / "batch3-2026-11-29.sql"


def batch_skus() -> list[str]:
    """The SKUs of BATCH_3's colours, as issued in the shop-hookahs master (in master order)."""
    fids = {fam or "hookah-" + slug(name) for name, fam, _w, _s, _y, _g in S.BATCH_3}
    m = C.load_master("shop-hookahs")
    return [v["sku"] for f, v in C.iter_variants(m) if f["family_id"] in fids]


def header(skus: list[str]) -> str:
    """The file's header. The rollback names every SKU (never a BETWEEN range: when BATCH_3 grows, a later colour of an earlier
    card sits inside its family in master order, and other shop-hookahs SKUs may fall between)."""
    ordered = sorted(skus)
    listing = ",\n".join("--     " + ", ".join(f"'{s}'" for s in ordered[i:i + 6]) for i in range(0, len(ordered), 6))
    return f"""-- The shop's Google Drive folder "One stop batch 2" (2026-11-29; owner: "it includes new inventory. Sort, run through Gemini
-- and get them ready to be live"). The hookahs whose photo has passed the audit, as new rows only: {len(skus)} colours in
-- {len(S.BATCH_3)} cards (store/catalog/suppliers/shop-hookahs/master.json, src_shop_hookahs.BATCH_3).
-- Section Hookahs, Price TBD, in the shop, stock not counted, weight unknown; the shop's own photo cut out and framed (no
-- "Photo to be replaced"); the brand only where printed on the piece, otherwise a plain description; every one is on the back
-- office's Needs info list to rename and check. More of the batch joins this file as each photo passes.
-- Exactly the lines `catalog.py seed` writes for these SKUs (store/tools/catalog/live_batch3.py; test_catalog.py TestBatch3
-- checks they still match). Not applied live yet. Safe to run twice: each row is inserted once and its UPDATE only fires where
-- a value differs. No existing row is touched (the seed's whole-supplier 'dropped' sweep and import row are left out).
-- Needs store/public/img/pc/hookah/ and store/src/img-versions.json deployed with the same commit.
-- Order: run after drive2-2026-11-28.sql and the hookah-clean and gen files. Never re-run shop-hookahs-2026-11-27.sql after
-- this file: its whole-supplier sweep hides these rows ('dropped'); if that happens, run this file again (its last line per
-- row puts them back).
-- The SKUs (S below):
{listing}
-- Rollback. First check nothing has been sold: SELECT COUNT(*) FROM order_items WHERE sku IN (S);
-- if that is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku IN (S) AND supplier_id = 'shop-hookahs'.
-- Otherwise: DELETE FROM product_photos WHERE sku IN (S); DELETE FROM favourites WHERE sku IN (S);
--   DELETE FROM stock_alerts WHERE sku IN (S); DELETE FROM stock_moves WHERE sku IN (S);
--   DELETE FROM products WHERE sku IN (S) AND supplier_id = 'shop-hookahs';
"""


def sql() -> str:
    skus = batch_skus()
    return header(skus) + D.part("shop-hookahs", skus)


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT, len(batch_skus()), "rows")
