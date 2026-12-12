#!/usr/bin/env bash
# Comprime un video de ejecución para IMA: MP4 H.264 (lo reproduce cualquier celular), 540 px en el lado corto,
# 30 fps, CRF 28, "faststart" (parte a reproducirse antes de bajar entero). Sin audio si el original no tiene voz.
# Saca también una portada .jpg liviana (lo único que se baja antes de tocar ▶).
# Uso: comprimir.sh ORIGINAL.mp4 nombre-archivo [segundo-portada] [inicio] [fin]
set -euo pipefail
in="$1"; out="$2"; pos="${3:-1}"; ss="${4:-}"; to="${5:-}"
dir="$(cd "$(dirname "$0")/../.." && pwd)/videos"; mkdir -p "$dir"
trim=(); [ -n "$ss" ] && trim+=(-ss "$ss"); [ -n "$to" ] && trim+=(-to "$to")
# ¿Tiene voz? (volumen medio sobre -45 dB) → AAC mono 64 kbps; si no, sin pista de audio
aud=(-an)
# Sin audio si se pide (SIN_AUDIO=1): en los videos de ejecución grabados desde el suelo solo se oye la música del gimnasio
if [ -z "${SIN_AUDIO:-}" ]; then
if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$in" | grep -q .; then
  mv=$(ffmpeg -hide_banner -nostats "${trim[@]}" -i "$in" -vn -af volumedetect -f null - 2>&1 | sed -n 's/.*mean_volume: \(-\?[0-9.]*\) dB/\1/p' | head -1)
  awk -v m="${mv:--99}" 'BEGIN{exit !(m > -45)}' && aud=(-c:a aac -b:a 64k -ac 1)
  fi
fi
ffmpeg -hide_banner -loglevel error -y "${trim[@]}" -i "$in" \
  -vf "scale='if(gt(iw,ih),-2,540)':'if(gt(iw,ih),540,-2)',fps=30,format=yuv420p" \
  -c:v libx264 -preset veryfast -crf 28 -profile:v high -level 4.0 -movflags +faststart \
  "${aud[@]}" -map_metadata -1 "$dir/$out.mp4"
ffmpeg -hide_banner -loglevel error -y -ss "$pos" -i "$dir/$out.mp4" -frames:v 1 -vf "scale=360:-2" -q:v 6 "$dir/$out.jpg"
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$dir/$out.mp4")
printf '%s\t%s KB\t%.0f s\n' "$out.mp4" "$(( $(stat -c%s "$dir/$out.mp4") / 1024 ))" "$d"
