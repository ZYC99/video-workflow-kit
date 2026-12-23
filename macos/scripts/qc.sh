#!/bin/zsh
set -eu
[[ $# -eq 1 && -f "$1" ]] || { echo '用法  zsh scripts/qc.sh 成片.mp4';exit 2; }
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,nb_frames,width,height,r_frame_rate,sample_rate -of compact "$1"
ffmpeg -nostdin -v error -xerror -i "$1" -map 0:v:0 -map 0:a:0 -f null -
ffmpeg -nostdin -hide_banner -i "$1" -vn -af volumedetect -f null - 2>&1 | grep -E 'mean_volume|max_volume'
echo '已检查首条视频与音频流可解码。请另核对字幕、实际声音、口播与画面同步。'
