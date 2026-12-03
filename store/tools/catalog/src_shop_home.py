"""The shop's kitchen and serving pieces from the owner's Google Drive folder "One stop batch 4" (2026-12-03): 303 photos
(IMG_4039..IMG_4373) of serving trays, teapots and kettles, coffee and tea sets, glassware and bakeware on the shop's shelves.
Owner 2026-12-03: every product on the site with its photo; prices come from the shop later; the Gemini clean-up later.

Rules (same model as the shop's charcoal boxes and batch 3's bowls):
- a photo in the shop's Drive means the shop carries it: every product goes up, in Misc (the section for what is not a
  hookah item), Price TBD, in the shop, stock not counted, weight unknown (pickup or local delivery once priced);
- facts only from the print on the box, label or tag, letter for letter; what is not printed is unknown (null). A name with
  no print to go on describes only what the photo shows (shape, pattern, handles) and is flagged to confirm;
- every colour is its own listing (owner 2026-11-30): no colour field, no chip, no colour family; the blue, red and grey
  enamel teapots are three cards on three photos, each under the same plain name;
- the one item already on the site is not added again: the Majalis 69 tub (IMG_4039) is OSS-9683;
- three photos show no product (IMG_4070 a blur, IMG_4094 the floor, IMG_4316 a blurred self-portrait). The pots and pans
  behind the trays are background, not photographed as products;
- each SKU is pinned (catlib.sku_for), so a number never depends on list order. Every row is in
  C:/dev/oss-work/batch4/PLAN.csv with all of its photos.
The photo is the shop's own, cut off the shelf with rembg (birefnet-general-lite) and framed by frame_cutouts.py --kind bowl
(720x900, store/public/img/pc/home/). Mirror trays show the photographer in the mirror and several photos carry the shop's
price stickers: C:/dev/oss-work/batch4/CLEANUP.csv lists them for the clean-up pass.
"""
from __future__ import annotations

from catlib import cell, slug

SRC_ID = "shop-home-2026-12-03"
EDITION = "Shop photos, Google Drive folder 'One stop batch 4', 2026-12-03"
RECEIVED = "2026-12-03"
RULE = "rule 2026-12-03 (owner: every product in 'One stop batch 4' on the site with its photo; facts only from the print)"

PLAIN = "no name is printed: the name only describes what the shop's photo shows; check the name"
TAG = "named from the hang tag on the tray; the shape words are ours: check the name"
SETS = "the photo shows a nested set: check whether it sells as the set or one by one, and the sizes"

