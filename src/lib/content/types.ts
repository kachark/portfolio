/** Which drifting object outside the porthole stands for an entry. */
export type ObjectId = 'satellite' | 'humanoid' | 'vehicle' | 'swarm' | 'poodle';

export type EntryKind = 'work' | 'research' | 'personal';

export interface EntryMeta {
  title: string;
  kind: EntryKind;
  object: ObjectId;
  /** One line, shown in the manifest and on hover. */
  summary: string;
  org?: string;
  period?: string;
  /** Sort order in the manifest; lower first. */
  order: number;
  links?: { label: string; href: string }[];
}

export interface Entry extends EntryMeta {
  slug: string;
}
