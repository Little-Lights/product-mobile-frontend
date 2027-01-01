import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  createCondition,
  deleteCondition,
  getMedicalHistory,
  patchCondition,
  patchVisitOutcome,
} from '@/api/endpoints/care-medical-history';
import { createAllergy, createContact, patchAllergy, patchContact, patchLighthouse } from '@/api/endpoints/care-lighthouse';
import { createDayItem, patchDayItem } from '@/api/endpoints/routine';
import { ApiError } from '@/api/errors';
import type { MedicalHistoryRead } from '@/api/schemas';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { careArt } from '@/features/care/lib/art';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { localDay } from '@/features/care/lib/device-record';
import { CallPill, GroupRow, SectionLabel, WhiteCard } from '@/features/care/components/lighthouse-parts';
import { CarePageHeader, SheetTopBar } from '@/features/care/components/page-header';
import { deviceTimeZone } from '@/features/today/lib/format';
import { keys } from '@/queries/keys';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

type NoteRow = MedicalHistoryRead['conditions_and_notes'][number];
type VisitRow = MedicalHistoryRead['past_visits'][number];
type DoctorRow = MedicalHistoryRead['doctors'][number];

type AddKind = 'pick' | 'condition' | 'allergy' | 'visit' | 'doctor';
type EditTarget =
  | { kind: 'condition'; row: NoteRow }
  | { kind: 'allergy'; row: NoteRow }
  | { kind: 'visit'; row: VisitRow }
  | { kind: 'doctor'; row: DoctorRow };

const doctorArt = require('../../../../assets/optimized/add/doctor.webp');

function visitWhen(dateISO: string | null | undefined): string {
  if (!dateISO) return '';
  const date = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(date.getTime())) return dateISO;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function yesterdayISO(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return localDay(date);
}

