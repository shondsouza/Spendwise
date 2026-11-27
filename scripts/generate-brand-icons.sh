#!/usr/bin/env bash
# Regenerates every logo/icon size in public/brand from the single hi-res source.
# Requires ImageMagick 7 (`magick`). Run from the repo root:  bash scripts/generate-brand-icons.sh
set -euo pipefail
SRC=assets/brand/logo-source.png
OUT=public/brand
BG='#0d0f1a'   # background for icons that must be opaque (iOS, Android maskable, Windows tile)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# Trim the transparent margin and centre the artwork on a square canvas.
D=$(magick "$SRC" -trim -format '%[fx:max(w,h)]' info:)
magick "$SRC" -trim +repage -background none -gravity center -extent "${D}x${D}" "$TMP/master.png"

# mark <canvas size> <artwork share of canvas> <background|none> <output>
mark() {
  local sz=$1 sc=$2 bg=$3 out=$4 inner
  inner=$(awk "BEGIN{printf \"%d\", $sz*$sc + 0.5}")
  local flat=(); [ "$bg" != none ] && flat=(-alpha remove -alpha off)
  magick "$TMP/master.png" -filter Lanczos -resize "${inner}x${inner}" -unsharp 0x0.6+0.6+0.02 \
    -background "$bg" -gravity center -extent "${sz}x${sz}" "${flat[@]}" -strip "$out"
}

mark 512 1    none  "$OUT/logo-mark.png"        # generic large copy (offline fallback etc.)

# Pixel-exact copies for <BrandLogo>, served without re-compression so the
# logo is razor sharp on 1x, 2x and 3x screens. Keep in sync with
# BRAND_LOGO_SIZES in src/components/shared/brand-logo.tsx.
mkdir -p "$OUT/logo"
for s in 28 30 32 36 44; do
  for d in 1 2 3; do mark $((s*d)) 1 none "$OUT/logo/logo-$((s*d)).png"; done
done
mark 192 0.92 none  "$OUT/icon-192.png"         # manifest "any"
mark 512 0.92 none  "$OUT/icon-512.png"
mark 192 0.62 "$BG" "$OUT/maskable-192.png"     # Android adaptive icon (inside 80% safe zone)
mark 512 0.62 "$BG" "$OUT/maskable-512.png"
mark 180 0.78 "$BG" "$OUT/apple-touch-icon.png" # iOS home screen
mark 150 0.70 "$BG" "$OUT/mstile-150.png"       # Windows tile
mark 16 1 none "$TMP/16.png"; mark 32 1 none "$OUT/favicon-32.png"; mark 48 1 none "$TMP/48.png"
magick "$TMP/16.png" "$OUT/favicon-32.png" "$TMP/48.png" "$OUT/favicon.ico"
cp "$OUT/favicon.ico" public/favicon.ico
echo "Brand icons written to $OUT"
