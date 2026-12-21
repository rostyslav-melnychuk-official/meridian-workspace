import { describe, expect, it, vi } from 'vitest';
import type { SetUpAdminUseCase } from '../../application/use-cases/set-up-admin.use-case.js';
import { AdminSetupOnStartup } from './admin-setup.on-startup.js';

describe('AdminSetupOnStartup', () => {
  it('runs admin setup when the app starts', async () => {
    const execute = vi.fn().mockResolvedValue({ adminFound: true, added: 0, removedManagers: 0 });
    await new AdminSetupOnStartup({
      execute,
    } as unknown as SetUpAdminUseCase).onApplicationBootstrap();
    expect(execute).toHaveBeenCalledOnce();
  });

  it('does not stop the app when admin setup fails', async () => {
    const execute = vi.fn().mockRejectedValue(new Error('database down'));
    await expect(
      new AdminSetupOnStartup({ execute } as unknown as SetUpAdminUseCase).onApplicationBootstrap(),
    ).resolves.toBeUndefined();
  });
});
