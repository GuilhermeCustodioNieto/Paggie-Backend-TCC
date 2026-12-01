import type { AuthUser } from '../config/security/auth-user';

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}
