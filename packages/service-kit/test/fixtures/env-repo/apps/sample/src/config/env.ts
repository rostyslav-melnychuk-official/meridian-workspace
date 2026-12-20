// Loaded by the env CLI through tsx, as a real service's env.ts is: a separate module instance.
import { z } from 'zod';
import { databaseEnv, defineServiceEnv, envVar } from '../../../../../../../src/env/index.js';

export const sampleEnv = defineServiceEnv('sample', {
  ...databaseEnv,
  SAMPLE_TOKEN: envVar(z.string().min(1), {
    description: 'Token for the sample API.',
    secret: true,
  }),
});
