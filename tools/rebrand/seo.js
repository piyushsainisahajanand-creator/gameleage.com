// Writes robots.txt and sitemap.xml for one site folder.
//   node seo.js <domain> <site folder>        e.g.  node seo.js gameleage.com C:/Users/DREAMWORLD/Documents/gameleage.com
// build.js also calls write() for every domain copy.
const fs = require("fs");
const path = require("path");

const SECTIONS = ["app", "playgames", "topgames", "article", "page"];

function collect(dir, domain) {
  const base = "https://" + domain + "/";
  const urls = [base];
  for (const sec of SECTIONS) {
    const sd = path.join(dir, sec);
    if (!fs.existsSync(sd)) continue;
    if (fs.existsSync(path.join(sd, "index.html"))) urls.push(base + sec + "/");
    for (const e of fs.readdirSync(sd, { withFileTypes: true })) {
      if (e.isDirectory() && fs.existsSync(path.join(sd, e.name, "index.html"))) {
        urls.push(base + sec + "/" + encodeURIComponent(e.name) + "/");
      }
    }
  }
  return urls;
}

function write(dir, domain) {
  const urls = collect(dir, domain);
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => "  <url><loc>" + u.replace(/&/g, "&amp;") + "</loc></url>").join("\n") +
    "\n</urlset>\n";
  fs.writeFileSync(path.join(dir, "sitemap.xml"), xml);
  // Everything is crawlable (CSS/JS/images included, AdSense needs them). The game-player pages are thin, so they are kept out of search.
  const robots =
    "User-agent: *\nAllow: /\nDisallow: /playgames/*/play/\n\nSitemap: https://" + domain + "/sitemap.xml\n";
  fs.writeFileSync(path.join(dir, "robots.txt"), robots);
  return urls.length;
}

module.exports = { write, collect };

if (require.main === module) {
  const [domain, dir] = process.argv.slice(2);
  if (!domain || !dir) {
    console.error("usage: node seo.js <domain> <site folder>");
    process.exit(1);
  }
  console.log(domain, "->", write(dir, domain), "urls");
}
