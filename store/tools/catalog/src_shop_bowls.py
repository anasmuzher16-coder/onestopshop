"""The shop's own bowls (hookah heads) -> families. No supplier catalogue: the source is the shop's photos of each bowl on a
plain white sweep (IMG_0584..IMG_0665, Google Drive, 2026-11-27). Owner, 2026-11-27: "In the Google Drive there's now photos
of a bunch of hookahs and hookah heads, start extracting them, cropping, cleaning them up and putting them on the site."

Rules (same model as the shop's hoses, src_shop_hoses.py):
- only a bowl whose maker can be read off the bowl itself goes up: the name is that brand, as printed (ОБЛАКО written
  Oblako), plus one plain word for its shape where one brand has several shapes. The shape word is ours, not printed, so
  every family carries needs_confirm with that reason, for the back office's "Needs info" list (never shown to shoppers);
- a colour whose brand is hidden in its photo (tag turned away) but whose shape and finish match the family carries its
  own reason too;
- every bowl is in the shop (photographed there), Price TBD, stock not counted, weight unknown (pickup or local delivery
  once priced); the shop fills price and stock in the item editor;
- the ones that match an item already on the site are not added again (the Ace Flat Rope, Rope, Bowl 3, Ice Cream,
  Silicone and D-61 bowls: IMG_0584 0585 0586 0593 0594 0599 0602 0603 0604 0632), nor second views of one bowl
  (IMG_0620 0622 0624 0626 0661 0663). IMG_0638 is not in the Drive folder (searched 2026-11-27);
- bowls with no readable brand (PLAIN_BOWLS, owner 2026-11-27: "We need all of the store's items on the site asap, if
  there's issues let's get around them") go up under a plain name that only describes what the photo shows (shape,
  finish, material); no brand, no model, every family flagged to confirm the name. A stamp we cannot read is noted.
The photo is the shop's own, cut off the sweep with rembg (birefnet-general-lite) and framed by frame_cutouts.py --kind bowl\n(720x900, accessory framing, store/public/img/pc/bowl/).
"""
from __future__ import annotations

from catlib import cell, slug

SRC_ID = "shop-bowls-2026-11-27"
EDITION = "Shop bowl photos on a white sweep, Google Drive 2026-11-27"
RECEIVED = "2026-11-27"
RULE = "rule 2026-11-27 (owner: put the photographed bowls on the site; name only from the brand on the bowl)"

# Plain colour names (seen on the shop's own photo) and the chip colour each one draws.
HEX = {"Green": "#2f6b2a", "Sage": "#7fa08a", "Black": "#141414", "Yellow": "#e3d21f", "Orange": "#e0662a", "Red and white": "#c8423a",
       "Brown": "#8a5a2b", "Blue": "#22409a", "Light blue": "#7fa7cf", "Red": "#c8372d", "Blue and red": "#2b3fa8",
       "Red and black": "#c33a32", "Yellow and purple": "#e6dc2a",
       # PLAIN_BOWLS colours
       "Purple": "#5b3a8c", "Silver": "#b8b8b8", "Bronze": "#8c6a3a", "Grey": "#6e6e6e", "Clear": "#dfe8ec", "Olive": "#6b6a2e",
       "Amber": "#b8822e", "Multicolour": "#d8d2c4", "Brown and cream": "#8a5f3a", "Dark brown": "#4e3420",
       # BATCH3_BOWLS colours
       "Cream": "#e8e0c8", "Cream and blue": "#1f3a8a", "Dark green": "#1f4d2e", "Pink": "#c79a9e", "Terracotta": "#b5602f",
       "Natural clay": "#b07a4a", "Light green": "#7fb069", "Dark green and cream": "#1f4d2e", "Red speckle": "#8a2a1a",
       "Light terracotta": "#e0a07a", "Yellow and brown": "#b8a020", "Yellow and blue": "#e8d81f"}

SHAPE = "named from the brand on the bowl; the shape word is ours (no model name is printed): check the name"
HIDDEN = "the brand is turned away in this photo; shape and finish match the family: check it is the same bowl"

