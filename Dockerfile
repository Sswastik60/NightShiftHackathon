FROM docker:26-cli AS dockercli

FROM node:24-bookworm-slim AS tirion
ARG TIRION_VERSION=v0.5.0.983
ARG TIRION_SHA256=1f6485f557e6669a2d766d57c0500490cc8fe2ecbd40a606ba7b7773d5b0529e
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl tar \
    && rm -rf /var/lib/apt/lists/* \
    && curl -fsSL -o /tmp/tirion.tar.gz "https://github.com/tirioncode/tirion/releases/download/${TIRION_VERSION}/tirion-x86_64-unknown-linux-musl.tar.gz" \
    && echo "${TIRION_SHA256}  /tmp/tirion.tar.gz" | sha256sum -c - \
    && mkdir -p /tmp/tirion-unpack \
    && tar -xzf /tmp/tirion.tar.gz -C /tmp/tirion-unpack \
    && BIN="$(find /tmp/tirion-unpack -type f -name tirion | head -n 1)" \
    && test -n "${BIN}" \
    && install -m 0755 "${BIN}" /usr/local/bin/tirion \
    && rm -rf /tmp/tirion.tar.gz /tmp/tirion-unpack

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates git \
    && rm -rf /var/lib/apt/lists/* \
    && git config --system user.name "FlakeClinic" \
    && git config --system user.email "clinic@flakeclinic.local" \
    && mkdir -p /data /data/.tirion && chmod 700 /data /data/.tirion

COPY --from=dockercli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=tirion /usr/local/bin/tirion /usr/local/bin/tirion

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
    CLINIC_DATA_DIR=/data \
    TIRION_BIN=/usr/local/bin/tirion \
    TIRION_HOME=/data/.tirion

EXPOSE 5173
CMD ["node", "src/web/server.mjs"]
