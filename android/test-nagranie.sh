#!/usr/bin/env bash
# Prawdziwe nagranie w emulatorze: start, stop, otwarcie z listy i sprawdzenie, że podgląd zna długość filmu (czyli go odtwarza).
set -euo pipefail
pkg=io.github.jkusa87art.recorder.pakersoft; act="$pkg/io.github.jkusa87art.recorder.MainActivity"
dump() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true; adb pull /sdcard/u.xml /tmp/u.xml >/dev/null 2>&1 || true; }
spot() { python3 -I -c '
import re, sys
for m in re.finditer(r"<node [^>]*>", open("/tmp/u.xml", encoding="utf-8").read()):
    s = m.group(0); t = re.search(r" text=\"([^\"]*)\"", s).group(1) + "|" + re.search(r"content-desc=\"([^\"]*)\"", s).group(1)
    if re.search(sys.argv[1], t):
        a = [int(x) for x in re.search(r"bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"", s).groups()]
        if a[2] > a[0] and a[3] > a[1]: print((a[0] + a[2]) // 2, (a[1] + a[3]) // 2); sys.exit(0)
sys.exit(1)' "$1"; }
fail() { echo "$1"; grep -o ' text="[^"]*"' /tmp/u.xml | sort -u | head -60 || true; adb logcat -d | grep -E "chromium|MediaRecorder|recorder" | tail -30 | cut -c1-220 || true; exit 1; }
seek() { for n in $(seq 1 "${2:-15}"); do dump; if q=$(spot '^Wait\|'); then adb shell input tap $q; sleep 2; dump; fi; if p=$(spot "$1"); then return 0; fi; sleep 2; done; fail "Nie widać: $1"; }
tap() { seek "$1"; adb shell input tap $p; }
adb shell pm grant $pkg android.permission.RECORD_AUDIO; adb shell pm grant $pkg android.permission.POST_NOTIFICATIONS || true
adb shell appops set $pkg PROJECT_MEDIA allow; adb shell appops set $pkg SYSTEM_ALERT_WINDOW allow
adb shell settings put global hide_error_dialogs 1; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
adb logcat -c; adb shell am start -W -n "$act" >/dev/null
# pierwsze uruchomienie: wybór języka
tap '^English\|'; sleep 3
tap '^Record\|'; sleep 4
# okno zgody systemu, gdy mimo wszystko się pokaże
dump; if p=$(spot '(?i)^(start now|start|share screen|next)\|'); then adb shell input tap $p; fi
# zatrzymanie z powiadomienia: program ma sam wrócić na ekran
sleep 14; adb shell cmd statusbar expand-notifications; sleep 2
tap '(?i)^stop\|'; sleep 1; adb shell cmd statusbar collapse; seek '^Recording saved\|'; tap '^Play\|'; seek '· ?0?0:[0-9][0-9]\|' 12
echo "Nagranie zapisane, a podgląd zna jego długość"
