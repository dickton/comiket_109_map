"""Day 1 desk-level review. Only dated C109 evidence augments the primary tags."""
GFL2=set("東T27b 東T32a 東T36b 東T37a 東T37b 東T38a 東T41a".split())
EVENT={
"東T44a":("gfl","ねぎ農園","合摊公告 · 首次参加少前区，与東T44b 联合参展，未注明代际","https://xitter.gq/negikinoko0326"),
"東T44b":("gfl","けいの武器庫","合摊方公告 · ねぎ農園点名 @kei23cos 联合参展，未单列售卖内容","https://xitter.gq/negikinoko0326"),
"東T45b":("gfl","MyStar","报名信息 · もるがん以少前报名，首日摊号与作者账号吻合，品书待查","https://twstalker.com/404G11"),
"東ツ25b":("ba","第8997臨時戦闘団","品书索引 · 社团公开首日品书，BA 归属依据 336 分类","https://x.com/Kampfgruppe8997/status/2119088693575332147"),
"東サ30b":("ba","シュヴィ","品书 · 首日 BA 插画新刊及周边，次日其他作品不计入","https://twiman.net/user/895007538474655745/2131649332264972577"),
"東サ24b":("ba","Drei Bein","新刊 · 《弊シャの業務報告書 桜》阿拜多斯篇为主，26 页，预告场贩 500 日元","https://twiman.net/user/1395313464654979076/2131350029277581653"),
"東ケ41a":("ba","メロウスプライト","新刊 · 作者已宣布 BA 漫画交稿","https://twiman.net/user/1046545274976448512/2133166258678010335"),
"東サ08ab":("ba","いかつい調味料","新刊 · 日奈主题漫画《ヒナのかわいいとこあつめたい!》","https://twiman.net/user/1375475742994165764"),
"東ソ33b":("ba","もちまろ","封面线索 · 作者发布游戏开发部角色封面，具体品书待查","https://twiman.net/user/1831182901029072896/illust/2130514799520031033"),
"東T17b":("gfl","フロッグフット","封面作者公告 · 塔科夫 × 少前合同志，未区分代际","https://xitter.cf/kamuroid"),
"東T26b":("gfl2","ぼんじりつくね堂","作者预告 · リヴァ 插画本计划，按角色归入少前2，未确认完稿","https://xitter.cf/satsumaagee"),
"東T35a":("gfl","HEXAAAA","参展公告 · 少前主题，提及シャイアン，版本未明","https://www.teapawt.net/ozakitatuki/reposts"),
"東T36a":("gfl2","実家消失アニメーション","新刊公告 · 少前2 シャイアン 插画合同志《.408》","https://teapawt.org/metro04_"),
"東サ26b":("ba","エイランド","品书 · 碧蓝档案《ヒーローの不在》","https://x.com/4hCFjuWBNEa537C/status/2123386185037062440"),
"東ア65ab":("ba","うつらうららか","参展公告 · 首日碧蓝档案，第三日作品不计入","https://teapaw.org/eretto_")
}
CLUES={
"東T41b":("gfl","古海商店","同名 BOOTH 店铺有少前徽章，未证实本届携带","https://booth.pm/ja/search/Girls%27Frontline"),
"東T45a":("gfl2","もち太郎スマイル","作者有少前2角色扮演作品，未见当届品书","https://xitter.cf/AKAbianchi"),
"東C16a":("ba","超可愛いお狐ちゃん","委托方账号提及 BA，首日具体委托品待核实","https://www.teapawt.net/nikukyu_chimu"),
"東T31b":("gfl","Rat works","作者简介提及少前同人创作，未见当届品书","https://www.sotwe.com/works_r92702?lang=tr"),
"東T39a":("gfl2","むんむん団","作者近期作品有少前2标签，未确认当届售卖内容","https://www.teapawt.net/ozakitatuki")
}

def prepare(d):
    d["ips"]["ba"]+=["蔚蓝档案","蔚藍檔案","碧藍檔案","BlueArchive"]
    d["ips"]["gfl"]=["少女前线系列","少女前線","少前","ドルフロ","ドールズフロントライン","GFL","Girls Frontline","Girls’ Frontline","Girls' Frontline"]
    d["ips"]["gfl2"]=["少女前线2：追放","少女前線2","少前2","ドルフロ2","ドールズフロントライン2","エクシリウム","GFL2","Girls' Frontline 2","Girls Frontline 2","Exilium"]
    d["children"]["gfl"]=["gfl2"]
    d["children"]["social"].append("gfl2")
    for b in d["blocks"]:
        if b["id"]=="E1-ス": b.update(h="E2",id="E2-ス")
        if b["id"]=="E2-ア": b["w"]=564
        if b["id"]=="E1-ア": b.update(x=1108,w=419)
    d["meta"]["hall_reference"]="https://www.comiket.co.jp/info-c/C109/C109AppealEnclosure.pdf#page=3"

def annotate(r):
    s=r["space"]
    if s in GFL2:
        assert r["lab_ips"]==["gfl"]
        r["lab_ips"]=["gfl2"]
    if s in EVENT:
        tag,title,detail,url=EVENT[s]
        assert title==r["name"],(s,r["name"])
        if tag not in r["ips"]:r["ips"].append(tag)
        r.update(event_ip=tag,status="C109 · "+detail,source=url)
    if s=="東T45b":r.update(check_url="https://www.xitter.gq/morgan_rabi",check_label="作者摊号")
    if s=="東T39a":r.update(check_url="https://x.com/ozakitatuki/status/2118691569922646293",check_label="目录关联帖")
    if s in CLUES:
        tag,title,detail,url=CLUES[s]
        assert title==r["name"]
        r.update(clue_ip=tag,clue_note=detail,clue_url=url)
