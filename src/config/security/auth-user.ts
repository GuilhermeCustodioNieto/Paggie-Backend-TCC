export type Role = 'COMMON' | 'SELLER' | 'ADMIN';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'UNDER_ANALYSIS' | 'BLOCKED';

/** Payload do access token, disponível em `request.user` após o `JwtAuthGuard`. */
export interface AuthUser {
  sub: string;
  accessLevel: Role;
  status: UserStatus;
  typ: 'access';
}

export const isAdmin = (user: Pick<AuthUser, 'accessLevel'> | undefined) =>
  user?.accessLevel === 'ADMIN';
