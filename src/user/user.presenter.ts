import { User } from './entities/user.entity';

export type PublicUser = Omit<User, 'password' | 'profilePicture'> & {
  profilePictureBase64: string | null;
};

/** Forma segura de devolver um usuário: nunca inclui `password` [S09]. */
export function toPublicUser<T extends User>(user: T): PublicUser {
  const {
    password: _password,
    profilePicture,
    ...rest
  } = user as User & Record<string, unknown>;
  void _password;
  return {
    ...(rest as Omit<User, 'password' | 'profilePicture'>),
    profilePictureBase64: profilePicture
      ? `data:image/jpeg;base64,${Buffer.from(profilePicture).toString('base64')}`
      : null,
  };
}
