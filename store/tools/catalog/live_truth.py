"""The shop photos are the truth (owner, 2026-11-28): "the shop photos are the truth" for every product, and when a listing
fact disagrees with the shop photo, the photo wins. A sweep set each listing beside the shop's own photo
(C:\\dev\\oss-work\\truth\\MISMATCH.csv, one picture per SKU beside it); this applies the high-confidence fact fixes.

  python store/tools/catalog/live_truth.py            # masters + the writer's descriptions + catalog/live/truth-fixes-2026-11-28.sql

1. The catalogue masters: each corrected cell gets the source 'truth:<photo> ...', which catlib.carry_truth keeps over a
   rebuild (the list, the catalogue and the recording would otherwise bring the old fact back).
2. The writer's descriptions (inventory-2026-11-23/descriptions/descriptions.json, outside git) and catalog/out/descriptions.sql.
3. The live file, for a database that already holds the old facts: every statement guarded on the old value, so a field the
   shop has since changed in the back office is left as the shop wrote it (and listed by the file's last SELECT), and a second
   run changes nothing.
Names, descriptions and fields only: never a price, a stock count, an on/off switch, or anything the shop photo does not show.
Run twice: the second run changes nothing.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import catalog as K  # noqa: E402
import live_colourwording as W  # noqa: E402

OUT = C.CATALOG / "live" / "truth-fixes-2026-11-28.sql"
RULING = "owner 2026-11-28: the shop photos are the truth"
NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')"

T9125 = f"truth:IMG_0530 (box art shows cubes; reads '72 PIECES', 'POIDS NET 1KG - 2.2LB'); {RULING}"
TZAN = f"truth:IMG_0557, IMG_0548, IMG_0556 (the bag reads ZANOBIA HOSE / DISPOSABLE HOOKAH HOSE, no 'Ice'); {RULING}"
COLOUR_120003 = "Clear white with red handle"
T120003 = f"truth:IMG_0561 (the hose tube is clear white; red only on the handle and the bag); {RULING}"

# (supplier, family_id, sku or None, path inside the family (or the variant when sku is given), old value, new value, source)
MASTER = [
    ("charcoal-foil", "charcoal-oss-9125", None, ("supplier_ref",), "Cleopatra Charcoal, 72 tablets", "Cleopatra Charcoal Cubes, 72 pieces, 1 kg", T9125),
    ("charcoal-foil", "charcoal-oss-9125", None, ("facts", "shape"), "Tablet", "Cube", T9125),
    ("charcoal-foil", "charcoal-oss-9125", "OSS-9125", ("label",), "72 tablets", "72 pieces, 1 kg", T9125),
    ("charcoal-foil", "charcoal-oss-9125", "OSS-9125", ("shop", "display_name"), "Cleopatra Charcoal, 72 tablets", "Cleopatra Charcoal Cubes, 72 pieces, 1 kg", T9125),
    ("charcoal-foil", "charcoal-oss-9125", "OSS-9125", ("shop", "note"), "Box of 72 charcoal tablets. In-store pickup only.", "Box of 72 charcoal cubes, 1 kg. In-store pickup only.", T9125),
    ("shop-hoses", "hose-zanobia-disposable-ice-hose", None, ("name",), "Zanobia Disposable Ice Hose", "Zanobia Disposable Hose", TZAN),
    ("shop-hoses", "hose-khalil-maamoon-disposable-hose", "OSS-120003", ("colour",), "Red", COLOUR_120003, T120003),
    ("shop-hoses", "hose-khalil-maamoon-disposable-hose", "OSS-120003", ("swatch_hex",), "#c2262e", "#f3f1ea", T120003 + "; the chip draws the clear white tube"),
]
# Audit 2 (2026-11-29, C:\\dev\\oss-work\\audit2\\ISSUES.csv, one sheet per SKU beside it): the clear-cut fact fixes the owner's
# brief named, written to catalog/live/audit2-fixes-2026-11-29.sql (the 2026-11-28 file is already live and stays as it ran)
OUT2 = C.CATALOG / "live" / "audit2-fixes-2026-11-29.sql"
ACTION2 = "audit2-fixes-2026-11-29"
T9126 = f"truth:OSS-9126 box photo (box art shows cubes; reads '120 PIECES OF ART'); {RULING}"
MASTER2 = [
    ("charcoal-foil", "charcoal-oss-9126", None, ("supplier_ref",), "Coco Nara Charcoal, 120 tablets", "Coco Nara Charcoal Cubes, 120 pieces", T9126),
    ("charcoal-foil", "charcoal-oss-9126", None, ("facts", "shape"), "Tablet", "Cube", T9126),
    ("charcoal-foil", "charcoal-oss-9126", "OSS-9126", ("label",), "120 tablets", "120 pieces", T9126),
    ("charcoal-foil", "charcoal-oss-9126", "OSS-9126", ("shop", "display_name"), "Coco Nara Charcoal, 120 tablets", "Coco Nara Charcoal Cubes, 120 pieces", T9126),
    ("charcoal-foil", "charcoal-oss-9126", "OSS-9126", ("shop", "note"), "Box of 120 charcoal tablets. In-store pickup only.", "Box of 120 charcoal cubes. In-store pickup only.", T9126),
]
# OSS-9117 Sultana (owner approved 2026-11-30): the listing said 120 tablets, but the shop's own photo of the box prints
# '33MM x 100': the count becomes 100 (name, label, note, count fact, description), written to
# catalog/live/count-9117-2026-11-30.sql. Never the price or the stock.
OUT3 = C.CATALOG / "live" / "count-9117-2026-11-30.sql"
ACTION3 = "count-9117-2026-11-30"
T9117 = f"truth:OSS-9117 shop photo (the box prints '33MM x 100'); owner approved 2026-11-30: 100 tablets, not 120; {RULING}"
NAME_9117 = ("Sultana Charcoal Tablets, 120 tablets, 33 mm", "Sultana Charcoal Tablets, 100 tablets, 33 mm")
LABEL_9117 = ("120 tablets, 33 mm", "100 tablets, 33 mm")
MASTER3 = [
    ("charcoal-foil", "charcoal-oss-9117", None, ("supplier_ref",), *NAME_9117, T9117),
    ("charcoal-foil", "charcoal-oss-9117", None, ("facts", "count"), 120, 100, T9117),
    ("charcoal-foil", "charcoal-oss-9117", "OSS-9117", ("label",), *LABEL_9117, T9117),
    ("charcoal-foil", "charcoal-oss-9117", "OSS-9117", ("shop", "display_name"), *NAME_9117, T9117),
    ("charcoal-foil", "charcoal-oss-9117", "OSS-9117", ("shop", "note"), "Box of 120 charcoal tablets, 33 mm. In-store pickup only.", "Box of 100 charcoal tablets, 33 mm. In-store pickup only.", T9117),
]
# the family's flags: the answered question goes, what the photo settled is said, and what it raised is asked
# OSS-9116 was here (38 mm -> 33 mm); superseded 2026-11-29: the owner ruled there is no 38 mm box at all ("No there isn't a
# 38"), so the item is retired instead (src_charcoal.OWNER_DROPPED, catalog/live/drop-9116-2026-11-29.sql) and its rename is out
# (2026-11-30: the owner ruled the 38 mm box is real after all, so OSS-9116 is back as the 38 mm box, restore-9116-2026-11-30.sql;
# the 33 mm rename stays out)
FLAGS = {}
# the source each corrected cell had before (MASTER order), so a test can rebuild the master as earlier live files saw it
_L9125 = "list:oss-list-2026-11-23#lines 150, 154:text"
_IDN, _IDE = "shop:intake display name, verified (UNVERIFIED)", "shop:intake description"
WAS_SRC = [_L9125, _L9125, _L9125, _IDN, _IDE,
           "shop:recording 2026-11-25 caption 'Zanobia disposable ice hose 63 inch'", "photo:IMG_0561 (the shop's shelf photo)",
           "rule: chip colour for 'Red'"]
_L9126 = "list:oss-list-2026-11-23#lines 156, 158:text"
WAS_SRC2 = [_L9126, _L9126, _L9126, "shop:intake display name, verified (VERIFIED x3)", _IDE]
_L9117 = "list:oss-list-2026-11-23#lines 117, 120:text"
WAS_SRC3 = [_L9117, _L9117, _L9117, _IDN, _IDE]


def before_truth(m):
    """A master as it was before this file's corrections (for tests that check earlier live files against the masters)."""
    import copy
    m = copy.deepcopy(m)
    for (sup, fam, sku, path, old, new, src), was in zip(MASTER + MASTER2 + MASTER3, WAS_SRC + WAS_SRC2 + WAS_SRC3):
        if sup == m["supplier"]["id"]:
            _, o, k = cell_at(m, fam, sku, path)
            o[k] = C.cell(old, was)
    for (sup, fam), (drop, add) in FLAGS.items():
        if sup == m["supplier"]["id"]:
            f = next(f for f in m["families"] if f["family_id"] == fam)
            f.pop("truth_flags", None)
            f["flags"] = HEAD_FLAGS[(sup, fam)]
    return m


