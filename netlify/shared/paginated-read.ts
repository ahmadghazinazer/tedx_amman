interface PageResult<T> { data: T[] | null; error: { message?: string; code?: string } | null; }

// Supabase limits a normal SELECT to 1,000 rows. Follow explicit ranges rather
// than silently showing truncated financial totals or registration exports.
export async function readAllPages<T>(query: (from: number, to: number) => PromiseLike<PageResult<T>>, pageSize = 1000) {
  const data: T[] = [];
  for (let page = 0; page < 100; page++) {
    const result = await query(page * pageSize, (page + 1) * pageSize - 1);
    if (result.error) return { data: null, error: result.error };
    data.push(...(result.data || []));
    if (!result.data || result.data.length < pageSize) return { data, error: null };
  }
  throw new Error('This dataset is too large for a single export. Use a filtered report.');
}
