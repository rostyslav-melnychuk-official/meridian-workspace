import { sheetRepositoryContract } from '../__contracts__/sheet-repository.contract.js';
import { InMemorySheetRepository } from './in-memory-sheet.repository.js';

sheetRepositoryContract(() => {
  const repo = new InMemorySheetRepository();
  return Promise.resolve({
    repo,
    changesOf: (sheetId) => Promise.resolve(repo.changes.filter((c) => c.sheetId === sheetId)),
  });
});
