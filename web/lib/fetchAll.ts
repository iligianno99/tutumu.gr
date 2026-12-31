/** Reads every row of a query, 1,000 at a time: the database API returns at most 1,000 rows per request whatever `.limit()` says. */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, max = 50000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error || !data) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

/** Like fetchAll, but asks for all the pages at once once the row count is known (one round trip instead of one per 1,000 rows). */
export async function fetchAllPar<T>(count: number, page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, max = 50000): Promise<T[]> {
  const n = Math.min(Math.max(count, 0), max), out: Promise<T[]>[] = [];
  for (let from = 0; from < n || from === 0; from += 1000) out.push(Promise.resolve(page(from, from + 999)).then((r) => (r.error || !r.data ? [] : r.data)));
  return (await Promise.all(out)).flat();
}
