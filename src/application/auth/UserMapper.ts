import type { User } from "../../domain/users/User";
import type { UserDto } from "./dto";

export const UserMapper = {
  toDto(user: User): UserDto {
    return { id: user.id, email: user.email, displayName: user.displayName, role: user.role };
  },
};
