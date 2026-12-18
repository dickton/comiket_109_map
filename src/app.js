const D = JSON.parse(document.querySelector("#initial").textContent),
  $ = (x) => document.getElementById(x),
  norm = (x) =>
    String(x ?? "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s/g, "");
const labels = {
  E1: "东1",
  E2: "东2",
  E3: "东3",
  E7: "东7",
  W1: "西1",
  W2: "西2",
  S1: "南1",
  S2: "南2",
};
const tabs = {
  east123: ["东1–3", ["E1", "E2", "E3"], 1560, 350, 1],
  east7: ["东7", ["E7"], 670, 435, 2],
  west12: ["西1–2", ["W1", "W2"], 1390, 395, 3],
  south12: ["南1–2", ["S1", "S2"], 1330, 350, 4],
};
let active = "east7",
  selected = new Set(),
  block = null,
  desk = null,
  onlyFav = false,
  onlyUnknown = false,
  zoom = 1;
function load(k, def) {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? def;
  } catch {
    return def;
  }
}
function save(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
const built = new Map(D.rows.map((r) => [r.space, r]));
const legacy = load("c109rows-v2", []).filter(
  (r) =>
    !built.has(r.space) ||
    r.name !== built.get(r.space).name ||
    r.ips.some((t) => !built.get(r.space).ips.includes(t)),
);
const overrides = new Map(
  [...legacy, ...load("c109rows-v3", [])].map((r) => [r.space, r]),
);
function normalizeHall(r) {
  if (/^東ス[0-9]/.test(r.space)) r.hall = "E2";
  return r;
}
const mergeRow = (r) => normalizeHall({ ...built.get(r.space), ...r });
let rows = [
    ...new Map(
      [
        ...load("c109rows-v1", []).map(normalizeHall),
        ...D.rows,
        ...Array.from(overrides.values(), mergeRow),
      ].map((r) => [r.space, r]),
    ).values(),
  ],
  fav = new Set(load("c109fav-v1", []));
const name = (id) => D.ips[id]?.[0] ?? id;
const alltags = () => [
  ...new Set([...Object.keys(D.ips), ...rows.flatMap((r) => r.ips)]),
];
const expand = (id) => [id, ...(D.children[id] ?? [])];
const related = (a, b) => expand(a).includes(b) || expand(b).includes(a);
const works = (r) => [
  ...new Set([...r.ips, ...($("lab").checked ? (r.lab_ips ?? []) : [])]),
];
const knownIP = (r) => r.ips.length || ($("lab").checked && r.lab_ips?.length);
const tags = (r) => [
  ...new Set([
    ...works(r),
    ...(r.genre ? [r.genre] : []),
    ...($("historical").checked ? (r.candidate_ips ?? []) : []),
  ]),
];
let searchCache = new WeakMap();
function searchText(r) {
  if (!searchCache.has(r))
    searchCache.set(
      r,
      norm(
        [
          r.space,
          r.name,
          r.author,
          r.event_ip ? r.status : "",
          ...tags(r).flatMap((t) =>
            t === "gfl2" ? [...D.ips.gfl, ...D.ips.gfl2] : (D.ips[t] ?? [t]),
          ),
        ].join(" "),
      ),
    );
  return searchCache.get(r);
}
let query = "",
  focusKey = "";
const reviewFilters = {
  baCore: ["BA · 336 专区", "east123", (r) => r.genre === "ba"],
  baNews: ["BA · 本届资料", "east123", (r) => r.event_ip === "ba"],
  baExtra: [
    "BA · 跨分类",
    "east123",
    (r) => r.genre !== "ba" && works(r).includes("ba"),
  ],
  gflAll: [
    "GFL · 系列",
    "east7",
    (r) => works(r).some((t) => expand("gfl").includes(t)),
  ],
  gflTwo: ["GFL2 · 追放", "east7", (r) => works(r).includes("gfl2")],
  gflNews: [
    "GFL · 本届资料",
    "east7",
    (r) => ["gfl", "gfl2"].includes(r.event_ip),
  ],
  tPending: [
    "T 区待核",
    "east7",
    (r) => r.space.startsWith("東T") && !knownIP(r),
  ],
  clues: ["待核线索", "east7", (r) => !!r.clue_ip],
};
function review(key) {
  focusKey = focusKey === key ? "" : key;
  selected.clear();
  desk = block = null;
  detailed = false;
  zoom = 1;
  onlyFav = onlyUnknown = false;
  $("q").value = $("ipsearch").value = "";
  if (focusKey) {
    active = reviewFilters[key][1];
    $("lab").checked = true;
    $("historical").checked = false;
    $("candidate").checked = false;
  }
  searchCache = new WeakMap();
  recount();
  render();
}
for (let [key, [title]] of Object.entries(reviewFilters)) {
  const btn = make("button", title, "chip");
  btn.dataset.key = key;
  btn.onclick = () => review(key);
  $("review").append(btn);
}
function queryMatches(r) {
  const id = {
    ba: "ba",
    bluearchive: "ba",
    gfl: "gfl",
    gfl2: "gfl2",
    少前: "gfl",
    少前2: "gfl2",
  }[query];
  if (typeof id === "string")
    return tags(r).some((t) => expand(id).includes(t));
  return !query || searchText(r).includes(query);
}
const matches = (r) =>
  (!focusKey || reviewFilters[focusKey][2](r)) &&
  queryMatches(r) &&
  (!onlyUnknown || !knownIP(r)) &&
  (!selected.size ||
    [...selected].some((id) => tags(r).some((t) => expand(id).includes(t))));
const deskKey = (r) => r.space.match(/^[東西南]([^0-9]+\d+)/)?.[1];
const visible = (r) =>
  matches(r) &&
  (!onlyFav || fav.has(r.space)) &&
  (!desk || deskKey(r) === desk) &&
  (!block || inBlock(r, block));
const blockKey = (r) => r.space.match(/^[東东西西南]([^0-9\s]+)\d/i)?.[1];
const inBlock = (r, b) => r.hall === b.h && blockKey(r) === b.k;
function make(tag, txt, cls) {
  let e = document.createElement(tag);
  if (txt != null) e.textContent = txt;
  if (cls) e.className = cls;
  return e;
}
let counts = {};
function recount() {
  counts = {};
  for (let r of rows) {
    let ts = new Set(tags(r));
    for (let [parent, children] of Object.entries(D.children))
      if (children.some((x) => ts.has(x))) ts.add(parent);
    for (let t of ts) counts[t] = (counts[t] || 0) + 1;
  }
}
function ips() {
  let q = norm($("ipsearch").value);
  $("ips").replaceChildren();
  for (const id of alltags()) {
    if (q && !norm([id, ...(D.ips[id] ?? [id])].join(" ")).includes(q))
      continue;
    let n = counts[id] || 0;
    if (!q && !n && !selected.has(id)) continue;
    let e = make(
      "button",
      name(id) + " · " + n,
      "chip" + (selected.has(id) ? " active" : ""),
    );
    e.onclick = () => {
      focusKey = "";
      selected.has(id) ? selected.delete(id) : selected.add(id);
      block = null;
      desk = null;
      const hs = rows.filter(
        (r) => matches(r) && (!onlyFav || fav.has(r.space)),
      );
      if (hs.length && !hs.some((r) => tabs[active][1].includes(r.hall))) {
        active =
          Object.keys(tabs).find((k) => tabs[k][1].includes(hs[0].hall)) ??
          active;
      }
      render();
    };
    $("ips").append(e);
  }
}
function classify(b) {
  if (!selected.size) return "all";
  let exact = b.tags.some((t) => selected.has(t));
  let parent = b.tags.some((t) => [...selected].some((id) => related(t, id)));
  if (exact && b.tags.length === 1) return "exact";
  if (parent) return "candidate";
  return "none";
}
function svgEl(tag, attrs = {}) {
  let el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (let [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}
function text(x, y, s, sz = 14, col = "#334155") {
  let t = svgEl("text", {
    x,
    y,
    "font-size": sz,
    fill: col,
    "text-anchor": "middle",
  });
  t.textContent = s;
  return t;
}
function east7map() {
  let m = $("map");
  m.setAttribute("viewBox", "85 85 880 865");
  m.replaceChildren();
  m.append(
    svgEl("path", {
      d: "M 117 112 L 935 112 L 935 280 L 505 935 L 115 935 Z",
      fill: "#fff",
      stroke: "#8192a8",
      "stroke-width": 4,
    }),
  );
  m.append(text(505, 103, "東7 · DAY 1", 20));
  m.append(text(425, 525, "中央通路", 13, "#64748b"));
  let groups = new Map();
  for (let r of rows.filter((r) => r.hall === "E7")) {
    let k = deskKey(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  for (let [k, [x, y]] of Object.entries(D.east7_tables)) {
    if (!groups.has(k)) {
      const mark = text(x, y + 3, "×", 11, "#64748b");
      mark.setAttribute("aria-label", "東" + k + " 首日目录无记录");
      m.append(mark);
      continue;
    }
    let rr = groups.get(k) ?? [],
      matched = rr.filter((r) => matches(r) && (!onlyFav || fav.has(r.space))),
      known = matched.some(knownIP),
      candidate = matched.some(
        (r) =>
          !knownIP(r) &&
          $("historical").checked &&
          (r.candidate_ips ?? []).length,
      ),
      unknown = matched.length && !known && !candidate;
    let highlight = known
      ? "#1565c0"
      : candidate
        ? "#e4a72b"
        : unknown
          ? "#94a3b8"
          : selected.size &&
              $("candidate").checked &&
              [...selected].some((t) => expand("social").includes(t))
            ? "#f5eacb"
            : "#e5eaf0";
    let g = svgEl("g", {
      class: "block",
      role: "button",
      tabindex: 0,
      "aria-label": "東" + k,
    });
    let wall = k.startsWith("A");
    g.append(
      svgEl("rect", {
        x: x - (wall ? 9 : 7),
        y: y - 6,
        width: wall ? 18 : 14,
        height: 12,
        rx: 1,
        fill: highlight,
        stroke: desk === k ? "#e11d48" : "#a9b6c5",
        "stroke-width": desk === k ? 3 : 0.5,
      }),
    );
    g.append(text(x, y + 3, k.slice(1), 8, known ? "white" : "#334155"));
    let t = svgEl("title");
    t.textContent =
      "東" +
      k +
      " " +
      rr
        .map(
          (r) => r.name + " " + (works(r).map(name).join("/") || "IP 待核验"),
        )
        .join("；");
    g.append(t);
    g.onclick = () => {
      desk = k;
      block = null;
      render();
    };
    g.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        g.onclick();
      }
    };
    m.append(g);
  }
  for (let [ks, xs, y] of [
    [
      "MLKJIHGFEDCB",
      [198, 243, 287, 330, 389, 433, 476, 535, 577, 620, 661, 702],
      351,
    ],
    ["WVUTSRQPO", [198, 243, 287, 330, 389, 433, 477, 535, 577], 712],
    ["N", [620], 643],
  ])
    for (let i = 0; i < ks.length; i++) {
      let k = ks[i],
        x = xs[i],
        g = svgEl("g", { class: "block", role: "button", tabindex: 0 });
      g.append(
        svgEl("rect", {
          x: x - 13,
          y: y - 18,
          width: 26,
          height: 23,
          rx: 4,
          fill: block?.k === k ? "#b8d9ff" : "#fff",
          stroke: "#b6c4d2",
        }),
      );
      g.append(text(x, y, k, 16));
      g.onclick = () => {
        block = D.blocks.find((b) => b.h === "E7" && b.k === k);
        desk = null;
        render();
      };
      g.onkeydown = (e) => {
        if (e.key === "Enter") g.onclick();
      };
      m.append(g);
    }
  let a = text(422, 148, "A 壁摊", 15);
  m.append(a);
  $("official").href =
    "https://www.comiket.co.jp/info-a/C109/C109Map_all_B4.pdf#page=2";
  $("detailmap").href = "https://comicmarket-labo.com/c109/map/east7/day1/";
  $("blockinfo").textContent = desk
    ? "東" + desk + " · 桌号（a/b 共桌）"
    : block
      ? "東7 " + block.k + " 区"
      : "东7 1014 个桌号中心示意，蓝色=有匹配的 IP 标注；灰色深块=已知社团但 IP 未确认；浅灰=未匹配，×=首日目录无记录。点桌号查看 a/b 社团。";
}
function applyZoom() {
  let m = $("map");
  m.style.width = zoom * 100 + "%";
  m.style.minWidth =
    active === "east7"
      ? zoom === 1
        ? "0px"
        : 650 * zoom + "px"
      : 650 * zoom + "px";
}
let detailed = false;
function tableMap() {
  const m = $("map"),
    points = D.tables[active],
    hs = tabs[active][1];
  const prefix = { east123: "東", south12: "南", west12: "西" }[active];
  const group = new Map(),
    coords = Object.values(points);
  for (const r of rows)
    if (hs.includes(r.hall)) {
      let key = deskKey(r);
      if (!group.has(key)) group.set(key, []);
      group.get(key).push(r);
    }
  const width = Math.max(...coords.map((p) => p[0])) + 40,
    height = Math.max(...coords.map((p) => p[1])) + 36;
  let box = [0, 0, width, height];
  if (desk && points[desk]) {
    let [x, y] = points[desk];
    box = [
      Math.max(0, Math.min(x - 275, width - 550)),
      Math.max(0, Math.min(y - 205, height - 410)),
      550,
      410,
    ];
  } else if (block && !block.wall) {
    const ps = Object.entries(points)
      .filter(([k]) => k[0] === block.k)
      .map(([, p]) => p);
    if (ps.length) {
      let x = ps[0][0],
        ys = ps.map((p) => p[1]),
        y = Math.min(...ys);
      box = [
        Math.max(0, Math.min(x - 315, width - 630)),
        y - 45,
        630,
        Math.max(...ys) - y + 95,
      ];
    }
  }
  m.setAttribute("viewBox", box.join(" "));
  m.replaceChildren();
  let [left, top, w, h] = box;
  const inside = (x, y) =>
    x >= left - 10 && x <= left + w + 10 && y >= top - 10 && y <= top + h + 10;
  const click = (g, f) => {
    g.onclick = f;
    g.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        f();
      }
    };
  };
  for (const [key, [x, y]] of Object.entries(points)) {
    if (!inside(x, y)) continue;
    const rr = group.get(key) || [];
    if (!rr.length) {
      m.append(text(x, y + 3, "×", 10));
      continue;
    }
    let results = rr.filter(
      (r) => matches(r) && (!onlyFav || fav.has(r.space)),
    );
    const focus = desk === key,
      marked = block && rr.some((r) => inBlock(r, block));
    const fill = focus
      ? "#be123c"
      : !results.length
        ? "#e5eaf0"
        : results.some(knownIP)
          ? "#1565c0"
          : "#94a3b8";
    let g = svgEl("g", {
      class: "block",
      role: "button",
      tabindex: 0,
      "aria-label": prefix + key,
    });
    g.append(
      svgEl("rect", {
        x: x - 7.5,
        y: y - 6.5,
        width: 15,
        height: 13,
        fill,
        rx: 1,
        stroke: marked ? "#17283d" : "#cbd5e1",
        "stroke-width": marked ? 1.5 : 0.5,
      }),
    );
    g.append(
      text(
        x,
        y + 3,
        key.slice(1),
        9,
        fill === "#1565c0" || focus ? "white" : "#24344a",
      ),
    );
    let t = svgEl("title");
    t.textContent = rr
      .map((r) => r.space + " " + r.name + " " + works(r).map(name).join("/"))
      .join(" · ");
    g.append(t);
    click(g, () => {
      desk = key;
      block = null;
      zoom = 1;
      render();
    });
    m.append(g);
  }
  for (let b of D.blocks.filter((b) => hs.includes(b.h) && !b.wall)) {
    let x = points[b.k + "01"][0] - 8;
    let y =
      active === "east123"
        ? 370
        : active === "south12"
          ? 401
          : "むみまほへかおえうい".includes(b.k)
            ? 889
            : 278;
    if (!inside(x, y)) continue;
    let g = svgEl("g", {
      class: "block",
      role: "button",
      tabindex: 0,
      "aria-label": labels[b.h] + b.k,
    });
    g.append(
      svgEl("rect", {
        x: x - 15,
        y: y - 13,
        width: 30,
        height: 26,
        rx: 4,
        fill: block?.k === b.k ? "#bfdbfe" : "white",
        stroke: "#94a3b8",
      }),
      text(x, y + 6, b.k, 17),
    );
    click(g, () => {
      block = b;
      desk = null;
      render();
    });
    m.append(g);
  }
  const halls =
    active === "east123" ? ["东3", "东2", "东1"] : hs.map((id) => labels[id]);
  halls.forEach((v, i) =>
    m.append(text((width * (i + 0.5)) / halls.length, 31, v + " HALL", 23)),
  );
  $("blockinfo").textContent =
    (desk
      ? prefix + desk + " · "
      : block
        ? labels[block.h] + " " + block.k + " 区 · "
        : tabs[active][0] + " · ") +
    "桌位示意，a/b 共桌。红色为定位桌，× 为首日目录无记录。点击「全部桌位」返回全馆。";
  $("official").href =
    "https://www.comiket.co.jp/info-a/C109/C109Map_all_B4.pdf#page=" +
    tabs[active][4];
  $("detailmap").href =
    "https://comicmarket-labo.com/c109/map/" + active + "/day1/";
}
$("overview").onclick = () => {
  detailed = false;
  block = desk = null;
  zoom = 1;
  render();
};
$("tables").onclick = () => {
  detailed = true;
  block = desk = null;
  zoom = 1;
  render();
};

function map() {
  $("overview").hidden = active === "east7";
  $("tables").hidden = active === "east7";
  $("overview").classList.toggle("active", !detailed);
  $("tables").classList.toggle("active", detailed && !desk && !block);
  if (active !== "east7" && detailed) {
    tableMap();
    applyZoom();
    return;
  }
  if (active === "east7") {
    east7map();
    applyZoom();
    return;
  }
  applyZoom();
  let [title, hs, w, h, page] = tabs[active],
    m = $("map");
  m.setAttribute("viewBox", `0 0 ${w} ${h}`);
  m.replaceChildren();
  const groups = D.blocks.filter((b) => hs.includes(b.h));
  for (let hall of hs) {
    let bb = groups.filter((b) => b.h === hall);
    let x = Math.min(...bb.map((b) => b.x)),
      x2 = Math.max(...bb.map((b) => b.x + b.w));
    m.append(text((x + x2) / 2, 22, labels[hall] + " HALL", 16));
  }
  let totals = {};
  for (let r of rows)
    if (hs.includes(r.hall) && matches(r) && (!onlyFav || fav.has(r.space))) {
      let id = r.hall + "-" + blockKey(r);
      totals[id] = (totals[id] || 0) + 1;
    }
  for (let b of groups) {
    let typ = classify(b),
      n = totals[b.id] || 0;
    let fill =
      typ === "exact"
        ? "#8fc2fa"
        : typ === "candidate" && $("candidate").checked
          ? "#f8df9c"
          : typ === "all"
            ? "#dce9f6"
            : "#e9edf3";
    let g = svgEl("g", {
      class: "block",
      tabindex: 0,
      role: "button",
      "aria-label": labels[b.h] + b.k,
    });
    let rect = svgEl("rect", {
      x: b.x,
      y: b.y,
      width: b.w,
      height: b.ht,
      rx: 4,
      fill,
      stroke:
        block && block.h === b.h && block.k === b.k ? "#111827" : "#abb9cb",
      "stroke-width": block && block.h === b.h && block.k === b.k ? 3 : 0.8,
    });
    g.append(rect);
    let t = svgEl("title");
    t.textContent =
      labels[b.h] +
      b.k +
      " / " +
      b.tags.map(name).join("、") +
      " / 已收录 " +
      n;
    g.append(t);
    g.append(text(b.x + b.w / 2, b.y + b.ht / 2 + 4, b.k, b.wall ? 13 : 16));
    if (n) {
      let cx = b.x + b.w / 2,
        cy = b.wall ? b.y + b.ht / 2 : b.y + 15;
      if (b.wall) cx = b.x + b.w - 22;
      g.append(svgEl("circle", { cx, cy, r: 12, fill: "#1565c0" }));
      g.append(text(cx, cy + 3, String(n), 10, "white"));
    }
    g.onclick = () => {
      detailed = true;
      zoom = 1;
      block = b;
      desk = null;
      render();
    };
    g.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        g.onclick();
      }
    };
    m.append(g);
  }
  $("official").href =
    "https://www.comiket.co.jp/info-a/C109/C109Map_all_B4.pdf#page=" + page;
  $("detailmap").href =
    "https://comicmarket-labo.com/c109/map/" + active + "/day1/";
  $("blockinfo").textContent = block
    ? labels[block.h] +
      " " +
      block.k +
      " · " +
      block.tags.map(name).join(" / ") +
      "。上级分类不表示全部摊位属于所选作品。"
    : "蓝色数字为已收录摊位数；点击区块进入桌位图。";
}
let page = 0;
const collator = new Intl.Collator("ja", { numeric: true });
function publicLink(value) {
  if (typeof value !== "string" || !value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password && url.protocol === "https:";
  } catch { return false; }
}
function list() {
  let rs = rows
    .filter(visible)
    .sort((a, b) => collator.compare(a.space, b.space));
  const pages = Math.max(1, Math.ceil(rs.length / 60));
  page = Math.max(0, Math.min(page, pages - 1));
  $("prev").disabled = !page;
  $("next").disabled = page + 1 >= pages;
  $("page").textContent = page + 1 + " / " + pages;
  $("list").scrollTop = 0;
  $("listcount").textContent =
    `${rs.length} 条记录 / ${rows.length} 条已收录${desk ? " · " + (active === "west12" ? "西" : active === "south12" ? "南" : "東") + desk : block ? " · " + labels[block.h] + block.k : ""}`;
  $("list").replaceChildren();
  if (!rs.length)
    $("list").append(
      make("p", "当前无已收录记录，请查候选区域及官方目录。", "note"),
    );
  for (let r of rs.slice(page * 60, page * 60 + 60)) {
    let e = make("div", null, "entry"),
      f = make("button", fav.has(r.space) ? "★ 已收藏" : "☆ 收藏");
    f.onclick = () => {
      fav.has(r.space) ? fav.delete(r.space) : fav.add(r.space);
      save("c109fav-v1", [...fav]);
      render();
    };
    e.append(
      f,
      make("div", r.space + " · " + labels[r.hall], "space"),
      make("strong", r.name),
      make(
        "div",
        [r.author, r.genre && !r.ips.includes(r.genre) ? name(r.genre) : ""]
          .filter(Boolean)
          .join(" · "),
        "sub",
      ),
      make(
        "div",
        (r.ips.map(name).join(" / ") ||
          (knownIP(r) ? "见原作标签" : "IP 待核验")) +
          " · " +
          (r.status ?? "导入") +
          (r.candidate_ips?.length
            ? " · 历史线索：" + r.candidate_ips.map(name).join("/")
            : ""),
        "sub",
      ),
    );
    if ($("lab").checked && r.lab_ips?.length) {
      let more = r.lab_ips.filter((t) => !r.ips.includes(t));
      if (more.length)
        e.append(
          make(
            "div",
            "コミケラボ 原作 · " + more.map(name).join(" / "),
            "labtag",
          ),
        );
    }
    if (r.clue_ip) {
      e.append(
        make("div", "待核 · " + name(r.clue_ip) + " · " + r.clue_note, "sub"),
      );
      if (publicLink(r.clue_url)) {
        const link = make("a", "查看线索");
        link.href = r.clue_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        e.append(link);
      }
    }
    if (r.check_url && publicLink(r.check_url)) {
      const check = make("a", r.check_label + " · ");
      check.href = r.check_url;
      check.target = "_blank";
      check.rel = "noopener noreferrer";
      e.append(check);
    }
    let locate = make("button", "地图定位");
    locate.style.float = "none";
    locate.style.margin = "5px 8px 0 0";
    locate.onclick = () => {
      active = Object.keys(tabs).find((k) => tabs[k][1].includes(r.hall));
      block = D.blocks.find((b) => inBlock(r, b)) ?? null;
      detailed = true;
      zoom = 1;
      desk = deskKey(r);
      if (desk) block = null;
      render();
      if ($("map").parentElement) $("map").parentElement.scrollTo(0, 0);
      $("map").scrollIntoView({ block: "center", behavior: "smooth" });
    };
    e.append(locate);
    let a = make("a", "来源 / 详情");
    if (publicLink(r.source)) {
      a.href = r.source;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      e.append(a);
    }
    if (
      r.directory &&
      r.directory !== r.source &&
      publicLink(r.directory)
    ) {
      let link = make("a", " · 目录");
      link.href = r.directory;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      e.append(link);
    }
    $("list").append(e);
  }
}
function render() {
  page = 0;
  query = norm($("q").value)
    .replace(/^([东東西南]?[a-zぁ-んァ-ン])[-ー](?=\d)/, "$1")
    .replace(/^东/, "東")
    .replace(/^([東西南]?[a-zぁ-んァ-ン])[-ー]?(\d)([ab]*$)/, "$10$2$3");
  ips();
  map();
  list();
  for (let btn of $("review").children) {
    const [label, , check] = reviewFilters[btn.dataset.key];
    btn.textContent =
      label +
      (!$("lab").checked &&
      ["baExtra", "gflAll", "gflTwo"].includes(btn.dataset.key)
        ? ""
        : " · " + rows.filter(check).length);
    btn.classList.toggle("active", btn.dataset.key === focusKey);
  }
  $("summary").textContent =
    `${focusKey ? reviewFilters[focusKey][0] : selected.size + " 个筛选"} · ${rows.filter(visible).length} 条已收录匹配`;
  const totals = {};
  for (const r of rows)
    if (matches(r) && (!onlyFav || fav.has(r.space)))
      totals[r.hall] = (totals[r.hall] || 0) + 1;
  for (let e of $("tabs").children) {
    const [label, halls] = tabs[e.dataset.key];
    e.textContent =
      label + " · " + halls.reduce((n, h) => n + (totals[h] || 0), 0);
    e.classList.toggle("active", e.dataset.key === active);
  }
  $("fav").classList.toggle("active", onlyFav);
  $("unknown").classList.toggle("active", onlyUnknown);
  $("schema").textContent = alltags()
    .map((t) => t + " = " + name(t))
    .join("；");
}
for (let [key, val] of Object.entries(tabs)) {
  let e = make("button", val[0]);
  e.dataset.key = key;
  e.onclick = () => {
    active = key;
    detailed = false;
    block = null;
    desk = null;
    zoom = 1;
    render();
  };
  $("tabs").append(e);
}
$("ipsearch").oninput = ips;
let timer;
$("q").oninput = () => {
  clearTimeout(timer);
  timer = setTimeout(render, 180);
};
$("prev").onclick = () => {
  page--;
  list();
};
$("next").onclick = () => {
  page++;
  list();
};
$("candidate").onchange = map;
$("lab").onchange = $("historical").onchange = () => {
  if (!$("lab").checked && focusKey === "baExtra") focusKey = "";
  searchCache = new WeakMap();
  recount();
  render();
};
$("unknown").onclick = () => {
  focusKey = "";
  onlyUnknown = !onlyUnknown;
  selected.clear();
  render();
};
$("zoomin").onclick = () => {
  zoom = Math.min(4, zoom + 0.5);
  applyZoom();
};
$("zoomout").onclick = () => {
  zoom = Math.max(1, zoom - 0.5);
  applyZoom();
};
$("zoomreset").onclick = () => {
  zoom = 1;
  applyZoom();
};
$("clear").onclick = () => {
  focusKey = "";
  $("q").value = "";
  $("ipsearch").value = "";
  onlyFav = false;
  selected.clear();
  block = null;
  desk = null;
  onlyUnknown = false;
  render();
};
$("allblocks").onclick = () => {
  block = null;
  desk = null;
  render();
};
$("fav").onclick = () => {
  onlyFav = !onlyFav;
  render();
};
function download(v, file) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(v, null, 2)], { type: "application/json" }),
  );
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("export").onclick = () => download(rows, "c109-day1-circles.json");
$("filtered").onclick = () =>
  download(
    rows.filter(visible).sort((a, b) => collator.compare(a.space, b.space)),
    "c109-day1-" + (focusKey || "filtered") + ".json",
  );
