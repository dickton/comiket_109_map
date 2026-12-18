function companyMatches(b, q) {
  if (!q) return true;
  if (["ba", "bluearchive", "ブルーアーカイブ", "蔚蓝档案"].includes(q))
    return b.tags.includes("BA");
  if (["gfl", "少前", "girlsfrontline"].includes(q))
    return b.tags.some((t) => t.startsWith("GFL"));
  if (q === "少前2") q = "gfl2";
  return [b.no, b.name, ...b.tags, b.x ? "@" + b.x : ""].some((v) =>
    norm(v).includes(q),
  );
}

function initCompanies() {
  const pdf =
    "https://www.comiket.co.jp/info-a/C109/C109kigyou/C109_Kigyou_Booth_Pamphlet.pdf#page=";
  const areas = { west: "西3–4", south: "南3–4" };
  const map = $("coMap"),
    list = $("coList"),
    detail = $("coDetail");
  const storage = "c109-enterprise-v1",
    stars = new Set(load(storage, []));
  let area = "west",
    current,
    only = false,
    level = 1,
    cam;
  const viewport = () => {
    const w = map.clientWidth || 600,
      h = map.clientHeight || 500;
    return { w, h, scale: Math.min(w / cam.w, h / cam.h) * level };
  };
  function paint() {
    const { w, h, scale } = viewport();
    const width = w / scale,
      height = h / scale;
    for (const [key, size, view] of [
      ["cx", cam.w, width],
      ["cy", cam.h, height],
    ]) {
      const edge = Math.min(size / 2, view * 0.4);
      cam[key] = clamp(cam[key], edge, size - edge);
    }
    map.setAttribute(
      "viewBox",
      [cam.cx - width / 2, cam.cy - height / 2, width, height].join(" "),
    );
    $("coScale").textContent = Math.round(level * 100) + "%";
    $("coMinus").disabled = level <= 0.5;
    $("coPlus").disabled = level >= 12;
  }
  function zoomTo(n, x, y) {
    const v = viewport();
    level = clamp(n, 0.5, 12);
    const delta = 1 / v.scale - 1 / viewport().scale;
    cam.cx += ((x ?? v.w / 2) - v.w / 2) * delta;
    cam.cy += ((y ?? v.h / 2) - v.h / 2) * delta;
    paint();
  }
  function fit() {
    const w = Math.max(...inArea().map(({ box: [x, , a] }) => x + a)) * 55 + 20,
      h = Math.max(...inArea().map(({ box: [, y, , b] }) => y + b)) * 33 + 20;
    cam = { w, h, cx: w / 2, cy: h / 2 };
    level = 1;
    paint();
  }
  const inArea = () => D.exhibitors.filter((b) => b.area === area);
  const box = (b) => {
    const [x, y, w, h] = b.box;
    return [10 + x * 55, 10 + y * 33, w * 55 - 3, h * 33 - 3];
  };
  function show(b) {
    detail.replaceChildren();
    if (!b) {
      detail.append(make("strong", "没有匹配展位，请换个关键词或清空筛选。"));
      return;
    }
    const star = make("button", stars.has(b.no) ? "★ 已收藏" : "☆ 收藏");
    star.onclick = () => {
      if (stars.has(b.no)) stars.delete(b.no);
      else stars.add(b.no);
      const ok = save(storage, [...stars]);
      render();
      if (!ok) detail.append(make("div", "浏览器无法保存收藏", "note"));
    };
    const badges = make("div", null, "badges");
    for (const t of b.tags)
      badges.append(
        badge(t, ["展示", "物贩"].includes(t) ? "roleTag" : "ipTag"),
      );
    const links = make("div", null, "cardLinks");
    if (b.x) links.append(xProfile(b.x));
    if (b.url) links.append(externalLink(b.url, sourceLabel(b.url)));
    if (b.no === "1111")
      links.append(
        externalLink("https://plus.yostar.co.jp/goods_c109/", "Yostar 周边"),
      );
    links.append(externalLink(pdf + b.page, "官方手册 p." + b.page));
    detail.append(
      star,
      make("div", areas[area] + " · " + b.no, "space"),
      make("strong", b.name),
      badges,
      links,
    );
  }
  function render(reset = false) {
    const q = norm($("coQuery").value);
    const matches = D.exhibitors.filter(
      (b) => (!only || stars.has(b.no)) && companyMatches(b, q),
    );
    for (const a of Object.keys(areas)) {
      const count = matches.filter((b) => b.area === a).length;
      $(a).textContent = areas[a] + " · " + count;
      $(a).disabled = !count && matches.length > 0;
    }
    if (matches.length && !matches.some((b) => b.area === area)) {
      area = matches[0].area;
      reset = true;
    }
    for (const a of Object.keys(areas))
      $(a).classList.toggle("active", area === a);
    $("coPlan").href = pdf + (area === "west" ? 10 : 12);
    $("coCount").textContent = "两馆共 " + matches.length + " 个展位";
    $("coFav").classList.toggle("active", only);
    const hits = matches.filter((b) => b.area === area);
    if (!hits.includes(current)) current = hits[0];
    if (reset) fit();
    const scroll = reset ? 0 : list.scrollTop;
    map.replaceChildren();
    list.replaceChildren();
    show(current);
    for (const b of inArea()) {
      const [x, y, w, h] = box(b);
      const hit = hits.includes(b);
      const g = svgEl("g", {
        "aria-label": b.no + " " + b.name,
        class: hit ? "block" : "",
      });
      const rect = svgEl("rect", {
        x,
        y,
        width: w,
        height: h,
        rx: 4,
        fill: b === current ? "#be123c" : hit ? "#2258a5" : "#dfe7f1",
      });
      g.append(
        rect,
        text(x + w / 2, y + h / 2 + 6, b.no, 17, hit ? "white" : "#57677d"),
      );
      if (stars.has(b.no))
        g.append(
          svgEl("circle", { cx: x + 4, cy: y + 4, r: 5, fill: "#fbbf24" }),
        );
      map.append(g);
      if (!hit) continue;
      const btn = make("button");
      btn.append(make("b", b.no), make("span", b.name));
      btn.classList.toggle("chosen", b === current);
      if (stars.has(b.no)) btn.children[0].textContent += " ★";
      list.append(btn);
      g.onclick = () => {
        current = b;
        render();
        const row = list.querySelector(".chosen");
        list.scrollTop = row.offsetTop - list.clientHeight / 2;
        if (window.matchMedia("(max-width:760px)").matches)
          detail.scrollIntoView({ block: "nearest" });
      };
      btn.onclick = () => {
        current = b;
        render();
        cam.cx = x + w / 2;
        cam.cy = y + h / 2;
        level = Math.max(level, 2);
        paint();
        list.querySelector(".chosen").focus({ preventScroll: true });
        if (window.matchMedia("(max-width:760px)").matches)
          map.scrollIntoView({ block: "center" });
      };
    }
    list.scrollTop = scroll;
  }
  for (const a of Object.keys(areas))
    $(a).onclick = () => {
      area = a;
      render(true);
    };
  $("coQuery").oninput = () => render(true);
  $("coFav").onclick = () => {
    only = !only;
    render(true);
  };
  $("coClear").onclick = () => {
    only = false;
    $("coQuery").value = "";
    render(true);
  };
  $("coFit").onclick = fit;
  $("coMinus").onclick = () => zoomTo(level / 1.4);
  $("coPlus").onclick = () => zoomTo(level * 1.4);
  $("jumpCo").onclick = () => {
    $("west3").open = true;
    $("west3").scrollIntoView();
  };
  bindPan(
    map,
    () => cam,
    () => level,
    viewport,
    paint,
    zoomTo,
  );
  render(true);
}
