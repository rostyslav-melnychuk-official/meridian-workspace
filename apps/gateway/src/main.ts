import 'reflect-metadata';
import { bootstrapService } from '@meridian/service-kit';
import { AppModule } from './app.module.js';
import { configureHttp } from './configure-http.js';
import { gatewayEnv } from './config/env.js';

await bootstrapService(gatewayEnv, {
  appModule: (env) => AppModule.forRoot(env),
  configure: configureHttp,
});
