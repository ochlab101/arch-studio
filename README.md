# Architect Studio

Browser-based architecture diagram editor. Projects and workspace settings stay in browser storage; there is no application database or runtime dependency on third-party services.

## Development

Requires Node.js 24 or newer and npm.

```sh
npm ci
npm run dev
```

Before release, run:

```sh
npm test
npm run format:check
npm audit --audit-level=low
npm run build
```

The build generates the complete Simple Icons catalog as a local JSON asset. The app downloads that catalog from its own origin only when the icon picker opens; diagrams and selected icons work without Internet access. Every emitted JavaScript chunk has a 2 MiB build-time size limit.

## Docker (offline runtime)

Build from a fresh Git checkout on an Internet-connected computer with Docker:

```sh
docker buildx build --platform linux/amd64 --load --tag arch-studio:offline .
docker save -o arch-studio-amd64.tar arch-studio:offline
```

Transfer the TAR and `docker-compose.yml` to the offline host, then:

```sh
docker load -i arch-studio-amd64.tar
docker compose up -d --no-build --pull never
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

Compose never builds or pulls the image. The runtime contains only nginx and compiled assets. To build from already prepared `dist/` and a locally loaded nginx image, use `Dockerfile.offline` explicitly. A fresh Git checkout does not include `dist/`; the source build requires npm registry access or a complete dependency cache. See [offline instructions](docs/OFFLINE-DOCKER-MN.md).

## Structure

- `src/components/` — reusable interface components
- `src/` — editor entry point and focused data, graph, import, and rendering modules
- `server/` — local development seed data
- `tests/` — Node.js test suite
- `scripts/` — offline asset generation and build helpers
- `img/` — site logo and favicon PNG files
- `docker/` — nginx configuration

## License

Simple Icons license and brand-use notes are in [SIMPLE-ICONS-LICENSE.md](SIMPLE-ICONS-LICENSE.md).
