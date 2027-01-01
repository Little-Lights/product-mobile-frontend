import DateTimePicker from '@/components/ui/date-time-picker';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { HeaderBack, LighthouseHeader, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { DoseWarningDialog } from '@/features/care/components/medicines-dialogs';
import { careArt } from '@/features/care/lib/art';
import { useLighthouse } from '@/features/care/stores/lighthouse-store';
import {
  activeMedicines,
  contactPhone,
  doseSafety,
  doseWarningFromError,
  filterLabel,
  formatClock,
  formatHistoryWhen,
  formatTodayHeading,
  localDay,
  logMedicineDose,
  logsInLast24h,
  undoMedicineDose,
  useMedicines,
  useMedicinesCache,
  type DoseLog,
  type DoseSafety,
  type Medicine,
} from '@/features/care/stores/medicines-store';
import { useSession } from '@/providers/session-provider';
import { useOnline } from '@/queries/use-online';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function MedicinesHistoryScreen() {
  const router = useRouter();
  const online = useOnline();
  const toast = useToast();
  const { activeChild, me } = useSession();
  const query = useMedicines();
  const lighthouse = useLighthouse();
  const cacheMedicines = useMedicinesCache();
  const record = query.data;
  const [filter, setFilter] = useState('all');
  const [earlier, setEarlier] = useState(false);
  const [warning, setWarning] = useState<{ medicine: Medicine; at: Date; safety?: DoseSafety } | null>(null);
  const loggedBy = firstWord(me?.profile.name) || 'Parent';
  const medicines = record?.medicines ?? [];
  const active = activeMedicines(record);
  const filterMeds = medicines.filter((row) => !row.archived || (record?.logs ?? []).some((log) => log.medicineId === row.id));

  const logs = useMemo(() => {
    const rows = [...(record?.logs ?? [])].sort((a, b) => +new Date(b.loggedAt) - +new Date(a.loggedAt));
    if (filter === 'all') return rows;
    return rows.filter((row) => row.medicineId === filter);
  }, [filter, record?.logs]);

  const today = localDay(new Date());
  const todayRows = logs.filter((row) => localDay(new Date(row.loggedAt)) === today);
  const earlierRows = logs.filter((row) => localDay(new Date(row.loggedAt)) !== today);

  const persistLog = (medicine: Medicine, at: Date, skipSafety = false) => {
    if (!record || !activeChild) return;
    if (!skipSafety) {
      const safety = doseSafety(record, medicine, at);
      if (safety.blocked) {
        setWarning({ medicine, at });
        return;
      }
    }
    void logMedicineDose(activeChild.id, {
      medicine,
      loggedAt: at.toISOString(),
      loggedBy,
      force: skipSafety,
      online,
    })
      .then((next) => {
        cacheMedicines(next);
        setEarlier(false);
      })
      .catch((error) => {
        const safety = doseWarningFromError(error, medicine);
        if (safety) setWarning({ medicine, at, safety });
      });
  };

  if (query.isError) {
    return (
      <Screen>
        <LighthouseHeader
          title="Dose history"
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/medicines' as Href))} />}
        />
        <ErrorState
          title="Dose history didn't load"
          body="Dose history could not be loaded from the server."
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!record) {
    return (
      <Screen>
        <LighthouseHeader
          title="Dose history"
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/medicines' as Href))} />}
        />
        <Text variant="t2">Loading dose history…</Text>
      </Screen>
    );
  }

  const warningSafety = warning?.safety ?? (warning ? doseSafety(record, warning.medicine, warning.at) : null);

  return (
    <Screen>
      <LighthouseHeader
        title="Dose history"
        child={activeChild}
        left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/medicines' as Href))} />}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
        {[{ id: 'all', label: 'All' }, ...filterMeds.map((row) => ({ id: row.id, label: filterLabel(row.name) }))].map((item) => {
          const on = filter === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setFilter(item.id)}
              style={{
                height: 34,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: on ? parent.color.primary : parent.color.surface,
                borderWidth: 1,
                borderColor: on ? parent.color.primary : parent.color.border,
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('600'), fontSize: 13, color: on ? parent.color.onPrimary : parent.color.ink }}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <HistorySection
        title={`TODAY · ${formatTodayHeading()}`}
        count={`${todayRows.length} ${todayRows.length === 1 ? 'dose' : 'doses'} logged`}
        rows={todayRows}
        medicines={medicines}
        recordLogs={record.logs}
        onUndo={(id) => {
          if (!activeChild) return;
          void undoMedicineDose(activeChild.id, id)
            .then(cacheMedicines)
            .catch((caught) => {
              toast.show({ title: caught instanceof Error ? caught.message : 'Could not undo that dose.' });
            });
        }}
      />
      <HistorySection title="EARLIER THIS WEEK" rows={earlierRows} medicines={medicines} recordLogs={record.logs} />

      <Pressable
        onPress={() => setEarlier(true)}
        style={{
          marginTop: 16,
          padding: 16,
          borderRadius: 18,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          alignItems: 'center',
        }}>
        <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.ink }}>+ Log an earlier dose</Text>
      </Pressable>

      <EarlierDoseSheet
        key={earlier ? 'open' : 'closed'}
        visible={earlier}
        medicines={active}
        onClose={() => setEarlier(false)}
        onSave={(medicine, at) => persistLog(medicine, at)}
      />

      {warning && warningSafety ? (
        <DoseWarningDialog
          visible
          title={warningSafety.title}
          body={warningSafety.body}
          parentName={warningSafety.parentName}
          phone={contactPhone(lighthouse.data, warningSafety.parentName)}
          onKeepSafe={() => setWarning(null)}
          onLogAnyway={() => {
            const next = warning;
            setWarning(null);
            persistLog(next.medicine, next.at, true);
          }}
        />
      ) : null}
    </Screen>
  );
}

function HistorySection({
  title,
  count,
  rows,
  medicines,
  recordLogs,
  onUndo,
}: {
  title: string;
  count?: string;
  rows: DoseLog[];
  medicines: Medicine[];
  recordLogs: DoseLog[];
  onUndo?: (id: string) => void;
}) {
  if (!rows.length && !count) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
        <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>{title}</Text>
        {count ? <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{count}</Text> : null}
      </View>
      <WhiteCard>
        {rows.length === 0 ? (
          <View style={{ padding: 14 }}>
            <Text variant="small">No doses logged yet today.</Text>
          </View>
        ) : (
          rows.map((row, index) => {
            const medicine = medicines.find((item) => item.id === row.medicineId);
            const in24 = medicine ? logsInLast24h({ childId: row.childId, medicines, logs: recordLogs, syncIssue: null }, medicine.id, new Date(row.loggedAt)) : [];
            const place = medicine?.scheduleType === 'as_needed' ? `${in24.length} of ${medicine.maxIn24h} in 24h` : null;
            const sameDay = localDay(new Date(row.loggedAt)) === localDay(new Date());
            return (
              <View
                key={row.id}
                style={{
                  padding: 14,
                  borderBottomWidth: index === rows.length - 1 ? 0 : 1,
                  borderBottomColor: parent.color.border,
                  flexDirection: 'row',
                  gap: 10,
                  alignItems: 'center',
                }}>
                <Image source={careArt.medicine} style={{ width: 36, height: 36 }} contentFit="contain" />
                <View style={{ flex: 1 }}>
                  <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>
                    {medicine?.name ?? 'Medicine'} · {row.dose}
                  </Text>
                  <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                    {sameDay ? `${formatClock(row.loggedAt)} · Logged by ${row.loggedBy}` : `${formatHistoryWhen(row.loggedAt)} · Logged by ${row.loggedBy}`}
                    {place ? ` · ${place}` : ''}
                    {row.syncStatus === 'queued' ? ' · Queued' : ''}
                  </Text>
                </View>
                {sameDay && onUndo ? (
                  <Pressable onPress={() => onUndo(row.id)}>
                    <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.accent }}>Undo</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })
        )}
      </WhiteCard>
    </View>
  );
}

function EarlierDoseSheet({
  visible,
  medicines,
  onClose,
  onSave,
}: {
  visible: boolean;
  medicines: Medicine[];
  onClose: () => void;
  onSave: (medicine: Medicine, at: Date) => void;
}) {
  const [medicineId, setMedicineId] = useState(medicines[0]?.id ?? '');
  const [when, setWhen] = useState(new Date());
  const [picking, setPicking] = useState<'date' | 'time' | 'datetime' | null>(null);
  const selected = medicines.find((row) => row.id === medicineId) ?? medicines[0];

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>Log an earlier dose</Text>
      {medicines.length === 0 ? <Text variant="small" style={{ marginBottom: 12 }}>Add a medicine before logging a dose.</Text> : null}
      <View style={{ gap: 8 }}>
        {medicines.map((medicine) => {
          const on = selected?.id === medicine.id;
          return (
            <Pressable
              key={medicine.id}
              onPress={() => setMedicineId(medicine.id)}
              style={{
                padding: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: on ? parent.color.ink : parent.color.border,
                backgroundColor: parent.color.surface,
              }}>
              <Text style={{ ...geist('600'), color: parent.color.ink }}>{medicine.name}</Text>
              <Text variant="small">{medicine.dose}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={() => setPicking(Platform.OS === 'android' ? 'date' : 'datetime')} style={{ marginTop: 12 }}>
        <WhiteCard>
          <View style={{ padding: 14 }}>
            <Text variant="small">Time</Text>
            <Text style={{ ...geist('600'), marginTop: 4, color: parent.color.ink }}>{formatHistoryWhen(when.toISOString())}</Text>
          </View>
        </WhiteCard>
      </Pressable>
      {picking ? (
        <DateTimePicker
          value={when}
          mode={picking === 'datetime' ? 'datetime' : picking}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          maximumDate={new Date()}
          onChange={(_, selectedDate) => {
            if (!selectedDate) {
              if (Platform.OS === 'android') setPicking(null);
              return;
            }
            setWhen(selectedDate);
            if (Platform.OS === 'android') {
              setPicking(picking === 'date' ? 'time' : null);
              return;
            }
            if (Platform.OS !== 'ios') setPicking(null);
          }}
        />
      ) : null}
      <View style={{ marginTop: 16 }}>
        <Button
          label="Save dose"
          disabled={!selected}
          onPress={() => {
            if (selected) onSave(selected, when);
          }}
        />
      </View>
    </BottomSheet>
  );
}
