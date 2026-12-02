export function getReturnPath(state: unknown): string | null {
  if (!state || typeof state !== 'object' || !('from' in state)) return null;
  const from = state.from;
  if (!from || typeof from !== 'object' || !('pathname' in from) ||
      typeof from.pathname !== 'string' || !from.pathname.startsWith('/') ||
      from.pathname.startsWith('//') || from.pathname.includes('\\')) return null;
  const search = 'search' in from && typeof from.search === 'string' && from.search.startsWith('?') ? from.search : '';
  const hash = 'hash' in from && typeof from.hash === 'string' && from.hash.startsWith('#') ? from.hash : '';
  return from.pathname + search + hash;
}