HEAD_FLAGS = {}

DESC_FILE = C.INTAKE / "descriptions" / "descriptions.json"
OLD_MOLOTOV = "A pale stem over a clear, tapered base. Six colour options are listed."
OLD_MAKLOUD = "Sculpted detail runs up the stem, over a patterned base, pictured with a wooden presentation box. Five colour options from Ace."
# sku: (description before, description now, the photo it was read from). A SKU of an Ace family gets its own line after the
# family's (descriptions_sql writes them in file order), so only that colour changes.
DESC = {
    "OSS-9125": ("Cleopatra charcoal in a box of 72 tablets. Ask us about the size at the counter and we'll show you the box.",
                 "Cleopatra charcoal cubes, 72 pieces in a 1 kg box. Ask us about the cube size at the counter and we'll show you the box.", "IMG_0530"),
    "OSS-9649": ("Guava from Laziz, a tropical fruit flavour in tobacco-free herbal molasses. Comes in a round 250 g tin.",
                 "Guava from Laziz, a tropical fruit flavour in tobacco-free herbal molasses. Comes in a clear 250 g plastic jar with a black screw lid.", "IMG_0506"),
    "OSS-100081": (OLD_MOLOTOV, "A bright metallic blue stem over a clear, tapered base. Six colour options are listed.", "IMG_0685"),
    "OSS-100084": (OLD_MOLOTOV, "A bright metallic green stem over a clear, tapered base. Six colour options are listed.", "IMG_0684"),
    "OSS-100266": (OLD_MAKLOUD, "A gold stem with a horned head sculpted on the shaft, over a plain smoky-grey glass base. MAKLAUD is marked on the tray and the collar.", "PXL_20261128_002516743"),
    "OSS-120003": (None, "A clear white disposable hose with a red handle, sealed in a red Khalil Maamoon bag.", "IMG_0561"),
}

