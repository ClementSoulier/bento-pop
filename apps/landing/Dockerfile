# syntax=docker/dockerfile:1.7
# Build context = racine du monorepo. Dans Coolify :
#   Base Directory      = /
#   Dockerfile Location = /apps/landing/Dockerfile
#   Port                = 3200

ARG NODE_VERSION=24-alpine

# ---------- 1. deps : install pnpm + node_modules pour tout le workspace ----------
FROM node:${NODE_VERSION} AS deps
RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /repo

# Manifests workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY tsconfig.base.json ./
COPY .npmrc* ./
# Correctifs pnpm (`patchedDependencies`) : leur empreinte est lue par `--frozen-lockfile`,
# même quand l'image n'installe pas le paquet corrigé (expo-audio, mobile seul).
COPY patches ./patches

# Manifests des apps + packages utilisés par landing
COPY apps/landing/package.json        ./apps/landing/
COPY packages/brand/package.json      ./packages/brand/
COPY packages/ui/package.json         ./packages/ui/
COPY packages/supabase/package.json   ./packages/supabase/
COPY packages/supabase-mobile/package.json ./packages/supabase-mobile/
COPY packages/tsconfig/package.json   ./packages/tsconfig/
COPY packages/eslint-config/package.json ./packages/eslint-config/

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ---------- 2. builder : copie des sources + next build ----------
FROM node:${NODE_VERSION} AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /repo

COPY --from=deps /repo ./
COPY . .

# NEXT_PUBLIC_* sont inlinés au build → doivent être disponibles ICI.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_SITE_URL
# Projet Supabase mobile (bentos publics servis par /u/[pseudo]).
#   - l'URL est inlinée au build (remotePatterns de next/image + allowlist
#     de src/lib/images.ts)
#   - la clé anon est server-only, mais reste nécessaire ICI : les pages ISR
#     pré-rendues au build et `generateStaticParams` (pseudos featured)
#     interrogent Supabase pendant `next build`. Elle doit AUSSI être
#     fournie au runtime par Coolify, pour la génération à la demande.
ARG NEXT_PUBLIC_MOBILE_SUPABASE_URL
ARG MOBILE_SUPABASE_ANON_KEY
# L'adresse de l'app web (chantier 51, D4) : les pages des bentos rendues ici
# montrent le lien « Compose dans ton navigateur », et le menu du site « Mon
# Bento ». Vide, ni l'un ni l'autre. À donner
# AUSSI au runtime, pour les pages rendues ensuite.
ARG APP_WEB_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_MOBILE_SUPABASE_URL=$NEXT_PUBLIC_MOBILE_SUPABASE_URL \
    MOBILE_SUPABASE_ANON_KEY=$MOBILE_SUPABASE_ANON_KEY \
    APP_WEB_URL=$APP_WEB_URL \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production

RUN pnpm --filter @bento-pop/landing build

# ---------- 3. runner : image minimale (standalone) ----------
FROM node:${NODE_VERSION} AS runner
WORKDIR /repo
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3200 \
    HOSTNAME=0.0.0.0

# curl pour le healthcheck Coolify (sinon l'image n'a ni curl ni wget fiable)
RUN apk add --no-cache curl \
 && addgroup -g 1001 -S nodejs \
 && adduser  -u 1001 -S nextjs -G nodejs

# Sortie standalone : server.js à apps/landing/server.js + node_modules pruné
COPY --from=builder --chown=nextjs:nodejs /repo/apps/landing/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/landing/.next/static     ./apps/landing/.next/static

# Cache des images optimisées par next/image. À monter en volume persistant
# dans Coolify (Storages → path /repo/apps/landing/.next/cache/images), sinon
# il repart à zéro à chaque déploiement et tout le trafic image retombe sur
# Supabase le temps qu'il se reconstitue.
RUN mkdir -p /repo/apps/landing/.next/cache/images \
 && chown -R nextjs:nodejs /repo/apps/landing/.next

# public/ : la sortie standalone ne le copie pas d'elle-même. Il porte les
# images à adresse fixe des newsletters (bento-pop.com/newsletter/…), que les
# mails déjà envoyés chargent encore.
COPY --from=builder --chown=nextjs:nodejs /repo/apps/landing/public ./apps/landing/public

USER nextjs
EXPOSE 3200

CMD ["node", "apps/landing/server.js"]
