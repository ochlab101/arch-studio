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

Build `dist/` first, then transfer the source tree including `dist/` and a preloaded `nginx:alpine` image to the disconnected host. The Dockerfile and Compose service do not install packages or access the network.

```sh
docker buildx build --platform linux/amd64 --network=none --load --tag arch-studio:offline .
docker compose up -d
```

Open `http://127.0.0.1:8080`. Full transfer and offline build steps are in [docs/OFFLINE-DOCKER-MN.md](docs/OFFLINE-DOCKER-MN.md).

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
