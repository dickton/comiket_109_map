from pathlib import Path
import json
from collections import Counter
root=Path(__file__).resolve().parents[1]
d=json.loads((root/'data/c109_day1.json').read_text('utf8'))
rows=d['rows']
def tags(r):return set(r['ips']+r.get('lab_ips',[]))
core=[r for r in rows if r['genre']=='ba']
extra=[r for r in rows if 'ba' in tags(r) and r['genre']!='ba']
gfl=sorted([r for r in rows if tags(r)&{'gfl','gfl2'}],key=lambda r:r['space'])
assert (len(core),len(extra),len(gfl))==(2235,35,37)
assert Counter(r['hall'] for r in core)=={'E1':1261,'E2':971,'E3':3}
def circle(r):
 return "["+r['space']+" · "+r['name'].replace('|','｜')+"]("+r["directory"]+")"
def news(r):
 if not r.get('event_ip'):return '仅第三方原作'
 return '['+r['status'].replace('C109 · ','')+']('+r['source']+')'+(' · [作者摊号]('+r['check_url']+')' if r.get('check_url') else '')
lines=['''# C109 首日 · 碧蓝档案与少女前线核查
2026-12-18 快照。点击摊位名打开第三方目录，公告链接可能是转载或作者动态页。表中数量按完整摊位编号去重，ab 计一条。

## 企业展位 · 西3（4F）

[官方企业展位图第 10 页](https://www.comiket.co.jp/info-a/C109/C109kigyou/C109_Kigyou_Booth_Pamphlet.pdf#page=10)可确认位置。三个展位单独统计。

- 1111 · [Yostar](https://plus.yostar.co.jp/goods_c109/) 含碧蓝档案周边。
- 1241 · [HAOPLAY 少女前线2](https://www.comiket.co.jp/info-a/C109/C109kigyou/C109_Kigyou_Booth_Pamphlet.pdf#page=22) 预告周边及玩偶。
- 1242 · Girls’ Frontline: The Blue Covenant，紧邻 1241，预告影像展示与赠品。

## 少女前线系列

37 条中，東7 的 T 区有 36 条，另有東S20a。32 条来自[コミケラボ作品索引](https://comicmarket-labo.com/c109/gallery/)，其中 7 条明确标少前2。另补 5 条参展线索。下表中 9 条归为少前2，含按[官方角色资料](https://gf2.haoplay.com/jp/roleinfo/?role=11)推定的東T26b。系列未分代的 28 条不能直接当作一代。T17b、T44a 既有原作标签又有本届公告，只计一次。

| 摊位与社团 | 作品 | 本届依据 |
|---|---|---|''']
for r in gfl:
 lines.append('| '+circle(r)+' | '+('少前2' if 'gfl2' in tags(r) else '系列未分代')+' | '+news(r)+' |')
lines.append('''
## 碧蓝档案

[官方 Genre 336](https://www.comiket.co.jp/info-c/C109/C109genre.html) 对应[目录 2,235 条](https://comicmarket-labo.com/c109/genre/336/)。按[官方分馆表第 3 页](https://www.comiket.co.jp/info-c/C109/C109AppealEnclosure.pdf#page=3)校正東ス。下列范围只包括实际登记为 336 的摊位。目录分类无法证明每个摊位的当日库存。

| 馆 | 条数 | 范围 |
|---|---:|---|
| 东1 | 1,261 | 東ア01–39、イ至シ |
| 东2 | 971 | 東ア40–49、ス至ト、ナ01–53 |
| 东3 | 3 | 東ア64ab RRR、東ア65ab うつらうららか、東ア66ab もじさん |

本轮另外找到以下区内公告，数量已计入上表。
''')
for r in core:
 if r.get('event_ip'):lines.append('- '+circle(r)+' · '+news(r))
lines.append('''
### BA 跨分类线索

以下 35 条来自第三方原作字段，与 336 专区不重叠。尚未确认当届有 BA 制品，点击社团可核对。

| 摊位与社团 | 登记类别 |
|---|---|''')
for r in sorted(extra,key=lambda r:r['space']):
 lines.append('| '+circle(r)+' | '+d['ips'][r['genre']][0]+' |')
lines.append('''
## 待核线索

下列不计入 BA 或 GFL 作品数。
''')
for r in rows:
 if r.get('clue_ip'): lines.append('- '+circle(r)+' · ['+r['clue_note']+']('+r['clue_url']+')')
lines.append('\n## 東7 T区尚无作品标签的摊位\n\n以下按编号列出，无作品标签不代表少前。点击查看社团页。\n')
pending=[r for r in rows if r['space'].startswith('東T') and not tags(r)]
for r in sorted(pending,key=lambda r:r['space']):
 lines.append('- '+circle(r)+(' · 有待核线索' if r.get('clue_ip') else ''))
(root/'BA_GFL.md').write_text('\n'.join(lines)+'\n','utf8')
