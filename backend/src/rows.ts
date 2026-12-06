/** The first row of a result that has one by construction (an aggregate query, or an INSERT ... RETURNING). */
export function requireRow<T>(rows: readonly T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error('The query returned no row');
  return row;
}
