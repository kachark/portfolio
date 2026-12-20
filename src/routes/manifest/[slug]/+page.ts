import { error } from '@sveltejs/kit';
import { entries as allEntries, getEntry } from '$lib/content';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => allEntries.map((e) => ({ slug: e.slug }));

export const load: PageLoad = ({ params }) => {
  const found = getEntry(params.slug);
  if (!found) error(404, 'Not on the manifest');
  return { slug: params.slug, title: found.entry.title };
};
