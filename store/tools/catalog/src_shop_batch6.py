"""The owner's Google Drive folder "One stop Batch 6" (created 2026-12-04 04:10 UTC, 2026-12-03 evening in Windsor): 66 files.
52 are the shop's own photos of hookah bowls and bowl sets on a white sweep (IMG_1277..IMG_1330; 1283 and 1291 are not in the
folder), 9 are its own photos of 35 ml pen sprays beside their boxes (409.jpg, 411.jpg..418.jpg), and 5 are iPhone share-sheet
links (File_000/001/002/003/013.tmp: Apple binary plists whose $objects hold a google.com/imgres link to a listing photo the owner
picked: Faire, DHgate, AliExpress, Mercari, perfumeonline.ca). Every file is accounted for in C:/dev/oss-work/batch6/PLAN.csv (and the owner's answers below).

Rules (the shop-bowls model for the bowls, the batch 4 cologne model for the colognes):
- a photo in the shop's folder means the shop carries it: Price TBD, in the shop, stock not counted, weight unknown (pickup or
  local delivery once priced); bowls in Bowls (sub-shelf in store/src/shelf-map.json), colognes in Cologne;
- a name comes only from what is printed or stamped on the product or its box, letter for letter (ZANOBIA, VON, HuQQabaz,
  AMY DELUXE, 5 STAR, the HJ monogram, YAHYA, SHARK; KHAMRAH QAHWA, YARA Moi, BODY CEO ...); Arabic-only print is transliterated
  (Qissa) and says so; where no maker is printed the name only describes what the photo shows (shape, finish, material) and every
  item is flagged to confirm. No colour word in a name (every colour is its own listing, owner 2026-11-30), no age or ID wording,
  no health claims, no weights;
- a bowl that is already on the site is not added again: IMG_1302 is OSS-130034 (the navy speckled funnel; owner 2026-12-04: the
  same bowl). IMG_1299 looked like OSS-130103 but the owner says it is a different gold bowl: OSS-180056. Second views of one product are its extra photos, not new items (IMG_1280/1281,
  1284, 1286, 1288, 1298, 1309);
- the owner's answers (2026-12-04, cards in C:/dev/oss-work/batch6/questions): File_000, the Body CEO 'Badee Al ...' pen, is
  sold (OSS-180057; the Faire page it links to refuses automated reads, so the name keeps only the printed 'Badee Al'); File_001,
  the 24-pen red Qissa display box, is not sold (the shop sells the single black pen, photo 411: OSS-180045); 'Jakhar Rayana'
  is the name; each bowl with its heat manager is sold together as one listing;
- the photo is the shop's own (or the listing photo the owner picked), cut out with rembg (birefnet-general-lite) and framed by
  frame_cutouts.py (--kind bowl 720x900 for bowls, --kind pack for colognes); price stickers still on some bowls are listed in
  C:/dev/oss-work/batch6/CLEANUP.csv for the photo pass (photo_ok stays 0: nothing here reaches theonestopshop.ca until priced
  and its photo approved, owner 2026-12-03);
- each SKU is pinned (catlib.sku_for) in batch 6's own block, OSS-18NNNN, so a number never depends on list order.
"""
from __future__ import annotations

from catlib import cell, slug

SRC_ID = "shop-batch6-2026-12-03"
EDITION = "Shop photos and listing photos the owner picked, Google Drive folder 'One stop Batch 6', 2026-12-03"
FILE = "Google Drive folder 'One stop Batch 6' (66 files: IMG_1277..IMG_1330, 409.jpg..418.jpg, File_000..File_013.tmp)"
RECEIVED = "2026-12-03"
RULE = "rule 2026-12-03 (owner: list 'One stop Batch 6' on the preview; facts only from the print on the product or box)"

PLAIN = "no maker is printed: the name only describes what the shop's photo shows; check the name"
STAMP = "named from the {} on the bowl; the shape words are ours: check the name"
SET = "sold with its heat management device as one item (owner 2026-12-04)"
PEN = "named from the print on the pen and its box in the shop's photo; check the name"
WEB = "named from the print on the bottle and box in the listing photo the owner picked; check it is the shop's bottle, size and kind"

