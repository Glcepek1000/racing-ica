#!/bin/sh
# SOLSTICE GP — one-shot setup: serve the game locally.
# Usage: ./setup.sh  (then open http://localhost:8080)
set -e
cd "$(dirname "$0")"
node --version
node serve.ts
