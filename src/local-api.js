import { architectureBuiltins, architectureDemo } from "./architecture-seed.js";
import { builtins, demoPaper } from "../server/seed.mjs";
const iso =
  new URLSearchParams(globalThis.location?.search || "").get("mode") ===
  "diagram";
const KEY = "standalone-studio-shared-v1";
const clone = (x) => JSON.parse(JSON.stringify(x));
const fail = (message, status = 400) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};
function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw);
      if (iso && Array.isArray(db.components)) {
        const ids = new Set(db.components.map((c) => c.id));
        const added = architectureBuiltins.filter((c) => !ids.has(c.id));
        if (added.length) {
          db.components.push(...added);
          write(db);
        }
      }
      if (!Array.isArray(db.projects)) {
        const project = {
          id: crypto.randomUUID(),
          name: "Миний одоогийн зургууд",
          createdAt: new Date().toISOString(),
        };
        db.projects = [project];
        db.papers = (db.papers || []).map((p, i) => ({
          ...p,
          projectId: project.id,
          order: i,
        }));
        write(db);
      }
      return db;
    }
  } catch {
    fail("Browser storage унших боломжгүй байна");
  }
  const now = new Date().toISOString(),
    id = crypto.randomUUID(),
    paper = {
      ...clone(iso ? architectureDemo : demoPaper),
      id,
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
  const project = {
    id: crypto.randomUUID(),
    name: "Миний одоогийн зургууд",
    createdAt: now,
  };
  paper.projectId = project.id;
  paper.order = 0;
  const initial = {
    projects: [project],
    papers: [paper],
    components: (iso ? architectureBuiltins : builtins).map((c) => ({
      ...c,
      isBuiltin: true,
    })),
    revisions: {
      [id]: [{ revision: 1, createdAt: now, document: clone(paper) }],
    },
  };
  write(initial);
  return initial;
}
function write(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    fail(
      "Browser storage дүүрсэн эсвэл хаалттай. Зураглалуудаа export хийж хадгална уу.",
      507,
    );
  }
}
const readImage = (blob) =>
  new Promise((resolve, reject) => {
    if (
      blob.size > 2 * 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(blob.type)
    )
      return reject(
        new Error("PNG, JPEG эсвэл WebP, 2 MB хүртэл зураг сонгоно уу."),
      );
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Зургийг уншиж чадсангүй"));
    r.readAsDataURL(blob);
  });
