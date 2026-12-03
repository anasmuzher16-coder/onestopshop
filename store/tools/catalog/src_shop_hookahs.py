"""The shop's own hookahs -> families. No supplier catalogue: the source is the shop's photos of each hookah lying on its
counter (IMG_0670..IMG_0715, Google Drive, 2026-11-27). Owner, 2026-11-27: "whatever is ready put it on the site right now so
the client can add in the details", then "put up the og photos of the hookahs with a 'to be replaced' tag".

Rules (same model as the shop's bowls, src_shop_bowls.py):
- names follow the hookah council's identification (scratchpad hookah-council/IDENTIFY.csv, 2026-11-27): the full maker's
  name where it is EXACT (brand on the piece, model and colour matched to the maker's photo); the brand alone where only
  the brand is readable ("MIG Hookah"); otherwise what the photo shows ("Hookah, clear base, silver stem"), never a brand
  that is only LIKELY (the Panda, the Smokah). Every family carries needs_confirm with its reason, for "Needs info";
- nothing is claimed that the photo does not show: no size, no height, no "hose included" (the hookahs are standalone);
- every hookah is in the shop (photographed there), Price TBD, stock not counted, weight unknown (pickup or local delivery
  once priced); the shop fills name, colours, price, stock and weight in the item editor;
- an EXACT hookah shows the maker's or a retailer's photo of that model and colour, cut out and framed like the Ace hookahs
  (its page kept as photo_src); every other one shows the shop's original, turned upright and cropped to the store's 4:5
  frame, counter and mat left in, as a full-tile photo (photo_full) with "Photo to be replaced" (status 'replace') until a
  cleaned photo goes in under the same file name. The Kingpin's and Scarface's web photos (pipedreamz.ca) show a hose fitted,
  which these standalone hookahs do not come with, so they keep the shop's original for now;
- names never mention a bowl, tongs or a hose, even where the photo shows one: the hookahs are sold standalone;
- left out, and why: IMG_0684/0685 (Tsar Molotov, already on the site), IMG_0708 (the Baseball Bat, already on the site),
  IMG_0689 (likely the Ace Panda in black: OSS-100077 'Panda Hookah' is already on view with no photo, so a second card would
  list one hookah twice; its photo goes on OSS-100077 at the next Ace rebuild, shop_photos.py),
  IMG_0713 (the Ace Rose in red, already on the site), IMG_0677 (a second shot of IMG_0673), IMG_0707 (a close-up of the
  Scarface in IMG_0706).
- the blue Ace Rose (IMG_0715) is a colour the Ace catalogue does not list: it joins the Ace Rose family (family 'ace-rose',
  one card, colour chips) as the shop's own row.
"""
from __future__ import annotations

from catlib import cell, slug

SRC_ID = "shop-hookahs-2026-11-27"
EDITION = "Shop hookah photos on the counter, Google Drive 2026-11-27"
RECEIVED = "2026-11-27"
RULE = "rule 2026-11-27 (owner: put the photographed hookahs on the site with their original photos; the shop fills the details)"

HEX = {"Smoky and natural wood": "#4a4038", "Bronze and clear": "#8a7550", "Clear with white print": "#dfe8ec", "Light blue": "#7fa7cf", "Turquoise": "#2ec4c0", "Grey": "#7a7a7a", "Silver Metallic": "#b8bcc0", "Gold Metallic": "#c9a54a", "White Matt": "#ecebe6", "Red": "#a3262a", "Black and gold": "#141414",
       "Black and white": "#1f1b18", "Wood and blue": "#2f5fb0", "Wood and green": "#2f7a3a", "Purple and pink": "#6b3fa0",
       "Black and red": "#c8372d", "White and red": "#efefef", "Green and black": "#3f8f2a", "Blue and yellow": "#2f6fc0",
       "White and gold": "#efefef", "Black": "#141414", "Brown": "#7a4a22", "Silver and black": "#b8bcc0", "Silver and yellow": "#e3c52a",
       "Yellow and black": "#e3c52a", "Blue": "#2f5fc0", "Yellow": "#e3c52a", "Gold and yellow": "#c9a54a", "Black and silver": "#141414",
       "Silver": "#b8bcc0",
       # the 2026-11-28 batch
       "Gold and silver": "#c9a54a",
       "Gold": "#c9a54a",
       "Black and green": "#141414",
       "Black, clear base": "#141414",
       "Black, crackle base": "#141414",
       "Blue and gold": "#2f5fc0",
       "Bronze": "#8a5a2b",
       "Bubble glass base": "#e6ecef",
       "Burgundy": "#6b1f2a",
       "Champagne": "#c8b07a",
       "Chrome": "#c4c8cc",
       "Cobalt blue": "#1f3f9f",
       "Cream": "#ece4d0",
       "Cream and gold": "#e6dcc0",
       "Frosted print base": "#e9ecef",
       "Gold and blue": "#c9a54a",
       "Green": "#3f8f2a",
       "Gunmetal": "#4a4d52",
       "Lavender": "#a58fd0",
       "Lime": "#a6c83a",
       "Magenta": "#c2187a",
       "Orange and purple": "#e0662a",
       "Pink": "#e0628a",
       "Purple": "#6b3fa0",
       "Red and copper": "#a3262a",
       "Red and yellow": "#c8372d",
       "Rose gold": "#c99a8a",
       "Smoky and black": "#4a4a46",
       "Smoky grey": "#6e6e68",
       "Steel blue": "#5a7a96",
       "Wood and clear": "#8a5a2b",
       "Wood and gold": "#9a6a32",
       "Yellow and red": "#e3a52a",
       # the 2026-11-29 batch ("One stop batch 2")
       "Blue and white": "#2f5fc0",
       "Cobalt and silver": "#b8bcc0",
       "Steel": "#b8bcc0",
       "Cobalt and teal": "#2a8a8f",
       "Mauve and red": "#8a6a7a",
       "Black and lime": "#a6c83a",
       "Antique silver": "#9a9a96",
       "Black and chrome": "#141414",
       "Navy and gunmetal": "#1f2a4f",
       "Green and copper": "#2f7a3a",
       "Cobalt": "#1f3f9f",
       "Cobalt and gold": "#c9a54a",
       "Rainbow": "#7a5ab0",
       "Iridescent blue": "#4a4fa0",
       "Amber and gold": "#b8822e",
       "Black and clear": "#141414",
       "Clear and natural wood": "#dfe8ec",
       "Orange, yellow and purple": "#e0662a",
       "Smoke and chrome": "#4a4a46",
       "Amber": "#b8822e",
       "Amber and brass": "#b8822e",
       "Aqua blue": "#7fc4d8",
       "Black and cream": "#141414",
       "Black, copper and brass": "#141414",
       "Black, yellow and purple": "#141414",
       "Black-green": "#1f2f24",
       "Blue and brass": "#2f5fc0",
       "Brass, copper and chrome": "#b8963a",
       "Bronze and blue-purple": "#8a5a2b",
       "Brushed steel": "#a8acb0",
       "Clear": "#dfe8ec",
       "Clear and bronze": "#dfe8ec",
       "Clear and gold": "#dfe8ec",
       "Clear, black and steel": "#dfe8ec",
       "Copper": "#b06a3a",
       "Dark green": "#1f4f2a",
       "Gold and blue-purple": "#c9a54a",
       "Gold and brass": "#c9a54a",
       "Grey and brass": "#6e6e68",
       "Lime and black": "#a6c83a",
       "Orange": "#e0662a",
       "Orange and brass": "#e0662a",
       "Orange and red": "#e0662a",
       "Orange-purple and red": "#d0602a",
       "Red and black": "#c8372d",
       "Red and brass": "#a3262a",
       "Smoke and gold": "#4a4a46",
       "Teal and black": "#1f7f7f",
       "Yellow and gold": "#e3c52a"}

DESCRIBED = "named by what the photo shows (no brand or model readable on the piece): give it its real name"
EXACT = "identified by the hookah council (brand on the piece, model and colour matched to the maker's photo): check model and colour"
BRAND_ONLY = "brand read off the piece, model not found: give it its full name"

# A web photo (owner 2026-11-27: high quality web photos of the exact model and colour are fair game): the page it came from.
# Without one, the shop's original photo goes up with "Photo to be replaced".
W_MINI = "https://www.5starhookah.com/products/steamulation-mini-gen-2-hookah"

