export * from './cinema';
export * from './events';
export * from './experience';
export * from './food';
export * from './gaming';
export * from './geo';
export * from './life';
export * from './lifelight';
export * from './music';
export * from './novel';
export * from './objects';
export * from './pets';
export * from './self';
export * from './social';
export * from './studio';
export * from './wishes';
export * from './work';
export * from './travel';

export type Visibility = 'private' | 'link_only' | 'discoverable';

export interface Museum {
  readonly id: string;
  readonly profileId: string;
  readonly name: string;
  readonly visibility: Visibility;
}

export function createMuseum(input: Pick<Museum, 'id' | 'profileId' | 'name'>): Museum {
  const name = input.name.trim();
  if (!name || name.length > 100) {
    throw new RangeError('Museum name must contain between 1 and 100 characters');
  }
  return { id: input.id, profileId: input.profileId, name, visibility: 'private' };
}

/** The person using this installation. Local only until the user opts into an account. */
export interface LocalProfile {
  readonly id: string;
  readonly displayName: string;
  readonly timezoneId: string;
  readonly locale: string;
}

export const DEFAULT_MUSEUM_NAME = '我的人生博物馆';

export function createLocalProfile(input: LocalProfile): LocalProfile {
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 80) {
    throw new RangeError('Profile name must contain between 1 and 80 characters');
  }
  if (!input.timezoneId.trim()) throw new RangeError('Timezone is required');
  if (!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(input.locale)) {
    throw new RangeError(`Unsupported locale: ${input.locale}`);
  }
  return { id: input.id, displayName, timezoneId: input.timezoneId, locale: input.locale };
}
