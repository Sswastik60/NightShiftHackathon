FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates python3 python3-venv python3-pip python3-pytest tini \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /work/project /work/node_modules /work/python \
    && chown -R node:node /work
ENV CI=true HOME=/tmp PATH=/work/node_modules/.bin:$PATH PYTHONPATH=/work/python PYTHONDONTWRITEBYTECODE=1
USER node
WORKDIR /work/project
ENTRYPOINT ["/usr/bin/tini","-g","--"]
CMD ["node","--version"]