# (name, family id or None, where the name comes from, [(photo, colour, web page or None)], reason, group or None)
HOOKAHS = [
    ("Steamulation Mini Gen II", None, "Steamulation Mini engraved on the collar",
     [("IMG_0686", "Silver Metallic", None), ("IMG_0693", "Gold Metallic", W_MINI),
      ("IMG_0694", "White Matt", "https://www.thepremiumway.com.au/products/steamulation-mini-gen-2-white-matt")], EXACT, None),
    ("Steamulation Pro X II", None, "PRO X engraved on the stem, S logo on the base",
     [("IMG_0711", "White Matt", None)], EXACT, None),
    ("Contraband Kingpin", None, "CONTRABAND on the collar; the red veined stem matched to the maker's Kingpin",
     [("IMG_0701", "Red", None)], EXACT, None),
    ("Contraband Scarface", None, "SCARFACE on the stem, CONTRABAND on the collar",
     [("IMG_0706", "Black and gold", None)], EXACT, None),
    ("HG Hookah, wood and resin stem", None, "HG monogram on the collar",
     [("IMG_0673", "Black and white", None), ("IMG_0674", "Wood and blue", None), ("IMG_0678", "Wood and green", None)],
     "HG monogram on the collar, maker not found; the colour words are the stem's wood and resin: give it its real name", None),
    ("MIG Hookah", None, "MIG on the collar", [("IMG_0714", "Silver", None)], BRAND_ONLY, None),
    ("Hookah Monarchy Hookah", None, "HM Hookah Monarchy engraved on the collar", [("IMG_0697", "Yellow and black", None)], BRAND_ONLY, None),
    ("Performance Smoke Hookah", None, "PERFORMANCE SMOKE engraved on the glass base", [("IMG_0709", "Silver", None)], BRAND_ONLY, None),
    ("Hookah, purple glass base, pink stem", None, "the shop's photo", [("IMG_0670", "Purple and pink", None)], DESCRIBED, None),
    ("Hookah, clear base, black and red stem", None, "the shop's photo", [("IMG_0679", "Black and red", None)], DESCRIBED, None),
    ("Hookah, frosted white base, red stripes", None, "the shop's photo", [("IMG_0681", "White and red", None)], DESCRIBED, None),
    ("Hookah, green glass base, black stem", None, "the shop's photo", [("IMG_0683", "Green and black", None)], DESCRIBED, None),
    ("Hookah, cut-glass base, resin stem", None, "the shop's photo", [("IMG_0687", "Blue and yellow", None)], DESCRIBED, None),
    ("Hookah, white and gold", None, "the shop's photo", [("IMG_0688", "White and gold", None)], DESCRIBED, None),
    ("Hookah, clear base, brown stem", None, "the shop's photo", [("IMG_0690", "Brown", None)], DESCRIBED, None),
    ("Hookah, clear base, twisted silver stem", None, "the shop's photo", [("IMG_0695", "Silver", None)], DESCRIBED, None),
    # the same ribbed silver stem and swirl-glass base shape in two colours (council: "same stem as 0699"): one card, two chips
    ("Hookah, swirl glass base, silver stem", None, "the shop's photo", [("IMG_0698", "Blue", None), ("IMG_0699", "Yellow", None)],
     DESCRIBED + "; the two colours look like one model: check", None),
    ("Hookah, clear base, gold stem", None, "the shop's photo", [("IMG_0700", "Gold and yellow", None)], DESCRIBED, None),
    ("Hookah, blue glass base, silver stem", None, "the shop's photo", [("IMG_0705", "Blue", None)], DESCRIBED, None),
    ("Hookah, frosted base, black and silver stem", None, "the shop's photo", [("IMG_0710", "Black and silver", None)], DESCRIBED, None),
    ("Hookah, clear base, silver stem", None, "the shop's photo", [("IMG_0712", "Silver and black", None)], DESCRIBED, None),
    # the blue Ace Rose: one more colour of the Ace Rose family (the Ace catalogue's family id, so one card with chips)
    ("Rose Hookah", "ace-rose", "ACE engraved on the hose handle, the metal rose on the stem: the Ace Rose (catalogue p48) in blue",
     [("IMG_0715", "Blue", None)], "a blue Ace Rose (not among the Ace catalogue's colours): check the colour", "statement"),
]

