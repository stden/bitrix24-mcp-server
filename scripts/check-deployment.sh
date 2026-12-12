#!/usr/bin/env bash
# Wait for the deployed HTTP process to serve the tested revision.
set -euo pipefail

url="${1%/}/health"
revision="${2:?expected deployment revision}"
body=$(mktemp)
trap 'rm -f "$body"' EXIT
for attempt in {1..30}; do
    if status=$(curl --silent --max-time 5 --header 'Accept: application/json' \
        --output "$body" --write-out '%{http_code}' "$url"); then
        reason="HTTP $status"
        if [[ $status == 200 ]]; then
            if jq -e --arg revision "$revision" '.status == "healthy" and .deploymentRevision == $revision' "$body" >/dev/null 2>&1; then
                echo "The HTTP server is healthy at revision $revision."
                exit 0
            fi
            reason="HTTP 200 without the expected healthy deployment revision"
        elif [[ $status == 503 ]] && jq -e '.status == "unconfigured"' "$body" >/dev/null 2>&1; then
            reason="HTTP 503 because the app has no configured webhook"
        fi
    else
        reason="could not reach the health endpoint (curl exit $?)"
    fi
    if (( attempt < 30 )); then sleep 3; fi
done
echo "Deployment verification failed: $reason." >&2
exit 1
