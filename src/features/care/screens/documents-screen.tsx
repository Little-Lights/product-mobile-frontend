import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';

import { ApiError } from '@/api/errors';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { ErrorState } from '@/components/ui/states';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { isCarer, useCareAccess } from '@/features/care/lib/carer-access';
import { formatBytes } from '@/features/care/lib/device-record';
import {
  addDocument,
  documentMeta,
  DOC_CATEGORIES,
  updateDocument,
  useDocuments,
  useDocumentsCache,
  type CareDocument,
  type DocCategory,
  type DocKind,
  type DocumentDraft,
} from '@/features/care/stores/documents-store';
import { WhiteCard } from '@/features/care/components/lighthouse-parts';
import { CarePageHeader, SectionHead, SheetTopBar } from '@/features/care/components/page-header';
import { useSession } from '@/providers/session-provider';
import { Text } from '@/theme/text';
import { geist, parent } from '@/theme/tokens';
import { firstWord } from '@/utils/name';

const FILTERS = ['All', ...DOC_CATEGORIES] as const;

const categoryTint: Record<DocCategory, string> = {
  School: '#EEF1F8',
  Therapy: '#F5EFF8',
  Medical: '#FDF1EE',
  Letters: '#FCF1D9',
};

export function DocumentsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { activeChild, me, ready } = useSession();
  const docsQuery = useDocuments();
  const cache = useDocumentsCache();
  const access = useCareAccess();
  const record = docsQuery.data;
  const name = firstWord(activeChild?.name) || 'Child';
  const author = firstWord(me?.profile.name) || 'Parent';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [adding, setAdding] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/care'));

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (record?.documents ?? []).filter((doc) => {
      if (filter !== 'All' && doc.category !== filter) return false;
      if (!needle) return true;
      return `${doc.title} ${doc.category} ${doc.source}`.toLowerCase().includes(needle);
    });
  }, [filter, query, record?.documents]);

  if (docsQuery.isError) {
    return (
      <Screen>
        <CarePageHeader title="Documents" childName={name} child={activeChild} onBack={goBack} />
        <ErrorState
          title="Documents didn't load"
          body="Documents could not be loaded from the server. Nothing here is saved until the request succeeds."
          error={docsQuery.error}
          onRetry={() => void docsQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!ready || (activeChild && !record)) {
    return (
      <Screen>
        <CarePageHeader title="Documents" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Loading documents…</Text>
      </Screen>
    );
  }

  if (!activeChild || !record) {
    return (
      <Screen>
        <CarePageHeader title="Documents" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Choose a child to open Documents.</Text>
      </Screen>
    );
  }

  if (isCarer(access)) {
    return (
      <Screen>
        <CarePageHeader title="Documents" childName={name} child={activeChild} onBack={goBack} />
        <Text variant="t2">Documents stay with parents. Carers can view care details and log medicines.</Text>
      </Screen>
    );
  }

  const offlineCount = record.documents.filter((doc) => doc.offline).length;

  return (
    <Screen keyboard>
      <CarePageHeader title="Documents" childName={name} child={activeChild} onBack={goBack} onAdd={() => setAdding(true)} />

      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={`Search ${name}'s documents`}
        left={<Icon name="search" size={18} color={parent.color.ink3} />}
        accessibilityLabel={`Search ${name}'s documents`}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {FILTERS.map((item) => (
          <Chip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
        ))}
      </ScrollView>

      <SectionHead left={`${visible.length} DOCUMENTS`} right={`${offlineCount} saved offline`} />
      <WhiteCard>
        {visible.length ? (
          visible.map((doc, index) => (
            <DocumentRow
              key={doc.id}
              doc={doc}
              last={index === visible.length - 1}
              onPress={() => router.push(`/(tabs)/care/documents/${doc.id}` as Href)}
            />
          ))
        ) : (
          <View style={{ padding: 16 }}>
            <Text variant="small" style={{ color: parent.color.ink2 }}>
              {record.documents.length ? 'No documents match this search.' : `Add the first document for ${name}.`}
            </Text>
          </View>
        )}
      </WhiteCard>

      <View
        style={{
          marginTop: 16,
          padding: 14,
          borderRadius: 18,
          backgroundColor: parent.color.surface,
          borderWidth: 1,
          borderColor: parent.color.border,
          flexDirection: 'row',
          gap: 10,
        }}>
        <Icon name="lock-outline" size={18} color={parent.color.ink2} />
        <Text style={{ ...geist('500'), flex: 1, fontSize: 13, lineHeight: 18, color: parent.color.ink2 }}>
          Documents are private to parents and anyone you grant Documents access to. They are never included in Lighthouse share links.
        </Text>
      </View>

      <DocumentSheet
        visible={adding}
        childName={name}
        onClose={() => setAdding(false)}
        onSave={async (draft) => {
          try {
            cache(await addDocument(activeChild.id, draft, author));
            setAdding(false);
          } catch (error) {
            toast.show({ title: error instanceof ApiError ? error.message : 'Could not save that document.' });
          }
        }}
      />
    </Screen>
  );
}

function DocumentRow({ doc, last, onPress }: { doc: CareDocument; last: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={doc.title}
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: parent.color.border,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          backgroundColor: categoryTint[doc.category],
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ ...geist('700'), fontSize: 11, color: parent.color.ink }}>{doc.kind === 'pdf' ? 'PDF' : 'IMG'}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }} numberOfLines={1}>
          {doc.title}
        </Text>
        <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }} numberOfLines={1}>
          {documentMeta(doc)}
        </Text>
      </View>
      <StatusPill offline={doc.offline} />
    </Pressable>
  );
}