$("exportFav").onclick = () =>
  download(
    rows.filter((r) => fav.has(r.space)),
    "c109-day1-favorites.json",
  );
$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  try {
    let v = JSON.parse(await $("file").files[0].text());
    let data = Array.isArray(v) ? v : v.rows;
    if (!Array.isArray(data)) throw Error("JSON 需要记录数组");
    let tmp = new Map(rows.map((r) => [r.space, r]));
    for (let r of data) {
      normalizeHall(r);
      if (
        r.day !== 1 ||
        !labels[r.hall] ||
        typeof r.name !== "string" ||
        typeof r.space !== "string" ||
        !Array.isArray(r.ips) ||
        !r.ips.every((x) => typeof x === "string") ||
        !D.blocks.some((b) => inBlock(r, b))
      )
        throw Error("存在无效记录：" + r.space);
      tmp.set(r.space, mergeRow(r));
    }
    for (let r of data) {
      normalizeHall(r);
      if (JSON.stringify(r) === JSON.stringify(built.get(r.space)))
        overrides.delete(r.space);
      else overrides.set(r.space, r);
    }
    rows = [...tmp.values()];
    recount();
    let saved = save("c109rows-v3", [...overrides.values()]);
    $("msg").textContent =
      "已导入 " +
      data.length +
      " 条" +
      (saved ? "" : "，存储空间不足，仅本次有效");
    render();
  } catch (e) {
    $("msg").textContent = e.message;
  } finally {
    $("file").value = "";
  }
};
recount();
render();
