/**
 * A dependency the service needs before it can take traffic (database, Kafka). Extend it and
 * register the class as a provider in any module: `/readyz` discovers every instance, no wiring.
 */
export abstract class ReadinessCheck {
  /** Short name shown in the `/readyz` response, e.g. `postgres`. */
  abstract readonly name: string;
  /** Resolves when ready; throws (or rejects) when not. */
  abstract check(): Promise<void>;
}
