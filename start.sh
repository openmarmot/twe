#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
    npm install
fi
echo "Launcher: http://127.0.0.1:8080/"
exec npm run serve "$@"