# The second batch (Google Drive, 2026-11-28; manifest reports/DRIVE-MANIFEST-2026-11-28.csv): hookahs shot standing on the
# marble table, upright (photos_shop_hookahs.py only crops them, UPRIGHT). Owner, 2026-11-28: "in the Google Drive there's more
# inventory ... get to work getting them ready and on the site"; every item goes up, Price TBD, the client fills the details.
# Same rules as above: the brand only where it is printed on the piece (MOB, MISHAISMYSHISHA, MYA, Contraband, Moze, MattPear,
# Amy Deluxe, MR EDS, Smokah, Amir's, Koress K3, Starbuzz), otherwise what the photo shows; every original goes up with
# "Photo to be replaced". Colours of one card are the same stem and base shape in another finish.
# Left out, and why (each in the manifest): second shots of a hookah listed here (IMG_0729 0731 0732 0736 0738 0740,
# PXL ..001722455 ..002051136 ..002153165 ..002858051 ..003421630 ..011649593); IMG_0730/0731 (the live Contraband Scarface,
# OSS-140006); IMG_0733 (the live OSS-140020's stem, base to check); PXL ..002516743 (MAKLAUD: the Ace Makloud Gold,
# OSS-100262..266) and PXL ..002808548 (rhinestone rifle: the Ace Gun Hookah, OSS-100113..115), already on the site.
BATCH_2 = [
    ("Hookah, smoky teardrop base, black stem", None, "the shop's photo", [("PXL_20261128_000402468", "Black", None)], DESCRIBED, None),
    ("Hookah, bubble glass base, yellow and red stem", None, "the shop's photo", [("PXL_20261128_000711649", "Yellow and red", None)], DESCRIBED, None),
    ("Hookah, blue cut-glass base, gold stem", None, "the shop's photo", [("PXL_20261128_000920111", "Gold and blue", None)], DESCRIBED, None),
    ("Hookah, champagne glass base, gold stem", None, "the shop's photo", [("PXL_20261128_001048012", "Gold", None)], DESCRIBED, None),
    ("LED Hookah, acrylic frame", None, "the shop's photo", [("PXL_20261128_001131337", "Yellow", None), ("IMG_0735", "Blue", None)], DESCRIBED + "; the colours look like one model: check", None),
    ("Hookah, stone mosaic stem and base", None, "the shop's photo", [("PXL_20261128_001542699", "Cream and gold", None)], DESCRIBED, None),
    ("Hookah, black base, rifle stem", None, "the shop's photo", [("PXL_20261128_001650238", "Black and gold", None)], DESCRIBED, None),
    ("MOB Hookah, rifle stem", None, "MOB HOOKAH crown logo on the glass base", [("PXL_20261128_001954528", "Rose gold", None), ("PXL_20261128_002137729", "Magenta", None)], BRAND_ONLY + "; the colours look like one model: check", None),
    ("MISHAISMYSHISHA Hookah", None, "MISHAISMYSHISHA. printed on the stem", [("PXL_20261128_003327263", "Blue", None), ("PXL_20261128_003758009", "Pink", None)], BRAND_ONLY + "; the colours look like one model: check", None),
    ("MYA Hookah", None, "MYA on the collar", [("PXL_20261128_004255952", "Green", None)], BRAND_ONLY, None),
    ("Hookah, smoky base, steel stem in a clear column", None, "the shop's photo", [("PXL_20261128_004355270", "Silver", None)], DESCRIBED + "; MOZE shows in the base glass only (a base can come from another maker)", None),
    ("Hookah, cut-crystal base, steel stem", None, "the shop's photo", [("PXL_20261128_004452376", "Silver", None)], DESCRIBED, None),
    ("Contraband Hookah, resin stem", None, "CONTRABAND engraved on the collar", [("PXL_20261128_004629722", "Orange and purple", None)], BRAND_ONLY, None),
    ("Hookah, cut-crystal base, wood-look teardrop stem", None, "the shop's photo", [("PXL_20261128_004922986", "Wood and gold", None)], DESCRIBED, None),
    ("Hookah, clear base, bronze stem", None, "the shop's photo", [("PXL_20261128_005022344", "Bronze", None)], DESCRIBED + "; MOZE shows in the base glass only (a base can come from another maker)", None),
    ("Hookah, cut-crystal base, spring stem", None, "the shop's photo", [("PXL_20261128_005129760", "Red", None), ("PXL_20261128_005343131", "Blue", None), ("PXL_20261128_011555355", "Lavender", None)], DESCRIBED + "; the colours look like one model: check", None),
    ("Hookah, camel-engraved stem", None, "the shop's photo", [("PXL_20261128_005212636", "Blue", None), ("PXL_20261128_010441354", "Lime", None)], DESCRIBED + "; the colours look like one model: check", None),
    ("Hookah, quilted glass base, steel stem", None, "the shop's photo", [("PXL_20261128_005254462", "Silver", None)], DESCRIBED, None),
    ("Hookah, fluted base, steel and resin stem", None, "the shop's photo", [("PXL_20261128_005523706", "Red", None), ("PXL_20261128_011247784.MP", "Burgundy", None), ("PXL_20261128_011750125", "Yellow", None)], DESCRIBED + "; the colours look like one model: check", None),
    ("Hookah, green ribbed base, chrome stem", None, "the shop's photo", [("PXL_20261128_005618124", "Green", None)], DESCRIBED, None),
    ("Hookah, fluted teardrop stem", None, "the shop's photo", [("PXL_20261128_005704432", "Red", None), ("PXL_20261128_010051374", "Blue", None), ("PXL_20261128_011030855", "Lime", None), ("PXL_20261128_011934455", "Steel blue", None)], DESCRIBED + "; the colours look like one model: check" + "; MOZE shows in the base glass only (a base can come from another maker)", None),
    ("MattPear Hookah", None, "MattPear and Simple on the collar", [("PXL_20261128_005851370", "Black, crackle base", None), ("IMG_0745", "Black, clear base", None)], BRAND_ONLY + "; the colours look like one model: check", None),
    ("Hookah, clear base, black textured stem", None, "the shop's photo", [("PXL_20261128_005930716", "Black", None)], DESCRIBED + "; MOZE shows in the base glass only (a base can come from another maker)", None),
    ("Moze Hookah, resin stem", None, "MOZE on the collar", [("PXL_20261128_010014453", "Purple", None)], BRAND_ONLY, None),
    ("Hookah, bulb vase on a black stand", None, "the shop's photo", [("PXL_20261128_010217372", "Black and gold", None)], DESCRIBED, None),
    ("Hookah, teardrop base, steel stem", None, "the shop's photo", [("PXL_20261128_010247337", "Champagne", None), ("PXL_20261128_010659855", "Smoky grey", None)], DESCRIBED + "; the colours look like one model: check" + "; the smoky grey may be the champagne one with another bowl fitted: check it is a second hookah", None),
    ("Hookah, smoky teardrop base, red stem", None, "the shop's photo", [("PXL_20261128_010607074", "Red", None)], DESCRIBED, None),
    ("Hookah, iridescent base, gold stem", None, "the shop's photo", [("PXL_20261128_010629514", "Gold", None)], DESCRIBED, None),
    ("Hookah, chrome stem, acrylic base", None, "the shop's photo", [("PXL_20261128_010735826", "Chrome", None)], DESCRIBED, None),
    ("Hookah, clear base, slim bronze stem", None, "the shop's photo", [("PXL_20261128_010859808", "Bronze", None)], DESCRIBED + "; MOZE shows in the base glass only (a base can come from another maker)", None),
    ("Hookah, cut-crystal base, gold and blue stem", None, "the shop's photo", [("PXL_20261128_011052595", "Gold and blue", None)], DESCRIBED, None),
    ("Hookah, hexagonal base, cream stem", None, "the shop's photo", [("PXL_20261128_011508060", "Cream", None)], DESCRIBED + "; MOZE shows in the base glass only (a base can come from another maker)", None),
    ("Hookah, amber pyramid base, gunmetal stem", None, "the shop's photo", [("PXL_20261128_012145739", "Gunmetal", None)], DESCRIBED, None),
    ("Hookah, cut-glass base, gold and silver stem", None, "the shop's photo", [("IMG_0672", "Gold and silver", None)], DESCRIBED, None),
    ("Hookah, cut-glass base, black and gold-fleck stem", None, "the shop's photo", [("IMG_0675", "Black and gold", None)], DESCRIBED, None),
    ("Amy Deluxe Hookah, gold rocket stem", None, "AMY DELUXE on the collar", [("IMG_0680", "Gold", None)], BRAND_ONLY, None),
    ("Hookah, cut-glass base, black and gold stem", None, "the shop's photo", [("IMG_0682", "Black and gold", None)], DESCRIBED, None),
    ("MR EDS Hookah", None, "MR EDS badge on the collar and the side knob", [("IMG_0692", "Gold and silver", None)], BRAND_ONLY, None),
    ("Smokah Hookah", None, "smokah on the collar", [("IMG_0704", "Frosted print base", None), ("IMG_0734", "Bubble glass base", None)], BRAND_ONLY + "; the colours look like one model: check", None),
    ("Hookah, clear teardrop base, black stem with clear tube", None, "the shop's photo", [("IMG_0725", "Black", None)], DESCRIBED, None),
    ("Amir's Hookah, square glass base", None, "AMIR'S printed on the glass base", [("IMG_0726", "Wood and clear", None)], BRAND_ONLY, None),
    ("Hookah, football base, gold trophy stem", None, "the shop's photo", [("IMG_0727", "Gold", None)], DESCRIBED, None),
    ("Hookah, red glass base, rifle-rail stem", None, "the shop's photo", [("IMG_0728", "Red and copper", None)], DESCRIBED, None),
    ("Hookah, clear tube on a lit black base", None, "the shop's photo", [("IMG_0737", "Black", None)], DESCRIBED, None),
    ("Hookah, tinted base, wood and resin stem", None, "the shop's photo", [("IMG_0739", "Wood and green", None), ("IMG_0741", "Wood and blue", None)], DESCRIBED + "; the colours look like one model: check" + "; the stems look like the HG Hookah's (OSS-140008/140009, IMG_0674/0678) on other bases: check these are not the same hookahs", None),
    ("Koress K3 Hookah", None, "KORESS K3 on the stem", [("IMG_0742", "Red and yellow", None)], BRAND_ONLY, None),
    ("Hookah, cut-glass base, comic-print stem", None, "the shop's photo", [("IMG_0743", "Purple", None), ("IMG_0744", "Red", None)], DESCRIBED + "; the colours look like one model: check", None),
    ("Hookah, egg-shaped base on tripod legs", None, "the shop's photo", [("IMG_0746", "Black", None), ("IMG_0747", "Green", None)], DESCRIBED + "; the colours look like one model: check", None),
    ("Hookah, canister base on tripod legs", None, "the shop's photo", [("IMG_0748", "Silver", None)], DESCRIBED, None),
    ("Amy Deluxe Hookah, gunmetal stem", None, "AMY DELUXE on the collar", [("IMG_0749", "Black and green", None), ("IMG_0750", "Black and gold", None)], BRAND_ONLY + "; the colours look like one model: check", None),
    ("Hookah, cobalt tiered base, chrome stem", None, "the shop's photo", [("IMG_0753", "Cobalt blue", None)], DESCRIBED, None),
    ("Amy Deluxe Hookah, blue marble stem", None, "AMY DELUXE on the collar and its hang tag", [("IMG_0754", "Blue", None)], BRAND_ONLY, None),
    ("Hookah, clear base, brushed steel stem", None, "the shop's photo", [("IMG_0755", "Silver", None)], DESCRIBED, None),
    ("Starbuzz Hookah", None, "STARBUZZ TOBACCO logo on the base neck", [("IMG_0756", "Blue", None)], BRAND_ONLY + "; same stem, tray and base shape as OSS-140025 (black): check whether that one is a Starbuzz too", None),
    ("Hookah, clear base, blue and gold stem", None, "the shop's photo", [("IMG_0757", "Blue and gold", None)], DESCRIBED, None),
    ("Hookah, lion-head glass base, black stem", None, "the shop's photo", [("IMG_0758", "Smoky and black", None)], DESCRIBED, None),
    ("Hookah, iridescent base, chrome stem", None, "the shop's photo", [("IMG_0759", "Chrome", None)], DESCRIBED, None),
]
# The third batch (Google Drive folder "One stop batch 2", 2026-11-29; worked in C:\dev\oss-work\batch2, PLAN.csv): hookahs
# shot standing on the marble table. Owner: "sort, run through Gemini and get them ready to be live"; every item goes up, Price
# TBD. Same rules: the brand only where it is printed on the piece (here only Amy Deluxe), otherwise what the photo shows; the
# bowl's maker (ZANOBIA on several clay bowls) is never the hookah's. An item goes in only once its photo has passed the audit:
# these are the shop's own photos cut out (BiRefNet, birefnet-general-lite) and framed (frame_cutouts.py --kind hookah), no
# generation, so no "Photo to be replaced". The rest of the batch follows as each photo passes (BATCH_3 grows at its end).
# Family ids are pinned (the second field), so renaming a card later never retires its SKU and issues a new one.
TBC = "; the colours look like one model: check"
BATCH_3 = [
    ("Hookah, clear base, blue aluminium stem", "hookah-hookah-clear-base-blue-aluminium-stem", "the shop's photo", [("IMG_0767", "Blue", None)],
     DESCRIBED + "; the only mark is an 'EL' patch on the strap", None),
    ("Hookah, cage stem", "hookah-hookah-cage-stem", "the shop's photo", [("IMG_0768", "Red", None), ("IMG_0770", "Black", None)],
     DESCRIBED + TBC + "; Red: the wordmark on the port body may read 'Deezer' (one letter unclear): needs owner check", None),
    ("Hookah, all-steel tube body", "hookah-hookah-all-steel-tube-body", "the shop's photo", [("IMG_0769", "Brushed steel", None)],
     DESCRIBED, None),
    ("Deezer Hookah, diamond-chain stem", "hookah-deezer-hookah-diamond-chain-stem", "Deezer® on the port body", [("IMG_0772", "Blue", None), ("PXL_20261128_225023744", "Red", None)],
     BRAND_ONLY + TBC + "; Blue: Deezer® on the port body", None),
    ("Alpha Hookah, red striped stem", "hookah-alpha-hookah-red-striped-stem", "ALPHA on a metal tag on a chain from the hose port", [("PXL_20261128_224324844", "Red and black", None)],
     BRAND_ONLY + "; ALPHA is a metal tag on a chain; nothing else is printed on the piece", None),
    ("Amy Deluxe Hookah, bronze stem", "hookah-amy-deluxe-hookah-bronze-stem", "AMY DELUXE engraved on the base connector and on its medallion tag", [("PXL_20261128_224612249", "Bronze", None)],
     BRAND_ONLY, None),
    ("Deezer Hookah, marbled stem", "hookah-deezer-hookah-marbled-stem", "Deezer® on the base connector", [("PXL_20261128_224722374", "Orange, yellow and purple", None)],
     BRAND_ONLY, None),
    ("Hookah, orange glass base, swirled resin stem", "hookah-hookah-orange-glass-base-swirled-resin-stem", "the shop's photo", [("PXL_20261128_224800449", "Orange and red", None)],
     DESCRIBED, None),
    ("Hookah, iridescent base, pink bamboo stem", "hookah-hookah-iridescent-base-pink-bamboo-stem", "the shop's photo", [("PXL_20261128_224910253", "Pink", None)],
     DESCRIBED, None),
    ("Hookah, skull base, black stem", "hookah-hookah-skull-base-black-stem", "the shop's photo", [("PXL_20261128_225456444", "Clear", None), ("PXL_20261129_010041311", "Pink", None)],
     DESCRIBED + TBC, None),
    ("Hookah, cut-crystal base, silver stem with glass window", "hookah-hookah-cut-crystal-base-silver-stem-with-glass-window", "the shop's photo", [("PXL_20261128_225623028", "Silver", None)],
     DESCRIBED + "; the wordmark on the port body reads 'D' then fades: may be Deezer, needs owner check", None),
    ("Hookah, cut-crystal base, chrome column stem", "hookah-hookah-cut-crystal-base-chrome-column-stem", "the shop's photo", [("PXL_20261128_225701057", "Chrome", None)],
     DESCRIBED, None),
    ("Mazaya Glass Hookah, crystal base", "hookah-mazaya-glass-hookah-crystal-base", "MAZAYA printed on the glass bowl and the glass globe", [("PXL_20261128_225758062", "Clear", None)],
     BRAND_ONLY, None),
    ("ACE Hookah, paint-splatter stem", "hookah-ace-hookah-paint-splatter-stem", "ACE under the triangle logo on the base connector", [("PXL_20261128_225930203", "Black, yellow and purple", None)],
     BRAND_ONLY, None),
    ("Hookah, smoky bulb base, bronze bamboo stem", "hookah-hookah-smoky-bulb-base-bronze-bamboo-stem", "the shop's photo", [("PXL_20261128_230013539", "Bronze", None)],
     DESCRIBED, None),
    ("Hookah, faceted champagne base, champagne steel stem", "hookah-hookah-faceted-champagne-base-champagne-steel-stem", "the shop's photo", [("PXL_20261128_230056794", "Champagne", None)],
     DESCRIBED + "; the connector may read 'SEVEN STAR' (two letters under glare): needs owner check", None),
    ("Hookah, stepped swirl base, ribbed steel stem", "hookah-hookah-stepped-swirl-base-ribbed-steel-stem", "the shop's photo", [("PXL_20261128_230231015", "Blue and white", None), ("PXL_20261128_230339552", "Black and white", None)],
     DESCRIBED + TBC + "; Blue and white: the stem is the one on OSS-140021/140022, on a stepped base; the only stamp is Ø20 on the ring under the bowl", None),
    ("Hookah, fluted clear base, engraved black-green stem", "hookah-hookah-fluted-clear-base-engraved-black-green-stem", "the shop's photo", [("PXL_20261128_230419917", "Black-green", None)],
     DESCRIBED + "; an ACE-style triangle logo, the word under it unreadable", None),
    ("Hookah, black textured base, steel stem", "hookah-hookah-black-textured-base-steel-stem", "the shop's photo", [("PXL_20261128_230838458", "Black", None)],
     DESCRIBED, None),
    ("ACE Hookah, wood spider stem, clear fluted base", "hookah-ace-hookah-wood-spider-stem-clear-fluted-base", "ACE under the triangle logo on the collar", [("PXL_20261128_230911185", "Clear and natural wood", None)],
     BRAND_ONLY + "; the stem looks like the Ace Spider P64's (in the Ace catalogue, not on the site)", None),
    ("Contraband Hookah, red resin stem", "hookah-contraband-hookah-red-resin-stem", "CONTRABAND engraved on the collar", [("PXL_20261128_231058362", "Red", None)],
     BRAND_ONLY + "; the line under CONTRABAND reads 'HO' then is unreadable", None),
    ("Alpha Hookah, cube base", "hookah-alpha-hookah-cube-base", "ALPHA HOOKAH engraved on the steel base", [("PXL_20261128_231309267", "Clear, black and steel", None)],
     BRAND_ONLY, None),
    ("Hookah, clear base, black and cream wood stem", "hookah-hookah-clear-base-black-and-cream-wood-stem", "the shop's photo", [("PXL_20261128_231614918", "Black and cream", None)],
     DESCRIBED + "; only a GH monogram on the collar", None),
    ("Hookah, cobalt base, silver filigree", "hookah-hookah-cobalt-base-silver-filigree", "the shop's photo", [("PXL_20261128_231715445", "Cobalt and silver", None)],
     DESCRIBED, None),
    ("Hookah, iridescent teardrop base, blue genie stem", "hookah-hookah-iridescent-teardrop-base-blue-genie-stem", "the shop's photo", [("PXL_20261128_231806399", "Blue", None)],
     DESCRIBED + "; the script under the genie logo may read 'Dschinni' (not certain)", None),
    ("Hookah, iridescent teardrop base, ribbed steel stem", "hookah-hookah-iridescent-teardrop-base-ribbed-steel-stem", "the shop's photo", [("PXL_20261128_231853205", "Iridescent blue", None)],
     DESCRIBED, None),
    ("Hookah, iridescent base, carbon-wrap stem", "hookah-hookah-iridescent-base-carbon-wrap-stem", "the shop's photo", [("PXL_20261128_232238796", "Purple and pink", None), ("PXL_20261128_234059974", "Blue", None)],
     DESCRIBED + TBC, None),
    ("ACE Hookah, aqua pyramid base, gunmetal stem", "hookah-ace-hookah-aqua-pyramid-base-gunmetal-stem", "ACE under the triangle logo on the collar", [("PXL_20261128_232502583", "Aqua blue", None)],
     BRAND_ONLY + "; the same pyramid base model as OSS-140073 (amber, listed unbranded): check whether that one is an ACE too", None),
    ("Hookah, champagne lustre base, ribbed steel stem", "hookah-hookah-champagne-lustre-base-ribbed-steel-stem", "the shop's photo", [("PXL_20261128_232540470", "Champagne", None)],
     DESCRIBED, None),
    ("Hookah, seeded glass base, blue ombre stem", "hookah-hookah-seeded-glass-base-blue-ombre-stem", "the shop's photo", [("PXL_20261128_232719685", "Blue and white", None)],
     DESCRIBED, None),
    ("Hookah, cobalt ribbed base, teal textured stem", "hookah-hookah-cobalt-ribbed-base-teal-textured-stem", "the shop's photo", [("PXL_20261128_233216379", "Cobalt and teal", None)],
     DESCRIBED + "; the collar logo reads 'MY' and is lost in glare after that", None),
    ("ACE Hookah, lime and black stem, fluted base", "hookah-ace-hookah-lime-and-black-stem-fluted-base", "ACE under the triangle logo on the collar", [("PXL_20261128_233459799", "Lime and black", None)],
     BRAND_ONLY, None),
    ("Hookah, cut-crystal base, carbon and spring stem", "hookah-hookah-cut-crystal-base-carbon-and-spring-stem", "the shop's photo", [("PXL_20261128_233914727", "Lime", None), ("PXL_20261128_234203732", "Yellow", None)],
     DESCRIBED + TBC, None),
    ("Smokah Hookah, glass hourglass", "hookah-smokah-hookah-glass-hourglass", "smokah on the centre body", [("PXL_20261128_234004603", "Clear and bronze", None)],
     BRAND_ONLY, None),
    ("Hookah, crystal bottle base, dark green stem", "hookah-hookah-crystal-bottle-base-dark-green-stem", "the shop's photo", [("PXL_20261128_234327072", "Dark green", None)],
     DESCRIBED + "; the collar reads 'AC' under the triangle logo, the rest unreadable", None),
    ("Hookah, clear base, copper resin stem", "hookah-hookah-clear-base-copper-resin-stem", "the shop's photo", [("PXL_20261128_234451252", "Copper", None)],
     DESCRIBED, None),
    ("Deezer Phunnel Hookah, on stand", "hookah-deezer-phunnel-hookah-on-stand", "Deezer on the acrylic stand and on the stem's base ring", [("PXL_20261128_234603952", "Gold", None), ("PXL_20261128_235436711", "Blue", None), ("PXL_20261129_002623393", "Green", None)],
     BRAND_ONLY + "; sold on its acrylic stand with two spare parts", None),
    ("Amy Deluxe Hookah, mauve leaf base, red stem", "hookah-amy-deluxe-hookah-mauve-leaf-base-red-stem", "AMY DELUXE on the mouthpiece handle, AMY on the collar, AMY DELUXE hang tag", [("PXL_20261128_234911215", "Mauve and red", None)],
     BRAND_ONLY + "; the base is shown still in its plastic wrap", None),
    ("Hookah, acrylic cube base, gold flakes", "hookah-hookah-acrylic-cube-base-gold-flakes", "the shop's photo", [("PXL_20261128_235044722", "Clear and gold", None)],
     DESCRIBED, None),
    ("Hookah, iridescent orange base, red carbon stem", "hookah-hookah-iridescent-orange-base-red-carbon-stem", "the shop's photo", [("PXL_20261128_235148765.MP", "Orange-purple and red", None)],
     DESCRIBED, None),
    ("Hookah, black star-cut base, lime heat-shield stem", "hookah-hookah-black-star-cut-base-lime-heat-shield-stem", "the shop's photo", [("PXL_20261129_000052659", "Black and lime", None)],
     DESCRIBED + "; the hose adapter reads 'CONNECT' and runs round out of view", None),
    ("Hookah, amber lion-head base, black stem", "hookah-hookah-amber-lion-head-base-black-stem", "the shop's photo", [("PXL_20261129_000337543.NIGHT", "Amber and gold", None)],
     DESCRIBED + "; the same lion-head model as OSS-140101 (smoky), here amber with a gold collar", None),
    ("Amy Deluxe Hookah, cobalt base, blue marble stem", "hookah-amy-deluxe-hookah-cobalt-base-blue-marble-stem", "AMY DELUXE on the mouthpiece", [("PXL_20261129_002112879", "Blue", None)],
     BRAND_ONLY + "; not the listed OSS-140097 (another stem and base)", None),
    ("Zanobia Glass Hookah", "hookah-zanobia-glass-hookah", "ZANOBIA ® printed on the glass base and the glass bowl", [("PXL_20261129_003313115", "Clear", None)],
     BRAND_ONLY, None),
    ("Al Fakher Glass Hookah, amber bell base", "hookah-al-fakher-glass-hookah-amber-bell-base", "AL FAKHER crown logo printed on the base", [("PXL_20261129_003409790", "Amber", None)],
     BRAND_ONLY + "; shot without a bowl", None),
    ("Cup Hookah Base", "hookah-cup-hookah-base", "the shop's photo", [("PXL_20261129_003444024", "Orange", None), ("PXL_20261129_003618393", "Pink", None), ("PXL_20261129_003618393", "Light blue", None), ("PXL_20261129_003618393", "Green", None)],
     DESCRIBED + "; a base only; glass or plastic is not stated", None),
    ("Hookah, sculpted skull base", "hookah-hookah-sculpted-skull-base", "the shop's photo", [("PXL_20261129_005600605", "Antique silver", None)],
     DESCRIBED, None),
    ("Hookah, all-steel traditional", "hookah-hookah-all-steel-traditional", "the shop's photo", [("PXL_20261129_005635523", "Steel", None)],
     DESCRIBED, None),
    ("Hookah, black star-cut base, chrome stem", "hookah-hookah-black-star-cut-base-chrome-stem", "the shop's photo", [("PXL_20261129_005701989", "Black and chrome", None)],
     DESCRIBED, None),
    ("Hookah, hand-painted cone base, traditional stem", "hookah-hookah-hand-painted-cone-base-traditional-stem", "the shop's photo", [("PXL_20261129_004105908", "Navy and gunmetal", None), ("PXL_20261129_005731459", "Green and copper", None)],
     DESCRIBED + TBC, None),
    ("Hookah, matte cobalt vase stem", "hookah-hookah-matte-cobalt-vase-stem", "the shop's photo", [("PXL_20261129_005826977", "Cobalt", None)],
     DESCRIBED, None),
    ("Hookah, cobalt painted base, chrome stem", "hookah-hookah-cobalt-painted-base-chrome-stem", "the shop's photo", [("PXL_20261129_005936554", "Cobalt and gold", None), ("PXL_20261129_010605464.MP", "Cobalt and silver", None)],
     DESCRIBED + TBC, None),
    ("Mazaya Travel Hookah, cup", "hookah-mazaya-travel-hookah-cup", "MAZAYA printed on the cup", [("PXL_20261129_010321564", "Pink", None)],
     BRAND_ONLY, None),
    ("Hookah, bronze twisted stem, clear base", "hookah-hookah-bronze-twisted-stem-clear-base", "the shop's photo", [("PXL_20261129_010803803", "Bronze", None)],
     DESCRIBED, None),
    ("Khalil Maamoon Hookah, gold twisted stem", "hookah-khalil-maamoon-hookah-gold-twisted-stem", "HALIL MAAMOON printed on the glass neck, the first letter round the curve", [("PXL_20261129_011006298", "Gold", None)],
     BRAND_ONLY + "; the neck reads 'HALIL MAAMOON' with the first letter round the curve (Khalil Maamoon; the maker is often spelled Khalil Mamoon): check", None),
    ("Hookah, gold rifle stem, gold base", "hookah-hookah-gold-rifle-stem-gold-base", "the shop's photo", [("PXL_20261129_011141301", "Gold", None)],
     DESCRIBED + "; not one of the listed rifle hookahs (black, rose gold, magenta)", None),
    ("Hookah, cobalt base, silver band", "hookah-hookah-cobalt-base-silver-band", "the shop's photo", [("PXL_20261129_011341051", "Cobalt and silver", None)],
     DESCRIBED + "; mirror-cut lettering on the base band, only 'RATY' readable", None),
    ("Hookah, square red base, enamel brass stem", "hookah-hookah-square-red-base-enamel-brass-stem", "the shop's photo", [("PXL_20261129_011759590", "Red and brass", None)],
     DESCRIBED + "; shown with its black hose", None),
    ("Hookah, orange base, enamel brass stem", "hookah-hookah-orange-base-enamel-brass-stem", "the shop's photo", [("PXL_20261129_012209603", "Orange and brass", None)],
     DESCRIBED + "; shown with its black hose", None),
    ("Amy Deluxe Hookah, gold band base, wood stem", "hookah-amy-deluxe-hookah-gold-band-base-wood-stem", "AMY DELUXE on its hang tag", [("PXL_20261129_012316167", "Gold", None)],
     BRAND_ONLY + "; AMY DELUXE on its hang tag", None),
    ("Hookah, blue-striped base, etched brass stem", "hookah-hookah-blue-striped-base-etched-brass-stem", "the shop's photo", [("PXL_20261129_012806271", "Blue and brass", None)],
     DESCRIBED, None),
    ("Hookah, crest base, mixed-metal stem", "hookah-hookah-crest-base-mixed-metal-stem", "the shop's photo", [("PXL_20261129_012450084", "Brass, copper and chrome", None)],
     DESCRIBED + "; the base crest reads 'SINCE 2005 ®' and may be a Starbuzz crest: needs owner check", None),
    ("Hookah, frosted amber base, chrome and copper stem", "hookah-hookah-frosted-amber-base-chrome-and-copper-stem", "the shop's photo", [("PXL_20261129_012548317", "Amber", None)],
     DESCRIBED + "; the base lettering reads 'ASTA' in the middle, the rest round the curve", None),
    ("Hookah, crest base, copper stem", "hookah-hookah-crest-base-copper-stem", "the shop's photo", [("PXL_20261129_012657106", "Copper", None)],
     DESCRIBED + "; the base crest reads 'SINCE 2005 ®' and may be a Starbuzz crest: needs owner check", None),
    ("Hookah, smoky painted base, brass stem", "hookah-hookah-smoky-painted-base-brass-stem", "the shop's photo", [("PXL_20261129_012739496", "Amber and brass", None)],
     DESCRIBED, None),
    ("Hookah, three-ball stem, gold band base", "hookah-hookah-three-ball-stem-gold-band-base", "the shop's photo", [("PXL_20261129_012832515.MP", "Black, copper and brass", None)],
     DESCRIBED, None),
    ("Hookah, painted clear base, brass and chrome stem", "hookah-hookah-painted-clear-base-brass-and-chrome-stem", "the shop's photo", [("PXL_20261129_012937972", "Gold and brass", None)],
     DESCRIBED, None),
    ("Hookah, grey paisley base, brass stem", "hookah-hookah-grey-paisley-base-brass-stem", "the shop's photo", [("PXL_20261129_013013658", "Grey and brass", None)],
     DESCRIBED, None),
    ("Hookah, rainbow iridescent", "hookah-hookah-rainbow-iridescent", "the shop's photo", [("PXL_20261129_013041803", "Rainbow", None)],
     DESCRIBED, None),
    ("Hookah, smoky blue base, gold and blue stem", "hookah-hookah-smoky-blue-base-gold-and-blue-stem", "the shop's photo", [("PXL_20261129_013123398", "Blue and gold", None)],
     DESCRIBED, None),
    ("Hookah, iridescent band base, gold stem", "hookah-hookah-iridescent-band-base-gold-stem", "the shop's photo", [("PXL_20261129_013220056", "Gold and blue-purple", None)],
     DESCRIBED, None),
    ("Hookah, blue and gold dome base", "hookah-hookah-blue-and-gold-dome-base", "the shop's photo", [("PXL_20261129_013422924", "Blue and gold", None)],
     DESCRIBED, None),
    ("Hookah, yellow base, gold stem, key-pattern tray", "hookah-hookah-yellow-base-gold-stem-key-pattern-tray", "the shop's photo", [("PXL_20261129_013512924", "Yellow and gold", None)],
     DESCRIBED, None),
    ("Amy Deluxe Hookah, gold stem", "hookah-amy-deluxe-hookah-gold-stem", "AMY DELUXE on the hang tag (smoke) and engraved on the stem (clear)", [("PXL_20261129_013541078", "Smoke and gold", None), ("PXL_20261129_013622621", "Clear and gold", None)],
     BRAND_ONLY + TBC + "; Smoke and gold: AMY DELUXE on its hang tag; shown with a heat management device on the bowl" + "; Clear and gold: AMY DELUXE engraved on the stem", None),
    ("Hookah, smoke base, chrome leaf stem", "hookah-hookah-smoke-base-chrome-leaf-stem", "the shop's photo", [("PXL_20261129_013732600", "Smoke and chrome", None)],
     DESCRIBED + "; the neck reads 'HALIL MAAMOO' with the ends round the curve: may be Khalil Maamoon, check", None),
    ("Khalil Maamoon Hookah, gold band base, gold faceted stem", "hookah-khalil-maamoon-hookah-gold-band-base-gold-faceted-stem", "KHALIL MAAMOO printed on the glass neck, the last letter turned away", [("PXL_20261129_013915355", "Gold", None)],
     BRAND_ONLY + "; the neck reads 'KHALIL MAAMOO' and the last letter turns away (Khalil Maamoon; the maker is often spelled Khalil Mamoon): check", None),
    ("Hookah, smoke base, gold stem", "hookah-hookah-smoke-base-gold-stem", "the shop's photo", [("PXL_20261129_014036517", "Smoke and gold", None)],
     DESCRIBED + "; the shop's photo shows part of a neck etching ending 'MAAMOON' (the start round the curve): may be Khalil Maamoon, check", None),
    ("Hookah, iridescent band base, bronze stem", "hookah-hookah-iridescent-band-base-bronze-stem", "the shop's photo", [("PXL_20261129_014147257", "Bronze and blue-purple", None)],
     DESCRIBED, None),
    ("Hookah, light smoke base, bronze stem", "hookah-hookah-light-smoke-base-bronze-stem", "the shop's photo", [("PXL_20261129_014214711", "Bronze", None)],
     DESCRIBED + "; the neck reads 'IL MAAMOON' with the start round the curve: may be Khalil Maamoon, check", None),
    ("Hookah, mirrored base, chrome ringed stem", "hookah-hookah-mirrored-base-chrome-ringed-stem", "the shop's photo", [("PXL_20261129_014437306", "Chrome", None)],
     DESCRIBED, None),
    ("Hookah, mirrored base, chrome coil stem", "hookah-hookah-mirrored-base-chrome-coil-stem", "the shop's photo", [("PXL_20261129_014507133.MP", "Chrome", None)],
     DESCRIBED, None),
    ("Hookah, mirrored base, short chrome stem", "hookah-hookah-mirrored-base-short-chrome-stem", "the shop's photo", [("PXL_20261129_014527142", "Chrome", None)],
     DESCRIBED, None),
    # Held items of the same folder, put up with the best photo there is (owner, 2026-11-29: "just get all of the photos on the
    # site right now"): the audited renders as they are (the Deezer stands' acrylic is imperfect), or the shop's photo cut out
    # as is; listed in C:\dev\oss-work\allnow\CLEANUP.csv for the clean-up pass.
    ("Hookah, teal embossed base, black stem", "hookah-hookah-teal-embossed-base-black-stem", "the shop's photo", [("PXL_20261128_235605348", "Teal and black", None)],
     DESCRIBED + "; the base is embossed with words in bands (COME, TO, YET, IS read; the top band unreadable)", None),
    ("Hookah, acrylic triangle base", "hookah-hookah-acrylic-triangle-base", "the shop's photo", [("PXL_20261129_000207143", "Black and clear", None)],
     DESCRIBED, None),
    ("Al Fakher Glass Hookah, peacock print", "hookah-al-fakher-glass-hookah-peacock-print", "ALFAKHER printed on the glass base", [("PXL_20261128_225131852", "Clear with white print", None)],
     BRAND_ONLY + "; the shop's photo cut out as is: the base stands on a cardboard square that hides its foot", None),
    ("Al Fakher Glass Hookah, hourglass", "hookah-al-fakher-glass-hookah-hourglass", "AL FAKHER crown logos in gold on the glass", [("PXL_20261129_005536130", "Clear and gold", None)],
     BRAND_ONLY + "; shot without a bowl", None),
    ("LAIS Disposable Hookah", "hookah-lais-disposable-hookah", "LAIS on the collar", [("PXL_20261129_004416948", "Red", None)],
     BRAND_ONLY + "; cut from a shot of two hookahs: the other one's hoses cross it", None),
    ("Hookah, disposable, bottle base", "hookah-hookah-disposable-bottle-base", "the shop's photo", [("PXL_20261129_004416948", "Yellow", None)],
     DESCRIBED + "; the collar logo is unreadable; cut from a shot of two hookahs: the other one's hoses cross it", None),    ("ACE Hookah, wood spider stem, smoky fluted base", "hookah-ace-hookah-wood-spider-stem-smoky-fluted-base", "ACE under the triangle logo on the collar", [("PXL_20261128_230151633", "Smoky and natural wood", None)],
     BRAND_ONLY + "; the same stem and fluted base as OSS-140126 (clear), here smoky; the stem looks like the Ace Spider P64's but the base is not the catalogue's (so not OSS-100222)", None),
]
# Plastic tumbler bases from a six-colour group shot (held from "One stop batch 2"): each is cut from that one photo, the cups
# touching, so no colour has a 1440 photo (the group shot is too small for it). Owner, 2026-11-29: up now, cleaned tomorrow.
BATCH_HELD = [
    ("Tumbler Hookah Base", "hookah-tumbler-hookah-base", "the shop's photo",
     [("PXL_20261129_003954438", "Turquoise", None), ("PXL_20261129_003954438", "Black", None), ("PXL_20261129_003954438", "Red", None),
      ("PXL_20261129_003954438", "Yellow", None), ("PXL_20261129_003954438", "Clear", None), ("PXL_20261129_003954438", "Grey", None)],
     DESCRIBED + "; a plastic tumbler base only; each colour is cut from one six-colour group shot (the cups touch)" + TBC, None),
]
HELD_SKU = {"PXL_20261129_003954438#Turquoise": "OSS-140162", "PXL_20261129_003954438#Black": "OSS-140163",
            "PXL_20261129_003954438#Red": "OSS-140164", "PXL_20261129_003954438#Yellow": "OSS-140165",
            "PXL_20261129_003954438#Clear": "OSS-140166", "PXL_20261129_003954438#Grey": "OSS-140167"}
