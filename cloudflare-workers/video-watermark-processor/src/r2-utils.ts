/**
 * R2 Utility functions for the video watermark processor
 * Handles downloading and uploading files from/to Cloudflare R2
 */

import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';

export interface R2Config {
  R2_ENDPOINT: string;
  R2_ACCESS_KEY_ID: string;
  R2_SECRET_ACCESS_KEY: string;
  R2_BUCKET_NAME: string;
  R2_PUBLIC_DOMAIN: string;
}

/**
 * Create an S3 client configured for Cloudflare R2
 */
export function getR2Client(env: R2Config): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: env.R2_ENDPOINT,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
}

/**
 * Download a file from R2 bucket
 */
export async function downloadFromR2(
  client: S3Client,
  bucket: string,
  key: string
): Promise<ArrayBuffer> {
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
  });

  const response = await client.send(command);
  if (!response.Body) {
    throw new Error(`No body in response for key: ${key}`);
  }

  return response.Body.transformToByteArray();
}

/**
 * Upload a file to R2 bucket
 */
export async function uploadToR2(
  client: S3Client,
  bucket: string,
  key: string,
  data: ArrayBuffer | Uint8Array | Buffer,
  contentType: string = 'video/mp4'
): Promise<void> {
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: data,
    ContentType: contentType,
  });

  await client.send(command);
}
