import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MinioService } from '../minio/minio.service';
import { HealthCheckResponse } from '@learnbridge/shared';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly minio: MinioService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Health check — reports status of all services' })
  async check(): Promise<HealthCheckResponse> {
    const [db, redisOk, minioOk] = await Promise.all([
      this.prisma.isConnected(),
      this.redis.isConnected(),
      this.minio.isConnected(),
    ]);

    const allOk = db && redisOk && minioOk;

    return {
      status: allOk ? 'ok' : 'error',
      services: {
        db: db ? 'connected' : 'disconnected',
        redis: redisOk ? 'connected' : 'disconnected',
        minio: minioOk ? 'connected' : 'disconnected',
      },
    };
  }
}
