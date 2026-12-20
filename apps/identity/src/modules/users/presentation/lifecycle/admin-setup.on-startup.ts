import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { SetUpAdminUseCase } from '../../application/use-cases/set-up-admin.use-case.js';

/**
 * Runs admin setup when identity starts (ADR-019), so permissions added by a deploy reach the
 * admin and a changed ADMIN_EMAIL moves permission management. A failure is logged and startup
 * goes on: the admin's next sign-in repeats the top-up, and the next start retries the rest.
 */
@Injectable()
export class AdminSetupOnStartup implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminSetupOnStartup.name);

  constructor(private readonly setUpAdmin: SetUpAdminUseCase) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.setUpAdmin.execute();
    } catch (err) {
      // Not rethrown: identity must still serve sign-ins and sessions (see the class comment).
      this.logger.error({ err }, 'admin setup failed; will retry on the next start');
    }
  }
}
