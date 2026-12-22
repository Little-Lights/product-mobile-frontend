import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, Switch, View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { isCarer, useCareAccess } from '@/features/care/carer-access';
import { ConfirmDeleteDialog } from '@/features/care/confirm-dialog';
import { formatBytes } from '@/features/care/device-record';
import { DocumentSheet, saveEditedDocument, StatusPill } from '@/features/care/documents-screen';
import {
  findDocument,
  removeDocument,
  updateDocument,
  useDocuments,
  useDocumentsCache,
} from '@/features/care/documents-store';
import { WhiteCard } from '@/features/care/lighthouse-parts';
import { CarePageHeader, SectionHead } from '@/features/care/page-header';
import { useSession } from '@/session/SessionProvider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

export function DocumentDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { activeChild, ready } = useSession();
  const docsQuery = useDocuments();
  const cache = useDocumentsCache();
  const access = useCareAccess();
  const record = docsQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const doc = findDocument(record, id ?? '');
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care/documents' as Href));

  if (docsQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title="Document" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Document didn't load"
          body="This document could not be loaded from the server."
          onRetry={() => void docsQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <CarePageHeader title="Document" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading document…</Text>
      </Screen>
    );
  }

  if (isCarer(access)) {
    return (
      <Screen>
        <CarePageHeader title="Document" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Documents stay with parents. Carers can view care details and log medicines.</Text>
      </Screen>
    );
  }

  if (!activeChild || !record || !doc) {
    return (
      <Screen>
        <CarePageHeader title="Document" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">This document is no longer in the vault.</Text>
      </Screen>
    );
  }

  const added = new Date(doc.addedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const size = doc.sizeBytes ? formatBytes(doc.sizeBytes) : 'this phone';

  const shareCopy = async () => {
    await Share.share({
      title: doc.title,
      message: `${doc.title} · ${doc.category}${doc.source ? ` · ${doc.source}` : ''}`,
      url: doc.uri,
    });
  };

  return (
    <Screen>
      <CarePageHeader title="Document" childName={name} child={activeChild} onBack={goBack} onEdit={() => setEditing(true)} />

      <WhiteCard>
        <View style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View
              style={{
                height: 24,
                paddingHorizontal: 10,
                borderRadius: 999,
                backgroundColor: parent.color.surface2,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('600'), fontSize: 12, color: parent.color.ink2 }}>
                {`${doc.category} · ${doc.kind === 'pdf' ? 'PDF' : 'Photo'}`}
              </Text>
            </View>
            {doc.pageCount ? (
              <Text style={{ ...geist('500'), fontSize: 12, color: parent.color.ink3 }}>{`Page 1 of ${doc.pageCount}`}</Text>
            ) : null}
          </View>

          {doc.uri && doc.kind === 'photo' ? (
            <Image source={{ uri: doc.uri }} style={{ width: '100%', height: 180, borderRadius: 16, marginTop: 14 }} contentFit="cover" />
          ) : (
            <View
              style={{
                marginTop: 14,
                height: 160,
                borderRadius: 16,
                backgroundColor: parent.color.surface2,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ ...geist('700'), fontSize: 18, color: parent.color.ink }}>{doc.kind === 'pdf' ? 'PDF preview' : 'Photo preview'}</Text>
            </View>
          )}

          <Text style={{ ...geist('700'), marginTop: 14, fontSize: 20, color: parent.color.ink }}>{doc.title}</Text>
          <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
            {doc.source}
          </Text>
          <Text variant="small" style={{ marginTop: 6, color: parent.color.ink3 }}>
            {doc.sizeBytes ? `Added ${added} by ${doc.addedBy} · ${size}` : `Added ${added} by ${doc.addedBy}`}
          </Text>
          <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <StatusPill offline={doc.offline} />
          </View>
        </View>
      </WhiteCard>

      <SectionHead left="ACTIONS" />
      <WhiteCard>
        <ActionRow title="Edit title or category" onPress={() => setEditing(true)} />
        <ActionRow title="Share a copy" onPress={() => void shareCopy()} />
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}>
          <View style={{ flex: 1 }}>
            <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Keep offline on this phone</Text>
            <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
              {doc.sizeBytes ? `Uses ${size} of storage` : 'Open even without signal or Wi-Fi'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Keep offline on this phone"
            value={doc.offline}
            onValueChange={(next) => {
              void updateDocument(activeChild.id, doc.id, { offline: next }).then(cache);
            }}
            trackColor={{ false: parent.color.track, true: '#2A6F4D' }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={parent.color.track}
          />
        </View>
      </WhiteCard>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Delete document"
        onPress={() => setConfirm(true)}
        style={{
          marginTop: 18,
          height: 48,
          borderRadius: 16,
          backgroundColor: '#FDF1EE',
          borderWidth: 1,
          borderColor: parent.color.dangerSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.danger }}>Delete document</Text>
      </Pressable>

      <DocumentSheet
        visible={editing}
        childName={name}
        editing={doc}
        onClose={() => setEditing(false)}
        onSave={(draft) => {
          void saveEditedDocument(activeChild.id, doc.id, draft).then((next) => {
            cache(next);
            setEditing(false);
          });
        }}
      />

      <ConfirmDeleteDialog
        visible={confirm}
        title={`Delete ${doc.title}?`}
        body={`This removes the file from ${name}'s documents on this phone.`}
        keepLabel="Keep document"
        deleteLabel="Delete document"
        onKeep={() => setConfirm(false)}
        onDelete={() => {
          void removeDocument(activeChild.id, doc.id).then((next) => {
            cache(next);
            setConfirm(false);
            goBack();
          });
        }}
      />
    </Screen>
  );
}

function ActionRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: parent.color.border,
      }}>
      <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>{title}</Text>
    </Pressable>
  );
}
