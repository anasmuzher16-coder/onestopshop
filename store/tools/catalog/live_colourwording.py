"""Colour wording out of the descriptions (owner, 2026-11-30 follow-up): every colour is its own listing now (the storefront
shows no colour switcher, no colour name and no colour list), so a description that says how many colours there are ("Five
colour options from Ace.", "Ace lists six colours.", "Ace's page shows it in several metal tones.", "Ask us which finishes
are in the shop.") is no longer true of the listing it sits on. Those sentences go; the rest of each description stays word
for word. Where the colour count is only the tail of a sentence that says something else ("It stands on a round foot, in three
colour options."), only that tail goes ("It stands on a round foot."). Words that describe the piece itself ("a coloured stem",
"a colour remote for its lights") are not about the listing's colours and stay.

  python store/tools/catalog/live_colourwording.py   # the writer's descriptions + catalog/out/descriptions.sql + the live file

1. The writer's descriptions (inventory-2026-11-23/descriptions/descriptions.json, outside git; backed up before the first run
   to C:\\dev\\oss-work\\colourwording\\): each changed row keeps its old text under "before_colourwording", so the live file can
   be written again from the same data, and catalog/out/descriptions.sql (a rebuild writes the new text).
2. The live file catalog/live/colourwording-2026-12-03.sql, for a database that still holds the old text: each UPDATE changes
   a description only while it still holds the exact old text, only on the SKUs that text was written to, and never where the
   shop has saved a description in the back office (audit_log). Descriptions only: never a price, a stock count, a note or an
   on/off switch. Run twice: the second run changes nothing.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catlib as C  # noqa: E402
import catalog as K  # noqa: E402

OUT = C.CATALOG / "live" / "colourwording-2026-12-03.sql"
DESC_FILE = C.INTAKE / "descriptions" / "descriptions.json"
WAS = "before_colourwording"
NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')"

N = r"(?:One|Two|Three|Four|Five|Six)"
n = N.lower()
# whole sentences that only count or invite a choice of colours (each matched exactly, start to end)
SENTENCES = [rf"{N} colour options?\.", rf"{N} colour options? from Ace\.", rf"{N} colour options? listed\.",
             rf"{N} colour options? in the catalogue\.", rf"{N} colour options? in Ace's catalogue\.", rf"{N} colours from Ace\.",
             rf"{N} colours are offered\.", rf"{N} colour options are listed\.",
             rf"Ace (?:lists|offers|shows|makes) {n} colour options?\.", rf"Ace (?:lists|offers) {n} colours\.",
             rf"Ace (?:offers|shows|makes) it in {n} colour options?\.", rf"It comes in {n} colour options?\.",
             r"Ace's page shows it in several metal tones\.", r"Ask us which finishes are in the shop\."]
SENTENCE_RE = re.compile("^(?:" + "|".join(SENTENCES) + ")$")
# the tail of a sentence that says something else first: only the tail goes
TAIL_RE = re.compile(rf", (?:listed by Ace )?in {n} colour options?\.$")
# what must never be left after the strip (a safety net for wording the rules above do not name)
LEFT_RE = re.compile(r"colour options?|colours (?:from|are offered)|(?:lists|offers|in) (?:one|two|three|four|five|six|several) "
                     r"colou?rs|several metal tones|which finishes|choose (?:your|a|the) colou?r|available in (?:\w+ )?colou?rs", re.I)
SPLIT = re.compile(r"(?<=[.!?]) (?=\S)")
# the made-up samples (OSS-1xxx to 5xxx) are off the shop for good (samples-off-2026-11-24.sql) and are not colour siblings:
# their wording ("offered in three colours") is left as the writer gave it
SAMPLE_RE = re.compile(r"^OSS-[1-5]\d{3}$")


def strip(text: str) -> str:
    """The description without its colour-count wording; the same string when there is none."""
    if not text:
        return text
    parts = SPLIT.split(text)
    if " ".join(parts) != text:   # spacing the split cannot give back: leave it for a person
        return text
    kept = [TAIL_RE.sub(".", s) for s in parts if not SENTENCE_RE.match(s)]
    if not kept:
        raise ValueError(f"nothing would be left of {text!r}")
    out = " ".join(kept)
    return text if out == text else out


def removed(old: str, new: str) -> str:
    """What came out, for the change list: the whole sentences, or the tail of one."""
    o, w = SPLIT.split(old), set(SPLIT.split(new))
    gone = [s for s in o if s not in w]
    return " | ".join(gone)


def descriptions(path=DESC_FILE):
    """Strip the writer's descriptions (each changed row keeps its old text) and write catalog/out/descriptions.sql."""
    p = Path(path)
    raw = p.read_text(encoding="utf-8")
    rows = json.loads(raw)
    for r in rows:
        d = r.get("description") or ""
        new = strip(d)
        if new != d:
            r.setdefault(WAS, d)
            r["description"] = new
        if LEFT_RE.search(r.get("description") or "") and not SAMPLE_RE.match(str(r.get("sku"))):
            raise SystemExit(f"descriptions.json {r.get('sku')}: colour wording the rules do not cover: {r['description']!r}")
    text = json.dumps(rows, indent=2, ensure_ascii=False) + "\n"
    if raw != text:
        p.write_text(text, encoding="utf-8", newline="\n")
    sql, count = K.descriptions_sql(p)
    (C.OUT / "descriptions.sql").write_text(sql, encoding="utf-8", newline="\n")
    return rows, count


