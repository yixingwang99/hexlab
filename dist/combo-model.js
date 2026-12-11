/*
 * HEXLAB conditional combination model, deliberately not a trained win model.
 * The snapshot contains champion × single-augment marginals, not joint games.
 * A Beta-binomial pseudo-count estimate only weakly scales an owned augment's
 * explicit mechanism fit. All interaction coefficients below are transparent
 * design choices. Beam search ranks legal three-item hypotheses, not DPS or P(win).
 * No unowned augment participates in the current score or activation graph.
 */
const VERSION = 'conditional-combo-v1';
const PRIOR_STRENGTH = 1000;
const BEAM_WIDTH = 96;
const CANDIDATE_LIMIT = 40;
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const round = value => Math.round(value * 100) / 100;
const unique = values => [...new Set(values)];
const set = value => new Set(value.split(' '));
const AP_FALLBACK = set('lillia gwen shyvana rumble gragas mordekaiser elise diana ekko akali katarina nidalee evelynn kassadin fizz sylas singed');
const NO_MANA = set('aatrox akali ambessa briar drmundo garen gnar kennen katarina kled leesin mordekaiser reksai renekton rengar riven rumble sett shen shyvana tryndamere vladimir viego yasuo yone zac zed');
const DOT_CHAMPIONS = set('teemo brand cassiopeia lillia singed malzahar swain morgana anivia zyra rumble aurelionsol fiddlesticks heimerdinger');
const HEALERS = set('soraka sona seraphine nami janna lulu milio yuumi karma ivern taric senna renata rakan bard nidalee kayle orianna lux morgana shen');
const HARD_CC = set('alistar leona nautilus rell galio maokai sejuani amumu zac poppy shen taric thresh blitzcrank skarner ornn sion rammus malphite ksante tahmkench chogath gragas braum volibear rakan udyr annie anivia ashe bard brand cassiopeia elise fiddle fiddlesticks jax jhin kennen leblanc leona lillia lissandra lulu lux malzahar morgana nami neeko orianna pantheon qiyana renekton riven ryze seraphine swain sylas syndra taliyah twistedfate varus veigar vex viego xerath zyra');
const ULTIMATE_ONLY_CC = set('lillia ashe malphite orianna malzahar');
const ATTACK_MAGES = set('teemo kayle azir gwen diana ekko fizz kassadin twistedfate kennen neeko orianna nidalee elise jax volibear akali gragas sylas');
const RANGED = set('ahri anivia annie aphelios ashe aurelionsol aurora azir bard brand caitlyn cassiopeia corki draven ezreal fiddlesticks graves heimerdinger hwei ivern janna jayce jhin jinx kalista karma karthus kennen kindred kogmaw leblanc lissandra lucian lulu lux malzahar mel milio missfortune morgana nami neeko nidalee orianna quinn renata ryze samira senna seraphine sivir smolder sona soraka swain syndra taliyah teemo tristana twistedfate twitch varus vayne veigar velkoz vex viktor vladimir xayah xerath yuumi zeri ziggs zilean zoe zyra');
const ULTIMATE_ITEMS = set('2512 3050 3073 3118 6696');
const ON_HIT_ITEMS = set('2510 3004 3078 3085 3087 3091 3100 3115 3124 3153 3302 3508 3748 6662 6672 124011');
const DOT_ITEMS = set('2503 3068 3118 6653 6664');
const DAMAGE_PROCS = set('2502 2503 2510 3050 3068 3074 3075 3078 3084 3085 3087 3091 3094 3095 3100 3115 3118 3124 3146 3152 3153 3181 3302 3508 3742 3748 4646 6631 6653 6655 6662 6664 6672 6692 6698 6699');
const ALLY_HEAL_ITEMS = set('3107 3137 3222 6617 6620 124011');
const ALLY_SHIELD_ITEMS = set('3190 123430');
const ALLY_TRIGGER_ITEMS = set('3504 6616 6617 6620');
const SHIELD_ITEMS = set('2504 2525 3053 3072 3102 3156 3190 3814 6673 6692 123430');
const SELF_HEAL_ITEMS = set('2502 2510 3072 3074 3083 3109 3139 3146 3153 3156 4633 6333 6610 6657');
const PERCENT_HEALTH = set('2502 3068 3084 3153 3181 3748 6653 6664 6692');
const ITEM_GROUPS = [set('2510 3078 3100 3508 6662'), set('2525 3053 3156 6673'), set('3033 3036 6694'), set('3135 3137'), set('3003 3004 3119 2526'), set('3074 3748 6631 6698'), set('3068 6664')];
const RISK_LABEL = {1:'低', 2:'中', 3:'高'};
const DEFAULT_CORES = {
  mage:['6653','4629','3135'], support:['6617','3107','6616'], tank:['2502','3065','6665'],
  marksman:['3031','3036','6672'], fighter:['3078','3161','6333'], assassin:['6692','6694','3814'],
};
const ROLE_WEIGHTS = {
  mage: {ap:4, haste:1.5, magicPen:2.2, health:0.8, move:0.8, armor:0.4, mr:0.4, mana:0.5},
  support: {ap:1.5, haste:1.8, healPower:3.5, allyHeal:2.5, allyShield:2.5, health:1.4, manaRegen:1.2, armor:0.5, mr:0.5},
  tank: {health:3.3, armor:2.4, mr:2.4, haste:1.3, selfHeal:1.5, shield:1, move:0.6},
  fighter: {ad:3.2, health:1.8, haste:1.6, attackSpeed:1, onHit:1, selfHeal:1.2, armor:0.7, mr:0.7},
  assassin: {ad:3.6, armorPen:2.5, haste:1.6, move:1.1, health:0.6},
  marksman: {ad:3.2, attackSpeed:2.2, crit:1.8, onHit:1.5, selfHeal:1.1, move:0.6, armorPen:1.4},
};
const MECHANISM_NAMES = {
  '1001':'持续交战叠层', '1002':'装备冷却循环', '1004':'基础技能回转', '1013':'额外生命承载',
  '1018':'定身转护盾', '1020':'低血量回复', '1022':'攻速承载', '1029':'技能施加特效',
  '1030':'法强转技能急速', '1037':'治疗护盾放大', '1041':'生命放大', '1045':'灼烧缩减冷却',
  '1047':'暴击承载', '1048':'技能暴击', '1054':'普攻施法双修', '1056':'法力转生命',
  '1058':'攻击特效回技能', '1067':'施法自我回复', '1077':'暴击续航', '1080':'暴击防护',
  '1081':'攻击移速循环', '1084':'双穿透承载', '1087':'额外弹体特效', '1092':'持续伤害暴击',
  '1095':'治疗护盾转双抗', '1097':'法强承载', '1118':'治疗护盾暴击', '1129':'法强转普攻',
  '1133':'施法飞弹', '1134':'近战属性承载', '1138':'全能吸血承载', '1181':'生命转普攻',
  '1205':'攻击力转法强', '1206':'法强转攻击力', '1225':'双发攻击特效', '1318':'中娅升级',
  '1319':'献祭升级', '1328':'暴击攻速叠层', '1336':'无尽升级', '1379':'花晓升级',
  '1388':'技能急速承载', '1390':'技能命中叠法强', '1415':'暴击转飞弹', '1996':'咒刃升级',
  '2016':'法力转攻击特效', '2018':'攻速转技能急速', '2077':'定身吸取生命', '3150':'风暴狂涌升级',
};

