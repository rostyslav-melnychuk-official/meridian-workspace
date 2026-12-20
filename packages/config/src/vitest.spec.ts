import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { Clock, Repository } from './vitest.spec-fixtures.js';

const Injectable = (): ClassDecorator => () => undefined;
const Inject =
  (_token: string): ParameterDecorator =>
  () =>
    undefined;

interface Settings {
  name: string;
}

@Injectable()
class UseCase {
  constructor(
    readonly clock: Clock,
    readonly repository: Repository,
    @Inject('SETTINGS') readonly settings: Settings,
  ) {}
}

describe('vitest preset', () => {
  it('emits decorator metadata so Nest can resolve constructor dependencies', () => {
    expect(Reflect.getMetadata('design:paramtypes', UseCase)).toEqual([Clock, Repository, Object]);
  });
});
