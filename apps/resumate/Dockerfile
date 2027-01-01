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

# Generate a self-signed TLS certificate so Secure session cookies can be
# tested end-to-end over HTTPS in production. Not for use outside local/CI.
RUN apk add --no-cache openssl \
    && openssl req -x509 -newkey rsa:2048 -nodes \
        -keyout /etc/nginx/server.key \
        -out /etc/nginx/server.crt \
        -days 1 \
        -subj "/CN=localhost"

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
