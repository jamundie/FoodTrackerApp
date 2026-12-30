type Paged = { id: string; timestamp: string };

/**
 * Page size for the next "Load more" request. The cursor (`until`) is inclusive, so entries already
 * loaded at the cursor timestamp come back again and must be added to the limit.
 */
export const nextPageLimit = (loaded: Paged[], cursor: string, pageSize: number): number => {
  const cursorTime = new Date(cursor).getTime();
  const atCursor = loaded.filter((e) => new Date(e.timestamp).getTime() === cursorTime).length;
  return pageSize + atCursor;
};

/** Appends the entries of `page` that are not already loaded, keeping the server's order. */
export const mergePage = <T extends { id: string }>(existing: T[], page: T[]): T[] => {
  const seen = new Set(existing.map((e) => e.id));
  return [...existing, ...page.filter((e) => !seen.has(e.id))];
};
