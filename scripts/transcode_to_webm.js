#!/usr/bin/env node
/**
 * Transcode a video to WebM using ffmpeg and optionally upload to R2 using upload_to_r2.js
 *
 * Usage:
 *   node scripts/transcode_to_webm.js /path/to/input.mp4 [--output /path/to/output.webm] [--upload]
 *
 * Requirements:
 *   - `ffmpeg` must be installed and available on PATH
 *   - To use `--upload`, ensure the environment variables required by `scripts/upload_to_r2.js` are set
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const argv = process.argv.slice(2);
if (argv.length === 0) {
  console.log('Usage: node scripts/transcode_to_webm.js input.mp4 [--output output.webm] [--upload]');
  process.exit(1);
}

let input = argv[0];
let output = null;
let upload = false;

for (let i = 1; i < argv.length; i++) {
  if (argv[i] === '--output' && argv[i+1]) { output = argv[i+1]; i++; }
  else if (argv[i] === '--upload') upload = true;
}

if (!output) {
  const dir = path.dirname(input);
  const base = path.basename(input, path.extname(input));
  output = path.join(dir, base + '.webm');
}

if (!fs.existsSync(input)) {
  console.error('Input file not found:', input);
  process.exit(2);
}

const ff = spawn('ffmpeg', ['-y', '-i', input, '-c:v', 'libvpx', '-crf', '10', '-b:v', '1M', '-c:a', 'libvorbis', output], { stdio: 'inherit' });

ff.on('close', (code) => {
  if (code !== 0) {
    console.error('ffmpeg exited with code', code);
    process.exit(code);
  }
  console.log('Transcode complete:', output);
  if (upload) {
    console.log('Uploading webm to R2 using scripts/upload_to_r2.js');
    const uploader = spawn('node', [path.join(__dirname, 'upload_to_r2.js'), output], { stdio: 'inherit' });
    uploader.on('close', (c2) => process.exit(c2));
  }
});
