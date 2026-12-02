# Release notes

## 2.3.1 — 2026.12.01

- Replaced the third-party favicon with an original Architect Studio logo mark and local favicon.
- Added runtime mounts for per-environment logo and favicon files.
- Added TLS-enabled Docker Compose profiles for online builds and offline prebuilt deployments.
- Added Nginx TLS 1.2/1.3 configuration and HTTP-to-HTTPS redirect.
- Kept the database-free browser persistence and portable project/workspace exports.

## 2.3.0

- Project export includes custom components, group templates, appearance settings, workspace logo and embedded image assets.
- Workspace export/import carries the uploaded logo.
- Removed unused PostgreSQL and Express dependencies. Nginx serves the static app.
