"""Prepare a compact, attributed ARAMKit snapshot; no live scraping at runtime."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'hexlab-research'
OUT = ROOT / 'dist' / 'data'
OUT.mkdir(parents=True, exist_ok=True)

def read(name):
    return json.loads((SOURCE / name).read_text())

def write(name, value):
    (OUT / name).write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')))

def plain(record):
    blocks = record.get('tooltip', {}).get('blocks', [])
    result = []
    for b in blocks:
        spans = b.get('spans', [])
        parts = []
        for n, span in enumerate(spans):
            if span.get('type') == 'text':
                parts.append(span.get('text', ''))
            elif span.get('type') == 'icon':
                label = span.get('label', '')
                following = ''.join(x.get('text', '') for x in spans[n+1:n+3])
                preceding = ''.join(parts)
                if label and not preceding.endswith(label) and label not in following[:len(label)+12]:
                    parts.append('（随等级）' if label == '等级' else label)
        s = ''.join(parts)
        if not s:
            continue
        # Standalone in-game counters are not a mechanic description. Never
        # discard a full paragraph merely because it also contains a counter.
        if re.fullmatch(r'[^。！？]{0,40}[：:]当前(?:对局数值|任务进度)(?:/[^。！？]*)?', s):
            continue
        s = re.sub(r'[（(]当前[：:][^）)]*(?:当前对局数值|当前任务进度)[^）)]*[）)]', '', s)
        s = s.replace('当前对局数值', '当局面板数值').replace('当前任务进度', '当局任务进度')
        s = s.replace('。。', '。')
        result.append(s)
    return '\n'.join(result)

def percent(x):
    return round(x * 100, 2) if x is not None else None

def statrow(x):
    return [str(x['id']), percent(x.get('winRate')), percent(x.get('pickRate')), x.get('sampleCount')]

def asset(kind, key, original):
    path = f'assets/{kind}/{key}.webp'
    return '/' + path if (ROOT / 'dist' / path).exists() else 'https://data.aramkit.cn/' + original

champion_source = read('champions.json')
rankings = {str(x['id']): x for x in read('champion-rankings.json')['rows']}
item_source = read('items.json')
augment_source = read('augments.json')
archetypes = read('archetypes.json')
aliases = read('search-aliases.json') if (SOURCE / 'search-aliases.json').exists() else {}
role_names = {'Mage': '法师', 'Marksman': '射手', 'Assassin': '刺客', 'Tank': '坦克', 'Support': '辅助', 'Fighter': '战士'}

champions = []
meta = {}
for key, c in champion_source.items():
    r = rankings.get(key, {})
    a = aliases.get(c['slug'], aliases.get(key, []))
    if isinstance(a, dict):
        a = a.get('aliases', []) + a.get('pinyin', [])
    if isinstance(a, str):
        a = [a]
    item = {
        'id': c['slug'], 'key': int(key), 'riotId': c.get('riotId'),
        'name': c['title'], 'title': c['name'],
        'aliases': list(dict.fromkeys([c['title'], c['name'], c['slug'], c.get('riotId', '')] + a)),
        'roles': [role_names.get(x, x) for x in c.get('roles', [])],
        'roleKeys': c.get('roles', []),
        'image': asset('champions', c['slug'], c['icon']),
        'splash': 'https://ddragon.leagueoflegends.com/cdn/img/champion/splash/' + c.get('riotId', c['slug']) + '_0.jpg',
        'winRate': percent(r.get('winRate')), 'pickRate': percent(r.get('pickRate')),
        'games': r.get('sampleCount'), 'tier': r.get('tier'), 'rank': r.get('rank'),
        'source': 'https://aramkit.cn/zh-CN/champions/' + c['slug'],
    }
    f = SOURCE / 'details' / (key + '.json')
    item['detailAvailable'] = f.exists()
    champions.append(item)
    if not f.exists():
        meta[c['slug']] = {'builds': [], 'augments': [], 'itemIds': [], 'available': False}
        continue
    d = json.loads(f.read_text())
    builds = []
    for archetype in d.get('builds', {}).get('filtered', {}).get('archetypes', []):
        for profile in archetype.get('profiles', []):
            ids = [str(x['id']) for x in profile.get('itemSet', [])]
            if len(ids) != 3 or any(i not in item_source for i in ids):
                continue
            routes = sorted(profile.get('routes', []), key=lambda x: x.get('sampleCount', 0), reverse=True)
            order = [str(x['id']) for x in routes[0].get('purchaseOrder', [])] if routes else ids
            builds.append({
                'items': order if set(order) == set(ids) else ids,
                'winRate': percent(profile.get('winRate')),
                'pickRate': percent(profile.get('pickRate')),
                'games': profile.get('sampleCount'),
                'label': archetypes.get(archetype['key'], {}).get('name', archetype['key']) + ' · 常见三件套',
                'archetype': archetype['key'],
                'pickRateScope': '该出装类型内的三件套占比',
            })
    builds.sort(key=lambda x: x['games'] or 0, reverse=True)
    unique_builds = []
    seen = set()
    for b in builds:
        sig = tuple(sorted(b['items']))
        if sig not in seen:
            unique_builds.append(b)
            seen.add(sig)
        if len(unique_builds) == 5:
            break
    augs = d.get('augments', {}).get('all', [])
    augs.sort(key=lambda x: x.get('rank', 9999))
    meta[c['slug']] = {
        'builds': unique_builds,
        'augments': [statrow(a) for a in augs if str(a['id']) in augment_source],
        'itemIds': [str(x['id']) for x in d.get('items', {}).get('unfiltered', {}).get('all', [])],
        'available': True,
        'skills': d.get('skills', [])[:1],
    }

champions.sort(key=lambda x: x['rank'] or 999)
items = [{
    'id': k, 'name': v['name'], 'image': asset('items', k, v['icon']),
    'description': plain(v), 'categories': v.get('categories', []),
    'purchasable': v.get('purchasable', False), 'acquisition': v.get('acquisition'),
    'isFinal': v.get('isFinal', False), 'requirements': v.get('requirements', {}),
    'source': 'https://aramkit.cn/zh-CN/items/' + k,
} for k, v in item_source.items()]
augments = [{
    'id': k, 'name': v['name'], 'image': asset('augments', k, v['icon']),
    'description': plain(v), 'tier': {'prismatic': '棱彩', 'gold': '黄金', 'silver': '白银'}.get(v['rarity'], v['rarity']),
    'rarity': v['rarity'], 'source': 'https://aramkit.cn/zh-CN/augments/' + v['slug'],
} for k, v in augment_source.items()]

metadata = {
    'patch': '16.23', 'riotPatch': '26.23', 'updated': '2026-11-29', 'fetchedAt': '2026-12-02',
    'totalGames': 32115725, 'source': 'https://aramkit.cn/zh-CN',
    'championCount': len(champions), 'augmentCount': len(augments),
    'detailedChampionCount': sum(x['detailAvailable'] for x in champions),
    'scope': '全分段', 'kind': 'snapshot',
    'note': '版本快照；不会自动同步。创意路线为机制推演，未提供组合实测胜率。',
    'officialPatchSource': 'https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-26-23-notes/',
    'rankingDataSource': 'https://data.aramkit.cn/data/16.23-20261129-453b245400d8/stats/all/champion-rankings.json',
    'championResourceSource': 'https://data.aramkit.cn/resources/16.23-03419d3e6fdf/zh-CN/resources/champions.json',
    'termsSource': 'https://aramkit.cn/zh-CN/terms',
    'attribution': '版本统计及游戏资源来自 ARAMKit；原创实验路线由海斗实验室整理。英雄联盟与游戏素材归 Riot Games。',
}

write('champions.json', champions)
write('items.json', items)
write('augments.json', augments)
write('meta.json', meta)
write('metadata.json', metadata)
creative = read('creative-research.json') if (SOURCE / 'creative-research.json').exists() else {'routes': []}
write('creative.json', creative)
print(json.dumps({'champions': len(champions), 'details': metadata['detailedChampionCount'], 'augments': len(augments), 'items': len(items), 'routes': len(creative.get('routes', [])), 'bytes': sum(f.stat().st_size for f in OUT.glob('*.json'))}))
