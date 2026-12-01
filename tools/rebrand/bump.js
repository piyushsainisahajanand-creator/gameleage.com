// Sets the cache-busting version on BOTH gm-layout.css and gm-layout.js in every page (usage: node bump.js gm44)
const fs=require('fs'),path=require('path');
const V=process.argv[2]; if(!/^gm\d+$/.test(V||'')) { console.error('usage: node bump.js gm<number>'); process.exit(1); }
let n=0;
const bump=f=>{ if(!fs.existsSync(f))return; const s=fs.readFileSync(f,'utf8');
  const t=s.replace(/gm-layout\.css\?v=[a-z0-9]+/g,'gm-layout.css?v='+V).replace(/gm-layout\.js\?v=[a-z0-9]+/g,'gm-layout.js?v='+V);
  if(t!==s){fs.writeFileSync(f,t);n++;} };
for(const sec of ['app','topgames','playgames']) for(const d of fs.readdirSync(sec)){ bump(path.join(sec,d,'index.html')); if(sec==='playgames') bump(path.join(sec,d,'play','index.html')); }
console.log('bumped',n,'->',V);
