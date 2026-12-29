#!/usr/bin/env bash
# Junta quadros e som em MP4 (H.264 + AAC, volume em -14 LUFS). uso: finalizar.sh <pasta de quadros montados> <som.wav> <saída.mp4> [segundos]
set -euo pipefail
ffmpeg -hide_banner -loglevel error -y -framerate 24 -i "$1/%04d.jpg" -i "$2" -t "${4:-19.333}" \
  -vf "unsharp=5:5:0.35,format=yuv420p" -c:v libx264 -preset medium -crf 17 -profile:v high -r 24 -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -af "acompressor=threshold=-20dB:ratio=2.5:attack=8:release=160,loudnorm=I=-14:TP=-1.2:LRA=9,aresample=48000" -c:a aac -b:a 192k -movflags +faststart "$3"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration -of csv=p=0 "$3"
