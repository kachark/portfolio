import type { Component } from 'svelte';
import type { Entry, EntryMeta } from './types';

type Module = { metadata: EntryMeta; default: Component };

const modules = import.meta.glob<Module>('./entries/*.md', { eager: true });

const slugOf = (path: string) => path.split('/').pop()!.replace(/\.md$/, '');

export const entries: Entry[] = Object.entries(modules)
  .map(([path, mod]) => ({ ...mod.metadata, slug: slugOf(path) }))
  .sort((a, b) => a.order - b.order);

export function getEntry(slug: string): { entry: Entry; body: Component } | undefined {
  const hit = Object.entries(modules).find(([path]) => slugOf(path) === slug);
  if (!hit) return undefined;
  return { entry: { ...hit[1].metadata, slug }, body: hit[1].default };
}
