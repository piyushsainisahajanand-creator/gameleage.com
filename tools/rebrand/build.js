const fs=require('fs'),path=require('path');
const SRC='C:/Users/DREAMWORLD/Documents/gameleage.com';
const DEST_ROOT='C:/Users/DREAMWORLD/Documents';
const OUT=process.env.GM_OUT; // logos dir
const BRANDS=[
 {domain:'pokozo.com',    aw:'AW-18595008347', pageViewConv:'AW-18595008347/Xk82CJWUmb8dENue5aJF', name:'Pokozo',    slug:'pokozo', gtm:'GTM-TTJCBMFK',    letter:'P', from:'#fb7185', mid:'#e11d48', to:'#9f1239', radius:'50%'},
 {domain:'gamevoki.com',aw:'AW-18594950991', pageViewConv:'AW-18594950991/b1hmCN-Xmb8dEM_e4aJF',   name:'GameVoki',  slug:'gamevoki', gtm:'GTM-WV4ZJXP2',  letter:'G', from:'#34d399', mid:'#059669', to:'#0e7490', radius:'26%'},
 {domain:'playquiko.com',aw:'AW-18595013081', pageViewConv:'AW-18595013081/l9BlCMfUmL8dENnD5aJF',  name:'PlayQuiko', slug:'playquiko', gtm:'GTM-PSZBWN7M', letter:'P', from:'#e879f9', mid:'#c026d3', to:'#86198f', radius:'34% 6% 34% 6%'},
 {domain:'zippygamez.com',aw:'AW-18595091092', pageViewConv:'AW-18595091092/EtmpCLf8l78dEJSl6qJF', name:'ZippyGamez',slug:'zippygamez', gtm:'GTM-TZ8R9QCF',letter:'Z', from:'#38bdf8', mid:'#2563eb', to:'#1e3a8a', radius:'14%'},
 {domain:'playvoxa.com',aw:'AW-18595092553', pageViewConv:'AW-18595092553/lMbGCKv7lr8dEMmw6qJF',   name:'PlayVoxa',  slug:'playvoxa', gtm:'GTM-P2WXTTP3',  letter:'P', from:'#a78bfa', mid:'#7c3aed', to:'#3730a3', radius:'50% 50% 16% 16%'},
];
const TEXT=/\.(html|js|css|json|webmanifest|txt|xml|svg|tsv|md)$/i;
const SKIP_DIRS=new Set(['.git','.claude','node_modules','tools']); // dev-only folders are never copied into a site
const EXTRA_ADS_TXT=['google.com, pub-5523912402347259, DIRECT, f08c47fec0942fa0']; // AdSense account for the new domains
// Minimal service worker: it only lets the PWA registration succeed. It caches nothing and never touches a response.
const SW_JS = [
  "// Minimal service worker (no caching, no response changes).",
  "self.addEventListener('install', function () { self.skipWaiting(); });",
  "self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });",
  "self.addEventListener('fetch', function () {});",
  "",
].join("\n");
const GAM_NETWORK='23393188659'; // Ad Manager network code of the new domains (gameleage.com keeps 23330730517)
const FC_PUB='pub-5523912402347259'; // AdSense publisher ID used for the consent (Funding Choices) loader
// Ad Manager ad-unit paths follow each domain (/23330730517/<domain>_d1, _d2, _inter, _reward): the brand rename changes them,
// so nothing is protected here. Add a regex to KEEP only if some string must stay exactly as it is.
const KEEP=[];

