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
