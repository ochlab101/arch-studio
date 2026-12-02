import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageRoot = path.join(root, "node_modules", "simple-icons");
const icons = JSON.parse(
  await readFile(path.join(packageRoot, "data", "simple-icons.json"), "utf8"),
);
if (!Array.isArray(icons) || icons.length < 1000)
  throw new Error("Simple Icons metadata is missing or incomplete");

const catalog = await Promise.all(
  icons.map(async (icon) => {
    if (!/^[a-z0-9_-]+$/.test(icon.slug) || !/^[0-9A-F]{6}$/i.test(icon.hex))
      throw new Error(`Invalid icon metadata: ${icon.slug}`);
    const svg = await readFile(
      path.join(packageRoot, "icons", `${icon.slug}.svg`),
      "utf8",
    );
    if (
      !svg.startsWith("<svg ") ||
      /<(script|foreignObject)\b|\s(?:href|xlink:href)\s*=\s*["']https?:/i.test(
        svg,
      )
    )
      throw new Error(`Unsafe or invalid SVG asset: ${icon.slug}`);
    return {
      id: icon.slug,
      title: icon.title,
      hex: icon.hex,
      license: "CC0-1.0",
      svg,
    };
  }),
);

catalog.sort((left, right) => left.title.localeCompare(right.title));
const output = path.join(root, "public", "data", "technology-icons.json");
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(catalog)}\n`, { mode: 0o644 });
console.log(
  `Generated ${catalog.length} offline Simple Icons at ${path.relative(root, output)}`,
);
