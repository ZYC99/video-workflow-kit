#!/bin/zsh
set -eu
[[ $# -eq 1 && "$1" = /* ]] || { echo '请给出一个尚不存在的绝对目录路径。'; exit 2; }
kitroot="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$(dirname "$1")"
mkdir "$1" || exit 1
mkdir "$1"/{00_plan,01_rhino,02_exchange,03_frames,04_clips,05_audio,06_edit,07_exports,08_qc}
cp "$kitroot"/templates/{shots.csv,narration.srt,prompts.md} "$1/00_plan/"
echo "项目已建立  $1"
echo '00_plan 内为五镜头练习模板，制作前请替换文案。'
