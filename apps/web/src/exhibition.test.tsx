import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { TravelTimelineEntry } from '@lifemuseum/application';
import { createGeoUnit, createUserGeoRelation } from '@lifemuseum/domain';
import { buildPlaceExhibits, ROOM_LABELS } from './museum/exhibition-model';

const unit = createGeoUnit({ id: 'place-a', parentId: null, level: 'city', name: '示例地点', countryCode: 'CN', providerNamespace: null, providerExternalId: null, coordinates: null, dataVersion: null });
function relation(state: 'visited'|'lived'|'want_to_go'|'planned_next', count = 0) {
  return createUserGeoRelation({id: `relation-${state}`, museumId: 'museum', geoUnitId: unit.id, relationState: state, firstDate: null, lastDate: null, visitCount: count, note: null });
}
function trip(id: string): TravelTimelineEntry {
  return { event: {id, museumId:'museum',memoryId:`memory-${id}`,title:'示例旅行',startedOn:'2026-12-01',endedOn:'2026-12-02',timezoneId:'Asia/Shanghai',note:null},
    visits: [0,1].map((index)=>({id:`visit-${id}-${index}`,travelEventId:id,geoUnitId:unit.id,memoryId:`memory-${id}-${index}`,visitedOn:'2026-12-01',note:null,sortOrder:index,placeName:unit.name})), media: [] };
}

test('empty records do not fabricate exhibits',()=>{
  assert.deepEqual(buildPlaceExhibits([],[],[unit]),[]);
});
test('future travel wishes are not presented as visited places',()=>{
  assert.deepEqual(buildPlaceExhibits([],[relation('want_to_go'),relation('planned_next')],[unit]),[]);
});
test('a place is deduplicated and retains explicit visit count and unique trip links',()=>{
  const result=buildPlaceExhibits([trip('trip-a'),trip('trip-b')],[relation('visited',3),relation('lived',1)],[unit]);
  assert.deepEqual(result,[{id:unit.id,name:unit.name,visits:3,travelIds:['trip-a','trip-b']}]);
});
test('trip count does not invent a manual visited count and source arrays stay unchanged',()=>{
  const trips=[trip('trip-a')];
  const before=JSON.stringify(trips);
  const result=buildPlaceExhibits(trips,[],[]);
  assert.equal(result[0]?.visits,0);
  assert.equal(JSON.stringify(trips),before);
});
test('scene labels describe a cinema, novel, music, gaming, travel, food, lifelight and studio exhibit rather than engineering internals',()=>{
  assert.equal(ROOM_LABELS.cinema,'放映厅');
  assert.equal(ROOM_LABELS.novel,'小说书房');
  assert.equal(ROOM_LABELS.music,'音乐唱片室');
  assert.equal(ROOM_LABELS.gaming,'街机卡带室');
  assert.equal(ROOM_LABELS.travel,'旅行展台');
  assert.equal(ROOM_LABELS.food,'风味手帐台');
  assert.equal(ROOM_LABELS.lifelight,'生命之光');
  assert.equal(ROOM_LABELS.studio,'光影画廊');
});
