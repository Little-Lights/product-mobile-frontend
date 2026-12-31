import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ApiError } from '@/api/errors';
import { Avatar } from '@/components/ui/avatar';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { careArt, loveArtFor } from '@/features/care/lib/art';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import {
  CallPill,
  GroupRow,
  HeaderBack,
  HeaderPill,
  LighthouseHeader,
  SectionLabel,
  Segmented,
  WhiteCard,
} from '@/features/care/components/lighthouse-parts';
import {
  aboutTabLabel,
  allergiesLine,
  lighthouseTitle,
  lovesHeading,
  phrasesHeading,
  talksHeading,
  talksTabLabel,
  talkWithHeading,
  updatedLine,
  useLighthouse,
  useSaveLighthouse,
  type Allergy,
  type CareRow,
  type EmergencyContact,
  type EmergencyStep,
  type LighthouseRecord,
  type LoveItem,
  type PhraseRow,
  type TalkRow,
} from '@/features/care/stores/lighthouse-store';
import { medicinesSummaryLine, useMedicines } from '@/features/care/stores/medicines-store';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

type TabKey = 'about' | 'talks' | 'medical';

type EditTarget =
  | { kind: 'bio' }
  | { kind: 'love'; id?: string }
  | { kind: 'sensory'; id?: string }
  | { kind: 'daily'; id?: string }
  | { kind: 'talk'; id?: string }
  | { kind: 'phrase'; id?: string }
  | { kind: 'guidance' }
  | { kind: 'allergy'; id?: string }
  | { kind: 'step'; id?: string }
  | { kind: 'gp' }
  | { kind: 'contact'; id?: string };

function talkArt(art: TalkRow['art']) {
  if (art === 'pictures') return careArt.pictures;
  if (art === 'sentences') return careArt.sentences;
  if (art === 'speech') return careArt.speech;
  return careArt.words;
}

