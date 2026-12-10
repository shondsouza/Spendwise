#!/usr/bin/env bash
# Regenerates every logo/icon size in public/brand from the single hi-res source.
# Requires ImageMagick 7 (`magick`). Run from the repo root:  bash scripts/generate-brand-icons.sh
set -euo pipefail
SRC=assets/brand/logo-source.png
OUT=public/brand
# Home-screen icons (Android, iOS, Play Store) are full-bleed: the wallet fills the
# icon and the background runs from the artwork's own top edge colour (purple card)
# to its bottom edge colour (navy wallet), so wherever a launcher's mask trims the
# artwork's rounded corners the gap blends in. A small wallet on a plain plate read
# as a tiny icon inside another icon on the home screen.
BG='gradient:#8a59d7-#272e49'
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# Trim the transparent margin and centre the artwork on a square canvas.
D=$(magick "$SRC" -trim -format '%[fx:max(w,h)]' info:)
magick "$SRC" -trim +repage -background none -gravity center -extent "${D}x${D}" "$TMP/master.png"

# mark <canvas size> <artwork share of canvas> <background|none> <output>
mark() {
  local sz=$1 sc=$2 bg=$3 out=$4 inner
  inner=$(awk "BEGIN{printf \"%d\", $sz*$sc + 0.5}")
  if [ "$bg" = none ]; then
    magick "$TMP/master.png" -filter Lanczos -resize "${inner}x${inner}" -unsharp 0x0.6+0.6+0.02 \
      -background none -gravity center -extent "${sz}x${sz}" -strip "$out"
  else
    magick -size "${sz}x${sz}" "$bg" \
      \( "$TMP/master.png" -filter Lanczos -resize "${inner}x${inner}" -unsharp 0x0.6+0.6+0.02 \) \
      -gravity center -composite -alpha off -depth 8 -strip "$out"
  fi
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
# Android adaptive icon: launchers show only the central ~79% of it, so at 0.86
# the wallet spans the whole visible icon; circle/squircle masks trim only its
# rounded corners and the clasp stays inside.
mark 192 0.86 "$BG" "$OUT/maskable-192.png"
mark 512 0.86 "$BG" "$OUT/maskable-512.png"
mark 180 0.98 "$BG" "$OUT/apple-touch-icon.png" # iOS home screen (iOS rounds the corners)
mark 150 0.90 "$BG" "$OUT/mstile-150.png"       # Windows tile
mark 16 1 none "$TMP/16.png"; mark 32 1 none "$OUT/favicon-32.png"; mark 48 1 none "$TMP/48.png"
magick "$TMP/16.png" "$OUT/favicon-32.png" "$TMP/48.png" "$OUT/favicon.ico"
cp "$OUT/favicon.ico" public/favicon.ico

# Android (Trusted Web Activity) launcher icons, same artwork as the web manifest.
RES=android/app/src/main/res
if [ -d "$RES" ]; then
  i=0; for dpi in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
    m=(1 1.5 2 3 4); f=${m[$i]}; i=$((i+1))
    mark "$(awk "BEGIN{print int(82*$f)}")" 0.86 "$BG" "$RES/mipmap-$dpi/ic_maskable.png"
    mark "$(awk "BEGIN{print int(48*$f)}")" 0.92 none "$RES/mipmap-$dpi/ic_launcher.png"
  done
  mark 512 0.98 "$BG" android/store_icon.png     # Play Store listing (Play rounds the corners)
fi
echo "Brand icons written to $OUT"
