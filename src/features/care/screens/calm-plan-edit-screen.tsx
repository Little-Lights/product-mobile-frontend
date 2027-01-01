import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { ApiError } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { HeaderPill, WhiteCard } from '@/features/care/components/lighthouse-parts';
import {
  addPleaseDont,
  addSign,
  addTrySaying,
  addWhatHelps,
  pleaseDontItems,
  removePleaseDontItem,
  removeSign,
  removeTrySaying,
  removeWhatHelps,
  saveCalmPlan,
  toggleShowOnPip,
  updatePleaseDontItem,
  updateTrySaying,
  updateWhatHelps,
  useCalmPlan,
  useCalmPlanCache,
  type TrySaying,
  type WhatHelps,
} from '@/features/care/stores/calm-plan-store';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

type Sheet =
  | { kind: 'sign' }
  | { kind: 'help'; item?: WhatHelps | null }
  | { kind: 'phrase'; item?: TrySaying | null }
  | { kind: 'dont'; item?: { index: number; text: string } | null };

export function CalmPlanEditScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, ready } = useSession();
  const planQuery = useCalmPlan();
  const cache = useCalmPlanCache();
  const [draft, setDraft] = useState<typeof planQuery.data>(); const [saving, setSaving] = useState(false); const record = draft ?? planQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const dontItems = record ? pleaseDontItems(record.pleaseDont) : [];
  const [sheet, setSheet] = useState<Sheet | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/calm-plan' as Href));

  if (planQuery.isError) {
    return (
      <Screen>
        <EditHeader name={name} onCancel={goBack} onDone={goBack} />
        <ErrorState
          title="Calm plan didn't load"
          body="The calm plan could not be loaded from the server. Nothing here is saved until the request succeeds."
          onRetry={() => void planQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <EditHeader name={name} onCancel={goBack} onDone={goBack} />
        <Text variant="t2">Loading calm plan…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <EditHeader name={name} onCancel={goBack} onDone={goBack} />
        <Text variant="t2">Choose a child to edit Calm plan.</Text>
      </Screen>
    );
  }

  const apply = async (next: Promise<typeof record>) => {
    try {
      setDraft(await next);
      return true;
    } catch (error) {
      toast.show({ title: error instanceof ApiError ? error.message : 'Could not save the calm plan.' });
      return false;
    }
  };
  const done = async () => { if (!draft) { goBack(); return; } if (saving) return; setSaving(true); try { cache(await saveCalmPlan(draft)); goBack(); } catch (error) { toast.show({ title: error instanceof ApiError ? error.message : 'Could not save the calm plan.' }); } finally { setSaving(false); } };
  if (saving) return <Screen><Text variant="t2">Saving calm plan...</Text></Screen>;

  return (
    <Screen keyboard>
      <EditHeader name={name} onCancel={goBack} onDone={done} />

      <SectionHead left="YOU MIGHT NOTICE" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {record.signs.map((sign) => (
          <View
            key={sign.id}
            style={{
              height: 34,
              paddingLeft: 12,
              paddingRight: 6,
              borderRadius: 999,
              backgroundColor: parent.color.surface,
              borderWidth: 1,
              borderColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            }}>
            <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink }}>{sign.label}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${sign.label}`}
              hitSlop={8}
              onPress={() => void apply(removeSign(record, sign.id))}
              style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ ...geist('600'), fontSize: 16, color: parent.color.ink3 }}>×</Text>
            </Pressable>
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add sign"
          onPress={() => setSheet({ kind: 'sign' })}
          style={{
            height: 34,
            paddingHorizontal: 12,
            borderRadius: 999,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: parent.color.border2,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ ...geist('600'), fontSize: 13, color: parent.color.accent }}>+ Add sign</Text>
        </Pressable>
      </View>

      <SectionHead left="WHAT HELPS" right="Toggle Show on Pip" />
      <WhiteCard>
        {record.whatHelps.map((item) => (
          <View
            key={item.id}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${item.title}`}
              onPress={() => setSheet({ kind: 'help', item })}
              style={{ flex: 1 }}>
              <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{item.title}</Text>
              {item.detail ? (
                <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
                  {item.detail}
                </Text>
              ) : null}
            </Pressable>
            <Switch
              accessibilityLabel={`Show ${item.title} on Pip`}
              value={item.showOnPip}
              onValueChange={(next) => void apply(toggleShowOnPip(record, item.id, next))}
              trackColor={{ false: parent.color.track, true: '#2A6F4D' }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={parent.color.track}
            />
          </View>
        ))}
        <Pressable onPress={() => setSheet({ kind: 'help', item: null })} style={{ paddingHorizontal: 14, paddingVertical: 14 }}>
          <Text style={{ ...geist('600'), color: parent.color.accent }}>+ Add what helps</Text>
        </Pressable>
      </WhiteCard>

      <SectionHead left="TRY SAYING" right="Tap to edit or remove" />
      <WhiteCard>
        {record.trySaying.map((row) => (
          <Pressable
            key={row.id}
            onPress={() => setSheet({ kind: 'phrase', item: row })}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: parent.color.border,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}>
            <Text style={{ ...geist('500'), flex: 1, fontSize: 15, color: parent.color.ink }}>{`"${row.phrase}"`}</Text>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
        ))}
        <Pressable onPress={() => setSheet({ kind: 'phrase', item: null })} style={{ paddingHorizontal: 14, paddingVertical: 14 }}>
          <Text style={{ ...geist('600'), color: parent.color.accent }}>+ Add phrase</Text>
        </Pressable>
      </WhiteCard>

      <SectionHead left="PLEASE DON'T" right="Tap to edit or remove" />
      <View style={{ gap: 8 }}>
        {dontItems.map((item, index) => (
          <Pressable
            key={`${index}-${item}`}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${item}`}
            onPress={() => setSheet({ kind: 'dont', item: { index, text: item } })}
            style={{
              padding: 14,
              borderRadius: 18,
              backgroundColor: '#FDF1EE',
              borderWidth: 1,
              borderColor: parent.tile.blush,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}>
            <Text style={{ ...geist('500'), flex: 1, fontSize: 15, lineHeight: 21, color: parent.color.ink }}>{item}</Text>
            <Icon name="chevron-right" size={16} color={parent.color.ink3} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add please don't"
          onPress={() => setSheet({ kind: 'dont', item: null })}
          style={{
            paddingHorizontal: 14,
            paddingVertical: 14,
            borderRadius: 18,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: parent.color.border2,
          }}>
          <Text style={{ ...geist('600'), color: parent.color.accent }}>+ Add</Text>
        </Pressable>
      </View>

      <CalmPlanSheet
        sheet={sheet}
        onClose={() => setSheet(null)}
        onAddSign={(label) => {
          void apply(addSign(record, label)).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
        onSaveHelp={(draft, existing) => {
          const next = existing ? updateWhatHelps(record, existing.id, draft) : addWhatHelps(record, draft);
          void apply(next).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
        onRemoveHelp={(item) => {
          void apply(removeWhatHelps(record, item.id)).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
        onSavePhrase={(phrase, existing) => {
          const next = existing ? updateTrySaying(record, existing.id, phrase) : addTrySaying(record, phrase);
          void apply(next).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
        onRemovePhrase={(item) => {
          void apply(removeTrySaying(record, item.id)).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
        onSaveDont={(text, existing) => {
          const next = existing ? updatePleaseDontItem(record, existing.index, text) : addPleaseDont(record, text);
          void apply(next).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
        onRemoveDont={(item) => {
          void apply(removePleaseDontItem(record, item.index)).then((ok) => {
            if (ok) setSheet(null);
          });
        }}
      />
    </Screen>
  );
}

function EditHeader({ name, onCancel, onDone }: { name: string; onCancel: () => void; onDone: () => void }) {
  return (
    <View style={{ paddingBottom: 8 }}>
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center' }}>
        <HeaderPill label="Cancel" onPress={onCancel} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ ...geist('700'), fontSize: 16, color: parent.color.ink }}>Edit Calm plan</Text>
          <Text style={{ ...geist('500'), fontSize: 13, color: parent.color.ink2 }}>For {name}</Text>
        </View>
        <Pressable
          onPress={onDone}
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
  );
}

function SectionHead({ left, right }: { left: string; right?: string }) {
  return (
    <View style={{ marginTop: 18, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text style={{ ...geist('600'), fontSize: 12, letterSpacing: 0.6, color: parent.color.ink3 }}>{left}</Text>
      {right ? <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{right}</Text> : null}
    </View>
  );
}

function sheetKey(sheet: Sheet | null): string {
  if (!sheet) return 'closed';
  if (sheet.kind === 'dont') return `dont-${sheet.item?.index ?? 'new'}`;
  if (sheet.kind === 'help' || sheet.kind === 'phrase') return `${sheet.kind}-${sheet.item?.id ?? 'new'}`;
  return sheet.kind;
}

function CalmPlanSheet({
  sheet,
  onClose,
  onAddSign,
  onSaveHelp,
  onRemoveHelp,
  onSavePhrase,
  onRemovePhrase,
  onSaveDont,
  onRemoveDont,
}: {
  sheet: Sheet | null;
  onClose: () => void;
  onAddSign: (label: string) => void;
  onSaveHelp: (draft: { title: string; detail: string; childCaption: string }, existing?: WhatHelps | null) => void;
  onRemoveHelp: (item: WhatHelps) => void;
  onSavePhrase: (phrase: string, existing?: TrySaying | null) => void;
  onRemovePhrase: (item: TrySaying) => void;
  onSaveDont: (text: string, existing?: { index: number; text: string } | null) => void;
  onRemoveDont: (item: { index: number; text: string }) => void;
}) {
  return (
    <BottomSheet visible={Boolean(sheet)} onClose={onClose}>
      <SheetBody
        key={sheetKey(sheet)}
        sheet={sheet}
        onAddSign={onAddSign}
        onSaveHelp={onSaveHelp}
        onRemoveHelp={onRemoveHelp}
        onSavePhrase={onSavePhrase}
        onRemovePhrase={onRemovePhrase}
        onSaveDont={onSaveDont}
        onRemoveDont={onRemoveDont}
        onClose={onClose}
      />
    </BottomSheet>
  );
}

function SheetBody({
  sheet,
  onAddSign,
  onSaveHelp,
  onRemoveHelp,
  onSavePhrase,
  onRemovePhrase,
  onSaveDont,
  onRemoveDont,
  onClose,
}: {
  sheet: Sheet | null;
  onAddSign: (label: string) => void;
  onSaveHelp: (draft: { title: string; detail: string; childCaption: string }, existing?: WhatHelps | null) => void;
  onRemoveHelp: (item: WhatHelps) => void;
  onSavePhrase: (phrase: string, existing?: TrySaying | null) => void;
  onRemovePhrase: (item: TrySaying) => void;
  onSaveDont: (text: string, existing?: { index: number; text: string } | null) => void;
  onRemoveDont: (item: { index: number; text: string }) => void;
  onClose: () => void;
}) {
  const help = sheet?.kind === 'help' ? sheet.item : null;
  const saying = sheet?.kind === 'phrase' ? sheet.item : null;
  const dontItem = sheet?.kind === 'dont' ? sheet.item : null;
  const [sign, setSign] = useState('');
  const [title, setTitle] = useState(help?.title ?? '');
  const [detail, setDetail] = useState(help?.detail ?? '');
  const [caption, setCaption] = useState(help?.childCaption ?? '');
  const [phrase, setPhrase] = useState(saying?.phrase ?? '');
  const [dont, setDont] = useState(dontItem?.text ?? '');

  if (!sheet) return null;

  if (sheet.kind === 'sign') {
    return (
      <View>
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>Add a sign</Text>
        <TextField label="You might notice" value={sign} onChangeText={setSign} placeholder="Covers ears" autoFocus />
        <View style={{ marginTop: 16, gap: 8 }}>
          <Button label="Add sign" onPress={() => sign.trim() && onAddSign(sign)} disabled={!sign.trim()} />
          <Button label="Cancel" variant="secondary" onPress={onClose} />
        </View>
      </View>
    );
  }

  if (sheet.kind === 'help') {
    return (
      <View>
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>
          {help ? 'Edit what helps' : 'Add what helps'}
        </Text>
        <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Quiet corner" autoFocus />
        <View style={{ height: 12 }} />
        <TextField label="Detail for carers" value={detail} onChangeText={setDetail} placeholder="Dim lights, soft cushion" />
        <View style={{ height: 12 }} />
        <TextField label="Kid-friendly caption" value={caption} onChangeText={setCaption} placeholder="Rest in a cosy spot" />
        <View style={{ marginTop: 16, gap: 8 }}>
          <Button
            label={help ? 'Save' : 'Add'}
            onPress={() => title.trim() && onSaveHelp({ title, detail, childCaption: caption }, help)}
            disabled={!title.trim()}
          />
          {help ? <Button label="Remove" variant="secondary" onPress={() => onRemoveHelp(help)} /> : null}
          <Button label="Cancel" variant="secondary" onPress={onClose} />
        </View>
      </View>
    );
  }

  if (sheet.kind === 'phrase') {
    return (
      <View>
        <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>
          {saying ? 'Edit phrase' : 'Add a phrase'}
        </Text>
        <TextField label="Try saying" value={phrase} onChangeText={setPhrase} placeholder="You're safe. We can take a break." autoFocus />
        <View style={{ marginTop: 16, gap: 8 }}>
          <Button label={saying ? 'Save' : 'Add phrase'} onPress={() => phrase.trim() && onSavePhrase(phrase, saying)} disabled={!phrase.trim()} />
          {saying ? <Button label="Remove" variant="secondary" onPress={() => onRemovePhrase(saying)} /> : null}
          <Button label="Cancel" variant="secondary" onPress={onClose} />
        </View>
      </View>
    );
  }

  return (
    <View>
      <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink, marginBottom: 12 }}>
        {dontItem ? "Edit please don't" : "Add please don't"}
      </Text>
      <TextField
        label="Guidance for carers"
        value={dont}
        onChangeText={setDont}
        placeholder="Don't raise voices…"
        multiline
        autoFocus
      />
      <View style={{ marginTop: 16, gap: 8 }}>
        <Button
          label={dontItem ? 'Save' : 'Add'}
          onPress={() => dont.trim() && onSaveDont(dont, dontItem)}
          disabled={!dont.trim()}
        />
        {dontItem ? <Button label="Remove" variant="secondary" onPress={() => onRemoveDont(dontItem)} /> : null}
        <Button label="Cancel" variant="secondary" onPress={onClose} />
      </View>
    </View>
  );
}
