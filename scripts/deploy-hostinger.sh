#!/usr/bin/env bash
# Uploads the current commit to Hostinger, builds it there and waits until the new version is live.
# Run by .github/workflows/ci-cd.yml. Overwrites the contents of DEPLOY_DOMAIN.
set -euo pipefail

API="${HOSTINGER_API_URL:-https://developers.hostinger.com}/api/hosting/v1"
NODE_VERSION=24
POLL_SECONDS="${POLL_SECONDS:-10}"

fail() { echo "::error::$*"; exit 1; }

for name in DEPLOY_DOMAIN HOSTINGER_API_TOKEN; do
  [ -n "${!name:-}" ] || fail "$name is not set. See the Deploy section in README.md."
done

SITE_URL="${DEPLOY_SITE_URL:-https://$DEPLOY_DOMAIN}"
SHA=$(git rev-parse HEAD)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

api() { # api METHOD PATH [curl args...]
  local method=$1 path=$2 code
  shift 2
  code=$(curl -sS --max-time 60 -o "$WORK/response" -w '%{http_code}' -X "$method" "$API$path" \
    -H "Authorization: Bearer $HOSTINGER_API_TOKEN" -H 'Accept: application/json' "$@") || return 1
  if [[ $code != 2* ]]; then
    echo "Hostinger API $method ${path%%\?*} returned $code: $(jq -r '.message // .error // "no message"' "$WORK/response" 2>/dev/null)" >&2
    return 1
  fi
  cat "$WORK/response"
}

echo "Packing ${SHA:0:7}"
# The archive is uploaded into the web root, so it must never contain a secret.
cat > "$WORK/.env.production" <<ENV
NEXT_PUBLIC_SITE_URL=https://$DEPLOY_DOMAIN
ENV
echo "$SHA" > "$WORK/version.txt"
ARCHIVE=deploy.zip
git archive --format=zip -o "$WORK/$ARCHIVE" \
  --add-file="$WORK/.env.production" \
  --prefix=public/ --add-file="$WORK/version.txt" --prefix= \
  HEAD -- . ':!prototype' ':!.github' ':!tests' ':!docker-compose.yml'

echo "Finding $DEPLOY_DOMAIN"
username=$(api GET "/websites?domain=$DEPLOY_DOMAIN" |
  jq -r --arg d "$DEPLOY_DOMAIN" 'first(.data[] | select(.domain == $d) | .username) // empty')
[ -n "$username" ] || fail "$DEPLOY_DOMAIN was not found on this Hostinger account."
site="/accounts/$username/websites/$DEPLOY_DOMAIN/nodejs/builds"

echo "Uploading"
upload=$(api POST /files/upload-urls -H 'Content-Type: application/json' \
  --data "$(jq -n --arg u "$username" --arg d "$DEPLOY_DOMAIN" '{username: $u, domain: $d}')")
url=$(jq -er .url <<<"$upload")
auth=$(jq -er .auth_key <<<"$upload")
rest=$(jq -er .rest_auth_key <<<"$upload")
[ -z "${GITHUB_ACTIONS:-}" ] || printf '::add-mask::%s\n' "$auth" "$rest"
size=$(wc -c < "$WORK/$ARCHIVE" | tr -d ' ')
tus=(-sS --fail --max-time 300 -H "X-Auth: $auth" -H "X-Auth-Rest: $rest" -H 'Tus-Resumable: 1.0.0' -H 'Upload-Offset: 0')
curl "${tus[@]}" -o /dev/null -X POST "$url/$ARCHIVE?override=true" -H "Upload-Length: $size"
sent=$(curl "${tus[@]}" -o /dev/null -D - -X PATCH "$url/$ARCHIVE?override=true" \
  -H 'Content-Type: application/offset+octet-stream' --data-binary "@$WORK/$ARCHIVE" |
  tr -d '\r' | awk 'tolower($1) == "upload-offset:" {print $2}')
[ "$sent" = "$size" ] || fail "Upload is incomplete: sent ${sent:-0} of $size bytes."

echo "Starting the build"
settings=$(api GET "$site/settings/from-archive?archive_path=$ARCHIVE")
[ "$(jq -r .app_type <<<"$settings")" = next ] || fail "Hostinger did not recognise the upload as a Next.js app."
message="${SHA:0:7} $(git log -1 --format=%s | cut -c1-60)"
body=$(jq --argjson node "$NODE_VERSION" --arg path "$ARCHIVE" --arg message "$message" \
  '{app_type, root_directory, output_directory, build_script, entry_file, package_manager}
   + {node_version: $node, source_type: "archive", source_options: {archive_path: $path, message: $message}}' <<<"$settings")
uuid=$(api POST "$site" -H 'Content-Type: application/json' --data "$body" | jq -er .uuid)

echo "Waiting for build $uuid"
state=pending
for _ in $(seq 120); do
  # A failed poll is not a failed build: keep the last state and ask again.
  state=$(api GET "$site/$uuid" | jq -er .state) || state=unknown
  [[ $state == completed || $state == failed ]] && break
  sleep "$POLL_SECONDS"
done
if [ "$state" != completed ]; then
  api GET "$site/$uuid/logs" | jq -r '.logs // "no logs"' | tail -n 80 || true
  fail "The build ended as: $state"
fi

# First deploy only: Hostinger creates the database, generates its password and puts DB_* in the
# site's environment. The password is never returned, so it is not seen here or stored in GitHub.
has_db=$(api GET "$site/settings/env" | jq 'any(.[]; .key == "DB_NAME")')
if [ "$has_db" = false ]; then
  echo "Creating the database"
  api POST "/accounts/$username/websites/$DEPLOY_DOMAIN/databases/setup" -H 'Content-Type: application/json' \
    --data '{"name": "matcha", "user": "matcha"}' | jq -r '"Created \(.database.name)"'
fi

echo "Checking $SITE_URL"
for _ in $(seq 18); do
  live=$(curl -sS --max-time 15 "$SITE_URL/version.txt?v=$SHA" || true)
  # /api/health answers only after the app has reached the database and migrated it.
  health=$(curl -sS --max-time 60 "$SITE_URL/api/health" || true)
  if [ "$live" = "$SHA" ] && [ "$health" = '{"ok":true}' ]; then
    echo "Live: ${SHA:0:7} at $SITE_URL"
    exit 0
  fi
  sleep "$POLL_SECONDS"
done
[ "$live" = "$SHA" ] || fail "The build finished, but $SITE_URL is not serving ${SHA:0:7}."
fail "${SHA:0:7} is live, but it cannot use the database. Check the DB_ variables and the runtime log in hPanel."
