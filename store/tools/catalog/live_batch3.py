"""Write store/catalog/live/batch3-2026-11-29.sql and hookah-gen-b3-2026-11-29.sql: the shop's Google Drive folder "One stop
batch 2", the items whose photo has passed the audit.

  python store/tools/catalog/live_batch3.py

batch3: new rows only. Each part is the lines `catalog.py seed` writes for those SKUs and nothing else: the INSERT OR IGNORE,
the supplier-column UPDATE that only fires where a value differs, and the 'dropped' guard of that one row (as
live_drive2.py): the hookahs and the base (src_shop_hookahs.BATCH_3, shop-hookahs) and the Quasar bowls
(src_shop_bowls.BATCH2_BOWLS, shop-bowls). The seed's whole-supplier lines (the 'dropped' sweep and the catalog_imports row)
are left out, so no existing row is touched.
hookah-gen-b3: listed hookahs whose photo an audited render replaces (src_shop_hookahs.GEN_REPLACE_B3): the tag comes off,
exactly as the hookah-clean/gen files do it (live_clean_hookahs.line).
test_catalog.py (TestBatch3) checks both still match the masters. Re-run after `catalog.py build --only shop` whenever more
of the batch passes (the files then carry the new rows too, the earlier ones unchanged).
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
OUT_GEN = C.CATALOG / "live" / "hookah-gen-b3-2026-11-29.sql"


def batch_skus() -> list[str]:
    """The SKUs of BATCH_3's colours, as issued in the shop-hookahs master (in master order)."""
    fids = {fam or "hookah-" + slug(name) for name, fam, _w, _s, _y, _g in S.BATCH_3}
    m = C.load_master("shop-hookahs")
    import live_allnow   # the held items put up on 2026-11-29 went live in allnow-2026-11-29.sql, never in this file
    return [v["sku"] for f, v in C.iter_variants(m) if f["family_id"] in fids and v["sku"] not in live_allnow.HELD]


def bowl_skus() -> list[str]:
    """The Quasar bowls' SKUs (src_shop_bowls.BATCH2_BOWLS), as issued in the shop-bowls master."""
    import src_shop_bowls as SB
    fids = {"bowl-" + slug(name) for name, *_r in SB.BATCH2_BOWLS}
    m = C.load_master("shop-bowls")
    return [v["sku"] for f, v in C.iter_variants(m) if f["family_id"] in fids]


def header(skus: list[str]) -> str:
    """The file's header. The rollback names every SKU (never a BETWEEN range: when the batch grows, a later colour of an
    earlier card sits inside its family in master order, and other SKUs may fall between)."""
    ordered = sorted(skus)
    listing = ",\n".join("--     " + ", ".join(f"'{s}'" for s in ordered[i:i + 6]) for i in range(0, len(ordered), 6))
    return f"""-- The shop's Google Drive folder "One stop batch 2" (2026-11-29; owner: "it includes new inventory. Sort, run through Gemini
-- and get them ready to be live"). The items whose photo has passed the audit, as new rows only: {len(skus)} rows, the hookahs
-- (and one base) in {len({f["family_id"] for f, v in C.iter_variants(C.load_master("shop-hookahs")) if v["sku"] in set(skus)})} cards (shop-hookahs master, src_shop_hookahs.BATCH_3) and the Quasar bowls (shop-bowls
-- master, src_shop_bowls.BATCH2_BOWLS). Each keeps the number PLAN.csv gave it (pinned).
-- Sections Hookahs, Bases and Bowls, Price TBD, in the shop, stock not counted, weight unknown; the shop's own photo cut out
-- and framed, or the shop's photo re-rendered by image generation and audited against it (no "Photo to be replaced"); the
-- brand only where printed on the piece, otherwise a plain description; every one is on the back office's Needs info list
-- to rename and check. More of the batch joins this file as each photo passes.
-- Exactly the lines `catalog.py seed` writes for these SKUs (store/tools/catalog/live_batch3.py; test_catalog.py TestBatch3
-- checks they still match), except that each row's 'dropped' guard also needs the row on view (active or listed), so a row
-- retired on purpose (switched off and dropped) stays retired. Not applied live yet. Each row is inserted once; no row outside
-- these SKUs is touched (the seed's whole-supplier 'dropped' sweep and import row are left out).
-- Running it again is how a grown batch goes in, but each row's UPDATE rewrites img and facts_known to the master whole: run
-- hookah-gen-b3-2026-11-29.sql, and any later photo file for these SKUs, after it every time (breaker, 2026-11-29).
-- Needs store/public/img/pc/hookah/, store/public/img/pc/bowl/ and store/src/img-versions.json deployed with the same commit.
-- Order: run after drive2-2026-11-28.sql and the hookah-clean and gen files. Never re-run shop-hookahs-2026-11-27.sql,
-- shop-photos-2026-11-27.sql or a shop-bowls seed after this file: their whole-supplier sweep hides these rows ('dropped').
-- The SKUs (S below):
{listing}
-- Rollback. First check nothing has been sold: SELECT COUNT(*) FROM order_items WHERE sku IN (S);
-- if that is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku IN (S).
-- Otherwise: DELETE FROM product_photos WHERE sku IN (S); DELETE FROM favourites WHERE sku IN (S);
--   DELETE FROM stock_alerts WHERE sku IN (S); DELETE FROM stock_moves WHERE sku IN (S);
--   DELETE FROM products WHERE sku IN (S) AND supplier_id IN ('shop-hookahs', 'shop-bowls');
"""


