import type {
  GeoRelationRepository,
  GeoUnitRepository,
  LocalStore,
} from '@lifemuseum/contracts';
import {
  createUserGeoRelation,
  type GeoRelationState,
  type GeoUnit,
  type UserGeoRelation,
} from '@lifemuseum/domain';

export interface TravelPorts {
  readonly store: LocalStore;
  readonly units: GeoUnitRepository;
  readonly relations: GeoRelationRepository;
  newId(): string;
}

export interface TravelSnapshot {
  readonly units: readonly GeoUnit[];
  readonly relations: readonly UserGeoRelation[];
}

export interface SetGeoRelationInput {
  readonly museumId: string;
  readonly geoUnitId: string;
  readonly state: GeoRelationState;
  readonly firstDate?: string | null;
  readonly lastDate?: string | null;
  readonly visitCount?: number;
  readonly note?: string | null;
}

export async function persistGeoFixtures(
  ports: TravelPorts,
  fixtures: readonly GeoUnit[],
): Promise<number> {
  await ports.store.transaction(async (tx) => {
    for (const unit of fixtures) {
      await ports.units.upsertFixture(unit, tx);
    }
  });
  return fixtures.length;
}

export async function buildTravelSnapshot(ports: TravelPorts, museumId: string): Promise<TravelSnapshot> {
  const [units, relations] = await Promise.all([
    ports.units.listAll(),
    ports.relations.listForMuseum(museumId),
  ]);
  return { units, relations };
}

export async function setGeoRelation(
  ports: TravelPorts,
  input: SetGeoRelationInput,
): Promise<UserGeoRelation> {
  const unit = await ports.units.findById(input.geoUnitId);
  if (!unit) throw new Error('Geo unit does not exist in the local catalog');
  const existing = await ports.relations.findByUnit(input.museumId, input.geoUnitId, input.state);
  const relation = createUserGeoRelation({
    id: existing?.id ?? ports.newId(),
    museumId: input.museumId,
    geoUnitId: input.geoUnitId,
    relationState: input.state,
    firstDate: input.firstDate === undefined ? existing?.firstDate ?? null : input.firstDate,
    lastDate: input.lastDate === undefined ? existing?.lastDate ?? null : input.lastDate,
    visitCount: input.visitCount ?? existing?.visitCount ?? (input.state === 'visited' ? 1 : 0),
    note: input.note === undefined ? existing?.note ?? null : input.note,
  });

  return ports.store.transaction(async (tx) => {
    if (input.state === 'planned_next') {
      await ports.relations.clearPlannedNext(input.museumId, tx);
    }
    await ports.relations.save(relation, tx);
    return relation;
  });
}

export async function clearGeoRelation(
  ports: TravelPorts,
  input: { museumId: string; relationId: string },
): Promise<void> {
  const relation = await ports.relations.findById(input.relationId);
  if (!relation || relation.museumId !== input.museumId) {
    throw new Error('Geo relation does not belong to this museum');
  }
  await ports.store.transaction(async (tx) => {
    await ports.relations.clear(input.relationId, tx);
  });
}