# Laziz comes in a clear 250 g plastic jar with a black screw lid (the shop's photos, IMG_0506 and each pack photo): the word
# 'tin' goes, nothing else in the writer's text changes
LAZIZ_JAR = "the shop's Laziz jar photos (IMG_0506 and each flavour's pack photo)"
DESC2 = {
    "OSS-9126": ("Coco Nara charcoal, 120 pieces per box. One of our larger counts for people who go through coal quickly.",
                 "Coco Nara charcoal cubes, 120 pieces per box. One of our larger counts for people who go through coal quickly.", "OSS-9126 box photo"),
    "OSS-9641": ("Laziz Cherry, a sweet single-fruit flavour in tobacco-free herbal molasses. It comes in a round 250 g tin.",
                 "Laziz Cherry, a sweet single-fruit flavour in tobacco-free herbal molasses. It comes in a clear 250 g plastic jar with a black screw lid.", LAZIZ_JAR),
    "OSS-9642": ("Blackberry from Laziz's herbal range, tobacco-free. Packed in a 250 g tin.",
                 "Blackberry from Laziz's herbal range, tobacco-free. Packed in a clear 250 g plastic jar.", LAZIZ_JAR),
    "OSS-9643": ("Three Way Berries mixes three berry flavours into one Laziz herbal molasses. Tobacco-free, in a round 250 g tin.",
                 "Three Way Berries mixes three berry flavours into one Laziz herbal molasses. Tobacco-free, in a clear 250 g plastic jar.", LAZIZ_JAR),
    "OSS-9644": ("Laziz Mint, a straightforward mint in tobacco-free herbal molasses. The round tin holds 250 g.",
                 "Laziz Mint, a straightforward mint in tobacco-free herbal molasses. The clear plastic jar holds 250 g.", LAZIZ_JAR),
    "OSS-9645": ("Honeydew melon from Laziz, in the brand's tobacco-free herbal molasses. Sold in a 250 g tin.",
                 "Honeydew melon from Laziz, in the brand's tobacco-free herbal molasses. Sold in a clear 250 g plastic jar.", LAZIZ_JAR),
    "OSS-9646": ("Lemon Ice pairs lemon with a cool finish, from Laziz's tobacco-free herbal range. A 250 g round tin.",
                 "Lemon Ice pairs lemon with a cool finish, from Laziz's tobacco-free herbal range. A clear 250 g plastic jar.", LAZIZ_JAR),
    "OSS-9647": ("Margarita Lemon from Laziz, a cocktail-inspired citrus flavour. Tobacco-free herbal molasses in a 250 g tin.",
                 "Margarita Lemon from Laziz, a cocktail-inspired citrus flavour. Tobacco-free herbal molasses in a clear 250 g plastic jar.", LAZIZ_JAR),
    "OSS-9648": ("Laziz Vanilla, a soft, sweet single flavour in tobacco-free herbal molasses. The tin holds 250 g.",
                 "Laziz Vanilla, a soft, sweet single flavour in tobacco-free herbal molasses. The clear plastic jar holds 250 g.", LAZIZ_JAR),
    "OSS-9650": ("Grape with mint from Laziz, made as a tobacco-free herbal molasses. Packed in a 250 g tin.",
                 "Grape with mint from Laziz, made as a tobacco-free herbal molasses. Packed in a clear 250 g plastic jar.", LAZIZ_JAR),
}

# OSS-9117's count (the box prints '33MM x 100'); OSS-9509, its single roll, names the full box's count
PHOTO_9117 = "OSS-9117 shop photo, the box prints '33MM x 100' (owner approved 2026-11-30)"
DESC3 = {
    "OSS-9117": ("Sultana packs 120 tablets into this box, each 33 mm wide. Single rolls are available when you only need a handful.",
                 "Sultana packs 100 tablets into this box, each 33 mm wide. Single rolls are available when you only need a handful.", PHOTO_9117),
    "OSS-9509": ("Sultana 33 mm tablets, sold by the single roll. The full box holds 120 if you want more.",
                 "Sultana 33 mm tablets, sold by the single roll. The full box holds 100 if you want more.", PHOTO_9117),
}


def q(v):
    return K.q(v)


def cell_at(m, fam, sku, path):
    f = next(f for f in m["families"] if f["family_id"] == fam)
    o = next(v for v in f["variants"] if v["sku"] == sku) if sku else f
    for k in path[:-1]:
        o = o[k]
    return f, o, path[-1]


