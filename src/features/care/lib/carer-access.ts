import { isPermissionDenied } from '@/api/errors';
import { useLighthouse } from '@/features/care/stores/lighthouse-store';
import { useSharingSettings } from '@/features/care/stores/sharing-store';
import { flagsForRole, roleCode, type AccessFlags } from '@/features/family/lib/format';
import { useSession } from '@/providers/session-provider';
import { useFamily } from '@/queries/use-family';

export type CareRole = 'parent' | 'carer';

export type CareAccess = {
  role: CareRole;
  name: string;
  canViewCare: boolean;
  canLogMedicines: boolean;
  canEditMedical: boolean;
  canViewDocuments: boolean;
  canViewPrivateNotes: boolean;
  canViewPassport: boolean;
  canViewNotes: boolean;
  canViewWins: boolean;
  canViewDay: boolean;
  permissions: AccessFlags;
};

const ALL_TRUE: AccessFlags = {
  day: true,
  wins: true,
  notes: true,
  passport: true,
  documents: true,
};

const CARER_DEFAULTS: AccessFlags = {
  day: true,
  wins: true,
  notes: true,
  passport: true,
  documents: false,
};

export const PARENT_ACCESS: CareAccess = {
  role: 'parent',
  name: 'Parent',
  canViewCare: true,
  canLogMedicines: true,
  canEditMedical: true,
  canViewDocuments: true,
  canViewPrivateNotes: true,
  canViewPassport: true,
  canViewNotes: true,
  canViewWins: true,
  canViewDay: true,
  permissions: ALL_TRUE,
};

export const GRAN_JO_ACCESS: CareAccess = {
  role: 'carer',
  name: 'Gran Jo',
  canViewCare: true,
  canLogMedicines: true,
  canEditMedical: false,
  canViewDocuments: false,
  canViewPrivateNotes: false,
  canViewPassport: true,
  canViewNotes: false,
  canViewWins: true,
  canViewDay: true,
  permissions: { day: true, wins: true, notes: false, passport: true, documents: false },
};

function mergeFlags(
  role: string | null | undefined,
  overrides: Partial<AccessFlags> | null | undefined,
): AccessFlags {
  const base = flagsForRole(role);
  if (!overrides) return base;
  return {
    day: typeof overrides.day === 'boolean' ? overrides.day : base.day,
    wins: typeof overrides.wins === 'boolean' ? overrides.wins : base.wins,
    notes: typeof overrides.notes === 'boolean' ? overrides.notes : base.notes,
    passport: typeof overrides.passport === 'boolean' ? overrides.passport : base.passport,
    documents: typeof overrides.documents === 'boolean' ? overrides.documents : base.documents,
  };
}

export function useCareAccess(): CareAccess {
  const settings = useSharingSettings();
  const lighthouse = useLighthouse();
  const { me, activeChild } = useSession();
  const family = useFamily();

  if (settings.data?.previewAsCarer) return GRAN_JO_ACCESS;

  const accessLevel = (activeChild?.access_level ?? activeChild?.access ?? '').trim().toLowerCase();
  const myRole = (family.data?.my_role ?? '').trim().toLowerCase();
  const myId = me?.user.id ?? 0;
  const myMember = myId > 0 ? family.data?.members.find((row) => row.user_id === myId) : undefined;

  const isOwner = accessLevel === 'owner' || myRole === 'owner' || myMember?.is_owner === true;
  const isParent =
    isOwner ||
    accessLevel === 'parent' ||
    myRole === 'parent' ||
    roleCode(myMember?.role) === 'PARENT';

  const effectiveRole = myMember?.role ?? (myRole || accessLevel || undefined);
  let flags: AccessFlags;
  if (isOwner) {
    flags = ALL_TRUE;
  } else if (myMember) {
    flags = mergeFlags(myMember.role, myMember.permissions);
  } else if (effectiveRole) {
    flags = flagsForRole(effectiveRole);
  } else if (lighthouse.data?.permissions?.canEdit) {
    flags = ALL_TRUE;
  } else {
    flags = CARER_DEFAULTS;
  }

  if (isPermissionDenied(lighthouse.error)) {
    flags = { ...flags, passport: false };
  }

  const canEdit = isParent && (lighthouse.data?.permissions ? lighthouse.data.permissions.canEdit : true);
  const roleUpper = roleCode(effectiveRole);
  const defaultCanLogMeds = isParent || (roleUpper !== 'THERAPIST' && roleUpper !== 'SCHOOL');
  const canLogMedicines =
    flags.passport && (lighthouse.data?.permissions ? lighthouse.data.permissions.canLogMedicines : defaultCanLogMeds);

  return {
    role: canEdit ? 'parent' : 'carer',
    name: canEdit ? 'Parent' : 'Carer',
    canViewCare: flags.passport || flags.wins || flags.notes || flags.documents,
    canEditMedical: canEdit,
    canLogMedicines,
    canViewDocuments: flags.documents,
    canViewPrivateNotes: canEdit && flags.notes,
    canViewPassport: flags.passport,
    canViewNotes: flags.notes,
    canViewWins: flags.wins,
    canViewDay: flags.day,
    permissions: flags,
  };
}

export function isCarer(access: CareAccess): boolean {
  return access.role === 'carer';
}
