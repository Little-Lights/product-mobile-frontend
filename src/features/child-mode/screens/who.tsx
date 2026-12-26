import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { getChildPin } from '@/api/endpoints/auth';
import { ApiError, messageFor } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { OfflineBanner } from '@/components/ui/banner';
import { IconButton } from '@/components/ui/top-bar';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ageLabel } from '@/features/child/lib/format';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent, shadow } from '@/theme/tokens';
import { useLayout } from '@/theme/useLayout';
import { mediaUrl } from '@/utils/media';

export function WhoIsPlaying() {
  const router = useRouter();
  const layout = useLayout();
  const online = useOnline();
  const toast = useToast();
  const { children, setActiveChildId } = useSession();
  const [busyId, setBusyId] = useState(0);
  const [failed, setFailed] = useState(false);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today' as Href);
  }

  async function choose(child: ChildRead) {
    if (busyId) return;
    setActiveChildId(child.id);
    setBusyId(child.id);
    setFailed(false);
    try {
      const status = await getChildPin(child.id);
      if (status.pin_set) {
        router.push({ pathname: '/handover/give', params: { childId: String(child.id) } });
      } else {
        router.push({ pathname: '/handover/pin', params: { childId: String(child.id), intent: 'set' } });
      }
    } catch (caught) {
      setFailed(true);
      toast.show({ title: caught instanceof ApiError ? caught.message : messageFor('internal_error') });
    } finally {
      setBusyId(0);
    }
  }

  const width = layout.device === 'tablet' ? 220 : (Math.min(layout.width, 480) - layout.pad * 2 - 12) / 2;

  return (
    <View style={{ flex: 1, backgroundColor: parent.color.bg, paddingTop: layout.insets.top + 7 }}>
      <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: layout.pad, flex: 1 }}>
        <View style={{ height: 56, justifyContent: 'center' }}>
          <IconButton name="close-x" label="Close" onPress={close} />
        </View>
        {!online ? <OfflineBanner onRetry={() => setFailed(false)} /> : null}
        <Text accessibilityRole="header" variant="title" style={{ marginTop: 8 }}>
          Who is playing?
        </Text>
        <Text style={{ marginTop: 6, fontSize: 16, lineHeight: 22, color: parent.color.ink2 }}>
          Tap the child you're giving the phone to.
        </Text>
        {children.length === 0 ? (
          <View style={{ marginTop: 28 }}>
            {failed || !online ? (
              <ErrorState
                title="Children didn't load"
                body={online ? 'Check your internet and try again.' : "You're offline. Child mode needs a connection the first time."}
                onRetry={close}
              />
            ) : (
              <EmptyState title="No child yet" body="Add a child in Profile, then hand them the phone." />
            )}
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 22 }}>
            {children.map((child) => {
              const age = ageLabel(child.age, child.birth_date);
              return (
                <Pressable
                  key={child.id}
                  accessibilityRole="button"
                  accessibilityLabel={age ? `${child.name}, ${age}` : child.name}
                  disabled={busyId > 0}
                  onPress={() => void choose(child)}
                  style={({ pressed }) => ({
                    width,
                    minHeight: 210,
                    borderRadius: 22,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border,
                    alignItems: 'center',
                    paddingTop: 18,
                    paddingBottom: 16,
                    paddingHorizontal: 10,
                    opacity: pressed || busyId === child.id ? 0.85 : 1,
                    ...shadow('e1'),
                  })}>
                  <Avatar uri={mediaUrl(child.avatar_url)} name={child.name} size={96} />
                  <Text style={{ marginTop: 12, ...geist('700'), fontSize: 18, letterSpacing: -0.3, color: parent.color.ink }} numberOfLines={1}>
                    {child.name}
                  </Text>
                  {age ? (
                    <Text style={{ marginTop: 4, fontSize: 14, color: parent.color.ink3 }}>{age}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}
