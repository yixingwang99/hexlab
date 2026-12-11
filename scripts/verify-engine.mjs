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
for (const champion of engine.champions.filter(c => !engine.getMeta(c.id).available)) {
  for (const route of engine.recommend(champion.id)) {
    assert.equal(route.availabilityVerified, false);
    assert.equal(route.prerequisiteStatus, 'unverified');
    assert.ok(route.condition.includes('核对'));
    if (route.id.includes('controlled-variable')) assert.ok(route.why.includes('职业推演') && !route.why.includes('常见路线的两件核心'));
  }
}
assert.notDeepEqual(titles({offset:0}), titles({offset:1}));

// Withhold observed detail even when it exists today. This keeps the original
// Fighter/Mage regression covered if the source later fills in Lillia's data.
const apFallbackChampions = ['lillia','elise','gwen','shyvana','rumble','gragas','mordekaiser'];
for (const id of apFallbackChampions) {
  const missingDetail = createEngine({...data, meta:{...data.meta, [id]:{available:false, builds:[], augments:[]}}});
  const baseline = missingDetail.getMeta(id);
  assert.equal(baseline.available, false);
  assert.equal(baseline.builds.length, 0);
  assert.equal(baseline.augments.length, 0);
  assert.ok(baseline.referenceBuild?.items.filter(i => i.categories.includes('SpellDamage')).length >= 2, `${id}: missing detail must retain AP reference items`);
  assert.ok(!('winRate' in baseline.referenceBuild), `${id}: inferred reference must not invent observed statistics`);
  for (const risk of ['balanced','creative','wild']) {
    for (const route of missingDetail.recommend(id, {risk})) {
      const physical = route.items.filter(i => i.categories.includes('Damage')).length;
      const magical = route.items.filter(i => i.categories.includes('SpellDamage')).length;
      assert.ok(!(physical >= 2 && magical === 0), `${id}/${route.id}: missing detail must not cause generic AD fighter cores`);
    }
  }
}

function ownedRoutes(championId, owned, options = {}) {
  const validOwned = [...new Set(owned.map(String).filter(id => engine.getAugment(id)))].slice(0,4);
  const routes = engine.recommend(championId, {...options, owned});
  assert.ok(routes.length > 0, `${championId}: valid owned augments need a recommendation`);
  for (const route of routes) {
    assert.equal(route.coverage, 'model', 'Owned augments must reach the conditional model');
    assert.equal(route.freeAugmentSlots, 4 - validOwned.length);
    assert.deepEqual(route.matchedAugments.map(a => a.id).sort(), [...validOwned].sort(), 'Owned catalog entries must survive missing marginal statistics');
    assert.ok(route.augments.every(a => validOwned.includes(a.id)), 'A suggested augment cannot become an owned core');
    assert.ok((route.requiredAugments || []).every(a => validOwned.includes(a.id)), 'Current recommendations cannot depend on unowned candidates');
    assert.notEqual(route.prerequisiteMet, false, 'Owned-driven recommendations must be feasible now');
  }
  return routes;
}

ownedRoutes('teemo', ['1415']);
ownedRoutes('ryze', ['2016','1029'], {risk:'wild'});
ownedRoutes('teemo', ['1045','2018','1062','1333'], {risk:'wild'});
ownedRoutes('teemo', ['1029','1029','not-a-real-augment','1058','1045','1068','1002']);
ownedRoutes('yasuo', ['2018']);
ownedRoutes('lillia', ['1029','1058']);
assert.deepEqual(titles({owned:['not-a-real-augment']}), titles({owned:[]}), 'Unknown IDs must not activate the model');

// The complete catalog is valid input even if an individual champion's source
// table has no row for the selected augment. Missing evidence is not exclusion.
const teemoMissingMarginal = createEngine({...data, meta:{...data.meta, teemo:{...data.meta.teemo, augments:data.meta.teemo.augments.filter(row => String(row[0]) !== '1206')}}});
for (const route of teemoMissingMarginal.recommend('teemo', {owned:['1206']})) {
  assert.equal(route.coverage, 'model');
  assert.ok(route.matchedAugments.some(a => a.id === '1206'));
  const evidence = route.model.evidence.find(row => row.augmentId === '1206');
  assert.ok(evidence, 'Missing marginal evidence must remain inspectable');
  assert.equal(evidence.sampleCount, null);
  assert.equal(evidence.observedWinRate, null);
  assert.equal(evidence.posteriorWinRate, null);
}

for (const [champion, owned, bannedCategory] of [['teemo',['1206'],'SpellDamage'], ['lulu',['1205'],'Damage']]) {
  for (const route of ownedRoutes(champion, owned, {risk:'wild'})) {
    assert.ok(route.items.every(i => !i.categories.includes(bannedCategory)), `${owned[0]} must respect converted offensive stats`);
  }
}
for (const route of ownedRoutes('ashe', ['1134'])) {
  assert.ok(!route.items.some(i => i.id === '3085'), 'Melee conversion must not recommend Runaan');
}
console.log(JSON.stringify({ok:true, champions:engine.champions.length, detailedMeta:detailCount, augments:engine.augments.length, routeCounts:counts, checks:['lookup and aliases','real meta only','known available augment candidates','purchasable item IDs','risk / enemy / owned responsiveness','AP fallback without observed detail','owned catalog IDs retained','melee and offensive conversion constraints']}));
