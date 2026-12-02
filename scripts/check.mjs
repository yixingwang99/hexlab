import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createEngine} from '../dist/engine.js';

const root=fileURLToPath(new URL('../',import.meta.url));
for(const file of ['dist/app.js','dist/engine.js']){
  const checked=spawnSync(process.execPath,['--check',file],{cwd:root,encoding:'utf8'});
  assert.equal(checked.status,0,checked.stderr);
}
await import('./verify-engine.mjs');
await import('./verify-pages.mjs');

const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const htmlIds=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(htmlIds).size,htmlIds.length,'Duplicate static DOM ids');
for(const asset of ['index.html','style.css','app.js','engine.js','favicon.svg'])assert.ok(fs.existsSync(new URL('../dist/'+asset,import.meta.url)));

const names=['metadata','champions','items','augments','meta','creative'];
const data=Object.fromEntries(names.map(n=>[n,JSON.parse(fs.readFileSync(new URL(`../dist/data/${n}.json`,import.meta.url),'utf8'))]));
const engine=createEngine(data);
for(const record of [...engine.champions,...engine.items,...engine.augments]){
  if(record.image?.startsWith('/assets/'))assert.ok(fs.existsSync(new URL('../dist'+record.image,import.meta.url)),`Missing image ${record.image}`);
}

// Exercise the actual import validator against an exported route and the
// malformed inputs found during review. This is DOM-free, not a browser test.
const validatorSource=app.slice(app.indexOf('function validEntry(e){'),app.indexOf('\nfunction persistJournal'));
const validEntry=new Function(`${validatorSource};return validEntry;`)();
const champion=engine.getChampion('teemo');
const entry={id:'test-record',championId:champion.id,championName:champion.name,patch:data.metadata.patch,savedAt:new Date().toISOString(),route:engine.recommend('teemo')[0],context:{risk:'creative',enemy:'balanced',owned:[]},result:{games:3,wins:2,trigger:'partial',notes:'观察记录'}};
assert.equal(validEntry(JSON.parse(JSON.stringify(entry))),true,'Export/import round trip');
for(const mutate of [
  e=>e.route.steps='unexpected string',
  e=>e.context.owned='unexpected string',
  e=>e.route.requiredAugments='unexpected string',
  e=>e.route.why={toString:0},
  e=>e.result.wins=4,
  e=>e.savedAt='invalid date',
]){
  const invalid=JSON.parse(JSON.stringify(entry));mutate(invalid);assert.equal(validEntry(invalid),false,'Malformed backup must be rejected');
}
const longest={...entry,result:{...entry.result,notes:'验'.repeat(5000)}};
const backup=JSON.stringify({format:'hexlab-experiments',version:1,records:Array.from({length:500},(_,i)=>({...longest,id:`entry-${i}`}))});
assert.ok(Buffer.byteLength(backup)<20*1024*1024,'A supported backup must fit the import limit');
console.log(JSON.stringify({ok:true,checks:['JavaScript syntax','static IDs and assets','actual export validator','invalid backup rejection','maximum supported backup size'],browserQA:'unverified: managed preview relay unavailable'}));
