import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "img");
const destination = path.join(root, "public", "img");
await mkdir(destination, { recursive: true });
for (const file of ["logo.png", "favicon.png"]) {
  await copyFile(path.join(source, file), path.join(destination, file));
}
