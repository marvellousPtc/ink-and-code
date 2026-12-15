import type { Prisma } from '@prisma/client';

export const publicPostFilter = {
  published: true,
  bannedAt: null,
  deletedByAdmin: false,
  user: { bannedAt: null, profileHidden: false },
} satisfies Prisma.PostWhereInput;
