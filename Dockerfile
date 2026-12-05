# syntax=docker/dockerfile:1
# Imagem de produção da API (Render). Local: docker compose up --build backend.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
# sharp precisa das libs nativas da imagem; o pacote já traz os binários.
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json docker-entrypoint.sh ./
USER node
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-${APP_PORT:-3333}}/api/health/live" || exit 1
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