export async function localApi(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  if (path === "/api/assets" && method === "POST")
    return { id: crypto.randomUUID(), url: await readImage(options.body) };
  let data;
  try {
    data = options.body ? JSON.parse(options.body) : {};
  } catch {
    fail("Буруу өгөгдөл");
  }
  let db = read(),
    parts = path.split("/").filter(Boolean),
    now = new Date().toISOString();
  if (parts[1] === "projects") {
    if (parts.length === 2 && method === "GET") return clone(db.projects);
    if (parts.length === 2 && method === "POST") {
      const name = String(data.name || "").trim();
      if (!name || name.length > 120) fail("Project нэр шаардлагатай");
      const p = { id: crypto.randomUUID(), name, createdAt: now };
      db.projects.push(p);
      write(db);
      return clone(p);
    }
    if (parts[2] === "import" && method === "POST") {
      if (!Array.isArray(data.pages) || data.pages.length > 100)
        fail("Импортын page жагсаалт буруу");
      for (const page of data.pages)
        if (
          !page ||
          !Array.isArray(page.nodes) ||
          !Array.isArray(page.edges) ||
          typeof page.name !== "string"
        )
          fail("Page мэдээлэл буруу");
      let project = db.projects.find((p) => p.id === data.projectId);
      if (!project) {
        if (data.projectId) fail("Project олдсонгүй", 404);
        project = {
          id: crypto.randomUUID(),
          name: String(data.name || "Imported project").slice(0, 120),
          createdAt: now,
        };
        db.projects.push(project);
      }
      let ids = [],
        order = db.papers.filter((p) => p.projectId === project.id).length;
      for (const page of data.pages) {
        const p = {
          id: crypto.randomUUID(),
          projectId: project.id,
          order: order++,
          name: page.name.slice(0, 120) || "Page",
          description: page.description || "",
          nodes: page.nodes,
          edges: page.edges,
          revision: 1,
          createdAt: now,
          updatedAt: now,
        };
        db.papers.push(p);
        db.revisions[p.id] = [
          { revision: 1, createdAt: now, document: clone(p) },
        ];
        ids.push(p.id);
      }
      write(db);
      return { project: clone(project), ids };
    }
    const project = db.projects.find((p) => p.id === parts[2]);
    if (!project) fail("Project олдсонгүй", 404);
    if (parts.length === 3 && method === "DELETE") {
      const ids = db.papers
        .filter((p) => p.projectId === project.id)
        .map((p) => p.id);
      db.papers = db.papers.filter((p) => p.projectId !== project.id);
      for (const id of ids) delete db.revisions[id];
      db.projects = db.projects.filter((p) => p.id !== project.id);
      write(db);
      return { deletedPages: ids.length };
    }
    if (parts.length === 3 && method === "PUT") {
      const name = String(data.name || "").trim();
      if (!name) fail("Нэр шаардлагатай");
      project.name = name.slice(0, 120);
      write(db);
      return clone(project);
    }
    if (parts.length === 4 && parts[3] === "export" && method === "GET")
      return {
        format: "flow-studio-project",
        version: 1,
        project: clone(project),
        pages: clone(
          db.papers
            .filter((p) => p.projectId === project.id)
            .map((p) => ({
              name: p.name,
              description: p.description,
              nodes: p.nodes,
              edges: p.edges,
            })),
        ),
      };
  } else if (parts[1] === "papers") {
    if (parts.length === 2 && method === "GET")
      return clone(
        db.papers
          .map(({ nodes, edges, ...p }) => p)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      );
    if (parts.length === 2 && method === "POST") {
      if (
        !String(data.name || "").trim() ||
        !Array.isArray(data.nodes) ||
        !Array.isArray(data.edges)
      )
        fail("Зураглал буруу байна");
      const projectId = data.projectId || db.projects[0]?.id;
      if (!db.projects.some((p) => p.id === projectId))
        fail("Project олдсонгүй", 404);
      let p = {
        projectId,
        order: db.papers.filter((p) => p.projectId === projectId).length,
        id: crypto.randomUUID(),
        name: data.name,
        description: data.description || "",
        nodes: data.nodes,
        edges: data.edges,
        revision: 1,
        createdAt: now,
        updatedAt: now,
      };
      db.papers.push(p);
      db.revisions[p.id] = [
        { revision: 1, createdAt: now, document: clone(p) },
      ];
      write(db);
      return clone(p);
    }
    let p = db.papers.find((x) => x.id === parts[2]);
    if (!p) fail("Paper олдсонгүй", 404);
    if (parts.length === 3 && method === "GET") return clone(p);
    if (parts.length === 4 && parts[3] === "move" && method === "POST") {
      const arr = db.papers
        .filter((x) => x.projectId === p.projectId)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const i = arr.findIndex((x) => x.id === p.id),
        j = i + Number(data.direction);
      if (![-1, 1].includes(Number(data.direction)) || j < 0 || j >= arr.length)
        return null;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      arr.forEach((x, n) => (x.order = n));
      write(db);
      return null;
    }
    if (parts.length === 3 && method === "DELETE") {
      db.papers = db.papers.filter((x) => x.id !== p.id);
      delete db.revisions[p.id];
      write(db);
      return null;
    }
    if (parts.length === 4 && parts[3] === "revisions" && method === "GET")
      return clone(
        (db.revisions[p.id] || [])
          .slice()
          .reverse()
          .map(({ revision, createdAt }) => ({ revision, createdAt })),
      );
    if (
      (parts.length === 3 && method === "PUT") ||
      (parts[3] === "restore" && method === "POST")
    ) {
      if (data.expectedRevision !== p.revision)
        fail("Өөр tab-д шинэчлэгдсэн байна. Дахин ачаална уу.", 409);
      let src = data;
      if (parts[3] === "restore") {
        let rev = (db.revisions[p.id] || []).find(
          (x) => x.revision === Number(parts[4]),
        );
        if (!rev) fail("Хувилбар олдсонгүй", 404);
        src = rev.document;
      }
      if (!Array.isArray(src.nodes) || !Array.isArray(src.edges))
        fail("Зураглал буруу");
      Object.assign(p, {
        name: src.name,
        description: src.description || "",
        nodes: src.nodes,
        edges: src.edges,
        revision: p.revision + 1,
        updatedAt: now,
      });
      db.revisions[p.id] ??= [];
      db.revisions[p.id].push({
        revision: p.revision,
        createdAt: now,
        document: clone(p),
      });
      db.revisions[p.id] = db.revisions[p.id].slice(-30);
      write(db);
      return clone(p);
    }
  } else if (parts[1] === "components") {
    if (parts.length === 2 && method === "GET") return clone(db.components);
    if (parts.length === 3 && parts[2] === "import" && method === "POST") {
      if (!Array.isArray(data.components) || data.components.length > 500)
        fail("Component жагсаалт буруу эсвэл хэт олон");
      const valid = data.components.map((c) => {
        if (
          !c ||
          typeof c.name !== "string" ||
          !c.name.trim() ||
          c.name.length > 120 ||
          typeof c.iconUrl !== "string" ||
          (c.iconUrl &&
            !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
              c.iconUrl,
            )) ||
          c.iconUrl.length > 2800000
        )
          fail("Component эсвэл image icon буруу байна");
        return {
          name: c.name,
          description: String(c.description || "").slice(0, 500),
          details: String(c.details || "").slice(0, 20000),
          link: String(c.link || "").slice(0, 2048),
          icon: String(c.icon || "◈").slice(0, 8),
          iconUrl: c.iconUrl,
          color: String(c.color || "blue").slice(0, 30),
          category: String(c.category || "Custom").slice(0, 80),
        };
      });
      const signature = (c) =>
        JSON.stringify([
          c.name,
          c.description || "",
          c.details || "",
          c.link || "",
          c.icon || "◈",
          c.iconUrl || "",
          c.color || "blue",
          c.category || "Custom",
        ]);
      const seen = new Set(
        db.components.filter((c) => !c.isBuiltin).map(signature),
      );
      let imported = 0;
      for (const c of valid) {
        const k = signature(c);
        if (!seen.has(k)) {
          db.components.push({
            ...c,
            id: crypto.randomUUID(),
            isBuiltin: false,
          });
          seen.add(k);
          imported++;
        }
      }
      write(db);
      return { imported, skipped: valid.length - imported };
    }

    if (parts.length === 2 && method === "POST") {
      if (!String(data.name || "").trim()) fail("Нэр шаардлагатай");
      let c = { ...data, id: crypto.randomUUID(), isBuiltin: false };
      db.components.push(c);
      write(db);
      return clone(c);
    }
    let i = db.components.findIndex((x) => x.id === parts[2]);
    if (i < 0) fail("Компонент олдсонгүй", 404);
    if (method === "PUT") {
      db.components[i] = { ...db.components[i], ...data };
      write(db);
      return clone(db.components[i]);
    }
    if (method === "DELETE") {
      if (db.components[i].isBuiltin)
        fail("Үндсэн компонентийг устгах боломжгүй");
      db.components.splice(i, 1);
      write(db);
      return null;
    }
  }
  fail("Тухайн үйлдэл дэмжигдээгүй", 404);
}
