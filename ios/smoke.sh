#!/bin/bash
set -euo pipefail
device=$(xcrun simctl list devices available -j | node -e "const devices=Object.values(JSON.parse(require('fs').readFileSync(0)).devices).flat();console.log(devices.find(d=>d.name.startsWith('iPhone')).udid)")
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" build/Build/Products/Debug-iphonesimulator/Fan4545.app
id=il.co.fan4545.app
xcrun simctl launch "$device" "$id" --verify-welcome
data=$(xcrun simctl get_app_container "$device" "$id" data)
for attempt in {1..60}; do
  if test -f "$data/Documents/welcome.ready"; then
    echo "Signed-out welcome screen rendered"
    exit 0
  fi
  sleep 2
done
echo "::error::Welcome screen did not render"
exit 1
