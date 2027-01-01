import DateTimePicker from '@/components/ui/date-time-picker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import type { ChildRead } from '@/api/schemas';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { TextField } from '@/components/ui/text-field';
import { Segmented, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { RemoveMedicineDialog } from '@/features/care/components/medicines-dialogs';
import { lighthouseTitle } from '@/features/care/stores/lighthouse-store';
import {
  newMedicineId,
  type Medicine,
  type ScheduleType,
} from '@/features/care/stores/medicines-store';
import { Toggle } from '@/features/together/components/together-toggle';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { mediaUrl } from '@/utils/media';
import { firstWord } from '@/utils/name';

type Draft = {
  name: string;
  dose: string;
  maxIn24h: string;
  scheduleType: ScheduleType;
  time: Date;
  prescribedBy: string;
  notifyParents: boolean;
  showOnLighthouse: boolean;
};

function parseTime(label?: string): Date {
  const date = new Date();
  date.setSeconds(0, 0);
  if (!label) {
    date.setHours(19, 0, 0, 0);
    return date;
  }
  const match = label.trim().toLowerCase().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/);
  if (!match) {
    date.setHours(19, 0, 0, 0);
    return date;
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3];
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function formatScheduleTime(date: Date): string {
  return date
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase();
}

function draftFrom(medicine: Medicine | null): Draft {
  return {
    name: medicine?.name ?? '',
    dose: medicine?.dose ?? '',
    maxIn24h: String(medicine?.maxIn24h ?? 1),
    scheduleType: medicine?.scheduleType ?? 'daily',
    time: parseTime(medicine?.scheduledTime),
    prescribedBy: medicine?.prescribedBy ?? '',
    notifyParents: medicine?.notifyParents ?? true,
    showOnLighthouse: medicine?.showOnLighthouse ?? true,
  };
}

export function MedicineSheet({
  visible,
  medicine,
  child,
  parents,
  onClose,
  onSave,
  onRemove,
}: {
  visible: boolean;
  medicine: Medicine | null;
  child: ChildRead | null;
  parents: string;
  onClose: () => void;
  onSave: (medicine: Medicine) => void;
  onRemove?: (medicine: Medicine) => void;
}) {
  const [draft, setDraft] = useState(() => draftFrom(medicine));
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [pickingTime, setPickingTime] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const name = firstWord(child?.name) || 'Child';
  const editing = Boolean(medicine);

  const save = () => {
    if (!child) return;
    if (!draft.name.trim() || !draft.dose.trim()) { setAttemptedSave(true); return; }
    const max = Math.max(1, Number.parseInt(draft.maxIn24h, 10) || 1);
    onSave({
      id: medicine?.id ?? newMedicineId(),
      childId: child.id,
      name: draft.name.trim(),
      dose: draft.dose.trim(),
      scheduleType: draft.scheduleType,
      scheduledTime: draft.scheduleType === 'daily' ? formatScheduleTime(draft.time) : undefined,
      maxIn24h: draft.scheduleType === 'daily' ? Math.max(1, max) : max,
      prescribedBy: draft.prescribedBy.trim() || undefined,
      notifyParents: draft.notifyParents,
      showOnLighthouse: draft.showOnLighthouse,
      archived: false,
      iconKey: medicine?.iconKey ?? 'bottle',
    });
  };

  return (
    <>
      <BottomSheet visible={visible} onClose={onClose}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={{ ...geist('600'), color: parent.color.ink2 }}>Cancel</Text>
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{editing ? 'Edit medicine' : 'Add medicine'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Avatar uri={mediaUrl(child?.avatar_url)} name={name} size={16} />
              <Text variant="small">For {name}</Text>
            </View>
          </View>
          <Pressable
            onPress={save}
            style={{
              height: 32,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: parent.color.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('700'), fontSize: 13, color: parent.color.onPrimary }}>Save</Text>
          </Pressable>
        </View>

        <WhiteCard>
          <View style={{ padding: 14, gap: 12 }}>
            {attemptedSave && (!draft.name.trim() || !draft.dose.trim()) ? <Text variant="small">Enter a medicine name and dose.</Text> : null}
            <TextField label="Medicine name" value={draft.name} onChangeText={(value) => setDraft((current) => ({ ...current, name: value }))} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <TextField label="Dose" value={draft.dose} onChangeText={(value) => setDraft((current) => ({ ...current, dose: value }))} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Max in 24h"
                  value={draft.maxIn24h}
                  keyboardType="number-pad"
                  onChangeText={(value) => setDraft((current) => ({ ...current, maxIn24h: value }))}
                />
              </View>
            </View>
            <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>SCHEDULE</Text>
            <Segmented
              tabs={[
                { key: 'daily', label: 'Regular daily' },
                { key: 'as_needed', label: 'As needed' },
              ]}
              value={draft.scheduleType}
              onChange={(key) => setDraft((current) => ({ ...current, scheduleType: key as ScheduleType }))}
            />
            {draft.scheduleType === 'daily' ? (
              <Pressable onPress={() => setPickingTime(true)} accessibilityRole="button" accessibilityLabel="Time">
                <Text variant="label" style={{ marginBottom: 8 }}>
                  Time
                </Text>
                <View
                  style={{
                    minHeight: 56,
                    borderRadius: 16,
                    backgroundColor: parent.color.surface,
                    borderWidth: 1,
                    borderColor: parent.color.border2,
                    paddingHorizontal: 16,
                    justifyContent: 'center',
                  }}>
                  <Text style={{ ...geist('400'), fontSize: 16, color: parent.color.ink }}>{formatScheduleTime(draft.time)}</Text>
                </View>
              </Pressable>
            ) : null}
            <TextField
              label="Prescribed by"
              value={draft.prescribedBy}
              onChangeText={(value) => setDraft((current) => ({ ...current, prescribedBy: value }))}
            />
          </View>
        </WhiteCard>

        {pickingTime ? (
          <DateTimePicker
            value={draft.time}
            mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(_, selected) => {
              if (Platform.OS !== 'ios') setPickingTime(false);
              if (selected) setDraft((current) => ({ ...current, time: selected }));
            }}
          />
        ) : null}

        <View style={{ marginTop: 12 }}>
          <WhiteCard>
            <View style={{ paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>
                  Notify {parents} at {formatScheduleTime(draft.time)}
                </Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  Pauses automatically once logged
                </Text>
              </View>
              <Toggle
                label="Notify parents"
                value={draft.notifyParents}
                onChange={(notifyParents) => setDraft((current) => ({ ...current, notifyParents }))}
              />
            </View>
            <View
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderTopWidth: 1,
                borderTopColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}>
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Show on {lighthouseTitle(child)}</Text>
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  Visible in Medical & shared links
                </Text>
              </View>
              <Toggle
                label="Show on Lighthouse"
                value={draft.showOnLighthouse}
                onChange={(showOnLighthouse) => setDraft((current) => ({ ...current, showOnLighthouse }))}
              />
            </View>
          </WhiteCard>
        </View>

        {editing && medicine ? (
          <Pressable
            onPress={() => setConfirmRemove(true)}
            style={{
              marginTop: 12,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              borderRadius: 18,
              paddingVertical: 14,
              alignItems: 'center',
            }}>
            <Text style={{ ...geist('600'), color: parent.color.danger }}>Remove medicine</Text>
          </Pressable>
        ) : null}
      </BottomSheet>

      {medicine ? (
        <RemoveMedicineDialog
          visible={confirmRemove}
          medicineName={medicine.name}
          childName={name}
          lighthouseTitle={lighthouseTitle(child)}
          onKeep={() => setConfirmRemove(false)}
          onRemove={() => {
            setConfirmRemove(false);
            onRemove?.(medicine);
          }}
        />
      ) : null}
    </>
  );
}
