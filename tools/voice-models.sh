#!/usr/bin/env bash
# Fetch weights for offline rendering only. Run from the project root.
set -eu
: "${VOICE_MODELS:?Set VOICE_MODELS to a cache directory outside the project}"
mkdir -p "$VOICE_MODELS/model/onnx"
release=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
repo=https://huggingface.co/onnx-community/chatterbox-ONNX/resolve/3cab09af388d3f02bba43443fce88c1f4525ac43
while read -r digest file; do
  case "$file" in
    kokoro.onnx) url="$release/kokoro-v1.0.int8.onnx" ;;
    voices.bin) url="$release/voices-v1.0.bin" ;;
    model/*) url="$repo/${file#model/}" ;;
  esac
  dest="$VOICE_MODELS/$file"
  if ! echo "$digest  $dest" | sha256sum --check --status 2>/dev/null; then
    curl --fail --location --retry 3 "$url" -o "$dest.part"
    echo "$digest  $dest.part" | sha256sum --check
    mv "$dest.part" "$dest"
  fi
done < tools/voices.sha256
