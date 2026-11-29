import { cp, mkdir, stat, writeFile } from "node:fs/promises";
import { build } from "esbuild";

// The sole page is prerendered by Next. API handlers run in the shared Worker bundle.
await stat(".next/server/app/index.html");
await mkdir("dist/client/_next", {recursive:true});
await mkdir("dist/server", {recursive:true});
await cp("public","dist/client",{recursive:true});
await cp(".next/static","dist/client/_next/static",{recursive:true});
await cp(".next/server/app/index.html","dist/client/index.html");
await build({entryPoints:["server/worker.ts"],outfile:"dist/server/index.js",platform:"browser",target:"es2022",format:"esm",bundle:true,minify:true});
await writeFile("dist/server/wrangler.json",JSON.stringify({name:"vaayu",main:"index.js",compatibility_date:"2026-06-01",assets:{directory:"../client",binding:"ASSETS"}},null,2));
