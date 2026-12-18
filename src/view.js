/* A single SVG camera keeps all desks available while a selection filters the list. */
let camera,
  viewId = "",
  lastTarget = "";
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
function viewport() {
  const m = $("map"),
    w = m.clientWidth || 640,
    h = m.clientHeight || 440;
  const scale = Math.min(w / camera.w, h / camera.h) * zoom;
  return { w, h, scale };
}
function paintView() {
  const { w, h, scale } = viewport(),
    vw = w / scale,
    vh = h / scale;
  const c = camera;
  const bound = (x, start, length, view) => {
    const margin = Math.min(length / 2, view * 0.37);
    return clamp(x, start + margin, start + length - margin);
  };
  c.cx = bound(c.cx, c.x, c.w, vw);
  c.cy = bound(c.cy, c.y, c.h, vh);
  $("map").setAttribute(
    "viewBox",
    [c.cx - vw / 2, c.cy - vh / 2, vw, vh].join(" "),
  );
  $("scale").textContent = Math.round(zoom * 100) + "%";
  $("zoomout").disabled = zoom <= 0.5;
  $("zoomin").disabled = zoom >= 48;
}
function fitView() {
  zoom = 1;
  camera.cx = camera.x + camera.w / 2;
  camera.cy = camera.y + camera.h / 2;
  paintView();
}
function zoomAt(next, x, y) {
  const a = viewport();
  x = (x ?? a.w / 2) - a.w / 2;
  y = (y ?? a.h / 2) - a.h / 2;
  zoom = clamp(next, 0.5, 48);
  const delta = 1 / a.scale - 1 / viewport().scale;
  camera.cx += x * delta;
  camera.cy += y * delta;
  paintView();
}
function applyZoom() {
  const m = $("map"),
    id = active + (detailed ? "tables" : "overview");
  const target = desk || block?.id || "";
  if (id !== viewId) {
    const [x, y, w, h] = m.getAttribute("viewBox").split(/\s+/).map(Number);
    camera = { x, y, w, h };
    viewId = id;
    lastTarget = "";
    fitView();
  }
  if (lastTarget !== target) {
    if (!target) fitView();
    else {
      const points = active === "east7" ? D.east7_tables : D.tables[active];
      const coords = desk
        ? [points?.[desk]].filter(Boolean)
        : Object.entries(points || {})
            .filter(([key]) => key[0] === block.k)
            .map(([, p]) => p);
      if (coords.length) {
        const xs = coords.map((p) => p[0]),
          ys = coords.map((p) => p[1]);
        camera.cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        camera.cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const { w, h } = viewport();
        const desired = desk
          ? Math.max(1.65, viewport().scale)
          : Math.min(
              w / (Math.max(...xs) - Math.min(...xs) + 80),
              h / (Math.max(...ys) - Math.min(...ys) + 65),
              2.3,
            );
        zoom = clamp(desired / Math.min(w / camera.w, h / camera.h), 1, 48);
      }
    }
    lastTarget = target;
  }
  paintView();
}
function enablePan() {
  bindPan($("map"), () => camera, () => zoom, viewport, paintView, zoomAt);
}
function bindPan(m, readCamera, readZoom, viewport, paintView, zoomAt) {
  const pressed = new Map();
  let dragged = false,
    base;
  function snapshot() {
    const [a, b = a] = [...pressed.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      d: Math.hypot(b.x - a.x, b.y - a.y),
    };
  }
  m.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || pressed.size >= 2) return;
    if (!pressed.size) dragged = false;
    pressed.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.target.setPointerCapture(e.pointerId);
    base = snapshot();
    if (pressed.size > 1) dragged = true;
  });
  m.addEventListener("pointermove", (e) => {
    if (!pressed.has(e.pointerId)) return;
    pressed.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = snapshot(),
      dx = now.x - base.x,
      dy = now.y - base.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true;
    m.classList.add("dragging");
    const { scale } = viewport();
    readCamera().cx -= dx / scale;
    readCamera().cy -= dy / scale;
    if (pressed.size === 2 && base.d > 1) {
      const rect = m.getBoundingClientRect();
      zoomAt((readZoom() * now.d) / base.d, now.x - rect.left, now.y - rect.top);
    } else paintView();
    base = now;
  });
  function end(e) {
    if (!pressed.delete(e.pointerId)) return;
    if (pressed.size) base = snapshot();
    else m.classList.remove("dragging");
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    m.addEventListener(name, end);
  m.addEventListener(
    "click",
    (e) => {
      if (dragged && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
  m.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const r = m.getBoundingClientRect();
      zoomAt(
        readZoom() *
          Math.exp(
            -clamp(e.deltaY * (e.deltaMode ? 16 : 1), -180, 180) * 0.0026,
          ),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    },
    { passive: false },
  );
  m.addEventListener("keydown", (e) => {
    const direction = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[e.key];
    if (direction) {
      e.preventDefault();
      readCamera().cx += (direction[0] * 60) / viewport().scale;
      readCamera().cy += (direction[1] * 60) / viewport().scale;
      paintView();
    }
  });
  new ResizeObserver(() => {
    if (readCamera()) paintView();
  }).observe(m);
}
