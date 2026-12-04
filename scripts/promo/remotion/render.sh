#!/usr/bin/env bash
# The promo, edited in Remotion over a clean take of real play.
#
#   scripts/promo/remotion/render.sh <take dir> <out.mp4>
#
# Record the take first (needs the dev server: npx vite --port 5199):
#   ONLY=title,daily,boards,race,death,horde,night,story,heroes,wardrobe,isle,end \
#     CLEAN=1 node scripts/tiktok/showcase.mjs wide <take dir>
set -euo pipefail
cd "$(dirname "$0")/../../.."
TAKE=$(realpath "$1"); OUT=$2
HERE=scripts/promo/remotion
[ -d $HERE/node_modules ] || (cd $HERE && npm install --no-audit --no-fund)
node $HERE/prep.mjs "$TAKE"
ln -sfn "$PWD/$HERE/fonts" "$TAKE/fonts"
SHELL_BIN=$(ls /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | head -1 || true)
(cd $HERE && npx remotion render src/index.ts Promo "$TAKE/silent.mp4" --public-dir="$TAKE" --codec=h264 --crf=16 --concurrency=4 \
  ${SHELL_BIN:+--browser-executable=$SHELL_BIN} --log=error)
ffmpeg -y -v error -i "$TAKE/silent.mp4" -i "$TAKE/mix.m4a" -map 0:v -map 1:a -c:v copy -c:a copy -shortest -movflags +faststart "$OUT"
echo "wrote $OUT"
