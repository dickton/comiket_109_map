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
      externalLink(url, (prefix ? prefix + " · " : "") + sourceLabel(url)),
    );
  }
  e.append(links);
}