def sql() -> str:
    skus, bowls = batch_skus(), bowl_skus()
    return header(skus + bowls) + D.part("shop-hookahs", skus) + (D.part("shop-bowls", bowls) if bowls else "")


def replace_rows():
    """The replaced items that still carry the tag live: those not cleaned before (a photo already in CLEANED was untagged by
    its own hookah-clean/gen file, so only its photo file changes and it needs no line, nor a rollback that would tag it)."""
    import live_clean_hookahs as L
    return L.cleaned_rows(C.load_master("shop-hookahs"), S.GEN_REPLACE_B3 - S.CLEANED)


def gen_sql() -> str:
    """The listed hookahs whose photo an audited render replaced: the new photo is under the same file name, so only the tag
    comes off (a no-op where it is already off)."""
    import live_clean_hookahs as L
    rows = replace_rows()
    names = ", ".join(f"{r['sku']} ({r['shop']['name']}, {r['sup']['variant_label']})" for r in rows)
    same = sorted(r["sku"] for r in L.cleaned_rows(C.load_master("shop-hookahs"), S.GEN_REPLACE_B3 & S.CLEANED))
    head = [
        '-- The Drive folder "One stop batch 2" (2026-11-29): listed hookahs whose photo is replaced by the shop\'s photo re-rendered',
        "-- on a studio background by image generation, audited against it (ACCURATE in the batch's audit), cut out and framed",
        "-- (frame_cutouts.py --kind hookah), put in under the item's own file name (store/public/img/pc/hookah/, all four sizes;",
        '-- store/src/img-versions.json bumped), so img does not change. "Photo to be replaced" comes off where it is still on.',
        f"-- Items: {names}.",
        f"-- Also replaced, photo file only (already untagged by their own hookah-clean/gen file, so no line here): {', '.join(same)}.",
        "-- Only the photo keys of facts_known move; every other column stays. Guarded on sku, supplier and img; safe to run twice.",
        "-- Needs the photos deployed with the same commit. Run after drive2-2026-11-28.sql and the hookah-clean and gen files.",
        "-- Generated by store/tools/catalog/live_batch3.py from the shop-hookahs master; test_catalog.py checks it still matches.",
        "-- Rollback (puts the tag back; the photo files roll back with the deploy):",
    ]
    return "\n".join(head + [L.rollback(r) for r in rows] + [L.line(r) for r in rows]) + "\n"


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    OUT_GEN.write_text(gen_sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT.name, len(batch_skus()), "+", len(bowl_skus()), "rows;", OUT_GEN.name, len(replace_rows()), "rows")
