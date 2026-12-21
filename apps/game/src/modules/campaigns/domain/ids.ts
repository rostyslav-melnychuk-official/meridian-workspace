const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether `value` can be an id (a UUID). Anything else can't name a campaign or a user. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
