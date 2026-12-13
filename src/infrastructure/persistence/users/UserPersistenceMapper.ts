import { User } from "../../../domain/users/User";
import { UserEntity } from "./UserEntity";

export const UserPersistenceMapper = {
  toDomain(entity: UserEntity): User {
    return User.restore({
      id: entity.id,
      email: entity.email,
      displayName: entity.displayName,
      passwordHash: entity.passwordHash,
      role: entity.role,
      createdAt: entity.createdAt,
    });
  },

  toEntity(user: User): UserEntity {
    return Object.assign(new UserEntity(), {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      passwordHash: user.passwordHash,
      role: user.role,
      createdAt: user.createdAt,
    });
  },
};
