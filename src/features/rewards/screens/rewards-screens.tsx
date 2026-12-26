import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { createReward, deleteReward, patchReward } from '@/api/endpoints/coins';
import { ApiError, messageFor } from '@/api/errors';
import type { RewardRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { List } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { ErrorState, SkeletonRows } from '@/components/ui/states';
import { OfflineBanner } from '@/components/ui/banner';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { TopBar } from '@/components/ui/top-bar';
import { pictureLine, treatsLine, linesFor } from '@/utils/child-lines';
import { Toggle } from '@/features/family/components/parts';
import { useProfileExit } from '@/features/profile/lib/return-home';
import { useSpacePrefs, writeSpace } from '@/features/profile/stores/space-store';
import { CoinMark } from '@/features/today/components/coins-ui';
import { useFamily } from '@/queries/use-family';
import { useRewards } from '@/queries/use-coins';
import { useOnline } from '@/queries/use-online';
import { queryClient } from '@/queries/client';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const PICS = [
  { id: 'r-park', source: require('../../../../assets/images/rewards/r-park.png') },
  { id: 'r-trike', source: require('../../../../assets/images/rewards/r-trike.png') },
  { id: 'r-story', source: require('../../../../assets/images/rewards/r-story.png') },
  { id: 'r-cookies', source: require('../../../../assets/images/rewards/r-cookies.png') },
] as const;

function picSource(id: string | null | undefined) {
  return PICS.find((pic) => pic.id === id)?.source;
}

function daysLine(cost: number): string {
  const days = Math.max(1, Math.round(cost / 5));
  return `About ${days} good ${days === 1 ? 'day' : 'days'}`;
}

export function RewardsScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { me, activeChild } = useSession();
  const family = useFamily();
  const childId = activeChild?.id ?? 0;
  const rewards = useRewards(childId);
  const { space } = useSpacePrefs(childId);
  const words = linesFor(activeChild?.pronouns, firstWord(activeChild?.name));
  const rows = (rewards.data?.rewards ?? []).filter((row) => row.active !== false);
  const coins = rewards.data?.jar?.coins ?? 0;
  const goalId = rewards.data?.jar?.goal_reward_id ?? null;
  const loading = childId > 0 && rewards.isPending && !rewards.data;
  const failed = rewards.isError && !rewards.data;
  const canEdit = family.data?.can_manage !== false;
  const { exit } = useProfileExit(() => router.back());

  const mine = firstWord(me?.profile.name) || 'You';
  const basePeople = [
    mine,
    ...(family.data?.members ?? [])
      .map((member) => firstWord(member.name) || member.label?.trim() || '')
      .filter((n) => n && n !== mine),
  ];

  const [editing, setEditing] = useState<RewardRead | null>(null);
  const [editName, setEditName] = useState('');
  const [editCost, setEditCost] = useState(20);
  const [editPic, setEditPic] = useState<string>(PICS[0].id);
  const [editGiver, setEditGiver] = useState(mine);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const openEdit = (row: RewardRead) => {
    if (!canEdit) return;
    setEditing(row);
    setEditName(row.name);
    setEditCost(Math.min(200, Math.max(1, row.cost)));
    setEditPic(PICS.some((p) => p.id === row.pic) ? (row.pic as string) : PICS[0].id);
    setEditGiver(row.giver_label?.trim() || mine);
    setConfirmDelete(false);
  };

  const closeEdit = () => {
    if (saving || deleting) return;
    setEditing(null);
    setConfirmDelete(false);
  };

  const editPeople = editGiver && !basePeople.includes(editGiver) ? [editGiver, ...basePeople] : basePeople;

  const cycleGiver = () => {
    if (editPeople.length <= 1) return;
    const idx = editPeople.indexOf(editGiver);
    setEditGiver(editPeople[(idx + 1) % editPeople.length] ?? mine);
  };

  const saveEdit = async () => {
    if (!editing || !editName.trim() || saving || deleting) return;
    setSaving(true);
    try {
      await patchReward(editing.id, {
        name: editName.trim().slice(0, 40),
        pic: editPic,
        cost: editCost,
        giver_label: editGiver.trim().slice(0, 40) || mine,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.rewards(childId) }),
        queryClient.invalidateQueries({ queryKey: keys.coinJar(childId) }),
      ]);
      setEditing(null);
      setConfirmDelete(false);
      toast.show({ title: 'Reward updated', tick: true });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setSaving(false);
    }
  };

  const removeEdit = async () => {
    if (!editing || saving || deleting) return;
    setDeleting(true);
    try {
      await deleteReward(editing.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.rewards(childId) }),
        queryClient.invalidateQueries({ queryKey: keys.coinJar(childId) }),
      ]);
      setEditing(null);
      setConfirmDelete(false);
      toast.show({ title: 'Reward removed', tick: true });
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen tabs>
      <TopBar onBack={exit} />
      {!online ? <OfflineBanner onRetry={() => void rewards.refetch()} /> : null}
      <Text variant="title" accessibilityRole="header">
        Rewards
      </Text>
      <Text variant="t2" style={{ marginTop: 4 }}>
        {treatsLine(words)}
      </Text>
      {loading ? <SkeletonRows rows={3} /> : null}
      {failed ? (
        <ErrorState title="Rewards didn't load" body={messageFor('bad_response')} onRetry={() => void rewards.refetch()} />
      ) : null}
      {!loading && !failed && childId === 0 ? <Text variant="t2">Add a child before you set rewards.</Text> : null}
      {!loading && !failed && childId > 0 && rows.length === 0 ? (
        <Text variant="body" style={{ marginTop: 14 }}>
          {`No rewards yet. Add one for ${firstWord(activeChild?.name) || 'your child'} to save for.`}
        </Text>
      ) : null}
      {!loading && !failed && rows.length > 0 ? (
        <View style={{ marginTop: 14 }}>
          <List>
            {rows.map((row, index) => {
              const ratio = row.cost > 0 ? Math.min(1, Math.max(0, coins / row.cost)) : 0;
              const savingNow = goalId != null && goalId === row.id;
              const art = picSource(row.pic);
              return (
                <Pressable
                  key={row.id}
                  disabled={!canEdit}
                  accessibilityRole={canEdit ? 'button' : 'text'}
                  accessibilityLabel={canEdit ? `Edit ${row.name}, ${row.cost} coins` : `${row.name}, ${row.cost} coins`}
                  onPress={() => openEdit(row)}
                  style={({ pressed }) => ({
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                    flexDirection: 'row',
                    gap: 12,
                    borderBottomWidth: index === rows.length - 1 ? 0 : 1,
                    borderBottomColor: parent.color.border,
                    opacity: pressed && canEdit ? 0.72 : 1,
                  })}>
                  {art ? (
                    <Image source={art} style={{ width: 52, height: 52, borderRadius: 16 }} contentFit="cover" />
                  ) : (
                    <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: parent.color.goldSoft }} />
                  )}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ flexShrink: 1, ...geist('600'), fontSize: 16, color: parent.color.ink }} numberOfLines={2}>
                        {row.name}
                      </Text>
                      {savingNow ? (
                        <Text style={{ ...geist('600'), fontSize: 12, color: '#A9481F', backgroundColor: '#F7E7DD', borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 2 }}>
                          Saving now
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={{
                        marginTop: 8,
                        width: 150,
                        maxWidth: '100%',
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: '#EFE9DF',
                        overflow: 'hidden',
                      }}>
                      <View style={{ width: `${Math.round(ratio * 100)}%`, height: 6, backgroundColor: '#F2B33D' }} />
                    </View>
                    {row.giver_label ? <Text variant="t2" style={{ marginTop: 4 }}>{`with ${row.giver_label}`}</Text> : null}
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      height: 28,
                      paddingHorizontal: 8,
                      borderRadius: 999,
                      backgroundColor: parent.color.goldSoft,
                      alignSelf: 'center',
                    }}>
                    <CoinMark size={16} />
                    <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.goldInk }}>{row.cost}</Text>
                  </View>
                  {canEdit ? (
                    <View style={{ alignSelf: 'center' }}>
                      <Icon name="chevron-right" size={16} color={parent.color.ink3} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </List>
        </View>
      ) : null}
      {!loading && !failed && childId > 0 && canEdit ? (
        <View style={{ marginTop: 12 }}>
          <Button label="New reward" icon="plus-2" variant="secondary" onPress={() => router.push('/family/new-reward' as Href)} />
        </View>
      ) : null}
      <Text
        style={{
          marginTop: 22,
          marginBottom: 8,
          ...geist('600'),
          fontSize: 12,
          letterSpacing: 1.1,
          color: parent.color.ink3,
        }}>
        PIP'S SHOP
      </Text>
      <List>
        <View
          style={{
            paddingVertical: 12,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            borderBottomWidth: 1,
            borderBottomColor: parent.color.border,
          }}>
          <View style={{ flex: 1 }}>
            <Text variant="t1">Shop is open</Text>
            <Text variant="t2">
              {space.shopOpen ? 'Child can spend coins in Pip’s shop' : 'Pip’s shop is resting on this device'}
            </Text>
          </View>
          <Toggle
            on={space.shopOpen}
            label="Pip's shop is open"
            onPress={() => {
              if (childId <= 0) return;
              void writeSpace(childId, { ...space, shopOpen: !space.shopOpen });
            }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Most coins in a day, ${space.coinCap}`}
          onPress={() => router.push('/settings/space' as Href)}
          style={({ pressed }) => ({
            paddingVertical: 12,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            opacity: pressed ? 0.72 : 1,
          })}>
          <View style={{ flex: 1 }}>
            <Text variant="t1">Most coins in a day</Text>
            <Text variant="t2">So treats stay special</Text>
          </View>
          <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink2 }}>{space.coinCap}</Text>
          <Icon name="chevron-right" size={16} color={parent.color.ink3} />
        </Pressable>
      </List>

      <BottomSheet visible={editing != null} onClose={closeEdit}>
        <Text style={{ ...geist('600'), fontSize: 22, letterSpacing: -0.5, color: parent.color.ink }}>
          Edit reward
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 14 }}>
          {PICS.map((item) => {
            const on = item.id === editPic;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Picture ${PICS.indexOf(item) + 1}`}
                accessibilityState={{ selected: on }}
                onPress={() => setEditPic(item.id)}
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 18,
                  padding: 2,
                  borderWidth: 2,
                  borderColor: on ? parent.color.ink : 'transparent',
                  backgroundColor: parent.color.goldSoft,
                }}>
                <Image source={item.source} style={{ width: '100%', height: '100%', borderRadius: 14 }} contentFit="cover" />
              </Pressable>
            );
          })}
        </View>
        <TextField label="Name" value={editName} onChangeText={setEditName} maxLength={40} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 }}>
          <View style={{ flex: 1 }}>
            <Text variant="t1">Coins to save</Text>
            <Text variant="t2">{daysLine(editCost)}</Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              height: 40,
              paddingHorizontal: 6,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
            }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fewer coins"
              disabled={editCost <= 1}
              onPress={() => setEditCost((value) => Math.max(1, value - 1))}
              style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', opacity: editCost <= 1 ? 0.4 : 1 }}>
              <Text style={{ fontSize: 20, color: parent.color.ink }}>−</Text>
            </Pressable>
            <Text style={{ minWidth: 24, textAlign: 'center', ...geist('600'), fontSize: 16 }}>{editCost}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More coins"
              disabled={editCost >= 200}
              onPress={() => setEditCost((value) => Math.min(200, value + 1))}
              style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', opacity: editCost >= 200 ? 0.4 : 1 }}>
              <Icon name="plus-2" size={16} color={parent.color.ink} />
            </Pressable>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`With ${editGiver}`}
          onPress={cycleGiver}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingVertical: 6 }}>
          <Avatar name={editGiver} size={34} />
          <Text style={{ flex: 1, ...geist('600'), fontSize: 15, color: parent.color.ink }} numberOfLines={1}>
            With {editGiver}
          </Text>
          {editPeople.length > 1 ? <Text variant="t2">Tap to change</Text> : null}
        </Pressable>
        <View style={{ marginTop: 18, gap: 10 }}>
          <Button
            label="Save changes"
            loading={saving}
            disabled={!editName.trim() || deleting || !online}
            onPress={() => void saveEdit()}
          />
          {confirmDelete ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button label="Cancel" variant="secondary" disabled={deleting} onPress={() => setConfirmDelete(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={deleting ? 'Removing…' : 'Confirm delete'}
                  variant="red"
                  loading={deleting}
                  disabled={saving || !online}
                  onPress={() => void removeEdit()}
                />
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete reward"
              disabled={saving || deleting || !online}
              onPress={() => setConfirmDelete(true)}
              style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.dangerInk }}>Delete reward</Text>
            </Pressable>
          )}
        </View>
      </BottomSheet>
    </Screen>
  );
}

