import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createComboModel} from '../dist/combo-model.js';

const names = ['metadata','champions','items','augments','meta'];
const data = Object.fromEntries(names.map(name => [name, JSON.parse(fs.readFileSync(new URL(`../dist/data/${name}.json`, import.meta.url), 'utf8'))]));
const model = createComboModel(data);
const champions = new Map(data.champions.map(champion => [champion.id, champion]));
const augments = new Map(data.augments.map(augment => [String(augment.id), augment]));
const componentNames = ['championFit','ownedMechanisms','interactions','marginalPrior','enemyFit','balance','uncertaintyPenalty'];
const probabilityFields = ['winRate','predictedWinRate','combinationWinRate','jointWinRate','successProbability','probability'];
let checkedRoutes = 0;

function infer(championId, ownedIds, options = {}, source = model) {
  const validOwned = [...new Set(ownedIds.map(String).filter(id => augments.has(id)))].slice(0,4);
  const routes = source.infer({champion:champions.get(championId), ownedIds, role:'mage', ...options});
  assert.ok(routes.length > 0 && routes.length <= (options.limit ?? 3), `${championId}/${validOwned.join('+')}: expected bounded recommendations`);
  for (const route of routes) {
    checkedRoutes++;
    assert.equal(route.coverage, 'model');
    assert.equal(route.confidence, '机制推演');
    assert.equal(route.items.length, 3);
    assert.equal(new Set(route.items.map(item => item.id)).size, 3);
    assert.ok(route.items.every(item => item.purchasable && item.isFinal && item.acquisition === 'shop'), 'Only distinct purchasable final items may form a core');
    assert.equal(route.freeAugmentSlots, 4 - validOwned.length);
    assert.ok(route.augments.length <= 3);
    assert.ok(route.augments.every(augment => validOwned.includes(augment.id)), 'Core augments are already owned');
    assert.deepEqual(route.matchedAugments.map(augment => augment.id).sort(), [...validOwned].sort(), 'All valid owned augments remain visible');
    assert.ok((route.requiredAugments || []).every(augment => validOwned.includes(augment.id)), 'Unowned candidates are not prerequisites for the current route');
    assert.notEqual(route.prerequisiteMet, false);
    if (validOwned.includes('1206')) {
      assert.ok(route.riskValue > 1 && route.risk !== '低', 'Offensive stat conversion cannot be labeled low risk');
    }
    const explanation = [route.why, route.weakness, ...(route.steps || []), ...(route.model.uncertainty || [])].join(' ');
    assert.match(explanation, /不代表(?:实际)?(?:购买|出装)(?:先后|顺序)|(?:未|没有)(?:优化|模拟|建模)[^。；]{0,16}(?:购买|出装)(?:先后|顺序)/, 'A three-item score must disclose that purchase order was not optimized');
    assert.ok(!(route.steps || []).some(step => /^第[一二三]件[:：]/.test(step)), 'Feature importance cannot be presented as a computed purchase sequence');
    for (const field of probabilityFields) {
      assert.ok(!(field in route), `A mechanism route must not invent ${field}`);
      assert.ok(!(field in route.model), `A dimensionless model score must not be labeled ${field}`);
    }
    assert.equal(route.model.version, 'conditional-combo-v1');
    assert.ok(Number.isFinite(route.model.score));
    for (const name of componentNames) assert.ok(Number.isFinite(route.model.components[name]), `Missing finite component ${name}`);
    assert.ok(Array.isArray(route.model.activatedMechanisms));
    for (const mechanism of route.model.activatedMechanisms) {
      assert.ok(typeof mechanism.id === 'string' && typeof mechanism.label === 'string');
      assert.ok(Number.isFinite(mechanism.contribution));
      assert.ok(Array.isArray(mechanism.augmentIds) && mechanism.augmentIds.length > 0);
      assert.ok(mechanism.augmentIds.every(id => validOwned.includes(id)), 'Only actual owned augments can activate a mechanism');
    }
    assert.ok(Array.isArray(route.model.evidence));
    assert.deepEqual(route.model.evidence.map(row => row.augmentId).sort(), [...validOwned].sort(), 'Each owned augment needs explicit observed or missing evidence');
    for (const row of route.model.evidence) {
      assert.ok(row.sampleCount === null || (Number.isFinite(row.sampleCount) && row.sampleCount >= 0));
      for (const name of ['observedWinRate','baselineWinRate','posteriorWinRate']) {
        assert.ok(row[name] === null || (Number.isFinite(row[name]) && row[name] >= 0 && row[name] <= 100), `${name} must be a valid marginal percentage or null`);
      }
    }
    assert.ok(Array.isArray(route.model.uncertainty) && route.model.uncertainty.every(value => typeof value === 'string'));
    assert.ok(Array.isArray(route.nextAugments) && route.nextAugments.length <= 2);
    for (const candidate of route.nextAugments) {
      assert.ok(augments.has(candidate.augment.id));
      assert.ok(!validOwned.includes(candidate.augment.id), 'Future candidates are not already owned');
      assert.ok(typeof candidate.reason === 'string' && candidate.reason.length > 0);
      assert.ok(route.model.activatedMechanisms.every(mechanism => !mechanism.augmentIds.includes(candidate.augment.id)), 'A future candidate cannot activate a present mechanism');
    }
    if (validOwned.length === 4) assert.equal(route.nextAugments.length, 0, 'Full slots cannot promise another augment');
  }
  return routes;
}

