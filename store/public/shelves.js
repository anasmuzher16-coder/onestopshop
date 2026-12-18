// The shop's shelves, Option A "by what it is" (owner 2026-12-03: "misc isn't enough, the site needs restructuring"; council
// C:\dev\oss-work\ia). One list for the Worker (src/catalog.js shelve) and the page (find-core.js sub chips, app.js headers), so a
// shelf's name, its chip labels and the search words never drift apart.
//   id: the address (/shop/<id>). from: the database sections (categories.id) whose items sit on it. name: band, title, tiles.
//   short: the menu and the chip row. tone: the shelf's jewel. subs: [slug, label] in the order the chips and heads show them.
// Items keep their database section (the back office, checkout and the charcoal rule read that); the storefront shows the shelf.
// A sub-shelf is a chip in the address (/shop/bowls?sub=phunnel), never a new path, so every shelf address stays the one it was.
export const SHELF_TREE = [
  { id: "hookahs", from: ["hookahs"], name: "Hookahs", subs: [["modern", "Modern"], ["classic", "Classic"], ["traditional", "Traditional"], ["novelty", "Novelty and LED"], ["glass", "All-glass"], ["travel", "Travel and mini"]] },
  { id: "shisha", from: ["shisha"], name: "Shisha", subs: [] },
  { id: "charcoal", from: ["charcoal"], name: "Charcoal", subs: [] },
  { id: "heat", from: ["heat"], name: "Heat management", short: "Heat", subs: [["foil", "Foil"], ["hmd", "Heat managers"], ["tools", "Coal tools"]] },
  { id: "bowls", from: ["bowls"], name: "Bowls", subs: [["clay", "Classic clay"], ["phunnel", "Phunnel"], ["novelty", "Novelty"], ["egyptian", "Egyptian"], ["glass", "Glass"], ["silicone", "Silicone"], ["hmd", "With heat manager"]] },
  { id: "hoses", from: ["hoses"], name: "Hoses", subs: [["disposable", "Disposable"], ["reusable", "Reusable and washable"], ["ice", "Ice"], ["tips", "Mouth tips"]] },
  { id: "parts", from: ["parts", "bases"], name: "Bases and parts", short: "Parts", tone: "gilt", subs: [["bases", "Bases"], ["grommets", "Grommets"], ["hose", "Hose parts"], ["brushes", "Brushes"], ["screens", "Screens"]] },
  { id: "home", from: ["misc"], name: "Home and hosting", short: "Hosting", tone: "teal", subs: [["trays", "Serving trays"], ["tea", "Tea and coffee"], ["glass", "Glassware"], ["kitchen", "Kitchen"], ["incense", "Incense and burners"], ["mirrors", "Mirrors and clocks"], ["frames", "Frames"], ["art", "Wall art and decor"], ["furniture", "Furniture"]] },
  { id: "cologne", from: ["cologne"], name: "Cologne", subs: [] },
];
export const SHELF_OF = Object.fromEntries(SHELF_TREE.flatMap(s => s.from.map(f => [f, s.id])));   // database section to shelf
export const shelfById = id => SHELF_TREE.find(s => s.id === id) || null;
export const subsOf = id => (shelfById(id) || {}).subs || [];
export const subLabel = (id, sub) => (subsOf(id).find(s => s[0] === sub) || [])[1] || null;
// old shelf addresses: /shop/bases and /shop/misc were sections until 2026-12-03 (src/worker.js answers a 301)
export const MOVED_SHELVES = { bases: "/shop/parts?sub=bases", misc: "/shop/home" };