CUT_HELD = {"PXL_20261129_003954438"}
# The owner's picture (2026-11-30): a cobra statue standing round a clear glass skull base, black stem and tray, clay bowl.
# Not photographed in the shop: the owner is not sure the shop has it, so it goes up Price TBD and flagged for the shop to
# confirm (Jamal checks it in the shop the same day). The owner's product photo on white, cut (the white and the glass's
# see-through white cleared, the statue kept solid: oss-work/pricing/tools/cut_white.py) and framed --kind hookah --glass.
BATCH_OWNER = [
    ("Hookah, cobra stand with skull base", "hookah-hookah-cobra-stand-with-skull-base", "the owner's picture",
     [("owner-cobra-2026-11-30", "Bronze and clear", None)],
     "confirm in shop: the owner is not sure the shop has it (from the owner's picture, not a shop photo); " + DESCRIBED, None),
]
HELD_SKU["owner-cobra-2026-11-30#Bronze and clear"] = "OSS-140212"
CUT_HELD.add("owner-cobra-2026-11-30")
HOOKAHS = HOOKAHS + BATCH_2 + BATCH_3 + BATCH_HELD + BATCH_OWNER
# Group shots: one photo holding several items (each colour cut from its own region of it, outside the repo:
# C:\dev\oss-work\allnow\tools\frame_all.py). photos_shop_hookahs.py never rebuilds these from the photo name: it keeps the
# published files as they are.
GROUP_SHOTS = {p for p in {ph for *_n, shots, _y, _g in HOOKAHS for ph, _c, _w in shots}
               if sum(ph == p for *_n, shots, _y, _g in HOOKAHS for ph, _c, _w in shots) > 1}
