import { shareLinkUrl } from '@/api/endpoints/care-share';
import {
  createShareLink,
  type LighthouseRecord,
  type ShareDraft,
  type ShareRecord,
} from '@/features/care/stores/lighthouse-store';
import { shareContent } from '@/utils/share';

export async function createAndShareLink(
  draft: ShareDraft,
  _record: LighthouseRecord,
  _createdBy: string,
): Promise<{ shares: ShareRecord[]; token: string; created: ShareRecord }> {
  const result = await createShareLink(draft);
  if (!result.token) throw new Error('Could not create that share link.');
  return result;
}

export async function shareExistingLink(token: string): Promise<void> {
  const url = shareLinkUrl(token);
  await shareContent({
    title: 'Lighthouse',
    message: url,
    url,
  });
}
