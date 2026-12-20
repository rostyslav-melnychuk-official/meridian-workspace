// Entry point for a service's `src/instrumentation.ts`. Must not import Nest or anything it
// instruments: it is loaded with `node --import` before the app.
export { startTelemetry } from './start-telemetry.js';
