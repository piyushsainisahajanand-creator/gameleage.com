# Rebrand copies (pokozo / gamevoki / playquiko / zippygamez / playvoxa)

Rebuild one domain:   GM_OUT="<abs path to tools/rebrand/logos>" node build.js pokozo
Rebuild all domains:  GM_OUT="<abs path to tools/rebrand/logos>" node build.js

Output goes to C:/Users/DREAMWORLD/Documents/<domain>/ (overwritten each run).
Per-brand settings live in the BRANDS array in build.js (name, letter, colours, shape).
Google Ads for a domain: add  aw:'AW-...', pageViewConv:'AW-.../<label>'  to its BRANDS entry.
logos.ps1 regenerates the PNG logos (Windows PowerShell + System.Drawing).

Ad units: every new domain has its own four Ad Manager units /23393188659/<domain>_d1, _d2, _inter, _reward (network code 23393188659, list in ad-units.csv). gameleage.com keeps its own network code.