// Removing either ingredient must remove the positive interaction, regardless
// of which future candidate the search happens to display.
const pairId = 'abilities-onhit-cooldown';
const pair = route => route.model.activatedMechanisms.find(mechanism => mechanism.id === pairId);
const onHitOnly = infer('teemo', ['1029']);
const cooldownOnly = infer('teemo', ['1058']);
assert.ok([...onHitOnly, ...cooldownOnly].every(route => !pair(route)), 'A two-augment interaction cannot activate with only one ingredient');
const combined = infer('teemo', ['1029','1058']);
assert.ok(combined.some(route => {
  const interaction = pair(route);
  return interaction && interaction.contribution > 0 && ['1029','1058'].every(id => interaction.augmentIds.includes(id));
}), 'Actually owning both ingredients must enable their positive mechanism');
assert.deepEqual(model.infer({champion:champions.get('teemo'), ownedIds:['1029','1058'], role:'mage'}), combined, 'Identical inputs must give deterministic recommendations');
infer('teemo', ['1029','1058'], {limit:1});
infer('teemo', ['1029','1058','1045','1068']);

// Attack speed is converted into haste. It does not disable attacks or the
// ability -> on-hit -> cooldown chain.
const convertedSpeed = infer('teemo', ['2018','1029','1058']);
assert.ok(convertedSpeed.some(route => pair(route)), 'Speed-to-haste conversion must not globally prohibit on-hit mechanisms');

const ultDependentItems = new Set(['3118','2512','3073','3050','6696']);
for (const route of infer('annie', ['1004'])) {
  assert.ok(route.items.every(item => !ultDependentItems.has(item.id)), 'A sealed ultimate cannot power an item core');
}
for (const route of infer('ashe', ['1134'], {role:'marksman'})) {
  assert.ok(route.items.every(item => item.id !== '3085'), 'Melee conversion invalidates Runaan');
}
for (const [champion, owned, role, bannedCategory] of [
  ['yasuo',['1205'],'fighter','Damage'],
  ['teemo',['1206'],'mage','SpellDamage'],
]) {
  for (const route of infer(champion, owned, {role, risk:'balanced'})) {
    assert.ok(route.items.every(item => !item.categories.includes(bannedCategory)), 'Converted offensive stats cannot retain incompatible core dependencies');
  }
}

