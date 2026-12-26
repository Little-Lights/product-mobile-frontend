import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';

import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { InfoRow, SectionLabel, ToggleRow } from '@/features/profile/components/parts';
import { useSpacePrefs, writeSpace, type SpacePrefs } from '@/features/profile/stores/space-store';
import { useCoinPrefs, useJar } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const SLEEP_TIMES = ['Off', '7:00 pm', '7:30 pm', '8:00 pm', '8:30 pm', '9:00 pm'];
const COIN_CAPS = [5, 10, 15, 20, 30];

type Sheet = 'sleep' | 'coins' | null;

export function SpaceScreen() {
  const router = useRouter();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const jar = useJar(childId);
  const prefs = useCoinPrefs(childId);
  const name = firstWord(activeChild?.name) || 'Child';
  const { space, loaded } = useSpacePrefs(childId);
  const [sheet, setSheet] = useState<Sheet>(null);
  const ask = jar.data ? !jar.data.auto_approve : false;
  const loading = childId > 0 && ((jar.isPending && !jar.data) || !loaded);

  function save(next: SpacePrefs) {
    void writeSpace(childId, next);
  }

  return (
    <Screen>
      <TopBar title={`${name}'s space`} onBack={() => router.back()} />
      {!online ? <OfflineBanner onRetry={() => void jar.refetch()} /> : null}
      {childId === 0 ? <Text variant="t2">Choose a child on Profile first.</Text> : null}
      {loading ? <SkeletonRows rows={4} /> : null}
      {jar.isError && !jar.data ? (
        <ErrorState title="This space didn't load" onRetry={() => void jar.refetch()} />
      ) : null}
      {!loading && loaded && childId > 0 ? (
        <>
          <SectionLabel>Bedtime</SectionLabel>
          <List>
            <InfoRow
              title="Pip goes to sleep"
              detail={space.sleepLabel === 'Off' ? 'Child mode stays open at night' : 'Shows a goodnight screen until 6:00 am'}
              value={space.sleepLabel}
              onPress={() => setSheet('sleep')}
              last
            />
          </List>
          <SectionLabel>Coins & shop</SectionLabel>
          <List>
            <ToggleRow
              title="Ask me before coins"
              detail="You get a quick yes on your phone"
              on={ask}
              disabled={!jar.data || prefs.isPending}
              onPress={() => prefs.mutate(ask)}
            />
            <ToggleRow
              title="Pip's shop is open"
              detail={space.shopOpen ? 'Child can spend coins in Pip’s shop' : 'Pip’s shop is resting on this device'}
              on={space.shopOpen}
              onPress={() => save({ ...space, shopOpen: !space.shopOpen })}
            />
            <InfoRow
              title="Most coins in a day"
              detail="Daily guide shown on Rewards"
              value={String(space.coinCap)}
              onPress={() => setSheet('coins')}
              last
            />
          </List>
          <SectionLabel>Feel</SectionLabel>
          <List>
            <ToggleRow
              title="Calm mode"
              detail="Softer colours and gentler motion in child mode"
              on={space.calm}
              onPress={() => save({ ...space, calm: !space.calm })}
            />
            <ToggleRow
              title="Pip reads everything aloud"
              detail="Auto-reads game prompts and feedback"
              on={space.aloud}
              onPress={() => save({ ...space, aloud: !space.aloud })}
              last
            />
          </List>
          <Text variant="t2" style={{ marginTop: 18, color: parent.color.ink2 }}>
            No streaks to lose, no ads, no buying with real money.
          </Text>
        </>
      ) : null}

      <ChoiceSheet
        title="Pip goes to sleep"
        open={sheet === 'sleep'}
        options={SLEEP_TIMES.map((label) => ({ id: label, label }))}
        selected={space.sleepLabel}
        onClose={() => setSheet(null)}
        onPick={(id) => {
          save({ ...space, sleepLabel: id });
          setSheet(null);
        }}
      />
      <ChoiceSheet
        title="Most coins in a day"
        open={sheet === 'coins'}
        options={COIN_CAPS.map((count) => ({ id: String(count), label: String(count) }))}
        selected={String(space.coinCap)}
        onClose={() => setSheet(null)}
        onPick={(id) => {
          save({ ...space, coinCap: Number(id) });
          setSheet(null);
        }}
      />
    </Screen>
  );
}

function ChoiceSheet({
  title,
  open,
  options,
  selected,
  onClose,
  onPick,
}: {
  title: string;
  open: boolean;
  options: { id: string; label: string }[];
  selected: string;
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <BottomSheet visible={open} onClose={onClose}>
      <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>{title}</Text>
      <View style={{ marginTop: 8 }}>
        {options.map((option) => {
          const on = option.id === selected;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: on }}
              onPress={() => onPick(option.id)}
              style={{
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                borderBottomWidth: 1,
                borderBottomColor: parent.color.border,
              }}>
              <Text style={{ flex: 1, ...geist('500'), fontSize: 16, color: parent.color.ink }}>{option.label}</Text>
              {on ? <Icon name="tick" size={18} color={parent.color.ink} /> : null}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}
