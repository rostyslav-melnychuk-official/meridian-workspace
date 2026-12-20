import { ConfigurableModuleBuilder, Global, Logger, Module } from '@nestjs/common';
import { OAuthProvider } from '../../application/ports/oauth-provider.js';
import type { OAuthConfig } from '../../../../config/identity.config.js';
import { FakeOAuthProvider } from './fake-oauth.provider.js';
import { GoogleOAuthProvider } from './google-oauth.provider.js';

const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<OAuthConfig>().setClassMethodName('forRoot').build();

/** The sign-in provider, chosen by config in the composition root. Exports only the port. */
@Global()
@Module({
  providers: [
    {
      provide: OAuthProvider,
      inject: [MODULE_OPTIONS_TOKEN],
      useFactory: (config: OAuthConfig): OAuthProvider => {
        if (config.provider === 'fake') {
          new Logger('OAuthModule').warn('fake sign-in provider: test users only, no Google');
          return new FakeOAuthProvider(config.redirectUrl);
        }
        return new GoogleOAuthProvider(config);
      },
    },
  ],
  exports: [OAuthProvider],
})
export class OAuthModule extends ConfigurableModuleClass {}
