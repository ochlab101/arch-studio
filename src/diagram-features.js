import { cleanDocument, pasteClipboard } from "./graph-actions.js";
const stripNode = ({
  selected,
  dragging,
  measured,
  resizing,
  className,
  ...n
}) => n;
const stripEdge = ({ selected, className, ...e }) => e;
export function compareDocuments(base, current) {
  const rows = [];
  for (const [kind, clean] of [
    ["nodes", stripNode],
    ["edges", stripEdge],
  ]) {
    const before = new Map((base[kind] || []).map((x) => [x.id, x])),
      after = new Map((current[kind] || []).map((x) => [x.id, x]));
    for (const [id, item] of after) {
      const old = before.get(id);
      const status = !old
        ? "added"
        : JSON.stringify(clean(item)) !== JSON.stringify(clean(old))
          ? "changed"
          : null;
      if (status)
        rows.push({
          id,
          kind,
          status,
          label: item.data?.label || item.id,
          from: item.source,
          to: item.target,
        });
    }
    for (const [id, item] of before)
      if (!after.has(id))
        rows.push({
          id,
          kind,
          status: "removed",
          label: item.data?.label || item.id,
          from: item.source,
          to: item.target,
        });
  }
  return rows;
}
export function createGroupTemplate(group, nodes, edges) {
  const x = group.position.x,
    y = group.position.y,
    w = Number(group.style?.width) || group.measured?.width || 0,
    h = Number(group.style?.height) || group.measured?.height || 0;
  const contained = nodes.filter((n) => {
    if (n.id === group.id) return true;
    if (n.parentId === group.id) return true;
    if (n.parentId || n.type === "group") return false;
    const nx =
        n.position.x + (Number(n.style?.width) || n.measured?.width || 0) / 2,
      ny =
        n.position.y + (Number(n.style?.height) || n.measured?.height || 0) / 2;
    return nx >= x && nx <= x + w && ny >= y && ny <= y + h;
  });
  const ids = new Set(contained.map((n) => n.id));
  const doc = cleanDocument(
    contained,
    edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
  );
  return doc;
}
export function instantiateGroup(template, createId, offset = 40) {
  return pasteClipboard(template, createId, offset);
}
