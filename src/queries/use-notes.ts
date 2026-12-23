import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { listNotes } from '@/api/endpoints/notes';
import { noteListSchema, type NoteList } from '@/api/schemas';
import { cacheGet, cachePut } from '@/offline/store';
import { keys } from '@/queries/keys';

const notesCacheSchema = z.object({
  savedAt: z.string(),
  page: noteListSchema,
});

function notesCacheKey(childId: number): string {
  return `notes:${childId}`;
}

export function useNotes(childId: number, skillId?: number) {
  return useQuery({
    queryKey: keys.notes(childId, skillId),
    queryFn: async ({ signal }) => {
      const page = await listNotes(childId, skillId != null ? { skill_id: skillId } : undefined, signal);
      if (skillId == null) {
        const savedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        await cachePut(notesCacheKey(childId), JSON.stringify({ savedAt, page }));
      }
      return page;
    },
    enabled: childId > 0,
  });
}

export function useCachedNotes(childId: number): { savedAt: string; page: NoteList } | null {
  const [cached, setCached] = useState<{ savedAt: string; page: NoteList } | null>(null);
  useEffect(() => {
    let live = true;
    void cacheGet(notesCacheKey(childId))
      .then((raw) => {
        if (!live || !raw) {
          if (live) setCached(null);
          return;
        }
        try {
          const parsed = notesCacheSchema.safeParse(JSON.parse(raw));
          if (live) setCached(parsed.success ? parsed.data : null);
        } catch {
          if (live) setCached(null);
        }
      })
      .catch(() => {
        if (live) setCached(null);
      });
    return () => {
      live = false;
    };
  }, [childId]);
  return cached;
}
