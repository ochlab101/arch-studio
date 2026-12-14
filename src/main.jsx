import { createId } from "./id.js";
import { comparisonCsv } from "./compare-csv.js";
import { componentShape } from "./component-shape.js";
import { arrangeLayers } from "./layers.js";
import {
  compareDocuments,
  createGroupTemplate,
  instantiateGroup,
} from "./diagram-features.js";
import { TechIconPicker } from "./components/tech-icon-picker.jsx";
import { glyph } from "./isometric.js";
import { localApi } from "./local-api.js";
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  createContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  NodeResizer,
  Handle,
  Position,
  ConnectionMode,
  MarkerType,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  getViewportForBounds,
  useReactFlow,
  useNodesState,
  useEdgesState,
  SelectionMode,
} from "@xyflow/react";
import {
  Layers3,
  Plus,
  ChevronDown,
  Pencil,
  Trash2,
  Copy,
  Save,
  Download,
  Upload,
  Image as ImageIcon,
  Search,
  Box,
  PanelRightClose,
  PanelRightOpen,
  FolderOpen,
  FilePlus2,
  Boxes,
  Type,
  Square,
  RotateCcw,
  Check,
  Cloud,
  AlertCircle,
  X,
  MoreHorizontal,
  History,
  Workflow,
  MousePointer2,
  GripVertical,
  ExternalLink,
  Grip,
  Link2,
  ZoomIn,
  Menu,
  Info,
  RefreshCw,
  FileJson,
  Undo2,
  Redo2,
  ClipboardPaste,
  Scissors,
  MousePointerSquareDashed,
} from "lucide-react";
import { toPng, toSvg } from "html-to-image";
import { convertLegacyProject } from "./legacy.js";
import { recognizeImport, parseDrawioPages } from "./import-adapters.js";
import {
  cleanDocument,
  GraphHistory,
  makeClipboard,
  pasteClipboard,
  deleteSelection,
  isTypingTarget,
} from "./graph-actions.js";
import "@xyflow/react/dist/style.css";
import "./style.css";

const compactWorkspace = () => window.matchMedia("(max-width: 800px)").matches;
const ISO_MODE =
  new URLSearchParams(window.location.search).get("mode") === "diagram";
const EditorContext = createContext(null);
const COLORS = {
  orange: { main: "#f26d28", pale: "#fff0e5" },
  blue: { main: "#3974ef", pale: "#e9f1ff" },
  purple: { main: "#9660e8", pale: "#f3eaff" },
  green: { main: "#12a991", pale: "#e7f9f5" },
  slate: { main: "#65738c", pale: "#eff2f6" },
  red: { main: "#ea5a5e", pale: "#fff0f0" },
  teal: { main: "#02a3ba", pale: "#e8f8fb" },
  pink: { main: "#e655a8", pale: "#fff0fa" },
  indigo: { main: "#5666cf", pale: "#eef0ff" },
  yellow: { main: "#e9b529", pale: "#fff9db" },
  brown: { main: "#a16d48", pale: "#f8efe8" },
  black: { main: "#293346", pale: "#e8ebf1" },
  lime: { main: "#80ab20", pale: "#f2f9df" },
  cyan: { main: "#18b0d7", pale: "#e5f8ff" },
};
const EDGE_COLORS = Object.fromEntries(
  Object.entries(COLORS).map(([k, v]) => [k, v.main]),
);
const uid = createId;
const shallow = (v) => JSON.parse(JSON.stringify(v));
const defaultEdgeData = () => ({
  color: "blue",
  width: ISO_MODE ? 4 : 3,
  dash: "solid",
  route: "step",
  arrow: true,
  label: "",
  waypoints: [],
});
function normalizeEdge(e) {
  return {
    ...e,
    type: "editable",
    data: { ...defaultEdgeData(), ...(e.data || {}) },
  };
}
function normalizeNode(n) {
  return {
    ...n,
    type: ["component", "group", "text", "anchor"].includes(n.type)
      ? n.type
      : "component",
    data: {
      ...(n.data || {}),
      ...(n.type === "component" ? { shapeKind: componentShape(n.data) } : {}),
    },
    style: {
      width: n.type === "text" ? 210 : n.type === "group" ? 400 : 188,
      height: n.type === "group" ? 245 : n.type === "text" ? 90 : 68,
      ...n.style,
    },
  };
}
const api = localApi;
const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsText(file);
  });
