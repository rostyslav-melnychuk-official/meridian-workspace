import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The only hand-written file in this package. Everything under src/generated comes from proto/.

/**
 * Directory holding a copy of proto/ (`meridian/...`), shipped with the package. Nest's gRPC
 * transport loads `.proto` files at runtime, and imports between them resolve from here.
 */
export const protoRoot: string = fileURLToPath(new URL('./proto/', import.meta.url));

/** Absolute path of a contract file, e.g. `protoFile('meridian/identity/v1/identity_service.proto')`. */
export function protoFile(path: `meridian/${string}.proto`): string {
  return join(protoRoot, path);
}
