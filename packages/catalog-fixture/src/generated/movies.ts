// Generated from fixtures/catalog/movies.json. Verify equality in tests.
export interface FixtureMovie {
  readonly id: string;
  readonly title: string;
  readonly year: number | null;
  readonly kind: import('@lifemuseum/domain').WorkType;
  readonly source: 'synthetic';
}

export const FIXTURE_MOVIES: readonly FixtureMovie[] = [
  {"id":"fixture:movie-001","title":"海边的放映机","year":2024,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-002","title":"海边的放映机","year":1988,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-003","title":"雨后的🌈车站","year":2022,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-004","title":"一个很长很长的片名，用来验证超长标题在搜索结果和作品详情中不会撑破布局","year":2021,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-005","title":"没有年份的旧片","year":null,"kind":"movie","source":"synthetic"},
  {"id":"fixture:series-001","title":"长夜列车","year":2023,"kind":"series","source":"synthetic"},
  {"id":"fixture:series-002","title":"第七码头","year":2020,"kind":"series","source":"synthetic"},
  {"id":"fixture:anime-001","title":"星海信笺","year":2022,"kind":"anime","source":"synthetic"},
  {"id":"fixture:anime-002","title":"机械之心","year":2024,"kind":"anime","source":"synthetic"},
  {"id":"fixture:anime-003","title":"樱花与旧电台","year":2019,"kind":"anime","source":"synthetic"},
  {"id":"fixture:variety-001","title":"周末放映室","year":2024,"kind":"variety","source":"synthetic"},
  {"id":"fixture:variety-002","title":"深夜厨房","year":2021,"kind":"variety","source":"synthetic"},
  {"id":"fixture:documentary-001","title":"山那边","year":2023,"kind":"documentary","source":"synthetic"},
  {"id":"fixture:documentary-002","title":"潮汐之间","year":2018,"kind":"documentary","source":"synthetic"},
  {"id":"fixture:short_drama-001","title":"七分钟夏天","year":2025,"kind":"short_drama","source":"synthetic"},
  {"id":"fixture:short_drama-002","title":"最后一通电话","year":2024,"kind":"short_drama","source":"synthetic"},
  {"id":"fixture:movie-006","title":"纸船向北","year":2022,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-007","title":"第七盏路灯","year":2023,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-008","title":"月台上的蓝色","year":2024,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-009","title":"慢速星光","year":2025,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-010","title":"向海的门","year":2021,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-011","title":"周三的风","year":2022,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-012","title":"小城来电","year":2023,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-013","title":"玻璃花房","year":2024,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-014","title":"云的另一侧","year":2025,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-015","title":"凌晨两点的灯","year":2021,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-016","title":"冬天的邮差","year":2022,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-017","title":"一张旧地图","year":2023,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-018","title":"落日还在路上","year":2024,"kind":"movie","source":"synthetic"},
  {"id":"fixture:movie-019","title":"晚餐以后","year":2025,"kind":"movie","source":"synthetic"},
];
