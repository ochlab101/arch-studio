# Architecture Studio production snapshot

The static application is reconstructed from the checked-in production bundle. Run `npm run build` (no npm dependencies required) to recreate `dist/` and validate source hashes and JavaScript syntax. This is a deployed bundle, not the original React/Vite source. The supplied local `logo.webp` and `favicon.webp` are included in the build and Docker image.

## Docker

Build and run locally:

```sh
docker buildx build --platform linux/amd64 --network=none --load --tag arch-studio:offline .
docker compose up -d
```

Then open `http://127.0.0.1:8080`. For transferring the image to a fully disconnected host, see [the offline Docker guide](docs/OFFLINE-DOCKER-MN.md).
