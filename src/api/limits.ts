export const limits = {
  name: { min: 1, max: 80 },
  email: { max: 254 },
  code: { length: 6 },
  inviteCode: { length: 6, acceptMax: 12 },
  text: { max: 2000 },
  text500: { max: 500 },
  pronounsCustom: { max: 20 },
  callsYou: { max: 20 },
  storyNote: { max: 500 },
  communicationNote: { max: 200 },
  list: { max: 20 },
} as const;

export const issuedRoles = ['PARENT', 'FAMILY', 'CARER', 'THERAPIST', 'SCHOOL'] as const;
export const legacyRoles = ['GUARDIAN', 'EXTERNAL_ACCESS'] as const;
export const apiRoles = [...issuedRoles, ...legacyRoles] as const;
export const pronouns = ['HE', 'SHE', 'THEY', 'OTHER', 'UNSAID'] as const;
export const genders = ['MALE', 'FEMALE', 'OTHER'] as const;
export const practiceHelp = ['OWN', 'GESTURE', 'REMINDER', 'HANDS_ON'] as const;
export const occurrenceStates = ['DONE', 'SKIPPED'] as const;
export const coinHelp = ['SELF', 'LITTLE', 'TOGETHER'] as const;
export const coinStatus = ['PENDING', 'APPROVED', 'NOT_YET'] as const;
export const decideVia = ['PHONE', 'TABLET_HOLD'] as const;