export function MedicalHistoryScreen() {
  const router = useRouter();
  const toast = useToast();
  const client = useQueryClient();
  const { activeChild, ready } = useSession();
  const access = useCareAccess();
  const carer = isCarer(access) || !access.canEditMedical;
  const childId = activeChild?.id ?? 0;
  const name = firstWord(activeChild?.name) || 'Child';
  const query = useQuery({
    queryKey: keys.medicalHistory(childId),
    queryFn: ({ signal }) => getMedicalHistory(childId, signal),
    enabled: childId > 0,
  });
  const [add, setAdd] = useState<AddKind | null>(null);
  const [edit, setEdit] = useState<EditTarget | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/lighthouse?tab=medical' as Href));
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: keys.medicalHistory(childId) }),
      client.invalidateQueries({ queryKey: keys.lighthouse(childId) }),
    ]);
  };

  if (query.isError) {
    return (
      <Screen>
        <CarePageHeader title="Medical history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <ErrorState
          title="Medical history didn't load"
          body="Medical history could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !query.data)) {
    return (
      <Screen>
        <CarePageHeader title="Medical history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Loading medical history…</Text>
      </Screen>
    );
  }

  if (!activeChild || !query.data) {
    return (
      <Screen>
        <CarePageHeader title="Medical history" childName={name} child={activeChild} onBack={goBack} showChildLine={false} />
        <Text variant="t2">Choose a child to open Medical history.</Text>
      </Screen>
    );
  }

  const record = query.data;
  const canEdit = !carer && record.permissions.can_edit;

  return (
    <Screen>
      <CarePageHeader
        title="Medical history"
        childName={name}
        child={activeChild}
        onBack={goBack}
        showChildLine={false}
        addLabel={canEdit ? '+ Add' : undefined}
        onAdd={canEdit ? () => setAdd('pick') : undefined}
      />

      <SectionLabel>CONDITIONS & NOTES</SectionLabel>
      <WhiteCard>
        {record.conditions_and_notes.length ? (
          record.conditions_and_notes.map((row, index) => (
            <GroupRow
              key={`${row.source}-${row.id}`}
              title={row.name}
              detail={row.detail || (row.source === 'allergy' ? 'Allergy' : 'Condition')}
              art={row.source === 'allergy' ? careArt.shield : careArt.note}
              last={index === record.conditions_and_notes.length - 1}
              onPress={
                canEdit
                  ? () => setEdit(row.source === 'allergy' ? { kind: 'allergy', row } : { kind: 'condition', row })
                  : undefined
              }
              right={canEdit ? <Icon name="chevron-right" size={16} color={parent.color.ink3} /> : undefined}
            />
          ))
        ) : (
          <GroupRow title="No conditions or allergies added yet" last />
        )}
      </WhiteCard>

      <SectionLabel>PAST VISITS</SectionLabel>
      <WhiteCard>
        {record.past_visits.length ? (
          record.past_visits.map((row, index) => (
            <GroupRow
              key={row.id}
              title={row.title}
              detail={[visitWhen(row.date_iso), row.outcome, row.with_name].filter(Boolean).join(' · ')}
              art={careArt.folder}
              last={index === record.past_visits.length - 1}
              onPress={canEdit ? () => setEdit({ kind: 'visit', row }) : undefined}
              right={canEdit ? <Icon name="chevron-right" size={16} color={parent.color.ink3} /> : undefined}
            />
          ))
        ) : (
          <GroupRow title="No past visits recorded yet" last />
        )}
      </WhiteCard>

      <SectionLabel>DOCTORS</SectionLabel>
      <WhiteCard>
        {record.doctors.length ? (
          record.doctors.map((row, index) => (
            <GroupRow
              key={row.id == null ? `gp-${row.name}` : String(row.id)}
              title={row.name}
              detail={[row.clinic, row.role].filter(Boolean).join(' · ')}
              art={doctorArt}
              last={index === record.doctors.length - 1}
              onPress={canEdit ? () => setEdit({ kind: 'doctor', row }) : undefined}
              right={row.phone ? <CallPill label="Call" phone={row.phone} filled /> : canEdit ? <Icon name="chevron-right" size={16} color={parent.color.ink3} /> : undefined}
            />
          ))
        ) : (
          <GroupRow title="No doctors added yet" last />
        )}
      </WhiteCard>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Seizure plan"
        onPress={() => router.push('/(tabs)/care/seizure-plan' as Href)}
        style={{ marginTop: 18 }}>
        <WhiteCard>
          <GroupRow
            title="Seizure plan"
            detail="What to do if a seizure starts"
            art={careArt.shield}
            last
            right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />}
          />
        </WhiteCard>
      </Pressable>

      <View style={{ marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }}>
        <Icon name="lock-outline" size={14} color={parent.color.ink3} />
        <Text variant="small" style={{ flex: 1, color: parent.color.ink3 }}>
          {`Only people in ${name}'s circle can see this.`}
        </Text>
      </View>

      <AddSheet
        kind={add}
        childName={name}
        onClose={() => setAdd(null)}
        onPick={setAdd}
        onSave={async (payload) => {
          try {
            if (payload.kind === 'condition') {
              await createCondition(childId, { name: payload.name, note: payload.note, kind: payload.noteKind });
            } else if (payload.kind === 'allergy') {
              await createAllergy(childId, {
                name: payload.name,
                note: payload.note,
                severity: payload.severity,
              });
            } else if (payload.kind === 'visit') {
              const created = await createDayItem({
                child_id: childId,
                kind: 'APPOINTMENT',
                title: payload.title,
                on_date: payload.dateISO,
                time_local: '09:00',
                timezone: deviceTimeZone(),
                with_name: payload.doctor || null,
              });
              if (payload.outcome) await patchVisitOutcome(childId, created.id, payload.outcome);
            } else {
              await createContact(childId, {
                name: payload.name,
                role: payload.role || 'Doctor',
                phone: payload.phone,
                clinic: payload.clinic || null,
              });
            }
            await refresh();
            setAdd(null);
          } catch (error) {
            toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that.' });
          }
        }}
      />

      <EditSheet
        target={edit}
        childName={name}
        onClose={() => setEdit(null)}
        onSave={async (payload) => {
          if (!edit) return;
          try {
            if (edit.kind === 'condition' && payload.kind === 'condition') {
              await patchCondition(childId, edit.row.id, { name: payload.name, note: payload.note, kind: payload.noteKind });
            } else if (edit.kind === 'allergy' && payload.kind === 'allergy') {
              await patchAllergy(childId, edit.row.id, { name: payload.name, note: payload.note, severity: payload.severity });
            } else if (edit.kind === 'visit' && payload.kind === 'visit') {
              await patchDayItem(edit.row.id, {
                title: payload.title,
                on_date: payload.dateISO,
                with_name: payload.doctor || null,
              });
              await patchVisitOutcome(childId, edit.row.id, payload.outcome || null);
            } else if (edit.kind === 'doctor' && payload.kind === 'doctor') {
              if (edit.row.id == null) {
                await patchLighthouse(childId, { gp_name: payload.name, gp_phone: payload.phone });
              } else {
                await patchContact(childId, edit.row.id, {
                  name: payload.name,
                  role: payload.role || 'Doctor',
                  phone: payload.phone,
                  clinic: payload.clinic || null,
                });
              }
            }
            await refresh();
            setEdit(null);
          } catch (error) {
            toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that.' });
          }
        }}
        onDelete={
          edit?.kind === 'condition'
            ? async () => {
                try {
                  await deleteCondition(childId, edit.row.id);
                  await refresh();
                  setEdit(null);
                } catch (error) {
                  toast.show({ title: error instanceof ApiError ? error.message : 'Could not delete that.' });
                }
              }
            : undefined
        }
      />
    </Screen>
  );
}