def masters():
    """Write the truth cells into the masters. Each cell must hold the old value (or already the new one with its truth source)."""
    changed = {}
    for sup, fam, sku, path, old, new, src in MASTER + MASTER2 + MASTER3:
        m = changed.get(sup) or C.load_master(sup)
        _, o, k = cell_at(m, fam, sku, path)
        if o[k]["v"] == new and o[k]["src"] == src:
            continue
        if o[k]["v"] not in (old, new):
            raise SystemExit(f"{sup} {fam} {sku or ''} {'.'.join(path)}: holds {o[k]['v']!r}, expected {old!r}: look before overwriting")
        o[k] = C.cell(new, src)
        changed[sup] = m
    for (sup, fam), (drop, add) in FLAGS.items():
        m = changed.get(sup) or C.load_master(sup)
        f = next(f for f in m["families"] if f["family_id"] == fam)
        kept = [x for x in f["flags"] if x not in drop]
        flags = kept + [x for x in add if x not in kept]
        tf = {"drop": list(drop), "add": list(add)}   # catlib.carry_truth applies it again after a rebuild
        if flags != f["flags"] or f.get("truth_flags") != tf:
            f["flags"], f["truth_flags"] = flags, tf
            changed[sup] = m
    reg = C.load_registry()
    for sup, m in changed.items():
        C.validate_master(m, reg)
        C.write_json(C.master_path(sup), m)
    return sorted(changed)


def descriptions(path=DESC_FILE):
    rows = json.loads(Path(path).read_text(encoding="utf-8"))
    by = {r["sku"]: r for r in rows}
    for sku, (old, new, photo) in {**DESC, **DESC2, **DESC3}.items():
        r = by.get(sku)
        if r is None:
            r = {"sku": sku, "category": "truth", "description": new}
            rows.append(r)
            by[sku] = r
        elif r["description"] not in (old, new, W.strip(new)):
            raise SystemExit(f"descriptions.json {sku}: the writer's text changed since the sweep ({r['description']!r}): look first")
        r["description"] = W.strip(new)   # its colour count stays out (live_colourwording.py, which keeps the text before under its own key)
        if W.strip(new) != new:
            r.setdefault(W.WAS, new)
        r["truth"] = f"photo:{photo} ({RULING})"
    text = json.dumps(rows, indent=2, ensure_ascii=False) + "\n"
    if Path(path).read_text(encoding="utf-8") != text:
        Path(path).write_text(text, encoding="utf-8", newline="\n")
    sql, n = K.descriptions_sql(path)
    (C.OUT / "descriptions.sql").write_text(sql, encoding="utf-8", newline="\n")
    return n


def js(col, key):   # a JSON field of a column that may be NULL or not JSON
    return f"json_extract(CASE WHEN json_valid({col}) THEN {col} ELSE '{{}}' END, '$.{key}')"


def jset(col, *kv):
    pairs = ", ".join(f"'$.{k}', {q(v)}" for k, v in zip(kv[::2], kv[1::2]))
    return f"{col} = json_set(CASE WHEN json_valid({col}) THEN {col} ELSE '{{}}' END, {pairs})"


def saved(sku, *keys):
    """The shop has saved one of these fields of this item in the back office (item editor: product.info, which logs only the
    fields it changed; full form: product.edit, which logs every field it sends back, changed or not). Either way the field is
    the shop's word now, even where it still reads the old value: this file leaves it and lists it."""
    has = " OR ".join(f"json_type(after, '$.{k}') IS NOT NULL" for k in keys)
    return (f"EXISTS (SELECT 1 FROM audit_log WHERE target = {q(sku)} AND action IN ('product.info', 'product.edit') "
            f"AND json_valid(after) AND ({has}))")


def upd(sku, sets, where, note="", shop=()):
    if shop:
        where += f" AND NOT {saved(sku, *shop)}"
    return f"UPDATE products SET {sets}, updated_at = {NOW} WHERE sku = {q(sku)} AND {where};" + (f"   -- {note}" if note else "")


def rename(sku, old, new):
    return [f"INSERT INTO audit_log (actor, action, target, before, after) SELECT 'owner-ruling', 'truth-fixes-2026-11-28', sku, json_object('name', name), json_object('name', {q(new)}) FROM products WHERE sku = {q(sku)} AND name = {q(old)} AND NOT {saved(sku, 'name')};",
            upd(sku, f"name = {q(new)}", f"name = {q(old)}", shop=("name",))]


NOTE_9125 = {"Box of 72 charcoal tablets": "Box of 72 charcoal cubes, 1 kg",
             "Box of 72 charcoal tablets. In-store pickup only.": "Box of 72 charcoal cubes, 1 kg. In-store pickup only."}
ZANOBIA = ("OSS-120017", "OSS-120018", "OSS-120019")
SKUS = ("OSS-9125", "OSS-9649", *ZANOBIA, "OSS-120003", "OSS-100081", "OSS-100084", "OSS-100266")
NO_SHOP_COLOUR = f"{js('details', 'colour')} IS NULL AND {js('details', 'colours')} IS NULL"