# (sku, name, category, sub-shelf, brand or None, what is printed and where, [photos], main photo, {fact: (value, print)},
#  glass, confirm reason, web page of a listing photo or None)
ITEMS = [
    ("OSS-180001", "Speckled Funnel Bowl, multi-hole", "bowls", "clay", None, "nothing printed", ["IMG_1277"], "IMG_1277", {}, False, PLAIN, None),
    ("OSS-180002", "Glazed Phunnel Bowl, ribbed stem", "bowls", "phunnel", None, "nothing printed", ["IMG_1278"], "IMG_1278", {}, False, PLAIN, None),
    ("OSS-180003", "HuQQabaz Bowl with Heat Management Device", "bowls", "hmd", "HuQQabaz", "HuQQabaz printed on the silicone sleeve, Q logo",
     ["IMG_1279", "IMG_1280", "IMG_1281"], "IMG_1279", {}, True,
     "named from the print on the sleeve (HuQQabaz); IMG_1281 shows a faceted glass bowl, the sleeve, the heat manager and its lid; " + SET, None),
    ("OSS-180004", "Glass Bowl on Silicone Base with Heat Management Device", "bowls", "hmd", None, "nothing printed", ["IMG_1282", "IMG_1284"], "IMG_1282",
     {}, True, f"{PLAIN}; {SET}", None),
    ("OSS-180005", "Amy Deluxe Bowl with Heat Management Device", "bowls", "hmd", "Amy Deluxe", "AMY DELUXE engraved on the heat manager",
     ["IMG_1285", "IMG_1286"], "IMG_1285", {}, False, f"{STAMP.format('engraving (AMY DELUXE)')}; {SET}", None),
    ("OSS-180006", "Amy Deluxe Bowl with Heat Management Device", "bowls", "hmd", "Amy Deluxe", "AMY DELUXE moulded on the bowl",
     ["IMG_1287", "IMG_1288"], "IMG_1287", {}, False, f"{STAMP.format('moulding (AMY DELUXE)')}; {SET}; IMG_1288 also shows a mesh screen", None),
    ("OSS-180007", "Glazed Phunnel Bowl, wrapped stem", "bowls", "phunnel", None, "nothing printed", ["IMG_1289"], "IMG_1289", {}, False, PLAIN, None),
    ("OSS-180008", "Zanobia Star Bowl", "bowls", "clay", "Zanobia", "ZANOBIA moulded on the stem", ["IMG_1290"], "IMG_1290", {}, False,
     STAMP.format("moulding (ZANOBIA)") + "; same shape as OSS-130028", None),
    ("OSS-180009", "Zanobia Silicone Bowl", "bowls", "silicone", "Zanobia", "ZANOBIA Tobacco printed on the side and inside the rim", ["IMG_1292"], "IMG_1292",
     {}, False, STAMP.format("print (ZANOBIA Tobacco)"), None),
    ("OSS-180010", "Yahya Glass Bowl", "bowls", "glass", "Yahya", "YAHYA moulded in the glass (partly read)", ["IMG_1293"], "IMG_1293", {}, True,
     STAMP.format("moulding in the glass (read as YAHYA)"), None),
    ("OSS-180011", "Glass Bowl, tall stem", "bowls", "glass", None, "nothing printed", ["IMG_1294"], "IMG_1294", {}, True, PLAIN, None),
    ("OSS-180012", "Zanobia Bowl, straight stem", "bowls", "clay", "Zanobia", "ZANOBIA moulded on the stem", ["IMG_1295"], "IMG_1295", {}, False,
     STAMP.format("moulding (ZANOBIA)"), None),
    ("OSS-180013", "Shark Frosted Glass Bowl", "bowls", "glass", "Shark", "SHARK printed on the glass, with a shark drawing", ["IMG_1296"], "IMG_1296", {}, True,
     STAMP.format("print (SHARK)"), None),
    ("OSS-180014", "Glass Bowl on Silicone Base with Heat Management Device", "bowls", "hmd", None, "nothing printed", ["IMG_1297", "IMG_1298"], "IMG_1297",
     {}, True, f"{PLAIN}; {SET}", None),
    ("OSS-180015", "Speckled Funnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1300"], "IMG_1300", {}, False,
     f"{PLAIN}; same shape as OSS-130034", None),
    ("OSS-180016", "Speckled Funnel Bowl, multi-hole", "bowls", "clay", None, "nothing printed", ["IMG_1301"], "IMG_1301", {}, False, PLAIN, None),
    ("OSS-180017", "Speckled Funnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1303"], "IMG_1303", {}, False,
     f"{PLAIN}; same shape as OSS-130034", None),
    ("OSS-180018", "5 Star Bowl", "bowls", "phunnel", "5 Star", "5 above STAR moulded on the stem", ["IMG_1304"], "IMG_1304", {}, False,
     STAMP.format("moulding (5 over STAR)"), None),
    ("OSS-180019", "HJ Phunnel Bowl, petal centre", "bowls", "phunnel", "HJ", "HJ monogram moulded on the foot", ["IMG_1305", "IMG_1309"], "IMG_1305",
     {}, False, STAMP.format("monogram (HJ)") + "; IMG_1309 is the same bowl with its price sticker", None),
    ("OSS-180020", "Glazed Phunnel Bowl, wrapped stem", "bowls", "phunnel", None, "nothing printed", ["IMG_1306"], "IMG_1306", {}, False, PLAIN, None),
    ("OSS-180021", "Carved Face Bowl", "bowls", "novelty", None, "nothing printed", ["IMG_1307"], "IMG_1307", {}, False,
     f"{PLAIN}; not the same face as OSS-130062", None),
    ("OSS-180022", "HJ Phunnel Bowl", "bowls", "phunnel", "HJ", "HJ monogram moulded on the foot", ["IMG_1308"], "IMG_1308", {}, False,
     STAMP.format("monogram (HJ)"), None),
    ("OSS-180023", "5 Star Bowl", "bowls", "phunnel", "5 Star", "5 above STAR moulded on the stem", ["IMG_1310"], "IMG_1310", {}, False,
     STAMP.format("moulding (5 over STAR)"), None),
    ("OSS-180024", "Glazed Phunnel Bowl, petal centre", "bowls", "phunnel", None, "nothing printed", ["IMG_1311"], "IMG_1311", {}, False, PLAIN, None),
    ("OSS-180025", "Speckled Funnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1312"], "IMG_1312", {}, False,
     f"{PLAIN}; same shape as OSS-130034", None),
    ("OSS-180026", "Glazed Cup Bowl, bulb stem", "bowls", "clay", None, "nothing printed", ["IMG_1313"], "IMG_1313", {}, False, PLAIN, None),
    ("OSS-180027", "Glazed Cup Bowl, bulb stem", "bowls", "clay", None, "nothing printed", ["IMG_1314"], "IMG_1314", {}, False, PLAIN, None),
    ("OSS-180028", "Glazed Phunnel Bowl, wrapped stem", "bowls", "phunnel", None, "nothing printed", ["IMG_1315"], "IMG_1315", {}, False,
     f"{PLAIN}; a different glaze from OSS-180020", None),
    ("OSS-180029", "Speckled Funnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1316"], "IMG_1316", {}, False,
     f"{PLAIN}; same shape as OSS-130034", None),
    ("OSS-180030", "Glazed Cup Bowl, bulb stem", "bowls", "clay", None, "nothing printed", ["IMG_1317"], "IMG_1317", {}, False, PLAIN, None),
    ("OSS-180031", "Speckled Funnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1318"], "IMG_1318", {}, False,
     f"{PLAIN}; same shape as OSS-130034", None),
    ("OSS-180032", "Glazed Cup Bowl, bulb stem", "bowls", "clay", None, "nothing printed", ["IMG_1319"], "IMG_1319", {}, False, PLAIN, None),
    ("OSS-180033", "Glazed Cup Bowl, bulb stem", "bowls", "clay", None, "nothing printed", ["IMG_1320"], "IMG_1320", {}, False, PLAIN, None),
    ("OSS-180034", "Glazed Cup Bowl, bulb stem", "bowls", "clay", None, "nothing printed", ["IMG_1321"], "IMG_1321", {}, False, PLAIN, None),
    ("OSS-180035", "HJ Phunnel Bowl, ribbed stem", "bowls", "phunnel", "HJ", "HJ monogram moulded on the foot", ["IMG_1322"], "IMG_1322", {}, False,
     STAMP.format("monogram (HJ)"), None),
    ("OSS-180036", "HJ Phunnel Bowl, ringed stem", "bowls", "phunnel", "HJ", "HJ monogram moulded on the foot", ["IMG_1323"], "IMG_1323", {}, False,
     STAMP.format("monogram (HJ)"), None),
    ("OSS-180037", "Clay Cup Bowl, three holes", "bowls", "egyptian", None, "nothing printed", ["IMG_1324"], "IMG_1324", {}, False, PLAIN, None),
    ("OSS-180038", "Faceted Glass Bowl", "bowls", "glass", None, "nothing printed", ["IMG_1325"], "IMG_1325", {}, True, PLAIN, None),
    ("OSS-180039", "Speckled Funnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1326"], "IMG_1326", {}, False,
     f"{PLAIN}; same shape as OSS-130034", None),
    ("OSS-180040", "VON Speckled Bowl", "bowls", "clay", "VON", "VON swing tag", ["IMG_1327"], "IMG_1327", {}, False,
     STAMP.format("swing tag (VON)") + "; same shape as OSS-130014", None),
    ("OSS-180041", "Faceted Phunnel Bowl, ribbed stem", "bowls", "novelty", None, "nothing printed", ["IMG_1328"], "IMG_1328", {}, False,
     f"{PLAIN}; not the same stem as OSS-130059", None),
    ("OSS-180042", "Glazed Phunnel Bowl, ribbed clay base", "bowls", "phunnel", None, "nothing printed", ["IMG_1329"], "IMG_1329", {}, False, PLAIN, None),
    ("OSS-180043", "Speckled Phunnel Bowl", "bowls", "phunnel", None, "nothing printed", ["IMG_1330"], "IMG_1330", {}, False,
     f"{PLAIN}; same shape as OSS-130112", None),
    # 35 ml pen sprays, the shop's own photos (pen and box)
    ("OSS-180044", "Emaan Eau de Parfum, 35 ml", "cologne", None, None, "EMAAN (and Arabic); EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.17FL.OZ.35ML",
     ["409"], "409", {"size": ("35 ml", "35ML")}, True, PEN, None),
    ("OSS-180045", "Qissa Eau de Parfum, 35 ml", "cologne", None, None, "name in Arabic only (qissa); EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.18 FL. OZ / 35 ML",
     ["411"], "411", {"size": ("35 ml", "35 ML")}, True, f"{PEN}; the name is printed in Arabic only (qissa): the Latin spelling is ours; the owner sells this single black pen (2026-12-04)", None),
    ("OSS-180046", "Jakhar Rayana Eau de Parfum, 35 ml", "cologne", None, None, "Jakhar Rayana (script) under Arabic; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 35ML/1.17 FL.OZ.",
     ["412"], "412", {"size": ("35 ml", "35ML")}, True, f"{PEN}; the Latin script reads Jakhar Rayana while the Arabic above it reads Fakhar Lattafa; the owner keeps the name Jakhar Rayana (2026-12-04)", None),
    ("OSS-180047", "Yara Moi Eau de Parfum, 35 ml", "cologne", None, None, "YARA (and Arabic), Moi; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.18 FL. OZ / 35 ML",
     ["413"], "413", {"size": ("35 ml", "35 ML")}, True, PEN, None),
    ("OSS-180048", "Body CEO Musamam Eau de Parfum, 35 ml", "cologne", None, "Body CEO", "BODY CEO MUSAMAM; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 35ML/1.17 FL.OZ.",
     ["414"], "414", {"size": ("35 ml", "35ML")}, True, PEN, None),
    ("OSS-180049", "Yara Candy Eau de Parfum, 35 ml", "cologne", None, None, "YARA (and Arabic), Candy, ORIGINAL; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.18 FL. OZ / 35 ML",
     ["415"], "415", {"size": ("35 ml", "35 ML")}, True, f"{PEN}; the seal also reads FRAGRANCE MIST BRUME POUR LE CORPS", None),
    ("OSS-180050", "Afnan 9pm Eau de Parfum, 35 ml", "cologne", None, "Afnan", "9 pm, AFNAN; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.18 FL. OZ / 35 ML",
     ["416"], "416", {"size": ("35 ml", "35 ML")}, True, PEN, None),
    ("OSS-180051", "Khamrah Qahwa Eau de Parfum, 35 ml", "cologne", None, None, "KHAMRAH (and Arabic), QAHWA; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.18 FL. OZ / 35 ML",
     ["417"], "417", {"size": ("35 ml", "35 ML")}, True, PEN, None),
    ("OSS-180052", "Body CEO Yawa Eau de Parfum, 35 ml", "cologne", None, "Body CEO", "BODY CEO, YAWA (Arabic above reads yara); EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 35ML/1.17 FL.OZ.",
     ["418"], "418", {"size": ("35 ml", "35ML")}, True, f"{PEN}; the Latin print is YAWA while the Arabic reads Yara", None),
    # listing photos the owner picked (share-sheet links)
    ("OSS-180053", "Qissa Eau de Parfum, 35 ml", "cologne", None, None, "name in Arabic only (qissa); EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 1.18 FL. OZ / 35 ML",
     ["File_002"], "File_002", {"size": ("35 ml", "35 ML")}, True, f"{WEB}; the name is printed in Arabic only (qissa): the Latin spelling is ours",
     "https://inbusiness.aliexpress.com/wholesale/Maison-Alhambra-Unisex-EDP.html"),
    ("OSS-180054", "Body CEO Musk Mood Eau de Parfum, 35 ml", "cologne", None, "Body CEO", "BODY CEO, Musk Mood; EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 35ML/1.17 FL.OZ.",
     ["File_003"], "File_003", {"size": ("35 ml", "35ML")}, True, WEB, "https://www.mercari.com/us/item/m92434257278/"),
    ("OSS-180055", "Lattafa Victoria", "cologne", None, "Lattafa", "VICTORIA (and Arabic), Lattafa on the box", ["File_013"], "File_013", {}, True,
     f"{WEB}; size and kind not shown", "https://perfumeonline.ca/products/victoria"),
    # the owner's answers, 2026-12-04
    ("OSS-180056", "Textured Funnel Bowl, multi-hole", "bowls", "clay", None, "no maker printed; an Arabic paper label stuck on the side reads roughly al-za'faran al-dhahabi (golden saffron)", ["IMG_1299"], "IMG_1299",
     {}, False, f"{PLAIN}; a different bowl from OSS-130103 (owner 2026-12-04); the Arabic label sticker comes off in the photo pass", None),
    ("OSS-180057", "Body CEO Badee Al Eau de Parfum, 35 ml", "cologne", None, "Body CEO",
     "BODY CEO, Badee Al ... (script, cut off at the box edge); EAU DE PARFUM NATURAL SPRAY VAPORISATEUR; 35ML/1.17 FL.OZ.",
     ["File_000"], "File_000", {"size": ("35 ml", "35ML")}, True,
     f"{WEB}; the script name is cut off after 'Badee Al' and the Faire page could not be read (HTTP 403): check the full name",
     "https://www.faire.com/product/p_7ur6ycqcda"),
]

