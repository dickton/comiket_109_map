/* Browser-only layers and reviewed read-only layers use the same exchange format. */
const palette = [
  "#d97706",
  "#9333ea",
  "#059669",
  "#db2777",
  "#0369a1",
  "#b91c1c",
];
let layers = [],
  current = 0,
  marks = new Map(),
  onlyMarks = false;
let commonOnly = false;
const playerPlans = new Map();
function playerUI() {
  $("players").replaceChildren();
  for (const player of D.players) {
    const group = make("div", null, "bar playerRow");
    const title = make("strong", "玩家 · " + player.name);
    title.style.borderLeft = "5px solid " + player.color;
    group.append(title);
    for (const [plan, spaces] of Object.entries(player.plans)) {
      const active = playerPlans.get(player.name)?.plan === plan;
      const btn = make(
        "button",
        plan + " · " + spaces.length,
        active ? "active" : "",
      );
      btn.setAttribute("aria-pressed", String(active));
      btn.onclick = () => {
        if (active) playerPlans.delete(player.name);
        else
          playerPlans.set(player.name, {
            name: player.name + " · " + plan,
            plan,
            color: player.color,
            marks: Object.fromEntries(spaces.map((s) => [s, player.marks[s]])),
          });
        block = desk = null;
        onlyMarks = playerPlans.size > 0;
        if (!onlyMarks) commonOnly = false;
        layerUI();
        render();
      };
      group.append(btn);
    }
    $("players").append(group);
  }
}
const layerKey = "c109-private-layers-v1";
function validateLayer(value) {
  if (
    !value ||
    typeof value.name !== "string" ||
    !value.name.trim() ||
    value.name.length > 32 ||
    !value.marks ||
    Array.isArray(value.marks) ||
    typeof value.marks !== "object"
  )
    throw Error("图层需要名称和 marks 摊位字典");
  const result = {
    name: value.name.trim(),
    color: palette.includes(value.color) ? value.color : palette[0],
    marks: {},
  };
  for (const [space, note] of Object.entries(value.marks)) {
    if (!built.has(space) || typeof note !== "string" || note.length > 240)
      throw Error("请核对摊位编号或备注长度（最多 240 字）");
    result.marks[space] = note;
  }
  return result;
}
function initLayers() {
  const stored = load(layerKey, []);
  layers = stored.map(validateLayer);
  if (!layers.length)
    layers.push({ name: "我的清单", color: palette[0], marks: {} });
  for (const item of D.layers || [])
    layers.push({ ...validateLayer(item), shared: true });
  layerUI();
}
function persistLayers() {
  if (
    !save(
      layerKey,
      layers.filter((l) => !l.shared),
    )
  )
    $("layerMsg").textContent = "未能写入浏览器存储，请先导出图层。";
}
function layerUI() {
  marks = new Map();
  playerUI();
  $("chooseLayer").replaceChildren();
  $("layerList").replaceChildren();
  layers.forEach((l, i) => {
    let opt = make("option", l.name + (l.shared ? " · 公开" : " · 本地"));
    opt.value = String(i);
    $("chooseLayer").append(opt);
    let b = make(
      "button",
      l.name + " · " + Object.keys(l.marks).length,
      "chip",
    );
    b.style.borderLeft = "7px solid " + l.color;
    b.style.opacity = l.hidden ? ".48" : "1";
    b.setAttribute("aria-pressed", String(!l.hidden));
    b.onclick = () => {
      l.hidden = !l.hidden;
      layerUI();
      render();
    };
    $("layerList").append(b);
  });
  const visibleLayers = [
    ...playerPlans.values(),
    ...layers.filter((l) => !l.hidden && Object.keys(l.marks).length),
  ];
  for (const l of visibleLayers) {
    for (const space of Object.keys(l.marks)) {
      if (!marks.has(space)) marks.set(space, []);
      marks.get(space).push(l);
    }
  }
  if (!onlyMarks || visibleLayers.length < 2) commonOnly = false;
  const common = [...marks].filter(
    ([, owners]) => owners.length === visibleLayers.length,
  );
  $("common").disabled = visibleLayers.length < 2;
  $("common").textContent =
    "共同目标" + (visibleLayers.length >= 2 ? " · " + common.length : "");
  $("common").classList.toggle("active", commonOnly);
  $("common").setAttribute("aria-pressed", String(commonOnly));
  const total = marks.size;
  if (commonOnly) marks = new Map(common);
  $("chooseLayer").value = String(current);
  $("dropLayer").disabled = layers[current].shared;
  $("markFilter").textContent = "只看标注 · " + total;
  $("markFilter").classList.toggle("active", onlyMarks && !commonOnly);
}
function newLayer(data) {
  if (layers.some((l) => l.name === data.name))
    throw Error("图层已存在，请换一个名称或先重命名文件内的 name。");
  if (layers.some((l) => l.color === data.color))
    data.color =
      palette.find((c) => !layers.some((l) => l.color === c)) || data.color;
  current = layers.push(data) - 1;
  $("layerMsg").textContent = "已添加本地图层 " + data.name;
  persistLayers();
  layerUI();
  render();
}
function markDots(g, records, x, y, r = 3) {
  const found = new Set();
  for (const row of records)
    for (const l of marks.get(row.space) || []) found.add(l);
  let i = 0;
  for (const layer of found) {
    if (i === 3) break;
    g.append(
      svgEl("circle", {
        cx: x - i * r * 1.8,
        cy: y,
        r,
        fill: layer.color,
        stroke: "white",
        "stroke-width": 0.85,
        "pointer-events": "none",
      }),
    );
    i++;
  }
}
function addMarkControls(entry, row) {
  for (const l of marks.get(row.space) || []) {
    const note = make(
      "div",
      l.name + " · " + (l.marks[row.space] || "想去"),
      "markNote",
    );
    note.style.borderColor = l.color;
    entry.append(note);
  }
  if (!built.has(row.space)) return;
  const b = make(
    "button",
    Object.hasOwn(layers[current].marks, row.space) ? "编辑标注" : "＋ 标注",
    "markButton",
  );
  b.onclick = () => {
    const dlg = $("markDialog"),
      sel = $("markOwner");
    sel.replaceChildren();
    layers.forEach((l, i) => {
      if (!l.shared) {
        const opt = make("option", l.name);
        opt.value = String(i);
        sel.append(opt);
      }
    });
    sel.value = String(
      layers[current].shared ? layers.findIndex((l) => !l.shared) : current,
    );
    $("markTitle").textContent = row.space + " · " + row.name;
    sel.onchange = () => {
      let data = layers[Number(sel.value)].marks;
      $("markNote").value = data[row.space] ?? "";
      $("removeMark").hidden = !Object.hasOwn(data, row.space);
    };
    sel.onchange();
    function update(remove) {
      current = Number(sel.value);
      const l = layers[current];
      if (remove) delete l.marks[row.space];
      else {
        l.marks[row.space] = $("markNote").value.trim();
        l.hidden = false;
      }
      dlg.close();
      persistLayers();
      layerUI();
      const scroll = $("list").scrollTop,
        originalPage = page;
      render();
      if (originalPage) {
        page = originalPage;
        list();
      }
      $("list").scrollTop = scroll;
    }
    $("saveMark").onclick = () => update(false);
    $("removeMark").onclick = () => update(true);
    dlg.showModal();
  };
  entry.append(b);
}
function setupLayers() {
  initLayers();
  $("markFilter").onclick = () => {
    onlyMarks = commonOnly || !onlyMarks;
    commonOnly = false;
    block = desk = null;
    layerUI();
    render();
  };
  $("common").onclick = () => {
    commonOnly = !commonOnly;
    onlyMarks = true;
    block = desk = null;
    layerUI();
    render();
  };
  $("chooseLayer").onchange = () => {
    current = Number($("chooseLayer").value);
    layerUI();
    list();
  };
  $("addLayer").onclick = () => {
    try {
      newLayer(
        validateLayer({
          name: $("layerName").value,
          color: palette[layers.length % palette.length],
          marks: {},
        }),
      );
      $("layerName").value = "";
    } catch (e) {
      $("layerMsg").textContent = e.message;
    }
  };
  $("dropLayer").onclick = () => {
    if (
      layers[current].shared ||
      !confirm("移除本地图层「" + layers[current].name + "」及其中的标注？")
    )
      return;
    layers.splice(current, 1);
    if (!layers.some((l) => !l.shared))
      layers.unshift({ name: "我的清单", color: palette[0], marks: {} });
    current = layers.findIndex((l) => !l.shared);
    persistLayers();
    layerUI();
    render();
  };
  $("exportLayer").onclick = () =>
    download(validateLayer(layers[current]), "c109-private-layer.json");
  $("importLayer").onclick = () => $("layerFile").click();
  $("layerFile").onchange = async () => {
    try {
      const f = $("layerFile").files[0];
      if (!f) return;
      if (f.size > 12000000) throw Error("图层文件过大");
      const data = validateLayer(
        JSON.parse((await f.text()).replace(/^\uFEFF/, "")),
      );
      if (layers.some((l) => l.name === data.name)) {
        const n = prompt(
          "同名图层已存在，请为导入副本命名",
          data.name.slice(0, 26) + " 副本",
        );
        if (!n) return;
        data.name = n;
      }
      newLayer(validateLayer(data));
    } catch (e) {
      $("layerMsg").textContent =
        e instanceof SyntaxError ? "JSON 格式不正确" : e.message;
    } finally {
      $("layerFile").value = "";
    }
  };
  $("closeMark").onclick = () => $("markDialog").close();
}
