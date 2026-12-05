import { User } from './entities/user.entity';

export type PublicUser = Omit<
  User,
  'password' | 'profilePicture' | 'profilePictureKey'
>;

/**
 * Forma segura de devolver um usuário: nunca inclui `password` [S09] nem o
 * blob legado da foto; a foto sai como `profilePictureUrl` [B12].
 */
export function toPublicUser<T extends User>(user: T): PublicUser {
  const {
    password: _password,
    profilePicture: _picture,
    profilePictureKey: _key,
    ...rest
  } = user as User & Record<string, unknown>;
  void _password;
  void _picture;
  void _key;
  return rest as PublicUser;
}
