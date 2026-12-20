import { tokenGeneratorContract } from '../__contracts__/token-generator.contract.js';
import { SequentialTokenGenerator } from './sequential-token.generator.js';

tokenGeneratorContract(() => new SequentialTokenGenerator());
