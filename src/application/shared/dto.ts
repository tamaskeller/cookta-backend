export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
}

export interface ErrorDto {
  error: { code: string; message: string };
}

export interface AuthorDto {
  id: string;
  displayName: string;
}
