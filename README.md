# LinguaTag — On-Device Music Language Classifier & ID3 Tagger (macOS)

LinguaTag recursively scans a directory of music files (`.mp3`, `.m4a`, `.flac`, `.wav`, `.ogg`, `.aac`), classifies sung vocals on-device across all 99 Whisper languages plus Mexican using quantized Whisper ONNX or Meta MMS-LID (`@huggingface/transformers`), and writes standard language tags directly to disk while preserving existing metadata and album artwork.

## Requirements (macOS)

- Node.js 18+ (`brew install node`)
- Optional: `ffmpeg` (`brew install ffmpeg`) for tagging `.m4a`, `.flac`, `.ogg`, and `.aac` files losslessly. (`.mp3` and `.wav` tag natively in pure JavaScript; macOS `/usr/bin/afconvert` handles decoding for `.mp3`, `.m4a`, `.aac`, and `.wav`.)

## Setup

```bash
npm install
```

## Option 1: Run the macOS CLI Directly on Your Music Library

```bash
# Preview classifications without modifying files
node scripts/linguatag-macos.mjs ~/Music --dry-run

# Classify & tag all tracks in-place (60-second vocal sample window)
node scripts/linguatag-macos.mjs ~/Music

# Tag ONLY specific languages (comma-separated or repeated flags)
node scripts/linguatag-macos.mjs ~/Music --only-languages tamil,telugu,hindi
node scripts/linguatag-macos.mjs ~/Music --only-language english --only-language spanish

# Use Meta MMS-LID 126 (best anti-false-positive acoustic language classifier)
node scripts/linguatag-macos.mjs ~/Music --model Xenova/mms-lid-126 --backup

# Or use Whisper Large-v3 Turbo (strongest Whisper encoder + vocal excerpts)
node scripts/linguatag-macos.mjs ~/Music --model onnx-community/whisper-large-v3-turbo --report audit.csv
```

## Option 2: Run the Web UI Locally on macOS

```bash
npm run dev
```

Open `http://localhost:3000` in Chrome, Edge, or Arc on macOS to use direct File System Access disk writing.
