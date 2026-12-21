/** Which drifting object outside the window stands for an entry. */
export type ObjectId = 'satellite' | 'humanoid' | 'vehicle' | 'swarm' | 'poodle';

/** Things inside the cabin that open entries. */
export type CabinItemId = 'figurine' | 'polaroids' | 'badge';

export type EntryKind = 'work' | 'research' | 'personal';

export interface EntryMeta {
  title: string;
  kind: EntryKind;
  object: ObjectId | CabinItemId;
  /** One line, shown in the manifest and on hover. */
  summary: string;
  role?: string;
  org?: string;
  period?: string;
  /** Sort order in the manifest; lower first. */
  order: number;
  links?: { label: string; href: string }[];
}

export interface Entry extends EntryMeta {
  slug: string;
}

/** An entry whose object drifts outside the window. */
export interface DriftingEntry extends Entry {
  object: ObjectId;
}
