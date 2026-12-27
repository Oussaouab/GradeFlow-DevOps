FROM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS node

FROM node AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN --mount=type=cache,id=gradeflow-npm,target=/root/.npm npm ci --prefer-offline
COPY frontend/ ./
RUN npm run build

FROM node AS backend
WORKDIR /build/backend
COPY backend/package.json backend/package-lock.json ./
RUN --mount=type=cache,id=gradeflow-npm,target=/root/.npm npm ci --prefer-offline
COPY backend/ ./
RUN npm run build

FROM node AS dependencies
WORKDIR /build/backend
COPY backend/package.json backend/package-lock.json ./
RUN --mount=type=cache,id=gradeflow-npm,target=/root/.npm npm ci --omit=dev --omit=optional --prefer-offline && test ! -e node_modules/typescript

# Conserver Node et ses bibliothèques Alpine sans les gestionnaires de paquets JS.
FROM node AS runtime-files
# CVE-2026-38753 dans les trois paquets BusyBox de la base.
RUN apk add --no-cache busybox=1.38.0-r13 busybox-binsh=1.38.0-r13 ssl_client=1.38.0-r13
RUN rm -rf /usr/local/lib/node_modules /usr/local/include/node /opt/yarn-* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn* /usr/local/bin/corepack \
    /usr/local/bin/docker-entrypoint.sh

FROM scratch
COPY --from=runtime-files / /
WORKDIR /app/backend
COPY --from=dependencies /build/backend/package.json ./
COPY --from=dependencies /build/backend/node_modules ./node_modules
COPY --from=backend /build/backend/dist ./dist
COPY --from=frontend /build/frontend/dist /app/frontend/dist
COPY backend/config/grading-scale.json ./config/grading-scale.json
ARG VERSION
ARG REVISION
LABEL org.opencontainers.image.title="GradeFlow" \
      org.opencontainers.image.source="https://github.com/Oussaouab/GradeFlow-DevOps" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 FRONTEND_ENABLED=true \
    APP_VERSION=${VERSION} APP_COMMIT=${REVISION}
USER 1000:1000
EXPOSE 3000
STOPSIGNAL SIGTERM
CMD ["node", "dist/main.js"]
