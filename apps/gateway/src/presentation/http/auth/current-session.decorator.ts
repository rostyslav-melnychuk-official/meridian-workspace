import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import {
  REQUEST_SESSION,
  type Actor,
  type RequestSession,
  type RequestWithSession,
} from './actor.js';

function sessionOf(ctx: ExecutionContext): RequestSession {
  const session = ctx.switchToHttp().getRequest<RequestWithSession>()[REQUEST_SESSION];
  // SessionGuard runs first on every non-public route, so this is a wiring mistake.
  if (!session) throw new Error('No session on the request: is the route @Public()?');
  return session;
}

/** The calling user's Actor, for forwarding to services. */
export const CurrentActor = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Actor => sessionOf(ctx).actor,
);

/** The calling user's profile, as identity validated it. */
export const CurrentSession = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): RequestSession => sessionOf(ctx),
);
