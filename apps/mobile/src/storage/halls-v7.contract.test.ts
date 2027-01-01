import {
  createNodeSqliteHandle,
  runHallsV7Contract,
  runNovelMusicContract,
  runStudioContract,
} from '@lifemuseum/test-kit';

runStudioContract({ name: 'mobile-sqlite studio', create: () => createNodeSqliteHandle() });
runNovelMusicContract({ name: 'mobile-sqlite novel & music', create: () => createNodeSqliteHandle() });
runHallsV7Contract({ name: 'mobile-sqlite gaming, food & self', create: () => createNodeSqliteHandle() });
