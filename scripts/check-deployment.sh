#!/usr/bin/env bash
# Wait for the deployed HTTP process to serve the tested revision.
set -euo pipefail

url="${1%/}/health"
revision="${2:?expected deployment revision}"
for attempt in {1..30}; do
    if curl --silent --fail --max-time 5 --header 'Accept: application/json' "$url" |
        jq -e --arg revision "$revision" '.status == "healthy" and .deploymentRevision == $revision' >/dev/null; then
        echo "The HTTP server is healthy at revision $revision."
        exit 0
    fi
    if (( attempt < 30 )); then sleep 3; fi
done
echo "The health endpoint did not return the expected healthy deployment revision." >&2
exit 1
