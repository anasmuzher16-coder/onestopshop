"""Tests for the catalogue pipeline. Run: python store/tools/catalog/test_catalog.py
Works on in-memory copies and a throwaway SQLite file; never touches the real master files or any live data."""
from __future__ import annotations

import copy
import json
import re
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import catalog as K  # noqa: E402
import catlib as C  # noqa: E402
import sheet  # noqa: E402

MIG = C.STORE / "migrations"


def fresh_db(path: Path, with_0005=True):
    # every migration in order (the seed clears the account and back-office tables too), the two catalogue ones only
    # when asked: a database without them is what the import must refuse
    con = sqlite3.connect(path, isolation_level=None)
    catalogue = ("0005_catalog.sql", "0006_listed.sql")
    for f in sorted(p.name for p in MIG.glob("0*.sql")):
        if f not in catalogue:
            con.executescript((MIG / f).read_text(encoding="utf-8"))
    con.executescript((C.STORE / "seed" / "seed.sql").read_text(encoding="utf-8"))
    if with_0005:
        for f in catalogue:
            con.executescript((MIG / f).read_text(encoding="utf-8"))
    return con


def counts(con):
    return {t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("products", "stock_moves", "audit_log", "catalog_imports")}


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ace = C.load_master("ace")
        cls.char = C.load_master("charcoal-foil")
        cls.reg = C.load_registry()

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / "t.sqlite"
        self.con = fresh_db(self.db)

    def tearDown(self):
        self.con.close()
        self.tmp.cleanup()


class TestMasters(Base):
    def test_masters_validate(self):
        C.validate_master(self.ace, self.reg)
        C.validate_master(self.char, self.reg)

    def test_ace_counts_and_stamps(self):
        fams = self.ace["families"]
        self.assertEqual(len(fams), 83)
        stamped = [f["page"] for f in fams if f["stamp"]["v"] != "none"]
        self.assertEqual(len(stamped), 26)
        need = {f["page"] for f in fams if f["stamp"]["needs_shop"]}
        self.assertEqual(need, {16, 26, 33, 36, 57})
        self.assertEqual({f["page"]: f["stamp"]["v"] for f in fams if f["page"] in (16, 33)}, {16: "unclear", 33: "unclear"})
        # stamped first
        self.assertTrue(all(f["stamp"]["v"] != "none" for f in fams[:26]))

    def test_ace_prices_private_and_items_off(self):
        for f, v in C.iter_variants(self.ace):
            self.assertIsNone(v["shop"]["price_cents"]["v"], v["sku"])
            self.assertFalse(v["shop"]["active"]["v"], v["sku"])
        priced = [f for f in self.ace["families"] if f["supplier_price_cents"]["v"] is not None]
        self.assertEqual(len(priced), 82)   # page 31 has no price

    def test_source_hash_recorded(self):
        self.assertEqual(self.ace["sources"][0]["sha256"], C.sha256_file(C.ACE_PDF)) if C.ACE_PDF.exists() else None
        self.assertRegex(self.ace["sources"][0]["sha256"], r"^[0-9a-f]{64}$")

    def test_charcoal_rules(self):
        fams = self.char["families"]
        self.assertEqual(len(fams), 87)   # 75 products + 12 single rolls (OSS-9116 back since 2026-11-30: the 38 mm box is real)
        for f in fams:
            v = f["variants"][0]
            self.assertEqual(v["shop"]["stock"]["v"], 10)
            self.assertEqual(f["facts"]["fulfilment"]["v"], "pickup_or_local_delivery" if f["category"] == "charcoal" else "ships")
        rows = {r["sku"]: r for r in K.desired_rows("charcoal-foil", self.char)}
        for f in fams:
            sku = f["variants"][0]["sku"]
            self.assertEqual(rows[sku]["shop"]["ship_class"], "pickup_only" if f["category"] == "charcoal" else "standard")
        self.assertEqual(set(self.char["retired"]), {"OSS-9137", "OSS-9159"})

    def test_shisha_all_off(self):
        m = C.load_master("shisha")
        vs = [v for _, v in C.iter_variants(m)]
        self.assertEqual(len(vs), 47)
        self.assertTrue(all(v["shop"]["active"]["v"] is False for v in vs))
        self.assertTrue(all(r["shop"]["active"] == 0 and r["shop"]["category_id"] == "shisha" for r in K.desired_rows("shisha", m)))

    def test_colour_names_never_from_swatches(self):
        for f, v in C.iter_variants(self.ace):
            src = v["colour"]["src"]
            if v["colour"]["v"]:
                self.assertTrue(src.startswith("photo:") and "human-confirm" in src, src)


class TestRegistry(unittest.TestCase):
    def test_retired_numbers_never_reused(self):
        reg = C.load_registry(Path(tempfile.mkdtemp()) / "none.json")
        a = C.sku_for(reg, "ace", "k1", "d")
        b = C.sku_for(reg, "ace", "k2", "d")
        C.retire_missing(reg, "ace", {"k1"}, "d", "gone")
        self.assertEqual(reg["skus"][b]["status"], "retired")
        c = C.sku_for(reg, "ace", "k3", "d")
        self.assertNotIn(c, (a, b))
        self.assertGreater(int(c[-4:]), int(b[-4:]))
        self.assertEqual(C.sku_for(reg, "ace", "k2", "d"), b)   # the same item coming back keeps its number
        C.validate_registry(reg)

    def test_registry_rejects_counter_behind(self):
        reg = C.load_registry(Path(tempfile.mkdtemp()) / "none.json")
        C.sku_for(reg, "ace", "k1", "d")
        reg["next"]["10"] = 1
        with self.assertRaises(C.RegistryError):
            C.validate_registry(reg)

    def test_registry_rejects_two_skus_one_key(self):
        reg = C.load_registry(Path(tempfile.mkdtemp()) / "none.json")
        C.sku_for(reg, "ace", "k1", "d")
        reg["skus"]["OSS-100005"] = {"supplier": "ace", "key": "k1", "status": "active"}
        reg["next"]["10"] = 10
        with self.assertRaises(C.RegistryError):
            C.validate_registry(reg)

    def test_master_rejects_retired_sku(self):
        m = copy.deepcopy(C.load_master("charcoal-foil"))
        m["families"][0]["variants"][0]["sku"] = "OSS-9137"
        with self.assertRaises(C.ValidationError):
            C.validate_master(m, C.load_registry())


class TestValidation(unittest.TestCase):
    def setUp(self):
        self.m = copy.deepcopy(C.load_master("ace"))
        self.v = self.m["families"][0]["variants"][0]

    def bad(self):
        with self.assertRaises(C.ValidationError):
            C.validate_master(self.m)

    def test_shelf_price_must_come_from_the_shop(self):
        f = self.m["families"][0]
        self.v["shop"]["price_cents"] = {"v": f["supplier_price_cents"]["v"], "src": f["supplier_price_cents"]["src"]}
        self.bad()

    def test_negative_supplier_price(self):
        self.m["families"][0]["supplier_price_cents"]["v"] = -5
        self.bad()

    def test_active_without_price(self):
        self.v["shop"]["active"] = {"v": True, "src": "shop:x"}
        self.bad()

    def test_value_without_source(self):
        self.m["families"][0]["supplier_ref"]["src"] = None
        self.bad()

    def test_bad_sku(self):
        self.v["sku"] = "OSS-12"
        self.bad()

    def test_duplicate_sku(self):
        self.m["families"][1]["variants"][0]["sku"] = self.v["sku"]
        self.bad()


class TestApply(Base):
    def test_idempotent(self):
        p1 = K.apply_supplier(self.con, "ace", self.ace)
        self.assertEqual(len(p1["added"]), 296)
        before = counts(self.con)
        p2 = K.apply_supplier(self.con, "ace", self.ace)
        self.assertEqual((len(p2["added"]), len(p2["changed"]), len(p2["retired"])), (0, 0, 0))
        self.assertEqual(counts(self.con), before)

    def test_ace_rows_off_with_no_shelf_price(self):
        K.apply_supplier(self.con, "ace", self.ace)
        r = self.con.execute("SELECT COUNT(*), SUM(active), SUM(price_cents), SUM(supplier_price_cents IS NOT NULL) FROM products WHERE supplier_id='ace'").fetchone()
        self.assertEqual(r[0], 296)
        self.assertEqual(r[1], 0)
        self.assertEqual(r[2], 0)
        self.assertGreater(r[3], 0)

    def test_never_overwrites_shop_fields(self):
        K.apply_supplier(self.con, "ace", self.ace)
        sku = self.ace["families"][0]["variants"][0]["sku"]
        self.con.execute("UPDATE products SET price_cents=7999, name='Shop name', stock=3, active=1, note='n', availability='counted' WHERE sku=?", (sku,))
        m = copy.deepcopy(self.ace)
        m["families"][0]["supplier_price_cents"]["v"] = 99900
        m["families"][0]["variants"][0]["colour"] = {"v": "night blue", "src": "photo:x human-confirm"}
        p = K.apply_supplier(self.con, "ace", m, shop_fill=True)
        row = self.con.execute("SELECT price_cents, name, stock, active, note, availability, supplier_price_cents, variant_label FROM products WHERE sku=?", (sku,)).fetchone()
        self.assertEqual(row[:6], (7999, "Shop name", 3, 1, "n", "counted"))
        self.assertEqual(row[6:], (99900, "night blue"))
        self.assertTrue(any(pr["sku"] == sku and pr["why"] == "supplier price changed" for pr in p["price_review"]))

    def test_shop_fill_only_fills_unset_prices(self):
        K.apply_supplier(self.con, "ace", self.ace)
        m = copy.deepcopy(self.ace)
        a, b = m["families"][0]["variants"][0], m["families"][0]["variants"][1]
        for v in (a, b):
            v["shop"]["price_cents"] = {"v": 6499, "src": "shop:answers test"}
        self.con.execute("UPDATE products SET price_cents=7000 WHERE sku=?", (b["sku"],))
        K.apply_supplier(self.con, "ace", m, shop_fill=True)
        got = dict(self.con.execute("SELECT sku, price_cents FROM products WHERE sku IN (?,?)", (a["sku"], b["sku"])).fetchall())
        self.assertEqual(got, {a["sku"]: 6499, b["sku"]: 7000})

    def test_cannot_switch_on_without_shop_price(self):
        K.apply_supplier(self.con, "ace", self.ace)
        sku = self.ace["families"][0]["variants"][0]["sku"]
        with self.assertRaises(sqlite3.IntegrityError):
            self.con.execute("UPDATE products SET active=1 WHERE sku=?", (sku,))

    def test_retired_items_marked_dropped_not_deleted(self):
        K.apply_supplier(self.con, "ace", self.ace)
        m = copy.deepcopy(self.ace)
        gone = m["families"].pop(0)
        p = K.apply_supplier(self.con, "ace", m)
        self.assertEqual(sorted(p["retired"]), sorted(v["sku"] for v in gone["variants"]))
        n = self.con.execute(f"SELECT COUNT(*) FROM products WHERE availability='dropped' AND sku IN ({','.join('?' * len(p['retired']))})", p["retired"]).fetchone()[0]
        self.assertEqual(n, len(p["retired"]))

    def test_charcoal_over_existing_rows_keeps_shop_values(self):
        # rows already made by another path (as the charcoal-in-Heat seed does), with the shop's own numbers
        # since section-waves merged, seed.sql already holds OSS-9101 (the charcoal-in-Heat seed itself): give it the shop's own numbers
        self.con.execute("INSERT OR IGNORE INTO products (sku,name,category_id,price_cents,weight_g,box_id,ship_class,stock) VALUES ('OSS-9101','Shop typed name','heat',1234,1,'XS','pickup_only',4)")
        self.con.execute("UPDATE products SET name='Shop typed name', price_cents=1234, stock=4, supplier_id=NULL WHERE sku='OSS-9101'")
        K.apply_supplier(self.con, "charcoal-foil", self.char)
        row = self.con.execute("SELECT name, price_cents, stock, supplier_id FROM products WHERE sku='OSS-9101'").fetchone()
        self.assertEqual(row, ("Shop typed name", 1234, 4, "charcoal-foil"))

    def test_refuses_db_without_migration(self):
        con = fresh_db(Path(self.tmp.name) / "old.sqlite", with_0005=False)
        with self.assertRaises(SystemExit):
            K.apply_supplier(con, "ace", self.ace)
        con.close()

    def test_apply_needs_local_flag(self):
        with self.assertRaises(SystemExit):
            K.main(["apply", "--db", str(self.db)])


class TestBreakerFixes(Base):
    """Regression tests for the adversarial review of 2026-11-24."""

    def test_apply_and_seed_refuse_supplier_price_on_the_shelf(self):
        m = copy.deepcopy(self.ace)
        f = m["families"][0]
        f["variants"][0]["shop"]["price_cents"] = {"v": f["supplier_price_cents"]["v"], "src": f["supplier_price_cents"]["src"]}
        f["variants"][0]["shop"]["active"] = {"v": True, "src": "shop:x"}
        with self.assertRaises(C.ValidationError):
            K.apply_supplier(self.con, "ace", m)
        with self.assertRaises(C.ValidationError):
            K.seed_sql("ace", m)
        self.assertEqual(self.con.execute("SELECT COUNT(*) FROM products WHERE supplier_id='ace'").fetchone()[0], 0)

    def test_seed_refuses_retired_sku_and_never_takes_over_another_suppliers_row(self):
        m = copy.deepcopy(self.char)
        m["families"][0]["variants"][0]["sku"] = "OSS-9137"
        with self.assertRaises(C.ValidationError):
            K.seed_sql("charcoal-foil", m)
        self.con.executescript(K.seed_sql("ace", self.ace))
        sku = self.ace["families"][0]["variants"][0]["sku"]
        sql = K.seed_sql("charcoal-foil", self.char).replace("'OSS-9301'", f"'{sku}'")
        self.con.executescript(sql)
        self.assertEqual(self.con.execute("SELECT supplier_id FROM products WHERE sku=?", (sku,)).fetchone()[0], "ace")

    def test_shop_answers_survive_leaving_and_coming_back(self):
        m1 = copy.deepcopy(self.ace)
        v = m1["families"][0]["variants"][0]
        v["shop"]["price_cents"] = {"v": 6499, "src": "shop:answers t"}
        m2 = copy.deepcopy(m1)
        m2["families"].pop(0)
        C.carry_shop(m1, m2)
        self.assertIn(v["sku"], m2["retired_shop"])
        m3 = copy.deepcopy(self.ace)
        C.carry_shop(m2, m3)
        self.assertEqual(m3["families"][0]["variants"][0]["shop"]["price_cents"]["v"], 6499)

    def test_returning_item_is_no_longer_dropped(self):
        K.apply_supplier(self.con, "ace", self.ace)
        m = copy.deepcopy(self.ace)
        sku = m["families"][0]["variants"][0]["sku"]
        m["families"].pop(0)
        K.apply_supplier(self.con, "ace", m)
        self.assertEqual(self.con.execute("SELECT availability FROM products WHERE sku=?", (sku,)).fetchone()[0], "dropped")
        p = K.apply_supplier(self.con, "ace", self.ace)
        self.assertIn(sku, p["returned"])
        self.assertNotEqual(self.con.execute("SELECT availability FROM products WHERE sku=?", (sku,)).fetchone()[0], "dropped")

    def test_shop_colour_wins_and_name_has_no_guess(self):
        m = copy.deepcopy(self.ace)
        v = m["families"][0]["variants"][0]
        v["shop"]["colour_confirmed"] = {"v": "Copper", "src": "shop:answers t"}
        r = {x["sku"]: x for x in K.desired_rows("ace", m)}[v["sku"]]
        self.assertEqual(r["sup"]["variant_label"], "Copper")
        self.assertNotIn(",", r["shop"]["name"])

    def test_refuses_to_adopt_row_from_another_section(self):
        self.con.execute("INSERT INTO products (sku,name,category_id,price_cents,weight_g,box_id) VALUES ('OSS-9601','Back office item','misc',100,1,'XS')")
        with self.assertRaises(C.ValidationError):
            K.apply_supplier(self.con, "shisha", C.load_master("shisha"))


class TestSeedSql(Base):
    def test_seed_twice_is_safe(self):
        sql = K.seed_sql("ace", self.ace)
        self.con.executescript(sql)
        sku = self.ace["families"][0]["variants"][0]["sku"]
        self.con.execute("UPDATE products SET price_cents=5555, name='Mine' WHERE sku=?", (sku,))
        before = counts(self.con)
        self.con.executescript(sql)
        self.assertEqual(counts(self.con), before)
        self.assertEqual(self.con.execute("SELECT price_cents, name FROM products WHERE sku=?", (sku,)).fetchone(), (5555, "Mine"))

    def test_seed_never_puts_supplier_price_on_the_shelf(self):
        for r in K.desired_rows("ace", self.ace):
            self.assertEqual(r["shop"]["price_cents"], 0)
            self.assertEqual(r["shop"]["active"], 0)


class TestNoPriceLeak(unittest.TestCase):
    def test_storefront_never_selects_supplier_columns(self):
        for f in ("catalog.js", "worker.js", "checkout.js"):
            src = (C.STORE / "src" / f).read_text(encoding="utf-8")
            self.assertNotIn("supplier_price", src, f)
            self.assertIsNone(re.search(r"SELECT\s+\*\s+FROM\s+products", src, re.I), f)

    def test_nothing_private_in_public(self):
        pub = C.STORE / "public"
        bad = [p for p in pub.rglob("*") if p.suffix.lower() in (".json", ".csv", ".xlsx", ".sql") and "ace" in p.parts]
        self.assertEqual(bad, [])
        for p in (pub / "img" / "pc" / "ace").glob("*"):
            self.assertRegex(p.name, r"^ace-[a-z0-9-]+(-m|-s)?\.webp$")

    def test_public_group_does_not_follow_the_supplier_price(self):
        m = copy.deepcopy(C.load_master("ace"))
        before = {r["sku"]: json.loads(r["sup"]["facts_known"])["group"] for r in K.desired_rows("ace", m)}
        for f in m["families"]:
            f["supplier_price_cents"]["v"] = 1 if (f["supplier_price_cents"]["v"] or 0) > 10000 else 999999
        after = {r["sku"]: json.loads(r["sup"]["facts_known"])["group"] for r in K.desired_rows("ace", m)}
        self.assertEqual(before, after)

    def test_facts_known_has_no_price(self):
        for r in K.desired_rows("ace", C.load_master("ace")):
            self.assertNotIn("price", r["sup"]["facts_known"])


