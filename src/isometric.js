const palettes = {
  framework: ["#e7d8b7", "#cab894", "#f4e8ce"],
  server: ["#b8d0e8", "#91b3d5", "#dceaf7"],
  database: ["#d5c2e5", "#b39bc9", "#ede2f5"],
  people: ["#f4d3ad", "#dbb48d", "#fae7cd"],
  security: ["#c0dbb0", "#99c28d", "#e3f1d8"],
  cloud: ["#bddbd5", "#91beb8", "#def0eb"],
  firewall: ["#f1c5ae", "#d99a82", "#f9ddcb"],
  router: ["#d9d1eb", "#b5a7cf", "#eee8f8"],
  client: ["#f4ddbd", "#d1b894", "#fbf0dd"],
};
const icons = {
  framework: '<path d="M-15-9h30v18h-30z M-10-4h20 M-10 1h14 M-10 6h18"/>',
  server:
    '<rect x="-14" y="-10" width="28" height="8" rx="2"/><rect x="-14" y="1" width="28" height="8" rx="2"/><path d="M-9-6h1 M-9 5h1 M-4-6h13 M-4 5h13"/>',
  database:
    '<ellipse cx="0" cy="-8" rx="13" ry="5"/><path d="M-13-8v15c0 7 26 7 26 0V-8 M-13-1c0 7 26 7 26 0 M-13 6c0 7 26 7 26 0"/>',
  people:
    '<circle cx="-8" cy="-5" r="4"/><circle cx="6" cy="-6" r="5"/><path d="M-15 10v-4c0-7 14-7 14 0v4 M0 10V5c0-8 15-8 15 0v5"/>',
  security:
    '<path d="M0-14l13 5v8c0 8-6 13-13 16C-7 12-13 7-13-1v-8z M-6 0l4 4 8-9"/>',
  cloud: '<path d="M-13 8h26a6 6 0 000-12h-2a9 9 0 00-17-3 7 7 0 00-7 15z"/>',
  firewall:
    '<path d="M-14-10h28v20h-28z M-14-3h28 M-14 4h28 M-4-10v7 M6-3v7 M-5 4v6"/>',
  router:
    '<rect x="-15" y="-9" width="30" height="18" rx="3"/><path d="M-9-3h18 M-8 4h1 M-3 4h1 M2 4h1 M7 4h1"/>',
  client:
    '<rect x="-14" y="-11" width="28" height="18" rx="2"/><path d="M-4 7v4 M4 7v4 M-8 11h16"/>',
};
export function glyph(kind, accent, iconUrl) {
  const safeIcon =
    typeof iconUrl === "string" &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(iconUrl)
      ? iconUrl
      : "";
  const brand = (x, y, size) =>
    safeIcon
      ? `<image href="${safeIcon}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`
      : "";
  const original = palettes[kind] || palettes.framework;
  const c = accent
      ? [
          `color-mix(in srgb, ${accent} 42%, white)`,
          `color-mix(in srgb, ${accent} 64%, #444)`,
          `color-mix(in srgb, ${accent} 20%, white)`,
        ]
      : original,
    icon = icons[kind] || icons.framework;
  const base = `<ellipse cx="90" cy="133" rx="67" ry="11" fill="#a49884" opacity=".18"/><path d="M18 100q-4 7 5 12l57 29q10 5 20 0l58-29q8-5 4-12l-62-32q-10-5-20 0z" fill="#ddd3c1" stroke="#342f28" stroke-width="2"/><path d="M20 94l60-31q10-5 20 0l60 31q8 5 0 9l-60 31q-10 5-20 0l-60-31q-8-4 0-9z" fill="#f8f3e9" stroke="#342f28" stroke-width="2"/>`;
  if (kind === "bot" || kind === "attacker") {
    const figure =
      kind === "bot"
        ? `<rect x="69" y="48" width="42" height="39" rx="9" fill="#a9d9e8" stroke="#34312d" stroke-width="2"/><path d="M90 48v-9m-9 25h1m16 0h1m-15 12h12" fill="none" stroke="#34312d" stroke-width="3" stroke-linecap="round"/><circle cx="90" cy="36" r="3" fill="#dc7555"/>`
        : `<path d="M62 96v-20q0-28 28-28t28 28v20z" fill="#514f5b" stroke="#34312d" stroke-width="2"/><path d="M74 76q0-18 16-18t16 18v11H74z" fill="#efcbb2"/><path d="M78 76h8m8 0h8" stroke="#222" stroke-width="3"/>`;
    return `<svg class="st-iso" viewBox="0 0 180 150" aria-hidden="true">${base}${figure}${brand(116, 22, 28)}</svg>`;
  }
  if (kind === "people" || kind === "client") {
    const person = (x, y, color) =>
      `<g transform="translate(${x} ${y})"><path d="M-6 3q0-7 6-7t6 7v10q0 4-6 4t-6-4z" fill="${color}" stroke="#39342e" stroke-width="1.8"/><circle cy="-7" r="5" fill="#f5e6d1" stroke="#39342e" stroke-width="1.8"/></g>`;
    const people =
      kind === "people"
        ? [
            [-30, 78, "#c9b6e5"],
            [-14, 70, "#aacde1"],
            [1, 80, "#f5ca89"],
            [17, 71, "#b7d7a1"],
            [31, 80, "#eab8a2"],
            [-15, 92, "#c3dcb8"],
            [4, 96, "#c2b3df"],
            [21, 94, "#b3d2e5"],
          ]
            .map((v) => person(...v))
            .join("")
        : person(0, 79, "#b8d6e8");
    return `<svg class="st-iso" viewBox="0 0 180 150" aria-hidden="true">${base}<g transform="translate(90 0)">${people}</g>${brand(116, 22, 28)}</svg>`;
  }
  if (kind === "database")
    return `<svg class="st-iso" viewBox="0 0 180 150" aria-hidden="true">${base}<path d="M52 35v55c0 22 76 22 76 0V35" fill="${c[0]}" stroke="#37332f" stroke-width="2.2"/><ellipse cx="90" cy="35" rx="38" ry="17" fill="${c[2]}" stroke="#37332f" stroke-width="2.2"/><path d="M52 54c0 22 76 22 76 0 M52 72c0 22 76 22 76 0" fill="none" stroke="#786e87" stroke-width="1.5"/>${brand(76, 21, 28)}</svg>`;
  const box = `<path d="M31 52q0-6 6-9l45-23q8-4 16 0l45 23q6 3 6 9v42q0 6-6 9l-45 23q-8 4-16 0l-45-23q-6-3-6-9z" fill="${c[1]}" stroke="#37332f" stroke-width="2.2"/><path d="M31 52l59 30v46q-4 0-8-2l-45-23q-6-3-6-9z" fill="${c[0]}" stroke="#37332f" stroke-width="2"/><path d="M149 52L90 82v46q4 0 8-2l45-23q6-3 6-9z" fill="${c[1]}" stroke="#37332f" stroke-width="2"/><path d="M37 43L82 20q8-4 16 0l45 23q12 6 0 12L98 78q-8 4-16 0L37 55q-12-6 0-12z" fill="${c[2]}" stroke="#37332f" stroke-width="2.2"/>${safeIcon ? brand(72, 30, 36) : `<g transform="translate(90 48)" fill="none" stroke="#33322f" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`}`;
  return `<svg class="st-iso" viewBox="0 0 180 150" aria-hidden="true">${base}${box}</svg>`;
}
