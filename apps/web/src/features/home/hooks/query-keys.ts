export const homeKeys = {
  all: ['home'] as const,
  ping: () => [...homeKeys.all, 'ping'] as const,
};
