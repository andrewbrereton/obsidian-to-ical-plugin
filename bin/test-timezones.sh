#!/usr/bin/env bash
# Run the Jest suite once per timezone. Date handling depends on the process's
# local timezone, and Jest cannot change it inside a running test (process.env
# is sandboxed per test file), so each zone needs its own process.
set -euo pipefail

# UTC-11, UTC-8/-7 (US DST), UTC+3:30, UTC+10:30/+11 (half-hour DST), UTC+14.
zones=(UTC Pacific/Pago_Pago America/Los_Angeles Asia/Tehran Australia/Lord_Howe Pacific/Kiritimati)

for tz in "${zones[@]}"; do
  echo "=== TZ=$tz"
  TZ="$tz" npx jest --silent "$@"
done
