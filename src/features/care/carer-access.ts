import { useLighthouse } from '@/features/care/lighthouse-store';
import { useSharingSettings } from '@/features/care/sharing-store';

export type CareRole = 'parent' | 'carer';

export type CareAccess = {
  role: CareRole;
  name: string;
  canViewCare: boolean;
  canLogMedicines: boolean;
  canEditMedical: boolean;
  canViewDocuments: boolean;
  canViewPrivateNotes: boolean;
};

export const PARENT_ACCESS: CareAccess = {
  role: 'parent',
  name: 'Parent',
  canViewCare: true,
  canLogMedicines: true,
  canEditMedical: true,
  canViewDocuments: true,
  canViewPrivateNotes: true,
};

export const GRAN_JO_ACCESS: CareAccess = {
  role: 'carer',
  name: 'Gran Jo',
  canViewCare: true,
  canLogMedicines: true,
  canEditMedical: false,
  canViewDocuments: false,
  canViewPrivateNotes: false,
};

export function useCareAccess(): CareAccess {
  const settings = useSharingSettings();
  const lighthouse = useLighthouse();
  if (settings.data?.previewAsCarer) return GRAN_JO_ACCESS;
  const permissions = lighthouse.data?.permissions;
  if (!permissions) return PARENT_ACCESS;
  const parent = permissions.canEdit;
  return {
    role: parent ? 'parent' : 'carer',
    name: parent ? 'Parent' : 'Carer',
    canViewCare: true,
    canEditMedical: parent,
    canLogMedicines: permissions.canLogMedicines,
    canViewDocuments: parent,
    canViewPrivateNotes: parent,
  };
}

export function isCarer(access: CareAccess): boolean {
  return access.role === 'carer';
}
