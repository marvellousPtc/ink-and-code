import { Prisma } from '@prisma/client';
import { error } from './api-response';

export function readingError(cause: unknown, message: string) {
  const dbError = cause instanceof Prisma.PrismaClientKnownRequestError ? cause : null;
  const missingSchema = dbError?.code === 'P2021' || dbError?.code === 'P2022';
  // Never put the database error, SQL or a user's writing in the response.
  console.error(message, {
    code: dbError?.code ?? (cause instanceof Error ? cause.name : 'unknown'),
    ...(missingSchema && { missing: dbError.meta?.column ?? dbError.meta?.table }),
  });
  const response = error(message + '，请稍后重试', missingSchema ? 503 : 500);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
