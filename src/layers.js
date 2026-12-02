// Determine a stable visual order for nodes and connections and move one item.
export function arrangeLayers(nodes, edges, type, id, direction) {
  const entries = [
    ...nodes.map((item, index) => ({
      type: "node",
      item,
      index,
      rank: Number.isFinite(item.zIndex)
        ? item.zIndex
        : item.type === "group"
          ? 0
          : 3,
    })),
    ...edges.map((item, index) => ({
      type: "edge",
      item,
      index,
      rank: Number.isFinite(item.zIndex) ? item.zIndex : 1,
    })),
  ].sort(
    (a, b) =>
      a.rank - b.rank ||
      (a.type === b.type ? a.index - b.index : a.type === "edge" ? -1 : 1),
  );
  const index = entries.findIndex((e) => e.type === type && e.item.id === id);
  if (index < 0 || !["front", "back"].includes(direction))
    return { nodes, edges };
  const [chosen] = entries.splice(index, 1);
  direction === "front" ? entries.push(chosen) : entries.unshift(chosen);
  const ranks = new Map(
    entries.map((e, i) => [e.type + ":" + e.item.id, i + 1]),
  );
  return {
    nodes: nodes.map((n) => ({ ...n, zIndex: ranks.get("node:" + n.id) })),
    edges: edges.map((e) => ({ ...e, zIndex: ranks.get("edge:" + e.id) })),
  };
}