function numericStat(text, suffix) {
  const match = text.match(new RegExp(`(?:^|\\n)(\\d+(?:\\.\\d+)?)${suffix}`));
  return match ? Number(match[1]) : 0;
}

function itemProfile(item) {
  const id = String(item.id);
  const tags = new Set(item.categories || []);
  const text = item.description || '';
  const has = tag => tags.has(tag) ? 1 : 0;
  const apRaw = numericStat(text, '法术强度');
  const adRaw = numericStat(text, '攻击力');
  const healthRaw = numericStat(text, '生命值');
  const speedRaw = numericStat(text, '%攻击速度');
  const critRaw = numericStat(text, '%暴击几率');
  const hasteRaw = numericStat(text, '技能急速');
  return {
    item, id, tags, text, healthRaw,
    ap: has('SpellDamage') * clamp(apRaw ? apRaw / 80 : 0.7, 0, 1.65),
    ad: has('Damage') * clamp(adRaw ? adRaw / 50 : 0.7, 0, 1.65),
    health: has('Health') * clamp(healthRaw ? healthRaw / 400 : 0.7, 0, 2.5),
    attackSpeed: has('AttackSpeed') * clamp(speedRaw ? speedRaw / 40 : 0.5, 0, 1.7),
    crit: has('CriticalStrike') * (critRaw > 0 ? Math.min(1.2, critRaw / 25) : 0.6),
    // Category tags also occur on ultimate-haste and scaling-haste items.
    // Only an explicit number is usable; Shojin explicitly grants 25 basic AH.
    haste: clamp((hasteRaw || (id === '3161' ? 25 : 0)) / 20, 0, 1.6),
    armor: has('Armor'), mr: Math.max(has('MagicResist'), has('SpellBlock')),
    magicPen: has('MagicPenetration'), armorPen: has('ArmorPenetration'),
    mana: has('Mana'), manaRegen: has('ManaRegen'), move: has('NonbootsMovement'),
    healPower: /治疗与护盾强度/.test(text) ? 1 : 0,
    selfHeal: SELF_HEAL_ITEMS.has(id) ? 1 : 0,
    allyHeal: ALLY_HEAL_ITEMS.has(id) ? 1 : 0,
    allyShield: ALLY_SHIELD_ITEMS.has(id) ? 1 : 0,
    shield: SHIELD_ITEMS.has(id) ? 1 : 0,
    healAmp: id === '3065' ? 1 : 0,
    onHit: ON_HIT_ITEMS.has(id) ? 1 : 0,
    // Malignance requires ultimate damage. With no skill/cooldown state, its
    // conditional burn cannot stand in for an ordinary spell-triggered burn.
    dot: DOT_ITEMS.has(id) && id !== '3118' ? 1 : 0,
    conditionalDot: id === '3118' ? 1 : 0,
    itemDamage: DAMAGE_PROCS.has(id) ? 1 : 0,
    itemCooldown: /冷却时间\s*\(?\d/.test(text) || id === '2502' ? 1 : 0,
    active: /主动/.test(text) ? 1 : 0,
    percentHealth: PERCENT_HEALTH.has(id) ? 1 : 0,
    slow: has('Slow'), spellblade: /咒刃/.test(text) ? 1 : 0,
  };
}

function championProfile(champion, suppliedRole, owned, meta) {
  let role = ROLE_WEIGHTS[suppliedRole] ? suppliedRole : 'fighter';
  const firstArchetype = meta?.builds?.[0]?.archetype;
  if (!suppliedRole && (AP_FALLBACK.has(champion.id) || firstArchetype === 'ap' || champion.roleKeys?.includes('Mage'))) role = 'mage';
  if (owned.has('1205')) role = role === 'support' ? 'support' : 'mage';
  if (owned.has('1206')) role = role === 'marksman' ? 'marksman' : 'fighter';
  const magic = role === 'mage' || role === 'support' && !['senna','pyke'].includes(champion.id);
  const physical = !magic && ['fighter','assassin','marksman'].includes(role) || ['senna','pyke'].includes(champion.id);
  return {
    id: champion.id, role, magic, physical,
    attack: role === 'marksman' || role === 'fighter' || role === 'assassin' || ATTACK_MAGES.has(champion.id) ? 1 : 0.45,
    dot: DOT_CHAMPIONS.has(champion.id), healer: HEALERS.has(champion.id),
    cc: HARD_CC.has(champion.id) && !(owned.has('1004') && ULTIMATE_ONLY_CC.has(champion.id)),
    ranged: RANGED.has(champion.id) && !owned.has('1134'), noMana: NO_MANA.has(champion.id),
    pureCaster: owned.has('2018'),
  };
}

function legalItem(p, ctx) {
  if (!p.item.isFinal || !p.item.purchasable || p.item.acquisition !== 'shop' || p.tags.has('Boots')) return false;
  if (ctx.owned.has('1004') && ULTIMATE_ITEMS.has(p.id)) return false;
  if (p.id === '3085' && !ctx.hero.ranged) return false;
  if (ctx.owned.has('1205') && p.tags.has('Damage')) return false;
  if (ctx.owned.has('1206') && p.tags.has('SpellDamage')) return false;
  if (ctx.hero.magic && p.tags.has('Damage') && !p.tags.has('SpellDamage')) return false;
  if (ctx.hero.physical && p.tags.has('SpellDamage') && !p.tags.has('Damage') && !p.healPower) return false;
  const attackBridge = ['1029','1058','1081','1129','1181','2016','2018'].some(id => ctx.owned.has(id));
  // Crit-to-spell augments do not, by themselves, justify an attack-speed core.
  // The AP/crit item remains legal without assuming an unowned attack bridge.
  if (ctx.hero.magic && !attackBridge && p.attackSpeed && !p.ap) return false;
  if (ctx.hero.noMana && (p.mana || p.manaRegen) && !p.healPower && !p.allyShield) return false;
  if (ALLY_TRIGGER_ITEMS.has(p.id) && !ctx.hero.healer) return false;
  // A known attack-speed conversion is not a ban on attacks. Avoid buying a
  // stacking-AS core as if it retained its normal attack-frequency benefit.
  if (ctx.hero.pureCaster && ['3032','3124','6675'].includes(p.id)) return false;
  return true;
}

function legalCombination(profiles, ctx, complete) {
  const ids = new Set(profiles.map(p => p.id));
  if (ITEM_GROUPS.some(group => [...ids].filter(id => group.has(id)).length > 1)) return false;
  const anchors = profiles.filter(p => ctx.referenceItems.has(p.id)).length;
  if (anchors + (3 - profiles.length) < ctx.anchorMin || complete && anchors < ctx.anchorMin) return false;
  if (complete && ids.has('3083')) {
    const flatHealth = profiles.reduce((sum, p) => sum + p.healthRaw, 0) + (ctx.owned.has('1013') ? 1500 : 0);
    // The snapshot has no actual level/stack state. Do not assume Warmog's gate.
    if (flatHealth < 2000) return false;
  }
  return true;
}

function mechanismFit(id, p, ctx) {
  const h = ctx.hero;
  const attackSpeed = h.pureCaster ? 0 : p.attackSpeed;
  const apOrAd = h.magic ? p.ap : h.physical ? p.ad : Math.max(p.ap, p.ad);
  switch (id) {
    case '1001': return p.health * 1.2 + (p.armor + p.mr) * 0.8 + p.selfHeal + p.haste * 0.5;
    case '1002': return p.itemCooldown * (5 + p.active * 1.2) + (p.id === '2502' ? 2 : 0);
    case '1004': return p.haste * 1.7 + apOrAd * 1.5 + p.healPower;
    case '1013': case '1041': return p.healAmp * 4 + p.health * 1.2 + p.armor + p.mr + (p.percentHealth ? 2 : 0);
    case '1018': return h.cc ? p.health * 2 + p.healAmp * 4 + p.haste * 1.5 : 0;
    case '1020': return p.health * 1.6 + p.healAmp * 4 + p.armor + p.mr;
    case '1022': return h.pureCaster ? p.ap * 1.5 + p.haste : p.onHit * 3 + p.ad + p.crit;
    case '1029': return p.onHit * 7 + p.haste * 0.8 + (p.spellblade ? 1 : 0);
    case '1030': return p.ap * 4 + p.dot;
    case '1037': return p.healPower * 1.5 + p.allyHeal * 3 + p.allyShield * 3 + p.selfHeal * 1.5 + p.healAmp * 2;
    case '1045': return p.dot * 8 + p.haste * 1.8 + apOrAd * 1.3 + p.slow * 2;
    case '1047': return p.crit * 0.8 + (h.magic ? 0 : p.ad + attackSpeed + (p.id === '3031' ? 3 : 0));
    case '1048': return p.ap * 2.5 + p.crit * 2.5 + p.haste + (p.id === '123430' ? 3 : 0);
    case '1054': return (p.ap + p.ad) * 1.2 + p.onHit * 2 + p.haste + attackSpeed;
    case '1056': return p.mana * 4 + p.health + p.healAmp * 2;
    case '1058': return p.onHit * 4.5 + attackSpeed * 2.5 + p.haste * 0.5;
    case '1067': return p.healAmp * 4 + p.health + p.haste * 1.5 + apOrAd;
    case '1077': return p.crit * 2 + attackSpeed + p.healAmp * 2;
    case '1080': return p.crit * 2 + p.health + p.armor + p.mr;
    case '1081': return p.move * (h.pureCaster ? 1.5 : 4) + attackSpeed * 2.5 + p.onHit * (h.pureCaster ? 0.5 : 1.5);
    case '1084': return apOrAd * 2 + p.haste + p.dot;
    case '1087': case '1225': return p.onHit * 5 + attackSpeed * 1.5;
    case '1092': return p.dot * 7 + p.itemDamage * 1.5 + p.crit * 3;
    case '1095': return p.allyHeal * 3.5 + p.allyShield * 3.5 + p.selfHeal * 2 + p.healPower * 2 + p.haste;
    case '1097': return (p.id === '3089' ? 4 : 0) + p.magicPen * 1.5 + p.haste + p.ap;
    case '1118': return p.crit * 3 + p.healPower * 2 + p.allyHeal * 2 + p.allyShield * 2;
    case '1129': return p.ap * 3 + attackSpeed * 4 + p.onHit * 1.2;
    case '1133': return p.haste * 2.5 + p.ap * 1.2 + p.slow * 2 + p.move;
    case '1134': return p.ad * 1.5 + p.health * 1.5 + p.selfHeal + p.armor + p.mr;
    case '1138': return apOrAd * 1.7 + p.health + p.healAmp * 3;
    case '1181': return p.health * 2.5 + attackSpeed * 3 + p.onHit;
    case '1205': return p.ap * 2 + p.magicPen + p.haste;
    case '1206': return p.ad * 2 + p.armorPen + p.haste;
    case '1318': return p.id === '3157' ? 18 : p.ap * 0.3;
    case '1319': return ['3068','6664'].includes(p.id) ? 14 : p.health * 0.5;
    case '1328': return h.pureCaster ? 0 : p.crit * 3 + p.onHit * 2 + p.ad;
    case '1336': return p.id === '3031' ? 16 : p.crit * 2;
    case '1379': return p.id === '124011' ? 18 : p.healPower * 2 + p.ap;
    case '1388': return apOrAd * 1.8 + p.dot * 2 + p.mana * 0.8;
    case '1390': return p.haste * 2 + (p.id === '3089' ? 4 : 0) + p.magicPen;
    case '1415': return p.crit * 4 + apOrAd * 1.3 + p.haste * 1.5;
    case '1996': return p.spellblade * 14 + p.haste;
    case '2016': return p.mana * 4 + p.onHit * 2 + attackSpeed * 2 + p.crit;
    case '2018': return p.attackSpeed * 2.6 + apOrAd * 1.5 + p.haste;
    case '2077': return h.cc ? p.health * 1.6 + p.healAmp * 4 + p.haste * 1.8 : 0;
    case '3150': return p.id === '4646' ? 18 : p.ap;
    default: return 0;
  }
}

function baseItemFit(p, ctx) {
  const weights = ROLE_WEIGHTS[ctx.hero.role];
  let value = 0;
  for (const [key, weight] of Object.entries(weights)) value += (key === 'attackSpeed' && ctx.hero.pureCaster ? 0 : p[key] || 0) * weight;
  if (ctx.hero.dot) value += p.dot * 1.5 + p.slow;
  if (ctx.hero.attack < 1 && !ctx.owned.has('1029') && !ctx.owned.has('1129')) value -= p.onHit * 2;
  if (!ctx.hero.magic && !ctx.hero.physical && p.ad && !p.health) value -= 3;
  if (p.id === '4628' && !ctx.hero.ranged) value -= 3;
  if (p.id === '2526' && !ctx.hero.healer) value -= 5;
  return value;
}

function enemyItemFit(p, ctx) {
  if (ctx.enemy === 'tank') return p.percentHealth * 2 + p.dot + (ctx.hero.magic ? p.magicPen : p.armorPen) * 2.4;
  if (ctx.enemy === 'burst') return (p.armor + p.mr) * 1.1 + p.health + p.shield * 1.5 + (p.id === '3157' ? 2 : 0);
  if (ctx.enemy === 'poke') return p.selfHeal * 1.5 + p.allyHeal * 1.5 + p.shield + p.move;
  return 0;
}

function evaluate(profiles, ctx, complete = false) {
  const components = {championFit:0, ownedMechanisms:0, interactions:0, marginalPrior:0, enemyFit:0, balance:0, uncertaintyPenalty:0};
  const terms = [];
  const sum = key => profiles.reduce((total, p) => total + (p[key] || 0), 0);
  const ids = new Set(profiles.map(p => p.id));
  const add = (id, label, augmentIds, contribution, relevant = profiles) => {
    if (contribution <= 0) return;
    components.interactions += contribution;
    terms.push({id, label, augmentIds, contribution, itemIds:relevant.map(p => p.id)});
  };
  for (const p of profiles) {
    components.championFit += baseItemFit(p, ctx);
    components.enemyFit += enemyItemFit(p, ctx);
  }
  for (const id of ctx.owned) {
    if (!MECHANISM_NAMES[id]) continue;
    const relevant = profiles.filter(p => mechanismFit(id, p, ctx) > 0);
    const contribution = relevant.reduce((total, p) => total + mechanismFit(id, p, ctx), 0);
    components.ownedMechanisms += contribution;
    const evidence = ctx.evidence.find(row => row.augmentId === id);
    // At most ±8% of this augment's mechanism term; not a win-rate estimate.
    const priorWeight = evidence?.posteriorWinRate == null ? 0 : clamp((evidence.posteriorWinRate - evidence.baselineWinRate) / 50, -0.08, 0.08);
    components.marginalPrior += contribution * priorWeight;
    if (contribution > 0) terms.push({id:`augment-${id}`, label:MECHANISM_NAMES[id], augmentIds:[id], contribution, itemIds:relevant.map(p => p.id)});
  }
  const has = id => ctx.owned.has(id);
  const crit = Math.min(1.8, sum('crit'));
  const dot = sum('dot');
  const haste = Math.min(2.5, sum('haste'));
  const onHit = sum('onHit');
  const speed = ctx.hero.pureCaster ? 0 : Math.min(2.5, sum('attackSpeed'));
  if (has('1092')) add('vulnerability-crit-procs', '暴击率与持续／装备伤害共同承载易损', ['1092'], 6 * crit * Math.min(2, dot + Math.max(0, sum('itemDamage') - dot) * 0.3 + (ctx.hero.dot ? 0.4 : 0)), profiles.filter(p => p.crit || p.itemDamage));
  if (has('1045')) add('conduit-burn-cadence', '装备灼烧承接导管的基础技能冷却缩减', ['1045'], Math.min(2, dot) * (2.5 + haste * 1.5), profiles.filter(p => p.dot || p.haste));
  if (has('1002') && sum('itemCooldown') >= 2) add('item-cooldown-coverage', '多个装备冷却共同受益于装备急速', ['1002'], 3 + Math.min(2, sum('active')), profiles.filter(p => p.itemCooldown));
  if (has('1029')) add('spell-onhit-items', '技能命中承载攻击特效装备', ['1029'], onHit * Math.min(2, haste), profiles.filter(p => p.onHit || p.haste));
  if (has('1058')) add('onhit-cast-cadence', '攻击特效与攻击频率支持技能回转', ['1058'], onHit * speed * 1.5, profiles.filter(p => p.onHit || p.attackSpeed));
  if (has('1129')) add('ap-attack-conversion', '法强与攻击频率共同服务神射法师', ['1129'], Math.min(3, sum('ap')) * speed * 2, profiles.filter(p => p.ap || p.attackSpeed));
  if (has('1415')) add('missile-crit-cadence', '额外暴击率增加双生火焰飞弹数量', ['1415'], crit * (3 + haste), profiles.filter(p => p.crit || p.haste));
  if (has('1118')) add('critical-heal-items', '暴击率与实际治疗护盾来源相互配合', ['1118'], crit * Math.min(3, sum('allyHeal') + sum('allyShield') + (ctx.hero.healer ? 1 : 0)) * 2, profiles.filter(p => p.crit || p.allyHeal || p.allyShield || p.healPower));
  if (has('1029') && has('1058')) add('abilities-onhit-cooldown', '虚幻武器 → 攻击特效 → 秘术冲拳', ['1029','1058'], onHit * 5 + haste * 1.2, profiles.filter(p => p.onHit || p.haste));
  if (has('1092') && has('1045')) add('conduit-vulnerability', '已拿导管灼烧由已拿易损提供暴击入口', ['1092','1045'], (2 + crit * 2) * Math.min(2, 0.5 + haste), profiles.filter(p => p.crit || p.haste || p.dot));
  if (has('1092') && has('1415')) add('shared-crit-budget', '暴击属性同时服务易损和双生火焰', ['1092','1415'], crit * 3, profiles.filter(p => p.crit));
  if (has('1002') && has('1318') && ids.has('3157')) add('upgraded-stasis-haste', '已升级中娅再受装备急速支持', ['1002','1318'], 5, profiles.filter(p => p.id === '3157'));
  if (has('1018') && has('1095') && ctx.hero.cc) add('cc-shield-resists', '定身护盾触发风语者防护窗口', ['1018','1095'], Math.min(3, sum('health')) * 1.5 + sum('healAmp') * 3, profiles.filter(p => p.health || p.healAmp));
  if (has('1037') && has('1118')) add('amplified-critical-heals', '治疗护盾增幅与治疗暴击共享来源', ['1037','1118'], Math.min(3, sum('allyHeal') + sum('allyShield') + (ctx.hero.healer ? 1 : 0)) * 2);
  if (has('2018') && has('1328')) components.uncertaintyPenalty -= 4;
  // Ordinary item complementarity remains separate from owned augment evidence.
  if (ids.has('3089')) components.interactions += Math.max(0, sum('ap') - profiles.find(p => p.id === '3089').ap) * 2.5;
  if (ids.has('3065')) components.interactions += Math.min(2, sum('selfHeal') + sum('shield')) * 1.8;
  components.balance += Math.min(2, sum('health')) * Math.min(2, sum('armor') + sum('mr')) * 0.6;
  if (complete) {
    if (ctx.hero.magic && sum('ap') < 1.2) components.balance -= 10;
    if (ctx.hero.physical && sum('ad') < 1) components.balance -= 10;
    if (ctx.hero.role === 'tank' && sum('health') < 1.5) components.balance -= 8;
    if (ctx.risk === 'balanced') components.balance += Math.min(2, sum('health') + sum('shield') + sum('armor') + sum('mr')) * 1.2;
    if (ctx.risk === 'wild') components.balance += profiles.filter(p => !ctx.referenceItems.has(p.id)).length * 0.5;
  }
  return {score:Object.values(components).reduce((a, b) => a + b, 0), components, terms};
}

function evidenceFor(id, champion, championMeta, augment) {
  const row = championMeta?.augments?.find(record => String(record[0]) === id);
  const baselineWinRate = Number.isFinite(champion.winRate) ? clamp(champion.winRate, 0, 100) : 50;
  const sampleCount = row && Number.isFinite(Number(row[3])) && Number(row[3]) > 0 ? Number(row[3]) : null;
  const observedWinRate = sampleCount != null && Number.isFinite(Number(row[1])) ? clamp(Number(row[1]), 0, 100) : null;
  const posteriorWinRate = observedWinRate == null ? null : (sampleCount * observedWinRate + PRIOR_STRENGTH * baselineWinRate) / (sampleCount + PRIOR_STRENGTH);
  return {
    augmentId:id, name:augment.name, sampleCount, observedWinRate, baselineWinRate,
    posteriorWinRate, priorStrength:PRIOR_STRENGTH,
    reliability:sampleCount == null ? 0 : sampleCount / (sampleCount + PRIOR_STRENGTH),
    modeled:Boolean(MECHANISM_NAMES[id]), source:champion.source,
    interpretation:'单强化边际统计；百分比不代表组合胜率或因果收益',
  };
}

function uncertaintyFor(ctx) {
  const messages = ['评分为手工机制特征与有限组合搜索的相对排序，未训练联合胜率模型，也未模拟真实 DPS。', '单强化统计无法识别强化之间的真实胜率交互；样本量不消除选取偏差。'];
  const unknown = ctx.evidence.filter(row => !row.modeled);
  const missing = ctx.evidence.filter(row => row.sampleCount == null);
  if (unknown.length) messages.push(`尚未建模：${unknown.map(row => row.name).join('、')}；保留为已拿信息，但不给它们虚构机制收益。`);
  if (missing.length) messages.push(`${missing.map(row => row.name).join('、')}在该英雄快照中没有单强化统计；保留你的已拿确认，相关机制不使用统计先验。`);
  if (ctx.owned.has('1029')) messages.push('虚幻武器每个目标有 1 秒冷却；额外触发和循环不能视为无间隔、可无限递归。');
  if (ctx.owned.has('1058')) messages.push('攻击特效回技能的实际频率仍受攻击、命中及技能自身限制，需观察一次完整交互。');
  if (ctx.owned.has('2018')) messages.push('纯粹主义者－术师把攻速转为技能急速，没有禁止普攻；本模型不再把这些攻速计作普通攻击频率收益。');
  if (ctx.owned.has('2018') && (ctx.owned.has('1081') || ctx.owned.has('1328'))) messages.push('攻速转换与攻速叠层并存时，不假定获得通常的攻击频率滚动收益。');
  if (ctx.owned.has('1415')) messages.push('双生火焰按暴击率增加飞弹数量；持续伤害每一跳是否重复触发不作保证。');
  if (ctx.owned.has('1002')) messages.push('装备急速只计入有装备冷却的效果，不等同于技能急速，也不绕过效果自身触发限制。');
  if (ctx.owned.has('1004')) messages.push('回归基本功已封印终极技能；装备搜索排除了以大招触发为核心的物品。');
  if (ctx.owned.has('1205') || ctx.owned.has('1206')) messages.push('属性转换按保守方向过滤装备；未模拟每件被转换属性的逐项系数。');
  if (ctx.anchorRelaxed) messages.push('部分参考核心不满足当前装备约束，已放宽核心保留数量；这种路线按高风险显示。');
  messages.push('装备展示按机制承载程度排列，不代表购买顺序；当前金币、已有装备和出装时点尚未建模。');
  if (ctx.owned.has('1205') && ctx.owned.has('1206')) messages.push('两种反向属性转换同时被选中，具体结算顺序没有证据；仅保留中性防御物品，建议检查已拿选择。');
  if ((ctx.owned.has('1018') || ctx.owned.has('2077')) && !ctx.hero.cc) messages.push('当前英雄资料未确认稳定的定身／缚地来源，对相应强化不给额外控制收益。');
  if (ctx.owned.has('1067') || ctx.owned.has('2077')) messages.push('快照未记录强化绑定了哪个技能；技能冷却与命中条件需按本局实际检查。');
  return messages;
}

function searchItems(profiles, ctx) {
  const ranked = profiles.filter(p => legalItem(p, ctx)).map(p => ({p, score:evaluate([p], ctx).score})).sort((a, b) => b.score - a.score || a.p.id.localeCompare(b.p.id));
  const anchors = ranked.filter(row => ctx.referenceItems.has(row.p.id));
  const retained = new Set(anchors.map(row => row.p.id));
  for (const row of ranked) {
    if (retained.size >= CANDIDATE_LIMIT) break;
    retained.add(row.p.id);
  }
  const candidates = ranked.filter(row => retained.has(row.p.id)).map(row => row.p);
  let beam = [{profiles:[], last:-1}];
  for (let depth = 0; depth < 3; depth++) {
    const expanded = [];
    for (const entry of beam) {
      for (let index = entry.last + 1; index < candidates.length; index++) {
        const selected = [...entry.profiles, candidates[index]];
        if (!legalCombination(selected, ctx, depth === 2)) continue;
        expanded.push({profiles:selected, last:index, result:evaluate(selected, ctx, depth === 2)});
      }
    }
    expanded.sort((a, b) => b.result.score - a.result.score || a.profiles.map(p => p.id).join(',').localeCompare(b.profiles.map(p => p.id).join(',')));
    beam = expanded.slice(0, BEAM_WIDTH);
  }
  // Deterministic marginal relevance gives useful alternatives without claiming
  // an exhaustive optimum or changing the reported underlying mechanism score.
  const selected = [];
  while (beam.length && selected.length < 12) {
    let bestIndex = 0;
    let bestValue = -Infinity;
    beam.forEach((entry, index) => {
      const overlap = selected.length ? Math.max(...selected.map(other => entry.profiles.filter(p => other.profiles.some(q => q.id === p.id)).length)) : 0;
      const adjusted = entry.result.score - overlap * 5;
      if (adjusted > bestValue) { bestValue = adjusted; bestIndex = index; }
    });
    selected.push(beam.splice(bestIndex, 1)[0]);
  }
  return selected;
}

function routeFocus(profiles, ctx) {
  const has = id => ctx.owned.has(id);
  if (has('1092') && profiles.some(p => p.dot) && profiles.some(p => p.crit)) return '灼烧暴击链';
  if (has('1002') && profiles.filter(p => p.itemCooldown).length >= 2) return '装备冷却循环';
  if (has('1045') && profiles.some(p => p.dot)) return '灼烧回转';
  if (has('1029') && profiles.some(p => p.onHit)) return '技能特效链';
  if (has('1415') && profiles.some(p => p.crit)) return '暴击飞弹';
  if (has('1129')) return '法强普攻承载';
  if (has('1018') || has('2077')) return '控制护盾续航';
  if (has('1095') || has('1118') || has('1037')) return '治疗护盾循环';
  if (has('2018')) return '攻速转换施法';
  return profiles.filter(p => p.health && (p.armor || p.mr)).length >= 2 ? '防护承载' : '已拿机制承载';
}

/** Pure, dependency-free model. Inputs are read only; returned arrays are new. */
export function createComboModel({metadata = {}, items = [], augments = [], meta = {}} = {}) {
  const augmentMap = new Map(augments.map(a => [String(a.id), a]));
  const profiles = items.map(itemProfile);

  function context(champion, ownedIds, role, risk, enemy) {
    const owned = new Set(ownedIds);
    const championMeta = meta[champion.id];
    const ctx = {
      champion, championMeta, owned, risk, enemy, role,
      hero:championProfile(champion, role, owned, championMeta),
      referenceItems:new Set(), anchorMin:0, anchorRelaxed:false,
      evidence:ownedIds.map(id => evidenceFor(id, champion, championMeta, augmentMap.get(id))),
    };
    const desiredAnchors = risk === 'balanced' ? 2 : risk === 'wild' ? 0 : 1;
    const original = (championMeta?.builds?.[0]?.items || []).map(String);
    const fallback = champion.id === 'lillia' && !owned.has('1206') ? ['2503','6653','4633'] : DEFAULT_CORES[ctx.hero.role];
    const legalIds = new Set(profiles.filter(p => legalItem(p, ctx)).map(p => p.id));
    const reference = original.filter(id => legalIds.has(id));
    if (reference.length < 2) reference.push(...fallback.filter(id => legalIds.has(id)));
    ctx.referenceItems = new Set(reference);
    ctx.anchorMin = Math.min(desiredAnchors, ctx.referenceItems.size);
    ctx.anchorRelaxed = ctx.anchorMin < desiredAnchors;
    return ctx;
  }

  function nextAugments(entry, ctx) {
    if (ctx.owned.size >= 4) return [];
    const candidates = unique((ctx.championMeta?.augments || []).map(row => String(row[0]))).filter(id => !ctx.owned.has(id) && augmentMap.has(id) && MECHANISM_NAMES[id]);
    const ranked = [];
    for (const id of candidates) {
      if (id === '1205' && ctx.owned.has('1206') || id === '1206' && ctx.owned.has('1205')) continue;
      const alternative = context(ctx.champion, [...ctx.owned, id], ctx.role, ctx.risk, ctx.enemy);
      if (!entry.profiles.every(p => legalItem(p, alternative)) || !legalCombination(entry.profiles, alternative, true)) continue;
      const projected = evaluate(entry.profiles, alternative, true);
      const scoreGain = projected.score - entry.result.score;
      if (scoreGain <= 0) continue;
      const newTerms = projected.terms.filter(term => term.augmentIds.includes(id)).sort((a, b) => b.contribution - a.contribution);
      if (!newTerms.length) continue;
      ranked.push({augment:augmentMap.get(id), scoreGain:round(scoreGain), reason:`下一次出现时择一考虑：${newTerms[0].label}，可承接当前装备；未计入当前路线评分。`, evidence:alternative.evidence.find(row => row.augmentId === id)});
    }
    return ranked.sort((a, b) => b.scoreGain - a.scoreGain || String(a.augment.id).localeCompare(String(b.augment.id))).slice(0, 2);
  }

  function infer({champion, ownedIds = [], role, risk = 'creative', enemy = 'balanced', limit = 3, offset = 0} = {}) {
    if (!champion?.id) return [];
    const owned = unique((Array.isArray(ownedIds) ? ownedIds : []).map(String)).filter(id => augmentMap.has(id)).slice(0, 4);
    if (!owned.length) return [];
    const ctx = context(champion, owned, role, risk, enemy);
    const inferred = searchItems(profiles, ctx);
    if (!inferred.length) return [];
    const count = clamp(Number.isFinite(limit) ? Math.floor(limit) : 3, 0, inferred.length);
    const start = ((Number.isFinite(offset) ? Math.floor(offset) : 0) % inferred.length + inferred.length) % inferred.length;
    return Array.from({length:count}, (_, index) => {
      const entry = inferred[(start + index) % inferred.length];
      const ownedTerms = entry.result.terms.filter(term => term.augmentIds.length).sort((a, b) => b.contribution - a.contribution);
      const strength = new Map(owned.map(id => [id, ownedTerms.filter(term => term.augmentIds.includes(id)).reduce((value, term) => value + term.contribution / term.augmentIds.length, 0)]));
      const coreIds = [...owned].sort((a, b) => strength.get(b) - strength.get(a)).slice(0, 3);
      const orderedProfiles = [...entry.profiles].sort((a, b) => owned.reduce((value, id) => value + mechanismFit(id, b, ctx) - mechanismFit(id, a, ctx), 0));
      const coreNames = coreIds.map(id => augmentMap.get(id).name).join('、');
      const itemNames = orderedProfiles.map(p => p.item.name).join('、');
      const uncertainty = uncertaintyFor(ctx);
      const next = nextAugments(entry, ctx);
      const missingPool = !ctx.championMeta?.augments?.length;
      if (missingPool) uncertainty.push('该英雄没有可核对的候选强化池，暂不列出后续强化；可继续从全目录确认实际已拿。');
      const noKnown = ctx.evidence.every(row => !row.modeled);
      const focus = routeFocus(entry.profiles, ctx);
      const unknownMechanism = ctx.evidence.some(row => !row.modeled);
      const converted = ctx.owned.has('1205') || ctx.owned.has('1206');
      const outsideCore = entry.profiles.filter(p => !ctx.referenceItems.has(p.id)).length;
      const offAxis = ctx.hero.magic && entry.profiles.some(p => !ctx.referenceItems.has(p.id) && !p.ap && (p.crit || p.dot || p.onHit));
      const conditionalBurn = entry.profiles.some(p => p.conditionalDot && !ctx.referenceItems.has(p.id));
      const riskValue = unknownMechanism || converted || ctx.anchorRelaxed || risk === 'wild' ? 3 : risk === 'balanced' && outsideCore <= 1 && !offAxis && !conditionalBurn ? 1 : 2;
      if (entry.profiles.some(p => p.conditionalDot)) uncertainty.push('残疫需要终极技能对英雄造成伤害才产生灼烧；英雄技能与触发频率未核实，不把它计作稳定的普通技能灼烧来源。');
      if (offAxis) uncertainty.push('这套包含偏离常规 AP 核心的装备；即使有明确机制入口，也需验证放弃常规属性的代价，风险上调。');
      const components = Object.fromEntries(Object.entries(entry.result.components).map(([key, value]) => [key, round(value)]));
      const mechanismText = ownedTerms.slice(0, 2).map(term => term.label).join('；');
      const defenseCount = entry.profiles.filter(p => p.armor || p.mr || p.shield).length;
      const variant = defenseCount >= 2 ? '防护延长窗口' : entry.profiles.some(p => p.slow) ? '控制命中窗口' : '强化输出窗口';
      return {
        id:`${champion.id}:model:${entry.profiles.map(p => p.id).sort().join('-')}`,
        title:`${focus} · ${variant}`,
        subtitle:'按当前已拿强化重新计算三件装备组合',
        tags:unique(['条件模型', ...ownedTerms.slice(0, 2).map(term => term.label)]),
        risk:RISK_LABEL[riskValue], riskValue,
        items:orderedProfiles.map(p => p.item), augments:coreIds.map(id => augmentMap.get(id)),
        matchedAugments:owned.map(id => augmentMap.get(id)),
        nextAugments:next,
        why:noKnown ? `当前已拿 ${coreNames} 尚未建立专门机制特征。这套仅按英雄属性与装备互补搜索，不假定未知强化带来收益。` : `已拿 ${coreNames} 后，${mechanismText}。模型在合法装备中比较三件组合，当前装备方向为 ${itemNames}；未拿强化没有参与本次计算。`,
        condition:`生效条件只包含你已确认的 ${owned.map(id => augmentMap.get(id).name).join('、')}。${ctx.owned.has('2018') ? '普攻仍可使用，攻速按转换后的技能急速方向考虑。' : '装备效果仍须满足实际命中、冷却和触发条件。'}`,
        weakness:noKnown ? '该已拿强化机制尚未覆盖；装备只作属性参考，不能解释其特殊收益。' : '缺少联合对局与逐帧触发数据；三个装备的排序是机制假设，不能等同于组合胜率或保证无限连锁。',
        test:`先验证 ${orderedProfiles[0]?.item.name || '核心装备'} 是否确实承接已拿效果，再观察一次完整冷却／命中窗口；记录额外触发与存活时间，不以单次高伤害证明稳定收益。`,
        steps:[`优先验证 ${orderedProfiles[0]?.item.name} 与已拿强化、已有装备是否适配。`, `其余组件 ${orderedProfiles.slice(1).map(p => p.item.name).join('、')} 按当前金币、已有装备和敌方威胁决定。`, '这里展示机制适配方向，不代表购买顺序；未模拟成装时点或金币曲线。'],
        confidence:'机制推演', coverage:'model',
        matchReason:noKnown ? '已拿机制未覆盖，按属性降级推演' : `由 ${owned.length} 个已拿条件动态搜索；${ownedTerms.filter(term => term.augmentIds.length > 1).length} 个强化交互项`,
        novelty:Math.round(55 + entry.profiles.filter(p => !ctx.referenceItems.has(p.id)).length * 10),
        requiredAugments:coreIds.map(id => augmentMap.get(id)), prerequisiteMet:true, prerequisiteMode:'all', prerequisiteStatus:'ready', prerequisiteLabel:'已拿条件已确认',
        freeAugmentSlots:4 - owned.length,
        augmentNote:owned.length >= 4 ? '4 个强化槽已满；只使用现有强化，不追加候选。' : next.length ? '后续备选为下一次出现时择一考虑；不会假设同时获得，也未计入当前分数。' : missingPool ? '缺少该英雄候选池，后续强化未核对。' : '当前没有足够明确的后续增益候选。',
        availabilityVerified:ctx.evidence.every(row => row.sampleCount != null),
        availabilityNote:'已拿强化以你的确认保留；统计中未出现只表示快照缺失，不代表游戏中不可获得。',
        source:champion.source || metadata.source,
        sources:unique([champion.source, ...coreIds.map(id => augmentMap.get(id).source), ...orderedProfiles.map(p => p.item.source)].filter(Boolean)),
        model:{
          version:VERSION, score:round(entry.result.score), scoreLabel:'条件适配分（无量纲，非胜率）', components,
          activatedMechanisms:ownedTerms.map(term => ({...term, contribution:round(term.contribution)})),
          evidence:ctx.evidence.map(row => ({...row})), uncertainty,
          search:{method:'beam-search', beamWidth:BEAM_WIDTH, candidateLimit:CANDIDATE_LIMIT, itemCount:3, exhaustive:false},
          constraints:{referenceItemIds:[...ctx.referenceItems], minimumReferenceItems:ctx.anchorMin, referenceItemsRetained:3 - outsideCore},
          prior:{method:'Beta-binomial pseudo-count shrinkage', strength:PRIOR_STRENGTH, maxMechanismAdjustment:0.08, note:'由四舍五入的边际胜率近似胜局数；不提供精确后验区间。'},
        },
      };
    });
  }
  return {infer};
}