UPRIGHT = {photo for _n, _f, _w, shots, _y, _g in BATCH_2 for photo, _c, _p in shots}
# Each batch-3 colour's SKU, pinned to the number C:\dev\oss-work\batch2\PLAN.csv gave it (its photo, Gemini source and audit
# files are named by it), so a product's SKU never depends on its place in this list (catlib.sku_for pinned=). Keyed by the
# photo, or "photo#colour" where one group shot holds several items.
B3_SKU = {"IMG_0767": "OSS-140103", "IMG_0768": "OSS-140104", "IMG_0770": "OSS-140106", "IMG_0769": "OSS-140105", "IMG_0772": "OSS-140107", "PXL_20261128_225023744": "OSS-140113", "PXL_20261128_224324844": "OSS-140108", "PXL_20261128_224612249": "OSS-140109", "PXL_20261128_224722374": "OSS-140110", "PXL_20261128_224800449": "OSS-140111", "PXL_20261128_224910253": "OSS-140112", "PXL_20261128_225456444": "OSS-140115", "PXL_20261129_010041311": "OSS-140178", "PXL_20261128_225623028": "OSS-140116", "PXL_20261128_225701057": "OSS-140117", "PXL_20261128_225758062": "OSS-140118", "PXL_20261128_225930203": "OSS-140119", "PXL_20261128_230013539": "OSS-140120", "PXL_20261128_230056794": "OSS-140121", "PXL_20261128_230231015": "OSS-140122", "PXL_20261128_230339552": "OSS-140123", "PXL_20261128_230419917": "OSS-140124", "PXL_20261128_230838458": "OSS-140125", "PXL_20261128_230911185": "OSS-140126", "PXL_20261128_231058362": "OSS-140127", "PXL_20261128_231309267": "OSS-140128", "PXL_20261128_231614918": "OSS-140129", "PXL_20261128_231715445": "OSS-140130", "PXL_20261128_231806399": "OSS-140131", "PXL_20261128_231853205": "OSS-140132", "PXL_20261128_232238796": "OSS-140133", "PXL_20261128_234059974": "OSS-140141", "PXL_20261128_232502583": "OSS-140134", "PXL_20261128_232540470": "OSS-140135", "PXL_20261128_232719685": "OSS-140136", "PXL_20261128_233216379": "OSS-140137", "PXL_20261128_233459799": "OSS-140138", "PXL_20261128_233914727": "OSS-140139", "PXL_20261128_234203732": "OSS-140142", "PXL_20261128_234004603": "OSS-140140", "PXL_20261128_234327072": "OSS-140143", "PXL_20261128_234451252": "OSS-140144", "PXL_20261128_234603952": "OSS-140145", "PXL_20261128_234911215": "OSS-140146", "PXL_20261128_235044722": "OSS-140147", "PXL_20261128_235148765.MP": "OSS-140148", "PXL_20261129_000052659": "OSS-140151", "PXL_20261129_000337543.NIGHT": "OSS-140153", "PXL_20261129_002112879": "OSS-140154", "PXL_20261129_003313115": "OSS-140156", "PXL_20261129_003409790": "OSS-140157", "PXL_20261129_003444024": "OSS-140158", "PXL_20261129_005600605": "OSS-140171", "PXL_20261129_005635523": "OSS-140172", "PXL_20261129_005701989": "OSS-140173", "PXL_20261129_004105908": "OSS-140174", "PXL_20261129_005731459": "OSS-140175", "PXL_20261129_005826977": "OSS-140176", "PXL_20261129_005936554": "OSS-140177", "PXL_20261129_010605464.MP": "OSS-140180", "PXL_20261129_010321564": "OSS-140179", "PXL_20261129_010803803": "OSS-140181", "PXL_20261129_011006298": "OSS-140182", "PXL_20261129_011141301": "OSS-140183", "PXL_20261129_011341051": "OSS-140184", "PXL_20261129_011759590": "OSS-140185", "PXL_20261129_012209603": "OSS-140186", "PXL_20261129_012316167": "OSS-140187", "PXL_20261129_012806271": "OSS-140188", "PXL_20261129_012450084": "OSS-140189", "PXL_20261129_012548317": "OSS-140190", "PXL_20261129_012657106": "OSS-140191", "PXL_20261129_012739496": "OSS-140192", "PXL_20261129_012832515.MP": "OSS-140193", "PXL_20261129_012937972": "OSS-140194", "PXL_20261129_013013658": "OSS-140195", "PXL_20261129_013041803": "OSS-140196", "PXL_20261129_013123398": "OSS-140197", "PXL_20261129_013220056": "OSS-140198", "PXL_20261129_013422924": "OSS-140199", "PXL_20261129_013512924": "OSS-140200", "PXL_20261129_013541078": "OSS-140201", "PXL_20261129_013622621": "OSS-140202", "PXL_20261129_013732600": "OSS-140203", "PXL_20261129_013915355": "OSS-140204", "PXL_20261129_014036517": "OSS-140205", "PXL_20261129_014147257": "OSS-140206", "PXL_20261129_014214711": "OSS-140207", "PXL_20261129_014437306": "OSS-140208", "PXL_20261129_014507133.MP": "OSS-140209", "PXL_20261129_014527142": "OSS-140210", "PXL_20261128_235436711": "OSS-140149", "PXL_20261129_002623393": "OSS-140155", "PXL_20261128_235605348": "OSS-140150", "PXL_20261129_000207143": "OSS-140152", "PXL_20261128_225131852": "OSS-140114", "PXL_20261129_005536130": "OSS-140168", "PXL_20261129_003618393#Pink": "OSS-140159", "PXL_20261129_003618393#Light blue": "OSS-140160", "PXL_20261129_003618393#Green": "OSS-140161", "PXL_20261129_004416948#Red": "OSS-140169", "PXL_20261129_004416948#Yellow": "OSS-140170", "PXL_20261128_230151633": "OSS-140211"}
# Every number PLAN.csv promised (shop hookahs up to OSS-140210, the two Quasar bowls OSS-130066/130067), held back from
# unpinned items: the block counters start past them (catalog.py build); the rest are pinned as their photos pass.
RESERVE_NEXT = {"14": 211, "13": 68}
# the third batch's photos that passed the audit: cut out and framed, put in under the item's photo name (no tag). Not in
# CLEANED: those are originals cleaned later by a hookah-clean file; these rows go in clean from the start (batch3 file).
# the third batch's photos that passed the audit (C:\dev\oss-work\gen\audit\batch2\AUDIT-batch2.csv, ACCURATE), put in
# under the item's photo name (no tag), clean from the start (the batch3 file), so not in CLEANED (originals cleaned later by
# a hookah-clean file). CUT_B3: the shop's own photo cut out (BiRefNet) and framed; GEN_B3: the shop's photo re-rendered on
# a studio background by image generation, audited against it, then cut out and framed. B3_NOGLASS: a card whose body the
# photo shows to be plastic (the storefront's glass flag drives packing). B3_CATEGORY: a card that is not a
# whole hookah (a base on its own). GEN_REPLACE_B3: listed items whose photo an audited render replaces (hookah-gen-b3 file).
CUT_B3 = {"PXL_20261128_230231015", "PXL_20261128_230339552", "PXL_20261128_231715445", "PXL_20261128_231806399", "PXL_20261128_231853205", "PXL_20261128_233216379", "PXL_20261128_234911215", "PXL_20261129_000052659", "PXL_20261129_005600605", "PXL_20261129_005635523", "PXL_20261129_005701989", "PXL_20261129_004105908", "PXL_20261129_005731459", "PXL_20261129_005826977", "PXL_20261129_005936554", "PXL_20261129_010605464.MP", "PXL_20261129_011141301", "PXL_20261129_011341051", "PXL_20261129_013041803", "PXL_20261129_013422924", "PXL_20261129_014437306", "PXL_20261129_014507133.MP", "PXL_20261129_014527142", "PXL_20261128_225131852", "PXL_20261129_003618393", "PXL_20261129_004416948"}
GEN_B3 = {"IMG_0767", "IMG_0768", "IMG_0769", "IMG_0770", "IMG_0772", "PXL_20261128_224324844", "PXL_20261128_224612249", "PXL_20261128_224722374", "PXL_20261128_224800449", "PXL_20261128_224910253", "PXL_20261128_225023744", "PXL_20261128_225456444", "PXL_20261128_225623028", "PXL_20261128_225701057", "PXL_20261128_225758062", "PXL_20261128_225930203", "PXL_20261128_230013539", "PXL_20261128_230056794", "PXL_20261128_230419917", "PXL_20261128_230838458", "PXL_20261128_230911185", "PXL_20261128_231058362", "PXL_20261128_231309267", "PXL_20261128_231614918", "PXL_20261128_232238796", "PXL_20261128_232502583", "PXL_20261128_232540470", "PXL_20261128_232719685", "PXL_20261128_233459799", "PXL_20261128_233914727", "PXL_20261128_234004603", "PXL_20261128_234059974", "PXL_20261128_234203732", "PXL_20261128_234327072", "PXL_20261128_234451252", "PXL_20261128_234603952", "PXL_20261128_235044722", "PXL_20261128_235148765.MP", "PXL_20261129_000337543.NIGHT", "PXL_20261129_002112879", "PXL_20261129_003313115", "PXL_20261129_003409790", "PXL_20261129_003444024", "PXL_20261129_010041311", "PXL_20261129_010321564", "PXL_20261129_010803803", "PXL_20261129_011006298", "PXL_20261129_011759590", "PXL_20261129_012209603", "PXL_20261129_012316167", "PXL_20261129_012806271", "PXL_20261129_012450084", "PXL_20261129_012548317", "PXL_20261129_012657106", "PXL_20261129_012739496", "PXL_20261129_012832515.MP", "PXL_20261129_012937972", "PXL_20261129_013013658", "PXL_20261129_013123398", "PXL_20261129_013220056", "PXL_20261129_013512924", "PXL_20261129_013541078", "PXL_20261129_013622621", "PXL_20261129_013732600", "PXL_20261129_013915355", "PXL_20261129_014036517", "PXL_20261129_014147257", "PXL_20261129_014214711", "PXL_20261128_235436711", "PXL_20261129_002623393", "PXL_20261128_235605348", "PXL_20261129_000207143", "PXL_20261129_005536130", "PXL_20261128_230151633"}
B3_NOGLASS = {"hookah-mazaya-travel-hookah-cup", "hookah-tumbler-hookah-base"}
B3_CATEGORY = {"hookah-cup-hookah-base": "bases", "hookah-tumbler-hookah-base": "bases"}
GEN_REPLACE_B3 = {"IMG_0690", "PXL_20261128_004255952"}   # OSS-140019, OSS-140040