class TestAnswers(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.masters = {s: copy.deepcopy(C.load_master(s)) for s in ("ace", "charcoal-foil")}
        self.xlsx = Path(self.tmp.name) / "book.xlsx"
        sheet.write_workbook(self.xlsx, self.masters)

    def tearDown(self):
        self.tmp.cleanup()

    def fill(self, rows):
        from openpyxl import load_workbook
        wb = load_workbook(self.xlsx)
        ws = wb["Answers"]
        heads = [c.value for c in ws[1]]
        where = {ws.cell(row=i, column=1).value: i for i in range(2, ws.max_row + 1)}
        for sku, vals in rows.items():
            i = where.get(sku)
            if i is None:
                i = ws.max_row + 1
                ws.cell(row=i, column=1, value=sku)
            for h, v in vals.items():
                ws.cell(row=i, column=heads.index(h.upper()) + 1, value=v)
        wb.save(self.xlsx)

    def test_sheets_present(self):
        from openpyxl import load_workbook
        names = load_workbook(self.xlsx).sheetnames
        for n in ("Summary", "Catalogue Ace", "Catalogue Charcoal & foil", "Questions for the shop", "Photo checklist", "Answers"):
            self.assertIn(n, names)

    def test_round_trip_writes_shop_fields_only(self):
        sku = self.masters["ace"]["families"][0]["variants"][0]["sku"]
        self.fill({sku: {"Your price ($, before tax)": 64.99, "Stock count": 2, "Colour name (correct it)": "Royal blue",
                         "Turn on in the shop? (yes/no)": "yes"}})
        before_sup = json.dumps(self.masters["ace"]["families"][0]["supplier_price_cents"])
        res = sheet.read_answers(self.xlsx, self.masters, write=False)
        self.assertEqual(res, {"ace": 4})
        v = self.masters["ace"]["families"][0]["variants"][0]
        self.assertEqual((v["shop"]["price_cents"]["v"], v["shop"]["stock"]["v"], v["shop"]["active"]["v"]), (6499, 2, True))
        self.assertTrue(v["shop"]["price_cents"]["src"].startswith("shop:answers"))
        self.assertEqual(json.dumps(self.masters["ace"]["families"][0]["supplier_price_cents"]), before_sup)
        # reading the same file again changes nothing
        self.assertEqual(sheet.read_answers(self.xlsx, self.masters, write=False), {})

    def rejects(self, rows):
        self.fill(rows)
        snap = json.dumps(self.masters)
        with self.assertRaises(sheet.AnswersError):
            sheet.read_answers(self.xlsx, self.masters, write=False)
        self.assertEqual(json.dumps(self.masters), snap)   # all or nothing

    def test_rejects_text_price(self):
        self.rejects({self.masters["ace"]["families"][0]["variants"][0]["sku"]: {"Your price ($, before tax)": "sixty"}})

    def test_rejects_negative_stock(self):
        self.rejects({self.masters["ace"]["families"][0]["variants"][0]["sku"]: {"Stock count": -1}})

    def test_rejects_retired_sku(self):
        self.rejects({"OSS-9137": {"Your price ($, before tax)": 9.99}})

    def test_rejects_unknown_sku(self):
        self.rejects({"OSS-109999": {"Your price ($, before tax)": 9.99}})

    def test_rejects_turn_on_without_price(self):
        self.rejects({self.masters["ace"]["families"][0]["variants"][0]["sku"]: {"Turn on in the shop? (yes/no)": "yes"}})

    def test_rejects_answers_with_no_sku(self):
        self.rejects({None: {"Your price ($, before tax)": 99, "Turn on in the shop? (yes/no)": "yes"}})

    def test_rejects_true_as_stock(self):
        self.rejects({self.masters["ace"]["families"][0]["variants"][0]["sku"]: {"Stock count": True}})

    def test_old_file_cannot_overwrite_newer_answers(self):
        import shutil
        sku = self.masters["ace"]["families"][0]["variants"][0]["sku"]
        old = Path(self.tmp.name) / "old.xlsx"
        shutil.copyfile(self.xlsx, old)
        self.fill({sku: {"Your price ($, before tax)": 64.99}})
        sheet.read_answers(self.xlsx, self.masters, write=False)
        self.xlsx = old
        self.rejects({sku: {"Your price ($, before tax)": 50}})

    def test_rejects_bad_yes_no(self):
        self.rejects({self.masters["ace"]["families"][0]["variants"][0]["sku"]: {"In stock here? (yes/no)": "maybe"}})


class TestAceAccessories(Base):
    """The shop's ticked pages from Ace's accessories catalogue (2026-11-26): on view with Price TBD, never sold."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.acc = C.load_master("ace-acc")

    def test_master_validates_and_counts(self):
        C.validate_master(self.acc, self.reg)
        fams = self.acc["families"]
        self.assertEqual(len(fams), 39)
        self.assertEqual(sorted({f["category"] for f in fams}), ["bases", "bowls", "heat", "hoses", "parts"])
        self.assertTrue(all(len(f["variants"]) == 1 for f in fams))   # no colour variants from Ace's generic squares
        self.assertTrue(all(re.fullmatch(r"OSS-11\d{4}", v["sku"]) for _, v in C.iter_variants(self.acc)))

    def test_prices_private_and_missing_ones_asked(self):
        for f, v in C.iter_variants(self.acc):
            self.assertIsNone(v["shop"]["price_cents"]["v"], v["sku"])
            self.assertFalse(v["shop"]["active"]["v"], v["sku"])
        byp = {f["page"]: f for f in self.acc["families"]}
        self.assertEqual({p for p, f in byp.items() if f["supplier_price_cents"]["v"] is None}, {77, 79, 80})
        self.assertEqual(byp[81]["supplier_price_cents"]["v"], 250)   # printed "$2.5"
        self.assertEqual(byp[77]["stamp"]["v"], "unclear")

    def test_only_ticked_pages_listed(self):
        # owner 2026-11-26: a tick means in the shop, in stock; nothing is ordered in. Unticked pages never go on view.
        ace = C.load_master("ace")
        for supplier, m in (("ace", ace), ("ace-acc", self.acc)):
            stamp = {v["sku"]: f["stamp"]["v"] for f, v in C.iter_variants(m)}
            for r in K.desired_rows(supplier, m):
                self.assertEqual(r["shop"]["listed"], 0 if stamp[r["sku"]] == "none" else 1, (supplier, r["sku"]))
        unticked = [f for f in self.acc["families"] if f["stamp"]["v"] == "none"]
        self.assertEqual(unticked, [], "the accessories master holds only ticked pages")

    def test_rows_on_view_tbd_pickup_until_weighed(self):
        rows = K.desired_rows("ace-acc", self.acc)
        self.assertEqual(len(rows), 39)
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["price_cents"], s["active"], s["listed"]), (0, 0, 1), r["sku"])
            self.assertTrue(r["sup"]["family"].startswith("acc-"))   # never grouped with the hookah families
            self.assertEqual(s["weight_g"], 1)
            self.assertIn("weight_g", f)
            self.assertIsNone(f["weight_g"])   # unknown weight: pickup or local delivery once priced
        names = {r["sup"]["family"]: r["shop"]["name"] for r in rows}
        # another maker's brand on the page: the name waits for the shop to confirm the piece is genuine
        for p in (6, 13, 16, 17, 72):
            self.assertRegex(names[f"acc-p{p}"], rf"No\. {p}$")
        self.assertNotIn("Quasar", " ".join(names.values()))

    def test_apply_twice_is_stable(self):
        p1 = K.apply_supplier(self.con, "ace-acc", self.acc)
        self.assertEqual(len(p1["added"]), 39)
        p2 = K.apply_supplier(self.con, "ace-acc", self.acc)
        self.assertEqual((len(p2["added"]), len(p2["changed"]), len(p2["retired"])), (0, 0, 0))
        n = self.con.execute("SELECT COUNT(*) FROM products WHERE supplier_id = 'ace-acc' AND listed = 1 AND active = 0 AND price_cents = 0").fetchone()[0]
        self.assertEqual(n, 39)

    def test_photos_exist(self):
        for f, v in C.iter_variants(self.acc):
            if v["photo"]["img"]:
                for suf in ("", "-m", "-s"):
                    self.assertTrue((C.STORE / "public" / "img" / "pc" / (v["photo"]["img"] + suf + ".webp")).exists(), v["photo"]["img"])
        none = [f["page"] for f, v in C.iter_variants(self.acc) if not v["photo"]["img"]]
        self.assertEqual(none, [6, 13, 16, 17, 72, 83])   # 83 has no cut-out; the five withheld names hold their photos too (maker's mark)

    def test_workbook_names_every_accessory(self):
        import openpyxl
        p = Path(self.tmp.name) / "wb.xlsx"
        sheet.write_workbook(p, {s: C.load_master(s) for s in C.BLOCKS if C.load_master(s)})
        wb = openpyxl.load_workbook(p)
        self.assertIn("Catalogue Ace accessories", wb.sheetnames)
        rows = [[c.value for c in r] for r in wb["Answers"].iter_rows(min_row=2)]
        acc = [r for r in rows if str(r[0]).startswith("OSS-11")]
        self.assertEqual(len(acc), 39)
        self.assertTrue(all(r[2] for r in acc))   # the shop can see what it is pricing


# the Drive folder's new items (2026-11-28, drive2-2026-11-28.sql): the live files made before carry the masters without them
DRIVE2_SKUS = {f"OSS-14{n:04d}" for n in range(28, 103)} | {"OSS-120033"}
# the Drive folder "One stop batch 2" (2026-11-29, batch3-2026-11-29.sql): the hookahs whose photo has passed so far
# (master order; each pinned to its PLAN.csv number, src_shop_hookahs.B3_SKU, so it never depends on list order)
BATCH3_SKUS = ["OSS-140103", "OSS-140104", "OSS-140106", "OSS-140105", "OSS-140107", "OSS-140113", "OSS-140108",
               "OSS-140109", "OSS-140110", "OSS-140111", "OSS-140112", "OSS-140115", "OSS-140178", "OSS-140116",
               "OSS-140117", "OSS-140118", "OSS-140119", "OSS-140120", "OSS-140121", "OSS-140122", "OSS-140123",
               "OSS-140124", "OSS-140125", "OSS-140126", "OSS-140127", "OSS-140128", "OSS-140129", "OSS-140130",
               "OSS-140131", "OSS-140132", "OSS-140133", "OSS-140141", "OSS-140134", "OSS-140135", "OSS-140136",
               "OSS-140137", "OSS-140138", "OSS-140139", "OSS-140142", "OSS-140140", "OSS-140143", "OSS-140144",
               "OSS-140145", "OSS-140146", "OSS-140147", "OSS-140148", "OSS-140151", "OSS-140153", "OSS-140154",
               "OSS-140156", "OSS-140157", "OSS-140158", "OSS-140171", "OSS-140172", "OSS-140173", "OSS-140174",
               "OSS-140175", "OSS-140176", "OSS-140177", "OSS-140180", "OSS-140179", "OSS-140181", "OSS-140182",
               "OSS-140183", "OSS-140184", "OSS-140185", "OSS-140186", "OSS-140187", "OSS-140188", "OSS-140189",
               "OSS-140190", "OSS-140191", "OSS-140192", "OSS-140193", "OSS-140194", "OSS-140195", "OSS-140196",
               "OSS-140197", "OSS-140198", "OSS-140199", "OSS-140200", "OSS-140201", "OSS-140202", "OSS-140203",
               "OSS-140204", "OSS-140205", "OSS-140206", "OSS-140207", "OSS-140208", "OSS-140209", "OSS-140210"]
# the batch's Quasar bowls (shop-bowls), pinned too
BATCH3_BOWLS = ["OSS-130066", "OSS-130067"]
# listed hookahs whose photo an audited batch-2 render replaced (hookah-gen-b3-2026-11-29.sql); OSS-140019's tag comes off
B3_REPLACED = ["OSS-140019", "OSS-140040"]
B3_REPLACED_TAGGED = ["OSS-140019"]   # the only one still tagged live: the gen-b3 file's one line (the others were untagged before)


def before_drive2(m):
    """A master as it was before the Drive folder's items of 2026-11-28 went in: those variants (and emptied families) out,
    and the later "One stop batch 2" items (BATCH3_SKUS) with them."""
    m = copy.deepcopy(m)
    for f in m["families"]:
        f["variants"] = [v for v in f["variants"] if v["sku"] not in DRIVE2_SKUS and v["sku"] not in BATCH3_SKUS and v["sku"] not in BATCH3_BOWLS
                         and v["sku"] not in ALLNOW_HELD and v["sku"] not in ALLNOW_BOWLS and v["sku"] not in COBRA]
    m["families"] = [f for f in m["families"] if f["variants"]]
    if m["supplier"]["id"] == "shop-hoses":     # the source line and the Simba card's flags as they read then
        m["sources"][0].update(products=32, sha256="2d7f4538a7ee69a5c64343716ce3eecd71b67501f8cb1a957f0311fc40b7bf8c")
        for f in m["families"]:
            f["flags"] = [x for x in f["flags"] if not x.startswith("NEEDS SHOP: Green: only in the shop's counter photo IMG_20261125")]
    if m["supplier"]["id"] == "shop-hookahs":   # the source line as it read then
        m["sources"][0].update(file="IMG_0670..IMG_0715 (hookahs on the counter)", products=27,
                               sha256="4c9f270d50d0f4695bb513323d4768a30d982f9536c79c83a67b808872535aa9")
    return m


# Audit 2 (2026-11-29): the Steamulation Mini Gen II silver (IMG_0686, OSS-140001) and Pro X II (IMG_0711, OSS-140004) moved
# from the maker's web photo to the shop's own cut-out (src_shop_hookahs.CLEANED_AUDIT2, photos7-2026-11-29.sql)
# photo wave W1 (2026-12-03): a raw full-tile shop photo, now the rembg cut of the same photo (src_shop_hookahs.CLEANED_W1,
# photos-w1-2026-12-03.sql)
W1_CUT = {"OSS-140032": "PXL_20261128_001131337"}
AUDIT2_WEB = {"OSS-140001": ("IMG_0686", "https://www.5starhookah.com/products/steamulation-mini-gen-2-hookah"),
              "OSS-140004": ("IMG_0711", "https://www.hookahvault.com/products/steamulation-pro-x-2-white-matt")}


def before_audit2(m):
    """A shop-hookahs master as it was before audit 2: the two Steamulations back on their web photos."""
    m = copy.deepcopy(m)
    for _, v in C.iter_variants(m):
        if v["sku"] in AUDIT2_WEB:
            photo, url = AUDIT2_WEB[v["sku"]]
            v["colour"]["src"] = f"photo:{photo} (the shop's own photo); web:{url}"
            v["photo"] = {"img": v["photo"]["img"], "status": "ready", "large": False,
                          "src": f"web:{url} (cut out, framed like the Ace hookahs)", "web_src": url}
    return m


def before_truth(m):
    """A master as it was before the shop-photo facts of 2026-11-28 (live_truth.py) went in."""
    import live_truth
    return live_truth.before_truth(m)


def before_batch3_bowls(m):
    """A shop-bowls master as it was before "One stop batch 2"'s Quasar bowls went in (the live files made before carry it so)."""
    m = copy.deepcopy(m)
    for f in m["families"]:
        f["variants"] = [v for v in f["variants"] if v["sku"] not in BATCH3_BOWLS and v["sku"] not in ALLNOW_BOWLS]
    m["families"] = [f for f in m["families"] if f["variants"]]
    m["sources"][0].update(file="IMG_0584..IMG_0665 (bowls on a white sweep)", products=65,
                           sha256="cae87ffa2ec04a92331ff16427f9d082f91113abed0b76df7744a1b01d6b4690")
    return m


def before_hose_gen(m):
    """A shop-hoses master as it was before the counter-shot hoses got their generated photo (hose-gen-2026-11-28.sql): no
    photo, and the stock-check note's old photo clause."""
    from hose_drawnbag.gen_sql_gen import OLD, NEW
    m = copy.deepcopy(m)
    for f in m["families"]:
        for v in f["variants"]:
            src = v["photo"]["src"] or ""
            p = next((p for p in OLD if src.startswith(f"photo:{p} ") and "a generated studio version made from it" in src), None)
            if p:
                v["photo"] = {"img": None, "status": "none", "src": None}
                v["confirm"]["v"] = v["confirm"]["v"].replace(NEW, OLD[p])
                f["flags"] = [x.replace(NEW, OLD[p]) if x.startswith(f"NEEDS SHOP: {v['colour']['v']}: ") else x for x in f["flags"]]
    return m


class TestAudit2Photos(unittest.TestCase):
    """Audit 2 photos (2026-11-29): img-more-3 (six Ace bowls: the shop's cut-out under the main photo's own name, Ace's group
    shot as gallery, the colour) and photos7 (five shop hookahs), run against the rows as they were live, twice."""
    BOWLS = {"OSS-110016": "acc-p45", "OSS-110017": "acc-p46", "OSS-110018": "acc-p50", "OSS-110020": "acc-p58", "OSS-110021": "acc-p63", "OSS-110022": "acc-p65"}

    def db(self):
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, supplier_id TEXT, price_cents INT, stock INT, img TEXT, img_lw INT, img_more TEXT, photo_ver INT, details TEXT, facts_known TEXT, updated_at TEXT)")
        db.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        for sku, pg in self.BOWLS.items():
            fk = {"page": 1, "photo": "own", "stamp": "stamped", **({"photo_label": "upscale"} if sku == "OSS-110020" else {})}
            db.execute("INSERT INTO products VALUES (?, 'ace-acc', NULL, 0, ?, NULL, ?, 0, '{}', ?, '')", (sku, f"acc/{pg}", f'[{{"img":"acc/{pg}-2","lw":1440}}]', json.dumps(fk)))
        for sku, img in (("OSS-140001", "hookah/steamulation-mini-gen-ii-silver-metallic"), ("OSS-140004", "hookah/steamulation-pro-x-ii-white-matt")):
            db.execute("INSERT INTO products VALUES (?, 'shop-hookahs', NULL, 0, ?, NULL, NULL, 0, '{}', ?, '')", (sku, img, json.dumps({"photo": "own", "photo_src": "https://x", "stamp": "shelf"})))
        for sku, img in (("OSS-140041", "hookah/hookah-smoky-base-steel-stem-in-a-clear-column-silver"), ("OSS-140055", "hookah/hookah-green-ribbed-base-chrome-stem-green"), ("OSS-140070", "hookah/hookah-clear-base-slim-bronze-stem-bronze")):
            db.execute("INSERT INTO products VALUES (?, 'shop-hookahs', NULL, 0, ?, 1440, NULL, 0, '{}', ?, '')", (sku, img, json.dumps({"photo": "own", "photo_full": True, "photo_label": "replace", "stamp": "shelf"})))
        # the shop saved colours on one bowl in the back office: its colour is never written
        db.execute("INSERT INTO audit_log (actor, action, target, after) VALUES ('shop', 'product.info', 'OSS-110021', '{\"colours\": []}')")
        return db

    def test_runs_twice_touches_only_photos_and_colour(self):
        db = self.db()
        files = [(C.CATALOG / "live" / f).read_text(encoding="utf-8") for f in ("img-more-3-2026-11-29.sql", "photos7-2026-11-29.sql")]
        for t in files:
            for l in t.splitlines():
                if l.startswith("UPDATE"):
                    self.assertNotRegex(l.split(" WHERE ")[0], r"\b(price_cents|stock|active|listed|availability|weight_g|name)\s*=")
            db.executescript(t)
        first = db.execute("SELECT * FROM products ORDER BY sku").fetchall()
        for t in files:
            db.executescript(t)
        self.assertEqual([r[:10] for r in db.execute("SELECT * FROM products ORDER BY sku").fetchall()], [r[:10] for r in first])
        r = {x[0]: x for x in first}
        for sku, pg in self.BOWLS.items():
            self.assertEqual((r[sku][4], r[sku][5]), (f"acc/{pg}", 1440), sku)
            self.assertEqual(r[sku][6], None if sku == "OSS-110018" else f'[{{"img":"acc/{pg}-group"}}]', sku)
            self.assertNotIn("photo_label", json.loads(r[sku][9]))
            self.assertTrue((C.STORE / "public" / "img" / "pc" / f"acc/{pg}-l.webp").exists())
        self.assertEqual(json.loads(r["OSS-110016"][8])["colours"], ["Terracotta, blue rope"])
        self.assertNotIn("colours", json.loads(r["OSS-110021"][8]))   # the shop's own save stands
        for sku in ("OSS-140001", "OSS-140004"):
            self.assertEqual((r[sku][5], json.loads(r[sku][9])), (1440, {"photo": "own", "stamp": "shelf"}))
        self.assertEqual(json.loads(r["OSS-140055"][9]), {"photo": "own", "stamp": "shelf"})
        for sku in ("OSS-140041", "OSS-140070"):   # held by design review (clear glass reads solid): untouched
            self.assertEqual(json.loads(r[sku][9]), {"photo": "own", "photo_full": True, "photo_label": "replace", "stamp": "shelf"})
        self.assertEqual(r["OSS-110016"][2:4], (None, 0))   # price and stock as they were
        # the rollback headers put the photo columns back as they were live
        for t in files:
            db.executescript("\n".join(l[4:] for l in t.splitlines() if l.startswith("--   UPDATE")))
        b = {x[0]: x for x in db.execute("SELECT * FROM products").fetchall()}
        self.assertEqual(json.loads(b["OSS-110020"][9]).get("photo_label"), "upscale")
        self.assertEqual(b["OSS-110018"][6], '[{"img":"acc/acc-p50-2","lw":1440}]')

    def test_bowl_photos_survive_a_rebuild(self):
        rec = json.loads((C.SUPPLIERS / "ace-acc" / "upscaled.json").read_text(encoding="utf-8"))["images"]
        keep = C.more_photo_files("acc")
        for sku, pg in self.BOWLS.items():
            r = rec[f"acc/{pg}"]   # photos_acc.py keeps a recorded photo while its files match
            self.assertEqual(r["sku"], sku)
            for n, h in r["files"].items():
                self.assertEqual(C.sha256_file(C.STORE / "public" / "img" / "pc" / "acc" / n), h)
            if sku != "OSS-110018":   # the group shot, a gallery photo, is kept by the img-more file
                self.assertIn(f"{pg}-group.webp", keep)


