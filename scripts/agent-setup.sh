#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REQUIRED_NODE="$(tr -d '[:space:]' < "$ROOT_DIR/.nvmrc")"
REQUIRED_MAJOR="${REQUIRED_NODE%%.*}"

if [ -x "$HOME/.local/node24/node" ]; then
  export PATH="$HOME/.local/node24:$PATH"
fi

need_node=0
if ! command -v node >/dev/null 2>&1; then
  need_node=1
else
  CURRENT_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$CURRENT_MAJOR" -lt "$REQUIRED_MAJOR" ]; then
    need_node=1
  fi
fi

if [ "$need_node" -eq 1 ]; then
  NVM_SH="${NVM_DIR:-/opt/nvm}/nvm.sh"
  [ -s "$NVM_SH" ] || NVM_SH="$HOME/.nvm/nvm.sh"
  if [ -s "$NVM_SH" ]; then
    # nvm.sh is not strict-mode safe.
    set +eu
    # shellcheck disable=SC1090
    . "$NVM_SH"
    nvm use "$REQUIRED_NODE" >/dev/null 2>&1 || nvm install "$REQUIRED_NODE"
    NODE_BIN="$(dirname "$(nvm which "$REQUIRED_NODE")")"
    set -eu

    if [ -x "$NODE_BIN/node" ]; then
      export PATH="$NODE_BIN:$PATH"
      PATH_LINE="export PATH=\"$NODE_BIN:\$PATH\""
      touch "$HOME/.bashrc"
      grep -qxF "$PATH_LINE" "$HOME/.bashrc" || echo "$PATH_LINE" >> "$HOME/.bashrc"
    fi
  fi
fi

cd "$ROOT_DIR"
npm ci --no-audit --no-fund