export function StatusPill({ offline }: { offline: boolean }) {
  return (
    <View
      style={{
        height: 22,
        paddingHorizontal: 8,
        borderRadius: 999,
        backgroundColor: offline ? parent.color.successSoft : parent.color.surface2,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ ...geist('600'), fontSize: 11, color: offline ? parent.color.success : parent.color.ink2 }}>
        {offline ? 'Offline' : 'Cloud'}
      </Text>
    </View>
  );
}

export function DocumentSheet({
  visible,
  childName,
  editing,
  onClose,
  onSave,
}: {
  visible: boolean;
  childName: string;
  editing?: CareDocument | null;
  onClose: () => void;
  onSave: (draft: DocumentDraft) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <DocumentSheetBody
        key={editing?.id ?? (visible ? 'new' : 'closed')}
        childName={childName}
        editing={editing}
        onClose={onClose}
        onSave={onSave}
      />
    </BottomSheet>
  );
}

function DocumentSheetBody({
  childName,
  editing,
  onClose,
  onSave,
}: {
  childName: string;
  editing?: CareDocument | null;
  onClose: () => void;
  onSave: (draft: DocumentDraft) => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(editing?.title ?? '');
  const [category, setCategory] = useState<DocCategory>(editing?.category ?? 'School');
  const [offline, setOffline] = useState(editing?.offline ?? true);
  const [source, setSource] = useState(editing?.source ?? '');
  const [kind, setKind] = useState<DocKind>(editing?.kind ?? 'pdf');
  const [uri, setUri] = useState(editing?.uri);
  const [fileName, setFileName] = useState<string | undefined>();
  const [mime, setMime] = useState<string | undefined>();
  const [sizeBytes, setSizeBytes] = useState(editing?.sizeBytes ?? 0);
  const [pageCount, setPageCount] = useState(editing?.pageCount);

  const pickCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      toast.show({ title: 'Please allow camera access to scan a document.' });
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    setKind('photo');
    setUri(asset.uri);
    setFileName(asset.fileName ?? 'photo.jpg');
    setMime(asset.mimeType ?? 'image/jpeg');
    setSizeBytes(asset.fileSize ?? 0);
    setSource('Scanned');
    setPageCount(undefined);
    if (!title.trim()) setTitle('Scanned document');
  };

  const pickGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast.show({ title: 'Please allow photo access to add a document.' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.assets?.[0];
    if (result.canceled || !asset?.uri) return;
    setKind('photo');
    setUri(asset.uri);
    setFileName(asset.fileName ?? 'photo.jpg');
    setMime(asset.mimeType ?? 'image/jpeg');
    setSizeBytes(asset.fileSize ?? 0);
    setSource('Photo');
    setPageCount(undefined);
    if (!title.trim()) setTitle(asset.fileName ?? 'Photo');
  };

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) return;
    const photo = Boolean(asset.mimeType?.startsWith('image/'));
    setKind(photo ? 'photo' : 'pdf');
    setUri(asset.uri);
    setFileName(asset.name);
    setMime(asset.mimeType ?? (photo ? 'image/jpeg' : 'application/pdf'));
    setSizeBytes(asset.size ?? 0);
    setSource(photo ? 'Photo' : 'PDF');
    setPageCount(photo ? undefined : 1);
    if (!title.trim()) setTitle(asset.name);
  };

  return (
    <View>
      <SheetTopBar
        title={editing ? 'Edit document' : 'Add document'}
        childName={childName}
        canSave={Boolean(title.trim())}
        onCancel={onClose}
        onSave={() =>
          onSave({
            title,
            category,
            source,
            offline,
            kind,
            uri,
            sizeBytes,
            pageCount,
            fileName,
            mime,
          })
        }
      />

      {editing ? null : (
        <View style={{ gap: 10, marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <SourceCard title="Scan with camera" detail="Take a photo of a page" onPress={() => void pickCamera()} />
            <SourceCard title="Choose from gallery" detail="A photo already on this phone" onPress={() => void pickGallery()} />
          </View>
          <SourceCard title="Choose PDF or photo" detail="From this phone" onPress={() => void pickFile()} />
        </View>
      )}

      <TextField label="Document title" value={title} onChangeText={setTitle} placeholder="Allergy Action Plan 2026.pdf" />
      <Text style={{ ...geist('600'), marginTop: 14, marginBottom: 8, fontSize: 13, color: parent.color.ink2 }}>Category</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {DOC_CATEGORIES.map((item) => (
          <Chip key={item} label={item} selected={category === item} onPress={() => setCategory(item)} />
        ))}
      </View>

      <View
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
        <View style={{ flex: 1 }}>
          <Text style={{ ...geist('600'), fontSize: 15, color: parent.color.ink }}>Keep offline on this phone</Text>
          <Text variant="small" style={{ marginTop: 2, color: parent.color.ink2 }}>
            {sizeBytes ? `Uses ${formatBytes(sizeBytes)} of storage` : 'Open even without signal or Wi-Fi'}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Keep offline on this phone"
          value={offline}
          onValueChange={setOffline}
          trackColor={{ false: parent.color.track, true: '#2A6F4D' }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={parent.color.track}
        />
      </View>

      <Text variant="small" style={{ marginTop: 14, color: parent.color.ink3 }}>
        Stored privately for your family. Never shown on temporary Lighthouse share links.
      </Text>
    </View>
  );
}

function SourceCard({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 92,
        padding: 12,
        borderRadius: 18,
        backgroundColor: parent.color.surface,
        borderWidth: 1,
        borderColor: parent.color.border,
      }}>
      <Text style={{ ...geist('700'), fontSize: 14, color: parent.color.ink }}>{title}</Text>
      <Text variant="small" style={{ marginTop: 4, color: parent.color.ink2 }}>
        {detail}
      </Text>
    </Pressable>
  );
}

export async function saveEditedDocument(childId: number, id: string, draft: DocumentDraft) {
  return updateDocument(childId, id, { title: draft.title, category: draft.category, offline: draft.offline, source: draft.source });
}
