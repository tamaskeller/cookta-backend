import { NotFoundError } from "../shared/errors";
import type { PagedResponse } from "../shared/dto";
import type { RecipeDto, RecipeSearchQuery, RecipeSummaryDto } from "./dto";
import type { RecipeCache } from "./RecipeCache";
import { RecipeMapper } from "./RecipeMapper";
import type { RecipeReadRepository } from "./RecipeReadRepository";

const LIST_TTL_SECONDS = 60;

/** The query side for recipes: reads response-shaped data, and caches the lists. */
export class RecipeQueryService {
  constructor(
    private readonly reads: RecipeReadRepository,
    private readonly cache: RecipeCache,
  ) {}

  /** Cache-aside: try the cache, on a miss read the database and remember the result. */
  async list(query: RecipeSearchQuery): Promise<PagedResponse<RecipeSummaryDto>> {
    const search = query.search?.trim() || null;
    const key = `recipes:list:${search ?? ""}:${query.page}:${query.pageSize}`;

    const cached = await this.cache.get<PagedResponse<RecipeSummaryDto>>(key);
    if (cached) return cached;

    const page = await this.reads.search({ search, page: query.page, pageSize: query.pageSize });
    const response: PagedResponse<RecipeSummaryDto> = {
      items: page.items.map(RecipeMapper.toSummaryDto),
      page: query.page,
      pageSize: query.pageSize,
      totalItems: page.totalItems,
    };
    await this.cache.set(key, response, LIST_TTL_SECONDS);
    return response;
  }

  async get(id: string): Promise<RecipeDto> {
    const details = await this.reads.findDetails(id);
    if (!details) throw new NotFoundError("Recipe not found.");
    return RecipeMapper.toDto(details);
  }

  /**
   * Every recipe in full, in one response: the app mirrors this list into its local
   * catalog. Not cached, since the app asks for it only on launch and on refresh.
   */
  async catalog(): Promise<RecipeDto[]> {
    return (await this.reads.findAllDetails()).map(RecipeMapper.toDto);
  }
}
