"""The shop's home pieces from the owner's Google Drive folder "One stop batch 5" (2026-12-03): 291 photos (IMG_4578..IMG_4872;
4587, 4588, 4665 and 4821 are not in the folder) of wall mirrors and clocks, boxed glassware and tea sets, cutlery, framed wall
art, side tables, two pressure cookers and two lidded boxes, on the shop's shelves, walls and floor.
Owner 2026-12-03: every product on the site with its photo, the same as batch 4; prices come from the shop later; clean-up later.

Rules (the batch 4 model, src_shop_home.py):
- a photo in the shop's Drive means the shop carries it: every product goes up, in Misc, Price TBD, in the shop, stock not
  counted, weight unknown (pickup or local delivery once priced);
- facts only from the print on the box, label or card, letter for letter, or from what the photo itself shows (a count of
  pieces visible in a pack); what is not printed is unknown. A name with no print describes only what the photo shows and is
  flagged to confirm;
- the sizes of the mirrors and framed wall art are the owner's own measurements, in inches as written in the owner's note of
  2026-12-03 11:40 (C:/dev/oss-work/paintings/MEASUREMENTS.csv; the note's frames f01.jpg and f05.jpg are the source); a size goes
  on a piece only where the wall-art pass (MATCH.csv) is sure which piece the owner's label means; where two labels could fit
  (OSS-170064, 170066) the size waits for the owner. Where the piece is certain but the photo's shape strays from the owner's
  figure (OSS-170059, 170068), the owner's figure stands and the shape is flagged. The owner's colour words were used only to match;
- every colour is its own listing (owner 2026-11-30): no colour field, chip or colour word in a name; two finishes of one design
  are two cards under one plain name;
- religious pieces are named plainly by their subject (The Last Supper, crucifix, Holy Family, Madonna and Child);
- the Dalebrook coffee warmer set (IMG_4610..4616, Art No. CN314L) is batch 4's OSS-160009 and is not added again;
- forks on a card printed with another company's luxury brand and logo (IMG_4803) were photographed by accident and are never
  listed (owner 2026-12-03); the decorative sword (IMG_4868..4872), first held, is listed on the owner's word (OSS-170081);
- the YIERLE pressure cooker (OSS-170013) is 31 L, 38 cm across: capacity from the printed model code AL38-31-70 (the owner's
  7 L is the HCX's, OSS-170012, printed on its box);
- each SKU is pinned (catlib.sku_for), so a number never depends on list order. Every row is in C:/dev/oss-work/batch5/PLAN.csv.
The photo is the shop's own, cut off the shelf with rembg (birefnet-general-lite) or cropped to the piece, framed by
frame_cutouts.py --kind bowl (720x900, store/public/img/pc/home5/). The 15 mirrors and framed wall art (OSS-170059..170073) are the
frames agent's clean versions of the shop's own photos (C:/dev/oss-work/paintings/final, MATCH.csv, REVIEW.html), sized as its
MATCH.csv matched them. Other mirrors that reflect the photographer have the glass blurred;
stickers and handwriting are listed in C:/dev/oss-work/batch5/CLEANUP.csv for the clean-up pass.
"""
from __future__ import annotations

from catlib import cell, slug

SRC_ID = "shop-home5-2026-12-03"
EDITION = "Shop photos, Google Drive folder 'One stop batch 5', 2026-12-03"
RECEIVED = "2026-12-03"
RULE = "rule 2026-12-03 (owner: every product in 'One stop batch 5' on the site with its photo; facts only from the print)"
OWNER_SIZE = "owner's measurement, note 2026-12-03 11:40"

PLAIN = "no name is printed: the name only describes what the shop's photo shows; check the name"
BOXED = "named from the box print; check the name"
CARD = "the header card reads 'Pameer Gift Shop, 6pcs' (a seller's card, not used as the brand): check the name"
FACE = "the photographer is reflected in the mirror: the glass is blurred for now; reshoot or clean up"


