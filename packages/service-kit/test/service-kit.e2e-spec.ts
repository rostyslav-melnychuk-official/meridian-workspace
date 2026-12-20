import 'reflect-metadata';
import type { Server } from 'node:http';
import { PassThrough } from 'node:stream';
import { Controller, Get, Injectable, Logger, Module, type INestApplication } from '@nestjs/common';
import { context, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { TracerProvider } from '@opentelemetry/sdk-trace';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  Clock,
  createServiceApp,
  databaseEnv,
  defineServiceEnv,
  envVar,
  IdGenerator,
  loadEnv,
  loadEnvOrExit,
  ReadinessCheck,
} from '../src/index.js';
import { HealthService } from '../src/health/health.service.js';

// A minimal service built the way real ones are: its own env, config class and module.
const sampleEnv = defineServiceEnv('sample', {
  ...databaseEnv,
  SAMPLE_GREETING: envVar(z.string().default('hello'), { description: 'What /hello says.' }),
});

class SampleConfig {
  constructor(readonly greeting: string) {}
}

@Injectable()
class FakeDatabaseCheck extends ReadinessCheck {
  readonly name = 'postgres';
  up = true;

  check(): Promise<void> {
    return this.up
      ? Promise.resolve()
      : Promise.reject(new Error('connect ECONNREFUSED postgresql://secret@db'));
  }
}

@Controller()
class HelloController {
  private readonly logger = new Logger(HelloController.name);

  constructor(
    private readonly config: SampleConfig,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  @Get('hello')
  hello() {
    return trace.getTracer('sample').startActiveSpan('hello', (span) => {
      this.logger.log({ sampleId: 'abc' }, 'saying hello');
      span.end();
      return { greeting: this.config.greeting, at: this.clock.now(), id: this.ids.next() };
    });
  }
}

@Module({})
class SampleModule {
  static forRoot(env: { SAMPLE_GREETING: string }) {
    return {
      module: SampleModule,
      controllers: [HelloController],
      providers: [
        { provide: SampleConfig, useValue: new SampleConfig(env.SAMPLE_GREETING) },
        FakeDatabaseCheck,
      ],
    };
  }
}

const validEnv = {
  DATABASE_URL: 'postgresql://sample:s3cr3t@postgres:5432/sample',
  OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel-lgtm:4318',
  SAMPLE_GREETING: 'hi there',
};

let app: INestApplication;
let logLines: Record<string, unknown>[];
const server = () => app.getHttpServer() as Server;

beforeAll(() => {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  trace.setGlobalTracerProvider(new TracerProvider());
});

afterAll(() => {
  trace.disable();
  context.disable();
});

beforeEach(async () => {
  logLines = [];
  const logStream = new PassThrough();
  logStream.on('data', (chunk: Buffer) => {
    for (const line of chunk.toString().split('\n').filter(Boolean)) {
      logLines.push(JSON.parse(line) as Record<string, unknown>);
    }
  });
  app = await createServiceApp(sampleEnv, loadEnv(sampleEnv, validEnv), {
    appModule: (env) => SampleModule.forRoot(env),
    logStream,
  });
  await app.init();
});

afterEach(async () => {
  await app.close();
});

describe('a service built with the kit', () => {
  it('passes typed config from env to the service module', async () => {
    const res = await request(server()).get('/hello').expect(200);

    expect(res.body).toMatchObject({ greeting: 'hi there' });
    expect(z.uuidv7().safeParse((res.body as { id: string }).id).success).toBe(true);
  });

  it('answers /healthz without checking dependencies', async () => {
    app.get(FakeDatabaseCheck).up = false;

    await request(server()).get('/healthz').expect(200, { status: 'ok' });
  });

  it('answers /readyz with 200 when every readiness check passes', async () => {
    await request(server())
      .get('/readyz')
      .expect(200, { ready: true, checks: [{ name: 'postgres', status: 'up' }] });
  });

  it('answers /readyz with 503 when a check fails, without the error details', async () => {
    app.get(FakeDatabaseCheck).up = false;

    const res = await request(server()).get('/readyz').expect(503);

    expect(res.body).toEqual({ ready: false, checks: [{ name: 'postgres', status: 'down' }] });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });

  it('answers /readyz with 503 once shutdown has started', async () => {
    app.get(HealthService).beforeApplicationShutdown();

    await request(server()).get('/readyz').expect(503);
  });

  it('writes JSON logs with the service name and the active trace and span ids', async () => {
    await request(server()).get('/hello').expect(200);

    const line = logLines.find((l) => l.msg === 'saying hello');
    expect(line).toMatchObject({
      level: 'info',
      service: 'sample',
      context: 'HelloController',
      sampleId: 'abc',
      trace_id: expect.stringMatching(/^[0-9a-f]{32}$/) as unknown,
      span_id: expect.stringMatching(/^[0-9a-f]{16}$/) as unknown,
    });
  });

  it('logs requests with credentials redacted, and does not log probes', async () => {
    await request(server())
      .get('/hello')
      .set('Authorization', 'Bearer token-123')
      .set('Cookie', 'meridian_session=session-456');
    await request(server()).get('/healthz');

    const requestLogs = logLines.filter((l) => l.msg === 'request completed');
    expect(requestLogs).toHaveLength(1);
    expect(JSON.stringify(requestLogs)).not.toMatch(/token-123|session-456/);
  });
});

describe('starting with an invalid environment', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('logs one fatal line naming the problems and exits with code 1', () => {
    vi.stubEnv('DATABASE_URL', 'not-a-url-s3cr3t');
    vi.stubEnv('OTEL_EXPORTER_OTLP_ENDPOINT', '');
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit');
    });
    const stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    expect(() => loadEnvOrExit(sampleEnv)).toThrow('exit');

    expect(exit).toHaveBeenCalledWith(1);
    const output = stdout.mock.calls.map(([chunk]) => String(chunk)).join('');
    const line = JSON.parse(output) as { msg: string; level: string };
    expect(line.level).toBe('fatal');
    expect(line.msg).toBe('invalid environment: DATABASE_URL, OTEL_EXPORTER_OTLP_ENDPOINT');
    expect(output).not.toContain('s3cr3t');
  });
});
