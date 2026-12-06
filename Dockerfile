# Dietisy — tek Dockerfile, iki hedef: `api` ve `web` (docker build --target api|web).
FROM node:20-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* && corepack enable
WORKDIR /app

# ---- API ----
FROM base AS api
COPY . .
# Mobil uygulama imajda yok (.dockerignore); kilit dosyası yine de uyumlu kalsın diye filtreli kurulum.
RUN pnpm install --frozen-lockfile --filter "@dietisy/api..." \
  && pnpm --filter @dietisy/db generate
ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "-c", "pnpm --filter @dietisy/db migrate:deploy && pnpm --filter @dietisy/api start:prod"]

# ---- WEB ----
FROM base AS web
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
COPY . .
RUN pnpm install --frozen-lockfile --filter "@dietisy/web..." \
  && DATABASE_URL="postgresql://build:build@localhost:5432/build" pnpm --filter @dietisy/db generate \
  && pnpm --filter @dietisy/web build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "--filter", "@dietisy/web", "start", "-p", "3000"]
