"""The owner's Google Drive upload "One stop everything", 2026-12-12 night (Windsor): 38 photos, IMG_5043..IMG_5144 (HEIC,
converted to JPG in C:/dev/oss-work/drive-1212/jpg; grouping notes in ITEMS.md there). New products, none on the site yet:
14 boxes of bukhoor (incense) shot on a white board, 8 incense burners on the shop's shelf, three saucepans and three cooking pots
on the marble table. IMG_5130 is the saucepans' hang tag held over the floor: read for its print only, never a photo.

Rules (the batch 4 to 6 model, src_shop_batch6.py and src_shop_home5.py):
- a photo in the shop's Drive means the shop carries it: Price TBD, in the shop, stock not counted, weight unknown (pickup or
  local delivery once priced), section Misc, on the Home and hosting shelf: bukhoor and burners on the new sub-shelf
  "Incense and burners" (public/shelves.js), saucepans and pots on Kitchen;
- a name comes only from what is printed on the product or its box, letter for letter (BUKHOOR or BAKHOOR as each box spells it;
  capitals set in title case as batch 6 did); where nothing is printed the name only describes what the photo shows (shape,
  finish, parts) and is flagged to confirm. Every name is on the back office's Needs info list. No colour word in a name (every
  colour is its own listing, owner 2026-11-30: two colours of one burner are two cards under one plain name), no health claims;
  a weight only where it is printed on the box (40 grm. -> "40 g");
- second views of one product are its extra photos, not new items (IMG_5047 = IMG_5048, IMG_5053 = IMG_5054, IMG_5079 = IMG_5081,
  IMG_5115/5117 = IMG_5116, IMG_5119 = IMG_5120, IMG_5127 = IMG_5125, IMG_5132 = IMG_5135); the three pots (IMG_5141..5144) are
  three listings, each with its own $9.99 sticker; the outer two are cut from IMG_5141 (no sticker in view there), the middle one
  from IMG_5144 (where it stands clear of the others);
- the photo is the shop's own, cut out with rembg (birefnet-general-lite, one sequential run) and framed by frame_cutouts.py
  (--kind pack for the boxes, --kind bowl for the burners and cookware; 720 px, no 1440). Price stickers and the hang tag are
  listed in C:/dev/oss-work/drive-1212/CLEANUP.csv for the photo pass; photo_ok stays 0, so nothing here reaches
  theonestopshop.ca until it is priced and its photo approved (owner 2026-12-03);
- each SKU is pinned (catlib.sku_for) in batch 7's own block, OSS-19NNNN, so a number never depends on list order.
"""
from __future__ import annotations

from catlib import cell, slug

SRC_ID = "shop-batch7-2026-12-13"
EDITION = "Shop photos, Google Drive upload 'One stop everything', 2026-12-12"
FILE = "Google Drive upload 'One stop everything' (38 photos: IMG_5043..IMG_5144, HEIC)"
RECEIVED = "2026-12-12"
RULE = "rule 2026-12-12 (owner: list the new Drive photos on the preview, unpriced; facts only from the print on the product or box)"

BOX = "named from the print on the box, letter for letter; check the name"
PLAIN = "no maker or name is printed: the name only describes what the shop's photo shows; check the name"
BURNER = PLAIN + " (sold as an incense burner: check it is one)"
TAG = ("the hang tag (IMG_5130) reads 16-18-20CM and EAN 5903313892568, with a three-pan drawing: the size here is matched to the "
       "sticker price order (largest the dearest), not measured; check the size and whether the pans sell singly")
POT = ("no maker printed; three pots of one design in three colours, each with its own $9.99 sticker, so each is its own listing; "
       "check they are sold singly and the same size")
G40 = {"size": ("40 g", "40 grm.")}

