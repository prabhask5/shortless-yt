#!/usr/bin/env bash
# The production image starts and is healthy without any configuration (the YouTube and
# OAuth settings are read on first use, not at start). Needs Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
name="shortless-test-$$"
port="${SHORTLESS_TEST_PORT:-13000}"
docker build -q -t "$name" . >/dev/null
docker run -d --rm --name "$name" -p "127.0.0.1:$port:3000" "$name" >/dev/null
trap 'docker logs "$name" 2>&1 | tail -20; docker rm -f "$name" >/dev/null 2>&1 || true; docker rmi -f "$name" >/dev/null 2>&1 || true' EXIT
for _ in $(seq 1 60); do curl -fs "http://127.0.0.1:$port/api/health" >/dev/null && break; sleep 0.5; done
body=$(curl -fs "http://127.0.0.1:$port/api/health")
echo "health: $body"
[ "$body" = '{"status":"ok","redis":false}' ]
[ "$(docker inspect --format '{{.Config.User}}' "$name")" = node ] || { echo "the image must not run as root"; exit 1; }
echo "ok"
