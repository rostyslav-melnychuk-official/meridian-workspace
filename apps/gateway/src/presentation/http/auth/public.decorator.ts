import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'meridian:public';

/** The route works without a session (sign-in, sign-out, ping). Everything else needs one. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
