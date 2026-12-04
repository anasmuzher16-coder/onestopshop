-- names-2026-12-04.sql: the One Stop Shop naming system (owner, 2026-12-04: "we need to work on the naming scheme of the
-- products, leave the hookahs alone but other products need better naming"; "make sure to try to say brand names as well").
-- Rules and patterns: C:\dev\oss-work\naming\SYSTEM.md. Every row, its fact sources and flags: PROPOSED.csv beside it.
-- Written by store/tools/catalog/live_names.py. 436 renames. Not written: 6 trademark holds, the rows already
-- right, and the rows the shop marked REMOVE / Not found. No hookah is touched.
-- WAITING FOR THE OWNER: he approves the phone samples (oss-work/naming/phone-samples.jpg) before this runs.
-- Names only: never a price, stock, note, description, photo or on/off switch. Each UPDATE holds only on its SKU and only
-- while the name is still exactly the one in the 2026-12-04 D1 dump, so a name the shop changed since (open edit) stands.
-- One audit_log row per rename (actor 'naming', action 'product.name'), written only when the UPDATE will apply.
-- Safe to run twice: a second run changes nothing. The SELECT at the end lists each SKU still on its old name.
-- Note: the catalog source modules (tools/catalog/src_*.py) still hold the old names; a rebuild of catalog/out does not
-- touch live D1, but carry these names into the sources before the next full reseed.
--
-- Rollback (unguarded beyond the new name: run only to undo this file):
--   UPDATE products SET name = 'HMD Tray Y03' WHERE sku = 'OSS-110002' AND name = 'Hookah Heat Management Tray Y03';
--   UPDATE products SET name = 'HMD Tray Y05' WHERE sku = 'OSS-110003' AND name = 'Hookah Heat Management Tray Y05';
--   UPDATE products SET name = 'Spider HMD' WHERE sku = 'OSS-110004' AND name = 'Spider Hookah Heat Management Device';
--   UPDATE products SET name = 'Frankfurt Classic HMD' WHERE sku = 'OSS-110005' AND name = 'Frankfurt Classic Hookah Heat Management Device';
--   UPDATE products SET name = 'Big HMD 07' WHERE sku = 'OSS-110009' AND name = 'Hookah Heat Management Device 07, large';
--   UPDATE products SET name = 'HMD King' WHERE sku = 'OSS-110010' AND name = 'King Hookah Heat Management Device';
--   UPDATE products SET name = 'Ice Hose' WHERE sku = 'OSS-110011' AND name = 'Ice Hookah Hose';
--   UPDATE products SET name = 'Black Charcoal Holder' WHERE sku = 'OSS-110012' AND name = 'Hookah Charcoal Holder, closed basket';
--   UPDATE products SET name = 'Charcoal Holder' WHERE sku = 'OSS-110013' AND name = 'Hookah Charcoal Holder, wire frame';
--   UPDATE products SET name = 'Charcoal Burner Turbo' WHERE sku = 'OSS-110014' AND name = 'Turbo Hookah Charcoal Burner';
--   UPDATE products SET name = 'Charcoal Burner, Big' WHERE sku = 'OSS-110015' AND name = 'Hookah Charcoal Burner, large';
--   UPDATE products SET name = 'Flat Rope Bowl' WHERE sku = 'OSS-110016' AND name = 'Rope-Wrapped Hookah Bowl, flat top';
--   UPDATE products SET name = 'Rope Bowl' WHERE sku = 'OSS-110017' AND name = 'Rope-Wrapped Hookah Bowl';
--   UPDATE products SET name = 'Bowl 3' WHERE sku = 'OSS-110018' AND name = 'Hookah Bowl No. 3';
--   UPDATE products SET name = 'Bowl C-07' WHERE sku = 'OSS-110019' AND name = 'Hookah Bowl C-07';
--   UPDATE products SET name = 'D-61 Bowl' WHERE sku = 'OSS-110020' AND name = 'Hookah Bowl D-61';
--   UPDATE products SET name = 'Silicone Bowl' WHERE sku = 'OSS-110021' AND name = 'Silicone Hookah Bowl';
--   UPDATE products SET name = 'Ice Cream Bowl' WHERE sku = 'OSS-110022' AND name = 'Ice Cream Cone Hookah Bowl';
--   UPDATE products SET name = 'Mouthpiece' WHERE sku = 'OSS-110023' AND name = 'Hookah Mouthpiece';
--   UPDATE products SET name = 'Bowl Rubber' WHERE sku = 'OSS-110025' AND name = 'Hookah Bowl Grommet';
--   UPDATE products SET name = 'Hose Rubber' WHERE sku = 'OSS-110026' AND name = 'Hookah Hose Grommet';
--   UPDATE products SET name = 'Hose Spring' WHERE sku = 'OSS-110027' AND name = 'Hookah Hose Spring';
--   UPDATE products SET name = 'Two-Hose Connector' WHERE sku = 'OSS-110028' AND name = 'Two-Hose Hookah Connector';
--   UPDATE products SET name = 'Replacement Glass Bowl' WHERE sku = 'OSS-110029' AND name = 'Replacement Glass Hookah Bowl';
--   UPDATE products SET name = 'Replacement Screen' WHERE sku = 'OSS-110030' AND name = 'Replacement Hookah Screen';
--   UPDATE products SET name = 'Stem Brush, Long' WHERE sku = 'OSS-110031' AND name = 'Hookah Stem Brush, long';
--   UPDATE products SET name = 'Stem Brushes, Short' WHERE sku = 'OSS-110032' AND name = 'Hookah Stem Brushes, short';
--   UPDATE products SET name = 'Charcoal Tongs No. 83' WHERE sku = 'OSS-110033' AND name = 'Hookah Charcoal Tongs No. 83';
--   UPDATE products SET name = 'Charcoal Tongs No. 84' WHERE sku = 'OSS-110034' AND name = 'Hookah Charcoal Tongs No. 84';
--   UPDATE products SET name = 'Clear Glass Base' WHERE sku = 'OSS-110035' AND name = 'Glass Hookah Base';
--   UPDATE products SET name = 'Clear Black Glass Base' WHERE sku = 'OSS-110036' AND name = 'Glass Hookah Base';
--   UPDATE products SET name = 'Crystal Drip Glass Base' WHERE sku = 'OSS-110037' AND name = 'Crystal Drip Glass Hookah Base, diamond cut';
--   UPDATE products SET name = 'Crystal Drip Glass Base, Clear Black' WHERE sku = 'OSS-110038' AND name = 'Crystal Drip Glass Hookah Base, shard cut';
--   UPDATE products SET name = 'Glass Base without Lid (L)' WHERE sku = 'OSS-110039' AND name = 'Glass Hookah Base without Lid, large';
--   UPDATE products SET name = 'Aljomeyra Disposable Hose' WHERE sku = 'OSS-120001' AND name = 'Aljomeyra Disposable Hookah Hose, 174 cm';
--   UPDATE products SET name = 'No-name Disposable Hose' WHERE sku = 'OSS-120002' AND name = 'Disposable Hookah Hose, 71 in';
--   UPDATE products SET name = 'Khalil Maamoon Disposable Hose' WHERE sku = 'OSS-120003' AND name = 'Khalil Maamoon Disposable Hookah Hose, 61 in';
--   UPDATE products SET name = 'Alwan Disposable Hose' WHERE sku = 'OSS-120004' AND name = 'Alwan Disposable Hookah Hose, 61 in';
--   UPDATE products SET name = 'No-name hose with end and mouthpiece attachments' WHERE sku = 'OSS-120005' AND name = 'Hookah Hose with Mouthpiece and End Attachments, 67 in';
--   UPDATE products SET name = 'Super Al Ameer Disposable Hose' WHERE sku = 'OSS-120006' AND name = 'Super Al Ameer Disposable Hookah Hose, 67 in';
--   UPDATE products SET name = 'Starbuzz Fabric Disposable Hose' WHERE sku = 'OSS-120007' AND name = 'Starbuzz Fabric Disposable Hookah Hose, 66.5 in';
--   UPDATE products SET name = 'Simba Disposable Hose' WHERE sku = 'OSS-120008' AND name = 'Simba Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Simba Disposable Hose' WHERE sku = 'OSS-120009' AND name = 'Simba Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Crown Disposable Hose' WHERE sku = 'OSS-120010' AND name = 'Crown Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Platinum Disposable Hose' WHERE sku = 'OSS-120011' AND name = 'Platinum Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Platinum Disposable Hose' WHERE sku = 'OSS-120012' AND name = 'Platinum Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Platinum Disposable Hose' WHERE sku = 'OSS-120013' AND name = 'Platinum Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Crystal Disposable Hose' WHERE sku = 'OSS-120014' AND name = 'Crystal Disposable Hookah Hose, 69.5 in';
--   UPDATE products SET name = 'Zanobia Premium Ice Hose' WHERE sku = 'OSS-120015' AND name = 'Zanobia Premium Ice Hookah Hose, 72 in';
--   UPDATE products SET name = 'Zanobia Premium Ice Hose' WHERE sku = 'OSS-120016' AND name = 'Zanobia Premium Ice Hookah Hose, 72 in';
--   UPDATE products SET name = 'Zanobia Disposable Hose' WHERE sku = 'OSS-120017' AND name = 'Zanobia Disposable Hookah Hose, 63 in';
--   UPDATE products SET name = 'Zanobia Disposable Hose' WHERE sku = 'OSS-120018' AND name = 'Zanobia Disposable Hookah Hose, 63 in';
--   UPDATE products SET name = 'Zanobia Disposable Hose' WHERE sku = 'OSS-120019' AND name = 'Zanobia Disposable Hookah Hose, 63 in';
--   UPDATE products SET name = 'Babylon Disposable Ice Hose' WHERE sku = 'OSS-120020' AND name = 'Babylon Disposable Ice Hookah Hose, 77 in';
--   UPDATE products SET name = 'Starbuzz Ribbed Hose' WHERE sku = 'OSS-120021' AND name = 'Starbuzz Ribbed Hookah Hose, 76.5 in';
--   UPDATE products SET name = 'Starbuzz Ribbed Hose' WHERE sku = 'OSS-120022' AND name = 'Starbuzz Ribbed Hookah Hose, 76.5 in';
--   UPDATE products SET name = 'Starbuzz Ribbed Hose' WHERE sku = 'OSS-120023' AND name = 'Starbuzz Ribbed Hookah Hose, 76.5 in';
--   UPDATE products SET name = 'Starbuzz Ribbed Hose' WHERE sku = 'OSS-120024' AND name = 'Starbuzz Ribbed Hookah Hose, 76.5 in';
--   UPDATE products SET name = 'Al Ataa Disposable Hose' WHERE sku = 'OSS-120025' AND name = 'Alataa Disposable Hookah Hose';
--   UPDATE products SET name = 'Zanobia Washable Hose' WHERE sku = 'OSS-120026' AND name = 'Zanobia Washable Hookah Hose';
--   UPDATE products SET name = 'Zanobia Washable Hose' WHERE sku = 'OSS-120027' AND name = 'Zanobia Washable Hookah Hose';
--   UPDATE products SET name = 'Sager Washable Hose' WHERE sku = 'OSS-120028' AND name = 'Sager Washable Hookah Hose';
--   UPDATE products SET name = 'Zanobia Hose' WHERE sku = 'OSS-120029' AND name = 'Zanobia Hookah Hose';
--   UPDATE products SET name = 'Royal Disposable Hose' WHERE sku = 'OSS-120030' AND name = 'Royal Disposable Hookah Hose';
--   UPDATE products SET name = 'Hookah Hose, Blue' WHERE sku = 'OSS-120031' AND name = 'Hookah Hose';
--   UPDATE products SET name = 'Starbuzz Ribbed Hose' WHERE sku = 'OSS-120032' AND name = 'Starbuzz Ribbed Hookah Hose, 76.5 in';
--   UPDATE products SET name = 'Simba Disposable Hose' WHERE sku = 'OSS-120033' AND name = 'Simba Disposable Hookah Hose, 60.5 in';
--   UPDATE products SET name = 'Oblako Bowl' WHERE sku = 'OSS-130001' AND name = 'Oblako Phunnel Bowl';
--   UPDATE products SET name = 'Oblako Bowl' WHERE sku = 'OSS-130002' AND name = 'Oblako Phunnel Bowl';
--   UPDATE products SET name = 'Oblako Bowl' WHERE sku = 'OSS-130003' AND name = 'Oblako Phunnel Bowl';
--   UPDATE products SET name = 'Oblako Bowl' WHERE sku = 'OSS-130004' AND name = 'Oblako Phunnel Bowl';
--   UPDATE products SET name = 'Oblako Bowl' WHERE sku = 'OSS-130005' AND name = 'Oblako Phunnel Bowl';
--   UPDATE products SET name = 'VON Funnel Bowl' WHERE sku = 'OSS-130006' AND name = 'VON Phunnel Bowl';
--   UPDATE products SET name = 'VON Funnel Bowl' WHERE sku = 'OSS-130007' AND name = 'VON Phunnel Bowl';
--   UPDATE products SET name = 'VON Funnel Bowl' WHERE sku = 'OSS-130008' AND name = 'VON Phunnel Bowl';
--   UPDATE products SET name = 'VON Funnel Bowl' WHERE sku = 'OSS-130009' AND name = 'VON Phunnel Bowl';
--   UPDATE products SET name = 'VON Funnel Bowl' WHERE sku = 'OSS-130010' AND name = 'VON Phunnel Bowl';
--   UPDATE products SET name = 'VON Short Bowl' WHERE sku = 'OSS-130011' AND name = 'VON Short Hookah Bowl';
--   UPDATE products SET name = 'VON Short Bowl' WHERE sku = 'OSS-130012' AND name = 'VON Short Hookah Bowl';
--   UPDATE products SET name = 'VON Ribbed Bowl' WHERE sku = 'OSS-130013' AND name = 'VON Ribbed Hookah Bowl';
--   UPDATE products SET name = 'VON Speckled Bowl' WHERE sku = 'OSS-130014' AND name = 'VON Speckled Hookah Bowl';
--   UPDATE products SET name = 'TAS Bowl' WHERE sku = 'OSS-130015' AND name = 'TAS Hookah Bowl';
--   UPDATE products SET name = 'TAS Bowl' WHERE sku = 'OSS-130016' AND name = 'TAS Hookah Bowl';
--   UPDATE products SET name = 'TAS Bowl' WHERE sku = 'OSS-130017' AND name = 'TAS Hookah Bowl';
--   UPDATE products SET name = 'Yahya Bowl' WHERE sku = 'OSS-130018' AND name = 'Yahya Hookah Bowl';
--   UPDATE products SET name = 'Yahya Bowl' WHERE sku = 'OSS-130019' AND name = 'Yahya Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Bowl' WHERE sku = 'OSS-130020' AND name = 'Zanobia Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Bowl' WHERE sku = 'OSS-130021' AND name = 'Zanobia Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Bowl' WHERE sku = 'OSS-130022' AND name = 'Zanobia Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Bowl' WHERE sku = 'OSS-130023' AND name = 'Zanobia Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Multi-hole Bowl' WHERE sku = 'OSS-130024' AND name = 'Zanobia Egyptian Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Multi-hole Bowl' WHERE sku = 'OSS-130025' AND name = 'Zanobia Egyptian Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Multi-hole Bowl' WHERE sku = 'OSS-130026' AND name = 'Zanobia Egyptian Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Multi-hole Bowl' WHERE sku = 'OSS-130027' AND name = 'Zanobia Egyptian Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Zanobia Star Bowl' WHERE sku = 'OSS-130028' AND name = 'Zanobia Star Hookah Bowl';
--   UPDATE products SET name = 'Hexagon Bowl' WHERE sku = 'OSS-130029' AND name = 'Hexagon Hookah Bowl';
--   UPDATE products SET name = 'Hexagon Bowl' WHERE sku = 'OSS-130030' AND name = 'Hexagon Hookah Bowl';
--   UPDATE products SET name = 'Two-tone Funnel Bowl' WHERE sku = 'OSS-130031' AND name = 'Glazed Phunnel Bowl, clay stem';
--   UPDATE products SET name = 'Two-tone Funnel Bowl' WHERE sku = 'OSS-130032' AND name = 'Glazed Phunnel Bowl, clay stem';
--   UPDATE products SET name = 'Two-tone Funnel Bowl' WHERE sku = 'OSS-130033' AND name = 'Glazed Phunnel Bowl, clay stem';
--   UPDATE products SET name = 'Speckled Funnel Bowl' WHERE sku = 'OSS-130034' AND name = 'Speckled Phunnel Bowl, waisted stem';
--   UPDATE products SET name = 'Hexagon-stem Funnel Bowl' WHERE sku = 'OSS-130035' AND name = 'Phunnel Bowl, hexagon stem';
--   UPDATE products SET name = 'Glazed Multi-hole Bowl' WHERE sku = 'OSS-130036' AND name = 'Glazed Egyptian Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Glazed Multi-hole Bowl' WHERE sku = 'OSS-130037' AND name = 'Glazed Egyptian Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Matte Clay Bowl' WHERE sku = 'OSS-130038' AND name = 'Matte Clay Hookah Bowl';
--   UPDATE products SET name = 'Matte Clay Bowl' WHERE sku = 'OSS-130039' AND name = 'Matte Clay Hookah Bowl';
--   UPDATE products SET name = 'Horned Head Bowl with Glass Top' WHERE sku = 'OSS-130040' AND name = 'Horned Head Hookah Bowl with Glass Top';
--   UPDATE products SET name = 'Horned Head Bowl with Glass Top' WHERE sku = 'OSS-130041' AND name = 'Horned Head Hookah Bowl with Glass Top';
--   UPDATE products SET name = 'Horned Head Bowl with Glass Top' WHERE sku = 'OSS-130042' AND name = 'Horned Head Hookah Bowl with Glass Top';
--   UPDATE products SET name = 'Horned Head Bowl with Glass Top' WHERE sku = 'OSS-130043' AND name = 'Horned Head Hookah Bowl with Glass Top';
--   UPDATE products SET name = 'Glass Bowl on Silicone Base' WHERE sku = 'OSS-130044' AND name = 'Glass Hookah Bowl on Silicone Base';
--   UPDATE products SET name = 'Glass Bowl on Silicone Base' WHERE sku = 'OSS-130045' AND name = 'Glass Hookah Bowl on Silicone Base';
--   UPDATE products SET name = 'Glass Bowl on Silicone Base' WHERE sku = 'OSS-130046' AND name = 'Glass Hookah Bowl on Silicone Base';
--   UPDATE products SET name = 'Glass Bowl on Painted Base' WHERE sku = 'OSS-130047' AND name = 'Glass Hookah Bowl on Painted Base';
--   UPDATE products SET name = 'Silicone Bowl with Clay Insert' WHERE sku = 'OSS-130048' AND name = 'Silicone Hookah Bowl with Clay Insert';
--   UPDATE products SET name = 'Silicone Bowl with Clay Insert' WHERE sku = 'OSS-130049' AND name = 'Silicone Hookah Bowl with Clay Insert';
--   UPDATE products SET name = 'Silicone Bowl with Clay Insert' WHERE sku = 'OSS-130050' AND name = 'Silicone Hookah Bowl with Clay Insert';
--   UPDATE products SET name = 'Glazed Flower Bowl' WHERE sku = 'OSS-130051' AND name = 'Glazed Flower Hookah Bowl';
--   UPDATE products SET name = 'Glazed Flower Bowl' WHERE sku = 'OSS-130052' AND name = 'Glazed Flower Hookah Bowl';
--   UPDATE products SET name = 'Glazed Flower Bowl' WHERE sku = 'OSS-130053' AND name = 'Glazed Flower Hookah Bowl';
--   UPDATE products SET name = 'Glazed Flower Bowl' WHERE sku = 'OSS-130054' AND name = 'Glazed Flower Hookah Bowl';
--   UPDATE products SET name = 'Glazed Tiered Bowl' WHERE sku = 'OSS-130055' AND name = 'Glazed Tiered Hookah Bowl';
--   UPDATE products SET name = 'Glazed Tiered Bowl' WHERE sku = 'OSS-130056' AND name = 'Glazed Tiered Hookah Bowl';
--   UPDATE products SET name = 'Glazed Tiered Bowl' WHERE sku = 'OSS-130057' AND name = 'Glazed Tiered Hookah Bowl';
--   UPDATE products SET name = 'Glazed Tiered Bowl' WHERE sku = 'OSS-130058' AND name = 'Glazed Tiered Hookah Bowl';
--   UPDATE products SET name = 'Faceted Bowl' WHERE sku = 'OSS-130059' AND name = 'Faceted Hookah Bowl';
--   UPDATE products SET name = 'Metallic-rim Bowl' WHERE sku = 'OSS-130060' AND name = 'Metallic-Rim Hookah Bowl';
--   UPDATE products SET name = 'Metallic-rim Bowl' WHERE sku = 'OSS-130061' AND name = 'Metallic-Rim Hookah Bowl';
--   UPDATE products SET name = 'Carved Face Bowl' WHERE sku = 'OSS-130062' AND name = 'Carved Face Hookah Bowl';
--   UPDATE products SET name = 'Pirate Head Bowl' WHERE sku = 'OSS-130063' AND name = 'Pirate Head Hookah Bowl';
--   UPDATE products SET name = 'Glass Bowl with Screen' WHERE sku = 'OSS-130064' AND name = 'Glass Hookah Bowl with Screen';
--   UPDATE products SET name = 'Silicone Bowl with Metal Insert' WHERE sku = 'OSS-130065' AND name = 'Silicone Hookah Bowl with Metal Insert';
--   UPDATE products SET name = 'Quasar Bowl with Heat Management Device' WHERE sku = 'OSS-130066' AND name = 'Quasar Hookah Bowl with Heat Management Device';
--   UPDATE products SET name = 'Quasar Bowl with Heat Management Device' WHERE sku = 'OSS-130067' AND name = 'Quasar Hookah Bowl with Heat Management Device';
--   UPDATE products SET name = 'Small Glazed Funnel Bowl' WHERE sku = 'OSS-130068' AND name = 'Small Glazed Phunnel Bowl';
--   UPDATE products SET name = 'Small Glazed Funnel Bowl' WHERE sku = 'OSS-130069' AND name = 'Small Glazed Phunnel Bowl';
--   UPDATE products SET name = 'Glazed Bowl, stacked bulb stem' WHERE sku = 'OSS-130071' AND name = 'Glazed Hookah Bowl, stacked bulb stem';
--   UPDATE products SET name = 'Glazed Cup Bowl, bulb foot' WHERE sku = 'OSS-130072' AND name = 'Glazed Cup Hookah Bowl, bulb foot';
--   UPDATE products SET name = 'Clay Funnel Bowl, small' WHERE sku = 'OSS-130073' AND name = 'Clay Multi-Hole Hookah Bowl, small';
--   UPDATE products SET name = 'Glazed Cup Bowl, waisted foot' WHERE sku = 'OSS-130074' AND name = 'Glazed Cup Hookah Bowl, waisted foot';
--   UPDATE products SET name = 'Clay Bowl, ringed stem' WHERE sku = 'OSS-130075' AND name = 'Clay Hookah Bowl, ringed stem';
--   UPDATE products SET name = 'Two-tone Glazed Bowl, ringed stem' WHERE sku = 'OSS-130077' AND name = 'Glazed Hookah Bowl, ringed stem, unglazed inside';
--   UPDATE products SET name = 'Clay Funnel Bowl, wide rim' WHERE sku = 'OSS-130078' AND name = 'Clay Multi-Hole Hookah Bowl, wide rim';
--   UPDATE products SET name = 'Metallic-rim Bowl, textured vase stem' WHERE sku = 'OSS-130079' AND name = 'Metallic-Rim Hookah Bowl, textured vase stem';
--   UPDATE products SET name = 'Metallic-rim Bowl, textured vase stem' WHERE sku = 'OSS-130080' AND name = 'Metallic-Rim Hookah Bowl, textured vase stem';
--   UPDATE products SET name = 'MYA Bowl, ribbed top' WHERE sku = 'OSS-130081' AND name = 'MYA Hookah Bowl, ribbed top';
--   UPDATE products SET name = 'Matte Black Bowl, banded foot' WHERE sku = 'OSS-130083' AND name = 'Matte Hookah Bowl, banded foot';
--   UPDATE products SET name = 'Glazed Bowl, stacked stem' WHERE sku = 'OSS-130085' AND name = 'Glazed Hookah Bowl, stacked stem';
--   UPDATE products SET name = 'Small Glazed Funnel Bowl' WHERE sku = 'OSS-130086' AND name = 'Small Glazed Phunnel Bowl';
--   UPDATE products SET name = 'Clay Bowl, dimpled egg shape' WHERE sku = 'OSS-130088' AND name = 'Clay Hookah Bowl, dimpled egg shape';
--   UPDATE products SET name = 'Clay Bowl, flared rim' WHERE sku = 'OSS-130089' AND name = 'Clay Hookah Bowl, flared rim';
--   UPDATE products SET name = 'Glazed Bowl, ringed stem' WHERE sku = 'OSS-130091' AND name = 'Glazed Hookah Bowl, ringed stem';
--   UPDATE products SET name = 'Glazed Bowl, cream rim' WHERE sku = 'OSS-130092' AND name = 'Glazed Hookah Bowl, banded rim';
--   UPDATE products SET name = 'MYA Bowl, straight stem' WHERE sku = 'OSS-130093' AND name = 'MYA Hookah Bowl, straight stem';
--   UPDATE products SET name = 'Matte Black Bowl, glossy inside' WHERE sku = 'OSS-130094' AND name = 'Matte Hookah Bowl, glazed inside';
--   UPDATE products SET name = 'Clay Bowl, patterned stem' WHERE sku = 'OSS-130095' AND name = 'Clay Hookah Bowl, patterned stem';
--   UPDATE products SET name = 'Clay Bowl, helmet-shaped base' WHERE sku = 'OSS-130096' AND name = 'Clay Hookah Bowl, helmet-shaped base';
--   UPDATE products SET name = 'Clay Bowl, wide rim' WHERE sku = 'OSS-130098' AND name = 'Clay Hookah Bowl, wide rim';
--   UPDATE products SET name = 'Clay Bowl, moulded lettering' WHERE sku = 'OSS-130101' AND name = 'Clay Hookah Bowl, moulded lettering';
--   UPDATE products SET name = 'Clay Funnel Bowl, tall' WHERE sku = 'OSS-130102' AND name = 'Clay Multi-Hole Hookah Bowl, tall';
--   UPDATE products SET name = 'Textured Funnel Bowl' WHERE sku = 'OSS-130103' AND name = 'Textured Multi-Hole Hookah Bowl';
--   UPDATE products SET name = 'Glazed Cup Bowl, waisted foot' WHERE sku = 'OSS-130104' AND name = 'Glazed Cup Hookah Bowl, waisted foot';
--   UPDATE products SET name = 'Clay Bowl, stamped foot' WHERE sku = 'OSS-130106' AND name = 'Clay Hookah Bowl, stamped foot';
--   UPDATE products SET name = 'Glazed Cup Bowl, waisted foot' WHERE sku = 'OSS-130107' AND name = 'Glazed Cup Hookah Bowl, waisted foot';
--   UPDATE products SET name = 'Glazed Funnel Bowl, tall' WHERE sku = 'OSS-130108' AND name = 'Glazed Multi-Hole Hookah Bowl, tall';
--   UPDATE products SET name = 'Speckled Glaze Bowl' WHERE sku = 'OSS-130109' AND name = 'Speckled Glaze Hookah Bowl';
--   UPDATE products SET name = 'Two-tone Bowl, ribbed clay stem' WHERE sku = 'OSS-130110' AND name = 'Glazed Hookah Bowl, ribbed clay stem';
--   UPDATE products SET name = 'Speckled Glaze Bowl' WHERE sku = 'OSS-130111' AND name = 'Speckled Glaze Hookah Bowl';
--   UPDATE products SET name = 'Speckled Glaze Bowl' WHERE sku = 'OSS-130113' AND name = 'Speckled Glaze Hookah Bowl';
--   UPDATE products SET name = 'Two-tone Phunnel Bowl' WHERE sku = 'OSS-130114' AND name = 'Glazed Phunnel Bowl, ringed stem';
--   UPDATE products SET name = 'Duracubes Coconut Charcoal Cubes, 72 cubes' WHERE sku = 'OSS-150001' AND name = 'Duracubes Coconut Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'LT Aluminium Foil' WHERE sku = 'OSS-150002' AND name = 'LT Aluminium Hookah Foil';
--   UPDATE products SET name = '7-Piece Spicy Set with Metal Stand, CYDE005/7P-2' WHERE sku = 'OSS-160001' AND name = '7-Piece Spice Set with Metal Stand';
--   UPDATE products SET name = '7-Piece Soup Set with Metal Stand, CYDE005/7P-1' WHERE sku = 'OSS-160002' AND name = '7-Piece Soup Set with Metal Stand';
--   UPDATE products SET name = 'BetaHoff Coffee Warmer, 13-20-27 oz' WHERE sku = 'OSS-160004' AND name = 'BetaHoff Stainless Steel Coffee Warmer, 13-20-27 oz';
--   UPDATE products SET name = 'Superior Quality Fruit Tray, P143' WHERE sku = 'OSS-160005' AND name = '3-Tier Fruit Tray Stand, P143';
--   UPDATE products SET name = 'Superior Quality Fruit Tray, P2011A' WHERE sku = 'OSS-160006' AND name = '3-Tier Fruit Tray Stand, P2011A';
--   UPDATE products SET name = 'fatafeat Aluminum Pressure Cooker, 28 cm, 11 L' WHERE sku = 'OSS-160007' AND name = 'Fatafeat Aluminum Pressure Cooker, 11 L, 28 cm';
--   UPDATE products SET name = 'Double-Deck Heat Preservation Set, 3 Pieces' WHERE sku = 'OSS-160008' AND name = '3-Piece Stainless Steel Double-Deck Heat Preservation Box Set';
--   UPDATE products SET name = 'Dalebrook Premium Classic Enamel Coffee Warmer Set, 6 Pieces' WHERE sku = 'OSS-160009' AND name = 'Dalebrook 6-Piece Enamel Turkish Coffee Pot Set';
--   UPDATE products SET name = 'Round Embossed Tray, scalloped rim' WHERE sku = 'OSS-160013' AND name = 'Round Embossed Serving Tray, scalloped rim';
--   UPDATE products SET name = 'Oval Mirror Tray, crystal rim' WHERE sku = 'OSS-160014' AND name = 'Oval Mirror Serving Tray, rhinestone rim';
--   UPDATE products SET name = 'Mirror Tray, crushed-crystal border' WHERE sku = 'OSS-160023' AND name = 'Mirror Serving Tray, jewelled border';
--   UPDATE products SET name = 'Mirror Tray, beaded loop handles' WHERE sku = 'OSS-160029' AND name = 'Mirror Serving Tray, beaded loop handles';
--   UPDATE products SET name = 'Mirror Tray, filigree frame, bar handles' WHERE sku = 'OSS-160030' AND name = 'Mirror Serving Tray, filigree frame, bar handles';
--   UPDATE products SET name = 'Glass Tray, key pattern, crystal handles' WHERE sku = 'OSS-160032' AND name = 'Glass Serving Tray, key pattern, faceted handles';
--   UPDATE products SET name = 'Mirror Tray, lattice frame, cut-out handles' WHERE sku = 'OSS-160033' AND name = 'Mirror Serving Tray, lattice frame, cut-out handles';
--   UPDATE products SET name = 'Mirror Tray, crystal rim' WHERE sku = 'OSS-160034' AND name = 'Mirror Serving Tray, rhinestone rim';
--   UPDATE products SET name = 'Mirror Tray, coiled rim and handles' WHERE sku = 'OSS-160035' AND name = 'Mirror Serving Tray, coiled rim and handles';
--   UPDATE products SET name = 'Octagonal Glass Tray, lace inlay' WHERE sku = 'OSS-160036' AND name = 'Octagonal Glass Serving Tray, lace inlay';
--   UPDATE products SET name = 'Mirror Tray, filigree frame, ornate handles' WHERE sku = 'OSS-160037' AND name = 'Mirror Serving Tray, filigree frame, ornate handles';
--   UPDATE products SET name = 'Hammered Rectangular Tray, lattice print, wing handles' WHERE sku = 'OSS-160044' AND name = 'Hammered Rectangular Serving Tray, lattice print, wing handles';
--   UPDATE products SET name = 'Polished Teapot, tall, side handle' WHERE sku = 'OSS-160047' AND name = 'Tall Polished Teapot, side handle';
--   UPDATE products SET name = 'Faceted Kettle with Infuser, crystal knob' WHERE sku = 'OSS-160048' AND name = 'Faceted Tea Kettle with Infuser, crystal knob';
--   UPDATE products SET name = 'Faceted Kettle with Infuser, wood-look handle' WHERE sku = 'OSS-160049' AND name = 'Faceted Tea Kettle with Infuser, wood-look handle';
--   UPDATE products SET name = 'Polished Kettle with Infuser, flat bail handle' WHERE sku = 'OSS-160051' AND name = 'Polished Tea Kettle with Infuser, flat bail handle';
--   UPDATE products SET name = 'Kettle with Infuser, patterned band' WHERE sku = 'OSS-160052' AND name = 'Tea Kettle with Infuser, patterned band';
--   UPDATE products SET name = 'Speckled Kettle with Infuser' WHERE sku = 'OSS-160053' AND name = 'Speckled Tea Kettle with Infuser';
--   UPDATE products SET name = 'Glass Teapot Set, 5 Pieces, C9510' WHERE sku = 'OSS-160054' AND name = '5-Piece Glass Teapot Set, 950 ml Pot and 4 Cups';
--   UPDATE products SET name = 'Square Golden Teapot, FH-13, 1.3 L' WHERE sku = 'OSS-160055' AND name = 'Square Teapot FH-13, 1.3 L';
--   UPDATE products SET name = 'Coffee Teapot, NG-14, 1.4 L' WHERE sku = 'OSS-160056' AND name = 'Coffee Teapot NG-14, 1.4 L';
--   UPDATE products SET name = 'PAÇI Glass Teapot with Infuser' WHERE sku = 'OSS-160057' AND name = 'Paçi Glass Teapot with Infuser';
--   UPDATE products SET name = 'Diamond-Panel Kettle, wooden knob and handle' WHERE sku = 'OSS-160058' AND name = 'Diamond-Panel Tea Kettle, wooden knob and handle';
--   UPDATE products SET name = 'Faceted Kettle with Infuser, ball knob' WHERE sku = 'OSS-160060' AND name = 'Faceted Tea Kettle with Infuser, ball knob';
--   UPDATE products SET name = 'Glass Kettle with Infuser' WHERE sku = 'OSS-160063' AND name = 'Glass Tea Kettle with Infuser';
--   UPDATE products SET name = 'Polished Kettle, wood-look handle' WHERE sku = 'OSS-160064' AND name = 'Polished Tea Kettle, wood-look handle';
--   UPDATE products SET name = 'Diamond-Pattern Kettle, curved handle' WHERE sku = 'OSS-160066' AND name = 'Diamond-Pattern Tea Kettle, curved handle';
--   UPDATE products SET name = 'Glossy Teapot, angled handle' WHERE sku = 'OSS-160067' AND name = 'Glossy Teapot, angled side handle';
--   UPDATE products SET name = 'Glossy Teapot, angled handle' WHERE sku = 'OSS-160068' AND name = 'Glossy Teapot, angled side handle';
--   UPDATE products SET name = 'Glossy Teapot, angled handle' WHERE sku = 'OSS-160069' AND name = 'Glossy Teapot, angled side handle';
--   UPDATE products SET name = 'ALWAYS Tea Flask, Dallah Shape' WHERE sku = 'OSS-160072' AND name = 'Always Dallah Tea Flask';
--   UPDATE products SET name = 'DAYDAYS Portable Hot & Cold Water Jug, 7.5 L x 2' WHERE sku = 'OSS-160073' AND name = 'Daydays Portable Hot and Cold Water Jug, 7.5 L x 2';
--   UPDATE products SET name = 'Creativity Life Cake Moulder, 3 Pieces' WHERE sku = 'OSS-160074' AND name = 'Creativity Life 3-Piece Cake Mould Set';
--   UPDATE products SET name = 'Yi Dian Fang Bakeware, 3 Pieces' WHERE sku = 'OSS-160075' AND name = 'Yi Dian Fang 3-Piece Aluminum Bakeware Set';
--   UPDATE products SET name = 'Serving Tray, leopard print, ornate handles' WHERE sku = 'OSS-160076' AND name = 'Leopard Print Serving Tray, ornate handles';
--   UPDATE products SET name = 'Serving Tray, snakeskin texture, carved frame' WHERE sku = 'OSS-160077' AND name = 'Snakeskin-Texture Serving Tray, carved frame';
--   UPDATE products SET name = 'Footed Glass Bowl, oval' WHERE sku = 'OSS-160078' AND name = 'Footed Glass Serving Bowl, oval';
--   UPDATE products SET name = 'Parini Glass Casserole Dish with Lid & Insulated Carrier' WHERE sku = 'OSS-160079' AND name = 'Parini Glass Casserole Dish with Lid and Insulated Carrier';
--   UPDATE products SET name = 'Glass Candy Jar with Lid, ribbed' WHERE sku = 'OSS-160080' AND name = 'Ribbed Glass Candy Jar with Lid';
--   UPDATE products SET name = 'Footed Glass Bowl, wave pattern' WHERE sku = 'OSS-160081' AND name = 'Footed Glass Serving Bowl, wave pattern';
--   UPDATE products SET name = 'Glass Cake Stand, bubble pattern' WHERE sku = 'OSS-160082' AND name = 'Bubble Glass Cake Stand';
--   UPDATE products SET name = 'Fluted Tea Set with Teapot and Six Cups' WHERE sku = 'OSS-160084' AND name = 'Fluted Tea Set, teapot, 6 cups, saucers, creamer and sugar bowl';
--   UPDATE products SET name = 'GLASSTAR 12 Pcs Bowls and Dishes Set' WHERE sku = 'OSS-160085' AND name = 'Glasstar 12-Piece Glass Bowl and Dish Set';
--   UPDATE products SET name = 'King Mood Eau de Parfum, 100 ml' WHERE sku = 'OSS-160087' AND name = 'Aura Fragrances King Mood Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Hot Black Eau de Toilette, 100 ml' WHERE sku = 'OSS-160088' AND name = 'Bernard Dimitri Hot Black Eau de Toilette, 100 ml';
--   UPDATE products SET name = 'Bint Hooran Eau de Parfum' WHERE sku = 'OSS-160089' AND name = 'Ard Al Zaafaran Bint Hooran Eau de Parfum';
--   UPDATE products SET name = 'Victory Eau de Parfum' WHERE sku = 'OSS-160103' AND name = 'Aura Fragrances Victory Eau de Parfum';
--   UPDATE products SET name = 'Rehlat Lattafa' WHERE sku = 'OSS-160105' AND name = 'Lattafa Rehlat';
--   UPDATE products SET name = 'Turab Al Dhahab Eau de Parfum, 100 ml' WHERE sku = 'OSS-160107' AND name = 'Ard Al Zaafaran Turab Al Dhahab Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Al Fursan Concentrated Perfume Oil' WHERE sku = 'OSS-160117' AND name = 'Aura Fragrances Al Fursan Concentrated Perfume Oil';
--   UPDATE products SET name = 'Dream Girl Eau de Parfum, 100 ml' WHERE sku = 'OSS-160118' AND name = 'Aura Fragrances Dream Girl Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Blue Wave Eau de Parfum, 100 ml' WHERE sku = 'OSS-160129' AND name = 'Aura Fragrances Blue Wave Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Assel Oud Eau de Parfum, 100 ml' WHERE sku = 'OSS-160135' AND name = 'Aura Fragrances Assel Oud Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Ramz Lattafa' WHERE sku = 'OSS-160142' AND name = 'Lattafa Ramz';
--   UPDATE products SET name = 'Fakhar Lattafa' WHERE sku = 'OSS-160143' AND name = 'Lattafa Fakhar';
--   UPDATE products SET name = 'Shams Al Emarat Khususi Eau de Parfum, 100 ml' WHERE sku = 'OSS-160154' AND name = 'Ard Al Zaafaran Shams Al Emarat Khususi Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Bouquet of Euphoria Eau de Parfum' WHERE sku = 'OSS-160160' AND name = 'Fragrance World Bouquet of Euphoria Eau de Parfum';
--   UPDATE products SET name = 'Dirham Eau de Parfum, 100 ml' WHERE sku = 'OSS-160161' AND name = 'Ard Al Zaafaran Dirham Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Le Aura Rouge Eau de Parfum, 50 ml' WHERE sku = 'OSS-160170' AND name = 'Le Aura Rouge Eau de Parfum';
--   UPDATE products SET name = 'Riwayah' WHERE sku = 'OSS-160171' AND name = 'Fariis Riwayah';
--   UPDATE products SET name = 'Ameerah Al Ward Eau de Parfum, 100 ml' WHERE sku = 'OSS-160174' AND name = 'Aura Fragrances Ameerah Al Ward Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Hamraa Eau de Parfum, 100 ml' WHERE sku = 'OSS-160177' AND name = 'Aura Fragrances Hamraa Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Fakhar Lattafa' WHERE sku = 'OSS-160182' AND name = 'Lattafa Fakhar Gold';
--   UPDATE products SET name = 'Al Dirgham Limited Edition Eau de Parfum, 100 ml' WHERE sku = 'OSS-160187' AND name = 'Ard Al Zaafaran Al Dirgham Limited Edition Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Hawaii Parfum de Toilette' WHERE sku = 'OSS-160190' AND name = 'Milton Lloyd Hawaii Parfum de Toilette';
--   UPDATE products SET name = 'Oud Al Youm Eau de Parfum, 100 ml' WHERE sku = 'OSS-160198' AND name = 'Aura Fragrances Oud Al Youm Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Persona Eau de Parfum, 100 ml' WHERE sku = 'OSS-160200' AND name = 'Aura Fragrances Persona Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Zaan Black Eau de Parfum, 100 ml' WHERE sku = 'OSS-160214' AND name = 'Aura Fragrances Zaan Black Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Kashmir Parfum de Toilette' WHERE sku = 'OSS-160234' AND name = 'Milton Lloyd Kashmir Parfum de Toilette';
--   UPDATE products SET name = 'Hareer Dream Eau de Parfum, 100 ml' WHERE sku = 'OSS-160239' AND name = 'Aura Fragrances Hareer Dream Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Aromatic Rouge Eau de Parfum, 100 ml' WHERE sku = 'OSS-160240' AND name = 'Maison Alhambra Aromatic Rouge Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Ghala Zayed, 100 ml' WHERE sku = 'OSS-160245' AND name = 'Ghala Zayed Perfume, 100 ml';
--   UPDATE products SET name = 'Hareem Al Sultan Eau de Parfum' WHERE sku = 'OSS-160255' AND name = 'Ard Al Zaafaran Hareem Al Sultan Eau de Parfum';
--   UPDATE products SET name = 'Raghba Eau de Parfum, 100 ml' WHERE sku = 'OSS-160270' AND name = 'Lattafa Raghba Eau de Parfum, 100 ml';
--   UPDATE products SET name = 'Saheb Intense Eau de Parfum' WHERE sku = 'OSS-160287' AND name = 'Ard Al Zaafaran Saheb Intense Eau de Parfum';
--   UPDATE products SET name = 'Ginkgo Leaf Wall Mirror, round' WHERE sku = 'OSS-170001' AND name = 'Ginkgo Leaf Round Wall Mirror';
--   UPDATE products SET name = 'Petal Wall Mirror with Crystal Accents' WHERE sku = 'OSS-170002' AND name = 'Petal Wall Mirror with Rhinestone Accents';
--   UPDATE products SET name = 'Love Script Wall Clock with Crystal Accents' WHERE sku = 'OSS-170003' AND name = 'Love Script Wall Clock with Rhinestone Accents';
--   UPDATE products SET name = 'Ginkgo Leaf Wall Clock with Bead Spokes' WHERE sku = 'OSS-170004' AND name = 'Ginkgo Leaf Wall Clock, bead spokes';
--   UPDATE products SET name = 'Mirror Petal Wall Clock with Crystal Accents' WHERE sku = 'OSS-170005' AND name = 'Mirrored Petal Wall Clock with Rhinestone Accents';
--   UPDATE products SET name = 'Ginkgo Sunburst Wall Mirror with Bead Spokes' WHERE sku = 'OSS-170009' AND name = 'Ginkgo Sunburst Wall Mirror, bead spokes';
--   UPDATE products SET name = 'HCX Pressure Cooker, 7 L, 24 cm' WHERE sku = 'OSS-170012' AND name = 'HCX Induction Pressure Cooker, 7 L, 24 cm';
--   UPDATE products SET name = 'YIERLE Pressure Cooker, AL38-31-70' WHERE sku = 'OSS-170013' AND name = 'Yierle Pressure Cooker, 31 L, 38 cm';
--   UPDATE products SET name = 'YUJING Glass Cups, YJZB-2407, 6 Pieces' WHERE sku = 'OSS-170014' AND name = 'Yujing Glass Cups, Set of 6';
--   UPDATE products SET name = 'BLINKMAX Coffee Cups, KTZB73, 6 Pieces' WHERE sku = 'OSS-170015' AND name = 'Blinkmax Coffee Cups KTZB73, Set of 6';
--   UPDATE products SET name = 'KING JADE Glass Cups, KJ-2405-2' WHERE sku = 'OSS-170018' AND name = 'King Jade Glass Cups KJ-2405-2';
--   UPDATE products SET name = 'Ribbed Glass Mugs, 6 Pieces' WHERE sku = 'OSS-170019' AND name = 'Ribbed Glass Mugs, Set of 6';
--   UPDATE products SET name = 'Doyalex 6 Piece Mug Set, 9 oz' WHERE sku = 'OSS-170020' AND name = 'Doyalex Glass Mugs, 240 ml, Set of 6';
--   UPDATE products SET name = 'POUGINE Arthur Cups (small), BJB503A, 6 Pieces' WHERE sku = 'OSS-170021' AND name = 'Pougine Arthur Crystal Glass Cups, small, Set of 6';
--   UPDATE products SET name = 'BLINKMAX Alba Cups, KTZB88-2, 6 Pieces' WHERE sku = 'OSS-170022' AND name = 'Blinkmax Alba Cups, Set of 6';
--   UPDATE products SET name = 'JX-CX Glass Cups, 70 ml, 6 Pieces, JXZBH25002' WHERE sku = 'OSS-170023' AND name = 'JX-CX Glass Cups, 70 ml, Set of 6';
--   UPDATE products SET name = 'BLINKMAX Coffee Cups, KTZB47, 6 Pieces' WHERE sku = 'OSS-170024' AND name = 'Blinkmax Coffee Cups KTZB47, Set of 6';
--   UPDATE products SET name = 'Key Pattern Glass Tumblers, 6 Pieces' WHERE sku = 'OSS-170025' AND name = 'Key Pattern Glass Tumblers, Set of 6';
--   UPDATE products SET name = 'BLINKMAX Hot Drink Glasses, 6 Pieces' WHERE sku = 'OSS-170026' AND name = 'Blinkmax Hot Drink Glasses, Set of 6';
--   UPDATE products SET name = 'Footed Glass Mugs, 10 oz, JYZB070, 2 Pieces' WHERE sku = 'OSS-170027' AND name = 'Footed Glass Mugs, 10 oz, Set of 2';
--   UPDATE products SET name = 'LANG XU Glass Mugs, LXZB50, 300 ml, 6 Pieces' WHERE sku = 'OSS-170028' AND name = 'Lang Xu Glass Mugs, 300 ml, Set of 6';
--   UPDATE products SET name = 'BLINKMAX Glass Tumblers, KTY5012, 6 Pieces' WHERE sku = 'OSS-170029' AND name = 'Blinkmax Glass Tumblers, Set of 6';
--   UPDATE products SET name = 'SAHAK Glass Tea Cups, SK216, 260 ml, 6 Pieces' WHERE sku = 'OSS-170030' AND name = 'Sahak Glass Tea Cups, 260 ml, Set of 6';
--   UPDATE products SET name = 'LANG XU Glass Mugs, LXZB28-1, 225 ml, 6 Pieces' WHERE sku = 'OSS-170031' AND name = 'Lang Xu Glass Mugs, 225 ml, Set of 6';
--   UPDATE products SET name = 'BLINKMAX Glass Mugs, 6 Pieces' WHERE sku = 'OSS-170032' AND name = 'Blinkmax Glass Mugs, Set of 6';
--   UPDATE products SET name = 'G-HORSE Glass Mugs, BMZB46, 6 Pieces' WHERE sku = 'OSS-170033' AND name = 'G-Horse Glass Mugs, Set of 6';
--   UPDATE products SET name = 'Deli Glass Mugs, TZ2829, 290 ml, 6 per Set' WHERE sku = 'OSS-170034' AND name = 'Deli Glass Mugs, 290 ml, Set of 6';
--   UPDATE products SET name = 'Deli Glass Yin Yuan Cup and Saucer Set, 110 ml, 12 Pieces' WHERE sku = 'OSS-170036' AND name = 'Deli Glass Yin Yuan 12-Piece Cup and Saucer Set, 110 ml';
--   UPDATE products SET name = 'ZANOBIA Tea Glass Set, floral print, 12 Pieces' WHERE sku = 'OSS-170037' AND name = 'Zanobia 12-Piece Tea Glass Set';
--   UPDATE products SET name = 'ZANOBIA Tea Mug Set with Saucers' WHERE sku = 'OSS-170038' AND name = 'Zanobia Tea Mugs with Saucers';
--   UPDATE products SET name = 'Deluxe Glassware Tea Set, BD4066-1, 12 Pieces' WHERE sku = 'OSS-170039' AND name = '12-Piece Glass Tea Set, 6 Cups and 6 Plates';
--   UPDATE products SET name = 'Deli Glass Qingweihuan Coffee Cup and Saucer Set, 220 ml, 12 Pieces' WHERE sku = 'OSS-170040' AND name = 'Deli Glass Qingweihuan 12-Piece Coffee Cup and Saucer Set, 220 ml';
--   UPDATE products SET name = 'ALPINE Cuisine 6 PC Tea Mug Set, 195 ml' WHERE sku = 'OSS-170041' AND name = 'Alpine Cuisine Tea Mugs, 195 ml, Set of 6';
--   UPDATE products SET name = 'Tea Glass and Saucer Set, ornate band' WHERE sku = 'OSS-170042' AND name = 'Tea Glasses with Saucers, ornate band';
--   UPDATE products SET name = 'Etched Glass Mugs with Round Saucers' WHERE sku = 'OSS-170044' AND name = 'Etched Glass Tea Mugs with Saucers';
--   UPDATE products SET name = 'Tea Glass and Saucer Set, ornate band' WHERE sku = 'OSS-170046' AND name = 'Tea Glasses with Saucers, ornate band';
--   UPDATE products SET name = 'Stainless Steel Spoons, marbled handles, 6 Pieces' WHERE sku = 'OSS-170049' AND name = 'Stainless Steel Spoons, marbled handles, Set of 6';
--   UPDATE products SET name = 'zhifa Spoons, marbled handles, 6 Pieces' WHERE sku = 'OSS-170050' AND name = 'Zhifa Spoons, marbled handles, Set of 6';
--   UPDATE products SET name = 'Forks, chevron band handles, 6 Pieces' WHERE sku = 'OSS-170051' AND name = 'Forks, chevron handles, Set of 6';
--   UPDATE products SET name = 'Forks, swoosh handles, 6 Pieces' WHERE sku = 'OSS-170052' AND name = 'Forks, swoosh handles, Set of 6';
--   UPDATE products SET name = 'Forks, embossed handles, 6 Pieces' WHERE sku = 'OSS-170053' AND name = 'Forks, embossed handles, Set of 6';
--   UPDATE products SET name = 'Spoons, mesh band handles, 6 Pieces' WHERE sku = 'OSS-170054' AND name = 'Spoons, mesh band handles, Set of 6';
--   UPDATE products SET name = 'Spoons, swoosh handles, 6 Pieces' WHERE sku = 'OSS-170055' AND name = 'Spoons, swoosh handles, Set of 6';
--   UPDATE products SET name = 'Spoons, plated finish, 6 Pieces' WHERE sku = 'OSS-170056' AND name = 'Spoons, plated finish, Set of 6';
--   UPDATE products SET name = 'Forks, plated finish, 6 Pieces' WHERE sku = 'OSS-170057' AND name = 'Forks, plated finish, Set of 6';
--   UPDATE products SET name = 'Spoons, engraved handles, 6 Pieces' WHERE sku = 'OSS-170058' AND name = 'Spoons, engraved handles, Set of 6';
--   UPDATE products SET name = 'Ornate Full-Length Mirror, rose crest, 65 x 17.5 in' WHERE sku = 'OSS-170059' AND name = 'Ornate Full-Length Mirror, rose crest, 17.5 x 65 in';
--   UPDATE products SET name = 'Framed Wall Mirror, carved frame, 28 x 40 in' WHERE sku = 'OSS-170061' AND name = 'Carved Frame Wall Mirror, 28 x 40 in';
--   UPDATE products SET name = 'The Last Supper Relief Wall Art, framed, 25 x 14.5 in' WHERE sku = 'OSS-170062' AND name = 'The Last Supper 3D Relief Wall Art, framed, 25 x 14.5 in';
--   UPDATE products SET name = 'The Last Supper Relief Wall Art, mirror border, 27.5 x 18 in' WHERE sku = 'OSS-170063' AND name = 'The Last Supper 3D Relief Wall Art, mirror border, 27.5 x 18 in';
--   UPDATE products SET name = 'The Last Supper Relief Wall Art, shell crest mirror border' WHERE sku = 'OSS-170064' AND name = 'The Last Supper 3D Relief Wall Art, shell crest mirror border';
--   UPDATE products SET name = 'The Last Supper Relief Wall Art, long mirror-border frame, 25.5 x 48.5 in' WHERE sku = 'OSS-170065' AND name = 'The Last Supper 3D Relief Wall Art, long mirror border, 25.5 x 48.5 in';
--   UPDATE products SET name = 'The Last Supper Relief Wall Art, arched backdrop, mirror border' WHERE sku = 'OSS-170066' AND name = 'The Last Supper 3D Relief Wall Art, arched backdrop, mirror border';
--   UPDATE products SET name = 'The Last Supper Framed Print, 49 x 30 in' WHERE sku = 'OSS-170067' AND name = 'The Last Supper Framed Wall Art Print, 49 x 30 in';
--   UPDATE products SET name = 'Crucifix Relief Wall Art, mirror border, 28.5 x 20.25 in' WHERE sku = 'OSS-170069' AND name = 'Crucifix 3D Relief Wall Art, mirror border, 28.5 x 20.25 in';
--   UPDATE products SET name = 'Love and Cross Framed Wall Art, 32 x 20 in' WHERE sku = 'OSS-170070' AND name = 'Love Is Patient Cross Framed Wall Art, 32 x 20 in';
--   UPDATE products SET name = 'Holy Family Relief Wall Art, mirror-border frame, 32 x 26.25 in' WHERE sku = 'OSS-170072' AND name = 'Holy Family 3D Relief Wall Art, mirror border, 32 x 26.25 in';
--   UPDATE products SET name = 'Madonna and Child Relief Wall Art, framed, 42.25 x 50.25 in' WHERE sku = 'OSS-170073' AND name = 'Madonna and Child 3D Relief Wall Art, framed, 42.25 x 50.25 in';
--   UPDATE products SET name = 'Side Table, marble-look top, cylinder base' WHERE sku = 'OSS-170075' AND name = 'Marble-Look Side Table, cylinder base';
--   UPDATE products SET name = 'Decorative Plate with Arabic Calligraphy' WHERE sku = 'OSS-170078' AND name = 'Arabic Calligraphy Decorative Plate';
--   UPDATE products SET name = 'Filigree Box with Calligraphy Lid, lined' WHERE sku = 'OSS-170079' AND name = 'Filigree Box with Arabic Calligraphy Lid, lined';
--   UPDATE products SET name = 'Box with Calligraphy Medallion Lid, lined' WHERE sku = 'OSS-170080' AND name = 'Box with Arabic Calligraphy Medallion Lid, lined';
--   UPDATE products SET name = 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 27 mm' WHERE sku = 'OSS-9104' AND name = 'Amy Deluxe Coconut Charcoal Cubes, 27 mm';
--   UPDATE products SET name = 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 26 mm' WHERE sku = 'OSS-9105' AND name = 'Amy Deluxe Coconut Charcoal Cubes, 26 mm';
--   UPDATE products SET name = 'Coco Max Coconut Charcoal Half Cubes, 108 pcs, 1 kg' WHERE sku = 'OSS-9106' AND name = 'Coco Max Coconut Charcoal Half Cubes, 108 pcs';
--   UPDATE products SET name = 'Coco Fuego Cubes Core XL, 54 pcs, 1 kg, 27 mm' WHERE sku = 'OSS-9108' AND name = 'Coco Fuego Core XL Charcoal Cubes, 54 pcs, 27 mm';
--   UPDATE products SET name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 33 mm' WHERE sku = 'OSS-9109' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 33 mm';
--   UPDATE products SET name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 35 mm' WHERE sku = 'OSS-9110' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 35 mm';
--   UPDATE products SET name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 40 mm' WHERE sku = 'OSS-9111' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 40 mm';
--   UPDATE products SET name = 'Three Kings Charcoal Tablets, 100 tablets' WHERE sku = 'OSS-9112' AND name = 'Three Kings Charcoal Tablets, 100 pcs';
--   UPDATE products SET name = 'Starlight Charcoal Tablets, 100 tablets, 33 mm' WHERE sku = 'OSS-9113' AND name = 'Starlight Charcoal Tablets, 100 pcs, 33 mm';
--   UPDATE products SET name = 'Tanya Charcoal Tablets, 100 tablets' WHERE sku = 'OSS-9114' AND name = 'Tanya Charcoal Tablets, 100 pcs';
--   UPDATE products SET name = 'Zanobia Charcoal Tablets, 100 tablets, 33 mm' WHERE sku = 'OSS-9115' AND name = 'Zanobia Charcoal Tablets, 100 pcs, 33 mm';
--   UPDATE products SET name = 'Zanobia Charcoal Tablets, 100 tablets, 38 mm' WHERE sku = 'OSS-9116' AND name = 'Zanobia Charcoal Tablets, 100 pcs, 38 mm';
--   UPDATE products SET name = 'Sultana Charcoal Tablets, 100 tablets, 33 mm' WHERE sku = 'OSS-9117' AND name = 'Sultana Charcoal Tablets, 100 pcs, 33 mm';
--   UPDATE products SET name = 'MYA Genie Coco Charcoal, 112 tablets' WHERE sku = 'OSS-9118' AND name = 'MYA Genie Coco Charcoal Tablets, 112 pcs';
--   UPDATE products SET name = 'MYA Genie Coco Charcoal, 96 tablets' WHERE sku = 'OSS-9119' AND name = 'MYA Genie Coco Charcoal Tablets, 96 pcs';
--   UPDATE products SET name = 'MYA Genie Coco Charcoal, 72 tablets' WHERE sku = 'OSS-9120' AND name = 'MYA Genie Coco Charcoal Tablets, 72 pcs';
--   UPDATE products SET name = 'MYA Genie Coco Gold Charcoal, 64 tablets' WHERE sku = 'OSS-9121' AND name = 'MYA Genie Coco Gold Charcoal Tablets, 64 pcs';
--   UPDATE products SET name = 'MYA Genie Coco Hexagonal Charcoal, 64 tablets' WHERE sku = 'OSS-9122' AND name = 'MYA Genie Coco Hexagonal Charcoal, 64 pcs';
--   UPDATE products SET name = 'MYA Genie Coco Charcoal, 84 tablets' WHERE sku = 'OSS-9123' AND name = 'MYA Genie Coco Charcoal Tablets, 84 pcs';
--   UPDATE products SET name = 'Red Star Premium Charcoal Cubes, 64 pcs' WHERE sku = 'OSS-9124' AND name = 'Red Star Charcoal Cubes, 64 pcs';
--   UPDATE products SET name = 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg' WHERE sku = 'OSS-9125' AND name = 'Cleopatra Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Coco Nara Charcoal Cubes, 120 pieces' WHERE sku = 'OSS-9126' AND name = 'Coco Nara Charcoal Cubes, 120 pcs';
--   UPDATE products SET name = 'Titanium Cubettes Coconut Charcoal, 120 cubettes' WHERE sku = 'OSS-9127' AND name = 'Titanium Coconut Charcoal Cubettes, 120 pcs';
--   UPDATE products SET name = 'Titanium Flats Coconut Charcoal, 108 flats, 25 mm' WHERE sku = 'OSS-9128' AND name = 'Titanium Coconut Charcoal Flats, 108 pcs, 25 mm';
--   UPDATE products SET name = 'Titanium Cubes Coconut Charcoal, 72 cubes' WHERE sku = 'OSS-9129' AND name = 'Titanium Coconut Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Cocourth Charcoal Cubes, 54 cubes' WHERE sku = 'OSS-9130' AND name = 'Cocourth Charcoal Cubes, 54 pcs';
--   UPDATE products SET name = 'Cocourth Charcoal Cubes, 72 cubes' WHERE sku = 'OSS-9132' AND name = 'Cocourth Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Cocous Charcoal Cubes, 72 cubes, 25 mm' WHERE sku = 'OSS-9133' AND name = 'Cocous Charcoal Cubes, 72 pcs, 25 mm';
--   UPDATE products SET name = 'Cocous Charcoal Cubes, 64 cubes, 26 mm' WHERE sku = 'OSS-9134' AND name = 'Cocous Charcoal Cubes, 64 pcs, 26 mm';
--   UPDATE products SET name = 'Cocous Charcoal Cubes, 54 cubes, 27 mm' WHERE sku = 'OSS-9135' AND name = 'Cocous Charcoal Cubes, 54 pcs, 27 mm';
--   UPDATE products SET name = 'Memtaz Charcoal, 120 tablets' WHERE sku = 'OSS-9136' AND name = 'Memtaz Charcoal Tablets, 120 pcs';
--   UPDATE products SET name = 'Uma Knows Best Charcoal Cubes, 1 kg' WHERE sku = 'OSS-9138' AND name = 'Uma Knows Best Charcoal Cubes';
--   UPDATE products SET name = 'Starlight Bamboo Triangle Stick Charcoal, 1 kg' WHERE sku = 'OSS-9139' AND name = 'Starlight Bamboo Charcoal Triangle Sticks';
--   UPDATE products SET name = 'Starlight Bamboo Charcoal Sticks, 1 kg' WHERE sku = 'OSS-9140' AND name = 'Starlight Bamboo Charcoal Sticks';
--   UPDATE products SET name = 'Golden River Coconut Charcoal Cubes, 1 kg' WHERE sku = 'OSS-9141' AND name = 'Golden River Coconut Charcoal Cubes';
--   UPDATE products SET name = 'Coco Fuego Jumbo Hexastar, 60 pcs, 27 x 32 mm' WHERE sku = 'OSS-9142' AND name = 'Coco Fuego Jumbo Hexastar Charcoal, 60 pcs, 27 x 32 mm';
--   UPDATE products SET name = 'MOB Hookah Coconut Shell Charcoal Cubes, 72 cubes, 1 kg' WHERE sku = 'OSS-9143' AND name = 'MOB Hookah Coconut Shell Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Yahya Coconut Charcoal Cubes, 1 kg' WHERE sku = 'OSS-9144' AND name = 'Yahya Coconut Charcoal Cubes';
--   UPDATE products SET name = 'Sultana Premium Hexa Edition, 75 tablets' WHERE sku = 'OSS-9145' AND name = 'Sultana Premium Hexa Edition Charcoal, 75 pcs';
--   UPDATE products SET name = 'Sultana Premium Coconut Shell Charcoal Cubes, 72 cubes' WHERE sku = 'OSS-9146' AND name = 'Sultana Premium Coconut Shell Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Coco Fire Coconut Shell Charcoal Cubes, 1 kg' WHERE sku = 'OSS-9147' AND name = 'Coco Fire Coconut Shell Charcoal Cubes';
--   UPDATE products SET name = 'Coco Alkanz Charcoal Cubes, 72 cubes' WHERE sku = 'OSS-9148' AND name = 'Coco Alkanz Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Naya Coconut Charcoal Cubes, 72 cubes, 1 kg' WHERE sku = 'OSS-9149' AND name = 'Naya Coconut Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Naya Coconut Charcoal Cubes, 64 cubes, 1 kg' WHERE sku = 'OSS-9150' AND name = 'Naya Coconut Charcoal Cubes, 64 pcs';
--   UPDATE products SET name = 'Coco Riki Organic Coal Cubes, 72 cubes, 1 kg' WHERE sku = 'OSS-9151' AND name = 'Coco Riki Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Coco Army Hexagonal Sticks, 62 pcs' WHERE sku = 'OSS-9152' AND name = 'Coco Army Charcoal Hexagonal Sticks, 62 pcs';
--   UPDATE products SET name = 'Coco Army Cubes, 72 cubes' WHERE sku = 'OSS-9153' AND name = 'Coco Army Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Coco Army Cubes, 90 cubes' WHERE sku = 'OSS-9154' AND name = 'Coco Army Charcoal Cubes, 90 pcs';
--   UPDATE products SET name = 'Coco Charcoal Village Cubes, 72 cubes, 1 kg' WHERE sku = 'OSS-9155' AND name = 'Coco Charcoal Village Cubes, 72 pcs';
--   UPDATE products SET name = 'Coco Buzz 2.0 Cubes, 72 cubes' WHERE sku = 'OSS-9156' AND name = 'Coco Buzz 2.0 Charcoal Cubes, 72 pcs';
--   UPDATE products SET name = 'Coco Fuego Flower Cubes XL, 56 pcs, 1 kg' WHERE sku = 'OSS-9157' AND name = 'Coco Fuego Flower XL Charcoal Cubes, 56 pcs';
--   UPDATE products SET name = 'Coco Fuego Big Boss Cubes, 64 cubes, 1 kg' WHERE sku = 'OSS-9158' AND name = 'Coco Fuego Big Boss Charcoal Cubes, 64 pcs';
--   UPDATE products SET name = 'Coco Fuego Half Moon, 40 pcs' WHERE sku = 'OSS-9160' AND name = 'Coco Fuego Half Moon Charcoal, 40 pcs';
--   UPDATE products SET name = 'Coco Fuego Hexagon, 52 pcs' WHERE sku = 'OSS-9161' AND name = 'Coco Fuego Hexagon Charcoal, 52 pcs';
--   UPDATE products SET name = 'Coco Fuego Bermuda, 60 pcs' WHERE sku = 'OSS-9162' AND name = 'Coco Fuego Bermuda Charcoal, 60 pcs';
--   UPDATE products SET name = 'Deezer Nonstick Foil, 100 sheets, 5.5 in' WHERE sku = 'OSS-9301' AND name = 'Deezer Nonstick Hookah Foil, 100 sheets, 5.5 in';
--   UPDATE products SET name = 'Chelax Heavy Duty Gold Foil, 30 sheets, 35 mic' WHERE sku = 'OSS-9302' AND name = 'Chelax Heavy Duty Hookah Foil, 30 sheets, 35 mic';
--   UPDATE products SET name = 'Deezer XL Heavy Duty Nonstick Foil, 100 sheets, 7 in' WHERE sku = 'OSS-9303' AND name = 'Deezer XL Heavy Duty Nonstick Hookah Foil, 100 sheets, 7 in';
--   UPDATE products SET name = 'Flare Double Heavy Duty Nonstick Foil, 50 sheets, 15 cm, 35 mic' WHERE sku = 'OSS-9304' AND name = 'Flare Double Heavy Duty Nonstick Hookah Foil, 50 sheets, 15 cm, 35 mic';
--   UPDATE products SET name = 'Sultana Heavy Duty Nonstick Foil, 30 sheets, 30 mic' WHERE sku = 'OSS-9305' AND name = 'Sultana Heavy Duty Nonstick Hookah Foil, 30 sheets, 30 mic';
--   UPDATE products SET name = 'Zanobia Foil, 35 mic' WHERE sku = 'OSS-9306' AND name = 'Zanobia Hookah Foil, 35 mic';
--   UPDATE products SET name = 'Zanobia Foil, 30 mic' WHERE sku = 'OSS-9307' AND name = 'Zanobia Hookah Foil, 30 mic';
--   UPDATE products SET name = 'Starbuzz Heavy Duty Foil, 50 sheets, 5.5 in' WHERE sku = 'OSS-9308' AND name = 'Starbuzz Heavy Duty Hookah Foil, 50 sheets, 5.5 in';
--   UPDATE products SET name = 'Alataa Foil, 50 sheets' WHERE sku = 'OSS-9309' AND name = 'Alataa Hookah Foil, 50 sheets';
--   UPDATE products SET name = 'Babylon Foil, 50 sheets' WHERE sku = 'OSS-9310' AND name = 'Babylon Hookah Foil, 50 sheets';
--   UPDATE products SET name = 'Richman Round Foil, 30 sheets, 14 cm, 30 mic' WHERE sku = 'OSS-9311' AND name = 'Richman Round Hookah Foil, 30 sheets, 14 cm, 30 mic';
--   UPDATE products SET name = 'Zanobia Foil, 27 sheets, 14 cm, 30 mic' WHERE sku = 'OSS-9312' AND name = 'Zanobia Hookah Foil, 27 sheets, 14 cm, 30 mic';
--   UPDATE products SET name = 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 40 mic' WHERE sku = 'OSS-9313' AND name = 'Simba Heavy Duty Hookah Foil, 50 sheets, 5.5 in, 40 mic';
--   UPDATE products SET name = 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 30 mic' WHERE sku = 'OSS-9314' AND name = 'Simba Heavy Duty Hookah Foil, 50 sheets, 5.5 in, 30 mic';
--   UPDATE products SET name = 'Aro Foil, 50 sheets' WHERE sku = 'OSS-9315' AND name = 'Aro Hookah Foil, 50 sheets';
--   UPDATE products SET name = 'Titanium Cubettes Coconut Charcoal, single roll' WHERE sku = 'OSS-9510' AND name = 'Titanium Coconut Charcoal Cubettes, single roll';
--   UPDATE products SET name = 'Titanium Flats Coconut Charcoal, single roll, 25 mm' WHERE sku = 'OSS-9511' AND name = 'Titanium Coconut Charcoal Flats, single roll, 25 mm';
--   UPDATE products SET name = 'Titanium Cubes Coconut Charcoal, single roll' WHERE sku = 'OSS-9512' AND name = 'Titanium Coconut Charcoal Cubes, single roll';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Double Apple, 250 g' WHERE sku = 'OSS-9601' AND name = 'Zanobia Double Apple Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Blueberry Mint, 250 g' WHERE sku = 'OSS-9602' AND name = 'Zanobia Blueberry Mint Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Orange Mint, 250 g' WHERE sku = 'OSS-9603' AND name = 'Zanobia Orange Mint Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Watermelon Mint, 250 g' WHERE sku = 'OSS-9604' AND name = 'Zanobia Watermelon Mint Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Mint, 250 g' WHERE sku = 'OSS-9605' AND name = 'Zanobia Mint Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Peach, 250 g' WHERE sku = 'OSS-9606' AND name = 'Zanobia Peach Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Pan Masala, 250 g' WHERE sku = 'OSS-9607' AND name = 'Zanobia Pan Masala Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Mixed Fruits, 250 g' WHERE sku = 'OSS-9608' AND name = 'Zanobia Mixed Fruits Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Triple Threat, 250 g' WHERE sku = 'OSS-9609' AND name = 'Zanobia Triple Threat Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Strawberry, 250 g' WHERE sku = 'OSS-9610' AND name = 'Zanobia Strawberry Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Pan Raas, 250 g' WHERE sku = 'OSS-9611' AND name = 'Zanobia Pan Raas Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Gum Mint, 250 g' WHERE sku = 'OSS-9612' AND name = 'Zanobia Gum Mint Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Love 99, 250 g' WHERE sku = 'OSS-9613' AND name = 'Zanobia Love 99 Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Lemon Mint, 250 g' WHERE sku = 'OSS-9614' AND name = 'Zanobia Lemon Mint Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses Lady Like, 250 g' WHERE sku = 'OSS-9615' AND name = 'Zanobia Lady Like Herbal Molasses';
--   UPDATE products SET name = 'Zanobia Herbal Molasses English Master, 250 g' WHERE sku = 'OSS-9616' AND name = 'Zanobia English Master Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Paris Romantic, 250 g' WHERE sku = 'OSS-9621' AND name = 'Tanya Paris Romantic Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Lemon Mint, 250 g' WHERE sku = 'OSS-9622' AND name = 'Tanya Lemon Mint Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Cane Mint, 250 g' WHERE sku = 'OSS-9623' AND name = 'Tanya Cane Mint Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Blueberry, 250 g' WHERE sku = 'OSS-9624' AND name = 'Tanya Blueberry Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Zeus, 250 g' WHERE sku = 'OSS-9625' AND name = 'Tanya Zeus Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Mi Amor, 250 g' WHERE sku = 'OSS-9626' AND name = 'Tanya Mi Amor Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Pineapple, 250 g' WHERE sku = 'OSS-9627' AND name = 'Tanya Pineapple Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses White Gummy Bear, 250 g' WHERE sku = 'OSS-9628' AND name = 'Tanya White Gummy Bear Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Passion Fruit, 250 g' WHERE sku = 'OSS-9629' AND name = 'Tanya Passion Fruit Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Melon, 250 g' WHERE sku = 'OSS-9630' AND name = 'Tanya Melon Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Tutti Frutti, 250 g' WHERE sku = 'OSS-9631' AND name = 'Tanya Tutti Frutti Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Sex On The Beach, 250 g' WHERE sku = 'OSS-9632' AND name = 'Tanya Sex On The Beach Herbal Molasses';
--   UPDATE products SET name = 'Tanya Herbal Molasses Blueberry Mint, 250 g' WHERE sku = 'OSS-9633' AND name = 'Tanya Blueberry Mint Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Cherry, 250 g' WHERE sku = 'OSS-9641' AND name = 'Laziz Cherry Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Blackberry, 250 g' WHERE sku = 'OSS-9642' AND name = 'Laziz Blackberry Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Three Way Berries, 250 g' WHERE sku = 'OSS-9643' AND name = 'Laziz Three Way Berries Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Mint, 250 g' WHERE sku = 'OSS-9644' AND name = 'Laziz Mint Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Honeydew, 250 g' WHERE sku = 'OSS-9645' AND name = 'Laziz Honeydew Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Lemon Ice, 250 g' WHERE sku = 'OSS-9646' AND name = 'Laziz Lemon Ice Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Margarita Lemon, 250 g' WHERE sku = 'OSS-9647' AND name = 'Laziz Margarita Lemon Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Vanilla, 250 g' WHERE sku = 'OSS-9648' AND name = 'Laziz Vanilla Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Guava, 250 g' WHERE sku = 'OSS-9649' AND name = 'Laziz Guava Herbal Molasses';
--   UPDATE products SET name = 'Laziz Herbal Molasses Grape Mint, 250 g' WHERE sku = 'OSS-9650' AND name = 'Laziz Grape Mint Herbal Molasses';
--   UPDATE products SET name = 'Karizma Herbal Molasses Guava, 250 g' WHERE sku = 'OSS-9661' AND name = 'Karizma Guava Herbal Molasses, 250 g';
--   UPDATE products SET name = 'Karizma Herbal Molasses Mango, 250 g' WHERE sku = 'OSS-9662' AND name = 'Karizma Mango Herbal Molasses, 250 g';
--   UPDATE products SET name = 'Karizma Herbal Molasses Grapefruit, 250 g' WHERE sku = 'OSS-9664' AND name = 'Karizma Grapefruit Herbal Molasses, 250 g';
--   UPDATE products SET name = 'Sultana Herbal Molasses Orange Mint, 250 g' WHERE sku = 'OSS-9671' AND name = 'Sultana Orange Mint Herbal Molasses';
--   UPDATE products SET name = 'Majalis Herbal Molasses Mint, 250 g' WHERE sku = 'OSS-9681' AND name = 'Majalis Mint Herbal Molasses';
--   UPDATE products SET name = 'Majalis Herbal Molasses Lemon Mint, 250 g' WHERE sku = 'OSS-9682' AND name = 'Majalis Lemon Mint Herbal Molasses';
--   UPDATE products SET name = 'Majalis Herbal Molasses 69, 250 g' WHERE sku = 'OSS-9683' AND name = 'Majalis 69 Herbal Molasses';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110002', json_object('name', 'HMD Tray Y03'), json_object('name', 'Hookah Heat Management Tray Y03', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110002' AND name = 'HMD Tray Y03');
UPDATE products SET name = 'Hookah Heat Management Tray Y03', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110002' AND name = 'HMD Tray Y03';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110003', json_object('name', 'HMD Tray Y05'), json_object('name', 'Hookah Heat Management Tray Y05', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110003' AND name = 'HMD Tray Y05');
UPDATE products SET name = 'Hookah Heat Management Tray Y05', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110003' AND name = 'HMD Tray Y05';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110004', json_object('name', 'Spider HMD'), json_object('name', 'Spider Hookah Heat Management Device', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110004' AND name = 'Spider HMD');
UPDATE products SET name = 'Spider Hookah Heat Management Device', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110004' AND name = 'Spider HMD';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110005', json_object('name', 'Frankfurt Classic HMD'), json_object('name', 'Frankfurt Classic Hookah Heat Management Device', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110005' AND name = 'Frankfurt Classic HMD');
UPDATE products SET name = 'Frankfurt Classic Hookah Heat Management Device', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110005' AND name = 'Frankfurt Classic HMD';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110009', json_object('name', 'Big HMD 07'), json_object('name', 'Hookah Heat Management Device 07, large', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110009' AND name = 'Big HMD 07');
UPDATE products SET name = 'Hookah Heat Management Device 07, large', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110009' AND name = 'Big HMD 07';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110010', json_object('name', 'HMD King'), json_object('name', 'King Hookah Heat Management Device', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110010' AND name = 'HMD King');
UPDATE products SET name = 'King Hookah Heat Management Device', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110010' AND name = 'HMD King';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110011', json_object('name', 'Ice Hose'), json_object('name', 'Ice Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110011' AND name = 'Ice Hose');
UPDATE products SET name = 'Ice Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110011' AND name = 'Ice Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110012', json_object('name', 'Black Charcoal Holder'), json_object('name', 'Hookah Charcoal Holder, closed basket', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110012' AND name = 'Black Charcoal Holder');
UPDATE products SET name = 'Hookah Charcoal Holder, closed basket', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110012' AND name = 'Black Charcoal Holder';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110013', json_object('name', 'Charcoal Holder'), json_object('name', 'Hookah Charcoal Holder, wire frame', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110013' AND name = 'Charcoal Holder');
UPDATE products SET name = 'Hookah Charcoal Holder, wire frame', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110013' AND name = 'Charcoal Holder';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110014', json_object('name', 'Charcoal Burner Turbo'), json_object('name', 'Turbo Hookah Charcoal Burner', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110014' AND name = 'Charcoal Burner Turbo');
UPDATE products SET name = 'Turbo Hookah Charcoal Burner', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110014' AND name = 'Charcoal Burner Turbo';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110015', json_object('name', 'Charcoal Burner, Big'), json_object('name', 'Hookah Charcoal Burner, large', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110015' AND name = 'Charcoal Burner, Big');
UPDATE products SET name = 'Hookah Charcoal Burner, large', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110015' AND name = 'Charcoal Burner, Big';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110016', json_object('name', 'Flat Rope Bowl'), json_object('name', 'Rope-Wrapped Hookah Bowl, flat top', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110016' AND name = 'Flat Rope Bowl');
UPDATE products SET name = 'Rope-Wrapped Hookah Bowl, flat top', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110016' AND name = 'Flat Rope Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110017', json_object('name', 'Rope Bowl'), json_object('name', 'Rope-Wrapped Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110017' AND name = 'Rope Bowl');
UPDATE products SET name = 'Rope-Wrapped Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110017' AND name = 'Rope Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110018', json_object('name', 'Bowl 3'), json_object('name', 'Hookah Bowl No. 3', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110018' AND name = 'Bowl 3');
UPDATE products SET name = 'Hookah Bowl No. 3', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110018' AND name = 'Bowl 3';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110019', json_object('name', 'Bowl C-07'), json_object('name', 'Hookah Bowl C-07', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110019' AND name = 'Bowl C-07');
UPDATE products SET name = 'Hookah Bowl C-07', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110019' AND name = 'Bowl C-07';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110020', json_object('name', 'D-61 Bowl'), json_object('name', 'Hookah Bowl D-61', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110020' AND name = 'D-61 Bowl');
UPDATE products SET name = 'Hookah Bowl D-61', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110020' AND name = 'D-61 Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110021', json_object('name', 'Silicone Bowl'), json_object('name', 'Silicone Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110021' AND name = 'Silicone Bowl');
UPDATE products SET name = 'Silicone Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110021' AND name = 'Silicone Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110022', json_object('name', 'Ice Cream Bowl'), json_object('name', 'Ice Cream Cone Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110022' AND name = 'Ice Cream Bowl');
UPDATE products SET name = 'Ice Cream Cone Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110022' AND name = 'Ice Cream Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110023', json_object('name', 'Mouthpiece'), json_object('name', 'Hookah Mouthpiece', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110023' AND name = 'Mouthpiece');
UPDATE products SET name = 'Hookah Mouthpiece', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110023' AND name = 'Mouthpiece';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110025', json_object('name', 'Bowl Rubber'), json_object('name', 'Hookah Bowl Grommet', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110025' AND name = 'Bowl Rubber');
UPDATE products SET name = 'Hookah Bowl Grommet', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110025' AND name = 'Bowl Rubber';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110026', json_object('name', 'Hose Rubber'), json_object('name', 'Hookah Hose Grommet', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110026' AND name = 'Hose Rubber');
UPDATE products SET name = 'Hookah Hose Grommet', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110026' AND name = 'Hose Rubber';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110027', json_object('name', 'Hose Spring'), json_object('name', 'Hookah Hose Spring', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110027' AND name = 'Hose Spring');
UPDATE products SET name = 'Hookah Hose Spring', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110027' AND name = 'Hose Spring';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110028', json_object('name', 'Two-Hose Connector'), json_object('name', 'Two-Hose Hookah Connector', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110028' AND name = 'Two-Hose Connector');
UPDATE products SET name = 'Two-Hose Hookah Connector', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110028' AND name = 'Two-Hose Connector';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110029', json_object('name', 'Replacement Glass Bowl'), json_object('name', 'Replacement Glass Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110029' AND name = 'Replacement Glass Bowl');
UPDATE products SET name = 'Replacement Glass Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110029' AND name = 'Replacement Glass Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110030', json_object('name', 'Replacement Screen'), json_object('name', 'Replacement Hookah Screen', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110030' AND name = 'Replacement Screen');
UPDATE products SET name = 'Replacement Hookah Screen', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110030' AND name = 'Replacement Screen';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110031', json_object('name', 'Stem Brush, Long'), json_object('name', 'Hookah Stem Brush, long', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110031' AND name = 'Stem Brush, Long');
UPDATE products SET name = 'Hookah Stem Brush, long', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110031' AND name = 'Stem Brush, Long';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110032', json_object('name', 'Stem Brushes, Short'), json_object('name', 'Hookah Stem Brushes, short', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110032' AND name = 'Stem Brushes, Short');
UPDATE products SET name = 'Hookah Stem Brushes, short', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110032' AND name = 'Stem Brushes, Short';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110033', json_object('name', 'Charcoal Tongs No. 83'), json_object('name', 'Hookah Charcoal Tongs No. 83', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110033' AND name = 'Charcoal Tongs No. 83');
UPDATE products SET name = 'Hookah Charcoal Tongs No. 83', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110033' AND name = 'Charcoal Tongs No. 83';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110034', json_object('name', 'Charcoal Tongs No. 84'), json_object('name', 'Hookah Charcoal Tongs No. 84', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110034' AND name = 'Charcoal Tongs No. 84');
UPDATE products SET name = 'Hookah Charcoal Tongs No. 84', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110034' AND name = 'Charcoal Tongs No. 84';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110035', json_object('name', 'Clear Glass Base'), json_object('name', 'Glass Hookah Base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110035' AND name = 'Clear Glass Base');
UPDATE products SET name = 'Glass Hookah Base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110035' AND name = 'Clear Glass Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110036', json_object('name', 'Clear Black Glass Base'), json_object('name', 'Glass Hookah Base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110036' AND name = 'Clear Black Glass Base');
UPDATE products SET name = 'Glass Hookah Base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110036' AND name = 'Clear Black Glass Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110037', json_object('name', 'Crystal Drip Glass Base'), json_object('name', 'Crystal Drip Glass Hookah Base, diamond cut', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110037' AND name = 'Crystal Drip Glass Base');
UPDATE products SET name = 'Crystal Drip Glass Hookah Base, diamond cut', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110037' AND name = 'Crystal Drip Glass Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110038', json_object('name', 'Crystal Drip Glass Base, Clear Black'), json_object('name', 'Crystal Drip Glass Hookah Base, shard cut', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110038' AND name = 'Crystal Drip Glass Base, Clear Black');
UPDATE products SET name = 'Crystal Drip Glass Hookah Base, shard cut', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110038' AND name = 'Crystal Drip Glass Base, Clear Black';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-110039', json_object('name', 'Glass Base without Lid (L)'), json_object('name', 'Glass Hookah Base without Lid, large', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-110039' AND name = 'Glass Base without Lid (L)');
UPDATE products SET name = 'Glass Hookah Base without Lid, large', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-110039' AND name = 'Glass Base without Lid (L)';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120001', json_object('name', 'Aljomeyra Disposable Hose'), json_object('name', 'Aljomeyra Disposable Hookah Hose, 174 cm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120001' AND name = 'Aljomeyra Disposable Hose');
UPDATE products SET name = 'Aljomeyra Disposable Hookah Hose, 174 cm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120001' AND name = 'Aljomeyra Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120002', json_object('name', 'No-name Disposable Hose'), json_object('name', 'Disposable Hookah Hose, 71 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120002' AND name = 'No-name Disposable Hose');
UPDATE products SET name = 'Disposable Hookah Hose, 71 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120002' AND name = 'No-name Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120003', json_object('name', 'Khalil Maamoon Disposable Hose'), json_object('name', 'Khalil Maamoon Disposable Hookah Hose, 61 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120003' AND name = 'Khalil Maamoon Disposable Hose');
UPDATE products SET name = 'Khalil Maamoon Disposable Hookah Hose, 61 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120003' AND name = 'Khalil Maamoon Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120004', json_object('name', 'Alwan Disposable Hose'), json_object('name', 'Alwan Disposable Hookah Hose, 61 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120004' AND name = 'Alwan Disposable Hose');
UPDATE products SET name = 'Alwan Disposable Hookah Hose, 61 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120004' AND name = 'Alwan Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120005', json_object('name', 'No-name hose with end and mouthpiece attachments'), json_object('name', 'Hookah Hose with Mouthpiece and End Attachments, 67 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120005' AND name = 'No-name hose with end and mouthpiece attachments');
UPDATE products SET name = 'Hookah Hose with Mouthpiece and End Attachments, 67 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120005' AND name = 'No-name hose with end and mouthpiece attachments';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120006', json_object('name', 'Super Al Ameer Disposable Hose'), json_object('name', 'Super Al Ameer Disposable Hookah Hose, 67 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120006' AND name = 'Super Al Ameer Disposable Hose');
UPDATE products SET name = 'Super Al Ameer Disposable Hookah Hose, 67 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120006' AND name = 'Super Al Ameer Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120007', json_object('name', 'Starbuzz Fabric Disposable Hose'), json_object('name', 'Starbuzz Fabric Disposable Hookah Hose, 66.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120007' AND name = 'Starbuzz Fabric Disposable Hose');
UPDATE products SET name = 'Starbuzz Fabric Disposable Hookah Hose, 66.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120007' AND name = 'Starbuzz Fabric Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120008', json_object('name', 'Simba Disposable Hose'), json_object('name', 'Simba Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120008' AND name = 'Simba Disposable Hose');
UPDATE products SET name = 'Simba Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120008' AND name = 'Simba Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120009', json_object('name', 'Simba Disposable Hose'), json_object('name', 'Simba Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120009' AND name = 'Simba Disposable Hose');
UPDATE products SET name = 'Simba Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120009' AND name = 'Simba Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120010', json_object('name', 'Crown Disposable Hose'), json_object('name', 'Crown Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120010' AND name = 'Crown Disposable Hose');
UPDATE products SET name = 'Crown Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120010' AND name = 'Crown Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120011', json_object('name', 'Platinum Disposable Hose'), json_object('name', 'Platinum Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120011' AND name = 'Platinum Disposable Hose');
UPDATE products SET name = 'Platinum Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120011' AND name = 'Platinum Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120012', json_object('name', 'Platinum Disposable Hose'), json_object('name', 'Platinum Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120012' AND name = 'Platinum Disposable Hose');
UPDATE products SET name = 'Platinum Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120012' AND name = 'Platinum Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120013', json_object('name', 'Platinum Disposable Hose'), json_object('name', 'Platinum Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120013' AND name = 'Platinum Disposable Hose');
UPDATE products SET name = 'Platinum Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120013' AND name = 'Platinum Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120014', json_object('name', 'Crystal Disposable Hose'), json_object('name', 'Crystal Disposable Hookah Hose, 69.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120014' AND name = 'Crystal Disposable Hose');
UPDATE products SET name = 'Crystal Disposable Hookah Hose, 69.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120014' AND name = 'Crystal Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120015', json_object('name', 'Zanobia Premium Ice Hose'), json_object('name', 'Zanobia Premium Ice Hookah Hose, 72 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120015' AND name = 'Zanobia Premium Ice Hose');
UPDATE products SET name = 'Zanobia Premium Ice Hookah Hose, 72 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120015' AND name = 'Zanobia Premium Ice Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120016', json_object('name', 'Zanobia Premium Ice Hose'), json_object('name', 'Zanobia Premium Ice Hookah Hose, 72 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120016' AND name = 'Zanobia Premium Ice Hose');
UPDATE products SET name = 'Zanobia Premium Ice Hookah Hose, 72 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120016' AND name = 'Zanobia Premium Ice Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120017', json_object('name', 'Zanobia Disposable Hose'), json_object('name', 'Zanobia Disposable Hookah Hose, 63 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120017' AND name = 'Zanobia Disposable Hose');
UPDATE products SET name = 'Zanobia Disposable Hookah Hose, 63 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120017' AND name = 'Zanobia Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120018', json_object('name', 'Zanobia Disposable Hose'), json_object('name', 'Zanobia Disposable Hookah Hose, 63 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120018' AND name = 'Zanobia Disposable Hose');
UPDATE products SET name = 'Zanobia Disposable Hookah Hose, 63 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120018' AND name = 'Zanobia Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120019', json_object('name', 'Zanobia Disposable Hose'), json_object('name', 'Zanobia Disposable Hookah Hose, 63 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120019' AND name = 'Zanobia Disposable Hose');
UPDATE products SET name = 'Zanobia Disposable Hookah Hose, 63 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120019' AND name = 'Zanobia Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120020', json_object('name', 'Babylon Disposable Ice Hose'), json_object('name', 'Babylon Disposable Ice Hookah Hose, 77 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120020' AND name = 'Babylon Disposable Ice Hose');
UPDATE products SET name = 'Babylon Disposable Ice Hookah Hose, 77 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120020' AND name = 'Babylon Disposable Ice Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120021', json_object('name', 'Starbuzz Ribbed Hose'), json_object('name', 'Starbuzz Ribbed Hookah Hose, 76.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120021' AND name = 'Starbuzz Ribbed Hose');
UPDATE products SET name = 'Starbuzz Ribbed Hookah Hose, 76.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120021' AND name = 'Starbuzz Ribbed Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120022', json_object('name', 'Starbuzz Ribbed Hose'), json_object('name', 'Starbuzz Ribbed Hookah Hose, 76.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120022' AND name = 'Starbuzz Ribbed Hose');
UPDATE products SET name = 'Starbuzz Ribbed Hookah Hose, 76.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120022' AND name = 'Starbuzz Ribbed Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120023', json_object('name', 'Starbuzz Ribbed Hose'), json_object('name', 'Starbuzz Ribbed Hookah Hose, 76.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120023' AND name = 'Starbuzz Ribbed Hose');
UPDATE products SET name = 'Starbuzz Ribbed Hookah Hose, 76.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120023' AND name = 'Starbuzz Ribbed Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120024', json_object('name', 'Starbuzz Ribbed Hose'), json_object('name', 'Starbuzz Ribbed Hookah Hose, 76.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120024' AND name = 'Starbuzz Ribbed Hose');
UPDATE products SET name = 'Starbuzz Ribbed Hookah Hose, 76.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120024' AND name = 'Starbuzz Ribbed Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120025', json_object('name', 'Al Ataa Disposable Hose'), json_object('name', 'Alataa Disposable Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120025' AND name = 'Al Ataa Disposable Hose');
UPDATE products SET name = 'Alataa Disposable Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120025' AND name = 'Al Ataa Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120026', json_object('name', 'Zanobia Washable Hose'), json_object('name', 'Zanobia Washable Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120026' AND name = 'Zanobia Washable Hose');
UPDATE products SET name = 'Zanobia Washable Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120026' AND name = 'Zanobia Washable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120027', json_object('name', 'Zanobia Washable Hose'), json_object('name', 'Zanobia Washable Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120027' AND name = 'Zanobia Washable Hose');
UPDATE products SET name = 'Zanobia Washable Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120027' AND name = 'Zanobia Washable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120028', json_object('name', 'Sager Washable Hose'), json_object('name', 'Sager Washable Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120028' AND name = 'Sager Washable Hose');
UPDATE products SET name = 'Sager Washable Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120028' AND name = 'Sager Washable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120029', json_object('name', 'Zanobia Hose'), json_object('name', 'Zanobia Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120029' AND name = 'Zanobia Hose');
UPDATE products SET name = 'Zanobia Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120029' AND name = 'Zanobia Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120030', json_object('name', 'Royal Disposable Hose'), json_object('name', 'Royal Disposable Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120030' AND name = 'Royal Disposable Hose');
UPDATE products SET name = 'Royal Disposable Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120030' AND name = 'Royal Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120031', json_object('name', 'Hookah Hose, Blue'), json_object('name', 'Hookah Hose', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120031' AND name = 'Hookah Hose, Blue');
UPDATE products SET name = 'Hookah Hose', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120031' AND name = 'Hookah Hose, Blue';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120032', json_object('name', 'Starbuzz Ribbed Hose'), json_object('name', 'Starbuzz Ribbed Hookah Hose, 76.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120032' AND name = 'Starbuzz Ribbed Hose');
UPDATE products SET name = 'Starbuzz Ribbed Hookah Hose, 76.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120032' AND name = 'Starbuzz Ribbed Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-120033', json_object('name', 'Simba Disposable Hose'), json_object('name', 'Simba Disposable Hookah Hose, 60.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-120033' AND name = 'Simba Disposable Hose');
UPDATE products SET name = 'Simba Disposable Hookah Hose, 60.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-120033' AND name = 'Simba Disposable Hose';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130001', json_object('name', 'Oblako Bowl'), json_object('name', 'Oblako Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130001' AND name = 'Oblako Bowl');
UPDATE products SET name = 'Oblako Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130001' AND name = 'Oblako Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130002', json_object('name', 'Oblako Bowl'), json_object('name', 'Oblako Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130002' AND name = 'Oblako Bowl');
UPDATE products SET name = 'Oblako Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130002' AND name = 'Oblako Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130003', json_object('name', 'Oblako Bowl'), json_object('name', 'Oblako Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130003' AND name = 'Oblako Bowl');
UPDATE products SET name = 'Oblako Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130003' AND name = 'Oblako Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130004', json_object('name', 'Oblako Bowl'), json_object('name', 'Oblako Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130004' AND name = 'Oblako Bowl');
UPDATE products SET name = 'Oblako Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130004' AND name = 'Oblako Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130005', json_object('name', 'Oblako Bowl'), json_object('name', 'Oblako Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130005' AND name = 'Oblako Bowl');
UPDATE products SET name = 'Oblako Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130005' AND name = 'Oblako Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130006', json_object('name', 'VON Funnel Bowl'), json_object('name', 'VON Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130006' AND name = 'VON Funnel Bowl');
UPDATE products SET name = 'VON Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130006' AND name = 'VON Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130007', json_object('name', 'VON Funnel Bowl'), json_object('name', 'VON Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130007' AND name = 'VON Funnel Bowl');
UPDATE products SET name = 'VON Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130007' AND name = 'VON Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130008', json_object('name', 'VON Funnel Bowl'), json_object('name', 'VON Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130008' AND name = 'VON Funnel Bowl');
UPDATE products SET name = 'VON Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130008' AND name = 'VON Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130009', json_object('name', 'VON Funnel Bowl'), json_object('name', 'VON Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130009' AND name = 'VON Funnel Bowl');
UPDATE products SET name = 'VON Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130009' AND name = 'VON Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130010', json_object('name', 'VON Funnel Bowl'), json_object('name', 'VON Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130010' AND name = 'VON Funnel Bowl');
UPDATE products SET name = 'VON Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130010' AND name = 'VON Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130011', json_object('name', 'VON Short Bowl'), json_object('name', 'VON Short Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130011' AND name = 'VON Short Bowl');
UPDATE products SET name = 'VON Short Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130011' AND name = 'VON Short Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130012', json_object('name', 'VON Short Bowl'), json_object('name', 'VON Short Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130012' AND name = 'VON Short Bowl');
UPDATE products SET name = 'VON Short Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130012' AND name = 'VON Short Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130013', json_object('name', 'VON Ribbed Bowl'), json_object('name', 'VON Ribbed Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130013' AND name = 'VON Ribbed Bowl');
UPDATE products SET name = 'VON Ribbed Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130013' AND name = 'VON Ribbed Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130014', json_object('name', 'VON Speckled Bowl'), json_object('name', 'VON Speckled Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130014' AND name = 'VON Speckled Bowl');
UPDATE products SET name = 'VON Speckled Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130014' AND name = 'VON Speckled Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130015', json_object('name', 'TAS Bowl'), json_object('name', 'TAS Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130015' AND name = 'TAS Bowl');
UPDATE products SET name = 'TAS Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130015' AND name = 'TAS Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130016', json_object('name', 'TAS Bowl'), json_object('name', 'TAS Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130016' AND name = 'TAS Bowl');
UPDATE products SET name = 'TAS Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130016' AND name = 'TAS Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130017', json_object('name', 'TAS Bowl'), json_object('name', 'TAS Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130017' AND name = 'TAS Bowl');
UPDATE products SET name = 'TAS Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130017' AND name = 'TAS Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130018', json_object('name', 'Yahya Bowl'), json_object('name', 'Yahya Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130018' AND name = 'Yahya Bowl');
UPDATE products SET name = 'Yahya Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130018' AND name = 'Yahya Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130019', json_object('name', 'Yahya Bowl'), json_object('name', 'Yahya Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130019' AND name = 'Yahya Bowl');
UPDATE products SET name = 'Yahya Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130019' AND name = 'Yahya Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130020', json_object('name', 'Zanobia Bowl'), json_object('name', 'Zanobia Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130020' AND name = 'Zanobia Bowl');
UPDATE products SET name = 'Zanobia Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130020' AND name = 'Zanobia Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130021', json_object('name', 'Zanobia Bowl'), json_object('name', 'Zanobia Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130021' AND name = 'Zanobia Bowl');
UPDATE products SET name = 'Zanobia Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130021' AND name = 'Zanobia Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130022', json_object('name', 'Zanobia Bowl'), json_object('name', 'Zanobia Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130022' AND name = 'Zanobia Bowl');
UPDATE products SET name = 'Zanobia Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130022' AND name = 'Zanobia Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130023', json_object('name', 'Zanobia Bowl'), json_object('name', 'Zanobia Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130023' AND name = 'Zanobia Bowl');
UPDATE products SET name = 'Zanobia Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130023' AND name = 'Zanobia Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130024', json_object('name', 'Zanobia Multi-hole Bowl'), json_object('name', 'Zanobia Egyptian Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130024' AND name = 'Zanobia Multi-hole Bowl');
UPDATE products SET name = 'Zanobia Egyptian Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130024' AND name = 'Zanobia Multi-hole Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130025', json_object('name', 'Zanobia Multi-hole Bowl'), json_object('name', 'Zanobia Egyptian Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130025' AND name = 'Zanobia Multi-hole Bowl');
UPDATE products SET name = 'Zanobia Egyptian Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130025' AND name = 'Zanobia Multi-hole Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130026', json_object('name', 'Zanobia Multi-hole Bowl'), json_object('name', 'Zanobia Egyptian Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130026' AND name = 'Zanobia Multi-hole Bowl');
UPDATE products SET name = 'Zanobia Egyptian Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130026' AND name = 'Zanobia Multi-hole Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130027', json_object('name', 'Zanobia Multi-hole Bowl'), json_object('name', 'Zanobia Egyptian Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130027' AND name = 'Zanobia Multi-hole Bowl');
UPDATE products SET name = 'Zanobia Egyptian Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130027' AND name = 'Zanobia Multi-hole Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130028', json_object('name', 'Zanobia Star Bowl'), json_object('name', 'Zanobia Star Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130028' AND name = 'Zanobia Star Bowl');
UPDATE products SET name = 'Zanobia Star Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130028' AND name = 'Zanobia Star Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130029', json_object('name', 'Hexagon Bowl'), json_object('name', 'Hexagon Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130029' AND name = 'Hexagon Bowl');
UPDATE products SET name = 'Hexagon Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130029' AND name = 'Hexagon Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130030', json_object('name', 'Hexagon Bowl'), json_object('name', 'Hexagon Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130030' AND name = 'Hexagon Bowl');
UPDATE products SET name = 'Hexagon Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130030' AND name = 'Hexagon Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130031', json_object('name', 'Two-tone Funnel Bowl'), json_object('name', 'Glazed Phunnel Bowl, clay stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130031' AND name = 'Two-tone Funnel Bowl');
UPDATE products SET name = 'Glazed Phunnel Bowl, clay stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130031' AND name = 'Two-tone Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130032', json_object('name', 'Two-tone Funnel Bowl'), json_object('name', 'Glazed Phunnel Bowl, clay stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130032' AND name = 'Two-tone Funnel Bowl');
UPDATE products SET name = 'Glazed Phunnel Bowl, clay stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130032' AND name = 'Two-tone Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130033', json_object('name', 'Two-tone Funnel Bowl'), json_object('name', 'Glazed Phunnel Bowl, clay stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130033' AND name = 'Two-tone Funnel Bowl');
UPDATE products SET name = 'Glazed Phunnel Bowl, clay stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130033' AND name = 'Two-tone Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130034', json_object('name', 'Speckled Funnel Bowl'), json_object('name', 'Speckled Phunnel Bowl, waisted stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130034' AND name = 'Speckled Funnel Bowl');
UPDATE products SET name = 'Speckled Phunnel Bowl, waisted stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130034' AND name = 'Speckled Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130035', json_object('name', 'Hexagon-stem Funnel Bowl'), json_object('name', 'Phunnel Bowl, hexagon stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130035' AND name = 'Hexagon-stem Funnel Bowl');
UPDATE products SET name = 'Phunnel Bowl, hexagon stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130035' AND name = 'Hexagon-stem Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130036', json_object('name', 'Glazed Multi-hole Bowl'), json_object('name', 'Glazed Egyptian Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130036' AND name = 'Glazed Multi-hole Bowl');
UPDATE products SET name = 'Glazed Egyptian Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130036' AND name = 'Glazed Multi-hole Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130037', json_object('name', 'Glazed Multi-hole Bowl'), json_object('name', 'Glazed Egyptian Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130037' AND name = 'Glazed Multi-hole Bowl');
UPDATE products SET name = 'Glazed Egyptian Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130037' AND name = 'Glazed Multi-hole Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130038', json_object('name', 'Matte Clay Bowl'), json_object('name', 'Matte Clay Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130038' AND name = 'Matte Clay Bowl');
UPDATE products SET name = 'Matte Clay Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130038' AND name = 'Matte Clay Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130039', json_object('name', 'Matte Clay Bowl'), json_object('name', 'Matte Clay Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130039' AND name = 'Matte Clay Bowl');
UPDATE products SET name = 'Matte Clay Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130039' AND name = 'Matte Clay Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130040', json_object('name', 'Horned Head Bowl with Glass Top'), json_object('name', 'Horned Head Hookah Bowl with Glass Top', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130040' AND name = 'Horned Head Bowl with Glass Top');
UPDATE products SET name = 'Horned Head Hookah Bowl with Glass Top', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130040' AND name = 'Horned Head Bowl with Glass Top';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130041', json_object('name', 'Horned Head Bowl with Glass Top'), json_object('name', 'Horned Head Hookah Bowl with Glass Top', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130041' AND name = 'Horned Head Bowl with Glass Top');
UPDATE products SET name = 'Horned Head Hookah Bowl with Glass Top', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130041' AND name = 'Horned Head Bowl with Glass Top';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130042', json_object('name', 'Horned Head Bowl with Glass Top'), json_object('name', 'Horned Head Hookah Bowl with Glass Top', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130042' AND name = 'Horned Head Bowl with Glass Top');
UPDATE products SET name = 'Horned Head Hookah Bowl with Glass Top', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130042' AND name = 'Horned Head Bowl with Glass Top';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130043', json_object('name', 'Horned Head Bowl with Glass Top'), json_object('name', 'Horned Head Hookah Bowl with Glass Top', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130043' AND name = 'Horned Head Bowl with Glass Top');
UPDATE products SET name = 'Horned Head Hookah Bowl with Glass Top', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130043' AND name = 'Horned Head Bowl with Glass Top';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130044', json_object('name', 'Glass Bowl on Silicone Base'), json_object('name', 'Glass Hookah Bowl on Silicone Base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130044' AND name = 'Glass Bowl on Silicone Base');
UPDATE products SET name = 'Glass Hookah Bowl on Silicone Base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130044' AND name = 'Glass Bowl on Silicone Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130045', json_object('name', 'Glass Bowl on Silicone Base'), json_object('name', 'Glass Hookah Bowl on Silicone Base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130045' AND name = 'Glass Bowl on Silicone Base');
UPDATE products SET name = 'Glass Hookah Bowl on Silicone Base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130045' AND name = 'Glass Bowl on Silicone Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130046', json_object('name', 'Glass Bowl on Silicone Base'), json_object('name', 'Glass Hookah Bowl on Silicone Base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130046' AND name = 'Glass Bowl on Silicone Base');
UPDATE products SET name = 'Glass Hookah Bowl on Silicone Base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130046' AND name = 'Glass Bowl on Silicone Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130047', json_object('name', 'Glass Bowl on Painted Base'), json_object('name', 'Glass Hookah Bowl on Painted Base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130047' AND name = 'Glass Bowl on Painted Base');
UPDATE products SET name = 'Glass Hookah Bowl on Painted Base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130047' AND name = 'Glass Bowl on Painted Base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130048', json_object('name', 'Silicone Bowl with Clay Insert'), json_object('name', 'Silicone Hookah Bowl with Clay Insert', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130048' AND name = 'Silicone Bowl with Clay Insert');
UPDATE products SET name = 'Silicone Hookah Bowl with Clay Insert', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130048' AND name = 'Silicone Bowl with Clay Insert';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130049', json_object('name', 'Silicone Bowl with Clay Insert'), json_object('name', 'Silicone Hookah Bowl with Clay Insert', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130049' AND name = 'Silicone Bowl with Clay Insert');
UPDATE products SET name = 'Silicone Hookah Bowl with Clay Insert', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130049' AND name = 'Silicone Bowl with Clay Insert';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130050', json_object('name', 'Silicone Bowl with Clay Insert'), json_object('name', 'Silicone Hookah Bowl with Clay Insert', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130050' AND name = 'Silicone Bowl with Clay Insert');
UPDATE products SET name = 'Silicone Hookah Bowl with Clay Insert', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130050' AND name = 'Silicone Bowl with Clay Insert';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130051', json_object('name', 'Glazed Flower Bowl'), json_object('name', 'Glazed Flower Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130051' AND name = 'Glazed Flower Bowl');
UPDATE products SET name = 'Glazed Flower Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130051' AND name = 'Glazed Flower Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130052', json_object('name', 'Glazed Flower Bowl'), json_object('name', 'Glazed Flower Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130052' AND name = 'Glazed Flower Bowl');
UPDATE products SET name = 'Glazed Flower Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130052' AND name = 'Glazed Flower Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130053', json_object('name', 'Glazed Flower Bowl'), json_object('name', 'Glazed Flower Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130053' AND name = 'Glazed Flower Bowl');
UPDATE products SET name = 'Glazed Flower Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130053' AND name = 'Glazed Flower Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130054', json_object('name', 'Glazed Flower Bowl'), json_object('name', 'Glazed Flower Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130054' AND name = 'Glazed Flower Bowl');
UPDATE products SET name = 'Glazed Flower Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130054' AND name = 'Glazed Flower Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130055', json_object('name', 'Glazed Tiered Bowl'), json_object('name', 'Glazed Tiered Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130055' AND name = 'Glazed Tiered Bowl');
UPDATE products SET name = 'Glazed Tiered Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130055' AND name = 'Glazed Tiered Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130056', json_object('name', 'Glazed Tiered Bowl'), json_object('name', 'Glazed Tiered Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130056' AND name = 'Glazed Tiered Bowl');
UPDATE products SET name = 'Glazed Tiered Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130056' AND name = 'Glazed Tiered Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130057', json_object('name', 'Glazed Tiered Bowl'), json_object('name', 'Glazed Tiered Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130057' AND name = 'Glazed Tiered Bowl');
UPDATE products SET name = 'Glazed Tiered Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130057' AND name = 'Glazed Tiered Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130058', json_object('name', 'Glazed Tiered Bowl'), json_object('name', 'Glazed Tiered Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130058' AND name = 'Glazed Tiered Bowl');
UPDATE products SET name = 'Glazed Tiered Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130058' AND name = 'Glazed Tiered Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130059', json_object('name', 'Faceted Bowl'), json_object('name', 'Faceted Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130059' AND name = 'Faceted Bowl');
UPDATE products SET name = 'Faceted Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130059' AND name = 'Faceted Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130060', json_object('name', 'Metallic-rim Bowl'), json_object('name', 'Metallic-Rim Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130060' AND name = 'Metallic-rim Bowl');
UPDATE products SET name = 'Metallic-Rim Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130060' AND name = 'Metallic-rim Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130061', json_object('name', 'Metallic-rim Bowl'), json_object('name', 'Metallic-Rim Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130061' AND name = 'Metallic-rim Bowl');
UPDATE products SET name = 'Metallic-Rim Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130061' AND name = 'Metallic-rim Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130062', json_object('name', 'Carved Face Bowl'), json_object('name', 'Carved Face Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130062' AND name = 'Carved Face Bowl');
UPDATE products SET name = 'Carved Face Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130062' AND name = 'Carved Face Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130063', json_object('name', 'Pirate Head Bowl'), json_object('name', 'Pirate Head Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130063' AND name = 'Pirate Head Bowl');
UPDATE products SET name = 'Pirate Head Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130063' AND name = 'Pirate Head Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130064', json_object('name', 'Glass Bowl with Screen'), json_object('name', 'Glass Hookah Bowl with Screen', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130064' AND name = 'Glass Bowl with Screen');
UPDATE products SET name = 'Glass Hookah Bowl with Screen', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130064' AND name = 'Glass Bowl with Screen';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130065', json_object('name', 'Silicone Bowl with Metal Insert'), json_object('name', 'Silicone Hookah Bowl with Metal Insert', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130065' AND name = 'Silicone Bowl with Metal Insert');
UPDATE products SET name = 'Silicone Hookah Bowl with Metal Insert', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130065' AND name = 'Silicone Bowl with Metal Insert';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130066', json_object('name', 'Quasar Bowl with Heat Management Device'), json_object('name', 'Quasar Hookah Bowl with Heat Management Device', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130066' AND name = 'Quasar Bowl with Heat Management Device');
UPDATE products SET name = 'Quasar Hookah Bowl with Heat Management Device', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130066' AND name = 'Quasar Bowl with Heat Management Device';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130067', json_object('name', 'Quasar Bowl with Heat Management Device'), json_object('name', 'Quasar Hookah Bowl with Heat Management Device', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130067' AND name = 'Quasar Bowl with Heat Management Device');
UPDATE products SET name = 'Quasar Hookah Bowl with Heat Management Device', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130067' AND name = 'Quasar Bowl with Heat Management Device';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130068', json_object('name', 'Small Glazed Funnel Bowl'), json_object('name', 'Small Glazed Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130068' AND name = 'Small Glazed Funnel Bowl');
UPDATE products SET name = 'Small Glazed Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130068' AND name = 'Small Glazed Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130069', json_object('name', 'Small Glazed Funnel Bowl'), json_object('name', 'Small Glazed Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130069' AND name = 'Small Glazed Funnel Bowl');
UPDATE products SET name = 'Small Glazed Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130069' AND name = 'Small Glazed Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130071', json_object('name', 'Glazed Bowl, stacked bulb stem'), json_object('name', 'Glazed Hookah Bowl, stacked bulb stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130071' AND name = 'Glazed Bowl, stacked bulb stem');
UPDATE products SET name = 'Glazed Hookah Bowl, stacked bulb stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130071' AND name = 'Glazed Bowl, stacked bulb stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130072', json_object('name', 'Glazed Cup Bowl, bulb foot'), json_object('name', 'Glazed Cup Hookah Bowl, bulb foot', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130072' AND name = 'Glazed Cup Bowl, bulb foot');
UPDATE products SET name = 'Glazed Cup Hookah Bowl, bulb foot', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130072' AND name = 'Glazed Cup Bowl, bulb foot';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130073', json_object('name', 'Clay Funnel Bowl, small'), json_object('name', 'Clay Multi-Hole Hookah Bowl, small', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130073' AND name = 'Clay Funnel Bowl, small');
UPDATE products SET name = 'Clay Multi-Hole Hookah Bowl, small', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130073' AND name = 'Clay Funnel Bowl, small';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130074', json_object('name', 'Glazed Cup Bowl, waisted foot'), json_object('name', 'Glazed Cup Hookah Bowl, waisted foot', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130074' AND name = 'Glazed Cup Bowl, waisted foot');
UPDATE products SET name = 'Glazed Cup Hookah Bowl, waisted foot', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130074' AND name = 'Glazed Cup Bowl, waisted foot';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130075', json_object('name', 'Clay Bowl, ringed stem'), json_object('name', 'Clay Hookah Bowl, ringed stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130075' AND name = 'Clay Bowl, ringed stem');
UPDATE products SET name = 'Clay Hookah Bowl, ringed stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130075' AND name = 'Clay Bowl, ringed stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130077', json_object('name', 'Two-tone Glazed Bowl, ringed stem'), json_object('name', 'Glazed Hookah Bowl, ringed stem, unglazed inside', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130077' AND name = 'Two-tone Glazed Bowl, ringed stem');
UPDATE products SET name = 'Glazed Hookah Bowl, ringed stem, unglazed inside', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130077' AND name = 'Two-tone Glazed Bowl, ringed stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130078', json_object('name', 'Clay Funnel Bowl, wide rim'), json_object('name', 'Clay Multi-Hole Hookah Bowl, wide rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130078' AND name = 'Clay Funnel Bowl, wide rim');
UPDATE products SET name = 'Clay Multi-Hole Hookah Bowl, wide rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130078' AND name = 'Clay Funnel Bowl, wide rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130079', json_object('name', 'Metallic-rim Bowl, textured vase stem'), json_object('name', 'Metallic-Rim Hookah Bowl, textured vase stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130079' AND name = 'Metallic-rim Bowl, textured vase stem');
UPDATE products SET name = 'Metallic-Rim Hookah Bowl, textured vase stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130079' AND name = 'Metallic-rim Bowl, textured vase stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130080', json_object('name', 'Metallic-rim Bowl, textured vase stem'), json_object('name', 'Metallic-Rim Hookah Bowl, textured vase stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130080' AND name = 'Metallic-rim Bowl, textured vase stem');
UPDATE products SET name = 'Metallic-Rim Hookah Bowl, textured vase stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130080' AND name = 'Metallic-rim Bowl, textured vase stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130081', json_object('name', 'MYA Bowl, ribbed top'), json_object('name', 'MYA Hookah Bowl, ribbed top', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130081' AND name = 'MYA Bowl, ribbed top');
UPDATE products SET name = 'MYA Hookah Bowl, ribbed top', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130081' AND name = 'MYA Bowl, ribbed top';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130083', json_object('name', 'Matte Black Bowl, banded foot'), json_object('name', 'Matte Hookah Bowl, banded foot', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130083' AND name = 'Matte Black Bowl, banded foot');
UPDATE products SET name = 'Matte Hookah Bowl, banded foot', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130083' AND name = 'Matte Black Bowl, banded foot';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130085', json_object('name', 'Glazed Bowl, stacked stem'), json_object('name', 'Glazed Hookah Bowl, stacked stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130085' AND name = 'Glazed Bowl, stacked stem');
UPDATE products SET name = 'Glazed Hookah Bowl, stacked stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130085' AND name = 'Glazed Bowl, stacked stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130086', json_object('name', 'Small Glazed Funnel Bowl'), json_object('name', 'Small Glazed Phunnel Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130086' AND name = 'Small Glazed Funnel Bowl');
UPDATE products SET name = 'Small Glazed Phunnel Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130086' AND name = 'Small Glazed Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130088', json_object('name', 'Clay Bowl, dimpled egg shape'), json_object('name', 'Clay Hookah Bowl, dimpled egg shape', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130088' AND name = 'Clay Bowl, dimpled egg shape');
UPDATE products SET name = 'Clay Hookah Bowl, dimpled egg shape', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130088' AND name = 'Clay Bowl, dimpled egg shape';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130089', json_object('name', 'Clay Bowl, flared rim'), json_object('name', 'Clay Hookah Bowl, flared rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130089' AND name = 'Clay Bowl, flared rim');
UPDATE products SET name = 'Clay Hookah Bowl, flared rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130089' AND name = 'Clay Bowl, flared rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130091', json_object('name', 'Glazed Bowl, ringed stem'), json_object('name', 'Glazed Hookah Bowl, ringed stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130091' AND name = 'Glazed Bowl, ringed stem');
UPDATE products SET name = 'Glazed Hookah Bowl, ringed stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130091' AND name = 'Glazed Bowl, ringed stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130092', json_object('name', 'Glazed Bowl, cream rim'), json_object('name', 'Glazed Hookah Bowl, banded rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130092' AND name = 'Glazed Bowl, cream rim');
UPDATE products SET name = 'Glazed Hookah Bowl, banded rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130092' AND name = 'Glazed Bowl, cream rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130093', json_object('name', 'MYA Bowl, straight stem'), json_object('name', 'MYA Hookah Bowl, straight stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130093' AND name = 'MYA Bowl, straight stem');
UPDATE products SET name = 'MYA Hookah Bowl, straight stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130093' AND name = 'MYA Bowl, straight stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130094', json_object('name', 'Matte Black Bowl, glossy inside'), json_object('name', 'Matte Hookah Bowl, glazed inside', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130094' AND name = 'Matte Black Bowl, glossy inside');
UPDATE products SET name = 'Matte Hookah Bowl, glazed inside', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130094' AND name = 'Matte Black Bowl, glossy inside';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130095', json_object('name', 'Clay Bowl, patterned stem'), json_object('name', 'Clay Hookah Bowl, patterned stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130095' AND name = 'Clay Bowl, patterned stem');
UPDATE products SET name = 'Clay Hookah Bowl, patterned stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130095' AND name = 'Clay Bowl, patterned stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130096', json_object('name', 'Clay Bowl, helmet-shaped base'), json_object('name', 'Clay Hookah Bowl, helmet-shaped base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130096' AND name = 'Clay Bowl, helmet-shaped base');
UPDATE products SET name = 'Clay Hookah Bowl, helmet-shaped base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130096' AND name = 'Clay Bowl, helmet-shaped base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130098', json_object('name', 'Clay Bowl, wide rim'), json_object('name', 'Clay Hookah Bowl, wide rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130098' AND name = 'Clay Bowl, wide rim');
UPDATE products SET name = 'Clay Hookah Bowl, wide rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130098' AND name = 'Clay Bowl, wide rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130101', json_object('name', 'Clay Bowl, moulded lettering'), json_object('name', 'Clay Hookah Bowl, moulded lettering', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130101' AND name = 'Clay Bowl, moulded lettering');
UPDATE products SET name = 'Clay Hookah Bowl, moulded lettering', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130101' AND name = 'Clay Bowl, moulded lettering';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130102', json_object('name', 'Clay Funnel Bowl, tall'), json_object('name', 'Clay Multi-Hole Hookah Bowl, tall', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130102' AND name = 'Clay Funnel Bowl, tall');
UPDATE products SET name = 'Clay Multi-Hole Hookah Bowl, tall', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130102' AND name = 'Clay Funnel Bowl, tall';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130103', json_object('name', 'Textured Funnel Bowl'), json_object('name', 'Textured Multi-Hole Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130103' AND name = 'Textured Funnel Bowl');
UPDATE products SET name = 'Textured Multi-Hole Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130103' AND name = 'Textured Funnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130104', json_object('name', 'Glazed Cup Bowl, waisted foot'), json_object('name', 'Glazed Cup Hookah Bowl, waisted foot', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130104' AND name = 'Glazed Cup Bowl, waisted foot');
UPDATE products SET name = 'Glazed Cup Hookah Bowl, waisted foot', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130104' AND name = 'Glazed Cup Bowl, waisted foot';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130106', json_object('name', 'Clay Bowl, stamped foot'), json_object('name', 'Clay Hookah Bowl, stamped foot', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130106' AND name = 'Clay Bowl, stamped foot');
UPDATE products SET name = 'Clay Hookah Bowl, stamped foot', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130106' AND name = 'Clay Bowl, stamped foot';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130107', json_object('name', 'Glazed Cup Bowl, waisted foot'), json_object('name', 'Glazed Cup Hookah Bowl, waisted foot', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130107' AND name = 'Glazed Cup Bowl, waisted foot');
UPDATE products SET name = 'Glazed Cup Hookah Bowl, waisted foot', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130107' AND name = 'Glazed Cup Bowl, waisted foot';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130108', json_object('name', 'Glazed Funnel Bowl, tall'), json_object('name', 'Glazed Multi-Hole Hookah Bowl, tall', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130108' AND name = 'Glazed Funnel Bowl, tall');
UPDATE products SET name = 'Glazed Multi-Hole Hookah Bowl, tall', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130108' AND name = 'Glazed Funnel Bowl, tall';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130109', json_object('name', 'Speckled Glaze Bowl'), json_object('name', 'Speckled Glaze Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130109' AND name = 'Speckled Glaze Bowl');
UPDATE products SET name = 'Speckled Glaze Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130109' AND name = 'Speckled Glaze Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130110', json_object('name', 'Two-tone Bowl, ribbed clay stem'), json_object('name', 'Glazed Hookah Bowl, ribbed clay stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130110' AND name = 'Two-tone Bowl, ribbed clay stem');
UPDATE products SET name = 'Glazed Hookah Bowl, ribbed clay stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130110' AND name = 'Two-tone Bowl, ribbed clay stem';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130111', json_object('name', 'Speckled Glaze Bowl'), json_object('name', 'Speckled Glaze Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130111' AND name = 'Speckled Glaze Bowl');
UPDATE products SET name = 'Speckled Glaze Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130111' AND name = 'Speckled Glaze Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130113', json_object('name', 'Speckled Glaze Bowl'), json_object('name', 'Speckled Glaze Hookah Bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130113' AND name = 'Speckled Glaze Bowl');
UPDATE products SET name = 'Speckled Glaze Hookah Bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130113' AND name = 'Speckled Glaze Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-130114', json_object('name', 'Two-tone Phunnel Bowl'), json_object('name', 'Glazed Phunnel Bowl, ringed stem', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-130114' AND name = 'Two-tone Phunnel Bowl');
UPDATE products SET name = 'Glazed Phunnel Bowl, ringed stem', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-130114' AND name = 'Two-tone Phunnel Bowl';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-150001', json_object('name', 'Duracubes Coconut Charcoal Cubes, 72 cubes'), json_object('name', 'Duracubes Coconut Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-150001' AND name = 'Duracubes Coconut Charcoal Cubes, 72 cubes');
UPDATE products SET name = 'Duracubes Coconut Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-150001' AND name = 'Duracubes Coconut Charcoal Cubes, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-150002', json_object('name', 'LT Aluminium Foil'), json_object('name', 'LT Aluminium Hookah Foil', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-150002' AND name = 'LT Aluminium Foil');
UPDATE products SET name = 'LT Aluminium Hookah Foil', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-150002' AND name = 'LT Aluminium Foil';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160001', json_object('name', '7-Piece Spicy Set with Metal Stand, CYDE005/7P-2'), json_object('name', '7-Piece Spice Set with Metal Stand', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160001' AND name = '7-Piece Spicy Set with Metal Stand, CYDE005/7P-2');
UPDATE products SET name = '7-Piece Spice Set with Metal Stand', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160001' AND name = '7-Piece Spicy Set with Metal Stand, CYDE005/7P-2';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160002', json_object('name', '7-Piece Soup Set with Metal Stand, CYDE005/7P-1'), json_object('name', '7-Piece Soup Set with Metal Stand', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160002' AND name = '7-Piece Soup Set with Metal Stand, CYDE005/7P-1');
UPDATE products SET name = '7-Piece Soup Set with Metal Stand', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160002' AND name = '7-Piece Soup Set with Metal Stand, CYDE005/7P-1';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160004', json_object('name', 'BetaHoff Coffee Warmer, 13-20-27 oz'), json_object('name', 'BetaHoff Stainless Steel Coffee Warmer, 13-20-27 oz', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160004' AND name = 'BetaHoff Coffee Warmer, 13-20-27 oz');
UPDATE products SET name = 'BetaHoff Stainless Steel Coffee Warmer, 13-20-27 oz', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160004' AND name = 'BetaHoff Coffee Warmer, 13-20-27 oz';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160005', json_object('name', 'Superior Quality Fruit Tray, P143'), json_object('name', '3-Tier Fruit Tray Stand, P143', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160005' AND name = 'Superior Quality Fruit Tray, P143');
UPDATE products SET name = '3-Tier Fruit Tray Stand, P143', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160005' AND name = 'Superior Quality Fruit Tray, P143';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160006', json_object('name', 'Superior Quality Fruit Tray, P2011A'), json_object('name', '3-Tier Fruit Tray Stand, P2011A', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160006' AND name = 'Superior Quality Fruit Tray, P2011A');
UPDATE products SET name = '3-Tier Fruit Tray Stand, P2011A', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160006' AND name = 'Superior Quality Fruit Tray, P2011A';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160007', json_object('name', 'fatafeat Aluminum Pressure Cooker, 28 cm, 11 L'), json_object('name', 'Fatafeat Aluminum Pressure Cooker, 11 L, 28 cm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160007' AND name = 'fatafeat Aluminum Pressure Cooker, 28 cm, 11 L');
UPDATE products SET name = 'Fatafeat Aluminum Pressure Cooker, 11 L, 28 cm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160007' AND name = 'fatafeat Aluminum Pressure Cooker, 28 cm, 11 L';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160008', json_object('name', 'Double-Deck Heat Preservation Set, 3 Pieces'), json_object('name', '3-Piece Stainless Steel Double-Deck Heat Preservation Box Set', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160008' AND name = 'Double-Deck Heat Preservation Set, 3 Pieces');
UPDATE products SET name = '3-Piece Stainless Steel Double-Deck Heat Preservation Box Set', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160008' AND name = 'Double-Deck Heat Preservation Set, 3 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160009', json_object('name', 'Dalebrook Premium Classic Enamel Coffee Warmer Set, 6 Pieces'), json_object('name', 'Dalebrook 6-Piece Enamel Turkish Coffee Pot Set', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160009' AND name = 'Dalebrook Premium Classic Enamel Coffee Warmer Set, 6 Pieces');
UPDATE products SET name = 'Dalebrook 6-Piece Enamel Turkish Coffee Pot Set', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160009' AND name = 'Dalebrook Premium Classic Enamel Coffee Warmer Set, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160013', json_object('name', 'Round Embossed Tray, scalloped rim'), json_object('name', 'Round Embossed Serving Tray, scalloped rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160013' AND name = 'Round Embossed Tray, scalloped rim');
UPDATE products SET name = 'Round Embossed Serving Tray, scalloped rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160013' AND name = 'Round Embossed Tray, scalloped rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160014', json_object('name', 'Oval Mirror Tray, crystal rim'), json_object('name', 'Oval Mirror Serving Tray, rhinestone rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160014' AND name = 'Oval Mirror Tray, crystal rim');
UPDATE products SET name = 'Oval Mirror Serving Tray, rhinestone rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160014' AND name = 'Oval Mirror Tray, crystal rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160023', json_object('name', 'Mirror Tray, crushed-crystal border'), json_object('name', 'Mirror Serving Tray, jewelled border', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160023' AND name = 'Mirror Tray, crushed-crystal border');
UPDATE products SET name = 'Mirror Serving Tray, jewelled border', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160023' AND name = 'Mirror Tray, crushed-crystal border';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160029', json_object('name', 'Mirror Tray, beaded loop handles'), json_object('name', 'Mirror Serving Tray, beaded loop handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160029' AND name = 'Mirror Tray, beaded loop handles');
UPDATE products SET name = 'Mirror Serving Tray, beaded loop handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160029' AND name = 'Mirror Tray, beaded loop handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160030', json_object('name', 'Mirror Tray, filigree frame, bar handles'), json_object('name', 'Mirror Serving Tray, filigree frame, bar handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160030' AND name = 'Mirror Tray, filigree frame, bar handles');
UPDATE products SET name = 'Mirror Serving Tray, filigree frame, bar handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160030' AND name = 'Mirror Tray, filigree frame, bar handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160032', json_object('name', 'Glass Tray, key pattern, crystal handles'), json_object('name', 'Glass Serving Tray, key pattern, faceted handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160032' AND name = 'Glass Tray, key pattern, crystal handles');
UPDATE products SET name = 'Glass Serving Tray, key pattern, faceted handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160032' AND name = 'Glass Tray, key pattern, crystal handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160033', json_object('name', 'Mirror Tray, lattice frame, cut-out handles'), json_object('name', 'Mirror Serving Tray, lattice frame, cut-out handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160033' AND name = 'Mirror Tray, lattice frame, cut-out handles');
UPDATE products SET name = 'Mirror Serving Tray, lattice frame, cut-out handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160033' AND name = 'Mirror Tray, lattice frame, cut-out handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160034', json_object('name', 'Mirror Tray, crystal rim'), json_object('name', 'Mirror Serving Tray, rhinestone rim', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160034' AND name = 'Mirror Tray, crystal rim');
UPDATE products SET name = 'Mirror Serving Tray, rhinestone rim', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160034' AND name = 'Mirror Tray, crystal rim';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160035', json_object('name', 'Mirror Tray, coiled rim and handles'), json_object('name', 'Mirror Serving Tray, coiled rim and handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160035' AND name = 'Mirror Tray, coiled rim and handles');
UPDATE products SET name = 'Mirror Serving Tray, coiled rim and handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160035' AND name = 'Mirror Tray, coiled rim and handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160036', json_object('name', 'Octagonal Glass Tray, lace inlay'), json_object('name', 'Octagonal Glass Serving Tray, lace inlay', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160036' AND name = 'Octagonal Glass Tray, lace inlay');
UPDATE products SET name = 'Octagonal Glass Serving Tray, lace inlay', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160036' AND name = 'Octagonal Glass Tray, lace inlay';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160037', json_object('name', 'Mirror Tray, filigree frame, ornate handles'), json_object('name', 'Mirror Serving Tray, filigree frame, ornate handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160037' AND name = 'Mirror Tray, filigree frame, ornate handles');
UPDATE products SET name = 'Mirror Serving Tray, filigree frame, ornate handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160037' AND name = 'Mirror Tray, filigree frame, ornate handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160044', json_object('name', 'Hammered Rectangular Tray, lattice print, wing handles'), json_object('name', 'Hammered Rectangular Serving Tray, lattice print, wing handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160044' AND name = 'Hammered Rectangular Tray, lattice print, wing handles');
UPDATE products SET name = 'Hammered Rectangular Serving Tray, lattice print, wing handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160044' AND name = 'Hammered Rectangular Tray, lattice print, wing handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160047', json_object('name', 'Polished Teapot, tall, side handle'), json_object('name', 'Tall Polished Teapot, side handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160047' AND name = 'Polished Teapot, tall, side handle');
UPDATE products SET name = 'Tall Polished Teapot, side handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160047' AND name = 'Polished Teapot, tall, side handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160048', json_object('name', 'Faceted Kettle with Infuser, crystal knob'), json_object('name', 'Faceted Tea Kettle with Infuser, crystal knob', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160048' AND name = 'Faceted Kettle with Infuser, crystal knob');
UPDATE products SET name = 'Faceted Tea Kettle with Infuser, crystal knob', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160048' AND name = 'Faceted Kettle with Infuser, crystal knob';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160049', json_object('name', 'Faceted Kettle with Infuser, wood-look handle'), json_object('name', 'Faceted Tea Kettle with Infuser, wood-look handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160049' AND name = 'Faceted Kettle with Infuser, wood-look handle');
UPDATE products SET name = 'Faceted Tea Kettle with Infuser, wood-look handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160049' AND name = 'Faceted Kettle with Infuser, wood-look handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160051', json_object('name', 'Polished Kettle with Infuser, flat bail handle'), json_object('name', 'Polished Tea Kettle with Infuser, flat bail handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160051' AND name = 'Polished Kettle with Infuser, flat bail handle');
UPDATE products SET name = 'Polished Tea Kettle with Infuser, flat bail handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160051' AND name = 'Polished Kettle with Infuser, flat bail handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160052', json_object('name', 'Kettle with Infuser, patterned band'), json_object('name', 'Tea Kettle with Infuser, patterned band', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160052' AND name = 'Kettle with Infuser, patterned band');
UPDATE products SET name = 'Tea Kettle with Infuser, patterned band', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160052' AND name = 'Kettle with Infuser, patterned band';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160053', json_object('name', 'Speckled Kettle with Infuser'), json_object('name', 'Speckled Tea Kettle with Infuser', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160053' AND name = 'Speckled Kettle with Infuser');
UPDATE products SET name = 'Speckled Tea Kettle with Infuser', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160053' AND name = 'Speckled Kettle with Infuser';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160054', json_object('name', 'Glass Teapot Set, 5 Pieces, C9510'), json_object('name', '5-Piece Glass Teapot Set, 950 ml Pot and 4 Cups', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160054' AND name = 'Glass Teapot Set, 5 Pieces, C9510');
UPDATE products SET name = '5-Piece Glass Teapot Set, 950 ml Pot and 4 Cups', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160054' AND name = 'Glass Teapot Set, 5 Pieces, C9510';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160055', json_object('name', 'Square Golden Teapot, FH-13, 1.3 L'), json_object('name', 'Square Teapot FH-13, 1.3 L', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160055' AND name = 'Square Golden Teapot, FH-13, 1.3 L');
UPDATE products SET name = 'Square Teapot FH-13, 1.3 L', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160055' AND name = 'Square Golden Teapot, FH-13, 1.3 L';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160056', json_object('name', 'Coffee Teapot, NG-14, 1.4 L'), json_object('name', 'Coffee Teapot NG-14, 1.4 L', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160056' AND name = 'Coffee Teapot, NG-14, 1.4 L');
UPDATE products SET name = 'Coffee Teapot NG-14, 1.4 L', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160056' AND name = 'Coffee Teapot, NG-14, 1.4 L';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160057', json_object('name', 'PAÇI Glass Teapot with Infuser'), json_object('name', 'Paçi Glass Teapot with Infuser', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160057' AND name = 'PAÇI Glass Teapot with Infuser');
UPDATE products SET name = 'Paçi Glass Teapot with Infuser', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160057' AND name = 'PAÇI Glass Teapot with Infuser';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160058', json_object('name', 'Diamond-Panel Kettle, wooden knob and handle'), json_object('name', 'Diamond-Panel Tea Kettle, wooden knob and handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160058' AND name = 'Diamond-Panel Kettle, wooden knob and handle');
UPDATE products SET name = 'Diamond-Panel Tea Kettle, wooden knob and handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160058' AND name = 'Diamond-Panel Kettle, wooden knob and handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160060', json_object('name', 'Faceted Kettle with Infuser, ball knob'), json_object('name', 'Faceted Tea Kettle with Infuser, ball knob', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160060' AND name = 'Faceted Kettle with Infuser, ball knob');
UPDATE products SET name = 'Faceted Tea Kettle with Infuser, ball knob', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160060' AND name = 'Faceted Kettle with Infuser, ball knob';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160063', json_object('name', 'Glass Kettle with Infuser'), json_object('name', 'Glass Tea Kettle with Infuser', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160063' AND name = 'Glass Kettle with Infuser');
UPDATE products SET name = 'Glass Tea Kettle with Infuser', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160063' AND name = 'Glass Kettle with Infuser';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160064', json_object('name', 'Polished Kettle, wood-look handle'), json_object('name', 'Polished Tea Kettle, wood-look handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160064' AND name = 'Polished Kettle, wood-look handle');
UPDATE products SET name = 'Polished Tea Kettle, wood-look handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160064' AND name = 'Polished Kettle, wood-look handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160066', json_object('name', 'Diamond-Pattern Kettle, curved handle'), json_object('name', 'Diamond-Pattern Tea Kettle, curved handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160066' AND name = 'Diamond-Pattern Kettle, curved handle');
UPDATE products SET name = 'Diamond-Pattern Tea Kettle, curved handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160066' AND name = 'Diamond-Pattern Kettle, curved handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160067', json_object('name', 'Glossy Teapot, angled handle'), json_object('name', 'Glossy Teapot, angled side handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160067' AND name = 'Glossy Teapot, angled handle');
UPDATE products SET name = 'Glossy Teapot, angled side handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160067' AND name = 'Glossy Teapot, angled handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160068', json_object('name', 'Glossy Teapot, angled handle'), json_object('name', 'Glossy Teapot, angled side handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160068' AND name = 'Glossy Teapot, angled handle');
UPDATE products SET name = 'Glossy Teapot, angled side handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160068' AND name = 'Glossy Teapot, angled handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160069', json_object('name', 'Glossy Teapot, angled handle'), json_object('name', 'Glossy Teapot, angled side handle', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160069' AND name = 'Glossy Teapot, angled handle');
UPDATE products SET name = 'Glossy Teapot, angled side handle', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160069' AND name = 'Glossy Teapot, angled handle';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160072', json_object('name', 'ALWAYS Tea Flask, Dallah Shape'), json_object('name', 'Always Dallah Tea Flask', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160072' AND name = 'ALWAYS Tea Flask, Dallah Shape');
UPDATE products SET name = 'Always Dallah Tea Flask', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160072' AND name = 'ALWAYS Tea Flask, Dallah Shape';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160073', json_object('name', 'DAYDAYS Portable Hot & Cold Water Jug, 7.5 L x 2'), json_object('name', 'Daydays Portable Hot and Cold Water Jug, 7.5 L x 2', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160073' AND name = 'DAYDAYS Portable Hot & Cold Water Jug, 7.5 L x 2');
UPDATE products SET name = 'Daydays Portable Hot and Cold Water Jug, 7.5 L x 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160073' AND name = 'DAYDAYS Portable Hot & Cold Water Jug, 7.5 L x 2';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160074', json_object('name', 'Creativity Life Cake Moulder, 3 Pieces'), json_object('name', 'Creativity Life 3-Piece Cake Mould Set', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160074' AND name = 'Creativity Life Cake Moulder, 3 Pieces');
UPDATE products SET name = 'Creativity Life 3-Piece Cake Mould Set', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160074' AND name = 'Creativity Life Cake Moulder, 3 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160075', json_object('name', 'Yi Dian Fang Bakeware, 3 Pieces'), json_object('name', 'Yi Dian Fang 3-Piece Aluminum Bakeware Set', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160075' AND name = 'Yi Dian Fang Bakeware, 3 Pieces');
UPDATE products SET name = 'Yi Dian Fang 3-Piece Aluminum Bakeware Set', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160075' AND name = 'Yi Dian Fang Bakeware, 3 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160076', json_object('name', 'Serving Tray, leopard print, ornate handles'), json_object('name', 'Leopard Print Serving Tray, ornate handles', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160076' AND name = 'Serving Tray, leopard print, ornate handles');
UPDATE products SET name = 'Leopard Print Serving Tray, ornate handles', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160076' AND name = 'Serving Tray, leopard print, ornate handles';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160077', json_object('name', 'Serving Tray, snakeskin texture, carved frame'), json_object('name', 'Snakeskin-Texture Serving Tray, carved frame', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160077' AND name = 'Serving Tray, snakeskin texture, carved frame');
UPDATE products SET name = 'Snakeskin-Texture Serving Tray, carved frame', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160077' AND name = 'Serving Tray, snakeskin texture, carved frame';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160078', json_object('name', 'Footed Glass Bowl, oval'), json_object('name', 'Footed Glass Serving Bowl, oval', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160078' AND name = 'Footed Glass Bowl, oval');
UPDATE products SET name = 'Footed Glass Serving Bowl, oval', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160078' AND name = 'Footed Glass Bowl, oval';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160079', json_object('name', 'Parini Glass Casserole Dish with Lid & Insulated Carrier'), json_object('name', 'Parini Glass Casserole Dish with Lid and Insulated Carrier', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160079' AND name = 'Parini Glass Casserole Dish with Lid & Insulated Carrier');
UPDATE products SET name = 'Parini Glass Casserole Dish with Lid and Insulated Carrier', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160079' AND name = 'Parini Glass Casserole Dish with Lid & Insulated Carrier';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160080', json_object('name', 'Glass Candy Jar with Lid, ribbed'), json_object('name', 'Ribbed Glass Candy Jar with Lid', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160080' AND name = 'Glass Candy Jar with Lid, ribbed');
UPDATE products SET name = 'Ribbed Glass Candy Jar with Lid', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160080' AND name = 'Glass Candy Jar with Lid, ribbed';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160081', json_object('name', 'Footed Glass Bowl, wave pattern'), json_object('name', 'Footed Glass Serving Bowl, wave pattern', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160081' AND name = 'Footed Glass Bowl, wave pattern');
UPDATE products SET name = 'Footed Glass Serving Bowl, wave pattern', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160081' AND name = 'Footed Glass Bowl, wave pattern';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160082', json_object('name', 'Glass Cake Stand, bubble pattern'), json_object('name', 'Bubble Glass Cake Stand', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160082' AND name = 'Glass Cake Stand, bubble pattern');
UPDATE products SET name = 'Bubble Glass Cake Stand', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160082' AND name = 'Glass Cake Stand, bubble pattern';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160084', json_object('name', 'Fluted Tea Set with Teapot and Six Cups'), json_object('name', 'Fluted Tea Set, teapot, 6 cups, saucers, creamer and sugar bowl', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160084' AND name = 'Fluted Tea Set with Teapot and Six Cups');
UPDATE products SET name = 'Fluted Tea Set, teapot, 6 cups, saucers, creamer and sugar bowl', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160084' AND name = 'Fluted Tea Set with Teapot and Six Cups';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160085', json_object('name', 'GLASSTAR 12 Pcs Bowls and Dishes Set'), json_object('name', 'Glasstar 12-Piece Glass Bowl and Dish Set', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160085' AND name = 'GLASSTAR 12 Pcs Bowls and Dishes Set');
UPDATE products SET name = 'Glasstar 12-Piece Glass Bowl and Dish Set', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160085' AND name = 'GLASSTAR 12 Pcs Bowls and Dishes Set';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160087', json_object('name', 'King Mood Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances King Mood Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160087' AND name = 'King Mood Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances King Mood Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160087' AND name = 'King Mood Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160088', json_object('name', 'Hot Black Eau de Toilette, 100 ml'), json_object('name', 'Bernard Dimitri Hot Black Eau de Toilette, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160088' AND name = 'Hot Black Eau de Toilette, 100 ml');
UPDATE products SET name = 'Bernard Dimitri Hot Black Eau de Toilette, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160088' AND name = 'Hot Black Eau de Toilette, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160089', json_object('name', 'Bint Hooran Eau de Parfum'), json_object('name', 'Ard Al Zaafaran Bint Hooran Eau de Parfum', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160089' AND name = 'Bint Hooran Eau de Parfum');
UPDATE products SET name = 'Ard Al Zaafaran Bint Hooran Eau de Parfum', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160089' AND name = 'Bint Hooran Eau de Parfum';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160103', json_object('name', 'Victory Eau de Parfum'), json_object('name', 'Aura Fragrances Victory Eau de Parfum', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160103' AND name = 'Victory Eau de Parfum');
UPDATE products SET name = 'Aura Fragrances Victory Eau de Parfum', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160103' AND name = 'Victory Eau de Parfum';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160105', json_object('name', 'Rehlat Lattafa'), json_object('name', 'Lattafa Rehlat', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160105' AND name = 'Rehlat Lattafa');
UPDATE products SET name = 'Lattafa Rehlat', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160105' AND name = 'Rehlat Lattafa';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160107', json_object('name', 'Turab Al Dhahab Eau de Parfum, 100 ml'), json_object('name', 'Ard Al Zaafaran Turab Al Dhahab Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160107' AND name = 'Turab Al Dhahab Eau de Parfum, 100 ml');
UPDATE products SET name = 'Ard Al Zaafaran Turab Al Dhahab Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160107' AND name = 'Turab Al Dhahab Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160117', json_object('name', 'Al Fursan Concentrated Perfume Oil'), json_object('name', 'Aura Fragrances Al Fursan Concentrated Perfume Oil', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160117' AND name = 'Al Fursan Concentrated Perfume Oil');
UPDATE products SET name = 'Aura Fragrances Al Fursan Concentrated Perfume Oil', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160117' AND name = 'Al Fursan Concentrated Perfume Oil';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160118', json_object('name', 'Dream Girl Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Dream Girl Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160118' AND name = 'Dream Girl Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Dream Girl Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160118' AND name = 'Dream Girl Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160129', json_object('name', 'Blue Wave Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Blue Wave Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160129' AND name = 'Blue Wave Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Blue Wave Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160129' AND name = 'Blue Wave Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160135', json_object('name', 'Assel Oud Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Assel Oud Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160135' AND name = 'Assel Oud Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Assel Oud Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160135' AND name = 'Assel Oud Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160142', json_object('name', 'Ramz Lattafa'), json_object('name', 'Lattafa Ramz', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160142' AND name = 'Ramz Lattafa');
UPDATE products SET name = 'Lattafa Ramz', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160142' AND name = 'Ramz Lattafa';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160143', json_object('name', 'Fakhar Lattafa'), json_object('name', 'Lattafa Fakhar', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160143' AND name = 'Fakhar Lattafa');
UPDATE products SET name = 'Lattafa Fakhar', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160143' AND name = 'Fakhar Lattafa';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160154', json_object('name', 'Shams Al Emarat Khususi Eau de Parfum, 100 ml'), json_object('name', 'Ard Al Zaafaran Shams Al Emarat Khususi Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160154' AND name = 'Shams Al Emarat Khususi Eau de Parfum, 100 ml');
UPDATE products SET name = 'Ard Al Zaafaran Shams Al Emarat Khususi Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160154' AND name = 'Shams Al Emarat Khususi Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160160', json_object('name', 'Bouquet of Euphoria Eau de Parfum'), json_object('name', 'Fragrance World Bouquet of Euphoria Eau de Parfum', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160160' AND name = 'Bouquet of Euphoria Eau de Parfum');
UPDATE products SET name = 'Fragrance World Bouquet of Euphoria Eau de Parfum', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160160' AND name = 'Bouquet of Euphoria Eau de Parfum';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160161', json_object('name', 'Dirham Eau de Parfum, 100 ml'), json_object('name', 'Ard Al Zaafaran Dirham Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160161' AND name = 'Dirham Eau de Parfum, 100 ml');
UPDATE products SET name = 'Ard Al Zaafaran Dirham Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160161' AND name = 'Dirham Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160170', json_object('name', 'Le Aura Rouge Eau de Parfum, 50 ml'), json_object('name', 'Le Aura Rouge Eau de Parfum', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160170' AND name = 'Le Aura Rouge Eau de Parfum, 50 ml');
UPDATE products SET name = 'Le Aura Rouge Eau de Parfum', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160170' AND name = 'Le Aura Rouge Eau de Parfum, 50 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160171', json_object('name', 'Riwayah'), json_object('name', 'Fariis Riwayah', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160171' AND name = 'Riwayah');
UPDATE products SET name = 'Fariis Riwayah', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160171' AND name = 'Riwayah';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160174', json_object('name', 'Ameerah Al Ward Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Ameerah Al Ward Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160174' AND name = 'Ameerah Al Ward Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Ameerah Al Ward Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160174' AND name = 'Ameerah Al Ward Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160177', json_object('name', 'Hamraa Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Hamraa Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160177' AND name = 'Hamraa Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Hamraa Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160177' AND name = 'Hamraa Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160182', json_object('name', 'Fakhar Lattafa'), json_object('name', 'Lattafa Fakhar Gold', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160182' AND name = 'Fakhar Lattafa');
UPDATE products SET name = 'Lattafa Fakhar Gold', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160182' AND name = 'Fakhar Lattafa';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160187', json_object('name', 'Al Dirgham Limited Edition Eau de Parfum, 100 ml'), json_object('name', 'Ard Al Zaafaran Al Dirgham Limited Edition Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160187' AND name = 'Al Dirgham Limited Edition Eau de Parfum, 100 ml');
UPDATE products SET name = 'Ard Al Zaafaran Al Dirgham Limited Edition Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160187' AND name = 'Al Dirgham Limited Edition Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160190', json_object('name', 'Hawaii Parfum de Toilette'), json_object('name', 'Milton Lloyd Hawaii Parfum de Toilette', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160190' AND name = 'Hawaii Parfum de Toilette');
UPDATE products SET name = 'Milton Lloyd Hawaii Parfum de Toilette', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160190' AND name = 'Hawaii Parfum de Toilette';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160198', json_object('name', 'Oud Al Youm Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Oud Al Youm Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160198' AND name = 'Oud Al Youm Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Oud Al Youm Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160198' AND name = 'Oud Al Youm Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160200', json_object('name', 'Persona Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Persona Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160200' AND name = 'Persona Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Persona Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160200' AND name = 'Persona Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160214', json_object('name', 'Zaan Black Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Zaan Black Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160214' AND name = 'Zaan Black Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Zaan Black Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160214' AND name = 'Zaan Black Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160234', json_object('name', 'Kashmir Parfum de Toilette'), json_object('name', 'Milton Lloyd Kashmir Parfum de Toilette', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160234' AND name = 'Kashmir Parfum de Toilette');
UPDATE products SET name = 'Milton Lloyd Kashmir Parfum de Toilette', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160234' AND name = 'Kashmir Parfum de Toilette';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160239', json_object('name', 'Hareer Dream Eau de Parfum, 100 ml'), json_object('name', 'Aura Fragrances Hareer Dream Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160239' AND name = 'Hareer Dream Eau de Parfum, 100 ml');
UPDATE products SET name = 'Aura Fragrances Hareer Dream Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160239' AND name = 'Hareer Dream Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160240', json_object('name', 'Aromatic Rouge Eau de Parfum, 100 ml'), json_object('name', 'Maison Alhambra Aromatic Rouge Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160240' AND name = 'Aromatic Rouge Eau de Parfum, 100 ml');
UPDATE products SET name = 'Maison Alhambra Aromatic Rouge Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160240' AND name = 'Aromatic Rouge Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160245', json_object('name', 'Ghala Zayed, 100 ml'), json_object('name', 'Ghala Zayed Perfume, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160245' AND name = 'Ghala Zayed, 100 ml');
UPDATE products SET name = 'Ghala Zayed Perfume, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160245' AND name = 'Ghala Zayed, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160255', json_object('name', 'Hareem Al Sultan Eau de Parfum'), json_object('name', 'Ard Al Zaafaran Hareem Al Sultan Eau de Parfum', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160255' AND name = 'Hareem Al Sultan Eau de Parfum');
UPDATE products SET name = 'Ard Al Zaafaran Hareem Al Sultan Eau de Parfum', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160255' AND name = 'Hareem Al Sultan Eau de Parfum';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160270', json_object('name', 'Raghba Eau de Parfum, 100 ml'), json_object('name', 'Lattafa Raghba Eau de Parfum, 100 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160270' AND name = 'Raghba Eau de Parfum, 100 ml');
UPDATE products SET name = 'Lattafa Raghba Eau de Parfum, 100 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160270' AND name = 'Raghba Eau de Parfum, 100 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-160287', json_object('name', 'Saheb Intense Eau de Parfum'), json_object('name', 'Ard Al Zaafaran Saheb Intense Eau de Parfum', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-160287' AND name = 'Saheb Intense Eau de Parfum');
UPDATE products SET name = 'Ard Al Zaafaran Saheb Intense Eau de Parfum', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-160287' AND name = 'Saheb Intense Eau de Parfum';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170001', json_object('name', 'Ginkgo Leaf Wall Mirror, round'), json_object('name', 'Ginkgo Leaf Round Wall Mirror', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170001' AND name = 'Ginkgo Leaf Wall Mirror, round');
UPDATE products SET name = 'Ginkgo Leaf Round Wall Mirror', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170001' AND name = 'Ginkgo Leaf Wall Mirror, round';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170002', json_object('name', 'Petal Wall Mirror with Crystal Accents'), json_object('name', 'Petal Wall Mirror with Rhinestone Accents', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170002' AND name = 'Petal Wall Mirror with Crystal Accents');
UPDATE products SET name = 'Petal Wall Mirror with Rhinestone Accents', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170002' AND name = 'Petal Wall Mirror with Crystal Accents';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170003', json_object('name', 'Love Script Wall Clock with Crystal Accents'), json_object('name', 'Love Script Wall Clock with Rhinestone Accents', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170003' AND name = 'Love Script Wall Clock with Crystal Accents');
UPDATE products SET name = 'Love Script Wall Clock with Rhinestone Accents', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170003' AND name = 'Love Script Wall Clock with Crystal Accents';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170004', json_object('name', 'Ginkgo Leaf Wall Clock with Bead Spokes'), json_object('name', 'Ginkgo Leaf Wall Clock, bead spokes', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170004' AND name = 'Ginkgo Leaf Wall Clock with Bead Spokes');
UPDATE products SET name = 'Ginkgo Leaf Wall Clock, bead spokes', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170004' AND name = 'Ginkgo Leaf Wall Clock with Bead Spokes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170005', json_object('name', 'Mirror Petal Wall Clock with Crystal Accents'), json_object('name', 'Mirrored Petal Wall Clock with Rhinestone Accents', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170005' AND name = 'Mirror Petal Wall Clock with Crystal Accents');
UPDATE products SET name = 'Mirrored Petal Wall Clock with Rhinestone Accents', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170005' AND name = 'Mirror Petal Wall Clock with Crystal Accents';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170009', json_object('name', 'Ginkgo Sunburst Wall Mirror with Bead Spokes'), json_object('name', 'Ginkgo Sunburst Wall Mirror, bead spokes', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170009' AND name = 'Ginkgo Sunburst Wall Mirror with Bead Spokes');
UPDATE products SET name = 'Ginkgo Sunburst Wall Mirror, bead spokes', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170009' AND name = 'Ginkgo Sunburst Wall Mirror with Bead Spokes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170012', json_object('name', 'HCX Pressure Cooker, 7 L, 24 cm'), json_object('name', 'HCX Induction Pressure Cooker, 7 L, 24 cm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170012' AND name = 'HCX Pressure Cooker, 7 L, 24 cm');
UPDATE products SET name = 'HCX Induction Pressure Cooker, 7 L, 24 cm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170012' AND name = 'HCX Pressure Cooker, 7 L, 24 cm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170013', json_object('name', 'YIERLE Pressure Cooker, AL38-31-70'), json_object('name', 'Yierle Pressure Cooker, 31 L, 38 cm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170013' AND name = 'YIERLE Pressure Cooker, AL38-31-70');
UPDATE products SET name = 'Yierle Pressure Cooker, 31 L, 38 cm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170013' AND name = 'YIERLE Pressure Cooker, AL38-31-70';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170014', json_object('name', 'YUJING Glass Cups, YJZB-2407, 6 Pieces'), json_object('name', 'Yujing Glass Cups, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170014' AND name = 'YUJING Glass Cups, YJZB-2407, 6 Pieces');
UPDATE products SET name = 'Yujing Glass Cups, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170014' AND name = 'YUJING Glass Cups, YJZB-2407, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170015', json_object('name', 'BLINKMAX Coffee Cups, KTZB73, 6 Pieces'), json_object('name', 'Blinkmax Coffee Cups KTZB73, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170015' AND name = 'BLINKMAX Coffee Cups, KTZB73, 6 Pieces');
UPDATE products SET name = 'Blinkmax Coffee Cups KTZB73, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170015' AND name = 'BLINKMAX Coffee Cups, KTZB73, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170018', json_object('name', 'KING JADE Glass Cups, KJ-2405-2'), json_object('name', 'King Jade Glass Cups KJ-2405-2', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170018' AND name = 'KING JADE Glass Cups, KJ-2405-2');
UPDATE products SET name = 'King Jade Glass Cups KJ-2405-2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170018' AND name = 'KING JADE Glass Cups, KJ-2405-2';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170019', json_object('name', 'Ribbed Glass Mugs, 6 Pieces'), json_object('name', 'Ribbed Glass Mugs, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170019' AND name = 'Ribbed Glass Mugs, 6 Pieces');
UPDATE products SET name = 'Ribbed Glass Mugs, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170019' AND name = 'Ribbed Glass Mugs, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170020', json_object('name', 'Doyalex 6 Piece Mug Set, 9 oz'), json_object('name', 'Doyalex Glass Mugs, 240 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170020' AND name = 'Doyalex 6 Piece Mug Set, 9 oz');
UPDATE products SET name = 'Doyalex Glass Mugs, 240 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170020' AND name = 'Doyalex 6 Piece Mug Set, 9 oz';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170021', json_object('name', 'POUGINE Arthur Cups (small), BJB503A, 6 Pieces'), json_object('name', 'Pougine Arthur Crystal Glass Cups, small, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170021' AND name = 'POUGINE Arthur Cups (small), BJB503A, 6 Pieces');
UPDATE products SET name = 'Pougine Arthur Crystal Glass Cups, small, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170021' AND name = 'POUGINE Arthur Cups (small), BJB503A, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170022', json_object('name', 'BLINKMAX Alba Cups, KTZB88-2, 6 Pieces'), json_object('name', 'Blinkmax Alba Cups, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170022' AND name = 'BLINKMAX Alba Cups, KTZB88-2, 6 Pieces');
UPDATE products SET name = 'Blinkmax Alba Cups, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170022' AND name = 'BLINKMAX Alba Cups, KTZB88-2, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170023', json_object('name', 'JX-CX Glass Cups, 70 ml, 6 Pieces, JXZBH25002'), json_object('name', 'JX-CX Glass Cups, 70 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170023' AND name = 'JX-CX Glass Cups, 70 ml, 6 Pieces, JXZBH25002');
UPDATE products SET name = 'JX-CX Glass Cups, 70 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170023' AND name = 'JX-CX Glass Cups, 70 ml, 6 Pieces, JXZBH25002';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170024', json_object('name', 'BLINKMAX Coffee Cups, KTZB47, 6 Pieces'), json_object('name', 'Blinkmax Coffee Cups KTZB47, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170024' AND name = 'BLINKMAX Coffee Cups, KTZB47, 6 Pieces');
UPDATE products SET name = 'Blinkmax Coffee Cups KTZB47, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170024' AND name = 'BLINKMAX Coffee Cups, KTZB47, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170025', json_object('name', 'Key Pattern Glass Tumblers, 6 Pieces'), json_object('name', 'Key Pattern Glass Tumblers, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170025' AND name = 'Key Pattern Glass Tumblers, 6 Pieces');
UPDATE products SET name = 'Key Pattern Glass Tumblers, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170025' AND name = 'Key Pattern Glass Tumblers, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170026', json_object('name', 'BLINKMAX Hot Drink Glasses, 6 Pieces'), json_object('name', 'Blinkmax Hot Drink Glasses, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170026' AND name = 'BLINKMAX Hot Drink Glasses, 6 Pieces');
UPDATE products SET name = 'Blinkmax Hot Drink Glasses, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170026' AND name = 'BLINKMAX Hot Drink Glasses, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170027', json_object('name', 'Footed Glass Mugs, 10 oz, JYZB070, 2 Pieces'), json_object('name', 'Footed Glass Mugs, 10 oz, Set of 2', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170027' AND name = 'Footed Glass Mugs, 10 oz, JYZB070, 2 Pieces');
UPDATE products SET name = 'Footed Glass Mugs, 10 oz, Set of 2', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170027' AND name = 'Footed Glass Mugs, 10 oz, JYZB070, 2 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170028', json_object('name', 'LANG XU Glass Mugs, LXZB50, 300 ml, 6 Pieces'), json_object('name', 'Lang Xu Glass Mugs, 300 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170028' AND name = 'LANG XU Glass Mugs, LXZB50, 300 ml, 6 Pieces');
UPDATE products SET name = 'Lang Xu Glass Mugs, 300 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170028' AND name = 'LANG XU Glass Mugs, LXZB50, 300 ml, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170029', json_object('name', 'BLINKMAX Glass Tumblers, KTY5012, 6 Pieces'), json_object('name', 'Blinkmax Glass Tumblers, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170029' AND name = 'BLINKMAX Glass Tumblers, KTY5012, 6 Pieces');
UPDATE products SET name = 'Blinkmax Glass Tumblers, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170029' AND name = 'BLINKMAX Glass Tumblers, KTY5012, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170030', json_object('name', 'SAHAK Glass Tea Cups, SK216, 260 ml, 6 Pieces'), json_object('name', 'Sahak Glass Tea Cups, 260 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170030' AND name = 'SAHAK Glass Tea Cups, SK216, 260 ml, 6 Pieces');
UPDATE products SET name = 'Sahak Glass Tea Cups, 260 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170030' AND name = 'SAHAK Glass Tea Cups, SK216, 260 ml, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170031', json_object('name', 'LANG XU Glass Mugs, LXZB28-1, 225 ml, 6 Pieces'), json_object('name', 'Lang Xu Glass Mugs, 225 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170031' AND name = 'LANG XU Glass Mugs, LXZB28-1, 225 ml, 6 Pieces');
UPDATE products SET name = 'Lang Xu Glass Mugs, 225 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170031' AND name = 'LANG XU Glass Mugs, LXZB28-1, 225 ml, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170032', json_object('name', 'BLINKMAX Glass Mugs, 6 Pieces'), json_object('name', 'Blinkmax Glass Mugs, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170032' AND name = 'BLINKMAX Glass Mugs, 6 Pieces');
UPDATE products SET name = 'Blinkmax Glass Mugs, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170032' AND name = 'BLINKMAX Glass Mugs, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170033', json_object('name', 'G-HORSE Glass Mugs, BMZB46, 6 Pieces'), json_object('name', 'G-Horse Glass Mugs, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170033' AND name = 'G-HORSE Glass Mugs, BMZB46, 6 Pieces');
UPDATE products SET name = 'G-Horse Glass Mugs, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170033' AND name = 'G-HORSE Glass Mugs, BMZB46, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170034', json_object('name', 'Deli Glass Mugs, TZ2829, 290 ml, 6 per Set'), json_object('name', 'Deli Glass Mugs, 290 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170034' AND name = 'Deli Glass Mugs, TZ2829, 290 ml, 6 per Set');
UPDATE products SET name = 'Deli Glass Mugs, 290 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170034' AND name = 'Deli Glass Mugs, TZ2829, 290 ml, 6 per Set';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170036', json_object('name', 'Deli Glass Yin Yuan Cup and Saucer Set, 110 ml, 12 Pieces'), json_object('name', 'Deli Glass Yin Yuan 12-Piece Cup and Saucer Set, 110 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170036' AND name = 'Deli Glass Yin Yuan Cup and Saucer Set, 110 ml, 12 Pieces');
UPDATE products SET name = 'Deli Glass Yin Yuan 12-Piece Cup and Saucer Set, 110 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170036' AND name = 'Deli Glass Yin Yuan Cup and Saucer Set, 110 ml, 12 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170037', json_object('name', 'ZANOBIA Tea Glass Set, floral print, 12 Pieces'), json_object('name', 'Zanobia 12-Piece Tea Glass Set', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170037' AND name = 'ZANOBIA Tea Glass Set, floral print, 12 Pieces');
UPDATE products SET name = 'Zanobia 12-Piece Tea Glass Set', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170037' AND name = 'ZANOBIA Tea Glass Set, floral print, 12 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170038', json_object('name', 'ZANOBIA Tea Mug Set with Saucers'), json_object('name', 'Zanobia Tea Mugs with Saucers', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170038' AND name = 'ZANOBIA Tea Mug Set with Saucers');
UPDATE products SET name = 'Zanobia Tea Mugs with Saucers', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170038' AND name = 'ZANOBIA Tea Mug Set with Saucers';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170039', json_object('name', 'Deluxe Glassware Tea Set, BD4066-1, 12 Pieces'), json_object('name', '12-Piece Glass Tea Set, 6 Cups and 6 Plates', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170039' AND name = 'Deluxe Glassware Tea Set, BD4066-1, 12 Pieces');
UPDATE products SET name = '12-Piece Glass Tea Set, 6 Cups and 6 Plates', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170039' AND name = 'Deluxe Glassware Tea Set, BD4066-1, 12 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170040', json_object('name', 'Deli Glass Qingweihuan Coffee Cup and Saucer Set, 220 ml, 12 Pieces'), json_object('name', 'Deli Glass Qingweihuan 12-Piece Coffee Cup and Saucer Set, 220 ml', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170040' AND name = 'Deli Glass Qingweihuan Coffee Cup and Saucer Set, 220 ml, 12 Pieces');
UPDATE products SET name = 'Deli Glass Qingweihuan 12-Piece Coffee Cup and Saucer Set, 220 ml', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170040' AND name = 'Deli Glass Qingweihuan Coffee Cup and Saucer Set, 220 ml, 12 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170041', json_object('name', 'ALPINE Cuisine 6 PC Tea Mug Set, 195 ml'), json_object('name', 'Alpine Cuisine Tea Mugs, 195 ml, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170041' AND name = 'ALPINE Cuisine 6 PC Tea Mug Set, 195 ml');
UPDATE products SET name = 'Alpine Cuisine Tea Mugs, 195 ml, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170041' AND name = 'ALPINE Cuisine 6 PC Tea Mug Set, 195 ml';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170042', json_object('name', 'Tea Glass and Saucer Set, ornate band'), json_object('name', 'Tea Glasses with Saucers, ornate band', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170042' AND name = 'Tea Glass and Saucer Set, ornate band');
UPDATE products SET name = 'Tea Glasses with Saucers, ornate band', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170042' AND name = 'Tea Glass and Saucer Set, ornate band';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170044', json_object('name', 'Etched Glass Mugs with Round Saucers'), json_object('name', 'Etched Glass Tea Mugs with Saucers', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170044' AND name = 'Etched Glass Mugs with Round Saucers');
UPDATE products SET name = 'Etched Glass Tea Mugs with Saucers', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170044' AND name = 'Etched Glass Mugs with Round Saucers';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170046', json_object('name', 'Tea Glass and Saucer Set, ornate band'), json_object('name', 'Tea Glasses with Saucers, ornate band', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170046' AND name = 'Tea Glass and Saucer Set, ornate band');
UPDATE products SET name = 'Tea Glasses with Saucers, ornate band', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170046' AND name = 'Tea Glass and Saucer Set, ornate band';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170049', json_object('name', 'Stainless Steel Spoons, marbled handles, 6 Pieces'), json_object('name', 'Stainless Steel Spoons, marbled handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170049' AND name = 'Stainless Steel Spoons, marbled handles, 6 Pieces');
UPDATE products SET name = 'Stainless Steel Spoons, marbled handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170049' AND name = 'Stainless Steel Spoons, marbled handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170050', json_object('name', 'zhifa Spoons, marbled handles, 6 Pieces'), json_object('name', 'Zhifa Spoons, marbled handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170050' AND name = 'zhifa Spoons, marbled handles, 6 Pieces');
UPDATE products SET name = 'Zhifa Spoons, marbled handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170050' AND name = 'zhifa Spoons, marbled handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170051', json_object('name', 'Forks, chevron band handles, 6 Pieces'), json_object('name', 'Forks, chevron handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170051' AND name = 'Forks, chevron band handles, 6 Pieces');
UPDATE products SET name = 'Forks, chevron handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170051' AND name = 'Forks, chevron band handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170052', json_object('name', 'Forks, swoosh handles, 6 Pieces'), json_object('name', 'Forks, swoosh handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170052' AND name = 'Forks, swoosh handles, 6 Pieces');
UPDATE products SET name = 'Forks, swoosh handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170052' AND name = 'Forks, swoosh handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170053', json_object('name', 'Forks, embossed handles, 6 Pieces'), json_object('name', 'Forks, embossed handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170053' AND name = 'Forks, embossed handles, 6 Pieces');
UPDATE products SET name = 'Forks, embossed handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170053' AND name = 'Forks, embossed handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170054', json_object('name', 'Spoons, mesh band handles, 6 Pieces'), json_object('name', 'Spoons, mesh band handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170054' AND name = 'Spoons, mesh band handles, 6 Pieces');
UPDATE products SET name = 'Spoons, mesh band handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170054' AND name = 'Spoons, mesh band handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170055', json_object('name', 'Spoons, swoosh handles, 6 Pieces'), json_object('name', 'Spoons, swoosh handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170055' AND name = 'Spoons, swoosh handles, 6 Pieces');
UPDATE products SET name = 'Spoons, swoosh handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170055' AND name = 'Spoons, swoosh handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170056', json_object('name', 'Spoons, plated finish, 6 Pieces'), json_object('name', 'Spoons, plated finish, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170056' AND name = 'Spoons, plated finish, 6 Pieces');
UPDATE products SET name = 'Spoons, plated finish, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170056' AND name = 'Spoons, plated finish, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170057', json_object('name', 'Forks, plated finish, 6 Pieces'), json_object('name', 'Forks, plated finish, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170057' AND name = 'Forks, plated finish, 6 Pieces');
UPDATE products SET name = 'Forks, plated finish, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170057' AND name = 'Forks, plated finish, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170058', json_object('name', 'Spoons, engraved handles, 6 Pieces'), json_object('name', 'Spoons, engraved handles, Set of 6', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170058' AND name = 'Spoons, engraved handles, 6 Pieces');
UPDATE products SET name = 'Spoons, engraved handles, Set of 6', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170058' AND name = 'Spoons, engraved handles, 6 Pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170059', json_object('name', 'Ornate Full-Length Mirror, rose crest, 65 x 17.5 in'), json_object('name', 'Ornate Full-Length Mirror, rose crest, 17.5 x 65 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170059' AND name = 'Ornate Full-Length Mirror, rose crest, 65 x 17.5 in');
UPDATE products SET name = 'Ornate Full-Length Mirror, rose crest, 17.5 x 65 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170059' AND name = 'Ornate Full-Length Mirror, rose crest, 65 x 17.5 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170061', json_object('name', 'Framed Wall Mirror, carved frame, 28 x 40 in'), json_object('name', 'Carved Frame Wall Mirror, 28 x 40 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170061' AND name = 'Framed Wall Mirror, carved frame, 28 x 40 in');
UPDATE products SET name = 'Carved Frame Wall Mirror, 28 x 40 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170061' AND name = 'Framed Wall Mirror, carved frame, 28 x 40 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170062', json_object('name', 'The Last Supper Relief Wall Art, framed, 25 x 14.5 in'), json_object('name', 'The Last Supper 3D Relief Wall Art, framed, 25 x 14.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170062' AND name = 'The Last Supper Relief Wall Art, framed, 25 x 14.5 in');
UPDATE products SET name = 'The Last Supper 3D Relief Wall Art, framed, 25 x 14.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170062' AND name = 'The Last Supper Relief Wall Art, framed, 25 x 14.5 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170063', json_object('name', 'The Last Supper Relief Wall Art, mirror border, 27.5 x 18 in'), json_object('name', 'The Last Supper 3D Relief Wall Art, mirror border, 27.5 x 18 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170063' AND name = 'The Last Supper Relief Wall Art, mirror border, 27.5 x 18 in');
UPDATE products SET name = 'The Last Supper 3D Relief Wall Art, mirror border, 27.5 x 18 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170063' AND name = 'The Last Supper Relief Wall Art, mirror border, 27.5 x 18 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170064', json_object('name', 'The Last Supper Relief Wall Art, shell crest mirror border'), json_object('name', 'The Last Supper 3D Relief Wall Art, shell crest mirror border', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170064' AND name = 'The Last Supper Relief Wall Art, shell crest mirror border');
UPDATE products SET name = 'The Last Supper 3D Relief Wall Art, shell crest mirror border', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170064' AND name = 'The Last Supper Relief Wall Art, shell crest mirror border';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170065', json_object('name', 'The Last Supper Relief Wall Art, long mirror-border frame, 25.5 x 48.5 in'), json_object('name', 'The Last Supper 3D Relief Wall Art, long mirror border, 25.5 x 48.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170065' AND name = 'The Last Supper Relief Wall Art, long mirror-border frame, 25.5 x 48.5 in');
UPDATE products SET name = 'The Last Supper 3D Relief Wall Art, long mirror border, 25.5 x 48.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170065' AND name = 'The Last Supper Relief Wall Art, long mirror-border frame, 25.5 x 48.5 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170066', json_object('name', 'The Last Supper Relief Wall Art, arched backdrop, mirror border'), json_object('name', 'The Last Supper 3D Relief Wall Art, arched backdrop, mirror border', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170066' AND name = 'The Last Supper Relief Wall Art, arched backdrop, mirror border');
UPDATE products SET name = 'The Last Supper 3D Relief Wall Art, arched backdrop, mirror border', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170066' AND name = 'The Last Supper Relief Wall Art, arched backdrop, mirror border';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170067', json_object('name', 'The Last Supper Framed Print, 49 x 30 in'), json_object('name', 'The Last Supper Framed Wall Art Print, 49 x 30 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170067' AND name = 'The Last Supper Framed Print, 49 x 30 in');
UPDATE products SET name = 'The Last Supper Framed Wall Art Print, 49 x 30 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170067' AND name = 'The Last Supper Framed Print, 49 x 30 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170069', json_object('name', 'Crucifix Relief Wall Art, mirror border, 28.5 x 20.25 in'), json_object('name', 'Crucifix 3D Relief Wall Art, mirror border, 28.5 x 20.25 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170069' AND name = 'Crucifix Relief Wall Art, mirror border, 28.5 x 20.25 in');
UPDATE products SET name = 'Crucifix 3D Relief Wall Art, mirror border, 28.5 x 20.25 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170069' AND name = 'Crucifix Relief Wall Art, mirror border, 28.5 x 20.25 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170070', json_object('name', 'Love and Cross Framed Wall Art, 32 x 20 in'), json_object('name', 'Love Is Patient Cross Framed Wall Art, 32 x 20 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170070' AND name = 'Love and Cross Framed Wall Art, 32 x 20 in');
UPDATE products SET name = 'Love Is Patient Cross Framed Wall Art, 32 x 20 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170070' AND name = 'Love and Cross Framed Wall Art, 32 x 20 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170072', json_object('name', 'Holy Family Relief Wall Art, mirror-border frame, 32 x 26.25 in'), json_object('name', 'Holy Family 3D Relief Wall Art, mirror border, 32 x 26.25 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170072' AND name = 'Holy Family Relief Wall Art, mirror-border frame, 32 x 26.25 in');
UPDATE products SET name = 'Holy Family 3D Relief Wall Art, mirror border, 32 x 26.25 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170072' AND name = 'Holy Family Relief Wall Art, mirror-border frame, 32 x 26.25 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170073', json_object('name', 'Madonna and Child Relief Wall Art, framed, 42.25 x 50.25 in'), json_object('name', 'Madonna and Child 3D Relief Wall Art, framed, 42.25 x 50.25 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170073' AND name = 'Madonna and Child Relief Wall Art, framed, 42.25 x 50.25 in');
UPDATE products SET name = 'Madonna and Child 3D Relief Wall Art, framed, 42.25 x 50.25 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170073' AND name = 'Madonna and Child Relief Wall Art, framed, 42.25 x 50.25 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170075', json_object('name', 'Side Table, marble-look top, cylinder base'), json_object('name', 'Marble-Look Side Table, cylinder base', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170075' AND name = 'Side Table, marble-look top, cylinder base');
UPDATE products SET name = 'Marble-Look Side Table, cylinder base', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170075' AND name = 'Side Table, marble-look top, cylinder base';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170078', json_object('name', 'Decorative Plate with Arabic Calligraphy'), json_object('name', 'Arabic Calligraphy Decorative Plate', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170078' AND name = 'Decorative Plate with Arabic Calligraphy');
UPDATE products SET name = 'Arabic Calligraphy Decorative Plate', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170078' AND name = 'Decorative Plate with Arabic Calligraphy';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170079', json_object('name', 'Filigree Box with Calligraphy Lid, lined'), json_object('name', 'Filigree Box with Arabic Calligraphy Lid, lined', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170079' AND name = 'Filigree Box with Calligraphy Lid, lined');
UPDATE products SET name = 'Filigree Box with Arabic Calligraphy Lid, lined', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170079' AND name = 'Filigree Box with Calligraphy Lid, lined';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-170080', json_object('name', 'Box with Calligraphy Medallion Lid, lined'), json_object('name', 'Box with Arabic Calligraphy Medallion Lid, lined', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-170080' AND name = 'Box with Calligraphy Medallion Lid, lined');
UPDATE products SET name = 'Box with Arabic Calligraphy Medallion Lid, lined', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-170080' AND name = 'Box with Calligraphy Medallion Lid, lined';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9104', json_object('name', 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 27 mm'), json_object('name', 'Amy Deluxe Coconut Charcoal Cubes, 27 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9104' AND name = 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 27 mm');
UPDATE products SET name = 'Amy Deluxe Coconut Charcoal Cubes, 27 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9104' AND name = 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 27 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9105', json_object('name', 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 26 mm'), json_object('name', 'Amy Deluxe Coconut Charcoal Cubes, 26 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9105' AND name = 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 26 mm');
UPDATE products SET name = 'Amy Deluxe Coconut Charcoal Cubes, 26 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9105' AND name = 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 26 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9106', json_object('name', 'Coco Max Coconut Charcoal Half Cubes, 108 pcs, 1 kg'), json_object('name', 'Coco Max Coconut Charcoal Half Cubes, 108 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9106' AND name = 'Coco Max Coconut Charcoal Half Cubes, 108 pcs, 1 kg');
UPDATE products SET name = 'Coco Max Coconut Charcoal Half Cubes, 108 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9106' AND name = 'Coco Max Coconut Charcoal Half Cubes, 108 pcs, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9108', json_object('name', 'Coco Fuego Cubes Core XL, 54 pcs, 1 kg, 27 mm'), json_object('name', 'Coco Fuego Core XL Charcoal Cubes, 54 pcs, 27 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9108' AND name = 'Coco Fuego Cubes Core XL, 54 pcs, 1 kg, 27 mm');
UPDATE products SET name = 'Coco Fuego Core XL Charcoal Cubes, 54 pcs, 27 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9108' AND name = 'Coco Fuego Cubes Core XL, 54 pcs, 1 kg, 27 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9109', json_object('name', 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 33 mm'), json_object('name', 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 33 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9109' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 33 mm');
UPDATE products SET name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 33 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9109' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 33 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9110', json_object('name', 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 35 mm'), json_object('name', 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 35 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9110' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 35 mm');
UPDATE products SET name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 35 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9110' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 35 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9111', json_object('name', 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 40 mm'), json_object('name', 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 40 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9111' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 40 mm');
UPDATE products SET name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 pcs, 40 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9111' AND name = 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 40 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9112', json_object('name', 'Three Kings Charcoal Tablets, 100 tablets'), json_object('name', 'Three Kings Charcoal Tablets, 100 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9112' AND name = 'Three Kings Charcoal Tablets, 100 tablets');
UPDATE products SET name = 'Three Kings Charcoal Tablets, 100 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9112' AND name = 'Three Kings Charcoal Tablets, 100 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9113', json_object('name', 'Starlight Charcoal Tablets, 100 tablets, 33 mm'), json_object('name', 'Starlight Charcoal Tablets, 100 pcs, 33 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9113' AND name = 'Starlight Charcoal Tablets, 100 tablets, 33 mm');
UPDATE products SET name = 'Starlight Charcoal Tablets, 100 pcs, 33 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9113' AND name = 'Starlight Charcoal Tablets, 100 tablets, 33 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9114', json_object('name', 'Tanya Charcoal Tablets, 100 tablets'), json_object('name', 'Tanya Charcoal Tablets, 100 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9114' AND name = 'Tanya Charcoal Tablets, 100 tablets');
UPDATE products SET name = 'Tanya Charcoal Tablets, 100 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9114' AND name = 'Tanya Charcoal Tablets, 100 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9115', json_object('name', 'Zanobia Charcoal Tablets, 100 tablets, 33 mm'), json_object('name', 'Zanobia Charcoal Tablets, 100 pcs, 33 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9115' AND name = 'Zanobia Charcoal Tablets, 100 tablets, 33 mm');
UPDATE products SET name = 'Zanobia Charcoal Tablets, 100 pcs, 33 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9115' AND name = 'Zanobia Charcoal Tablets, 100 tablets, 33 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9116', json_object('name', 'Zanobia Charcoal Tablets, 100 tablets, 38 mm'), json_object('name', 'Zanobia Charcoal Tablets, 100 pcs, 38 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9116' AND name = 'Zanobia Charcoal Tablets, 100 tablets, 38 mm');
UPDATE products SET name = 'Zanobia Charcoal Tablets, 100 pcs, 38 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9116' AND name = 'Zanobia Charcoal Tablets, 100 tablets, 38 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9117', json_object('name', 'Sultana Charcoal Tablets, 100 tablets, 33 mm'), json_object('name', 'Sultana Charcoal Tablets, 100 pcs, 33 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9117' AND name = 'Sultana Charcoal Tablets, 100 tablets, 33 mm');
UPDATE products SET name = 'Sultana Charcoal Tablets, 100 pcs, 33 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9117' AND name = 'Sultana Charcoal Tablets, 100 tablets, 33 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9118', json_object('name', 'MYA Genie Coco Charcoal, 112 tablets'), json_object('name', 'MYA Genie Coco Charcoal Tablets, 112 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9118' AND name = 'MYA Genie Coco Charcoal, 112 tablets');
UPDATE products SET name = 'MYA Genie Coco Charcoal Tablets, 112 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9118' AND name = 'MYA Genie Coco Charcoal, 112 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9119', json_object('name', 'MYA Genie Coco Charcoal, 96 tablets'), json_object('name', 'MYA Genie Coco Charcoal Tablets, 96 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9119' AND name = 'MYA Genie Coco Charcoal, 96 tablets');
UPDATE products SET name = 'MYA Genie Coco Charcoal Tablets, 96 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9119' AND name = 'MYA Genie Coco Charcoal, 96 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9120', json_object('name', 'MYA Genie Coco Charcoal, 72 tablets'), json_object('name', 'MYA Genie Coco Charcoal Tablets, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9120' AND name = 'MYA Genie Coco Charcoal, 72 tablets');
UPDATE products SET name = 'MYA Genie Coco Charcoal Tablets, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9120' AND name = 'MYA Genie Coco Charcoal, 72 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9121', json_object('name', 'MYA Genie Coco Gold Charcoal, 64 tablets'), json_object('name', 'MYA Genie Coco Gold Charcoal Tablets, 64 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9121' AND name = 'MYA Genie Coco Gold Charcoal, 64 tablets');
UPDATE products SET name = 'MYA Genie Coco Gold Charcoal Tablets, 64 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9121' AND name = 'MYA Genie Coco Gold Charcoal, 64 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9122', json_object('name', 'MYA Genie Coco Hexagonal Charcoal, 64 tablets'), json_object('name', 'MYA Genie Coco Hexagonal Charcoal, 64 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9122' AND name = 'MYA Genie Coco Hexagonal Charcoal, 64 tablets');
UPDATE products SET name = 'MYA Genie Coco Hexagonal Charcoal, 64 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9122' AND name = 'MYA Genie Coco Hexagonal Charcoal, 64 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9123', json_object('name', 'MYA Genie Coco Charcoal, 84 tablets'), json_object('name', 'MYA Genie Coco Charcoal Tablets, 84 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9123' AND name = 'MYA Genie Coco Charcoal, 84 tablets');
UPDATE products SET name = 'MYA Genie Coco Charcoal Tablets, 84 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9123' AND name = 'MYA Genie Coco Charcoal, 84 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9124', json_object('name', 'Red Star Premium Charcoal Cubes, 64 pcs'), json_object('name', 'Red Star Charcoal Cubes, 64 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9124' AND name = 'Red Star Premium Charcoal Cubes, 64 pcs');
UPDATE products SET name = 'Red Star Charcoal Cubes, 64 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9124' AND name = 'Red Star Premium Charcoal Cubes, 64 pcs';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9125', json_object('name', 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg'), json_object('name', 'Cleopatra Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9125' AND name = 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg');
UPDATE products SET name = 'Cleopatra Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9125' AND name = 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9126', json_object('name', 'Coco Nara Charcoal Cubes, 120 pieces'), json_object('name', 'Coco Nara Charcoal Cubes, 120 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9126' AND name = 'Coco Nara Charcoal Cubes, 120 pieces');
UPDATE products SET name = 'Coco Nara Charcoal Cubes, 120 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9126' AND name = 'Coco Nara Charcoal Cubes, 120 pieces';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9127', json_object('name', 'Titanium Cubettes Coconut Charcoal, 120 cubettes'), json_object('name', 'Titanium Coconut Charcoal Cubettes, 120 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9127' AND name = 'Titanium Cubettes Coconut Charcoal, 120 cubettes');
UPDATE products SET name = 'Titanium Coconut Charcoal Cubettes, 120 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9127' AND name = 'Titanium Cubettes Coconut Charcoal, 120 cubettes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9128', json_object('name', 'Titanium Flats Coconut Charcoal, 108 flats, 25 mm'), json_object('name', 'Titanium Coconut Charcoal Flats, 108 pcs, 25 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9128' AND name = 'Titanium Flats Coconut Charcoal, 108 flats, 25 mm');
UPDATE products SET name = 'Titanium Coconut Charcoal Flats, 108 pcs, 25 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9128' AND name = 'Titanium Flats Coconut Charcoal, 108 flats, 25 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9129', json_object('name', 'Titanium Cubes Coconut Charcoal, 72 cubes'), json_object('name', 'Titanium Coconut Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9129' AND name = 'Titanium Cubes Coconut Charcoal, 72 cubes');
UPDATE products SET name = 'Titanium Coconut Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9129' AND name = 'Titanium Cubes Coconut Charcoal, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9130', json_object('name', 'Cocourth Charcoal Cubes, 54 cubes'), json_object('name', 'Cocourth Charcoal Cubes, 54 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9130' AND name = 'Cocourth Charcoal Cubes, 54 cubes');
UPDATE products SET name = 'Cocourth Charcoal Cubes, 54 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9130' AND name = 'Cocourth Charcoal Cubes, 54 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9132', json_object('name', 'Cocourth Charcoal Cubes, 72 cubes'), json_object('name', 'Cocourth Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9132' AND name = 'Cocourth Charcoal Cubes, 72 cubes');
UPDATE products SET name = 'Cocourth Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9132' AND name = 'Cocourth Charcoal Cubes, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9133', json_object('name', 'Cocous Charcoal Cubes, 72 cubes, 25 mm'), json_object('name', 'Cocous Charcoal Cubes, 72 pcs, 25 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9133' AND name = 'Cocous Charcoal Cubes, 72 cubes, 25 mm');
UPDATE products SET name = 'Cocous Charcoal Cubes, 72 pcs, 25 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9133' AND name = 'Cocous Charcoal Cubes, 72 cubes, 25 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9134', json_object('name', 'Cocous Charcoal Cubes, 64 cubes, 26 mm'), json_object('name', 'Cocous Charcoal Cubes, 64 pcs, 26 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9134' AND name = 'Cocous Charcoal Cubes, 64 cubes, 26 mm');
UPDATE products SET name = 'Cocous Charcoal Cubes, 64 pcs, 26 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9134' AND name = 'Cocous Charcoal Cubes, 64 cubes, 26 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9135', json_object('name', 'Cocous Charcoal Cubes, 54 cubes, 27 mm'), json_object('name', 'Cocous Charcoal Cubes, 54 pcs, 27 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9135' AND name = 'Cocous Charcoal Cubes, 54 cubes, 27 mm');
UPDATE products SET name = 'Cocous Charcoal Cubes, 54 pcs, 27 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9135' AND name = 'Cocous Charcoal Cubes, 54 cubes, 27 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9136', json_object('name', 'Memtaz Charcoal, 120 tablets'), json_object('name', 'Memtaz Charcoal Tablets, 120 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9136' AND name = 'Memtaz Charcoal, 120 tablets');
UPDATE products SET name = 'Memtaz Charcoal Tablets, 120 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9136' AND name = 'Memtaz Charcoal, 120 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9138', json_object('name', 'Uma Knows Best Charcoal Cubes, 1 kg'), json_object('name', 'Uma Knows Best Charcoal Cubes', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9138' AND name = 'Uma Knows Best Charcoal Cubes, 1 kg');
UPDATE products SET name = 'Uma Knows Best Charcoal Cubes', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9138' AND name = 'Uma Knows Best Charcoal Cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9139', json_object('name', 'Starlight Bamboo Triangle Stick Charcoal, 1 kg'), json_object('name', 'Starlight Bamboo Charcoal Triangle Sticks', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9139' AND name = 'Starlight Bamboo Triangle Stick Charcoal, 1 kg');
UPDATE products SET name = 'Starlight Bamboo Charcoal Triangle Sticks', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9139' AND name = 'Starlight Bamboo Triangle Stick Charcoal, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9140', json_object('name', 'Starlight Bamboo Charcoal Sticks, 1 kg'), json_object('name', 'Starlight Bamboo Charcoal Sticks', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9140' AND name = 'Starlight Bamboo Charcoal Sticks, 1 kg');
UPDATE products SET name = 'Starlight Bamboo Charcoal Sticks', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9140' AND name = 'Starlight Bamboo Charcoal Sticks, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9141', json_object('name', 'Golden River Coconut Charcoal Cubes, 1 kg'), json_object('name', 'Golden River Coconut Charcoal Cubes', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9141' AND name = 'Golden River Coconut Charcoal Cubes, 1 kg');
UPDATE products SET name = 'Golden River Coconut Charcoal Cubes', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9141' AND name = 'Golden River Coconut Charcoal Cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9142', json_object('name', 'Coco Fuego Jumbo Hexastar, 60 pcs, 27 x 32 mm'), json_object('name', 'Coco Fuego Jumbo Hexastar Charcoal, 60 pcs, 27 x 32 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9142' AND name = 'Coco Fuego Jumbo Hexastar, 60 pcs, 27 x 32 mm');
UPDATE products SET name = 'Coco Fuego Jumbo Hexastar Charcoal, 60 pcs, 27 x 32 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9142' AND name = 'Coco Fuego Jumbo Hexastar, 60 pcs, 27 x 32 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9143', json_object('name', 'MOB Hookah Coconut Shell Charcoal Cubes, 72 cubes, 1 kg'), json_object('name', 'MOB Hookah Coconut Shell Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9143' AND name = 'MOB Hookah Coconut Shell Charcoal Cubes, 72 cubes, 1 kg');
UPDATE products SET name = 'MOB Hookah Coconut Shell Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9143' AND name = 'MOB Hookah Coconut Shell Charcoal Cubes, 72 cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9144', json_object('name', 'Yahya Coconut Charcoal Cubes, 1 kg'), json_object('name', 'Yahya Coconut Charcoal Cubes', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9144' AND name = 'Yahya Coconut Charcoal Cubes, 1 kg');
UPDATE products SET name = 'Yahya Coconut Charcoal Cubes', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9144' AND name = 'Yahya Coconut Charcoal Cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9145', json_object('name', 'Sultana Premium Hexa Edition, 75 tablets'), json_object('name', 'Sultana Premium Hexa Edition Charcoal, 75 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9145' AND name = 'Sultana Premium Hexa Edition, 75 tablets');
UPDATE products SET name = 'Sultana Premium Hexa Edition Charcoal, 75 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9145' AND name = 'Sultana Premium Hexa Edition, 75 tablets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9146', json_object('name', 'Sultana Premium Coconut Shell Charcoal Cubes, 72 cubes'), json_object('name', 'Sultana Premium Coconut Shell Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9146' AND name = 'Sultana Premium Coconut Shell Charcoal Cubes, 72 cubes');
UPDATE products SET name = 'Sultana Premium Coconut Shell Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9146' AND name = 'Sultana Premium Coconut Shell Charcoal Cubes, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9147', json_object('name', 'Coco Fire Coconut Shell Charcoal Cubes, 1 kg'), json_object('name', 'Coco Fire Coconut Shell Charcoal Cubes', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9147' AND name = 'Coco Fire Coconut Shell Charcoal Cubes, 1 kg');
UPDATE products SET name = 'Coco Fire Coconut Shell Charcoal Cubes', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9147' AND name = 'Coco Fire Coconut Shell Charcoal Cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9148', json_object('name', 'Coco Alkanz Charcoal Cubes, 72 cubes'), json_object('name', 'Coco Alkanz Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9148' AND name = 'Coco Alkanz Charcoal Cubes, 72 cubes');
UPDATE products SET name = 'Coco Alkanz Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9148' AND name = 'Coco Alkanz Charcoal Cubes, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9149', json_object('name', 'Naya Coconut Charcoal Cubes, 72 cubes, 1 kg'), json_object('name', 'Naya Coconut Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9149' AND name = 'Naya Coconut Charcoal Cubes, 72 cubes, 1 kg');
UPDATE products SET name = 'Naya Coconut Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9149' AND name = 'Naya Coconut Charcoal Cubes, 72 cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9150', json_object('name', 'Naya Coconut Charcoal Cubes, 64 cubes, 1 kg'), json_object('name', 'Naya Coconut Charcoal Cubes, 64 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9150' AND name = 'Naya Coconut Charcoal Cubes, 64 cubes, 1 kg');
UPDATE products SET name = 'Naya Coconut Charcoal Cubes, 64 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9150' AND name = 'Naya Coconut Charcoal Cubes, 64 cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9151', json_object('name', 'Coco Riki Organic Coal Cubes, 72 cubes, 1 kg'), json_object('name', 'Coco Riki Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9151' AND name = 'Coco Riki Organic Coal Cubes, 72 cubes, 1 kg');
UPDATE products SET name = 'Coco Riki Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9151' AND name = 'Coco Riki Organic Coal Cubes, 72 cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9152', json_object('name', 'Coco Army Hexagonal Sticks, 62 pcs'), json_object('name', 'Coco Army Charcoal Hexagonal Sticks, 62 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9152' AND name = 'Coco Army Hexagonal Sticks, 62 pcs');
UPDATE products SET name = 'Coco Army Charcoal Hexagonal Sticks, 62 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9152' AND name = 'Coco Army Hexagonal Sticks, 62 pcs';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9153', json_object('name', 'Coco Army Cubes, 72 cubes'), json_object('name', 'Coco Army Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9153' AND name = 'Coco Army Cubes, 72 cubes');
UPDATE products SET name = 'Coco Army Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9153' AND name = 'Coco Army Cubes, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9154', json_object('name', 'Coco Army Cubes, 90 cubes'), json_object('name', 'Coco Army Charcoal Cubes, 90 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9154' AND name = 'Coco Army Cubes, 90 cubes');
UPDATE products SET name = 'Coco Army Charcoal Cubes, 90 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9154' AND name = 'Coco Army Cubes, 90 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9155', json_object('name', 'Coco Charcoal Village Cubes, 72 cubes, 1 kg'), json_object('name', 'Coco Charcoal Village Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9155' AND name = 'Coco Charcoal Village Cubes, 72 cubes, 1 kg');
UPDATE products SET name = 'Coco Charcoal Village Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9155' AND name = 'Coco Charcoal Village Cubes, 72 cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9156', json_object('name', 'Coco Buzz 2.0 Cubes, 72 cubes'), json_object('name', 'Coco Buzz 2.0 Charcoal Cubes, 72 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9156' AND name = 'Coco Buzz 2.0 Cubes, 72 cubes');
UPDATE products SET name = 'Coco Buzz 2.0 Charcoal Cubes, 72 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9156' AND name = 'Coco Buzz 2.0 Cubes, 72 cubes';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9157', json_object('name', 'Coco Fuego Flower Cubes XL, 56 pcs, 1 kg'), json_object('name', 'Coco Fuego Flower XL Charcoal Cubes, 56 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9157' AND name = 'Coco Fuego Flower Cubes XL, 56 pcs, 1 kg');
UPDATE products SET name = 'Coco Fuego Flower XL Charcoal Cubes, 56 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9157' AND name = 'Coco Fuego Flower Cubes XL, 56 pcs, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9158', json_object('name', 'Coco Fuego Big Boss Cubes, 64 cubes, 1 kg'), json_object('name', 'Coco Fuego Big Boss Charcoal Cubes, 64 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9158' AND name = 'Coco Fuego Big Boss Cubes, 64 cubes, 1 kg');
UPDATE products SET name = 'Coco Fuego Big Boss Charcoal Cubes, 64 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9158' AND name = 'Coco Fuego Big Boss Cubes, 64 cubes, 1 kg';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9160', json_object('name', 'Coco Fuego Half Moon, 40 pcs'), json_object('name', 'Coco Fuego Half Moon Charcoal, 40 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9160' AND name = 'Coco Fuego Half Moon, 40 pcs');
UPDATE products SET name = 'Coco Fuego Half Moon Charcoal, 40 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9160' AND name = 'Coco Fuego Half Moon, 40 pcs';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9161', json_object('name', 'Coco Fuego Hexagon, 52 pcs'), json_object('name', 'Coco Fuego Hexagon Charcoal, 52 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9161' AND name = 'Coco Fuego Hexagon, 52 pcs');
UPDATE products SET name = 'Coco Fuego Hexagon Charcoal, 52 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9161' AND name = 'Coco Fuego Hexagon, 52 pcs';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9162', json_object('name', 'Coco Fuego Bermuda, 60 pcs'), json_object('name', 'Coco Fuego Bermuda Charcoal, 60 pcs', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9162' AND name = 'Coco Fuego Bermuda, 60 pcs');
UPDATE products SET name = 'Coco Fuego Bermuda Charcoal, 60 pcs', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9162' AND name = 'Coco Fuego Bermuda, 60 pcs';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9301', json_object('name', 'Deezer Nonstick Foil, 100 sheets, 5.5 in'), json_object('name', 'Deezer Nonstick Hookah Foil, 100 sheets, 5.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9301' AND name = 'Deezer Nonstick Foil, 100 sheets, 5.5 in');
UPDATE products SET name = 'Deezer Nonstick Hookah Foil, 100 sheets, 5.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9301' AND name = 'Deezer Nonstick Foil, 100 sheets, 5.5 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9302', json_object('name', 'Chelax Heavy Duty Gold Foil, 30 sheets, 35 mic'), json_object('name', 'Chelax Heavy Duty Hookah Foil, 30 sheets, 35 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9302' AND name = 'Chelax Heavy Duty Gold Foil, 30 sheets, 35 mic');
UPDATE products SET name = 'Chelax Heavy Duty Hookah Foil, 30 sheets, 35 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9302' AND name = 'Chelax Heavy Duty Gold Foil, 30 sheets, 35 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9303', json_object('name', 'Deezer XL Heavy Duty Nonstick Foil, 100 sheets, 7 in'), json_object('name', 'Deezer XL Heavy Duty Nonstick Hookah Foil, 100 sheets, 7 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9303' AND name = 'Deezer XL Heavy Duty Nonstick Foil, 100 sheets, 7 in');
UPDATE products SET name = 'Deezer XL Heavy Duty Nonstick Hookah Foil, 100 sheets, 7 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9303' AND name = 'Deezer XL Heavy Duty Nonstick Foil, 100 sheets, 7 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9304', json_object('name', 'Flare Double Heavy Duty Nonstick Foil, 50 sheets, 15 cm, 35 mic'), json_object('name', 'Flare Double Heavy Duty Nonstick Hookah Foil, 50 sheets, 15 cm, 35 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9304' AND name = 'Flare Double Heavy Duty Nonstick Foil, 50 sheets, 15 cm, 35 mic');
UPDATE products SET name = 'Flare Double Heavy Duty Nonstick Hookah Foil, 50 sheets, 15 cm, 35 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9304' AND name = 'Flare Double Heavy Duty Nonstick Foil, 50 sheets, 15 cm, 35 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9305', json_object('name', 'Sultana Heavy Duty Nonstick Foil, 30 sheets, 30 mic'), json_object('name', 'Sultana Heavy Duty Nonstick Hookah Foil, 30 sheets, 30 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9305' AND name = 'Sultana Heavy Duty Nonstick Foil, 30 sheets, 30 mic');
UPDATE products SET name = 'Sultana Heavy Duty Nonstick Hookah Foil, 30 sheets, 30 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9305' AND name = 'Sultana Heavy Duty Nonstick Foil, 30 sheets, 30 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9306', json_object('name', 'Zanobia Foil, 35 mic'), json_object('name', 'Zanobia Hookah Foil, 35 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9306' AND name = 'Zanobia Foil, 35 mic');
UPDATE products SET name = 'Zanobia Hookah Foil, 35 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9306' AND name = 'Zanobia Foil, 35 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9307', json_object('name', 'Zanobia Foil, 30 mic'), json_object('name', 'Zanobia Hookah Foil, 30 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9307' AND name = 'Zanobia Foil, 30 mic');
UPDATE products SET name = 'Zanobia Hookah Foil, 30 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9307' AND name = 'Zanobia Foil, 30 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9308', json_object('name', 'Starbuzz Heavy Duty Foil, 50 sheets, 5.5 in'), json_object('name', 'Starbuzz Heavy Duty Hookah Foil, 50 sheets, 5.5 in', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9308' AND name = 'Starbuzz Heavy Duty Foil, 50 sheets, 5.5 in');
UPDATE products SET name = 'Starbuzz Heavy Duty Hookah Foil, 50 sheets, 5.5 in', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9308' AND name = 'Starbuzz Heavy Duty Foil, 50 sheets, 5.5 in';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9309', json_object('name', 'Alataa Foil, 50 sheets'), json_object('name', 'Alataa Hookah Foil, 50 sheets', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9309' AND name = 'Alataa Foil, 50 sheets');
UPDATE products SET name = 'Alataa Hookah Foil, 50 sheets', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9309' AND name = 'Alataa Foil, 50 sheets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9310', json_object('name', 'Babylon Foil, 50 sheets'), json_object('name', 'Babylon Hookah Foil, 50 sheets', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9310' AND name = 'Babylon Foil, 50 sheets');
UPDATE products SET name = 'Babylon Hookah Foil, 50 sheets', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9310' AND name = 'Babylon Foil, 50 sheets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9311', json_object('name', 'Richman Round Foil, 30 sheets, 14 cm, 30 mic'), json_object('name', 'Richman Round Hookah Foil, 30 sheets, 14 cm, 30 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9311' AND name = 'Richman Round Foil, 30 sheets, 14 cm, 30 mic');
UPDATE products SET name = 'Richman Round Hookah Foil, 30 sheets, 14 cm, 30 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9311' AND name = 'Richman Round Foil, 30 sheets, 14 cm, 30 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9312', json_object('name', 'Zanobia Foil, 27 sheets, 14 cm, 30 mic'), json_object('name', 'Zanobia Hookah Foil, 27 sheets, 14 cm, 30 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9312' AND name = 'Zanobia Foil, 27 sheets, 14 cm, 30 mic');
UPDATE products SET name = 'Zanobia Hookah Foil, 27 sheets, 14 cm, 30 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9312' AND name = 'Zanobia Foil, 27 sheets, 14 cm, 30 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9313', json_object('name', 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 40 mic'), json_object('name', 'Simba Heavy Duty Hookah Foil, 50 sheets, 5.5 in, 40 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9313' AND name = 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 40 mic');
UPDATE products SET name = 'Simba Heavy Duty Hookah Foil, 50 sheets, 5.5 in, 40 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9313' AND name = 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 40 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9314', json_object('name', 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 30 mic'), json_object('name', 'Simba Heavy Duty Hookah Foil, 50 sheets, 5.5 in, 30 mic', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9314' AND name = 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 30 mic');
UPDATE products SET name = 'Simba Heavy Duty Hookah Foil, 50 sheets, 5.5 in, 30 mic', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9314' AND name = 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 30 mic';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9315', json_object('name', 'Aro Foil, 50 sheets'), json_object('name', 'Aro Hookah Foil, 50 sheets', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9315' AND name = 'Aro Foil, 50 sheets');
UPDATE products SET name = 'Aro Hookah Foil, 50 sheets', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9315' AND name = 'Aro Foil, 50 sheets';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9510', json_object('name', 'Titanium Cubettes Coconut Charcoal, single roll'), json_object('name', 'Titanium Coconut Charcoal Cubettes, single roll', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9510' AND name = 'Titanium Cubettes Coconut Charcoal, single roll');
UPDATE products SET name = 'Titanium Coconut Charcoal Cubettes, single roll', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9510' AND name = 'Titanium Cubettes Coconut Charcoal, single roll';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9511', json_object('name', 'Titanium Flats Coconut Charcoal, single roll, 25 mm'), json_object('name', 'Titanium Coconut Charcoal Flats, single roll, 25 mm', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9511' AND name = 'Titanium Flats Coconut Charcoal, single roll, 25 mm');
UPDATE products SET name = 'Titanium Coconut Charcoal Flats, single roll, 25 mm', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9511' AND name = 'Titanium Flats Coconut Charcoal, single roll, 25 mm';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9512', json_object('name', 'Titanium Cubes Coconut Charcoal, single roll'), json_object('name', 'Titanium Coconut Charcoal Cubes, single roll', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9512' AND name = 'Titanium Cubes Coconut Charcoal, single roll');
UPDATE products SET name = 'Titanium Coconut Charcoal Cubes, single roll', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9512' AND name = 'Titanium Cubes Coconut Charcoal, single roll';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9601', json_object('name', 'Zanobia Herbal Molasses Double Apple, 250 g'), json_object('name', 'Zanobia Double Apple Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9601' AND name = 'Zanobia Herbal Molasses Double Apple, 250 g');
UPDATE products SET name = 'Zanobia Double Apple Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9601' AND name = 'Zanobia Herbal Molasses Double Apple, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9602', json_object('name', 'Zanobia Herbal Molasses Blueberry Mint, 250 g'), json_object('name', 'Zanobia Blueberry Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9602' AND name = 'Zanobia Herbal Molasses Blueberry Mint, 250 g');
UPDATE products SET name = 'Zanobia Blueberry Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9602' AND name = 'Zanobia Herbal Molasses Blueberry Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9603', json_object('name', 'Zanobia Herbal Molasses Orange Mint, 250 g'), json_object('name', 'Zanobia Orange Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9603' AND name = 'Zanobia Herbal Molasses Orange Mint, 250 g');
UPDATE products SET name = 'Zanobia Orange Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9603' AND name = 'Zanobia Herbal Molasses Orange Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9604', json_object('name', 'Zanobia Herbal Molasses Watermelon Mint, 250 g'), json_object('name', 'Zanobia Watermelon Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9604' AND name = 'Zanobia Herbal Molasses Watermelon Mint, 250 g');
UPDATE products SET name = 'Zanobia Watermelon Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9604' AND name = 'Zanobia Herbal Molasses Watermelon Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9605', json_object('name', 'Zanobia Herbal Molasses Mint, 250 g'), json_object('name', 'Zanobia Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9605' AND name = 'Zanobia Herbal Molasses Mint, 250 g');
UPDATE products SET name = 'Zanobia Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9605' AND name = 'Zanobia Herbal Molasses Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9606', json_object('name', 'Zanobia Herbal Molasses Peach, 250 g'), json_object('name', 'Zanobia Peach Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9606' AND name = 'Zanobia Herbal Molasses Peach, 250 g');
UPDATE products SET name = 'Zanobia Peach Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9606' AND name = 'Zanobia Herbal Molasses Peach, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9607', json_object('name', 'Zanobia Herbal Molasses Pan Masala, 250 g'), json_object('name', 'Zanobia Pan Masala Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9607' AND name = 'Zanobia Herbal Molasses Pan Masala, 250 g');
UPDATE products SET name = 'Zanobia Pan Masala Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9607' AND name = 'Zanobia Herbal Molasses Pan Masala, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9608', json_object('name', 'Zanobia Herbal Molasses Mixed Fruits, 250 g'), json_object('name', 'Zanobia Mixed Fruits Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9608' AND name = 'Zanobia Herbal Molasses Mixed Fruits, 250 g');
UPDATE products SET name = 'Zanobia Mixed Fruits Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9608' AND name = 'Zanobia Herbal Molasses Mixed Fruits, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9609', json_object('name', 'Zanobia Herbal Molasses Triple Threat, 250 g'), json_object('name', 'Zanobia Triple Threat Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9609' AND name = 'Zanobia Herbal Molasses Triple Threat, 250 g');
UPDATE products SET name = 'Zanobia Triple Threat Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9609' AND name = 'Zanobia Herbal Molasses Triple Threat, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9610', json_object('name', 'Zanobia Herbal Molasses Strawberry, 250 g'), json_object('name', 'Zanobia Strawberry Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9610' AND name = 'Zanobia Herbal Molasses Strawberry, 250 g');
UPDATE products SET name = 'Zanobia Strawberry Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9610' AND name = 'Zanobia Herbal Molasses Strawberry, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9611', json_object('name', 'Zanobia Herbal Molasses Pan Raas, 250 g'), json_object('name', 'Zanobia Pan Raas Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9611' AND name = 'Zanobia Herbal Molasses Pan Raas, 250 g');
UPDATE products SET name = 'Zanobia Pan Raas Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9611' AND name = 'Zanobia Herbal Molasses Pan Raas, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9612', json_object('name', 'Zanobia Herbal Molasses Gum Mint, 250 g'), json_object('name', 'Zanobia Gum Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9612' AND name = 'Zanobia Herbal Molasses Gum Mint, 250 g');
UPDATE products SET name = 'Zanobia Gum Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9612' AND name = 'Zanobia Herbal Molasses Gum Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9613', json_object('name', 'Zanobia Herbal Molasses Love 99, 250 g'), json_object('name', 'Zanobia Love 99 Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9613' AND name = 'Zanobia Herbal Molasses Love 99, 250 g');
UPDATE products SET name = 'Zanobia Love 99 Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9613' AND name = 'Zanobia Herbal Molasses Love 99, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9614', json_object('name', 'Zanobia Herbal Molasses Lemon Mint, 250 g'), json_object('name', 'Zanobia Lemon Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9614' AND name = 'Zanobia Herbal Molasses Lemon Mint, 250 g');
UPDATE products SET name = 'Zanobia Lemon Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9614' AND name = 'Zanobia Herbal Molasses Lemon Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9615', json_object('name', 'Zanobia Herbal Molasses Lady Like, 250 g'), json_object('name', 'Zanobia Lady Like Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9615' AND name = 'Zanobia Herbal Molasses Lady Like, 250 g');
UPDATE products SET name = 'Zanobia Lady Like Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9615' AND name = 'Zanobia Herbal Molasses Lady Like, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9616', json_object('name', 'Zanobia Herbal Molasses English Master, 250 g'), json_object('name', 'Zanobia English Master Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9616' AND name = 'Zanobia Herbal Molasses English Master, 250 g');
UPDATE products SET name = 'Zanobia English Master Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9616' AND name = 'Zanobia Herbal Molasses English Master, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9621', json_object('name', 'Tanya Herbal Molasses Paris Romantic, 250 g'), json_object('name', 'Tanya Paris Romantic Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9621' AND name = 'Tanya Herbal Molasses Paris Romantic, 250 g');
UPDATE products SET name = 'Tanya Paris Romantic Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9621' AND name = 'Tanya Herbal Molasses Paris Romantic, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9622', json_object('name', 'Tanya Herbal Molasses Lemon Mint, 250 g'), json_object('name', 'Tanya Lemon Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9622' AND name = 'Tanya Herbal Molasses Lemon Mint, 250 g');
UPDATE products SET name = 'Tanya Lemon Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9622' AND name = 'Tanya Herbal Molasses Lemon Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9623', json_object('name', 'Tanya Herbal Molasses Cane Mint, 250 g'), json_object('name', 'Tanya Cane Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9623' AND name = 'Tanya Herbal Molasses Cane Mint, 250 g');
UPDATE products SET name = 'Tanya Cane Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9623' AND name = 'Tanya Herbal Molasses Cane Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9624', json_object('name', 'Tanya Herbal Molasses Blueberry, 250 g'), json_object('name', 'Tanya Blueberry Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9624' AND name = 'Tanya Herbal Molasses Blueberry, 250 g');
UPDATE products SET name = 'Tanya Blueberry Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9624' AND name = 'Tanya Herbal Molasses Blueberry, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9625', json_object('name', 'Tanya Herbal Molasses Zeus, 250 g'), json_object('name', 'Tanya Zeus Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9625' AND name = 'Tanya Herbal Molasses Zeus, 250 g');
UPDATE products SET name = 'Tanya Zeus Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9625' AND name = 'Tanya Herbal Molasses Zeus, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9626', json_object('name', 'Tanya Herbal Molasses Mi Amor, 250 g'), json_object('name', 'Tanya Mi Amor Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9626' AND name = 'Tanya Herbal Molasses Mi Amor, 250 g');
UPDATE products SET name = 'Tanya Mi Amor Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9626' AND name = 'Tanya Herbal Molasses Mi Amor, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9627', json_object('name', 'Tanya Herbal Molasses Pineapple, 250 g'), json_object('name', 'Tanya Pineapple Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9627' AND name = 'Tanya Herbal Molasses Pineapple, 250 g');
UPDATE products SET name = 'Tanya Pineapple Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9627' AND name = 'Tanya Herbal Molasses Pineapple, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9628', json_object('name', 'Tanya Herbal Molasses White Gummy Bear, 250 g'), json_object('name', 'Tanya White Gummy Bear Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9628' AND name = 'Tanya Herbal Molasses White Gummy Bear, 250 g');
UPDATE products SET name = 'Tanya White Gummy Bear Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9628' AND name = 'Tanya Herbal Molasses White Gummy Bear, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9629', json_object('name', 'Tanya Herbal Molasses Passion Fruit, 250 g'), json_object('name', 'Tanya Passion Fruit Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9629' AND name = 'Tanya Herbal Molasses Passion Fruit, 250 g');
UPDATE products SET name = 'Tanya Passion Fruit Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9629' AND name = 'Tanya Herbal Molasses Passion Fruit, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9630', json_object('name', 'Tanya Herbal Molasses Melon, 250 g'), json_object('name', 'Tanya Melon Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9630' AND name = 'Tanya Herbal Molasses Melon, 250 g');
UPDATE products SET name = 'Tanya Melon Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9630' AND name = 'Tanya Herbal Molasses Melon, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9631', json_object('name', 'Tanya Herbal Molasses Tutti Frutti, 250 g'), json_object('name', 'Tanya Tutti Frutti Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9631' AND name = 'Tanya Herbal Molasses Tutti Frutti, 250 g');
UPDATE products SET name = 'Tanya Tutti Frutti Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9631' AND name = 'Tanya Herbal Molasses Tutti Frutti, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9632', json_object('name', 'Tanya Herbal Molasses Sex On The Beach, 250 g'), json_object('name', 'Tanya Sex On The Beach Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9632' AND name = 'Tanya Herbal Molasses Sex On The Beach, 250 g');
UPDATE products SET name = 'Tanya Sex On The Beach Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9632' AND name = 'Tanya Herbal Molasses Sex On The Beach, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9633', json_object('name', 'Tanya Herbal Molasses Blueberry Mint, 250 g'), json_object('name', 'Tanya Blueberry Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9633' AND name = 'Tanya Herbal Molasses Blueberry Mint, 250 g');
UPDATE products SET name = 'Tanya Blueberry Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9633' AND name = 'Tanya Herbal Molasses Blueberry Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9641', json_object('name', 'Laziz Herbal Molasses Cherry, 250 g'), json_object('name', 'Laziz Cherry Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9641' AND name = 'Laziz Herbal Molasses Cherry, 250 g');
UPDATE products SET name = 'Laziz Cherry Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9641' AND name = 'Laziz Herbal Molasses Cherry, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9642', json_object('name', 'Laziz Herbal Molasses Blackberry, 250 g'), json_object('name', 'Laziz Blackberry Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9642' AND name = 'Laziz Herbal Molasses Blackberry, 250 g');
UPDATE products SET name = 'Laziz Blackberry Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9642' AND name = 'Laziz Herbal Molasses Blackberry, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9643', json_object('name', 'Laziz Herbal Molasses Three Way Berries, 250 g'), json_object('name', 'Laziz Three Way Berries Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9643' AND name = 'Laziz Herbal Molasses Three Way Berries, 250 g');
UPDATE products SET name = 'Laziz Three Way Berries Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9643' AND name = 'Laziz Herbal Molasses Three Way Berries, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9644', json_object('name', 'Laziz Herbal Molasses Mint, 250 g'), json_object('name', 'Laziz Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9644' AND name = 'Laziz Herbal Molasses Mint, 250 g');
UPDATE products SET name = 'Laziz Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9644' AND name = 'Laziz Herbal Molasses Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9645', json_object('name', 'Laziz Herbal Molasses Honeydew, 250 g'), json_object('name', 'Laziz Honeydew Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9645' AND name = 'Laziz Herbal Molasses Honeydew, 250 g');
UPDATE products SET name = 'Laziz Honeydew Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9645' AND name = 'Laziz Herbal Molasses Honeydew, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9646', json_object('name', 'Laziz Herbal Molasses Lemon Ice, 250 g'), json_object('name', 'Laziz Lemon Ice Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9646' AND name = 'Laziz Herbal Molasses Lemon Ice, 250 g');
UPDATE products SET name = 'Laziz Lemon Ice Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9646' AND name = 'Laziz Herbal Molasses Lemon Ice, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9647', json_object('name', 'Laziz Herbal Molasses Margarita Lemon, 250 g'), json_object('name', 'Laziz Margarita Lemon Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9647' AND name = 'Laziz Herbal Molasses Margarita Lemon, 250 g');
UPDATE products SET name = 'Laziz Margarita Lemon Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9647' AND name = 'Laziz Herbal Molasses Margarita Lemon, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9648', json_object('name', 'Laziz Herbal Molasses Vanilla, 250 g'), json_object('name', 'Laziz Vanilla Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9648' AND name = 'Laziz Herbal Molasses Vanilla, 250 g');
UPDATE products SET name = 'Laziz Vanilla Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9648' AND name = 'Laziz Herbal Molasses Vanilla, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9649', json_object('name', 'Laziz Herbal Molasses Guava, 250 g'), json_object('name', 'Laziz Guava Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9649' AND name = 'Laziz Herbal Molasses Guava, 250 g');
UPDATE products SET name = 'Laziz Guava Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9649' AND name = 'Laziz Herbal Molasses Guava, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9650', json_object('name', 'Laziz Herbal Molasses Grape Mint, 250 g'), json_object('name', 'Laziz Grape Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9650' AND name = 'Laziz Herbal Molasses Grape Mint, 250 g');
UPDATE products SET name = 'Laziz Grape Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9650' AND name = 'Laziz Herbal Molasses Grape Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9661', json_object('name', 'Karizma Herbal Molasses Guava, 250 g'), json_object('name', 'Karizma Guava Herbal Molasses, 250 g', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9661' AND name = 'Karizma Herbal Molasses Guava, 250 g');
UPDATE products SET name = 'Karizma Guava Herbal Molasses, 250 g', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9661' AND name = 'Karizma Herbal Molasses Guava, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9662', json_object('name', 'Karizma Herbal Molasses Mango, 250 g'), json_object('name', 'Karizma Mango Herbal Molasses, 250 g', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9662' AND name = 'Karizma Herbal Molasses Mango, 250 g');
UPDATE products SET name = 'Karizma Mango Herbal Molasses, 250 g', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9662' AND name = 'Karizma Herbal Molasses Mango, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9664', json_object('name', 'Karizma Herbal Molasses Grapefruit, 250 g'), json_object('name', 'Karizma Grapefruit Herbal Molasses, 250 g', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9664' AND name = 'Karizma Herbal Molasses Grapefruit, 250 g');
UPDATE products SET name = 'Karizma Grapefruit Herbal Molasses, 250 g', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9664' AND name = 'Karizma Herbal Molasses Grapefruit, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9671', json_object('name', 'Sultana Herbal Molasses Orange Mint, 250 g'), json_object('name', 'Sultana Orange Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9671' AND name = 'Sultana Herbal Molasses Orange Mint, 250 g');
UPDATE products SET name = 'Sultana Orange Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9671' AND name = 'Sultana Herbal Molasses Orange Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9681', json_object('name', 'Majalis Herbal Molasses Mint, 250 g'), json_object('name', 'Majalis Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9681' AND name = 'Majalis Herbal Molasses Mint, 250 g');
UPDATE products SET name = 'Majalis Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9681' AND name = 'Majalis Herbal Molasses Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9682', json_object('name', 'Majalis Herbal Molasses Lemon Mint, 250 g'), json_object('name', 'Majalis Lemon Mint Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9682' AND name = 'Majalis Herbal Molasses Lemon Mint, 250 g');
UPDATE products SET name = 'Majalis Lemon Mint Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9682' AND name = 'Majalis Herbal Molasses Lemon Mint, 250 g';
INSERT INTO audit_log (actor, action, target, before, after)
SELECT 'naming', 'product.name', 'OSS-9683', json_object('name', 'Majalis Herbal Molasses 69, 250 g'), json_object('name', 'Majalis 69 Herbal Molasses', 'by', 'names 2026-12-04')
WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'OSS-9683' AND name = 'Majalis Herbal Molasses 69, 250 g');
UPDATE products SET name = 'Majalis 69 Herbal Molasses', updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE sku = 'OSS-9683' AND name = 'Majalis Herbal Molasses 69, 250 g';
-- Left on the old name (empty: every rename landed or was already done):
SELECT p.sku, p.name FROM products p JOIN (SELECT column1 AS sku, column2 AS old FROM (VALUES ('OSS-110002', 'HMD Tray Y03'), ('OSS-110003', 'HMD Tray Y05'), ('OSS-110004', 'Spider HMD'), ('OSS-110005', 'Frankfurt Classic HMD'), ('OSS-110009', 'Big HMD 07'), ('OSS-110010', 'HMD King'), ('OSS-110011', 'Ice Hose'), ('OSS-110012', 'Black Charcoal Holder'), ('OSS-110013', 'Charcoal Holder'), ('OSS-110014', 'Charcoal Burner Turbo'), ('OSS-110015', 'Charcoal Burner, Big'), ('OSS-110016', 'Flat Rope Bowl'), ('OSS-110017', 'Rope Bowl'), ('OSS-110018', 'Bowl 3'), ('OSS-110019', 'Bowl C-07'), ('OSS-110020', 'D-61 Bowl'), ('OSS-110021', 'Silicone Bowl'), ('OSS-110022', 'Ice Cream Bowl'), ('OSS-110023', 'Mouthpiece'), ('OSS-110025', 'Bowl Rubber'), ('OSS-110026', 'Hose Rubber'), ('OSS-110027', 'Hose Spring'), ('OSS-110028', 'Two-Hose Connector'), ('OSS-110029', 'Replacement Glass Bowl'), ('OSS-110030', 'Replacement Screen'), ('OSS-110031', 'Stem Brush, Long'), ('OSS-110032', 'Stem Brushes, Short'), ('OSS-110033', 'Charcoal Tongs No. 83'), ('OSS-110034', 'Charcoal Tongs No. 84'), ('OSS-110035', 'Clear Glass Base'), ('OSS-110036', 'Clear Black Glass Base'), ('OSS-110037', 'Crystal Drip Glass Base'), ('OSS-110038', 'Crystal Drip Glass Base, Clear Black'), ('OSS-110039', 'Glass Base without Lid (L)'), ('OSS-120001', 'Aljomeyra Disposable Hose'), ('OSS-120002', 'No-name Disposable Hose'), ('OSS-120003', 'Khalil Maamoon Disposable Hose'), ('OSS-120004', 'Alwan Disposable Hose'), ('OSS-120005', 'No-name hose with end and mouthpiece attachments'), ('OSS-120006', 'Super Al Ameer Disposable Hose'), ('OSS-120007', 'Starbuzz Fabric Disposable Hose'), ('OSS-120008', 'Simba Disposable Hose'), ('OSS-120009', 'Simba Disposable Hose'), ('OSS-120010', 'Crown Disposable Hose'), ('OSS-120011', 'Platinum Disposable Hose'), ('OSS-120012', 'Platinum Disposable Hose'), ('OSS-120013', 'Platinum Disposable Hose'), ('OSS-120014', 'Crystal Disposable Hose'), ('OSS-120015', 'Zanobia Premium Ice Hose'), ('OSS-120016', 'Zanobia Premium Ice Hose'), ('OSS-120017', 'Zanobia Disposable Hose'), ('OSS-120018', 'Zanobia Disposable Hose'), ('OSS-120019', 'Zanobia Disposable Hose'), ('OSS-120020', 'Babylon Disposable Ice Hose'), ('OSS-120021', 'Starbuzz Ribbed Hose'), ('OSS-120022', 'Starbuzz Ribbed Hose'), ('OSS-120023', 'Starbuzz Ribbed Hose'), ('OSS-120024', 'Starbuzz Ribbed Hose'), ('OSS-120025', 'Al Ataa Disposable Hose'), ('OSS-120026', 'Zanobia Washable Hose'), ('OSS-120027', 'Zanobia Washable Hose'), ('OSS-120028', 'Sager Washable Hose'), ('OSS-120029', 'Zanobia Hose'), ('OSS-120030', 'Royal Disposable Hose'), ('OSS-120031', 'Hookah Hose, Blue'), ('OSS-120032', 'Starbuzz Ribbed Hose'), ('OSS-120033', 'Simba Disposable Hose'), ('OSS-130001', 'Oblako Bowl'), ('OSS-130002', 'Oblako Bowl'), ('OSS-130003', 'Oblako Bowl'), ('OSS-130004', 'Oblako Bowl'), ('OSS-130005', 'Oblako Bowl'), ('OSS-130006', 'VON Funnel Bowl'), ('OSS-130007', 'VON Funnel Bowl'), ('OSS-130008', 'VON Funnel Bowl'), ('OSS-130009', 'VON Funnel Bowl'), ('OSS-130010', 'VON Funnel Bowl'), ('OSS-130011', 'VON Short Bowl'), ('OSS-130012', 'VON Short Bowl'), ('OSS-130013', 'VON Ribbed Bowl'), ('OSS-130014', 'VON Speckled Bowl'), ('OSS-130015', 'TAS Bowl'), ('OSS-130016', 'TAS Bowl'), ('OSS-130017', 'TAS Bowl'), ('OSS-130018', 'Yahya Bowl'), ('OSS-130019', 'Yahya Bowl'), ('OSS-130020', 'Zanobia Bowl'), ('OSS-130021', 'Zanobia Bowl'), ('OSS-130022', 'Zanobia Bowl'), ('OSS-130023', 'Zanobia Bowl'), ('OSS-130024', 'Zanobia Multi-hole Bowl'), ('OSS-130025', 'Zanobia Multi-hole Bowl'), ('OSS-130026', 'Zanobia Multi-hole Bowl'), ('OSS-130027', 'Zanobia Multi-hole Bowl'), ('OSS-130028', 'Zanobia Star Bowl'), ('OSS-130029', 'Hexagon Bowl'), ('OSS-130030', 'Hexagon Bowl'), ('OSS-130031', 'Two-tone Funnel Bowl'), ('OSS-130032', 'Two-tone Funnel Bowl'), ('OSS-130033', 'Two-tone Funnel Bowl'), ('OSS-130034', 'Speckled Funnel Bowl'), ('OSS-130035', 'Hexagon-stem Funnel Bowl'), ('OSS-130036', 'Glazed Multi-hole Bowl'), ('OSS-130037', 'Glazed Multi-hole Bowl'), ('OSS-130038', 'Matte Clay Bowl'), ('OSS-130039', 'Matte Clay Bowl'), ('OSS-130040', 'Horned Head Bowl with Glass Top'), ('OSS-130041', 'Horned Head Bowl with Glass Top'), ('OSS-130042', 'Horned Head Bowl with Glass Top'), ('OSS-130043', 'Horned Head Bowl with Glass Top'), ('OSS-130044', 'Glass Bowl on Silicone Base'), ('OSS-130045', 'Glass Bowl on Silicone Base'), ('OSS-130046', 'Glass Bowl on Silicone Base'), ('OSS-130047', 'Glass Bowl on Painted Base'), ('OSS-130048', 'Silicone Bowl with Clay Insert'), ('OSS-130049', 'Silicone Bowl with Clay Insert'), ('OSS-130050', 'Silicone Bowl with Clay Insert'), ('OSS-130051', 'Glazed Flower Bowl'), ('OSS-130052', 'Glazed Flower Bowl'), ('OSS-130053', 'Glazed Flower Bowl'), ('OSS-130054', 'Glazed Flower Bowl'), ('OSS-130055', 'Glazed Tiered Bowl'), ('OSS-130056', 'Glazed Tiered Bowl'), ('OSS-130057', 'Glazed Tiered Bowl'), ('OSS-130058', 'Glazed Tiered Bowl'), ('OSS-130059', 'Faceted Bowl'), ('OSS-130060', 'Metallic-rim Bowl'), ('OSS-130061', 'Metallic-rim Bowl'), ('OSS-130062', 'Carved Face Bowl'), ('OSS-130063', 'Pirate Head Bowl'), ('OSS-130064', 'Glass Bowl with Screen'), ('OSS-130065', 'Silicone Bowl with Metal Insert'), ('OSS-130066', 'Quasar Bowl with Heat Management Device'), ('OSS-130067', 'Quasar Bowl with Heat Management Device'), ('OSS-130068', 'Small Glazed Funnel Bowl'), ('OSS-130069', 'Small Glazed Funnel Bowl'), ('OSS-130071', 'Glazed Bowl, stacked bulb stem'), ('OSS-130072', 'Glazed Cup Bowl, bulb foot'), ('OSS-130073', 'Clay Funnel Bowl, small'), ('OSS-130074', 'Glazed Cup Bowl, waisted foot'), ('OSS-130075', 'Clay Bowl, ringed stem'), ('OSS-130077', 'Two-tone Glazed Bowl, ringed stem'), ('OSS-130078', 'Clay Funnel Bowl, wide rim'), ('OSS-130079', 'Metallic-rim Bowl, textured vase stem'), ('OSS-130080', 'Metallic-rim Bowl, textured vase stem'), ('OSS-130081', 'MYA Bowl, ribbed top'), ('OSS-130083', 'Matte Black Bowl, banded foot'), ('OSS-130085', 'Glazed Bowl, stacked stem'), ('OSS-130086', 'Small Glazed Funnel Bowl'), ('OSS-130088', 'Clay Bowl, dimpled egg shape'), ('OSS-130089', 'Clay Bowl, flared rim'), ('OSS-130091', 'Glazed Bowl, ringed stem'), ('OSS-130092', 'Glazed Bowl, cream rim'), ('OSS-130093', 'MYA Bowl, straight stem'), ('OSS-130094', 'Matte Black Bowl, glossy inside'), ('OSS-130095', 'Clay Bowl, patterned stem'), ('OSS-130096', 'Clay Bowl, helmet-shaped base'), ('OSS-130098', 'Clay Bowl, wide rim'), ('OSS-130101', 'Clay Bowl, moulded lettering'), ('OSS-130102', 'Clay Funnel Bowl, tall'), ('OSS-130103', 'Textured Funnel Bowl'), ('OSS-130104', 'Glazed Cup Bowl, waisted foot'), ('OSS-130106', 'Clay Bowl, stamped foot'), ('OSS-130107', 'Glazed Cup Bowl, waisted foot'), ('OSS-130108', 'Glazed Funnel Bowl, tall'), ('OSS-130109', 'Speckled Glaze Bowl'), ('OSS-130110', 'Two-tone Bowl, ribbed clay stem'), ('OSS-130111', 'Speckled Glaze Bowl'), ('OSS-130113', 'Speckled Glaze Bowl'), ('OSS-130114', 'Two-tone Phunnel Bowl'), ('OSS-150001', 'Duracubes Coconut Charcoal Cubes, 72 cubes'), ('OSS-150002', 'LT Aluminium Foil'), ('OSS-160001', '7-Piece Spicy Set with Metal Stand, CYDE005/7P-2'), ('OSS-160002', '7-Piece Soup Set with Metal Stand, CYDE005/7P-1'), ('OSS-160004', 'BetaHoff Coffee Warmer, 13-20-27 oz'), ('OSS-160005', 'Superior Quality Fruit Tray, P143'), ('OSS-160006', 'Superior Quality Fruit Tray, P2011A'), ('OSS-160007', 'fatafeat Aluminum Pressure Cooker, 28 cm, 11 L'), ('OSS-160008', 'Double-Deck Heat Preservation Set, 3 Pieces'), ('OSS-160009', 'Dalebrook Premium Classic Enamel Coffee Warmer Set, 6 Pieces'), ('OSS-160013', 'Round Embossed Tray, scalloped rim'), ('OSS-160014', 'Oval Mirror Tray, crystal rim'), ('OSS-160023', 'Mirror Tray, crushed-crystal border'), ('OSS-160029', 'Mirror Tray, beaded loop handles'), ('OSS-160030', 'Mirror Tray, filigree frame, bar handles'), ('OSS-160032', 'Glass Tray, key pattern, crystal handles'), ('OSS-160033', 'Mirror Tray, lattice frame, cut-out handles'), ('OSS-160034', 'Mirror Tray, crystal rim'), ('OSS-160035', 'Mirror Tray, coiled rim and handles'), ('OSS-160036', 'Octagonal Glass Tray, lace inlay'), ('OSS-160037', 'Mirror Tray, filigree frame, ornate handles'), ('OSS-160044', 'Hammered Rectangular Tray, lattice print, wing handles'), ('OSS-160047', 'Polished Teapot, tall, side handle'), ('OSS-160048', 'Faceted Kettle with Infuser, crystal knob'), ('OSS-160049', 'Faceted Kettle with Infuser, wood-look handle'), ('OSS-160051', 'Polished Kettle with Infuser, flat bail handle'), ('OSS-160052', 'Kettle with Infuser, patterned band'), ('OSS-160053', 'Speckled Kettle with Infuser'), ('OSS-160054', 'Glass Teapot Set, 5 Pieces, C9510'), ('OSS-160055', 'Square Golden Teapot, FH-13, 1.3 L'), ('OSS-160056', 'Coffee Teapot, NG-14, 1.4 L'), ('OSS-160057', 'PAÇI Glass Teapot with Infuser'), ('OSS-160058', 'Diamond-Panel Kettle, wooden knob and handle'), ('OSS-160060', 'Faceted Kettle with Infuser, ball knob'), ('OSS-160063', 'Glass Kettle with Infuser'), ('OSS-160064', 'Polished Kettle, wood-look handle'), ('OSS-160066', 'Diamond-Pattern Kettle, curved handle'), ('OSS-160067', 'Glossy Teapot, angled handle'), ('OSS-160068', 'Glossy Teapot, angled handle'), ('OSS-160069', 'Glossy Teapot, angled handle'), ('OSS-160072', 'ALWAYS Tea Flask, Dallah Shape'), ('OSS-160073', 'DAYDAYS Portable Hot & Cold Water Jug, 7.5 L x 2'), ('OSS-160074', 'Creativity Life Cake Moulder, 3 Pieces'), ('OSS-160075', 'Yi Dian Fang Bakeware, 3 Pieces'), ('OSS-160076', 'Serving Tray, leopard print, ornate handles'), ('OSS-160077', 'Serving Tray, snakeskin texture, carved frame'), ('OSS-160078', 'Footed Glass Bowl, oval'), ('OSS-160079', 'Parini Glass Casserole Dish with Lid & Insulated Carrier'), ('OSS-160080', 'Glass Candy Jar with Lid, ribbed'), ('OSS-160081', 'Footed Glass Bowl, wave pattern'), ('OSS-160082', 'Glass Cake Stand, bubble pattern'), ('OSS-160084', 'Fluted Tea Set with Teapot and Six Cups'), ('OSS-160085', 'GLASSTAR 12 Pcs Bowls and Dishes Set'), ('OSS-160087', 'King Mood Eau de Parfum, 100 ml'), ('OSS-160088', 'Hot Black Eau de Toilette, 100 ml'), ('OSS-160089', 'Bint Hooran Eau de Parfum'), ('OSS-160103', 'Victory Eau de Parfum'), ('OSS-160105', 'Rehlat Lattafa'), ('OSS-160107', 'Turab Al Dhahab Eau de Parfum, 100 ml'), ('OSS-160117', 'Al Fursan Concentrated Perfume Oil'), ('OSS-160118', 'Dream Girl Eau de Parfum, 100 ml'), ('OSS-160129', 'Blue Wave Eau de Parfum, 100 ml'), ('OSS-160135', 'Assel Oud Eau de Parfum, 100 ml'), ('OSS-160142', 'Ramz Lattafa'), ('OSS-160143', 'Fakhar Lattafa'), ('OSS-160154', 'Shams Al Emarat Khususi Eau de Parfum, 100 ml'), ('OSS-160160', 'Bouquet of Euphoria Eau de Parfum'), ('OSS-160161', 'Dirham Eau de Parfum, 100 ml'), ('OSS-160170', 'Le Aura Rouge Eau de Parfum, 50 ml'), ('OSS-160171', 'Riwayah'), ('OSS-160174', 'Ameerah Al Ward Eau de Parfum, 100 ml'), ('OSS-160177', 'Hamraa Eau de Parfum, 100 ml'), ('OSS-160182', 'Fakhar Lattafa'), ('OSS-160187', 'Al Dirgham Limited Edition Eau de Parfum, 100 ml'), ('OSS-160190', 'Hawaii Parfum de Toilette'), ('OSS-160198', 'Oud Al Youm Eau de Parfum, 100 ml'), ('OSS-160200', 'Persona Eau de Parfum, 100 ml'), ('OSS-160214', 'Zaan Black Eau de Parfum, 100 ml'), ('OSS-160234', 'Kashmir Parfum de Toilette'), ('OSS-160239', 'Hareer Dream Eau de Parfum, 100 ml'), ('OSS-160240', 'Aromatic Rouge Eau de Parfum, 100 ml'), ('OSS-160245', 'Ghala Zayed, 100 ml'), ('OSS-160255', 'Hareem Al Sultan Eau de Parfum'), ('OSS-160270', 'Raghba Eau de Parfum, 100 ml'), ('OSS-160287', 'Saheb Intense Eau de Parfum'), ('OSS-170001', 'Ginkgo Leaf Wall Mirror, round'), ('OSS-170002', 'Petal Wall Mirror with Crystal Accents'), ('OSS-170003', 'Love Script Wall Clock with Crystal Accents'), ('OSS-170004', 'Ginkgo Leaf Wall Clock with Bead Spokes'), ('OSS-170005', 'Mirror Petal Wall Clock with Crystal Accents'), ('OSS-170009', 'Ginkgo Sunburst Wall Mirror with Bead Spokes'), ('OSS-170012', 'HCX Pressure Cooker, 7 L, 24 cm'), ('OSS-170013', 'YIERLE Pressure Cooker, AL38-31-70'), ('OSS-170014', 'YUJING Glass Cups, YJZB-2407, 6 Pieces'), ('OSS-170015', 'BLINKMAX Coffee Cups, KTZB73, 6 Pieces'), ('OSS-170018', 'KING JADE Glass Cups, KJ-2405-2'), ('OSS-170019', 'Ribbed Glass Mugs, 6 Pieces'), ('OSS-170020', 'Doyalex 6 Piece Mug Set, 9 oz'), ('OSS-170021', 'POUGINE Arthur Cups (small), BJB503A, 6 Pieces'), ('OSS-170022', 'BLINKMAX Alba Cups, KTZB88-2, 6 Pieces'), ('OSS-170023', 'JX-CX Glass Cups, 70 ml, 6 Pieces, JXZBH25002'), ('OSS-170024', 'BLINKMAX Coffee Cups, KTZB47, 6 Pieces'), ('OSS-170025', 'Key Pattern Glass Tumblers, 6 Pieces'), ('OSS-170026', 'BLINKMAX Hot Drink Glasses, 6 Pieces'), ('OSS-170027', 'Footed Glass Mugs, 10 oz, JYZB070, 2 Pieces'), ('OSS-170028', 'LANG XU Glass Mugs, LXZB50, 300 ml, 6 Pieces'), ('OSS-170029', 'BLINKMAX Glass Tumblers, KTY5012, 6 Pieces'), ('OSS-170030', 'SAHAK Glass Tea Cups, SK216, 260 ml, 6 Pieces'), ('OSS-170031', 'LANG XU Glass Mugs, LXZB28-1, 225 ml, 6 Pieces'), ('OSS-170032', 'BLINKMAX Glass Mugs, 6 Pieces'), ('OSS-170033', 'G-HORSE Glass Mugs, BMZB46, 6 Pieces'), ('OSS-170034', 'Deli Glass Mugs, TZ2829, 290 ml, 6 per Set'), ('OSS-170036', 'Deli Glass Yin Yuan Cup and Saucer Set, 110 ml, 12 Pieces'), ('OSS-170037', 'ZANOBIA Tea Glass Set, floral print, 12 Pieces'), ('OSS-170038', 'ZANOBIA Tea Mug Set with Saucers'), ('OSS-170039', 'Deluxe Glassware Tea Set, BD4066-1, 12 Pieces'), ('OSS-170040', 'Deli Glass Qingweihuan Coffee Cup and Saucer Set, 220 ml, 12 Pieces'), ('OSS-170041', 'ALPINE Cuisine 6 PC Tea Mug Set, 195 ml'), ('OSS-170042', 'Tea Glass and Saucer Set, ornate band'), ('OSS-170044', 'Etched Glass Mugs with Round Saucers'), ('OSS-170046', 'Tea Glass and Saucer Set, ornate band'), ('OSS-170049', 'Stainless Steel Spoons, marbled handles, 6 Pieces'), ('OSS-170050', 'zhifa Spoons, marbled handles, 6 Pieces'), ('OSS-170051', 'Forks, chevron band handles, 6 Pieces'), ('OSS-170052', 'Forks, swoosh handles, 6 Pieces'), ('OSS-170053', 'Forks, embossed handles, 6 Pieces'), ('OSS-170054', 'Spoons, mesh band handles, 6 Pieces'), ('OSS-170055', 'Spoons, swoosh handles, 6 Pieces'), ('OSS-170056', 'Spoons, plated finish, 6 Pieces'), ('OSS-170057', 'Forks, plated finish, 6 Pieces'), ('OSS-170058', 'Spoons, engraved handles, 6 Pieces'), ('OSS-170059', 'Ornate Full-Length Mirror, rose crest, 65 x 17.5 in'), ('OSS-170061', 'Framed Wall Mirror, carved frame, 28 x 40 in'), ('OSS-170062', 'The Last Supper Relief Wall Art, framed, 25 x 14.5 in'), ('OSS-170063', 'The Last Supper Relief Wall Art, mirror border, 27.5 x 18 in'), ('OSS-170064', 'The Last Supper Relief Wall Art, shell crest mirror border'), ('OSS-170065', 'The Last Supper Relief Wall Art, long mirror-border frame, 25.5 x 48.5 in'), ('OSS-170066', 'The Last Supper Relief Wall Art, arched backdrop, mirror border'), ('OSS-170067', 'The Last Supper Framed Print, 49 x 30 in'), ('OSS-170069', 'Crucifix Relief Wall Art, mirror border, 28.5 x 20.25 in'), ('OSS-170070', 'Love and Cross Framed Wall Art, 32 x 20 in'), ('OSS-170072', 'Holy Family Relief Wall Art, mirror-border frame, 32 x 26.25 in'), ('OSS-170073', 'Madonna and Child Relief Wall Art, framed, 42.25 x 50.25 in'), ('OSS-170075', 'Side Table, marble-look top, cylinder base'), ('OSS-170078', 'Decorative Plate with Arabic Calligraphy'), ('OSS-170079', 'Filigree Box with Calligraphy Lid, lined'), ('OSS-170080', 'Box with Calligraphy Medallion Lid, lined'), ('OSS-9104', 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 27 mm'), ('OSS-9105', 'Amy Deluxe Coconut Charcoal Cubes, 1 kg, 26 mm'), ('OSS-9106', 'Coco Max Coconut Charcoal Half Cubes, 108 pcs, 1 kg'), ('OSS-9108', 'Coco Fuego Cubes Core XL, 54 pcs, 1 kg, 27 mm'), ('OSS-9109', 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 33 mm'), ('OSS-9110', 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 35 mm'), ('OSS-9111', 'Starbuzz Coconut Shell Charcoal Tablets, 100 tablets, 40 mm'), ('OSS-9112', 'Three Kings Charcoal Tablets, 100 tablets'), ('OSS-9113', 'Starlight Charcoal Tablets, 100 tablets, 33 mm'), ('OSS-9114', 'Tanya Charcoal Tablets, 100 tablets'), ('OSS-9115', 'Zanobia Charcoal Tablets, 100 tablets, 33 mm'), ('OSS-9116', 'Zanobia Charcoal Tablets, 100 tablets, 38 mm'), ('OSS-9117', 'Sultana Charcoal Tablets, 100 tablets, 33 mm'), ('OSS-9118', 'MYA Genie Coco Charcoal, 112 tablets'), ('OSS-9119', 'MYA Genie Coco Charcoal, 96 tablets'), ('OSS-9120', 'MYA Genie Coco Charcoal, 72 tablets'), ('OSS-9121', 'MYA Genie Coco Gold Charcoal, 64 tablets'), ('OSS-9122', 'MYA Genie Coco Hexagonal Charcoal, 64 tablets'), ('OSS-9123', 'MYA Genie Coco Charcoal, 84 tablets'), ('OSS-9124', 'Red Star Premium Charcoal Cubes, 64 pcs'), ('OSS-9125', 'Cleopatra Charcoal Cubes, 72 pieces, 1 kg'), ('OSS-9126', 'Coco Nara Charcoal Cubes, 120 pieces'), ('OSS-9127', 'Titanium Cubettes Coconut Charcoal, 120 cubettes'), ('OSS-9128', 'Titanium Flats Coconut Charcoal, 108 flats, 25 mm'), ('OSS-9129', 'Titanium Cubes Coconut Charcoal, 72 cubes'), ('OSS-9130', 'Cocourth Charcoal Cubes, 54 cubes'), ('OSS-9132', 'Cocourth Charcoal Cubes, 72 cubes'), ('OSS-9133', 'Cocous Charcoal Cubes, 72 cubes, 25 mm'), ('OSS-9134', 'Cocous Charcoal Cubes, 64 cubes, 26 mm'), ('OSS-9135', 'Cocous Charcoal Cubes, 54 cubes, 27 mm'), ('OSS-9136', 'Memtaz Charcoal, 120 tablets'), ('OSS-9138', 'Uma Knows Best Charcoal Cubes, 1 kg'), ('OSS-9139', 'Starlight Bamboo Triangle Stick Charcoal, 1 kg'), ('OSS-9140', 'Starlight Bamboo Charcoal Sticks, 1 kg'), ('OSS-9141', 'Golden River Coconut Charcoal Cubes, 1 kg'), ('OSS-9142', 'Coco Fuego Jumbo Hexastar, 60 pcs, 27 x 32 mm'), ('OSS-9143', 'MOB Hookah Coconut Shell Charcoal Cubes, 72 cubes, 1 kg'), ('OSS-9144', 'Yahya Coconut Charcoal Cubes, 1 kg'), ('OSS-9145', 'Sultana Premium Hexa Edition, 75 tablets'), ('OSS-9146', 'Sultana Premium Coconut Shell Charcoal Cubes, 72 cubes'), ('OSS-9147', 'Coco Fire Coconut Shell Charcoal Cubes, 1 kg'), ('OSS-9148', 'Coco Alkanz Charcoal Cubes, 72 cubes'), ('OSS-9149', 'Naya Coconut Charcoal Cubes, 72 cubes, 1 kg'), ('OSS-9150', 'Naya Coconut Charcoal Cubes, 64 cubes, 1 kg'), ('OSS-9151', 'Coco Riki Organic Coal Cubes, 72 cubes, 1 kg'), ('OSS-9152', 'Coco Army Hexagonal Sticks, 62 pcs'), ('OSS-9153', 'Coco Army Cubes, 72 cubes'), ('OSS-9154', 'Coco Army Cubes, 90 cubes'), ('OSS-9155', 'Coco Charcoal Village Cubes, 72 cubes, 1 kg'), ('OSS-9156', 'Coco Buzz 2.0 Cubes, 72 cubes'), ('OSS-9157', 'Coco Fuego Flower Cubes XL, 56 pcs, 1 kg'), ('OSS-9158', 'Coco Fuego Big Boss Cubes, 64 cubes, 1 kg'), ('OSS-9160', 'Coco Fuego Half Moon, 40 pcs'), ('OSS-9161', 'Coco Fuego Hexagon, 52 pcs'), ('OSS-9162', 'Coco Fuego Bermuda, 60 pcs'), ('OSS-9301', 'Deezer Nonstick Foil, 100 sheets, 5.5 in'), ('OSS-9302', 'Chelax Heavy Duty Gold Foil, 30 sheets, 35 mic'), ('OSS-9303', 'Deezer XL Heavy Duty Nonstick Foil, 100 sheets, 7 in'), ('OSS-9304', 'Flare Double Heavy Duty Nonstick Foil, 50 sheets, 15 cm, 35 mic'), ('OSS-9305', 'Sultana Heavy Duty Nonstick Foil, 30 sheets, 30 mic'), ('OSS-9306', 'Zanobia Foil, 35 mic'), ('OSS-9307', 'Zanobia Foil, 30 mic'), ('OSS-9308', 'Starbuzz Heavy Duty Foil, 50 sheets, 5.5 in'), ('OSS-9309', 'Alataa Foil, 50 sheets'), ('OSS-9310', 'Babylon Foil, 50 sheets'), ('OSS-9311', 'Richman Round Foil, 30 sheets, 14 cm, 30 mic'), ('OSS-9312', 'Zanobia Foil, 27 sheets, 14 cm, 30 mic'), ('OSS-9313', 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 40 mic'), ('OSS-9314', 'Simba Heavy Duty Foil, 50 sheets, 5.5 in, 30 mic'), ('OSS-9315', 'Aro Foil, 50 sheets'), ('OSS-9510', 'Titanium Cubettes Coconut Charcoal, single roll'), ('OSS-9511', 'Titanium Flats Coconut Charcoal, single roll, 25 mm'), ('OSS-9512', 'Titanium Cubes Coconut Charcoal, single roll'), ('OSS-9601', 'Zanobia Herbal Molasses Double Apple, 250 g'), ('OSS-9602', 'Zanobia Herbal Molasses Blueberry Mint, 250 g'), ('OSS-9603', 'Zanobia Herbal Molasses Orange Mint, 250 g'), ('OSS-9604', 'Zanobia Herbal Molasses Watermelon Mint, 250 g'), ('OSS-9605', 'Zanobia Herbal Molasses Mint, 250 g'), ('OSS-9606', 'Zanobia Herbal Molasses Peach, 250 g'), ('OSS-9607', 'Zanobia Herbal Molasses Pan Masala, 250 g'), ('OSS-9608', 'Zanobia Herbal Molasses Mixed Fruits, 250 g'), ('OSS-9609', 'Zanobia Herbal Molasses Triple Threat, 250 g'), ('OSS-9610', 'Zanobia Herbal Molasses Strawberry, 250 g'), ('OSS-9611', 'Zanobia Herbal Molasses Pan Raas, 250 g'), ('OSS-9612', 'Zanobia Herbal Molasses Gum Mint, 250 g'), ('OSS-9613', 'Zanobia Herbal Molasses Love 99, 250 g'), ('OSS-9614', 'Zanobia Herbal Molasses Lemon Mint, 250 g'), ('OSS-9615', 'Zanobia Herbal Molasses Lady Like, 250 g'), ('OSS-9616', 'Zanobia Herbal Molasses English Master, 250 g'), ('OSS-9621', 'Tanya Herbal Molasses Paris Romantic, 250 g'), ('OSS-9622', 'Tanya Herbal Molasses Lemon Mint, 250 g'), ('OSS-9623', 'Tanya Herbal Molasses Cane Mint, 250 g'), ('OSS-9624', 'Tanya Herbal Molasses Blueberry, 250 g'), ('OSS-9625', 'Tanya Herbal Molasses Zeus, 250 g'), ('OSS-9626', 'Tanya Herbal Molasses Mi Amor, 250 g'), ('OSS-9627', 'Tanya Herbal Molasses Pineapple, 250 g'), ('OSS-9628', 'Tanya Herbal Molasses White Gummy Bear, 250 g'), ('OSS-9629', 'Tanya Herbal Molasses Passion Fruit, 250 g'), ('OSS-9630', 'Tanya Herbal Molasses Melon, 250 g'), ('OSS-9631', 'Tanya Herbal Molasses Tutti Frutti, 250 g'), ('OSS-9632', 'Tanya Herbal Molasses Sex On The Beach, 250 g'), ('OSS-9633', 'Tanya Herbal Molasses Blueberry Mint, 250 g'), ('OSS-9641', 'Laziz Herbal Molasses Cherry, 250 g'), ('OSS-9642', 'Laziz Herbal Molasses Blackberry, 250 g'), ('OSS-9643', 'Laziz Herbal Molasses Three Way Berries, 250 g'), ('OSS-9644', 'Laziz Herbal Molasses Mint, 250 g'), ('OSS-9645', 'Laziz Herbal Molasses Honeydew, 250 g'), ('OSS-9646', 'Laziz Herbal Molasses Lemon Ice, 250 g'), ('OSS-9647', 'Laziz Herbal Molasses Margarita Lemon, 250 g'), ('OSS-9648', 'Laziz Herbal Molasses Vanilla, 250 g'), ('OSS-9649', 'Laziz Herbal Molasses Guava, 250 g'), ('OSS-9650', 'Laziz Herbal Molasses Grape Mint, 250 g'), ('OSS-9661', 'Karizma Herbal Molasses Guava, 250 g'), ('OSS-9662', 'Karizma Herbal Molasses Mango, 250 g'), ('OSS-9664', 'Karizma Herbal Molasses Grapefruit, 250 g'), ('OSS-9671', 'Sultana Herbal Molasses Orange Mint, 250 g'), ('OSS-9681', 'Majalis Herbal Molasses Mint, 250 g'), ('OSS-9682', 'Majalis Herbal Molasses Lemon Mint, 250 g'), ('OSS-9683', 'Majalis Herbal Molasses 69, 250 g'))) v ON v.sku = p.sku AND p.name = v.old;