class TestShopHoses(Base):
    """The shop's own hanging hoses (2026-11-27): every one on view, Price TBD, in the shop, never from Ace."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.hoses = C.load_master("shop-hoses")

    def test_master_validates_and_counts(self):
        C.validate_master(self.hoses, self.reg)
        self.assertEqual(len(self.hoses["families"]), 21)
        self.assertEqual(sum(len(f["variants"]) for f in self.hoses["families"]), 33)   # 31 on the rack + Starbuzz light blue + Simba green
        self.assertTrue(all(re.fullmatch(r"OSS-12\d{4}", v["sku"]) for _, v in C.iter_variants(self.hoses)))

    def test_rebuild_is_stable(self):
        reg = copy.deepcopy(self.reg)
        m, retired = K.build_hoses(reg, "2099-01-01")
        C.carry_shop(self.hoses, m)
        C.carry_truth(self.hoses, m)   # as catalog.py build does: the shop photo's facts win (2026-11-28)
        self.assertEqual(retired, [])
        self.assertEqual(C.dumps(m), C.dumps(self.hoses))   # the committed master is what the source builds
        self.assertEqual(reg, self.reg)                     # no new numbers issued

    def test_names_and_lengths_as_captioned(self):
        by = {f["name"]["v"]: f for f in self.hoses["families"]}
        self.assertEqual(by["Aljomeyra Disposable Hose"]["facts"]["length"]["v"], "174 cm")
        self.assertEqual(by["Platinum Disposable Hose"]["facts"]["length"]["v"], "60.5 inch")
        self.assertEqual(by["No-name hose with end and mouthpiece attachments"]["facts"]["length"]["v"], "67 inches total")
        self.assertEqual([v["colour"]["v"] for v in by["Platinum Disposable Hose"]["variants"]], ["Yellow", "Black", "Green"])
        # given later as a photo's file name (Drive, 2026-11-27), written exactly as the file name says
        self.assertEqual(by["Starbuzz Ribbed Hose"]["facts"]["length"]["v"], "76.5 inches")
        self.assertIsNone(by["Royal Disposable Hose"]["facts"]["length"]["v"])   # not shown in "All disposable are 60.5 inches"

    def test_rows_on_view_tbd_not_ace(self):
        rows = K.desired_rows("shop-hoses", self.hoses)
        self.assertEqual(len(rows), 33)
        unsure = 0
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["price_cents"], s["active"], s["listed"], s["stock"], s["category_id"], s["availability"]),
                             (0, 0, 1, 0, "hoses", "in_store_uncounted"), r["sku"])
            self.assertEqual(r["sup"]["supplier_id"], "shop-hoses")
            self.assertTrue(r["sup"]["family"].startswith("hose-"))
            self.assertIsNone(f["weight_g"])
            self.assertIn("length", f)
            # every hose has a photo; the light blue (OSS-120032) and the green Simba (OSS-120033) a generated studio version made
            # from the shop's counter photo (owner 2026-11-28), never the counter shot itself
            self.assertTrue(r["sup"]["img"].startswith("hose/") and f["photo"] == "own", r["sku"])
            unsure += bool(f.get("needs_confirm"))
            self.assertEqual(bool(f.get("needs_confirm")), bool(f.get("confirm_why")), r["sku"])
        self.assertEqual(unsure, 21)   # 12 captioned for sure, 21 marked for the shop to check (medium matches, Babylon, no caption, the light blue and the green Simba from counter photos)

    def test_photos_exist(self):
        self.assertEqual([v["sku"] for _, v in C.iter_variants(self.hoses) if v["photo"]["status"] == "none"], [])   # every hose has its photo
        gen = {v["sku"]: v["photo"]["src"] for _, v in C.iter_variants(self.hoses) if "generated studio version" in (v["photo"]["src"] or "")}
        self.assertEqual(sorted(gen), ["OSS-120032", "OSS-120033"])   # made from the counter shots, and saying so
        for s, src in gen.items():
            self.assertIn("(the shop's counter photo; a generated studio version made from it, laid in the drawn bag)", src, s)
        for f, v in C.iter_variants(self.hoses):
            for suf in ("", "-m", "-s"):
                self.assertTrue((C.STORE / "public" / "img" / "pc" / (v["photo"]["img"] + suf + ".webp")).exists(), v["photo"]["img"])

    def test_live_file_matches_master(self):
        # hoses-2026-11-27.sql is the first upload (kept as it was applied); missing-items-2026-11-27.sql carries the seed as it
        # was before the Drive folder's green Simba (drive2-2026-11-28.sql adds that row alone, TestDrive2)
        self.assertEqual(live_sections(LIVE_MISSING)["shop-hoses"], K.seed_sql("shop-hoses", before_truth(before_hose_gen(before_drive2(self.hoses)))))

    def test_every_hose_photo_to_be_replaced(self):
        # owner 2026-11-27: "put a photo to be changed tag on all the hoses"; the photos themselves stay as they are
        rows = K.desired_rows("shop-hoses", self.hoses)
        self.assertEqual(len(rows), 33)
        for r in rows:
            f = json.loads(r["sup"]["facts_known"])
            # every hose, the generated light blue and green Simba too, until hose-gen-2026-11-28.sql approves it live
            self.assertEqual((f["photo"], f.get("photo_label")), ("own", "replace"), r["sku"])

    def test_live_tag_over_applied_hoses_changes_only_the_label(self):
        """Over hoses as shop-photos-2026-11-27.sql left them, the new live file changes facts_known only (the tag), and a
        second run changes nothing."""
        con = self.con
        con.executescript(live_sections(LIVE_SHOP)["shop-hoses"])
        before = {r[0]: r[1:] for r in con.execute("SELECT sku, name, price_cents, stock, active, listed, img, family, variant_label, facts_known FROM products WHERE supplier_id = 'shop-hoses'")}
        con.executescript(live_sections(LIVE_MISSING)["shop-hoses"])
        after = {r[0]: r[1:] for r in con.execute("SELECT sku, name, price_cents, stock, active, listed, img, family, variant_label, facts_known FROM products WHERE supplier_id = 'shop-hoses'")}
        self.assertEqual(sorted(before) + ["OSS-120032"], sorted(after))   # the light blue is a new row, added by the same file
        for s in before:
            self.assertEqual(before[s][:-1], after[s][:-1], s)
            old, new = json.loads(before[s][-1]), json.loads(after[s][-1])
            self.assertNotIn("photo_label", old)
            self.assertEqual({**old, "photo_label": "replace"}, new, s)
        n = con.total_changes
        con.executescript(live_sections(LIVE_MISSING)["shop-hoses"])
        self.assertEqual(con.total_changes - n, 0)

    def test_hose_gen_gives_the_generated_photos_and_approves(self):
        """hose-gen-2026-11-28.sql over the live hose rows (missing-items, then drive2's green Simba row): the light blue and the
        green Simba get their generated photo (img, photo 'own', the note's photo clause), every listed hose is approved and
        untagged, nothing else moves; safe twice; the photo rollback puts the empty photo back."""
        from hose_drawnbag import gen_sql_gen as G
        live = C.CATALOG / "live" / "hose-gen-2026-11-28.sql"
        with tempfile.TemporaryDirectory() as d:   # the committed file is what the generator writes from the master
            out = Path(d) / "hg.sql"
            import subprocess
            subprocess.run([sys.executable, str(Path(G.__file__)), str(out), "OSS-120016", "OSS-120017", "OSS-120032", "OSS-120033"], check=True, capture_output=True)
            self.assertEqual(live.read_text(encoding="utf-8"), out.read_text(encoding="utf-8"))
        con = self.con
        con.executescript(live_sections(LIVE_MISSING)["shop-hoses"])
        con.executescript((C.CATALOG / "live" / "drive2-2026-11-28.sql").read_text(encoding="utf-8"))
        # live, drive2 went in before the green Simba had a photo: its row as that drive2 inserted it (img '', photo 'none')
        old = {r["sku"]: r for r in K.desired_rows("shop-hoses", before_hose_gen(self.hoses))}["OSS-120033"]
        con.execute("UPDATE products SET img = ?, facts_known = ? WHERE sku = 'OSS-120033'", (old["sup"]["img"] or "", old["sup"]["facts_known"]))
        cols = "sku, name, price_cents, stock, active, listed, family, variant_label, img, facts_known, details"
        q = f"SELECT {cols} FROM products WHERE supplier_id = 'shop-hoses'"
        before = {r[0]: r for r in con.execute(q)}
        for s in ("OSS-120032", "OSS-120033"):
            self.assertEqual(before[s][8] or "", "", s)                         # no photo live before this file
        sql = live.read_text(encoding="utf-8")
        con.executescript(sql)
        after = {r[0]: r for r in con.execute(q)}
        want = {r["sku"]: r for r in K.desired_rows("shop-hoses", self.hoses)}
        for s in before:
            if s in ("OSS-120032", "OSS-120033"):
                self.assertEqual(after[s][:8], before[s][:8], s)
                self.assertEqual(after[s][8], want[s]["sup"]["img"], s)
                self.assertTrue((C.STORE / "public" / "img" / "pc" / (after[s][8] + ".webp")).exists(), s)
                got, w = json.loads(after[s][9]), json.loads(want[s]["sup"]["facts_known"])
                w.pop("photo_label")                                                # approved: no tag
                self.assertEqual(got, w, s)
                self.assertEqual(json.loads(after[s][10]).get("photo"), "approved", s)
            elif s in ("OSS-120016", "OSS-120017"):   # photo already on the row (120017: the generated render itself, owner 2026-11-28)
                self.assertEqual(after[s][:9], before[s][:9], s)
                self.assertNotIn("photo_label", json.loads(after[s][9]))
                self.assertEqual(json.loads(after[s][10]).get("photo"), "approved", s)
            else:
                self.assertEqual(after[s], before[s], s)
        n = con.total_changes
        con.executescript(sql)
        self.assertEqual(con.total_changes - n, 0)                              # safe twice
        for ln in [x[4:] for x in sql.splitlines() if x.startswith("--   UPDATE products SET img = ''")]:
            con.executescript(ln)
        for s in ("OSS-120032", "OSS-120033"):
            row = con.execute(q + " AND sku = ?", (s,)).fetchone()
            self.assertEqual((row[8], json.loads(row[9])["photo"], json.loads(row[9])["confirm_why"]),
                             ("", "none", json.loads(before[s][9])["confirm_why"]), s)

    def test_apply_twice_is_stable(self):
        p1 = K.apply_supplier(self.con, "shop-hoses", self.hoses)
        self.assertEqual(len(p1["added"]), 33)
        p2 = K.apply_supplier(self.con, "shop-hoses", self.hoses)
        self.assertEqual((len(p2["added"]), len(p2["changed"]), len(p2["retired"])), (0, 0, 0))


class TestReverseSearch(Base):
    """Exact reverse-search rows (2026-11-27): makers' names for four stand-ins, web facts with their source, nothing about
    what comes in the box (owner: the hookahs are standalone), and a live file that never renames a row the shop renamed."""
    LIVE = C.CATALOG / "live" / "reverse-search-facts-2026-11-27.sql"
    NAMES = {"ace-tsar-molotov": "Tsar Molotov X/X+", "ace-tsar-ultimate-gold": "Tsar Ultimate",
             "ace-tsar-h-one": "Tsar H-One", "ace-flash-bang-amotion": "Amotion Flash Bang"}

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.acc = C.load_master("ace-acc")

    def test_names_and_facts(self):
        fam = {f["family_id"]: f for f in self.ace["families"]}
        for fid, name in self.NAMES.items():
            for v in fam[fid]["variants"]:
                self.assertEqual(v["shop"]["display_name"]["v"], name)
                self.assertTrue(v["shop"]["display_name"]["src"].startswith("shop:owner yes 2026-11-27"))
        self.assertEqual(fam["ace-baseball-bat"]["facts"]["height_cm"]["v"], 68.5)
        self.assertEqual(fam["ace-tsar-ultimate-gold"]["facts"]["item_weight_g"]["v"], 4200)
        frank = next(f for f in self.acc["families"] if f["variants"][0]["sku"] == "OSS-110005")
        self.assertEqual((frank["facts"]["size"]["v"], frank["facts"]["item_weight_g"]["v"]), ("5 × 5 × 5 in", 330))
        for m in (self.ace, self.acc):
            for f in m["families"]:
                for k, c in f["facts"].items():
                    if (c["src"] or "").startswith("web:"):
                        self.assertNotIn(k, ("includes", "includes_base", "weight_g"))   # never what is in the box, never the pack weight
                        self.assertNotRegex(str(c["v"]).lower(), r"hose\b|bowl|mouthpiece|includ|comes with|\bhmd\b")

    def test_web_facts_survive_a_rebuild_and_stay_out_of_the_lineup(self):
        new = copy.deepcopy(self.ace)
        for f in new["families"]:   # what a rebuild from the PDF gives: no web facts
            for k in [k for k, c in f["facts"].items() if (c["src"] or "").startswith("web:")]:
                f["facts"][k] = C.cell(None, None) if k in ("height_cm", "weight_g") else None
            f["facts"] = {k: c for k, c in f["facts"].items() if c is not None}
        C.carry_web_facts(self.ace, new)
        self.assertEqual(C.dumps(new), C.dumps(self.ace))
        rows = {r["sku"]: r for r in K.desired_rows("ace", self.ace)}
        self.assertIsNone(rows["OSS-100116"]["sup"]["height_cm"])   # web height: a fact on the page, not drawn in the home line-up
        self.assertEqual(json.loads(rows["OSS-100116"]["sup"]["facts_known"])["height_cm"], 68.5)
        self.assertEqual(rows["OSS-100079"]["shop"]["name"], "Tsar Molotov X/X+")

    def test_live_file_renames_only_stand_ins_and_runs_twice(self):
        K.apply_supplier(self.con, "ace", self.ace)
        K.apply_supplier(self.con, "ace-acc", self.acc)
        self.con.execute("UPDATE products SET name = 'Hookah No. 26', facts_known = json_remove(facts_known, '$.material') WHERE family = 'ace-tsar-molotov'")
        self.con.execute("UPDATE products SET name = 'Shop''s own name' WHERE sku = 'OSS-100080'")   # renamed in the item editor
        self.con.execute("UPDATE products SET name = 'Hookah No. 30' WHERE family = 'ace-flash-bang-amotion'")
        sql = self.LIVE.read_text(encoding="utf-8")
        self.con.executescript(sql)
        name = lambda s: self.con.execute("SELECT name FROM products WHERE sku = ?", (s,)).fetchone()[0]
        self.assertEqual((name("OSS-100079"), name("OSS-100080"), name("OSS-100093")), ("Tsar Molotov X/X+", "Shop's own name", "Amotion Flash Bang"))
        self.assertEqual(self.con.execute("SELECT json_extract(facts_known, '$.material') FROM products WHERE sku = 'OSS-100079'").fetchone()[0], "Aluminium")
        audit = self.con.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'reverse-search-2026-11-27'").fetchone()[0]
        self.assertEqual(audit, 5 + 4)   # 5 Molotov colours still on the stand-in, 4 Flash Bang
        before = self.con.total_changes
        self.con.executescript(sql)
        self.assertEqual(self.con.total_changes, before)   # a second run changes nothing
        for sup, m in (("ace", self.ace), ("ace-acc", self.acc)):   # the file agrees with the masters
            for r in K.desired_rows(sup, m):
                if r["sku"] == "OSS-100080":
                    continue
                got = self.con.execute("SELECT facts_known, name FROM products WHERE sku = ?", (r["sku"],)).fetchone()
                self.assertEqual(json.loads(got[0]), json.loads(r["sup"]["facts_known"]), r["sku"])
                self.assertEqual(got[1], r["shop"]["name"], r["sku"])

LIVE_SHOP = "shop-photos-2026-11-27.sql"
LIVE_HOOKAHS = "shop-hookahs-2026-11-27.sql"
LIVE_MISSING = "missing-items-2026-11-27.sql"   # the live file carrying the bowl and hose seeds (hoses: before the green Simba, drive2)


class TestShopPhotosForAce(Base):
    """The shop's own photos standing in for Ace catalogue photos (shop_photos.py): the Rose hookah, 2026-11-27."""
    def test_every_shop_photo_is_published(self):
        from shop_photos import SHOP_PHOTOS
        for key, (img, _c, _p, _w) in SHOP_PHOTOS.items():
            for suf in ("", "-m", "-s"):   # a missing file would make the build fall back to the catalogue photo silently
                self.assertTrue((C.STORE / "public" / "img" / "pc" / (img + suf + ".webp")).exists(), img + suf)

    def test_rose_uses_the_shop_photo_without_a_label(self):
        ace = C.load_master("ace")
        v = next(v for f in ace["families"] for v in f["variants"] if v["sku"] == "OSS-100150")
        self.assertEqual((v["photo"]["img"], v["photo"]["status"]), ("shop/ace-rose-red", "shop"))
        self.assertNotIn("OSS-100150", [x["sku"] for x in ace["photo_labels"]])
        row = next(r for r in K.desired_rows("ace", ace) if r["sku"] == "OSS-100150")
        f = json.loads(row["sup"]["facts_known"])
        self.assertEqual((row["sup"]["img"], f["photo"]), ("shop/ace-rose-red", "own"))
        self.assertNotIn("photo_label", f)

    def test_live_rose_line_is_the_ace_seed_line(self):
        live = (C.CATALOG / "live" / LIVE_SHOP).read_text(encoding="utf-8").splitlines()
        mine = [l for l in live if l.startswith("UPDATE products SET supplier_id = 'ace'")]
        seed = [l for l in K.seed_sql("ace", C.load_master("ace")).splitlines()
                if l.startswith("UPDATE products SET supplier_id = 'ace'") and "WHERE sku = 'OSS-100150'" in l]
        # the Rose's measured chip colour came later, in hookah-glass-2026-11-27.sql (test_live_hookah_glass_targets_photo_keys);
        # the run-once guard is the file's own (TestShopPhotosRunOnce)
        self.assertEqual([l.replace(SHOP_PHOTOS_GUARD, ";") for l in mine], [re.sub(r'"photo_hex": "#[0-9a-f]{6}", ', "", l) for l in seed])

    def test_tsar_uses_the_shop_photos(self):
        """Green and blue get their own shop photo, no label; red and yellow still say "Shown in blue", now on the shop's photo."""
        ace = C.load_master("ace")
        v = {v["sku"]: v for f in ace["families"] if f["family_id"] == "ace-tsar-molotov" for v in f["variants"]}
        self.assertEqual((v["OSS-100084"]["photo"]["img"], v["OSS-100084"]["photo"]["status"], v["OSS-100084"]["colour"]["v"]),
                         ("shop/ace-tsar-molotov-green", "shop", "green"))
        self.assertEqual((v["OSS-100081"]["photo"]["img"], v["OSS-100081"]["photo"]["status"]), ("shop/ace-tsar-molotov-blue", "shop"))
        labels = {x["sku"]: x for x in ace["photo_labels"]}
        self.assertNotIn("OSS-100081", labels); self.assertNotIn("OSS-100084", labels)
        for sku in ("OSS-100080", "OSS-100083"):
            self.assertEqual((labels[sku]["img"], labels[sku]["shown_in"]), ("shop/ace-tsar-molotov-blue", "blue"))
        for f in ace["families"]:   # no colour anywhere is left pointing at a catalogue photo that a shop photo replaced
            for x in f["variants"]:
                if x["photo"]["status"] == "family_hero_only":
                    self.assertNotEqual(x["photo"]["img"], "ace/ace-tsar-molotov-blue")

    def test_live_hookah_glass_targets_photo_keys(self):
        """Run on rows holding other facts and old photo values, the live file gives exactly catalog.py's img, label and photo
        keys, leaves every other fact and column alone, and a second run changes nothing."""
        import sqlite3
        skus = ("OSS-100080", "OSS-100081", "OSS-100083", "OSS-100084", "OSS-100150")
        rows = {r["sku"]: r["sup"] for r in K.desired_rows("ace", C.load_master("ace")) if r["sku"] in skus}
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT, name TEXT, supplier_id TEXT, img TEXT, variant_label TEXT, facts_known TEXT, updated_at TEXT)")
        for s in skus:
            old = {"height_cm": 61, "material": "web fact", "photo": "family", "photo_label": "shown_in", "shown_in": "blue", "photo_hex": "#000000"}
            db.execute("INSERT INTO products VALUES (?, 'Live name', 'ace', 'ace/old', '', ?, NULL)", (s, json.dumps(old)))
        # a bystander: the black Tsar keeps its web photo, so no line may touch it (nor any row not listed above)
        db.execute("INSERT INTO products VALUES ('OSS-100082', 'Live name', 'ace', 'ace/ace-tsar-molotov-black', 'black', '{\"photo\": \"own\"}', NULL)")
        sql = (C.CATALOG / "live" / "hookah-glass-2026-11-27.sql").read_text(encoding="utf-8")
        db.executescript(sql)
        self.assertEqual(db.execute("SELECT img, variant_label, facts_known, updated_at FROM products WHERE sku = 'OSS-100082'").fetchone(),
                         ("ace/ace-tsar-molotov-black", "black", '{"photo": "own"}', None))
        photo_keys = {"photo", "photo_hex", "photo_label", "shown_in", "photo_upscale"}
        for s in skus:
            name, img, label, fk = db.execute("SELECT name, img, variant_label, facts_known FROM products WHERE sku = ?", (s,)).fetchone()
            want = {k: v for k, v in json.loads(rows[s]["facts_known"]).items() if k in photo_keys}
            self.assertEqual((name, img, label), ("Live name", rows[s]["img"], rows[s]["variant_label"]), s)
            self.assertEqual(json.loads(fk), {"height_cm": 61, "material": "web fact", **want}, s)
        n = db.total_changes
        db.executescript(sql)
        self.assertEqual(db.total_changes, n)


def live_sections(name):
    """{supplier: its seed section} of a live file holding several seeds, each under its own '-- Generated by' line."""
    text = (C.CATALOG / "live" / name).read_text(encoding="utf-8")
    parts = text.split("-- Generated by ")[1:]
    return {re.search(r"suppliers/([a-z-]+)/master\.json", p).group(1): "-- Generated by " + p for p in parts}


class TestShopBowls(Base):
    """The shop's own bowls (2026-11-27): 28 branded + 37 with no brand under plain names, Price TBD, in the shop, own photo."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.bowls = C.load_master("shop-bowls")

    def test_master_validates_and_counts(self):
        C.validate_master(self.bowls, self.reg)
        import src_shop_bowls as SB
        self.assertEqual(len(self.bowls["families"]), 28 + 1 + len(SB.BATCH3_BOWLS))   # + the Quasar bowl ("One stop batch 2", TestBatch3), + batch 3 (TestAllNow)
        self.assertEqual(sum(len(f["variants"]) for f in self.bowls["families"]), 65 + len(BATCH3_BOWLS) + len(ALLNOW_BOWLS))
        plain = [f for f in self.bowls["families"] if f["facts"]["brand"]["v"] is None]
        b3plain = [b for b in SB.BATCH3_BOWLS if not b[1]]   # batch 3: all but the two MYA cards
        self.assertEqual((len(plain), sum(len(f["variants"]) for f in plain)), (18 + 1 + len(b3plain), 37 + len(BATCH3_BOWLS) + sum(len(b[3]) for b in b3plain)))   # Quasar: no brand set
        for f in plain:   # a plain name never claims a brand, a model or what comes with it
            self.assertNotRegex(f["name"]["v"].lower(), r"\b(zanobia|oblako|von|tas|yahya|ace)\b|includ|\bset\b")
            self.assertTrue(f["supplier_ref"]["v"].startswith("No brand ("), f["family_id"])
        # the first 28 keep their numbers: the new bowls only add SKUs after them
        skus = sorted(v["sku"] for _, v in C.iter_variants(self.bowls))
        self.assertEqual(skus, [f"OSS-13{n:04d}" for n in range(1, 66)] + BATCH3_BOWLS + ALLNOW_BOWLS)
        self.assertTrue(all(re.fullmatch(r"OSS-13\d{4}", v["sku"]) for _, v in C.iter_variants(self.bowls)))

    def test_rebuild_is_stable(self):
        reg = copy.deepcopy(self.reg)
        m, retired = K.build_bowls(reg, "2099-01-01")
        C.carry_shop(self.bowls, m)
        self.assertEqual(retired, [])
        self.assertEqual(C.dumps(m), C.dumps(self.bowls))
        self.assertEqual(reg, self.reg)

    def test_rows_on_view_tbd_flagged(self):
        rows = K.desired_rows("shop-bowls", self.bowls)
        self.assertEqual(len(rows), 65 + len(BATCH3_BOWLS) + len(ALLNOW_BOWLS))
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["price_cents"], s["active"], s["listed"], s["stock"], s["category_id"], s["availability"]),
                             (0, 0, 1, 0, "bowls", "in_store_uncounted"), r["sku"])
            self.assertEqual(r["sup"]["supplier_id"], "shop-bowls")
            self.assertTrue(r["sup"]["img"].startswith("bowl/"))
            self.assertEqual(f["photo"], "own")
            self.assertIsNone(f["weight_g"])
            self.assertTrue(f["needs_confirm"] and f["confirm_why"], r["sku"])   # every name carries a word of ours: all to check
            large = (C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + "-l.webp")).exists()
            self.assertEqual(r["sup"]["img_lw"], 1440 if large else None, r["sku"])

    def test_photos_exist_framed(self):
        from PIL import Image
        for f, v in C.iter_variants(self.bowls):
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                p = C.STORE / "public" / "img" / "pc" / (v["photo"]["img"] + suf + ".webp")
                self.assertTrue(p.exists(), p)
                with Image.open(p) as im:
                    self.assertEqual((im.size, im.mode), (size, "RGBA"), p)
                    self.assertEqual(im.getpixel((0, 0))[3], 0, p)   # transparent round the product, never a white box

    def test_live_file_matches_master(self):
        self.assertEqual(live_sections(LIVE_MISSING)["shop-bowls"], K.seed_sql("shop-bowls", before_batch3_bowls(self.bowls)))

    def test_apply_twice_is_stable(self):
        p1 = K.apply_supplier(self.con, "shop-bowls", self.bowls)
        self.assertEqual(len(p1["added"]), 65 + len(BATCH3_BOWLS) + len(ALLNOW_BOWLS))
        p2 = K.apply_supplier(self.con, "shop-bowls", self.bowls)
        self.assertEqual((len(p2["added"]), len(p2["changed"]), len(p2["retired"])), (0, 0, 0))


class TestShopHookahs(Base):
    """The shop's own hookahs (2026-11-27): on view, Price TBD, in the shop, the original photo tagged to be replaced, every
    name flagged for the shop; no size, height or contents claimed."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.hk = C.load_master("shop-hookahs")
        # cleaned later by a hookah-clean file (the "One stop batch 2" rows go in already cut out: TestBatch3)
        # (OSS-140019's new batch-2 render is not one of those: it goes in with hookah-gen-b3, TestBatch3)
        cls.cleaned = {v["sku"] for _, v in C.iter_variants(cls.hk) if v["photo"]["status"] == "shop" and v["sku"] not in BATCH3_SKUS and v["sku"] not in ALLNOW_HELD
                       and v["sku"] not in COBRA and v["sku"] != "OSS-140019" and v["sku"] not in AUDIT2_WEB and v["sku"] not in W1_CUT}   # audit 2's two: photos7-2026-11-29.sql; W1: photos-w1

    # names found later by an exact visual match (Yandex, LENS.csv; renamed in missing-items-2-2026-11-27.sql): the files
    # made before carry the plain name the hookah was first given
    RENAMED = {"OSS-140015": ("MOB Cloud King Supreme", "Hookah, frosted white base, red stripes"),
               "OSS-140019": ("Smokah Professional", "Hookah, clear base, brown stem")}

    def as_named_before(self):
        m = copy.deepcopy(self.hk)
        for _, v in C.iter_variants(m):
            if v["sku"] in self.RENAMED:
                v["shop"]["display_name"] = {"v": None, "src": None}
        return m

    def as_first_uploaded(self):
        """The master as shop-hookahs-2026-11-27.sql was made from it: every cleaned photo back to the tagged original."""
        m = before_audit2(before_drive2(self.as_named_before()))
        for _, v in C.iter_variants(m):
            if v["photo"]["status"] == "shop":
                v["photo"]["status"] = "replace"
                v["photo"]["src"] = (v["photo"]["src"].replace("cut out, the mat cleared: clear_glass2.py", "as taken: to be replaced")
                                     .replace("the shop's photo, re-rendered on a studio background by image generation, checked against the original",
                                              "the shop's own photo, as taken: to be replaced"))
        return m

    def test_cleaned_photos_match_the_list(self):
        import src_shop_hookahs as S
        self.assertTrue(self.cleaned)
        for _, v in C.iter_variants(self.hk):
            if v["sku"] in self.cleaned:
                if any(f"photo:{p} " in v["photo"]["src"] for p in S.CLEANED_GEN | S.GEN_REPLACE_B3):   # re-rendered by image generation (owner's choice; a batch-2 render replaced the clean OSS-140040), traceable
                    self.assertIn("(the shop's photo, re-rendered on a studio background by image generation, checked against the original)", v["photo"]["src"])
                else:
                    self.assertIn("clear_glass2.py", v["photo"]["src"])
                self.assertTrue(any(f"photo:{p} " in v["photo"]["src"] for p in S.CLEANED), v["sku"])
        self.assertEqual(len(self.cleaned), len(S.CLEANED - S.CLEANED_AUDIT2 - S.CLEANED_W1))
        for _, v in C.iter_variants(self.hk):   # W1: the shop's own photo, cut out (it was the raw photo, full tile)
            if v["sku"] in W1_CUT:
                self.assertEqual((v["photo"]["status"], v["photo"]["src"]),
                                 ("shop", f"photo:{W1_CUT[v['sku']]} (the shop's own photo, cut out and framed: BiRefNet, frame_cutouts.py)"))
        for _, v in C.iter_variants(self.hk):   # audit 2: the shop's own photo, cut out (no web page any more)
            if v["sku"] in AUDIT2_WEB:
                self.assertEqual((v["photo"]["status"], v["photo"]["src"], "web_src" in v["photo"]),
                                 ("shop", f"photo:{AUDIT2_WEB[v['sku']][0]} (the shop's own photo, cut out and framed: BiRefNet, frame_cutouts.py)", False))

    def test_live_clean_file_matches_master(self):
        import live_clean_hookahs as L
        import src_shop_hookahs as S
        for out, photos, day in L.FILES:
            self.assertEqual(out.read_text(encoding="utf-8"), L.sql(before_audit2(self.as_named_before()), photos, day), out.name)
        sets = [p for _, p, _ in L.FILES] + [S.CLEANED_B]          # each cleaned photo goes live in one file only
        for i, a in enumerate(sets):
            for b in sets[i + 1:]:
                self.assertFalse(a & b, sorted(a & b))
        self.assertEqual(set().union(*[p for _, p, _ in L.FILES]) | S.CLEANED_B | S.CLEANED_AUDIT2 | S.CLEANED_W1, S.CLEANED)   # and every one has its file (B: OUT_B; audit 2: photos7; W1: photos-w1)
        self.assertEqual(L.OUT_B.read_text(encoding="utf-8"), L.sql_b(before_audit2(self.hk), C.load_master("ace") if L.PANDA_READY else None))

    def test_live_clean_b_puts_the_panda_photo_on_its_empty_ace_row_only(self):
        import live_clean_hookahs as L
        if not L.PANDA_READY:
            self.skipTest("the Panda's photo is not wired yet")
        want = L.panda_row(C.load_master("ace"))["sup"]
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT, supplier_id TEXT, img TEXT, variant_label TEXT, facts_known TEXT, updated_at TEXT)")
        before = {"acrylic": None, "group": "full_size", "page": 25, "photo": "none", "stamp": "stamped"}
        db.execute("INSERT INTO products VALUES (?, 'ace', '', '', ?, NULL)", (L.PANDA, json.dumps(before)))
        # bystanders: another Ace row, and the Panda already showing a photo (never overwritten)
        db.execute("INSERT INTO products VALUES ('OSS-100078', 'ace', '', '', '{\"photo\": \"none\"}', NULL)")
        sql = L.OUT_B.read_text(encoding="utf-8")
        panda = [ln for ln in sql.splitlines() if ln.startswith("UPDATE") and L.PANDA in ln]
        self.assertEqual(len(panda), 1)
        db.executescript("\n".join(panda))
        img, label, fk = db.execute("SELECT img, variant_label, facts_known FROM products WHERE sku = ?", (L.PANDA,)).fetchone()
        self.assertEqual((img, label), (want["img"], want["variant_label"]))
        got, desired = json.loads(fk), json.loads(want["facts_known"])
        for k in L.PHOTO_KEYS:
            self.assertEqual(got.get(k), desired.get(k), k)
        self.assertEqual({k: v for k, v in got.items() if k not in L.PHOTO_KEYS}, {k: v for k, v in before.items() if k not in L.PHOTO_KEYS})
        self.assertEqual(db.execute("SELECT img FROM products WHERE sku = 'OSS-100078'").fetchone(), ("",))
        n = db.total_changes
        db.executescript("\n".join(panda))
        self.assertEqual(db.total_changes, n)          # safe twice: the row has its img now
        # the rollback in the header puts the live values back
        rb = [ln[4:] for ln in sql.splitlines() if ln.startswith("--   UPDATE") and L.PANDA in ln]
        self.assertEqual(len(rb), 1)
        db.executescript(rb[0])
        img, label, fk = db.execute("SELECT img, variant_label, facts_known FROM products WHERE sku = ?", (L.PANDA,)).fetchone()
        self.assertEqual((img, label, json.loads(fk)), ("", "", before))

    def test_live_clean_b_holds_only_group_b(self):
        import live_clean_hookahs as L
        import src_shop_hookahs as S
        self.assertFalse(S.CLEANED_B & (S.CLEANED_FIRST | S.CLEANED_A | S.CLEANED_A3 | S.CLEANED_A2 | S.CLEANED_C2))   # group B goes live in its own file only
        b = {r["sku"] for r in L.cleaned_rows(self.hk, S.CLEANED_B)}
        others = set().union(*[{r["sku"] for r in L.cleaned_rows(before_audit2(self.hk), p)} for _, p, _ in L.FILES])
        self.assertFalse(b & others)
        self.assertEqual(b | others, self.cleaned)

    def test_renamed_from_the_visual_match(self):
        rows = {r["sku"]: r for r in K.desired_rows("shop-hookahs", self.hk)}
        for sku, (new, old) in self.RENAMED.items():
            v = next(v for _, v in C.iter_variants(self.hk) if v["sku"] == sku)
            self.assertEqual(rows[sku]["shop"]["name"], new)
            self.assertIn("web: Yandex visual match, https://", v["shop"]["display_name"]["src"])   # shop: prefix so a rebuild keeps it (carry_shop)
        live = (C.CATALOG / "live" / "missing-items-2-2026-11-27.sql").read_text(encoding="utf-8")
        for sku, (new, old) in self.RENAMED.items():   # guarded on the plain name: a name the shop typed is never overwritten
            self.assertIn(f"UPDATE products SET name = {K.q(new)}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') "
                          f"WHERE sku = '{sku}' AND supplier_id = 'shop-hookahs' AND name = {K.q(old)};", live)

    def test_live_clean_file_moves_only_photo_keys_and_is_safe_twice(self):
        import live_clean_hookahs as L
        con = self.con
        con.executescript(live_sections(LIVE_HOOKAHS)["shop-hookahs"])
        cols = "sku, name, price_cents, stock, active, listed, img, family, variant_label, facts_known"
        before = {r[0]: r[1:] for r in con.execute(f"SELECT {cols} FROM products WHERE supplier_id = 'shop-hookahs'")}
        for out, _, _ in L.FILES:
            con.executescript(out.read_text(encoding="utf-8"))
        con.executescript(L.OUT_B.read_text(encoding="utf-8"))
        after = {r[0]: r[1:] for r in con.execute(f"SELECT {cols} FROM products WHERE supplier_id = 'shop-hookahs'")}
        want = {r["sku"]: json.loads(r["sup"]["facts_known"]) for r in K.desired_rows("shop-hookahs", self.hk)}
        audit2 = (C.CATALOG / "live" / "photos7-2026-11-29.sql").read_text(encoding="utf-8")   # the Steamulations' own line
        con.executescript("\n".join(l for l in audit2.splitlines() if l.startswith("UPDATE") and "supplier_id = 'shop-hookahs'" in l and any(k in l for k in AUDIT2_WEB)))
        for k in AUDIT2_WEB:
            self.assertEqual(json.loads(con.execute("SELECT facts_known FROM products WHERE sku = ?", (k,)).fetchone()[0]), want[k], k)
        now = {k: con.execute(f"SELECT {cols} FROM products WHERE sku = ?", (k,)).fetchone()[1:] for k in AUDIT2_WEB}
        before, after = {**before, **now}, {**after, **now}
        for s in before:
            self.assertEqual(before[s][:-1], after[s][:-1], s)
            if s in self.cleaned:
                self.assertEqual(json.loads(after[s][-1]), want[s], s)
                self.assertEqual(json.loads(before[s][-1]), {**want[s], "photo_label": "replace", "photo_full": True}, s)
            else:
                self.assertEqual(before[s][-1], after[s][-1], s)
        n = con.total_changes
        for out, _, _ in L.FILES:
            con.executescript(out.read_text(encoding="utf-8"))
        con.executescript(L.OUT_B.read_text(encoding="utf-8"))
        self.assertEqual(con.total_changes - n, 0)

    def test_master_validates_and_counts(self):
        C.validate_master(self.hk, self.reg)
        import src_shop_hookahs as S
        # + the Drive folder's 57 cards (2026-11-28) + "One stop batch 2"'s passed cards (2026-11-29, TestBatch3)
        self.assertEqual(len(self.hk["families"]), 22 + 57 + len(S.BATCH_3) + len(S.BATCH_HELD) + len(S.BATCH_OWNER))
        skus = [v["sku"] for _, v in C.iter_variants(self.hk)]
        self.assertEqual(sorted(skus), sorted([f"OSS-14{n:04d}" for n in range(1, 103)] + BATCH3_SKUS + ALLNOW_HELD + COBRA))
        self.assertEqual([x for x in skus if x not in ALLNOW_HELD and x not in COBRA], [f"OSS-14{n:04d}" for n in range(1, 103)] + BATCH3_SKUS)   # the earlier rows keep their order
        self.assertNotIn("IMG_0689", json.dumps(self.hk))   # the Panda is OSS-100077 already: never a second card

    def test_rebuild_is_stable(self):
        reg = copy.deepcopy(self.reg)
        m, retired = K.build_hookahs(reg, "2099-01-01")
        C.carry_shop(self.hk, m)
        self.assertEqual(retired, [])
        self.assertEqual(C.dumps(m), C.dumps(self.hk))
        self.assertEqual(reg, self.reg)

    def test_rows_on_view_tbd_flagged_tagged(self):
        import src_shop_hookahs as S
        rows = K.desired_rows("shop-hookahs", self.hk)
        self.assertEqual(len(rows), 102 + len(BATCH3_SKUS) + len(ALLNOW_HELD) + len(COBRA))
        web = [r for r in rows if "photo_src" in json.loads(r["sup"]["facts_known"])]
        self.assertEqual([r["sku"] for r in web], ["OSS-140002", "OSS-140003"])   # the gold and white Steamulations (audit 2: 140001, 140004 on the shop's photos)
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["price_cents"], s["active"], s["listed"], s["stock"], s["category_id"], s["availability"], s["glass"], s["weight_g"]),
                             (0, 0, 1, 0, "bases" if r["sup"]["family"] in S.B3_CATEGORY else "hookahs", "in_store_uncounted",
                              0 if r["sup"]["family"] in S.B3_NOGLASS else 1, 1), r["sku"])   # a plastic body: not glass
            self.assertEqual(r["sup"]["supplier_id"], "shop-hookahs")
            self.assertTrue(r["sup"]["img"].startswith("hookah/"))
            if r in web:   # an exact model's web photo: no tag, framed like the Ace hookahs
                self.assertEqual((f["photo"], f["stamp"]), ("own", "shelf"), r["sku"])
                self.assertNotIn("photo_label", f); self.assertNotIn("photo_full", f)
                self.assertTrue(f["photo_src"].startswith("https://"), r["sku"])
            elif r["sku"] in self.cleaned or r["sku"] in BATCH3_SKUS or r["sku"] in ALLNOW_HELD or r["sku"] in B3_REPLACED or r["sku"] in AUDIT2_WEB or r["sku"] in W1_CUT or r["sku"] in COBRA:   # a cleaned shop photo (or batch 3's cut-out) (clear_glass2.py, or re-rendered by image generation): cut out and framed, no tag
                self.assertEqual((f["photo"], f["stamp"]), ("own", "shelf"), r["sku"])
                self.assertNotIn("photo_label", f); self.assertNotIn("photo_full", f); self.assertNotIn("photo_src", f)
            else:          # the shop's original: full tile, "Photo to be replaced"
                self.assertEqual((f["photo"], f["photo_label"], f["photo_full"], f["stamp"]), ("own", "replace", True, "shelf"), r["sku"])
            self.assertIsNone(f["weight_g"])
            self.assertIsNone(r["sup"]["height_cm"])
            self.assertTrue(f["needs_confirm"] and f["confirm_why"], r["sku"])
            for k in ("height_cm", "includes", "includes_base", "size", "length"):
                self.assertNotIn(k, f, r["sku"])
            self.assertNotRegex(s["name"].lower(), r"hose|include|bowl|tong|cm\b|inch")
            fam = r["sup"]["family"]
            self.assertTrue(fam.startswith("hookah-") or (fam == "ace-rose" and r["sup"]["variant_label"] == "Blue"), fam)

    def test_family_prefix_is_grouped_on_the_site(self):
        js = (C.STORE / "src" / "catalog.js").read_text(encoding="utf-8")
        self.assertIn("/^(ace|hose|bowl|hookah)-/", js)

    def test_photos_exist_framed(self):
        from PIL import Image
        for f, v in C.iter_variants(self.hk):
            web = v["photo"]["status"] == "ready"
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))) + (() if web or v["sku"] in ALLNOW_TUMBLERS or v["sku"] in COBRA else (("-l", (1440, 1800)),)):   # the tumblers: cut from a small group shot, no 1440
                p = C.STORE / "public" / "img" / "pc" / (v["photo"]["img"] + suf + ".webp")
                self.assertTrue(p.exists(), p)
                with Image.open(p) as im:
                    self.assertEqual(im.size, size, p)
                    if web or v["photo"]["status"] == "shop":   # a cut-out: transparent round the product, never a white box
                        self.assertEqual((im.mode, im.getpixel((0, 0))[3]), ("RGBA", 0), p)

    def test_live_file_matches_master(self):
        # the first upload, as made (cleaned photos since then: hookah-clean-2026-11-27.sql, tested above)
        self.assertEqual(live_sections(LIVE_HOOKAHS)["shop-hookahs"], K.seed_sql("shop-hookahs", self.as_first_uploaded()))

    def test_live_file_touches_only_new_rows(self):
        sql = live_sections(LIVE_HOOKAHS)["shop-hookahs"]
        for line in sql.splitlines():
            if line.startswith("UPDATE products"):
                self.assertTrue("supplier_id = 'shop-hookahs'" in line, line[:120])
            m = re.search(r"WHERE sku = '([^']+)'", line)
            if m:
                self.assertRegex(m.group(1), r"^OSS-14\d{4}$")

    def test_apply_twice_is_stable(self):
        p1 = K.apply_supplier(self.con, "shop-hookahs", self.hk)
        self.assertEqual(len(p1["added"]), 102 + len(BATCH3_SKUS) + len(ALLNOW_HELD) + len(COBRA))
        p2 = K.apply_supplier(self.con, "shop-hookahs", self.hk)
        self.assertEqual((len(p2["added"]), len(p2["changed"]), len(p2["retired"])), (0, 0, 0))



