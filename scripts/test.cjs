const fs = require("fs"),
  assert = require("node:assert/strict");
class Element {
  children = [];
  dataset = {};
  style = {};
  classList = { toggle() {} };
  value = "";
  checked = false;
  append(...els) {
    this.children.push(...els);
  }
  replaceChildren() {
    this.children = [];
  }
  getAttribute(k) {
    return this[k];
  }
  setAttribute(k, v) {
    this[k] = v;
  }
  scrollIntoView() {}
}
const html = fs.readFileSync("dist/index.html", "utf8");
const digest = require("node:crypto")
  .createHash("sha256")
  .update(
    html.split("<script>")[1].split("</script>")[0].replace(/\r\n?/g, "\n"),
  )
  .digest("base64");
assert.ok(html.includes("script-src 'sha256-" + digest + "'"));
assert.ok(html.includes("connect-src 'none'"));
const els = Object.fromEntries(
  [...html.matchAll(/id="(\w+)"/g)].map((m) => [m[1], new Element()]),
);
els.initial.textContent = html
  .split('type="application/json">')[1]
  .split("</script>")[0];
const document = {
  querySelector: () => els.initial,
  getElementById: (k) => els[k],
  createElement: () => new Element(),
  createElementNS: () => new Element(),
};
const mem = {},
  localStorage = { setItem: (k, v) => (mem[k] = v), getItem: (k) => mem[k] };
