#!/usr/bin/env bash
set -euo pipefail
read -rsp 'Paste NEW Cloudflare API token (input hidden): ' CLOUDFLARE_API_TOKEN; echo
export CLOUDFLARE_API_TOKEN
read -rp 'Paste Cloudflare Account ID: ' CLOUDFLARE_ACCOUNT_ID
export CLOUDFLARE_ACCOUNT_ID
trap 'unset CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID' EXIT
npx wrangler deploy
