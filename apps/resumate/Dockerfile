# Frontend — React + Vite + nginx (Node 24, same as CI).
#
# Builder stage installs dependencies and builds the SPA.
# Runner stage serves the static build with nginx:
#   - /api/* is proxied to the backend (same-origin for cookie auth)
#   - client routes fall back to index.html
#   - uploads up to the backend's request-body limit are allowed

FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Development stage: Vite dev server proxying /api to the backend.
FROM node:24-alpine AS dev

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

FROM nginx:alpine AS runner

# TLS certificates are NOT baked into this image. They must be mounted at
# runtime at /etc/nginx/server.crt and /etc/nginx/server.key (Docker secrets,
# Kubernetes secrets, or bind mounts). Nginx refuses to start if either is
# missing, which is intentional for production: fail loud rather than silently
# serving a self-signed certificate. Self-signed certs for local/CI smoke tests
# are generated separately and are not part of this image.

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
