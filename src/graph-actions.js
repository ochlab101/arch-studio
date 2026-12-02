// Pure graph editing operations used by toolbar, keyboard shortcuts, and tests.
const clone = (value) => JSON.parse(JSON.stringify(value));

export function cleanDocument(nodes, edges) {
  // React Flow selection and measurement events are presentation state, not edits.
  return {
    nodes: nodes.map(({ selected, dragging, measured, resizing, ...node }) =>
      clone(node),
    ),
    edges: edges.map(({ selected, ...edge }) => clone(edge)),
  };
}

export class GraphHistory {
  constructor(limit = 100) {
    this.limit = limit;
    this.reset({ nodes: [], edges: [] });
  }
  reset(document) {
    this.past = [];
    this.future = [];
    this.pending = null;
    this.current = clone(document);
    this.signature = JSON.stringify(this.current);
  }
  observe(document) {
    const signature = JSON.stringify(document);
    if (signature === this.signature) return false;
    if (!this.pending) this.pending = clone(this.current);
    this.current = clone(document);
    this.signature = signature;
    return true;
  }
  commit() {
    if (!this.pending) return false;
    if (JSON.stringify(this.pending) !== this.signature) {
      this.past.push(this.pending);
      if (this.past.length > this.limit) this.past.shift();
      this.future = [];
    }
    this.pending = null;
    return true;
  }
  undo() {
    this.commit();
    if (!this.past.length) return null;
    this.future.push(clone(this.current));
    this.current = this.past.pop();
    this.signature = JSON.stringify(this.current);
    return clone(this.current);
  }
  redo() {
    this.commit();
    if (!this.future.length) return null;
    this.past.push(clone(this.current));
    this.current = this.future.pop();
    this.signature = JSON.stringify(this.current);
    return clone(this.current);
  }
  get canUndo() {
    return !!this.pending || this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}

export function makeClipboard(nodes, edges) {
  const chosenNodes = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
  const chosenEdges = edges.filter((e) => e.selected);
  if (!chosenNodes.size && !chosenEdges.length) return null;
  // A copied edge must bring its endpoints, otherwise it would be a dangling edge.
  for (const edge of chosenEdges) {
    chosenNodes.add(edge.source);
    chosenNodes.add(edge.target);
  }
  const copiedNodes = nodes.filter((n) => chosenNodes.has(n.id));
  const copiedEdges = edges.filter(
    (e) => chosenNodes.has(e.source) && chosenNodes.has(e.target),
  );
  return cleanDocument(copiedNodes, copiedEdges);
}

export function pasteClipboard(document, createId, offset = 35) {
  if (!document?.nodes?.length) return { nodes: [], edges: [] };
  const map = new Map(document.nodes.map((n) => [n.id, createId()]));
  const nodes = document.nodes.map((n) => {
    const node = clone(n);
    node.id = map.get(n.id);
    node.position = {
      x: (n.position?.x || 0) + offset,
      y: (n.position?.y || 0) + offset,
    };
    if (node.parentId) {
      if (map.has(node.parentId)) node.parentId = map.get(node.parentId);
      else delete node.parentId;
    }
    node.selected = true;
    return node;
  });
  const edges = document.edges
    .filter((e) => map.has(e.source) && map.has(e.target))
    .map((e) => {
      const edge = clone(e);
      edge.id = createId();
      edge.source = map.get(e.source);
      edge.target = map.get(e.target);
      edge.selected = false;
      if (edge.data?.waypoints)
        edge.data.waypoints = edge.data.waypoints.map((p) => ({
          ...p,
          x: p.x + offset,
          y: p.y + offset,
        }));
      return edge;
    });
  return { nodes, edges };
}

export function deleteSelection(nodes, edges) {
  const removed = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
  return {
    nodes: nodes.filter((n) => !removed.has(n.id)),
    edges: edges.filter(
      (e) => !e.selected && !removed.has(e.source) && !removed.has(e.target),
    ),
  };
}

export function isTypingTarget(target) {
  if (!target || typeof target.closest !== "function") return false;
  return !!target.closest(
    'input, textarea, select, [contenteditable="true"], [role="textbox"]',
  );
}
