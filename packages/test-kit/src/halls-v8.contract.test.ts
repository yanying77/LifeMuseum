import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runHallsV8Contract } from './halls-v8-contract';
import { createNodeSqliteHandle } from './sqlite-harness';

runHallsV8Contract({
  name: 'node-sqlite objects, events & wishes',
  async create() {
    const dir = mkdtempSync(join(tmpdir(), 'lifemuseum-v8-'));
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
