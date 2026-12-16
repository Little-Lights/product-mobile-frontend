import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';

import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { holdLine, linesFor } from '@/features/child-lines';
import { InfoRow, SectionLabel, ToggleRow } from '@/features/profile/parts';
import { quietCount, readSpace, writeSpace, type SpacePrefs } from '@/features/profile/space-store';
import { useCoinPrefs, useJar } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const PLAY_MINUTES = [10, 15, 20, 30, 45];
const SLEEP_TIMES = ['7:00 pm', '7:30 pm', '8:00 pm', '8:30 pm', '9:00 pm'];
const COIN_CAPS = [5, 10, 15, 20, 30];
const QUIET = ['School hours', 'Mealtimes'];

type Sheet = 'play' | 'sleep' | 'quiet' | 'coins' | null;

export function SpaceScreen() {
  const router = useRouter();
  const online = useOnline();
  const { activeChild } = useSession();
  const childId = activeChild?.id ?? 0;
  const jar = useJar(childId);
  const prefs = useCoinPrefs(childId);
  const words = linesFor(activeChild?.pronouns, firstWord(activeChild?.name));
  const name = firstWord(activeChild?.name) || 'Child';
  const [space, setSpace] = useState<SpacePrefs | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [quietDraft, setQuietDraft] = useState<string[]>([]);
  const ask = jar.data ? !jar.data.auto_approve : false;
  const loading = childId > 0 && ((jar.isPending && !jar.data) || !space);

  useEffect(() => {
    if (!childId) return;
    let live = true;
    void readSpace(childId).then((next) => {
      if (live) setSpace(next);
    });
    return () => {
      live = false;
    };
  }, [childId]);

  function save(next: SpacePrefs) {
    setSpace(next);
    void writeSpace(childId, next);
  }

  function openQuiet() {
    setQuietDraft(space?.quiet ?? []);
    setSheet('quiet');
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
      {!loading && space && childId > 0 ? (
        <>
          <SectionLabel>Play time</SectionLabel>
          <List>
            <InfoRow
              title="Play time a day"
              detail="Pip yawns 2 minutes before the end"
              value={`${space.playMinutes} min`}
              onPress={() => setSheet('play')}
            />
            <InfoRow
              title="Pip goes to sleep"
              detail="Goodnight screen, then locked"
              value={space.sleepLabel}
              onPress={() => setSheet('sleep')}
            />
            <InfoRow
              title="No play during"
              detail="School hours, mealtimes"
              value={quietCount(space.quiet)}
              onPress={openQuiet}
              last
            />
          </List>
          <SectionLabel>Coins</SectionLabel>
          <List>
            <ToggleRow
              title="Ask me before coins"
              detail="You get a quick yes on your phone"
              on={ask}
              disabled={!jar.data || prefs.isPending}
              onPress={() => prefs.mutate(ask)}
            />
            <ToggleRow
              title="Same-device yes"
              detail={holdLine(words)}
              on={space.sameDevice}
              onPress={() => save({ ...space, sameDevice: !space.sameDevice })}
            />
            <InfoRow title="Most coins in a day" value={String(space.coinCap)} onPress={() => setSheet('coins')} last />
          </List>
          <SectionLabel>Feel</SectionLabel>
          <List>
            <ToggleRow
              title="Calm mode"
              detail="Slow fades, soft sounds, no confetti"
              on={space.calm}
              onPress={() => save({ ...space, calm: !space.calm })}
            />
            <ToggleRow
              title="Pip reads everything aloud"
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
        title="Play time a day"
        open={sheet === 'play'}
        options={PLAY_MINUTES.map((minutes) => ({ id: String(minutes), label: `${minutes} min` }))}
        selected={space ? String(space.playMinutes) : ''}
        onClose={() => setSheet(null)}
        onPick={(id) => {
          if (!space) return;
          save({ ...space, playMinutes: Number(id) });
          setSheet(null);
        }}
      />
      <ChoiceSheet
        title="Pip goes to sleep"
        open={sheet === 'sleep'}
        options={SLEEP_TIMES.map((label) => ({ id: label, label }))}
        selected={space?.sleepLabel ?? ''}
        onClose={() => setSheet(null)}
        onPick={(id) => {
          if (!space) return;
          save({ ...space, sleepLabel: id });
          setSheet(null);
        }}
      />
      <ChoiceSheet
        title="Most coins in a day"
        open={sheet === 'coins'}
        options={COIN_CAPS.map((count) => ({ id: String(count), label: String(count) }))}
        selected={space ? String(space.coinCap) : ''}
        onClose={() => setSheet(null)}
        onPick={(id) => {
          if (!space) return;
          save({ ...space, coinCap: Number(id) });
          setSheet(null);
        }}
      />
      <BottomSheet visible={sheet === 'quiet'} onClose={() => setSheet(null)}>
        <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>No play during</Text>
        <View style={{ marginTop: 8 }}>
          {QUIET.map((label) => {
            const on = quietDraft.includes(label);
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: on }}
                onPress={() =>
                  setQuietDraft((current) => (current.includes(label) ? current.filter((row) => row !== label) : [...current, label]))
                }
                style={{
                  minHeight: 52,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: parent.color.border,
                }}>
                <Text style={{ flex: 1, ...geist('500'), fontSize: 16, color: parent.color.ink }}>{label}</Text>
                {on ? <Icon name="tick" size={18} color={parent.color.ink} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ marginTop: 20 }}>
          <Button
            label="Save"
            onPress={() => {
              if (!space) return;
              save({ ...space, quiet: QUIET.filter((label) => quietDraft.includes(label)) });
              setSheet(null);
            }}
          />
        </View>
      </BottomSheet>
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
