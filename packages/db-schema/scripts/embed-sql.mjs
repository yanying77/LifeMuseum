import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

const targets = [
  { sqlPath: 'migrations/sqlite/0002_travel.sql', outPath: 'src/generated/sqlite-travel.ts', exportName: 'sqliteTravelSql' },
  { sqlPath: 'migrations/postgres/0002_travel.pg.sql', outPath: 'src/generated/postgres-travel.ts', exportName: 'postgresTravelSql' },
  {
    sqlPath: 'migrations/sqlite/0001_schema_v0.sql',
    outPath: 'src/generated/sqlite-v0.ts',
    exportName: 'sqliteV0Sql',
  },
  {
    sqlPath: 'migrations/postgres/0001_schema_v0.pg.sql',
    outPath: 'src/generated/postgres-v0.ts',
    exportName: 'postgresV0Sql',
  },
];

for (const target of targets) {
  const sql = readFileSync(join(root, target.sqlPath), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  if (sql.includes('`') || sql.includes('${')) {
    throw new Error(`${target.sqlPath} contains characters that String.raw cannot embed safely`);
  }
  const output = [
    `// Generated from ${target.sqlPath}. Verify equality in tests.`,
    `export const ${target.exportName} = String.raw\`${sql}\`;`,
    '',
  ].join('\n');
  writeFileSync(join(root, target.outPath), output, 'utf8');
  process.stdout.write(`Embedded ${target.sqlPath} -> ${target.outPath}\n`);
}
