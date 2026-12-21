-- Retire character.sheet.* (add-character-sheets, ADR-019, ADR-020). Sheet rules became campaign
-- relationships checked by game, so the four permissions left the catalogue with no replacement.
-- A permission is never removed while granted: its stored grants go in the same deploy.
DELETE FROM "user_permission"
WHERE "permission" IN (
  'character.sheet.create',
  'character.sheet.assign',
  'character.sheet.update',
  'character.sheet.delete'
);
