#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:$HOME/.local/bin:$PATH"
if ! command -v uv >/dev/null; then
  echo '需要 uv。请先安装 Homebrew，再运行 brew install uv node@24 ffmpeg。' >&2
  exit 1
fi
if [[ "${1:-plan}" == install ]]; then
  /usr/bin/shasum -a 256 --quiet -c SHA256SUMS || { echo '文件校验失败，请重新解压原包。'; exit 2; }
fi
py="$(uv python find 3.12 2>/dev/null)" || { echo '请先运行 uv python install 3.12'; exit 1; }
exec "$py" -B scripts/manage.py "$@"
