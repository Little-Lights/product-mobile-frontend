import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { ApiError, messageFor } from '@/api/errors';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { OfflineBanner } from '@/components/ui/banner';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { giveBody } from '@/features/child/lib/format';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { fontFamily, geist, parent } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';

export function GivePhone({ childId }: { childId: number }) {
  const router = useRouter();
  const layout = useLayout();
  const online = useOnline();
  const toast = useToast();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const child = session.children.find((row) => row.id === childId) ?? null;
  const name = child?.name?.trim() ?? '';

  function leave() {
    router.replace('/(tabs)/today' as Href);
  }

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 7 }}>
      <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: layout.pad, flex: 1 }}>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={leave} />
        </View>
        {!online ? <OfflineBanner onRetry={() => undefined} /> : null}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 24 }}>
          <View
            style={{
              width: 168,
              height: 168,
              borderRadius: 84,
              backgroundColor: parent.color.surface,
              borderWidth: 6,
              borderColor: '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 24px -12px rgba(60,40,20,0.35)',
            }}>
            <Avatar uri={mediaUrl(child?.avatar_url)} name={name} size={148} />
          </View>
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 28,
              textAlign: 'center',
              ...geist('600'),
              fontSize: 28,
              lineHeight: 34,
              letterSpacing: -0.8,
              color: parent.color.ink,
            }}>
            {name ? `Give the phone to ${name}` : 'Give the phone'}
          </Text>
          <Text
            style={{
              marginTop: 10,
              textAlign: 'center',
              fontFamily: fontFamily.geist400,
              fontSize: 16,
              lineHeight: 23,
              color: parent.color.ink2,
              paddingHorizontal: 12,
            }}>
            {giveBody(child?.pronouns, name)}
          </Text>
        </View>
        <View style={{ paddingBottom: Math.max(layout.insets.bottom, 12) + 8, gap: 4 }}>
          <Button
            label="Start"
            icon="play-filled"
            loading={busy}
            disabled={!child || !online}
            onPress={() => {
              if (!child) return;
              setBusy(true);
              void session
                .enterChild(child.id)
                .catch((caught: unknown) => {
                  const title = caught instanceof ApiError ? caught.message : messageFor('internal_error');
                  if (caught instanceof ApiError && caught.code === 'pin_not_set') {
                    router.replace({ pathname: '/handover/pin', params: { childId: String(child.id), intent: 'set' } });
                    return;
                  }
                  toast.show({ title });
                })
                .finally(() => setBusy(false));
            }}
          />
          <Button label="Not now" variant="ghost" onPress={leave} />
        </View>
      </View>
    </View>
  );
}
