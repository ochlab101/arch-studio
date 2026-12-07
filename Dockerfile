# Build from a fresh Git checkout on a connected build host.
ARG NODE_IMAGE=node:24-alpine
ARG NGINX_IMAGE=nginx:alpine
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src/ src/
COPY server/ server/
COPY scripts/ scripts/
COPY img/ img/
COPY tests/ tests/
RUN npm test && npm run build && test -s dist/index.html

FROM ${NGINX_IMAGE}
RUN rm -rf /usr/share/nginx/html/*
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
