# Catalogue master files (schema oss-catalog/1)

One master file per supplier is the only place product data is written by hand or by a tool:
`store/catalog/suppliers/<supplier>/master.json`. The shop's spreadsheet and the site database are both
generated from it. Nobody edits two copies. Plan: life/dijji/clients/one-stop-shop/PLAN-2026-11-24-real-inventory.md.

| File | What it is |
|---|---|
| `suppliers/ace/master.json` | Ace Hookah, from the October 2026 PDF (sha256 in `sources`) |
| `suppliers/charcoal-foil/master.json` | The shop's own charcoal and foil list, verified 2026-11-23, plus the owner's rulings |
| `suppliers/shop-hoses/master.json` | The shop's own hanging hoses (2026-11-27), from its shelf photos and recording captions (`tools/catalog/src_shop_hoses.py`; `catalog.py build --only shop-hoses`); photos via `photos_hoses.py`. Starbuzz length from the photo file name "Star buzz are 76.5 inches" (`LENGTH_FROM_PHOTO`) |
| `suppliers/shop-bowls/master.json` | The shop's own bowls (2026-11-27), from its photos of each bowl on a white sweep; only bowls with a brand printed on them, every name flagged to confirm (`tools/catalog/src_shop_bowls.py`; `catalog.py build --only shop`). Photos: cut off the sweep with rembg (BiRefNet `birefnet-general-lite`, on the laptop, outside the repo), framed by `frame_cutouts.py --kind bowl` (accessory framing, 580x560 in 720x900; `-l` 1440 only where the source carries it, `img_lw`), published by `photos_shop_bowls.py` |
| `tools/catalog/shop_photos.py` | The shop's own photos standing in for low-resolution or missing Ace catalogue photos (status `shop`, no label), framed by `frame_cutouts.py --kind hookah`, under `public/img/pc/shop/` |
| `suppliers/shisha/master.json` | Tobacco-free shisha, from `inventory-2026-11-23/shisha/catalogue.json` (all off until the lab certificates) |
| `suppliers/ace/photos.json` | Photo manifest: one entry per extracted image (page, xref, crop, sku, colour, scale, status) |
| `suppliers/ace/photo-overrides.json` | Decisions a person made on the contact sheets (gallery only, hand crop) |
| `registry.json` | Every SKU ever issued. Numbers are never changed or reused |
| `answers/` | Copies of every filled spreadsheet that was read back |
| `out/` | Generated: the spreadsheet, seed SQL (git-ignored, rebuild any time) |

## Provenance: every field is a cell

```json
"supplier_price_cents": {"v": 5000, "src": "pdf:ace-2026-10#p26:text '$50'"}
```

