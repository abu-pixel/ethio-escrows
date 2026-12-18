FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json .npmrc ./
RUN npm ci

COPY . .
RUN npm run lint && npm run build

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV ADMIN_PORT=3001
ENV ETHIO_ESCROW_DATA_DIR=/app/data

COPY package*.json .npmrc ./
RUN npm ci --omit=dev && mkdir -p /app/data

COPY --from=builder /app/dist-admin ./dist-admin
COPY --from=builder /app/admin-server.ts ./admin-server.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/public ./public

VOLUME ["/app/data"]

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${ADMIN_PORT}/api/health >/dev/null || exit 1

CMD ["npm", "start"]