def statements():
    s = []
    s.append("-- OSS-9125 Cleopatra: cubes, 72 pieces, 1 kg, as printed on the box (IMG_0530)")
    s += rename("OSS-9125", "Cleopatra Charcoal, 72 tablets", "Cleopatra Charcoal Cubes, 72 pieces, 1 kg")
    for old, new in NOTE_9125.items():
        s.append(upd("OSS-9125", f"note = {q(new)}", f"note = {q(old)}", shop=("note",)))
    s.append(upd("OSS-9125", jset("details", "variant", "72 pieces, 1 kg"), f"json_valid(details) AND {js('details', 'variant')} = '72 tablets'"))
    s.append(upd("OSS-9125", jset("details", "shape", "Cube"), f"json_valid(details) AND {js('details', 'shape')} = 'Tablet'"))
    s.append(upd("OSS-9125", "supplier_ref = 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg'", "supplier_ref = 'Cleopatra Charcoal, 72 tablets'"))
    s.append(upd("OSS-9125", "variant_label = '72 pieces, 1 kg'", "variant_label = '72 tablets'"))
    s.append(upd("OSS-9125", jset("facts_known", "shape", "Cube"), f"json_valid(facts_known) AND {js('facts_known', 'shape')} = 'Tablet'"))
    s.append(upd("OSS-9125", jset("details", "description", DESC["OSS-9125"][1]), f"json_valid(details) AND {js('details', 'description')} = {q(DESC['OSS-9125'][0])}"))
    s.append("-- OSS-9649 Laziz Guava: a clear plastic jar with a black screw lid, not a round tin (IMG_0506)")
    s.append(upd("OSS-9649", jset("details", "description", DESC["OSS-9649"][1]), f"json_valid(details) AND {js('details', 'description')} = {q(DESC['OSS-9649'][0])}"))
    s.append("-- OSS-120017/18/19 Zanobia: the bag reads ZANOBIA HOSE / DISPOSABLE HOOKAH HOSE, no 'Ice' (IMG_0557, IMG_0548, IMG_0556)")
    for sku in ZANOBIA:
        s += rename(sku, "Zanobia Disposable Ice Hose", "Zanobia Disposable Hose")
    s.append("-- OSS-120003 Khalil Maamoon: the hose is clear white, red only on the handle and the bag (IMG_0561); not where the shop named its colours")
    s.append(upd("OSS-120003", f"variant_label = {q(COLOUR_120003)}, swatch_hex = '#f3f1ea'",
                 f"supplier_id = 'shop-hoses' AND variant_label = 'Red' AND swatch_hex IS '#c2262e' AND {NO_SHOP_COLOUR}"))
    s.append(upd("OSS-120003", jset("details", "description", DESC["OSS-120003"][1]),
                 f"(details IS NULL OR details = '' OR (json_valid(details) AND json_type(details) = 'object')) AND {js('details', 'description')} IS NULL AND {NO_SHOP_COLOUR}",
                 "a hose has no writer's description: this one only where none has been written since"))
    s.append("-- OSS-100081 / OSS-100084 Tsar Molotov: bright blue and bright green stems, not pale (IMG_0685, IMG_0684); this colour only")
    s.append("-- OSS-100266 Makloud: a plain smoky-grey glass base, MAKLAUD on the tray and collar, no box (PXL_20261128_002516743); this colour only")
    for sku in ("OSS-100081", "OSS-100084", "OSS-100266"):
        s.append(upd(sku, jset("details", "description", DESC[sku][1]), f"supplier_id = 'ace' AND json_valid(details) AND {js('details', 'description')} = {q(DESC[sku][0])}"))
    return s


def report_select():
    """The fields this file left alone: the shop changed them first or saved them in the back office (audit_log), or the
    photo was not one of the old ones. Read the list after a run; an empty result means every fix landed."""
    d = js("details", "description")
    checks = [
        ("OSS-9125", "name", f"(name IS NOT 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg' OR {saved('OSS-9125', 'name')})"),
        ("OSS-9125", "note", f"(note NOT IN ({', '.join(q(x) for x in NOTE_9125.values())}) OR {saved('OSS-9125', 'note')})"),
        ("OSS-9125", "description", f"{d} IS NOT {q(DESC['OSS-9125'][1])}"),
        ("OSS-9649", "description", f"{d} IS NOT {q(DESC['OSS-9649'][1])}"),
        *[(sku, "name", f"(name IS NOT 'Zanobia Disposable Hose' OR {saved(sku, 'name')})") for sku in ZANOBIA],
        ("OSS-120003", "colour", f"(variant_label IS NOT {q(COLOUR_120003)} OR NOT ({NO_SHOP_COLOUR}))"),
        ("OSS-120003", "description", f"{d} IS NOT {q(DESC['OSS-120003'][1])}"),
        *[(sku, "description", f"{d} IS NOT {q(DESC[sku][1])}") for sku in ("OSS-100081", "OSS-100084", "OSS-100266")],
    ]
    # one plain SELECT (D1 refuses a compound SELECT of this many terms): a row per item, naming the fields left on it
    cases = " || ".join(f"CASE WHEN sku = {q(sku)} AND {cond} THEN {q(field + ' ')} ELSE '' END" for sku, field, cond in checks)
    skus = ", ".join(q(x) for x in dict.fromkeys(c[0] for c in checks))
    return (f"SELECT sku, trim(fields) AS fields_left_alone FROM (SELECT sku, {cases} AS fields FROM products WHERE sku IN ({skus})) "
            "WHERE fields <> '' ORDER BY sku;")


