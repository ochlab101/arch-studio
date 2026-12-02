import React, { useEffect, useMemo, useState } from "react";

const CATALOG_URL = "/data/technology-icons.json";
let catalogPromise;

async function getCatalog() {
  catalogPromise ??= fetch(CATALOG_URL)
    .then(async (response) => {
      if (!response.ok)
        throw new Error(`Catalog request failed (${response.status})`);
      const items = await response.json();
      if (!Array.isArray(items))
        throw new Error("Invalid technology icon catalog");
      return items;
    })
    .catch((error) => {
      catalogPromise = undefined;
      throw error;
    });
  return catalogPromise;
}

const iconSource = (item) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svg.replace("<svg ", `<svg fill="#${item.hex}" `))}`;

export function TechIconPicker({ onSelect }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [limit, setLimit] = useState(60);
  const [icons, setIcons] = useState([]);

  useEffect(() => {
    if (!open || icons.length) return;
    let active = true;
    setLoading(true);
    getCatalog()
      .then((items) => {
        if (active) setIcons(items);
      })
      .catch((cause) => {
        if (active)
          setError(`Could not load offline icon catalog: ${cause.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, icons.length]);

  const matches = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return icons.filter(
      (item) =>
        !term || `${item.title} ${item.id}`.toLocaleLowerCase().includes(term),
    );
  }, [icons, query]);

  const choose = async (item) => {
    try {
      setBusy(true);
      setError("");
      const image = new Image();
      image.src = iconSource(item);
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 192;
      canvas.height = 192;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      onSelect(canvas.toDataURL("image/png"));
      setOpen(false);
    } catch (cause) {
      setError(`Could not prepare icon: ${cause.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        className="button light tech-picker-open"
        type="button"
        onClick={() => setOpen(true)}
      >
        ⌕ Technology icons
      </button>
      {open && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tech-icon-title"
          >
            <div className="modal-heading">
              <div>
                <h2 id="tech-icon-title">Select technology icon</h2>
                <p>
                  Built-in icons are served locally and work offline. Selected
                  icons are saved with diagrams and library components.
                </p>
              </div>
              <button
                className="icon-btn"
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <input
              className="form-input"
              aria-label="Search technology icons"
              placeholder="Grafana, Kubernetes, Docker…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(60);
              }}
              autoFocus
            />
            {loading && <p className="tech-icon-hint">Loading local icons…</p>}
            <div className="tech-icon-grid">
              {matches.slice(0, limit).map((item) => (
                <button
                  type="button"
                  key={item.id}
                  disabled={busy}
                  onClick={() => choose(item)}
                  className="tech-icon-item"
                  title={`${item.title} · ${item.license}`}
                >
                  <img src={iconSource(item)} alt="" />
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
            {matches.length > limit && (
              <button
                className="button light"
                type="button"
                onClick={() => setLimit((count) => count + 60)}
              >
                Show more ({matches.length - limit} remaining)
              </button>
            )}
            {!loading && icons.length > 0 && !matches.length && (
              <p className="tech-icon-hint">
                No icons found. Try another search or upload an image.
              </p>
            )}
            {icons.length > 0 && (
              <p className="tech-icon-hint">
                {icons.length} Simple Icons. Брэндийн ашиглалтын нөхцөл тусад нь
                үйлчилнэ; icon дээр курсор аваачиж лицензийг харна уу.
              </p>
            )}
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
