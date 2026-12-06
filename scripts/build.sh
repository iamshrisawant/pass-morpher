#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

rm -rf dist
mkdir -p dist/site/icons

cp index.html style.css app.js manifest.webmanifest sw.js dist/site/
cp icons/*.png dist/site/icons/

awk '
  /<meta http-equiv="Content-Security-Policy"/ { next }
  /<meta name="apple-mobile-web-app/ { next }
  /<link rel="manifest"/ { next }
  /<link rel="apple-touch-icon"/ { next }
  /<link rel="icon"/ { next }
  /<link rel="stylesheet" href="style.css">/ {
    print "  <style>"
    while ((getline line < "style.css") > 0) print line
    close("style.css")
    print "  </style>"
    next
  }
  /<script src="app.js"><\/script>/ {
    print "  <script>"
    while ((getline line < "app.js") > 0) print line
    close("app.js")
    print "  </script>"
    next
  }
  { print }
' index.html > dist/pass-morpher.html

echo "Built dist/site/ (installable PWA) and dist/pass-morpher.html (single file)"
