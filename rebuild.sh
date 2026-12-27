#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
    npm install
fi

npm run build:site

echo
echo "Static site rebuilt."
echo "  output:  $(pwd)/site/"
echo
echo "Upload to S3:"
echo "  aws s3 sync site/ s3://<your-bucket> --delete"
echo
echo "Preview locally:"
echo "  ./rebuild.sh --serve"
echo "  npm run serve"
echo "  then open http://127.0.0.1:8080/"
echo

if [ "${1:-}" = "--serve" ]; then
    exec node web/serve.mjs
fi
