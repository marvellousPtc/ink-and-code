import { prisma } from '@/lib/prisma';
import { requireAuth, success } from '@/lib/api-response';
import { reviewImpact } from '@/lib/reference-tracking/store';
import { referenceFailure } from '@/lib/reference-tracking/http';
import { ReferenceError } from '@/lib/reference-tracking/extract';
export async function POST(request: Request) {
  try {
    const { userId, error } = await requireAuth();
    if (error) return error;
    const body = await request.text();
    if (body.length > 16000) throw new ReferenceError('复核内容过长');
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new ReferenceError('无效的复核内容');
    }
    if (!data || typeof data.impactId !== 'string' || data.impactId.length > 100)
      throw new ReferenceError('无效的复核项');
    const result = await prisma.$transaction(
      (tx) =>
        reviewImpact(
          tx,
          userId!,
          data.impactId,
          data.expectedVersion,
          data.expectedReviewVersion,
          data.decision,
          data.comment,
        ),
      { timeout: 15000 },
    );
    return success(result);
  } catch (error) {
    return referenceFailure(error);
  }
}
