# Build locally from the repository's checked-in production snapshot.
# Pull these base images before moving the build host offline.
ARG NODE_IMAGE=node:22-alpine
ARG NGINX_IMAGE=nginx:alpine

FROM ${NODE_IMAGE} AS build
WORKDIR /src

COPY package.json production-manifest.json index.html flow-editor.css logo.webp favicon.webp ./
COPY bundle/ ./bundle/
COPY scripts/ ./scripts/

# The build script uses only Node.js built-ins and repository files.
RUN npm run build

FROM ${NGINX_IMAGE} AS runtime
RUN rm -rf /usr/share/nginx/html/*
COPY --from=build /src/dist/ /usr/share/nginx/html/
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
