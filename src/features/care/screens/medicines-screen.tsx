import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { IconButton } from '@/components/ui/top-bar';
import { useToast } from '@/components/ui/toast';
import { careArt } from '@/features/care/lib/art';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { HeaderBack, LighthouseHeader, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { useLighthouse } from '@/features/care/stores/lighthouse-store';
import { MedicineSheet } from '@/features/care/components/medicine-sheet';
import { DoseWarningDialog } from '@/features/care/components/medicines-dialogs';
import {
  activeMedicines,
  allergyBannerTitle,
  contactPhone,
  doseSafety,
  doseWarningFromError,
  formatClock,
  logMedicineDose,
  medicineAllergies,
  medicineLine,
  parentNames,
  todayLogs,
  undoMedicineDose,
  useMedicines,
  useMedicinesCache,
  useSaveMedicines,
  type DoseLog,
  type DoseSafety,
  type Medicine,
  type MedicinesRecord,
} from '@/features/care/stores/medicines-store';
import { useOnline } from '@/queries/use-online';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function MedicinesScreen() {
  const router = useRouter();
  const toast = useToast();
  const online = useOnline();
  const { activeChild, me, ready } = useSession();
  const medicinesQuery = useMedicines();
  const lighthouse = useLighthouse();
  const save = useSaveMedicines();
  const cacheMedicines = useMedicinesCache();
  const access = useCareAccess();
  const carer = isCarer(access);
  const canEdit = access.canEditMedical;
  const canLog = access.canLogMedicines;
  const record = medicinesQuery.data;
  const [sheet, setSheet] = useState<Medicine | null | 'new'>(null);
  const [warning, setWarning] = useState<{ medicine: Medicine; forceAt?: Date; safety?: DoseSafety } | null>(null);
  const name = firstWord(activeChild?.name) || 'Child';
  const loggedBy = firstWord(me?.profile.name) || 'Parent';
  const allergies = medicineAllergies(lighthouse.data);
  const parents = parentNames(lighthouse.data);
  const active = activeMedicines(record);
  const queued = (record?.logs ?? []).filter((row) => row.syncStatus === 'queued');

  const persist = (next: MedicinesRecord) => {
    void save.mutateAsync(next).catch((error) => {
      toast.show({
        title: 'Could not save medicine',
        detail: error instanceof Error ? error.message : 'Try again in a moment.',
      });
    });
  };

  const logDose = (medicine: Medicine, at = new Date(), skipSafety = false) => {
    if (!record || !activeChild || !canLog) return;
    if (!skipSafety) {
      const safety = doseSafety(record, medicine, at);
      if (safety.blocked) {
        setWarning({ medicine, forceAt: at });
        return;
      }
    }
    const loggedAt = at.toISOString();
    void logMedicineDose(activeChild.id, {
      medicine,
      loggedAt,
      loggedBy,
      force: skipSafety,
      online,
    })
      .then((next) => {
        cacheMedicines(next);
        const queued = next.logs.some((row) => row.medicineId === medicine.id && row.loggedAt === loggedAt && row.syncStatus === 'queued');
        toast.show({
          title: `${medicine.name} logged`,
          detail: queued ? 'Queued · Will sync automatically when online' : `Given at ${formatClock(loggedAt)} by ${loggedBy}`,
          tick: true,
          undo: () => {
            const logged = next.logs.find((row) => row.medicineId === medicine.id && row.loggedAt === loggedAt);
            if (logged) {
              void undoMedicineDose(activeChild.id, logged.id)
                .then(cacheMedicines)
                .catch((caught) => {
                  toast.show({ title: caught instanceof Error ? caught.message : 'Could not undo that dose.' });
                });
            }
          },
        });
      })
      .catch((error) => {
        const safety = doseWarningFromError(error, medicine);
        if (safety) setWarning({ medicine, forceAt: at, safety });
      });
  };

  const undoLog = (logId: string) => {
    if (!activeChild) return;
    void undoMedicineDose(activeChild.id, logId)
      .then(cacheMedicines)
      .catch((caught) => {
        toast.show({ title: caught instanceof Error ? caught.message : 'Could not undo that dose.' });
      });
  };

  if (medicinesQuery.isError) {
    return (
      <Screen>
        <LighthouseHeader
          title="Medicines"
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <ErrorState
          title="Medicines didn't load"
          body="Medicines could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={medicinesQuery.error}
          onRetry={() => void medicinesQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <LighthouseHeader
          title="Medicines"
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <Text variant="t2">Loading medicines…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <LighthouseHeader
          title="Medicines"
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <Text variant="t2">Choose a child to open Medicines.</Text>
      </Screen>
    );
  }

  const warningMedicine = warning?.medicine;
  const warningSafety = warning?.safety
    ?? (warningMedicine ? doseSafety(record, warningMedicine, warning?.forceAt ?? new Date()) : null);

  return (
    <Screen>
      <LighthouseHeader
        title="Medicines"
        child={activeChild}
        left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        right={canEdit ? <IconButton name="plus-2" label="Add medicine" onPress={() => setSheet('new')} /> : undefined}
      />

      {!online ? (
        <View
          style={{
            marginTop: 8,
            padding: 14,
            borderRadius: 18,
            backgroundColor: parent.color.goldSoft,
            borderWidth: 1,
            borderColor: parent.color.gold,
          }}>
          <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.goldInk }}>Offline · Saved on this phone</Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.goldInk }}>
            Double-dose checks across {parents}&apos;s phones pause until you&apos;re back online.
          </Text>
        </View>
      ) : null}

      {record.syncIssue ? (
        <View
          style={{
            marginTop: 10,
            padding: 14,
            borderRadius: 18,
            backgroundColor: '#FDF1EE',
            borderWidth: 1,
            borderColor: parent.color.dangerSoft,
          }}>
          <Text style={{ ...geist('600'), fontSize: 11, letterSpacing: 0.6, color: parent.color.dangerInk }}>
            NEEDS ATTENTION · Separate sync issue
          </Text>
          <Text style={{ ...geist('600'), marginTop: 6, fontSize: 15, color: parent.color.ink }}>{record.syncIssue.message}</Text>
          <Pressable
            onPress={() => persist({ ...record, syncIssue: null })}
            style={{
              marginTop: 10,
              alignSelf: 'flex-start',
              height: 32,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: parent.color.danger,
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.onPrimary }}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {allergies[0] ? (
        <Pressable
          onPress={() => router.push({ pathname: '/(tabs)/care/lighthouse', params: { tab: 'medical' } } as Href)}
          style={{
            marginTop: 12,
            padding: 14,
            borderRadius: 18,
            backgroundColor: '#FDF1EE',
            borderWidth: 1,
            borderColor: parent.color.dangerSoft,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}>
          <Image source={careArt.medicine} style={{ width: 36, height: 36 }} contentFit="contain" />
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.dangerInk }}>{allergyBannerTitle(allergies[0])}</Text>
            <Text variant="small" style={{ marginTop: 2, color: parent.color.dangerInk }}>
              {carer ? allergies[0].note || 'View emergency steps in Medical' : allergies[0].note || 'Tap to edit in Medical'}
              {!carer && allergies[0].note ? ' · Tap to edit in Medical' : ''}
            </Text>
          </View>
          <Icon name="chevron-right" size={16} color={parent.color.dangerInk} />
        </Pressable>
      ) : null}

      {active.length ? (
        <>
          <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>ACTIVE MEDICINES</Text>
            <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>
              {carer ? 'Log a dose when it is given' : 'Tap Edit to update or remove'}
            </Text>
          </View>
          <View style={{ gap: 12 }}>
            {active.map((medicine) => (
              <MedicineCard
                key={medicine.id}
                medicine={medicine}
                record={record}
                parents={parents}
                queued={queued.filter((row) => row.medicineId === medicine.id)}
                onEdit={canEdit ? () => setSheet(medicine) : undefined}
                onLog={canLog ? () => logDose(medicine) : undefined}
                onUndo={undoLog}
              />
            ))}
          </View>
        </>
      ) : (
        <View style={{ marginTop: 18 }}>
          <EmptyState
            title="No medicines yet"
            body={`Add the medicines ${name} takes so doses stay clear for everyone.`}
            actionLabel={canEdit ? '+ Add a medicine' : undefined}
            onAction={canEdit ? () => setSheet('new') : undefined}
          />
        </View>
      )}

      <Pressable
        onPress={() => router.push('/(tabs)/care/medicines/history' as Href)}
        style={{
          marginTop: 16,
          padding: 14,
          borderRadius: 18,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            backgroundColor: parent.color.surface2,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name="clock-time" size={20} color={parent.color.ink2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>View dose history</Text>
          <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
            See every logged dose and who gave it
          </Text>
        </View>
        <Icon name="chevron-right" size={16} color={parent.color.ink3} />
      </Pressable>

      {canEdit ? (
        <MedicineSheet
          key={sheet === 'new' ? 'new' : sheet?.id ?? 'closed'}
          visible={sheet !== null}
          medicine={sheet && sheet !== 'new' ? sheet : null}
          child={activeChild}
          parents={parents}
          onClose={() => setSheet(null)}
          onSave={(medicine) => {
            const exists = record.medicines.some((row) => row.id === medicine.id);
            persist({
              ...record,
              medicines: exists ? record.medicines.map((row) => (row.id === medicine.id ? medicine : row)) : [...record.medicines, medicine],
              syncIssue: online ? null : record.syncIssue,
            });
            setSheet(null);
          }}
          onRemove={(medicine) => {
            persist({
              ...record,
              medicines: record.medicines.map((row) => (row.id === medicine.id ? { ...row, archived: true } : row)),
            });
            setSheet(null);
          }}
        />
      ) : null}

      {warningMedicine && warningSafety ? (
        <DoseWarningDialog
          visible
          title={warningSafety.title}
          body={warningSafety.body}
          parentName={warningSafety.parentName}
          phone={contactPhone(lighthouse.data, warningSafety.parentName)}
          onKeepSafe={() => setWarning(null)}
          onLogAnyway={() => {
            const medicine = warningMedicine;
            const at = warning?.forceAt ?? new Date();
            setWarning(null);
            logDose(medicine, at, true);
          }}
        />
      ) : null}
    </Screen>
  );
}

function MedicineCard({
  medicine,
  record,
  parents,
  queued,
  onEdit,
  onLog,
  onUndo,
}: {
  medicine: Medicine;
  record: MedicinesRecord;
  parents: string;
  queued: DoseLog[];
  onEdit?: () => void;
  onLog?: () => void;
  onUndo: (id: string) => void;
}) {
  const today = todayLogs(record, medicine.id);
  const last = today[0];
  const givenDaily = medicine.scheduleType === 'daily' && Boolean(last);
  const last24 = today.length;

  return (
    <WhiteCard>
      <View style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Image source={careArt.medicine} style={{ width: 44, height: 44 }} contentFit="contain" />
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('700'), fontSize: 17, color: parent.color.ink }}>{medicine.name}</Text>
            <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
              {medicineLine(medicine)}
            </Text>
            {medicine.scheduleType === 'daily' ? (
              <Text variant="small" style={{ marginTop: 4, color: parent.color.ink3 }}>
                {[medicine.notifyParents ? `Reminder: ${parents}` : null, medicine.showOnLighthouse ? 'Shown on Lighthouse' : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}
          </View>
          {onEdit ? (
          <Pressable
            onPress={onEdit}
            style={{
              height: 30,
              paddingHorizontal: 12,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: parent.color.border,
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.ink }}>Edit</Text>
          </Pressable>
          ) : null}
        </View>

        {queued[0] ? (
          <View
            style={{
              marginTop: 12,
              padding: 10,
              borderRadius: 14,
              backgroundColor: parent.color.goldSoft,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}>
            <View style={{ paddingHorizontal: 8, height: 22, borderRadius: 999, backgroundColor: parent.color.gold, justifyContent: 'center' }}>
              <Text style={{ ...geist('700'), fontSize: 11, color: parent.color.goldInk }}>Queued</Text>
            </View>
            <Text variant="small" style={{ flex: 1, color: parent.color.goldInk }}>
              Will sync automatically when online
            </Text>
            <Pressable onPress={() => onUndo(queued[0].id)}>
              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.accent }}>Undo</Text>
            </Pressable>
          </View>
        ) : null}

        {givenDaily && last ? (
          <View
            style={{
              marginTop: 12,
              minHeight: 44,
              borderRadius: 14,
              backgroundColor: parent.color.successSoft,
              paddingHorizontal: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}>
            <Text style={{ ...geist('600'), flex: 1, fontSize: 13, color: parent.color.success }}>
              ✓ Given today at {formatClock(last.loggedAt)} by {last.loggedBy}
            </Text>
            <Pressable onPress={() => onUndo(last.id)}>
              <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.accent }}>Undo</Text>
            </Pressable>
          </View>
        ) : null}

        {medicine.scheduleType === 'as_needed' ? (
          <View
            style={{
              marginTop: 12,
              minHeight: 40,
              borderRadius: 14,
              backgroundColor: parent.color.surface2,
              paddingHorizontal: 12,
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>
              {last
                ? `${last24} of ${medicine.maxIn24h} given today · Last: ${formatClock(last.loggedAt)} by ${last.loggedBy}`
                : `None given today · max ${medicine.maxIn24h} in 24h`}
            </Text>
          </View>
        ) : null}

        {!givenDaily && onLog ? (
          <View style={{ marginTop: 12 }}>
            <Button label='Log "Given now"' onPress={onLog} />
          </View>
        ) : null}
      </View>
    </WhiteCard>
  );
}
