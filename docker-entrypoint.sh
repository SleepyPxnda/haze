#!/bin/sh
set -e

if [ "$(id -u)" = "0" ]; then
  data_dir="$(dirname "${DATABASE_URL#file:}")"
  mkdir -p "$data_dir"
  chown -R node:node "$data_dir"
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi

exec "$@"
