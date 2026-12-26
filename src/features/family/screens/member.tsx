import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { patchFamilyMember, removeFamilyMember, type InviteRole } from '@/api/endpoints/family';
import { listDayItems } from '@/api/endpoints/routine';
import { ApiError, messageFor } from '@/api/errors';
import type { DayItem } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { Art, art, Toggle } from '@/features/family/components/parts';
import {
  flagsForRole,
  possessive,
  reminderWhen,
  roleCanDo,
  roleCode,
  roleColors,
  roleLabel,
  sinceMonth,
  type AccessFlags,
} from '@/features/family/lib/format';
import { wordsFor, type ChildWords } from '@/constants/profile-catalog';
import { keys } from '@/queries/keys';
import { useFamily, useRefreshFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const ROLE_OPTIONS: InviteRole[] = ['PARENT', 'FAMILY', 'CARER', 'THERAPIST', 'SCHOOL'];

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
  const toast = useToast();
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
  const [savingKey, setSavingKey] = useState<keyof AccessFlags | 'reset' | 'role' | null>(null);
  const [roleSheetOpen, setRoleSheetOpen] = useState(false);
  const [draft, setDraft] = useState<AccessFlags | null>(null);
  const [error, setError] = useState('');
  const childId = activeChild?.id ?? 0;
  const userId = member?.user_id ?? 0;
  const plan = useQuery({
    queryKey: keys.dayItems(childId),
    queryFn: ({ signal }) => listDayItems(childId, signal),
    enabled: childId > 0 && userId > 0,
  });

  const roleDefaults = flagsForRole(member?.role);
  const basePermissions: AccessFlags = member?.permissions ?? roleDefaults;
  const shown: AccessFlags = draft ?? basePermissions;
  const isCustomized =
    draft != null
      ? (Object.keys(roleDefaults) as (keyof AccessFlags)[]).some((k) => draft[k] !== roleDefaults[k])
      : member?.has_custom_permissions === true ||
        (Object.keys(roleDefaults) as (keyof AccessFlags)[]).some((k) => basePermissions[k] !== roleDefaults[k]);

  const loading = family.isPending && !family.data;
  const name = member?.name?.trim() || member?.label?.trim() || member?.email?.trim() || '';
  const who = firstWord(name) || name;
  const paint = roleColors(member?.role);
  const month = sinceMonth(member?.joined_at);
  const currentRoleCode = roleCode(member?.role) === 'GUARDIAN' ? 'FAMILY' : roleCode(member?.role);
  const role = roleLabel(member?.role);
  const since = childName
    ? `${role} · in ${possessive(childName)} circle${month ? ` since ${month}` : ''}`
    : role;
  const mine = member?.user_id != null && member.user_id === me?.user.id;
  const canRemove = family.data?.can_manage !== false && member?.is_owner !== true && !mine;
  const canEditPermissions = canRemove && id > 0;

  const changeRole = async (nextRole: InviteRole) => {
    if (!canEditPermissions || savingKey != null || !online) return;
    if (nextRole === currentRoleCode) {
      setRoleSheetOpen(false);
      return;
    }
    setSavingKey('role');
    setError('');
    try {
      await patchFamilyMember(id, { role: nextRole });
      refresh(childId);
      setDraft(null);
      setRoleSheetOpen(false);
      toast.show({ title: `${who || 'Member'} is now ${roleLabel(nextRole)}`, tick: true });
    } catch (caught) {
      const msg = caught instanceof ApiError ? messageFor(caught.code, caught.message) : messageFor('offline');
      setError(msg);
      toast.show({ title: "Couldn't change role", detail: msg });
    } finally {
      setSavingKey(null);
    }
  };

  const togglePermission = async (key: keyof AccessFlags) => {
    if (!canEditPermissions || savingKey != null || !online) return;
    const nextValue = !shown[key];
    setDraft({ ...shown, [key]: nextValue });
    setSavingKey(key);
    setError('');
    try {
      await patchFamilyMember(id, { permissions: { [key]: nextValue } });
      refresh(childId);
      setDraft(null);
      toast.show({ title: `${who || 'Member'}'s access updated`, tick: true });
    } catch (caught) {
      setDraft(null);
      const msg =
        caught instanceof ApiError
          ? caught.code === 'nothing_to_change'
            ? 'Update the server to save custom member permissions.'
            : messageFor(caught.code, caught.message)
          : messageFor('offline');
      setError(msg);
      toast.show({ title: "Couldn't update access", detail: msg });
    } finally {
      setSavingKey(null);
    }
  };

  const resetPermissions = async () => {
    if (!canEditPermissions || savingKey != null || !online) return;
    setDraft(roleDefaults);
    setSavingKey('reset');
    setError('');
    try {
      await patchFamilyMember(id, { reset_permissions: true });
      refresh(childId);
      setDraft(null);
      toast.show({ title: `Reset to ${role} defaults`, tick: true });
    } catch (caught) {
      setDraft(null);
      const msg =
        caught instanceof ApiError
          ? caught.code === 'nothing_to_change'
            ? 'Update the server to reset custom member permissions.'
            : messageFor(caught.code, caught.message)
          : messageFor('offline');
      setError(msg);
      toast.show({ title: "Couldn't reset access", detail: msg });
    } finally {
      setSavingKey(null);
    }
  };
  const reminder = userId > 0 && plan.data ? nextFor(plan.data.items, userId) : null;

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
    { key: 'wins', art: 'sticker', title: 'Little wins and Journey', detail: 'Can cheer them' },
    { key: 'notes', art: 'note', title: 'Notes', detail: 'Can add their own' },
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
          {canEditPermissions ? (
            <View style={{ marginTop: 16 }}>
              <List>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Change role, currently ${role}`}
                  disabled={savingKey != null || !online}
                  onPress={() => setRoleSheetOpen(true)}
                  style={({ pressed }) => ({
                    minHeight: 56,
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    opacity: pressed || savingKey === 'role' ? 0.65 : 1,
                  })}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>Role</Text>
                    <Text variant="t2">{roleCanDo(member.role)}</Text>
                  </View>
                  <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: paint.bg }}>
                    <Text style={{ ...geist('600'), fontSize: 12.5, color: paint.fg }}>{role}</Text>
                  </View>
                  <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                </Pressable>
              </List>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 6 }}>
            <Text variant="label">What {who || 'they'} can see</Text>
            {isCustomized ? (
              <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: '#FBE9DC' }}>
                <Text style={{ ...geist('600'), fontSize: 11.5, color: '#9A4624' }}>Custom</Text>
              </View>
            ) : null}
          </View>
          <Text variant="small" style={{ marginBottom: 8, color: parent.color.ink2 }}>
            {canEditPermissions
              ? `Starts with ${role} defaults. Switch any section on or off for ${who || 'this person'}.`
              : `What ${who || 'this person'} can see comes from their role (${role}).`}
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
                  opacity: savingKey === row.key ? 0.6 : 1,
                }}>
                <Art source={art[row.art]} size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, lineHeight: 20, color: parent.color.ink }}>{row.title}</Text>
                  <Text variant="t2">{row.detail}</Text>
                </View>
                {canEditPermissions ? (
                  <Toggle
                    on={shown[row.key]}
                    onPress={() => void togglePermission(row.key)}
                    label={`${row.title} for ${who || 'member'}`}
                  />
                ) : (
                  <View
                    accessibilityRole="text"
                    accessibilityLabel={`${row.title}: ${shown[row.key] ? 'Can see' : 'Cannot see'}`}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: shown[row.key] ? parent.color.successSoft : '#EFEAE2',
                    }}>
                    <Text
                      style={{
                        ...geist('600'),
                        fontSize: 12.5,
                        color: shown[row.key] ? parent.color.success : parent.color.ink3,
                      }}>
                      {shown[row.key] ? 'Can see' : 'Cannot see'}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </List>
          {canEditPermissions && isCustomized ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Reset to ${role} defaults`}
              disabled={savingKey != null || !online}
              onPress={() => void resetPermissions()}
              style={{ paddingVertical: 10, alignItems: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 13.5, color: parent.color.ink2 }}>
                {savingKey === 'reset' ? 'Resetting…' : `Reset to ${role} defaults`}
              </Text>
            </Pressable>
          ) : null}
          <View style={{ marginTop: 10 }}>
            <List>
              {reminder ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Their reminders. ${reminderWhen(reminder)}`}
                  onPress={() => router.push(`/item/${reminder.id}` as Href)}
                  style={{ minHeight: 54, paddingVertical: 8, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Art source={art.bell} size={30} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink }}>Their reminders</Text>
                    <Text variant="t2">{reminderWhen(reminder)}</Text>
                  </View>
                  <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                </Pressable>
              ) : (
                <View
                  accessibilityRole="text"
                  style={{ minHeight: 54, paddingVertical: 8, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Art source={art.bell} size={30} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...geist('500'), fontSize: 15.5, lineHeight: 20, color: parent.color.ink }}>Their reminders</Text>
                    <Text variant="t2">
                      {plan.isPending && userId > 0 && childId > 0 ? 'Checking reminders…' : 'No reminders for this person yet'}
                    </Text>
                  </View>
                </View>
              )}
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

          <BottomSheet visible={roleSheetOpen} onClose={() => setRoleSheetOpen(false)}>
            <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>
              Change role
            </Text>
            <Text variant="t2" style={{ marginTop: 4 }}>
              Updates {who || 'this person'}'s role and default access.
            </Text>
            <View style={{ marginTop: 10 }}>
              {ROLE_OPTIONS.map((option) => {
                const selected = option === currentRoleCode;
                const badge = roleColors(option);
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityLabel={`${roleLabel(option)}. ${roleCanDo(option)}`}
                    accessibilityState={{ selected }}
                    disabled={savingKey != null}
                    onPress={() => void changeRole(option)}
                    style={{
                      minHeight: 58,
                      paddingVertical: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      borderBottomWidth: 1,
                      borderBottomColor: parent.color.border,
                    }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ ...geist('600'), fontSize: 15.5, color: parent.color.ink }}>{roleLabel(option)}</Text>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: badge.bg }}>
                          <Text style={{ ...geist('600'), fontSize: 11, color: badge.fg }}>{option.toLowerCase()}</Text>
                        </View>
                      </View>
                      <Text variant="t2" style={{ marginTop: 2 }}>{roleCanDo(option)}</Text>
                    </View>
                    {selected ? <Icon name="tick" size={18} color={parent.color.ink} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </BottomSheet>
        </>
      ) : null}
    </Screen>
  );
}
