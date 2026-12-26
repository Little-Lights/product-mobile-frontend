import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError } from '@/api/errors';
import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { useCareAccess } from '@/features/care/lib/carer-access';
import { FoodAddSheet, type FoodAddKind } from '@/features/care/components/food-add-sheet';
import {
  addFoodAllergy,
  addMealtimeTip,
  addSafeFood,
  duplicateSafeFoodFromError,
  feelingLabel,
  foodAllergies,
  foodAllergyTitle,
  foodGuideEmpty,
  formatCheckInDay,
  formatClock,
  recentCheckIns,
  removeMealtimeTip,
  removeSafeFood,
  restoreMealtimeTip,
  restoreSafeFood,
  saveMealCheckIn,
  starterFoods,
  starterHeading,
  todayCheckIn,
  updateMealtimeTip,
  updateSafeFood,
  useFood,
  useFoodCache,
  useInvalidateFoodAllergy,
  type MealFeeling,
  type MealtimeTip,
  type SafeFood,
} from '@/features/care/stores/food-store';
import { HeaderBack, HeaderPill, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { useLighthouse } from '@/features/care/stores/lighthouse-store';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

const FEELINGS: { key: MealFeeling; label: string }[] = [
  { key: 'ate_comfortably', label: 'Ate comfortably' },
  { key: 'a_few_bites', label: 'A few bites' },
  { key: 'tricky_today', label: 'Tricky today' },
];

export function FoodScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, me, ready } = useSession();
  const foodQuery = useFood();
  const lighthouse = useLighthouse();
  const access = useCareAccess();
  const canEdit = access.canEditMedical;
  const canLog = access.canLogMedicines;
  const cacheFood = useFoodCache();
  const invalidateAllergy = useInvalidateFoodAllergy();
  const [serverDuplicate, setServerDuplicate] = useState<SafeFood | null>(null);
  const record = foodQuery.data;
  const [editing, setEditing] = useState(false);
  const [pastOpen, setPastOpen] = useState(false);
  const [sheet, setSheet] = useState<{
    kind: FoodAddKind;
    food?: SafeFood | null;
    tip?: MealtimeTip | null;
  } | null>(null);

  const name = firstWord(activeChild?.name) || 'Child';
  const loggedBy = firstWord(me?.profile.name) || 'Parent';
  const allergies = foodAllergies(lighthouse.data);
  const empty = foodGuideEmpty(record);
  const checkIn = todayCheckIn(record);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));
  const goMedical = () => router.push({ pathname: '/(tabs)/care/lighthouse', params: { tab: 'medical' } } as Href);

  const openAdd = (kind: FoodAddKind = 'safe') => setSheet({ kind });

  if (foodQuery.isError) {
    return (
      <Screen>
        <FoodHeader title="Food & meals" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Food & meals didn't load"
          body="This food guide could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={foodQuery.error}
          onRetry={() => void foodQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <FoodHeader title="Food & meals" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading food guide…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <FoodHeader title="Food & meals" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Choose a child to open Food & meals.</Text>
      </Screen>
    );
  }

  const childId = activeChild.id;

  return (
    <Screen>
      {editing ? (
        <View style={{ paddingBottom: 8 }}>
          <View style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
            <HeaderPill label="Cancel" onPress={() => setEditing(false)} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Edit Food & meals</Text>
              <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>For {name}</Text>
            </View>
            <Pressable
              onPress={() => setEditing(false)}
              style={{
                height: 34,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: parent.color.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.onPrimary }}>Done</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FoodHeader
          title="Food & meals"
          childName={name}
          child={activeChild}
          onBack={goBack}
          onAdd={empty || !canEdit ? undefined : () => openAdd('safe')}
          onEdit={empty || !canEdit ? undefined : () => setEditing(true)}
        />
      )}

      {allergies[0] && !editing ? (
        <Pressable
          onPress={goMedical}
          style={{
            marginTop: 8,
            padding: 14,
            borderRadius: 18,
            backgroundColor: '#FDF1EE',
            borderWidth: 1,
            borderColor: parent.color.dangerSoft,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}>
          <Icon name="alert-circle-red" size={22} color={parent.color.danger} />
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.dangerInk }}>{foodAllergyTitle(allergies[0])}</Text>
            <Text variant="small" style={{ marginTop: 2, color: parent.color.dangerInk }}>
              {!canEdit
                ? allergies[0].note || 'See emergency steps in Medical'
                : allergies[0].note
                  ? `${allergies[0].note} · Tap to edit in Medical`
                  : 'Tap to edit in Medical'}
            </Text>
          </View>
          <Icon name="chevron-right" size={16} color={parent.color.dangerInk} />
        </Pressable>
      ) : null}

      {empty && !editing ? (
        <EmptyFoodGuide
          name={name}
          child={activeChild}
          canEdit={canEdit}
          onAddFood={() => openAdd('safe')}
          onAddAllergy={() => openAdd('allergy')}
          onAddTip={() => openAdd('tip')}
          onStarter={async (food) => {
            try {
              cacheFood(await addSafeFood(childId, { name: food }));
            } catch (error) {
              const existing = duplicateSafeFoodFromError(error);
              if (existing) setServerDuplicate(existing);
              else toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that food.' });
            }
          }}
        />
      ) : editing ? (
        <EditFoodGuide
          foods={record.safeFoods}
          tips={record.mealtimeTips}
          onEditFood={(food) => setSheet({ kind: 'safe', food })}
          onEditTip={(tip) => setSheet({ kind: 'tip', tip })}
          onAddFood={() => openAdd('safe')}
          onAddTip={() => openAdd('tip')}
        />
      ) : (
        <>
          <SectionHead left="SAFE FOODS" right={`${record.safeFoods.length} ${record.safeFoods.length === 1 ? 'food' : 'foods'}`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {record.safeFoods.map((food) => (
              <View
                key={food.id}
                style={{
                  width: '48%',
                  flexGrow: 1,
                  maxWidth: '48.5%',
                  padding: 12,
                  borderRadius: 16,
                  backgroundColor: parent.color.surface,
                  borderWidth: 1,
                  borderColor: parent.color.border,
                }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>{food.name}</Text>
                {food.note ? (
                  <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
                    {food.note}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>

          <SectionHead left="MEALTIME TIPS" />
          <WhiteCard>
            {record.mealtimeTips.length ? (
              record.mealtimeTips.map((tip, index) => (
                <View
                  key={tip.id}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderBottomWidth: index === record.mealtimeTips.length - 1 ? 0 : 1,
                    borderBottomColor: parent.color.border,
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 10,
                  }}>
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      marginTop: 6,
                      backgroundColor: parent.color.accent,
                    }}
                  />
                  <Text style={{ ...geist('500'), flex: 1, fontSize: 15, lineHeight: 21, color: parent.color.ink }}>{tip.text}</Text>
                </View>
              ))
            ) : (
              <View style={{ padding: 14 }}>
                <Text variant="small">No mealtime tips yet.</Text>
              </View>
            )}
          </WhiteCard>

          <SectionHead left="TODAY'S CHECK-IN" right="Zero pressure" />
          <WhiteCard>
            <View style={{ padding: 14 }}>
              <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>How did lunch feel today?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                {FEELINGS.map((item) => {
                  const on = checkIn?.feeling === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => {
                        if (!canLog) return;
                        void saveMealCheckIn(childId, item.key, loggedBy)
                          .then(cacheFood)
                          .catch((error) => {
                            toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that check-in.' });
                          });
                      }}
                      style={{
                        height: 36,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: on ? parent.color.success : parent.color.border,
                        backgroundColor: on ? '#E7F2EC' : parent.color.surface,
                        justifyContent: 'center',
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 13, color: on ? parent.color.success : parent.color.ink }}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ marginTop: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="small" style={{ color: parent.color.ink2, flex: 1 }}>
                  {checkIn ? `Saved at ${formatClock(checkIn.savedAt)} by ${checkIn.loggedBy}` : 'Tap a feeling whenever it suits you'}
                </Text>
                <Pressable onPress={() => setPastOpen(true)} hitSlop={8}>
                  <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.accent }}>View past days</Text>
                </Pressable>
              </View>
            </View>
          </WhiteCard>
        </>
      )}

      <FoodAddSheet
        key={sheet ? `${sheet.kind}:${sheet.food?.id ?? sheet.tip?.id ?? 'new'}` : 'closed'}
        visible={sheet !== null}
        child={activeChild}
        childId={childId}
        initialKind={sheet?.kind ?? 'safe'}
        editingFood={sheet?.food}
        editingTip={sheet?.tip}
        onClose={() => setSheet(null)}
        serverDuplicate={serverDuplicate}
        onSaveFood={(input, existingId) => {
          void (existingId ? updateSafeFood(childId, existingId, input) : addSafeFood(childId, input))
            .then((next) => {
              cacheFood(next);
              setServerDuplicate(null);
              setSheet(null);
            })
            .catch((error) => {
              const existing = duplicateSafeFoodFromError(error);
              if (existing) {
                setServerDuplicate(existing);
                return;
              }
              toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that food.' });
            });
        }}
        onSaveTip={(text, existingId) => {
          void (existingId ? updateMealtimeTip(childId, existingId, text) : addMealtimeTip(childId, text))
            .then((next) => {
              cacheFood(next);
              setSheet(null);
            })
            .catch((error) => {
              toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that tip.' });
            });
        }}
        onSaveAllergy={(draft) => {
          void addFoodAllergy(activeChild, loggedBy, draft)
            .then(async () => {
              await invalidateAllergy(childId);
              setSheet(null);
              toast.show({ title: `${draft.name} saved`, detail: 'Saved to Medical & Food & meals', tick: true });
            })
            .catch((error) => {
              toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that allergy.' });
            });
        }}
        onEditExisting={(food) => setSheet({ kind: 'safe', food })}
        onRemoveFood={(food) => {
          void removeSafeFood(childId, food.id)
            .then(({ record: next, deleted, index }) => {
              cacheFood(next);
              setSheet(null);
              if (!deleted) return;
              toast.show({
                title: `Removed "${deleted.name}"`,
                undo: () => {
                  void restoreSafeFood(childId, deleted, index)
                    .then(cacheFood)
                    .catch((error) => {
                      toast.show({ title: error instanceof ApiError ? error.message : 'Could not restore that food.' });
                    });
                },
              });
            })
            .catch((error) => {
              toast.show({ title: error instanceof ApiError ? error.message : 'Could not remove that food.' });
            });
        }}
        onRemoveTip={(tip) => {
          void removeMealtimeTip(childId, tip.id)
            .then(({ record: next, deleted, index }) => {
              cacheFood(next);
              setSheet(null);
              if (!deleted) return;
              toast.show({
                title: `Removed "${deleted.text}"`,
                undo: () => {
                  void restoreMealtimeTip(childId, deleted, index)
                    .then(cacheFood)
                    .catch((error) => {
                      toast.show({ title: error instanceof ApiError ? error.message : 'Could not restore that tip.' });
                    });
                },
              });
            })
            .catch((error) => {
              toast.show({ title: error instanceof ApiError ? error.message : 'Could not remove that tip.' });
            });
        }}
      />

      <BottomSheet visible={pastOpen} onClose={() => setPastOpen(false)}>
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>Past check-ins</Text>
        <WhiteCard>
          {recentCheckIns(record).length ? (
            recentCheckIns(record).map((row, index, list) => (
              <View
                key={row.id}
                style={{
                  padding: 14,
                  borderBottomWidth: index === list.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                }}>
                <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>{formatCheckInDay(row.dateISO)}</Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  {feelingLabel(row.feeling)} · Saved at {formatClock(row.savedAt)} by {row.loggedBy}
                </Text>
              </View>
            ))
          ) : (
            <View style={{ padding: 14 }}>
              <Text variant="small">No check-ins saved yet.</Text>
            </View>
          )}
        </WhiteCard>
      </BottomSheet>
    </Screen>
  );
}

function FoodHeader({
  title,
  childName,
  child,
  onBack,
  onAdd,
  onEdit,
}: {
  title: string;
  childName: string;
  child: ChildRead | null;
  onBack: () => void;
  onAdd?: () => void;
  onEdit?: () => void;
}) {
  return (
    <View style={{ paddingBottom: 8 }}>
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 108, alignItems: 'flex-start' }}>
          <HeaderBack onPress={onBack} />
        </View>
        <Text
          style={{ ...geist('700'), flex: 1, textAlign: 'center', fontSize: 17, letterSpacing: -0.3, color: parent.color.ink }}
          numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: 108, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          {onAdd ? <IconButton name="plus-2" label="Add" onPress={onAdd} size={36} iconSize={18} /> : null}
          {onEdit ? <HeaderPill label="Edit" onPress={onEdit} /> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 }}>
        <Avatar uri={mediaUrl(child?.avatar_url)} name={childName} size={18} />
        <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>For {childName}</Text>
      </View>
    </View>
  );
}