class TestDrive2(Base):
    """The shop's Google Drive folder, 2026-11-28 (reports/DRIVE-MANIFEST-2026-11-28.csv): every NEW item on the site as new
    rows only: 75 hookah colours in 57 cards (src_shop_hookahs.BATCH_2) and the green Simba hose."""
    LIVE = "drive2-2026-11-28.sql"

    def test_live_file_matches_masters(self):
        import live_drive2 as L
        self.assertEqual((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"), L.sql())
        self.assertEqual({s for k in L.NEW.values() for s in k}, DRIVE2_SKUS)

    def test_batch_is_upright_originals_tagged(self):
        import src_shop_hookahs as S
        hk = C.load_master("shop-hookahs")
        new = [(f, v) for f, v in C.iter_variants(hk) if v["sku"] in DRIVE2_SKUS]
        self.assertEqual((len(new), len({f["family_id"] for f, _ in new})), (75, 57))
        self.assertEqual(len(S.UPRIGHT), 75)
        for f, v in new:
            cleaned = any(f"photo:{p} " in v["photo"]["src"] for p in S.CLEANED)   # cleaned since: its tag off (a hookah-clean file)
            self.assertEqual(v["photo"]["status"], "shop" if cleaned else "replace", v["sku"])   # else the shop's original, "Photo to be replaced"
            self.assertTrue(any(f"photo:{p} " in v["photo"]["src"] for p in S.UPRIGHT), v["sku"])
            self.assertTrue(f["family_id"].startswith("hookah-"), f["family_id"])
        # the ones already on the site never get a second card
        text = json.dumps(hk)
        for photo in ("PXL_20261128_002516743", "PXL_20261128_002808548", "IMG_0730", "IMG_0731", "IMG_0733"):
            self.assertNotIn(photo, text)

    def test_touches_only_new_rows_and_is_safe_twice(self):
        con = self.con
        con.executescript(live_sections(LIVE_HOOKAHS)["shop-hookahs"])
        con.executescript(live_sections(LIVE_MISSING)["shop-hoses"])
        cols = "sku, name, price_cents, stock, active, listed, availability, img, family, variant_label, facts_known, updated_at"
        before = {r[0]: r[1:] for r in con.execute(f"SELECT {cols} FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        for line in text.splitlines():
            m = re.search(r"VALUES \('(OSS-\d+)'|WHERE sku = '(OSS-\d+)'", line)
            if m:
                self.assertIn(next(g for g in m.groups() if g), DRIVE2_SKUS, line[:120])
            self.assertNotIn("NOT IN (", line)            # no whole-supplier sweep
            self.assertFalse(line.startswith("INSERT OR IGNORE INTO catalog_imports"), line[:80])
        con.executescript(text)
        after = {r[0]: r[1:] for r in con.execute(f"SELECT {cols} FROM products")}
        self.assertEqual(sorted(set(after) - set(before)), sorted(DRIVE2_SKUS))
        for s in before:
            self.assertEqual(before[s], after[s], s)
        rows = {r["sku"]: r for r in K.desired_rows("shop-hookahs", C.load_master("shop-hookahs"))}
        rows.update({r["sku"]: r for r in K.desired_rows("shop-hoses", C.load_master("shop-hoses"))})
        for s in DRIVE2_SKUS:   # each new row is what the master says, on view, Price TBD, in the shop
            got = dict(zip(cols.split(", ")[1:], after[s]))
            self.assertEqual((got["price_cents"], got["stock"], got["active"], got["listed"], got["availability"]), (0, 0, 0, 1, "in_store_uncounted"), s)
            self.assertEqual((got["img"], got["family"], json.loads(got["facts_known"])),
                             (rows[s]["sup"]["img"], rows[s]["sup"]["family"], json.loads(rows[s]["sup"]["facts_known"])), s)
        n = con.total_changes
        con.executescript(text)
        self.assertEqual(con.total_changes - n, 0)

    def test_clean_files_after_drive2_take_only_the_tag_off(self):
        """A hookah-clean file for Drive items runs after this file (seed-files.mjs): on the rows it inserted, the cleaned
        ones end with the tag off and every other key as inserted, the rest untouched; safe twice."""
        import live_clean_hookahs as L
        con = self.con
        con.executescript(live_sections(LIVE_HOOKAHS)["shop-hookahs"])
        con.executescript(live_sections(LIVE_MISSING)["shop-hoses"])
        con.executescript((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"))
        hk = C.load_master("shop-hookahs")
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        for out, photos, _d in L.FILES:
            mine = {r["sku"] for r in L.cleaned_rows(hk, photos)} & DRIVE2_SKUS
            if not mine:
                continue
            self.assertGreater(seeds.index(out.name), seeds.index(self.LIVE), out.name)
            # the regenerated drive2 already inserts these rows untagged: put the tag back as the live rows have it, so the
            # file is seen taking it off (exactly its own rows)
            for s in mine:
                con.execute("UPDATE products SET facts_known = json_set(facts_known, '$.photo_label', 'replace', '$.photo_full', json('true')) WHERE sku = ?", (s,))
            before = {r[0]: json.loads(r[1]) for r in con.execute("SELECT sku, facts_known FROM products")}
            n0 = con.total_changes
            con.executescript(out.read_text(encoding="utf-8"))
            self.assertEqual(con.total_changes - n0, len(mine), out.name)
            after = {r[0]: json.loads(r[1]) for r in con.execute("SELECT sku, facts_known FROM products")}
            for s in after:
                if s in mine:
                    self.assertEqual(after[s].get("photo"), "own", s)
                    self.assertNotIn("photo_label", after[s], s)
                    self.assertNotIn("photo_full", after[s], s)
                    self.assertEqual({k: v for k, v in after[s].items() if k not in L.PHOTO_KEYS},
                                     {k: v for k, v in before[s].items() if k not in L.PHOTO_KEYS}, s)
                else:
                    self.assertEqual(after[s], before[s], s)
            n = con.total_changes
            con.executescript(out.read_text(encoding="utf-8"))
            self.assertEqual(con.total_changes - n, 0, out.name)

    def test_green_simba_joins_the_simba_card(self):
        h = C.load_master("shop-hoses")
        f, v = next((f, v) for f, v in C.iter_variants(h) if v["sku"] == "OSS-120033")
        self.assertEqual((f["family_id"], v["colour"]["v"], v["photo"]["status"], v["photo"]["img"]),
                         ("hose-simba-disposable-hose", "Green", "replace", "hose/simba-disposable-hose-green"))   # its generated photo (hose-gen)
        self.assertTrue((C.STORE / "public" / "img" / "pc" / "hose" / "simba-disposable-hose-green.webp").exists())


class TestBatch3(Base):
    """The Drive folder "One stop batch 2" (2026-11-29): the items whose photo passed the audit (AUDIT-batch2.csv ACCURATE), as
    new rows only (batch3-2026-11-29.sql: src_shop_hookahs.BATCH_3 hookahs and a base, src_shop_bowls.BATCH2_BOWLS), plus the
    listed hookahs whose photo an audited render replaced (hookah-gen-b3-2026-11-29.sql); after drive2 and the clean/gen files;
    Price TBD, own photo, no tag, each on the number PLAN.csv gave it."""
    LIVE = "batch3-2026-11-29.sql"
    GEN = "hookah-gen-b3-2026-11-29.sql"

    def test_live_files_match_masters_and_are_seeded_last(self):
        import live_batch3 as L
        self.assertEqual((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"), L.sql())
        self.assertEqual((C.CATALOG / "live" / self.GEN).read_text(encoding="utf-8"), L.gen_sql())
        self.assertEqual(L.batch_skus(), BATCH3_SKUS)
        self.assertEqual(L.bowl_skus(), BATCH3_BOWLS)
        self.assertEqual([r["sku"] for r in L.replace_rows()], B3_REPLACED_TAGGED)
        head = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8").split("-- Generated by")[0]
        self.assertNotIn("BETWEEN", head)                                  # the rollback names every SKU
        self.assertEqual(re.findall(r"'(OSS-1[34]\d{4})'", head), sorted(BATCH3_SKUS + BATCH3_BOWLS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        for earlier in ("drive2-2026-11-28.sql", "hookah-gen-2026-11-28.sql"):
            self.assertGreater(seeds.index(self.LIVE), seeds.index(earlier), earlier)
            self.assertGreater(seeds.index(self.GEN), seeds.index(earlier), earlier)

    def test_batch_rows_pinned_untagged_own_photos(self):
        import src_shop_hookahs as S
        hk = C.load_master("shop-hookahs")
        new = [(f, v) for f, v in C.iter_variants(hk) if v["sku"] in BATCH3_SKUS]
        held = set(ALLNOW_HELD)   # put up on 2026-11-29 by allnow-2026-11-29.sql (TestAllNow), not by this file
        held_cards = ({f["family_id"] for f, v in C.iter_variants(hk) if v["sku"] in held} & {fam for _n, fam, *_r in S.BATCH_3}) - {f["family_id"] for f, _ in new}
        self.assertEqual((len(new), len({f["family_id"] for f, _ in new})),
                         (len([k for k, v in S.B3_SKU.items() if v not in held]), len(S.BATCH_3) - len(held_cards)))
        self.assertFalse(S.CUT_B3 & S.GEN_B3)
        self.assertFalse((S.CUT_B3 | S.GEN_B3) & (S.CLEANED | S.CLEANED_GEN | S.UPRIGHT))   # not an earlier photo, nor cleaned later
        # family ids pinned: renaming a card never retires its SKU and issues a new one (the file has no sweep to catch that)
        self.assertTrue(all(fam for _n, fam, _w, _s, _y, _g in S.BATCH_3))
        # every colour's SKU is the one pinned for its photo (PLAN.csv's), whatever its place in the list
        self.assertEqual({k.split("#")[0] for k in S.B3_SKU}, S.CUT_B3 | S.GEN_B3)
        self.assertEqual(sorted(v for v in S.B3_SKU.values() if v not in held), sorted(BATCH3_SKUS))
        pc = C.STORE / "public" / "img" / "pc"
        for f, v in new:
            photo = re.match(r"photo:(\S+) ", v["photo"]["src"]).group(1)
            self.assertEqual(v["sku"], S.B3_SKU.get(f"{photo}#{v['colour']['v']}", S.B3_SKU.get(photo)), photo)
            self.assertTrue(self.reg["skus"][v["sku"]].get("pinned"), v["sku"])
            self.assertEqual((v["photo"]["status"], v["photo"]["large"]), ("shop", True), v["sku"])
            self.assertIn("cut out and framed: BiRefNet" if photo in S.CUT_B3 else
                          "(the shop's photo, re-rendered on a studio background by image generation, checked against the original)",
                          v["photo"]["src"], v["sku"])
            for suf in ("", "-l", "-m", "-s"):
                self.assertTrue((pc / f"{v['photo']['img']}{suf}.webp").exists(), v["photo"]["img"] + suf)
            self.assertTrue(f["family_id"].startswith("hookah-"), f["family_id"])
            self.assertEqual(f["category"], S.B3_CATEGORY.get(f["family_id"], "hookahs"), f["family_id"])
            self.assertTrue(v["confirm"]["v"], v["sku"])                  # every name is on Needs info
            self.assertIsNone(v["shop"]["price_cents"]["v"], v["sku"])    # never a made-up price
        # a brand only where printed on the piece; ZANOBIA (on many clay bowls) names only the all-glass Zanobia hookah
        branded = {f["name"]["v"] for f, _ in new if not f["name"]["v"].startswith("Hookah, ") and f["name"]["v"] != "Cup Hookah Base"}
        self.assertEqual(branded, {
            "Amy Deluxe Hookah, mauve leaf base, red stem", "Deezer Hookah, diamond-chain stem", "Alpha Hookah, red striped stem",
            "Amy Deluxe Hookah, bronze stem", "Mazaya Glass Hookah, crystal base", "ACE Hookah, paint-splatter stem",
            "Contraband Hookah, red resin stem", "Alpha Hookah, cube base", "ACE Hookah, aqua pyramid base, gunmetal stem",
            "Smokah Hookah, glass hourglass", "Deezer Phunnel Hookah, on stand", "Amy Deluxe Hookah, cobalt base, blue marble stem",
            "Zanobia Glass Hookah", "Al Fakher Glass Hookah, amber bell base", "Mazaya Travel Hookah, cup",
            "Amy Deluxe Hookah, gold band base, wood stem", "Amy Deluxe Hookah, gold stem",
            "Khalil Maamoon Hookah, gold band base, gold faceted stem", "Deezer Hookah, marbled stem",
            "ACE Hookah, wood spider stem, clear fluted base", "Khalil Maamoon Hookah, gold twisted stem",
            "ACE Hookah, lime and black stem, fluted base"})
        for f, _ in new:
            if f["name"]["v"] in branded:      # each says where on the piece the brand was read
                self.assertNotIn("the shop's photo", f["supplier_ref"]["v"], f["family_id"])
        for f, v in new:                       # an unclear mark stays plain, flagged for the owner (Deezer? Seven Star? Starbuzz crest?)
            if v["sku"] in ("OSS-140104", "OSS-140116", "OSS-140121", "OSS-140189", "OSS-140191"):
                self.assertTrue(f["name"]["v"].startswith("Hookah, ") and "needs owner check" in v["confirm"]["v"], v["sku"])
        self.assertEqual([f["name"]["v"] for f, _ in new if "zanobia" in json.dumps(f).lower()], ["Zanobia Glass Hookah"])
        bw = C.load_master("shop-bowls")
        bowls = [(f, v) for f, v in C.iter_variants(bw) if v["sku"] in BATCH3_BOWLS]
        self.assertEqual([v["colour"]["v"] for _, v in bowls], ["Grey", "Black"])
        for f, v in bowls:
            self.assertIsNone(f["facts"]["brand"]["v"])                  # QUASAR and RAAS both printed: neither claimed as the maker
            self.assertTrue(v["confirm"]["v"] and self.reg["skus"][v["sku"]].get("pinned"), v["sku"])
            self.assertIn("re-rendered on a studio background by image generation", v["photo"]["src"])
            for suf in ("", "-l", "-m", "-s"):
                self.assertTrue((pc / f"{v['photo']['img']}{suf}.webp").exists(), v["photo"]["img"] + suf)

    def test_pinned_sku_is_taken_as_given_and_never_reissued(self):
        reg = {"next": {"14": 103}, "skus": {"OSS-140001": {"supplier": "shop-hookahs", "key": "a", "status": "active", "assigned": "x"}}}
        self.assertEqual(C.sku_for(reg, "shop-hookahs", "b", "d", pinned="OSS-140150"), "OSS-140150")
        self.assertEqual(reg["next"]["14"], 151)                                   # the block moves past it
        self.assertEqual(C.sku_for(reg, "shop-hookahs", "c", "d"), "OSS-140151")   # an unpinned key never gets it
        self.assertEqual(C.sku_for(reg, "shop-hookahs", "b", "d", pinned="OSS-140150"), "OSS-140150")   # stable on rebuild
        for key, pin in (("d", "OSS-140150"), ("a", "OSS-140160"), ("e", "OSS-130001"), ("f", "OSS-14015")):
            with self.assertRaises(C.RegistryError):                               # taken, re-pinned, wrong block, malformed
                C.sku_for(reg, "shop-hookahs", key, "d", pinned=pin)
        import src_shop_hookahs as S                                   # the promised numbers are held back in the registry
        for blk, n in S.RESERVE_NEXT.items():
            self.assertGreaterEqual(self.reg["next"][blk], n, blk)

    def test_touches_only_new_rows_and_is_safe_twice(self):
        con = self.con
        con.executescript(live_sections(LIVE_HOOKAHS)["shop-hookahs"])
        con.executescript(live_sections(LIVE_MISSING)["shop-bowls"])
        con.executescript((C.CATALOG / "live" / "drive2-2026-11-28.sql").read_text(encoding="utf-8"))
        cols = "sku, name, category_id, price_cents, stock, active, listed, availability, img, family, variant_label, facts_known, updated_at"
        before = {r[0]: r[1:] for r in con.execute(f"SELECT {cols} FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        new = set(BATCH3_SKUS) | set(BATCH3_BOWLS)
        for line in text.splitlines():
            m = re.search(r"VALUES \('(OSS-\d+)'|WHERE sku = '(OSS-\d+)'", line)
            if m:
                self.assertIn(next(g for g in m.groups() if g), new, line[:120])
            self.assertNotIn("NOT IN (", line)            # no whole-supplier sweep
            self.assertFalse(line.startswith("INSERT OR IGNORE INTO catalog_imports"), line[:80])
        con.executescript(text)
        after = {r[0]: r[1:] for r in con.execute(f"SELECT {cols} FROM products")}
        self.assertEqual(sorted(set(after) - set(before)), sorted(new))
        for s in before:
            self.assertEqual(before[s], after[s], s)
        rows = {r["sku"]: r for r in K.desired_rows("shop-hookahs", C.load_master("shop-hookahs"))}
        rows.update({r["sku"]: r for r in K.desired_rows("shop-bowls", C.load_master("shop-bowls"))})
        for s in new:   # each new row is what the master says, on view, Price TBD, in the shop, its own photo untagged
            got = dict(zip(cols.split(", ")[1:], after[s]))
            self.assertEqual((got["price_cents"], got["stock"], got["active"], got["listed"], got["availability"]), (0, 0, 0, 1, "in_store_uncounted"), s)
            self.assertEqual((got["category_id"], got["img"], got["family"], json.loads(got["facts_known"])),
                             (rows[s]["shop"]["category_id"], rows[s]["sup"]["img"], rows[s]["sup"]["family"], json.loads(rows[s]["sup"]["facts_known"])), s)
            facts = json.loads(got["facts_known"])
            self.assertEqual((facts["photo"], facts.get("photo_label"), facts["needs_confirm"]), ("own", None, True), s)
        n = con.total_changes
        con.executescript(text)
        self.assertEqual(con.total_changes - n, 0)

    def test_gen_file_takes_only_the_tag_off_its_rows(self):
        con = self.con
        con.executescript(live_sections(LIVE_HOOKAHS)["shop-hookahs"])
        con.executescript((C.CATALOG / "live" / "drive2-2026-11-28.sql").read_text(encoding="utf-8"))
        before = {r[0]: (r[1], json.loads(r[2])) for r in con.execute("SELECT sku, img, facts_known FROM products")}
        self.assertEqual(before["OSS-140019"][1].get("photo_label"), "replace")    # tagged as it is live
        text = (C.CATALOG / "live" / self.GEN).read_text(encoding="utf-8")
        for line in text.splitlines():
            m = re.search(r"WHERE sku = '(OSS-\d+)'", line)
            if m:
                self.assertIn(m.group(1), B3_REPLACED, line[:120])
        con.executescript(text)
        after = {r[0]: (r[1], json.loads(r[2])) for r in con.execute("SELECT sku, img, facts_known FROM products")}
        import live_clean_hookahs as L
        for s in after:
            if s in B3_REPLACED:
                self.assertEqual(after[s][0], before[s][0], s)                       # img unchanged: the new photo has its name
                self.assertNotIn("photo_label", after[s][1]); self.assertNotIn("photo_full", after[s][1])
                self.assertEqual({k: v for k, v in after[s][1].items() if k not in L.PHOTO_KEYS},
                                 {k: v for k, v in before[s][1].items() if k not in L.PHOTO_KEYS}, s)
            else:
                self.assertEqual(after[s], before[s], s)
        n = con.total_changes
        con.executescript(text)
        self.assertEqual(con.total_changes - n, 0)


class TestShopCharcoal(Base):
    """Charcoal in the shop's photos but not on its price list (2026-11-27): the Duracubes 72-cube box, Price TBD, pickup only."""
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.coal = C.load_master("shop-charcoal")

    def test_master_and_rebuild(self):
        C.validate_master(self.coal, self.reg)
        self.assertEqual([v["sku"] for _, v in C.iter_variants(self.coal)], ["OSS-150001", "OSS-150002"])   # + the LT foil box (missed1, 2026-11-30)
        reg = copy.deepcopy(self.reg)
        m, retired = K.build_shop_charcoal(reg, "2099-01-01")
        C.carry_shop(self.coal, m)
        self.assertEqual((retired, C.dumps(m), reg), ([], C.dumps(self.coal), self.reg))

    def test_row_is_tbd_charcoal_pickup_only(self):
        (r,) = [r for r in K.desired_rows("shop-charcoal", self.coal) if r["sku"] == "OSS-150001"]
        s, f = r["shop"], json.loads(r["sup"]["facts_known"])
        self.assertEqual((s["name"], s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"], s["ship_class"], s["availability"]),
                         ("Duracubes Coconut Charcoal Cubes, 72 cubes", "charcoal", 0, 0, 0, 1, "pickup_only", "in_store_uncounted"))
        self.assertTrue(r["sup"]["family"].startswith("charcoal-"))   # charcoal wherever the back office moves it
        self.assertEqual((f["photo"], f["brand"], f["count"], f["weight_g"]), ("own", "Duracubes", 72, None))
        self.assertTrue(f["needs_confirm"] and f["confirm_why"])
        for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450)), ("-l", (1440, 1800))):
            from PIL import Image
            with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))

    def test_live_file_matches_and_adds_only(self):
        text = (C.CATALOG / "live" / "missing-items-2-2026-11-27.sql").read_text(encoding="utf-8")
        part1 = live_sections("missing-items-2-2026-11-27.sql")["shop-charcoal"].split("-- Two of the shop's hookahs")[0]   # part 2: hookah names
        # a frozen record of what ran live on 2026-11-27 (master c8f21b65...): never regenerated. Its OSS-150001 lines must still be
        # what the seed writes for that row today; later rows of the master (OSS-150002, missed1-2026-11-30.sql) are not in it.
        self.assertIn("master sha256 c8f21b65fdc15a99ebd35774e4f078f10808e449de87757a61eef172e945a8da", part1)
        sweep = "UPDATE products SET availability = 'dropped' WHERE supplier_id"
        rows = lambda t: [l for l in t.splitlines() if "'OSS-150001'" in l and not l.startswith(("--", sweep))]
        self.assertTrue(rows(part1))
        self.assertEqual(rows(part1), rows(K.seed_sql("shop-charcoal", self.coal)))
        self.assertNotIn("DELETE", chr(10).join(l for l in text.splitlines() if not l.startswith("--")))

    def test_apply_twice_is_stable(self):
        p1 = K.apply_supplier(self.con, "shop-charcoal", self.coal)
        self.assertEqual(p1["added"], ["OSS-150001", "OSS-150002"])
        p2 = K.apply_supplier(self.con, "shop-charcoal", self.coal)
        self.assertEqual((len(p2["added"]), len(p2["changed"]), len(p2["retired"])), (0, 0, 0))


class TestMissed1(Base):
    """The owner's Drive folder "One stop potential missed" (2026-11-30): its one product not on the site, the LT Aluminium Foil
    box (OSS-150002, pinned), in Heat as foil (never charcoal), Price TBD, not counted, on its own cut-out photo, Needs info;
    missed1-2026-11-30.sql adds only that row. The 38 mm Zanobia box in the folder is not a new number: it is OSS-9116, retired on
    2026-11-29 and restored on 2026-11-30 (owner: "If there's a picture of one then they have it"; restore-9116-2026-11-30.sql)."""
    LIVE = "missed1-2026-11-30.sql"

    def test_row_is_tbd_foil_in_heat_with_its_photo(self):
        coal = C.load_master("shop-charcoal")
        (r,) = [r for r in K.desired_rows("shop-charcoal", coal) if r["sku"] == "OSS-150002"]
        s, f = r["shop"], json.loads(r["sup"]["facts_known"])
        self.assertEqual((s["name"], s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"], s["ship_class"]),
                         ("LT Aluminium Foil", "heat", 0, 0, 0, 1, "in_store_uncounted", "standard"))   # foil can ship once weighed; weight unknown (1 g + weight_g null) keeps it pickup or local
        self.assertTrue(r["sup"]["family"].startswith("foil-"))   # foil: never a charcoal row, wherever it is moved
        self.assertEqual((f["photo"], f["brand"], f["material"], f["count"], f["weight_g"]), ("own", "LT", "Foil", None, None))
        self.assertTrue(f["needs_confirm"] and f["confirm_why"])
        self.assertTrue(self.reg["skus"]["OSS-150002"].get("pinned"))
        self.assertEqual(self.reg["skus"]["OSS-9116"]["status"], "active")   # restored 2026-11-30, the same number
        from PIL import Image
        for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
            with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))

    def test_live_file_matches_and_touches_only_its_row(self):
        import live_missed1 as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.assertEqual(text, L.sql())
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)   # no whole-supplier sweep
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)), {"OSS-150002"})   # (the supplier row's block 'OSS-15NNNN' is not a SKU)
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("allnow-2026-11-29.sql"))

    def test_adds_one_row_and_a_second_run_changes_nothing(self):
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        self.con.executescript((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"))
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        self.assertEqual({s for s in after if before.get(s) != after[s]}, {"OSS-150002"})
        self.assertEqual(after["OSS-150002"], (1, 0, 0, "heat"))   # on view, never a price
        self.con.executescript((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"))
        self.assertEqual(after, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")})


class TestTruthFixes(unittest.TestCase):
    """The shop photos are the truth (owner 2026-11-28): the high-confidence facts read off the shop's photos, in the masters
    (kept over a rebuild), and a live file that only replaces the old wrong value and never a field the shop has changed."""
    @classmethod
    def setUpClass(cls):
        import live_truth as T
        cls.T = T
        cls.m = {s: C.load_master(s) for s in ("charcoal-foil", "shop-hoses")}

    def cell(self, sup, fam, sku, path):
        _, o, k = self.T.cell_at(self.m[sup], fam, sku, path)
        return o[k]

    def test_masters_hold_the_photo_facts_and_keep_their_keys(self):
        for sup, fam, sku, path, old, new, src in self.T.MASTER:
            c = self.cell(sup, fam, sku, path)
            self.assertEqual((c["v"], c["src"]), (new, src), f"{sku or fam} {path}")
            self.assertTrue(src.startswith(C.TRUTH))
        reg = C.load_registry()
        self.assertEqual(reg["skus"]["OSS-120003"]["key"], "hose-khalil-maamoon-disposable-hose#red")   # the colour's name changed, never its number
        for sku in self.T.ZANOBIA:
            self.assertTrue(reg["skus"][sku]["key"].startswith("hose-zanobia-disposable-ice-hose#"))
        # OSS-9116's 33 mm rename was superseded (owner 2026-11-29), and the box is back as the 38 mm box (owner 2026-11-30)
        self.assertFalse(any("9116" in json.dumps(r) for r in self.T.MASTER + self.T.MASTER2 + self.T.MASTER3))
        z = next(f for f in self.m["charcoal-foil"]["families"] if f["family_id"] == "charcoal-oss-9116")
        self.assertEqual((z["facts"]["size"]["v"], z["variants"][0]["label"]["v"]), ("38 mm", "100 tablets, 38 mm"))
        self.assertNotIn("33 mm", json.dumps(z))

    def test_truth_survives_a_rebuild(self):
        for sup, m in self.m.items():
            new = copy.deepcopy(m)   # what a rebuild from the list or the recording gives: the old facts and flags back
            for s, fam, sku, path, old, _, _ in self.T.MASTER:
                if s == sup:
                    _, o, k = self.T.cell_at(new, fam, sku, path)
                    o[k] = C.cell(old, "list:rebuilt")
            for (s, fam), (drop, add) in self.T.FLAGS.items():
                if s == sup:
                    f = next(f for f in new["families"] if f["family_id"] == fam)
                    f["flags"] = [x for x in f["flags"] if x not in add] + drop
                    f.pop("truth_flags")
            C.carry_truth(m, new)
            self.assertEqual(C.dumps(new), C.dumps(m), sup)
        # a flag a later rebuild adds is kept (only the answered question stays answered)
        old = copy.deepcopy(self.m["charcoal-foil"])
        of = next(f for f in old["families"] if f["family_id"] == "charcoal-oss-9125")
        of["truth_flags"] = {"drop": ["NEEDS SHOP: an answered question"], "add": ["Answered from the photo"]}
        new = copy.deepcopy(self.m["charcoal-foil"])
        f = next(f for f in new["families"] if f["family_id"] == "charcoal-oss-9125")
        f["flags"] = ["NEEDS SHOP: an answered question", "a new flag from the list"]
        C.carry_truth(old, new)
        self.assertIn("a new flag from the list", f["flags"]); self.assertNotIn("NEEDS SHOP: an answered question", f["flags"])
        self.assertIn("Answered from the photo", f["flags"])

    def test_seed_rows_carry_the_new_facts(self):
        rows = {r["sku"]: r for s in self.m for r in K.desired_rows(s, self.m[s])}
        self.assertEqual((rows["OSS-9116"]["shop"]["name"], rows["OSS-9116"]["shop"]["price_cents"]),
                         ("Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1299))   # back on the catalogue as the 38 mm box (owner 2026-11-30)
        self.assertEqual(json.loads(rows["OSS-9125"]["sup"]["facts_known"])["shape"], "Cube")
        self.assertIsNone(json.loads(rows["OSS-9125"]["sup"]["facts_known"])["weight_g"])   # the shipping weight is not a photo fact here
        for sku in self.T.ZANOBIA:
            self.assertEqual(rows[sku]["shop"]["name"], "Zanobia Disposable Hose")
            self.assertTrue(rows[sku]["sup"]["img"].startswith("hose/zanobia-disposable-ice-hose-"))   # same photo files
        self.assertEqual((rows["OSS-120003"]["sup"]["variant_label"], rows["OSS-120003"]["sup"]["img"]),
                         ("Clear white with red handle", "hose/khalil-maamoon-disposable-hose-red"))
        self.assertEqual(rows["OSS-120003"]["sup"]["swatch_hex"], "#f3f1ea")

    def test_descriptions_sql_gives_each_colour_its_own_line_after_the_family(self):
        lines = (C.OUT / "descriptions.sql").read_text(encoding="utf-8").splitlines()
        at = lambda needle: next(i for i, l in enumerate(lines) if needle in l)
        for sku, (old, new, _) in self.T.DESC.items():
            self.assertIn(K.q(self.T.W.strip(new)), lines[at(f"WHERE sku = '{sku}';")])   # less its colour count (live_colourwording.py)
        self.assertLess(at("WHERE family = 'ace-tsar-molotov'"), at("WHERE sku = 'OSS-100081'"))
        self.assertLess(at("WHERE family = 'ace-makloud-gold'"), at("WHERE sku = 'OSS-100266'"))

    def test_live_file_is_the_generator_output_and_touches_no_price_stock_or_switch(self):
        text = self.T.OUT.read_text(encoding="utf-8")
        self.assertEqual(text, self.T.live_sql())
        body = [l for l in text.splitlines() if l and not l.startswith("--")]
        for l in body:
            if l.startswith("UPDATE"):
                sets = l.split(" WHERE ")[0]
                self.assertNotRegex(sets, r"\b(price_cents|stock|active|listed|availability|weight_g|cost_cents)\s*=")
        self.assertNotIn("DELETE", "\n".join(body))
        self.assertNotIn("OSS-100114", "\n".join(body))   # its colour row was medium confidence: left for the owner
        for skip in ("OSS-140049", "OSS-9661", "OSS-9662", "OSS-9663", "OSS-9664", "OSS-140013", "OSS-140073", "OSS-120025"):
            self.assertNotIn(skip, "\n".join(body))

    def test_audit2_file_is_the_generator_output_and_touches_no_price_stock_or_switch(self):
        text = self.T.OUT2.read_text(encoding="utf-8")
        self.assertEqual(text, self.T.live_sql2())
        body = [l for l in text.splitlines() if l and not l.startswith("--")]
        for l in body:
            if l.startswith("UPDATE"):
                self.assertNotRegex(l.split(" WHERE ")[0], r"\b(price_cents|stock|active|listed|availability|weight_g|cost_cents)\s*=")
        self.assertNotIn("DELETE", "\n".join(body))
        for skip in ("OSS-9661", "OSS-9662", "OSS-9663", "OSS-9664", "OSS-9117", "OSS-9312"):   # left for the owner
            self.assertNotIn(skip, "\n".join(body))
        self.assertTrue(all(" tin" not in new for _, new, _ in self.T.DESC2.values()))
        rows = {r["sku"]: r for r in K.desired_rows("charcoal-foil", self.m["charcoal-foil"])}
        self.assertEqual(rows["OSS-9126"]["shop"]["name"], "Coco Nara Charcoal Cubes, 120 pieces")
        self.assertEqual(json.loads(rows["OSS-9126"]["sup"]["facts_known"])["shape"], "Cube")
        self.assertEqual(rows["OSS-9126"]["shop"]["price_cents"], 1499)   # the price is not touched

    def test_audit2_file_runs_twice_and_leaves_shop_saves(self):
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, note TEXT, supplier_ref TEXT, variant_label TEXT, details TEXT, facts_known TEXT, updated_at TEXT)")
        db.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        D = self.T.DESC2
        db.execute("INSERT INTO products VALUES ('OSS-9126', 'Coco Nara Charcoal, 120 tablets', 'Box of 120 charcoal tablets', 'Coco Nara Charcoal, 120 tablets', '120 tablets', ?, ?, '')",
                   (json.dumps({"variant": "120 tablets", "shape": "Tablet", "description": D["OSS-9126"][0]}), json.dumps({"shape": "Tablet"})))
        db.execute("INSERT INTO products VALUES ('OSS-9641', 'Laziz', '', '', '', ?, '{}', '')", (json.dumps({"description": D["OSS-9641"][0]}),))
        db.execute("INSERT INTO products VALUES ('OSS-9642', 'Laziz', '', '', '', ?, '{}', '')", (json.dumps({"description": "The shop's own words"}),))
        db.execute("INSERT INTO audit_log (actor, action, target, after) VALUES ('shop', 'product.info', 'OSS-9126', '{\"note\": \"Box of 120 charcoal tablets\"}')")
        sql = self.T.OUT2.read_text(encoding="utf-8")
        db.executescript(sql)
        first = db.execute("SELECT * FROM products ORDER BY sku").fetchall()
        n = db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]
        db.executescript(sql)
        self.assertEqual([r[:7] for r in db.execute("SELECT * FROM products ORDER BY sku").fetchall()], [r[:7] for r in first])
        self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], n)
        r = {x[0]: x for x in first}
        self.assertEqual(r["OSS-9126"][1:5], ("Coco Nara Charcoal Cubes, 120 pieces", "Box of 120 charcoal tablets", "Coco Nara Charcoal Cubes, 120 pieces", "120 pieces"))   # the shop's note stays
        self.assertEqual(json.loads(r["OSS-9126"][5])["shape"], "Cube")
        self.assertEqual(json.loads(r["OSS-9641"][5])["description"], D["OSS-9641"][1])
        self.assertEqual(json.loads(r["OSS-9642"][5])["description"], "The shop's own words")

    def test_count9117_file_is_the_generator_output_and_touches_no_price_stock_or_switch(self):
        text = self.T.OUT3.read_text(encoding="utf-8")
        self.assertEqual(text, self.T.live_sql3())
        body = [l for l in text.splitlines() if l and not l.startswith("--")]
        for l in body:
            if l.startswith("UPDATE"):
                self.assertNotRegex(l.split(" WHERE ")[0], r"\b(price_cents|stock|active|listed|availability|weight_g|cost_cents)\s*=")
                self.assertRegex(l, r"WHERE sku = 'OSS-(9117|9509)' AND ")
        self.assertNotIn("DELETE", "\n".join(body))
        self.assertTrue(all("120" not in new and " 100 " in new for _, new, _ in self.T.DESC3.values()))
        rows = {r["sku"]: r for r in K.desired_rows("charcoal-foil", self.m["charcoal-foil"])}
        self.assertEqual(rows["OSS-9117"]["shop"]["name"], "Sultana Charcoal Tablets, 100 tablets, 33 mm")
        self.assertEqual(json.loads(rows["OSS-9117"]["sup"]["facts_known"])["count"], 100)
        self.assertEqual(rows["OSS-9117"]["shop"]["price_cents"], 1000)   # the price is not touched
        self.assertEqual(rows["OSS-9117"]["shop"]["stock"], 10)           # nor the stock

    def test_count9117_file_runs_twice_and_leaves_shop_saves(self):
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, note TEXT, supplier_ref TEXT, variant_label TEXT, details TEXT, facts_known TEXT, price_cents INTEGER, stock INTEGER, updated_at TEXT)")
        db.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        D, old = self.T.DESC3, "Sultana Charcoal Tablets, 120 tablets, 33 mm"
        db.execute("INSERT INTO products VALUES ('OSS-9117', ?, 'Box of 120 charcoal tablets, 33 mm', ?, '120 tablets, 33 mm', ?, ?, 1000, 7, '')",
                   (old, old, json.dumps({"variant": "120 tablets, 33 mm", "shape": "Tablet", "description": D["OSS-9117"][0]}), json.dumps({"count": 120, "size": "33 mm"})))
        db.execute("INSERT INTO products VALUES ('OSS-9509', 'Sultana Charcoal Tablets, single roll, 33 mm', '', '', 'single roll', ?, '{}', 125, 10, '')",
                   (json.dumps({"description": D["OSS-9509"][0]}),))
        sql = self.T.OUT3.read_text(encoding="utf-8")
        db.executescript(sql)
        first = db.execute("SELECT * FROM products ORDER BY sku").fetchall()
        n = db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]
        self.assertEqual(n, 1)   # the rename's audit line
        self.assertEqual(db.execute("SELECT actor, action, target FROM audit_log").fetchone(), ("owner-ruling", "count-9117-2026-11-30", "OSS-9117"))
        n3 = sqlite3.connect(":memory:")   # the master's longer note form changes too
        n3.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, note TEXT, supplier_ref TEXT, variant_label TEXT, details TEXT, facts_known TEXT, price_cents INTEGER, stock INTEGER, updated_at TEXT)")
        n3.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        n3.execute("INSERT INTO products VALUES ('OSS-9117', ?, 'Box of 120 charcoal tablets, 33 mm. In-store pickup only.', '', '', '{}', '{}', 1000, 7, '')", (old,))
        n3.executescript(self.T.OUT3.read_text(encoding="utf-8"))
        self.assertEqual(n3.execute("SELECT note FROM products").fetchone()[0], "Box of 100 charcoal tablets, 33 mm. In-store pickup only.")
        db.executescript(sql)
        self.assertEqual([r[:9] for r in db.execute("SELECT * FROM products ORDER BY sku").fetchall()], [r[:9] for r in first])
        self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], n)
        r = {x[0]: x for x in first}
        self.assertEqual(r["OSS-9117"][1:5], ("Sultana Charcoal Tablets, 100 tablets, 33 mm", "Box of 100 charcoal tablets, 33 mm", "Sultana Charcoal Tablets, 100 tablets, 33 mm", "100 tablets, 33 mm"))
        self.assertEqual(json.loads(r["OSS-9117"][5])["variant"], "100 tablets, 33 mm")
        self.assertEqual(json.loads(r["OSS-9117"][5])["description"], D["OSS-9117"][1])
        self.assertEqual(json.loads(r["OSS-9117"][6]), {"count": 100, "size": "33 mm"})
        self.assertEqual(r["OSS-9117"][7:9], (1000, 7))   # price and stock untouched
        self.assertEqual(json.loads(r["OSS-9509"][5])["description"], D["OSS-9509"][1])
        # a name and note the shop saved in the back office stay the shop's
        db2 = sqlite3.connect(":memory:")
        db2.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, note TEXT, supplier_ref TEXT, variant_label TEXT, details TEXT, facts_known TEXT, price_cents INTEGER, stock INTEGER, updated_at TEXT)")
        db2.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        db2.execute("INSERT INTO products VALUES ('OSS-9117', ?, 'Box of 120 charcoal tablets, 33 mm', ?, '120 tablets, 33 mm', ?, ?, 1000, 7, '')",
                    (old, old, json.dumps({"variant": "120 tablets, 33 mm", "description": D["OSS-9117"][0]}), json.dumps({"count": 120})))
        db2.execute("INSERT INTO audit_log (actor, action, target, after) VALUES ('shop', 'product.edit', 'OSS-9117', ?)",
                    (json.dumps({"name": old, "note": "Box of 120 charcoal tablets, 33 mm"}),))
        db2.executescript(sql)
        self.assertEqual(db2.execute("SELECT name, note, variant_label FROM products").fetchone(), (old, "Box of 120 charcoal tablets, 33 mm", "100 tablets, 33 mm"))
        self.assertEqual(db2.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], 1)
        left = db2.execute(sql.splitlines()[-1]).fetchall()
        self.assertEqual(left, [("OSS-9117", "name note")])

    def test_live_file_fixes_old_rows_leaves_shop_edits_and_runs_twice(self):
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, note TEXT, supplier_id TEXT, supplier_ref TEXT, variant_label TEXT, img TEXT, img_lw INTEGER, details TEXT, facts_known TEXT, swatch_hex TEXT, photo_ver INTEGER, price_cents INTEGER, stock INTEGER, active INTEGER, updated_at TEXT)")
        db.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        D = self.T.DESC
        rows = [
            ("OSS-9116", "Zanobia Charcoal Tablets, 100 tablets, 38 mm", "Box of 100 charcoal tablets, 38 mm. In-store pickup only.", "charcoal-foil",
             "Zanobia Charcoal Tablets, 100 tablets, 38 mm", "100 tablets, 38 mm", "oss-9116-r12", None,
             {"variant": "100 tablets, 38 mm", "photo": "replace", "charcoal": True, "description": OLD_9116_DESC}, {"size": "38 mm", "brand": "Zanobia"}),
            # the shop retyped Cleopatra's note in the full form: the note stays the shop's, the rest is fixed
            ("OSS-9125", "Cleopatra Charcoal, 72 tablets", "Shop's own words", "charcoal-foil", "Cleopatra Charcoal, 72 tablets", "72 tablets", "oss-9125", None,
             {"variant": "72 tablets", "shape": "Tablet", "photo": "approved", "description": D["OSS-9125"][0]}, {"shape": "Tablet"}),
            ("OSS-9649", "Laziz Herbal Molasses Guava, 250 g", "", "shisha", "Laziz Herbal Molasses", "Guava", "", None, {"description": D["OSS-9649"][0]}, {}),
            ("OSS-120017", "Zanobia Disposable Ice Hose", "", "shop-hoses", "x", "White", "hose/a", None, {}, {}),
            ("OSS-120018", "Green Zanobia (shop's name)", "", "shop-hoses", "x", "Green", "hose/b", None, {}, {}),   # renamed by the shop
            ("OSS-120019", "Zanobia Disposable Ice Hose", "", "shop-hoses", "x", "Yellow", "hose/c", None, {}, {}),
            ("OSS-120003", "Khalil Maamoon Disposable Hose", "", "shop-hoses", "x", "Red", "hose/d", None, None, {}),
            ("OSS-100081", "Tsar Molotov X/X+", "", "ace", "TSAR MOLOTOV", "blue", "shop/x", None, {"description": D["OSS-100081"][0]}, {}),
            ("OSS-100084", "Tsar Molotov X/X+", "", "ace", "TSAR MOLOTOV", "green", "shop/y", None, {"description": D["OSS-100084"][0]}, {}),
            ("OSS-100266", "Hookah No. 76", "", "ace", "MAKLOUD GOLD", "gold", "ace/z", None, {"description": D["OSS-100266"][0]}, {}),
            # bystanders: the other Tsar colours keep the family's words; the 33 mm box keeps its own row
            ("OSS-100079", "Tsar Molotov X/X+", "", "ace", "TSAR MOLOTOV", "red", "shop/x", None, {"description": D["OSS-100081"][0]}, {}),
            ("OSS-9115", "Zanobia Charcoal Tablets, 100 tablets, 33 mm", "Box of 100 charcoal tablets, 33 mm", "charcoal-foil", "Zanobia Charcoal Tablets, 100 tablets, 33 mm", "100 tablets, 33 mm", "oss-9115", None, {"variant": "100 tablets, 33 mm"}, {"size": "33 mm"}),
        ]
        for r in rows:
            db.execute("INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?, 0, 999, 7, 1, NULL)", (*r[:8], None if r[8] is None else json.dumps(r[8]), json.dumps(r[9]), "#c2262e" if r[0] == "OSS-120003" else None))
        # the shop saved OSS-120019's name in the full form without changing it (product.edit logs every field it sends)
        db.execute("""INSERT INTO audit_log (actor, action, target, before, after) VALUES ('owner', 'product.edit', 'OSS-120019', '{"name":"Zanobia Disposable Ice Hose"}', '{"name":"Zanobia Disposable Ice Hose","note":""}')""")
        sql = self.T.OUT.read_text(encoding="utf-8")
        db.executescript(sql)
        snap = lambda: db.execute("SELECT * FROM products ORDER BY sku").fetchall()
        once, logs = snap(), db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]
        db.executescript(sql)
        self.assertEqual(snap(), once)   # a second run changes nothing
        self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], logs)
        self.assertEqual(logs, 2 + 1)   # renamed 9125, 120017 (120018: the shop's own name; 120019: saved by the shop) + the shop's save
        p = {r[0]: r for r in db.execute("SELECT sku, name, note, supplier_ref, variant_label, img, details, facts_known, price_cents, stock, active, updated_at FROM products")}
        d = lambda s: json.loads(p[s][6])
        # OSS-9116 is left exactly as it was: its 33 mm rename was superseded by drop-9116-2026-11-29.sql
        self.assertEqual(p["OSS-9116"][1:6], ("Zanobia Charcoal Tablets, 100 tablets, 38 mm", "Box of 100 charcoal tablets, 38 mm. In-store pickup only.",
                                              "Zanobia Charcoal Tablets, 100 tablets, 38 mm", "100 tablets, 38 mm", "oss-9116-r12"))
        self.assertEqual((d("OSS-9116")["description"], d("OSS-9116")["photo"], json.loads(p["OSS-9116"][7])), (OLD_9116_DESC, "replace", {"size": "38 mm", "brand": "Zanobia"}))
        self.assertIsNone(p["OSS-9116"][11])
        self.assertNotIn("OSS-9116", "\n".join(l for l in sql.splitlines() if not l.startswith("--")))
        self.assertEqual((p["OSS-9125"][1], p["OSS-9125"][2], p["OSS-9125"][4]), ("Cleopatra Charcoal Cubes, 72 pieces, 1 kg", "Shop's own words", "72 pieces, 1 kg"))
        self.assertEqual((d("OSS-9125")["shape"], json.loads(p["OSS-9125"][7])["shape"], d("OSS-9125")["description"]), ("Cube", "Cube", D["OSS-9125"][1]))
        self.assertEqual(d("OSS-9649")["description"], D["OSS-9649"][1])
        self.assertEqual([p[s][1] for s in self.T.ZANOBIA], ["Zanobia Disposable Hose", "Green Zanobia (shop's name)", "Zanobia Disposable Ice Hose"])
        self.assertEqual((p["OSS-120003"][4], d("OSS-120003")), ("Clear white with red handle", {"description": D["OSS-120003"][1]}))
        for s in ("OSS-100081", "OSS-100084", "OSS-100266"):
            self.assertEqual(d(s)["description"], D[s][1])
        self.assertEqual(d("OSS-100079")["description"], D["OSS-100081"][0])
        self.assertIsNone(p["OSS-9115"][11])   # untouched
        self.assertTrue(all(r[8:11] == (999, 7, 1) for r in p.values()))   # no price, stock or switch moved
        left = sorted(db.execute(self.T.report_select()).fetchall())
        self.assertEqual(left, [("OSS-120018", "name"), ("OSS-120019", "name"), ("OSS-9125", "note")])
        # a colour the shop named keeps the hose red
        db.execute("""UPDATE products SET variant_label = 'Red', swatch_hex = '#c2262e', details = '{"colour":"Red"}' WHERE sku = 'OSS-120003'""")
        db.executescript(sql)
        self.assertEqual(db.execute("SELECT variant_label, swatch_hex, details FROM products WHERE sku = 'OSS-120003'").fetchone(), ("Red", "#c2262e", '{"colour":"Red"}'))
        self.assertEqual(dict(db.execute(self.T.report_select()).fetchall())["OSS-120003"], "colour description")


