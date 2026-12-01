// Moves <script src=".../gm-layout.js?v=.." defer> from the end of the body to <head>, right after gm-layout.css, so the new layout is built
// as soon as the page is parsed instead of waiting behind the ad scripts. Safe to run again. usage (from project root): node tools/rebrand/move-script.js
const fs=require('fs'),path=require('path');
let n=0,skipped=0;
const fix=f=>{ if(!fs.existsSync(f))return; const s=fs.readFileSync(f,'utf8');
  const tag=/[ \t]*<script src="([^"]*gm-layout\.js\?v=[a-z0-9]+)" defer><\/script>\s*/;
  const css=/<link rel="stylesheet" href="[^"]*gm-layout\.css\?v=[a-z0-9]+">/;
  const m=s.match(tag), c=s.match(css);
  if(!m||!c){skipped++;return;}
  const headEnd=s.indexOf('</head>'); if(headEnd<0||s.indexOf(m[0])<headEnd){skipped++;return;}   // missing head / already in head
  let t=s.replace(m[0],'\n');
  t=t.replace(c[0],c[0]+'\n<script src="'+m[1]+'" defer></script>');
  fs.writeFileSync(f,t); n++; };
for(const sec of ['app','topgames','playgames']) for(const d of fs.readdirSync(sec)){ fix(path.join(sec,d,'index.html')); if(sec==='playgames') fix(path.join(sec,d,'play','index.html')); }
console.log('moved',n,'skipped',skipped);