eval(
  html.split("<script>")[1].split("</script>")[0] +
    `
assert.equal(rows.length,10345)
assert.equal(playerPlans.size,0)
assert.equal(marks.size,0)
const originalPlayers=D.players
D.players=[{name:"testA",color:"#0369a1",plans:{main:["東T35a","東T36a"],small:["東T36a"]},marks:{"東T35a":"test","東T36a":"test"}},
{name:"testB",color:"#9333ea",plans:{main:["東T35a"]},marks:{"東T35a":"test"}}]
layerUI()
const pick=(player,plan)=>$("players").children[player].children[plan+1].onclick()
pick(0,0);pick(1,0)
assert.equal(rows.filter(visible).length,2)
$("common").onclick()
assert.deepEqual(rows.filter(visible).map(r=>r.space),["東T35a"])
pick(0,1)
assert.equal(rows.filter(visible).length,0)
$("markFilter").onclick()
assert.equal(rows.filter(visible).length,2)
D.players=originalPlayers
$("clear").onclick()
assert.equal(playerPlans.size,0)
for(const [kind,n] of [["漫画",1917],["小说",676],["插画集",2173],["planned",6],["unknown",2302]]){
  $("itemKind").value=kind
  $("itemKind").onchange()
  assert.equal(rows.filter(visible).length,n,kind)
}
$("itemKind").value="小说"
$("itemKind").onchange()
review("baCore")
assert.ok(rows.filter(visible).length>0)
assert.ok(rows.filter(visible).every(r=>r.genre==="ba" && r.catalogItems.includes("小说")))
$("clear").onclick()
assert.equal(itemKind,"")
$("lab").checked=false;$("lab").onchange()
assert.ok(searchText(built.get("東T10a")).includes("小説"))
assert.ok(itemTags(built.get("東ソ33b")).includes("周边"))
assert.deepEqual(itemTags(built.get("東T35a")),[])
assert.ok(!itemTags(built.get("東T39a")).includes("漫画"))
assert.equal(rows.filter(r=>r.x).length,8800)
const hex=built.get("東T35a")
assert.equal(hex.x,"InfmRJ")
assert.ok(searchText(hex).includes("@infmrj"))
assert.ok(searchText(hex).includes("シャイアン"))
assert.ok(sourceLabel(hex.source).includes("转帖镜像"))
assert.equal(D.exhibitors.length,127)
assert.equal(D.exhibitors.filter(b=>b.area==="west").length,67)
for (const [term,expected] of [["ba",["1111","2521"]],["gfl",["1241","1242"]],["hoyoverse",["2511","2621"]],["芙莉莲",["1424"]]]) {
  assert.deepEqual(D.exhibitors.filter(b=>companyMatches(b,term)).map(b=>b.no),expected)
}
assert.ok(D.exhibitors.every(b=>!b.url||publicLink(b.url)))
assert.throws(()=>validateLayer({name:"Bad",marks:{invalid:""}}))
assert.deepEqual(validateLayer({name:"Test",marks:{"東T36a":"ok"}}).marks,{"東T36a":"ok"})
$("zoomout").onclick();assert.ok(zoom<1);$("zoomreset").onclick();assert.equal(zoom,1)
assert.equal(publicLink("javascript:alert(1)"),false)
assert.equal(publicLink("https://a@invalid.example/"),false)
assert.ok(rows.every(r=>publicLink(r.source)&&publicLink(r.directory)))
assert.equal(counts.ba,2235)
assert.equal(counts.social,2271)
assert.equal($('list').children.length,60)
$('next').onclick();assert.equal(page,1)
$('unknown').onclick();assert.equal(rows.filter(visible).length,3975)

$('lab').checked=true;$('lab').onchange()
assert.equal(rows.filter(visible).length,2685)
assert.equal(rows.filter(r=>r.lab_ips?.length).length,7650)
assert.equal(rows.filter(r=>r.lab_ips?.includes('genshin')).length,205)
$('clear').onclick()
for(let [id,n] of Object.entries({baCore:2235,baExtra:35,gflAll:37,gflTwo:9,gflNews:7,baNews:8,tPending:42,clues:5})){
 review(id);assert.equal(rows.filter(visible).length,n,id);
}
$('clear').onclick()
for(let [term,n] of [['BA',2270],['GFL',37],['GFL2',9],['少前2',9],['东ス01a',1]]){
 $('q').value=term;render();assert.equal(rows.filter(visible).length,n,term)
}
assert.equal(rows.filter(visible)[0].hall,'E2')
assert.equal(counts.gfl,37)
assert.equal(counts.gfl2,9)
assert.equal(rows.filter(r=>r.space.startsWith('東T')&&reviewFilters.gflAll[2](r)).length,36)
assert.equal(rows.filter(r=>r.space.startsWith('東T')).length,88)
review('gflNews')
let exported=[];
download=(records)=>{exported=records}
$('filtered').onclick()
assert.equal(exported.length,7)
assert.ok(exported.every(r=>r.event_ip&&r.source))
review('baCore');$('filtered').onclick();assert.equal(exported.length,2235)
$('clear').onclick()
$('clear').onclick()
for(let [tab,key] of [['west12','西ふ34'],['east123','東ア50'],['south12','南a10']]){
 active=tab;$('tables').onclick();
 const el=$('map').children.find(e=>e['aria-label']===key)
 assert.ok(el,key);el.onclick()
 assert.ok($('listcount').textContent.includes(key))
 assert.ok(rows.filter(visible).length)
 assert.ok(rows.filter(visible).every(r=>r.space.startsWith(key)))
 $('overview').onclick()
 const g=$('map').children.find(e=>e.onclick)
 g.onclick();assert.ok(block&&detailed)
 $('allblocks').onclick()
}
$('lab').checked=false;$('lab').onchange()
assert.equal(counts.ba,2235)
$('lab').checked=true;$('lab').onchange()

$('clear').onclick()
for (const button of $('tabs').children){button.onclick();assert.ok($('map').children.length>10)}
$('q').value='うぱも';render()
assert.ok(rows.filter(visible).some(r=>r.space==='東H16ab'))
$('q').value='东H16ab';render()
assert.equal(rows.filter(visible).length,1)
$('list').children[0].children.find(x=>x.textContent==='地图定位').onclick()
assert.equal(desk,'H16')
$('list').children[0].children[0].onclick();$('clear').onclick();$('fav').onclick();assert.equal(rows.filter(visible).length,1)
$('clear').onclick()
$('file').files=[{text:async()=>JSON.stringify([{day:1,space:'東H16ab',hall:'E7',name:'test',ips:['ww']}])}]
$('file').onchange().then(()=>{assert.equal(JSON.parse(mem['c109rows-v3']).length,1);assert.equal(rows.find(r=>r.name==='test').genre,'social');console.log('PASS')})
`,
);