# (name, brand, where the brand is printed, [(photo, colour, confirm reason or None)], family confirm reason or None)
BOWLS = [
    ("Oblako Bowl", "Oblako", "ОБЛАКО stamped on the clay stem",
     [("IMG_0589", "Green", None), ("IMG_0618", "Sage", None), ("IMG_0608", "Black", None), ("IMG_0616", "Yellow", None), ("IMG_0617", "Orange", None)],
     "named from the stamp on the stem (ОБЛАКО, written Oblako): check the name"),
    ("VON Funnel Bowl", "VON", "VON swing tag",
     [("IMG_0606", "Red and white", None), ("IMG_0607", "Orange", None), ("IMG_0610", "Brown", None), ("IMG_0614", "Blue", None),
      ("IMG_0609", "Green", HIDDEN)], SHAPE),
    ("VON Short Bowl", "VON", "VON swing tag", [("IMG_0591", "Orange", None), ("IMG_0592", "Blue", None)], SHAPE),
    ("VON Ribbed Bowl", "VON", "VON swing tag", [("IMG_0596", "Green", None)], SHAPE),
    ("VON Speckled Bowl", "VON", "VON swing tag", [("IMG_0615", "Yellow", None)], SHAPE),
    ("TAS Bowl", "TAS", "TA$ stamped on the foot",
     [("IMG_0595", "Blue and red", None), ("IMG_0611", "Red and black", None), ("IMG_0612", "Yellow and purple", None)],
     "named from the stamp on the foot (TA$, written TAS): check the name"),
    ("Yahya Bowl", "Yahya", "YAHYA stamped on the stem", [("IMG_0605", "Brown", None), ("IMG_0613", "Blue", None)],
     "named from the stamp on the stem (YAHYA): check the name"),
    ("Zanobia Bowl", "Zanobia", "ZANOBIA moulded round the bowl",
     [("IMG_0641", "Blue", None), ("IMG_0642", "Red", None), ("IMG_0643", "Yellow", None), ("IMG_0645", "Black", None)],
     "named from the moulded band (ZANOBIA): check the name"),
    ("Zanobia Multi-hole Bowl", "Zanobia", "ZANOBIA moulded round the bowl",
     [("IMG_0649", "Black", None), ("IMG_0650", "Red", None), ("IMG_0651", "Blue", None), ("IMG_0648", "Yellow", HIDDEN)], SHAPE),
    ("Zanobia Star Bowl", "Zanobia", "ZANOBIA moulded on the stem", [("IMG_0644", "Light blue", None)], SHAPE),
]

