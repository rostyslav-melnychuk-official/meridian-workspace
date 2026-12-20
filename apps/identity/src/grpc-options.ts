import { protoFile, protoRoot } from '@meridian/contracts';
import { MERIDIAN_IDENTITY_V1_PACKAGE_NAME } from '@meridian/contracts/identity/v1/identity_service';
import { Transport, type GrpcOptions } from '@nestjs/microservices';

/** The gRPC server identity serves IdentityService on (ADR-004). */
export function identityGrpcOptions(port: number): GrpcOptions {
  return {
    transport: Transport.GRPC,
    options: {
      package: MERIDIAN_IDENTITY_V1_PACKAGE_NAME,
      protoPath: protoFile('meridian/identity/v1/identity_service.proto'),
      url: `0.0.0.0:${port}`,
      loader: { includeDirs: [protoRoot] },
    },
  };
}
