FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=20401 DB_SSL_CA_FILE=/app/rds-ca.pem
# RDS 서버 인증서를 검증하기 위한 AWS 공식 CA 묶음
ADD --chmod=444 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem ./rds-ca.pem
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 20401
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:20401/healthz || exit 1
CMD ["node", "dist/index.js"]