HEADER = """-- The shop photos are the truth (owner 2026-11-28: "the shop photos are the truth" for all products; when a listing fact
-- disagrees with the shop photo, the photo wins). The rows of the sweep (C:\\dev\\oss-work\\truth\\MISMATCH.csv, one picture per
-- SKU beside it) that the owner's brief of 2026-11-28 named to apply, written by store/tools/catalog/live_truth.py, which also
-- writes the same facts into the catalogue masters (source 'truth:<photo>', kept over a rebuild by catlib.carry_truth) and the
-- writer's descriptions. The sweep marked some of these medium (9125 shape, 120003 colour, 120017-19 name, 100081/84 and
-- 100266 descriptions); each was checked against its picture and the brief names it.
--   OSS-9116    Superseded 2026-11-29, taken out of this file: the owner ruled there is no 38 mm Zanobia box ("No there
--               isn't a 38"), so OSS-9116 is retired (catalog/live/drop-9116-2026-11-29.sql), not renamed to 33 mm.
--   OSS-9125    Cleopatra: tablets -> cubes, '72 tablets' -> '72 pieces, 1 kg' (as printed on the box, IMG_0530): name, note,
--               label, shape fact (the Shape filter), description. The shipping weight (weight_g) is not touched.
--   OSS-9649    Laziz Guava: 'round 250 g tin' -> a clear 250 g plastic jar with a black screw lid (IMG_0506): description.
--   OSS-120017, 120018, 120019  'Zanobia Disposable Ice Hose' -> 'Zanobia Disposable Hose' (the bag has no 'Ice'): name.
--   OSS-120003  Khalil Maamoon: colour 'Red' -> 'Clear white with red handle', chip white (IMG_0561), and a description.
--   OSS-100081, OSS-100084  Tsar Molotov: 'pale stem' -> bright metallic blue / green stem: this colour's description only.
--   OSS-100266  Makloud: a plain smoky-grey glass base, MAKLAUD on the tray and collar, no wooden box: this colour's
--               description only (its photo is still Ace's catalogue picture: not changed here).
-- Left for the owner (low confidence): OSS-9661..9664 tin or tub, OSS-140013 colour, OSS-140073 colour, OSS-120025 spelling.
-- Not changed: OSS-140049 (owner ruled its base clear glass); OSS-100114's colour (the brief: only if the sweep was sure, and
-- it marked that row medium).
-- Names, descriptions and fields only. Never a price, a stock count, an on/off switch or a fact the shop photo does not show.
-- The back office: the item editor (product.info, logs the fields it changed) and the full form (product.edit, logs every
-- field it sends) write name, note, details.colour/colours, details.length and weight_g, and a photo upload sets photo_ver.
-- Every UPDATE holds only while the field still has the old value AND the shop has never saved that field in the back office
-- (audit_log), and the photo only where no photo was uploaded: so the shop's word always stands. The SELECT at the end lists
-- each field left alone ("fields_left_alone"; empty = every fix landed). The shop's saves on these items:
--   SELECT target, action, actor, after, at FROM audit_log WHERE action IN ('product.info', 'product.edit') AND target IN (%s);
-- Safe to run twice: every statement is guarded, so a second run changes nothing (each audit_log line fires with its change only).
--
-- Rollback (unguarded: run only to undo this file; updated_at moves on):
%s
"""


def rollback():
    r = []
    r.append("UPDATE products SET name = 'Cleopatra Charcoal, 72 tablets', note = replace(note, 'charcoal cubes, 1 kg', 'charcoal tablets'), supplier_ref = 'Cleopatra Charcoal, 72 tablets', variant_label = '72 tablets', details = json_set(details, '$.variant', '72 tablets', '$.shape', 'Tablet', '$.description', " + q(DESC["OSS-9125"][0]) + "), facts_known = json_set(facts_known, '$.shape', 'Tablet') WHERE sku = 'OSS-9125' AND name = 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg';")
    r.append("UPDATE products SET details = json_set(details, '$.description', " + q(DESC["OSS-9649"][0]) + ") WHERE sku = 'OSS-9649' AND json_extract(details, '$.description') = " + q(DESC["OSS-9649"][1]) + ";")
    r.append("UPDATE products SET name = 'Zanobia Disposable Ice Hose' WHERE sku IN ('OSS-120017', 'OSS-120018', 'OSS-120019') AND name = 'Zanobia Disposable Hose';")
    r.append(f"UPDATE products SET variant_label = 'Red', swatch_hex = '#c2262e', details = json_remove(details, '$.description') WHERE sku = 'OSS-120003' AND variant_label = {q(COLOUR_120003)};")
    for sku in ("OSS-100081", "OSS-100084", "OSS-100266"):
        r.append(f"UPDATE products SET details = json_set(details, '$.description', {q(DESC[sku][0])}) WHERE sku = {q(sku)} AND json_extract(details, '$.description') = {q(DESC[sku][1])};")
    return "\n".join("--   " + x for x in r)


def live_sql():
    head = HEADER % (", ".join(q(s) for s in SKUS), rollback())
    return head + "\n".join(statements()) + "\n-- Fields left alone: the shop's word (empty: every fix landed)\n" + report_select() + "\n"


NOTE_9126 = {"Box of 120 charcoal tablets": "Box of 120 charcoal cubes",
             "Box of 120 charcoal tablets. In-store pickup only.": "Box of 120 charcoal cubes. In-store pickup only."}
NAME_9126 = ("Coco Nara Charcoal, 120 tablets", "Coco Nara Charcoal Cubes, 120 pieces")


