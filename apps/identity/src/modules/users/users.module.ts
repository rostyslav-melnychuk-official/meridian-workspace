import { Module } from '@nestjs/common';
import { SessionRepository } from './application/ports/session.repository.js';
import { SignInStore } from './application/ports/sign-in.store.js';
import { TokenGenerator } from './application/ports/token-generator.js';
import { UserRepository } from './application/ports/user.repository.js';
import { CompleteSignInUseCase } from './application/use-cases/complete-sign-in.use-case.js';
import { SignOutUseCase } from './application/use-cases/sign-out.use-case.js';
import { StartSignInUseCase } from './application/use-cases/start-sign-in.use-case.js';
import { ValidateSessionUseCase } from './application/use-cases/validate-session.use-case.js';
import { CryptoTokenGenerator } from './infrastructure/oauth/crypto-token.generator.js';
import {
  PrismaSessionRepository,
  PrismaSignInStore,
  PrismaUserRepository,
} from './infrastructure/persistence/prisma-identity.store.js';
import { UsersGrpcController } from './presentation/grpc/users.grpc-controller.js';

/** Users and sessions: Google sign-in, session checks, sign-out (authentication spec). */
@Module({
  controllers: [UsersGrpcController],
  providers: [
    StartSignInUseCase,
    CompleteSignInUseCase,
    ValidateSessionUseCase,
    SignOutUseCase,
    { provide: UserRepository, useClass: PrismaUserRepository },
    { provide: SessionRepository, useClass: PrismaSessionRepository },
    { provide: SignInStore, useClass: PrismaSignInStore },
    { provide: TokenGenerator, useClass: CryptoTokenGenerator },
  ],
})
export class UsersModule {}
