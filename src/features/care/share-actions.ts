import { Share } from 'react-native';

import { shareLinkUrl } from '@/api/endpoints/care-share';
import {
  createShareLink,
  expiryLabel,
  selectedSections,
  type LighthouseRecord,
  type ShareDraft,
  type ShareRecord,
} from '@/features/care/lighthouse-store';

export async function createAndShareLink(
  draft: ShareDraft,
  _record: LighthouseRecord,
  _createdBy: string,
): Promise<ShareRecord[]> {
  const { shares, token } = await createShareLink(draft);
  if (!token) throw new Error('Could not create that share link.');
  const sections = selectedSections(draft.sections)
    .map((row) => row.hidden)
    .join(', ');
  const who = draft.recipient.trim() || 'a carer';
  await Share.share({
    title: 'Lighthouse share link',
    message: `Lighthouse for a carer (${who}). View only · ${expiryLabel(draft.expiry)}. Includes: ${sections}. ${shareLinkUrl(token)}`,
  });
  return shares;
}
