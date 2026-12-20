/** The running SDK, if any, so shutdown can flush it. Shared by `startTelemetry` and `bootstrapService`. */
interface RunningTelemetry {
  shutdown(): Promise<void>;
}

let running: RunningTelemetry | undefined;

export function setRunningTelemetry(telemetry: RunningTelemetry): void {
  running = telemetry;
}

/** Flushes and stops telemetry. Safe to call when it never started. */
export async function shutdownTelemetry(): Promise<void> {
  const telemetry = running;
  running = undefined;
  await telemetry?.shutdown();
}
