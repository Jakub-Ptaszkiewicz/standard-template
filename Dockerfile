# syntax=docker/dockerfile:1
ARG BUN_IMAGE=oven/bun:1.4.4-slim@sha256:1846adf22496bd711036aae8be147e57bdebbaea2e5264e3e0b5af1db187d9a4

# The whole toolchain. `make container` runs commands in this stage.
FROM ${BUN_IMAGE} AS dev
# Packages come from a dated Debian snapshot, so a rebuild gets the same ones.
ARG DEBIAN_SNAPSHOT=20261020T213255Z
RUN set -eux; \
  sed -i \
    -e "s|http://deb.debian.org/debian-security|http://snapshot.debian.org/archive/debian-security/${DEBIAN_SNAPSHOT}|" \
    -e "s|http://deb.debian.org/debian$|http://snapshot.debian.org/archive/debian/${DEBIAN_SNAPSHOT}|" \
    /etc/apt/sources.list.d/debian.sources; \
  apt-get -o Acquire::Check-Valid-Until=false update; \
  apt-get install --yes --no-install-recommends git make; \
  rm -rf /var/lib/apt/lists/*; \
  git config --system --add safe.directory '*'
ENV HOME=/tmp
WORKDIR /workspace
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
# <typescript>

FROM dev AS build
COPY . .
RUN make build

FROM ${BUN_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /workspace/dist ./
USER bun
ENTRYPOINT ["bun", "/app/main.js"]
# </typescript>
