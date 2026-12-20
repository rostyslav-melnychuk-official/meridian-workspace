/** Where a sign-in lands when no safe return path was given. */
export const DEFAULT_RETURN_TO = '/';

const MAX_LENGTH = 2048;

/**
 * Only a path inside the app is a valid place to return to after signing in (authentication
 * spec: Return to the requested page). Anything else, such as `https://evil.example/`,
 * `//evil.example/` or `/\evil.example`, falls back to the start page: browsers read the last
 * two as links to another site.
 */
export function safeReturnTo(raw: string | undefined | null): string {
  if (!raw || raw.length > MAX_LENGTH) return DEFAULT_RETURN_TO;
  if (!raw.startsWith('/')) return DEFAULT_RETURN_TO;
  if (raw.startsWith('//') || raw.startsWith('/\\')) return DEFAULT_RETURN_TO;
  // Control characters (tabs, newlines) are stripped by browsers and can turn "/\t/x" into "//x".
  for (let i = 0; i < raw.length; i += 1) {
    if (isUnsafeCode(raw.charCodeAt(i))) return DEFAULT_RETURN_TO;
  }
  return raw;
}

/** Control characters, DEL and the backslash. */
function isUnsafeCode(code: number): boolean {
  return code < 0x20 || code === 0x7f || code === 0x5c;
}
