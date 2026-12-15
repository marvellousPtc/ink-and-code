import { prisma } from '@/lib/prisma';
import { requireAuth, success } from '@/lib/api-response';
import { createTrack, getStoredBaseline, getTrackingSources } from '@/lib/reference-tracking/store';
import { referenceFailure, referenceForm, uploadedRevision } from '@/lib/reference-tracking/http';
import { ReferenceError } from '@/lib/reference-tracking/extract';
export const maxDuration = 60;
export async function GET() {
  try {
    const { userId, error } = await requireAuth();
    if (error) return error;
    return success(await getTrackingSources(prisma, userId!));
  } catch (error) {
    return referenceFailure(error);
  }
}
export async function POST(request: Request) {
  try {
    const { userId, error } = await requireAuth();
    if (error) return error;
    const form = await referenceForm(request),
      bookId = String(form.get('bookId') ?? '');
    if (!bookId || bookId.length > 100) throw new ReferenceError('请选择资料');
    const file =
      form.get('stored') === 'true'
        ? await getStoredBaseline(prisma, userId!, bookId)
        : await uploadedRevision(form);
    const track = await prisma.$transaction((tx) => createTrack(tx, userId!, bookId, file), {
      timeout: 20000,
    });
    return success({ id: track.id });
  } catch (error) {
    return referenceFailure(error);
  }
}
