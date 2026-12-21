/**
 * PostgREST returns at most `max-rows` rows per request (1000 on Supabase by
 * default) and cuts the rest off silently. Keep this at or below that limit,
 * or a full page would look short and end the loop early.
 */
export const PAGE_SIZE = 1000;

type PageResult<T, E> = { data: T[] | null; error: E | null };

/**
 * Read every row by requesting `[from, to]` ranges until a short page comes
 * back. The query behind `fetchPage` must have a stable, unique ordering
 * (e.g. `.order("id")`) or rows can repeat or go missing between pages.
 */
export async function fetchAllPages<T, E>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T, E>>,
  pageSize = PAGE_SIZE
): Promise<{ data: T[]; error: E | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) return { data: [], error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return { data: rows, error: null };
  }
}
