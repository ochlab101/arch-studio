# Release notes

## 2.4.3 — 2026.12.09

- Database technology logo is centered on the cylinder top.
- Removed the header wordmark; project Delete uses a trash icon.
- Documented version upgrade and rollback from 2.4.2 to 2.4.3.

## 2.4.2 — 2026.12.09

- HTTP health endpoint standardized to `/health`; Docker, CI and deployment documentation updated.

## 2.4.1 — 2026.12.09

- Database болон тусгай component-ийн technology icon солиход үндсэн дүрс хадгалагдана.
- Release, Docker image, source archive болон гарын авлагын нэршлийг Semantic Versioning-д нэгтгэв.
- Сүлжээгүй суулгах, npm cache, Docker image, checksum, SBOM болон audit тайлан хэвээр.

## 2.4.0

- Linux AMD64 Docker release болон dependency cache бэлтгэх автоматжуулалт.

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
