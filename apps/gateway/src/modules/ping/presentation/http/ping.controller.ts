import { PingResponseSchema, ProblemSchema } from '@meridian/api-schemas';
import { Controller, Get } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { IdentityClient } from '../../../../infrastructure/identity/identity.client.js';
import { Public } from '../../../../presentation/http/auth/public.decorator.js';

class PingResponseDto extends createZodDto(PingResponseSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

@ApiTags('system')
@Controller('ping')
export class PingController {
  constructor(private readonly identity: IdentityClient) {}

  /** Walking-skeleton check: edge → gateway → identity → Postgres in one request. Public. */
  @Public()
  @Get()
  @ZodResponse({ status: 200, type: PingResponseDto, description: 'identity reached its database' })
  @ApiResponse({ status: 503, type: ProblemDto, description: 'identity is unavailable' })
  ping() {
    return this.identity.ping();
  }
}
