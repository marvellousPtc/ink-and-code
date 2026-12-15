'use server';
import { auth } from '@/lib/auth';
import { libraryPermissions } from '@/lib/library-permissions';

export type LibraryRoleResult = Awaited<ReturnType<typeof libraryPermissions>>;
export async function getLibraryRole(): Promise<LibraryRoleResult> {
  try {
    return await libraryPermissions((await auth())?.user?.id);
  } catch {
    return libraryPermissions(null);
  }
}