OLD_9116_DESC = "The larger Zanobia tablet, 38 mm across, in a box of 100. Also sold one roll at a time."
P_COLS = "CREATE TABLE products (sku TEXT PRIMARY KEY, name TEXT, note TEXT DEFAULT '', price_cents INTEGER, stock INTEGER, active INTEGER, listed INTEGER, availability TEXT, details TEXT, facts_known TEXT, updated_at TEXT)"
A_COLS = "CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)"


class Drop9116(unittest.TestCase):
    """Owner 2026-11-29 ("No there isn't a 38"): OSS-9116 came off the shop; its roll OSS-9508 stayed, linked to no box.
    Undone 2026-11-30 (owner: "If there's a picture of one then they have it"): restore-9116-2026-11-30.sql, tested below."""
    SQL = C.CATALOG / "live" / "drop-9116-2026-11-29.sql"
    RESTORE = C.CATALOG / "live" / "restore-9116-2026-11-30.sql"

    def test_rebuild_keeps_it_as_the_38mm_box_and_links_the_roll(self):
        import copy
        import src_charcoal as S
        self.assertEqual(S.OWNER_DROPPED, {})
        data, photos = S.load(C.INTAKE)
        fams, retired = S.families(data, photos, data["meta"]["source"])
        skus = {v["sku"] for f in fams for v in f["variants"]}
        self.assertTrue({"OSS-9116", "OSS-9115", "OSS-9508"} <= skus)
        self.assertNotIn("OSS-9116", retired)
        roll = next(f for f in fams if f["family_id"] == "charcoal-roll-oss-9508")
        self.assertEqual(roll["facts"]["box_sku"]["v"], "OSS-9116")
        m = C.load_master("charcoal-foil")
        self.assertEqual(C.dumps(next(f for f in m["families"] if f["family_id"] == "charcoal-roll-oss-9508")), C.dumps(roll))
        self.assertNotIn("OSS-9116", m["retired"]); self.assertNotIn("OSS-9116", m["retired_shop"])
        # a rebuild (carry_truth over the list's families) gives the master's 38 mm family, the owner's answer in its flags
        new = copy.deepcopy(m); new["families"] = fams
        C.carry_truth(m, new)
        z = next(f for f in new["families"] if f["family_id"] == "charcoal-oss-9116")
        self.assertEqual(C.dumps(z), C.dumps(next(f for f in m["families"] if f["family_id"] == "charcoal-oss-9116")))
        self.assertEqual((z["variants"][0]["shop"]["display_name"]["v"], z["facts"]["size"]["v"], z["variants"][0]["shop"]["price_cents"]["v"]),
                         ("Zanobia Charcoal Tablets, 100 tablets, 38 mm", "38 mm", 1299))
        self.assertNotIn("NEEDS SHOP: Confirm 38 mm", z["flags"])
        self.assertEqual(C.load_registry()["skus"]["OSS-9116"]["status"], "active")
        d = (C.OUT / "descriptions.sql").read_text(encoding="utf-8")
        self.assertIn(f"'$.description', '{OLD_9116_DESC}'), updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9116'", d)
        self.assertEqual(sum("WHERE sku = 'OSS-9116'" in l for l in d.splitlines()), 1)   # the 38 mm words, never the 33 mm ones

    def test_restore_file_undoes_the_drop_once_and_rolls_back(self):
        rows = [("OSS-9116", "Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1299, 10, 1, 0, "counted", '{"brand":"Zanobia","variant":"100 tablets, 38 mm"}', '{"size":"38 mm"}'),
                ("OSS-9115", "Zanobia Charcoal Tablets, 100 tablets, 33 mm", 999, 10, 1, 0, "counted", '{"brand":"Zanobia"}', '{"size":"33 mm"}'),
                ("OSS-9508", "Zanobia Charcoal Tablets, single roll, 38 mm", 150, 10, 1, 0, "counted", '{"brand":"Zanobia","variant":"single roll","box_sku":"OSS-9116"}', '{"box_sku":"OSS-9116","brand":"Zanobia"}'),
                ("OSS-9507", "Zanobia Charcoal Tablets, single roll, 33 mm", 100, 10, 1, 0, "counted", '{"box_sku":"OSS-9115"}', '{"box_sku":"OSS-9115"}')]
        db = self.fresh(rows)
        snap = lambda: db.execute("SELECT sku, name, price_cents, stock, active, listed, availability, details, facts_known, note FROM products ORDER BY sku").fetchall()
        before = snap()
        db.executescript(self.SQL.read_text(encoding="utf-8"))
        db.execute("UPDATE products SET price_cents = 1349, stock = 4 WHERE sku = 'OSS-9116'")   # the shop moved price and stock meanwhile
        sql = self.RESTORE.read_text(encoding="utf-8")
        n0 = db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]
        db.executescript(sql)
        once, logs = snap(), db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]
        db.executescript(sql)
        self.assertEqual((snap(), db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]), (once, logs))   # safe twice
        self.assertEqual(logs - n0, 3)
        self.assertEqual(db.execute("SELECT DISTINCT actor, action FROM audit_log WHERE id > ?", (n0,)).fetchall(), [("owner-ruling", "restore-9116-2026-11-30")])
        p, b = {r[0]: r for r in once}, {r[0]: r for r in before}
        self.assertEqual(p["OSS-9116"][1:7], ("Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1349, 4, 1, 0, "counted"))   # on again; the shop's price and stock kept
        self.assertEqual(p["OSS-9116"][7:], b["OSS-9116"][7:])
        self.assertEqual(json.loads(p["OSS-9508"][7]), {"brand": "Zanobia", "variant": "single roll", "box_sku": "OSS-9116"})
        self.assertEqual(json.loads(p["OSS-9508"][8]), {"box_sku": "OSS-9116", "brand": "Zanobia"})
        self.assertEqual(p["OSS-9508"][1:7], b["OSS-9508"][1:7]); self.assertEqual(p["OSS-9508"][9], "Single roll from the Zanobia Charcoal Tablets box")
        for s in ("OSS-9115", "OSS-9507"):
            self.assertEqual(p[s], b[s])   # the 33 mm box and its roll untouched
        self.assertEqual([db.execute(l).fetchall() for l in sql.splitlines() if l.startswith("SELECT")], [[], []])   # nothing left by hand
        # without the drop in the audit log (never dropped, or a different row) nothing moves
        db2 = self.fresh([("OSS-9116", "Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1299, 10, 0, 0, "dropped", "{}", "{}"),
                          ("OSS-9508", "x", 150, 10, 1, 0, "counted", '{"brand":"Zanobia"}', '{"box_sku":null}')])
        db2.execute("UPDATE products SET note = 'Single roll of Zanobia charcoal tablets' WHERE sku = 'OSS-9508'")
        db2.executescript(sql)
        self.assertEqual(db2.execute("SELECT active, availability FROM products WHERE sku = 'OSS-9116'").fetchone(), (0, "dropped"))
        self.assertEqual(db2.execute("SELECT note, json_extract(details, '$.box_sku') FROM products WHERE sku = 'OSS-9508'").fetchone(), ("Single roll of Zanobia charcoal tablets", None))
        self.assertEqual(db2.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0], 0)
        # dropped, but 9116 renamed in the back office since: it stays off, and the roll does not name a box that is off
        db4 = self.fresh(rows)
        db4.executescript(self.SQL.read_text(encoding="utf-8"))
        db4.execute("UPDATE products SET name = 'Zanobia 38 (shop name)' WHERE sku = 'OSS-9116'")
        db4.executescript(sql)
        self.assertEqual(db4.execute("SELECT active, availability FROM products WHERE sku = 'OSS-9116'").fetchone(), (0, "dropped"))
        self.assertEqual(db4.execute("SELECT note, json_extract(details, '$.box_sku'), json_extract(facts_known, '$.box_sku') FROM products WHERE sku = 'OSS-9508'").fetchone(),
                         ("Single roll of Zanobia charcoal tablets", None, None))
        self.assertEqual([db4.execute(l).fetchall() for l in sql.splitlines() if l.startswith("SELECT")], [[("OSS-9116", "still off or dropped")], [("OSS-9508", "roll not linked to OSS-9116")]])
        # a note the shop saved in the back office stays the shop's
        db3 = self.fresh(rows)
        db3.executescript(self.SQL.read_text(encoding="utf-8"))
        db3.execute("INSERT INTO audit_log (actor, action, target, after) VALUES ('shop', 'product.info', 'OSS-9508', '{\"note\": \"Single roll of Zanobia charcoal tablets\"}')")
        db3.executescript(sql)
        self.assertEqual(db3.execute("SELECT note, json_extract(details, '$.box_sku') FROM products WHERE sku = 'OSS-9508'").fetchone(),
                         ("Single roll of Zanobia charcoal tablets", "OSS-9116"))
        # the rollback in the header drops it again
        rb = [l[5:] for l in sql.splitlines() if l.startswith("--   UPDATE products")]
        self.assertEqual(len(rb), 2)
        for l in rb:
            db.execute(l)
        p = {r[0]: r for r in snap()}
        self.assertEqual(p["OSS-9116"][4:7], (0, 0, "dropped"))
        self.assertNotIn("box_sku", json.loads(p["OSS-9508"][7]))
        self.assertIsNone(json.loads(p["OSS-9508"][8])["box_sku"])
        self.assertEqual(p["OSS-9508"][9], "Single roll of Zanobia charcoal tablets")
        body = [l for l in sql.splitlines() if l and not l.startswith("--")]
        self.assertNotIn("DELETE", "\n".join(body))
        self.assertFalse(any(" price_cents =" in l.split(" WHERE ")[0] or " stock =" in l.split(" WHERE ")[0] or "img" in l.split(" WHERE ")[0]
                             for l in body if l.startswith("UPDATE")))

    def fresh(self, rows):
        db = sqlite3.connect(":memory:")
        db.execute(P_COLS); db.execute(A_COLS)
        db.executemany("INSERT INTO products (sku, name, price_cents, stock, active, listed, availability, details, facts_known) VALUES (?,?,?,?,?,?,?,?,?)", rows)
        db.execute("UPDATE products SET note = 'Single roll from the Zanobia Charcoal Tablets box' WHERE sku LIKE 'OSS-950_'")
        return db

    def test_live_file_retires_once_unlinks_the_roll_and_rolls_back(self):
        rows = [("OSS-9116", "Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1299, 10, 1, 0, "counted", '{"brand":"Zanobia","variant":"100 tablets, 38 mm"}', '{"size":"38 mm"}'),
                ("OSS-9115", "Zanobia Charcoal Tablets, 100 tablets, 33 mm", 999, 10, 1, 0, "counted", '{"brand":"Zanobia"}', '{"size":"33 mm"}'),
                ("OSS-9508", "Zanobia Charcoal Tablets, single roll, 38 mm", 150, 10, 1, 0, "counted", '{"brand":"Zanobia","variant":"single roll","box_sku":"OSS-9116"}', '{"box_sku":"OSS-9116","brand":"Zanobia"}'),
                ("OSS-9507", "Zanobia Charcoal Tablets, single roll, 33 mm", 100, 10, 1, 0, "counted", '{"box_sku":"OSS-9115"}', '{"box_sku":"OSS-9115"}')]
        db = self.fresh(rows)
        sql = self.SQL.read_text(encoding="utf-8")
        db.executescript(sql)
        snap = lambda: db.execute("SELECT sku, name, price_cents, stock, active, listed, availability, details, facts_known, updated_at FROM products ORDER BY sku").fetchall()
        once, logs = snap(), db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]
        db.executescript(sql)
        self.assertEqual((snap(), db.execute("SELECT COUNT(*) FROM audit_log").fetchone()[0]), (once, logs))   # safe twice
        self.assertEqual(logs, 3)
        notes = dict(db.execute("SELECT sku, note FROM products WHERE sku LIKE 'OSS-950_'").fetchall())
        self.assertEqual(notes, {"OSS-9508": "Single roll of Zanobia charcoal tablets", "OSS-9507": "Single roll from the Zanobia Charcoal Tablets box"})
        p = {r[0]: r for r in once}
        self.assertEqual(p["OSS-9116"][1:7], ("Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1299, 10, 0, 0, "dropped"))   # off; price, stock, name kept
        self.assertEqual(p["OSS-9116"][7:9], rows[0][7:9])
        self.assertEqual(json.loads(p["OSS-9508"][7]), {"brand": "Zanobia", "variant": "single roll"})
        self.assertEqual(json.loads(p["OSS-9508"][8]), {"box_sku": None, "brand": "Zanobia"})   # as the rebuilt catalogue writes it
        self.assertEqual(p["OSS-9508"][1:7], rows[2][1:7])   # still on sale, nothing else moved
        for s, r in (("OSS-9115", rows[1]), ("OSS-9507", rows[3])):
            self.assertEqual(p[s][:9], r)   # the 33 mm box and its roll untouched
            self.assertIsNone(p[s][9])
        # a 9116 that is not the row it was (repriced since) is left alone
        db2 = self.fresh([("OSS-9116", "Zanobia Charcoal Tablets, 100 tablets, 38 mm", 1399, 10, 1, 0, "counted", "{}", "{}")])
        db2.executescript(sql)
        self.assertEqual(db2.execute("SELECT active, availability FROM products").fetchone(), (1, "counted"))
        # the rollback in the header puts both back
        rb = [l[5:] for l in sql.splitlines() if l.startswith("--   UPDATE products")]
        self.assertEqual(len(rb), 2)
        for l in rb:
            db.execute(l)
        p = {r[0]: r for r in snap()}
        self.assertEqual(p["OSS-9116"][4:7], (1, 0, "counted"))
        self.assertEqual(json.loads(p["OSS-9508"][7])["box_sku"], "OSS-9116")
        self.assertEqual(json.loads(p["OSS-9508"][8])["box_sku"], "OSS-9116")
        self.assertEqual(db.execute("SELECT note FROM products WHERE sku = 'OSS-9508'").fetchone()[0], "Single roll from the Zanobia Charcoal Tablets box")
        body = [l for l in sql.splitlines() if l and not l.startswith("--")]
        self.assertNotIn("DELETE", "\n".join(body))
        self.assertFalse(any(" price_cents =" in l.split(" WHERE ")[0] or " stock =" in l.split(" WHERE ")[0] for l in body if l.startswith("UPDATE")))


SHOP_PHOTOS_GUARD = " AND NOT EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130029');"


class TestShopPhotosRunOnce(Base):
    """shop-photos-2026-11-27.sql is never re-run: a re-run after missing-items hid 39 rows (OSS-120032, 120033, 130029-130065)
    and rewrote photos later files had moved (breakers, 2026-11-28/29). Every UPDATE waits on OSS-130029, which missing-items
    brings, so the first run still does its work and a second run after missing-items changes nothing."""
    def test_every_update_is_guarded(self):
        text = (C.CATALOG / "live" / LIVE_SHOP).read_text(encoding="utf-8")
        body = [l for l in text.splitlines() if not l.startswith("--")]
        self.assertTrue(body)
        for l in body:
            self.assertFalse(l.startswith("DELETE"), l[:80])
            if l.startswith("UPDATE") or l.startswith("INSERT OR IGNORE INTO catalog_imports"):
                self.assertTrue(l.endswith(SHOP_PHOTOS_GUARD.replace(" AND ", " WHERE ", 1) if l.startswith("INSERT") else SHOP_PHOTOS_GUARD), l[:100])
            else:
                self.assertTrue(l.startswith("INSERT OR IGNORE INTO "), l[:100])   # a row already there is left alone
        self.assertIn("NEVER RE-RUN THIS FILE", text)
        self.assertNotIn("Safe to run twice", text)

    def test_second_run_after_missing_items_changes_nothing(self):
        con = self.con
        live = lambda f: (C.CATALOG / "live" / f).read_text(encoding="utf-8")
        con.executescript(live(LIVE_SHOP))   # the first run, as live: the 28 bowls come in, the Starbuzz hoses get their length
        self.assertEqual(con.execute("SELECT COUNT(*) FROM products WHERE supplier_id = 'shop-bowls'").fetchone()[0], 28)
        self.assertEqual(con.execute("SELECT COUNT(*) FROM products WHERE sku BETWEEN 'OSS-120021' AND 'OSS-120024' AND json_extract(facts_known, '$.length') IS NOT NULL").fetchone()[0], 4)
        for f in (LIVE_HOOKAHS, LIVE_MISSING, "drive2-2026-11-28.sql"):   # then what came after it live
            con.executescript(live(f))
        cols = "sku, name, price_cents, stock, active, listed, availability, img, family, variant_label, facts_known, updated_at"
        before = {r[0]: r for r in con.execute(f"SELECT {cols} FROM products")}
        hidden = ["OSS-120032", "OSS-120033"] + [f"OSS-1300{n}" for n in range(29, 66)]
        self.assertEqual(len(hidden), 39)
        self.assertEqual([s for s in hidden if before[s][6] == "dropped"], [])
        n = con.total_changes
        con.executescript(live(LIVE_SHOP))   # the re-run the breaker found
        self.assertEqual(con.total_changes - n, 0)
        self.assertEqual({r[0]: r for r in con.execute(f"SELECT {cols} FROM products")}, before)


class TestUndropKeepsRetired(Base):
    """drive2's and batch3's per-row 'dropped' guards bring back a row a sweep hid (still on view), never one retired on purpose
    (switched off and dropped, as drop-9116-2026-11-29.sql does; breaker, 2026-11-29)."""
    def test_guards_need_the_row_on_view(self):
        con = self.con
        for f in ("drive2-2026-11-28.sql", "batch3-2026-11-29.sql"):
            text = (C.CATALOG / "live" / f).read_text(encoding="utf-8")
            guards = [l for l in text.splitlines() if l.startswith("UPDATE products SET availability = ")]
            self.assertTrue(guards, f)
            for l in guards:
                self.assertTrue(l.endswith("AND availability = 'dropped' AND (active <> 0 OR listed <> 0);"), l[:120])
            self.assertNotIn("Safe to run twice", text, f)
        con.executescript(live_sections(LIVE_HOOKAHS)["shop-hookahs"])
        con.executescript(live_sections(LIVE_MISSING)["shop-hoses"])
        text = (C.CATALOG / "live" / "drive2-2026-11-28.sql").read_text(encoding="utf-8")
        con.executescript(text)
        con.execute("UPDATE products SET availability = 'dropped' WHERE sku = 'OSS-140028'")                            # a sweep hid it
        con.execute("UPDATE products SET availability = 'dropped', active = 0, listed = 0 WHERE sku = 'OSS-140029'")   # retired on purpose
        con.executescript("\n".join(l for l in text.splitlines() if l.startswith("UPDATE products SET availability = ")))
        got = dict(con.execute("SELECT sku, availability FROM products WHERE sku IN ('OSS-140028', 'OSS-140029')").fetchall())
        self.assertEqual(got, {"OSS-140028": "in_store_uncounted", "OSS-140029": "dropped"})
        # the header's one recovery statement does the same
        head = [l[4:].strip() for l in text.splitlines()[:60] if l.startswith("--   UPDATE products SET availability") or l.startswith("--     AND ((sku BETWEEN")]
        self.assertEqual(len(head), 2)
        con.execute("UPDATE products SET availability = 'dropped' WHERE sku = 'OSS-140028'")
        con.execute(" ".join(head).rstrip(";"))
        got = dict(con.execute("SELECT sku, availability FROM products WHERE sku IN ('OSS-140028', 'OSS-140029')").fetchall())
        self.assertEqual(got, {"OSS-140028": "in_store_uncounted", "OSS-140029": "dropped"})


class TestHosePhotoGuard(unittest.TestCase):
    """photos_hoses.py never publishes a counter shot (owner rule 2026-11-28): only a hose's own IMG_NNNN shot passes; the
    IMG_20261125_* counter photos and the "Star_buzz_are..." file are skipped, never opened (breaker, 2026-11-29)."""
    def test_only_own_shots_pass(self):
        import photos_hoses as P
        import src_shop_hoses as H
        self.assertTrue(P.own_shot("IMG_0565"))
        for name in ("IMG_20261125_213739_415", "IMG_20261125_213800_001", "Star_buzz_are_76.5_inches", "IMG_12345", "IMG_05a5", "PXL_0565"):
            self.assertFalse(P.own_shot(name), name)
        shots = [photo for *_x, shots, _w in H.HOSES for photo, _c, _n in shots]
        self.assertIn("IMG_20261125_213739_415", shots)   # the green Simba's counter shot is listed, so the guard is what stops it
        for photo in shots:
            if photo in H.GENERATED or "20261125" in photo or not photo.startswith("IMG_"):
                self.assertFalse(P.own_shot(photo), photo)

    def test_counter_shot_is_never_opened(self):
        import photos_hoses as P
        with tempfile.TemporaryDirectory() as d:   # no crops at all: opening one would raise FileNotFoundError, not this refusal
            with self.assertRaises(SystemExit) as e:
                P.main(Path(d), {"IMG_20261125_213739_415"})
            self.assertIn("not a hose photo", str(e.exception))


ALLNOW_BOWLS = [f"OSS-13{n:04d}" for n in range(68, 115)]   # "One stop batch 3": 47 bowls, numbers pinned by photo (B3B_SKU)
ALLNOW_TUMBLERS = ["OSS-140162", "OSS-140163", "OSS-140164", "OSS-140165", "OSS-140166", "OSS-140167"]   # src_shop_hookahs.BATCH_HELD
ALLNOW_HELD = ["OSS-140114", "OSS-140149", "OSS-140150", "OSS-140152", "OSS-140155", "OSS-140159", "OSS-140160", "OSS-140161",
               "OSS-140162", "OSS-140163", "OSS-140164", "OSS-140165", "OSS-140166", "OSS-140167", "OSS-140168", "OSS-140169", "OSS-140170",
               "OSS-140211"]   # OSS-140211: the shop's smoky ACE wood-spider hookah (held as OSS-100222; same model as OSS-140126)


# The owner's cobra hookah (2026-11-30, src_shop_hookahs.BATCH_OWNER): from his product picture, not a shop photo; Price TBD,
# flagged to confirm in the shop; goes live with cobra-sort-2026-11-30.sql (786 px source: no 1440 photo)
COBRA = ["OSS-140212"]


class TestCobra(Base):
    LIVE = "cobra-sort-2026-11-30.sql"

    def test_row_matches_master_and_is_flagged(self):
        hk = C.load_master("shop-hookahs")
        (f, v), = [(f, v) for f, v in C.iter_variants(hk) if v["sku"] in COBRA]
        self.assertEqual((f["name"]["v"], f["category"], v["colour"]["v"]), ("Hookah, cobra stand with skull base", "hookahs", "Bronze and clear"))
        self.assertTrue(v["confirm"]["v"].startswith("confirm in shop"))
        self.assertIn("the owner's", v["photo"]["src"]); self.assertNotIn("BiRefNet", v["photo"]["src"])
        self.assertTrue(self.reg["skus"]["OSS-140212"]["pinned"]); self.assertEqual(self.reg["next"]["14"], 213)
        insert = [l for l in K.seed_sql("shop-hookahs", hk).splitlines() if l.startswith("INSERT OR IGNORE") and "'OSS-140212'" in l]
        self.assertEqual(len(insert), 1)
        self.assertIn(insert[0], (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"))

    def test_runs_twice_and_touches_only_its_rows(self):
        m = copy.deepcopy(C.load_master("shop-hookahs"))   # the master as the live database has it: everything but the cobra
        for f in m["families"]:
            f["variants"] = [v for v in f["variants"] if v["sku"] not in COBRA]
        m["families"] = [f for f in m["families"] if f["variants"]]
        self.con.executescript(K.seed_sql("shop-hookahs", m))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, sort, listed, active, price_cents, availability FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, sort, listed, active, price_cents, availability FROM products")}
        self.assertEqual({s for s in after if before.get(s) != after[s]}, {"OSS-140212", "OSS-140149", "OSS-140155", "OSS-140159", "OSS-140160", "OSS-140161"})
        self.assertEqual([after[s][0] for s in ("OSS-140149", "OSS-140155", "OSS-140159", "OSS-140160", "OSS-140161")], [5901, 5902, 5903, 5904, 5905])
        self.assertEqual(after["OSS-140212"][1:], (1, 0, 0, "in_store_uncounted"))
        self.assertEqual(after["OSS-140149"][0], 5901)
        self.con.executescript(text)
        self.assertEqual(after, {r[0]: r[1:] for r in self.con.execute("SELECT sku, sort, listed, active, price_cents, availability FROM products")})
        # a cobra retired on purpose (off and unlisted) stays retired on a re-run
        self.con.executescript("UPDATE products SET listed = 0, active = 0, availability = 'dropped' WHERE sku = 'OSS-140212'")
        self.con.executescript(text)
        self.assertEqual(self.con.execute("SELECT availability FROM products WHERE sku = 'OSS-140212'").fetchone()[0], "dropped")


class TestAllNow(Base):
    """allnow-2026-11-29.sql (owner 2026-11-29: every item on the site now, best photo there is, Price TBD; prices and the photo
    clean-up follow): batch 3's bowls and batch 2's held items as new rows, the Titanium single rolls on view. No Ace row is
    touched (breaker 2026-11-29: the shop's Panda and Cutie units are other colours than the slots they were matched to, and the
    smoky spider is OSS-140126's model, its own card here). Never a made-up price; every new name on Needs info."""
    LIVE = "allnow-2026-11-29.sql"

    def test_live_file_matches_masters_and_is_seeded_last(self):
        import live_allnow as L
        self.assertEqual((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"), L.sql())
        self.assertEqual(sorted(L.bowl_skus()), ALLNOW_BOWLS)
        self.assertEqual(sorted(L.hookah_skus()), ALLNOW_HELD)
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("photos7-2026-11-29.sql"))
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.assertNotIn("availability = 'dropped' WHERE", text.split("-- Rollback")[0])   # no whole-supplier sweep
        for sku in ("OSS-9510", "OSS-9511", "OSS-9512"):
            self.assertIn(sku, text)
        self.assertNotIn("supplier_id = 'ace'", text)   # no Ace row touched
        self.assertNotIn("sku = 'OSS-100222'", text)   # the Ace Spider slot is never written

    def test_new_rows_pinned_priced_never_and_photographed(self):
        pc = C.STORE / "public" / "img" / "pc"
        for sup, skus in (("shop-bowls", ALLNOW_BOWLS), ("shop-hookahs", ALLNOW_HELD)):
            got = {v["sku"]: (f, v) for f, v in C.iter_variants(C.load_master(sup)) if v["sku"] in set(skus)}
            self.assertEqual(sorted(got), skus, sup)
            for sku, (f, v) in got.items():
                self.assertTrue(self.reg["skus"][sku].get("pinned"), sku)
                self.assertIsNone(v["shop"]["price_cents"]["v"], sku)
                self.assertTrue(v["confirm"]["v"], sku)
                self.assertIn(v["photo"]["status"], ("ready", "shop"), sku)
                for suf in ("", "-m", "-s"):
                    self.assertTrue((pc / f"{v['photo']['img']}{suf}.webp").exists(), v["photo"]["img"] + suf)

    def test_brand_only_where_printed(self):
        import src_shop_bowls as B
        branded = {name for name, brand, *_r in B.BATCH3_BOWLS if brand}
        self.assertEqual(branded, {"MYA Bowl, ribbed top", "MYA Bowl, straight stem"})
        self.assertTrue(all(name.startswith("MYA ") == bool(brand) for name, brand, *_r in B.BATCH3_BOWLS))

    def test_smoky_spider_is_its_own_card_not_the_ace_slot(self):
        hk = C.load_master("shop-hookahs")
        v = {v["sku"]: (f, v) for f, v in C.iter_variants(hk)}
        f, x = v["OSS-140211"]
        self.assertEqual((f["name"]["v"], x["colour"]["v"]), ("ACE Hookah, wood spider stem, smoky fluted base", "Smoky and natural wood"))
        self.assertNotEqual(f["family_id"], v["OSS-140126"][0]["family_id"])
        ace = {v["sku"]: v for _f, v in C.iter_variants(C.load_master("ace"))}
        self.assertEqual(ace["OSS-100222"]["photo"]["img"], "ace/ace-spider-p64-black")   # the Ace slot keeps its own catalogue photo, off view

    def test_runs_after_everything_and_lists_only_its_rows(self):
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents FROM products")}
        self.con.executescript((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"))
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents FROM products")}
        changed = {s for s in after if before.get(s) != after[s]}
        self.assertEqual(changed, set(ALLNOW_BOWLS) | set(ALLNOW_HELD) | {"OSS-9510", "OSS-9511", "OSS-9512"})
        self.assertTrue(all(after[s] == (1, 0, 0) for s in changed), {s: after[s] for s in changed if after[s] != (1, 0, 0)})   # on view, never a price
        self.con.executescript((C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8"))   # a second run changes nothing
        self.assertEqual(after, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents FROM products")})


class TestBatch4(Base):
    """The owner's Drive folder "One stop batch 4" (2026-12-03): 86 kitchen and serving pieces (src_shop_home.ITEMS, pinned
    OSS-160001..160086), each its own card in Misc on its own cut-out photo, Price TBD, not counted, Needs info, no colour data;
    every one of the folder's 303 photos is a product's photo, the listed Majalis tub (OSS-9683) or a named non-product shot.
    batch4-2026-12-03.sql adds only those rows and is safe twice."""
    LIVE = "batch4-2026-12-03.sql"

    def test_every_photo_accounted_for_and_skus_pinned(self):
        import src_shop_home as H
        used = [p for it in H.ITEMS for p in it[4]]
        self.assertEqual(len(used), len(set(used)))
        self.assertEqual(len(used) + len(H.LISTED) + len(H.NOT_PRODUCT), 303)
        self.assertFalse(set(used) & (set(H.LISTED) | set(H.NOT_PRODUCT)))
        skus = [it[0] for it in H.ITEMS]
        self.assertEqual(skus, [f"OSS-16{n:04d}" for n in range(1, 87)])
        for s in skus:
            self.assertTrue(self.reg["skus"][s].get("pinned"))
            self.assertEqual(self.reg["skus"][s]["supplier"], "shop-home")

    def test_rows_are_tbd_misc_on_own_photo_without_colour(self):
        from PIL import Image
        import live_batch4 as L
        m = C.load_master("shop-home")
        C.validate_master(m, self.reg)
        # the shop-home master also holds the folder's later colognes (TestBatch4Colognes); these are batch 4's own 86
        rows = [r for r in K.desired_rows("shop-home", m) if r["sku"] in set(L.SKUS)]
        self.assertEqual(len(rows), 86)
        self.assertEqual(len({r["shop"]["sort"] for r in rows}), 86)
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"]),
                             ("misc", 0, 0, 0, 1, "in_store_uncounted"))
            self.assertEqual((r["sup"]["variant_label"], r["sup"]["swatch_hex"], r["sup"]["img_lw"]), ("", None, None))   # no colour data, 720 px
            self.assertTrue(r["sup"]["family"].startswith("home-"))
            self.assertEqual((f["photo"], f["weight_g"]), ("own", None))
            self.assertTrue(f["needs_confirm"] and f["confirm_why"])
            self.assertNotIn("colour", json.dumps(f).lower().replace("colours", ""))
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                    self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))

    def test_live_file_matches_and_touches_only_its_rows(self):
        import live_batch4 as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        # the file as it ran: every line still the generator's; the master's hash moved when the colognes joined it (as batch 5)
        keep = lambda t: [l for l in t.splitlines() if not l.startswith("-- master sha256")]
        self.assertEqual(keep(text), keep(L.sql()))
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)   # no whole-supplier sweep
        self.assertNotIn("catalog_imports", body)
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)), set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("restore-9116-2026-11-30.sql"))

    def test_adds_its_rows_and_a_second_run_changes_nothing(self):
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('misc', 'Misc', 'bone', 9, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        import live_batch4 as L
        self.assertEqual({s for s in after if before.get(s) != after[s]}, set(L.SKUS))
        self.assertTrue(all(after[s] == (1, 0, 0, "misc") for s in L.SKUS))   # on view, never a price
        snap = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")})


class TestBatch4Colognes(Base):
    """The colognes the owner added to "One stop batch 4" later on 2026-12-03 (src_shop_cologne4.ITEMS, pinned from OSS-160087
    in batch 4's block, supplier shop-home): each its own card in Cologne, Price TBD, not counted, Needs info, ground only once it
    can ship; on the listing photo the owner picked, cut out (720 px) or no photo yet; the web page kept for the back office only.
    batch4-colognes-2026-12-03.sql adds only those rows, after every earlier file, and is safe twice."""
    LIVE = "batch4-colognes-2026-12-03.sql"

    def test_skus_pinned_after_batch4_and_names_from_the_print(self):
        import src_shop_cologne4 as K4
        skus = [it[0] for it in K4.ITEMS]
        self.assertEqual(skus, [f"OSS-16{n:04d}" for n in range(87, 87 + len(skus))])
        self.assertGreater(len(skus), 150)
        self.assertEqual(len({it[4] for it in K4.ITEMS}), len(skus))   # one listing photo per product
        for s in skus:
            self.assertTrue(self.reg["skus"][s].get("pinned"))
            self.assertEqual(self.reg["skus"][s]["supplier"], "shop-home")
        for it in K4.ITEMS:
            self.assertTrue(it[1] and it[3], it[0])
            self.assertTrue(it[5].startswith("http") or it[5].startswith("Google Drive"), it[0])
            size = it[7].get("size")
            if size:   # a size only as printed: ml and/or fl oz, and the name's size is that size
                self.assertRegex(size, r"^(\d+(\.\d+)? ml)?(, )?(\d+(\.\d+)? fl oz)?$")
                self.assertTrue(it[1].endswith(", " + size.split(", ")[0]), it[1])
            self.assertNotRegex(it[1].lower(), r"\b(health|healing|cure|age|adult|id)\b")

    def test_rows_are_tbd_cologne_ground_only_without_colour_data(self):
        from PIL import Image
        import live_batch4_colognes as L
        m = C.load_master("shop-home")
        C.validate_master(m, self.reg)
        rows = [r for r in K.desired_rows("shop-home", m) if r["sku"] in set(L.SKUS)]
        self.assertEqual(len(rows), len(L.SKUS))
        self.assertEqual(len({r["shop"]["sort"] for r in rows}), len(rows))
        with_photo = 0
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"], s["ship_class"], s["glass"]),
                             ("cologne", 0, 0, 0, 1, "in_store_uncounted", "ground_only", 1))
            self.assertEqual((r["sup"]["variant_label"], r["sup"]["swatch_hex"], r["sup"]["img_lw"]), ("", None, None))
            self.assertTrue(r["sup"]["family"].startswith("cologne4-"))
            self.assertEqual(f["weight_g"], None)
            self.assertTrue(f["needs_confirm"] and f["confirm_why"])
            if f["photo"] == "own":
                with_photo += 1
                self.assertTrue(f["photo_src"].startswith("http") or f["photo_src"].startswith("Google Drive"))
                for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                    with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                        self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))
            else:
                self.assertEqual((f["photo"], r["sup"]["img"]), ("none", ""))
        self.assertGreater(with_photo, len(rows) // 2)

    def test_live_file_matches_and_touches_only_its_rows(self):
        import live_batch4_colognes as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        keep = lambda t: [l for l in t.splitlines() if not l.startswith("-- master sha256")]   # the master grew (LATE, 2026-12-04): the run file stays as run
        self.assertEqual(keep(text), keep(L.sql()))
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)   # no whole-supplier sweep
        self.assertNotIn("catalog_imports", body)
        self.assertNotRegex(body, r"\bprice_cents\s*=|\bstock\s*=")   # never a price or a stock count on an existing row
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)), set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("batch5b-2026-12-03.sql"))

    def test_adds_its_rows_and_a_second_run_changes_nothing(self):
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('cologne', 'Cologne', 'amber', 8, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        import live_batch4_colognes as L
        self.assertEqual({s for s in after if before.get(s) != after[s]}, set(L.SKUS))
        self.assertTrue(all(after[s] == (1, 0, 0, "cologne") for s in L.SKUS))   # on view, never a price
        snap = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")})


class TestBatch4Colognes2(Base):
    """Five more colognes the owner added to "One stop batch 4" at 2026-12-03 22:16-22:20 UTC, after batch4-colognes-2026-12-03.sql
    was made (src_shop_cologne4.LATE, pinned OSS-160295..160299, supplier shop-home): 20 ml OUD COLLECTION pocket sprays, each its
    own card in Cologne on the listing photo the owner picked, Price TBD, not counted, Needs info, ground only once it can ship.
    batch4-colognes2-2026-12-04.sql adds only those rows, after batch 6's file, and is safe twice."""
    LIVE = "batch4-colognes2-2026-12-04.sql"

    def test_skus_pinned_after_the_first_list_and_names_from_the_print(self):
        import src_shop_cologne4 as K4
        skus = [it[0] for it in K4.LATE]
        self.assertEqual(skus, [f"OSS-16{n:04d}" for n in range(295, 300)])
        self.assertEqual(K4.ITEMS[-1][0], "OSS-160294")
        self.assertFalse({it[4] for it in K4.LATE} & {it[4] for it in K4.ITEMS})
        for s in skus:
            self.assertTrue(self.reg["skus"][s].get("pinned"))
            self.assertEqual(self.reg["skus"][s]["supplier"], "shop-home")
        for it in K4.LATE:
            self.assertTrue(it[1].startswith("Oud Collection ") and it[1].endswith(" Eau de Parfum, 20 ml"), it[1])
            self.assertIn("OUD COLLECTION", it[3]); self.assertIn("20ml", it[3])
            self.assertEqual((it[2], it[7]), (None, {"size": "20 ml, 0.65 fl oz"}))

    def test_rows_are_tbd_cologne_on_own_photo(self):
        from PIL import Image
        import live_batch4_colognes2 as L
        m = C.load_master("shop-home")
        C.validate_master(m, self.reg)
        rows = [r for r in K.desired_rows("shop-home", m) if r["sku"] in set(L.SKUS)]
        self.assertEqual(len(rows), 5)
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"], s["ship_class"], s["glass"]),
                             ("cologne", 0, 0, 0, 1, "in_store_uncounted", "ground_only", 1))
            self.assertEqual((f["photo"], f["weight_g"]), ("own", None))
            self.assertTrue(f["needs_confirm"] and f["confirm_why"])
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                    self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))

    def test_live_file_matches_and_touches_only_its_rows(self):
        import live_batch4_colognes2 as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        keep = lambda t: [l for l in t.splitlines() if not l.startswith("-- master sha256")]
        self.assertEqual(keep(text), keep(L.sql()))
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)
        self.assertNotIn("catalog_imports", body)
        self.assertNotIn("photo_ok", body)
        self.assertNotRegex(body, r"\bprice_cents\s*=|\bstock\s*=")
        self.assertEqual(set(re.findall(r"'(OSS-\d{4,})'", body)), set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("batch6-2026-12-03.sql"))

    def test_adds_its_rows_and_a_second_run_changes_nothing(self):
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('cologne', 'Cologne', 'amber', 8, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        import live_batch4_colognes2 as L
        self.assertEqual({s for s in after if before.get(s) != after[s]}, set(L.SKUS))
        self.assertTrue(all(after[s] == (1, 0, 0, "cologne") for s in L.SKUS))
        snap = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")})


class TestBatch5(Base):
    """The owner's Drive folder "One stop batch 5" (2026-12-03): 80 home pieces (src_shop_home5.ITEMS, pinned OSS-170001..170080),
    each its own card in Misc on its own photo, Price TBD, not counted, Needs info, no colour data or colour word; every one of the
    folder's 291 photos is a product's photo, batch 4's Dalebrook set (OSS-160009) or a photo held for the owner. Owner sizes only
    as the owner wrote them. batch5-2026-12-03.sql adds only those rows, after batch 4's file, and is safe twice."""
    LIVE = "batch5-2026-12-03.sql"

    def test_every_photo_accounted_for_and_skus_pinned(self):
        import src_shop_home5 as H
        used = [p for it in H.ITEMS for p in it[4]]
        self.assertEqual(len(used), len(set(used)))
        self.assertEqual(len(used) + len(H.LISTED) + len(H.HELD) + len(H.NOT_PRODUCT), 291)
        self.assertFalse(set(used) & (set(H.LISTED) | set(H.HELD) | set(H.NOT_PRODUCT)))
        self.assertTrue(all(it[5] in it[4] for it in H.ITEMS))
        skus = [it[0] for it in H.ITEMS]
        self.assertEqual(skus, [f"OSS-17{n:04d}" for n in range(1, 83)])   # 170081: the sword (batch5b); 170082: the lattice box (batch5c)
        self.assertEqual(set(H.NOT_PRODUCT), {"IMG_4803"})   # the forks photographed by accident: never listed (owner 2026-12-03)
        self.assertEqual(H.HELD, {})
        for s in skus:
            self.assertTrue(self.reg["skus"][s].get("pinned"))
            self.assertEqual(self.reg["skus"][s]["supplier"], "shop-home5")
        colour = re.compile(r"\b(gold(en)?|silver|black|white|red|blue|green|brown|gr[ae]y|copper|bronze|cream|pink|purple|navy|beige|ivory)\b", re.I)
        self.assertEqual([it[1] for it in H.ITEMS if colour.search(it[1])], [])
        # an owner size is the owner's figure as written (inches), and only on the pieces matched to a label
        sized = [(it[1], it[6]["size"][0]) for it in H.ITEMS if "size" in it[6] and it[6]["size"][1].startswith(H.OWNER_SIZE)]
        self.assertEqual(len(sized), 13)
        for name, v in sized:
            self.assertTrue(v.endswith(" in") and name.endswith(", " + v), name)

    def test_rows_are_tbd_misc_on_own_photo_without_colour(self):
        from PIL import Image
        m = C.load_master("shop-home5")
        C.validate_master(m, self.reg)
        rows = K.desired_rows("shop-home5", m)
        self.assertEqual(len(rows), 82)   # 170082: the lattice box (batch5c, owner 2026-12-04)
        sorts = {r["shop"]["sort"] for r in rows}
        self.assertEqual(len(sorts), 82)
        b4 = {r["shop"]["sort"] for r in K.desired_rows("shop-home", C.load_master("shop-home"))}
        self.assertGreater(min(sorts), max(b4))   # after batch 4, never between its rows
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual((s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"]),
                             ("misc", 0, 0, 0, 1, "in_store_uncounted"))
            self.assertEqual((r["sup"]["supplier_id"], r["sup"]["variant_label"], r["sup"]["swatch_hex"], r["sup"]["img_lw"]), ("shop-home5", "", None, None))
            self.assertTrue(r["sup"]["family"].startswith("home5-"))
            self.assertEqual((f["photo"], f["weight_g"]), ("own", None))
            self.assertTrue(f["needs_confirm"] and f["confirm_why"])
            self.assertNotIn("colour", json.dumps(f).lower().replace("colours", ""))
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                    self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))

    def test_live_file_matches_and_touches_only_its_rows(self):
        import live_batch5 as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        # the file as it ran: every line still the generator's, but for the rows changed later (live_batch5b.py)
        keep = lambda t: [l for l in t.splitlines() if not any(s in l for s in L.LATER) and not l.startswith("-- master sha256")]
        self.assertEqual(keep(text), keep(L.sql()))
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)   # no whole-supplier sweep
        self.assertNotIn("catalog_imports", body)
        self.assertNotRegex(body, r"\bprice_cents\s*=|\bstock\s*=")   # never a price or a stock count
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)), set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("batch4-2026-12-03.sql"))

    def test_adds_its_rows_and_a_second_run_changes_nothing(self):
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('misc', 'Misc', 'bone', 9, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        self.con.executescript((C.CATALOG / "live" / "batch4-2026-12-03.sql").read_text(encoding="utf-8"))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        import live_batch5 as L
        self.assertEqual({s for s in after if before.get(s) != after[s]}, set(L.SKUS))
        self.assertTrue(all(after[s] == (1, 0, 0, "misc") for s in L.SKUS))   # on view, never a price
        snap = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")})


class TestBatch5b(Base):
    """The owner's answers on batch 5 (2026-12-03): the sword is listed as OSS-170081 (Price TBD, Misc, its own photo, named only
    'Decorative Sword ...'); OSS-170013 gets "31 L, 38 cm" from its printed model code, nothing else on it moves; the forks are never
    listed. batch5b-2026-12-03.sql runs after batch5's file, touches only those two rows and is safe twice."""
    LIVE = "batch5b-2026-12-03.sql"

    def test_rows(self):
        import src_shop_home5 as H
        it = {i[0]: i for i in H.ITEMS}
        self.assertEqual(it["OSS-170081"][1], "Decorative Sword with Wall Plaque")
        self.assertEqual(it["OSS-170013"][6]["size"][0], "31 L, 38 cm")
        self.assertIn("AL38-31-70", it["OSS-170013"][6]["size"][1])
        self.assertNotIn("IMG_4803", [p for i in H.ITEMS for p in i[4]])
        rows = {r["sku"]: r for r in K.desired_rows("shop-home5", C.load_master("shop-home5"))}
        f = json.loads(rows["OSS-170013"]["sup"]["facts_known"])
        self.assertEqual(f["size"], "31 L, 38 cm")
        s = rows["OSS-170081"]["shop"]
        self.assertEqual((s["category_id"], s["price_cents"], s["stock"], s["active"], s["listed"]), ("misc", 0, 0, 0, 1))
        self.assertNotRegex(rows["OSS-170081"]["sup"]["facts_known"].lower(), r"weapon|knife|blade|age|\bid\b|19\+|adult")

    def test_live_file_matches_and_runs_twice_touching_only_its_rows(self):
        import live_batch5b as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.assertEqual(text, L.sql())
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotRegex(body, r"\bprice_cents\s*=|\bstock\s*=|\bname\s*=")
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)), set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("batch5-2026-12-03.sql"))
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('misc', 'Misc', 'bone', 9, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        for f in ("batch4-2026-12-03.sql", "batch5-2026-12-03.sql"):
            self.con.executescript((C.CATALOG / "live" / f).read_text(encoding="utf-8"))
        q = "SELECT sku, name, listed, active, price_cents, stock, category_id, facts_known FROM products"
        before = {r[0]: r[1:] for r in self.con.execute(q)}
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute(q)}
        self.assertEqual({s for s in after if before.get(s) != after[s]}, {"OSS-170013", "OSS-170081"})
        self.assertEqual(before["OSS-170013"][:6], after["OSS-170013"][:6])   # name, listing, price, stock, section as they were
        self.assertEqual(json.loads(after["OSS-170013"][6])["size"], "31 L, 38 cm")
        self.assertEqual(after["OSS-170081"][1:6], (1, 0, 0, 0, "misc"))
        snap = {r[0]: r[1:] for r in self.con.execute(q + " ORDER BY sku")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute(q + " ORDER BY sku")})


