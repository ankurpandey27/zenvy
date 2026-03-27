import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export interface MatchExpiryJob {
  matchId: string;
  dueAt: string;
}

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly connection: Redis;

  constructor(private readonly configService: ConfigService) {
    this.connection = new Redis({
      host: this.configService.get<string>('REDIS_HOST', '127.0.0.1'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      password: this.configService.get<string>('REDIS_PASSWORD') || undefined,
      maxRetriesPerRequest: null,
    });

    this.connection.on('error', (error) => {
      this.logger.error(`Redis queue error: ${error.message}`);
    });
  }

  async enqueueMatchExpiry(
    payload: MatchExpiryJob,
    delayMs: number,
  ): Promise<void> {
    const executeAt = Date.now() + Math.max(0, delayMs);
    await this.connection.zadd(
      'queue:match-expiry',
      executeAt,
      JSON.stringify(payload),
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.connection.quit();
  }
}
