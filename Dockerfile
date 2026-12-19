FROM docker:26-cli AS dockercli

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates git \
    && rm -rf /var/lib/apt/lists/* \
    && git config --system user.name "FlakeClinic" \
    && git config --system user.email "clinic@flakeclinic.local" \
    && mkdir -p /data && chmod 700 /data

COPY --from=dockercli /usr/local/bin/docker /usr/local/bin/docker

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY showcase/package.json showcase/package-lock.json ./showcase/
RUN npm --prefix showcase ci --no-audit --no-fund

COPY . .
RUN npm run build && npm --prefix showcase run build

ENV NODE_ENV=production \
    PORT=5173 \
    CLINIC_HOST=0.0.0.0 \
    CLINIC_DATA_DIR=/data

EXPOSE 5173
CMD ["node", "src/web/server.mjs"]
