#!/bin/zsh
# Convert consecutive PNG frames starting at 0001. No source files are changed.
set -eu
if [[ $# -ne 3 ]]; then
  echo '用法  zsh scripts/frames.sh 帧目录 预期帧数 输出.mp4'; exit 2
fi
[[ "$2" == <-> && "$2" -gt 0 && ! -e "$3" ]] || { echo '帧数不正确或目标已存在'; exit 2; }
for ((i=1; i<=$2; i++)); do
  f=$(printf '%s/%04d.png' "$1" "$i")
  [[ -s "$f" ]] || { echo "缺帧 $f"; exit 1; }
done
ffmpeg -loglevel error -n -xerror -framerate 30 -start_number 1 -i "$1/%04d.png" -frames:v "$2" -an -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart "$3"
ffprobe -v error -show_entries stream=width,height,nb_frames,r_frame_rate,duration -of compact "$3"
