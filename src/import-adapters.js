import { createId } from "./id.js";
import { inflateRaw } from "pako";
const id = () => createId();
const numeric = (v, d = 0) =>
  v === null || v === undefined || v === ""
    ? d
    : Number.isFinite(Number(v))
      ? Number(v)
      : d;
const text = (v) => {
  let s = String(v ?? "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/div\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  const el = document.createElement("textarea");
  el.innerHTML = s;
  return el.value.trim();
};
const palette = (v) => {
  const s = String(v || "").toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) {
    let r = parseInt(s.slice(1, 3), 16),
      g = parseInt(s.slice(3, 5), 16),
      b = parseInt(s.slice(5, 7), 16);
    if (r > g * 1.35 && r > b * 1.2) return "red";
    if (g > r * 1.15 && g > b * 1.05) return "green";
    if (b > r * 1.2 && b > g * 1.05) return "blue";
    if (r > 150 && b > 120 && g < r * 0.8) return "purple";
    if (r > 160 && g > 100 && b < 100) return "orange";
  }
  return "blue";
};
const node = (kind, x, y, w, h, label, extra = {}) => ({
  id: id(),
  type: kind,
  position: { x: numeric(x), y: numeric(y) },
  style: {
    width: Math.max(kind === "anchor" ? 1 : 40, numeric(w, 180)),
    height: Math.max(kind === "anchor" ? 1 : 24, numeric(h, 68)),
  },
  data: {
    label: text(label),
    color: "blue",
    icon: "◇",
    description: "",
    ...extra,
  },
});
const edge = (source, target, label = "", data = {}) => ({
  id: id(),
  source,
  target,
  type: "editable",
  data: {
    color: "blue",
    width: 2,
    dash: "solid",
    route: "straight",
    arrow: true,
    direction: "forward",
    label: text(label),
    waypoints: [],
    ...data,
  },
});
const handles = (nodes, source, target) => {
  const a = nodes.find((n) => n.id === source),
    b = nodes.find((n) => n.id === target);
  if (!a || !b) return {};
  const dx =
      b.position.x + b.style.width / 2 - (a.position.x + a.style.width / 2),
    dy =
      b.position.y + b.style.height / 2 - (a.position.y + a.style.height / 2);
  return Math.abs(dx) >= Math.abs(dy)
    ? {
        sourceHandle: dx >= 0 ? "right" : "left",
        targetHandle: dx >= 0 ? "left" : "right",
      }
    : {
        sourceHandle: dy >= 0 ? "bottom" : "top",
        targetHandle: dy >= 0 ? "top" : "bottom",
      };
};
const pointNode = (nodes, p) => {
  const n = node("anchor", p.x, p.y, 1, 1, "");
  nodes.push(n);
  return n.id;
};
const findClosest = (nodes, p) => {
  let best = null,
    dist = Infinity;
  for (const n of nodes) {
    if (n.type === "anchor" || n.type === "group") continue;
    const x = n.position.x,
      y = n.position.y,
      w = n.style.width,
      h = n.style.height,
      dx = Math.max(x - p.x, 0, p.x - (x + w)),
      dy = Math.max(y - p.y, 0, p.y - (y + h)),
      d = Math.hypot(dx, dy);
    if (d < dist && d < 28) {
      best = n.id;
      dist = d;
    }
  }
  return best;
};
export function parseExcalidraw(input) {
  const obj = typeof input === "string" ? JSON.parse(input) : input;
  if (!Array.isArray(obj?.elements)) throw Error("Not Excalidraw elements");
  const items = obj.elements.filter((e) => !e.isDeleted),
    nodes = [],
    edges = [],
    mapping = new Map(),
    byId = new Map(items.map((e) => [e.id, e]));
  for (const e of items) {
    if (
      ["arrow", "line", "freedraw"].includes(e.type) ||
      (e.type === "text" && e.containerId && byId.has(e.containerId))
    )
      continue;
    let bound = items
      .filter((t) => t.type === "text" && t.containerId === e.id)
      .map((t) => t.text || t.originalText || "")
      .join("\n");
    const isText = e.type === "text";
    let img = e.type === "image" && obj.files?.[e.fileId]?.dataURL;
    img =
      typeof img === "string" &&
      /^data:image\/(png|jpeg|webp);base64,/i.test(img)
        ? img
        : "";
    let label = isText
      ? e.text || e.originalText || ""
      : bound ||
        {
          rectangle: "Rectangle",
          ellipse: "Ellipse",
          diamond: "Diamond",
          image: "Image",
        }[e.type] ||
        e.type ||
        "Shape";
    const n = node(
      isText ? "text" : "component",
      e.x,
      e.y,
      e.width,
      e.height,
      label,
      {
        description: "",
        color: palette(e.backgroundColor || e.strokeColor),
        fontSize: e.fontSize || 18,
        textColor: e.strokeColor || "#192640",
        original: {
          shape: e.type,
          fill: e.backgroundColor || "transparent",
          stroke: e.strokeColor || "#333",
          strokeWidth: e.strokeWidth || 2,
          angle: e.angle || 0,
        },
        ...(img ? { iconUrl: img } : {}),
      },
    );
    nodes.push(n);
    mapping.set(e.id, n.id);
  }
  for (const e of items) {
    if (!["arrow", "line"].includes(e.type)) continue;
    let pts = (e.points || []).map((p) => ({
      x: numeric(e.x) + numeric(p[0]),
      y: numeric(e.y) + numeric(p[1]),
    }));
    if (pts.length < 2) continue;
    const source =
        mapping.get(e.startBinding?.elementId) ||
        findClosest(nodes, pts[0]) ||
        pointNode(nodes, pts[0]),
      target =
        mapping.get(e.endBinding?.elementId) ||
        findClosest(nodes, pts.at(-1)) ||
        pointNode(nodes, pts.at(-1));
    if (source === target) continue;
    let direction =
      e.startArrowhead && e.endArrowhead
        ? "both"
        : e.startArrowhead
          ? "reverse"
          : e.endArrowhead
            ? "forward"
            : "none";
    const label = items
      .filter((t) => t.type === "text" && t.containerId === e.id)
      .map((t) => t.text)
      .join("\n");
    edges.push({
      ...edge(source, target, label, {
        color: palette(e.strokeColor),
        width: numeric(e.strokeWidth, 2),
        dash:
          e.strokeStyle === "dashed"
            ? "dashed"
            : e.strokeStyle === "dotted"
              ? "dotted"
              : "solid",
        direction,
        arrow: direction !== "none",
        waypoints: pts.slice(1, -1),
      }),
      ...handles(nodes, source, target),
    });
  }
  return { name: "Excalidraw import", nodes, edges };
}
const styleMap = (s) =>
  Object.fromEntries(
    String(s || "")
      .split(";")
      .filter((x) => x.includes("="))
      .map((x) => {
        const i = x.indexOf("=");
        return [x.slice(0, i), x.slice(i + 1)];
      }),
  );