# Bowls with no readable brand (owner 2026-11-27: all of the shop's items on the site). Same tuple as BOWLS with brand None;
# `where` says what the name is read from. Every family carries PLAIN (or its own reason) for the Needs info list.
PLAIN = "no brand on the bowl: the name only describes what the shop's photo shows; check the name"
STAMP = "an Arabic word is stamped on the stem (not read here): the name only describes the bowl; check the name and brand"
TWIN = "IMG_0654 and IMG_0655 look much alike: check they are two different bowls before both are sold"
RULE_PLAIN = "rule 2026-11-27 (owner: all of the store's items on the site; a bowl with no brand gets a plain descriptive name)"
PLAIN_BOWLS = [
    ("Hexagon Bowl", None, "six-sided glazed top on a six-sided clay stem",
     [("IMG_0587", "Red", None), ("IMG_0588", "Black", None)], PLAIN),
    ("Two-tone Funnel Bowl", None, "glazed funnel top on a plain brown clay stem",
     [("IMG_0590", "Red and white", None), ("IMG_0600", "Yellow", None), ("IMG_0601", "Blue", None)], PLAIN),
    ("Speckled Funnel Bowl", None, "speckled glaze, funnel top on a waisted stem", [("IMG_0597", "Purple", None)],
     PLAIN + "; its shape is close to the VON Speckled Bowl (IMG_0615) but no tag shows: check whether it is a VON"),
    ("Hexagon-stem Funnel Bowl", None, "glazed funnel top on a six-sided brown stem with an Arabic stamp",
     [("IMG_0598", "Green", None)], STAMP),
    ("Glazed Multi-hole Bowl", None, "glazed multi-hole top on a fluted brown stem with an Arabic stamp",
     [("IMG_0630", "Red", None), ("IMG_0637", "Blue", None)], STAMP),
    ("Matte Clay Bowl", None, "unglazed clay, multi-hole top on a patterned stem",
     [("IMG_0631", "Brown", None), ("IMG_0636", "Grey", None)], PLAIN),
    ("Horned Head Bowl with Glass Top", None, "cut-glass bowl on a sculpted horned head",
     [("IMG_0619", "Silver", None), ("IMG_0621", "Purple", None), ("IMG_0623", "Bronze", None), ("IMG_0625", "Blue", None)], PLAIN),
    ("Glass Bowl on Silicone Base", None, "clear glass funnel bowl seated in a silicone base",
     [("IMG_0627", "Orange", None), ("IMG_0628", "Blue", None), ("IMG_0629", "Green", None)], PLAIN),
    ("Glass Bowl on Painted Base", None, "clear glass funnel bowl on a white base painted with coloured lines",
     [("IMG_0640", "Multicolour", None)], PLAIN),
    ("Silicone Bowl with Clay Insert", None, "ribbed silicone body holding a clay multi-hole insert",
     [("IMG_0635", "Blue", None), ("IMG_0639", "Red", None), ("IMG_0646", "Green", None)], PLAIN),
    ("Glazed Flower Bowl", None, "wavy, petal-like rim in a running glaze",
     [("IMG_0633", "Light blue", None), ("IMG_0634", "Red", None), ("IMG_0647", "Olive", None), ("IMG_0652", "Brown and cream", None)], PLAIN),
    ("Glazed Tiered Bowl", None, "wide stepped rim in a running glaze on a short foot",
     [("IMG_0654", "Amber", TWIN), ("IMG_0655", "Brown", TWIN), ("IMG_0656", "Grey", None), ("IMG_0657", "Dark brown", None)], PLAIN),
    ("Faceted Bowl", None, "glossy faceted top on a slim stem", [("IMG_0653", "Black", None)], PLAIN),
    ("Metallic-rim Bowl", None, "metallic glazed top on a rounded glazed stem",
     [("IMG_0658", "Light blue", None), ("IMG_0659", "Blue", None)], PLAIN),
    ("Carved Face Bowl", None, "glazed multi-hole top on a carved face", [("IMG_0660", "Brown", None)], PLAIN),
    ("Pirate Head Bowl", None, "bowl set in a sculpted pirate's head and hat", [("IMG_0662", "Blue", None)], PLAIN),
    ("Glass Bowl with Screen", None, "cut-glass cup with a metal screen on top", [("IMG_0664", "Clear", None)], PLAIN),
    ("Silicone Bowl with Metal Insert", None, "silicone body holding a metal insert with a centre spike", [("IMG_0665", "Blue", None)], PLAIN),
]
# The Drive folder "One stop batch 2" (2026-11-29, C:\dev\oss-work\batch2\PLAN.csv): the Quasar bowl with its heat
# management device, grey and black, shot with its box on a white shelf. QUASAR and RAAS are both printed and neither says
# which is the maker, so the brand stays unset and the name carries the word printed on the bowl itself. The photo is the
# shop's photo re-rendered on a studio background by image generation, audited against it (ACCURATE), cut out and framed
# (--kind bowl); each colour keeps the number PLAN.csv gave it (pinned, catlib.sku_for).
BATCH2_BOWLS = [
    ("Quasar Bowl with Heat Management Device", None, "QUASAR printed on the glass and the box, RAAS on both silicone rings", [("PXL_20261129_015010565", "Grey", None), ("PXL_20261129_015205142", "Black", None)],
     "QUASAR on the glass and box, RAAS on both rings: which is the maker and which the model is not printed; check the name"),
]
B2_BOWL_SKU = {"PXL_20261129_015010565": "OSS-130066", "PXL_20261129_015205142": "OSS-130067"}
GEN_BOWLS = set(B2_BOWL_SKU)
# The Drive folder "One stop batch 3" (2026-11-29, C:\dev\oss-work\batch3\PLAN.csv): 67 photos of bowls on the shop's white
# shelf, a side view and often a top view of each. Owner, 2026-11-29: "just get all of the photos on the site right now, make
# sure all the inventory is on the site" (prices tomorrow, then the Gemini clean-up and cropping pass). Every bowl not already
# on the site goes up, Price TBD, under a plain name from what the side view shows; MYA only where its sticker is on the
# bowl. Several colours share one card only where the shape is plainly the same (B3TBC flags it). The photo is the side view
# cut out (rembg birefnet-general-lite) and framed (--kind bowl) as is: a quick cut, listed in
# C:\dev\oss-work\allnow\CLEANUP.csv for the clean-up pass. Already on the site, not added: IMG_0815 (OSS-130060, Metallic-rim
# Bowl, light blue). Second views of one bowl (top views): IMG_0776 0780 0782 0783 0785 0793 0795 0799 0803 0808 0811 0816
# 0818 0820 0822 0834 0839 0845; IMG_0777 is the MYA ribbed bowl of IMG_0800 again, its sticker turned away.
# Each colour keeps the number PLAN.csv gave it (B3B_SKU, by photo; pinned, catlib.sku_for).
B3TBC = "; the colours look like one model: check"
NOBI = "moulded letters on the bowl read '...NOBI...' (the rest round the curve; may be ZANOBIA): check the brand"
STAMPED_FOOT = "a stamp on the foot reads 'LA' or 'TA' then is unreadable (may be TA$): check the brand"
BATCH3_BOWLS = [
    ("MYA Bowl, ribbed top", "MYA", "MYA MADE IN CHINA sticker on the stem", [("IMG_0800", "Cream and blue", None)],
     "named from the sticker on the stem (MYA); the shape words are ours: check the name; IMG_0777 shows the same bowl with the sticker turned away"),
    ("MYA Bowl, straight stem", "MYA", "MYA MADE IN CHINA sticker on the stem", [("IMG_0821", "Cream", None)],
     "named from the sticker on the stem (MYA); the shape words are ours: check the name"),
    ("Glazed Bowl, ringed stem", None, "cream glaze, round cup on a stem with two rings", [("IMG_0817", "Cream", None)], PLAIN),
    ("Small Glazed Funnel Bowl", None, "small glazed funnel, unglazed white tip",
     [("IMG_0778", "Yellow", None), ("IMG_0781", "Brown", None), ("IMG_0809", "Dark green", None)], PLAIN + B3TBC),
    ("Glazed Phunnel Bowl, tall stem", None, "yellow glaze, single centre hole, tall ribbed stem", [("IMG_0784", "Yellow", None)], PLAIN),
    ("Glazed Bowl, stacked bulb stem", None, "glossy glaze, round cup on a two-bulb stem", [("IMG_0786", "Dark green", None)], PLAIN),
    ("Glazed Cup Bowl, bulb foot", None, "glossy glaze, multi-hole cup on a bulb foot", [("IMG_0787", "Pink", None)], PLAIN),
    ("Clay Funnel Bowl, small", None, "unglazed clay, small multi-hole funnel", [("IMG_0789", "Terracotta", None)], PLAIN),
    ("Glazed Cup Bowl, waisted foot", None, "glossy glaze, multi-hole cup on a waisted foot",
     [("IMG_0790", "Brown", None), ("IMG_0833", "Dark brown", None), ("IMG_0837", "Black", None)], PLAIN + B3TBC),
    ("Clay Bowl, ringed stem", None, "unglazed clay, multi-hole top on a ringed stem", [("IMG_0791", "Natural clay", None)], PLAIN),
    ("Glazed Phunnel Cup Bowl", None, "glossy glaze, centre spike in a round cup", [("IMG_0792", "Light green", None)], PLAIN),
    ("Two-tone Glazed Bowl, ringed stem", None, "dark glaze outside, cream inside, ringed stem", [("IMG_0794", "Dark green and cream", None)], PLAIN),
    ("Clay Funnel Bowl, wide rim", None, "unglazed clay funnel with a wide flat rim", [("IMG_0796", "Terracotta", None)], PLAIN),
    ("Metallic-rim Bowl, textured vase stem", None, "metallic glazed phunnel top on a textured vase-shaped stem",
     [("IMG_0797", "Blue", None), ("IMG_0798", "Bronze", None)], PLAIN + B3TBC),
    ("Phunnel Bowl, ringed stem", None, "phunnel top on a tall flared stem with rings",
     [("IMG_0810", "Terracotta", None), ("IMG_0801", "Red speckle", None), ("IMG_0829", "Olive", None)], PLAIN + B3TBC + " (IMG_0810 is unglazed)"),
    ("Matte Black Bowl, banded foot", None, "matte black clay, multi-hole top, banded foot", [("IMG_0804", "Black", None)], PLAIN),
    ("Glazed Phunnel Bowl, wide rim", None, "blue glaze, centre spike, cream rim (only a top view was shot)", [("IMG_0805", "Blue", None)],
     PLAIN + "; only a top view of this bowl is in the folder"),
    ("Glazed Bowl, stacked stem", None, "glossy glaze, multi-hole funnel on a stacked stem", [("IMG_0807", "Light green", None)], PLAIN),
    ("Clay Bowl, dimpled egg shape", None, "unglazed pale clay, dimpled egg-shaped body", [("IMG_0812", "Light terracotta", None)], PLAIN),
    ("Clay Bowl, flared rim", None, "unglazed clay, multi-hole top, flared rim", [("IMG_0813", "Natural clay", None)], PLAIN),
    ("Mottled Phunnel Bowl, tall stem", None, "mottled glaze, phunnel top on a tall flared stem", [("IMG_0814", "Yellow and brown", None)], PLAIN),
    ("Glazed Bowl, cream rim", None, "glossy black glaze with a cream rim", [("IMG_0819", "Black", None)], PLAIN),
    ("Matte Black Bowl, glossy inside", None, "matte black outside, glossy black inside, waisted foot", [("IMG_0823", "Black", None)], PLAIN),
    ("Clay Bowl, patterned stem", None, "unglazed clay, multi-hole top on a patterned stem", [("IMG_0824", "Terracotta", None)], PLAIN),
    ("Clay Bowl, helmet-shaped base", None, "matte black clay bowl on a sculpted helmet-shaped base", [("IMG_0825", "Black", None)], PLAIN),
    ("Glazed Phunnel Bowl, stepped stem", None, "glossy glaze, phunnel top on a stepped stem", [("IMG_0826", "Dark brown", None)], PLAIN),
    ("Clay Bowl, wide rim", None, "unglazed clay, multi-hole top with a wide rim", [("IMG_0827", "Terracotta", None)], PLAIN),
    ("Mottled Phunnel Bowl, short stem", None, "mottled glaze, wide phunnel top on a short stem", [("IMG_0828", "Yellow and brown", None)], PLAIN),
    ("Clay Bowl, moulded lettering", None, "unglazed pale clay, multi-hole top, moulded letters round the bowl", [("IMG_0830", "Light terracotta", None)], NOBI),
    ("Clay Funnel Bowl, tall", None, "unglazed clay, tall multi-hole funnel", [("IMG_0831", "Terracotta", None)], PLAIN),
    ("Textured Funnel Bowl", None, "sand-textured metallic outside, clay multi-hole inside", [("IMG_0832", "Bronze", None)], PLAIN),
    ("Glazed Phunnel Bowl, petal centre", None, "glossy glaze, petal-shaped centre with holes", [("IMG_0835", "Amber", None)], PLAIN),
    ("Clay Bowl, stamped foot", None, "unglazed clay, multi-hole cup, a stamp on the foot", [("IMG_0836", "Terracotta", None)], STAMPED_FOOT),
    ("Glazed Funnel Bowl, tall", None, "glossy glaze, tall multi-hole funnel", [("IMG_0838", "Brown", None)], PLAIN),
    ("Speckled Glaze Bowl", None, "speckled glaze, round cup on a waisted foot with a ring",
     [("IMG_0840", "Yellow", None), ("IMG_0842", "Blue", None), ("IMG_0844", "Green", None)], PLAIN + B3TBC),
    ("Two-tone Bowl, ribbed clay stem", None, "glossy glazed top on a ribbed unglazed stem", [("IMG_0841", "Red", None)], PLAIN),
    ("Speckled Phunnel Bowl", None, "speckled glaze, wide phunnel top", [("IMG_0843", "Green", None)], PLAIN),
    ("Two-tone Phunnel Bowl", None, "glossy phunnel top in one colour on a ringed stem in another", [("IMG_0846", "Yellow and blue", None)], PLAIN),
]
B3B_SKU = {"IMG_0778": "OSS-130068", "IMG_0781": "OSS-130069", "IMG_0784": "OSS-130070", "IMG_0786": "OSS-130071", "IMG_0787": "OSS-130072",
           "IMG_0789": "OSS-130073", "IMG_0790": "OSS-130074", "IMG_0791": "OSS-130075", "IMG_0792": "OSS-130076", "IMG_0794": "OSS-130077",
           "IMG_0796": "OSS-130078", "IMG_0797": "OSS-130079", "IMG_0798": "OSS-130080", "IMG_0800": "OSS-130081", "IMG_0801": "OSS-130082",
           "IMG_0804": "OSS-130083", "IMG_0805": "OSS-130084", "IMG_0807": "OSS-130085", "IMG_0809": "OSS-130086", "IMG_0810": "OSS-130087",
           "IMG_0812": "OSS-130088", "IMG_0813": "OSS-130089", "IMG_0814": "OSS-130090", "IMG_0817": "OSS-130091", "IMG_0819": "OSS-130092",
           "IMG_0821": "OSS-130093", "IMG_0823": "OSS-130094", "IMG_0824": "OSS-130095", "IMG_0825": "OSS-130096", "IMG_0826": "OSS-130097",
           "IMG_0827": "OSS-130098", "IMG_0828": "OSS-130099", "IMG_0829": "OSS-130100", "IMG_0830": "OSS-130101", "IMG_0831": "OSS-130102",
           "IMG_0832": "OSS-130103", "IMG_0833": "OSS-130104", "IMG_0835": "OSS-130105", "IMG_0836": "OSS-130106", "IMG_0837": "OSS-130107",
           "IMG_0838": "OSS-130108", "IMG_0840": "OSS-130109", "IMG_0841": "OSS-130110", "IMG_0842": "OSS-130111", "IMG_0843": "OSS-130112",
           "IMG_0844": "OSS-130113", "IMG_0846": "OSS-130114"}
