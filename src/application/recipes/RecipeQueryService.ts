import { SOURCE_LANGUAGE, type Language } from "../../domain/shared/Language";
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
  async list(query: RecipeSearchQuery, language: Language = SOURCE_LANGUAGE): Promise<PagedResponse<RecipeSummaryDto>> {
    const search = query.search?.trim() || null;
    // One cache entry per language: the same page reads differently in each.
    const key = `recipes:list:${language}:${search ?? ""}:${query.page}:${query.pageSize}`;

    const cached = await this.cache.get<PagedResponse<RecipeSummaryDto>>(key);
    if (cached) return cached;

    const page = await this.reads.search({ search, page: query.page, pageSize: query.pageSize });
    const response: PagedResponse<RecipeSummaryDto> = {
      items: page.items.map((summary) => RecipeMapper.toSummaryDto(summary, language)),
      page: query.page,
      pageSize: query.pageSize,
      totalItems: page.totalItems,
    };
    await this.cache.set(key, response, LIST_TTL_SECONDS);
    return response;
  }

  async get(id: string, language: Language = SOURCE_LANGUAGE): Promise<RecipeDto> {
    const details = await this.reads.findDetails(id);
    if (!details) throw new NotFoundError("Recipe not found.");
    return RecipeMapper.toDto(details, language);
  }

  /**
   * Every published recipe in full, in one response: the app mirrors this list into its local
   * catalog. Not cached, since the app asks for it only on launch and on refresh.
   */
  async catalog(language: Language = SOURCE_LANGUAGE): Promise<RecipeDto[]> {
    return (await this.reads.findCatalog()).map((details) => RecipeMapper.toDto(details, language));
  }
}
