import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import {
  finishServiceApp,
  serviceRootModule,
  type ServiceAppOptions,
} from '../bootstrap/bootstrap-service.js';
import type { EnvValues, ServiceEnv } from '../env/define-service-env.js';

export interface TestServiceAppOptions<E extends ServiceEnv> extends ServiceAppOptions<E> {
  /**
   * Swaps providers before the app is built, e.g. a port for its in-memory adapter:
   * `(m) => m.overrideProvider(PingRepository).useValue(fake)`.
   */
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
}

/**
 * `createServiceApp` for entry-point tests (`test/*.e2e-spec.ts`): the same kit and wiring as
 * production, with chosen providers replaced by fakes. Doesn't listen; call `app.init()` or
 * `app.startAllMicroservices()` as the test needs.
 */
export async function createTestServiceApp<E extends ServiceEnv>(
  serviceEnv: E,
  env: EnvValues<E>,
  options: TestServiceAppOptions<E>,
): Promise<INestApplication> {
  const builder = Test.createTestingModule({
    imports: [serviceRootModule(serviceEnv, env, options)],
  });
  const moduleRef = await (options.override?.(builder) ?? builder).compile();
  return finishServiceApp(moduleRef.createNestApplication({ bufferLogs: true }), env, options);
}
