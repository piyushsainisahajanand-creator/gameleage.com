// Mixes store (topgames) tiles into the Play games main grid, 50/50 overall, with the trending / most-downloaded store games
// on the BIG mosaic slots (like the Store games page).
//   node mix-hubs.js <site root>        e.g.  node mix-hubs.js C:/Users/DREAMWORLD/Documents/gameleage.com
// Safe to run again: earlier store tiles (data-mix="store") are removed first. Run build.js afterwards to refresh the domain copies.
//
// The page's own script (setupGrid/syncMosaic) makes these indexes big on desktop: 0, 8, 12, 20, 24, 32, 36, 44, 48 ...
// (index 0, then every i >= 8 with i % 12 == 8 or i % 12 == 0). Featured store games are placed exactly there.
const fs = require("fs");
const path = require("path");

const root = process.argv[2];
if (!root) { console.error("usage: node mix-hubs.js <site root>"); process.exit(1); }
const pagePath = path.join(root, "playgames", "index.html");
let html = fs.readFileSync(pagePath, "utf8");

// 0) the page moves one random tile to position 2 at load, which shifts every tile in between and would push the
//    featured tiles off the big slots. Switch that random move off (the fixed layout replaces it).
html = html.replace(
  "const selected = candidates[Math.floor(Math.random() * candidates.length)];",
  "const selected = null; // fixed layout: featured store tiles sit on the big mosaic slots"
);

// 1) drop store tiles from a previous run
html = html.replace(/\s*<a class="game-item[^"]*"[^>]*data-mix="store"[\s\S]*?<\/a>/g, "");

