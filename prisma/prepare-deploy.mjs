import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const baseline = '20261210000000_baseline';
const checksums = new Map();

// A diff generated against the shared database can accidentally include DROP
// statements for the chat service. Refuse those files before running any SQL.
for (const entry of readdirSync('prisma/migrations', { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const sql = readFileSync(`prisma/migrations/${entry.name}/migration.sql`, 'utf8');
  if (/\bchat_/i.test(sql)) throw new Error(`Migration ${entry.name} references a protected chat table`);
  checksums.set(entry.name, createHash('sha256').update(sql).digest('hex'));
}
if (!checksums.has(baseline)) throw new Error('Missing application baseline');

const db = new PrismaClient();
try {
  const tables = await db.$queryRaw`
    SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = current_schema()
  `;
  if (tables.some(({ tablename }) => tablename === '_prisma_migrations')) {
    // Leave failed migrations to Prisma's recovery workflow. Never mark them applied.
    const applied = await db.$queryRaw`
      SELECT migration_name, checksum FROM "_prisma_migrations"
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
    `;
    for (const row of applied) {
      if (checksums.get(row.migration_name) !== row.checksum) {
        throw new Error(`Unexpected migration history: missing or edited ${row.migration_name}`);
      }
    }
    if (tables.length > 1 && !applied.some((row) => row.migration_name === baseline)) {
      throw new Error('Unrecognized migration history: application baseline is missing');
    }
  } else if (tables.length) {
    // An existing pre-Migrate installation must have every column from 17a1cd4.
    execFileSync('prisma', [
      'db', 'execute', '--schema', 'prisma/schema.prisma', '--file', 'prisma/check-baseline.sql',
    ], { stdio: 'inherit' });
    execFileSync('prisma', ['migrate', 'resolve', '--applied', baseline], { stdio: 'inherit' });
  }
} finally {
  await db.$disconnect();
}
