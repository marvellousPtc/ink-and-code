// Monotonic even for two edits within the same millisecond.
export function articleVersion(id: string, userId: string, updatedAt: Date) {
  return {
    where: { id, userId, updatedAt },
    next: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)),
  };
}
