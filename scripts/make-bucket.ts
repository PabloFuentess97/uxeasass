import 'dotenv/config';
import { S3Client, CreateBucketCommand, HeadBucketCommand } from '@aws-sdk/client-s3';

async function main() {
  const endpoint = process.env.S3_ENDPOINT ?? 'http://127.0.0.1:9000';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID ?? 'minio';
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY ?? '';
  const bucket = process.env.S3_BUCKET ?? 'wyweb-net';

  const client = new S3Client({
    endpoint,
    region: process.env.S3_REGION ?? 'us-east-1',
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
  });

  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    console.log(`bucket '${bucket}' ya existe`);
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
    console.log(`bucket '${bucket}' creado`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
