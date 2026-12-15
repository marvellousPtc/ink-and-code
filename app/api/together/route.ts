import { prisma } from '@/lib/prisma';
import { parseTogetherRequest } from '@/lib/together';
import { runTogether } from '@/lib/together-store';

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: Request) {
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 1024
  )
    return reply({ message: '无效的共读请求' }, 400);
  const input = parseTogetherRequest(await request.json().catch(() => null));
  if (!input) return reply({ message: '请检查邀请链接和选择' }, 400);
  try {
    return reply(await runTogether(prisma, input));
  } catch {
    return reply({ message: '共读暂时不可用，请重试' }, 503);
  }
}
