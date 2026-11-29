"""Write store/catalog/live/drive2-2026-11-28.sql: the items from the shop's Google Drive folder of 2026-11-28 that were not
on the site (reports/DRIVE-MANIFEST-2026-11-28.csv, class NEW), as new rows only.

  python store/tools/catalog/live_drive2.py

Each part is the lines `catalog.py seed` writes for those SKUs and nothing else: the INSERT OR IGNORE, the supplier-column
UPDATE that only fires where a value differs, and the 'dropped' guard of that one row, which here also needs the row on view
(active or listed) so it never undoes a deliberate retirement (breaker, 2026-11-29). The seed's whole-supplier lines (the
'dropped' sweep and the catalog_imports row) are left out, so no existing row is touched. test_catalog.py checks the file
still matches the masters. The file is regenerated after `catalog.py build --only shop`; the live database never gets it a
second time (HEADER says why).
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import catalog as K  # noqa: E402

OUT = C.CATALOG / "live" / "drive2-2026-11-28.sql"
# the new SKUs, by supplier (issued by `catalog.py build --only shop` on 2026-11-28)
NEW = {"shop-hookahs": [f"OSS-14{n:04d}" for n in range(28, 103)],   # 75 hookah colours, 57 cards
       "shop-hoses": ["OSS-120033"]}                                   # the green Simba

HEADER = """-- The shop's Google Drive folder, 2026-11-28 (owner: "in the Google Drive there's more inventory in the folders ... get to
-- work getting them ready and on the site"). Every NEW item in reports/DRIVE-MANIFEST-2026-11-28.csv, as new rows only:
-- 1. Hookahs (store/catalog/suppliers/shop-hookahs/master.json, src_shop_hookahs.BATCH_2): 75 colours in 57 cards,
--    OSS-140028 to OSS-140102. Section Hookahs, Price TBD, in the shop, stock not counted, weight unknown; the shop's original
--    photo (shot standing, cropped to the 4:5 tile) with "Photo to be replaced"; the brand only where printed on the piece,
--    otherwise a plain description; every one is on the back office's Needs info list to rename and check.
-- 2. Hoses (store/catalog/suppliers/shop-hoses/master.json): the green Simba Disposable Hose, OSS-120033, one more colour
--    of the Simba card; only in a counter photo, so no photo of its own yet ("Photo coming soon").
-- Exactly the lines `catalog.py seed` writes for these SKUs (store/tools/catalog/live_drive2.py; test_catalog.py checks they
-- still match), except that each row's 'dropped' guard also needs the row on view (below). Each row is inserted once; no row
-- outside these SKUs is touched (the seed's whole-supplier 'dropped' sweep and import row are left out).
-- Needs store/public/img/pc/hookah/ and store/src/img-versions.json deployed with the same commit.
-- Order: run after shop-hookahs-2026-11-27.sql, hoses-2026-11-27.sql and missing-items-2026-11-27.sql.
-- NEVER RE-RUN THIS FILE once the live database has it (breaker, 2026-11-29): each row's UPDATE rewrites img and facts_known
-- whole, so a second run undoes every hookah-clean, gen, special and photo file applied after it. Never re-run
-- shop-hookahs-2026-11-27.sql, hoses-2026-11-27.sql, missing-items-2026-11-27.sql or shop-photos-2026-11-27.sql after it
-- either: each ends with a whole-supplier sweep (availability 'dropped' for every SKU not on its own list) that hides these 76
-- rows again. If a sweep has hidden them, bring them back with this one statement, not with this file:
--   UPDATE products SET availability = 'in_store_uncounted' WHERE availability = 'dropped' AND (active <> 0 OR listed <> 0)
--     AND ((sku BETWEEN 'OSS-140028' AND 'OSS-140102' AND supplier_id = 'shop-hookahs') OR (sku = 'OSS-120033' AND supplier_id = 'shop-hoses'));
-- A row retired on purpose is switched off as well as dropped (active = 0, listed = 0, as drop-9116-2026-11-29.sql does), so
-- neither that statement nor this file's own 'dropped' guards bring it back. To move these rows to newer master values,
-- regenerate with python store/tools/catalog/live_drive2.py and write a new file guarded on the values live now.
-- The green Simba takes sort 4509, which the live OSS-120010 also has (a rebuild shifts the later hoses' sort by one, and a
-- seed never changes sort on an existing row): the Simba card still leads with its purple (4507); only that tie is new.
-- Rollback. First check nothing has been sold:
--   SELECT COUNT(*) FROM order_items WHERE sku BETWEEN 'OSS-140028' AND 'OSS-140102' OR sku = 'OSS-120033';
-- if that is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE <same condition>. Otherwise (this also
-- drops any shelf count, photo upload, favourite or back-in-stock alert made on them since), for X in that condition:
--   DELETE FROM product_photos WHERE X; DELETE FROM favourites WHERE X; DELETE FROM stock_alerts WHERE X;
--   DELETE FROM stock_moves WHERE X; DELETE FROM products WHERE (sku BETWEEN 'OSS-140028' AND 'OSS-140102'
--   AND supplier_id = 'shop-hookahs') OR (sku = 'OSS-120033' AND supplier_id = 'shop-hoses');
"""


def part(supplier: str, skus: list[str]) -> str:
    m = C.load_master(supplier)
    have = {v["sku"] for _, v in C.iter_variants(m)}
    missing = set(skus) - have
    if missing:
        raise SystemExit(f"{supplier}: not in the master: {sorted(missing)}")
    want = set(skus)
    out = []
    for line in K.seed_sql(supplier, m).splitlines():
        if line.startswith("-- ") or line.startswith("INSERT OR IGNORE INTO suppliers"):
            out.append(line)
            continue
        hit = re.search(r"VALUES \('(OSS-\d+)'|WHERE sku = '(OSS-\d+)'|SELECT '(OSS-\d+)'", line)
        if hit and next(g for g in hit.groups() if g) in want:
            out.append(on_view(line))
    return run_once("\n".join(out) + "\n")


UNDROP = "AND availability = 'dropped';"


def on_view(line: str) -> str:
    """The seed's 'dropped' guard of one row, only while the row is on view: a deliberate retirement also switches the row off
    (active = 0, listed = 0) and must stay dropped (breaker, 2026-11-29)."""
    if line.startswith("UPDATE products SET availability = ") and line.endswith(UNDROP):
        return line[:-1] + " AND (active <> 0 OR listed <> 0);"
    return line


def run_once(text: str) -> str:
    """The seed's own header says a seed is safe to run twice; this file is not (HEADER), so its copy says so."""
    return text.replace("Safe to run twice: new items are inserted once, existing items get only their",
                        "Read the top of this file before any re-run: new items are inserted once, existing items get only their")


def sql() -> str:
    return HEADER + "".join(part(s, k) for s, k in NEW.items())


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT)