type AddPayload =
  | { kind: 'condition'; name: string; note: string; noteKind: 'condition' | 'sensitivity' }
  | { kind: 'allergy'; name: string; note: string; severity: string }
  | { kind: 'visit'; title: string; dateISO: string; outcome: string; doctor: string }
  | { kind: 'doctor'; name: string; role: string; clinic: string; phone: string };

function AddSheet({
  kind,
  childName,
  onClose,
  onPick,
  onSave,
}: {
  kind: AddKind | null;
  childName: string;
  onClose: () => void;
  onPick: (kind: AddKind) => void;
  onSave: (payload: AddPayload) => Promise<void>;
}) {
  return (
    <BottomSheet visible={Boolean(kind)} onClose={onClose}>
      {kind === 'pick' ? (
        <View>
          <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>Add to medical history</Text>
          <WhiteCard>
            <GroupRow title="Condition" detail="A diagnosis, sensitivity, or note" art={careArt.note} onPress={() => onPick('condition')} right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />} />
            <GroupRow title="Allergy" detail="A food, medicine, or other allergy" art={careArt.shield} onPress={() => onPick('allergy')} right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />} />
            <GroupRow title="Past visit" detail="A previous appointment and how it went" art={careArt.folder} onPress={() => onPick('visit')} right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />} />
            <GroupRow title="Doctor" detail="Clinic, GP, or specialist" art={doctorArt} last onPress={() => onPick('doctor')} right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />} />
          </WhiteCard>
        </View>
      ) : kind ? (
        <HistoryForm
          key={kind}
          mode={kind}
          childName={childName}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </BottomSheet>
  );
}

