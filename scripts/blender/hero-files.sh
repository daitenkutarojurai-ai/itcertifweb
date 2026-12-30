#!/usr/bin/env bash
# The frames of hero-dominoes.py -> the film and the still picture of the homepage.
#   scripts/blender/hero-files.sh <folder with wide/ and tall/>      (ONLY=wide for one of them)
set -euo pipefail
in="$1"; out="$(cd "$(dirname "$0")/../.." && pwd)/src/assets/hero"; mkdir -p "$out"
# hqdn3d takes the grain out of the shadows, colorbalance evens the blue background, night.cube turns that
# blue into the charcoal of the pages and the coral domino into yellow, and a little noise keeps the smooth
# background free of stripes.
look="hqdn3d=3:2:4:3,colorbalance=rs=-.09:gs=-.005:rm=-.02,format=gbrp,lut3d=$(cd "$(dirname "$0")" && pwd)/night.cube,noise=alls=3:allf=t"
for s in ${ONLY:-wide tall}; do
  ffmpeg -loglevel error -y -framerate 30 -i "$in/$s/%03d.png" -an \
    -vf "$look,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
    -c:v libx264 -preset medium -crf 20 -x264-params aq-mode=3 -movflags +faststart "$out/dominoes-$s.mp4"
  ffmpeg -loglevel error -y -i "$in/$s/001.png" -vf "$look" -c:v libwebp -quality 90 "$out/dominoes-$s.webp"
done
ls -la "$out"