# (sku, name, sub-shelf, brand or None, what is printed and where, [photos], main photo, {fact: (value, print)}, fragile, confirm reason)
ITEMS = [
    # bukhoor boxes on the white board
    ("OSS-190001", "Madinah Collection Bukhoor Paris", "incense", "Madinah Collection", "Madinah COLLECTION; BUKHOOR PARIS (Paris skyline)",
     ["IMG_5043"], "IMG_5043", {}, False, BOX),
    ("OSS-190002", "Bakhoor Celebrities Signature", "incense", None, "Arabic bakhoor mashahir; BAKHOOR CELEBRITIES; Signature (script); a maker's Arabic logo, not read",
     ["IMG_5045"], "IMG_5045", {}, False, f"{BOX}; the maker's logo is Arabic calligraphy we could not read"),
    ("OSS-190003", "Bakhoor Genuine Honor", "incense", None, "BAKHOOR GENUINE and Arabic bakhoor asil; HONOR on a label; a maker's Arabic logo, not read",
     ["IMG_5046"], "IMG_5046", {}, False, f"{BOX}; the maker's logo is Arabic calligraphy we could not read"),
    ("OSS-190004", "Bukhoor Bint Hooran, 40 g", "incense", None, "Arabic bakhoor bint hooran; BUKHOOR BINT HOORAN; 40 grm.; 'By Ard al ...' (small script, partly read)",
     ["IMG_5048", "IMG_5047"], "IMG_5048", G40, False,
     f"{BOX}; IMG_5047 is the same box turned, with a price sticker over the name; the maker line reads 'By Ard al ...', not fully read"),
    ("OSS-190005", "Bukhoor Hayaati Women, 40 g", "incense", None, "Arabic bakhoor hayati; BUKHOOR HAYAATI WOMEN; 40 grm.",
     ["IMG_5052"], "IMG_5052", G40, False, BOX),
    ("OSS-190006", "Perfume of Life Bakhoor Weekend", "incense", "Perfume of Life", "Arabic itr al-hayat; PERFUME OF LIFE; BAKHOOR; Weekend (script)",
     ["IMG_5054", "IMG_5053"], "IMG_5054", {}, False, f"{BOX}; IMG_5053 is the same box"),
    ("OSS-190007", "Bakhoor Qissah", "incense", None, "Arabic bakhoor qissah; BAKHOOR QISSAH; ONLY BLACK",
     ["IMG_5055"], "IMG_5055", {}, False,
     f"{BOX}; the box also reads ONLY BLACK (the scent's name), left out of our name because it is a colour word: check the name"),
    ("OSS-190008", "Bakhoor Valentine Elixir", "incense", None, "Arabic bakhoor yawm al-hubb; BAKHOOR VALENTINE; Elixir; a maker's Arabic logo, not read",
     ["IMG_5056"], "IMG_5056", {}, False, BOX),
    ("OSS-190009", "Bukhoor Fatima", "incense", None, "BUKHOOR FATIMA",
     ["IMG_5057"], "IMG_5057", {}, False, BOX),
    ("OSS-190010", "Perfume of Life Bakhoor En Joy", "incense", "Perfume of Life", "Arabic itr al-hayat; PERFUME OF LIFE; BAKHOOR EN JOY",
     ["IMG_5058"], "IMG_5058", {}, False, f"{BOX}; printed EN JOY, as two words"),
    ("OSS-190011", "Bakhoor Precious Select", "incense", None, "Arabic bakhoor; BAKHOOR PRECIOUS; SELECT; a maker's Arabic logo, not read",
     ["IMG_5059"], "IMG_5059", {}, False, BOX),
    ("OSS-190012", "Bukhoor Safeer al Oud, 40 g", "incense", None, "Arabic bakhoor safir al-oud; Bukhoor Safeer al Oud; 40 grm.",
     ["IMG_5060"], "IMG_5060", G40, False, BOX),
    ("OSS-190013", "Bukhoor Bint Al Balad, 40 g", "incense", None, "Arabic bakhoor bint al-balad; BUKHOOR BINT AL BALAD; 40 grm.",
     ["IMG_5061"], "IMG_5061", G40, False, BOX),
    ("OSS-190014", "Bukhoor Oud Fazza, 40 g", "incense", None, "Arabic bakhoor oud fazza; Bukhoor OUD FAZZA; 40 grm.",
     ["IMG_5062"], "IMG_5062", G40, False, BOX),
    # incense burners on the shelf
    ("OSS-190015", "Arabic Letters Incense Burner with Feather Lid", "incense", None, "nothing printed (Arabic letters as decoration)",
     ["IMG_5081", "IMG_5079"], "IMG_5081", {}, True,
     f"{BURNER}; IMG_5079 shows it taken apart: feather lid, stand with the lettered cup, and two inner dishes"),
    ("OSS-190016", "Teapot Incense Burner on Tray", "incense", None, "nothing printed (Arabic calligraphy as decoration)",
     ["IMG_5092"], "IMG_5092", {}, True, f"{BURNER}; a MYA box stands behind it on the shelf: not shown as its maker"),
    ("OSS-190017", "Speckled Round Incense Burner with Dish", "incense", None, "nothing printed",
     ["IMG_5098"], "IMG_5098", {}, True, f"{BURNER}; shown standing on its edge beside its dish; the price sticker comes off in the photo pass"),
    ("OSS-190018", "Marbled Bowl Incense Burner with Pierced Lid", "incense", None, "nothing printed",
     ["IMG_5111"], "IMG_5111", {}, True, f"{BURNER}; shown taken apart: pierced lid, inner dish and footed bowl"),
    ("OSS-190019", "Jar Incense Burner with Carved Lid", "incense", None, "nothing printed",
     ["IMG_5116", "IMG_5115", "IMG_5117"], "IMG_5116", {}, True,
     f"{BURNER}; IMG_5115 and IMG_5117 are the same burner (IMG_5117 with its price sticker); another colour is OSS-190020"),
    ("OSS-190020", "Jar Incense Burner with Carved Lid", "incense", None, "nothing printed (Arabic letters cut in the lid)",
     ["IMG_5125", "IMG_5127"], "IMG_5125", {}, True,
     f"{BURNER}; shown taken apart with its inner dish; IMG_5127 is the same burner closed, from above; another colour is OSS-190019"),
    ("OSS-190021", "Hourglass Incense Burner with Perforated Lid", "incense", None, "nothing printed",
     ["IMG_5120", "IMG_5119"], "IMG_5120", {}, True,
     f"{BURNER}; IMG_5119 shows its perforated lid off; another colour is OSS-190022"),
    ("OSS-190022", "Hourglass Incense Burner with Perforated Lid", "incense", None, "nothing printed",
     ["IMG_5122"], "IMG_5122", {}, True, f"{BURNER}; shown with its perforated lid off; another colour is OSS-190021"),
    # cookware on the marble table
    ("OSS-190023", "Speckled Saucepan with Pour Spout, 20 cm", "kitchen", None, "hang tag: 16-18-20CM, EAN 5903313892568 (IMG_5130); $17.99 sticker",
     ["IMG_5135", "IMG_5132"], "IMG_5135", {"size": ("20 cm", "16-18-20CM")}, False,
     f"{PLAIN}; {TAG}; IMG_5132 shows the same $17.99 pan"),
    ("OSS-190024", "Speckled Saucepan with Pour Spout, 18 cm", "kitchen", None, "hang tag: 16-18-20CM, EAN 5903313892568 (IMG_5130); $16.99 sticker",
     ["IMG_5133"], "IMG_5133", {"size": ("18 cm", "16-18-20CM")}, False, f"{PLAIN}; {TAG}"),
    ("OSS-190025", "Speckled Saucepan with Pour Spout, 16 cm", "kitchen", None, "hang tag: 16-18-20CM, EAN 5903313892568 (IMG_5130); $14.99 sticker",
     ["IMG_5134"], "IMG_5134", {"size": ("16 cm", "16-18-20CM")}, False, f"{PLAIN}; {TAG}"),
    ("OSS-190026", "Cooking Pot with Glass Lid", "kitchen", None, "nothing printed; $9.99 sticker",
     ["IMG_5141", "IMG_5142", "IMG_5143", "IMG_5144"], "IMG_5141", {}, True, f"{PLAIN}; {POT}; the left pot of the three"),
    ("OSS-190027", "Cooking Pot with Glass Lid", "kitchen", None, "nothing printed",
     ["IMG_5141", "IMG_5142", "IMG_5143", "IMG_5144"], "IMG_5144", {}, True,
     f"{PLAIN}; {POT}; the middle pot of the three, cut from IMG_5144 where it stands clear of the others (its sticker is not in view)"),
    ("OSS-190028", "Cooking Pot with Glass Lid", "kitchen", None, "nothing printed; $9.99 sticker",
     ["IMG_5141", "IMG_5142", "IMG_5143", "IMG_5144"], "IMG_5141", {}, True, f"{PLAIN}; {POT}; the right pot of the three"),
]

