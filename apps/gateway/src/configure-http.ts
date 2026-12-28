import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { trace } from '@opentelemetry/api';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { GatewayConfig, type GatewayEnv } from './config/gateway.config.js';

/** REST under /api, probes outside it, X-Request-Id, and OpenAPI outside production. */
export function configureHttp(app: INestApplication, _env: GatewayEnv): void {
  const express = app as NestExpressApplication;
  express.disable('x-powered-by');
  // Only edge reaches the gateway (ADR-009), and edge sets X-Forwarded-For to the visitor's
  // address, taken from CF-Connecting-IP only when Traefik sent it (ADR-011). Trusting that one
  // hop makes req.ip the visitor, for logs and traces, instead of edge's container address.
  express.set('trust proxy', 1);
  app.setGlobalPrefix('api', { exclude: ['healthz', 'readyz'] });
  // Session and sign-in cookies (ADR-008). Unsigned: the session token is itself the secret.
  app.use(cookieParser());

  // The trace id is the correlation id (backend-architecture §7): the web app shows it in error
  // reports, and it finds the request in Grafana.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    const traceId = trace.getActiveSpan()?.spanContext().traceId;
    if (traceId) res.setHeader('X-Request-Id', traceId);
    next();
  });

  if (app.get(GatewayConfig).openApi.enabled) {
    const config = new DocumentBuilder()
      .setTitle('Meridian API')
      .setDescription('REST API of the Meridian gateway, used by the web app.')
      .setVersion('1')
      .build();
    const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));
    // UI at /api/docs, JSON at /api/docs-json.
    SwaggerModule.setup('api/docs', app, document);
  }
}
