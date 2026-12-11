/* HEXLAB: attributed version snapshot + conditional combination inference.
 * All percentages below are observed ARAMKit marginals; creative routes never
 * inherit them. A recommendation is a testable hypothesis, not a win predictor.
 */
import {createComboModel} from './combo-model.js?v=20261211-combo1';
const dataURL = name => new URL(`./data/${name}.json`, import.meta.url);
const cleanQuery = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s'’·._-]/g, '');
const unique = values => [...new Set(values)];
const riskLabel = {1: '低', 2: '中', 3: '高'};
const enemyLabels = {balanced: '均衡阵容', tank: '厚前排', burst: '爆发突进', poke: '远程消耗'};

export async function loadEngine() {
  const names = ['metadata', 'champions', 'items', 'augments', 'meta', 'creative'];
  const payloads = await Promise.all(names.map(async name => {
    const response = await fetch(dataURL(name));
    if (!response.ok) throw new Error(`暂时无法读取 ${name} 数据（${response.status}）`);
    return response.json();
  }));
  return createEngine(Object.fromEntries(names.map((name, i) => [name, payloads[i]])));
}

// Exported for deterministic offline validation of the same code used in the UI.
export function createEngine({metadata, champions, items, augments, meta, creative}) {
  const championMap = new Map(champions.map(c => [c.id, c]));
  const itemMap = new Map(items.map(i => [String(i.id), i]));
  const augmentMap = new Map(augments.map(a => [String(a.id), a]));
  const comboModel = createComboModel({metadata, items, augments, meta});
  const searchable = champions.map(c => ({c, values: unique([c.name, c.title, c.id, c.riotId, ...(c.aliases || [])]).map(cleanQuery)}));

  function getChampion(id) {
    return championMap.get(String(id)) || champions.find(c => String(c.key) === String(id)) || null;
  }

  function searchChampions(query) {
    const q = cleanQuery(query);
    if (!q) return champions.slice(0, 12);
    return searchable.map(({c, values}) => {
      let score = 0;
      for (const value of values) {
        if (value === q) score = Math.max(score, 100);
        else if (value.startsWith(q)) score = Math.max(score, 70 - (value.length - q.length) / 10);
        else if (value.includes(q)) score = Math.max(score, 40 - value.indexOf(q) / 10);
      }
      return {c, score};
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || (a.c.rank || 999) - (b.c.rank || 999)).slice(0, 12).map(x => x.c);
  }

  function getAugments(championId) {
    const c = getChampion(championId);
    const m = c ? meta[c.id] : null;
    if (!m?.available) return [];
    return m.augments.map(([id, winRate, pickRate, games]) => ({...augmentMap.get(String(id)), winRate, pickRate, games})).filter(a => a.id);
  }

  function getMeta(championId) {
    const c = getChampion(championId);
    const m = c ? meta[c.id] : null;
    if (!m?.available) return {
      builds: [], augments: [], available: false,
      referenceBuild: c ? {items:resolveItems(referenceItems(c)), label:roleType(c)==='mage'?'AP 机制参考':'属性适配参考'} : null,
      note: '当前快照缺少该英雄的出装与强化明细。参考装备按英雄属性推演，不附统计胜率；英雄整体胜率仍来自已收录的版本统计。',
      source: c?.source || metadata.source,
    };
    return {
      builds: m.builds.map(b => ({...b, items: b.items.map(id => itemMap.get(String(id))).filter(Boolean)})),
      augments: getAugments(c.id), available: true, source: c.source,
      skills: m.skills || [],
      note: '三件套按成型样本量排序，胜率只统计已出到这三件的对局；选取率为该出装类型内占比。装备口径已排除海克斯联动。强化为各自的边际统计，不代表联合搭配胜率或因果收益。',
    };
  }

  function isItemAllowed(id) {
    const item = itemMap.get(String(id));
    return !!item && item.isFinal && item.purchasable && item.acquisition === 'shop';
  }

  function resolveItems(ids) {
    return unique(ids.map(String)).filter(isItemAllowed).map(id => itemMap.get(id));
  }

  function resolveAugments(ids, allowed) {
    return unique(ids.map(String)).filter(id => augmentMap.has(id) && (!allowed || allowed.has(id))).map(id => augmentMap.get(id));
  }

  const hybridCandidates = new Set(['teemo','lulu','ahri','orianna','neeko','kennen','twistedfate','kayle','azir','gwen','ekko','diana','kassadin','fizz','nidalee','elise','jax','sylas','volibear','bard','irelia','akali','gragas','tahmkench','malphite']);
  const dotCandidates = new Set(['teemo','brand','cassiopeia','lillia','singed','malzahar','swain','morgana','anivia','zyra','rumble','aurelionsol','fiddlesticks','heimerdinger']);
  const healerCandidates = new Set(['soraka','sona','seraphine','nami','janna','lulu','milio','yuumi','karma','ivern','taric','senna','renata','rakan']);
  const hardControlCandidates = new Set(['alistar','leona','nautilus','rell','galio','maokai','sejuani','amumu','zac','poppy','shen','taric','thresh','blitzcrank','skarner','ornn','sion','rammus','malphite','ksante','tahmkench','chogath','gragas','braum','volibear','rakan','udyr']);
  const noMana = new Set(['aatrox','akali','ambessa','briar','drmundo','garen','gnar','kennen','katarina','kled','leesin','mordekaiser','reksai','renekton','rengar','riven','rumble','sett','shen','shyvana','tryndamere','vladimir','viego','yasuo','yone','zac','zed']);
  // Role labels describe how a champion fights, not which offensive stat it
  // scales with. Keep an explicit fallback for AP fighters/assassins when a
  // version's observed builds are missing (notably Fighter/Mage Lillia).
  const apScalingFallback = new Set(['lillia','gwen','shyvana','rumble','gragas','mordekaiser','elise','diana','ekko','akali','katarina','nidalee','evelynn','kassadin','fizz','sylas','singed']);

  function roleType(c) {
    const primary = (meta[c.id]?.builds || [])[0]?.archetype;
    if (c.id === 'gangplank') return 'fighter';
    if (healerCandidates.has(c.id)) return 'support';
    if (!primary && apScalingFallback.has(c.id)) return 'mage';
    if (primary === 'tank' || hardControlCandidates.has(c.id) && c.roleKeys?.includes('Tank')) return 'tank';
    if (primary === 'ap' || c.roleKeys?.[0] === 'Mage') return 'mage';
    if (primary === 'lethality' || c.roleKeys?.[0] === 'Assassin' && !c.roleKeys?.includes('Mage')) return 'assassin';
    if (c.roleKeys?.includes('Marksman') || ['on_hit', 'crit'].includes(primary)) return 'marksman';
    if (c.roleKeys?.includes('Mage')) return 'mage';
    return 'fighter';
  }

  function referenceItems(c) {
    if (c.id === 'lillia') return ['2503','6653','4633'];
    const kind = roleType(c);
    if (kind === 'mage') return ['6653','4629','3135'];
    if (kind === 'support') return ['6617','3107','6616'];
    if (kind === 'tank') return ['2502','6665','3065'];
    return ['3153','3071','6333'];
  }

  function genericRoutes(c, enemy) {
    const kind = roleType(c);
    const observed = meta[c.id]?.builds || [];
    const base = observed[0]?.items.filter(isItemAllowed) || [];
    const isAP = ['mage','support'].includes(kind) || c.roleKeys?.includes('Mage') && observed[0]?.archetype === 'ap';
    const fallback = referenceItems(c);
    const core = base.length >= 2 ? base.slice(0, 2) : fallback.slice(0, 2);
    const slots = kind === 'tank'
      ? {balanced:['6665','3065'], tank:['8020','2502'], burst:['6665','3143'], poke:['3083','3065']}
      : isAP
        ? {balanced:['4629','6653'], tank:['3135','6653'], burst:['3157','3102'], poke:['3102','4629']}
        : {balanced:['3071','6333'], tank:['3036','3153'], burst:['6673','6333'], poke:['3072','3153']};
    const extra = (slots[enemy] || slots.balanced).find(id => !core.includes(id)) || fallback.find(id => !core.includes(id));
    const focusedItems = unique([...core, extra]).filter(Boolean).slice(0, 3);
    const defensiveAugments = enemy === 'tank' ? ['1028','1084','1195'] : enemy === 'burst' ? ['2138','1020','1034'] : enemy === 'poke' ? ['1060','1067','1037'] : ['1002','1068','1098'];
    const note = enemy === 'poke' && focusedItems.includes('3083') ? '狂徒需要达到 2000 额外生命值；满足条件前不享受脱战回复。' : '';
    const routes = [{
      id:'controlled-variable', title:'保留主核，改一个变量', subtitle:'从版本基线出发，测试一次有理由的偏移',
      tags:['单变量实验', '按阵容调整'], risk:1, items:focusedItems, augments:defensiveAugments,
      why:observed.length ? `保留${c.name}常见路线的两件核心，将第三个装备槽用于应对${enemyLabels[enemy] || '当前阵容'}。这样更容易区分新思路与装备成型差异。` : `以${c.name}的职业参考装备为起点，将第三个装备槽用于应对${enemyLabels[enemy] || '当前阵容'}。该英雄的详细出装统计尚未收录，这里是职业推演，不能视为已验证的常见核心。`,
      condition:`先保证原有输出或承伤职责，再根据对手决定第三件。${note}`,
      weakness:'少一件传统核心可能推迟强势期；不要用少数胜负直接认定方案有效。',
      test:'比较相近成型时间下的每分钟伤害、死亡次数和团战持续时间，记录哪一个变量发生变化。',
      steps:['固定前两件核心与主加技能。','第三件只改变一个方向，记录成型时间。','用相似阵容的对局做复测。'],
      enemyFit:{balanced:1,tank:1,burst:1,poke:1}, novelty:30,
    }];

    if (kind === 'mage' || dotCandidates.has(c.id)) {
      routes.push({id:'spell-frequency',title:'技能频率，换持续压力',subtitle:'用更长的输出窗口累积技能收益',tags:['技能急速','持续输出'],risk:2,
        items:['6653','4629','3135'],augments:['1045','1068','1133','2100'],
        why:'技能急速和移动速度服务于持续命中，灼烧与穿透承接多轮技能。这里测试的是输出频率，而非一次技能的最高数字。',
        condition:'适合能够反复命中技能、并在战斗边缘保持安全距离的局面；强化以实际出现为准。',
        weakness:'缺乏瞬间爆发，被突进近身或技能打空时，持续收益无法兑现。',
        test:'记录一次团战施放基础技能的次数、存活秒数和对前排的伤害。',
        steps:['先取得稳定的技能命中窗口。','补急速与走位空间，再补穿透。','验证持续伤害是否触发所选强化，不假设递归触发。'],enemyFit:{balanced:1,tank:3,burst:-1,poke:1},novelty:52});
      routes.push({id:'item-haste-mage',title:'道具轮转，争第二个窗口',subtitle:'把装备冷却作为另一条资源轴',tags:['装备急速','生存反打'],risk:2,
        items:[noMana.has(c.id) ? '3152' : '6655','3157','3102'],augments:['1002','1318','2138'],
        why:'尖端发明家的装备急速可缩短装备技能冷却。中娅与女妖提供重新进场的机会，测试更频繁的防护是否能换来额外一轮技能。',
        condition:'拿到装备急速或中娅升级相关强化时再投入；装备急速与技能急速不是同一属性。',
        weakness:'没有对应强化时路线收益下降；频繁保命也可能因伤害不足丢掉击杀窗口。',
        test:'记录每局中娅、女妖触发次数和防护结束后成功打出的技能轮数。',
        steps:['先确认装备急速类强化已获得。','把防护用于躲关键爆发，而不是无目的消耗。','观察装备冷却是否按预期缩短。'],enemyFit:{balanced:0,tank:-2,burst:3,poke:2},novelty:67});
    }
    if (dotCandidates.has(c.id)) routes.push({id:'dot-crit',title:'持续伤害，拐向暴击',subtitle:'给灼烧多一条伤害放大路径',tags:['持续伤害','装备暴击'],risk:3,
      items:['6653','123430','3135'],augments:['1092','1045','1028'],
      why:'易损允许装备效果与持续伤害暴击；先用已有持续伤害建立触发，再测试暴击投入是否胜过直接叠法强。侵蚀为持续命中补充双抗削减。',
      condition:'易损是这条实验的关键条件。没有拿到时先保留常规法术装，不为暴击强行转型。',
      weakness:'暴击与灼烧的具体触发频率需在本版本验证；牺牲直接法强后，短团战可能明显吃亏。',
      test:'在相近法强与成型时间下，记录持续伤害和装备伤害占比，检查易损的实际计数。',
      steps:['优先取得易损，保留一件灼烧核心。','逐件转入暴击，观察触发计数。','不要把装备效果相互触发假设为无限循环。'],enemyFit:{balanced:1,tank:3,burst:-2,poke:1},novelty:86});

    if (hybridCandidates.has(c.id)) routes.push({id:'ap-onhit',title:'技能与普攻，接上同一条链',subtitle:'让施法后的普攻成为伤害的一部分',tags:['混合输出','攻击特效'],risk:3,
      items:['3115','3100','3089'],augments:['1129','1029','1058'],
      why:`围绕${c.name}的法强与普攻窗口，把纳什、巫妖的攻击特效接入施法节奏。神射法师将法强转为普攻收益；虚幻武器允许技能施加攻击特效。`,
      condition:'需要能安全打出普攻；虚幻武器对同一目标有 1 秒冷却，不按每段伤害无限触发。',
      weakness:'进入普攻距离会增加被开团风险，缺少强化或攻击窗口时，传统施法路线通常更容易兑现。',
      test:'记录普攻次数、攻击特效伤害和走入射程后导致的死亡，核对秘术冲拳实际减冷却次数。',
      steps:['先确认能持续穿插普攻。','取得相应强化后补攻击特效。','逐次检查技能与特效的实际触发，不假设递归。'],enemyFit:{balanced:2,tank:2,burst:-2,poke:-1},novelty:88});

    if (kind === 'marksman') {
      routes.push({id:'kite-engine',title:'移动速度，滚起攻速',subtitle:'用连续走 A 维持叠层窗口',tags:['走A','移速转攻速'],risk:2,
        items:['3153','3046','3091'],augments:['1081','1026','1071','1051'],
        why:'踢踏舞将连续普攻转为移速，并从移速获得攻速。破败与智慧末刃承接更多攻击特效，幻影之舞帮助保持攻击节奏。',
        condition:'先拿到踢踏舞或可支持持续普攻的强化，并且有前排创造输出时间。',
        weakness:'踢踏舞的增益持续 5 秒；被控制、失去目标或被迫退场会打断积累。',
        test:'记录每场团战连续攻击秒数、断层次数与被控制时长。',
        steps:['先找到安全的前排目标持续攻击。','用移速维持距离，避免为了层数冲进人群。','比较传统暴击与特效路线的成型压力。'],enemyFit:{balanced:2,tank:3,burst:-2,poke:-1},novelty:63});
      routes.push({id:'durable-marksman',title:'少一点面板，多一轮普攻',subtitle:'验证半防御输出的实际存活收益',tags:['容错','持续普攻'],risk:2,
        items:['3153','3091','6665'],augments:['1074','2138','1020'],
        why:'保留普攻特效，加入双抗和反打空间。缩小射线可削弱被持续攻击的敌人，防护类强化帮助把额外存活时间变成输出。',
        condition:'适用于对方持续切入、我方不缺纯伤害的阵容；千变者需要进入战斗后维持时间。',
        weakness:'爆发和拆塔速度降低；如果多活几秒仍无法攻击，防御投入不能转为收益。',
        test:'比较每次死亡前的攻击次数，而不只比较最终存活时长。',
        steps:['保留一件明确的普攻输出核心。','根据伤害来源补防护。','确认多出的生存时间确实用于攻击。'],enemyFit:{balanced:0,tank:-2,burst:3,poke:0},novelty:69});
    }

    if (kind === 'tank' || hardControlCandidates.has(c.id)) {
      if (hardControlCandidates.has(c.id)) routes.push({id:'cc-shield',title:'控制一次，护盾接力',subtitle:'把控制窗口转为继续留场的资本',tags:['控制','自我护盾'],risk:2,
        items:['3119','2502','6665'],augments:['1018','2076','1041'],
        why:'巨像的勇气由定身或缚地触发护盾；凛冬成长路线与持续作战装备支持多轮控制。重点是有效触发和生存，不是单纯堆生命面板。',
        condition:'需要稳定定身技能与法力使用需求。凛冬之临需叠满转化才有后续效果；不要当成购买即成型。',
        weakness:'被风筝、被控制链压制或护盾被迅速击穿时，循环会中断；不适合法力收益有限的英雄。',
        test:'记录每次入场成功控制次数、护盾吸收量与坚持到第二轮技能的比例。',
        steps:['先保证关键控制命中。','叠满凛冬条件后再判断循环效果。','核对护盾来源，避免把生命回复记成护盾收益。'],enemyFit:{balanced:2,tank:1,burst:2,poke:-1},novelty:56});
      routes.push({id:'tank-item-loop',title:'装备急速，留在战场',subtitle:'让持续作战装备更频繁兑现',tags:['装备急速','持续承伤'],risk:2,
        items:['2502','3065','6665'],augments:['1002','2077','1067'],
        why:'无终恨意的周期效果与振奋的自我治疗增益提供持续作战支点。拿到尖端发明家后测试装备冷却缩短，千变者提供长团战双抗。',
        condition:'适合能持续贴近敌人的英雄；装备效果计数和冷却需要在本版本确认。',
        weakness:'敌方重伤、拉扯或短时间爆发会压低回收收益；无法靠防装解决缺伤害问题。',
        test:'记录贴身时间、周期效果触发次数和治疗量，并单独记录对手是否有重伤。',
        steps:['先确保能触碰到敌方英雄。','装备急速强化到位后补循环核心。','区分治疗频率提高与单次治疗提高。'],enemyFit:{balanced:2,tank:3,burst:0,poke:-2},novelty:66});
    }

    if (kind === 'support') {
      routes.push({id:'support-armor',title:'治疗护盾，临时加双抗',subtitle:'把每次保护变成前排的额外抗性',tags:['保护队友','双抗增益'],risk:1,
        items:['6617','3107','6616'],augments:['1095','1005','1037','1076'],
        why:'风语者的祝福让治疗或护盾给目标提供短时双抗。让保护技能在关键受击窗口落下，测试的核心是有效保护覆盖。',
        condition:'需要英雄本身能稳定治疗或给队友护盾；先判断队伍真正需要保护谁。',
        weakness:'治疗被重伤压制、保护给错目标或技能交得过早时，面板收益不等于有效收益。',
        test:'记录受保护目标的死亡次数、有效护盾吸收以及关键控制后的存活率。',
        steps:['确定本局主保护目标。','把治疗护盾留给关键伤害窗口。','记录强化计数并比较保护覆盖。'],enemyFit:{balanced:1,tank:0,burst:3,poke:2},novelty:42});
      routes.push({id:'support-item-engine',title:'主动装备，另一套技能栏',subtitle:'把装备急速投入团队防护',tags:['装备急速','团队护盾'],risk:2,
        items:['3107','3190','3222'],augments:['1002','1095','1037'],
        why:'尖端发明家提供装备急速，救赎、鸟盾与米凯尔提供不同的主动保护窗口。用更多装备技能弥补英雄自身技能的空档。',
        condition:'拿到装备急速强化，且愿意主动管理多件装备；先确认米凯尔能处理对方的具体控制类型。',
        weakness:'三个主动装备需要准确目标与时机；过度功能化会牺牲个人伤害和部分基础属性。',
        test:'记录主动装备使用次数、空放次数和因此保住的关键队友。',
        steps:['先用一件主动装备练习窗口。','有装备急速后补第二个保护工具。','为每件装备分配清晰快捷键。'],enemyFit:{balanced:1,tank:-1,burst:3,poke:2},novelty:71});
    }

    if (kind === 'fighter' || kind === 'assassin') {
      routes.push({id:'fighter-cadence',title:'普攻回收技能，再开一轮',subtitle:'把攻击频率与基础技能连起来',tags:['技能循环','近身持续'],risk:2,
        items:['3078','3161','6333'],augments:['1058','1001','1098','2076'],
        why:'秘术冲拳可通过攻击特效减少技能冷却；三相与朔极之矛支持技能和普攻交替，死亡之舞为第二轮技能争取时间。',
        condition:'适合能持续贴身并穿插普攻的英雄，先获得相应强化再向循环倾斜。',
        weakness:'被拉扯或普攻被限制时循环失效；部分技能冷却机制可能不按直觉联动，需逐项验证。',
        test:'记录连续两轮基础技能间隔、普攻次数与进场后存活秒数。',
        steps:['打出正常技能和普攻节奏。','拿到冷却相关强化后核对实际减秒。','先完成抗压核心，再追求极限频率。'],enemyFit:{balanced:2,tank:3,burst:1,poke:-2},novelty:59});
      routes.push({id:'fighter-sustain',title:'从秒杀，转向持续压迫',subtitle:'尝试用承伤空间换更多战斗轮次',tags:['持续战斗','恢复'],risk:3,
        items:['3153','6610','3065'],augments:['1067','1001','1138','2138'],
        why:'保留一个持续输出来源，用焚天与振奋提升贴身后的回收能力。实验关注能否多完成一次有效换血，而非仍按纯爆发路线冲后排。',
        condition:'队伍已有足够爆发且对方允许持续近身；重伤与集火环境需单独记录。',
        weakness:'切后排与瞬间爆发下降，恢复无法覆盖集火时会两边都弱。',
        test:'记录团战中的有效接触时间、治疗量以及第二次技能循环完成次数。',
        steps:['把目标改为能持续接触的敌人。','按对手伤害来源调整防护。','复盘多出来的生存是否真的产生输出。'],enemyFit:{balanced:1,tank:2,burst:0,poke:-2},novelty:79});
    }
    return routes;
  }

  function recommend(championId, {risk='creative', owned=[], enemy='balanced', offset=0} = {}) {
    const c = getChampion(championId);
    if (!c) return [];
    if (!['balanced','creative','wild'].includes(risk)) risk = 'creative';
    if (!Object.hasOwn(enemyLabels, enemy)) enemy = 'balanced';
    const known = meta[c.id]?.available;
    const allowed = known ? new Set(meta[c.id].augments.map(row => String(row[0]))) : null;
    // A user-confirmed augment is evidence of ownership even when the limited
    // snapshot has no appearance row. Only unknown catalog IDs are discarded.
    const ownedIds = new Set(unique((Array.isArray(owned) ? owned : []).map(String).filter(id => augmentMap.has(id))).slice(0,4));
    const freeAugmentSlots = Math.max(0, 4 - ownedIds.size);
    if (ownedIds.size) {
      const inferred = comboModel.infer({champion:c, ownedIds:[...ownedIds], role:roleType(c), risk, enemy, limit:3, offset});
      if (inferred.length) return inferred;
    }
    const curated = (creative.routes || []).filter(r => (r.champions || []).includes(c.id)).map(r => ({...r, coverage:'curated'}));
    const activators = {
      'item-haste-mage':['1002','1318'], 'dot-crit':['1092'], 'ap-onhit':['1129','1029','1058'],
      'kite-engine':['1081'], 'cc-shield':['1018'], 'tank-item-loop':['1002'],
      'support-armor':['1095'], 'support-item-engine':['1002'], 'fighter-cadence':['1058'],
    };
    const fallback = genericRoutes(c, enemy).map(r => ({...r, requiresAny:activators[r.id] || [], coverage:'archetype'}));
    if (ownedIds.has('1206')) fallback.push({
      id:'converted-to-attack',title:'属性改道，转向物理普攻',subtitle:'用已经转化的攻击力重新规划输出',
      tags:['属性转化','普攻'],risk:3,items:['3153','3046','3031'],augments:['1206'],requiresAny:['1206'],coverage:'archetype',
      why:'魔法转物理已把法强变为额外攻击力。通过普攻、攻击特效与暴击承接转化后的面板，测试这条出路能否补足原法强技能失去的收益。',
      condition:'必须能安全、持续地普攻。原本依赖法强的技能可能明显变弱，先比较转化后的真实面板与射程环境。',
      weakness:'属性转换不改变技能本身的加成公式；一个原本靠技能输出的英雄可能缺少普攻生存空间。',
      test:'记录转换后的攻击力、每次团战普攻次数，以及普攻伤害是否弥补技能伤害的下降。',
      steps:['先检查面板：法强转换后还剩哪些技能收益。','只在有普攻窗口时投入攻速与暴击。','按实际伤害构成决定继续转型还是补防护。'],
      enemyFit:{balanced:0,tank:2,burst:-2,poke:-1},novelty:89,
    });
    if (ownedIds.has('1205')) fallback.push({
      id:'converted-to-onhit',title:'属性改道，用法强驱动特效',subtitle:'为转化后的法强找到明确出口',
      tags:['属性转化','攻击特效'],risk:3,items:['3115','3124','3100'],augments:['1205','1029','1129'],requiresAny:['1205'],coverage:'archetype',
      why:'物理转魔法改变了可用属性。纳什与巫妖的攻击特效有法强收益，可以作为转化后的输出出口；若英雄自身有法强收益，需另行核对其技能倍率。',
      condition:'必须能穿插技能与普攻；鬼索涉及的具体攻击特效触发需实测。原有攻击力收益不能继续按转化前的数值计算。',
      weakness:'原本依靠攻击力的技能会失去属性支撑；如果不能安全普攻，这条出口也无法兑现。',
      test:'记录转换后的法强、纳什与巫妖的触发次数，并对比原有技能伤害损失。',
      steps:['先检查转化后的面板和技能加成。','用单件纳什验证特效伤害与普攻窗口。','确认能兑现后再投入第二件攻击特效。'],
      enemyFit:{balanced:0,tank:1,burst:-2,poke:-1},novelty:89,
    });
    const needsAP = new Set(['teemo-missile-garden','lulu-ap-gunner','ahri-weaving-marksman','ezreal-ap-weaver','annie-tibbers-bruiser','brand-crit-fire','ap-onhit','item-haste-mage','spell-frequency','dot-crit']);
    const needsAD = new Set(['kite-engine','durable-marksman','fighter-cadence','fighter-sustain','yasuo-health-crit']);
    const target = {balanced:1, creative:2, wild:3}[risk];
    const candidates = [];

    for (const raw of [...curated, ...fallback]) {
      // Never show an inaccessible named augment as a prerequisite.
      const prescribed = unique((raw.augments || []).map(String));
      const unavailable = allowed ? prescribed.filter(id => !allowed.has(id)) : [];
      if (raw.coverage === 'curated' && unavailable.length) continue;
      if (raw.id === 'dot-crit' && allowed && !allowed.has('1092')) continue;
      if (raw.id === 'support-item-engine' && allowed && !allowed.has('1002')) continue;
      if (raw.id === 'item-haste-mage' && allowed && !allowed.has('1002')) continue;
      if (raw.id === 'cc-shield' && noMana.has(c.id)) continue;
      if (raw.id === 'kite-engine' && ['jhin','graves'].includes(c.id)) continue;
      if (ownedIds.has('1004') && (/终极|大招/.test((raw.tags || []).join('')) || (raw.items || []).some(id => String(id) === '3118'))) continue;
      if (ownedIds.has('1004') && /蘑菇|提伯斯/.test(raw.title + raw.why)) continue;
      if (ownedIds.has('2018') && /普攻|走A|攻击特效|射手改造|近身持续/.test((raw.tags || []).join(''))) continue;
      if (ownedIds.has('1134') && (raw.items || []).some(id => String(id) === '3085')) continue;
      if (ownedIds.has('1205') && (needsAD.has(raw.id) || raw.id === 'converted-to-attack')) continue;
      if (ownedIds.has('1206') && (needsAP.has(raw.id) || raw.id === 'converted-to-onhit')) continue;
      if (raw.id === 'controlled-variable') {
        const itemRecords = (raw.items || []).map(id => itemMap.get(String(id)));
        if (ownedIds.has('1206') && itemRecords.filter(i => i?.categories.includes('SpellDamage')).length >= 2) continue;
        if (ownedIds.has('1205') && itemRecords.filter(i => i?.categories.includes('Damage')).length >= 2) continue;
      }
      const routeItems = resolveItems(raw.items || []);
      if (routeItems.length < 3) continue;
      const routeAugments = resolveAugments(prescribed, allowed);
      if (known && !routeAugments.length) continue;
      if (allowed && raw.requiresAny?.length && !raw.requiresAny.some(id => allowed.has(String(id)))) continue;
      if (allowed && raw.requiresAll?.length && !raw.requiresAll.every(id => allowed.has(String(id)))) continue;
      const riskValue = Number(raw.risk) || 2;
      const matched = routeAugments.filter(a => ownedIds.has(a.id));
      const fit = Number(raw.enemyFit?.[enemy] || 0);
      const prerequisiteMode = raw.requiresAll?.length ? 'all' : raw.requiresAny?.length ? 'any' : 'none';
      const required = (raw.requiresAll || raw.requiresAny || []).map(String).filter(id => augmentMap.has(id) && (!allowed || allowed.has(id)));
      const prerequisiteMet = required.length ? (prerequisiteMode === 'all' ? required.every(id => ownedIds.has(id)) : required.some(id => ownedIds.has(id))) : null;
      if (prerequisiteMode === 'all' && required.filter(id => !ownedIds.has(id)).length > freeAugmentSlots) continue;
      if (prerequisiteMode === 'any' && !prerequisiteMet && freeAugmentSlots === 0) continue;
      let score = 60 - Math.abs(target-riskValue)*17 + fit*9 + matched.length*38 + (prerequisiteMet ? 15 : 0) + (raw.coverage === 'curated' ? 20 : 0);
      const ownedNames = matched.map(a => a.name);
      const matchParts = [];
      if (ownedNames.length) matchParts.push(`已持有「${ownedNames.join('」「')}」`);
      if (enemy !== 'balanced') matchParts.push(fit > 0 ? `适合应对${enemyLabels[enemy]}` : fit < 0 ? `对${enemyLabels[enemy]}需谨慎` : `按${enemyLabels[enemy]}考虑`);
      matchParts.push(raw.coverage === 'curated' ? `${c.name}专属机制路线` : '按英雄类型推演');
      const route = {
        ...raw,
        id:`${c.id}:${raw.id}`,
        title:raw.title,
        subtitle:raw.subtitle || '从英雄机制出发，验证一条不同的成型路线',
        risk:riskLabel[riskValue] || '中', riskValue,
        tags:raw.tags || [], items:routeItems, augments:(freeAugmentSlots ? routeAugments : matched).slice(0,3),
        why:raw.why || '', condition:(known ? '' : '该英雄的强化出现记录暂未收录，请先在游戏内核对候选可选性。') + (raw.condition || ''), weakness:raw.weakness || '',
        test:raw.test || '', steps:raw.steps || [],
        confidence:'机制推演', matchReason:matchParts.join(' · '),
        novelty:Number(raw.novelty) || ({1:35,2:65,3:85}[riskValue] || 65),
        coverage:raw.coverage,
        matchedAugments:matched,
        requiredAugments:required.map(id => augmentMap.get(id)),
        prerequisiteMet,
        prerequisiteMode,
        prerequisiteStatus:!known ? 'unverified' : required.length ? prerequisiteMet ? 'ready' : 'waiting' : 'none',
        prerequisiteLabel:required.length ? (prerequisiteMode === 'all' ? '需同时拥有：' : '先取得：') + required.map(id => augmentMap.get(id).name).join(prerequisiteMode === 'all' ? ' + ' : ' / ') : '',
        freeAugmentSlots,
        augmentNote:freeAugmentSlots ? raw.augmentNote || '候选强化按适配关系展示，不保证本局必出，也不要求全部取得。' : '本局强化已满，只调整装备与打法，不追加新强化。',
        availabilityVerified:!!known,
        availabilityNote:known ? '候选强化已与该英雄在本版本的出现记录交叉核对；出现记录不保证本局必出。' : '缺少该英雄的强化详情，候选可选性仍需在游戏内核对。',
        source:c.source,
        sources:raw.sources || creative.sources || [metadata.source],
        enemyFit:raw.enemyFit || {},
        score,
      };
      if (ownedIds.size && !matched.length) route.matchReason += ' · 暂无已有强化的直接联动';
      candidates.push(route);
    }
    candidates.sort((a,b) => b.score-a.score || a.title.localeCompare(b.title,'zh-CN'));
    if (!candidates.length) return [];
    // Rotate only through the ranked hypotheses; never manufacture randomness.
    const start = Math.abs(Math.trunc(Number(offset) || 0)) % candidates.length;
    return [...candidates.slice(start), ...candidates.slice(0,start)].slice(0,3).map(({score,...route}) => route);
  }

  return {
    metadata, champions, items, augments,
    getChampion, searchChampions, getMeta, getAugments, recommend,
    getItem:id => itemMap.get(String(id)) || null,
    getAugment:id => augmentMap.get(String(id)) || null,
  };
}
