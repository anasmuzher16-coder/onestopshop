"""Write store/catalog/live/allnow-2026-11-29.sql: every item the shop has that was not on the site yet (owner, 2026-11-29: "just
get all of the photos on the site right now, make sure all the inventory is on the site"), each on the best photo there is today.

  python store/tools/catalog/live_allnow.py

1. The Drive folder "One stop batch 3" (src_shop_bowls.BATCH3_BOWLS, shop-bowls): 47 bowls, new rows.
2. The held items of "One stop batch 2" (shop-hookahs): the colours src_shop_hookahs.BATCH_3 gained (two Deezer stands, three cup
   bases, four hookahs, two disposables) and src_shop_hookahs.BATCH_HELD (six tumbler bases), new rows.
   The shop's smoky ACE wood-spider hookah (held as OSS-100222, the Ace Spider p64 slot) is the same model as the listed
   OSS-140126 in another colour, not the catalogue's p64 (another base): it goes up as its own card, OSS-140211.
   Not here (breaker 2026-11-29: the photo would sit on another colour's SKU): the Panda units (orange and red Ace slots
   OSS-100074/75, the units are black) and the teal 247-Cutie (the black slot OSS-100197; teal is OSS-100198, listed).
3. The Titanium single rolls OSS-9510, 9511, 9512 (on the shop's list, "1 roll $" with no price): on view, Price TBD, no photo.
Parts 1 and 2 are exactly the lines `catalog.py seed` writes for those SKUs (live_drive2.part: the INSERT OR IGNORE, the
supplier-column UPDATE where a value differs, the row's 'dropped' guard while it is on view); test_catalog.py (TestAllNow)
checks the file still matches the masters. Part 3 is a shop column a seed never writes on an existing row, so it is set here,
guarded on its values today.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import live_drive2 as D  # noqa: E402
from catlib import slug  # noqa: E402

OUT = C.CATALOG / "live" / "allnow-2026-11-29.sql"
ROLLS = ["OSS-9510", "OSS-9511", "OSS-9512"]
ROLL_BOX = {"OSS-9510": "OSS-9127", "OSS-9511": "OSS-9128", "OSS-9512": "OSS-9129"}   # charcoal-foil master, facts.box_sku
# the held batch-2 colours (their PLAN.csv numbers, pinned in src_shop_hookahs.B3_SKU and HELD_SKU)
HELD = ["OSS-140114", "OSS-140149", "OSS-140150", "OSS-140152", "OSS-140155", "OSS-140159", "OSS-140160", "OSS-140161",
        "OSS-140162", "OSS-140163", "OSS-140164", "OSS-140165", "OSS-140166", "OSS-140167", "OSS-140168", "OSS-140169", "OSS-140170",
        "OSS-140211"]


def bowl_skus() -> list[str]:
    """The batch-3 bowls' SKUs, as issued in the shop-bowls master (in master order)."""
    import src_shop_bowls as B
    fids = {"bowl-" + slug(name) for name, *_r in B.BATCH3_BOWLS}
    return [v["sku"] for f, v in C.iter_variants(C.load_master("shop-bowls")) if f["family_id"] in fids]


def hookah_skus() -> list[str]:
    """The held colours, in master order."""
    want = set(HELD)
    return [v["sku"] for _f, v in C.iter_variants(C.load_master("shop-hookahs")) if v["sku"] in want]


