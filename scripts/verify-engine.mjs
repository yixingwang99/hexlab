import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createEngine} from '../dist/engine.js';

const names = ['metadata','champions','items','augments','meta','creative'];
const data = Object.fromEntries(names.map(k => [k, JSON.parse(fs.readFileSync(new URL(`../dist/data/${k}.json`, import.meta.url), 'utf8'))]));
const engine = createEngine(data);
assert.equal(engine.champions.length, 173);
assert.equal(engine.augments.length, 240);

for (const [query, expected] of [['提莫','teemo'],['timo','teemo'],['teemo','teemo'],['剑圣','masteryi'],['EZ','ezreal'],['yasuo','yasuo'],['风男','yasuo'],['小法','veigar'],['龙王','aurelionsol']]) {
  assert.equal(engine.searchChampions(query)[0]?.id, expected, `Search: ${query}`);
}
assert.equal(engine.searchChampions('not-a-champion').length, 0);
assert.equal(engine.getChampion('17')?.id, 'teemo');
assert.equal(engine.getChampion('missing'), null);
assert.equal(engine.recommend('missing').length, 0);

const counts = {};
let detailCount = 0;
for (const champion of engine.champions) {
  const baseline = engine.getMeta(champion.id);
  if (baseline.available) {
    detailCount++;
    assert.ok(baseline.augments.length > 0, `Missing augment rows for ${champion.id}`);
    for (const build of baseline.builds) {
      assert.equal(build.items.length, 3, `Incomplete meta build ${champion.id}`);
      assert.ok(build.games > 0);
      assert.ok(build.winRate >= 0 && build.winRate <= 100);
    }
  } else {
    assert.equal(baseline.builds.length, 0);
    assert.equal(baseline.augments.length, 0);
  }
  for (const risk of ['balanced','creative','wild']) {
    const routes = engine.recommend(champion.id, {risk});
    assert.ok(routes.length >= 1 && routes.length <= 3, `No route ${champion.id}/${risk}`);
    if (risk === 'creative') counts[routes.length] = (counts[routes.length] || 0) + 1;
    const allowed = new Set(engine.getAugments(champion.id).map(a => a.id));
    for (const route of routes) {
      assert.equal(route.items.length, 3);
      assert.equal(new Set(route.items.map(i => i.id)).size, 3);
      assert.ok(route.items.every(i => i.purchasable && i.acquisition === 'shop' && i.isFinal));
      assert.equal(route.confidence, '机制推演');
      assert.ok(!('winRate' in route), 'Creative route must not invent a win rate');
      if (baseline.available) assert.ok(route.augments.every(a => allowed.has(a.id)), `Unavailable augment ${route.id}`);
    }
  }
}
assert.equal(detailCount, data.metadata.detailedChampionCount);
const titles = options => engine.recommend('teemo', options).map(r => r.id);
assert.notDeepEqual(titles({risk:'balanced'}), titles({risk:'wild'}));
assert.notDeepEqual(titles({enemy:'tank'}), titles({enemy:'burst'}));
assert.ok(engine.recommend('teemo', {owned:['1415']})[0].id.includes('missile-garden'));
assert.equal(engine.recommend('teemo', {owned:['1415']})[0].prerequisiteMet, true);
const ryzeSingle = engine.recommend('ryze', {owned:['2016'], risk:'wild'}).find(r => r.id.includes('mana-onhit'));
const ryzeBoth = engine.recommend('ryze', {owned:['2016','1029'], risk:'wild'}).find(r => r.id.includes('mana-onhit'));
assert.ok(ryzeSingle && ryzeBoth);
assert.equal(ryzeSingle.prerequisiteMode, 'all');
assert.equal(ryzeSingle.prerequisiteMet, false);
assert.equal(ryzeBoth.prerequisiteMet, true);
for (const champion of engine.champions.filter(c => !c.detailAvailable)) {
  for (const route of engine.recommend(champion.id)) {
    assert.equal(route.availabilityVerified, false);
    assert.equal(route.prerequisiteStatus, 'unverified');
    assert.ok(route.condition.includes('核对'));
    if (route.id.includes('controlled-variable')) assert.ok(route.why.includes('职业推演') && !route.why.includes('常见路线的两件核心'));
  }
}
assert.notDeepEqual(titles({offset:0}), titles({offset:1}));
assert.ok(!engine.recommend('ezreal', {owned:['1206'], risk:'wild'}).some(r => r.id.includes('ap-weaver')));
assert.ok(engine.recommend('ezreal', {owned:['1206'], risk:'wild'}).some(r => r.id.includes('converted-to-attack')));
assert.ok(engine.recommend('lulu',{owned:['1205'],risk:'wild'}).some(r=>r.id.includes('converted-to-onhit')));
for (const route of engine.recommend('teemo', {owned:['1045','2018','1062','1333'], risk:'wild'})) {
  assert.notEqual(route.prerequisiteMet, false, 'Full augment slots cannot wait for a new required augment');
  assert.equal(route.freeAugmentSlots, 0);
  assert.ok(route.augments.every(a => ['1045','2018','1062','1333'].includes(a.id)));
}
for (const champion of engine.champions) {
  const allowed = new Set(engine.getAugments(champion.id).map(a => a.id));
  if (allowed.has('1134')) {
    for (const route of engine.recommend(champion.id, {owned:['1134'], risk:'wild'})) {
      assert.ok(!route.items.some(i => i.id === '3085'), 'Melee conversion must not recommend Runaan');
    }
  }
  if (allowed.has('2018')) {
    for (const route of engine.recommend(champion.id, {owned:['2018'], risk:'wild'})) {
      assert.ok(!/普攻|走A|攻击特效|射手改造|近身持续/.test(route.tags.join('')), 'Pure caster must not recommend autoattack routes');
    }
  }
}
console.log(JSON.stringify({ok:true, champions:engine.champions.length, detailedMeta:detailCount, augments:engine.augments.length, routeCounts:counts, checks:['lookup and aliases','real meta only','known available augments','purchasable item IDs','risk / enemy / owned responsiveness','melee / pure-caster conflicts']}));