ALL_BOWLS = BOWLS + PLAIN_BOWLS + BATCH2_BOWLS + BATCH3_BOWLS


def photo_name(name: str, colour: str) -> str:
    """The photo's address under store/public/img/pc/ (no extension)."""
    return f"bowl/{slug(name)}-{slug(colour)}"


def families():
    out = []
    for i, (name, brand, where, shots, why) in enumerate(ALL_BOWLS):
        fid = "bowl-" + slug(name)
        rule = RULE if brand else RULE_PLAIN
        src = f"photo:{shots[0][0]} ({where}); {rule}"
        variants = []
        for photo, colour, vwhy in shots:
            reason = "; ".join(r for r in (why, vwhy) if r) or None
            variants.append({"key": f"{fid}#{slug(colour)}", "photo_file": photo, "colour": cell(colour, f"photo:{photo} (the shop's own photo)"),
                             "sku_pin": B2_BOWL_SKU.get(photo) or B3B_SKU.get(photo), "gen": photo in GEN_BOWLS,
                             "swatch_hex": cell(HEX[colour], f"rule: chip colour for '{colour}'"),
                             "confirm": cell(reason, rule if reason else None),
                             "img": photo_name(name, colour)})
        out.append({
            "family_id": fid, "order": i, "category": "bowls",
            "name": cell(name, src),
            "supplier_ref": cell(f"{brand} ({where})" if brand else f"No brand ({where})", f"photo:{shots[0][0]}"),
            "facts": {"brand": cell(brand, src if brand else None), "weight_g": cell(None, None)},
            "flags": ([f"NEEDS SHOP: {why}"] if why else []) + [f"NEEDS SHOP: {v['colour']['v']}: {v['confirm']['v']}" for v in variants if v["confirm"]["v"] and v["confirm"]["v"] != why],
            "variants_src": variants,
        })
    return out
