export interface TravelEvent {
  readonly id: string;
  readonly museumId: string;
  readonly memoryId: string;
  readonly title: string;
  readonly startedOn: string;
  readonly endedOn: string;
  readonly timezoneId: string;
  readonly note: string | null;
}

export interface PlaceVisit {
  readonly id: string;
  readonly travelEventId: string;
  readonly geoUnitId: string;
  readonly memoryId: string;
  readonly visitedOn: string;
  readonly note: string | null;
  readonly sortOrder: number;
}

export function validateTravelDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`)) ||
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) {
    throw new Error('日期必须是真实的 YYYY-MM-DD 日期');
  }
  return value;
}

export function validateTravelNote(value: string | null | undefined): string | null {
  const note = value?.trim() || null;
  if (note && note.length > 20000) throw new Error('旅行文字最多 20000 个字符');
  return note;
}

export function createTravelEvent(input: TravelEvent): TravelEvent {
  const title = input.title.trim();
  if (!title || title.length > 200) throw new Error('旅行标题需要 1 到 200 个字符');
  validateTravelDate(input.startedOn);
  validateTravelDate(input.endedOn);
  if (input.endedOn < input.startedOn) throw new Error('结束日期不能早于开始日期');
  try { new Intl.DateTimeFormat('en', { timeZone: input.timezoneId }); }
  catch { throw new Error('旅行时区无效'); }
  return { ...input, title, note: validateTravelNote(input.note) };
}

export function createPlaceVisit(input: PlaceVisit, event: TravelEvent): PlaceVisit {
  validateTravelDate(input.visitedOn);
  if (input.visitedOn < event.startedOn || input.visitedOn > event.endedOn) throw new Error('到访日期必须在旅行日期范围内');
  if (input.travelEventId !== event.id) throw new Error('地点不属于这次旅行');
  if (!Number.isSafeInteger(input.sortOrder) || input.sortOrder < 0) throw new Error('到访顺序无效');
  return { ...input, note: validateTravelNote(input.note) };
}