`v` is the value, `src` says where it came from. A cell with a value and no source fails validation.
Source prefixes: `pdf:<source>#p<page>` (catalogue page), `list:<source>#lines <n>` (the shop's list),
`photo:<file>` (measured from the photo), `rule:` (a written default, confirm), `intake:` (verification files),
`shop:` (the shop's own word: answers sheet, a ruling through Jamal, its own price list). `null` with a null
source means unknown, said out loud.

## Who owns what

| Owner | Fields | Written by |
|---|---|---|
| Supplier | name as printed (`supplier_ref`), supplier price, page, stamp, colour squares, photos, facts | `catalog.py build`, every run |
| Shop | its own price, display name, stock, on/off, confirmed colour name, in stock here, note | `catalog.py answers` (the Answers sheet) only |

A rebuild carries every shop cell (source starting `shop:`) across by SKU, including for items that leave the
catalogue (parked in `retired_shop` until they come back), so a new catalogue can only add, change supplier facts,
or retire. It never touches the shop's answers. `apply` and `seed` validate the master first and refuse a bad one.
A filled sheet made from an older master cannot overwrite answers recorded since (hidden `_about` sheet).

Rulings built in:
- Ace: the shop has its own prices. Ace's price is stored as `supplier_price_cents` only. The shelf price
  (`shop.price_cents`) starts empty and must have a `shop:` source. Every Ace item is off until the shop's price is set.
- Colour names come from the photos (`photo:` source, "human-confirm"), never from the colour squares. The squares
  only set the chip colour (`swatch_hex`).
- Charcoal: pickup or local delivery only, never shipped. Foil can ship; pack weight unknown. Stock starts at 10.
  Only the single rolls on the list are real rolls. Duplicates OSS-9137 and OSS-9159 are retired.

## Shape

```
{ schema, supplier {id, name, sku_block, credit}, sources [{id, kind, file, sha256, ...}], rulings [],
  families [ {
    family_id, page?, category?, supplier_ref, supplier_price_cents, price_basis, group?,
    stamp? {v: stamped|unclear|none, src, needs_shop, question, annotations[]},
    facts {includes_base, includes, height_cm, acrylic, weight_g, brand, count, size, fulfilment, ...},
    flags [plain sentences; "NEEDS SHOP: ..." become spreadsheet questions],
    variants [ { sku, key, swatch_hex?, colour?, label?, photo {img, status, src},
                 shop {price_cents, display_name, stock, active, colour_confirmed, in_stock_here, note} } ] } ],
  retired { sku: {...} }, shop_answers [ {file, sha256, read, fields_changed} ] }
```

Ace stamp status: `stamped`; `unclear` for page 16 (stamp has no position, invisible) and page 33 (a stroke, not a
tick); pages 26, 36 and 57 are `stamped` with `needs_shop` because a small second tick may limit it to one colour.
Ace group (Full size, Stem set, Compact and travel, Statement piece) is a written rule (`rule v1`), to confirm.

Photo status: `ready`; `CHECK` (enlarged past 1.25x: ask Ace for the original); `hand_crop` (products touch, needs a
drawn crop); `needs_original` (enlarged past 2x). Owner ruling 2026-11-24: `CHECK`, `needs_original` and `hand_crop` photos all go up as the main photo with "Photo to be upscaled"; `family_hero_only` (no photo of this colour, the family's main photo stands in); `none`;
`needs_store_photo` (charcoal and foil).
A `CHECK` or `needs_original` photo re-made from a 4x upscale and passed by a design review is listed in
`suppliers/<supplier>/upscaled.json` (method, source PDF sha256, sha256 of each published file, 1440 width): photos.py and
photos_acc.py then keep its files and give it `ready`. If its files or the PDF change, the scripts warn and flag it again;
its row's `img_lw` must then go back to NULL. First one: OSS-110026, 2026-11-27 (`catalog/live/upscaled-photos-2026-11-27.sql`).
A photo replaced by a sharper photo of the same product and colour found online (owner 2026-11-27: high quality web photos
are fair game; the brand's own product shots first) is listed in `suppliers/<supplier>/web-photos.json` (image and page URL,
site, who owns the image, source and product size, the Ace cut it stands for, sha256 of each published file): photos.py
(photos_acc.py for the accessories, from 2026-11-27) keeps its files and gives it the status recorded there (`ready`, or `CHECK` when even the web original is enlarged past
1.25x). The page URL goes to `photo.web_src` in the master and `facts_known.photo_src` in the row, so any photo can be swapped
later. First batch: 13 Ace photos, 2026-11-27 (`catalog/live/web-photos-2026-11-27.sql`).
The shop rows without a supplier photo pipeline (charcoal, foil, shisha: `OSS-9NNN`) record a web photo the same way in
`suppliers/charcoal-foil/web-photos.json` (or `shisha/`), with its page URL in `details.photo_src` (private: the feed allowlist
and the storefront drop it). Owner 2026-11-27: "if we can find a better photo of the product online we are going to use that
photo even if it's from another shop". Web sweep: `catalog/live/web-sweep-2026-11-27.sql`.

The shop photos are the truth (owner 2026-11-28: when a listing fact disagrees with the shop's own photo, the photo wins). A cell
read off the shop's photo carries the source `truth:<photo> ...`; `catlib.carry_truth` keeps it over any rebuild (family name,
supplier_ref and facts; a variant's label, colour, swatch_hex and shop cells), and a family's `truth_flags` ({drop, add}) is
applied to the rebuilt flags. Written by `tools/catalog/live_truth.py`, which also updates the writer's descriptions (a colour of
an Ace family may get its own line after the family's) and writes `catalog/live/truth-fixes-2026-11-28.sql`: each statement
guarded on the old value and on the shop never having saved that field in the back office (audit_log `product.info` /
`product.edit`), no uploaded photo (`photo_ver`) replaced, and a closing SELECT listing every field left as the shop wrote it.

## SKUs: OSS-SSNNNN

`SS` is the supplier block (10 Ace, 11 Ace accessories, 12 the shop's own hoses, 20 charcoal and foil, 30 shisha), `NNNN` a sequence. `registry.json` maps each
SKU to `(supplier, key)`: the key is what makes an item the same item next month (Ace: family id plus colour square,
for example `ace-tsar-molotov#5271ff`). Rules, enforced by `validate_registry` and the tests:
- an item keeps its number forever, including when it leaves and comes back;
- a retired number stays in the registry and is never issued again (block counters only go up);
- a number promised before its item went in (the Drive folder "One stop batch 2": C:\dev\oss-work\batch2\PLAN.csv, whose
  photos and audit files are named by it) is `pinned`: taken as given when the item goes in (`catlib.sku_for(pinned=)`),
  never by list order. The block counter moves past every promised number up front (`src_shop_hookahs.RESERVE_NEXT`), so
  an unpinned item can never be given one;
- the charcoal intake's earlier 4-digit numbers (OSS-9101, OSS-9501, ...) are kept as they are (`legacy`), because
  the site already uses them;
- the back office makes its own 4-digit numbers only (`admin.js` ignores 6-digit SKUs when counting).

## Database (migration 0005_catalog.sql)

New product columns: `family`, `variant_label`, `swatch_hex`, `supplier_id`, `supplier_ref`, `supplier_price_cents`
(private, never the shelf price), `availability` (counted, in_store_uncounted, special_order, dropped), `facts_known`
(JSON; null = unknown). New tables: `suppliers`, `catalog_imports` (one row per changing import, unique by master
hash). Triggers refuse to switch on a catalogue item whose shelf price is 0.

Supplier columns (`supplier_id, supplier_ref, supplier_price_cents, family, variant_label, swatch_hex, img, height_cm,
facts_known`) are refreshed by every import. Shop columns (`name, price_cents, stock, active, note, weight_g, box_id,
ship_class, category_id, sort, availability`) are written once, when the row is created, and never again. The only
exception: an item gone from the catalogue gets `availability = 'dropped'` (never deleted, never switched off).
A weight typed in the item editor (2026-11-27) is written to `weight_g` (whole grams) and marked `details.weighed = true`;
that makes it the item's known shipping weight (src/catalog.js `weightUnknown`), even when it equals an import placeholder.

### Live files that are never re-run (`catalog/live/`)

A whole-supplier seed ends with a sweep that marks every row of that supplier not on its own list `dropped`, and every seed's
UPDATE rewrites `img` and `facts_known` whole. Once the live database has these, running one again hides rows added since or
undoes later photo files, so they are never re-run:

- `shop-hookahs-2026-11-27.sql`, `hoses-2026-11-27.sql`, `missing-items-2026-11-27.sql`: sweeps.
- `shop-photos-2026-11-27.sql`: sweeps (a re-run after the full seed hid 39 rows: OSS-120032, 120033, 130029 to 130065).
  Enforced: every UPDATE in it (and its import record) waits on OSS-130029, which missing-items brings, so a second run is
  a no-op, unless missing-items' bowls have been rolled back (deleted).
- `drive2-2026-11-28.sql`: no sweep, but its UPDATE rewrites the Drive rows' photos and facts, undoing the hookah-clean, gen
  and special files. Rows a sweep hid come back with the one guarded statement in its header, never with the file.
- `batch3-2026-11-29.sql` is re-run only to add newly passed rows, and `hookah-gen-b3-2026-11-29.sql` (and any later photo
  file for those SKUs) is run again after it every time.

Their per-row `dropped` guards (drive2, batch3) only bring back a row still on view (`active` or `listed`): a row retired on
purpose is switched off as well as dropped (`drop-9116-2026-11-29.sql`) and stays retired.

## Commands (from the repo root)

```
python store/tools/catalog/catalog.py build                 # sources -> master files (+ registry)
python store/tools/catalog/photos.py --publish              # Ace photos -> store/public/img/pc/ace + manifest + sheets
python store/tools/catalog/catalog.py build                 # again, to pull photos and colour names in
python store/tools/catalog/catalog.py xlsx                  # out/OneStopShop-Catalogue.xlsx for the shop
python store/tools/catalog/catalog.py answers FILLED.xlsx   # the shop's Answers sheet -> shop cells (all or nothing)
python store/tools/catalog/catalog.py plan --db FILE.sqlite # added, changed, retired, price-review list
python store/tools/catalog/catalog.py apply --local --db FILE.sqlite [--shop-fill]
python store/tools/catalog/catalog.py seed                  # out/seed-<supplier>.sql for wrangler d1 execute
python store/tools/catalog/test_catalog.py                  # tests
```

How the shop's prices reach the site: the shop fills the Answers sheet; `answers` writes its prices into the master
with a `shop:answers <file> sha256:...` source; `plan` lists them on the price-review list; `apply --local --shop-fill`
(or the seed SQL path, then the back office) puts a price only into rows that have never had one, and turns an item on
only when the shop said "turn on". A price the shop has set in the back office is never overwritten.
