import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { ReadinessCheck } from './readiness-check.js';

export const READINESS_CHECK_TIMEOUT_MS = 2000;

export interface ReadinessReport {
  ready: boolean;
  checks: { name: string; status: 'up' | 'down' }[];
}

@Injectable()
export class HealthService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(HealthService.name);
  private checks: ReadinessCheck[] = [];
  private shuttingDown = false;

  constructor(private readonly discovery: DiscoveryService) {}

  onApplicationBootstrap(): void {
    this.checks = this.discovery
      .getProviders()
      .map((wrapper) => wrapper.instance as unknown)
      .filter((instance): instance is ReadinessCheck => instance instanceof ReadinessCheck);
  }

  /** Stop taking traffic as soon as shutdown starts, before connections close (ADR-013). */
  beforeApplicationShutdown(): void {
    this.shuttingDown = true;
  }

  async readiness(): Promise<ReadinessReport> {
    if (this.shuttingDown) return { ready: false, checks: [] };
    const checks = await Promise.all(
      this.checks.map(async (check) => {
        try {
          await withTimeout(check.check(), READINESS_CHECK_TIMEOUT_MS);
          return { name: check.name, status: 'up' as const };
        } catch (err) {
          // Details stay in the log; the probe response only says which check failed.
          this.logger.warn({ err, check: check.name }, 'readiness check failed');
          return { name: check.name, status: 'down' as const };
        }
      }),
    );
    return { ready: checks.every((c) => c.status === 'up'), checks };
  }
}

async function withTimeout(promise: Promise<void>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`timed out after ${ms} ms`));
    }, ms);
  });
  try {
    await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
