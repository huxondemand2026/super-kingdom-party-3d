#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$(readlink -f "$0")")"

echo "===================================="
echo "       SANTA RUN 300 - KALI"
echo "===================================="

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required. Install it with: sudo apt install python3"
  exit 1
fi

MP_PID=""
cleanup() {
  if [[ -n "$MP_PID" ]]; then kill "$MP_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM

if command -v node >/dev/null 2>&1 && [[ -d node_modules/ws ]]; then
  echo "Starting optional WebSocket relay on port 3001..."
  node server.js &
  MP_PID=$!
  sleep 1
else
  echo "Local AI tournaments work without Node.js."
  echo "For real-time peer position sharing, install Node.js, run 'npm install', then launch this script again."
fi

echo
echo "Starting the local website on a free port..."
echo "Keep this terminal open while playing. Press Ctrl+C to stop."
python3 start_game.py