# files that are not a product photo (every one of the 38 is accounted for: test_catalog.TestBatch7)
TAG_ONLY = {"IMG_5130": "the saucepans' hang tag held over the floor (16-18-20CM, EAN 5903313892568): read for its print only"}
# one photo, several listings: the three pots stand side by side in every view, so each is cut from one of them
SHARED = {"IMG_5141", "IMG_5142", "IMG_5143", "IMG_5144"}


def photo_name(sku: str, name: str) -> str:
    """The photo's address under store/public/img/pc/ (no extension); the SKU keeps names that repeat apart."""
    return "home7/" + slug(name.replace(",", "").replace(".", "-")) + "-" + sku[-4:]


def families():
    out = []
    for i, (sku, name, sub, brand, printed, photos, main, facts_in, fragile, why) in enumerate(ITEMS):
        fid = "b7-" + sku[4:].lower()
        src = f"photo:{main} ({printed}); {RULE}"
        facts = {"brand": cell(brand, src if brand else None)}
        facts.update({k: cell(v, f"photo:{main} (print: {said})") for k, (v, said) in facts_in.items()})
        facts["weight_g"] = cell(None, None)
        out.append({
            "family_id": fid, "order": i, "category": "misc", "sub": sub, "glass": fragile,
            "name": cell(name, src),
            "supplier_ref": cell(printed, f"photo:{main}"),
            "photos": photos,
            "facts": facts,
            "flags": [f"NEEDS SHOP: {why}"],
            "variants_src": [{"key": fid, "photo_file": main, "confirm": cell(why, RULE), "img": photo_name(sku, name), "sku_pin": sku,
                              "photo_src": f"photo:{main} (the shop's own photo from 'One stop everything', 2026-12-12, cut out)"}],
        })
    return out
