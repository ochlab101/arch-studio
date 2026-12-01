# arch-studio

## Production bundle recovery
The deployed editor is stored as ordered UTF-8 chunks because the repository connector cannot transfer its approximately 5.9 MB bundle in one request. Run `node scripts/build.mjs` to verify and reassemble it into `dist/`. This is a recovery of the existing production bundle, not the original React/Vite source. Framework Atlas logo and favicon are copied locally. No runtime dependencies or database are required for this recovered build. Serve `dist/` with a static HTTP server. The build checks bundle completeness, syntax, and branding; browser interaction tests are separate.
