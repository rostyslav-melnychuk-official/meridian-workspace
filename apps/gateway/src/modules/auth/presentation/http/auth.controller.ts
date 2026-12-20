import { MeResponseSchema, ProblemSchema, type SignInErrorCode } from '@meridian/api-schemas';
import { Clock } from '@meridian/service-kit';
import { Controller, Get, HttpCode, Logger, Post, Query, Req, Res } from '@nestjs/common';
import { ApiExcludeEndpoint, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { GatewayConfig } from '../../../../config/gateway.config.js';
import { IdentityClient } from '../../../../infrastructure/identity/identity.client.js';
import type { RequestSession } from '../../../../presentation/http/auth/actor.js';
import { CurrentSession } from '../../../../presentation/http/auth/current-session.decorator.js';
import { Public } from '../../../../presentation/http/auth/public.decorator.js';
import { SessionCache } from '../../../../presentation/http/auth/session-cache.js';
import {
  clearSessionCookie,
  clearSignInCookie,
  readCookie,
  SESSION_COOKIE,
  setSessionCookie,
  setSignInCookie,
  SIGN_IN_COOKIE,
} from '../../../../presentation/http/auth/session-cookies.js';
import { toProblem } from '../../../../presentation/http/problem-details.js';

class MeResponseDto extends createZodDto(MeResponseSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

/** Codes identity reports that the sign-in screen explains as they are. */
const PASSED_THROUGH: readonly string[] = ['SIGN_IN_EXPIRED', 'EMAIL_NOT_VERIFIED'];

/**
 * Sign-in with Google (authentication spec, design §1): the gateway owns the redirects and the
 * cookies; identity owns the OAuth exchange, users and sessions, over gRPC. Failures redirect to
 * the sign-in screen with a code, never to a JSON error page.
 */
@ApiTags('auth')
@Controller()
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly identity: IdentityClient,
    private readonly cache: SessionCache,
    private readonly config: GatewayConfig,
    private readonly clock: Clock,
  ) {}

  /** Starts a sign-in: binds its state to this browser and sends it to Google. */
  @Public()
  @Get('auth/google')
  @ApiExcludeEndpoint()
  async startSignIn(
    @Query('returnTo') returnTo: string | undefined,
    @Query('as') as: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    try {
      const started = await this.identity.startSignIn({
        returnTo: typeof returnTo === 'string' ? returnTo : '/',
        loginHint: typeof as === 'string' ? as : undefined,
      });
      setSignInCookie(res, started.state, this.config.session.cookieSecure);
      res.redirect(302, started.authorizationUrl);
    } catch (error) {
      this.logger.warn({ code: toProblem(error).problem.code }, 'sign-in could not start');
      this.toSignInScreen(res, 'SIGN_IN_FAILED');
    }
  }

  /** Google (or the fake provider) sends the browser back here with a code or an error. */
  @Public()
  @Get('auth/google/callback')
  @ApiExcludeEndpoint()
  async callback(@Req() req: Request, @Res() res: Response): Promise<void> {
    const { code, state, error, iss } = req.query;
    const boundState = readCookie(req, SIGN_IN_COOKIE);
    clearSignInCookie(res, this.config.session.cookieSecure);

    if (typeof error === 'string') {
      this.toSignInScreen(res, 'SIGN_IN_CANCELLED');
      return;
    }
    // The state must come back to the browser that started the sign-in (login CSRF).
    if (
      typeof state !== 'string' ||
      typeof code !== 'string' ||
      !boundState ||
      state !== boundState
    ) {
      this.logger.warn('sign-in callback without a matching sign-in cookie');
      this.toSignInScreen(res, 'SIGN_IN_FAILED');
      return;
    }

    try {
      const signedIn = await this.identity.completeSignIn({
        state,
        code,
        iss: typeof iss === 'string' ? iss : undefined,
      });
      setSessionCookie(
        res,
        signedIn.sessionToken,
        signedIn.expiresAt,
        this.config.session.cookieSecure,
        this.clock.now(),
      );
      res.redirect(302, signedIn.returnTo);
    } catch (err) {
      const failure = toProblem(err).problem.code;
      this.logger.warn({ code: failure }, 'sign-in failed');
      this.toSignInScreen(
        res,
        PASSED_THROUGH.includes(failure) ? (failure as SignInErrorCode) : 'SIGN_IN_FAILED',
      );
    }
  }

  /** Ends the session. Fine without one: the cookie is cleared either way. */
  @Public()
  @Post('auth/logout')
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Signed out' })
  @ApiResponse({
    status: 403,
    type: ProblemDto,
    description: 'Not from the app (ORIGIN_NOT_ALLOWED)',
  })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) {
      this.cache.delete(token);
      await this.identity.signOut(token);
    }
    clearSessionCookie(res, this.config.session.cookieSecure);
  }

  /** The signed-in user. */
  @Get('me')
  @ZodResponse({ status: 200, type: MeResponseDto, description: 'The signed-in user' })
  @ApiResponse({ status: 401, type: ProblemDto, description: 'Signed out (NOT_AUTHENTICATED)' })
  me(@CurrentSession() session: RequestSession) {
    return session.user;
  }

  private toSignInScreen(res: Response, code: SignInErrorCode): void {
    res.redirect(302, `/sign-in?error=${code}`);
  }
}
