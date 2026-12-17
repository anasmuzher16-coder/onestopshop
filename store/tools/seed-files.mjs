// The files a local test database is built from, in order, after the migrations. One list, so the suites can work out
// what the shelf should hold from the seed itself instead of a number typed into a test.
//   node store/tools/seed-files.mjs        prints the paths (one per line), for a reset script to run in order
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const STORE = new URL("../", import.meta.url);
export const SEED_FILES = [
  "seed/seed.sql",                              // sections, boxes, sample products, charcoal in Heat (store/tools/seed.mjs)
  "catalog/out/seed-ace.sql",                   // Ace, Price TBD (store/tools/catalog/catalog.py seed)
  "catalog/out/seed-ace-acc.sql",               // Ace accessories the shop ticked, Price TBD (catalog.py seed --supplier ace-acc)
  "catalog/out/seed-shop-hoses.sql",            // the shop's own hoses, Price TBD (catalog.py seed --supplier shop-hoses, or plain seed)
  "catalog/live/hoses-2026-11-27.sql",          // the same hoses as the live database gets them (after seed-shop-hoses.sql, so the hose rows go in twice: proves it is safe)
  "catalog/out/seed-shop-bowls.sql",            // the shop's own bowls, Price TBD (catalog.py seed --supplier shop-bowls, or plain seed)
  "catalog/live/shop-photos-2026-11-27.sql",    // hoses' Starbuzz length + the shop's bowls, as the live database got them: a no-op here (its run-once guard: OSS-130029 is already in from seed-shop-bowls.sql); its first run is tested in test_catalog.TestShopPhotosRunOnce
  "catalog/live/hookah-glass-2026-11-27.sql",   // the Tsar Molotov's shop photos (glass cleared), as the live database gets them (run twice)
  "catalog/out/seed-shop-hookahs.sql",          // the shop's own hookahs, Price TBD, original photos (catalog.py seed --supplier shop-hookahs)
  "catalog/live/shop-hookahs-2026-11-27.sql",   // the same hookahs + every hose's "Photo to be replaced" tag, as the live database gets them (run twice)
  "catalog/live/missing-items-2026-11-27.sql", // the shop's bowls with no brand (37) + the Starbuzz light blue hose, as the live database gets them (run twice; after shop-hookahs, the order the live database got them)
  "catalog/live/hookah-clean-2026-11-27.sql",   // the first cleaned hookah photos: "Photo to be replaced" off (guarded on img, safe twice)
  "catalog/live/hookah-clean-a-2026-11-28.sql", // group A's cleaned hookah photos, the same way (after hookah-clean)
  "catalog/live/hookah-clean-b-2026-11-28.sql", // group B's cleaned hookah photos (after hookah-clean-a), and the Ace Panda's photo (guarded on its empty img)
  "catalog/live/hookah-clean-a3-2026-11-28.sql", // group A's held photos, reworked and cleaned, the same way (after hookah-clean-b)
  "catalog/live/hookah-clean-a2-2026-11-28.sql", // group A's second pass, the same way (after hookah-clean-a3)
  "catalog/out/seed-shisha.sql",                // shisha flavours
  "catalog/out/seed-charcoal-foil-foil.sql",    // foil only (catalog.py seed --supplier charcoal-foil --category foil)
  "catalog/out/seed-charcoal-foil-charcoal.sql", // charcoal's catalogue facts (shape, material, brand) onto the rows already in seed.sql;
                                                 // also the 3 unpriced Titanium rolls, kept off (catalog.py seed ... --category charcoal)
  "catalog/out/seed-shop-charcoal.sql",          // charcoal the shop carries but has not priced (after the charcoal list, which makes the Charcoal section)
  "catalog/live/missing-items-2-2026-11-27.sql", // the Duracubes 72-cube box, as the live database gets it (run twice)
  "catalog/live/on-view-2026-11-24.sql",        // the on-view switch: samples off, shisha and foil on
  "catalog/out/descriptions.sql",               // the writer's descriptions
  "catalog/live/charcoal-section-2026-11-24.sql", // Charcoal its own section; Heat keeps foil and gets its old pieces back
  "catalog/live/samples-off-2026-11-24.sql",    // every made-up sample off (kept, never deleted); empty sections say "stock arriving soon"
  "catalog/live/unticked-off-2026-11-26.sql",   // only ticked catalogue pages on view: a tick means in the shop, nothing is ordered in
  "catalog/live/menu-order-2026-11-26.sql",     // the menu order: hookahs, shisha, charcoal, heat, then the parts
  "catalog/live/shisha-flag-2026-11-26.sql",    // every shisha row carries its pay-at-the-counter rule itself, whatever its section
  "catalog/live/shisha-tone-2026-11-26.sql",    // Shisha's own jewel, chartreuse, in place of Hoses' emerald
  "catalog/live/upscaled-photos-2026-11-27.sql", // the upscaled photo: its label off, its 1440 photo on
  "catalog/live/reverse-search-facts-2026-11-27.sql", // makers' names for 4 stand-ins, facts from the exact reverse-search rows (no-op over this seed: proves it is safe twice)
  "catalog/live/web-photos-2026-11-27.sql",     // sharper web photos of the same products: their source kept, labels off where now crisp
  "catalog/live/upscaled-photos-2-2026-11-27.sql", // one foil photo upscaled (1440 -l on, 'upscale' -> 'approved'); guarded on img, safe twice
  "catalog/live/web-sweep-2026-11-27.sql",      // sharper web photos of 6 charcoal packs and the Ace Ice Hose: source kept (private), labels off; guarded on img, safe twice
  "catalog/live/hose-drawnbag-2026-11-27.sql",   // hoses on the drawn clear bag: photo 'approved', the "Photo to be replaced" tag off (after shop-hookahs); safe twice
  "catalog/live/drive2-2026-11-28.sql",          // the Drive folder's new items: 75 hookah colours + the green Simba hose, new rows only; last, as live: the earlier hookah and hose files' sweeps drop these rows and this file's guard lines bring them back
  "catalog/live/hookah-clean-crew3-2026-11-28.sql", // crew 3's cleaned hookah photos from the standing batch, the same way (after drive2: its rows come from that file)
  "catalog/live/img-more-2026-11-28.sql",        // more photos of one item: the extra angles (products.img_more, migration 0013), guarded on img
  "catalog/live/img-more-2026-11-28.sql",        // run twice: proves it is safe twice
  "catalog/live/hookah-clean-crew1-2026-11-28.sql", // crew 1's cleaned Drive-batch hookah photos: "Photo to be replaced" off (after drive2, which resets those rows' facts; guarded on img, safe twice)
  "catalog/live/hookah-clean-c2-2026-11-28.sql", // crew 2's cleaned photos from the second batch, the same way (after drive2 and crew 1, which reset or touch those rows)
  "catalog/live/hookah-clean-c5-2026-11-28.sql", // crew 5's cleaned Drive-batch hookah photos, the same way (after drive2, which resets those rows' facts)
  "catalog/live/hookah-clean-c6-2026-11-28.sql", // crew 6's cleaned Drive-batch photos, the same way (after drive2, which resets those rows' facts)
  "catalog/live/hookah-clean-c7-2026-11-28.sql", // crew 7's cleaned Drive-batch hookah photos, the same way (after drive2, which resets those rows' facts)
  "catalog/live/hookah-clean-c8-2026-11-28.sql", // crew 8's cleaned Drive-batch photos, the same way (after drive2, crew 6 and crew 7)
  "catalog/live/hookah-clean-c9-2026-11-28.sql", // crew 9's cleaned Drive-batch hookah photos, the same way (after drive2, which resets those rows' facts)
  "catalog/live/hookah-clean-c10-2026-11-28.sql", // crew 10's cleaned Drive-batch hookah photos, the same way (after drive2 and crew 9)
  "catalog/live/hookah-clean-c11-2026-11-28.sql", // crew 11's cleaned Drive-batch photos, the same way (after drive2 and crews 8-10)
  "catalog/live/hookah-clean-c12-2026-11-28.sql", // crew 12's cleaned Drive-batch photos, the same way (after drive2 and crews 8-11)
  "catalog/live/hookah-clean-special-2026-11-28.sql", // the council special-cases lens: crew 6's held OSS-140083 and 140085, cleaned, the same way (after drive2 and the crew files)
  "catalog/live/hookah-gen-2026-11-28.sql",     // held hookah photos re-rendered by image generation on a studio background (owner's choice): "Photo to be replaced" off, the same way (after drive2 and the crew files)
  "catalog/live/batch3-2026-11-29.sql",         // the Drive folder "One stop batch 2": its items whose photo passed the audit (hookahs, a base, the Quasar bowls), new rows only (after drive2 and the clean/gen files)
  "catalog/live/batch3-2026-11-29.sql",         // run twice: proves it is safe twice
  "catalog/live/hookah-gen-b3-2026-11-29.sql",  // the same batch: listed hookahs whose photo an audited render replaced, tag off, guarded on img
  "catalog/live/hookah-gen-b3-2026-11-29.sql",  // run twice: proves it is safe twice
  "tools/fixtures/pack-mains-live-2026-11-28.sql", // test seed only: the seven packs' live main photos, so batch 2's guards apply here as live
  "catalog/live/img-more-2-2026-11-28.sql",      // batch 2: the shop's own photos of seven packs (guarded on img)
  "catalog/live/img-more-2-2026-11-28.sql",      // run twice: proves it is safe twice
  "catalog/live/pack-photos-2026-11-28.sql",     // the shop's own photos as main photos: the seven packs' stand-ins off (img_more emptied), six charcoal boxes photographed (guarded on img)
  "catalog/live/pack-photos-2026-11-28.sql",     // run twice: proves it is safe twice
  "catalog/live/pack-photos-2-2026-11-28.sql",   // two charcoal boxes get a cleaner photo of the same box (Cleopatra's glare-free second shot, Memtaz's torn lid edge retouched); guarded on img
  "catalog/live/pack-photos-2-2026-11-28.sql",   // run twice: proves it is safe twice
  "catalog/live/hose-fix-2-2026-11-28.sql",     // the light-blue Starbuzz keeps no photo: takes the withdrawn counter-shot recolour off if it comes back (no-op here)
  "catalog/live/hose-zanobia-2026-11-28.sql",    // Zanobia hoses re-drawn from the photo on the drawn bag: photo 'approved', tag off (after shop-hookahs); safe twice
  "catalog/live/hose-gen-2026-11-28.sql",        // hoses re-rendered by image generation, on the drawn bag: photo 'approved', tag off (after shop-hookahs); safe twice
  "catalog/live/pack-gen-2026-11-28.sql",        // packs and Ace accessories re-rendered by image generation: 'upscale' label off, 1440 photo on; guarded on img
  "catalog/live/pack-gen-2026-11-28.sql",        // run twice: proves it is safe twice
  "catalog/live/pack-gen2-2026-11-28.sql",       // OSS-100101 Ace Connoisseur re-rendered: 'upscale' label off, 1440 photo on; guarded on img
  "catalog/live/pack-gen2-2026-11-28.sql",       // run twice: proves it is safe twice
  "catalog/live/pack-gen3-2026-11-28.sql",       // OSS-9601, 9645, 9502 re-rendered: 1440 photo on, 'upscale' -> 'approved'; guarded on img
  "catalog/live/pack-gen3-2026-11-28.sql",       // run twice: proves it is safe twice
  "catalog/live/pack-gen4-2026-11-28.sql",       // OSS-9681, 9609, 9140, 9504: 1440 photo on where a -l exists, 'upscale' -> 'approved'; guarded on img
  "catalog/live/pack-gen4-2026-11-28.sql",       // run twice: proves it is safe twice
  "catalog/live/photos5-2026-11-28.sql",         // deploy 5: shop photos and ACCURATE renders as mains, labels off; 140033/140077 hookah-gen lines; 13 extra angles; guarded on img
  "catalog/live/photos5-2026-11-28.sql",         // run twice: proves it is safe twice
  "catalog/live/photos6-2026-11-29.sql",         // deploy 6: audited renders for 6 packs, 6 Ace rows and OSS-140072; labels off, 1440 photos on; guarded on img
  "catalog/live/photos6-2026-11-29.sql",         // run twice: proves it is safe twice
  "catalog/live/truth-fixes-2026-11-28.sql",     // the shop photos are the truth: facts read off the shop's photos (names, notes, labels, descriptions; its OSS-9116 lines superseded by drop-9116); guarded on the old values
  "catalog/live/truth-fixes-2026-11-28.sql",     // run twice: proves it is safe twice
  "catalog/live/drop-9116-2026-11-29.sql",       // OSS-9116 off the shop (owner: no 38 mm box): dropped and switched off; OSS-9508 no longer names it as its box
  "catalog/live/drop-9116-2026-11-29.sql",       // run twice: proves it is safe twice
  "catalog/live/audit2-fixes-2026-11-29.sql",    // audit 2: OSS-9126 cubes, 120 pieces; Laziz descriptions say a clear plastic jar, not a tin; guarded on the old values
  "catalog/live/audit2-fixes-2026-11-29.sql",    // run twice: proves it is safe twice
  "catalog/live/img-more-3-2026-11-29.sql",     // audit 2: six Ace bowls show the shop's cut-out as main photo (same file name), Ace's group shot as gallery; colour; guarded on img and img_more
  "catalog/live/img-more-3-2026-11-29.sql",     // run twice: proves it is safe twice
  "catalog/live/photos7-2026-11-29.sql",         // audit 2 photos: 140041/55/70 hookah-gen lines; Steamulation 140001/140004 shop photos; guarded on img and photo_ver
  "catalog/live/photos7-2026-11-29.sql",         // run twice: proves it is safe twice
  "catalog/live/allnow-2026-11-29.sql",          // every item on the site now (owner): batch 3's bowls, batch 2's held items, four Ace rows on the shop's photo, the Titanium rolls; Price TBD
  "catalog/live/allnow-2026-11-29.sql",          // run twice: proves it is safe twice
  "catalog/live/cobra-sort-2026-11-30.sql",      // the owner's cobra hookah OSS-140212 (Price TBD, confirm in shop) and five rows that tied on the live database given their own sort values (5901-5905)
  "catalog/live/cobra-sort-2026-11-30.sql",      // run twice: proves it is safe twice
  "catalog/live/missed1-2026-11-30.sql",         // the owner's Drive folder "One stop potential missed": the LT foil box (OSS-150002), Heat, Price TBD; new row only
  "catalog/live/missed1-2026-11-30.sql",         // run twice: proves it is safe twice
  "catalog/live/count-9117-2026-11-30.sql",      // OSS-9117 Sultana: the box prints '33MM x 100' (owner approved): 120 -> 100 tablets in name, note, label, count, descriptions; guarded on the old values
  "catalog/live/count-9117-2026-11-30.sql",      // run twice: proves it is safe twice
  "catalog/live/restore-9116-2026-11-30.sql",    // OSS-9116 back on the shop (owner 2026-11-30: the 38 mm box is real): undoes drop-9116; OSS-9508 names it as its box again
  "catalog/live/restore-9116-2026-11-30.sql",    // run twice: proves it is safe twice
  "catalog/live/colourwording-2026-12-03.sql",   // every colour is its own listing: "N colour options" wording out of the descriptions, guarded on the exact old text (a no-op here: descriptions.sql already has the new text; its first run is tested in test_catalog.TestColourWording)
  "catalog/live/colourwording-2026-12-03.sql",   // run twice: proves it is safe twice
  "catalog/live/batch4-2026-12-03.sql",          // the owner's Drive folder "One stop batch 4": 86 kitchen and serving pieces (OSS-160001..160086), Misc, Price TBD; new rows only
  "catalog/live/batch4-2026-12-03.sql",          // run twice: proves it is safe twice
  "catalog/live/photos-w0-2026-12-03.sql",       // photo wave W0: four priced hookahs whose photo is not 1:1 with the shop's (invented base cuts, base colour) show the drawn stand-in until reshot; guarded on the exact old img
  "catalog/live/photos-w0-2026-12-03.sql",       // run twice: proves it is safe twice
  "catalog/live/batch5-2026-12-03.sql",          // the owner's Drive folder "One stop batch 5": 80 home pieces (OSS-170001..170080), Misc, Price TBD; new rows only
  "catalog/live/batch5-2026-12-03.sql",          // run twice: proves it is safe twice
  "catalog/live/photos-w1-2026-12-03.sql",       // photo wave W1: OSS-140032 cut out of its shop photo (no full tile), OSS-140024's glass re-cut in the shop photo's colour (its img back if W0 cleared it); must seed after photos-w0
  "catalog/live/photos-w1-2026-12-03.sql",       // run twice: proves it is safe twice
  "catalog/live/batch5b-2026-12-03.sql",         // owner's answers on batch 5: the decorative sword listed (OSS-170081, Price TBD); OSS-170013 sized 31 L, 38 cm from its model code
  "catalog/live/batch5b-2026-12-03.sql",         // run twice: proves it is safe twice
  "catalog/live/photo-ok-2026-12-03.sql",        // photo approval baseline (migration 0014): what was priced before 2026-12-03's price entry stays on theonestopshop.ca
  "catalog/live/photo-ok-2026-12-03.sql",        // run twice: proves it is safe twice
  "catalog/live/photo-ok-w2-2026-12-03.sql",     // photo wave W2: 50 priced items whose photo is a cut-out of the shop's own photo get photo_ok = 1 (guarded on sku, img, photo_ok; needs migration 0014)
  "catalog/live/photo-ok-w2-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/photo-ok-w4-2026-12-03.sql",     // photo wave W4: 38 priced items on the shop's own cut-out (or Ace's image of the exact model) get photo_ok = 1; guarded on sku+img
  "catalog/live/photo-ok-w4-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/photo-ok-w3-2026-12-03.sql",     // photo wave W3: 170007 sticker filled from its own wood grain, 110021 insert windows kept (acc-p63 pin in suppliers/ace-acc/upscaled.json updated); photo_ok = 1
  "catalog/live/photo-ok-w3-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/batch4-colognes-2026-12-03.sql", // the owner's updated "One stop batch 4" folder: its colognes (OSS-160087 on), Cologne, Price TBD, each on the listing photo the owner picked; new rows only
  "catalog/live/batch4-colognes-2026-12-03.sql", // run twice: proves it is safe twice
  "catalog/live/photo-ok-c1-2026-12-03.sql",     // cologne photo wave C1: 45 batch 4 colognes whose photo passed review get photo_ok = 1 (still Price TBD; live once priced); guarded on sku+img
  "catalog/live/photo-ok-c1-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/photo-ok-w5-2026-12-03.sql",     // photo wave W5: OSS-170027 footed glass mug on its new cut-out (sticker and box flecks removed); photo_ok = 1
  "catalog/live/photo-ok-w5-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/photo-ok-o1-2026-12-03.sql",     // photo wave O1: 28 older priced items whose photo passed review (2 new photo files); photo_ok = 1
  "catalog/live/photo-ok-o1-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/photo-ok-c2-2026-12-03.sql",     // cologne photo wave C2: 46 batch 4 colognes on a clean re-cut of their listing photo (new photo files); photo_ok = 1
  "catalog/live/photo-ok-c2-2026-12-03.sql",     // run twice: proves it is safe twice
  "catalog/live/photo-pending-bs-2026-12-04.sql", // owner rule 2026-12-04, brand hang tags come off: OSS-160256 back to pending
  "catalog/live/photo-pending-bs-2026-12-04.sql", // run twice: proves it is safe twice
  "catalog/live/dupes-2026-12-04.sql",           // three duplicate listings (batch 4, unpriced, renamed REMOVE by the shop) retired and merged into the listing they duplicate; old addresses redirect while the keeper shows; never price or stock
  "catalog/live/dupes-2026-12-04.sql",           // run twice: proves it is safe twice
  "catalog/live/batch6-2026-12-03.sql",          // the owner's Drive folder "One stop Batch 6": 44 bowls (Bowls) and 13 colognes (Cologne), OSS-180001..180057, Price TBD; new rows only
  "catalog/live/batch6-2026-12-03.sql",          // run twice: proves it is safe twice
  "catalog/live/batch4-colognes2-2026-12-04.sql", // five more batch 4 colognes (link shares added 2026-12-03 22:16-22:20 UTC): 20 ml OUD COLLECTION pocket sprays, OSS-160295..160299, Price TBD; new rows only
  "catalog/live/batch4-colognes2-2026-12-04.sql", // run twice: proves it is safe twice
  "catalog/live/batch5c-2026-12-04.sql",          // the third filigree box of batch 5 (owner 2026-12-04: three boxes, not angles of one): OSS-170082, Price TBD, off; new row only
  "catalog/live/batch5c-2026-12-04.sql",          // run twice: proves it is safe twice
  "catalog/live/gallery-2026-12-04.sql",          // gallery wave 1: the shop's extra angles as img_more on live items (Gemini edit B, reviewed); img_more only, guarded on sku+img+empty img_more
  "catalog/live/gallery-2026-12-04.sql",          // run twice: proves it is safe twice
  "catalog/live/nophoto-2026-12-04.sql",          // live gate: 6 baseline items with no photo held off live (photo_ok 0); guarded on img still empty
  "catalog/live/nophoto-2026-12-04.sql",          // run twice: proves it is safe twice
  "catalog/live/photo-ok-n1-2026-12-06.sql",      // photo wave N1: 5 colognes and 3 serving trays on the Gemini edit method (new photo files), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n1-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n2-2026-12-06.sql",      // photo wave N2: 32 hookah bowls and 4 colognes on the Gemini edit method (new photo files), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n2-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n3-2026-12-06.sql",      // photo wave N3: 27 trays, wall items, kettles and colognes on the Gemini edit method (new photo files), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n3-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n4-2026-12-06.sql",      // photo wave N4: 12 hookah bowls and a boxed tea set on the Gemini edit method (new photo files), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n4-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n5-2026-12-06.sql",      // photo wave N5: 8 items (8 colognes), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n5-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n6-2026-12-06.sql",      // photo wave N6: 11 items (standing hookahs, solid cut), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n6-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n7-2026-12-06.sql",      // photo wave N7: 7 items (clear-glass hookahs), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n7-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n8-2026-12-06.sql",      // photo wave N8: 24 items (colognes, glass tea and serving pieces, 2 clear-glass hookahs; atelier framing rule), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n8-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n9-2026-12-06.sql",      // photo wave N9: 11 items (home goods: fruit stands, spice and soup sets, kettle, jug, tea flask, tray, cake moulds, cooker, clock), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n9-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n10-2026-12-06.sql",      // photo wave N10: 28 items (colognes, home goods, hookahs and spoon sets), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n10-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n11-2026-12-06.sql",      // photo wave N11: 18 items (colognes, home goods, wall art, mirrors, glass cups), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n11-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n12-2026-12-06.sql",      // photo wave N12: 123 items (older catalogue photos reviewed as-is, colognes, glass cups), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n12-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n13-2026-12-06.sql",      // photo wave N13: 19 items (older catalogue photos redone in Gemini, glass hookahs, colognes, pressure cooker), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n13-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n14-2026-12-06.sql",      // photo wave N14: 14 items (trays, hookahs, mirrors, clock, mugs, teapot set, colognes), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n14-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n15-2026-12-06.sql",      // photo wave N15: 1 item (Dream Girl), passed by both reviewers; photo_ok = 1, guarded on sku+img+active+listed
  "catalog/live/photo-ok-n15-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n16-2026-12-06.sql",      // photo wave N16: 6 items (two hookahs, Vulcan Sable, Oud Al Saqr, Yujing cups, Blinkmax mugs), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n16-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n17-2026-12-06.sql",      // photo wave N17: 5 items (teapot and serving-tray sets), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n17-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n18-2026-12-06.sql",      // photo wave N18: 2 items (kettle, Glasstar bowl set box), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n18-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n19-2026-12-06.sql",      // photo wave N19: 2 items (Deli glass mug set, MYA ribbed bowl), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n19-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n20-2026-12-06.sql",      // photo wave N20: 8 items (Pameer cutlery sets), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n20-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n21-2026-12-06.sql",      // photo wave N21: 7 items (Recuts, studio mirrors, completed set), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n21-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n22-2026-12-06.sql",      // photo wave N22: 2 items (2 hookah bowls), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n22-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n23-2026-12-06.sql",      // photo wave N23: 1 items (1 glass-base hookah (red fluted)), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n23-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n24-2026-12-06.sql",      // photo wave N24: 3 items (3 fluted hookahs with the shop's floor mat removed (red, blue, lime)), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n24-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n25-2026-12-06.sql",      // photo wave N25: 2 items (Photos: wave N25, 2 camel hookahs with clear glass bases), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n25-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n26-2026-12-06.sql",      // photo wave N26: 6 items (Photos: wave N26, 6 items: cologne, 2 glass sets, bakeware, side table, glass bowl), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n26-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n27-2026-12-06.sql",      // photo wave N27: 7 items (7 hookahs: brushed-steel, Smokah crackle glass, ACE green, blue, yellow, purple and pink, copper), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n27-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n28-2026-12-06.sql",      // photo wave N28: 14 items (14 priced hookahs, site photos reviewed as-is), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n28-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n29-2026-12-06.sql",      // photo wave N29: 18 items (16 hookahs and cups, a teapot box, a serving tray set, a relief wall art), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n29-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n30-2026-12-06.sql",      // photo wave N30: 16 items (15 glass and acrylic hookahs and cups, a rhinestone wall clock), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n30-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n31-2026-12-06.sql",      // photo wave N31: 6 items (3 glass hookahs, a carved mirror, two mirror-bordered relief wall arts), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n31-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n32-2026-12-06.sql",      // photo wave N32: 2 items (crucifix relief redo (perspective, glitter, wounds) and Holy Family ornament colour), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n32-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n33-2026-12-06.sql",      // photo wave N33: 1 items (Hookah No. 76 on a fresh Gemini edit, mat and MOZE print removed from the glass), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n33-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n34-2026-12-06.sql",      // photo wave N34: 1 items (Last Supper relief rebuilt from the full-size shop original, glare and reflections removed), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n34-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n35-2026-12-06.sql",      // photo wave N35: 1 items (Steamulation Pro X II: shop mat letters and triangles removed from the logo window), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n35-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n36-2026-12-06.sql",      // photo wave N36: 2 items (Steamulation base edge refit to the shop disc; lion hookah table veins and glow removed from the glass), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n36-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n37-2026-12-06.sql",      // photo wave N37: 1 items (Steamulation Pro X II: bottom strip of the logo window reads as clear glass), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n37-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n38-2026-12-06.sql",      // photo wave N38: 3 items (Steamulation Mini gold and white, Mr. Ed's big boss pro: shop mat removed, clear glass shows no shop wall), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n38-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n39-2026-12-06.sql",      // photo wave N39: 19 items (19 colognes from the shop's link images), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n39-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n40-2026-12-06.sql",      // photo wave N40: 4 items (4 colognes from the shop's link images), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n40-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/photo-ok-n41-2026-12-06.sql",      // photo wave N41: 1 items (100262 tray emblem slots see-through), passed by both reviewers; photo_ok = 1, guarded on sku+img
  "catalog/live/photo-ok-n41-2026-12-06.sql",      // run twice: proves it is safe twice
  "catalog/live/batch7-2026-12-13.sql",           // the owner's Drive upload "One stop everything" (2026-12-12): 14 bukhoor boxes, 8 incense burners, 3 saucepans, 3 pots (Misc), OSS-190001..190028, Price TBD; new rows only
  "catalog/live/batch7-2026-12-13.sql",           // run twice: proves it is safe twice
  "catalog/live/cologne-ml-2026-12-16.sql",       // 158 colognes' printed size ("..., 35 ml") into details.ml, only where ml is missing; nothing else touched
  "catalog/live/cologne-ml-2026-12-16.sql",       // run twice: proves it is safe twice
];
export const seedPath = f => fileURLToPath(new URL(f, STORE));

// Every distinct product SKU the seed files insert (INSERT and INSERT OR IGNORE alike).
export function seededSkus() {
  const out = new Set();
  for (const f of SEED_FILES) {
    const p = seedPath(f);
    if (!existsSync(p)) throw new Error(`seed file missing: ${f} (generate it with store/tools/catalog/catalog.py)`);
    for (const m of readFileSync(p, "utf8").matchAll(/INTO products \([^)]*\) VALUES \('(OSS-\d+)'/g)) out.add(m[1]);
  }
  return out;
}
export const seededProductCount = () => seededSkus().size;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) for (const f of SEED_FILES) console.log(seedPath(f));