const download = (content, filename, type = "application/json") => {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
const filename = (name) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .slice(0, 55) || "paper";
const Positions = [
  [Position.Top, "top"],
  [Position.Right, "right"],
  [Position.Bottom, "bottom"],
  [Position.Left, "left"],
];
function Ports() {
  return Positions.map(([position, id]) => (
    <Handle
      key={id}
      type="source"
      id={id}
      position={position}
      className="node-handle"
    />
  ));
}
function Inline({
  value,
  onChange,
  className = "",
  multiline = false,
  title = "",
}) {
  const [editing, setEditing] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);
  if (editing) {
    const Tag = multiline ? "textarea" : "input";
    return (
      <Tag
        ref={ref}
        className={`inline-input nodrag nopan ${className}`}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || (!multiline && e.key === "Enter")) {
            e.preventDefault();
            setEditing(false);
          }
        }}
        onPointerDown={(e) => e.stopPropagation()}
        rows={multiline ? 3 : undefined}
      />
    );
  }
  return (
    <div
      title={title || "Double-click to edit"}
      className={`inline-text ${className}`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      {value || "Double-click to edit"}
    </div>
  );
}
function ComponentNode({ id, data, selected }) {
  const editor = useContext(EditorContext),
    color = COLORS[data.color] || COLORS.blue;
  if (data.importStyle === "original" && data.original) {
    const o = data.original,
      fill = /^(#[0-9a-f]{3,8}|transparent|none)$/i.test(o.fill)
        ? o.fill === "none"
          ? "transparent"
          : o.fill
        : "#ffffff",
      stroke = /^#[0-9a-f]{3,8}$/i.test(o.stroke) ? o.stroke : "#334155";
    return (
      <>
        <NodeResizer isVisible={selected} minWidth={40} minHeight={24} />
        <div
          className={
            "import-original shape-" +
            (/ellipse|diamond/.test(o.shape) ? o.shape : "rectangle")
          }
          style={{
            background: o.shape === "diamond" ? "transparent" : fill,
            borderColor: o.shape === "diamond" ? "transparent" : stroke,
            borderWidth: Math.min(8, Math.max(0, Number(o.strokeWidth) || 1)),
          }}
        >
          {o.shape === "diamond" && (
            <svg
              className="import-diamond"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <polygon
                points="50,1 99,50 50,99 1,50"
                fill={fill}
                stroke={stroke}
                strokeWidth={Math.min(
                  8,
                  Math.max(1, Number(o.strokeWidth) || 1),
                )}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          {data.iconUrl && <img src={data.iconUrl} alt="" />}
          <Inline
            value={data.label}
            className="import-original-label"
            onChange={(value) => editor.patchNode(id, { label: value })}
          />
        </div>
        <Ports />
      </>
    );
  }
  if (ISO_MODE) {
    const kind = componentShape(data);
    return (
      <>
        <NodeResizer
          isVisible={selected}
          minWidth={145}
          minHeight={145}
          lineClassName="resize-line"
          handleClassName="resize-handle"
          onResizeStart={editor.beginGesture}
          onResizeEnd={editor.endGesture}
        />
        <div className="iso-component">
          <div className="iso-art">
            <div
              className="iso-default-glyph"
              dangerouslySetInnerHTML={{
                __html: glyph(kind, color.main, data.iconUrl),
              }}
            />
          </div>
          <Inline
            className="iso-label"
            value={data.label}
            onChange={(value) => editor.patchNode(id, { label: value })}
          />
          {data.description && (
            <Inline
              className="iso-description"
              value={data.description}
              onChange={(value) => editor.patchNode(id, { description: value })}
            />
          )}
        </div>
        <Ports />
      </>
    );
  }
  return (
    <>
      <NodeResizer
        isVisible={selected}
        minWidth={132}
        minHeight={54}
        lineClassName="resize-line"
        handleClassName="resize-handle"
        onResizeStart={editor.beginGesture}
        onResizeEnd={editor.endGesture}
      />
      <div className="component-card" style={{ height: "100%" }}>
        <div
          className="node-icon"
          style={{ background: color.pale, color: color.main }}
        >
          {data.iconUrl ? (
            <img alt="" draggable={false} src={data.iconUrl} />
          ) : (
            <span>{data.icon || "◈"}</span>
          )}
        </div>
        <div className="component-text">
          <Inline
            className="component-name"
            value={data.label}
            onChange={(value) => editor.patchNode(id, { label: value })}
          />
          {data.description && (
            <Inline
              className="component-subtitle"
              value={data.description}
              onChange={(value) => editor.patchNode(id, { description: value })}
            />
          )}
        </div>
      </div>
      <Ports />
    </>
  );
}
function GroupNode({ id, data, selected }) {
  const editor = useContext(EditorContext),
    color = COLORS[data.color] || COLORS.orange;
  const orig = data.importStyle === "original" ? data.original : null;
  return (
    <div
      className={"group-node" + (orig ? " imported-group" : "")}
      style={{
        "--group-color": color.main,
        "--group-pale": color.pale,
        ...(orig
          ? {
              background: /^#[0-9a-f]{3,8}$/i.test(orig.fill)
                ? orig.fill + "33"
                : "transparent",
              borderColor: /^#[0-9a-f]{3,8}$/i.test(orig.stroke)
                ? orig.stroke
                : "transparent",
            }
          : {}),
      }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={170}
        minHeight={110}
        lineClassName="resize-line"
        handleClassName="resize-handle"
        onResizeStart={editor.beginGesture}
        onResizeEnd={editor.endGesture}
      />
      {data.label && (
        <Inline
          className={
            "group-name " +
            (orig?.verticalAlign === "bottom" ? "group-label-bottom" : "")
          }
          value={data.label}
          onChange={(value) => editor.patchNode(id, { label: value })}
        />
      )}
    </div>
  );
}
function TextNode({ id, data, selected }) {
  const editor = useContext(EditorContext);
  return (
    <div
      className="text-node"
      style={{
        fontSize: (data.fontSize || 17) + "px",
        color: data.textColor || "#192640",
        fontWeight: data.bold ? 750 : 500,
      }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={95}
        minHeight={42}
        lineClassName="resize-line"
        handleClassName="resize-handle"
        onResizeStart={editor.beginGesture}
        onResizeEnd={editor.endGesture}
      />
      <Inline
        multiline
        className="text-node-content"
        value={data.label}
        onChange={(value) => editor.patchNode(id, { label: value })}
      />
    </div>
  );
}
function EditableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data = {},
  selected,
  markerEnd,
}) {
  const editor = useContext(EditorContext),
    flow = useReactFlow();
  const c = EDGE_COLORS[data.color] || EDGE_COLORS.blue;
  const waypoints = data.waypoints || [],
    pathRef = useRef(null);
  const [labelPoint, setLabelPoint] = useState(null);
  let path, lx, ly;
  if (waypoints.length) {
    const coords = [
      { x: sourceX, y: sourceY },
      ...waypoints,
      { x: targetX, y: targetY },
    ];
    path = coords.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
    const mid = coords[Math.floor((coords.length - 1) / 2)],
      next = coords[Math.floor((coords.length - 1) / 2) + 1];
    lx = (mid.x + next.x) / 2;
    ly = (mid.y + next.y) / 2;
  } else {
    const route = data.route || "step",
      args = {
        sourceX,
        sourceY,
        targetX,
        targetY,
        sourcePosition,
        targetPosition,
      };
    const result =
      route === "straight"
        ? getStraightPath(args)
        : route === "smooth"
          ? getBezierPath(args)
          : getSmoothStepPath({ ...args, borderRadius: 11, offset: 23 });
    [path, lx, ly] = result;
  }
  useEffect(() => {
    const p = pathRef.current;
    if (!p || !Number.isFinite(data.labelPosition)) {
      setLabelPoint(null);
      return;
    }
    try {
      const point = p.getPointAtLength(
        p.getTotalLength() * Math.max(0, Math.min(1, data.labelPosition)),
      );
      setLabelPoint({ x: point.x, y: point.y });
    } catch {
      setLabelPoint(null);
    }
  }, [path, data.labelPosition]);
  const moveLabel = (e) => {
    if (e.button !== 0 || e.target.closest("input,textarea")) return;
    e.stopPropagation();
    e.preventDefault();
    editor.beginGesture();
    const p = pathRef.current;
    if (!p) {
      editor.endGesture();
      return;
    }
    const move = (ev) => {
      try {
        const pos = flow.screenToFlowPosition({ x: ev.clientX, y: ev.clientY }),
          length = p.getTotalLength();
        if (!length) return;
        let best = Infinity,
          bestT = 0;
        for (let i = 0; i <= 120; i++) {
          const t = i / 120,
            pt = p.getPointAtLength(length * t),
            d = (pt.x - pos.x) ** 2 + (pt.y - pos.y) ** 2;
          if (d < best) {
            best = d;
            bestT = t;
          }
        }
        editor.patchEdge(id, { labelPosition: bestT });
      } catch {}
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      editor.endGesture();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    window.addEventListener("pointercancel", up, { once: true });
  };
  const movePoint = (index, e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    editor.beginGesture();
    const move = (ev) =>
      editor.patchWaypoint(
        id,
        index,
        flow.screenToFlowPosition({ x: ev.clientX, y: ev.clientY }),
      );
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      editor.endGesture();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
  };
  const packetRadius = Math.max(5, (Number(data.width) || 4) * 1.8);
  return (
    <>
      <path
        ref={pathRef}
        d={path}
        fill="none"
        stroke="none"
        pointerEvents="none"
      />
      <defs>
        <marker
          id={`flow-arrow-${id}`}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={c} />
        </marker>
      </defs>

      <BaseEdge
        id={id}
        path={path}
        markerStart={
          ["both", "reverse"].includes(data.direction)
            ? `url(#flow-arrow-${id})`
            : undefined
        }
        markerEnd={
          (data.direction || (data.arrow === false ? "none" : "forward")) ===
            "forward" || data.direction === "both"
            ? `url(#flow-arrow-${id})`
            : undefined
        }
        interactionWidth={24}
        style={{
          stroke: c,
          strokeWidth: (data.width || 2) + (selected ? 0.4 : 0),
          strokeDasharray:
            data.dash === "dashed"
              ? "7 5"
              : data.dash === "dotted"
                ? "2 5"
                : undefined,
          strokeLinecap: "round",
        }}
      />
      {ISO_MODE && editor.playing && (
        <g className="flow-packets" pointerEvents="none">
          {[0, 1].map((i) => (
            <React.Fragment key={i}>
              <circle
                r={packetRadius}
                fill="#31b7d0"
                stroke="white"
                strokeWidth={Math.max(1.5, packetRadius * 0.22)}
              >
                <animateMotion
                  dur="2.6s"
                  begin={`${i * -1.3}s`}
                  repeatCount="indefinite"
                  path={path}
                />
              </circle>
              <circle
                r={packetRadius}
                fill="#f1a64c"
                stroke="white"
                strokeWidth={Math.max(1.5, packetRadius * 0.22)}
              >
                <animateMotion
                  dur="2.6s"
                  begin={`${i * -1.3}s`}
                  repeatCount="indefinite"
                  path={path}
                  keyPoints="1;0"
                  keyTimes="0;1"
                  calcMode="linear"
                />
              </circle>
            </React.Fragment>
          ))}
        </g>
      )}
      {selected &&
        waypoints.map((p, index) => (
          <circle
            key={`${id}-${index}`}
            cx={p.x}
            cy={p.y}
            r="7"
            fill="#fff"
            stroke={c}
            strokeWidth="2.5"
            className="point-control"
            onPointerDown={(e) => movePoint(index, e)}
            onContextMenu={(e) => {
              e.stopPropagation();
              e.preventDefault();
              editor.removeWaypoint(id, index);
            }}
          />
        ))}
      {(data.label || selected) && (
        <EdgeLabelRenderer>
          <div
            onPointerDown={moveLabel}
            className={`edge-label ${selected ? "edge-label-selected" : ""} nodrag nopan`}
            style={{
              transform: `translate(-50%,-50%) translate(${labelPoint?.x ?? lx}px,${labelPoint?.y ?? ly}px)`,
              pointerEvents: "all",
              cursor: "grab",
              fontWeight: data.labelBold === false ? 400 : 700,
            }}
          >
            <Inline
              value={data.label || "label"}
              onChange={(value) => editor.patchEdge(id, { label: value })}
            />
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
function AnchorNode() {
  return (
    <div className="import-anchor">
      <Ports />
    </div>
  );
}
const nodeTypes = {
  component: ComponentNode,
  group: GroupNode,
  text: TextNode,
  anchor: AnchorNode,
};
const edgeTypes = { editable: EditableEdge };
function IconGraphic({ component, size = 30 }) {
  const c = COLORS[component?.color] || COLORS.blue;
  return (
    <span
      className="icon-graphic"
      style={{ width: size, height: size, background: c.pale, color: c.main }}
    >
      {component?.iconUrl ? (
        <img src={component.iconUrl} alt="" />
      ) : (
        <span>{component?.icon || "◈"}</span>
      )}
    </span>
  );
}
function DimensionInput({ value, onCommit, min = 40 }) {
  const [draft, setDraft] = useState(String(Math.round(value)));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(String(Math.round(value)));
  }, [value, editing]);
  const commit = () => {
    setEditing(false);
    const n = Number(draft);
    if (draft.trim() && Number.isFinite(n) && n >= min) onCommit(n);
    else setDraft(String(Math.round(value)));
  };
  return (
    <input
      className="form-input"
      type="number"
      min={min}
      value={draft}
      onFocus={() => setEditing(true)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(String(Math.round(value)));
          e.currentTarget.blur();
        }
      }}
    />
  );
}
function AutoDetails({ value, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = "auto";
      ref.current.style.height = Math.max(96, ref.current.scrollHeight) + "px";
    }
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="form-input"
      rows={4}
      style={{ resize: "vertical", overflow: "hidden" }}
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
const readImageDataUrl = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error("Choose an image"));
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 1024 * 1024
    )
      return reject(new Error("PNG, JPEG, or WebP up to 1 MB"));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });
const safeLink = (value) => {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
};
function Field({ label, children, hint }) {
  return (
    <label className="field-label-wrap">
      <span className="field-label">{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
function ColorPicker({ value, onChange }) {
  return (
    <div className="color-palette">
      {Object.entries(COLORS).map(([key, v]) => (
        <button
          key={key}
          className={`swatch ${value === key ? "active" : ""}`}
          style={{ background: v.main }}
          title={key}
          type="button"
          onClick={() => onChange(key)}
        />
      ))}
    </div>
  );
}

function IconUploadButton({ onUploaded }) {
  const ref = useRef(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const handle = async (file) => {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError("PNG, JPEG, WebP · 2 MB max");
      return;
    }
    try {
      setBusy(true);
      setError("");
      const r = await api("/api/assets", {
        method: "POST",
        body: file,
        headers: { "Content-Type": file.type },
      });
      onUploaded(r.url);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  };
  return (
    <div className="direct-icon-upload">
      <input
        hidden
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => handle(e.target.files?.[0])}
      />
      <button
        className="button light"
        onClick={() => ref.current?.click()}
        disabled={busy}
      >
        <Upload size={14} />
        {busy ? "Uploading…" : "Upload icon"}
      </button>
      {error && <small className="inline-error">{error}</small>}
    </div>
  );
}
function Modal({ title, subtitle, onClose, children, footer }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="modal-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        {children}
        {footer && <footer className="modal-actions">{footer}</footer>}
      </div>
    </div>
  );
}

function FlowStudio() {
  const [nodes, setNodes, onNodesChangeBase] = useNodesState([]);
  const [edges, setEdges, onEdgesChangeBase] = useEdgesState([]);
  const [projects, setProjects] = useState([]),
    [projectId, setProjectId] = useState(""),
    [selectedPages, setSelectedPages] = useState([]),
    [importProjectTarget, setImportProjectTarget] = useState("new");
  const [papers, setPapers] = useState([]),
    [components, setComponents] = useState([]),
    [activeId, setActiveId] = useState(null);
  const [meta, setMeta] = useState({ name: "", description: "" });
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [saveState, setSaveState] = useState("saved");
  const [panel, setPanel] = useState("library"),
    [selected, setSelected] = useState(null),
    [search, setSearch] = useState("");
  const [editingComponent, setEditingComponent] = useState(null),
    [templatePreset, setTemplatePreset] = useState(null),
    [componentModal, setComponentModal] = useState(false),
    [historyOpen, setHistoryOpen] = useState(false),
    [revisions, setRevisions] = useState([]);
  const [contextMenu, setContextMenu] = useState(null),
    [notice, setNotice] = useState(""),
    [pageContext, setPageContext] = useState(null),
    [findOpen, setFindOpen] = useState(false),
    [findQuery, setFindQuery] = useState("");
  const [baseline, setBaseline] = useState(null),
    [showCompare, setShowCompare] = useState(false),
    [groupTemplates, setGroupTemplates] = useState(() => {
      try {
        return JSON.parse(
          localStorage.getItem("atlas-group-templates-v1") || "[]",
        );
      } catch {
        return [];
      }
    });
  const [paperMenu, setPaperMenu] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  const [exportBackground, setExportBackground] = useState("transparent");
  const [helpTopic, setHelpTopic] = useState(""),
    [resetOpen, setResetOpen] = useState(false);
  const [renameDialog, setRenameDialog] = useState(null),
    [deleteProjectOpen, setDeleteProjectOpen] = useState(false),
    [renameBusy, setRenameBusy] = useState(false);
  useEffect(() => {
    const close = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const current = target.closest("details.menu-wrap");
      const action = target.closest(".compact-menu button");
      document.querySelectorAll("details.menu-wrap[open]").forEach((menu) => {
        if (menu !== current || action) menu.open = false;
      });
    };
    const key = (event) => {
      if (event.key === "Escape")
        document.querySelectorAll("details.menu-wrap[open]").forEach((menu) => {
          menu.open = false;
          menu.querySelector("summary")?.focus();
        });
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", key);
    };
  }, []);
  const [theme, setTheme] = useState(
      () => localStorage.getItem("studio-theme") || "light",
    ),
    [font, setFont] = useState(
      () => localStorage.getItem("studio-font") || "system",
    );
  const [brandLogo, setBrandLogo] = useState(
    () => localStorage.getItem("studio-brand-logo") || "",
  );
  const [brandLogoError, setBrandLogoError] = useState("");
  useEffect(() => {
    localStorage.setItem("studio-theme", theme);
    localStorage.setItem("studio-font", font);
  }, [theme, font]);
  const transparentExport = exportBackground === "transparent";
  const exportColor =
    exportBackground === "canvas"
      ? ISO_MODE
        ? "#f8f4eb"
        : "#f7f9fd"
      : "#f9fbff";
  const libraryImportRef = useRef(null);
  const [panMode, setPanMode] = useState(true);
  const [playing, setPlaying] = useState(
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [tool, setTool] = useState("select");
  const [connectFrom, setConnectFrom] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => !compactWorkspace()),
    [inspectorOpen, setInspectorOpen] = useState(() => !compactWorkspace());
  const [saving, setSaving] = useState(false);
  const [historySize, setHistorySize] = useState({ undo: 0, redo: 0 });
  const [clipboardAvailable, setClipboardAvailable] = useState(false);
  const historyRef = useRef(new GraphHistory(100)),
    historyPaperRef = useRef(null),
    historyTimerRef = useRef(null),
    gestureRef = useRef(false),
    clipboardRef = useRef(null),
    pasteCountRef = useRef(0);
  const actionsRef = useRef({});
  const flow = useReactFlow(),
    wrapperRef = useRef(null),
    revisionRef = useRef(1),
    dirtyRef = useRef(false),
    savingRef = useRef(null),
    activeRef = useRef(null),
    draftRef = useRef(null);
  draftRef.current = { activeId, meta, nodes, edges };
  const flash = (text) => {
    setNotice(text);
    setTimeout(() => setNotice(""), 3200);
  };
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setSaveState("unsaved");
  }, []);
  const syncHistorySize = useCallback(() => {
    const h = historyRef.current,
      undo = h.past.length + (h.pending ? 1 : 0),
      redo = h.future.length;
    setHistorySize((prev) =>
      prev.undo === undo && prev.redo === redo ? prev : { undo, redo },
    );
  }, []);
  const flushHistory = useCallback(() => {
    clearTimeout(historyTimerRef.current);
    historyTimerRef.current = null;
    if (
      historyPaperRef.current === draftRef.current.activeId &&
      draftRef.current.activeId
    )
      historyRef.current.observe(
        cleanDocument(draftRef.current.nodes, draftRef.current.edges),
      );
    historyRef.current.commit();
    syncHistorySize();
  }, [syncHistorySize]);
  const beginGesture = useCallback(() => {
    flushHistory();
    gestureRef.current = true;
  }, [flushHistory]);
  const endGesture = useCallback(() => {
    gestureRef.current = false;
    clearTimeout(historyTimerRef.current);
    historyTimerRef.current = setTimeout(flushHistory, 70);
  }, [flushHistory]);
  useEffect(() => {
    if (!activeId || historyPaperRef.current !== activeId) return;
    if (!historyRef.current.observe(cleanDocument(nodes, edges))) return;
    syncHistorySize();
    clearTimeout(historyTimerRef.current);
    if (!gestureRef.current)
      historyTimerRef.current = setTimeout(flushHistory, 400);
  }, [nodes, edges, activeId]);
  useEffect(() => () => clearTimeout(historyTimerRef.current), []);
  const applyDocument = (doc) => {
    setNodes(doc.nodes.map((n) => ({ ...n, selected: false })));
    setEdges(doc.edges.map((e) => ({ ...e, selected: false })));
    setSelected(null);
    setContextMenu(null);
    markDirty();
    syncHistorySize();
  };
  const undo = () => {
    if (!activeId) return;
    flushHistory();
    const doc = historyRef.current.undo();
    if (doc) applyDocument(doc);
  };
  const redo = () => {
    if (!activeId) return;
    flushHistory();
    const doc = historyRef.current.redo();
    if (doc) applyDocument(doc);
  };
  const patchNode = useCallback(
    (id, changes) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === id
            ? {
                ...n,
                data: {
                  ...n.data,
                  ...(n.type === "component" && !n.data?.shapeKind
                    ? { shapeKind: componentShape(n.data) }
                    : {}),
                  ...changes,
                },
              }
            : n,
        ),
      );
      markDirty();
    },
    [setNodes, markDirty],
  );
  const patchNodeStyle = useCallback(
    (id, changes) => {
      setNodes((prev) =>
        prev.map((n) =>
          n.id === id
            ? {
                ...n,
                ...("width" in changes ? { width: changes.width } : {}),
                ...("height" in changes ? { height: changes.height } : {}),
                style: { ...n.style, ...changes },
              }
            : n,
        ),
      );
      markDirty();
    },
    [setNodes, markDirty],
  );
  const setLayer = (type, id, direction) => {
    if (!id) return;
    const result = arrangeLayers(nodes, edges, type, id, direction);
    setNodes(result.nodes);
    setEdges(result.edges);
    markDirty();
    setContextMenu(null);
    flash(direction === "front" ? "Moved to front" : "Moved to back");
  };
  const patchEdge = useCallback(
    (id, changes) => {
      setEdges((prev) =>
        prev.map((e) =>
          e.id === id ? { ...e, data: { ...e.data, ...changes } } : e,
        ),
      );
      markDirty();
    },
    [setEdges, markDirty],
  );
  const patchWaypoint = useCallback(
    (id, index, point) => {
      setEdges((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                data: {
                  ...e.data,
                  waypoints: (e.data.waypoints || []).map((p, i) =>
                    i === index ? point : p,
                  ),
                },
              }
            : e,
        ),
      );
      markDirty();
    },
    [setEdges, markDirty],
  );
  const removeWaypoint = useCallback(
    (id, index) => {
      setEdges((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                data: {
                  ...e.data,
                  waypoints: (e.data.waypoints || []).filter(
                    (_, i) => i !== index,
                  ),
                },
              }
            : e,
        ),
      );
      markDirty();
    },
    [setEdges, markDirty],
  );
  const editorContext = useMemo(
    () => ({
      patchNode,
      patchEdge,
      patchWaypoint,
      removeWaypoint,
      beginGesture,
      endGesture,
      playing,
    }),
    [
      patchNode,
      patchEdge,
      patchWaypoint,
      removeWaypoint,
      beginGesture,
      endGesture,
      playing,
    ],
  );
  const onNodesChange = useCallback(
    (changes) => {
      onNodesChangeBase(changes);
      const resized = changes.filter(
        (c) => c.type === "dimensions" && c.resizing && c.dimensions,
      );
      if (resized.length)
        setNodes((prev) =>
          prev.map((n) => {
            const c = resized.find((x) => x.id === n.id);
            return c
              ? {
                  ...n,
                  style: {
                    ...n.style,
                    width: c.dimensions.width,
                    height: c.dimensions.height,
                  },
                }
              : n;
          }),
        );
      if (
        changes.some(
          (c) =>
            c.type === "position" ||
            c.type === "remove" ||
            c.type === "add" ||
            (c.type === "dimensions" && c.resizing),
        )
      )
        markDirty();
    },
    [onNodesChangeBase, markDirty],
  );
  const onSelectionChange = useCallback(({ nodes: ns, edges: es }) => {
    const total = ns.length + es.length;
    const item =
      total > 1
        ? { type: "multi", count: total, nodes: ns.length, edges: es.length }
        : ns.length === 1
          ? { type: "node", id: ns[0].id }
          : es.length === 1
            ? { type: "edge", id: es[0].id }
            : null;
    setSelected((prev) =>
      JSON.stringify(prev) === JSON.stringify(item) ? prev : item,
    );
  }, []);
  const onEdgesChange = useCallback(
    (changes) => {
      onEdgesChangeBase(changes);
      if (changes.some((c) => c.type !== "select")) markDirty();
    },
    [onEdgesChangeBase, markDirty],
  );
  const refreshList = async () => {
    setPapers(await api("/api/papers"));
  };
  const loadPaper = async (id) => {
    setContextMenu(null);
    setSelected(null);
    setError("");
    const paper = await api(`/api/papers/${id}`);
    try {
      let saved = JSON.parse(
        localStorage.getItem("atlas-baseline-v1:" + id) || "null",
      );
      if (!saved) {
        saved = {
          ...cleanDocument(paper.nodes || [], paper.edges || []),
          date: new Date().toISOString(),
          name: paper.name,
        };
        localStorage.setItem("atlas-baseline-v1:" + id, JSON.stringify(saved));
      }
      setBaseline(saved);
    } catch {
      setBaseline(null);
      flash("Automatic baseline could not be saved.");
    }
    setShowCompare(false);
    const nextNodes = (paper.nodes || []).map((n) => ({
        ...normalizeNode(n),
        selected: false,
      })),
      nextEdges = (paper.edges || []).map((e) => ({
        ...normalizeEdge(e),
        selected: false,
      }));
    clearTimeout(historyTimerRef.current);
    gestureRef.current = false;
    historyPaperRef.current = id;
    historyRef.current.reset(cleanDocument(nextNodes, nextEdges));
    syncHistorySize();
    pasteCountRef.current = 0;
    activeRef.current = id;
    sessionStorage.setItem("studio-active-page", id);
    setActiveId(id);
    setNodes(nextNodes);
    setEdges(nextEdges);
    setMeta({ name: paper.name, description: paper.description });
    revisionRef.current = paper.revision;
    dirtyRef.current = false;
    setSaveState("saved");
    setTimeout(
      () => flow.fitView({ padding: 0.18, duration: 380, maxZoom: 1 }),
      70,
    );
  };
  useEffect(() => {
    (async () => {
      try {
        const [p, c, projectsList] = await Promise.all([
          api("/api/papers"),
          api("/api/components"),
          api("/api/projects"),
        ]);
        setPapers(p);
        setComponents(c);
        setProjects(projectsList);
        const first = p[0]?.projectId || projectsList[0]?.id || "";
        setProjectId(first);
        const last = p.find(
          (x) => x.id === sessionStorage.getItem("studio-active-page"),
        );
        if (last) setProjectId(last.projectId);
        if (p.length) await loadPaper((last || p[0]).id);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  async function saveNow() {
    if (savingRef.current) {
      const ok = await savingRef.current;
      if (!ok) return false;
      if (dirtyRef.current) return saveNow();
      return true;
    }
    if (!dirtyRef.current || !draftRef.current.activeId) return true;
    const snap = shallow(draftRef.current);
    dirtyRef.current = false;
    setSaving(true);
    setSaveState("saving");
    const job = (async () => {
      try {
        const res = await api(`/api/papers/${snap.activeId}`, {
          method: "PUT",
          body: JSON.stringify({
            ...snap.meta,
            nodes: snap.nodes,
            edges: snap.edges,
            expectedRevision: revisionRef.current,
          }),
        });
        revisionRef.current = res.revision;
        setPapers((prev) =>
          prev.map((p) =>
            p.id === res.id
              ? {
                  ...p,
                  name: res.name,
                  description: res.description,
                  revision: res.revision,
                  updatedAt: res.updatedAt,
                }
              : p,
          ),
        );
        if (!dirtyRef.current) setSaveState("saved");
        return true;
      } catch (e) {
        dirtyRef.current = true;
        setSaveState("error");
        setError(e.message);
        return false;
      } finally {
        setSaving(false);
        savingRef.current = null;
      }
    })();
    savingRef.current = job;
    const ok = await job;
    if (ok && dirtyRef.current) return saveNow();
    return ok;
  }
  useEffect(() => {
    if (!activeId || !dirtyRef.current || saveState === "error") return;
    const timer = setTimeout(() => {
      saveNow();
    }, 1300);
    return () => clearTimeout(timer);
  }, [nodes, edges, meta, activeId, saveState]);
  async function switchPaper(id) {
    if (id === activeId) return;
    const ok = await saveNow();
    if (!ok) return;
    try {
      await loadPaper(id);
    } catch (e) {
      setError(e.message);
    }
  }
  async function createPaper(name = "Untitled Architecture", copyFrom = null) {
    const ok = await saveNow();
    if (!ok) return;
    try {
      const newP = await api("/api/papers", {
        method: "POST",
        body: JSON.stringify({
          name,
          projectId,
          description:
            copyFrom?.description || "Architecture, data flow & infrastructure",
          nodes: copyFrom?.nodes || [],
          edges: copyFrom?.edges || [],
        }),
      });
      await refreshList();
      await loadPaper(newP.id);
      flash("New page created");
      setPaperMenu(false);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  const switchProject = async (id) => {
    if (!(await saveNow())) return;
    setProjectId(id);
    const first = papers.find((p) => p.projectId === id);
    if (first) await loadPaper(first.id);
    else {
      activeRef.current = null;
      setActiveId(null);
      setNodes([]);
      setEdges([]);
      setMeta({ name: "", description: "" });
      dirtyRef.current = false;
    }
  };
  const createProject = async () => {
    const name = window.prompt("New project name");
    if (!name?.trim()) return;
    if (!(await saveNow())) return;
    try {
      const p = await api("/api/projects", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setProjects(await api("/api/projects"));
      await switchProject(p.id);
    } catch (e) {
      setError(e.message);
    }
  };
  const renameProject = () => {
    const p = projects.find((x) => x.id === projectId);
    if (p) setRenameDialog({ type: "project", id: p.id, value: p.name });
  };
  const applyRename = async () => {
    if (!renameDialog || renameBusy) return;
    const item = renameDialog,
      name = item.value.trim();
    if (!name) {
      setRenameDialog(null);
      return;
    }
    setRenameBusy(true);
    try {
      if (!(await saveNow())) return;
      if (item.type === "project") {
        await api("/api/projects/" + item.id, {
          method: "PUT",
          body: JSON.stringify({ name }),
        });
        setProjects(await api("/api/projects"));
      } else {
        const doc = await api("/api/papers/" + item.id);
        await api("/api/papers/" + item.id, {
          method: "PUT",
          body: JSON.stringify({
            ...doc,
            name,
            expectedRevision: doc.revision,
          }),
        });
        await refreshList();
        if (activeRef.current === item.id) await loadPaper(item.id);
      }
      setRenameDialog(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setRenameBusy(false);
    }
  };
  const deleteProject = async () => {
    try {
      if (!(await saveNow())) return;
      await api("/api/projects/" + projectId, { method: "DELETE" });
      const [ps, all] = await Promise.all([
        api("/api/projects"),
        api("/api/papers"),
      ]);
      setProjects(ps);
      setPapers(all);
      setDeleteProjectOpen(false);
      const next = ps[0];
      setProjectId(next?.id || "");
      const first = all.find((p) => p.projectId === next?.id);
      if (first) await loadPaper(first.id);
      else {
        activeRef.current = null;
        setActiveId(null);
        setNodes([]);
        setEdges([]);
        setMeta({ name: "", description: "" });
        dirtyRef.current = false;
      }
      flash("Project deleted");
    } catch (e) {
      setError(e.message);
    }
  };
  const exportProject = async () => {
    if (!(await saveNow())) return;
    try {
      const data = await api("/api/projects/" + projectId + "/export");
      const portable = {
        ...data,
        version: 2,
        components: components.filter((c) => !c.isBuiltin),
        groupTemplates,
        preferences: { theme, font },
        brandLogo,
      };
      download(
        JSON.stringify(portable, null, 2),
        filename(data.project.name) + "-project.json",
      );
      flash(
        "Project exported with its custom library, templates and image assets",
      );
    } catch (e) {
      setError(e.message);
    }
  };
  const importProjectData = async (doc) => {
    if (
      !Array.isArray(doc.pages) ||
      doc.format !== "flow-studio-project" ||
      ![1, 2].includes(doc.version)
    )
      throw Error("Invalid project file");
    if (!(await saveNow())) return;
    const result = await api("/api/projects/import", {
      method: "POST",
      body: JSON.stringify({
        name: (doc.project?.name || "Imported project") + " (import)",
        pages: doc.pages,
      }),
    });
    if (doc.version >= 2) {
      if (Array.isArray(doc.components) && doc.components.length) {
        await api("/api/components/import", {
          method: "POST",
          body: JSON.stringify({ components: doc.components }),
        });
        setComponents(await api("/api/components"));
      }
      if (validGroups(doc.groupTemplates)) {
        const next = [
          ...groupTemplates,
          ...doc.groupTemplates.map((t) => ({ ...t, id: uid() })),
        ];
        localStorage.setItem("atlas-group-templates-v1", JSON.stringify(next));
        setGroupTemplates(next);
      }
      if (doc.preferences) {
        const nextTheme = doc.preferences.theme === "night" ? "night" : "light",
          nextFont = ["serif", "mono", "system"].includes(doc.preferences.font)
            ? doc.preferences.font
            : "system";
        setTheme(nextTheme);
        setFont(nextFont);
        localStorage.setItem("studio-theme", nextTheme);
        localStorage.setItem("studio-font", nextFont);
      }
      if (
        typeof doc.brandLogo === "string" &&
        (!doc.brandLogo ||
          /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
            doc.brandLogo,
          ))
      ) {
        localStorage.setItem("studio-brand-logo", doc.brandLogo);
        setBrandLogo(doc.brandLogo);
      }
    }
    setProjects(await api("/api/projects"));
    setPapers(await api("/api/papers"));
    setProjectId(result.project.id);
    if (result.ids[0]) await loadPaper(result.ids[0]);
    flash(`${result.ids.length} page импортлов`);
  };
  const movePage = async (id, direction) => {
    try {
      await api("/api/papers/" + id + "/move", {
        method: "POST",
        body: JSON.stringify({ direction }),
      });
      await refreshList();
    } catch (e) {
      setError(e.message);
    }
  };
  const duplicateProject = async () => {
    if (!(await saveNow())) return;
    try {
      const doc = await api("/api/projects/" + projectId + "/export");
      await importProjectData(doc);
    } catch (e) {
      setError(e.message);
    }
  };
  const renamePage = (p) =>
    setRenameDialog({
      type: "page",
      id: p.id,
      value: p.id === activeId ? meta.name : p.name,
    });
  async function deletePaper(targetId = activeId) {
    const target = papers.find((p) => p.id === targetId);
    if (!target || !window.confirm(`Delete page “${target.name}” permanently?`))
      return;
    try {
      if (!(await saveNow())) return;
      await api(`/api/papers/${targetId}`, { method: "DELETE" });
      const p = await api("/api/papers");
      setPapers(p);
      if (targetId === activeRef.current) {
        const remaining = p.filter((x) => x.projectId === projectId);
        if (remaining.length) await loadPaper(remaining[0].id);
        else {
          clearTimeout(historyTimerRef.current);
          historyPaperRef.current = null;
          historyRef.current.reset({ nodes: [], edges: [] });
          syncHistorySize();
          setActiveId(null);
          activeRef.current = null;
          setNodes([]);
          setEdges([]);
          setMeta({ name: "", description: "" });
        }
      }
      setPaperMenu(false);
      setPageContext(null);
      flash("Page deleted");
    } catch (e) {
      setError(e.message);
    }
  }
  const addNode = (template, position) => {
    const n = {
      id: uid(),
      type: "component",
      position:
        position ||
        flow.screenToFlowPosition({
          x: window.innerWidth * 0.51,
          y: window.innerHeight * 0.49,
        }),
      style: { width: 190, height: ISO_MODE ? 190 : 68 },
      data: {
        label: template.name,
        description: template.description,
        details: template.details || "",
        link: template.link || "",
        icon: template.icon,
        color: template.color,
        iconUrl: template.iconUrl || "",
        templateId: template.id,
        shapeKind: componentShape({
          templateId: template.id,
          label: template.name,
          shapeKind: template.shapeKind,
        }),
      },
    };
    n.selected = true;
    setNodes((prev) => [
      ...prev.map((item) => ({ ...item, selected: false })),
      n,
    ]);
    setEdges((prev) => prev.map((e) => ({ ...e, selected: false })));
    setSelected({ type: "node", id: n.id });
    markDirty();
  };
  const onConnect = useCallback(
    (conn) => {
      if (!conn.source || !conn.target || conn.source === conn.target) return;
      const e = {
        id: uid(),
        source: conn.source,
        target: conn.target,
        sourceHandle: conn.sourceHandle,
        targetHandle: conn.targetHandle,
        type: "editable",
        data: {
          ...defaultEdgeData(),
          color: tool === "monitor" ? "purple" : "blue",
        },
      };
      setEdges((prev) => [...prev, e]);
      markDirty();
    },
    [setEdges, markDirty, tool],
  );
  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const id = event.dataTransfer.getData("application/flow-component");
      const c = components.find((x) => x.id === id);
      if (c)
        addNode(
          c,
          flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
        );
    },
    [components, nodes, flow],
  );
  const addGroup = () => {
    const id = uid();
    setNodes((prev) => [
      {
        id,
        type: "group",
        selected: true,
        position: flow.screenToFlowPosition({
          x: window.innerWidth * 0.48,
          y: window.innerHeight * 0.38,
        }),
        style: { width: 470, height: 290 },
        data: { label: "NEW GROUP", color: "orange" },
      },
      ...prev.map((n) => ({ ...n, selected: false })),
    ]);
    setEdges((prev) => prev.map((e) => ({ ...e, selected: false })));
    setSelected({ type: "node", id });
    markDirty();
  };
  const addText = () => {
    const id = uid();
    setNodes((prev) => [
      ...prev.map((n) => ({ ...n, selected: false })),
      {
        id,
        type: "text",
        selected: true,
        position: flow.screenToFlowPosition({
          x: window.innerWidth * 0.54,
          y: window.innerHeight * 0.43,
        }),
        style: { width: 240, height: 85 },
        data: {
          label: "Double-click to edit",
          fontSize: 18,
          textColor: "#1c2a44",
          bold: true,
        },
      },
    ]);
    setEdges((prev) => prev.map((e) => ({ ...e, selected: false })));
    setSelected({ type: "node", id });
    markDirty();
  };
  const saveBaseline = async () => {
    if (
      baseline &&
      !window.confirm("Replace the current baseline with this diagram?")
    )
      return;
    if (!(await saveNow())) return;
    try {
      const snapshot = {
        ...cleanDocument(nodes, edges),
        date: new Date().toISOString(),
        name: meta.name,
      };
      localStorage.setItem(
        "atlas-baseline-v1:" + activeId,
        JSON.stringify(snapshot),
      );
      setBaseline(snapshot);
      setShowCompare(true);
      flash("Baseline saved");
    } catch (e) {
      setError("Could not save baseline: " + e.message);
    }
  };
  const groupImportRef = useRef(null),
    workspaceImportRef = useRef(null),
    brandLogoInputRef = useRef(null);
  const setUploadedBrandLogo = async (file) => {
    if (!file) return;
    try {
      setBrandLogoError("");
      const value = await readImageDataUrl(file);
      localStorage.setItem("studio-brand-logo", value);
      setBrandLogo(value);
      flash("Brand logo saved in this browser");
    } catch (e) {
      setBrandLogoError(
        e.message +
          " Storage may be full; export a workspace backup before replacing images.",
      );
    } finally {
      if (brandLogoInputRef.current) brandLogoInputRef.current.value = "";
    }
  };
  const validGroups = (items) =>
    Array.isArray(items) &&
    items.length <= 500 &&
    items.every(
      (t) =>
        t &&
        typeof t.name === "string" &&
        t.document &&
        Array.isArray(t.document.nodes) &&
        Array.isArray(t.document.edges),
    );
  const exportGroups = () =>
    download(
      JSON.stringify(
        {
          format: "studio-group-templates",
          version: 1,
          templates: groupTemplates,
        },
        null,
        2,
      ),
      "group-templates.json",
    );
  const importGroups = async (file) => {
    if (!file) return;
    try {
      if (file.size > 20 * 1024 * 1024) throw Error("File is too large");
      const doc = JSON.parse(await readFile(file));
      if (
        doc.format !== "studio-group-templates" ||
        doc.version !== 1 ||
        !validGroups(doc.templates)
      )
        throw Error("Invalid group template file");
      const next = [
        ...groupTemplates,
        ...doc.templates.map((t) => ({ ...t, id: uid() })),
      ];
      localStorage.setItem("atlas-group-templates-v1", JSON.stringify(next));
      setGroupTemplates(next);
      flash("Group templates imported");
    } catch (e) {
      setError(e.message);
    } finally {
      if (groupImportRef.current) groupImportRef.current.value = "";
    }
  };
  const resetWorkspace = async () => {
    try {
      if (savingRef.current) await savingRef.current;
      dirtyRef.current = false;
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k === "standalone-studio-shared-v1" ||
          k === "atlas-group-templates-v1" ||
          k === "studio-theme" ||
          k === "studio-font" ||
          k?.startsWith("atlas-baseline-v1:")
        )
          keys.push(k);
      }
      for (const k of keys) localStorage.removeItem(k);
      sessionStorage.removeItem("studio-active-page");
      window.location.reload();
    } catch (e) {
      setError("Reset failed: " + e.message);
      setResetOpen(false);
    }
  };
  const exportWorkspace = async () => {
    if (!(await saveNow())) return;
    try {
      const db = JSON.parse(
        localStorage.getItem("standalone-studio-shared-v1"),
      );
      const baselines = {};
      for (const p of db.papers || []) {
        const v = localStorage.getItem("atlas-baseline-v1:" + p.id);
        if (v) baselines[p.id] = JSON.parse(v);
      }
      download(
        JSON.stringify(
          {
            format: "architecture-studio-workspace",
            version: 2,
            workspace: db,
            groupTemplates,
            baselines,
            preferences: { theme, font },
            brandLogo,
          },
          null,
          2,
        ),
        "architecture-studio-workspace.json",
      );
      flash("Workspace and original image assets exported");
    } catch (e) {
      setError("Workspace export failed: " + e.message);
    }
  };
  const importWorkspace = async (file) => {
    if (!file) return;
    try {
      if (file.size > 200 * 1024 * 1024)
        throw Error("Workspace file exceeds 200 MB");
      const d = JSON.parse(await readFile(file)),
        db = d.workspace;
      if (
        d.format !== "architecture-studio-workspace" ||
        ![1, 2].includes(d.version) ||
        !db ||
        !Array.isArray(db.projects) ||
        !Array.isArray(db.papers) ||
        !Array.isArray(db.components) ||
        !db.revisions ||
        !validGroups(d.groupTemplates) ||
        db.papers.some(
          (p) =>
            !p ||
            typeof p.id !== "string" ||
            !Array.isArray(p.nodes) ||
            !Array.isArray(p.edges),
        ) ||
        (d.brandLogo &&
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
            d.brandLogo,
          ))
      )
        throw Error("Invalid workspace backup");
      if (
        !window.confirm(
          "Replace the current workspace, group templates and settings? Export a backup first.",
        )
      )
        return;
      if (!(await saveNow())) return;
      const updates = {
        "standalone-studio-shared-v1": JSON.stringify(db),
        "atlas-group-templates-v1": JSON.stringify(d.groupTemplates),
        "studio-theme": d.preferences?.theme === "night" ? "night" : "light",
        "studio-font": ["serif", "mono", "system"].includes(d.preferences?.font)
          ? d.preferences.font
          : "system",
        "studio-brand-logo": d.brandLogo || "",
      };
      for (const [id, v] of Object.entries(d.baselines || {}))
        if (
          db.papers.some((p) => p.id === id) &&
          v &&
          Array.isArray(v.nodes) &&
          Array.isArray(v.edges)
        )
          updates["atlas-baseline-v1:" + id] = JSON.stringify(v);
      const old = Object.fromEntries(
        Object.keys(updates).map((k) => [k, localStorage.getItem(k)]),
      );
      try {
        for (const [k, v] of Object.entries(updates))
          localStorage.setItem(k, v);
      } catch (e) {
        for (const [k, v] of Object.entries(old)) {
          try {
            v === null
              ? localStorage.removeItem(k)
              : localStorage.setItem(k, v);
          } catch {}
        }
        throw e;
      }
      sessionStorage.removeItem("studio-active-page");
      window.location.reload();
    } catch (e) {
      setError("Workspace import failed: " + e.message);
    } finally {
      if (workspaceImportRef.current) workspaceImportRef.current.value = "";
    }
  };
  const saveGroupTemplate = (group) => {
    try {
      const doc = createGroupTemplate(group, nodes, edges);
      const name = window.prompt(
        "Group template name",
        group.data.label || "Group",
      );
      if (!name?.trim()) return;
      const next = [
        ...groupTemplates,
        { id: uid(), name: name.trim(), document: doc },
      ];
      localStorage.setItem("atlas-group-templates-v1", JSON.stringify(next));
      setGroupTemplates(next);
      flash(
        `${doc.nodes.length - 1} component, ${doc.edges.length} холболттой group хадгаллаа`,
      );
    } catch (e) {
      setError("Group template хадгалсангүй: " + e.message);
    }
  };
  const insertGroupTemplate = (t) => {
    const box = instantiateGroup(t.document, uid, 80);
    setNodes((old) => [
      ...old.map((n) => ({ ...n, selected: false })),
      ...box.nodes,
    ]);
    setEdges((old) => [
      ...old.map((e) => ({ ...e, selected: false })),
      ...box.edges,
    ]);
    markDirty();
    flash("Group template added");
  };
  const removeGroupTemplate = (t) => {
    if (!window.confirm(`“${t.name}” template устгах уу?`)) return;
    try {
      const next = groupTemplates.filter((x) => x.id !== t.id);
      localStorage.setItem("atlas-group-templates-v1", JSON.stringify(next));
      setGroupTemplates(next);
    } catch (e) {
      setError(e.message);
    }
  };
  const diff =
    showCompare && baseline
      ? compareDocuments(baseline, cleanDocument(nodes, edges))
      : [];
  const diffStatus = new Map(diff.map((d) => [d.id, d.status]));
  const compareName = (d) =>
    d.kind === "edges"
      ? `${nodes.find((n) => n.id === d.from)?.data?.label || baseline?.nodes?.find((n) => n.id === d.from)?.data?.label || d.from} → ${nodes.find((n) => n.id === d.to)?.data?.label || baseline?.nodes?.find((n) => n.id === d.to)?.data?.label || d.to}`
      : d.label;
  const exportComparison = () => {
    const rows = diff.map((d) => [
      d.kind === "nodes" ? "Component / group" : "Connection",
      d.status === "added"
        ? "Added"
        : d.status === "changed"
          ? "Changed"
          : "Removed",
      compareName(d),
    ]);
    download(
      comparisonCsv(rows),
      `${filename(meta.name)}-comparison.csv`,
      "text/csv;charset=utf-8",
    );
  };
  const updateMeta = (key, value) => {
    setMeta((prev) => ({ ...prev, [key]: value }));
    markDirty();
  };
  const selectedNode =
    selected?.type === "node" ? nodes.find((n) => n.id === selected.id) : null;
  const selectedEdge =
    selected?.type === "edge" ? edges.find((e) => e.id === selected.id) : null;
  const addWaypoint = (id, point) => {
    const midpoint = (n) => ({
      x: n.position.x + (Number(n.style?.width) || 190) / 2,
      y: n.position.y + (Number(n.style?.height) || 68) / 2,
    });
    setEdges((prev) =>
      prev.map((e) => {
        if (e.id !== id) return e;
        const source = nodes.find((n) => n.id === e.source),
          target = nodes.find((n) => n.id === e.target);
        const existing = e.data.waypoints || [];
        const route =
          source && target
            ? [midpoint(source), ...existing, midpoint(target)]
            : [...existing];
        let best = Infinity,
          insertAt = existing.length;
        for (let i = 0; i < route.length - 1; i++) {
          const a = route[i],
            b = route[i + 1],
            dx = b.x - a.x,
            dy = b.y - a.y;
          const t = Math.max(
            0,
            Math.min(
              1,
              ((point.x - a.x) * dx + (point.y - a.y) * dy) /
                (dx * dx + dy * dy || 1),
            ),
          );
          const d =
            (point.x - a.x - t * dx) ** 2 + (point.y - a.y - t * dy) ** 2;
          if (d < best) {
            best = d;
            insertAt = i;
          }
        }
        const waypoints = [...existing];
        waypoints.splice(insertAt, 0, point);
        return { ...e, data: { ...e.data, route: "straight", waypoints } };
      }),
    );
    markDirty();
  };
  const onEdgeContextMenu = (event, edge) => {
    event.preventDefault();
    event.stopPropagation();
    setNodes((prev) => prev.map((n) => ({ ...n, selected: false })));
    setEdges((prev) => prev.map((e) => ({ ...e, selected: e.id === edge.id })));
    setSelected({ type: "edge", id: edge.id });
    setInspectorOpen(true);
    setContextMenu({
      kind: "edge",
      id: edge.id,
      x: Math.min(event.clientX, innerWidth - 284),
      y: Math.min(event.clientY, innerHeight - 380),
      point: flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
    });
  };
  const showQuickMenu = (event, kind, id) => {
    event.preventDefault();
    event.stopPropagation();
    setInspectorOpen(true);
    if (id) {
      setSelected({ type: kind, id });
      setNodes((ns) =>
        ns.map((n) => ({ ...n, selected: kind === "node" && n.id === id })),
      );
      setEdges((es) =>
        es.map((e) => ({ ...e, selected: kind === "edge" && e.id === id })),
      );
    }
    setContextMenu({
      kind,
      id,
      x: Math.min(event.clientX, innerWidth - 288),
      y: Math.min(event.clientY, innerHeight - 430),
      point: flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
    });
  };
  const onEdgeDoubleClick = (event, edge) => {
    event.preventDefault();
    addWaypoint(
      edge.id,
      flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }),
    );
    setSelected({ type: "edge", id: edge.id });
    flash("Routing point added — drag to reposition");
  };
  const hasSelection =
    nodes.some((n) => n.selected) || edges.some((e) => e.selected);
  const selectAll = () => {
    setNodes((prev) => prev.map((n) => ({ ...n, selected: true })));
    setEdges((prev) => prev.map((e) => ({ ...e, selected: true })));
  };
  const deleteSelected = () => {
    if (!hasSelection) return;
    const result = deleteSelection(nodes, edges);
    setNodes(result.nodes);
    setEdges(result.edges);
    setSelected(null);
    markDirty();
  };
  const copySelected = () => {
    const clip = makeClipboard(nodes, edges);
    if (!clip) return false;
    clipboardRef.current = clip;
    pasteCountRef.current = 0;
    setClipboardAvailable(true);
    flash(
      `${clip.nodes.length} component, ${clip.edges.length} connection copied`,
    );
    return true;
  };
  const pasteSelected = () => {
    if (!activeId || !clipboardRef.current) return;
    pasteCountRef.current += 1;
    const pasted = pasteClipboard(
      clipboardRef.current,
      uid,
      pasteCountRef.current * 35,
    );
    if (!pasted.nodes.length) return;
    setNodes((prev) => [
      ...prev.map((n) => ({ ...n, selected: false })),
      ...pasted.nodes,
    ]);
    setEdges((prev) => [
      ...prev.map((e) => ({ ...e, selected: false })),
      ...pasted.edges,
    ]);
    setSelected(
      pasted.nodes.length === 1
        ? { type: "node", id: pasted.nodes[0].id }
        : {
            type: "multi",
            count: pasted.nodes.length,
            nodes: pasted.nodes.length,
            edges: 0,
          },
    );
    markDirty();
  };
  const cutSelected = () => {
    if (copySelected()) deleteSelected();
  };
  const duplicateSelected = () => {
    if (copySelected()) pasteSelected();
  };
  // Shortcuts work on the canvas only; typing in inputs/contenteditable stays native.
  actionsRef.current = {
    undo,
    redo,
    copySelected,
    pasteSelected,
    cutSelected,
    duplicateSelected,
    selectAll,
    deleteSelected,
  };
  useEffect(() => {
    const keydown = (e) => {
      if (
        !activeId ||
        componentModal ||
        historyOpen ||
        findOpen ||
        isTypingTarget(e.target)
      )
        return;
      const cmd = e.ctrlKey || e.metaKey,
        key = e.key.toLowerCase();
      let action = null;
      if (cmd && key === "z") action = e.shiftKey ? "redo" : "undo";
      else if (cmd && key === "y") action = "redo";
      else if (cmd && key === "f") {
        e.preventDefault();
        setFindQuery("");
        setFindOpen(true);
        return;
      }
      // Browser paste event handles external text and diagrams before internal clipboard.
      else if (cmd && key === "a") action = "selectAll";
      else if (cmd && key === "d") action = "duplicateSelected";
      else if (!cmd && !e.altKey && (key === "delete" || key === "backspace"))
        action = "deleteSelected";
      if (action === "pasteSelected" && !clipboardRef.current) return;
      if (action) {
        e.preventDefault();
        actionsRef.current[action]?.();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [activeId, componentModal, historyOpen, findOpen]);
  useEffect(() => {
    const copy = (event) => {
      if (
        !activeId ||
        componentModal ||
        historyOpen ||
        findOpen ||
        isTypingTarget(event.target)
      )
        return;
      const clip = makeClipboard(
        draftRef.current.nodes,
        draftRef.current.edges,
      );
      if (!clip || !event.clipboardData) return;
      event.preventDefault();
      event.clipboardData.setData(
        "text/plain",
        "ARCHITECT_STUDIO_CLIPBOARD:" + JSON.stringify(clip),
      );
      clipboardRef.current = clip;
      pasteCountRef.current = 0;
      setClipboardAvailable(true);
      if (event.type === "cut") actionsRef.current.deleteSelected();
      else flash("Selection copied");
    };
    window.addEventListener("copy", copy);
    window.addEventListener("cut", copy);
    return () => {
      window.removeEventListener("copy", copy);
      window.removeEventListener("cut", copy);
    };
  }, [activeId, componentModal, historyOpen, findOpen]);
  useEffect(() => {
    const handler = async (event) => {
      if (
        !activeId ||
        componentModal ||
        historyOpen ||
        isTypingTarget(event.target)
      )
        return;
      const payload =
        event.clipboardData?.getData(
          "application/vnd.excalidraw.clipboard+json",
        ) ||
        event.clipboardData?.getData("text/plain") ||
        "";
      if (payload.startsWith("ARCHITECT_STUDIO_CLIPBOARD:")) {
        try {
          const clip = JSON.parse(
            payload.slice("ARCHITECT_STUDIO_CLIPBOARD:".length),
          );
          if (Array.isArray(clip.nodes) && Array.isArray(clip.edges)) {
            event.preventDefault();
            clipboardRef.current = clip;
            actionsRef.current.pasteSelected();
            return;
          }
        } catch {}
      }
      if (!payload.trim()) {
        if (clipboardRef.current) {
          event.preventDefault();
          actionsRef.current.pasteSelected?.();
        }
        return;
      }
      try {
        const imported = recognizeImport(payload);
        if (imported) {
          event.preventDefault();
          setPendingImport({ document: imported, source: "clipboard" });
          return;
        }
      } catch {} // Ordinary text is inserted as an editable text node.
      if (
        (event.clipboardData?.types || []).includes("text/plain") &&
        payload.length <= 20000
      ) {
        event.preventDefault();
        const p = flow.screenToFlowPosition({
          x: innerWidth * 0.52,
          y: innerHeight * 0.47,
        });
        const n = {
          id: uid(),
          type: "text",
          position: p,
          style: {
            width: Math.min(680, Math.max(180, payload.length * 6)),
            height: Math.min(
              460,
              Math.max(70, payload.split("\n").length * 24),
            ),
          },
          data: { label: payload, fontSize: 17, textColor: "#192640" },
        };
        setNodes((ns) => [...ns, n]);
        markDirty();
        flash("Text pasted");
      }
    };
    window.addEventListener("paste", handler);
    return () => window.removeEventListener("paste", handler);
  }, [activeId, componentModal, historyOpen, flow, clipboardAvailable]);
  const selectedRemoveEdge = (id) => {
    setEdges((prev) => prev.filter((e) => e.id !== id));
    setSelected(null);
    setContextMenu(null);
    markDirty();
  };
  const editComponent = (c) => {
    setTemplatePreset(null);
    setEditingComponent(c);
    setComponentModal(true);
  };
  const editNewComponent = () => {
    setTemplatePreset(null);
    setEditingComponent(null);
    setComponentModal(true);
  };
  const saveAsTemplate = (node) => {
    setEditingComponent(null);
    setTemplatePreset({
      name: node.data.label || "",
      description: node.data.description || "",
      details: node.data.details || "",
      link: node.data.link || "",
      icon: node.data.icon || "◈",
      iconUrl: node.data.iconUrl || "",
      color: node.data.color || "blue",
      category: "Custom",
    });
    setComponentModal(true);
  };
  const saveComponent = async (c) => {
    try {
      const res = await api(
        editingComponent
          ? `/api/components/${editingComponent.id}`
          : "/api/components",
        { method: editingComponent ? "PUT" : "POST", body: JSON.stringify(c) },
      );
      setComponents((prev) =>
        editingComponent
          ? prev.map((item) => (item.id === res.id ? res : item))
          : [...prev, res],
      );
      setComponentModal(false);
      flash(
        editingComponent ? "Component updated" : "Component saved to library",
      );
    } catch (e) {
      setError(e.message);
    }
  };
  const deleteComponent = async (c) => {
    if (
      !window.confirm(
        `“${c.name}”-г сангаас устгах уу? Paper дээрх existing components хэвээр үлдэнэ.`,
      )
    )
      return;
    try {
      await api(`/api/components/${c.id}`, { method: "DELETE" });
      setComponents((prev) => prev.filter((item) => item.id !== c.id));
      setComponentModal(false);
      flash("Component deleted");
    } catch (e) {
      setError(e.message);
    }
  };
  const exportLibrary = () => {
    const custom = components.filter((c) => !c.isBuiltin);
    download(
      JSON.stringify(
        { format: "flow-studio-library", version: 1, components: custom },
        null,
        2,
      ),
      "flow-studio-library.json",
    );
    flash(`${custom.length} component экспортоллоо`);
  };
  const importLibrary = async (file) => {
    if (!file) return;
    try {
      if (file.size > 15 * 1024 * 1024) throw Error("File exceeds 15 MB");
      const doc = JSON.parse(await readFile(file));
      if (
        doc.format !== "flow-studio-library" ||
        doc.version !== 1 ||
        !Array.isArray(doc.components)
      )
        throw Error("Not a component library JSON file");
      const result = await api("/api/components/import", {
        method: "POST",
        body: JSON.stringify({ components: doc.components }),
      });
      setComponents(await api("/api/components"));
      flash(
        `${result.imported} component импортлов · ${result.skipped} давхардал алгасав`,
      );
    } catch (e) {
      setError("Library import: " + e.message);
    } finally {
      if (libraryImportRef.current) libraryImportRef.current.value = "";
    }
  };
  const openHistory = async () => {
    if (!(await saveNow())) return;
    try {
      setRevisions(await api(`/api/papers/${activeId}/revisions`));
      setHistoryOpen(true);
    } catch (e) {
      setError(e.message);
    }
  };
  const restoreRevision = async (revision) => {
    if (
      !window.confirm(
        `Revision ${revision} руу буцаах уу? Одоогийн хувилбар history-д үлдэнэ.`,
      )
    )
      return;
    try {
      await api(`/api/papers/${activeId}/restore/${revision}`, {
        method: "POST",
        body: JSON.stringify({ expectedRevision: revisionRef.current }),
      });
      await loadPaper(activeId);
      await refreshList();
      setHistoryOpen(false);
      flash("Revision restored");
    } catch (e) {
      setError(e.message);
    }
  };
  const importRef = useRef(null);
  const animateCurrent = async () => {
    if (await saveNow()) window.location.href = "/?mode=diagram";
  };
  const exportJSON = () =>
    download(
      JSON.stringify(
        {
          format: "flow-studio-v2",
          version: 2,
          paper: { ...meta, nodes, edges },
        },
        null,
        2,
      ),
      `${filename(meta.name)}.json`,
    );
  const importJSON = async (file) => {
    if (!file) return;
    try {
      const raw = await readFile(file);
      if (raw.trim().startsWith("<")) {
        const result = parseDrawioPages(raw);
        if (!result.pages.length)
          throw Error(
            result.errors.map((e) => e.name + ": " + e.message).join("; ") ||
              "No pages found",
          );
        setSelectedPages(result.pages.map((p) => p.sourceIndex ?? 0));
        setImportProjectTarget("new");
        setPendingImport({
          document: result.pages[0],
          pages: result.pages,
          errors: result.errors,
          source: "file",
          projectName: file.name.replace(/\.(drawio|xml)$/i, ""),
        });
        return;
      }
      const adapted = recognizeImport(raw, file.name);
      if (adapted) {
        setPendingImport({ document: adapted, source: "file" });
        return;
      }
      const obj = JSON.parse(raw);
      if (obj.format === "flow-studio-project") {
        await importProjectData(obj);
        return;
      }
      const p = convertLegacyProject(obj.paper || obj.project || obj);
      if (!p || !Array.isArray(p.nodes) || !Array.isArray(p.edges))
        throw Error("Invalid Flow Studio JSON");
      if (
        !(await createPaper(p.name || "Imported paper", {
          description: p.description || "",
          nodes: p.nodes,
          edges: p.edges,
        }))
      )
        return;
      if (Array.isArray(obj.custom)) {
        for (const c of obj.custom) {
          if (!components.some((item) => item.name === c.name)) {
            try {
              const created = await api("/api/components", {
                method: "POST",
                body: JSON.stringify({
                  name: c.name,
                  description: c.description || c.subtitle || "",
                  icon: c.icon || "◈",
                  color: c.color || "blue",
                  category: c.category || "Custom",
                }),
              });
              setComponents((items) => [...items, created]);
            } catch {}
          }
        }
      }
      flash(
        adapted ? "Гадаад диаграмм хөрвүүлж импортоллоо" : "JSON импортлогдлоо",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };
  const applyImported = async (mode) => {
    if (!pendingImport) return;
    const { document: doc, source } = pendingImport;
    const mapped = doc.nodes.map((n) => ({
      ...n,
      data: { ...n.data, importStyle: mode },
    }));
    if (source === "file") {
      if (pendingImport.pages) {
        try {
          if (!(await saveNow())) return;
          const pages = pendingImport.pages
            .filter((p) => selectedPages.includes(p.sourceIndex ?? 0))
            .map((p) => ({
              ...p,
              nodes: p.nodes.map((n) => ({
                ...n,
                data: { ...n.data, importStyle: mode },
              })),
            }));
          if (!pages.length) throw Error("Select at least one page");
          const result = await api("/api/projects/import", {
            method: "POST",
            body: JSON.stringify({
              name: pendingImport.projectName || "Draw.io import",
              projectId:
                importProjectTarget === "current" ? projectId : undefined,
              pages,
            }),
          });
          setProjects(await api("/api/projects"));
          setPapers(await api("/api/papers"));
          setProjectId(result.project.id);
          if (result.ids[0]) await loadPaper(result.ids[0]);
          setPendingImport(null);
          flash(
            `${result.ids.length} page импортоллоо${pendingImport.errors?.length ? " · зарим page алдаатай" : ""}`,
          );
        } catch (e) {
          setError(e.message);
        }
        return;
      }
      const ok = await createPaper(doc.name || "Imported paper", {
        description: "",
        nodes: mapped,
        edges: doc.edges,
      });
      if (ok) {
        setPendingImport(null);
        flash("Import completed");
      }
      return;
    }
    const offset = flow.screenToFlowPosition({
        x: innerWidth / 2,
        y: innerHeight / 2,
      }),
      minX = Math.min(...mapped.map((n) => n.position.x)),
      minY = Math.min(...mapped.map((n) => n.position.y)),
      dx = offset.x - minX,
      dy = offset.y - minY;
    setNodes((prev) => [
      ...prev,
      ...mapped.map((n) => ({
        ...n,
        position: { x: n.position.x + dx, y: n.position.y + dy },
      })),
    ]);
    setEdges((prev) => [
      ...prev,
      ...doc.edges.map((e) => ({
        ...e,
        data: {
          ...e.data,
          waypoints: (e.data?.waypoints || []).map((p) => ({
            x: p.x + dx,
            y: p.y + dy,
          })),
        },
      })),
    ]);
    markDirty();
    setPendingImport(null);
    flash("Diagram imported");
  };
  async function exportImage(type) {
    try {
      const target = wrapperRef.current?.querySelector(".react-flow__viewport");
      if (!target) throw Error("Canvas not ready");
      const bounds = nodes.length
        ? flow.getNodesBounds(nodes)
        : { x: 0, y: 0, width: 1200, height: 650 };
      const allPoints = edges.flatMap((e) => e.data?.waypoints || []);
      for (const p of allPoints) {
        const x1 = Math.min(bounds.x, p.x),
          y1 = Math.min(bounds.y, p.y);
        bounds.width = Math.max(bounds.x + bounds.width, p.x) - x1;
        bounds.height = Math.max(bounds.y + bounds.height, p.y) - y1;
        bounds.x = x1;
        bounds.y = y1;
      }
      const width = Math.min(
        5200,
        Math.max(1350, Math.ceil(bounds.width + 240)),
      );
      const bodyHeight = Math.min(
        3600,
        Math.max(670, Math.ceil(bounds.height + 230)),
      );
      const headingHeight = transparentExport ? 0 : 106;
      const v = getViewportForBounds(
        bounds,
        width,
        bodyHeight,
        0.12,
        1.4,
        0.08,
      );
      const opts = {
        backgroundColor: transparentExport ? undefined : exportColor,
        width,
        height: bodyHeight,
        cacheBust: true,
        style: {
          width: `${width}px`,
          height: `${bodyHeight}px`,
          transform: `translate(${v.x}px, ${v.y}px) scale(${v.zoom})`,
        },
        filter: (n) =>
          !n?.classList?.contains("react-flow__resize-control") &&
          !n?.classList?.contains("react-flow__handle"),
      };
      const label = meta.name || "Untitled Architecture",
        subtitle = meta.description || "";
      if (type === "svg") {
        const inner = await toSvg(target, opts);
        const esc = (x) =>
          String(x)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${bodyHeight + headingHeight}" viewBox="0 0 ${width} ${bodyHeight + headingHeight}">${transparentExport ? "" : `<rect width="100%" height="100%" fill="${exportColor}"/>`}<text x="45" y="55" font-size="29" font-weight="800" font-family="Arial, sans-serif" fill="#202d42">${transparentExport ? "" : esc(label)}</text><text x="45" y="78" font-size="13" font-family="Arial,sans-serif" fill="#7f8da4">${transparentExport ? "" : esc(subtitle)}</text><image x="0" y="${headingHeight}" width="${width}" height="${bodyHeight}" href="${esc(inner)}"/></svg>`;
        download(
          svg,
          `${filename(meta.name)}.svg`,
          "image/svg+xml;charset=utf-8",
        );
      } else {
        const data = await toPng(target, { ...opts, pixelRatio: 2 });
        const img = new Image();
        img.src = data;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = width * 2;
        canvas.height = (bodyHeight + headingHeight) * 2;
        const ctx = canvas.getContext("2d");
        ctx.scale(2, 2);
        if (!transparentExport) {
          ctx.fillStyle = exportColor;
          ctx.fillRect(0, 0, width, bodyHeight + headingHeight);
        }
        if (!transparentExport) {
          ctx.fillStyle = "#202d42";
          ctx.font = "800 29px Arial,sans-serif";
          ctx.fillText(label, 45, 55, width - 90);
          ctx.fillStyle = "#7f8da4";
          ctx.font = "13px Arial,sans-serif";
          ctx.fillText(subtitle, 45, 78, width - 90);
        }
        ctx.drawImage(img, 0, headingHeight, width, bodyHeight);
        await new Promise((resolve) =>
          canvas.toBlob((blob) => {
            if (blob) download(blob, `${filename(meta.name)}.png`, "image/png");
            resolve();
          }, "image/png"),
        );
      }
      flash("Diagram exported");
    } catch (e) {
      setError("Image export: " + e.message);
    }
  }
  const filteredComponents = components.filter(
    (c) =>
      (panel === "my" ? !c.isBuiltin : true) &&
      `${c.name} ${c.description} ${c.category}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const categories = [...new Set(filteredComponents.map((c) => c.category))];
  const stats = `${nodes.filter((n) => n.type === "component").length} components · ${edges.length} connections`;
  return (
    <EditorContext.Provider value={editorContext}>
      <div
        className={`app-shell ${ISO_MODE ? "iso-mode" : ""} ${playing ? "is-playing" : ""} ${theme === "night" ? "night-mode" : ""}`}
        style={{
          fontFamily:
            font === "serif"
              ? "Georgia, serif"
              : font === "mono"
                ? "ui-monospace, monospace"
                : "Inter, system-ui, sans-serif",
        }}
        onClick={() => {
          if (contextMenu) setContextMenu(null);
        }}
      >
        <header className="topbar">
          <div className="identity">
            <img
              className="brand-logo"
              src={brandLogo || "/img/logo.png"}
              alt="Architect Studio logo"
            />
          </div>
          <button
            className="toolbar-button"
            title="Toggle sidebar"
            aria-label="Component library"
            aria-expanded={sidebarOpen}
            onClick={() => {
              if (!sidebarOpen && compactWorkspace()) setInspectorOpen(false);
              setSidebarOpen(!sidebarOpen);
            }}
          >
            <Menu size={18} />
          </button>
          <div className="top-project">
            <FolderOpen size={15} />
            <select
              aria-label="Select project"
              title={
                projects.find((p) => p.id === projectId)?.name ||
                "Select project"
              }
              style={{
                width: `${Math.min(64, Math.max(4, Array.from(projects.find((p) => p.id === projectId)?.name || "Project").length)) + 3}ch`,
              }}
              value={projectId}
              onChange={(e) => switchProject(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {Array.from(p.name).length > 64
                    ? Array.from(p.name).slice(0, 64).join("") + "…"
                    : p.name}
                </option>
              ))}
            </select>
            <details className="menu-wrap project-actions">
              <summary className="plain-icon" aria-label="Project actions">
                <MoreHorizontal size={16} />
              </summary>
              <div className="compact-menu">
                <button onClick={createProject}>＋ New project</button>
                <button onClick={renameProject}>✎ Rename</button>
                <button onClick={duplicateProject}>⧉ Duplicate</button>
                <button onClick={exportProject} disabled={!projectId}>
                  ↓ Export
                </button>
                <button onClick={() => importRef.current?.click()}>
                  ↑ Import
                </button>
                <button
                  onClick={() => setDeleteProjectOpen(true)}
                  disabled={!projectId}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </details>
          </div>
          <div className="top-spacer" />
          <div className="workspace-actions" role="group" aria-label="Workspace actions">
            <div className={`save-status ${saveState}`} role="status" aria-live="polite">
              {saveState === "saving" ? (
                <RefreshCw size={13} className="spin" />
              ) : saveState === "error" ? (
                <AlertCircle size={13} />
              ) : saveState === "saved" ? (
                <Check size={13} />
              ) : (
                <Cloud size={14} />
              )}
              <span>
                {saveState === "saving"
                  ? "Saving…"
                  : saveState === "error"
                    ? "Save failed"
                    : saveState === "unsaved"
                      ? "Unsaved"
                      : "All changes saved"}
              </span>
            </div>
            <button
              className="button light view-switch"
              title="Switch between Flow Studio and Isometric"
              onClick={async () => {
                if (await saveNow())
                  window.location.href = ISO_MODE ? "/" : "/?mode=diagram";
              }}
            >
              <Workflow size={15} aria-hidden="true" />
              {ISO_MODE ? "Flow" : "Isometric"}
            </button>
            <button
              className="button light"
              onClick={() => setShowCompare((v) => !v)}
              disabled={!baseline}
            >
              {showCompare ? "Hide changes" : "Compare"}
            </button>
            <button
              className="button light workspace-history"
              aria-label="History"
              onClick={openHistory}
              disabled={!activeId}
            >
              <History size={16} /> <span>History</span>
            </button>
            <details className="menu-wrap">
              <summary className="button light">
                <Download size={15} /> Export <ChevronDown size={14} />
              </summary>
              <div className="compact-menu">
                <label>
                  Background{" "}
                  <select
                    aria-label="Export background"
                    value={exportBackground}
                    onChange={(e) => setExportBackground(e.target.value)}
                  >
                    <option value="transparent">Transparent</option>
                    <option value="canvas">Canvas beige</option>
                    <option value="blue">Light blue</option>
                  </select>
                </label>
                <button disabled={!activeId} onClick={exportJSON}>
                  JSON
                </button>
                <button disabled={!activeId} onClick={() => exportImage("svg")}>
                  SVG
                </button>
                <button disabled={!activeId} onClick={() => exportImage("png")}>
                  PNG
                </button>
              </div>
            </details>
            <details className="menu-wrap">
              <summary className="button light" aria-label="Help">
                <Info size={16} />
              </summary>
              <div className="compact-menu">
                {[
                  ["help", "Help"],
                  ["release", "Release note"],
                  ["install", "Installation note"],
                  ["settings", "Settings"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={(e) => {
                      e.currentTarget.closest("details").open = false;
                      setHelpTopic(id);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </details>
            <button
              className="button primary"
              disabled={!activeId || saving}
              onClick={saveNow}
            >
              <Save size={15} /> Save
            </button>
          </div>
        </header>
        <div
          className={`main-layout ${!sidebarOpen ? "sidebar-collapsed" : ""} ${!inspectorOpen ? "inspector-collapsed" : ""}`}
        >
          {sidebarOpen && (
            <aside className="sidebar" aria-label="Component library">
              <div className="library-header">
                <div className="section-heading">
                  <span>
                    <Boxes size={16} /> COMPONENT
                  </span>
                  <div className="section-actions">
                    <button
                      title="Create component"
                      aria-label="Create component"
                      className="plain-icon"
                      onClick={editNewComponent}
                    >
                      <Plus size={19} />
                    </button>
                    <button
                      title="Component library import"
                      aria-label="Component library import"
                      className="plain-icon"
                      onClick={() => libraryImportRef.current?.click()}
                    >
                      <Upload size={16} />
                    </button>
                    <button
                      title="Component library export"
                      aria-label="Component library export"
                      className="plain-icon"
                      onClick={exportLibrary}
                    >
                      <Download size={16} />
                    </button>
                  </div>
                </div>
                <div className="search-container">
                  <Search size={15} />
                  <input
                    aria-label="Search components"
                    placeholder="Search components…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <input
                  ref={libraryImportRef}
                  type="file"
                  hidden
                  accept="application/json,.json"
                  onChange={(e) => importLibrary(e.target.files?.[0])}
                />
                <div className="library-tabs">
                  <button
                    className={panel === "library" ? "active" : ""}
                    onClick={() => setPanel("library")}
                  >
                    All components
                  </button>
                  <button
                    className={panel === "my" ? "active" : ""}
                    onClick={() => setPanel("my")}
                  >
                    My library
                  </button>
                </div>
              </div>
              <div className="palette-scroller">
                {categories.length ? (
                  categories.map((category) => (
                    <div className="palette-group" key={category}>
                      <div className="palette-title">{category}</div>
                      {filteredComponents
                        .filter((c) => c.category === category)
                        .map((c) => (
                          <div
                            key={c.id}
                            className="palette-item"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                "application/flow-component",
                                c.id,
                              );
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                          >
                            <button
                              type="button"
                              className="palette-add"
                              onClick={() => {
                                addNode(c);
                                if (compactWorkspace()) setSidebarOpen(false);
                              }}
                            >
                              <IconGraphic component={c} />
                              <span className="palette-info">
                                <strong>{c.name}</strong>
                                <span>{c.description || "Custom component"}</span>
                              </span>
                            </button>
                            <button
                              className="palette-edit"
                              title="Edit component"
                              aria-label={`Edit ${c.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                editComponent(c);
                              }}
                            >
                              <Pencil size={13} />
                            </button>
                            <GripVertical className="palette-grip" size={14} />
                          </div>
                        ))}
                    </div>
                  ))
                ) : (
                  <div className="empty-hint">
                    Component олдсонгүй.
                    <button onClick={editNewComponent}>Create component</button>
                  </div>
                )}
              </div>
              <div className="group-templates">
                <strong>
                  GROUP TEMPLATES{" "}
                  <button
                    className="plain-icon"
                    title="Export group templates"
                    aria-label="Export group templates"
                    onClick={exportGroups}
                  >
                    <Download size={15} />
                  </button>
                  <button
                    className="plain-icon"
                    title="Import group templates"
                    aria-label="Import group templates"
                    onClick={() => groupImportRef.current?.click()}
                  >
                    <Upload size={15} />
                  </button>
                  <input
                    hidden
                    type="file"
                    accept=".json,application/json"
                    ref={groupImportRef}
                    onChange={(e) => importGroups(e.target.files?.[0])}
                  />
                </strong>
                {groupTemplates.length === 0 && (
                  <small>Select a group to save a template.</small>
                )}
                {groupTemplates.map((t) => (
                  <div className="group-template-row" key={t.id}>
                    <button
                      onClick={() => insertGroupTemplate(t)}
                      title="Add to diagram"
                    >
                      + {t.name}
                    </button>
                    <button
                      onClick={() => removeGroupTemplate(t)}
                      title="Delete template"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="sidebar-foot">
                <Info size={15} />
                <span>
                  Drag to canvas to add. Drag canvas to pan · Shift+drag to
                  multi-select · Ctrl/Cmd+Z/C/X/V.
                </span>
              </div>
            </aside>
          )}
          <main className="editor-area" ref={wrapperRef}>
            <div className="editor-toolbar">
              <div className="tools-left" role="region" aria-label="Editor tools" tabIndex={0}>
                <button
                  className={`toolbar-button ${tool === "select" ? "tool-active" : ""}`}
                  title="Select / drag"
                  aria-pressed={tool === "select"}
                  onClick={() => {
                    setTool("select");
                    setConnectFrom(null);
                  }}
                >
                  <MousePointer2 size={16} />
                  <span>Select</span>
                </button>
                <button
                  className={`toolbar-button ${tool === "connect" ? "tool-active" : ""}`}
                  aria-pressed={tool === "connect"}
                  onClick={() => {
                    setConnectFrom(null);
                    setTool(tool === "connect" ? "select" : "connect");
                  }}
                  title="Click the source and target components"
                >
                  <Link2 size={16} />
                  <span>Connect</span>
                </button>
                <div className="tool-separator" />
                <button
                  className={`toolbar-button ${panMode ? "tool-active" : ""}`}
                  title="Drag empty canvas to pan"
                  aria-pressed={panMode}
                  onClick={() => setPanMode((v) => !v)}
                >
                  <Grip size={16} />
                  <span>Pan</span>
                </button>
                <button className="toolbar-button" onClick={addGroup}>
                  <Square size={15} />
                  <span>Group</span>
                </button>
                <button className="toolbar-button" onClick={addText}>
                  <Type size={17} />
                  <span>Text</span>
                </button>
                <div className="tool-separator" />
                <div className="edit-tools" aria-label="Edit actions">
                  {ISO_MODE ? (
                    <button
                      className={`toolbar-button compact-action ${playing ? "tool-active" : ""}`}
                      aria-label={playing ? "Pause flow" : "Play flow"}
                      aria-pressed={playing}
                      onClick={() => setPlaying((v) => !v)}
                    >
                      {playing ? "Ⅱ Pause" : "▶ Play"}
                    </button>
                  ) : (
                    <button
                      className="toolbar-button compact-action"
                      title="Open diagram in animated isometric view"
                      onClick={animateCurrent}
                    >
                      <Workflow size={16} />
                      <span>Animation</span>
                    </button>
                  )}
                  <button
                    className="toolbar-button compact-action"
                    title="Undo · Ctrl/Cmd+Z"
                    disabled={!activeId || !historySize.undo}
                    onClick={undo}
                  >
                    <Undo2 size={16} />
                    <span>Undo</span>
                  </button>
                  <button
                    className="toolbar-button compact-action"
                    title="Redo · Ctrl/Cmd+Y or Shift+Z"
                    disabled={!activeId || !historySize.redo}
                    onClick={redo}
                  >
                    <Redo2 size={16} />
                    <span>Redo</span>
                  </button>
                  <button
                    className="toolbar-button compact-action"
                    title="Copy · Ctrl/Cmd+C"
                    disabled={!hasSelection}
                    onClick={copySelected}
                  >
                    <Copy size={15} />
                    <span>Copy</span>
                  </button>
                  <button
                    className="toolbar-button compact-action"
                    title="Cut · Ctrl/Cmd+X"
                    disabled={!hasSelection}
                    onClick={cutSelected}
                  >
                    <Scissors size={15} />
                    <span>Cut</span>
                  </button>
                  <button
                    className="toolbar-button compact-action"
                    title="Paste · Ctrl/Cmd+V"
                    disabled={!activeId || !clipboardAvailable}
                    onClick={pasteSelected}
                  >
                    <ClipboardPaste size={15} />
                    <span>Paste</span>
                  </button>
                  <button
                    className="toolbar-button compact-action"
                    title="Select all · Ctrl/Cmd+A"
                    disabled={!nodes.length && !edges.length}
                    onClick={selectAll}
                  >
                    <MousePointerSquareDashed size={15} />
                    <span>All</span>
                  </button>
                </div>
                <div className="tool-separator" />
              </div>
              <button
                className="toolbar-button"
                onClick={() => {
                  if (!inspectorOpen && compactWorkspace()) setSidebarOpen(false);
                  setInspectorOpen(!inspectorOpen);
                }}
                aria-label="Properties"
                aria-expanded={inspectorOpen}
                title="Properties"
              >
                {inspectorOpen ? (
                  <PanelRightClose size={18} />
                ) : (
                  <PanelRightOpen size={18} />
                )}
                <span className="hide-mobile">Properties</span>
              </button>
            </div>
            <div
              className="canvas-holder"
              onContextMenu={(event) => {
                if (
                  !event.defaultPrevented &&
                  !event.target.closest(
                    'input,textarea,select,[contenteditable="true"],.edge-menu',
                  )
                )
                  showQuickMenu(event, "pane", null);
              }}
            >
              {ISO_MODE && (
                <div className="flow-legend">
                  <span>● Request →</span>
                  <span>● Response ←</span>
                </div>
              )}
              {loading ? (
                <div className="center-msg">
                  <RefreshCw className="spin" /> Loading workspace…
                </div>
              ) : activeId ? (
                <ReactFlow
                  elevateNodesOnSelect={false}
                  elevateEdgesOnSelect={false}
                  nodes={nodes.map((n) => ({
                    ...n,
                    zIndex: n.zIndex ?? (n.type === "group" ? 0 : 3),
                    className: diffStatus.has(n.id)
                      ? `diff-${diffStatus.get(n.id)}`
                      : n.className,
                  }))}
                  edges={edges.map((e) => ({
                    ...e,
                    zIndex: e.zIndex ?? 1,
                    className: diffStatus.has(e.id)
                      ? `diff-${diffStatus.get(e.id)}`
                      : e.className,
                  }))}
                  nodeTypes={nodeTypes}
                  edgeTypes={edgeTypes}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onConnect={onConnect}
                  onNodeClick={(_, node) => {
                    setContextMenu(null);
                    if (tool !== "connect" || node.type !== "component") return;
                    if (!connectFrom) {
                      setConnectFrom(node.id);
                      flash("Select the target component");
                      return;
                    }
                    if (connectFrom === node.id) {
                      flash("Select a different component");
                      return;
                    }
                    const start = nodes.find((n) => n.id === connectFrom),
                      dx = node.position.x - (start?.position.x || 0),
                      dy = node.position.y - (start?.position.y || 0);
                    const horizontal = Math.abs(dx) >= Math.abs(dy);
                    onConnect({
                      source: connectFrom,
                      target: node.id,
                      sourceHandle: horizontal
                        ? dx >= 0
                          ? "right"
                          : "left"
                        : dy >= 0
                          ? "bottom"
                          : "top",
                      targetHandle: horizontal
                        ? dx >= 0
                          ? "left"
                          : "right"
                        : dy >= 0
                          ? "top"
                          : "bottom",
                    });
                    setConnectFrom(null);
                    setTool("select");
                    flash("Холболт нэмэгдлээ");
                  }}
                  onEdgeClick={() => {
                    setContextMenu(null);
                  }}
                  onPaneClick={() => {
                    setSelected(null);
                    setContextMenu(null);
                    if (tool === "connect" && connectFrom) {
                      setConnectFrom(null);
                      flash("Connection cancelled");
                    }
                  }}
                  onSelectionChange={onSelectionChange}
                  onNodeDragStart={beginGesture}
                  onNodeDragStop={endGesture}
                  onPaneContextMenu={(event) =>
                    showQuickMenu(event, "pane", null)
                  }
                  onNodeContextMenu={(event, node) =>
                    showQuickMenu(event, "node", node.id)
                  }
                  onEdgeContextMenu={onEdgeContextMenu}
                  onEdgeDoubleClick={onEdgeDoubleClick}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "copy";
                  }}
                  onDrop={onDrop}
                  nodesDraggable
                  nodesConnectable
                  connectionMode={ConnectionMode.Loose}
                  connectionRadius={48}
                  fitView
                  fitViewOptions={{ padding: 0.22, maxZoom: 1 }}
                  minZoom={0.2}
                  maxZoom={2.5}
                  snapToGrid
                  snapGrid={[10, 10]}
                  deleteKeyCode={null}
                  selectionOnDrag={!panMode}
                  selectionMode={SelectionMode.Partial}
                  selectionKeyCode="Shift"
                  multiSelectionKeyCode={["Shift", "Meta", "Control"]}
                  panOnDrag={panMode ? [0, 1] : [1]}
                  defaultEdgeOptions={{ type: "editable" }}
                  proOptions={{ hideAttribution: true }}
                  onNodesDelete={() => {
                    markDirty();
                    setSelected(null);
                  }}
                  onEdgesDelete={() => {
                    markDirty();
                    setSelected(null);
                  }}
                >
                  <Background
                    variant={BackgroundVariant.Dots}
                    color="#d8dfec"
                    gap={19}
                    size={1.35}
                  />
                  <Controls showInteractive={false} position="bottom-left" />
                  <MiniMap
                    nodeColor={(node) =>
                      node.type === "group"
                        ? "#e8edf8"
                        : (COLORS[node.data.color] || COLORS.blue).main
                    }
                    nodeStrokeWidth={2}
                    pannable
                    zoomable
                    position="bottom-right"
                  />
                </ReactFlow>
              ) : (
                <div className="center-msg">
                  <FilePlus2 size={34} />
                  <h2>No papers yet</h2>
                  <button
                    className="button primary"
                    onClick={() => createPaper()}
                  >
                    Create your first paper
                  </button>
                </div>
              )}
              {activeId && (
                <div className="paper-title-overlay">
                  <div className="paper-heading">
                    <input
                      className="paper-name-input"
                      value={meta.name}
                      onChange={(e) => updateMeta("name", e.target.value)}
                      aria-label="Paper name"
                      placeholder="Paper name"
                    />
                    <button
                      className="small-edit"
                      title="Paper actions"
                      onClick={() => setPaperMenu((x) => !x)}
                    >
                      <MoreHorizontal size={19} />
                    </button>
                  </div>
                  <input
                    className="paper-description-input"
                    value={meta.description}
                    onChange={(e) => updateMeta("description", e.target.value)}
                    aria-label="Paper description"
                    placeholder="Add a description…"
                  />
                  {paperMenu && (
                    <div className="paper-dropdown">
                      <button
                        onClick={() =>
                          createPaper(meta.name + " (copy)", {
                            ...meta,
                            nodes,
                            edges,
                          })
                        }
                      >
                        <Copy size={14} /> Duplicate paper
                      </button>
                      <button
                        onClick={() => {
                          setPaperMenu(false);
                          importRef.current?.click();
                        }}
                      >
                        <Upload size={14} /> Import Draw.io / Excalidraw / JSON
                      </button>
                      <button onClick={() => deletePaper()} className="danger">
                        <Trash2 size={14} /> Delete paper
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="canvas-stats">{stats}</div>
            </div>
            <nav className="page-strip" aria-label="Project pages">
              <button
                className="page-add"
                title="Add page"
                aria-label="Add page"
                disabled={!projectId || loading}
                onClick={() => createPaper()}
              >
                <Plus size={17} />
              </button>
              <div
                className="page-tabs"
                role="tablist"
                aria-label="Project pages"
              >
                {papers
                  .filter((p) => p.projectId === projectId)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={activeId === p.id}
                      className={
                        "page-tab" + (activeId === p.id ? " is-active" : "")
                      }
                      title={p.name + " · Double click to rename"}
                      onDoubleClick={() => renamePage(p)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPageContext({
                          page: p,
                          x: Math.min(e.clientX, innerWidth - 180),
                          y: Math.max(8, e.clientY - 95),
                        });
                      }}
                      onClick={() => {
                        setPageContext(null);
                        switchPaper(p.id);
                      }}
                    >
                      {Array.from(activeId === p.id ? meta.name : p.name)
                        .length > 32
                        ? Array.from(activeId === p.id ? meta.name : p.name)
                            .slice(0, 32)
                            .join("") + "…"
                        : activeId === p.id
                          ? meta.name
                          : p.name}
                    </button>
                  ))}
              </div>
              <div className="page-controls">
                <button
                  className="page-action"
                  title="Move page left"
                  aria-label="Move page left"
                  disabled={!activeId}
                  onClick={() => movePage(activeId, -1)}
                >
                  ←
                </button>
                <button
                  className="page-action"
                  title="Move page right"
                  aria-label="Move page right"
                  disabled={!activeId}
                  onClick={() => movePage(activeId, 1)}
                >
                  →
                </button>
                <button
                  className="page-action page-remove"
                  title="Delete selected page"
                  aria-label="Delete selected page"
                  disabled={!activeId}
                  onClick={() => deletePaper()}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </nav>
          </main>
          {showCompare && baseline && (
            <section className="comparison-panel" aria-label="Baseline changes">
              <div className="comparison-title">
                <strong>Baseline changes</strong>
                <span>Green: added · Orange: changed · Red: removed</span>
                <button
                  onClick={exportComparison}
                  title="Download comparison CSV"
                  aria-label="Download comparison CSV"
                >
                  <Download size={15} />
                </button>
                <button
                  onClick={() => setShowCompare(false)}
                  aria-label="Close comparison"
                >
                  ×
                </button>
              </div>
              <div className="comparison-body">
                <table>
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Change</th>
                      <th>Name / connection</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diff.map((d, i) => (
                      <tr
                        key={d.kind + d.id + i}
                        className={"diff-row-" + d.status}
                      >
                        <td>
                          {d.kind === "nodes"
                            ? "Component / group"
                            : "Connection"}
                        </td>
                        <td>
                          {d.status === "added"
                            ? "Added"
                            : d.status === "changed"
                              ? "Changed"
                              : "Removed"}
                        </td>
                        <td>{compareName(d)}</td>
                      </tr>
                    ))}
                    {!diff.length && (
                      <tr>
                        <td colSpan="3">No changes from baseline.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {inspectorOpen && (
            <aside className="inspector" aria-label="Properties">
              <div className="inspector-header">
                <span>PROPERTIES</span>
                <button
                  className="plain-icon"
                  aria-label="Close properties"
                  onClick={() => setInspectorOpen(false)}
                >
                  <X size={17} />
                </button>
              </div>
              {selected?.type === "multi" ? (
                <div className="inspector-body">
                  <div className="selection-intro">
                    <span className="selected-tag">MULTI-SELECTION</span>
                    <h3>
                      {selected.nodes} nodes · {selected.edges} connections
                    </h3>
                    <span className="id-small">
                      Drag the selection together, or use the actions below.
                    </span>
                  </div>
                  <div className="action-row multi-actions">
                    <button className="button light" onClick={copySelected}>
                      <Copy size={15} /> Copy
                    </button>
                    <button className="button light" onClick={cutSelected}>
                      <Scissors size={15} /> Cut
                    </button>
                  </div>
                  <div className="action-row multi-actions">
                    <button
                      className="button light"
                      onClick={duplicateSelected}
                    >
                      <Copy size={15} /> Duplicate
                    </button>
                    <button
                      className="button danger-light"
                      onClick={deleteSelected}
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                  <div className="tip-box">
                    <MousePointerSquareDashed size={16} />
                    <span>
                      Drag empty canvas to select multiple items, or
                      Shift+click. Drag any selected node to move the selection.
                    </span>
                  </div>
                </div>
              ) : selectedNode ? (
                <div className="inspector-body">
                  <div className="selection-intro">
                    <span className="selected-tag">
                      {selectedNode.type.toUpperCase()}
                    </span>
                    <h3>{selectedNode.data.label || "Untitled"}</h3>
                    <span className="id-small">
                      {selectedNode.id.slice(0, 14)}…
                    </span>
                  </div>
                  <Field label={selectedNode.type === "text" ? "Text" : "Name"}>
                    {selectedNode.type === "text" ? (
                      <textarea
                        className="form-input"
                        value={selectedNode.data.label || ""}
                        rows={4}
                        onChange={(e) =>
                          patchNode(selectedNode.id, { label: e.target.value })
                        }
                      />
                    ) : (
                      <input
                        className="form-input"
                        value={selectedNode.data.label || ""}
                        onChange={(e) =>
                          patchNode(selectedNode.id, { label: e.target.value })
                        }
                      />
                    )}
                  </Field>
                  {selectedNode.type === "component" && (
                    <>
                      <Field label="Description">
                        <input
                          className="form-input"
                          value={selectedNode.data.description || ""}
                          onChange={(e) =>
                            patchNode(selectedNode.id, {
                              description: e.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Icon">
                        <div className="mini-icon-row">
                          <IconGraphic
                            component={{
                              icon: selectedNode.data.icon,
                              iconUrl: selectedNode.data.iconUrl,
                              color: selectedNode.data.color,
                            }}
                          />
                          <input
                            className="form-input"
                            value={selectedNode.data.icon || ""}
                            onChange={(e) =>
                              patchNode(selectedNode.id, {
                                icon: e.target.value.slice(0, 8),
                                iconUrl: "",
                              })
                            }
                            maxLength="8"
                            title="Change Unicode symbol"
                          />
                        </div>
                        <IconUploadButton
                          onUploaded={(url) =>
                            patchNode(selectedNode.id, { iconUrl: url })
                          }
                        />
                        <TechIconPicker
                          onSelect={(url) =>
                            patchNode(selectedNode.id, { iconUrl: url })
                          }
                        />
                      </Field>
                    </>
                  )}
                  {selectedNode.type === "text" ? (
                    <>
                      <Field label="Font size">
                        <input
                          className="form-input"
                          type="number"
                          min="8"
                          max="96"
                          value={selectedNode.data.fontSize || 17}
                          onChange={(e) =>
                            patchNode(selectedNode.id, {
                              fontSize: Math.min(
                                96,
                                Math.max(8, +e.target.value || 8),
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label="Text color">
                        <input
                          type="color"
                          className="color-input"
                          value={selectedNode.data.textColor || "#192640"}
                          onChange={(e) =>
                            patchNode(selectedNode.id, {
                              textColor: e.target.value,
                            })
                          }
                        />
                      </Field>
                      <label className="check-row">
                        <input
                          type="checkbox"
                          checked={!!selectedNode.data.bold}
                          onChange={(e) =>
                            patchNode(selectedNode.id, {
                              bold: e.target.checked,
                            })
                          }
                        />{" "}
                        Bold text
                      </label>
                    </>
                  ) : (
                    <Field label="Accent color">
                      <ColorPicker
                        value={selectedNode.data.color || "blue"}
                        onChange={(color) =>
                          patchNode(selectedNode.id, { color })
                        }
                      />
                    </Field>
                  )}
                  <div className="inspector-divider" />
                  <div className="field-label">Size & position</div>
                  <div className="field-grid">
                    <Field label="X">
                      <input
                        className="form-input"
                        type="number"
                        value={Math.round(selectedNode.position.x)}
                        onChange={(e) => {
                          setNodes((ns) =>
                            ns.map((n) =>
                              n.id === selectedNode.id
                                ? {
                                    ...n,
                                    position: {
                                      ...n.position,
                                      x: +e.target.value || 0,
                                    },
                                  }
                                : n,
                            ),
                          );
                          markDirty();
                        }}
                      />
                    </Field>
                    <Field label="Y">
                      <input
                        className="form-input"
                        type="number"
                        value={Math.round(selectedNode.position.y)}
                        onChange={(e) => {
                          setNodes((ns) =>
                            ns.map((n) =>
                              n.id === selectedNode.id
                                ? {
                                    ...n,
                                    position: {
                                      ...n.position,
                                      y: +e.target.value || 0,
                                    },
                                  }
                                : n,
                            ),
                          );
                          markDirty();
                        }}
                      />
                    </Field>
                    <Field label="Width">
                      <DimensionInput
                        key={selectedNode.id + "-w"}
                        value={
                          selectedNode.style?.width ??
                          selectedNode.measured?.width ??
                          190
                        }
                        min={40}
                        onCommit={(width) =>
                          patchNodeStyle(selectedNode.id, { width })
                        }
                      />
                    </Field>
                    <Field label="Height">
                      <DimensionInput
                        key={selectedNode.id + "-h"}
                        value={
                          selectedNode.style?.height ??
                          selectedNode.measured?.height ??
                          68
                        }
                        min={30}
                        onCommit={(height) =>
                          patchNodeStyle(selectedNode.id, { height })
                        }
                      />
                    </Field>
                  </div>
                  <div className="inspector-divider" />
                  <div className="field-label">LAYER</div>
                  <div className="action-row">
                    <button
                      className="button light"
                      onClick={() => setLayer("node", selectedNode.id, "back")}
                    >
                      Send to back
                    </button>
                    <button
                      className="button light"
                      onClick={() => setLayer("node", selectedNode.id, "front")}
                    >
                      Bring to front
                    </button>
                  </div>
                  <div className="inspector-divider" />
                  {selectedNode.type === "group" && (
                    <button
                      className="button light wide"
                      style={{ marginBottom: 9 }}
                      onClick={() => saveGroupTemplate(selectedNode)}
                    >
                      + Save group template
                    </button>
                  )}
                  {selectedNode.type === "component" && (
                    <button
                      className="button light wide"
                      style={{ marginBottom: 9 }}
                      onClick={() => saveAsTemplate(selectedNode)}
                    >
                      <Plus size={15} /> Save as library component
                    </button>
                  )}
                  <div className="action-row">
                    <button
                      className="button light"
                      onClick={duplicateSelected}
                    >
                      <Copy size={15} /> Duplicate
                    </button>
                    <button
                      className="button danger-light"
                      onClick={deleteSelected}
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                  <div className="tip-box">
                    <Pencil size={16} />
                    <span>
                      Double-click text on the canvas to edit it directly. Drag
                      the corners to resize.
                    </span>
                  </div>
                  {["component", "group"].includes(selectedNode.type) && (
                    <>
                      <div className="inspector-divider" />
                      <Field label="Details">
                        <AutoDetails
                          value={selectedNode.data.details}
                          onChange={(details) =>
                            patchNode(selectedNode.id, { details })
                          }
                        />
                      </Field>
                      <Field label="Link (https:// or http://)">
                        <input
                          className="form-input"
                          type="url"
                          value={selectedNode.data.link || ""}
                          onChange={(e) =>
                            patchNode(selectedNode.id, { link: e.target.value })
                          }
                        />
                      </Field>
                      {safeLink(selectedNode.data.link) && (
                        <a
                          href={safeLink(selectedNode.data.link)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open link ↗
                        </a>
                      )}
                    </>
                  )}
                </div>
              ) : selectedEdge ? (
                <div className="inspector-body">
                  <div className="selection-intro">
                    <span className="selected-tag edge-tag">CONNECTION</span>
                    <h3>{selectedEdge.data.label || "Untitled connection"}</h3>
                    <span className="id-small">
                      Right-click on the line for quick editing
                    </span>
                  </div>
                  <div className="field-label">LAYER</div>
                  <div className="action-row">
                    <button
                      className="button light"
                      onClick={() => setLayer("edge", selectedEdge.id, "back")}
                    >
                      Send to back
                    </button>
                    <button
                      className="button light"
                      onClick={() => setLayer("edge", selectedEdge.id, "front")}
                    >
                      Bring to front
                    </button>
                  </div>
                  <div className="inspector-divider" />
                  <EdgeProperties
                    edge={selectedEdge}
                    onChange={(changes) => patchEdge(selectedEdge.id, changes)}
                    onAddPoint={() => {
                      const source = nodes.find(
                          (n) => n.id === selectedEdge.source,
                        ),
                        target = nodes.find(
                          (n) => n.id === selectedEdge.target,
                        );
                      if (source && target)
                        addWaypoint(selectedEdge.id, {
                          x: (source.position.x + target.position.x) / 2 + 100,
                          y: (source.position.y + target.position.y) / 2 + 30,
                        });
                    }}
                    onClear={() =>
                      patchEdge(selectedEdge.id, { waypoints: [] })
                    }
                    onDelete={() => selectedRemoveEdge(selectedEdge.id)}
                  />
                  <div className="tip-box">
                    <Grip size={16} />
                    <span>
                      Right-click edge → Add point; drag the circles to route
                      your line. Right-click a point to remove it.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="inspector-empty">
                  <div className="big-empty-icon">
                    <Box size={24} />
                  </div>
                  <h3>Nothing selected</h3>
                  <p>
                    Select a component or connection to edit its settings here.
                  </p>
                  <div className="inspector-mini-help">
                    <span>01</span> Click a node to edit it
                  </div>
                  <div className="inspector-mini-help">
                    <span>02</span> Drag handles to connect
                  </div>
                  <div className="inspector-mini-help">
                    <span>03</span> Right-click a line to customize
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
        <input
          type="file"
          ref={importRef}
          accept="application/json,.json,.drawio,.xml,.excalidraw,application/xml,text/xml"
          hidden
          onChange={(e) => importJSON(e.target.files?.[0])}
        />
        {pendingImport && (
          <Modal
            title="Select import style"
            subtitle="Preserve original style нь үндсэн өнгө, хэлбэр, текст, байрлалыг ойролцоогоор хөрвүүлнэ. Зарим тусгай дүрс, эргүүлэлт дэмжигдэхгүй."
            onClose={() => setPendingImport(null)}
            footer={
              <>
                <button
                  className="button light"
                  onClick={() => setPendingImport(null)}
                >
                  Cancel
                </button>
                <button
                  className="button light"
                  onClick={() => applyImported("original")}
                >
                  Preserve original style
                </button>
                <button
                  className="button primary"
                  onClick={() => applyImported("studio")}
                >
                  Convert to Studio style
                </button>
              </>
            }
          >
            {pendingImport.pages ? (
              <>
                <p>
                  Select pages and a project. Keep a backup of the original
                  file.
                </p>
                <label>
                  Project:{" "}
                  <select
                    value={importProjectTarget}
                    onChange={(e) => setImportProjectTarget(e.target.value)}
                  >
                    <option value="new">New project</option>
                    <option value="current">Current project</option>
                  </select>
                </label>
                <div
                  style={{ maxHeight: 220, overflow: "auto", margin: "12px 0" }}
                >
                  {pendingImport.pages.map((p) => (
                    <label
                      key={p.sourceIndex}
                      style={{ display: "block", padding: 4 }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedPages.includes(p.sourceIndex)}
                        onChange={(e) =>
                          setSelectedPages((prev) =>
                            e.target.checked
                              ? [...prev, p.sourceIndex]
                              : prev.filter((i) => i !== p.sourceIndex),
                          )
                        }
                      />{" "}
                      {p.name}
                    </label>
                  ))}
                </div>
                {pendingImport.errors?.map((e) => (
                  <p className="inline-error" key={e.name}>
                    {e.name}: {e.message}
                  </p>
                ))}
                <p>Cross-page links may not be preserved.</p>
              </>
            ) : (
              <p>Keep a backup of the original file.</p>
            )}
          </Modal>
        )}
        {helpTopic && (
          <Modal
            title={
              helpTopic === "help"
                ? "Help"
                : helpTopic === "release"
                  ? "Release note"
                  : helpTopic === "settings"
                    ? "Settings"
                    : "Installation note"
            }
            onClose={() => setHelpTopic("")}
          >
            <div className="help-content">
              {helpTopic === "settings" ? (
                <>
                  <Field label="Appearance">
                    <select
                      className="form-input"
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                    >
                      <option value="light">Light</option>
                      <option value="night">Night</option>
                    </select>
                  </Field>
                  <Field label="Font">
                    <select
                      className="form-input"
                      value={font}
                      onChange={(e) => setFont(e.target.value)}
                    >
                      <option value="system">Sans serif</option>
                      <option value="serif">Serif</option>
                      <option value="mono">Monospace</option>
                    </select>
                  </Field>
                  <Field label="Workspace logo">
                    <div className="action-row">
                      <button
                        className="button light"
                        type="button"
                        onClick={() => brandLogoInputRef.current?.click()}
                      >
                        <Upload size={14} /> Upload logo
                      </button>
                      {brandLogo && (
                        <button
                          className="button light"
                          type="button"
                          onClick={() => {
                            localStorage.removeItem("studio-brand-logo");
                            setBrandLogo("");
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      hidden
                      ref={brandLogoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) =>
                        setUploadedBrandLogo(e.target.files?.[0])
                      }
                    />
                    {brandLogo && (
                      <img
                        className="settings-logo-preview"
                        src={brandLogo}
                        alt="Current workspace logo"
                      />
                    )}
                    <small>
                      PNG, JPEG or WebP · up to 1 MB. Included in project and
                      workspace exports.
                    </small>
                    {brandLogoError && (
                      <small className="inline-error">{brandLogoError}</small>
                    )}
                  </Field>
                  <div className="action-row">
                    <button className="button light" onClick={exportWorkspace}>
                      Export workspace
                    </button>
                    <button
                      className="button light"
                      onClick={() => workspaceImportRef.current?.click()}
                    >
                      Import workspace
                    </button>
                    <input
                      type="file"
                      hidden
                      ref={workspaceImportRef}
                      accept=".json,application/json"
                      onChange={(e) => importWorkspace(e.target.files?.[0])}
                    />
                  </div>
                  <p>
                    Import replaces the current browser workspace. Export a
                    backup first.
                  </p>
                  <div className="inspector-divider" />
                  <button
                    className="button reset-workspace"
                    onClick={() => setResetOpen(true)}
                  >
                    Reset
                  </button>
                </>
              ) : helpTopic === "help" ? (
                <>
                  <p>
                    <b>Project:</b> Дээд хэсгээс төсөл сонгоно. Гурван цэгийн
                    цэсээр шинэчлэх, нэрлэх, хуулах, импортлох болон
                    экспортлоно.
                  </p>
                  <p>
                    <b>Component:</b> Сангаас хайж сонгох эсвэл canvas руу
                    чирнэ. + товчоор үүсгэж, сумтай icon-оор санг импортолж
                    экспортлоно. Group template-ийг мөн тусад нь импортолж
                    экспортолно.
                  </p>
                  <p>
                    <b>Зураг зурах:</b> Select — сонгох; Connect — хоёр
                    component холбох; Pan — canvas хөдөлгөх; Group — бүс нэмэх;
                    Text — бичвэр нэмэх. Undo/Redo, Copy/Cut/Paste үйлдлийг
                    toolbar-аас ашиглана. Баруун товчийн цэс болон
                    Properties-оос сонгосон элементийг засна.
                  </p>
                  <p>
                    <b>Хайлт ба shortcut:</b> Ctrl/Cmd+F нь одоогийн page дээрх
                    component, group, text хайна. Ctrl/Cmd+A, Z, Shift+Z, C, X,
                    V нь зураглалд үйлчилнэ; текст бичих талбарт системийн
                    хэвийн үйлдэл ажиллана. Page tab дээр баруун товч дарж
                    Rename эсвэл Delete сонгоно.
                  </p>
                  <p>
                    <b>Page ба харагдац:</b> Доод tab-аар page сонгож, давхар
                    дарж нэрлэнэ. + нэмэх, сумнууд эрэмбэлэх, хогийн сав устгах
                    зориулалттай. Switch view нэг page-ийн Flow болон Isometric
                    харагдацыг солино. Play/Pause хөдөлгөөнийг удирдана.
                  </p>
                  <p>
                    <b>Baseline ба Compare:</b> Compare цонхны download icon-оор
                    хүснэгтийг CSV файл болгон татна. Page-д өмнө нь baseline
                    байхгүй бол анх нээхэд автоматаар үүсгэнэ. Compare нь
                    түүнээс хойш нэмэгдсэн, өөрчлөгдсөн, устсан элементүүдийг
                    харуулна. Энэ нь нөөцлөлт биш. History нь хадгалсан
                    хувилбаруудыг харуулна.
                  </p>
                  <p>
                    <b>Reset:</b> Settings дахь улаан Reset товч нь
                    баталгаажуулсны дараа browser дахь ажлын талбарыг цэвэрлэж
                    анхны project болон page үүсгэнэ.
                  </p>
                  <p>
                    <b>Нөөцлөлт:</b> Project Export нь тухайн project-ийн page,
                    хэрэглэгчийн component, group template, theme, font болон
                    workspace logo-г нэг portable JSON-д оруулна. Settings →
                    Export workspace нь бүх project, page, component, зураг
                    болон тохиргоог хадгална. Зураг/лого нь JSON дотор эх data
                    URL-аараа хадгалагддаг тул импортлоход анхны файлын байт
                    өөрчлөгдөхгүй. Import workspace нь одоогийн browser ажлын
                    талбарыг солино; Project Import нь project-ийг нэмнэ.
                  </p>
                  <p>
                    <b>Export:</b> Transparent, Canvas beige эсвэл Light blue
                    background сонгоод SVG/PNG, эсвэл JSON татна. Save нь page
                    хадгална.
                  </p>
                </>
              ) : helpTopic === "release" ? (
                <>
                  <p>
                    <b>2026.12.02</b> — Recovered the editable React/Vite
                    source, split icon loading into local offline data, updated
                    dependencies, and added an offline Docker build workflow.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <b>Offline Docker:</b> On a connected computer, run{" "}
                    <code>npm ci</code>, <code>npm test</code>, and{" "}
                    <code>npm run build</code>. Copy the project with its{" "}
                    <code>dist/</code> folder and a matching local{" "}
                    <code>nginx:alpine</code> image to the disconnected host.
                    Then run the no-network build and Compose service below.
                    Full steps are in <code>docs/OFFLINE-DOCKER-MN.md</code>.
                  </p>
                  <pre>{`docker load -i nginx-alpine-amd64.tar\ndocker buildx build --platform linux/amd64 --network=none --load --tag arch-studio:offline .\ndocker compose up -d`}</pre>
                  <p>
                    Open http://127.0.0.1:8080. Stop the service with{" "}
                    <code>docker compose down</code>.
                  </p>
                  <p>
                    Өгөгдөл сервер эсвэл PostgreSQL-д биш тухайн browser-ийн
                    localStorage-д хадгалагдана. Өөр computer/browser руу
                    зөөхдөө Project → Export эсвэл Settings → Export workspace
                    хийж JSON файлыг шинэ орчинд Import хийнэ. Upload хийсэн
                    image болон logo-н эх data URL export-д багтаж, импортлоход
                    хэвээр үлдэнэ.
                  </p>
                  <p>
                    Logo болон favicon өөрчлөх бол <code>img/logo.png</code>,{" "}
                    <code>img/favicon.png</code>-г солиод connected build
                    computer дээр <code>npm run build</code> ажиллуулна.
                  </p>
                  <p>
                    Docker-ийн ажиллах контейнер интернетгүй isolated network
                    ашиглана. Host firewall-аар browser-ийн хандалтыг хязгаарла.
                  </p>
                </>
              )}
            </div>
          </Modal>
        )}
        {pageContext && (
          <>
            <div
              className="page-menu-dismiss"
              onClick={() => setPageContext(null)}
              onContextMenu={(e) => {
                e.preventDefault();
                setPageContext(null);
              }}
            />
            <div
              className="page-context-menu"
              style={{ left: pageContext.x, top: pageContext.y }}
              role="menu"
            >
              <button
                role="menuitem"
                onClick={() => {
                  const p = pageContext.page;
                  setPageContext(null);
                  renamePage(p);
                }}
              >
                Rename page
              </button>
              <button
                role="menuitem"
                className="danger"
                onClick={() => deletePaper(pageContext.page.id)}
              >
                Delete page
              </button>
            </div>
          </>
        )}
        {findOpen && (
          <Modal
            title="Find in diagram"
            subtitle="Search components, groups and text on the current page."
            onClose={() => setFindOpen(false)}
          >
            <input
              autoFocus
              className="form-input"
              placeholder="Search diagram…"
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") setFindOpen(false);
              }}
            />
            <div className="find-results">
              {findQuery.trim() &&
                nodes
                  .filter((n) =>
                    [n.data?.label, n.data?.description, n.data?.details].some(
                      (v) =>
                        String(v || "")
                          .toLowerCase()
                          .includes(findQuery.trim().toLowerCase()),
                    ),
                  )
                  .map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        setNodes((prev) =>
                          prev.map((x) => ({ ...x, selected: x.id === n.id })),
                        );
                        setEdges((prev) =>
                          prev.map((x) => ({ ...x, selected: false })),
                        );
                        setSelected({ type: "node", id: n.id });
                        setInspectorOpen(true);
                        setFindOpen(false);
                        flow.fitView({
                          nodes: [{ id: n.id }],
                          padding: 0.8,
                          duration: 300,
                          maxZoom: 1.4,
                        });
                      }}
                    >
                      {n.data?.label || "Untitled"} <small>{n.type}</small>
                    </button>
                  ))}
            </div>
          </Modal>
        )}
        {renameDialog && (
          <div
            className="modal-backdrop"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) applyRename();
            }}
          >
            <div
              className="modal rename-modal"
              role="dialog"
              aria-modal="true"
              aria-label={
                renameDialog.type === "project"
                  ? "Rename project"
                  : "Rename page"
              }
            >
              <h2>
                {renameDialog.type === "project"
                  ? "Rename project"
                  : "Rename page"}
              </h2>
              <input
                autoFocus
                className="form-input"
                value={renameDialog.value}
                maxLength={120}
                onChange={(e) =>
                  setRenameDialog({ ...renameDialog, value: e.target.value })
                }
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyRename();
                  }
                  if (e.key === "Escape") setRenameDialog(null);
                }}
              />
              <p>
                Press Enter or click outside to apply. Press Escape to cancel.
              </p>
            </div>
          </div>
        )}
        {deleteProjectOpen && (
          <Modal
            title="Delete project?"
            subtitle="This permanently deletes the project, all its pages and revision history from this browser. Export a backup first if needed."
            onClose={() => setDeleteProjectOpen(false)}
            footer={
              <>
                <button
                  className="button light"
                  onClick={() => setDeleteProjectOpen(false)}
                >
                  Cancel
                </button>
                <button className="button danger-light" onClick={deleteProject}>
                  <Trash2 size={14} /> Delete
                </button>
              </>
            }
          >
            <p>
              {projects.find((p) => p.id === projectId)?.name} ·{" "}
              {papers.filter((p) => p.projectId === projectId).length} pages
            </p>
          </Modal>
        )}
        {resetOpen && (
          <Modal
            title="Reset workspace?"
            subtitle="This permanently deletes projects, pages, components, group templates, history, baselines and settings in this browser. Export a workspace backup first if needed."
            onClose={() => setResetOpen(false)}
            footer={
              <>
                <button
                  className="button light"
                  onClick={() => setResetOpen(false)}
                >
                  Cancel
                </button>
                <button
                  className="button reset-workspace"
                  onClick={resetWorkspace}
                >
                  Reset to default
                </button>
              </>
            }
          >
            <p>After reset, one default project and page will be created.</p>
          </Modal>
        )}
        {componentModal && (
          <ComponentModal
            component={editingComponent}
            preset={templatePreset}
            onClose={() => setComponentModal(false)}
            onSave={saveComponent}
            onDelete={deleteComponent}
          />
        )}
        {historyOpen && (
          <Modal
            title="Version history"
            subtitle="Every successful save creates a recoverable revision."
            onClose={() => setHistoryOpen(false)}
          >
            <div className="revisions-list">
              {revisions.map((r, i) => (
                <div className="revision-item" key={r.revision}>
                  <span className="revision-symbol">
                    <History size={17} />
                  </span>
                  <span>
                    <strong>
                      Revision {r.revision}
                      {i === 0 ? " · Current" : ""}
                    </strong>
                    <small>{new Date(r.createdAt).toLocaleString()}</small>
                  </span>
                  <button
                    className="button light"
                    disabled={i === 0}
                    onClick={() => restoreRevision(r.revision)}
                  >
                    <RotateCcw size={14} /> Restore
                  </button>
                </div>
              ))}
            </div>
          </Modal>
        )}
        {contextMenu && contextMenu.kind !== "edge" && (
          <div
            className="edge-menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="edge-menu-title">
              <Pencil size={14} /> QUICK ACTIONS
            </div>
            <button
              className="edge-menu-action"
              onClick={() => {
                setInspectorOpen(true);
                setContextMenu(null);
              }}
            >
              <PanelRightOpen size={14} /> Properties
            </button>
            <button
              className="edge-menu-action"
              onClick={() => {
                addText();
                setContextMenu(null);
              }}
            >
              <Type size={14} /> Add text
            </button>
            <button
              className="edge-menu-action"
              onClick={() => {
                addGroup();
                setContextMenu(null);
              }}
            >
              <Square size={14} /> Add box / group
            </button>
            <button
              className="edge-menu-action"
              onClick={() => {
                pasteSelected();
                setContextMenu(null);
              }}
            >
              <ClipboardPaste size={14} /> Paste
            </button>
            {contextMenu.id && (
              <>
                <button
                  className="edge-menu-action"
                  onClick={() => setLayer("node", contextMenu.id, "front")}
                >
                  Bring to front
                </button>
                <button
                  className="edge-menu-action"
                  onClick={() => setLayer("node", contextMenu.id, "back")}
                >
                  Send to back
                </button>
                <button
                  className="edge-menu-action"
                  onClick={() => {
                    duplicateSelected();
                    setContextMenu(null);
                  }}
                >
                  <Copy size={14} /> Duplicate
                </button>
                <button
                  className="edge-menu-action danger"
                  onClick={() => {
                    deleteSelected();
                    setContextMenu(null);
                  }}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </>
            )}
          </div>
        )}
        {contextMenu && contextMenu.kind === "edge" && (
          <div
            className="edge-menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="edge-menu-title">
              <Link2 size={14} /> CONNECTION STYLE
            </div>
            <div className="edge-menu-colors">
              {Object.entries(COLORS).map(([key, c]) => (
                <button
                  key={key}
                  title={key}
                  className={`swatch ${edges.find((e) => e.id === contextMenu.id)?.data.color === key ? "active" : ""}`}
                  style={{ background: c.main }}
                  onClick={() => patchEdge(contextMenu.id, { color: key })}
                />
              ))}
            </div>
            <div className="edge-menu-choice">
              <button onClick={() => setLayer("edge", contextMenu.id, "back")}>
                Send to back
              </button>
              <button onClick={() => setLayer("edge", contextMenu.id, "front")}>
                Bring to front
              </button>
            </div>
            <div className="edge-menu-sub">Line style</div>
            <div className="edge-menu-choice">
              {[
                ["solid", "Solid"],
                ["dashed", "Dash"],
                ["dotted", "Dot"],
              ].map(([k, v]) => (
                <button
                  key={k}
                  className={
                    edges.find((e) => e.id === contextMenu.id)?.data.dash === k
                      ? "active"
                      : ""
                  }
                  onClick={() => patchEdge(contextMenu.id, { dash: k })}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="edge-menu-sub">Routing</div>
            <div className="edge-menu-choice">
              {[
                ["step", "Elbow"],
                ["smooth", "Curve"],
                ["straight", "Straight"],
              ].map(([k, v]) => (
                <button
                  key={k}
                  className={
                    edges.find((e) => e.id === contextMenu.id)?.data.route === k
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    patchEdge(contextMenu.id, { route: k, waypoints: [] })
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="edge-menu-sub">Thickness</div>
            <input
              className="range"
              aria-label="Edge thickness"
              type="range"
              min="1"
              max="8"
              value={
                edges.find((e) => e.id === contextMenu.id)?.data.width || 2
              }
              onChange={(e) =>
                patchEdge(contextMenu.id, { width: +e.target.value })
              }
            />
            <div className="edge-menu-divider" />
            <button
              className="edge-menu-action"
              onClick={() => {
                addWaypoint(contextMenu.id, contextMenu.point);
                setContextMenu(null);
              }}
            >
              <Plus size={15} /> Add routing point
            </button>
            <button
              className="edge-menu-action"
              onClick={() => {
                patchEdge(contextMenu.id, { waypoints: [] });
                setContextMenu(null);
              }}
            >
              <RotateCcw size={15} /> Clear points
            </button>
            <button
              className="edge-menu-action danger"
              onClick={() => selectedRemoveEdge(contextMenu.id)}
            >
              <Trash2 size={15} /> Delete connection
            </button>
          </div>
        )}
        {error && (
          <div className="error-banner">
            <AlertCircle size={17} />
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {notice && (
          <div className="toast">
            <Check size={15} />
            {notice}
          </div>
        )}
      </div>
    </EditorContext.Provider>
  );
}
function EdgeProperties({ edge, onChange, onAddPoint, onClear, onDelete }) {
  const d = edge.data || {};
  return (
    <>
      <Field label="Label">
        <input
          className="form-input"
          value={d.label || ""}
          placeholder="e.g. HTTPS · API"
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </Field>
      <label className="check-row">
        <input
          type="checkbox"
          checked={d.labelBold !== false}
          onChange={(e) => onChange({ labelBold: e.target.checked })}
        />{" "}
        Bold label
      </label>
      <Field label="Line color">
        <ColorPicker
          value={d.color || "blue"}
          onChange={(color) => onChange({ color })}
        />
      </Field>
      <Field label="Line style">
        <select
          className="form-input"
          value={d.dash || "solid"}
          onChange={(e) => onChange({ dash: e.target.value })}
        >
          <option value="solid">Solid ─────</option>
          <option value="dashed">Dashed - - -</option>
          <option value="dotted">Dotted · · ·</option>
        </select>
      </Field>
      <Field label="Routing">
        <select
          className="form-input"
          value={d.route || "step"}
          onChange={(e) => onChange({ route: e.target.value, waypoints: [] })}
        >
          <option value="step">Elbow / orthogonal</option>
          <option value="smooth">Curved</option>
          <option value="straight">Straight</option>
        </select>
      </Field>
      <Field label={`Thickness: ${d.width || (ISO_MODE ? 4 : 3)}px`}>
        <input
          className="range"
          type="range"
          min="1"
          max="16"
          step="1"
          value={d.width || (ISO_MODE ? 4 : 3)}
          onChange={(e) => onChange({ width: +e.target.value })}
        />
      </Field>
      <Field label="Direction">
        <select
          className="form-input"
          value={d.direction || (d.arrow === false ? "none" : "forward")}
          onChange={(e) => onChange({ direction: e.target.value })}
        >
          <option value="forward">One way →</option>
          <option value="reverse">Reverse ←</option>
          <option value="both">Both ways ↔</option>
          <option value="none">No arrows —</option>
        </select>
      </Field>
      <div className="inspector-divider" />
      <div className="field-label">
        Manual route points{" "}
        <span className="count-pill">{(d.waypoints || []).length}</span>
      </div>
      <div className="action-row">
        <button className="button light" onClick={onAddPoint}>
          <Plus size={15} /> Add point
        </button>
        <button className="button light" onClick={onClear}>
          <RotateCcw size={14} /> Reset
        </button>
      </div>
      <div className="inspector-divider" />
      <button className="button danger-light wide" onClick={onDelete}>
        <Trash2 size={15} /> Delete connection
      </button>
    </>
  );
}
function ComponentModal({ component, preset, onClose, onSave, onDelete }) {
  const initial = component || preset || {};
  const [name, setName] = useState(initial.name || ""),
    [description, setDescription] = useState(initial.description || "");
  const [details, setDetails] = useState(initial.details || ""),
    [link, setLink] = useState(initial.link || "");
  const [icon, setIcon] = useState(initial.icon || "◈"),
    [iconUrl, setIconUrl] = useState(initial.iconUrl || "");
  const [color, setColor] = useState(initial.color || "blue"),
    [category, setCategory] = useState(initial.category || "Custom");
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  const input = useRef(null);
  const upload = async (file) => {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setErr("Choose a PNG, JPG or WebP image smaller than 2 MB.");
      return;
    }
    try {
      setBusy(true);
      setErr("");
      const r = await api("/api/assets", {
        method: "POST",
        body: file,
        headers: { "Content-Type": file.type },
      });
      setIconUrl(r.url);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={component ? "Edit library component" : "Create new component"}
      subtitle="Upload your own icon and reuse this component across every paper."
      onClose={onClose}
      footer={
        <>
          <button className="button light" onClick={onClose}>
            Cancel
          </button>
          <button
            className="button primary"
            disabled={!name.trim() || busy}
            onClick={() =>
              onSave({
                name,
                description,
                details,
                link,
                icon,
                iconUrl,
                color,
                category,
              })
            }
          >
            <Save size={15} />
            {component ? "Save changes" : "Create component"}
          </button>
        </>
      }
    >
      <div className="component-modal-grid">
        <div className="modal-preview">
          <div className="preview-card">
            <IconGraphic component={{ icon, iconUrl, color }} size={37} />
            <span>
              <b>{name || "Component name"}</b>
              <small>{description || "Short description"}</small>
            </span>
          </div>
          <small>LIVE PREVIEW</small>
        </div>
        <div className="form-column">
          <Field label="Component name *">
            <input
              className="form-input"
              placeholder="e.g. Nginx Load Balancer"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Subtitle / description">
            <input
              className="form-input"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Role, protocols or service"
            />
          </Field>
          <Field label="Category">
            <input
              className="form-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              maxLength={40}
            />
          </Field>
          <Field label="Icon">
            <div className="icon-upload-row">
              <input
                className="form-input icon-symbol-input"
                maxLength={8}
                value={icon}
                onChange={(e) => {
                  setIcon(e.target.value);
                  setIconUrl("");
                }}
              />
              <button
                className="button light"
                onClick={() => input.current?.click()}
                disabled={busy}
              >
                <Upload size={15} />
                {busy ? "Uploading…" : "Upload image"}
              </button>
            </div>
            <input
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp"
              ref={input}
              onChange={(e) => upload(e.target.files?.[0])}
            />
            <TechIconPicker onSelect={setIconUrl} />
            {iconUrl && (
              <button className="text-link" onClick={() => setIconUrl("")}>
                Remove icon
              </button>
            )}
            <small>PNG / JPG / WebP. Max 2 MB. Stored in your browser.</small>
          </Field>
          <Field label="Accent color">
            <ColorPicker value={color} onChange={setColor} />
          </Field>
          <Field label="Details">
            <AutoDetails value={details} onChange={setDetails} />
          </Field>
          <Field label="Link">
            <input
              className="form-input"
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </Field>
          {safeLink(link) && (
            <a href={safeLink(link)} target="_blank" rel="noopener noreferrer">
              Open link ↗
            </a>
          )}
        </div>
      </div>
      {component && !component.isBuiltin && (
        <button className="remove-library" onClick={() => onDelete(component)}>
          <Trash2 size={14} /> Remove from library
        </button>
      )}
      {err && <div className="form-error">{err}</div>}
    </Modal>
  );
}

createRoot(document.getElementById("root")).render(
  <ReactFlowProvider>
    <FlowStudio />
  </ReactFlowProvider>,
);
