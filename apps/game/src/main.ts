import 'reflect-metadata';
import { bootstrapService } from '@meridian/service-kit';
import { AppModule } from './app.module.js';
import { gameEnv } from './config/env.js';
import { gameGrpcOptions } from './grpc-options.js';

await bootstrapService(gameEnv, {
  appModule: (env) => AppModule.forRoot(env),
  configure: (app, env) => {
    app.connectMicroservice(gameGrpcOptions(env.GRPC_PORT), { inheritAppConfig: true });
  },
});
