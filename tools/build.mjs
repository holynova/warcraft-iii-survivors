import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const pkg=JSON.parse(await readFile('package.json','utf8'));
const dist='dist';
await rm(dist,{recursive:true,force:true});
await mkdir(join(dist,'build'),{recursive:true});
await mkdir(join(dist,'assets'),{recursive:true});

await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',outfile:'build/game.js'});
const blobs={};
for(const file of (await readdir('assets')).filter(k=>k.endsWith('.webp'))){
  blobs[file.slice(0,-5)]='data:image/webp;base64,'+(await readFile('assets/'+file)).toString('base64');
  await cp('assets/'+file,join(dist,'assets',file));
}

const style=await readFile('style.css','utf8');
let html=await readFile('index.html','utf8');
html=html.replace(/(<meta name="application-version" content=")[^"]+/,`$1${pkg.version}`)
  .replaceAll('assets/alliance.webp',blobs.alliance)
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>');
function scriptBody(code){return '<script>'+code.replaceAll('</script','<\\/script')+'</script>';}
const js=await readFile('build/game.js','utf8');
const portable=html.replace('<script defer src="build/game.js"></script>','')
  .replace('</body>',()=>scriptBody('window.WC3_ART='+JSON.stringify(blobs)+';')+scriptBody(js)+'</body>');
await writeFile('魔兽幸存者.html',portable);

// Cloudflare Pages serves a conventional multi-file build. Keep analytics out
// of the portable single-file release so it remains usable without a network.
let page=await readFile('index.html','utf8');
page=page.replace(/(<meta name="application-version" content=")[^"]+/,`$1${pkg.version}`)
  .replace('</head>','<script defer src="https://cloud.umami.is/script.js" data-website-id="e01c9f78-4607-4e60-b01c-77c8190b12b4"></script>\n</head>');
await writeFile(join(dist,'index.html'),page);
await cp('style.css',join(dist,'style.css'));
await cp('build/game.js',join(dist,'build/game.js'));

let commit=process.env.CF_PAGES_COMMIT_SHA;
if(!commit){try{commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{commit='working-tree';}}
await writeFile(join(dist,'release.json'),JSON.stringify({project:pkg.name,version:pkg.version,commit},null,2)+'\n');
await writeFile(join(dist,'_headers'),'/assets/*\n  Cache-Control: public, max-age=86400\n/build/*\n  Cache-Control: public, max-age=86400\n/release.json\n  Cache-Control: no-store\n');
