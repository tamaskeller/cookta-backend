import type { Role } from "../../domain/users/Role";

export interface RegisterRequest {
  email: string;
  displayName: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Never contains the password hash. */
export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}