# Cleaned photos (clear_glass2.py, 2026-11-27): the shop's own photo cut out, the mat under and through the glass cleared,
# framed like the Ace hookahs (frame_cutouts.py --kind hookah --glass). Each passed an atelier:design-reviewer check at 200%
# on two tile colours before it went in. They replace the original under the same file name, without the tag.
# CLEANED_FIRST goes live with hookah-clean-2026-11-27.sql; CLEANED_A (group A, 2026-11-28) with hookah-clean-a-2026-11-28.sql;
# CLEANED_B (group B, 2026-11-28) with hookah-clean-b-2026-11-28.sql; CLEANED_A3 with hookah-clean-a3-2026-11-28.sql.
CLEANED_FIRST = {"IMG_0715", "IMG_0673", "IMG_0681", "IMG_0674", "IMG_0678", "IMG_0697", "IMG_0699", "IMG_0670"}
CLEANED_A = {"IMG_0683"}
CLEANED_B = {"IMG_0705", "IMG_0706", "IMG_0712", "IMG_0714", "IMG_0679", "IMG_0709", "IMG_0710"}
CLEANED_A3 = {"IMG_0688", "IMG_0698", "IMG_0701"}   # group A's held photos, reworked (2026-11-28): hookah-clean-a3-2026-11-28.sql
CLEANED_A2 = {"IMG_0695", "IMG_0700", "IMG_0687"}                 # group A, second pass (2026-11-28): hookah-clean-a2-2026-11-28.sql
CLEANED_C1 = {"PXL_20261128_000402468", "PXL_20261128_000920111", "PXL_20261128_000711649", "PXL_20261128_001048012",
              "PXL_20261128_001542699"}   # crew 1, the Drive batch (OSS-140028 up, 2026-11-28): hookah-clean-crew1-2026-11-28.sql