// The source tags both of these items as AbilityHaste, but their descriptions
// grant only ultimate haste. A skill-on-hit augment cannot use that as basic
// spell haste. A three-item fixture makes the item observable without relying
// on which alternatives happen to win the full catalog search.
for (const ultimateHasteItem of ['2512','3073']) {
  const fixtureIds = new Set([ultimateHasteItem,'3091','3153']);
  const fixture = createComboModel({...data, items:data.items.filter(item => fixtureIds.has(item.id)), meta:{}});
  const routes = infer('ashe', ['1029'], {role:'marksman', risk:'wild', limit:1}, fixture);
  assert.ok(routes[0].items.some(item => item.id === ultimateHasteItem));
  const skillOnHit = routes[0].model.activatedMechanisms.filter(mechanism => mechanism.augmentIds.includes('1029'));
  assert.ok(skillOnHit.length > 0, 'The actual on-hit items must still support the owned augment');
  assert.ok(skillOnHit.every(mechanism => !mechanism.itemIds.includes(ultimateHasteItem)), 'Ultimate-only haste cannot support basic skill cadence');
}

// Missing hero detail still permits a user-confirmed catalog augment, but does
// not manufacture a marginal sample, a posterior, or a combination win rate.
const withoutDetail = createComboModel({...data, meta:{...data.meta, lillia:{available:false, builds:[], augments:[]}}});
const lilliaReference = new Set(['2503','6653','4633']);
for (const augmentId of ['1092','1002','1045']) {
  for (const route of infer('lillia', [augmentId], {risk:'balanced'}, withoutDetail)) {
    assert.ok(route.items.filter(item => lilliaReference.has(item.id)).length >= 2, 'Balanced Lillia routes must retain at least two compatible reference core items');
    assert.ok(route.items.every(item => item.id !== '3094'), 'A spell-based AP route without an attack mechanism cannot use Rapid Firecannon as a crit shortcut');
  }
}
for (const route of infer('lillia', ['1092'], {risk:'wild'}, withoutDetail)) {
  assert.ok(route.items.every(item => item.id !== '3094'), 'Exploration does not remove the attack requirement of Rapid Firecannon');
}
for (const route of infer('lillia', ['1029','1058'], {}, withoutDetail)) {
  assert.ok(route.model.uncertainty.length > 0, 'Missing observations need an explicit uncertainty note');
  for (const evidence of route.model.evidence) {
    assert.equal(evidence.sampleCount, null);
    assert.equal(evidence.observedWinRate, null);
    assert.equal(evidence.posteriorWinRate, null);
  }
}

// Equal observed marginals with different sample sizes should not receive equal
// confidence. Test the shrinkage property, rather than duplicating its formula.
const priorChampion = {...champions.get('teemo'), winRate:50};
function marginal(sampleCount) {
  const synthetic = createComboModel({...data, meta:{...data.meta, teemo:{available:true, builds:[], augments:[['1002',80,1,sampleCount]]}}});
  const route = synthetic.infer({champion:priorChampion, ownedIds:['1002'], role:'mage', limit:1})[0];
  assert.ok(route, 'A synthetic marginal should still yield a valid route');
  assert.ok(!('winRate' in route) && !('winRate' in route.model));
  const evidence = route.model.evidence.find(row => row.augmentId === '1002');
  assert.ok(evidence);
  assert.equal(evidence.sampleCount, sampleCount);
  assert.equal(evidence.observedWinRate, 80);
  assert.equal(evidence.baselineWinRate, 50);
  assert.ok(evidence.priorStrength > 0);
  assert.ok(evidence.posteriorWinRate > 50 && evidence.posteriorWinRate < 80);
  assert.ok(Number.isFinite(evidence.reliability) && evidence.reliability >= 0 && evidence.reliability <= 1);
  return evidence;
}
const rare = marginal(1);
const abundant = marginal(10000);
assert.ok(rare.posteriorWinRate - 50 < abundant.posteriorWinRate - 50, 'A rare observation must shrink more strongly toward the champion baseline');
assert.ok(rare.reliability < abundant.reliability, 'More observed games should increase evidence reliability');

console.log(JSON.stringify({ok:true, modelVersion:'conditional-combo-v1', checkedRoutes, checks:['owned-only activated mechanisms','positive pair requires both ingredients','deterministic inference','full augment slots','future candidates remain inactive','ultimate / melee / stat conversion constraints','speed conversion preserves on-hit possibility','ultimate haste is not basic skill haste','balanced AP routes retain compatible reference cores','stat conversion is not low risk','three-item score is not purchase order optimization','missing detail retains catalog augments without invented statistics','rare marginal Bayesian shrinkage','no combination probability claims']}));
