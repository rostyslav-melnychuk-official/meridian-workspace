import { Module } from '@nestjs/common';
import { IdentityConfig } from '../../config/identity.config.js';
import { PermissionGrantRepository } from './application/ports/permission-grant.repository.js';
import { SessionRepository } from './application/ports/session.repository.js';
import { SignInStore } from './application/ports/sign-in.store.js';
import { TokenGenerator } from './application/ports/token-generator.js';
import { UserRepository } from './application/ports/user.repository.js';
import { CompleteSignInUseCase } from './application/use-cases/complete-sign-in.use-case.js';
import { GetUserProfilesUseCase } from './application/use-cases/get-user-profiles.use-case.js';
import { GrantPermissionUseCase } from './application/use-cases/grant-permission.use-case.js';
import { ListUsersUseCase } from './application/use-cases/list-users.use-case.js';
import { RevokePermissionUseCase } from './application/use-cases/revoke-permission.use-case.js';
import { SetUpAdminUseCase } from './application/use-cases/set-up-admin.use-case.js';
import { SignOutUseCase } from './application/use-cases/sign-out.use-case.js';
import { StartSignInUseCase } from './application/use-cases/start-sign-in.use-case.js';
import { ValidateSessionUseCase } from './application/use-cases/validate-session.use-case.js';
import { AdminEmail } from './domain/admin-email.js';
import { CryptoTokenGenerator } from './infrastructure/oauth/crypto-token.generator.js';
import {
  PrismaPermissionGrantRepository,
  PrismaSessionRepository,
  PrismaSignInStore,
  PrismaUserRepository,
} from './infrastructure/persistence/prisma-identity.store.js';
import { UsersGrpcController } from './presentation/grpc/users.grpc-controller.js';
import { AdminSetupOnStartup } from './presentation/lifecycle/admin-setup.on-startup.js';

/**
 * Users, sessions and permission grants: Google sign-in, session checks, sign-out
 * (authentication spec), admin setup and permission management (access-control spec).
 */
@Module({
  controllers: [UsersGrpcController],
  providers: [
    StartSignInUseCase,
    CompleteSignInUseCase,
    ValidateSessionUseCase,
    SignOutUseCase,
    SetUpAdminUseCase,
    ListUsersUseCase,
    GrantPermissionUseCase,
    RevokePermissionUseCase,
    GetUserProfilesUseCase,
    AdminSetupOnStartup,
    {
      provide: AdminEmail,
      inject: [IdentityConfig],
      useFactory: (cfg: IdentityConfig) => AdminEmail.of(cfg.adminEmail),
    },
    { provide: UserRepository, useClass: PrismaUserRepository },
    { provide: SessionRepository, useClass: PrismaSessionRepository },
    { provide: SignInStore, useClass: PrismaSignInStore },
    { provide: PermissionGrantRepository, useClass: PrismaPermissionGrantRepository },
    { provide: TokenGenerator, useClass: CryptoTokenGenerator },
  ],
})
export class UsersModule {}