function EditSheet({
  target,
  childName,
  onClose,
  onSave,
  onDelete,
}: {
  target: EditTarget | null;
  childName: string;
  onClose: () => void;
  onSave: (payload: AddPayload | { kind: 'allergy'; name: string; note: string; severity: string }) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  return (
    <BottomSheet visible={Boolean(target)} onClose={onClose}>
      {target ? (
        <HistoryForm
          key={`${target.kind}-${'id' in target.row ? target.row.id : target.row.name}`}
          mode={target.kind}
          childName={childName}
          target={target}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
        />
      ) : null}
    </BottomSheet>
  );
}

function HistoryForm({
  mode,
  childName,
  target,
  onClose,
  onSave,
  onDelete,
}: {
  mode: 'condition' | 'allergy' | 'visit' | 'doctor';
  childName: string;
  target?: EditTarget;
  onClose: () => void;
  onSave: (payload: AddPayload | { kind: 'allergy'; name: string; note: string; severity: string }) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const condition = target?.kind === 'condition' ? target.row : null;
  const allergy = target?.kind === 'allergy' ? target.row : null;
  const visit = target?.kind === 'visit' ? target.row : null;
  const doctor = target?.kind === 'doctor' ? target.row : null;
  const [name, setName] = useState(condition?.name ?? allergy?.name ?? doctor?.name ?? '');
  const [note, setNote] = useState(condition?.detail ?? allergy?.detail ?? '');
  const [severity, setSeverity] = useState('');
  const [title, setTitle] = useState(visit?.title ?? '');
  const [dateISO, setDateISO] = useState(visit?.date_iso || yesterdayISO());
  const [outcome, setOutcome] = useState(visit?.outcome ?? '');
  const [withName, setWithName] = useState(visit?.with_name ?? '');
  const [role, setRole] = useState(doctor?.role ?? '');
  const [clinic, setClinic] = useState(doctor?.clinic ?? '');
  const [phone, setPhone] = useState(doctor?.phone ?? '');
  const [busy, setBusy] = useState(false);

  const canSave =
    mode === 'visit' ? Boolean(title.trim() && dateISO) : mode === 'doctor' ? Boolean(name.trim() && phone.trim()) : Boolean(name.trim());

  const save = async () => {
    if (!canSave || busy) return;
    setBusy(true);
    try {
      if (mode === 'condition') await onSave({ kind: 'condition', name: name.trim(), note: note.trim(), noteKind: 'condition' });
      else if (mode === 'allergy') await onSave({ kind: 'allergy', name: name.trim(), note: note.trim(), severity: severity.trim() || 'Noted' });
      else if (mode === 'visit') await onSave({ kind: 'visit', title: title.trim(), dateISO, outcome: outcome.trim(), doctor: withName.trim() });
      else await onSave({ kind: 'doctor', name: name.trim(), role: role.trim(), clinic: clinic.trim(), phone: phone.trim() });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <SheetTopBar
        title={target ? 'Edit' : mode === 'visit' ? 'Past visit' : mode === 'doctor' ? 'Doctor' : mode === 'allergy' ? 'Allergy' : 'Condition'}
        childName={childName}
        canSave={canSave && !busy}
        onCancel={onClose}
        onSave={() => void save()}
      />
      {mode === 'visit' ? (
        <>
          <TextField label="Visit" value={title} onChangeText={setTitle} placeholder="Paediatric review" />
          <View style={{ height: 12 }} />
          <TextField label="Date (YYYY-MM-DD)" value={dateISO} onChangeText={setDateISO} placeholder={yesterdayISO()} />
          <View style={{ height: 12 }} />
          <TextField label="Outcome" value={outcome} onChangeText={setOutcome} placeholder="Continue current plan" />
          <View style={{ height: 12 }} />
          <TextField label="Doctor" value={withName} onChangeText={setWithName} placeholder="Dr Shah" />
        </>
      ) : mode === 'doctor' ? (
        <>
          <TextField label="Name" value={name} onChangeText={setName} placeholder="Dr Shah" />
          <View style={{ height: 12 }} />
          <TextField label="Role" value={role} onChangeText={setRole} placeholder="GP" />
          {doctor?.id != null || !target ? (
            <>
              <View style={{ height: 12 }} />
              <TextField label="Clinic" value={clinic} onChangeText={setClinic} placeholder="Riverside Clinic" />
            </>
          ) : null}
          <View style={{ height: 12 }} />
          <TextField label="Phone" value={phone} onChangeText={setPhone} placeholder="Phone number" keyboardType="phone-pad" />
        </>
      ) : (
        <>
          <TextField label="Name" value={name} onChangeText={setName} placeholder={mode === 'allergy' ? 'Peanuts' : 'Epilepsy'} />
          {mode === 'allergy' ? (
            <>
              <View style={{ height: 12 }} />
              <TextField label="Severity" value={severity} onChangeText={setSeverity} placeholder="Severe" />
            </>
          ) : null}
          <View style={{ height: 12 }} />
          <TextField label="Note" value={note} onChangeText={setNote} placeholder="A short note" multiline />
        </>
      )}
      {onDelete ? (
        <View style={{ marginTop: 16 }}>
          <Button label="Delete condition" variant="red-soft" onPress={() => void onDelete()} />
        </View>
      ) : null}
    </View>
  );
}
