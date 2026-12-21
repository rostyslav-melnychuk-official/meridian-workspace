/**
 * Query-key prefixes shared by features. Everything cached about one campaign starts with
 * `campaignScope(id)`: the campaign itself and its sheets. Invalidating the campaign (a player
 * was removed) refreshes its sheet list too, and both features read the campaign from one entry.
 */
export const campaignScope = (campaignId: string) => ['campaigns', 'detail', campaignId] as const;
