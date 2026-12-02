# Architecture Studio production snapshot

Recovered the exact three served assets from Vercel production deployment `dpl_DPDQwvQtqxPihT5P3fDpzx4Zzym3`. The JavaScript bundle is stored in 17 ordered chunks to fit connector limits. Run `npm run build` (no dependencies required) to recreate `dist/`, validate SHA-256 and syntax. This is a deployed bundle, not the original React/Vite source. External branding references are intentionally preserved as served. The previous Framework Atlas branding is retained on `backup/pre-vercel-production-sync-f145e207`.

## Docker

Build and run locally:

```sh
docker buildx build --platform linux/amd64 --network=none --load --tag arch-studio:offline .
docker compose up -d
```

Then open `http://127.0.0.1:8080`. Compose never pulls the application image at runtime. The standard bridge network is used so Docker can publish the host port. The static site has no container-side service dependency; for strict no-egress operation, run it on an air-gapped host or apply the host's outbound firewall policy. For image transfer and disconnected deployment, see [the offline Docker guide](docs/OFFLINE-DOCKER-MN.md).
