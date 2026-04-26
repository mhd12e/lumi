import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { MinioService } from '../minio/minio.service';
import { Readable } from 'stream';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket = process.env.MINIO_BUCKET || 'learnbridge';

  constructor(private readonly minio: MinioService) {}

  async onModuleInit() {
    const client = this.minio.getClient();
    try {
      const exists = await client.bucketExists(this.bucket);
      if (!exists) {
        await client.makeBucket(this.bucket);
        this.logger.log(`Created bucket: ${this.bucket}`);
      }
    } catch (err) {
      this.logger.warn(`Could not initialize bucket: ${err}`);
    }
  }

  async upload(key: string, buffer: Buffer, contentType: string): Promise<string> {
    const client = this.minio.getClient();
    await client.putObject(this.bucket, key, buffer, buffer.length, {
      'Content-Type': contentType,
    });
    return key;
  }

  async uploadStream(key: string, stream: Readable, contentType: string, size?: number): Promise<string> {
    const client = this.minio.getClient();
    await client.putObject(this.bucket, key, stream, size, {
      'Content-Type': contentType,
    });
    return key;
  }

  async getSignedUrl(key: string, expirySeconds = 3600): Promise<string> {
    const client = this.minio.getClient();
    return client.presignedGetObject(this.bucket, key, expirySeconds);
  }

  async getBuffer(key: string): Promise<Buffer> {
    const client = this.minio.getClient();
    const stream = await client.getObject(this.bucket, key);
    const chunks: Buffer[] = [];
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }

  async delete(key: string): Promise<void> {
    const client = this.minio.getClient();
    await client.removeObject(this.bucket, key);
  }
}
