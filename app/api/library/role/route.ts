import { requireAuth, success } from '@/lib/api-response';
import { libraryPermissions } from '@/lib/library-permissions';

// This legacy capability refers only to uploading into a shared library.
export async function GET() {
  const { userId } = await requireAuth();
  return success(await libraryPermissions(userId));
}
