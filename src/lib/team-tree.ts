/**
 * Who added whom in a clinic, as pure math (the query is in UserRepository.creatorLinks,
 * the rule in src/services/access.ts).
 */

export type CreatorLink = { id: string; created_by_id: string | null };

/** Everyone `rootId` added, directly or through someone they added (never `rootId` itself). */
export function addedUnder(links: CreatorLink[], rootId: string): Set<string> {
  const childrenOf = new Map<string, string[]>();
  for (const { id, created_by_id } of links) {
    if (created_by_id) childrenOf.set(created_by_id, [...(childrenOf.get(created_by_id) ?? []), id]);
  }

  const below = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    for (const child of childrenOf.get(queue.pop()!) ?? []) {
      if (child !== rootId && !below.has(child)) {
        below.add(child);
        queue.push(child);
      }
    }
  }
  return below;
}
