import { sheetRepositoryContract } from '../__contracts__/sheet-repository.contract.js';
import { InMemorySheetRepository } from './in-memory-sheet.repository.js';

sheetRepositoryContract(() => Promise.resolve(new InMemorySheetRepository()));
