import { architectureBuiltins } from "./architecture-seed.js";
const shapes = new Set([
  "attacker",
  "bot",
  "people",
  "firewall",
  "database",
  "router",
  "client",
  "cloud",
  "security",
  "server",
]);
export function componentShape(data = {}) {
  if (shapes.has(data.shapeKind)) return data.shapeKind;
  const original = architectureBuiltins.find((x) => x.id === data.templateId);
  const name = String(original?.name || data.label || "").toLowerCase();
  return /attacker|threat actor/.test(name)
    ? "attacker"
    : /\bbot\b/.test(name)
      ? "bot"
      : /customer|employee|administrator|third party|group|team|users/.test(
            name,
          )
        ? "people"
        : /firewall|waf|ips|ids/.test(name)
          ? "firewall"
          : /database|postgres|mysql/.test(name)
            ? "database"
            : /router|switch|balancer|gateway|dns/.test(name)
              ? "router"
              : /client|user/.test(name)
                ? "client"
                : /cloud|s3|storage|backup/.test(name)
                  ? "cloud"
                  : /identity|vault|siem|security/.test(name)
                    ? "security"
                    : "server";
}