class TestColourWording(unittest.TestCase):
    """Every colour is its own listing (owner, after commit ec43c0a): a description's colour count ("Five colour options from
    Ace.") is no longer true and goes; the rest of the text stays word for word."""
    @classmethod
    def setUpClass(cls):
        import live_colourwording as W
        cls.W = W

    def test_strip_takes_out_only_the_count(self):
        s = self.W.strip
        self.assertEqual(s("A full-size Ace hookah with a slim stem. Ace offers it in five colour options."), "A full-size Ace hookah with a slim stem.")
        self.assertEqual(s("A bright metallic blue stem over a clear, tapered base. Six colour options are listed."), "A bright metallic blue stem over a clear, tapered base.")
        self.assertEqual(s("It is a compact hookah with a colour-matched stem and base, in five colour options."), "It is a compact hookah with a colour-matched stem and base.")
        self.assertEqual(s("A slim piece with a sculpted grip, listed by Ace in one colour option."), "A slim piece with a sculpted grip.")
        self.assertEqual(s("The Isac sits on a ribbed base. Ask us which finishes are in the shop."), "The Isac sits on a ribbed base.")
        self.assertEqual(s("A tall knurled column. Ace's page shows it in several metal tones."), "A tall knurled column.")
        for keep in ("A coloured stem with a matching tray over a clear base.", "A low hookah, pictured with a colour remote for its lights.",
                     "Sultana packs 100 tablets into this box.", ""):
            self.assertEqual(s(keep), keep)
        with self.assertRaises(ValueError):
            s("Five colour options.")

    def test_rebuild_and_live_file_carry_no_colour_count(self):
        d = (C.OUT / "descriptions.sql").read_text(encoding="utf-8")
        self.assertIsNone(re.search(r"colour options?|Ace lists \w+ colours|several metal tones|which finishes", d))
        text = self.W.OUT.read_text(encoding="utf-8")
        body = [l for l in text.splitlines() if l and not l.startswith("--")]
        for l in body:
            if l.startswith("UPDATE"):
                sets = l.split(" WHERE ")[0]
                self.assertRegex(sets, r"^UPDATE products SET details = json_set\(details, '\$\.description', '[^']*(?:''[^']*)*'\), updated_at = ")
                self.assertNotRegex(sets, r"\b(price_cents|stock|active|listed|availability|note|name)\s*=")
                self.assertIn("NOT EXISTS (SELECT 1 FROM audit_log", l)
        self.assertNotIn("DELETE", "\n".join(body))

    def test_live_file_runs_twice_and_leaves_shop_saves(self):
        rows = json.loads(self.W.DESC_FILE.read_text(encoding="utf-8"))
        ch = self.W.changes(rows)
        self.assertEqual(self.W.OUT.read_text(encoding="utf-8"), self.W.live_sql(ch))   # the file is the generator's output
        (skus, old, new), (skus2, old2, _) = ch[0], ch[1]
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, details TEXT, note TEXT, price_cents INTEGER, stock INTEGER, updated_at TEXT)")
        db.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        db.execute("INSERT INTO products VALUES (?, ?, 'a note', 4500, 3, '')", (skus[0], json.dumps({"description": old, "group": "full_size"})))
        db.execute("INSERT INTO products VALUES (?, ?, '', 0, 0, '')", (skus2[0], json.dumps({"description": old2})))
        db.execute("INSERT INTO products VALUES ('OSS-999999', ?, '', 0, 0, '')", (json.dumps({"description": old}),))   # the same words on a SKU this text was never written to
        db.execute("INSERT INTO audit_log (actor, action, target, after) VALUES ('shop', 'product.edit', ?, '{\"description\": \"x\"}')", (skus2[0],))
        # a colour name saved in the full form logs details, but keeps the description as it was: not the shop's word on it
        db.execute("INSERT INTO audit_log (actor, action, target, before, after) VALUES ('shop', 'product.edit', ?, ?, ?)",
                   (skus[0], json.dumps({"details": json.dumps({"description": old})}), json.dumps({"details": json.dumps({"description": old, "colour": "Red"})})))
        sql = self.W.OUT.read_text(encoding="utf-8")
        db.executescript(sql)
        first = db.execute("SELECT sku, details, note, price_cents, stock FROM products ORDER BY sku").fetchall()
        db.executescript(sql)
        self.assertEqual(db.execute("SELECT sku, details, note, price_cents, stock FROM products ORDER BY sku").fetchall(), first)
        r = {x[0]: x for x in first}
        self.assertEqual(json.loads(r[skus[0]][1]), {"description": new, "group": "full_size"})
        self.assertEqual(r[skus[0]][2:], ("a note", 4500, 3))
        self.assertEqual(json.loads(r[skus2[0]][1])["description"], old2)   # the shop saved it: left alone
        self.assertEqual(json.loads(r["OSS-999999"][1])["description"], old)
        left = db.execute(self.W.report_select(ch)).fetchall()
        self.assertEqual([x[0] for x in left], [skus2[0]])



