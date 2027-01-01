import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runHallsV9Contract } from './halls-v9-contract';
import { createNodeSqliteHandle } from './sqlite-harness';

runHallsV9Contract({
  name: 'node-sqlite work, pets, social, life & experience',
  async create() {
    const dir = mkdtempSync(join(tmpdir(), 'lifemuseum-v9-'));
    const path = join(dir, 'museum.db');
    const handle = await createNodeSqliteHandle({ path });
    return {
      ...handle,
      async dispose() {
        await handle.dispose();
        rmSync(dir, { recursive: true, force: true });
      },
    };
  },
});
