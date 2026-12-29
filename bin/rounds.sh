#!/bin/sh
# Sends Gary along the lawn. The automation of the Sprite calls this every morning; you can call it any time.
set -eu
HERE=$(cd "$(dirname "$0")/.." && pwd)
KEY=$(cat "${LETDOWN_DATA:-$HERE/data}/gate-key")
date
curl -fsS -m 540 -X POST "http://127.0.0.1:${PORT:-8080}/api/walk" -H 'content-type: application/json' -H 'x-lawn: 1' -H "cookie: gate=$KEY" -d '{}'