export function NewRewardScreen() {
  const router = useRouter();
  const toast = useToast();
  const { me, activeChild } = useSession();
  const family = useFamily();
  const words = linesFor(activeChild?.pronouns, firstWord(activeChild?.name));
  const mine = firstWord(me?.profile.name) || 'You';
  const people = [
    mine,
    ...(family.data?.members ?? [])
      .map((member) => firstWord(member.name) || member.label?.trim() || '')
      .filter((name) => name && name !== mine),
  ];
  const [who, setWho] = useState(0);
  const giver = people[who] ?? mine;
  const [pic, setPic] = useState<string>(PICS[0].id);
  const [name, setName] = useState('');
  const [cost, setCost] = useState(20);
  const [saving, setSaving] = useState(false);
  const childId = activeChild?.id ?? 0;

  const save = async () => {
    const title = name.trim();
    if (!title || childId <= 0 || saving) return;
    setSaving(true);
    try {
      await createReward({
        child_id: childId,
        name: title.slice(0, 40),
        pic,
        cost,
        giver_label: giver.slice(0, 40),
      });
      await queryClient.invalidateQueries({ queryKey: keys.rewards(childId) });
      router.back();
    } catch (error) {
      toast.show({
        title: error instanceof ApiError ? error.message : messageFor('bad_response'),
        dock: 'screen',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboard
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`With ${giver}`}
            onPress={() => setWho((index) => (people.length ? (index + 1) % people.length : 0))}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar name={giver} size={36} />
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }} numberOfLines={1}>
              With {giver}
            </Text>
          </Pressable>
          <Button
            label="Save reward"
            size="sm"
            loading={saving}
            disabled={!name.trim() || childId <= 0}
            onPress={() => void save()}
          />
        </View>
      }>
      <TopBar title="New reward" onBack={() => router.back()} />
      <Text variant="t2" style={{ marginTop: 8, marginBottom: 10 }}>
        {pictureLine(words)}
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        {PICS.map((item) => {
          const on = item.id === pic;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Picture ${PICS.indexOf(item) + 1}`}
              accessibilityState={{ selected: on }}
              onPress={() => setPic(item.id)}
              style={{
                width: 62,
                height: 62,
                borderRadius: 20,
                padding: 2,
                borderWidth: 2,
                borderColor: on ? parent.color.ink : 'transparent',
                backgroundColor: parent.color.goldSoft,
              }}>
              <Image source={item.source} style={{ width: '100%', height: '100%', borderRadius: 16 }} contentFit="cover" />
            </Pressable>
          );
        })}
      </View>
      <TextField label="Name" value={name} onChangeText={setName} maxLength={40} autoFocus />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 }}>
        <View style={{ flex: 1 }}>
          <Text variant="t1">Coins to save</Text>
          <Text variant="t2">{daysLine(cost)}</Text>
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            height: 40,
            paddingHorizontal: 6,
            borderRadius: 999,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
          }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fewer coins"
            disabled={cost <= 1}
            onPress={() => setCost((value) => Math.max(1, value - 1))}
            style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', opacity: cost <= 1 ? 0.4 : 1 }}>
            <Text style={{ fontSize: 20, color: parent.color.ink }}>−</Text>
          </Pressable>
          <Text style={{ minWidth: 24, textAlign: 'center', ...geist('600'), fontSize: 16 }}>{cost}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More coins"
            disabled={cost >= 200}
            onPress={() => setCost((value) => Math.min(200, value + 1))}
            style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', opacity: cost >= 200 ? 0.4 : 1 }}>
            <Icon name="plus-2" size={16} color={parent.color.ink} />
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}
