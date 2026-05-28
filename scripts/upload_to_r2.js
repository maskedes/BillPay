#!/usr/bin/env node
/*
Upload a local file to Cloudflare R2 (S3-compatible).

Usage:
  npm install @aws-sdk/client-s3
  node scripts/upload_to_r2.js /path/to/end_video.mp4

Environment variables required:
  R2_ACCESS_KEY_ID
  R2_SECRET_ACCESS_KEY
  R2_ACCOUNT_ID      (optional if you provide R2_ENDPOINT)
  R2_BUCKET
  R2_ENDPOINT        (e.g. https://<account>.r2.cloudflarestorage.com) - recommended
  R2_KEY_PREFIX      (optional key prefix in the bucket, default: branding/)

On success the script prints the publicly addressable URL (constructed from endpoint/bucket/key).
*/

const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

async function main() {
  const filePath = process.argv[2] || path.join(process.cwd(), 'public', 'branding', 'end_video.mp4');
  if (!fs.existsSync(filePath)) {
    console.error('File not found:', filePath);
    process.exit(2);
  }

  const {
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
    R2_ENDPOINT: endpoint,
    R2_BUCKET: bucket,
    R2_KEY_PREFIX: prefix = 'branding/'
  } = process.env;

  if (!accessKeyId || !secretAccessKey || !endpoint || !bucket) {
    console.error('Missing required env vars. Set R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT, R2_BUCKET');
    process.exit(3);
  }

  const s3 = new S3Client({
    region: 'auto',
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: false,
  });

  const fileName = path.basename(filePath);
  const key = `${prefix.replace(/\/$/, '')}/${fileName}`;
  const body = fs.createReadStream(filePath);

  console.log('Uploading', filePath, 'to', `${bucket}/${key}`);

  try {
    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: 'video/mp4'
    }));

    const publicUrl = `${endpoint.replace(/\/$/, '')}/${bucket}/${encodeURIComponent(key)}`;
    console.log('Upload successful');
    console.log('Public URL (set this as BRANDING_VIDEO_URL):');
    console.log(publicUrl);
  } catch (err) {
    console.error('Upload failed:', err);
    process.exit(4);
  }
}

main();