export function parseDrawio(xml) {
  const parser = new DOMParser();
  let doc = parser.parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("Invalid draw.io XML");
  const diagram = doc.querySelector("diagram");
  if (
    diagram &&
    !diagram.querySelector("mxGraphModel") &&
    diagram.textContent.trim()
  ) {
    try {
      const raw = atob(diagram.textContent.trim()),
        bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      doc = parser.parseFromString(
        decodeURIComponent(inflateRaw(bytes, { to: "string" })),
        "application/xml",
      );
    } catch {
      throw Error("Draw.io compressed page-ийг уншиж чадсангүй");
    }
  }
  const graph = doc.querySelector("mxGraphModel");
  if (!graph) throw Error("No mxGraphModel in draw.io document");
  const nodes = [],
    edges = [],
    ids = new Map(),
    cells = [...graph.querySelectorAll("mxCell")],
    cellById = new Map(
      cells.map((c) => [
        c.getAttribute("id") || c.parentElement?.getAttribute("id"),
        c,
      ]),
    );
  const geo = (c) => [...c.children].find((x) => x.tagName === "mxGeometry");
  const pos = (c, seen = new Set()) => {
    if (!c || seen.has(c)) return { x: 0, y: 0 };
    seen.add(c);
    const g = geo(c),
      own = {
        x: numeric(g?.getAttribute("x")),
        y: numeric(g?.getAttribute("y")),
      },
      parent = cellById.get(c.getAttribute("parent"));
    if (parent?.getAttribute("vertex") === "1") {
      const pp = pos(parent, seen),
        pg = geo(parent);
      if (g?.getAttribute("relative") === "1") {
        own.x *= numeric(pg?.getAttribute("width"));
        own.y *= numeric(pg?.getAttribute("height"));
      }
      return { x: own.x + pp.x, y: own.y + pp.y };
    }
    return own;
  };
  const cellId = (c) =>
    c.getAttribute("id") || c.parentElement?.getAttribute("id");
  const label = (c) => {
    let value =
      c.getAttribute("value") ||
      c.parentElement?.getAttribute("label") ||
      c.parentElement?.getAttribute("value") ||
      "";
    if (c.parentElement?.getAttribute("placeholders") === "1")
      value = value.replace(/%([a-zA-Z0-9_]+)%/g, (_, key) => {
        let cur = c,
          seen = new Set();
        while (cur && !seen.has(cur)) {
          seen.add(cur);
          const attr =
            cur.parentElement?.getAttribute(key) ?? cur.getAttribute(key);
          if (attr !== null && attr !== undefined) return attr;
          cur = cellById.get(cur.getAttribute("parent"));
        }
        return "";
      });
    return value;
  };
  for (const el of cells.filter((c) => c.getAttribute("vertex") === "1")) {
    const g = geo(el);
    if (!g) continue;
    const s = styleMap(el.getAttribute("style")),
      p = pos(el),
      isText =
        s.text === "1" ||
        s.shape === "text" ||
        (s.fillColor === "none" && s.strokeColor === "none"),
      isGroup =
        s.container === "1" ||
        s.swimlane === "1" ||
        s.group === "1" ||
        String(el.getAttribute("style") || "")
          .split(";")
          .includes("swimlane");
    const n = node(
      isGroup ? "group" : isText ? "text" : "component",
      p.x,
      p.y,
      g.getAttribute("width"),
      g.getAttribute("height"),
      label(el) || (isGroup ? "" : s.shape || "Shape"),
      {
        color: palette(s.fillColor || s.strokeColor),
        textColor: s.fontColor || "#192640",
        fontSize: numeric(s.fontSize, 16),
        description: "",
        original: {
          shape: s.shape || (isGroup ? "group" : "rectangle"),
          fill: s.fillColor || "#ffffff",
          stroke: s.strokeColor || "#333333",
          strokeWidth: numeric(s.strokeWidth, 1),
          angle: (numeric(s.rotation) * Math.PI) / 180,
          verticalAlign: s.verticalAlign || "top",
        },
      },
    );
    nodes.push(n);
    ids.set(cellId(el), n.id);
  }
  for (const el of cells.filter((c) => c.getAttribute("edge") === "1")) {
    const s = styleMap(el.getAttribute("style")),
      g = geo(el),
      parent = cellById.get(el.getAttribute("parent")),
      offset =
        parent?.getAttribute("vertex") === "1" ? pos(parent) : { x: 0, y: 0 };
    const getP = (k) => {
      const p = g?.querySelector(`mxPoint[as="${k}"]`);
      return p
        ? {
            x: numeric(p.getAttribute("x")) + offset.x,
            y: numeric(p.getAttribute("y")) + offset.y,
          }
        : null;
    };
    const a = getP("sourcePoint"),
      b = getP("targetPoint"),
      source = ids.get(el.getAttribute("source")) || (a && pointNode(nodes, a)),
      target = ids.get(el.getAttribute("target")) || (b && pointNode(nodes, b));
    if (!source || !target || source === target) continue;
    const points = [
      ...(g?.querySelectorAll('Array[as="points"] mxPoint') || []),
    ].map((p) => ({
      x: numeric(p.getAttribute("x")) + offset.x,
      y: numeric(p.getAttribute("y")) + offset.y,
    }));
    const start = !!s.startArrow && s.startArrow !== "none",
      end = s.endArrow !== "none";
    edges.push({
      ...edge(source, target, label(el), {
        color: palette(s.strokeColor),
        width: numeric(s.strokeWidth, 2),
        dash: s.dashed === "1" ? "dashed" : "solid",
        route: s.curved === "1" ? "smooth" : "step",
        direction: start
          ? end
            ? "both"
            : "reverse"
          : end
            ? "forward"
            : "none",
        arrow: end,
        waypoints: points,
      }),
      ...handles(nodes, source, target),
    });
  }
  return {
    name: diagram?.getAttribute("name") || "Draw.io import",
    nodes,
    edges,
  };
}
export function parseDrawioPages(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("Invalid draw.io XML");
  const diagrams = [...doc.querySelectorAll("diagram")];
  if (!diagrams.length) return { pages: [parseDrawio(xml)], errors: [] };
  const pages = [],
    errors = [];
  diagrams.forEach((diagram, i) => {
    const name = diagram.getAttribute("name") || `Page ${i + 1}`;
    try {
      const raw =
        "<mxfile>" +
        new XMLSerializer().serializeToString(diagram) +
        "</mxfile>";
      pages.push({ ...parseDrawio(raw), name, sourceIndex: i });
    } catch (e) {
      errors.push({ name, message: e.message });
    }
  });
  return { pages, errors };
}
export function recognizeImport(raw, filename = "") {
  const input = String(raw || "").trim();
  if (input.startsWith("<")) return parseDrawio(input);
  const obj = JSON.parse(input);
  if (
    obj.type?.startsWith("excalidraw") ||
    filename.toLowerCase().endsWith(".excalidraw") ||
    (Array.isArray(obj.elements) && obj.elements.some((e) => e?.type))
  )
    return parseExcalidraw(obj);
  return null;
}