function newId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function LighthouseScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild } = useSession();
  const params = useLocalSearchParams<{ tab?: string }>();
  const query = useLighthouse();
  const medicines = useMedicines();
  const save = useSaveLighthouse();
  const access = useCareAccess();
  const carer = isCarer(access);
  const record = query.data;
  const startTab = params.tab === 'medical' || params.tab === 'talks' ? params.tab : 'about';
  const [tab, setTab] = useState<TabKey>(startTab);
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState<EditTarget | null>(null);
  const name = firstWord(activeChild?.name) || 'Child';
  const canEdit = access.canEditMedical;

  const persist = (next: LighthouseRecord) => {
    void save.mutateAsync(next).catch((error) => {
      toast.show({ title: error instanceof ApiError ? error.message : 'Could not save Lighthouse.' });
    });
  };

  if (!activeChild) {
    return (
      <Screen>
        <LighthouseHeader
          title="Lighthouse"
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <Text variant="t2">Choose a child to open their Lighthouse.</Text>
      </Screen>
    );
  }

  if (query.isError) {
    return (
      <Screen>
        <LighthouseHeader
          title={lighthouseTitle(activeChild)}
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <ErrorState
          title="Lighthouse didn't load"
          body="Lighthouse could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }

  if (!record) {
    return (
      <Screen>
        <LighthouseHeader
          title={lighthouseTitle(activeChild)}
          child={activeChild}
          left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        />
        <Text variant="t2">Loading Lighthouse…</Text>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        carer ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Medicines to log a dose"
            onPress={() => router.push('/(tabs)/care/medicines' as Href)}
            style={{
              padding: 14,
              borderRadius: 18,
              backgroundColor: parent.color.successSoft,
              borderWidth: 1,
              borderColor: '#C9E2D3',
            }}>
            <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.success }}>Open Medicines to log a dose</Text>
            <Text variant="small" style={{ marginTop: 4, color: parent.color.success }}>
              {medicines.data ? medicinesSummaryLine(medicines.data) : record.medicinesSummary} · Logging enabled for {access.name}
            </Text>
          </Pressable>
        ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text variant="small" style={{ flex: 1, color: parent.color.ink3 }}>
            {updatedLine(record)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share Lighthouse"
            onPress={() => router.push('/(tabs)/care/share-lighthouse' as Href)}
            style={({ pressed }) => ({
              height: 40,
              paddingHorizontal: 14,
              borderRadius: 999,
              backgroundColor: parent.color.accent,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.85 : 1,
            })}>
            <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.onPrimary }}>Share Lighthouse</Text>
          </Pressable>
        </View>
        )
      }>
      {carer ? (
        <View
          style={{
            marginBottom: 8,
            padding: 14,
            borderRadius: 18,
            backgroundColor: parent.color.successSoft,
            borderWidth: 1,
            borderColor: '#C9E2D3',
          }}>
          <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.success }}>
            Carer access · View care & log medicines
          </Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.success }}>
            Can view care details & log medicines · Cannot edit medical info
          </Text>
        </View>
      ) : null}
      <LighthouseHeader
        title={lighthouseTitle(activeChild)}
        child={activeChild}
        left={<HeaderBack onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'))} />}
        right={canEdit ? <HeaderPill label={editing ? 'Done' : 'Edit'} onPress={() => setEditing((value) => !value)} /> : undefined}
      />
      <Segmented
        tabs={[
          { key: 'about', label: aboutTabLabel(activeChild) },
          { key: 'talks', label: talksTabLabel(activeChild) },
          { key: 'medical', label: 'Medical' },
        ]}
        value={tab}
        onChange={(key) => setTab(key as TabKey)}
      />

      {tab === 'about' ? <AboutTab record={record} childName={name} age={activeChild?.age} avatar={null} editing={canEdit && editing} onEdit={setTarget} /> : null}
      {tab === 'talks' ? <TalksTab record={record} child={activeChild} editing={canEdit && editing} onEdit={setTarget} /> : null}
      {tab === 'medical' ? (
        <MedicalTab
          record={record}
          medicinesSummary={medicines.data ? medicinesSummaryLine(medicines.data) : record.medicinesSummary}
          editing={canEdit && editing}
          carer={carer}
          onEdit={setTarget}
        />
      ) : null}

      <EditSheet
        key={target ? `${target.kind}:${'id' in target ? target.id ?? 'new' : ''}` : 'closed'}
        target={target}
        record={record}
        childName={name}
        onClose={() => setTarget(null)}
        onSave={(next) => {
          persist(next);
          setTarget(null);
        }}
      />
    </Screen>
  );
}