def p(*nums):
    """IMG names from numbers and (first, last) ranges."""
    out = []
    for n in nums:
        out += [f"IMG_{i}" for i in (range(n[0], n[1] + 1) if isinstance(n, tuple) else [n])]
    return out


# (sku, name, brand or None, what is printed and where, [photos], main photo, {fact: (value, the source)}, fragile, confirm reason)
ITEMS = [
    # wall mirrors and clocks (shop floor and wall)
    ("OSS-170001", "Ginkgo Leaf Wall Mirror, round", None, "nothing printed", p((4578, 4581), 4594, 4595), "IMG_4578", {}, True,
     f"{PLAIN}; IMG_4594 and IMG_4595 show the same design hung on the wall: check it is the same mirror; {FACE}"),
    ("OSS-170002", "Petal Wall Mirror with Crystal Accents", None, "nothing printed", p(4582), "IMG_4582", {}, True, f"{PLAIN}; {FACE}"),
    ("OSS-170003", "Love Script Wall Clock with Crystal Accents", None, "the clock frame spells 'Love'", p(4583), "IMG_4583", {}, False, PLAIN),
    ("OSS-170004", "Ginkgo Leaf Wall Clock with Bead Spokes", None, "nothing printed", p(4584), "IMG_4584", {}, False, PLAIN),
    ("OSS-170005", "Mirror Petal Wall Clock with Crystal Accents", None, "nothing printed", p(4585), "IMG_4585", {}, True, PLAIN),
    ("OSS-170006", "Heart Frame Wall Clock", None, "nothing printed", p(4586), "IMG_4586", {}, False, PLAIN),
    ("OSS-170007", "Flower Wall Clock, cut-out petals", None, "nothing printed", p(4589, 4590), "IMG_4589", {}, False,
     f"{PLAIN}; one of two finishes, each its own listing (OSS-170008)"),
    ("OSS-170008", "Flower Wall Clock, cut-out petals", None, "nothing printed", p(4591), "IMG_4591", {}, False,
     f"{PLAIN}; one of two finishes, each its own listing (OSS-170007)"),
    ("OSS-170009", "Ginkgo Sunburst Wall Mirror with Bead Spokes", None, "nothing printed", p(4592), "IMG_4592", {}, True, f"{PLAIN}; {FACE}"),
    ("OSS-170010", "Leaf Sunburst Wall Clock", None, "nothing printed", p(4593), "IMG_4593", {}, False, PLAIN),
    ("OSS-170011", "Disc Cluster Wall Mirror", None, "nothing printed", p((4596, 4598)), "IMG_4596", {}, True, f"{PLAIN}; {FACE}"),
    # pressure cookers
    ("OSS-170012", "HCX Pressure Cooker, 7 L, 24 cm", "HCX",
     "box: HCX, PRESSURE COOKER, 6 SAFEGUARD MORE SAFE FOR USE, Capacity:7L, SIZE:24cm, Suitable for induction", p(4599), "IMG_4599",
     {"size": ("7 L, 24 cm", "Capacity:7L, SIZE:24cm")}, False, f"{BOXED}; the photo is the box"),
    ("OSS-170013", "YIERLE Pressure Cooker, AL38-31-70", "YIERLE",
     "embossed on the pot: YIERLE 伊尔乐, AL38-31-70, Q/YEL001-2016; label in Chinese (安全快速健康节能)", p(4600), "IMG_4600",
     {"size": ("31 L, 38 cm", "AL38-31-70 (model code: aluminium, 38 cm across, 31 L, working pressure left out)")}, False,
     "the owner's big pressure cooker (owner confirmed 2026-12-03): YIERLE, model AL38-31-70; the size is read from the printed model "
     "code (GB naming: material, diameter cm, capacity L, pressure kPa; YIERLE's JD listing has a 38 cm, 31 L size); 'pressure cooker' "
     "is ours (the print is Chinese); the photo is a close view of the pot's side: a full shot is wanted"),
    # boxed glassware
    ("OSS-170014", "YUJING Glass Cups, YJZB-2407, 6 Pieces", "YUJING", "box: GLASSWARE YUJING YJZB-2407, 6x", p((4601, 4605)), "IMG_4602",
     {"count": (6, "6x")}, True, BOXED),
    ("OSS-170015", "BLINKMAX Coffee Cups, KTZB73, 6 Pieces", "BLINKMAX", "box: BLINKMAX, Coffee cup 咖啡杯/晶质玻璃, 6 Pieces; KTZB73咖啡杯",
     p((4606, 4609)), "IMG_4606", {"count": (6, "6 Pieces")}, True, BOXED),
    ("OSS-170016", "JX-CX Glass Cups, 180 ml, 6 Pieces", "JX-CX", "box: JX-CX (logo), High Quality Glass, 180ml 6PCS, GLASS CUP",
     p((4617, 4619)), "IMG_4617", {"count": (6, "6PCS"), "size": ("180 ml", "180ml")}, True, BOXED),
    ("OSS-170017", "High Quality Glass Cut Cups, 180 ml, 6 Pieces", None, "box: High Quality Glass, 180ml 6PCS", p(4620), "IMG_4620",
     {"count": (6, "6PCS"), "size": ("180 ml", "180ml")}, True,
     "the cup on this box is a cut glass with no handle in view, not the handled cup the box pictures: check what is inside and the name"),
    ("OSS-170018", "KING JADE Glass Cups, KJ-2405-2", "KING JADE", "box: 凯茵捷德 KING JADE, ITEM NO:KJ-2405-2", p((4621, 4626)), "IMG_4625",
     {}, True, f"{BOXED}; the count is not printed"),
    ("OSS-170019", "Ribbed Glass Mugs, 6 Pieces", None, "nothing printed (clear pack)", p((4627, 4631)), "IMG_4628", {"count": (6, "six mugs in the pack, IMG_4629")},
     True, f"{PLAIN}; six mugs are in the pack (IMG_4629)"),
    ("OSS-170020", "Doyalex 6 Piece Mug Set, 9 oz", "Doyalex", "box: Doyalex, High Quality glass, 6 Piece Mug Set, 9 oz-240 ml",
     p((4632, 4638)), "IMG_4633", {"count": (6, "6 Piece Mug Set"), "size": ("9 oz, 240 ml", "9 oz-240 ml")}, True, BOXED),
    ("OSS-170021", "POUGINE Arthur Cups (small), BJB503A, 6 Pieces", "POUGINE",
     "box: 6X POUGINE BJB503A, Arthur cup (small), CRYSTAL GLASS, www.blinkmax.com", p((4639, 4642)), "IMG_4639",
     {"count": (6, "6X")}, True, BOXED),
    ("OSS-170022", "BLINKMAX Alba Cups, KTZB88-2, 6 Pieces", "BLINKMAX", "box: BLINKMAX, Alba Cup, 6 Pieces; KTZB88-2晨曲把杯",
     p((4643, 4647)), "IMG_4643", {"count": (6, "6 Pieces")}, True, BOXED),
    ("OSS-170023", "JX-CX Glass Cups, 70 ml, 6 Pieces, JXZBH25002", "JX-CX", "box: JX-CX, 70 ML, 6 PCS, JXZBH25002", p(4648), "IMG_4648",
     {"count": (6, "6 PCS"), "size": ("70 ml", "70 ML")}, True, f"{BOXED}; the photo is the box"),
    ("OSS-170024", "BLINKMAX Coffee Cups, KTZB47, 6 Pieces", "BLINKMAX", "box: BLINKMAX, Coffee cup, 6 Pieces; KTZB47咖啡杯",
     p((4649, 4651)), "IMG_4649", {"count": (6, "6 Pieces")}, True, BOXED),
    ("OSS-170025", "Key Pattern Glass Tumblers, 6 Pieces", None, "box: Glass Ware, HIGH QUALITY GLASSWARE, 6 PCS", p((4652, 4655)), "IMG_4652",
     {"count": (6, "6 PCS")}, True, BOXED),
    ("OSS-170026", "BLINKMAX Hot Drink Glasses, 6 Pieces", "BLINKMAX", "box: BLINKMAX, Hot drink glass 热饮杯/晶质玻璃, 6 Pieces",
     p((4656, 4658)), "IMG_4656", {"count": (6, "6 Pieces")}, True, f"{BOXED}; the photos are the box"),
    ("OSS-170027", "Footed Glass Mugs, 10 oz, JYZB070, 2 Pieces", None, "box: 货号:JYZB070, 容量:10OZ, x2 PCS", p((4659, 4662)), "IMG_4660",
     {"count": (2, "x2 PCS"), "size": ("10 oz", "10OZ")}, True, f"{BOXED}; the box's brand logo cannot be fully read, so no brand is given"),
    ("OSS-170028", "LANG XU Glass Mugs, LXZB50, 300 ml, 6 Pieces", "LANG XU GLASS",
     "box: 朗旭玻璃 LANG XU GLASS, LIVING HOME, DESCRIPTION: LANGXU GLASS CUP, ITEM NO.: LXZB50, QTY.: 6 PCS, CAPACITY: 300ml 10.14oz",
     p(4663, 4664), "IMG_4663", {"count": (6, "QTY.: 6 PCS"), "size": ("300 ml, 10.14 oz", "CAPACITY: 300ml 10.14oz")}, True, BOXED),
    ("OSS-170029", "BLINKMAX Glass Tumblers, KTY5012, 6 Pieces", "BLINKMAX", "box: BLINKMAX KTY5012, 6PCS", p((4666, 4669)), "IMG_4666",
     {"count": (6, "6PCS")}, True, BOXED),
    ("OSS-170030", "SAHAK Glass Tea Cups, SK216, 260 ml, 6 Pieces", "SAHAK",
     "box: SAHAK, 6 PCS GLASS TEA CUP, Imported By Duniya corporation, SK216, D:75MM, H:110MM, V:260ML", p((4670, 4673)), "IMG_4670",
     {"count": (6, "6 PCS"), "size": ("260 ml; 75 mm across, 110 mm high", "D:75MM H:110MM V:260ML")}, True, BOXED),
    ("OSS-170031", "LANG XU Glass Mugs, LXZB28-1, 225 ml, 6 Pieces", "LANG XU GLASS",
     "box: 朗旭玻璃 LANG XU GLASS, DESCRIPTION: LANGXU GLASS CUP, ITEM NO.: LXZB28-1, QTY.: 6 PCS, CAPACITY: 225ml 7.61oz",
     p(4674, 4675), "IMG_4674", {"count": (6, "QTY.: 6 PCS"), "size": ("225 ml, 7.61 oz", "CAPACITY: 225ml 7.61oz")}, True, BOXED),
    ("OSS-170032", "BLINKMAX Glass Mugs, 6 Pieces", "BLINKMAX", "box: BLINKMAX, 6 PIECES", p((4676, 4680)), "IMG_4679",
     {"count": (6, "6 PIECES")}, True, f"{BOXED}; no item number in the photos"),
    ("OSS-170033", "G-HORSE Glass Mugs, BMZB46, 6 Pieces", "G-HORSE", "box: G-HORSE, GLASS MUG, ITEM NO.:BMZB46, 6 pieces", p(4681, 4682), "IMG_4681",
     {"count": (6, "6 pieces")}, True, f"{BOXED}; the photos are the box"),
    ("OSS-170034", "Deli Glass Mugs, TZ2829, 290 ml, 6 per Set", "Deli", "box: 德力玻璃 (D logo), ITEM NO.:TZ2829, 沧韵把杯, 290ml, 6支/1 SET",
     p((4683, 4687)), "IMG_4683", {"count": (6, "6支/1 SET"), "size": ("290 ml", "290ml")}, True,
     f"{BOXED}; the brand is printed in Chinese (德力玻璃, the D logo of the Deli Glass boxes)"),
    ("OSS-170035", "Deli Glass Mugs with Banded Rim, 6 per Set", "Deli", "box: 德力玻璃 (D logo), 6支/1 SET; the item number on the mug cannot be read",
     p(4688), "IMG_4688", {"count": (6, "6支/1 SET")}, True, f"{BOXED}; the item number cannot be read: check it"),
    ("OSS-170036", "Deli Glass Yin Yuan Cup and Saucer Set, 110 ml, 12 Pieces", "Deli Glass",
     "box: Deli Glass, 映源咖啡杯碟 Yin Yuan Cup And Saucer Set, 12 PCS, 110ML CAPACITY; ITEM NO.: TCF053/L12, Soda-lime Glass",
     p((4689, 4693)), "IMG_4689", {"count": (12, "12 PCS"), "size": ("110 ml", "110ML CAPACITY"), "material": ("Soda-lime glass", "Soda-lime Glass")},
     True, f"{BOXED} (ITEM NO. TCF053/L12)"),
    # tea glass sets
    ("OSS-170037", "ZANOBIA Tea Glass Set, floral print, 12 Pieces", "ZANOBIA", "box: ZANOBIA; label: 12 P.., YUDUM.. ÇAY TAKIMI 1*12/12",
     p((4694, 4698)), "IMG_4696", {"count": (12, "label: 12 P..")}, True,
     "named from the box and its label (ÇAY TAKIMI, Turkish for tea set; the label is blurred): check the name and the count"),
    ("OSS-170038", "ZANOBIA Tea Mug Set with Saucers", "ZANOBIA", "box: ZANOBIA", p((4699, 4705)), "IMG_4702", {}, True,
     "named from the box (ZANOBIA) and what the photo shows; the piece count is not printed: check the name"),
    ("OSS-170039", "Deluxe Glassware Tea Set, BD4066-1, 12 Pieces", None,
     "box: 12PCS DELUXE GLASSWARE, Set Of 6 Tea Cups, 6plates, ITEM NO.: BD4066-1, MADE IN CHINA", p((4706, 4719), (4729, 4734)), "IMG_4708",
     {"count": (12, "12PCS: Set Of 6 Tea Cups, 6plates")}, True, f"{BOXED}; the round logo on the lid cannot be read"),
    ("OSS-170040", "Deli Glass Qingweihuan Coffee Cup and Saucer Set, 220 ml, 12 Pieces", "Deli Glass",
     "box: Deli Glass, 清味欢咖啡杯碟 Qingweihuan Coffee Cup And Saucer, 12 PCS, 220ML CAPACITY", p((4720, 4728)), "IMG_4725",
     {"count": (12, "12 PCS"), "size": ("220 ml", "220ML CAPACITY")}, True, BOXED),
    ("OSS-170041", "ALPINE Cuisine 6 PC Tea Mug Set, 195 ml", "ALPINE Cuisine",
     "box: ALPINE Cuisine, 6PC Tea Mug Set; ticked: 195ML/6.9OZ (its item number is under a price sticker); not ticked: 1989-6 155ML/5.5OZ",
     p((4735, 4741)), "IMG_4739", {"count": (6, "6PC"), "size": ("195 ml, 6.9 oz", "ticked: 195ML/6.9OZ")}, True,
     f"{BOXED}; the ticked size is 195 ml; its item number is under the price sticker"),
    ("OSS-170042", "Tea Glass and Saucer Set, ornate band", None, "nothing printed", p((4742, 4748)), "IMG_4746", {}, True,
     f"{PLAIN}; one of two band finishes, each its own listing (OSS-170046)"),
    ("OSS-170043", "Twisted Tea Glasses with Saucers", None, "nothing printed", p((4749, 4753)), "IMG_4749", {}, True, PLAIN),
    ("OSS-170044", "Etched Glass Mugs with Round Saucers", None, "nothing printed", p((4754, 4760)), "IMG_4756", {}, True,
     f"{PLAIN}; the round saucers bend in the hand (IMG_4754): check what they are made of"),
    ("OSS-170045", "Ringed Tea Glasses with Saucers", None, "nothing printed", p((4761, 4764)), "IMG_4761", {}, True, PLAIN),
    ("OSS-170046", "Tea Glass and Saucer Set, ornate band", None, "nothing printed", p((4765, 4772)), "IMG_4765", {}, True,
     f"{PLAIN}; one of two band finishes, each its own listing (OSS-170042)"),
    ("OSS-170047", "Rose Relief Tea Glasses with Saucers", None, "nothing printed", p((4773, 4781)), "IMG_4777", {}, True,
     f"{PLAIN}; the box holds six glasses and the saucers (IMG_4773)"),
    ("OSS-170048", "Arch Pattern Tea Mugs", None, "nothing printed", p((4782, 4785)), "IMG_4784", {}, True,
     f"{PLAIN}; IMG_4784 and IMG_4785 show a single mug on the floor, taken to be from this box: check"),
    # cutlery
    ("OSS-170049", "Stainless Steel Spoons, marbled handles, 6 Pieces", None, "card: STAINLESS STEEL, 6PC, MADE IN CHINA", p((4786, 4788)), "IMG_4788",
     {"count": (6, "6PC"), "material": ("Stainless steel", "STAINLESS STEEL")}, False, BOXED),
    ("OSS-170050", "zhifa Spoons, marbled handles, 6 Pieces", "zhifa", "card: zhifa, 6PCS, MADE IN CHINA", p(4789, 4790), "IMG_4789",
     {"count": (6, "6PCS")}, False, BOXED),
    ("OSS-170051", "Forks, chevron band handles, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4791, 4792), "IMG_4791",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170052", "Forks, swoosh handles, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4793, 4794), "IMG_4793",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170053", "Forks, embossed handles, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4795, 4796), "IMG_4795",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170054", "Spoons, mesh band handles, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4797, 4798), "IMG_4797",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170055", "Spoons, swoosh handles, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4799, 4800), "IMG_4799",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170056", "Spoons, plated finish, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4801, 4802), "IMG_4801",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170057", "Forks, plated finish, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4804, 4805), "IMG_4804",
     {"count": (6, "6pcs")}, False, CARD),
    ("OSS-170058", "Spoons, engraved handles, 6 Pieces", None, "card: Pameer Gift Shop, 6pcs", p(4806, 4807), "IMG_4806",
     {"count": (6, "6pcs")}, False, CARD),
    # mirrors and framed wall art (owner's measurements, inches)
    ("OSS-170059", "Ornate Full-Length Mirror, rose crest, 65 x 17.5 in", None, "nothing printed", p(4808), "IMG_4808",
     {"size": ("65 x 17.5 in", f"{OWNER_SIZE}: 1st gold mirror 65 inches x 17.5 inches")}, True,
     f"{PLAIN}; the photo's shape is about 20% wider than 65 x 17.5: check the size"),
    ("OSS-170060", "Ornate Full-Length Mirror, shell crest, 27 x 65 in", None, "nothing printed", p(4809, 4810), "IMG_4809",
     {"size": ("27 x 65 in", f"{OWNER_SIZE}: 2nd mirror 27 inches x 65 inches")}, True, PLAIN),
    ("OSS-170061", "Framed Wall Mirror, carved frame, 28 x 40 in", None, "nothing printed", p((4811, 4813)), "IMG_4811",
     {"size": ("28 x 40 in", f"{OWNER_SIZE}: 3rd mirror 28 inches x 40 inches")}, True, PLAIN),
    ("OSS-170062", "The Last Supper Relief Wall Art, framed, 25 x 14.5 in", None, "nothing printed", p((4814, 4816)), "IMG_4815",
     {"size": ("25 x 14.5 in", f"{OWNER_SIZE}: Last supper small gold 25 x 14.5")}, True,
     f"{PLAIN}; matched to the owner's 'Last supper small gold' (the other gold-framed one is marked M size): check"),
    ("OSS-170063", "The Last Supper Relief Wall Art, mirror border, 27.5 x 18 in", None, "handwritten on the corner guard: Last Dinner, M size",
     p(4818), "IMG_4818", {"size": ("27.5 x 18 in", f"{OWNER_SIZE}: Last supper medium gold 27.5 inches x 18 inches")}, True,
     f"{PLAIN}; matched to the owner's 'Last supper medium gold' by the 'M size' note on it"),
    ("OSS-170064", "The Last Supper Relief Wall Art, shell crest mirror border", None, "nothing printed", p(4824), "IMG_4824", {}, True,
     f"{PLAIN}; size not on the listing yet: its shape fits the owner's 39 x 25.5 piece best, but it may be the 29.75 x 44 one: ask"),
    ("OSS-170065", "The Last Supper Relief Wall Art, long mirror-border frame, 25.5 x 48.5 in", None, "nothing printed", p(4825), "IMG_4825",
     {"size": ("25.5 x 48.5 in", f"{OWNER_SIZE}: Mirror gold sparkly last supper 25.5 x 48.5")}, True,
     f"{PLAIN}; matched to the owner's 'Mirror gold sparkly last supper' by its long shape: check"),
    ("OSS-170066", "The Last Supper Relief Wall Art, arched backdrop, mirror border", None, "nothing printed", p(4829), "IMG_4829", {}, True,
     f"{PLAIN}; size not on the listing yet: probably the owner's 34.5 x 25.25 piece, but another piece is 34 x 25.25: ask"),
    ("OSS-170067", "The Last Supper Framed Print, 49 x 30 in", None, "nothing printed", p(4826), "IMG_4826",
     {"size": ("49 x 30 in", f"{OWNER_SIZE}: Full color last supper 49 x 30")}, True, PLAIN),
    ("OSS-170068", "Wooden Wall Crucifix, 12 x 19 in", None, "nothing printed", p(4817), "IMG_4817",
     {"size": ("12 x 19 in", f"{OWNER_SIZE}: Silver crucified Jesus 12 inches x 19 inches")}, False,
     f"{PLAIN}; the photo's shape is about 8% taller than 12 x 19: check the size"),
    ("OSS-170069", "Crucifix Relief Wall Art, mirror border, 28.5 x 20.25 in", None, "INRI plaque on the cross", p(4823), "IMG_4823",
     {"size": ("28.5 x 20.25 in", f"{OWNER_SIZE}: Nr silver crucified 28.5 x 20 1/4")}, True,
     f"{PLAIN}; matched to the owner's 'Nr silver crucified' (the INRI plaque; its shape fits)"),
    ("OSS-170070", "Love and Cross Framed Wall Art, 32 x 20 in", None, "print: Love; Love is patient, love is kind ...", p(4822), "IMG_4822",
     {"size": ("32 x 20 in", f"{OWNER_SIZE}: Love cross 32 x 20")}, True, PLAIN),
    ("OSS-170071", "Horses Framed Wall Art, 30.25 x 53.5 in", None, "nothing printed", p(4819, 4820), "IMG_4819",
     {"size": ("30.25 x 53.5 in", f"{OWNER_SIZE}: Horses 30 1/4 inches x 53.5 inches")}, True, PLAIN),
    ("OSS-170072", "Holy Family Relief Wall Art, mirror-border frame, 32 x 26.25 in", None, "nothing printed", p(4827, 4828), "IMG_4827",
     {"size": ("32 x 26.25 in", f"{OWNER_SIZE}: Mirror Joseph mirror 32 x 26 1/4")}, True, PLAIN),
    ("OSS-170073", "Madonna and Child Relief Wall Art, framed, 42.25 x 50.25 in", None, "nothing printed", p(4830), "IMG_4830",
     {"size": ("42.25 x 50.25 in", f"{OWNER_SIZE}: Big angel scene 42 1/4 x 50 1/4")}, True, PLAIN),
    # furniture and decor
    ("OSS-170074", "Figure on Sphere Sculpture", None, "nothing printed", p((4831, 4833)), "IMG_4833", {}, True, PLAIN),
    ("OSS-170075", "Side Table, marble-look top, cylinder base", None, "nothing printed", p((4834, 4836)), "IMG_4835", {}, True, PLAIN),
    ("OSS-170076", "Lattice Side Tables with Glass Tops, Set of 3", None, "nothing printed", p((4837, 4839)), "IMG_4838",
     {"count": (3, "three tables in IMG_4838")}, True, f"{PLAIN}; three tables in the photos: check they sell as a set"),
    ("OSS-170077", "Figure Sculpture Side Table, two glass tiers", None, "nothing printed", p((4840, 4843)), "IMG_4840", {}, True, PLAIN),
    ("OSS-170078", "Decorative Plate with Arabic Calligraphy", None, "Arabic calligraphy on the plate", p(4844, 4845), "IMG_4844", {}, True, PLAIN),
    ("OSS-170079", "Filigree Box with Calligraphy Lid, lined", None, "Arabic calligraphy on the lid", p((4846, 4851)), "IMG_4846", {}, False,
     f"{PLAIN}; IMG_4850 and IMG_4851 hold a tape measure to it: read the size from the box itself"),
    ("OSS-170080", "Box with Calligraphy Medallion Lid, lined", None, "Arabic calligraphy on the lid", p((4854, 4867)), "IMG_4856", {}, False,
     f"{PLAIN}; IMG_4855 and IMG_4861 hold a tape measure to it: read the size from the box itself"),
    # owner 2026-12-03 (chat): the sword is listed, "decorative sword" and nothing more
    ("OSS-170081", "Decorative Sword with Wall Plaque", None, "Arabic inscription on the plaque and the sword", p((4868, 4872)), "IMG_4868", {}, False,
     f"{PLAIN}; listed on the owner's word (2026-12-03); the inscription is not translated or named here"),
    # owner 2026-12-04: the eight photos under OSS-170079 are three different boxes; the star-lattice one is its own listing
    ("OSS-170082", "Filigree Box with Star Lattice Sides, lined", None, "no print; star-lattice sides, velvet lining", p(4853, 4852), "IMG_4853", {}, False,
     f"{PLAIN}; one of three boxes photographed together with OSS-170079 (owner 2026-12-04: three different boxes, not angles of one); "
     "this one has star-lattice sides and no jewels; the top of its lid is not photographed; no tape shot, so no size"),
]

