#!/bin/sh
# Kopiuje pliki wspólne do web/, desktop/app/ i android/app/src/main/assets/
cd "$(dirname "$0")"
for d in web desktop/app android/app/src/main/assets; do
  rm -rf "$d"; mkdir -p "$d"
  cp -r shared/* "$d/"
done
# na Androidzie nie ma zrzutów ekranu, więc silnik OCR (16 MB) zostaje poza APK
rm -rf android/app/src/main/assets/lib/tess
