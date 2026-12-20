import 'reflect-metadata';
import { bootstrapService } from '@meridian/service-kit';
import { AppModule } from './app.module.js';
import { identityEnv } from './config/env.js';
import { identityGrpcOptions } from './grpc-options.js';

await bootstrapService(identityEnv, {
  appModule: (env) => AppModule.forRoot(env),
  configure: (app, env) => {
    app.connectMicroservice(identityGrpcOptions(env.GRPC_PORT), { inheritAppConfig: true });
  },
});