function SectionHead({ left, right }: { left: string; right?: string }) {
  return (
    <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>{left}</Text>
      {right ? <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{right}</Text> : null}
    </View>
  );
}

function EmptyFoodGuide({
  name,
  child,
  canEdit,
  onAddFood,
  onAddAllergy,
  onAddTip,
  onStarter,
}: {
  name: string;
  child: ChildRead;
  canEdit: boolean;
  onAddFood: () => void;
  onAddAllergy: () => void;
  onAddTip: () => void;
  onStarter: (food: string) => void;
}) {
  return (
    <View>
      <WhiteCard>
        <View style={{ padding: 20, alignItems: 'center' }}>
          <Avatar uri={mediaUrl(child.avatar_url)} name={name} size={64} />
          <Text style={{ ...geist('700'), marginTop: 12, fontSize: 20, color: parent.color.ink, textAlign: 'center' }}>
            Start {name}&apos;s food guide
          </Text>
          <Text variant="small" style={{ marginTop: 8, textAlign: 'center', color: parent.color.ink2 }}>
            Add the foods {name} feels comfortable with and any food allergies. There&apos;s no right number — start with one or two.
          </Text>
          {canEdit ? (
          <View style={{ width: '100%', marginTop: 16, gap: 10 }}>
            <Button label="+ Add first safe food" onPress={onAddFood} />
            <Button label="Add a food allergy" variant="secondary" onPress={onAddAllergy} />
          </View>
          ) : null}
        </View>
      </WhiteCard>

      {canEdit ? (
      <>
      <SectionHead left={starterHeading(child.age)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {starterFoods(child.age).map((food) => (
          <Pressable
            key={food}
            onPress={() => onStarter(food)}
            style={{
              height: 36,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>+ {food}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={onAddTip}
        style={{
          marginTop: 16,
          padding: 16,
          borderRadius: 18,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          alignItems: 'center',
        }}>
        <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>+ Add a mealtime tip for {name}</Text>
      </Pressable>
      </>
      ) : null}
    </View>
  );
}

function EditFoodGuide({
  foods,
  tips,
  onEditFood,
  onEditTip,
  onAddFood,
  onAddTip,
}: {
  foods: SafeFood[];
  tips: MealtimeTip[];
  onEditFood: (food: SafeFood) => void;
  onEditTip: (tip: MealtimeTip) => void;
  onAddFood: () => void;
  onAddTip: () => void;
}) {
  return (
    <View>
      <SectionHead left="SAFE FOODS" right="Tap any food to edit or remove" />
      <WhiteCard>
        {foods.map((food) => (
          <Pressable
            key={food.id}
            onPress={() => onEditFood(food)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}>
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{food.name}</Text>
              <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                {food.note ? `Note: ${food.note}` : 'No note added'}
              </Text>
            </View>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
        ))}
        <Pressable onPress={onAddFood} style={{ paddingHorizontal: 14, paddingVertical: 14 }}>
          <Text style={{ ...geist('600'), color: parent.color.accent }}>+ Add safe food</Text>
        </Pressable>
      </WhiteCard>

      <SectionHead left="MEALTIME TIPS" right="Tap to edit or remove" />
      <WhiteCard>
        {tips.map((tip) => (
          <Pressable
            key={tip.id}
            onPress={() => onEditTip(tip)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}>
            <Text style={{ ...geist('500'), flex: 1, fontSize: 15, color: parent.color.ink }}>{tip.text}</Text>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
        ))}
        <Pressable onPress={onAddTip} style={{ paddingHorizontal: 14, paddingVertical: 14 }}>
          <Text style={{ ...geist('600'), color: parent.color.accent }}>+ Add mealtime tip</Text>
        </Pressable>
      </WhiteCard>
    </View>
  );
}