function AboutTab({
  record,
  childName,
  age,
  avatar,
  editing,
  onEdit,
}: {
  record: LighthouseRecord;
  childName: string;
  age?: number | null;
  avatar: string | null;
  editing: boolean;
  onEdit: (target: EditTarget) => void;
}) {
  const { activeChild } = useSession();
  return (
    <View>
      {editing ? (
        <Pressable onPress={() => onEdit({ kind: 'bio' })}>
          <WhiteCard>
            <View style={{ padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Avatar uri={avatar} name={childName} size={52} />
              <View style={{ flex: 1 }}>
                <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>
                  {childName}
                  {typeof age === 'number' ? ` · ${age} years old` : ''}
                </Text>
                <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
                  {record.bio}
                </Text>
              </View>
            </View>
          </WhiteCard>
        </Pressable>
      ) : (
        <WhiteCard>
          <View style={{ padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Avatar uri={avatar} name={childName} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>
                {childName}
                {typeof age === 'number' ? ` · ${age} years old` : ''}
              </Text>
              <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
                {record.bio}
              </Text>
            </View>
          </View>
        </WhiteCard>
      )}

      <SectionLabel>{lovesHeading(activeChild)}</SectionLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {record.thingsLoved.map((item) => (
          editing ? (
            <Pressable
              key={item.id}
              onPress={() => onEdit({ kind: 'love', id: item.id })}
              style={{
                height: 40,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}>
              <Image source={loveArtFor(item.label)} style={{ width: 22, height: 22 }} contentFit="contain" />
              <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>{item.label}</Text>
            </Pressable>
          ) : (
            <View
              key={item.id}
              style={{
                height: 40,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: parent.color.surface,
                borderWidth: 1,
                borderColor: parent.color.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}>
              <Image source={loveArtFor(item.label)} style={{ width: 22, height: 22 }} contentFit="contain" />
              <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.ink }}>{item.label}</Text>
            </View>
          )
        ))}
        {editing ? (
          <Pressable
            onPress={() => onEdit({ kind: 'love' })}
            style={{
              height: 40,
              paddingHorizontal: 12,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: parent.color.border,
              justifyContent: 'center',
            }}>
            <Text style={{ ...geist('600'), fontSize: 14, color: parent.color.accent }}>Add</Text>
          </Pressable>
        ) : null}
      </View>

      <SectionLabel>SENSORY & COMFORT</SectionLabel>
      <WhiteCard>
        {record.sensoryAndComfort.map((row, index) => (
          <GroupRow
            key={row.id}
            title={row.title}
            detail={row.detail}
            last={index === record.sensoryAndComfort.length - 1 && !editing}
            onPress={editing ? () => onEdit({ kind: 'sensory', id: row.id }) : undefined}
          />
        ))}
        {editing ? <GroupRow title="Add sensory note" last onPress={() => onEdit({ kind: 'sensory' })} /> : null}
      </WhiteCard>

      <SectionLabel>DAILY CARE & AIDS</SectionLabel>
      <WhiteCard>
        {record.dailyCareAndAids.map((row, index) => (
          <GroupRow
            key={row.id}
            title={row.title}
            detail={row.detail}
            last={index === record.dailyCareAndAids.length - 1 && !editing}
            onPress={editing ? () => onEdit({ kind: 'daily', id: row.id }) : undefined}
          />
        ))}
        {editing ? <GroupRow title="Add daily care" last onPress={() => onEdit({ kind: 'daily' })} /> : null}
      </WhiteCard>
    </View>
  );
}

function TalksTab({
  record,
  child,
  editing,
  onEdit,
}: {
  record: LighthouseRecord;
  child: ReturnType<typeof useSession>['activeChild'];
  editing: boolean;
  onEdit: (target: EditTarget) => void;
}) {
  return (
    <View>
      <SectionLabel>{talksHeading(child)}</SectionLabel>
      <WhiteCard>
        {record.communication.map((row, index) => (
          <GroupRow
            key={row.id}
            title={row.title}
            detail={row.detail}
            art={talkArt(row.art)}
            last={index === record.communication.length - 1 && !editing}
            onPress={editing ? () => onEdit({ kind: 'talk', id: row.id }) : undefined}
          />
        ))}
        {editing ? <GroupRow title="Add communication note" last onPress={() => onEdit({ kind: 'talk' })} /> : null}
      </WhiteCard>

      <SectionLabel>{phrasesHeading(child)}</SectionLabel>
      <WhiteCard>
        {record.phrases.length === 0 && !editing ? (
          <GroupRow title="No phrases added yet" detail="Add the words and sounds that matter at home." last />
        ) : null}
        {record.phrases.map((row, index) => (
          <GroupRow
            key={row.id}
            title={row.phrase}
            detail={row.meaning}
            last={index === record.phrases.length - 1 && !editing}
            onPress={editing ? () => onEdit({ kind: 'phrase', id: row.id }) : undefined}
          />
        ))}
        {editing ? <GroupRow title="Add a phrase" last onPress={() => onEdit({ kind: 'phrase' })} /> : null}
      </WhiteCard>

      <SectionLabel>{talkWithHeading(child)}</SectionLabel>
      {editing ? (
        <Pressable onPress={() => onEdit({ kind: 'guidance' })}>
          <WhiteCard>
            <View style={{ padding: 14 }}>
              <Text variant="body" style={{ color: parent.color.ink2 }}>
                {record.talkGuidance}
              </Text>
            </View>
          </WhiteCard>
        </Pressable>
      ) : (
        <WhiteCard>
          <View style={{ padding: 14 }}>
            <Text variant="body" style={{ color: parent.color.ink2 }}>
              {record.talkGuidance}
            </Text>
          </View>
        </WhiteCard>
      )}
    </View>
  );
}

function MedicalTab({
  record,
  medicinesSummary,
  editing,
  carer,
  onEdit,
}: {
  record: LighthouseRecord;
  medicinesSummary: string;
  editing: boolean;
  carer?: boolean;
  onEdit: (target: EditTarget) => void;
}) {
  const router = useRouter();
  const allergyText = allergiesLine(record.allergies);
  return (
    <View>
      <View style={{ marginTop: 16 }}>
        <WhiteCard>
          <GroupRow
            title="Medical history"
            detail="Conditions, past visits & doctors"
            art={careArt.folder}
            onPress={() => router.push('/(tabs)/care/medical-history' as Href)}
            right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />}
          />
          <GroupRow
            title="Seizure plan"
            detail="What to do if a seizure starts"
            art={careArt.shield}
            last
            onPress={() => router.push('/(tabs)/care/seizure-plan' as Href)}
            right={<Icon name="chevron-right" size={16} color={parent.color.ink3} />}
          />
        </WhiteCard>
      </View>
      {record.allergies.length ? (
        <View
          style={{
            marginTop: 16,
            padding: 14,
            borderRadius: 18,
            backgroundColor: '#FDF1EE',
            borderWidth: 1,
            borderColor: parent.color.dangerSoft,
          }}>
          <Text style={{ ...geist('700'), fontSize: 15, color: parent.color.dangerInk }}>Allergies: {allergyText}</Text>
          {record.allergies.map((row) =>
            editing ? (
              <Pressable key={row.id} onPress={() => onEdit({ kind: 'allergy', id: row.id })}>
                <Text variant="small" style={{ marginTop: 6, color: parent.color.dangerInk }}>
                  {row.name}
                  {row.severity ? ` (${row.severity})` : ''}
                  {row.note ? ` · ${row.note}` : ''}
                </Text>
              </Pressable>
            ) : (
              <Text key={row.id} variant="small" style={{ marginTop: 6, color: parent.color.dangerInk }}>
                {row.name}
                {row.severity ? ` (${row.severity})` : ''}
                {row.note ? ` · ${row.note}` : ''}
              </Text>
            ),
          )}
        </View>
      ) : null}
      {editing ? (
        <Pressable onPress={() => onEdit({ kind: 'allergy' })} style={{ marginTop: 8 }}>
          <Text style={{ ...geist('600'), color: parent.color.accent }}>Add allergy</Text>
        </Pressable>
      ) : null}

      <SectionLabel>{record.allergies.some((row) => row.isFoodAllergy) ? `EMERGENCY STEPS · ${record.allergies.find((row) => row.isFoodAllergy)?.name?.toUpperCase()} REACTION` : 'EMERGENCY STEPS'}</SectionLabel>
      <WhiteCard>
        {record.emergencySteps.length === 0 && !editing ? (
          <GroupRow title="No emergency steps added yet" last />
        ) : null}
        {record.emergencySteps.map((step, index) => {
          const row = (
            <>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: parent.color.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ ...geist('700'), fontSize: 12, color: parent.color.onPrimary }}>{index + 1}</Text>
              </View>
              <Text style={{ ...geist('500'), flex: 1, fontSize: 14, lineHeight: 20, color: parent.color.ink }}>{step.text}</Text>
            </>
          );
          const style = {
            padding: 14,
            flexDirection: 'row' as const,
            gap: 10,
            borderBottomWidth: index === record.emergencySteps.length - 1 && !editing ? 0 : 1,
            borderBottomColor: parent.color.border,
          };
          return editing ? (
            <Pressable key={step.id} onPress={() => onEdit({ kind: 'step', id: step.id })} style={style}>
              {row}
            </Pressable>
          ) : (
            <View key={step.id} style={style}>
              {row}
            </View>
          );
        })}
        {editing ? <GroupRow title="Add emergency step" last onPress={() => onEdit({ kind: 'step' })} /> : null}
      </WhiteCard>

      {carer ? (
        <>
          <SectionLabel>EMERGENCY CONTACTS & GP</SectionLabel>
          <WhiteCard>
            {record.emergencyContacts.map((row) => (
              <GroupRow
                key={row.id}
                title={row.name}
                detail={row.role}
                right={<CallPill label="Call" phone={row.phone} filled />}
              />
            ))}
            <GroupRow
              title={record.gp.name || 'GP'}
              detail={record.gp.phone}
              last
              right={record.gp.phone ? <CallPill label="Call" phone={record.gp.phone} filled /> : null}
            />
          </WhiteCard>
        </>
      ) : (
        <>
      <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>MEDICINES & GP</Text>
        <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>Synced from Medicines</Text>
      </View>
      <WhiteCard>
        <GroupRow title={medicinesSummary} detail="Kept in Medicines" />
        <GroupRow
          title={record.gp.name || 'Add GP'}
          detail={record.gp.phone}
          last
          onPress={editing ? () => onEdit({ kind: 'gp' }) : undefined}
          right={record.gp.phone ? <CallPill label="Call" phone={record.gp.phone} filled /> : null}
        />
      </WhiteCard>

      <SectionLabel>EMERGENCY CONTACTS</SectionLabel>
      <WhiteCard>
        {record.emergencyContacts.length === 0 && !editing ? (
          <GroupRow title="No emergency contacts added yet" last />
        ) : null}
        {record.emergencyContacts.map((row, index) => (
          <GroupRow
            key={row.id}
            title={`${row.name} (${row.role})`}
            detail={row.phone}
            last={index === record.emergencyContacts.length - 1 && !editing}
            onPress={editing ? () => onEdit({ kind: 'contact', id: row.id }) : undefined}
            right={<CallPill label="Call" phone={row.phone} filled />}
          />
        ))}
        {editing ? <GroupRow title="Add contact" last onPress={() => onEdit({ kind: 'contact' })} /> : null}
      </WhiteCard>
        </>
      )}
    </View>
  );
}

function EditSheet({
  target,
  record,
  childName,
  onClose,
  onSave,
}: {
  target: EditTarget | null;
  record: LighthouseRecord;
  childName: string;
  onClose: () => void;
  onSave: (next: LighthouseRecord) => void;
}) {
  const seed = useMemo(() => draftFrom(target, record), [target, record]);
  const [fields, setFields] = useState(seed);
  const [confirm, setConfirm] = useState(false);
  const open = Boolean(target);

  const title = sheetTitle(target);
  const canRemove = Boolean(target && 'id' in target && target.id);

  return (
    <BottomSheet visible={open} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Pressable onPress={onClose}>
          <Text style={{ ...geist('600'), color: parent.color.ink2 }}>Cancel</Text>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>{title}</Text>
          <Text variant="small">For {childName}</Text>
        </View>
        <Pressable
          onPress={() => {
            if (!target) return;
            onSave(applyDraft(record, target, fields));
          }}>
          <Text style={{ ...geist('700'), color: parent.color.ink }}>Save</Text>
        </Pressable>
      </View>

      {fields.labels.map((label, index) => (
        <View key={label} style={{ marginBottom: 10 }}>
          <TextField
            label={label}
            value={fields.values[index] ?? ''}
            onChangeText={(value) =>
              setFields((current) => ({
                ...current,
                values: current.values.map((item, itemIndex) => (itemIndex === index ? value : item)),
              }))
            }
            multiline={index === fields.labels.length - 1 && label !== 'Phone'}
          />
        </View>
      ))}

      {canRemove ? (
        confirm ? (
          <View style={{ marginTop: 8, gap: 8 }}>
            <Text variant="small">Remove this item from the Lighthouse?</Text>
            <Button label="Remove" variant="red" onPress={() => target && onSave(removeTarget(record, target))} />
            <Button label="Keep" variant="secondary" onPress={() => setConfirm(false)} />
          </View>
        ) : (
          <Pressable onPress={() => setConfirm(true)} style={{ marginTop: 8, alignItems: 'center', paddingVertical: 10 }}>
            <Text style={{ ...geist('600'), color: parent.color.danger }}>Remove</Text>
          </Pressable>
        )
      ) : null}
    </BottomSheet>
  );
}

function targetKey(target: EditTarget): string {
  return `${target.kind}:${'id' in target ? target.id ?? 'new' : ''}`;
}

function sheetTitle(target: EditTarget | null): string {
  if (!target) return 'Edit';
  if (target.kind === 'bio') return 'About';
  if (target.kind === 'love') return target.id ? 'Edit love' : 'Add love';
  if (target.kind === 'sensory') return target.id ? 'Sensory & comfort' : 'Add sensory note';
  if (target.kind === 'daily') return target.id ? 'Daily care' : 'Add daily care';
  if (target.kind === 'talk') return target.id ? 'Communication' : 'Add communication';
  if (target.kind === 'phrase') return target.id ? 'Phrase' : 'Add phrase';
  if (target.kind === 'guidance') return 'Best way to talk';
  if (target.kind === 'allergy') return target.id ? 'Allergy' : 'Add allergy';
  if (target.kind === 'step') return target.id ? 'Emergency step' : 'Add emergency step';
  if (target.kind === 'gp') return 'GP';
  return target.id ? 'Contact' : 'Add contact';
}

type Draft = { key: string; labels: string[]; values: string[] };

function draftFrom(target: EditTarget | null, record: LighthouseRecord): Draft {
  if (!target) return { key: '', labels: [], values: [] };
  const key = targetKey(target);
  if (target.kind === 'bio') return { key, labels: ['About'], values: [record.bio] };
  if (target.kind === 'love') {
    const row = record.thingsLoved.find((item) => item.id === target.id);
    return { key, labels: ['Thing loved'], values: [row?.label ?? ''] };
  }
  if (target.kind === 'sensory' || target.kind === 'daily') {
    const list = target.kind === 'sensory' ? record.sensoryAndComfort : record.dailyCareAndAids;
    const row = list.find((item) => item.id === target.id);
    return { key, labels: ['Title', 'Detail'], values: [row?.title ?? '', row?.detail ?? ''] };
  }
  if (target.kind === 'talk') {
    const row = record.communication.find((item) => item.id === target.id);
    return { key, labels: ['Title', 'Detail'], values: [row?.title ?? '', row?.detail ?? ''] };
  }
  if (target.kind === 'phrase') {
    const row = record.phrases.find((item) => item.id === target.id);
    return { key, labels: ['Phrase', 'What it means'], values: [row?.phrase ?? '', row?.meaning ?? ''] };
  }
  if (target.kind === 'guidance') return { key, labels: ['Guidance'], values: [record.talkGuidance] };
  if (target.kind === 'allergy') {
    const row = record.allergies.find((item) => item.id === target.id);
    return { key, labels: ['Name', 'Severity', 'Note'], values: [row?.name ?? '', row?.severity ?? '', row?.note ?? ''] };
  }
  if (target.kind === 'step') {
    const row = record.emergencySteps.find((item) => item.id === target.id);
    return { key, labels: ['Step'], values: [row?.text ?? ''] };
  }
  if (target.kind === 'gp') return { key, labels: ['GP', 'Phone'], values: [record.gp.name, record.gp.phone] };
  const row = record.emergencyContacts.find((item) => item.id === target.id);
  return { key, labels: ['Name', 'Role', 'Phone'], values: [row?.name ?? '', row?.role ?? '', row?.phone ?? ''] };
}

function applyDraft(record: LighthouseRecord, target: EditTarget, draft: Draft): LighthouseRecord {
  const [a = '', b = '', c = ''] = draft.values;
  if (target.kind === 'bio') return { ...record, bio: a.trim() };
  if (target.kind === 'love') {
    const item: LoveItem = { id: target.id ?? newId('love'), label: a.trim() };
    return { ...record, thingsLoved: upsert(record.thingsLoved, item) };
  }
  if (target.kind === 'sensory' || target.kind === 'daily') {
    const item: CareRow = { id: target.id ?? newId(target.kind), title: a.trim(), detail: b.trim() };
    const key = target.kind === 'sensory' ? 'sensoryAndComfort' : 'dailyCareAndAids';
    return { ...record, [key]: upsert(record[key], item) };
  }
  if (target.kind === 'talk') {
    const item: TalkRow = { id: target.id ?? newId('talk'), title: a.trim(), detail: b.trim(), art: 'speech' };
    return { ...record, communication: upsert(record.communication, item) };
  }
  if (target.kind === 'phrase') {
    const item: PhraseRow = { id: target.id ?? newId('phrase'), phrase: a.trim(), meaning: b.trim() };
    return { ...record, phrases: upsert(record.phrases, item) };
  }
  if (target.kind === 'guidance') return { ...record, talkGuidance: a.trim() };
  if (target.kind === 'allergy') {
    const name = a.trim();
    const item: Allergy = {
      id: target.id ?? newId('allergy'),
      name,
      severity: b.trim(),
      note: c.trim(),
      isFoodAllergy: /peanut|nut|dairy|milk|egg|food/i.test(name),
      isMedicineAllergy: /cillin|medicine|penicillin/i.test(name),
    };
    return { ...record, allergies: upsert(record.allergies, item) };
  }
  if (target.kind === 'step') {
    const item: EmergencyStep = { id: target.id ?? newId('step'), text: a.trim() };
    return { ...record, emergencySteps: upsert(record.emergencySteps, item) };
  }
  if (target.kind === 'gp') return { ...record, gp: { name: a.trim(), phone: b.trim() } };
  const item: EmergencyContact = { id: target.id ?? newId('contact'), name: a.trim(), role: b.trim(), phone: c.trim() };
  return { ...record, emergencyContacts: upsert(record.emergencyContacts, item) };
}

function removeTarget(record: LighthouseRecord, target: EditTarget): LighthouseRecord {
  if (!('id' in target) || !target.id) return record;
  if (target.kind === 'love') return { ...record, thingsLoved: record.thingsLoved.filter((row) => row.id !== target.id) };
  if (target.kind === 'sensory') return { ...record, sensoryAndComfort: record.sensoryAndComfort.filter((row) => row.id !== target.id) };
  if (target.kind === 'daily') return { ...record, dailyCareAndAids: record.dailyCareAndAids.filter((row) => row.id !== target.id) };
  if (target.kind === 'talk') return { ...record, communication: record.communication.filter((row) => row.id !== target.id) };
  if (target.kind === 'phrase') return { ...record, phrases: record.phrases.filter((row) => row.id !== target.id) };
  if (target.kind === 'allergy') return { ...record, allergies: record.allergies.filter((row) => row.id !== target.id) };
  if (target.kind === 'step') return { ...record, emergencySteps: record.emergencySteps.filter((row) => row.id !== target.id) };
  if (target.kind === 'contact') return { ...record, emergencyContacts: record.emergencyContacts.filter((row) => row.id !== target.id) };
  return record;
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((row) => row.id === item.id) ? list.map((row) => (row.id === item.id ? item : row)) : [...list, item];
}