function rebrand(text,b){
  const kept=[];
  if (b.aw) {
    // Google Ads: this domain's own account in the global tag + the conversion helper.
    // The two old gameleage conversion events inside the JS files (AW-18539648752/<label>) are switched off here,
    // so this domain never reports into the gameleage Ads account.
    const fn = [
      "// Google Ads conversion helper for " + b.domain,
      "  function gtag_report_conversion(url) {",
      "    var callback = function () { if (typeof url != 'undefined') { window.location = url; } };",
      "    gtag('event', 'conversion', { 'send_to': '" + b.pageViewConv + "', 'event_callback': callback });",
      "    return false;",
      "  }",
      "  // Fire the conversion when a visitor clicks a Play / Download / store button (once per click; the page's own flow continues)",
      "  (function () {",
      "    var SEL = '#playBtn, #launchPlayBtn, .btn-down, .sticky-download-cta__button, .gm-store-btn, a[href*=\"play.google.com\"], a[href*=\"apps.apple.com\"]';",
      "    var last = 0;",
      "    document.addEventListener('click', function (e) {",
      "      var t = e.target && e.target.closest ? e.target.closest(SEL) : null;",
      "      if (!t) return;",
      "      var now = Date.now();",
      "      if (now - last < 1500) return;",
      "      last = now;",
      "      try { gtag_report_conversion(); } catch (err) {}",
      "    }, true);",
      "  })();",
    ].join("\n");
    text = text.replace(/gtag\('config', 'AW-18539648752'\);/g, "gtag('config', '" + b.aw + "');\n\n  " + fn);
    text = text.replace(/AW-18539648752(?!\/)/g, b.aw);
    // Ad Manager: the new domains belong to their own network, so every ad unit path /<network>/<domain>_d1 ... uses that code
    text = text.replace(/23330730517/g, GAM_NETWORK);
    text = text.replace(/const CONVERSION_SEND_TO = "AW-18539648752\/[A-Za-z0-9_-]+";/g, 'const CONVERSION_SEND_TO = "' + b.pageViewConv + '"; // this domain\'s own Ads conversion (fires when an ad becomes viewable, as on the original site)');
    // the two ad scripts are cached by their ?v= query, so give the copies a new query to make browsers fetch the new code
    text = text.replace(/(universal-gam-adsbb35\.js\?v=web-interstitial-20260713)(?!-c)/g, '$1-c1')
               .replace(/(rewarded-download-flow6f7e\.js\?v=rewarded-close-instant-pwa-20260804)(?!-c)/g, '$1-c1');
    text = text.replace(/window\.gtag\("event", "conversion", \{ send_to: CONVERSION_SEND_TO \}\);/g, 'if (CONVERSION_SEND_TO) window.gtag("event", "conversion", { send_to: CONVERSION_SEND_TO });');
  }
  // Consent message loader (Google Funding Choices, for EEA/UK visitors). It does nothing until a message is published
  // in AdSense -> Privacy & messaging. Added once per page, only on the new domains.
  if (b.aw && text.includes('</head>') && !text.includes('fundingchoicesmessages')) {
    const fc = [
      '<!-- Google Funding Choices: consent message (shows only once a message is published in AdSense) -->',
      '<script async src="https://fundingchoicesmessages.google.com/i/' + FC_PUB + '?ers=1"></script>',
      '<script>(function(){function signalGooglefcPresent(){if(!window.frames["googlefcPresent"]){if(document.body){var i=document.createElement("iframe");i.style="width:0;height:0;border:none;z-index:-1000;left:-1000px;top:-1000px;display:none";i.name="googlefcPresent";document.body.appendChild(i);}else{setTimeout(signalGooglefcPresent,0);}}}signalGooglefcPresent();})();</script>',
    ].join('\n');
    text = text.replace('</head>', fc + '\n</head>');
  }
  // Google Tag Manager: this domain's own container (loader added once per page, in <head>)
  if (b.gtm && text.includes('</head>') && !text.includes('gtm.js?id=')) {
    const gtm = [
      '<!-- Google Tag Manager -->',
      '<script>window.dataLayer=window.dataLayer||[];window.dataLayer.push({"gtm.start":new Date().getTime(),event:"gtm.js"});</script>',
      '<script async src="https://www.googletagmanager.com/gtm.js?id=' + b.gtm + '"></script>',
    ].join('\n');
    text = text.replace('</head>', gtm + '\n</head>');
  }
  // Cloudflare Web Analytics beacon: it carries gameleage's token and posts to /cdn-cgi/rum (404 when the domain is not behind
  // Cloudflare, and it would report this domain into gameleage's property). Removed on the new domains; add your own token later.
  if (b.aw) text = text.replace(/<script[^>]*cloudflareinsights[^>]*><\/script>\s*/g, '');
  // Google Analytics: this domain's own measurement ID (set `ga:'G-XXXX'` in BRANDS; until then the old ID stays)
  if (b.ga) text = text.replace(/G-4Z55DECL87/g, b.ga);
  text=text.replace(/gameleage@gmail.com/g,'contact@'+b.domain)
           .replace(/Gameleage PTE. LTD./g,b.name+' PTE. LTD.');
  KEEP.forEach(re=>{text=text.replace(re,m=>{kept.push(m);return '\u0001'+(kept.length-1)+'\u0001';});});
  text=text.replace(/(class="(?:brand-wordmark-mark|mh-brand-mark)"[^>]*>)G</g,(_,a)=>a+b.letter+'<');
  text=text.replace(/Gameleage/g,b.name).replace(/GAMELEAGE/g,b.name.toUpperCase()).replace(/gameleage/g,b.slug);
  return text.replace(/\u0001(\d+)\u0001/g,(_,i)=>kept[+i]);
}
// Article pages had no ad slot at all. Add one right after the byline and, in longer articles, one before the middle heading.
// The slots reuse the site's own .ad-slot markup, so the ad script (universal-gam-ads.js) fills them with the domain's _d1 / _d2 units.
function addArticleSlots(dst){
  const dir=path.join(dst,'article'); if(!fs.existsSync(dir)) return 0;
  let n=0;
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(!e.isDirectory()) continue;
    const f=path.join(dir,e.name,'index.html'); if(!fs.existsSync(f)) continue;
    let h=fs.readFileSync(f,'utf8');
    if(h.includes('class="ad-slot')) continue;                       // already done (rebuilds copy a fresh page anyway)
    const meta=/(<div class="blog-meta">[\s\S]*?<\/div>)/;
    if(!meta.test(h)) continue;
    const slot=(cls)=>'<div class="ad-slot '+cls+'" data-label="Advertisement" aria-label="Advertisement slot"></div>';
    h=h.replace(meta,(m)=>m+'\n\n          '+slot('ad-slot-top'));
    const heads=[...h.matchAll(/<h2[ >]/g)];
    if(heads.length>=4){ const at=heads[Math.floor(heads.length/2)].index; h=h.slice(0,at)+slot('ad-slot-mid')+'\n\n          '+h.slice(at); }
    fs.writeFileSync(f,h); n++;
  }
  return n;
}
// Windows sometimes refuses a write for a moment (Live Server, antivirus or the editor holding the file): wait and try again.
function retry(fn){
  for(let i=0;;i++){
    try{ return fn(); }
    catch(e){ if(i>=8) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,300*(i+1)); }
  }
}
function copyTree(src,dst,b,stats){
  fs.mkdirSync(dst,{recursive:true});
  for(const e of fs.readdirSync(src,{withFileTypes:true})){
    if(SKIP_DIRS.has(e.name)) continue;
    const s=path.join(src,e.name), d=path.join(dst,e.name);
    if(e.isDirectory()) copyTree(s,d,b,stats);
    else if(TEXT.test(e.name) && e.name!=='ads.txt'){
      const t=fs.readFileSync(s,'utf8'); const r=rebrand(t,b);
      if(r!==t) stats.changed++; retry(()=>fs.writeFileSync(d,r)); stats.files++;
    } else { retry(()=>fs.copyFileSync(s,d)); stats.files++; }
  }
}
function svgMark(b,size){
  const r=b.radius; // approximate shapes with a path-friendly rx
  const rx=r==='50%'?size/2:Math.round(size*0.26);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b.from}"/><stop offset=".58" stop-color="${b.mid}"/><stop offset="1" stop-color="${b.to}"/></linearGradient></defs><rect width="${size}" height="${size}" rx="${rx}" fill="url(#g)"/><text x="50%" y="56%" text-anchor="middle" dominant-baseline="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="800" font-size="${Math.round(size*0.56)}" fill="#fff">${b.letter}</text><rect x="${Math.round(size*0.62)}" y="${Math.round(size*0.8)}" width="${Math.round(size*0.2)}" height="${Math.round(size*0.04)}" rx="${Math.round(size*0.02)}" fill="#f5c14a"/></svg>`;
}
function svgLogo(b){
  const w=60+b.name.length*26;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 56" width="${w}" height="56"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b.from}"/><stop offset=".58" stop-color="${b.mid}"/><stop offset="1" stop-color="${b.to}"/></linearGradient></defs><rect x="2" y="4" width="48" height="48" rx="${b.radius==='50%'?24:13}" fill="url(#g)"/><text x="26" y="30" text-anchor="middle" dominant-baseline="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="800" font-size="27" fill="#fff">${b.letter}</text><text x="60" y="30" dominant-baseline="middle" font-family="Segoe UI,Arial,sans-serif" font-weight="800" font-size="28" fill="#102033">${b.name}</text></svg>`;
}
const only=process.argv[2];
for(const b of BRANDS){
  if(only && only!==b.slug) continue;
  const dst=path.join(DEST_ROOT,b.domain);
  const stats={files:0,changed:0};
  console.time(b.domain);
  copyTree(SRC,dst,b,stats);
  // logos: PWA icon (renamed from gameleage-com-pwa-192.png), 512 icon, SVGs
  const icons=path.join(dst,'assets','icons'); fs.mkdirSync(icons,{recursive:true});
  const old=path.join(icons,'gameleage-com-pwa-192.png'); if(fs.existsSync(old)) fs.rmSync(old);
  fs.copyFileSync(path.join(OUT,b.slug+'-192.png'),path.join(icons,b.slug+'-com-pwa-192.png'));
  fs.copyFileSync(path.join(OUT,b.slug+'-512.png'),path.join(icons,b.slug+'-com-pwa-512.png'));
  const brand=path.join(dst,'assets','brand'); fs.mkdirSync(brand,{recursive:true});
  fs.writeFileSync(path.join(brand,'mark.svg'),svgMark(b,128));
  fs.writeFileSync(path.join(brand,'logo.svg'),svgLogo(b));
  fs.copyFileSync(path.join(OUT,b.slug+'-512.png'),path.join(brand,'logo-512.png'));
  // per-brand logo colours for the CSS wordmark (header/footer)
  const css=path.join(dst,'assets','css','footer-policyb073.css');
  fs.appendFileSync(css,`
/* ${b.name} header mark (home) */
body.homepage-v2 .mh-brand-mark, .mh-brand-mark { background: linear-gradient(145deg, ${b.from} 0%, ${b.mid} 58%, ${b.to} 100%) !important; border-radius: ${b.radius} !important; box-shadow: 0 8px 18px ${b.mid}55, inset 0 1px 0 rgba(255,255,255,.34) !important; }
body.homepage-v2 .mh-brand-mark::before, .mh-brand-mark::before { border-radius: ${b.radius === '50%' ? '50%' : '7px'} !important; }
`);
  fs.appendFileSync(css,`\n/* ${b.name} brand colours */\n:root { --gl-mark-from: ${b.from}; --gl-mark-to: ${b.to}; }\n.brand-wordmark-mark { background: linear-gradient(145deg, ${b.from} 0%, ${b.mid} 58%, ${b.to} 100%) !important; border-radius: ${b.radius} !important; box-shadow: 0 7px 16px ${b.mid}55, inset 0 1px 0 rgba(255,255,255,.34) !important; }\n.brand-wordmark-mark::before { border-radius: ${b.radius === '50%' ? '50%' : '9px'} !important; }\n`);
  // ads.txt: add the AdSense publisher line(s) for the new domains (kept above the other sellers)
  // The new domains' ads.txt is REPLACED: it holds only the AdSense line(s) in EXTRA_ADS_TXT (gameleage.com keeps its own file).
  fs.writeFileSync(path.join(dst, 'ads.txt'), EXTRA_ADS_TXT.join('\n') + '\n');
  // PWA files that the page scripts ask for but the saved site did not contain:
  //  - <section>/<item>/manifest.webmanifest (the saved copy is named manifest2fae.webmanifest)
  //  - /sw.js (a do-nothing service worker, so "Failed to register a ServiceWorker ... 404" disappears)
  for (const sec of ['app', 'topgames', 'playgames']) {
    const sd = path.join(dst, sec);
    if (!fs.existsSync(sd)) continue;
    for (const e of fs.readdirSync(sd, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const hashed = path.join(sd, e.name, 'manifest2fae.webmanifest');
      const plain = path.join(sd, e.name, 'manifest.webmanifest');
      if (fs.existsSync(hashed) && !fs.existsSync(plain)) fs.copyFileSync(hashed, plain);
    }
  }
  fs.writeFileSync(path.join(dst, 'sw.js'), SW_JS);
  stats.articleAds=addArticleSlots(dst);
  stats.sitemapUrls=require('./seo.js').write(dst,b.domain); // robots.txt + sitemap.xml
  console.timeEnd(b.domain); console.log(b.domain,stats);
}