def statements2():
    s = ["-- OSS-9126 Coco Nara: cubes, '120 PIECES' as printed on the box (the box photo shows three cubes)"]
    s += [x.replace("'truth-fixes-2026-11-28'", q(ACTION2)) for x in rename("OSS-9126", *NAME_9126)]
    for old, new in NOTE_9126.items():
        s.append(upd("OSS-9126", f"note = {q(new)}", f"note = {q(old)}", shop=("note",)))
    s.append(upd("OSS-9126", jset("details", "variant", "120 pieces"), f"json_valid(details) AND {js('details', 'variant')} = '120 tablets'"))
    s.append(upd("OSS-9126", jset("details", "shape", "Cube"), f"json_valid(details) AND {js('details', 'shape')} = 'Tablet'"))
    s.append(upd("OSS-9126", f"supplier_ref = {q(NAME_9126[1])}", f"supplier_ref = {q(NAME_9126[0])}"))
    s.append(upd("OSS-9126", "variant_label = '120 pieces'", "variant_label = '120 tablets'"))
    s.append(upd("OSS-9126", jset("facts_known", "shape", "Cube"), f"json_valid(facts_known) AND {js('facts_known', 'shape')} = 'Tablet'"))
    s.append("-- Descriptions: OSS-9126 says cubes; Laziz OSS-9641..9648 and 9650 come in a clear plastic jar, not a tin (the wording only)")
    for sku in DESC2:
        s.append(upd(sku, jset("details", "description", DESC2[sku][1]), f"json_valid(details) AND {js('details', 'description')} = {q(DESC2[sku][0])}"))
    return s


def report_select2():
    d = js("details", "description")
    checks = [
        ("OSS-9126", "name", f"(name IS NOT {q(NAME_9126[1])} OR {saved('OSS-9126', 'name')})"),
        ("OSS-9126", "note", f"(note NOT IN ({', '.join(q(x) for x in NOTE_9126.values())}) OR {saved('OSS-9126', 'note')})"),
        ("OSS-9126", "shape", f"({js('details', 'shape')} IS NOT 'Cube' OR {js('facts_known', 'shape')} IS NOT 'Cube')"),
        ("OSS-9126", "label", f"(variant_label IS NOT '120 pieces' OR {js('details', 'variant')} IS NOT '120 pieces' OR supplier_ref IS NOT {q(NAME_9126[1])})"),
        *[(sku, "description", f"{d} IS NOT {q(DESC2[sku][1])}") for sku in DESC2],
    ]
    cases = " || ".join(f"CASE WHEN sku = {q(sku)} AND {cond} THEN {q(field + ' ')} ELSE '' END" for sku, field, cond in checks)
    skus = ", ".join(q(x) for x in dict.fromkeys(c[0] for c in checks))
    return (f"SELECT sku, trim(fields) AS fields_left_alone FROM (SELECT sku, {cases} AS fields FROM products WHERE sku IN ({skus})) "
            "WHERE fields <> '' ORDER BY sku;")


HEADER2 = """-- Audit 2 (2026-11-29): the clear-cut fact fixes from the site-wide inaccuracy audit (C:\\dev\\oss-work\\audit2\\ISSUES.csv, one
-- sheet per SKU beside it). Owner's rules: the shop's own photos are the truth, 1:1 products, no false advertising, never a
-- price or a stock count, never an invented fact. Written by store/tools/catalog/live_truth.py, which also writes the same
-- facts into the charcoal master (source 'truth:...', kept over a rebuild by catlib.carry_truth) and the writer's descriptions.
--   OSS-9126    Coco Nara: the box shows cubes and reads '120 PIECES': name 'Coco Nara Charcoal Cubes, 120 pieces', note,
--               label, shape Cube (the Shape filter), and the description says cubes. Same pattern as OSS-9125
--               (truth-fixes-2026-11-28.sql).
--   OSS-9641..9648, 9650  Laziz: 'tin' -> a clear 250 g plastic jar (as OSS-9649 already says): the description's wording only.
-- Not here (asked of the owner): OSS-9661..9664 tin or tub, and every other audit row the brief left out.
-- Names, descriptions and fields only: never a price, a stock count or an on/off switch. Every UPDATE holds only while the
-- field still has the old value, and a name or note only while the shop has never saved that field in the back office
-- (audit_log): the shop's word always stands. The SELECT at the end lists each field left alone ("fields_left_alone";
-- empty = every fix landed). Safe to run twice: a second run changes nothing.
--
-- Rollback (unguarded: run only to undo this file; updated_at moves on):
%s
"""


def rollback2():
    r = [f"UPDATE products SET name = {q(NAME_9126[0])}, note = replace(note, 'charcoal cubes', 'charcoal tablets'), supplier_ref = {q(NAME_9126[0])}, variant_label = '120 tablets', details = json_set(details, '$.variant', '120 tablets', '$.shape', 'Tablet'), facts_known = json_set(facts_known, '$.shape', 'Tablet') WHERE sku = 'OSS-9126' AND name = {q(NAME_9126[1])};"]
    for sku in DESC2:
        r.append(f"UPDATE products SET details = json_set(details, '$.description', {q(DESC2[sku][0])}) WHERE sku = {q(sku)} AND json_extract(details, '$.description') = {q(DESC2[sku][1])};")
    return "\n".join("--   " + x for x in r)


def live_sql2():
    return HEADER2 % rollback2() + "\n".join(statements2()) + "\n-- Fields left alone: the shop's word (empty: every fix landed)\n" + report_select2() + "\n"


NOTE_9117 = {"Box of 120 charcoal tablets, 33 mm": "Box of 100 charcoal tablets, 33 mm",
             "Box of 120 charcoal tablets, 33 mm. In-store pickup only.": "Box of 100 charcoal tablets, 33 mm. In-store pickup only."}


