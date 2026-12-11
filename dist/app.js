import { loadEngine } from './engine.js?v=20261211-combo1';

const ICONS = {
  flask:'M9 3h6M10 3v7l-5.7 9.3A1.8 1.8 0 0 0 5.8 22h12.4a1.8 1.8 0 0 0 1.5-2.7L14 10V3M8 15h8M9 18h.01M14 19h.01',
  notebook:'M5 3h13a2 2 0 0 1 2 2v15a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 3v18M11 8h5M11 12h5M11 16h3',
  search:'m21 21-4.4-4.4M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Z',
  sparkles:'m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3ZM20 2v4M18 4h4',
  dice:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7.5 7.5h.01M16.5 7.5h.01M12 12h.01M7.5 16.5h.01M16.5 16.5h.01',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  sliders:'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-3M20 14V3M1 10h6M9 12h6M17 18h6',
  'chevron-down':'m6 9 6 6 6-6',
  plus:'M12 5v14M5 12h14',
  x:'m6 6 12 12M18 6 6 18',
  check:'m5 12 4 4L19 6',
  info:'M12 8h.01M12 11v6M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  alert:'m10.3 3.8-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.2l-8-14a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01',
  shuffle:'m18 14 4 4-4 4M18 2l4 4-4 4M2 18h3c4 0 8-12 12-12h5M2 6h3c1.5 0 3 1.5 4.5 3.5M14 15c1 2 2 3 3 3h5',
  external:'M15 3h6v6M10 14 21 3M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5',
  chart:'M3 3v18h18M7 16v-5M12 16V7M17 16v-3',
  bookmark:'M6 3h12a1 1 0 0 1 1 1v18l-7-4-7 4V4a1 1 0 0 1 1-1Z',
  bolt:'m13 2-9 12h7l-1 8 10-13h-7l1-7Z',
  target:'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9M17 3h4v4',
  shield:'M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4Zm-4 9 3 3 5-6',
  fire:'M12 3c0 5-7 6-7 12a7 7 0 0 0 14 0c0-3-2-5-4-6 0 3-3 4-3 4s-3-3 0-10Z',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  link:'m10 13 4-4M8 16l-1 1a4.2 4.2 0 0 1-6-6l4-4a4.2 4.2 0 0 1 6 0M16 8l1-1a4.2 4.2 0 0 1 6 6l-4 4a4.2 4.2 0 0 1-6 0',
  download:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
  upload:'M12 16V4m-5 5 5-5 5 5M3 16v5h18v-5',
  monitor:'M3 3h18v14H3zM12 17v4M8 21h8',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  pen:'m15 5 4 4M3 21l4-1L21 6a2.8 2.8 0 0 0-4-4L3 16v5Z',
  layers:'m12 3 10 6-10 6L2 9l10-6ZM2 14l10 6 10-6',
  clock:'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'
};
const $ = (q, root=document) => root.querySelector(q);
const $$ = (q, root=document) => [...root.querySelectorAll(q)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = n => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]||ICONS.sparkles}"></path></svg>`;
const safeUrl = (v, fallback='#') => typeof v==='string' && /^(https:\/\/|\.\/|\/?assets\/)/.test(v) ? esc(v.startsWith('/assets/') ? '.'+v : v) : fallback;
const image = (item,cls='',extra='') => `<img src="${safeUrl(item?.image,'./favicon.svg')}" alt="${esc(item?.name||'')}" class="${cls}" loading="lazy" ${extra}>`;
const pct = v => typeof v==='number'&&Number.isFinite(v) ? `${v.toFixed(1)}%` : '—';
const count = v => typeof v==='number'&&Number.isFinite(v) ? (v>=10000 ? `${(v/10000).toFixed(v>=1000000?0:1)}万` : new Intl.NumberFormat('zh-CN').format(Math.round(v))) : '—';
const roleNames = {Mage:'法师',Support:'辅助',Marksman:'射手',Fighter:'战士',Tank:'坦克',Assassin:'刺客'};
const riskNames = {balanced:'稳健变招',creative:'创意优先',wild:'极限脑洞'};
const riskHints = {balanced:'保留熟悉的核心，用一处机制联动拓宽玩法。',creative:'放大英雄的另一面，寻找有条件成立的新路线。',wild:'接受更苛刻的成型条件，试探机制能走多远。'};
const enemyNames = {balanced:'均衡阵容',tank:'多前排',burst:'高爆发',poke:'长手消耗'};
const tierName = a => ({1:'白银',2:'黄金',3:'棱彩',silver:'白银',gold:'黄金',prismatic:'棱彩',Silver:'白银',Gold:'黄金',Prismatic:'棱彩'}[a?.tier] || a?.tier || '强化');
const tierClass = a => ({1:'silver',2:'gold',3:'prismatic',白银:'silver',黄金:'gold',棱彩:'prismatic',Silver:'silver',Gold:'gold',Prismatic:'prismatic'}[a?.tier] || a?.tier || 'prismatic');
const STORAGE_KEY='hexlab.experiments.v1';
let engine;
let searchMatches=[];
let searchIndex=-1;
let toastTimer;
let augmentDraft=[];
let augmentCatalogMode=false;
let activeHeroRole='all';
let journalFilter='all';
let detailRoute=null;
let detailChampion=null;
let detailContext=null;
let detailPatch=null;
let detailEntryId=null;
let recordId=null;
const state={hero:'teemo',risk:'creative',enemy:'balanced',owned:[],offset:0,routes:[],view:'lab'};
let journal=[];
let storageAvailable=true;

function hydrateIcons(root=document){$$('[data-icon]',root).forEach(el=>el.innerHTML=icon(el.dataset.icon));}
hydrateIcons();

function notify(message, action){
  const box=$('#toast');
  clearTimeout(toastTimer);
  box.innerHTML=`${icon('check')}<span>${esc(message)}</span>${action?`<button id="toastAction">${esc(action.label)}</button>`:''}`;
  box.hidden=false;
  if(action) $('#toastAction').onclick=()=>{box.hidden=true;action.run();};
  toastTimer=setTimeout(()=>box.hidden=true,action?8000:3600);
}