class TestPhotosW1(unittest.TestCase):
    """Photo wave W1 (photos-w1-2026-12-03.sql), run on rows shaped as they are live on 2026-12-03: OSS-140032 drops its
    full-tile tag, OSS-140024 gets its photo back where wave W0 cleared it; safe twice; the rollback puts each row back."""
    FILE = Path(__file__).resolve().parents[2] / "catalog" / "live" / "photos-w1-2026-12-03.sql"
    FK32 = {"colour_confirmed": True, "needs_confirm": True, "photo": "own", "photo_full": True, "photo_label": "replace", "stamp": "shelf", "weight_g": None}
    FK24 = {"colour_confirmed": True, "needs_confirm": True, "photo": "own", "stamp": "shelf", "weight_g": None}
    IMG24 = "hookah/hookah-blue-glass-base-silver-stem-blue"
    IMG32 = "hookah/led-hookah-acrylic-frame-yellow"

    def db(self, w0_ran: bool):
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE products (sku TEXT PRIMARY KEY, supplier_id TEXT, img TEXT, facts_known TEXT, price_cents INTEGER, stock INTEGER, updated_at TEXT)")
        db.execute("CREATE TABLE audit_log (id INTEGER PRIMARY KEY, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT, at TEXT)")
        db.execute("INSERT INTO products VALUES ('OSS-140032', 'shop-hookahs', ?, ?, 21999, 1, '')", (self.IMG32, json.dumps(self.FK32)))
        fk24 = dict(self.FK24, photo="none") if w0_ran else self.FK24
        db.execute("INSERT INTO products VALUES ('OSS-140024', 'shop-hookahs', ?, ?, 24999, 1, '')", ("" if w0_ran else self.IMG24, json.dumps(fk24)))
        db.execute("INSERT INTO products VALUES ('OSS-140033', 'shop-hookahs', 'hookah/led-hookah-acrylic-frame-blue', ?, 21999, 1, '')", (json.dumps(self.FK32),))   # not in the file
        return db

    def row(self, db, sku):
        img, fk, price, stock = db.execute("SELECT img, facts_known, price_cents, stock FROM products WHERE sku = ?", (sku,)).fetchone()
        return img, json.loads(fk), price, stock

    def body(self):
        return "\n".join(l for l in self.FILE.read_text(encoding="utf-8").splitlines() if l and not l.startswith("--"))

    def test_runs_twice_on_live_rows(self):
        for w0_ran, first in ((True, 4), (False, 2)):   # each change with its audit_log line (the Workers drop their catalogue copy)
            db = self.db(w0_ran)
            n = db.total_changes
            db.executescript(self.body())
            self.assertEqual(db.total_changes - n, first, w0_ran)
            n = db.total_changes
            db.executescript(self.body())
            self.assertEqual(db.total_changes - n, 0, w0_ran)   # safe twice
            img, fk, price, stock = self.row(db, "OSS-140032")
            self.assertEqual((img, price, stock), (self.IMG32, 21999, 1))
            self.assertNotIn("photo_full", fk); self.assertNotIn("photo_label", fk); self.assertEqual(fk["photo"], "own")
            img, fk, price, stock = self.row(db, "OSS-140024")
            self.assertEqual((img, fk["photo"], price, stock), (self.IMG24, "own", 24999, 1))
            self.assertEqual(self.row(db, "OSS-140033")[1], self.FK32)   # its sister colour is not touched
            logged = sorted(r[0] for r in db.execute("SELECT target FROM audit_log WHERE action = 'photos-w1-2026-12-03'"))
            self.assertEqual(logged, ["OSS-140024", "OSS-140032"] if w0_ran else ["OSS-140032"])

    def test_w0_then_w1_is_safe_twice(self):
        """photos-w0 (four hookahs to the drawn stand-in) runs before this file live and in the seed: each change once, logged."""
        w0 = self.FILE.with_name("photos-w0-2026-12-03.sql").read_text(encoding="utf-8")
        w0 = chr(10).join(l for l in w0.splitlines() if l and not l.startswith("--"))
        db = self.db(False)
        for sku, img in (("OSS-140046", "red"), ("OSS-140047", "blue"), ("OSS-140048", "lavender")):
            db.execute("INSERT INTO products VALUES (?, 'shop-hookahs', ?, ?, 12999, 1, '')", (sku, f"hookah/hookah-cut-crystal-base-spring-stem-{img}", json.dumps(self.FK24)))
        for run, want in ((1, 8), (2, 0)):
            n = db.total_changes
            db.executescript(w0)
            self.assertEqual(db.total_changes - n, want, run)
        self.assertEqual(sorted(r[0] for r in db.execute("SELECT target FROM audit_log WHERE action = 'photos-w0-2026-12-03'")),
                         ["OSS-140024", "OSS-140046", "OSS-140047", "OSS-140048"])
        for run, want in ((1, 4), (2, 0)):
            n = db.total_changes
            db.executescript(self.body())
            self.assertEqual(db.total_changes - n, want, run)
        self.assertEqual(self.row(db, "OSS-140024")[:2], (self.IMG24, dict(self.FK24, photo="own")))
        self.assertEqual(self.row(db, "OSS-140046")[0], "")

    def test_rollback_puts_the_rows_back(self):
        db = self.db(True)
        db.executescript(self.body())
        rb = [l[4:] for l in self.FILE.read_text(encoding="utf-8").splitlines() if l.startswith(("--   UPDATE", "--   INSERT"))]
        self.assertEqual(len(rb), 4)   # each rollback UPDATE with its audit_log line, so the Workers drop their copy
        db.executescript("\n".join(rb))
        img, fk, _, _ = self.row(db, "OSS-140032")
        self.assertEqual((img, fk), (self.IMG32, self.FK32))
        img, fk, _, _ = self.row(db, "OSS-140024")
        self.assertEqual((img, fk), ("", dict(self.FK24, photo="none")))
        self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_log WHERE action = 'photos-w1-2026-12-03 rollback'").fetchone()[0], 2)


