import type { QueryClient } from '@tanstack/react-query';

import { keys } from '@/queries/keys';

export function refreshChildPlans(client: QueryClient, childId: number): void {
  if (childId < 1) return;
  void client.invalidateQueries({ queryKey: keys.schedule(childId) });
  void client.invalidateQueries({ queryKey: ['day', childId] });
  void client.invalidateQueries({ queryKey: ['week', childId] });
  void client.invalidateQueries({ queryKey: keys.dayItems(childId) });
  void client.invalidateQueries({ queryKey: ['summary', childId] });
  void client.invalidateQueries({ queryKey: ['coins', childId] });
  void client.invalidateQueries({ queryKey: keys.progress(childId) });
  void client.invalidateQueries({ queryKey: keys.feed(childId) });
  void client.invalidateQueries({ queryKey: keys.library });
  void client.invalidateQueries({ queryKey: keys.libraryChild(childId) });
}
