# Offline runtime image: build dist/ with `npm run build` before transferring.
ARG NGINX_IMAGE=nginx:alpine
FROM ${NGINX_IMAGE}

RUN rm -rf /usr/share/nginx/html/*
COPY dist/ /usr/share/nginx/html/
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
