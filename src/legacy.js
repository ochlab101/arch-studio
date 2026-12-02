// Converts exports from the original single-file Flow Studio v1 to React Flow v2.
export function convertLegacyProject(input) {
  if (!input || !Array.isArray(input.nodes) || !Array.isArray(input.edges))
    throw new Error("Invalid Flow Studio paper");
  if (input.nodes.every((n) => n.position && n.data)) return input;
  return {
    name: input.name || "Imported paper",
    description: input.description || "",
    nodes: input.nodes.map((n) => ({
      id: String(n.id),
      type: n.kind === "group" ? "group" : "component",
      position: { x: Number(n.x) || 0, y: Number(n.y) || 0 },
      style: { width: Number(n.w) || 170, height: Number(n.h) || 57 },
      data: {
        label: n.name || "Component",
        description: n.subtitle || "",
        icon: n.icon || "◈",
        iconUrl: "",
        color: n.color || "blue",
      },
    })),
    edges: input.edges.map((e) => ({
      id: String(e.id),
      source: String(e.from),
      target: String(e.to),
      type: "editable",
      data: {
        color: e.color || "blue",
        width: 2,
        dash: e.color === "purple" || e.color === "green" ? "dashed" : "solid",
        route: "step",
        arrow: true,
        label: e.label || "",
        waypoints: [],
      },
    })),
  };
}
