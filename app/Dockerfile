# Organizador: web (Vite) + servidor Node con SQLite, en una sola imagen.
FROM node:24-alpine AS web
WORKDIR /w
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev --no-audit --no-fund
COPY server/ ./server/
COPY --from=web /w/dist ./web
ENV NODE_ENV=production \
    ORGANIZADOR_DATOS=/data \
    ORGANIZADOR_WEB=/app/web \
    PORT=3000 \
    HOST=0.0.0.0 \
    TZ=Europe/Madrid \
    NODE_NO_WARNINGS=1
RUN apk add --no-cache tzdata && mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -q -O- http://127.0.0.1:3000/salud || exit 1
CMD ["node", "server/index.js"]
