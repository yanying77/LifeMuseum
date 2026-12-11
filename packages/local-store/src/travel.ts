import type { TravelRecordRepository } from '@lifemuseum/contracts';
import type { PlaceVisit, TravelEvent } from '@lifemuseum/domain';
import type { RepositoryContext } from './repository-context';

interface EventRow {
  id: string; museum_id: string; memory_id: string; title: string;
  started_on: string; ended_on: string; timezone_id: string; note: string | null;
}
interface VisitRow {
  id: string; travel_event_id: string; geo_unit_id: string; memory_id: string;
  visited_on: string; note: string | null; sort_order: number | string;
}
const eventColumns = 'id, museum_id, memory_id, title, started_on, ended_on, timezone_id, note';
const visitColumns = 'id, travel_event_id, geo_unit_id, memory_id, visited_on, note, sort_order';
const toEvent = (row: EventRow): TravelEvent => ({ id: row.id, museumId: row.museum_id, memoryId: row.memory_id,
  title: row.title, startedOn: row.started_on, endedOn: row.ended_on, timezoneId: row.timezone_id, note: row.note });
const toVisit = (row: VisitRow): PlaceVisit => ({ id: row.id, travelEventId: row.travel_event_id, geoUnitId: row.geo_unit_id,
  memoryId: row.memory_id, visitedOn: row.visited_on, note: row.note, sortOrder: Number(row.sort_order) });

export function createTravelRecordRepository(context: RepositoryContext): TravelRecordRepository {
  return {
    async save(event) {
      const timestamp = context.now();
      await context.db.run(`INSERT INTO travel_event (${eventColumns}, row_version, origin_device_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET title = excluded.title, started_on = excluded.started_on,
          ended_on = excluded.ended_on, note = excluded.note, updated_at = excluded.updated_at,
          row_version = travel_event.row_version + 1`,
      [event.id, event.museumId, event.memoryId, event.title, event.startedOn, event.endedOn, event.timezoneId, event.note,
        context.deviceId, timestamp, timestamp]);
    },
    async findById(id, includeTrashed = false) {
      const row = await context.db.first<EventRow>(`SELECT ${eventColumns} FROM travel_event WHERE id = ?${includeTrashed ? '' : ' AND deleted_at IS NULL'}`, [id]);
      return row ? toEvent(row) : null;
    },
    async listForMuseum(museumId, trashed = false) {
      const rows = await context.db.all<EventRow>(`SELECT ${eventColumns} FROM travel_event
        WHERE museum_id = ? AND deleted_at IS ${trashed ? 'NOT ' : ''}NULL ORDER BY started_on DESC, created_at DESC, id`, [museumId]);
      return rows.map(toEvent);
    },
    async saveVisit(visit) {
      const timestamp = context.now();
      await context.db.run(`INSERT INTO place_visit (${visitColumns}, row_version, origin_device_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [visit.id, visit.travelEventId, visit.geoUnitId, visit.memoryId, visit.visitedOn, visit.note, visit.sortOrder,
        context.deviceId, timestamp, timestamp]);
    },
    async listVisits(eventId) {
      const rows = await context.db.all<VisitRow>(`SELECT ${visitColumns} FROM place_visit WHERE travel_event_id = ? ORDER BY sort_order`, [eventId]);
      return rows.map(toVisit);
    },
    async setTrashed(id, trashed) {
      const now = context.now();
      const deleted = trashed ? now : null;
      await context.db.run('UPDATE travel_event SET deleted_at = ?, updated_at = ?, row_version = row_version + 1 WHERE id = ?', [deleted, now, id]);
      await context.db.run('UPDATE place_visit SET deleted_at = ?, updated_at = ?, row_version = row_version + 1 WHERE travel_event_id = ?', [deleted, now, id]);
      await context.db.run(`UPDATE memory SET deleted_at = ?, lifecycle_state = ?, updated_at = ?, row_version = row_version + 1
        WHERE id IN (SELECT memory_id FROM travel_event WHERE id = ? UNION SELECT memory_id FROM place_visit WHERE travel_event_id = ?)`,
      [deleted, trashed ? 'trashed' : 'active', now, id, id]);
    },
  };
}
