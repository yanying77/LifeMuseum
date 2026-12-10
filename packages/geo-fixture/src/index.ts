import { createGeoUnit, type GeoCoordinates, type GeoLevel, type GeoUnit } from '@lifemuseum/domain';

interface FixtureInput {
  readonly id: string;
  readonly parentId: string | null;
  readonly level: GeoLevel;
  readonly name: string;
  readonly normalized: string;
  readonly countryCode?: string;
  readonly coordinates?: GeoCoordinates;
}

/**
 * Small curated fixture for the Spike only. Coordinates are approximate GCJ-02
 * display points; they are not survey data, administrative boundaries or POIs.
 */
const INPUTS: readonly FixtureInput[] = [
  { id: 'geo:world', parentId: null, level: 'world', name: '世界', normalized: '世界 world' },
  { id: 'geo:cn', parentId: 'geo:world', level: 'country', name: '中国', normalized: '中国 china cn', countryCode: 'CN', coordinates: { lat: 35.8617, lng: 104.1954 } },

  { id: 'geo:cn-bj', parentId: 'geo:cn', level: 'province', name: '北京市', normalized: '北京市 beijing bj', countryCode: 'CN', coordinates: { lat: 39.9042, lng: 116.4074 } },
  { id: 'geo:cn-bj-city', parentId: 'geo:cn-bj', level: 'city', name: '北京市区', normalized: '北京市区 beijing city', countryCode: 'CN', coordinates: { lat: 39.9042, lng: 116.4074 } },

  { id: 'geo:cn-sh', parentId: 'geo:cn', level: 'province', name: '上海市', normalized: '上海市 shanghai sh', countryCode: 'CN', coordinates: { lat: 31.2304, lng: 121.4737 } },
  { id: 'geo:cn-sh-city', parentId: 'geo:cn-sh', level: 'city', name: '上海市区', normalized: '上海市区 shanghai city', countryCode: 'CN', coordinates: { lat: 31.2304, lng: 121.4737 } },

  { id: 'geo:cn-gd', parentId: 'geo:cn', level: 'province', name: '广东省', normalized: '广东省 guangdong gd', countryCode: 'CN', coordinates: { lat: 23.3315, lng: 113.1196 } },
  { id: 'geo:cn-gd-gz', parentId: 'geo:cn-gd', level: 'city', name: '广州市', normalized: '广州市 guangzhou gz', countryCode: 'CN', coordinates: { lat: 23.1291, lng: 113.2644 } },
  { id: 'geo:cn-gd-sz', parentId: 'geo:cn-gd', level: 'city', name: '深圳市', normalized: '深圳市 shenzhen sz', countryCode: 'CN', coordinates: { lat: 22.5431, lng: 114.0579 } },

  { id: 'geo:cn-sc', parentId: 'geo:cn', level: 'province', name: '四川省', normalized: '四川省 sichuan sc', countryCode: 'CN', coordinates: { lat: 30.6172, lng: 102.8890 } },
  { id: 'geo:cn-sc-cd', parentId: 'geo:cn-sc', level: 'city', name: '成都市', normalized: '成都市 chengdu cd', countryCode: 'CN', coordinates: { lat: 30.5728, lng: 104.0668 } },

  { id: 'geo:cn-zj', parentId: 'geo:cn', level: 'province', name: '浙江省', normalized: '浙江省 zhejiang zj', countryCode: 'CN', coordinates: { lat: 29.1559, lng: 120.2060 } },
  { id: 'geo:cn-zj-hz', parentId: 'geo:cn-zj', level: 'city', name: '杭州市', normalized: '杭州市 hangzhou hz', countryCode: 'CN', coordinates: { lat: 30.2741, lng: 120.1551 } },

  { id: 'geo:cn-hk', parentId: 'geo:cn', level: 'province', name: '中国香港', normalized: '中国香港 hong kong hk', countryCode: 'CN', coordinates: { lat: 22.3193, lng: 114.1694 } },
  { id: 'geo:cn-tw', parentId: 'geo:cn', level: 'province', name: '中国台湾', normalized: '中国台湾 taiwan tw', countryCode: 'CN', coordinates: { lat: 23.6978, lng: 120.9605 } },
  { id: 'geo:cn-tw-tp', parentId: 'geo:cn-tw', level: 'city', name: '台北市', normalized: '台北市 taipei tp', countryCode: 'CN', coordinates: { lat: 25.0330, lng: 121.5654 } },
];

export const GEO_FIXTURE: readonly GeoUnit[] = INPUTS.map((input) =>
  createGeoUnit({
    id: input.id,
    parentId: input.parentId,
    level: input.level,
    name: input.name,
    nameNormalized: input.normalized,
    countryCode: input.countryCode ?? null,
    providerNamespace: 'fixture',
    providerExternalId: input.id,
    coordinates: input.coordinates ?? null,
    dataVersion: 'v0',
  }),
);

const BY_ID = new Map(GEO_FIXTURE.map((unit) => [unit.id, unit]));

export function findGeoFixture(id: string): GeoUnit | undefined {
  return BY_ID.get(id);
}

export function searchGeoFixture(query: string, limit = 12): readonly GeoUnit[] {
  const needle = query.trim().toLocaleLowerCase('zh-CN');
  if (!needle) return [];
  return GEO_FIXTURE.filter((unit) => unit.nameNormalized.includes(needle)).slice(0, limit);
}
