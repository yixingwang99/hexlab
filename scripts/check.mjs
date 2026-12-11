import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createEngine} from '../dist/engine.js';

const root=fileURLToPath(new URL('../',import.meta.url));
for(const file of ['dist/app.js','dist/engine.js','dist/combo-model.js']){
  const checked=spawnSync(process.execPath,['--check',file],{cwd:root,encoding:'utf8'});
  assert.equal(checked.status,0,checked.stderr);
}
await import('./verify-engine.mjs');
await import('./verify-combo.mjs');
await import('./verify-pages.mjs');

const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const htmlIds=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(htmlIds).size,htmlIds.length,'Duplicate static DOM ids');
for(const asset of ['index.html','style.css','app.js','engine.js','combo-model.js','favicon.svg'])assert.ok(fs.existsSync(new URL('../dist/'+asset,import.meta.url)));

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
const modelOwned=['1029','1058','1045','1068'];
const modelEntries=engine.recommend('teemo',{owned:modelOwned}).map((route,index)=>({...entry,id:`model-record-${index}`,route,context:{...entry.context,owned:modelOwned}}));
assert.ok(modelEntries.length>0);
for(const modelEntry of modelEntries){
  assert.equal(modelEntry.route.coverage,'model');
  assert.equal(validEntry(JSON.parse(JSON.stringify(modelEntry))),true,'Model recommendations must survive export/import');
}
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
for(const mutate of [
  e=>e.route.model.activatedMechanisms=[{label:{unexpected:true}}],
  e=>e.route.model.evidence='unexpected string',
  e=>e.route.model.uncertainty=[{unexpected:true}],
  e=>e.route.nextAugments=[{augment:e.route.augments[0],reason:{unexpected:true}}],
]){
  const invalid=JSON.parse(JSON.stringify(modelEntries[0]));mutate(invalid);assert.equal(validEntry(invalid),false,'Malformed model details must be rejected');
}
const largestEntry=[entry,...modelEntries].reduce((largest,candidate)=>Buffer.byteLength(JSON.stringify(candidate))>Buffer.byteLength(JSON.stringify(largest))?candidate:largest);
const longest={...largestEntry,result:{...largestEntry.result,notes:'验'.repeat(5000)}};
const backup=JSON.stringify({format:'hexlab-experiments',version:1,records:Array.from({length:500},(_,i)=>({...longest,id:`entry-${i}`}))});
assert.ok(Buffer.byteLength(backup)<20*1024*1024,'A supported backup must fit the import limit');
console.log(JSON.stringify({ok:true,checks:['JavaScript syntax','static IDs and assets','actual template and model export validator','invalid backup rejection','maximum supported backup size with model evidence'],browserQA:'unverified: managed preview relay unavailable'}));