function readJournal(){
  try{const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');journal=Array.isArray(raw)?raw.filter(validEntry).slice(0,500):[];}catch{journal=[];storageAvailable=false;}
  updateCount();
}
function validEntry(e){
  const validParts = parts => Array.isArray(parts)&&parts.length<=16&&parts.every(a=>a&&typeof a.name==='string'&&a.name.length<=200&&['string','number'].includes(typeof a.id)&&(a.tier===undefined||['string','number'].includes(typeof a.tier))&&['description','image','source'].every(k=>a[k]===undefined||typeof a[k]==='string'));
  if(e?.route){
    const r=e.route;
    if(r.matchedAugments!==undefined&&!validParts(r.matchedAugments))return false;
    if(r.nextAugments!==undefined&&(!Array.isArray(r.nextAugments)||r.nextAugments.length>2||!r.nextAugments.every(n=>n&&validParts([n.augment])&&typeof n.reason==='string'&&n.reason.length<=4000)))return false;
    if(r.model!==undefined){
      const m=r.model;
      if(!m||typeof m!=='object'||Array.isArray(m))return false;
      if(!Array.isArray(m.activatedMechanisms)||m.activatedMechanisms.length>30||!m.activatedMechanisms.every(x=>x&&typeof x.label==='string'&&x.label.length<=4000))return false;
      if(!Array.isArray(m.evidence)||m.evidence.length>4||!m.evidence.every(x=>x&&typeof x==='object'))return false;
      if(!Array.isArray(m.uncertainty)||m.uncertainty.length>20||!m.uncertainty.every(x=>typeof x==='string'&&x.length<=4000))return false;
    }
  }
  return !!(e&&typeof e==='object'&&typeof e.id==='string'&&e.id.length<=160&&typeof e.championId==='string'&&typeof e.championName==='string'&&typeof e.patch==='string'&&typeof e.savedAt==='string'&&Number.isFinite(Date.parse(e.savedAt))&&e.route&&typeof e.route.id==='string'&&typeof e.route.title==='string'&&e.route.title.length<=200&&validParts(e.route.items)&&validParts(e.route.augments)&&(!e.route.requiredAugments||validParts(e.route.requiredAugments))&&['subtitle','why','condition','weakness','test','matchReason','prerequisiteLabel','coverage','risk','augmentNote'].every(k=>e.route[k]===undefined||typeof e.route[k]==='string')&&(!e.route.steps||(Array.isArray(e.route.steps)&&e.route.steps.every(s=>typeof s==='string')))&&(!e.context||(typeof e.context==='object'&&['balanced','creative','wild'].includes(e.context.risk)&&['balanced','tank','burst','poke'].includes(e.context.enemy)&&Array.isArray(e.context.owned)&&e.context.owned.length<=4&&e.context.owned.every(id=>typeof id==='string')))&&(!e.result||(Number.isInteger(e.result.games)&&Number.isInteger(e.result.wins)&&e.result.games>=0&&e.result.games<=100000&&e.result.wins>=0&&e.result.wins<=e.result.games&&typeof e.result.notes==='string'&&e.result.notes.length<=5000&&['unknown','yes','partial','no'].includes(e.result.trigger))));
}
function persistJournal(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(journal));storageAvailable=true;return true;}catch{storageAvailable=false;notify('浏览器未能保存，请立即导出备份。');return false;}
}
function updateCount(){ $('#savedCount').textContent=journal.length; }
function hash(text){let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return (h>>>0).toString(36);}
function routeKey(route,hero=state.hero,context=state){return `hxl-${hash([hero,engine.metadata.patch,route.id,...(route.items||[]).map(a=>a.id),...(route.augments||[]).map(a=>a.id),context.enemy,...(context.owned||[])].join('|'))}`;}
function isSaved(route,hero=state.hero,context=state){return journal.some(e=>e.id===routeKey(route,hero,context));}

