import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bootstrapLocalMuseum } from '@lifemuseum/application';
import type { Repositories, SqlLocalStore } from '@lifemuseum/local-store';
import { createUuidV7 } from '@lifemuseum/local-store';
import { DEFAULT_MUSEUM_NAME, createLocalProfile } from '@lifemuseum/domain';
import { nodeRandomFill } from './node-sqlite-driver';

export interface StoreHandle {
  /** Already opened and migrated. */
  readonly store: SqlLocalStore;
  readonly repositories: Repositories;
  /** Closes the connection and opens a new one over the same stored data. */
  reopen(): Promise<StoreHandle>;
  /** Closes the connection and removes the storage location. */
  dispose(): Promise<void>;
}

export interface ContractOptions {
  readonly name: string;
  create(): Promise<StoreHandle>;
}

const newId = () => createUuidV7(Date.now(), nodeRandomFill);

function bootstrap(handle: StoreHandle) {
  return bootstrapLocalMuseum({
    store: handle.store,
    profiles: handle.repositories.profiles,
    museums: handle.repositories.museums,
    halls: handle.repositories.halls,
    newId,
    timezoneId: 'Asia/Shanghai',
    locale: 'zh-CN',
  });
}

/**
 * The same assertions must pass for every LocalStore adapter. A platform that
 * cannot satisfy this suite is not allowed to ship, because the difference will
 * otherwise show up as a lost record on a real device.
 */
export function runLocalStoreContract(options: ContractOptions): void {
  const scope = options.name;

  test(`${scope}: Schema V0 applies once and the database passes integrity checks`, async () => {
    const handle = await options.create();
    try {
      // create() already migrated; a second call must be a no-op, not an error.
      await handle.store.migrate();
      const report = await handle.store.integrityCheck();
      assert.deepEqual(report.errors, []);
      assert.equal(report.valid, true);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: first run creates one profile, one museum and the cinema entrance`, async () => {
    const handle = await options.create();
    try {
      const first = await bootstrap(handle);
      assert.equal(first.created, true);
      assert.equal(first.museum.name, DEFAULT_MUSEUM_NAME);
      assert.equal(first.museum.visibility, 'private');
      assert.deepEqual(first.entrances.map((entrance) => entrance.hallCode), ['cinema', 'travel']);
      assert.equal(first.entrances[0]!.entranceState, 'visible');

      const second = await bootstrap(handle);
      assert.equal(second.created, false);
      assert.equal(second.museum.id, first.museum.id);
      assert.equal(second.profile.id, first.profile.id);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: the hall registry seeds 22 halls and re-seeding never duplicates them`, async () => {
    const handle = await options.create();
    try {
      await bootstrap(handle);
      await bootstrap(handle);
      const row = await handle.store.first<{ total: number | string }>('SELECT COUNT(*) AS total FROM hall');
      assert.equal(Number(row?.total), 22);
      const duplicate = await handle.store.first<{ total: number | string }>(
        'SELECT COUNT(*) AS total FROM (SELECT code FROM hall GROUP BY code HAVING COUNT(*) > 1) AS duplicated',
      );
      assert.equal(Number(duplicate?.total), 0);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: records survive closing and reopening the database`, async () => {
    const handle = await options.create();
    let reopened: StoreHandle | null = null;
    try {
      const first = await bootstrap(handle);
      await handle.store.close();
      reopened = await handle.reopen();

      const museum = await reopened.repositories.museums.findById(first.museum.id);
      assert.equal(museum?.name, DEFAULT_MUSEUM_NAME);
      const profile = await reopened.repositories.profiles.findPrimary();
      assert.equal(profile?.id, first.profile.id);
      const entrances = await reopened.repositories.halls.listForMuseum(first.museum.id);
      assert.deepEqual(entrances.map((entrance) => entrance.hallCode), ['cinema', 'travel']);
    } finally {
      if (reopened) await reopened.dispose();
      else await handle.dispose();
    }
  });

  test(`${scope}: a failed transaction leaves no partial record behind`, async () => {
    const handle = await options.create();
    try {
      const profile = createLocalProfile({
        id: newId(),
        displayName: '临时',
        timezoneId: 'Asia/Shanghai',
        locale: 'zh-CN',
      });
      await assert.rejects(
        handle.store.transaction(async (tx) => {
          await handle.repositories.profiles.save(profile, tx);
          throw new Error('simulated failure after write');
        }),
        /simulated failure/,
      );
      assert.equal(await handle.repositories.profiles.findPrimary(), null);
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: enabling an unknown hall is rejected instead of writing a dangling row`, async () => {
    const handle = await options.create();
    try {
      const { museum } = await bootstrap(handle);
      await assert.rejects(
        () => handle.repositories.halls.enable(museum.id, 'health', 99),
        /unknown hall/i,
      );
    } finally {
      await handle.dispose();
    }
  });

  test(`${scope}: concurrent transactions are serialised, not interleaved`, async () => {
    const handle = await options.create();
    try {
      const { museum } = await bootstrap(handle);
      const before = await handle.store.first<{ row_version: number | string }>(
        'SELECT row_version FROM museum WHERE id = ?',
        [museum.id],
      );
      await Promise.all([
        handle.store.transaction(async (tx) => handle.repositories.museums.save({ ...museum, name: '第一次' }, tx)),
        handle.store.transaction(async (tx) => handle.repositories.museums.save({ ...museum, name: '第二次' }, tx)),
      ]);
      const after = await handle.store.first<{ row_version: number | string; name: string }>(
        'SELECT row_version, name FROM museum WHERE id = ?',
        [museum.id],
      );
      assert.equal(Number(after?.row_version), Number(before?.row_version) + 2);
      assert.equal(after?.name, '第二次');
    } finally {
      await handle.dispose();
    }
  });
}
