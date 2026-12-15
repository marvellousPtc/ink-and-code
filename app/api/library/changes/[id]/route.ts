import { prisma } from '@/lib/prisma';
import { requireAuth, success } from '@/lib/api-response';
import { getTrackDetail } from '@/lib/reference-tracking/store';
import { referenceFailure } from '@/lib/reference-tracking/http';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId, error } = await requireAuth();
    if (error) return error;
    const { id } = await params;
    const version = new URL(request.url).searchParams.get('version');
    return success(await getTrackDetail(prisma, userId!, id, version ? Number(version) : undefined));
  } catch (error) {
    return referenceFailure(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId, error } = await requireAuth();
    if (error) return error;
    const { id } = await params;
    const version = Number(new URL(request.url).searchParams.get('version'));
    if (!Number.isSafeInteger(version) || version < 1)
      return Response.json({ message: '版本号无效' }, { status: 400 });
    const { count } = await prisma.referenceTrack.deleteMany({ where: { id, userId: userId!, version } });
    if (!count) return Response.json({ message: '追踪已删除或已更新，请刷新。' }, { status: 409 });
    return success({ id });
  } catch (error) {
    return referenceFailure(error);
  }
}
