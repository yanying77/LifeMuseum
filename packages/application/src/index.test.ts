import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createLocalMuseum } from './index.js';
import type { LocalStore, MuseumRepository } from '@lifemuseum/contracts';

test('saves a private Museum within a local transaction', async () => {
  const saved: string[] = [];
  const store: LocalStore = {
    migrate: async () => {},
    integrityCheck: async () => ({ valid: true, errors: [] }),
    transaction: async (run) => run({ id: 'local-tx' }),
  };
  const repository: MuseumRepository = {
    findById: async () => null,
    findPrimaryByProfile: async () => null,
    save: async (museum) => { saved.push(museum.visibility); },
  };
  const museum = await createLocalMuseum(
    { id: 'one', profileId: 'two', name: '我' }, store, repository,
  );
  assert.deepEqual(saved, ['private']);
  assert.equal(museum.visibility, 'private');
});
