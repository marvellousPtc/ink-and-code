import { isUserDeveloper } from './admin-auth';
import { prisma } from './prisma';

export async function libraryPermissions(userId?: string | null) {
  if (!userId) return { role: 'guest' as const, canUpload: false, canDelete: false };
  const [developer, user] = await Promise.all([
    isUserDeveloper(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true, bannedAt: true } }),
  ]);
  const role = !user || user.bannedAt ? 'user' : developer ? 'developer' : user.isAdmin ? 'admin' : 'user';
  return { role, canUpload: false, canDelete: !!user && !user.bannedAt } as const;
}