CLEANED_C2 = {"PXL_20261128_010247337"}   # crew 2, the second batch (2026-11-28): hookah-clean-c2-2026-11-28.sql
CLEANED_CREW3 = {"IMG_0758"}                                       # crew 3, the standing batch (2026-11-28): hookah-clean-crew3-2026-11-28.sql
CLEANED_C5 = {"PXL_20261128_001650238", "PXL_20261128_003327263", "PXL_20261128_003758009", "PXL_20261128_004255952", "PXL_20261128_004629722"}   # crew 5, the Drive batch (OSS-140035 up, 2026-11-28): hookah-clean-c5-2026-11-28.sql
CLEANED_C6 = {"IMG_0734", "IMG_0725", "IMG_0728"}   # crew 6, batch 1 Drive photos on the marble (2026-11-28): hookah-clean-c6-2026-11-28.sql
CLEANED_C7 = {"PXL_20261128_004452376"}   # crew 7, the Drive batch (OSS-140041 up, 2026-11-28): hookah-clean-c7-2026-11-28.sql
CLEANED_C8 = {"IMG_0741", "IMG_0739", "IMG_0749", "IMG_0750", "IMG_0753", "IMG_0755", "IMG_0746", "IMG_0747", "IMG_0748", "IMG_0754", "IMG_0742", "IMG_0743", "IMG_0744", "IMG_0726"}   # crew 8, Drive-batch photos on the marble, OSS-140082 up (2026-11-28): hookah-clean-c8-2026-11-28.sql
CLEANED_C9 = {"PXL_20261128_005851370"}   # crew 9, the Drive batch (OSS-140044 up, 2026-11-28): hookah-clean-c9-2026-11-28.sql
CLEANED_C10 = {"PXL_20261128_011030855", "PXL_20261128_010217372", "IMG_0745", "PXL_20261128_004922986", "PXL_20261128_005022344"}   # crew 10, the Drive batch (crew 9's 140058/61/64, then OSS-140044 up, 2026-11-28): hookah-clean-c10-2026-11-28.sql
CLEANED_C11 = {"PXL_20261128_005930716"}   # crew 11, Drive-batch photos on the mat, OSS-140052 to 140063 (2026-11-28): hookah-clean-c11-2026-11-28.sql
CLEANED_C12 = {"IMG_0680", "IMG_0675", "IMG_0672", "IMG_0692"}   # crew 12, Drive-batch photos, OSS-140068 to 140079 (2026-11-28): hookah-clean-c12-2026-11-28.sql
CLEANED_SP = {"IMG_0727", "IMG_0737"}   # council special-cases lens: crew 6's held OSS-140083 and 140085, one local defect each fixed (2026-11-28): hookah-clean-special-2026-11-28.sql
CLEANED_GEN = {"PXL_20261128_005254462", "PXL_20261128_005129760", "PXL_20261128_005343131", "PXL_20261128_011555355",
               "PXL_20261128_010441354", "PXL_20261128_005523706", "PXL_20261128_011247784.MP",
               "IMG_0757", "PXL_20261128_011750125",
               "PXL_20261128_001954528", "PXL_20261128_002137729", "PXL_20261128_010051374", "PXL_20261128_011934455",
               "PXL_20261128_010014453", "PXL_20261128_010659855", "PXL_20261128_010607074", "PXL_20261128_010629514",
               "PXL_20261128_010735826", "PXL_20261128_012145739", "IMG_0759",
               "PXL_20261128_005704432", "IMG_0756", "PXL_20261128_011052595",
               "PXL_20261128_005212636", "IMG_0735", "IMG_0682", "PXL_20261128_011508060",
               "PXL_20261128_005618124"}   # owner's choice (2026-11-28): held photos re-rendered by image generation on a plain studio background from the shop's own photo, checked against it, cut out and framed (frame_cutouts.py --kind hookah): hookah-gen-2026-11-28.sql
