#!/bin/bash
# Makes the front page's film and stills from the film in 21st.dev's "Prisma Hero": bash scripts/landing-film.sh <original.mp4>
# The camera never moves, so its last 2.25 seconds melt into its first: only cloud and light change, and the loop has no jump.
set -e
from=$1; site="$(dirname "$0")/../public/landing"; out="$site/.new"; mkdir -p "$out"
loop="[0:v]fps=24,split[a][b];[a]trim=start_frame=54,setpts=PTS-STARTPTS[late];[b]trim=end_frame=54,setpts=PTS-STARTPTS[early];[late][early]xfade=fade:duration=2.25:offset=5.5417"
make() { # name, crop, quality
  ffmpeg -v error -y -threads 4 -i "$from" -filter_complex "$loop,$2,format=yuv420p[v]" -map "[v]" -an -c:v libx264 -preset slow -crf "$3" -profile:v high -threads 4 -g 187 -movflags +faststart "$out/film-$1.mp4"
  ffmpeg -v error -y -i "$out/film-$1.mp4" -frames:v 1 "$out/still-$1.png"
}
make wide "scale=1920:-2" 19
make tall "crop=806:1076" 20
python3 - "$out" <<'P'
import sys, pathlib
from PIL import Image
for p in pathlib.Path(sys.argv[1]).glob("still-*.png"):
    i = Image.open(p).convert("RGB"); i.save(p.with_suffix(".avif"), quality=62, speed=4); i.save(p.with_suffix(".jpg"), quality=80, optimize=True, progressive=True); p.unlink()
P
mv "$out"/* "$site"/; rmdir "$out"; ls -l "$site"  # only a finished set reaches the site
