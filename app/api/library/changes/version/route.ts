import { prisma } from '@/lib/prisma';
import { requireAuth, success } from '@/lib/api-response';
import { importRevision } from '@/lib/reference-tracking/store';
import { referenceFailure, referenceForm, uploadedRevision } from '@/lib/reference-tracking/http';
import { ReferenceError } from '@/lib/reference-tracking/extract';
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    const { userId, error } = await requireAuth();
    if (error) return error;
    const form = await referenceForm(request),
      trackId = String(form.get('trackId') ?? '');
    if (!trackId || trackId.length > 100) throw new ReferenceError('无效的资料');
    const file = await uploadedRevision(form);
    const revision = await prisma.$transaction(
      (tx) =>
        importRevision(
          tx,
          userId!,
          trackId,
          Number(form.get('expectedVersion')),
          String(form.get('requestId') ?? ''),
          file,
        ),
      { timeout: 30000 },
    );
    return success({ id: revision.id, number: revision.number });
  } catch (error) {
    return referenceFailure(error);
  }
}
