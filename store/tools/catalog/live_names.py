"""Write catalog/live/names-2026-12-04.sql from C:/dev/oss-work/naming/PROPOSED.csv (the naming system, SYSTEM.md beside it).

Only rows with action 'rename' are written. 'keep' (already right), 'hold' (trademark: the brand waits for the owner's yes)
and 'skip' (the shop named it REMOVE / Not found) are left alone. Every UPDATE holds only while the row still carries the
exact name it had in the D1 dump of 2026-12-04, so a name the shop has edited since (open edit) is never overwritten.
Names only: never a price, stock, note, description, photo or on/off switch.

Run: python -I store/tools/catalog/live_names.py   (writes the file; it does NOT touch D1)
"""
from __future__ import annotations

import csv
from pathlib import Path

SRC = Path("C:/dev/oss-work/naming/PROPOSED.csv")
OUT = Path(__file__).resolve().parents[2] / "catalog" / "live" / "names-2026-12-04.sql"
STAMP = "names 2026-12-04"


def q(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def main() -> None:
    rows = [r for r in csv.DictReader(SRC.open(encoding="utf-8-sig")) if r["action"] == "rename"]
    for r in rows:
        assert r["proposed_name"].strip() and r["proposed_name"] == r["proposed_name"].strip(), r["sku"]
        assert not r["shelf"].startswith("hookahs"), r["sku"]  # hookahs are never renamed
        assert r["current_name"].strip().upper() not in {"REMOVE", "NOT FOUND", "REMIVE"}, r["sku"]
    held = sum(1 for r in csv.DictReader(SRC.open(encoding="utf-8-sig")) if r["action"] == "hold")
    head = [
        "-- names-2026-12-04.sql: the One Stop Shop naming system (owner, 2026-12-04: \"we need to work on the naming scheme of the",
        "-- products, leave the hookahs alone but other products need better naming\"; \"make sure to try to say brand names as well\").",
        "-- Rules and patterns: C:\\dev\\oss-work\\naming\\SYSTEM.md. Every row, its fact sources and flags: PROPOSED.csv beside it.",
        f"-- Written by store/tools/catalog/live_names.py. {len(rows)} renames. Not written: {held} trademark holds, the rows already",
        "-- right, and the rows the shop marked REMOVE / Not found. No hookah is touched.",
        "-- WAITING FOR THE OWNER: he approves the phone samples (oss-work/naming/phone-samples.jpg) before this runs.",
        "-- Names only: never a price, stock, note, description, photo or on/off switch. Each UPDATE holds only on its SKU and only",
        "-- while the name is still exactly the one in the 2026-12-04 D1 dump, so a name the shop changed since (open edit) stands.",
        "-- One audit_log row per rename (actor 'naming', action 'product.name'), written only when the UPDATE will apply.",
        "-- Safe to run twice: a second run changes nothing. The SELECT at the end lists each SKU still on its old name.",
        "-- Note: the catalog source modules (tools/catalog/src_*.py) still hold the old names; a rebuild of catalog/out does not",
        "-- touch live D1, but carry these names into the sources before the next full reseed.",
        "--",
        "-- Rollback (unguarded beyond the new name: run only to undo this file):",
    ]
    for r in rows:
        head.append(f"--   UPDATE products SET name = {q(r['current_name'])} WHERE sku = {q(r['sku'])} AND name = {q(r['proposed_name'])};")
    body = []
    for r in rows:
        sku, old, new = q(r["sku"]), q(r["current_name"]), q(r["proposed_name"])
        body.append("INSERT INTO audit_log (actor, action, target, before, after)")
        body.append(f"SELECT 'naming', 'product.name', {sku}, json_object('name', {old}), json_object('name', {new}, 'by', {q(STAMP)})")
        body.append(f"WHERE EXISTS (SELECT 1 FROM products WHERE sku = {sku} AND name = {old});")
        body.append(f"UPDATE products SET name = {new}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = {sku} AND name = {old};")
    pairs = ", ".join(f"({q(r['sku'])}, {q(r['current_name'])})" for r in rows)
    tail = [
        "-- Left on the old name (empty: every rename landed or was already done):",
        f"SELECT p.sku, p.name FROM products p JOIN (SELECT column1 AS sku, column2 AS old FROM (VALUES {pairs})) v ON v.sku = p.sku AND p.name = v.old;",
    ]
    OUT.write_text("\n".join(head + body + tail) + "\n", encoding="utf-8")
    print(OUT, len(rows), "renames")


if __name__ == "__main__":
    main()
