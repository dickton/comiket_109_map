function externalLink(url, label, cls = "") {
  const a = make("a", label, cls);
  a.href = url;
  a.rel = "noopener noreferrer";
  a.target = "_blank";
  return a;
}
function xProfile(handle) {
  return externalLink("https://x.com/" + handle, "𝕏 @" + handle, "xProfile");
}
function sourceLabel(url) {
  const u = new URL(url);
  const host = u.hostname.replace(/^www\./, "");
  if (["x.com", "twitter.com"].includes(host))
    return /\/status\//.test(u.pathname) ? "𝕏 原帖" : "𝕏 账号";
  if (host === "comicmarket-labo.com") return "コミケラボ · 社团目录";
  if (/^(teapawt?|xitter|buhitter|twstalker|twiman)\./.test(host))
    return (
      (/\/reposts/.test(u.pathname) ? "转帖镜像" : "第三方转载") + " · " + host
    );
  return host;
}
function badge(label, kind = "ipTag") {
  return make("span", label, "badge " + kind);
}
const bookKinds = ["漫画", "小说", "插画集", "合同志"];
const goodsKinds = [
  "挂画",
  "亚克力立牌",
  "亚克力挂件",
  "徽章",
  "贴纸",
  "明信片",
  "海报",
  "文件夹",
  "抱枕套",
  "服饰",
  "鼠标垫",
  "毛绒玩偶",
];
const itemAliases = {
  小说: "小説 novel",
  漫画: "マンガ まんが manga",
  插画集: "画集 插画本 イラスト集 イラスト本",
  同人志: "同人誌",
  周边: "グッズ",
  亚克力立牌: "アクスタ アクリルスタンド",
  亚克力挂件: "アクキー 钥匙扣",
  徽章: "吧唧 缶バッジ",
  毛绒玩偶: "玩偶 ぬいぐるみ",
  挂画: "挂轴 タペストリー",
  赠品: "无料 ノベルティ",
  合同志: "合同誌",
};
const itemCache = new WeakMap();
function itemTags(r) {
  if (itemCache.has(r)) return itemCache.get(r);
  const result = new Set([
    ...(r.plannedItems ?? []),
    ...(r.catalogItems ?? []),
  ]);
  if (bookKinds.some((x) => result.has(x))) result.add("同人志");
  if (goodsKinds.some((x) => result.has(x))) result.add("周边");
  const list = [...result];
  itemCache.set(r, list);
  return list;
}
function showItems(e, r) {
  const planned = r.plannedItems ?? [];
  const inferred = (r.catalogItems ?? []).filter((t) => !planned.includes(t));
  for (const [label, kinds, cls] of [
    ["本届预告", planned, "plannedTag"],
    ["图录推测", inferred, "catalogTag"],
  ]) {
    const visible = kinds.filter(
      (t) =>
        !(
          t === "同人志" &&
          bookKinds.some((k) => kinds.includes(k) || planned.includes(k))
        ),
    );
    if (!visible.length) continue;
    const group = make("div", null, "badges itemBadges");
    group.append(make("span", label, "itemLabel"));
    for (const t of visible)
      group.append(badge(t === "同人志" ? "同人志 · 未细分" : t, cls));
    e.append(group);
  }
}
function renderCircle(e, r, f) {
  e.append(
    f,
    make("div", r.space + " · " + labels[r.hall], "space"),
    make("strong", r.name),
  );
  const byline = make("div", null, "byline");
  if (r.author) byline.append(make("span", r.author));
  if (r.x) byline.append(xProfile(r.x));
  e.append(byline);
  const group = make("div", null, "badges");
  for (const id of works(r)) {
    if (r.ips.includes(id)) group.append(badge(name(id)));
    else group.append(badge("原作 · " + name(id), "labTag"));
  }
  for (const c of r.characters ?? [])
    group.append(badge("角色 · " + c, "roleTag"));
  if (r.genre && !works(r).includes(r.genre))
    group.append(badge(name(r.genre), "genreTag"));
  if (!knownIP(r)) group.append(badge("IP 待核验", "genreTag"));
  for (const id of r.candidate_ips ?? [])
    group.append(badge("历史 · " + name(id), "hintTag"));
  if (r.clue_ip) group.append(badge("待核 · " + name(r.clue_ip), "hintTag"));
  e.append(group);
  showItems(e, r);
  if (
    r.status &&
    !["目录作品 / 系列分类", "仅登记大类", "IP 待核验"].includes(r.status)
  )
    e.append(make("div", r.status, "cardNote"));
  if (r.clue_note) e.append(make("div", r.clue_note, "cardNote"));
  const links = make("div", null, "cardLinks");
  const seen = new Set();
  for (const [url, prefix] of [
    [r.source, ""],
    [r.directory, ""],
    [r.check_url, r.check_label],
    [r.clue_url, "线索"],
  ]) {
    if (
      url === r.source &&
      r.directory &&
      url.includes("comicmarket-labo.com/c109/day1/")
    )
      continue;
    if (!url || !publicLink(url) || seen.has(url)) continue;
    seen.add(url);
    links.append(
      externalLink(
        url === r.directory &&
          r.catalogItems?.length &&
          new URL(url).hostname === "comicmarket-labo.com"
          ? url + "#items"
          : url,
        (prefix ? prefix + " · " : "") + sourceLabel(url),
      ),
    );
  }
  e.append(links);
}