# photos in the folder that are not a new product (every one of the 291 is accounted for: test_catalog.TestBatch5)
LISTED = {f"IMG_{n}": "OSS-160009" for n in range(4610, 4617)}   # Dalebrook CN314L coffee warmer set, batch 4 (box photo there)
HELD: dict = {}
NOT_PRODUCT = {"IMG_4803": "forks on a card printed with another company's luxury brand and logo: photographed by accident, never listed (owner 2026-12-03)"}


def photo_name(sku: str, name: str) -> str:
    """The photo's address under store/public/img/pc/ (no extension); the SKU keeps names that repeat apart."""
    return "home5/" + slug(name.replace(",", "").replace(".", "-")) + "-" + sku[-4:]


def families():
    out = []
    for i, (sku, name, brand, printed, photos, main, facts_in, fragile, why) in enumerate(ITEMS):
        fid = "home5-" + sku[4:].lower()
        src = f"photo:{main} ({printed}); {RULE}"
        facts = {"brand": cell(brand, src if brand else None)}
        facts.update({k: cell(v, f"photo:{main} (print: {said})" if not said.startswith(OWNER_SIZE) else said) for k, (v, said) in facts_in.items()})
        facts["weight_g"] = cell(None, None)
        out.append({
            "family_id": fid, "order": i, "category": "misc", "glass": fragile,
            "name": cell(name, src),
            "supplier_ref": cell(printed, f"photo:{main}"),
            "photos": photos,
            "facts": facts,
            "flags": [f"NEEDS SHOP: {why}"],
            "variants_src": [{"key": fid, "photo_file": main, "confirm": cell(why, RULE), "img": photo_name(sku, name), "sku_pin": sku,
                              "photo_src": f"photo:{main} (the shop's own photo from 'One stop batch 5', "
                                           + ("squared and cleaned in the wall-art pass)" if 59 <= int(sku[-4:]) <= 73 else "cut out)")}],
        })
    return out
