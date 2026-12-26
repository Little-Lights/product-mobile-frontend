import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { listSchedule } from '@/api/endpoints/learning';
import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { Icon, type IconName } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { OfflineBanner } from '@/components/ui/banner';
import { Screen } from '@/components/ui/screen';
import { TopBar } from '@/components/ui/top-bar';
import { InfoRow, SectionLabel } from '@/features/profile/components/parts';
import { readSpace } from '@/features/profile/stores/space-store';
import { keys } from '@/queries/keys';
import { useFamily } from '@/queries/use-family';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

function RowGlyph({ name }: { name: IconName }) {
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: parent.color.surface2,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon name={name} size={22} color={parent.color.ink} />
    </View>
  );
}

function lessonLine(child: ChildRead): string {
  const age = typeof child.age === 'number' ? String(child.age) : '';
  return age;
}

function ChildRow({ child, last, onPress }: { child: ChildRead; last: boolean; onPress: () => void }) {
  const schedule = useQuery({
    queryKey: keys.schedule(child.id),
    queryFn: ({ signal }) => listSchedule(child.id, signal),
  });
  const [playMinutes, setPlayMinutes] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void readSpace(child.id).then((prefs) => {
      if (live) setPlayMinutes(prefs.playMinutes);
    });
    return () => {
      live = false;
    };
  }, [child.id]);
  const count = schedule.data?.schedule.length;
  const bits = [
    lessonLine(child),
    typeof count === 'number' ? `${count} ${count === 1 ? 'lesson' : 'lessons'}` : '',
    playMinutes ? `play time ${playMinutes} min a day` : '',
  ].filter(Boolean);
  return (
    <InfoRow
      title={child.name?.trim() || 'Child'}
      detail={bits.join(' · ')}
      onPress={onPress}
      last={last}
      leading={<Avatar name={child.name} size={40} />}
    />
  );
}

export function ProfileHome({ asSettings = false }: { asSettings?: boolean }) {
  const router = useRouter();
  const online = useOnline();
  const { me, children, activeChild, setActiveChildId, signOut } = useSession();
  const family = useFamily();
  const name = me?.profile.name?.trim() || '';
  const childName = firstWord(activeChild?.name);
  const people = family.data?.members.length ?? 0;
  const invites = (family.data?.pending_invites ?? []).filter((row) => row.state === 'pending').length;
  const familyDetail = [
    people ? `${people} ${people === 1 ? 'person' : 'people'}` : '',
    invites ? `${invites} invite${invites === 1 ? '' : 's'} waiting` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const spaceTitle = childName ? `${childName}'s space` : 'Child space';
  const directoryTitle = childName ? `Everything for ${childName}` : 'Everything';
  const lessonsTitle = childName ? `${childName}'s lessons` : 'Lessons';
  const openInTab = (pathname: '/(tabs)/today/notes' | '/(tabs)/today/routines' | '/(tabs)/today/week' | '/(tabs)/today/waiting' | '/(tabs)/today/recap' | '/(tabs)/family/rewards') => {
    router.push({ pathname, params: { from: 'profile' } } as Href);
  };

  return (
    <Screen tabs={!asSettings}>
      <TopBar
        title="Profile"
        onBack={asSettings ? () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today' as Href)) : undefined}
      />
      {!online ? <OfflineBanner onRetry={() => void family.refetch()} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name || 'Your account'}
        onPress={() => router.push('/settings/account' as Href)}
        style={{
          marginTop: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          padding: 14,
          borderRadius: 22,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
        }}>
        <Avatar name={name} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('600'), fontSize: 18, color: parent.color.ink }}>{name || 'Your account'}</Text>
          {me?.user.email ? <Text variant="t2">{me.user.email}</Text> : null}
        </View>
        <Icon name="chevron-right" size={18} color={parent.color.ink3} />
      </Pressable>

      <SectionLabel>Children</SectionLabel>
      <List>
        {children.map((child, index) => (
          <ChildRow
            key={child.id}
            child={child}
            last={false}
            onPress={() => {
              setActiveChildId(child.id);
              router.push({ pathname: '/settings/child/[id]', params: { id: String(child.id) } });
            }}
          />
        ))}
        <InfoRow
          title="Add a child"
          last
          leading={
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: '#F3D2C2',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name="plus-2" size={18} color="#9A4624" />
            </View>
          }
          onPress={() => router.push('/settings/add-child' as Href)}
        />
      </List>

      <SectionLabel>Family</SectionLabel>
      <List>
        <InfoRow
          title="Family and access"
          detail={familyDetail || undefined}
          leading={<Image source={require('../../../../assets/images/ico-family.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/(tabs)/family' as Href)}
        />
        <InfoRow
          title={spaceTitle}
          detail="Play time, coins, sound"
          last
          leading={<Image source={require('../../../../assets/images/profile/v12-screens-ico-sticker.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/settings/space' as Href)}
        />
      </List>

      <SectionLabel>App</SectionLabel>
      <List>
        <InfoRow
          title="Notifications"
          detail="Alerts, reminders, and what to send"
          leading={<Image source={require('../../../../assets/images/family/bell.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/settings/notifications' as Href)}
        />
        <InfoRow
          title="Child mode PIN"
          detail="Change PIN, or reset it by email"
          leading={<Image source={require('../../../../assets/images/profile/v12-screens-ico-key.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/settings/pin' as Href)}
        />
        <InfoRow
          title="Privacy and data"
          detail="Download a copy, or delete"
          leading={<Image source={require('../../../../assets/images/ico-encrypt.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/settings/privacy' as Href)}
        />
        <InfoRow
          title="Help"
          detail="Questions, or talk to a person"
          last
          leading={<Image source={require('../../../../assets/images/profile/v12-screens-ico-lifebuoy.png')} style={{ width: 40, height: 40 }} contentFit="contain" />}
          onPress={() => router.push('/settings/help' as Href)}
        />
      </List>

      <SectionLabel>{directoryTitle}</SectionLabel>
      <List>
        <InfoRow title="Notes and wins" leading={<RowGlyph name="write-note" />} onPress={() => openInTab('/(tabs)/today/notes')} />
        <InfoRow title="Routines" leading={<RowGlyph name="clock-time" />} onPress={() => openInTab('/(tabs)/today/routines')} />
        <InfoRow title="This week" leading={<RowGlyph name="calendar" />} onPress={() => openInTab('/(tabs)/today/week')} />
        <InfoRow title="Waiting for you" leading={<RowGlyph name="bell-reminder" />} onPress={() => openInTab('/(tabs)/today/waiting')} />
        <InfoRow title="Tonight's recap" leading={<RowGlyph name="history-last-time" />} onPress={() => openInTab('/(tabs)/today/recap')} />
        <InfoRow title={lessonsTitle} leading={<RowGlyph name="lessons-book" />} onPress={() => router.push('/learn/child-lessons' as Href)} />
        <InfoRow title="Lesson progress" leading={<RowGlyph name="tick-circle-green" />} onPress={() => router.push('/learn/progress' as Href)} />
        <InfoRow title="Rewards" last leading={<RowGlyph name="star-outline-gold" />} onPress={() => openInTab('/(tabs)/family/rewards')} />
      </List>

      <View style={{ marginTop: 16 }}>
        <List>
          <InfoRow title="Sign out" last onPress={() => void signOut()} />
        </List>
      </View>
    </Screen>
  );
}
