"""Offline merge: python scripts/merge.py PATH_TO_D1_JSON"""
import sys,json,re
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parents[1]
load=lambda p: json.loads(p.read_text('utf8'))
d=load(root/'data/seed.json')
index=load(Path(sys.argv[1]))
base={r['space']:r for r in d['rows']}
ids=dict(zip('ゲーム（ネット・ソーシャル） ブルーアーカイブ アイドルマスター ウマ娘 TYPE-MOON ゲーム（その他） 艦これ ゲーム（電源不要） ラブライブ！ ゲーム（RPG） スクウェア・エニックス（RPG） アズールレーン 刀剣乱舞 ゲーム（恋愛・ソーシャル女性向）'.split(),'social ba idol uma tm other kc table ll rpg se az touken female'.split()))
posts={
'東I40b':('ww','https://x.com/yauu_ya/status/2120881250311499885'),
'東I42a':('ww','https://x.com/Rinngo_nya/status/2120026337901777310'),
'東J18b':('ww','https://x.com/Doombear1997/status/2119734570073645486'),
'東G14b':('genshin','https://x.com/X70rvNHxLo80993/status/2119726800037351459'),
'西ふ34b':('fgo','https://x.com/narukamikagero1/status/2121890956521656553'),
'東H16ab':('genshin','https://teapawt.org/mochi_upamo')}
extra=load(root/'data/supplement.json')
posts.update(extra['posts'])
d['ips'].update(extra['ips'])
d['children']['idol']+=['lab23','lab49']
d['children']['ll']=['lab42','lab50']
d['tables']=extra['tables']
from review import prepare, annotate
prepare(d)
blocks={b['k']:b['h'] for b in d['blocks']}
rows=[]
for cid,title,author,s,i in index['rows']:
    g=ids[index['genres'][i]]
    k=s[1]
    n=int(re.search(r'\d+',s)[0])
    h=blocks[k]
    if k=='ア': h='E1' if n<=39 else 'E2' if n<=56 else 'E3'
    if k=='a': h='S2' if n<=32 else 'S1'
    r=base.get(s,dict(day=1,name=title,ips=[],space=s,status='仅登记大类'))
    assert r['name']==title
    r.update(hall=h,author=author,genre=g,directory=f'https://comicmarket-labo.com/c109/circle/{cid}/')
    r.setdefault('source',r['directory'])
    if s in posts:
        tag,url=posts[s]
        r.update(ips=[tag],status='C109 社团公告索引',source=url)
    elif not r['ips'] and g in 'ba idol uma tm kc ll az touken'.split():
        r.update(ips=[g],status='目录作品 / 系列分类')
    elif r['ips']: r['status']='旧版 · '+r['status']
    if h=='E7':r['position']=d['east7_tables'][re.sub('ab?$|b$','',s[1:])]
    else:
        area={'E':'east123','W':'west12','S':'south12'}[h[0]]
        r['position']=d['tables'][area][re.sub('ab?$|b$','',s[1:])]
    if s in extra['origins']:
        r['lab_ips']=extra['origins'][s]
    annotate(r)
    rows.append(r)
assert len(rows)==len({r['space'] for r in rows})==10345
assert set(base)|set(posts) <= {r['space'] for r in rows}
for b in d['blocks']:
    b['tags']=sorted({r['genre'] for r in rows if r['hall']==b['h'] and r['space'][1]==b['k']})
    assert b['tags']
d['rows']=rows
counts=Counter(r['hall'] for r in rows)
d['meta'].update(version='0.6',geometry='东7 沿用 v0.2，其他馆据コミケラボ桌位数据换算，a/b 共桌',lab_source='https://comicmarket-labo.com/c109/gallery/',lab_count=len(extra['origins']),combined=sum(bool(r['ips'] or r.get('lab_ips')) for r in rows),source='https://comicmarket-labo.com/data/search/d1.json',hall_counts=counts,tagged=sum(bool(r['ips']) for r in rows))
print(d['meta'],Counter(r['status'] for r in rows))
(root/'data/c109_day1.json').write_text(json.dumps(d,ensure_ascii=False,indent=2),'utf8')
