/**
 * Every row a query matches, fetched 1,000 at a time.
 *
 * The database API returns at most 1,000 rows per request and says nothing
 * when it stops there. Load test 2026-12-10: a centre with 80 children had
 * 8,365 attendance rows after six months, and the full data export returned
 * only the first 1,000. Use this for exports and anything that must be whole.
 *
 * `page(from, to)` must build the same query each time with a stable order
 * (end with `.order("id")` if nothing else makes the order unique) and apply
 * `.range(from, to)`.
 */
export async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const SIZE = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += SIZE) {
    const { data, error } = await page(from, from + SIZE - 1);
    if (error) return { data: out, error };
    out.push(...(data ?? []));
    if (!data || data.length < SIZE) return { data: out, error: null };
  }
}

/**
 * Rows for a long list of ids, 150 ids per request: a few hundred ids in one
 * `.in()` make the request address too long, and it fails without a word.
 */
export async function inBatches<T>(ids: string[], fetch: (batch: string[]) => PromiseLike<{ data: T[] | null }>) {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 150) {
    const { data } = await fetch(ids.slice(i, i + 150));
    out.push(...(data ?? []));
  }
  return { data: out };
}