# files that are not a new item (every one of the 66 is accounted for: test_catalog.TestBatch6)
LISTED = {"IMG_1302": "OSS-130034"}
HELD = {}
NOT_SOLD = {"File_001": "a 24-pen display box of red Qissa pens (DHgate): the owner sells the single black pen (photo 411, OSS-180045) only (2026-12-04)"}


def photo_name(sku: str, name: str, category: str) -> str:
    """The photo's address under store/public/img/pc/ (no extension); the SKU keeps names that repeat apart."""
    return ("bowl6/" if category == "bowls" else "cologne/") + slug(name.replace(",", "").replace(".", "-")) + "-" + sku[-4:]


def families():
    out = []
    for i, (sku, name, cat, sub, brand, printed, photos, main, facts_in, glass, why, page) in enumerate(ITEMS):
        fid = "b6-" + sku[4:].lower()
        where = f"listing photo {main} ({page})" if page else f"photo:{main}"
        src = f"{where} ({printed}); {RULE}"
        facts = {"brand": cell(brand, src if brand else None)}
        facts.update({k: cell(v, f"{where} (print: {said})") for k, (v, said) in facts_in.items()})
        facts["weight_g"] = cell(None, None)
        own = "the shop's own photo from 'One stop Batch 6', cut out" if not page else "listing photo the owner picked, cut out"
        out.append({
            "family_id": fid, "order": i, "category": cat, "glass": glass,
            "name": cell(name, src),
            "supplier_ref": cell(printed, where),
            "photos": photos,
            "facts": facts,
            "flags": [f"NEEDS SHOP: {why}"],
            "variants_src": [{"key": fid, "photo_file": main, "confirm": cell(why, RULE), "img": photo_name(sku, name, cat), "sku_pin": sku,
                              "photo_src": f"photo:{main} ({own})", **({"web_src": page} if page else {})}],
        })
    return out
