import { In, type DataSource, type Repository } from "typeorm";
import type { User } from "../../../domain/users/User";
import type { UserRepository } from "../../../domain/users/UserRepository";
import { UserEntity } from "./UserEntity";
import { UserPersistenceMapper } from "./UserPersistenceMapper";

export class TypeOrmUserRepository implements UserRepository {
  private readonly repository: Repository<UserEntity>;

  constructor(dataSource: DataSource) {
    this.repository = dataSource.getRepository(UserEntity);
  }

  async findById(id: string): Promise<User | null> {
    const entity = await this.repository.findOneBy({ id });
    return entity && UserPersistenceMapper.toDomain(entity);
  }

  async findByEmail(email: string): Promise<User | null> {
    const entity = await this.repository.findOneBy({ email });
    return entity && UserPersistenceMapper.toDomain(entity);
  }

  async findByIds(ids: string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    return (await this.repository.findBy({ id: In(ids) })).map(UserPersistenceMapper.toDomain);
  }

  async save(user: User): Promise<void> {
    await this.repository.save(UserPersistenceMapper.toEntity(user));
  }
}