def header(skus: list[str]) -> str:
    ordered = sorted(skus)
    listing = ",\n".join("--     " + ", ".join(f"'{s}'" for s in ordered[i:i + 6]) for i in range(0, len(ordered), 6))
    return f"""-- Everything the shop has on the site (2026-11-29; owner: "just get all of the photos on the site right now, make sure all
-- the inventory is on the site, tomorrow we will sit down with the owner of the shop and get all the prices and then after that
-- we will go ahead and clean up all the images"). Price TBD everywhere; each on the best photo there is today (the rough ones are
-- listed in C:\\dev\\oss-work\\allnow\\CLEANUP.csv for tomorrow's clean-up pass). {len(skus)} rows:
-- 1. "One stop batch 3" (shop-bowls master, src_shop_bowls.BATCH3_BOWLS): the bowls not on the site, new rows, Bowls, Price
--    TBD, in the shop, stock not counted; the shop's side view cut out and framed as is (720 px, no 1440: the photos are
--    small); a plain name from the photo (MYA only where its sticker is on the bowl); every one on Needs info.
-- 2. "One stop batch 2"'s held items (shop-hookahs master): the audited renders (Deezer stands, teal embossed base, acrylic
--    triangle base, Al Fakher hourglass, the smoky ACE wood-spider hookah as its own card OSS-140211) and the shop's photo cut
--    out (Al Fakher peacock, three cup bases, six tumbler bases and two disposables from group shots), new rows, Price TBD,
--    every one on Needs info.
-- 3. The Titanium single rolls OSS-9510, 9511, 9512 (the shop's list, "1 roll $" with no price): on view, Price TBD, no photo
--    (no photo of a roll exists; never the box's).
-- Parts 1-2: exactly the lines `catalog.py seed` writes for these SKUs (store/tools/catalog/live_allnow.py; test_catalog.py
-- TestAllNow checks they still match), each row's 'dropped' guard only while the row is on view; nothing outside these SKUs is
-- touched (no whole-supplier sweep, no import row). Run once, after every earlier file (each UPDATE writes img and
-- facts_known whole for its own row). Needs store/public/img/pc/bowl/, hookah/ and store/src/img-versions.json
-- deployed with the same commit.
-- The SKUs (S below; the rolls as named above):
{listing}
-- Rollback. First check nothing has been sold: SELECT COUNT(*) FROM order_items WHERE sku IN (S);
-- if that is not 0, do not delete: UPDATE products SET listed = 0, active = 0 WHERE sku IN (S).
-- Otherwise: DELETE FROM product_photos WHERE sku IN (S); DELETE FROM favourites WHERE sku IN (S);
--   DELETE FROM stock_alerts WHERE sku IN (S); DELETE FROM stock_moves WHERE sku IN (S);
--   DELETE FROM products WHERE sku IN (S) AND supplier_id IN ('shop-hookahs', 'shop-bowls');
-- The rolls: UPDATE products SET listed = 0 WHERE sku IN ('OSS-9510', 'OSS-9511', 'OSS-9512') AND supplier_id = 'charcoal-foil' AND active = 0;
"""


def tail() -> str:
    rolls = ", ".join(f"'{s}'" for s in ROLLS)
    return f"""-- the Titanium single rolls on view, Price TBD (they stay off sale until the shop prices them and switches them on)
UPDATE products SET listed = 1 WHERE sku IN ({rolls}) AND supplier_id = 'charcoal-foil' AND listed = 0 AND active = 0 AND price_cents = 0;
-- their details like the other single rolls': charcoal (pickup only), photo coming, brand, variant and box (the master's
-- facts); only where no photo status is set yet, the description and any other key kept
""" + "".join(
        f"UPDATE products SET details = json_set(CASE WHEN json_valid(details) THEN details ELSE '{{}}' END, '$.charcoal', json('true'), "
        f"'$.photo', 'coming', '$.brand', 'Titanium', '$.variant', 'single roll', '$.box_sku', '{box}'), "
        f"updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = '{sku}' AND supplier_id = 'charcoal-foil' "
        f"AND json_extract(CASE WHEN json_valid(details) THEN details ELSE '{{}}' END, '$.photo') IS NULL;\n"
        for sku, box in ROLL_BOX.items())


def sql() -> str:
    bowls, hk = bowl_skus(), hookah_skus()
    return (header(bowls + hk) + D.part("shop-bowls", bowls) + D.part("shop-hookahs", hk) + tail())


if __name__ == "__main__":
    OUT.write_text(sql(), encoding="utf-8", newline="\n")
    print("wrote", OUT.name, len(bowl_skus()), "bowls +", len(hookah_skus()), "hookah rows +", len(ROLLS), "rolls")