// 2) locate the grid and its playable tiles
const mainStart = html.indexOf('<main id="offlinegames"');
const mainEnd = html.indexOf("</main>", mainStart);
if (mainStart < 0 || mainEnd < 0) throw new Error("grid <main id=offlinegames> not found");
const chunk = html.slice(mainStart, mainEnd);
const tiles = chunk.match(/<a class="game-item[\s\S]*?<\/a>/g) || [];
if (!tiles.length) throw new Error("no playable tiles found");
const first = chunk.indexOf(tiles[0]);
const lastEnd = chunk.lastIndexOf(tiles[tiles.length - 1]) + tiles[tiles.length - 1].length;
if (chunk.slice(first, lastEnd).replace(/\s/g, "") !== tiles.join("").replace(/\s/g, "")) {
  throw new Error("grid holds something besides tiles; refusing to rewrite it");
}

// 3) store games. "Trending" and "most downloaded" lists (from the owner's sheet); only names that exist in the catalogue are used.
const store = JSON.parse(fs.readFileSync(path.join(root, "games.json"), "utf8")).filter((g) => g && g.slug && g.title && g.icon);
const nz = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const TRENDING = ["delta force", "once human", "pubg", "free fire", "call of duty", "first light", "horizon 3", "cyberpunk", "the elder scrolls", "fortnite", "minecraft", "war thunder", "red dead redemption 2", "the legend of zelda", "arknights endfield", "pokemon champions", "castlevania belmonts curse", "roblox", "asphalt 8"];
const MOST_DOWNLOADED = ["subway surfers", "candy crush", "free fire", "pubg", "block blast", "angry birds", "ludo king", "my talking tom"];
const find = (q) => store.find((g) => nz(g.title).includes(nz(q)));
const pick = (list) => list.map(find).filter(Boolean);
const trending = pick(TRENDING), downloaded = pick(MOST_DOWNLOADED);
// interleave: trending, most downloaded, trending, most downloaded ... (a game in both lists is used once)
const featured = [];
const used = new Set();
const take = (g) => { if (g && !used.has(g)) { used.add(g); featured.push(g); return true; } return false; };
const queueT = trending.slice(), queueM = downloaded.slice();
while (queueT.length || queueM.length) {
  while (queueT.length && !take(queueT.shift())) { /* already used: take the next one */ }
  while (queueM.length && !take(queueM.shift())) { /* already used: take the next one */ }
}
// The very first (hero) tile is Free Fire MAX; it is taken out of the featured queue so it is not shown twice.
const hero = featured.find((g) => /free fire/i.test(g.title)) || featured[0];
if (!hero) throw new Error("no hero game found");
featured.splice(featured.indexOf(hero), 1);
const rest = store.filter((g) => !used.has(g));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const storeTile = (g, big, isHero) => {
  const icon = big ? g.icon.replace(/=s\d+-rw$/, "=s512-rw") : g.icon; // sharper cover on the big tiles
  // the hero keeps the page's "item-1" class (it carries the title overlay and hero styling) and loads first
  const cls = isHero ? "game-item item-1" : "game-item";
  const loading = isHero ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
  return `<a class="${cls}" href="../topgames/${encodeURIComponent(g.slug)}/index.html" data-category="${esc(g.category || "")}" data-slug="store-${esc(g.slug)}" data-mix="store">\n` +
    `        <div class="game-icon"><img src="${esc(icon)}" alt="${esc(g.title)}" decoding="async" width="256" height="256" ${loading} data-local-fallback="${esc(g.localIcon || "")}" referrerpolicy="no-referrer"></div>\n` +
    `        <span class="game-title text-ellipsis-2">${esc(g.title)}</span>\n` +
    `        <span class="game-category">Game ${esc(g.category || "")}</span>\n` +
    `      </a>`;
};

// 4) place tiles. Big slots take store games (featured first); small slots mix playable and the remaining store games.
const total = tiles.length + store.length;
const isBig = (i) => i === 0 || (i >= 8 && (i % 12 === 8 || i % 12 === 0));
let bigCount = 0;
for (let i = 0; i < total; i++) if (isBig(i)) bigCount++;
// every big slot (including the hero at index 0) is a store game; all playable tiles go to small slots
const storeBig = Math.min(bigCount, store.length);
const storeSmall = store.length - storeBig;                         // store games left for small slots
const playableSmall = tiles.length;                                  // every playable tile sits in a small slot
const ratioPlayable = playableSmall / Math.max(1, playableSmall + storeSmall);
// the old hero (first playable tile) loses the page's hero class, which now belongs to the new hero
tiles[0] = tiles[0].replace('class="game-item item-1"', 'class="game-item"');

// Two queues: the featured games are reserved for the big slots (then the big slots carry on with the catalogue order);
// small slots only ever take store games from the plain catalogue queue.
const featQ = featured.slice();
const restQ = rest.slice();
const out = [];
let pi = 0, acc = 0;
out.push(storeTile(hero, true, true)); // hero: Free Fire MAX
for (let i = 1; i < total; i++) {
  if (isBig(i)) {
    const g = featQ.length ? featQ.shift() : restQ.shift();
    out.push(g ? storeTile(g, true) : tiles[pi++] || "");
  } else {
    acc += ratioPlayable;
    if (acc >= 1 && pi < tiles.length) { acc -= 1; out.push(tiles[pi++]); }
    else if (restQ.length) out.push(storeTile(restQ.shift(), false));
    else if (pi < tiles.length) out.push(tiles[pi++]);
  }
}
while (pi < tiles.length) out.push(tiles[pi++]);
while (featQ.length) out.push(storeTile(featQ.shift(), false));
while (restQ.length) out.push(storeTile(restQ.shift(), false));
const mixed = out.filter(Boolean);

const newChunk = chunk.slice(0, first) + mixed.join("\n      ") + chunk.slice(lastEnd);
html = html.slice(0, mainStart) + newChunk + html.slice(mainEnd);
fs.writeFileSync(pagePath, html);

const storeInGrid = mixed.filter((t) => t.includes('data-mix="store"')).length;
console.log("playable:", tiles.length, "| store:", storeInGrid, "| total:", mixed.length, "| featured (trending + most downloaded):", featured.length);
console.log("featured order:", featured.map((g) => g.title).join(" | "));
