import { protoFile, protoRoot } from '@meridian/contracts';
import { MERIDIAN_IDENTITY_V1_PACKAGE_NAME } from '@meridian/contracts/identity/v1/identity_service';
import { Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { GatewayConfig } from '../../config/gateway.config.js';
import { GrpcIdentityClient, IDENTITY_GRPC } from './grpc-identity.client.js';
import { IdentityClient } from './identity.client.js';

/** The gRPC connection to identity. Exports only the IdentityClient port. */
@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: IDENTITY_GRPC,
        inject: [GatewayConfig],
        useFactory: (config: GatewayConfig) => ({
          transport: Transport.GRPC,
          options: {
            package: MERIDIAN_IDENTITY_V1_PACKAGE_NAME,
            protoPath: protoFile('meridian/identity/v1/identity_service.proto'),
            url: config.identity.grpcUrl,
            loader: { includeDirs: [protoRoot] },
          },
        }),
      },
    ]),
  ],
  providers: [{ provide: IdentityClient, useClass: GrpcIdentityClient }],
  exports: [IdentityClient],
})
export class IdentityClientModule {}
