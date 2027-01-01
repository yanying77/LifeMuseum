import { createNodeSqliteHandle, runNovelMusicContract } from './index';

runNovelMusicContract({ name: 'node-sqlite novel & music', create: () => createNodeSqliteHandle() });
