// Loaded with `node --import` before main.ts, so OpenTelemetry hooks are in place before Nest,
// gRPC and pg are imported (ADR-010). Imports only the kit's env and telemetry entry points.
import { startTelemetry } from '@meridian/service-kit/telemetry';
import { identityEnv } from './config/env.js';

startTelemetry(identityEnv);
