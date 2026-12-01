#!/usr/bin/env bash
set -euo pipefail

evidence_dir="$RUNNER_TEMP/lifemuseum-emulator"
mkdir -p "$evidence_dir"

tap_text() {
  local xml_file="$1"
  local label="$2"
  local center
  center=$(python3 - "$xml_file" "$label" <<'PY'
import re
import sys
from xml.etree import ElementTree

root = ElementTree.parse(sys.argv[1]).getroot()
target = next(
    node for node in root.iter('node')
    if node.attrib.get('text') == sys.argv[2] or node.attrib.get('content-desc') == sys.argv[2]
)
x1, y1, x2, y2 = map(int, re.findall(r'\d+', target.attrib['bounds']))
print(f'{(x1 + x2) // 2} {(y1 + y2) // 2}')
PY
  )
  adb shell input tap $center
}

adb install -r downloaded-apk/app-debug.apk
adb reverse tcp:8081 tcp:8081
adb shell am start -W -a android.intent.action.VIEW -d \
  'lifemuseum://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081' \
  com.lifemuseum.phase0
sleep 35
adb exec-out screencap -p > "$evidence_dir/launch.png"
adb logcat -d -t 300 > "$evidence_dir/logcat.txt"
adb shell pidof com.lifemuseum.phase0
for attempt in 1 2 3 4; do
  adb shell uiautomator dump /sdcard/lifemuseum-window.xml
  adb pull /sdcard/lifemuseum-window.xml "$evidence_dir/window.xml"
  if grep -q 'text="Wait"' "$evidence_dir/window.xml"; then
    tap_text "$evidence_dir/window.xml" Wait
    sleep 4
    continue
  fi
  if grep -q 'text="Continue"' "$evidence_dir/window.xml"; then
    tap_text "$evidence_dir/window.xml" Continue
    sleep 4
    continue
  fi
  if grep -q 'content-desc="Close"' "$evidence_dir/window.xml"; then
    tap_text "$evidence_dir/window.xml" Close
    sleep 4
    continue
  fi
  break
done
adb shell uiautomator dump /sdcard/lifemuseum-window.xml
adb pull /sdcard/lifemuseum-window.xml "$evidence_dir/window.xml"
adb exec-out screencap -p > "$evidence_dir/launch.png"

grep -q 'LifeMuseum / 人生博物馆' "$evidence_dir/window.xml"
adb shell am start -W -a android.intent.action.VIEW -d \
  'lifemuseum://storage-spike' com.lifemuseum.phase0
sleep 8
adb shell uiautomator dump /sdcard/lifemuseum-probe.xml
adb pull /sdcard/lifemuseum-probe.xml "$evidence_dir/probe-before.xml"
grep -q '开始诊断' "$evidence_dir/probe-before.xml"
tap_text "$evidence_dir/probe-before.xml" 开始诊断
sleep 10
adb shell uiautomator dump /sdcard/lifemuseum-probe-result.xml
adb pull /sdcard/lifemuseum-probe-result.xml "$evidence_dir/probe-after.xml"
adb exec-out screencap -p > "$evidence_dir/probe-after.png"
adb logcat -d -t 300 > "$evidence_dir/logcat.txt"
grep -q '重开读取: 通过' "$evidence_dir/probe-after.xml"
