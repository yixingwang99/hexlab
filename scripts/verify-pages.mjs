import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const app=fs.readFileSync(path.join(dist,'app.js'),'utf8');
const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
// Render with the actual UI helpers, including the path normalization used
// for imported records. Checking only JSON paths would miss this regression.
const start=app.indexOf('const esc =');
const end=app.indexOf('const pct =');
assert.ok(start>=0&&end>start,'Locate the production image renderer');
const {image}=new Function(`${app.slice(start,end)};return {image};`)();
const records=['champions','items','augments'].flatMap(name=>JSON.parse(fs.readFileSync(path.join(dist,'data',`${name}.json`),'utf8')));
const legacyImages=[
  {name:'旧收藏的英雄头像',image:'/assets/champions/teemo.webp'},
  {name:'旧收藏的装备图标',image:'/assets/items/3115.webp'},
  {name:'旧收藏的强化图标',image:'/assets/augments/1002.webp'},
];
const entryAssets=[...html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g)].map(match=>match[1]);
assert.ok(entryAssets.length>=3,'Find the real entry-page resources');

function assertDeployable(src,base,label){
  const url=new URL(src,base);
  assert.equal(url.origin,base.origin,`${label}: local assets stay on the deployed origin`);
  assert.ok(url.pathname.startsWith(base.pathname),`${label}: escaped deployment path ${base.pathname}: ${url.pathname}`);
  const relative=decodeURIComponent(url.pathname.slice(base.pathname.length));
  const resolved=path.resolve(dist,relative);
  assert.ok(resolved.startsWith(dist),`${label}: asset stays inside dist`);
  assert.ok(fs.existsSync(resolved)&&fs.statSync(resolved).isFile(),`${label}: missing deployed resource ${relative}`);
}

const localRecords=records.filter(record=>record.image?.startsWith('/assets/')||record.image?.startsWith('./assets/'));
assert.ok(localRecords.length>0,'Exercise real bundled images');
for(const prefix of ['/','/hexlab/']){
  const base=new URL(prefix,'https://yixingwang99.github.io');
  for(const src of entryAssets)assertDeployable(src,base,'Page entry');
  for(const record of [...localRecords,...legacyImages]){
    const rendered=image(record);
    const src=rendered.match(/\bsrc="([^"]+)"/)?.[1];
    assert.ok(src,`Render an image for ${record.name}`);
    assertDeployable(src,base,record.name);
    // A shared hash link must resolve the same resource, without server routes.
    const shared=new URL('#hero=teemo&risk=creative&enemy=balanced',base);
    assert.equal(new URL(src,shared).href,new URL(src,base).href);
  }
}
console.log(JSON.stringify({ok:true,checks:['root and /hexlab/ entry resources','production-rendered local images','legacy backup image paths','hash-link resource resolution'],localImages:localRecords.length,legacyImages:legacyImages.length}));