# Audit 2 (2026-11-29): the maker's web photos did not match the shop's own units (OSS-140001: silver base with black
# stripes; OSS-140004: frosted white base, single side port), so the shop's photos replace them: rembg cut, the display mat
# masked off below the base (oss-work/audit2fix/demat.py), framed --kind hookah: photos7-2026-11-29.sql
CLEANED_AUDIT2 = {"IMG_0686", "IMG_0711"}
# Photo wave W1 (2026-12-03): OSS-140032 was the raw shop photo (door, shelves, table) as a full tile; now a rembg cut of the
# same photo (birefnet-general-lite, nothing drawn, the clear acrylic as cut), framed --kind hookah: photos-w1-2026-12-03.sql
CLEANED_W1 = {"PXL_20261128_001131337"}
CLEANED = CLEANED_W1 | CLEANED_AUDIT2 | CLEANED_FIRST | CLEANED_A | CLEANED_B | CLEANED_A3 | CLEANED_A2 | CLEANED_C1 | CLEANED_C2 | CLEANED_CREW3 | CLEANED_C5 | CLEANED_C6 | CLEANED_C7 | CLEANED_C8 | CLEANED_C9 | CLEANED_C10 | CLEANED_C11 | CLEANED_C12 | CLEANED_SP | CLEANED_GEN


def photo_name(name: str, colour: str) -> str:
    """The photo's address under store/public/img/pc/ (no extension). A cleaned photo later goes in under the same name."""
    return f"hookah/{slug(name)}-{slug(colour)}"


def families():
    out = []
    for i, (name, fam, where, shots, why, group) in enumerate(HOOKAHS):
        fid = fam or "hookah-" + slug(name)
        src = f"photo:{shots[0][0]} ({where}); {RULE}"
        variants = []
        for photo, colour, web in shots:
            reason = why
            variants.append({"key": f"{fid}#{slug(colour)}", "photo_file": photo, "web": web, "clean": photo in CLEANED or photo in CUT_B3 or photo in GEN_B3 or photo in GEN_REPLACE_B3 or photo in CUT_HELD,
                             "gen": photo in CLEANED_GEN or photo in GEN_B3 or photo in GEN_REPLACE_B3, "cut": photo in CUT_B3 or photo in CLEANED_AUDIT2 or photo in CLEANED_W1 or photo in CUT_HELD, "sku_pin": B3_SKU.get(f"{photo}#{colour}", B3_SKU.get(photo)) or HELD_SKU.get(f"{photo}#{colour}"),
                             "colour": cell(colour, f"photo:{photo} (" + ("the owner's picture" if photo.startswith("owner-") else "the shop's own photo") + ")" + (f"; web:{web}" if web else "")),
                             "swatch_hex": cell(HEX[colour], f"rule: chip colour for '{colour}'"),
                             "confirm": cell(reason, RULE if reason else None),
                             "img": photo_name(name, colour)})
        out.append({
            "family_id": fid, "order": i, "category": B3_CATEGORY.get(fid, "hookahs"), **({"glass": False} if fid in B3_NOGLASS else {}),
            "name": cell(name, src),
            "supplier_ref": cell(f"{name} ({where})", f"photo:{shots[0][0]}"),
            "facts": {"group": cell(group, src if group else None), "weight_g": cell(None, None)},
            "flags": [f"NEEDS SHOP: {why}"],
            "variants_src": variants,
        })
    return out