class TestBatch6(Base):
    """The owner's Drive folder "One stop Batch 6" (2026-12-03): 44 bowls in Bowls and 13 colognes in Cologne (src_shop_batch6.ITEMS,
    pinned OSS-180001..180057, block OSS-18NNNN; 180056-57 from the owner's answers of 2026-12-04), each its own card on its own photo, Price TBD, not counted, Needs info, no colour
    word; every one of the folder's 66 files is a product's photo, a bowl already listed or a display box the shop does not sell. Each bowl has
    its sub-shelf in shelf-map.json. batch6-2026-12-03.sql adds only those rows, after the earlier files, and is safe twice."""
    LIVE = "batch6-2026-12-03.sql"

    def test_every_file_accounted_for_and_skus_pinned(self):
        import src_shop_batch6 as S
        used = [p for it in S.ITEMS for p in it[6]]
        self.assertEqual(len(used), len(set(used)))
        self.assertEqual(len(used) + len(S.LISTED) + len(S.HELD) + len(S.NOT_SOLD), 66)
        self.assertFalse(set(used) & (set(S.LISTED) | set(S.HELD) | set(S.NOT_SOLD)))
        self.assertEqual((S.LISTED, S.HELD, sorted(S.NOT_SOLD)), ({"IMG_1302": "OSS-130034"}, {}, ["File_001"]))   # owner 2026-12-04
        self.assertTrue(all(it[7] in it[6] for it in S.ITEMS))
        skus = [it[0] for it in S.ITEMS]
        self.assertEqual(skus, [f"OSS-18{n:04d}" for n in range(1, 58)])
        self.assertEqual([it[2] for it in S.ITEMS].count("bowls"), 44)
        for s in skus:
            self.assertTrue(self.reg["skus"][s].get("pinned"))
            self.assertEqual(self.reg["skus"][s]["supplier"], "shop-batch6")
        colour = re.compile(r"\b(gold(en)?|silver|black|white|red|blue|green|brown|gr[ae]y|copper|bronze|cream|pink|purple|navy|beige|ivory|yellow|orange|amber|olive|teal)\b", re.I)
        self.assertEqual([it[1] for it in S.ITEMS if colour.search(it[1])], [])
        for it in S.ITEMS:   # no age or ID wording, no health claims, no weights in a name
            self.assertNotRegex(it[1].lower(), r"\b(age|id|19\+|adult|health|healthy|\d+\s?(g|kg|lb|oz))\b")
        shelves = json.loads((C.STORE / "src" / "shelf-map.json").read_text(encoding="utf-8"))
        for it in S.ITEMS:
            self.assertEqual(shelves.get(it[0]), ["bowls", "bowls", it[3]] if it[2] == "bowls" else None, it[0])

    def test_rows_are_tbd_on_own_photo_without_colour(self):
        from PIL import Image
        m = C.load_master("shop-batch6")
        C.validate_master(m, self.reg)
        rows = K.desired_rows("shop-batch6", m)
        self.assertEqual(len(rows), 57)
        self.assertEqual(len({r["shop"]["sort"] for r in rows}), 57)
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertIn(s["category_id"], ("bowls", "cologne"))
            self.assertEqual((s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"]), (0, 0, 0, 1, "in_store_uncounted"))
            self.assertEqual((r["sup"]["supplier_id"], r["sup"]["variant_label"], r["sup"]["swatch_hex"], r["sup"]["img_lw"]), ("shop-batch6", "", None, None))
            self.assertTrue(r["sup"]["family"].startswith("b6-"))
            self.assertEqual((f["photo"], f["weight_g"]), ("own", None))
            self.assertTrue(f["needs_confirm"] and f["confirm_why"])
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                    self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))

    def test_live_file_matches_and_touches_only_its_rows(self):
        import live_batch6 as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        keep = lambda t: [l for l in t.splitlines() if not l.startswith("-- master sha256")]
        self.assertEqual(keep(text), keep(L.sql()))
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)   # no whole-supplier sweep
        self.assertNotIn("catalog_imports", body)
        self.assertNotIn("photo_ok", body)
        self.assertNotRegex(body, r"\bprice_cents\s*=|\bstock\s*=")   # never a price or a stock count
        self.assertEqual(set(re.findall(r"'(OSS-\d{4,})'", body)), set(L.SKUS))   # the rows it writes: SKU literals
        import src_shop_batch6 as S   # any other SKU only inside a note ("same shape as OSS-130034"), never a row it writes
        notes = set(re.findall(r"OSS-\d{4,}", " ".join(it[10] for it in S.ITEMS)))
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)) - set(L.SKUS), notes - set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("photo-pending-bs-2026-12-04.sql"))

    def test_adds_its_rows_and_a_second_run_changes_nothing(self):
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('bowls', 'Bowls', 'bone', 5, 1);"
                               "INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('cologne', 'Cologne', 'bone', 11, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        import live_batch6 as L
        import src_shop_batch6 as S
        self.assertEqual({s for s in after if before.get(s) != after[s]}, set(L.SKUS))
        cat = {it[0]: it[2] for it in S.ITEMS}
        self.assertTrue(all(after[s] == (1, 0, 0, cat[s]) for s in L.SKUS))   # on view, never a price
        snap = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")})


class TestBatch7(Base):
    """The owner's Drive upload "One stop everything" (2026-12-12): 14 bukhoor boxes and 8 incense burners (Home and hosting >
    Incense and burners) and 3 saucepans and 3 cooking pots (Kitchen), all in Misc (src_shop_batch7.ITEMS, pinned
    OSS-190001..190028, block OSS-19NNNN), each its own card on its own photo, Price TBD, not counted, Needs info, no colour word;
    every one of the upload's 38 photos is a product's photo or the hang tag read for its print. batch7-2026-12-13.sql adds only
    those rows, after the earlier files, and is safe twice."""
    LIVE = "batch7-2026-12-13.sql"

    def test_every_photo_accounted_for_and_skus_pinned(self):
        import src_shop_batch7 as S
        used = [p for it in S.ITEMS for p in it[5]]
        self.assertEqual(set(used) | set(S.TAG_ONLY), {f"IMG_{n}" for n in (*range(5043, 5063), 5079, 5081, 5092, 5098, 5111, 5115, 5116, 5117,
                                                                           5119, 5120, 5122, 5125, 5127, 5130, *range(5132, 5136), *range(5141, 5145))} - {"IMG_5044", "IMG_5049", "IMG_5050", "IMG_5051"})
        self.assertEqual(len(set(used) | set(S.TAG_ONLY)), 38)
        self.assertFalse(set(used) & set(S.TAG_ONLY))
        dup = {p for p in used if used.count(p) > 1}
        self.assertEqual(dup, S.SHARED)   # only the three pots share their photos (one shot of all three)
        self.assertTrue(all(it[6] in it[5] for it in S.ITEMS))
        skus = [it[0] for it in S.ITEMS]
        self.assertEqual(skus, [f"OSS-19{n:04d}" for n in range(1, 29)])
        self.assertEqual(([it[2] for it in S.ITEMS].count("incense"), [it[2] for it in S.ITEMS].count("kitchen")), (22, 6))
        for s in skus:
            self.assertTrue(self.reg["skus"][s].get("pinned"))
            self.assertEqual(self.reg["skus"][s]["supplier"], "shop-batch7")
        colour = re.compile(r"\b(gold(en)?|silver|black|white|red|blue|green|brown|gr[ae]y|copper|bronze|cream|pink|purple|navy|beige|ivory|yellow|orange|amber|olive|teal|terracotta)\b", re.I)
        self.assertEqual([it[1] for it in S.ITEMS if colour.search(it[1])], [])
        for it in S.ITEMS:   # no age or ID wording, no health claims; a weight only where the box prints it (40 grm.)
            self.assertNotRegex(it[1].lower(), r"\b(age|id|19\+|adult|health|healthy|heal|cure|kg|lb|oz)\b")
            if re.search(r"\d+\s?g\b", it[1]):
                self.assertIn("40 grm.", it[4], it[0])
                self.assertEqual(it[7].get("size"), ("40 g", "40 grm."), it[0])
        shelves = json.loads((C.STORE / "src" / "shelf-map.json").read_text(encoding="utf-8"))
        for it in S.ITEMS:
            self.assertEqual(shelves.get(it[0]), ["misc", "home", it[2]], it[0])
        tree = (C.STORE / "public" / "shelves.js").read_text(encoding="utf-8")
        self.assertIn('["incense", "Incense and burners"]', tree)

    def test_rows_are_tbd_on_own_photo_without_colour(self):
        from PIL import Image
        m = C.load_master("shop-batch7")
        C.validate_master(m, self.reg)
        rows = K.desired_rows("shop-batch7", m)
        self.assertEqual(len(rows), 28)
        self.assertEqual(len({r["shop"]["sort"] for r in rows}), 28)
        others = {r["shop"]["sort"] for s in ("shop-home", "shop-home5", "shop-batch6") for r in K.desired_rows(s, C.load_master(s))}
        self.assertFalse({r["shop"]["sort"] for r in rows} & others)
        for r in rows:
            s, f = r["shop"], json.loads(r["sup"]["facts_known"])
            self.assertEqual(s["category_id"], "misc")
            self.assertEqual((s["price_cents"], s["stock"], s["active"], s["listed"], s["availability"]), (0, 0, 0, 1, "in_store_uncounted"))
            self.assertEqual((r["sup"]["supplier_id"], r["sup"]["variant_label"], r["sup"]["swatch_hex"], r["sup"]["img_lw"]), ("shop-batch7", "", None, None))
            self.assertTrue(r["sup"]["family"].startswith("b7-"))
            self.assertEqual((f["photo"], f["weight_g"]), ("own", None))
            self.assertTrue(f["needs_confirm"] and f["confirm_why"])
            self.assertTrue(r["sup"]["img"].startswith("home7/"))
            for suf, size in (("", (720, 900)), ("-m", (540, 675)), ("-s", (360, 450))):
                with Image.open(C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + suf + ".webp")) as im:
                    self.assertEqual((im.size, im.mode, im.getpixel((0, 0))[3]), (size, "RGBA", 0))
            self.assertFalse((C.STORE / "public" / "img" / "pc" / (r["sup"]["img"] + "-l.webp")).exists())
        vers = json.loads((C.STORE / "src" / "img-versions.json").read_text(encoding="utf-8"))
        self.assertTrue(all(r["sup"]["img"] in vers for r in rows))

    def test_live_file_matches_and_touches_only_its_rows(self):
        import live_batch7 as L
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        keep = lambda t: [l for l in t.splitlines() if not l.startswith("-- master sha256")]
        self.assertEqual(keep(text), keep(L.sql()))
        body = chr(10).join(l for l in text.splitlines() if not l.startswith("--"))
        self.assertNotIn("DELETE", body)
        self.assertNotIn("availability = 'dropped' WHERE", body)   # no whole-supplier sweep
        self.assertNotIn("catalog_imports", body)
        self.assertNotIn("photo_ok", body)
        self.assertNotRegex(body, r"\bprice_cents\s*=|\bstock\s*=")   # never a price or a stock count
        self.assertEqual(set(re.findall(r"'(OSS-\d{4,})'", body)), set(L.SKUS))   # the rows it writes: SKU literals
        import src_shop_batch7 as S   # any other SKU only inside a note ("another colour is OSS-190020"), never a row it writes
        notes = set(re.findall(r"OSS-\d{4,}", " ".join(it[9] for it in S.ITEMS)))
        self.assertEqual(set(re.findall(r"OSS-\d{4,}", body)) - set(L.SKUS), notes - set(L.SKUS))
        seeds = (C.STORE / "tools" / "seed-files.mjs").read_text(encoding="utf-8")
        self.assertGreater(seeds.index(self.LIVE), seeds.index("photo-ok-n41-2026-12-06.sql"))

    def test_adds_its_rows_and_a_second_run_changes_nothing(self):
        self.con.executescript("INSERT OR IGNORE INTO categories (id, name, tone, sort, active) VALUES ('misc', 'Misc', 'bone', 9, 1);")
        self.con.executescript(K.seed_sql("charcoal-foil", C.load_master("charcoal-foil")))
        before = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        text = (C.CATALOG / "live" / self.LIVE).read_text(encoding="utf-8")
        self.con.executescript(text)
        after = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, category_id FROM products")}
        import live_batch7 as L
        self.assertEqual({s for s in after if before.get(s) != after[s]}, set(L.SKUS))
        self.assertTrue(all(after[s] == (1, 0, 0, "misc") for s in L.SKUS))   # on view, never a price
        snap = {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")}
        self.con.executescript(text)
        self.assertEqual(snap, {r[0]: r[1:] for r in self.con.execute("SELECT sku, listed, active, price_cents, updated_at FROM products")})


if __name__ == "__main__":
    unittest.main(verbosity=1)