def changes(rows):
    """(skus, old, new) per changed text, in file order: an Ace family row covers every colour SKU it lists; a SKU's own row
    (a colour whose text was corrected on its own, live_truth.py) covers that SKU."""
    out = []
    for r in rows:
        if WAS not in r:
            continue
        sku = str(r["sku"])
        skus = list(r.get("variant_skus") or []) if sku.startswith("ace-") else [sku]
        if not skus:
            raise SystemExit(f"descriptions.json {sku}: a family row with no SKUs listed")
        out.append((skus, r[WAS], r["description"]))
    return out


def q(v):
    return K.q(v)


D = "json_extract(CASE WHEN json_valid(details) THEN details ELSE '{}' END, '$.description')"
# The shop's own description: a back-office save that wrote a description, or a details save whose description differs from the
# one before it. The full form (product.edit) logs details whenever a colour name or a cologne field is saved, but it keeps the
# description as it was (src/admin.js), so such a save alone is not the shop's word on the description.
_DD = "json_extract(CASE WHEN json_valid(json_extract(a.{0}, '$.details')) THEN json_extract(a.{0}, '$.details') ELSE '{{}}' END, '$.description')"
SAVED = ("EXISTS (SELECT 1 FROM audit_log a WHERE a.target = products.sku AND a.action IN ('product.info', 'product.edit') "
         "AND json_valid(a.after) AND (json_type(a.after, '$.description') IS NOT NULL OR (json_type(a.after, '$.details') IS NOT NULL "
         f"AND {_DD.format('after')} IS NOT (CASE WHEN json_valid(a.before) THEN {_DD.format('before')} END))))")


def statements(ch):
    s = []
    for skus, old, new in ch:
        s.append(f"-- {', '.join(skus)}: removes \"{removed(old, new)}\"")
        s.append(f"UPDATE products SET details = json_set(details, '$.description', {q(new)}), updated_at = {NOW} "
                 f"WHERE sku IN ({', '.join(q(x) for x in skus)}) AND json_valid(details) AND {D} = {q(old)} AND NOT {SAVED};")
    return s


def report_select(ch):
    """Each SKU this file names whose description still says how many colours there are: the shop's word, or text that
    changed since. Empty: every change landed."""
    skus = sorted({x for c in ch for x in c[0]}, key=lambda x: int(x.split("-")[1]))
    olds = ", ".join(sorted({q(c[1]) for c in ch}))
    return (f"SELECT sku, {D} AS description_left_alone FROM products WHERE sku IN ({', '.join(q(x) for x in skus)}) "
            f"AND {D} IN ({olds}) ORDER BY sku;")


def rollback(ch):
    return "\n".join(f"--   UPDATE products SET details = json_set(details, '$.description', {q(old)}) WHERE sku IN "
                     f"({', '.join(q(x) for x in skus)}) AND json_extract(details, '$.description') = {q(new)};" for skus, old, new in ch)


HEADER = """-- Colour wording out of the descriptions (owner, after colours became their own listings, commit ec43c0a): every colour is its
-- own listing, so a description that says how many colours there are ("Five colour options from Ace.", "Ace lists six
-- colours.", "Ace's page shows it in several metal tones.", "Ask us which finishes are in the shop.") is no longer true of the
-- listing it sits on. Those sentences go and the rest of each description stays word for word; where the count is only the
-- tail of a sentence ("It stands on a round foot, in three colour options."), only the tail goes. Words about the piece itself
-- ("a coloured stem", "a colour remote") stay. Written by store/tools/catalog/live_colourwording.py, which also writes the same
-- text into the writer's descriptions and catalog/out/descriptions.sql (a rebuild keeps it). The change list, one row per SKU
-- with the old and new sentence: C:\\dev\\oss-work\\colourwording\\CHANGES.csv.
-- Descriptions only: never a price, a stock count, a note, a name or an on/off switch. Each UPDATE holds only on the SKUs that
-- text was written to, only while the description still holds the exact old text, and never where the shop has saved a
-- description in the back office (audit_log): the shop's word always stands. The SELECT at the end lists each SKU left with
-- the old text (empty: every change landed). Safe to run twice: a second run changes nothing.
--
-- Rollback (unguarded: run only to undo this file; updated_at moves on):
%s
"""


def live_sql(ch):
    return (HEADER % rollback(ch) + "\n".join(statements(ch))
            + "\n-- Descriptions left alone: the shop's word, or text changed since (empty: every change landed)\n" + report_select(ch) + "\n")


def main():
    rows, count = descriptions()
    ch = changes(rows)
    OUT.write_text(live_sql(ch), encoding="utf-8", newline="\n")
    print(f"descriptions.sql: {count} descriptions; {len(ch)} texts changed over {sum(len(c[0]) for c in ch)} SKUs; wrote {OUT}")


if __name__ == "__main__":
    main()
