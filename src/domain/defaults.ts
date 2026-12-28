import type { Person, WorkspaceMeta } from './types';

export const WORKSPACE_VERSION = 1 as const;

export const DEFAULT_PEOPLE: readonly Person[] = [
  { id: 'person_you', name: 'You' },
  { id: 'person_alex', name: 'Alex' },
  { id: 'person_priya', name: 'Priya' },
  { id: 'person_sam', name: 'Sam' },
];

export function createDefaultPeople(): Person[] {
  return DEFAULT_PEOPLE.map((person) => ({ ...person }));
}

export function createFirstRunWorkspace(): WorkspaceMeta {
  return {
    version: WORKSPACE_VERSION,
    fields: [],
    people: createDefaultPeople(),
  };
}

export function createEmptyWorkspace(): WorkspaceMeta {
  return {
    version: WORKSPACE_VERSION,
    fields: [],
    people: [],
  };
}
