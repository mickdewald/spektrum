FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS build
WORKDIR /build
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY app ./app
COPY db ./db
COPY next.config.mjs tsconfig.json ./
RUN npm run build && cp -r .next/static .next/standalone/.next/static
FROM scratch
COPY --from=build /build/.next/standalone/ /