function urlState(){
  const params=new URLSearchParams(location.hash.replace(/^#/,''));
  if(params.get('hero')) state.hero=params.get('hero');
  if(Object.hasOwn(riskNames,params.get('risk'))) state.risk=params.get('risk');
  if(Object.hasOwn(enemyNames,params.get('enemy'))) state.enemy=params.get('enemy');
  if(params.get('aug')) state.owned=params.get('aug').split(',').slice(0,4);
  if(params.get('view')==='journal') state.view='journal';
}
function syncUrl(){
  const p=new URLSearchParams({hero:state.hero,risk:state.risk,enemy:state.enemy});
  if(state.owned.length)p.set('aug',state.owned.join(','));
  if(state.view==='journal')p.set('view','journal');
  try{history.replaceState(null,'',`${location.pathname}${location.search}#${p}`);}catch{}
}
function currentChampion(){return engine.getChampion(state.hero);}
function availableAugments(){
  const observed=engine.getAugments(state.hero);
  if(augmentCatalogMode||!observed.length)return [...engine.augments];
  const ids=new Set(observed.map(a=>String(a.id)));
  return [...observed,...engine.augments.filter(a=>state.owned.includes(String(a.id))&&!ids.has(String(a.id)))];
}
function getAugment(id){return engine.augments.find(a=>String(a.id)===String(id));}
function showView(view){
  if(!engine)return;
  state.view=view;
  $('#labView').hidden=view!=='lab';$('#journalView').hidden=view!=='journal';
  $$('[data-nav]').forEach(b=>{b.classList.toggle('active',b.dataset.nav===view);b.setAttribute('aria-current',b.dataset.nav===view?'page':'false');});
  if(view==='journal')renderJournal();
  syncUrl();
}

function renderHero(){
  const c=currentChampion();const meta=engine.getMeta(c.id)||{};const build=meta.builds?.[0];const reference=meta.referenceBuild;
  const splash=['teemo','ashe','lulu','chogath','soraka','malphite','ahri','yasuo'].includes(c.id)?`./assets/splashes/${c.id}.jpg`:(c.splash||c.image);
  const roles=(c.roles||[]).map(r=>roleNames[r]||r).join(' / ');
  $('#heroPanel').innerHTML=`
    <div class="champion-visual"><span class="image-fallback">${esc(c.name.slice(0,1))}</span><img class="champion-backdrop" src="${safeUrl(splash,'./favicon.svg')}" alt="" data-fallback="${safeUrl(c.image,'./favicon.svg')}" fetchpriority="high"><span class="hero-stamp">YOUR CHAMPION</span>${image(c,'hero-avatar','fetchpriority="high"')}<div class="hero-name-wrap"><span class="hero-title">${esc(c.title)}</span><h2>${esc(c.name)}</h2><span class="hero-role-label">${esc(roles)}</span></div></div>
    <div class="hero-core"><div class="hero-stats"><div class="hero-stat"><span>英雄胜率</span><strong>${pct(c.winRate)}</strong></div><div class="hero-stat"><span>选取率</span><strong class="pick-rate">${pct(c.pickRate)}</strong></div><div class="hero-stat"><span>梯队</span><strong class="tier-mark">${esc(c.tier||'—')}</strong></div></div>
    <div class="sample-meta"><span>${count(c.games)} 场英雄样本</span><span>全分段 · ${esc(engine.metadata.patch)}</span></div>
    <div class="meta-heading"><h3>${icon('chart')}版本 META</h3><span>统计基线</span></div>
    ${build?`<p class="meta-subtitle">常见成型三件套</p><div class="meta-items">${build.items.slice(0,3).map(itemTile).join('')}</div><p class="meta-build-stat"><strong>${pct(build.winRate)}</strong> 成型胜率 · ${count(build.games)} 场<br>${esc(build.label||'按组合样本量排序')}</p>`:reference?`<p class="meta-subtitle">${esc(reference.label)}</p><div class="meta-items">${reference.items.map(itemTile).join('')}</div><p class="meta-build-stat meta-missing"><strong>统计明细待补齐</strong><br>以上按英雄属性推演，不是统计 Meta，不附胜率。</p>`:`<p class="meta-build-stat">出装详情暂未收录<br>可查看原站当期完整数据。</p>`}
    <p class="meta-subtitle">该英雄的强势强化</p><div class="meta-augments">${(meta.augments||[]).slice(0,3).map(a=>`<button class="meta-augment" data-augment-info="${esc(a.id)}" title="查看强化描述">${image(a)}<span class="meta-augment-name">${esc(a.name)}<span class="meta-augment-caption">${count(a.games)} 场 · ${esc(tierName(a))}</span></span><strong>${pct(a.winRate)}</strong></button>`).join('')||'<p class="meta-build-stat">强化详情暂缺，请参考原站。</p>'}</div>
    <a class="meta-source-link" href="${safeUrl(c.source,'https://aramkit.cn/zh-CN/champions')}" target="_blank" rel="noopener noreferrer">在 ARAMKit 查看完整数据${icon('external')}</a>
    <p class="meta-disclaimer">成型出装与强化胜率是条件统计，不等同于整条路线的胜率。</p></div>`;
  $('#heroSearch').placeholder=`当前：${c.name} · 搜索英雄、称号、拼音…`;
}
function itemTile(item){return `<div class="item-tile" title="${esc(item.name)}${item.description?'：'+esc(item.description):''}">${image(item)}<span>${esc(item.name)}</span></div>`;}
function augmentTile(a,owned=state.owned){return `<button class="route-augment" data-tier="${esc(tierClass(a))}" data-augment-info="${esc(a.id)}" title="查看 ${esc(a.name)} 的效果">${image(a)}<span>${esc(a.name)}</span>${owned.map(String).includes(String(a.id))?'<span class="owned-indicator">已拿</span>':''}</button>`;}

function prerequisiteHTML(route){
  if(route.availabilityVerified===false)return `<div class="route-prerequisite unverified">${icon('info')}<span>${isModelRoute(route)?'按你确认的已拿强化推演，统计明细待补齐':'强化池暂缺，先核对可选性'}</span></div>`;
  const required=route.requiredAugments||[];
  if(!required.length)return '';
  const ready=route.prerequisiteMet===true;
  const mode=required.length>1?(route.prerequisiteMode==='all'?'（需同时获得）':'（取得其一）'):'';
  const label=ready?'启动强化已就绪':`先拿 ${required.map(a=>a.name).join(' / ')}${mode}`;
  return `<div class="route-prerequisite ${ready?'ready':'waiting'}">${icon(ready?'check':'target')}<span>${esc(label)}</span></div>`;
}

function renderControls(){
  $$('[data-risk]').forEach(b=>{const on=b.dataset.risk===state.risk;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
  $$('[data-enemy]').forEach(b=>{const on=b.dataset.enemy===state.enemy;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
  $('#riskHint').textContent=riskHints[state.risk];
  $('#ownedAugments').innerHTML=state.owned.map(id=>getAugment(id)).filter(Boolean).map(a=>`<span class="owned-chip">${image(a)}${esc(a.name)}<button data-remove-owned="${esc(a.id)}" aria-label="移除 ${esc(a.name)}">${icon('x')}</button></span>`).join('')+`<button class="add-augment" id="addAugment">${icon('plus')}${state.owned.length?'调整强化':'添加已获得的强化'}</button>`;
}
function isModelRoute(route){return route.coverage==='model'&&route.model&&typeof route.model==='object';}
function nextAugmentsHTML(route,owned=state.owned){
  if(!isModelRoute(route))return '';
  const next=Array.isArray(route.nextAugments)?route.nextAugments:[];
  return `<div class="model-next"><h4>${icon('layers')}后续强化备选</h4>${next.length?`<p>下次出现时择一考虑，不是当前已激活条件。</p>${next.map(n=>`<div class="model-next-option">${augmentTile(n.augment,owned)}<p>${esc(n.reason)}</p></div>`).join('')}`:`<p>${route.freeAugmentSlots===0?'强化槽位已满，接下来调整装备与打法。':'当前没有足够依据给出后续强化备选，先围绕已拿强化出装。'}</p>`}</div>`;
}
function modelDetailsHTML(route){
  if(!isModelRoute(route))return '';
  const m=route.model;
  const mechanisms=Array.isArray(m.activatedMechanisms)?m.activatedMechanisms:[];
  const evidence=Array.isArray(m.evidence)?m.evidence.filter(e=>e.sampleCount>0):[];
  const limits=Array.isArray(m.uncertainty)?m.uncertainty:[];
  return `<section class="detail-section model-details"><h3>${icon('sliders')}这次推演用了什么依据</h3>${mechanisms.length?`<ul>${mechanisms.map(x=>`<li>${esc(x.label)}</li>`).join('')}</ul>`:'<p>已拿强化的特殊机制尚未完整建模，当前建议主要参考英雄属性与可用统计。</p>'}<p>${evidence.length?`参考了 ${evidence.length} 项已拿强化的单项统计，并对样本量做平滑。`:'本地缺少已拿强化的英雄统计，当前建议以机制推演为主。'}这些单项数据没有被当成组合胜率。</p>${limits.length?`<ul class="model-limits">${limits.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}<p>当前模型会比较不同装备组合的属性适配、已拿强化联动与阵容需求。权重尚未用完整对局训练，也不模拟实战伤害。</p></section>`;
}
function renderRoutes(){
  state.routes=engine.recommend(state.hero,{risk:state.risk,enemy:state.enemy,owned:[...state.owned],offset:state.offset})||[];
  const modeled=state.routes.some(isModelRoute);
  $('#resultsTitle').textContent=modeled?'已拿海克斯 · Combo 推荐':'你的创意路线';
  $('#routeCount').textContent=state.routes.length;
  $('#conditionSummary').innerHTML=`<strong>${esc(currentChampion().name)}</strong><span class="summary-dot">/</span><span>${riskNames[state.risk]}</span><span class="summary-dot">/</span><span>${enemyNames[state.enemy]}</span>${state.owned.length?`<span class="summary-dot">/</span><strong>根据 ${state.owned.length} 个已拿强化${modeled?'计算':'匹配'}</strong>`:''}<span class="summary-dot">·</span><span>机制推演，待实测</span>`;
  $('#inferenceNotice').innerHTML=modeled?'<strong>围绕已经拿到的，规划下一步。</strong>装备组合按当前强化重新计算；后续海克斯仅为备选。请结合你已经购买的装备和游戏内效果调整，模型不提供组合胜率。':'<strong>脑洞是起点，实战才有答案。</strong>路线基于英雄机制与强化条件推演，尚无组合实测胜率。先核对强化触发，再用同一版本的对局记录验证。';
  const colors=['purple','green','orange'];
  $('#routes').innerHTML=state.routes.length?state.routes.map((r,i)=>{
    const saved=isSaved(r);
    const model=isModelRoute(r);
    return `<article class="route-card" data-color="${colors[i%3]}" data-model="${model}"><div class="route-main"><div class="route-card-top"><span class="route-category">${icon(i===0?'sparkles':i===1?'layers':'bolt')}${model?'条件组合推演':r.coverage==='curated'?'英雄专属实验':'机制适配实验'}</span><span class="risk-badge">${esc(r.risk||'中')}风险</span></div><h3>${esc(r.title)}</h3><p class="route-subtitle">${esc(r.subtitle||r.why)}</p><div class="route-tags">${(r.tags||[]).slice(0,3).map(t=>`<span>${esc(t)}</span>`).join('')}</div>${prerequisiteHTML(r)}<div class="route-label augments-label">${model?'围绕已拿强化':'海克斯方向'}<span class="label-note">${model?'本局已确认':'按实际出现选择'}</span></div><div class="route-augments">${(model?r.matchedAugments||r.augments:r.augments||[]).slice(0,model?4:2).map(a=>augmentTile(a)).join('')||`<span class="field-hint">${esc(r.augmentNote||'当前条件下暂无可核对的强化')}</span>`}</div><div class="route-label items-label">${model?'接下来的装备方向':'核心装备'}</div><div class="route-items">${(r.items||[]).slice(0,3).map(itemTile).join('')}</div><div class="route-reason"><h4>${icon('target')}${model?'为什么这样搭':'成立的关键'}</h4><p>${esc(model?r.why:r.condition||r.why)}</p></div>${nextAugmentsHTML(r)}</div><div class="route-actions"><button class="route-detail-button" data-detail="${i}">${model?'查看推演依据':'查看搭配思路'}</button><button class="bookmark-button ${saved?'saved':''}" data-save="${i}" aria-label="${saved?'已收藏':'收藏'} ${esc(r.title)}" title="${saved?'已在实验记录中':'收藏到实验记录'}">${icon(saved?'check':'bookmark')}</button></div></article>`;
  }).join(''):`<div class="empty-routes"><h3>这组条件还没有合适的路线</h3><p>试着放宽探索强度，或调整已有海克斯。</p><button id="resetConstraints" class="secondary-button">重置实验条件</button></div>`;
  syncUrl();
}
function chooseHero(id){
  const c=engine.getChampion(id);if(!c)return;
  state.hero=c.id;state.owned=[];state.offset=0;augmentCatalogMode=false;
  $('#heroSearch').value='';hideSearch();
  renderHero();renderControls();renderRoutes();
  if($('#heroDialog').open)$('#heroDialog').close();
  if(state.view!=='lab')showView('lab');
}

function renderSearch(){
  const query=$('#heroSearch').value.trim();searchMatches=engine.searchChampions(query).slice(0,9);searchIndex=-1;
  $('#searchResults').innerHTML=`<div class="search-caption">${query?'匹配英雄':'选择英雄，开始实验'}</div>`+(searchMatches.length?searchMatches.map((c,i)=>`<button class="search-option" id="hero-option-${i}" role="option" aria-selected="false" data-search-hero="${esc(c.id)}">${image(c)}<span><strong>${esc(c.name)}</strong><small>${esc(c.title)}</small></span><span class="option-stat">${pct(c.winRate)}</span></button>`).join(''):'<div class="no-results">没有找到这位英雄，试试中文名、拼音或英文名。</div>');
  $('#searchResults').hidden=false;$('#heroSearch').setAttribute('aria-expanded','true');
}
function hideSearch(){ $('#searchResults').hidden=true;$('#heroSearch').setAttribute('aria-expanded','false');$('#heroSearch').removeAttribute('aria-activedescendant');searchIndex=-1; }
function openHeroes(){
  activeHeroRole='all';$('#heroModalSearch').value='';renderHeroGrid();
  $('#heroDialog').showModal();$('#heroModalSearch').focus();
}
function renderHeroGrid(){
  const q=$('#heroModalSearch').value.toLowerCase().trim();
  $('#roleFilters').innerHTML=[['all','全部'],...Object.entries(roleNames)].map(([id,name])=>`<button data-role="${id}" class="${id===activeHeroRole?'selected':''}" aria-pressed="${id===activeHeroRole}">${name}</button>`).join('');
  const list=engine.champions.filter(c=>(activeHeroRole==='all'||c.roles.includes(activeHeroRole)||c.roles.includes(roleNames[activeHeroRole]))&&(!q||[c.name,c.title,c.id,...(c.aliases||[])].join(' ').toLowerCase().includes(q)));
  $('#heroGrid').innerHTML=list.map(c=>`<button data-grid-hero="${esc(c.id)}" title="${esc(c.title)} ${esc(c.name)}">${image(c)}<span>${esc(c.name)}</span><small>${pct(c.winRate)} · ${esc(c.tier||'—')}</small></button>`).join('')||'<div class="no-results" style="grid-column:1/-1">没有找到符合条件的英雄。</div>';
}

function openAugments(){augmentDraft=[...state.owned];augmentCatalogMode=!engine.getMeta(state.hero).available;$('#augmentSearch').value='';renderAugmentList();$('#augmentDialog').showModal();$('#augmentSearch').focus();}
function renderAugmentList(){
  const q=$('#augmentSearch').value.toLowerCase().trim();
  const list=availableAugments().filter(a=>!q||`${a.name} ${a.description||''}`.toLowerCase().includes(q));
  const hasPool=engine.getMeta(state.hero).available;
  $('#augmentPoolNote').textContent=hasPool&&!augmentCatalogMode?'优先显示该英雄已收录的强化。请只选择本局实际拿到的，最多 4 个。':'正在显示完整强化目录。统计未收录不等于本局不能出现，请按游戏内实际获得的强化选择。';
  $('#toggleAugmentCatalog').hidden=!hasPool;
  $('#toggleAugmentCatalog').textContent=augmentCatalogMode?'只看英雄已收录强化':'找不到？查看完整目录';
  list.sort((a,b)=>Number(augmentDraft.includes(String(b.id)))-Number(augmentDraft.includes(String(a.id))));
  $('#augmentList').innerHTML=list.map(a=>{const selected=augmentDraft.includes(String(a.id));return `<button class="augment-option ${selected?'selected':''}" data-toggle-augment="${esc(a.id)}" aria-pressed="${selected}">${image(a)}<div><strong>${esc(a.name)}</strong><span class="augment-tier">${esc(tierName(a))}</span><p>${esc(a.description||'效果请以游戏内当前版本说明为准。')}</p></div><span class="check-box">${icon('check')}</span></button>`;}).join('')||'<p class="no-results">该英雄的已收录强化中没有匹配结果。<br>若详情暂缺，请先在原站核对强化池。</p>';
  $('#augmentSelectedCount').textContent=`已选 ${augmentDraft.length} / 4`;
}
function toggleAugment(id){
  if(augmentDraft.includes(id))augmentDraft=augmentDraft.filter(x=>x!==id);
  else if(augmentDraft.length<4)augmentDraft.push(id);else{notify('最多选择 4 个已获得的海克斯。');return;}
  const scroll=$('#augmentList').scrollTop;renderAugmentList();$('#augmentList').scrollTop=scroll;
}

function openDetail(route,hero=currentChampion(),context={risk:state.risk,enemy:state.enemy,owned:[...state.owned]},record=null){
  detailRoute=route;detailChampion=hero;detailContext=context;detailPatch=record?.patch||String(engine.metadata.patch);detailEntryId=record?.id||null;
  const saved=!!record||isSaved(route,hero.id,context);
  const model=isModelRoute(route);
  $('#detailDialog').innerHTML=`<div class="modal-header detail-title-row"><div><div class="eyebrow">${model?'CONDITIONAL COMBO':route.coverage==='curated'?'CHAMPION EXPERIMENT':'MECHANISM EXPERIMENT'}</div><h2>${esc(route.title)}</h2></div><button class="icon-button" data-close aria-label="关闭搭配详情">${icon('x')}</button></div><div class="detail-hero-line">${image(hero)}<span>${esc(hero.name)} · 数据 ${esc(detailPatch)}</span><span>· ${enemyNames[context.enemy]||'均衡阵容'}</span><span class="detail-status">机制推演 · 未有组合实测</span></div><p class="detail-subtitle">${esc(route.subtitle||'由当前版本英雄与海克斯机制推导的测试路线。')}</p><div class="detail-parts"><div><h3>${model?'已拿海克斯 · 当前条件':'候选海克斯 · 以实际出现为准'}</h3><div class="route-augments">${(model?route.matchedAugments||route.augments:route.augments||[]).map(a=>augmentTile(a,context.owned||[])).join('')}</div></div><div><h3>核心装备 · 按对局调整</h3><div class="route-items">${(route.items||[]).map(itemTile).join('')}</div></div></div>
  <section class="detail-section"><h3>${icon('sparkles')}这条路为什么值得试</h3><p>${esc(route.why||route.subtitle)}</p>${route.matchReason?`<p style="margin-top:8px;color:#c3d4b2">${esc(route.matchReason)}</p>`:''}</section>
  <section class="detail-section"><h3>${icon('target')}成立条件</h3>${prerequisiteHTML(route)}<p>${esc(route.condition||'先确认核心强化能够触发，再投入对应装备。')}</p></section>
  ${route.steps?.length?`<section class="detail-section"><h3>${icon('layers')}实战怎么走</h3><ol>${route.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></section>`:''}
  <section class="detail-section warning"><h3>${icon('alert')}最可能在哪里失效</h3><p>${esc(route.weakness||'缺少核心强化或无法安全持续输出时，回到常规出装。')}</p></section>
  <section class="detail-section"><h3>${icon('notebook')}这一局，重点验证什么</h3><p>${esc(route.test||'记录核心触发是否出现、有效输出时间，以及关键机制带来的收益。')}</p></section>
  ${nextAugmentsHTML(route,context.owned||[])}${modelDetailsHTML(route)}
  <p class="detail-method">${detailPatch!==String(engine.metadata.patch)?`此收藏来自 ${esc(detailPatch)} 版本，当前网站使用 ${esc(engine.metadata.patch)} 数据；旧方案保留原内容，需重新验证版本变化。`:''}${model?'此路线由条件评分模型搜索装备组合产生。':route.coverage==='curated'?'此路线经过英雄专属机制筛选。':'此路线按英雄类型与可用强化匹配，属于通用机制推演。'}风险与探索强度不是胜率预测。装备及强化统计来源：<a href="${safeUrl(hero.source,'https://aramkit.cn/zh-CN')}" target="_blank" rel="noopener noreferrer">ARAMKit</a>。后续候选不代表本局一定会出现。</p>
  <div class="detail-bottom"><button id="copyRoute" class="text-button">${icon('copy')}复制搭配文字</button><div><button id="shareRoute" class="secondary-button">${icon('link')}复制当前条件链接</button><button id="saveDetailRoute" class="primary-button">${icon(saved?'check':'bookmark')}${saved?'已加入实验':'加入我的实验'}</button></div></div>`;
  if(!$('#detailDialog').open)$('#detailDialog').showModal();
}
function saveRoute(route,hero=currentChampion(),context={risk:state.risk,enemy:state.enemy,owned:[...state.owned]}){
  const id=routeKey(route,hero.id,context);
  if(journal.some(e=>e.id===id)){notify('这条搭配已在「我的实验」中。');return;}
  if(journal.length>=500){notify('已达到 500 条记录，请先导出并整理旧记录。');return;}
  journal.unshift({id,championId:hero.id,championName:hero.name,image:hero.image,patch:String(engine.metadata.patch),savedAt:new Date().toISOString(),updatedAt:new Date().toISOString(),route:JSON.parse(JSON.stringify(route)),context:JSON.parse(JSON.stringify(context)),result:{games:0,wins:0,trigger:'unknown',notes:''}});
  const success=persistJournal();updateCount();renderRoutes();
  if(state.view==='journal')renderJournal();
  if(success)notify('已加入实验，实战后记下你的发现。');
  if($('#detailDialog').open){$('#saveDetailRoute').innerHTML=`${icon('check')}已加入实验`;}
}
async function copyText(text,success){
  try{await navigator.clipboard.writeText(text);notify(success);}catch{
    const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;top:-9999px';document.body.append(ta);ta.select();const ok=document.execCommand('copy');ta.remove();notify(ok?success:'复制未成功，请检查浏览器剪贴板权限。');
  }
}
function routeText(){
  const r=detailRoute;const model=isModelRoute(r);return `【海斗实验室】${detailChampion.name} · ${r.title}\n数据版本：${detailPatch}（机制推演，待实测）\n${model?'已拿海克斯':'海克斯候选'}：${(model?r.matchedAugments||r.augments:r.augments).map(a=>a.name).join(' / ')}${r.nextAugments?.length?`\n后续备选（未激活，择一考虑）：${r.nextAugments.map(n=>n.augment.name).join(' / ')}`:''}\n核心装备：${r.items.map(a=>a.name).join(' / ')}\n思路：${r.why}\n成立条件：${r.condition}\n风险：${r.weakness}\n验证重点：${r.test}\n统计来源：${detailChampion.source||'https://aramkit.cn/zh-CN'}`;
}
function showAugmentInfo(id){
  const a=getAugment(id);if(!a)return;
  const existing=$('#augmentInfoDialog');if(existing)existing.remove();
  const d=document.createElement('dialog');d.id='augmentInfoDialog';d.className='modal';d.style.maxWidth='480px';
  d.innerHTML=`<div class="modal-header"><div><div class="eyebrow">${esc(tierName(a))}海克斯</div><h2>${esc(a.name)}</h2></div><button class="icon-button" data-close aria-label="关闭强化说明">${icon('x')}</button></div><div style="display:flex;gap:18px;align-items:flex-start">${image(a,'','style="width:55px;height:55px;object-fit:contain;flex-shrink:0"')}<p style="font-size:14px;line-height:1.9;color:var(--muted)">${esc(a.description||'暂无完整效果说明，请在游戏内或原站核对。')}</p></div><p class="detail-method">以当前游戏内说明和实际触发为准；持续伤害、召唤物与物品伤害可能有独立触发限制。</p>${a.source?`<a class="meta-source-link" href="${safeUrl(a.source)}" target="_blank" rel="noopener noreferrer">在 ARAMKit 核对效果${icon('external')}</a>`:''}`;
  document.body.append(d);d.addEventListener('click',e=>{if(e.target===d)d.close();});d.showModal();
}

function showSources(){
  const m=engine.metadata;
  const detailCount=engine.champions.filter(c=>engine.getMeta(c.id)?.builds?.length).length;
  $('#sourceDialog').innerHTML=`<div class="modal-header"><div><div class="eyebrow">DATA & METHODOLOGY</div><h2>每一条建议，从哪里来。</h2></div><button class="icon-button" data-close aria-label="关闭数据说明">${icon('x')}</button></div><div class="source-facts"><div><strong>${engine.champions.length}</strong><span>英雄版本基线</span></div><div><strong>${detailCount}</strong><span>已收录出装详情</span></div><div><strong>${count(m.totalGames)}</strong><span>全站对局样本</span></div></div>
    <section class="source-block"><h3>版本与统计来源</h3><p>当前使用 <a href="https://aramkit.cn/zh-CN" target="_blank" rel="noopener noreferrer">ARAMKit</a> 的 <strong>${esc(m.patch)}</strong> 版本数据快照，数据更新于 <strong>${esc(m.updated)}</strong>，范围为全分段。Riot 官方更新说明采用 <strong>26.23</strong> 的编号。<a href="https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-26-23-notes/" target="_blank" rel="noopener noreferrer">查看官方补丁</a>。</p><p>此站保存的是已核对的版本快照，<strong>不会自动跟随新版本更新</strong>。版本变动后，请先在原站核对，不要把旧机制当成新版本结论。</p></section>
    <section class="source-block"><h3>Meta 基线怎么读</h3><p>英雄胜率、选取率、梯队、样本数均来自源站统计。常见三件套按成型样本量优先展示；强化展示使用该英雄的独立强化统计。出到三件装备本身就会筛选出一部分对局，因此成型胜率不能直接与英雄整体胜率比较，也不能解释为装备导致的提升。</p><p>${engine.champions.length-detailCount} 位英雄的出装详情暂未收录，页面保留真实英雄基线及原站链接，不补造缺失数据。</p></section>
    <section class="source-block"><h3>创意路线与 Combo 如何产生</h3><p>未选择已拿海克斯时，展示英雄专属实验和机制参考路线。选择后启用条件组合模型：按英雄属性、已拿强化与装备之间的联动评分，再搜索不同的三件装备组合。后续强化按单个候选加入后的适配变化推荐，不参与当前组合的已激活效果计算。</p><p>已收录的单强化胜率会按样本量做贝叶斯平滑，作为较弱的统计参考；它不能代表整套方案的胜率。当前特征与权重由人工定义，尚未用完整对局训练，也没有模拟英雄的精确伤害。</p><ul><li>已拿强化以你确认的对局情况为准，不因统计中缺少记录而丢弃。</li><li>后续备选来自该英雄已收录的强化记录，多个候选是备选方向，不代表需要同时拿齐；四个槽位已满时不再推荐新强化。</li><li>缺失详细 Meta 时，参考装备按英雄属性生成，明确标注无统计依据，不用其他版本的数据补填。</li><li>物品触发、持续伤害、召唤物及冷却限制，须以游戏内当前说明和实测为准。少量个人记录仅用于复盘，不宣称统计优势。</li></ul></section>
    <section class="source-block"><h3>你的实验记录</h3><p>收藏与实测记录保存在当前浏览器，支持 JSON 导入、导出。清除浏览器数据或切换设备后，需从备份导入恢复。记录可以修改和删除；不会自动获取游戏战绩。</p></section>
    <p class="source-footnote">独立的个人实验工具，与 ARAMKit 和 Riot Games 无隶属关系。统计数据署名来源 ARAMKit；英雄、装备与强化素材归 Riot Games 及其权利人所有。<a href="https://aramkit.cn/zh-CN/terms" target="_blank" rel="noopener noreferrer">ARAMKit 数据引用条款</a>。</p>`;
  $('#sourceDialog').showModal();
}

function renderJournal(){
  updateCount();const games=journal.reduce((s,e)=>s+(e.result?.games||0),0);const wins=journal.reduce((s,e)=>s+(e.result?.wins||0),0);const tested=journal.filter(e=>(e.result?.games||0)>0).length;
  $('#journalStats').innerHTML=[['收藏路线',journal.length,'保留每一份好奇'],['已实测路线',tested,`${journal.length-tested} 条等待开局`],['实测对局',games,'你手动记录的总场次'],['个人记录胜率',games?pct(wins/games*100):'—',games?`${wins} 胜 / ${games} 场 · 仅供个人复盘`:'记录实战结果后显示']].map(([label,v,sub])=>`<div class="journal-stat"><span>${label}</span><strong>${v}</strong><small>${esc(sub)}</small></div>`).join('');
  $$('[data-filter]').forEach(b=>{const on=b.dataset.filter===journalFilter;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on));});
  const list=journal.filter(e=>journalFilter==='all'||(journalFilter==='tested'?(e.result?.games||0)>0:!(e.result?.games||0)));
  $('#journalList').innerHTML=list.length?list.map(e=>{
    const tested=(e.result?.games||0)>0;const c=engine.getChampion(e.championId)||{name:e.championName||e.championId,image:e.image};
    return `<article class="journal-card"><div class="journal-card-header">${image(c)}<div><h3>${esc(e.route.title)}</h3><p>${esc(c.name)} · 数据 ${esc(e.patch)} · ${new Date(e.savedAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})}</p></div><span class="record-status ${tested?'':'planned'}">${tested?'已实测':'待测试'}</span><button class="icon-button" data-delete-entry="${esc(e.id)}" title="删除实验记录" aria-label="删除 ${esc(e.route.title)}">${icon('trash')}</button></div><div class="journal-composition">${e.route.items.slice(0,3).map(a=>image(a,'',`title="${esc(a.name)}"`)).join('')}<span class="composition-divider"></span>${e.route.augments.slice(0,3).map(a=>image(a,'augment-mini',`title="${esc(a.name)}"`)).join('')}</div><p class="journal-observation ${e.result?.notes?'':'empty'}">${esc(e.result?.notes||'还没有实战笔记。下一局，验证一下这条思路。')}</p>${tested?`<div class="journal-record-facts"><span><strong>${e.result.wins}</strong> 胜 / ${e.result.games} 场</span><span>机制触发：${{yes:'已验证',partial:'部分成立',no:'未成立',unknown:'未确认'}[e.result.trigger]||'未确认'}</span></div>`:''}<div class="journal-card-bottom"><button class="text-button" data-entry-detail="${esc(e.id)}">查看搭配思路</button><button class="secondary-button" data-edit-entry="${esc(e.id)}">${icon('pen')}${tested?'更新实测记录':'记录实验结果'}</button></div></article>`;
  }).join(''):`<div class="journal-empty"><span>${icon('flask')}</span><h3>${journalFilter==='all'?'你的第一个发现，从这里开始。':'这个分组还没有记录。'}</h3><p>${journalFilter==='all'?'在创意路线中点击收藏，把想试的搭配加入实验。':'收藏新路线，或为已有路线记下实战结果。'}</p><button class="primary-button" data-nav="lab">去找一条创意路线</button></div>`;
  if(!storageAvailable) $('.storage-note').textContent='浏览器存储不可用，请导出记录备份';
}
function editRecord(id){
  const e=journal.find(x=>x.id===id);if(!e)return;recordId=id;
  const r=e.result||{games:0,wins:0,trigger:'unknown',notes:''};
  $('#recordDialog').innerHTML=`<div class="modal-header"><div><div class="eyebrow">EXPERIMENT RESULTS</div><h2>这一局，有什么发现？</h2><p>${esc(e.championName)} · ${esc(e.route.title)} · 数据 ${esc(e.patch)}</p></div><button class="icon-button" data-close aria-label="关闭实验记录">${icon('x')}</button></div><form id="recordForm" class="record-form"><div class="record-form-columns"><div><label for="recordGames">累计实测场次</label><input id="recordGames" name="games" type="number" min="0" max="100000" step="1" required value="${r.games}"></div><div><label for="recordWins">其中获胜场次</label><input id="recordWins" name="wins" type="number" min="0" max="100000" step="1" required value="${r.wins}"></div></div><p class="form-help">填写此搭配在本版本的累计结果；保存会替换之前填写的总数。</p><div><label for="recordTrigger">关键机制真的触发了吗？</label><select id="recordTrigger" name="trigger">${[['unknown','还不确定'],['yes','已验证，符合预期'],['partial','部分成立，有触发限制'],['no','未成立，需要调整']].map(([v,t])=>`<option value="${v}" ${r.trigger===v?'selected':''}>${t}</option>`).join('')}</select></div><div><label for="recordNotes">实战观察</label><textarea id="recordNotes" name="notes" maxlength="5000" placeholder="例如：飞弹能够触发，但同一颗蘑菇的持续跳伤不会重复触发。对面三前排时收益明显…">${esc(r.notes||'')}</textarea><p class="form-help">建议记录已拿强化、对面阵容、触发频率，以及准备改动的一件装备。</p></div><p id="recordError" class="validation-error" hidden></p><div class="modal-footer"><button type="button" class="text-button" data-close>取消</button><button type="submit" class="primary-button">${icon('check')}保存实验记录</button></div></form>`;
  $('#recordDialog').showModal();
  $('#recordForm').addEventListener('submit',ev=>{
    ev.preventDefault();const games=Number($('#recordGames').value);const wins=Number($('#recordWins').value);
    if(!Number.isInteger(games)||!Number.isInteger(wins)||games<0||games>100000||wins<0||wins>games){$('#recordError').textContent='请填写有效的整数场次，获胜场次不能超过实测场次。';$('#recordError').hidden=false;return;}
    const entry=journal.find(x=>x.id===recordId);if(!entry)return;
    entry.result={games,wins,trigger:$('#recordTrigger').value,notes:$('#recordNotes').value.trim()};entry.updatedAt=new Date().toISOString();
    const ok=persistJournal();renderJournal();$('#recordDialog').close();if(ok)notify('实测记录已更新，下一次就有了对照。');
  });
}
function deleteEntry(id){
  const index=journal.findIndex(e=>e.id===id);if(index<0)return;const removed=journal.splice(index,1)[0];
  if(!persistJournal()){journal.splice(index,0,removed);renderJournal();renderRoutes();return;}
  renderJournal();renderRoutes();
  notify('实验记录已删除。',{label:'撤销',run:()=>{if(!journal.some(e=>e.id===id)){journal.splice(Math.min(index,journal.length),0,removed);if(!persistJournal())journal=journal.filter(e=>e.id!==id);renderJournal();renderRoutes();}}});
}
function exportJournal(){
  const payload={format:'hexlab-experiments',version:1,exportedAt:new Date().toISOString(),records:journal};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`hexlab-experiments-${new Date().toISOString().slice(0,10)}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify(`已导出 ${journal.length} 条实验记录。`);
}
async function importJournal(file){
  if(!file)return;
  if(file.size>20*1024*1024){notify('文件超过 20 MB，请选择海斗实验室导出的 JSON。');return;}
  try{
    const data=JSON.parse(await file.text());if(data.format!=='hexlab-experiments'||data.version!==1||!Array.isArray(data.records)||!data.records.every(validEntry))throw new Error('invalid');
    const byId=new Map(journal.map(e=>[e.id,e]));let added=0;let skipped=0;
    data.records.forEach(e=>{if(!byId.has(e.id)){if(byId.size<500){byId.set(e.id,e);added++;}else skipped++;}});
    journal=[...byId.values()].sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)));const ok=persistJournal();renderJournal();renderRoutes();if(ok)notify(`已导入 ${added} 条新记录${skipped?`，${skipped} 条超出容量未导入`:'；现有记录已保留'}。`);
  }catch{notify('无法读取这个文件，请选择海斗实验室导出的完整 JSON。');}
  $('#importFile').value='';
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button,a');if(!b)return;
  if(b.hasAttribute('data-close')){b.closest('dialog')?.close();return;}
  if(!engine)return;
  if(b.dataset.nav){e.preventDefault();showView(b.dataset.nav);window.scrollTo({top:0,behavior:'smooth'});return;}
  if(b.hasAttribute('data-open-journal')){showView('journal');window.scrollTo({top:0,behavior:'smooth'});return;}
  if(b.matches('.brand')){e.preventDefault();showView('lab');return;}
  if(b.dataset.hero){chooseHero(b.dataset.hero);return;}
  if(b.dataset.searchHero){chooseHero(b.dataset.searchHero);return;}
  if(b.dataset.gridHero){chooseHero(b.dataset.gridHero);return;}
  if(b.dataset.role){activeHeroRole=b.dataset.role;renderHeroGrid();return;}
  if(b.dataset.risk){state.risk=b.dataset.risk;state.offset=0;renderControls();renderRoutes();return;}
  if(b.dataset.enemy){state.enemy=b.dataset.enemy;state.offset=0;renderControls();renderRoutes();return;}
  if(b.hasAttribute('data-remove-owned')){state.owned=state.owned.filter(id=>id!==b.dataset.removeOwned);state.offset=0;renderControls();renderRoutes();return;}
  if(b.dataset.toggleAugment){toggleAugment(b.dataset.toggleAugment);return;}
  if(b.dataset.augmentInfo){showAugmentInfo(b.dataset.augmentInfo);return;}
  if(b.hasAttribute('data-detail')){openDetail(state.routes[Number(b.dataset.detail)]);return;}
  if(b.hasAttribute('data-save')){saveRoute(state.routes[Number(b.dataset.save)]);return;}
  if(b.dataset.filter){journalFilter=b.dataset.filter;renderJournal();return;}
  if(b.dataset.deleteEntry){deleteEntry(b.dataset.deleteEntry);return;}
  if(b.dataset.editEntry){editRecord(b.dataset.editEntry);return;}
  if(b.dataset.entryDetail){const entry=journal.find(x=>x.id===b.dataset.entryDetail);if(entry)openDetail(entry.route,engine.getChampion(entry.championId)||{id:entry.championId,name:entry.championName,image:entry.image},entry.context||{risk:'creative',enemy:'balanced',owned:[]},entry);return;}
  switch(b.id){
    case 'sourceButton':case 'footerSources':showSources();break;
    case 'toggleAugmentCatalog':augmentCatalogMode=!augmentCatalogMode;renderAugmentList();break;
    case 'allHeroes':openHeroes();break;
    case 'randomHero':chooseHero(engine.champions[Math.floor(Math.random()*engine.champions.length)].id);break;
    case 'addAugment':openAugments();break;
    case 'clearAugments':augmentDraft=[];renderAugmentList();break;
    case 'applyAugments':state.owned=[...augmentDraft];state.offset=0;renderControls();renderRoutes();$('#augmentDialog').close();notify(state.owned.length?'已根据已拿海克斯重新计算 Combo 路线。':'已恢复英雄创意路线。');break;
    case 'generateButton':state.offset=0;renderRoutes();notify(`已为 ${currentChampion().name} 生成 ${state.routes.length} 条测试路线。`);break;
    case 'rerollButton':{const before=state.routes.map(r=>r.id).join();state.offset++;renderRoutes();notify(before===state.routes.map(r=>r.id).join()?'当前条件下已展示全部适配路线，试试改变探索强度。':'已换一组适配当前条件的思路。');break;}
    case 'resetConstraints':state.risk='creative';state.enemy='balanced';state.owned=[];state.offset=0;renderControls();renderRoutes();break;
    case 'saveDetailRoute':if(detailEntryId&&journal.some(e=>e.id===detailEntryId)){notify('这条方案已保存在对应版本的实验记录中。');}else{saveRoute(detailRoute,detailChampion,detailContext);}break;
    case 'copyRoute':copyText(routeText(),'搭配思路已复制。');break;
    case 'shareRoute':{const p=new URLSearchParams({hero:detailChampion.id,risk:detailContext.risk||'creative',enemy:detailContext.enemy||'balanced'});if(detailContext.owned?.length)p.set('aug',detailContext.owned.join(','));copyText(`${location.origin}${location.pathname}#${p}`,'条件链接已复制；打开时使用网站当前版本数据。');break;}
    case 'exportButton':exportJournal();break;
    case 'importButton':$('#importFile').click();break;
  }
});
$('#heroSearch').addEventListener('input',()=>engine&&renderSearch());
$('#heroSearch').addEventListener('focus',()=>engine&&renderSearch());
$('#heroSearch').addEventListener('keydown',e=>{
  if(!engine)return;
  if(e.key==='Escape'){hideSearch();$('#heroSearch').blur();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();if($('#searchResults').hidden)renderSearch();if(!searchMatches.length)return;
    searchIndex=searchIndex<0?(e.key==='ArrowDown'?0:searchMatches.length-1):(searchIndex+(e.key==='ArrowDown'?1:-1)+searchMatches.length)%searchMatches.length;
    $$('.search-option').forEach((b,i)=>{b.classList.toggle('highlighted',i===searchIndex);b.setAttribute('aria-selected',String(i===searchIndex));});
    $('#heroSearch').setAttribute('aria-activedescendant',`hero-option-${searchIndex}`);$(`#hero-option-${searchIndex}`)?.scrollIntoView({block:'nearest'});
  }
  if(e.key==='Enter'&&searchMatches.length){e.preventDefault();chooseHero(searchMatches[Math.max(0,searchIndex)].id);$('#heroSearch').blur();}
});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!$('dialog[open]')){e.preventDefault();if(state.view!=='lab')showView('lab');$('#heroSearch').focus();}});
document.addEventListener('click',e=>{if(!e.target.closest('.hero-search-wrap'))hideSearch();});
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'){const img=e.target;if(img.dataset.fallback&&img.src!==new URL(img.dataset.fallback,location.href).href){img.src=img.dataset.fallback;delete img.dataset.fallback;}else if(!img.dataset.failed){img.dataset.failed='1';img.src='./favicon.svg';}else{img.classList.add('image-missing');}}},true);
$('#heroModalSearch').addEventListener('input',()=>engine&&renderHeroGrid());
$('#augmentSearch').addEventListener('input',()=>engine&&renderAugmentList());
$('#importFile').addEventListener('change',e=>importJournal(e.target.files[0]));
$('#retryButton').addEventListener('click',()=>location.reload());

async function init(){
  readJournal();urlState();
  try{
    engine=await loadEngine();
    if(!engine.champions?.length)throw new Error('英雄数据为空');
    if(!engine.getChampion(state.hero))state.hero=engine.getChampion('teemo')?'teemo':engine.champions[0].id;
    state.hero=engine.getChampion(state.hero).id;
    const valid=new Set(engine.augments.map(a=>String(a.id)));state.owned=[...new Set(state.owned.map(String).filter(id=>valid.has(id)))].slice(0,4);
    $('#versionLabel').textContent=engine.metadata.patch;$('#championCount').textContent=`${engine.champions.length} 英雄`;
    renderHero();renderControls();renderRoutes();
    $('#loadingState').hidden=true;$('#workspace').hidden=false;showView(state.view);
    document.title='海斗实验室 HEXLAB · 下一局，试点不一样的';
  }catch(e){console.error('Hexlab data failed',e);$('#loadingState').hidden=true;$('#errorState').hidden=false;$('#errorText').textContent='页面数据暂时无法读取，请检查网络后重新载入。';}
}
init();
