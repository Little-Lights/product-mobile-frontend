import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { removeFamilyMember } from '@/api/endpoints/family';
import { listDayItems } from '@/api/endpoints/routine';
import { ApiError, messageFor } from '@/api/errors';
import type { DayItem } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { TopBar } from '@/components/ui/top-bar';
import { Art, Toggle, art } from '@/features/family/parts';
import {
  flagsForRole,
  possessive,
  reminderWhen,
  roleColors,
  roleLabel,
  sinceMonth,
  type AccessFlags,
} from '@/features/family/format';
import { wordsFor, type ChildWords } from '@/features/onboarding/profile-catalog';
import { keys } from '@/queries/keys';
import { useFamily, useRefreshFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function aboutTalk(words: ChildWords): string {
  if (words.subject === 'they') return 'About them and how they talk';
  if (words.subject === 'she') return 'About her and how she talks';
  if (words.subject === 'he') return 'About him and how he talks';
  return `About ${words.subject} and how ${words.subject} talks`;
}

function nextFor(items: DayItem[], userId: number): DayItem | null {
  const today = new Date().toISOString().slice(0, 10);
  const mine = items.filter((item) => (item.who ?? []).includes(userId) && item.paused !== true);
  const upcoming = mine.filter((item) => !item.on_date || item.on_date >= today);
  const pool = upcoming.length > 0 ? upcoming : mine;
  const reminders = pool.filter((item) => item.kind === 'REMINDER');
  const chosen = (reminders.length > 0 ? reminders : pool).slice().sort((a, b) => {
    const ad = a.on_date ?? '9999-99-99';
    const bd = b.on_date ?? '9999-99-99';
    if (ad !== bd) return ad < bd ? -1 : 1;
    return a.time_local.localeCompare(b.time_local);
  });
  return chosen[0] ?? null;
}

export function MemberScreen() {
  const router = useRouter();
  const online = useOnline();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id ?? 0);
  const { me, activeChild } = useSession();
  const family = useFamily();
  const refresh = useRefreshFamily();
  const member = (family.data?.members ?? []).find((row) => row.member_id === id);
  const childName = firstWord(activeChild?.name) || activeChild?.name?.trim() || '';
  const words = wordsFor(activeChild?.pronouns, childName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [override, setOverride] = useState<{
    id: number;
    role: string | null | undefined;
    flags: AccessFlags;
  } | null>(null);
  const childId = activeChild?.id ?? 0;
  const userId = member?.user_id ?? 0;
  const plan = useQuery({
    queryKey: keys.dayItems(childId),
    queryFn: ({ signal }) => listDayItems(childId, signal),
    enabled: childId > 0 && userId > 0,
  });

  const memberId = member?.member_id ?? 0;
  const memberRole = member?.role;
  const baseFlags = flagsForRole(memberRole);
  const shown =
    override && override.id === memberId && override.role === memberRole ? override.flags : baseFlags;

  const loading = family.isPending && !family.data;
  const name = member?.name?.trim() || member?.label?.trim() || member?.email?.trim() || '';
  const who = firstWord(name) || name;
  const paint = roleColors(member?.role);
  const month = sinceMonth(member?.joined_at);
  const role = roleLabel(member?.role);
  const since = childName
    ? `${role} · in ${possessive(childName)} circle${month ? ` since ${month}` : ''}`
    : role;
  const mine = member?.user_id != null && member.user_id === me?.user.id;
  const canRemove = family.data?.can_manage !== false && member?.is_owner !== true && !mine;
  const reminder = userId > 0 && plan.data ? nextFor(plan.data.items, userId) : null;

  const flip = (key: keyof AccessFlags) => {
    setOverride((current) => {
      const start = current && current.id === memberId && current.role === memberRole ? current.flags : baseFlags;
      return { id: memberId, role: memberRole, flags: { ...start, [key]: !start[key] } };
    });
  };

  const remove = async () => {
    if (busy || id < 1) return;
    setBusy(true);
    setError('');
    try {
      await removeFamilyMember(id);
      refresh(childId);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/family' as Href);
    } catch (caught) {
      setError(caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline'));
      setBusy(false);
    }
  };

  const rows: { key: keyof AccessFlags; art: keyof typeof art; title: string; detail: string }[] = [
    { key: 'day', art: 'calendar', title: `${words.cap} day`, detail: 'And tick things off' },
    { key: 'wins', art: 'sticker', title: 'Little wins and Journey', detail: 'She can cheer them' },
    { key: 'notes', art: 'note', title: 'Notes', detail: 'She can add her own' },
    { key: 'passport', art: 'passport', title: 'Passport', detail: aboutTalk(words) },
    { key: 'documents', art: 'folder', title: 'Documents', detail: 'Reports and letters' },
  ];

  return (
    <Screen>
      <TopBar title={who || 'Family'} onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family' as Href))} />
      {!online ? <OfflineBanner onRetry={() => void family.refetch()} /> : null}
      {loading ? <SkeletonRows rows={4} /> : null}
      {family.isError && !family.data ? (
        <ErrorState
          title="Family didn't load"
          body={family.error instanceof ApiError ? messageFor(family.error.code, family.error.message) : messageFor('offline')}
          onRetry={() => void family.refetch()}
        />
      ) : null}
      {!loading && !family.isError && !member ? (
        <ErrorState title="That person isn't in this family" body="They may have been removed." onRetry={() => void family.refetch()} />
      ) : null}
      {member ? (
        <>
          <View style={{ alignItems: 'center', marginTop: 4 }}>
            <Avatar name={name} size={84} fill={paint.bg} ink={paint.fg} />
            <Text style={{ ...geist('600'), fontSize: 22, lineHeight: 28, letterSpacing: -0.5, marginTop: 8, color: parent.color.ink }}>
              {who || name}
            </Text>
            <Text variant="small">{since}</Text>
          </View>
          <Text variant="label" style={{ marginTop: 16, marginBottom: 8 }}>
            She can see
          </Text>
          <List>
            {rows.map((row, index) => (
              <View
                key={row.key}
                style={{
                  minHeight: 60,
                  paddingVertical: 9,
                  paddingHorizontal: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 13,
                  borderBottomWidth: index === rows.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                }}>
                <Art source={art[row.art]} size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>{row.title}</Text>
                  <Text variant="t2">{row.detail}</Text>
                </View>
                <Toggle on={shown[row.key]} label={row.title} onPress={() => flip(row.key)} />
              </View>
            ))}
          </List>
          <View style={{ marginTop: 10 }}>
            <List>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={reminder ? `Her reminders. ${reminderWhen(reminder)}` : 'Her reminders'}
                disabled={!reminder}
                onPress={() => {
                  if (reminder) router.push(`/item/${reminder.id}` as Href);
                }}
                style={{ minHeight: 54, paddingVertical: 8, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Art source={art.bell} size={30} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink }}>Her reminders</Text>
                  {reminder ? <Text variant="t2">{reminderWhen(reminder)}</Text> : null}
                </View>
                <Icon name="chevron-right" size={16} color={parent.color.ink3} />
              </Pressable>
            </List>
          </View>
          {canRemove ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={childName ? `Remove from ${possessive(childName)} circle` : 'Remove from the family'}
              disabled={busy || !online}
              onPress={() => void remove()}
              style={{ height: 48, marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon name="remove-person-red" size={18} color={parent.color.dangerInk} />
              <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.dangerInk }}>
                {busy
                  ? 'Removing…'
                  : childName
                    ? `Remove from ${possessive(childName)} circle`
                    : 'Remove from the family'}
              </Text>
            </Pressable>
          ) : null}
          {error ? (
            <Text variant="small" style={{ color: parent.color.dangerInk, textAlign: 'center', marginTop: 8 }}>
              {error}
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
