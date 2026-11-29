"""Write store/catalog/live/hose-gen-2026-11-28.sql: hoses whose photo is a generated studio render (owner 2026-11-28), on the
drawn bag. Every SKU is approved and untagged (gen_sql.py's line); the counter-shot hoses that had no photo
(src_shop_hoses.GENERATED) also get their img, facts_known.photo 'own' and the stock-check note's photo clause.
usage: python gen_sql_gen.py OUT.sql OSS-120016 OSS-120032 ...   (values from store/catalog/suppliers/shop-hoses/master.json)"""
import json, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import catlib as C  # noqa: E402
import catalog as K  # noqa: E402
import src_shop_hoses as S  # noqa: E402

OLD = {"Star_buzz_are_76.5_inches": "no photo of its own yet (in that photo it lies in a group, cut off at the edge)",
       "IMG_20261125_213739_415": "no photo of its own yet"}
NEW = "its photo is a generated studio version made from that counter photo"
D = "CASE WHEN json_valid(details) THEN details ELSE '{}' END"
F = "CASE WHEN json_valid(facts_known) THEN facts_known ELSE '{}' END"
NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')"


def photo_rows(skus):
    m = C.load_master("shop-hoses")
    rows = {r["sku"]: r for r in K.desired_rows("shop-hoses", m)}
    out = []
    for _, v in C.iter_variants(m):
        if v["sku"] in skus and any(f"photo:{p} " in (v["photo"]["src"] or "") for p in S.GENERATED):
            p = next(p for p in S.GENERATED if f"photo:{p} " in v["photo"]["src"])
            out.append((v["sku"], rows[v["sku"]]["sup"]["img"], OLD[p]))
    return out


def lines(skus):
    q = K.q
    up, rb = [], []
    for sku, img, old in photo_rows(skus):
        cw = f"replace(json_extract({F}, '$.confirm_why'), {q(old)}, {q(NEW)})"
        fk = f"json_remove(CASE WHEN json_extract({F}, '$.confirm_why') IS NULL THEN json_set({F}, '$.photo', 'own') ELSE json_set({F}, '$.photo', 'own', '$.confirm_why', {cw}) END, '$.photo_label')"
        up.append(f"UPDATE products SET img = {q(img)}, facts_known = {fk}, details = json_set({D}, '$.photo', 'approved'), updated_at = {NOW} "
                  f"WHERE sku = {q(sku)} AND supplier_id = 'shop-hoses' AND (img IS NULL OR img = '' OR img = {q(img)}) "
                  f"AND (details IS NULL OR details = '' OR (json_valid(details) AND json_type(details) = 'object')) "
                  f"AND (img IS NOT {q(img)} OR json_extract({F}, '$.photo') IS NOT 'own' OR json_type({F}, '$.photo_label') IS NOT NULL "
                  f"OR instr(ifnull(json_extract({F}, '$.confirm_why'), ''), {q(old)}) > 0 OR json_extract({D}, '$.photo') IS NOT 'approved');")
        rb.append(f"--   UPDATE products SET img = '', facts_known = CASE WHEN json_extract({F}, '$.confirm_why') IS NULL THEN json_set({F}, '$.photo', 'none') "
                  f"ELSE json_set({F}, '$.photo', 'none', '$.confirm_why', replace(json_extract({F}, '$.confirm_why'), {q(NEW)}, {q(old)})) END, "
                  f"details = json_remove({D}, '$.photo'), updated_at = {NOW} WHERE sku = {q(sku)} AND supplier_id = 'shop-hoses' AND img = {q(img)};")
    return up, rb


if __name__ == "__main__":
    out, skus = sys.argv[1], sys.argv[2:]
    subprocess.run([sys.executable, str(HERE / "gen_sql.py"), out] + skus, check=True)
    text = Path(out).read_text(encoding="utf-8")
    text = text.replace("-- The shop's hoses on the drawn clear bag (owner, 2026-11-27, on the samples: \"That's so much better\"). Each hose and its\n"
                        "-- printed card or bag print is cut out of the shop's photo and laid in one drawn clear bag",
                        "-- Hoses whose photo is a studio render made by image generation from the shop's own photo (owner, 2026-11-28; the counter\n"
                        "-- shots may be the source of such a render, never a photo themselves: inventory-2026-11-23/DECISIONS.md), on the drawn clear\n"
                        "-- bag. The hose and its printed card are cut out of the render (hose_drawnbag/gencut.py, cfg.d/<SKU>.json) and laid in the\n"
                        "-- one drawn clear bag (owner, 2026-11-27: \"That's so much better\")")
    text = text.replace("No other key and no other column moves", "Apart from the photo lines at the end (below), no other key and no other column moves")
    up, rb = lines(set(skus))
    if up:
        head, body = text.rsplit("\nUPDATE products SET details", 1)
        n = ", ".join(s for s, _, _ in photo_rows(set(skus)))
        head += ("\n-- " + n + " had no photo (\"Photo coming soon\"): the lines after the approve line set img to the new file, facts_known.photo 'own'\n"
                 "-- and the stock-check note's \"no photo of its own yet\" clause to say the photo is a generated studio version; guarded on an empty\n"
                 "-- img (a photo the shop uploads is never overwritten), safe twice. Their rollback (puts the empty photo back):\n" + "\n".join(rb))
        text = head + "\nUPDATE products SET details" + body + "\n".join(up) + "\n"
    Path(out).write_text(text, encoding="utf-8", newline="\n")
    print(out, len(skus), "approved,", len(up), "given their photo")