def statements3():
    s = ["-- OSS-9117 Sultana: the box prints '33MM x 100' (the shop's own photo): 120 -> 100 tablets"]
    s += [x.replace("'truth-fixes-2026-11-28'", q(ACTION3)) for x in rename("OSS-9117", *NAME_9117)]
    for old, new in NOTE_9117.items():
        s.append(upd("OSS-9117", f"note = {q(new)}", f"note = {q(old)}", shop=("note",)))
    s.append(upd("OSS-9117", jset("details", "variant", LABEL_9117[1]), f"json_valid(details) AND {js('details', 'variant')} = {q(LABEL_9117[0])}"))
    s.append(upd("OSS-9117", f"supplier_ref = {q(NAME_9117[1])}", f"supplier_ref = {q(NAME_9117[0])}"))
    s.append(upd("OSS-9117", f"variant_label = {q(LABEL_9117[1])}", f"variant_label = {q(LABEL_9117[0])}"))
    s.append(upd("OSS-9117", jset("facts_known", "count", 100), f"json_valid(facts_known) AND {js('facts_known', 'count')} = 120"))
    s.append("-- Descriptions: OSS-9117 says 100 tablets; OSS-9509 (its single roll) says the full box holds 100")
    for sku in DESC3:
        s.append(upd(sku, jset("details", "description", DESC3[sku][1]), f"json_valid(details) AND {js('details', 'description')} = {q(DESC3[sku][0])}"))
    return s


def report_select3():
    d = js("details", "description")
    checks = [
        ("OSS-9117", "name", f"(name IS NOT {q(NAME_9117[1])} OR {saved('OSS-9117', 'name')})"),
        ("OSS-9117", "note", f"(note NOT IN ({', '.join(q(x) for x in NOTE_9117.values())}) OR {saved('OSS-9117', 'note')})"),
        ("OSS-9117", "label", f"(variant_label IS NOT {q(LABEL_9117[1])} OR {js('details', 'variant')} IS NOT {q(LABEL_9117[1])} OR supplier_ref IS NOT {q(NAME_9117[1])})"),
        ("OSS-9117", "count", f"{js('facts_known', 'count')} IS NOT 100"),
        *[(sku, "description", f"{d} IS NOT {q(DESC3[sku][1])}") for sku in DESC3],
    ]
    cases = " || ".join(f"CASE WHEN sku = {q(sku)} AND {cond} THEN {q(field + ' ')} ELSE '' END" for sku, field, cond in checks)
    skus = ", ".join(q(x) for x in dict.fromkeys(c[0] for c in checks))
    return (f"SELECT sku, trim(fields) AS fields_left_alone FROM (SELECT sku, {cases} AS fields FROM products WHERE sku IN ({skus})) "
            "WHERE fields <> '' ORDER BY sku;")


HEADER3 = """-- OSS-9117 Sultana count (owner approved 2026-11-30): the listing said 'Sultana Charcoal Tablets, 120 tablets, 33 mm', but
-- the shop's own photo of the box prints '33MM x 100'. The shop photos are the truth (owner 2026-11-28), so the count is 100:
-- name 'Sultana Charcoal Tablets, 100 tablets, 33 mm', note, label (variant), the count fact (facts_known.count), and the
-- descriptions of the box and of its single roll OSS-9509 ("The full box holds 100"). Written by
-- store/tools/catalog/live_truth.py, which also writes the same facts into the charcoal master (source 'truth:...', kept over
-- a rebuild by catlib.carry_truth) and the writer's descriptions. Same pattern as OSS-9126 (audit2-fixes-2026-11-29.sql).
-- Names, descriptions and fields only: never a price, a stock count or an on/off switch. Every UPDATE holds only while the
-- field still has the old value, and a name or note only while the shop has never saved that field in the back office
-- (audit_log): the shop's word always stands. The SELECT at the end lists each field left alone ("fields_left_alone";
-- empty = every fix landed). Safe to run twice: a second run changes nothing (the audit_log line fires with its change only).
--
-- Rollback (unguarded: run only to undo this file; updated_at moves on):
%s
"""


def rollback3():
    r = [f"UPDATE products SET name = {q(NAME_9117[0])}, note = replace(note, 'Box of 100 ', 'Box of 120 '), supplier_ref = {q(NAME_9117[0])}, variant_label = {q(LABEL_9117[0])}, details = json_set(details, '$.variant', {q(LABEL_9117[0])}), facts_known = json_set(facts_known, '$.count', 120) WHERE sku = 'OSS-9117' AND name = {q(NAME_9117[1])};"]
    for sku in DESC3:
        r.append(f"UPDATE products SET details = json_set(details, '$.description', {q(DESC3[sku][0])}) WHERE sku = {q(sku)} AND json_extract(details, '$.description') = {q(DESC3[sku][1])};")
    return "\n".join("--   " + x for x in r)


def live_sql3():
    return HEADER3 % rollback3() + "\n".join(statements3()) + "\n-- Fields left alone: the shop's word (empty: every fix landed)\n" + report_select3() + "\n"


def main():
    sup = masters()
    n = descriptions()
    OUT.write_text(live_sql(), encoding="utf-8", newline="\n")
    OUT2.write_text(live_sql2(), encoding="utf-8", newline="\n")
    OUT3.write_text(live_sql3(), encoding="utf-8", newline="\n")
    print(f"masters changed: {sup or 'none (already done)'}; descriptions.sql: {n} descriptions; wrote {OUT}, {OUT2} and {OUT3}")


if __name__ == "__main__":
    main()