# (sku, name, brand or None, what is printed and where, [photos], main photo, {fact: (value, the print it is read from)},
#  fragile (glass, mirror, ceramic), confirm reason)
ITEMS = [
    ("OSS-160001", "7-Piece Spicy Set with Metal Stand, CYDE005/7P-2", None, "box: 7PCS SPICY SET WITH METAL STAND, CYDE005/7P-2",
     ["IMG_4042", "IMG_4043"], "IMG_4042", {"count": (7, "7PCS")}, True,
     "named from the box print ('SPICY' as printed); the photo is the box: check what is inside and the name"),
    ("OSS-160002", "7-Piece Soup Set with Metal Stand, CYDE005/7P-1", None, "box: 7 PCS SOUP SET WITH METAL STAND, CYDE005/7P-1",
     ["IMG_4044"], "IMG_4044", {"count": (7, "7 PCS")}, True, "named from the box print; the photo is the box: check the name"),
    ("OSS-160003", "Lidded Jar Set, CYDE007/7P-1 or CYDE010/7P-1", None, "box: CYDE007/7P-1 and CYDE010/7P-1, each with an unticked circle",
     ["IMG_4045"], "IMG_4045", {}, True,
     "the box prints two codes and no product name; the photo is a close view of the box: check which set is inside and the name"),
    ("OSS-160004", "BetaHoff Coffee Warmer, 13-20-27 oz", "BetaHoff", "box: BetaHoff, COFFEE WARMER, INOX STAINLESS STEEL, 13-20-27OZ",
     ["IMG_4046"], "IMG_4046", {"material": ("Stainless steel", "INOX STAINLESS STEEL"), "size": ("13, 20 and 27 oz", "13-20-27OZ")}, False,
     "named from the box print; the photo is the box: check the name"),
    ("OSS-160005", "Superior Quality Fruit Tray, P143", None, "box: Superior Quality Fruit Tray, Beauty & Convenience, P143 (circle not ticked)",
     ["IMG_4047", "IMG_4048", "IMG_4049", "IMG_4050", "IMG_4051"], "IMG_4049", {}, False,
     "the box shows the three-tier stand in two finishes and ticks neither: check which one is inside; the photo is the box"),
    ("OSS-160006", "Superior Quality Fruit Tray, P2011A", None, "box: Superior Quality Fruit Tray, Beauty & Convenience, P2011A (ticked)",
     ["IMG_4053", "IMG_4055"], "IMG_4055", {}, False,
     "named from the box print; P2011A is the ticked circle on the box (the P2011B side, IMG_4052 and IMG_4054, is not ticked): check"),
    ("OSS-160007", "fatafeat Aluminum Pressure Cooker, 28 cm, 11 L", "fatafeat", "box: fatafeat, Aluminum / 28cm 11L PRESSURE COOKER, WN803-11",
     ["IMG_4056", "IMG_4057"], "IMG_4056", {"material": ("Aluminum", "Aluminum"), "size": ("28 cm, 11 L", "28cm 11L")}, False,
     "named from the box print (model WN803-11); IMG_4057 is a box side, taken to be the same cooker: check"),
    ("OSS-160008", "Double-Deck Heat Preservation Set, 3 Pieces", None,
     "box: DOUBLE-DECK HEAT PRESERVATION FRESH BOX, STAINLESS STEEL PRODUCTS, 3PCS, Size 21cm-25cm-28cm, Capacity 2000ml-3000ml-5000ml",
     ["IMG_4058", "IMG_4059"], "IMG_4058",
     {"count": (3, "3PCS"), "size": ("21, 25 and 28 cm; 2000, 3000 and 5000 ml", "Size: 21cm-25cm-28cm, Capacity: 2000ml-3000ml-5000ml"),
      "material": ("Stainless steel", "STAINLESS STEEL PRODUCTS")}, False,
     "named from the box print (FRESH BOX left out of the name: the shop search reads 'fresh' as mint); the maker's logo cannot be read: check the brand and the name"),
    ("OSS-160009", "Dalebrook Premium Classic Enamel Coffee Warmer Set, 6 Pieces", "Dalebrook",
     "box: Dalebrook, 6 PCS PREMIUM CLASSIC ENAMEL COFFEE WARMER, TURKISH / ARABIC COFFEE POT SET, Art No.:CN314L, Size:8/10/11#",
     ["IMG_4060", "IMG_4061"], "IMG_4061",
     {"count": (6, "6 PCS"), "material": ("Enamel", "ENAMEL"), "size": ("8/10/11#", "Size:8/10/11#")}, True,
     "named from the box print (Art No. CN314L); the photo is the box: check the name"),
    ("OSS-160010", "Oval Serving Tray, beaded rim and handles", None, "nothing printed", ["IMG_4062"], "IMG_4062", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160011", "Serving Tray, fan corners and bow handles", None, "nothing printed", ["IMG_4063"], "IMG_4063", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160012", "Opalina Oval Serving Tray, ring handles", "Opalina", "hang tag: Opalina", ["IMG_4064"], "IMG_4064", {}, False, f"{TAG}; {SETS}"),
    ("OSS-160013", "Round Embossed Tray, scalloped rim", None, "nothing printed", ["IMG_4065", "IMG_4066", "IMG_4067"], "IMG_4066", {}, False, PLAIN),
    ("OSS-160014", "Oval Mirror Tray, crystal rim", None, "nothing printed", ["IMG_4068"], "IMG_4068", {}, True, PLAIN),
    ("OSS-160015", "Rectangular Serving Tray, ornate rim and handles", None, "nothing printed", ["IMG_4069", "IMG_4071"], "IMG_4069", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160016", "Rectangular Serving Tray, rope rim, lattice centre", None, "nothing printed",
     ["IMG_4073", "IMG_4074", "IMG_4075", "IMG_4076"], "IMG_4075", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160017", "Oval Serving Tray, etched centre, ornate handles", None, "nothing printed",
     ["IMG_4077", "IMG_4078", "IMG_4079", "IMG_4080", "IMG_4081"], "IMG_4078", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160018", "Rectangular Serving Tray, scroll rim, brushed centre", None, "nothing printed",
     ["IMG_4082", "IMG_4083", "IMG_4084", "IMG_4085", "IMG_4086", "IMG_4087", "IMG_4088", "IMG_4089", "IMG_4090"], "IMG_4084", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160019", "Rectangular Serving Tray, beaded rim, floral etching", None, "nothing printed",
     ["IMG_4091", "IMG_4092", "IMG_4093"], "IMG_4091", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160020", "Rectangular Serving Tray, square handles, etched centre", None, "nothing printed",
     ["IMG_4095", "IMG_4096", "IMG_4097"], "IMG_4095", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160021", "Hammered Serving Tray, embossed rim", None, "nothing printed", ["IMG_4099", "IMG_4100"], "IMG_4099", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160022", "Hammered Oval Tray, shell handles", None, "nothing printed", ["IMG_4101"], "IMG_4101", {}, False,
     f"{PLAIN}; IMG_4100 shows it beside OSS-160021"),
    ("OSS-160023", "Mirror Tray, crushed-crystal border", None, "nothing printed", ["IMG_4102", "IMG_4103", "IMG_4104"], "IMG_4103", {}, True, PLAIN),
    ("OSS-160024", "Rectangular Serving Tray, rope handles, floral etching", None, "nothing printed",
     ["IMG_4105", "IMG_4106", "IMG_4107", "IMG_4108"], "IMG_4105", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160025", "Oval Serving Tray, shell handles, etched centre", None, "nothing printed",
     ["IMG_4109", "IMG_4110", "IMG_4111"], "IMG_4109", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160026", "Rectangular Serving Tray, ornate handles, lace etching", None, "nothing printed",
     ["IMG_4112", "IMG_4113", "IMG_4114"], "IMG_4112", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160027", "Rectangular Serving Tray, rose print, branch handles", None, "nothing printed",
     ["IMG_4115", "IMG_4116", "IMG_4117", "IMG_4118"], "IMG_4115", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160028", "Rectangular Serving Tray, scroll handles, flower etching", None, "nothing printed",
     ["IMG_4119", "IMG_4120", "IMG_4121"], "IMG_4119", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160029", "Mirror Tray, beaded loop handles", None, "nothing printed", ["IMG_4122", "IMG_4123"], "IMG_4122", {}, True, f"{PLAIN}; {SETS}"),
    ("OSS-160030", "Mirror Tray, filigree frame, bar handles", None, "nothing printed",
     ["IMG_4124", "IMG_4125", "IMG_4126", "IMG_4127"], "IMG_4124", {}, True, f"{PLAIN}; {SETS}"),
    ("OSS-160031", "Footed Filigree Tray, mirror base", None, "nothing printed", ["IMG_4128"], "IMG_4128", {}, True, PLAIN),
    ("OSS-160032", "Glass Tray, key pattern, crystal handles", None, "nothing printed", ["IMG_4129", "IMG_4130"], "IMG_4129", {}, True, PLAIN),
    ("OSS-160033", "Mirror Tray, lattice frame, cut-out handles", None, "nothing printed",
     ["IMG_4131", "IMG_4132", "IMG_4133", "IMG_4134", "IMG_4135"], "IMG_4134", {}, True, f"{PLAIN}; {SETS}"),
    ("OSS-160034", "Mirror Tray, crystal rim", None, "nothing printed",
     ["IMG_4136", "IMG_4137", "IMG_4138", "IMG_4139"], "IMG_4136", {}, True, PLAIN),
    ("OSS-160035", "Mirror Tray, coiled rim and handles", None, "nothing printed",
     ["IMG_4140", "IMG_4141", "IMG_4142", "IMG_4143", "IMG_4144"], "IMG_4140", {}, True, f"{PLAIN}; {SETS}"),
    ("OSS-160036", "Octagonal Glass Tray, lace inlay", None, "nothing printed",
     ["IMG_4145", "IMG_4146", "IMG_4147", "IMG_4148", "IMG_4149", "IMG_4150", "IMG_4151", "IMG_4152"], "IMG_4146", {}, True, f"{PLAIN}; {SETS}"),
    ("OSS-160037", "Mirror Tray, filigree frame, ornate handles", None, "nothing printed", ["IMG_4153", "IMG_4154"], "IMG_4153", {}, True, PLAIN),
    ("OSS-160038", "Oval Serving Tray, embossed rim, ornate handles", None, "nothing printed",
     ["IMG_4155", "IMG_4156", "IMG_4157", "IMG_4158", "IMG_4159", "IMG_4160"], "IMG_4155", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160039", "Square Serving Tray, corner medallions, square handles", None, "nothing printed",
     ["IMG_4161", "IMG_4162", "IMG_4163", "IMG_4164", "IMG_4165", "IMG_4166", "IMG_4167", "IMG_4168"], "IMG_4164", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160040", "Round Serving Tray, scroll band, ribbed handles", None, "nothing printed",
     ["IMG_4169", "IMG_4170", "IMG_4171", "IMG_4172", "IMG_4173", "IMG_4174"], "IMG_4172", {}, False,
     f"{PLAIN}; three sizes, each with its own price sticker (IMG_4172): check the sizes"),
    ("OSS-160041", "Octagonal Serving Tray, ornate centre panel, column handles", None, "nothing printed",
     ["IMG_4175", "IMG_4176", "IMG_4177", "IMG_4178", "IMG_4179", "IMG_4180", "IMG_4181"], "IMG_4175", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160042", "Rectangular Serving Tray, wavy rim, scroll motif", None, "nothing printed",
     ["IMG_4182", "IMG_4183", "IMG_4184", "IMG_4185", "IMG_4186", "IMG_4187", "IMG_4188", "IMG_4189", "IMG_4190"], "IMG_4182", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160043", "Rectangular Serving Tray, swirl print, ornate bar handles", None, "hang tag: ALPINE Cuisine (pictures pans; may not be the tray's maker)",
     ["IMG_4191", "IMG_4192", "IMG_4193", "IMG_4194", "IMG_4195", "IMG_4196", "IMG_4197", "IMG_4198", "IMG_4199", "IMG_4200"], "IMG_4191", {}, False,
     f"{PLAIN}; the hang tag reads ALPINE Cuisine but pictures pans, so the brand is left unknown until the shop confirms it; {SETS}"),
    ("OSS-160044", "Hammered Rectangular Tray, lattice print, wing handles", None, "nothing printed",
     ["IMG_4201", "IMG_4202", "IMG_4203", "IMG_4204"], "IMG_4204", {}, False, f"{PLAIN}; {SETS}"),
    ("OSS-160045", "Bamboo Cutlery Set with Holder", None, "label: PRODUCTOS DE CONFIANZA, JUEGO DE CUBIERTOS BAMBÚ, BAMBOO CUTLERY",
     ["IMG_4206"], "IMG_4206", {"material": ("Bamboo", "BAMBOO CUTLERY")}, False,
     "named from the label (BAMBOO CUTLERY); the piece count is not printed: check the name"),
    ("OSS-160046", "Polished Teapot, hinged lid", None, "nothing printed", ["IMG_4207", "IMG_4208", "IMG_4209", "IMG_4210"], "IMG_4207", {}, False,
     f"{PLAIN}; IMG_4207 and IMG_4209 may be two sizes: check"),
    ("OSS-160047", "Polished Teapot, tall, side handle", None, "nothing printed", ["IMG_4211", "IMG_4212", "IMG_4213"], "IMG_4211", {}, False, PLAIN),
    ("OSS-160048", "Faceted Kettle with Infuser, crystal knob", None, "nothing printed",
     ["IMG_4214", "IMG_4215", "IMG_4216", "IMG_4217"], "IMG_4216", {}, False, PLAIN),
    ("OSS-160049", "Faceted Kettle with Infuser, wood-look handle", None, "nothing printed", ["IMG_4218", "IMG_4219"], "IMG_4218", {}, False, PLAIN),
    ("OSS-160050", "Faceted Teapot, wood-look side handle", None, "nothing printed", ["IMG_4220", "IMG_4221"], "IMG_4221", {}, False, PLAIN),
    ("OSS-160051", "Polished Kettle with Infuser, flat bail handle", None, "nothing printed",
     ["IMG_4222", "IMG_4223", "IMG_4224", "IMG_4225"], "IMG_4222", {}, False, PLAIN),
    ("OSS-160052", "Kettle with Infuser, patterned band", None, "nothing printed", ["IMG_4226", "IMG_4227", "IMG_4228"], "IMG_4227", {}, False, PLAIN),
    ("OSS-160053", "Speckled Kettle with Infuser", None, "nothing printed", ["IMG_4229", "IMG_4230", "IMG_4231"], "IMG_4231", {}, False, PLAIN),
    ("OSS-160054", "Glass Teapot Set, 5 Pieces, C9510", None, "box: 5PCS/SET, Art No.: C9510, POT:950mlX1pcs CUP:100mlX4pcs",
     ["IMG_4232"], "IMG_4232", {"count": (5, "5PCS/SET"), "size": ("pot 950 ml x 1, cup 100 ml x 4", "POT:950mlX1pcs CUP:100mlX4pcs")}, True,
     "no product name is printed (the words 'Glass Teapot Set' are ours, from the box picture); the photo is the box: check the name"),
    ("OSS-160055", "Square Golden Teapot, FH-13, 1.3 L", None, "box: SQUARE GOLDEN TEAPOT, Art NO: FH-13, Capacity: 1.3L",
     ["IMG_4233"], "IMG_4233", {"size": ("1.3 L", "Capacity: 1.3L")}, True, "named from the box print; the photo is the box: check the name"),
    ("OSS-160056", "Coffee Teapot, NG-14, 1.4 L", None, "box: Coffee TEA.POT, Art NO: NG-14, Capacity: 1.4L",
     ["IMG_4234"], "IMG_4234", {"size": ("1.4 L", "Capacity: 1.4L")}, True, "named from the box print; the photo is the box: check the name"),
    ("OSS-160057", "PAÇI Glass Teapot with Infuser", "PAÇI", "label on the glass: PAÇI",
     ["IMG_4236", "IMG_4237", "IMG_4238", "IMG_4239", "IMG_4240", "IMG_4241", "IMG_4242", "IMG_4243", "IMG_4244"], "IMG_4239", {}, True,
     "named from the label on the glass (PAÇI, the line under it cannot be read); IMG_4243 shows a smaller one too: check the sizes and the name"),
    ("OSS-160058", "Diamond-Panel Kettle, wooden knob and handle", None, "nothing printed", ["IMG_4245", "IMG_4246"], "IMG_4245", {}, False, PLAIN),
    ("OSS-160059", "Tall Teapot with Infuser, side handle", None, "nothing printed", ["IMG_4248", "IMG_4250", "IMG_4251"], "IMG_4250", {}, False, PLAIN),
    ("OSS-160060", "Faceted Kettle with Infuser, ball knob", None, "nothing printed", ["IMG_4252", "IMG_4253", "IMG_4254"], "IMG_4254", {}, False, PLAIN),
    ("OSS-160061", "Hammered Teapot, ribbed base, bail handle", None, "nothing printed", ["IMG_4255"], "IMG_4255", {}, False, PLAIN),
    ("OSS-160062", "Hammered Teapot, ribbed base, chained lid", None, "nothing printed", ["IMG_4256", "IMG_4257"], "IMG_4256", {}, False,
     f"{PLAIN}; may be OSS-160061 with its handle off: check"),
    ("OSS-160063", "Glass Kettle with Infuser", None, "label on the glass in Chinese characters (not read)",
     ["IMG_4258", "IMG_4259", "IMG_4260", "IMG_4261"], "IMG_4260", {}, True, f"{PLAIN}; the label's brand is in Chinese characters: check"),
    ("OSS-160064", "Polished Kettle, wood-look handle", None, "nothing printed", ["IMG_4262", "IMG_4263", "IMG_4264"], "IMG_4262", {}, False, PLAIN),
    ("OSS-160065", "Faceted Kettle with Infuser, small", None, "nothing printed", ["IMG_4265", "IMG_4266"], "IMG_4266", {}, False,
     f"{PLAIN}; may be a smaller size of OSS-160060: check"),
    ("OSS-160066", "Diamond-Pattern Kettle, curved handle", None, "nothing printed",
     ["IMG_4267", "IMG_4268", "IMG_4269", "IMG_4270"], "IMG_4269", {}, False, PLAIN),
    ("OSS-160067", "Glossy Teapot, angled handle", None, "nothing printed",
     ["IMG_4271", "IMG_4272", "IMG_4273", "IMG_4274", "IMG_4275"], "IMG_4273", {}, False,
     f"{PLAIN}; one of three colours, each its own listing (OSS-160068, 160069); IMG_4271 shows two sizes: check"),
    ("OSS-160068", "Glossy Teapot, angled handle", None, "nothing printed",
     ["IMG_4276", "IMG_4277", "IMG_4278", "IMG_4279"], "IMG_4277", {}, False,
     f"{PLAIN}; one of three colours, each its own listing (OSS-160067, 160069); IMG_4276 shows two sizes: check"),
    ("OSS-160069", "Glossy Teapot, angled handle", None, "nothing printed", ["IMG_4310", "IMG_4311"], "IMG_4310", {}, False,
     f"{PLAIN}; one of three colours, each its own listing (OSS-160067, 160068)"),
    ("OSS-160070", "Polished Teapot, domed lid", None, "nothing printed", ["IMG_4283", "IMG_4284"], "IMG_4283", {}, False,
     f"{PLAIN}; the photo shows two sizes: check"),
    ("OSS-160071", "Hammered Teapot, curved handle", None, "nothing printed",
     ["IMG_4287", "IMG_4288", "IMG_4289", "IMG_4290", "IMG_4291", "IMG_4292"], "IMG_4287", {}, False, f"{PLAIN}; IMG_4289 shows two sizes: check"),
    ("OSS-160072", "ALWAYS Tea Flask, Dallah Shape", "ALWAYS", "band and tag: ALWAYS; Arabic on the body: شاي",
     ["IMG_4293"], "IMG_4293", {}, True, "named from the band and tag (ALWAYS) and the word on the body (شاي, tea); the shape word is ours: check the name"),
    ("OSS-160073", "DAYDAYS Portable Hot & Cold Water Jug, 7.5 L x 2", "DAYDAYS",
     "body: DAYDAYS, TRAVEL & LEISURE, HOT & COLD, WATER JUG CAPACITY 7.5L+7.5L; label: Product Name: Portable Hot & Cold Water Jug, Capacity: 7.5 Liters X 2, Body: Stainless Steel",
     ["IMG_4312", "IMG_4313", "IMG_4314", "IMG_4315", "IMG_4317", "IMG_4318", "IMG_4319", "IMG_4320", "IMG_4321"], "IMG_4312",
     {"size": ("7.5 L x 2", "Capacity: 7.5 Liters X 2"), "material": ("Stainless steel body", "Body: Stainless Steel")}, False,
     "named from the print on the jug: check the name"),
    ("OSS-160074", "Creativity Life Cake Moulder, 3 Pieces", "Creativity Life", "label: A BETTER LIFE, Creativity Life, 3 PCS CAKE MOULDER",
     ["IMG_4322", "IMG_4323"], "IMG_4323", {"count": (3, "3 PCS")}, False,
     "named from the label (the sizes on it are too small to read): check the name and the sizes"),
    ("OSS-160075", "Yi Dian Fang Bakeware, 3 Pieces", None,
     "label: 3PCS, Product Name: Yi Dian · Fang, Product type: Bakeware, Made of: Aluminum, Measurements: Length 25cm, Width 16cm | Length30cm, Width 22cm | Length 35cm,28cm",
     ["IMG_4324", "IMG_4325", "IMG_4326"], "IMG_4324",
     {"count": (3, "3PCS"), "material": ("Aluminum", "Made of: Aluminum"),
      "size": ("Length 25cm, Width 16cm | Length30cm, Width 22cm | Length 35cm,28cm", "Measurements")}, False,
     "named from the label (Product Name: Yi Dian · Fang); the third size is printed 'Length 35cm,28cm': check the name and sizes"),
    ("OSS-160076", "Serving Tray, leopard print, ornate handles", None, "nothing printed", ["IMG_4327", "IMG_4328", "IMG_4329"], "IMG_4327", {}, False, PLAIN),
    ("OSS-160077", "Serving Tray, snakeskin texture, carved frame", None, "nothing printed",
     ["IMG_4330", "IMG_4331", "IMG_4332", "IMG_4333", "IMG_4334", "IMG_4335"], "IMG_4330", {}, False, PLAIN),
    ("OSS-160078", "Footed Glass Bowl, oval", None, "nothing printed", ["IMG_4336", "IMG_4337"], "IMG_4336", {}, True, PLAIN),
    ("OSS-160079", "Parini Glass Casserole Dish with Lid & Insulated Carrier", "Parini",
     "insert: Parini Glass Casserole Dish with Lid & Insulated Carrier, Item # INV00559", ["IMG_4340", "IMG_4341", "IMG_4342", "IMG_4343"],
     "IMG_4341", {"material": ("Glass", "Glass Casserole Dish")}, True,
     "named from the paper insert (Item # INV00559); the carrier is not in the photos: check it is there and the name"),
    ("OSS-160080", "Glass Candy Jar with Lid, ribbed", None, "nothing printed", ["IMG_4344", "IMG_4345"], "IMG_4345", {}, True, PLAIN),
    ("OSS-160081", "Footed Glass Bowl, wave pattern", None, "nothing printed", ["IMG_4346", "IMG_4347"], "IMG_4346", {}, True, PLAIN),
    ("OSS-160082", "Glass Cake Stand, bubble pattern", None, "nothing printed", ["IMG_4348", "IMG_4349"], "IMG_4348", {}, True, PLAIN),
    ("OSS-160083", "Bubble Glass Bowl", None, "nothing printed", ["IMG_4350"], "IMG_4350", {}, True, PLAIN),
    ("OSS-160084", "Fluted Tea Set with Teapot and Six Cups", None, "nothing printed (the box lid is not in the photos)",
     ["IMG_4351", "IMG_4352", "IMG_4353", "IMG_4354", "IMG_4355", "IMG_4356"], "IMG_4351", {}, True,
     f"{PLAIN}; the open box holds a teapot, six cups, a creamer and a sugar bowl, with saucers beside it (IMG_4355): check what the set holds"),
    ("OSS-160085", "GLASSTAR 12 Pcs Bowls and Dishes Set", "GLASSTAR", "box: GLASSTAR (logo), 12PCS BOWLS AND DISHES SET, HIGH QUALITY GLASS",
     ["IMG_4358", "IMG_4359", "IMG_4360", "IMG_4361", "IMG_4362", "IMG_4363", "IMG_4364", "IMG_4365", "IMG_4366", "IMG_4367", "IMG_4368",
      "IMG_4369", "IMG_4370", "IMG_4371", "IMG_4372"], "IMG_4361", {"count": (12, "12PCS"), "material": ("Glass", "HIGH QUALITY GLASS")}, True,
     "named from the box print: check the name"),
    ("OSS-160086", "Ribbed Glass Coffee Pot, long handle", None, "nothing printed", ["IMG_4373"], "IMG_4373", {}, True, PLAIN),
]

# photos in the folder that are not a new product (every one of the 303 is accounted for: test_catalog.TestBatch4)
LISTED = {"IMG_4039": "OSS-9683"}   # the Majalis 69 tub, already on the site
NOT_PRODUCT = {"IMG_4070": "a blur, no product", "IMG_4094": "the floor and a hand, no product in view",
               "IMG_4316": "a blurred self-portrait, no product",
               "IMG_4052": "the P2011B side of the fruit-tray box (circle not ticked; the ticked P2011A is OSS-160006)",
               "IMG_4054": "the P2011B side of the fruit-tray box (circle not ticked; the ticked P2011A is OSS-160006)"}


def photo_name(sku: str, name: str) -> str:
    """The photo's address under store/public/img/pc/ (no extension); the SKU keeps names that repeat apart."""
    return "home/" + slug(name.replace(",", "")) + "-" + sku[-4:]


def families():
    out = []
    for i, (sku, name, brand, printed, photos, main, facts_in, fragile, why) in enumerate(ITEMS):
        fid = "home-" + sku[4:].lower()
        src = f"photo:{main} ({printed}); {RULE}"
        facts = {"brand": cell(brand, src if brand else None)}
        facts.update({k: cell(v, f"photo:{main} (print: {said})") for k, (v, said) in facts_in.items()})
        facts["weight_g"] = cell(None, None)
        out.append({
            "family_id": fid, "order": i, "category": "misc", "glass": fragile,
            "name": cell(name, src),
            "supplier_ref": cell(printed, f"photo:{main}"),
            "photos": photos,
            "facts": facts,
            "flags": [f"NEEDS SHOP: {why}"],
            "variants_src": [{"key": fid, "photo_file": main, "confirm": cell(why, RULE), "img": photo_name(sku, name), "sku_pin": sku,
                              "photo_src": f"photo:{main} (the shop's own photo from 'One stop batch 4', cut out)"}],
        })
    return out
