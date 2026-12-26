import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { TextField } from '@/components/ui/text-field';
import { Segmented, WhiteCard } from '@/features/care/components/lighthouse-parts';
import {
  findDuplicateSafeFood,
  type FoodAllergyDraft,
  type SafeFood,
} from '@/features/care/stores/food-store';
import { wordsFor } from '@/constants/profile-catalog';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

export type FoodAddKind = 'safe' | 'tip' | 'allergy';

const SEVERITY = ['Mild', 'Moderate', 'Severe'] as const;

export function FoodAddSheet({
  visible,
  child,
  childId,
  initialKind = 'safe',
  editingFood,
  editingTip,
  onClose,
  onSaveFood,
  onSaveTip,
  onSaveAllergy,
  onEditExisting,
  onRemoveFood,
  onRemoveTip,
  serverDuplicate,
}: {
  visible: boolean;
  child: ChildRead | null;
  childId: number;
  initialKind?: FoodAddKind;
  editingFood?: SafeFood | null;
  editingTip?: { id: string; text: string } | null;
  serverDuplicate?: SafeFood | null;
  onClose: () => void;
  onSaveFood: (input: { name: string; note?: string }, existingId?: string) => void;
  onSaveTip: (text: string, existingId?: string) => void;
  onSaveAllergy: (draft: FoodAllergyDraft) => void;
  onEditExisting: (food: SafeFood) => void;
  onRemoveFood?: (food: SafeFood) => void;
  onRemoveTip?: (tip: { id: string; text: string }) => void;
}) {
  const name = firstWord(child?.name) || 'Child';
  const words = wordsFor(child?.pronouns, name);
  const editing = Boolean(editingFood || editingTip);
  const [kind, setKind] = useState<FoodAddKind>(editingTip ? 'tip' : initialKind);
  const [foodName, setFoodName] = useState(editingFood?.name ?? '');
  const [note, setNote] = useState(editingFood?.note ?? '');
  const [tip, setTip] = useState(editingTip?.text ?? '');
  const [allergyName, setAllergyName] = useState('');
  const [severity, setSeverity] = useState<(typeof SEVERITY)[number]>('Moderate');
  const [allergyNote, setAllergyNote] = useState('');

  const duplicate = useMemo(() => {
    if (kind !== 'safe') return null;
    return serverDuplicate ?? findDuplicateSafeFood(childId, foodName, editingFood?.id);
  }, [childId, editingFood?.id, foodName, kind, serverDuplicate]);

  const canSave =
    kind === 'safe'
      ? Boolean(foodName.trim()) && !duplicate
      : kind === 'tip'
        ? Boolean(tip.trim())
        : Boolean(allergyName.trim());

  const title = editingFood ? 'Edit safe food' : editingTip ? 'Edit mealtime tip' : 'Add to Food & meals';

  const save = () => {
    if (!canSave) return;
    if (kind === 'safe') onSaveFood({ name: foodName.trim(), note: note.trim() || undefined }, editingFood?.id);
    else if (kind === 'tip') onSaveTip(tip.trim(), editingTip?.id);
    else onSaveAllergy({ name: allergyName.trim(), severity, note: allergyNote.trim() });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={{ ...geist('600'), color: parent.color.ink2 }}>Cancel</Text>
        </Pressable>
        <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 8 }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <Avatar uri={mediaUrl(child?.avatar_url)} name={name} size={16} />
            <Text variant="small">For {name}</Text>
          </View>
        </View>
        <Pressable
          onPress={save}
          disabled={!canSave}
          style={{
            height: 32,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: parent.color.accent,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: canSave ? 1 : 0.4,
          }}>
          <Text style={{ ...geist('700'), fontSize: 13, color: parent.color.onPrimary }}>Save</Text>
        </Pressable>
      </View>

      {!editing ? (
        <View style={{ marginBottom: 12 }}>
          <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3, marginBottom: 4 }}>
            What are you adding?
          </Text>
          <Segmented
            tabs={[
              { key: 'safe', label: 'Safe food' },
              { key: 'tip', label: 'Mealtime tip' },
              { key: 'allergy', label: 'Food allergy' },
            ]}
            value={kind}
            onChange={(key) => setKind(key as FoodAddKind)}
          />
        </View>
      ) : null}

      <WhiteCard>
        <View style={{ padding: 14, gap: 12 }}>
          {kind === 'safe' ? (
            <>
              <TextField label="Food name" value={foodName} onChangeText={setFoodName} placeholder="e.g. Plain pasta" />
              <TextField
                label="Helpful note (optional)"
                value={note}
                onChangeText={setNote}
                placeholder="e.g. Small pieces, no sauce"
              />
              <Text variant="small" style={{ color: parent.color.ink3 }}>
                Shown subtly under the food name on Food & meals and shared carer links.
              </Text>
              {duplicate ? (
                <View
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    backgroundColor: parent.color.goldSoft,
                    borderWidth: 1,
                    borderColor: parent.color.gold,
                    gap: 8,
                  }}>
                  <Text style={{ ...geist('700'), fontSize: 14, color: parent.color.goldInk }}>
                    Already in {name}&apos;s safe foods
                  </Text>
                  <Text variant="small" style={{ color: parent.color.goldInk }}>
                    Edit the existing entry instead of adding a duplicate.
                  </Text>
                  <Pressable
                    onPress={() => onEditExisting(duplicate)}
                    style={{
                      alignSelf: 'flex-start',
                      height: 32,
                      paddingHorizontal: 12,
                      borderRadius: 999,
                      backgroundColor: parent.color.primary,
                      justifyContent: 'center',
                    }}>
                    <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.onPrimary }}>Edit existing</Text>
                  </Pressable>
                </View>
              ) : null}
            </>
          ) : null}

          {kind === 'tip' ? (
            <TextField
              label="Mealtime tip"
              value={tip}
              onChangeText={setTip}
              placeholder={`e.g. Use ${words.possessive} green cup only`}
              multiline
            />
          ) : null}

          {kind === 'allergy' ? (
            <>
              <TextField label="Allergy name" value={allergyName} onChangeText={setAllergyName} placeholder="e.g. Peanut" />
              <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>SEVERITY</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {SEVERITY.map((item) => {
                  const on = severity === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setSeverity(item)}
                      style={{
                        flex: 1,
                        height: 36,
                        borderRadius: 999,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: on ? parent.color.primary : parent.color.surface,
                        borderWidth: 1,
                        borderColor: on ? parent.color.primary : parent.color.border,
                      }}>
                      <Text style={{ ...geist('600'), fontSize: 13, color: on ? parent.color.onPrimary : parent.color.ink }}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextField
                label="Emergency note"
                value={allergyNote}
                onChangeText={setAllergyNote}
                placeholder="e.g. EpiPen location"
              />
              <Text variant="small" style={{ color: parent.color.ink3 }}>
                Saved to Medical & Food & meals
              </Text>
            </>
          ) : null}
        </View>
      </WhiteCard>

      {editingFood && onRemoveFood ? (
        <Pressable
          onPress={() => onRemoveFood(editingFood)}
          style={{
            marginTop: 12,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            borderRadius: 18,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ ...geist('600'), color: parent.color.danger }}>Remove</Text>
        </Pressable>
      ) : null}

      {editingTip && onRemoveTip ? (
        <Pressable
          onPress={() => onRemoveTip(editingTip)}
          style={{
            marginTop: 12,
            backgroundColor: parent.color.surface,
            borderWidth: 1,
            borderColor: parent.color.border,
            borderRadius: 18,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ ...geist('600'), color: parent.color.danger }}>Remove</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}
