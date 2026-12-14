# Bunyan container image: API (NestJS) and web interface (Next.js) in one image.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY libs/metamodel/package.json libs/metamodel/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    BUNYAN_DATA_DIR=/data \
    API_PORT=4000
WORKDIR /app
COPY --from=build /app /app
# the users file is NOT part of the image: mount it at /app/private/users.xlsx (read only)
RUN useradd --system --home /app --shell /usr/sbin/nologin bunyan \
 && mkdir -p /data /app/private \
 && chown -R bunyan:bunyan /data /app/apps/web/.next
USER bunyan
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "scripts/start.mjs"]
