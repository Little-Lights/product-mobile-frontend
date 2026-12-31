import { z } from 'zod';

import { apiRoles, genders, practiceHelp, pronouns } from '@/api/limits';

const omittedString = z.string().nullable().optional();
const omittedInt = z.number().int().nullable().optional();
const omittedDate = z.string().nullable().optional();

export const emptySchema = z.null();

export const messageSchema = z.object({
  message: z.string().optional(),
  detail: z.string().optional(),
});

export const emailStartResultSchema = z.object({
  message: z.string(),
  resend_after_seconds: z.number().int(),
  expires_in_seconds: z.number().int(),
});

export const meUserSchema = z.object({
  id: z.number().int(),
  email: z.string(),
  is_verified: z.boolean(),
  is_active: z.boolean().optional(),
  is_admin: z.boolean().optional(),
  created_at: z.unknown().optional(),
});

export const meProfileSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable(),
  role: z.string().nullable().optional(),
  avatar_url: omittedString,
  referral_code: omittedString,
  total_referrals: omittedInt,
  is_premium: z.boolean().optional(),
});

export const meSchema = z.object({
  user: meUserSchema,
  profile: meProfileSchema,
});

export const authProfileSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
});

export const authResultSchema = z.object({
  user: meUserSchema.partial({ is_verified: true }).extend({
    is_verified: z.boolean().optional(),
  }),
  profile: authProfileSchema,
  is_new_user: z.boolean(),
  message: z.string(),
  joined: z
    .object({
      child_id: omittedInt,
      profile_id: omittedInt,
      role: omittedString,
    })
    .optional(),
});

export const profileUpdateResultSchema = z.object({
  id: z.number().int(),
  name: z.string().nullable(),
  role: z.string().nullable().optional(),
  avatar_url: omittedString,
  referral_code: omittedString,
  is_premium: z.boolean().optional(),
});

export const profilePhotoResultSchema = z.object({
  avatar_url: omittedString,
  avatar_art_id: omittedString,
});

const practiceItemSchema = z.object({
  skill_id: z.number().int(),
  help: z.enum(practiceHelp),
});

export const childReadSchema = z.object({
  id: z.number().int(),
  profile_id: omittedInt,
  name: z.string(),
  age: omittedInt,
  points: omittedInt,
  avatar_url: omittedString,
  avatar_art_id: omittedString,
  access: z.string().optional(),
  access_level: omittedString,
  birth_date: omittedDate,
  gender: z.union([z.enum(genders), z.string()]).nullable().optional(),
  pronouns: z.union([z.enum(pronouns), z.string()]).nullable().optional(),
  calls_you: omittedString,
  story: z.array(z.string()).nullable().optional(),
  story_note: omittedString,
  loves: z.array(z.string()).nullable().optional(),
  communication: z.array(z.string()).nullable().optional(),
  communication_note: omittedString,
  categories: z.array(z.string()).nullable().optional(),
  personalization_questions: z.record(z.string(), z.unknown()).nullable().optional(),
  badges: z.array(z.string()).nullable().optional(),
  practice: z.array(practiceItemSchema).nullable().optional(),
});

export const childListSchema = z.object({
  children: z.array(childReadSchema),
});



export const unknownRecordSchema = z.unknown();

export const skillStepSchema = z.object({
  id: z.number().int(),
  skill_id: z.number().int().optional(),
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  thumbnail_url: omittedString,
  video_url: omittedString,
  categories: z.array(z.string()).nullable().optional(),
});

export const skillReadSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  overview: z.string().nullable().optional(),
  summary: z.string().nullable().optional(),
  category_id: z.number().int().optional().default(0),
  category_ids: z.array(z.number().int()).nullable().optional(),
  thumbnail_url: omittedString,
  video_url: omittedString,
  categories: z.array(z.string()).nullable().optional(),
  step_count: z.number().int().optional(),
  has_game: z.boolean().optional(),
  question_count: z.number().int().optional(),
  minutes: omittedInt,
  age_min: omittedInt,
  age_max: omittedInt,
  age_range: omittedString,
  age_fit: z.boolean().optional(),
  created_by: omittedInt,
  steps: z.array(skillStepSchema).optional(),
});

export const librarySchema = z.object({
  child_id: z.number().int().nullable().optional(),
  age: omittedInt,
  skills: z.array(skillReadSchema),
});

export const feedSkillSchema = skillReadSchema.extend({
  game_id: omittedInt,
  added: z.boolean().optional(),
  done: z.boolean().optional(),
  reason: omittedString,
  suggest_schedule: z.boolean().optional(),
});

export const feedSchema = z.object({
  child_id: z.number().int(),
  child_name: omittedString,
  age: omittedInt,
  headline: omittedString,
  continue: z.array(feedSkillSchema).optional().default([]),
  recommended: z.array(feedSkillSchema).optional().default([]),
});

export const categoryReadSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  description: z.string().nullable().optional(),
  thumbnail_url: omittedString,
  skill_count: z.number().int().optional(),
});

export const categoryListSchema = z.object({
  categories: z.array(categoryReadSchema),
});

export const scheduleReadSchema = z.object({
  id: z.number().int(),
  user_id: z.number().int().optional(),
  child_id: z.number().int().optional(),
  skill_id: z.number().int(),
  skill_title: z.string().nullable().optional(),
  days: z.array(z.string()).nullable().optional(),
  time_of_day: z.string().nullable().optional(),
  paused: z.boolean().optional(),
  position: z.number().int().optional(),
});

export const scheduleListSchema = z.object({
  schedule: z.array(scheduleReadSchema),
});

export const scheduleBulkSchema = z.object({
  added: z.array(scheduleReadSchema),
  skipped: z.array(z.object({ skill_id: z.number().int(), reason: z.string() })).optional(),
});

export const progressLessonSchema = z.object({
  schedule_id: z.number().int().optional(),
  skill_id: z.number().int(),
  title: z.string().nullable().optional(),
  plays: z.number().int().optional(),
  done: z.boolean().optional(),
  last_score: z.number().nullable().optional(),
  hints_used: z.number().int().optional(),
  correct_answers: z.number().int().optional(),
  questions_answered: z.number().int().optional(),
});

export const progressSchema = z.object({
  child_id: z.number().int(),
  lessons_total: z.number().int().optional(),
  lessons_done: z.number().int().optional(),
  hints_used: z.number().int().optional(),
  lessons: z.array(progressLessonSchema),
});

export const questionTypeSchema = z.union([z.string(), z.number()]).nullable().optional();

export const gameQuestionSchema = z.object({
  id: z.number().int(),
  question_type: questionTypeSchema,
  text: z.string().optional(),
  image_url: omittedString,
  has_hint: z.boolean().optional(),
  options: z.array(z.object({ id: z.number().int(), text: z.string() })).optional(),
  letters: z.array(z.string()).nullable().optional(),
});

export const gameReadSchema = z.object({
  id: z.number().int(),
  skill_id: z.number().int(),
  questions: z.array(gameQuestionSchema).optional(),
});

export const playScoreSchema = z
  .union([
    z.number(),
    z.object({
      points_earned: z.number().optional(),
      score: z.number().optional(),
      points: z.number().optional(),
      correct_answers: z.number().int().optional(),
      total_questions: z.number().int().optional(),
      hints_used: z.number().int().optional(),
      coins_earned: z.number().int().optional(),
      won: z.boolean().optional(),
    }),
  ])
  .nullable()
  .optional();

export const gamePlaySchema = z.object({
  child_id: z.number().int(),
  done: z.boolean(),
  score: playScoreSchema,
  hinted_question_ids: z.array(z.number().int()).optional().default([]),
  game: gameReadSchema.nullable().optional(),
});

export const gameHintSchema = z.object({
  question_id: z.number().int(),
  hint: z.string(),
  show_option_id: omittedInt,
  hint_cost: z.number().int().optional(),
  recorded: z.boolean().optional(),
});

export const answerCheckSchema = z.object({
  question_id: z.number().int(),
  correct: z.boolean(),
});

export const miniPlaySchema = z.object({
  won: z.boolean().optional(),
  coins_earned: z.number().int().optional(),
  spent: z.number().int().optional(),
  jar: z
    .object({
      coins: z.number().int(),
      goal_reward_id: omittedInt,
    })
    .optional(),
});

export const gameSubmitResultSchema = z.object({
  game_id: z.number().int().optional(),
  child_id: z.number().int().optional(),
  message: z.string().optional(),
  total_questions: z.number().int().optional(),
  correct_answers: z.number().int().optional(),
  hints_used: z.number().int().optional(),
  question_points: z.number().int().optional(),
  hint_cost: z.number().int().optional(),
  completion_bonus: z.number().int().optional(),
  points_earned: z.number().int().optional(),
  child_points: z.number().int().optional(),
  coins_earned: z.number().int().optional(),
  won: z.boolean().optional(),
  jar: z
    .object({
      coins: z.number().int(),
      goal_reward_id: omittedInt,
    })
    .optional(),
  score: z.number().int().optional(),
  results: z
    .array(
      z.object({
        question_id: z.number().int(),
        correct: z.boolean(),
        points: z.number().int().optional(),
      }),
    )
    .optional(),
  next_skills: z.array(feedSkillSchema).optional(),
});

export const feedbackResultSchema = z.object({
  id: z.number().int(),
  category: z.string(),
  skill_id: omittedInt,
  step_id: omittedInt,
  feedback: z.string(),
  media_url: omittedString,
});

export const invitePreviewSchema = z.object({
  state: z.string(),
  inviter_name: z.string().nullable().optional(),
  child_name: z.string().nullable().optional(),
  child_first_name: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  label: z.string().nullable().optional(),
  email_hint: z.string().nullable().optional(),
  invited_email_masked: z.string().nullable().optional(),
  expires_at: omittedString,
  can_day: z.boolean().optional(),
  can_notes: z.boolean().optional(),
  can_calm_plan: z.boolean().optional(),
  can_passport: z.boolean().optional(),
  can_documents: z.boolean().optional(),
});

export const invitationAcceptedSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().nullable().optional(),
  label: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  is_accepted: z.boolean().optional(),
  state: z.string().optional(),
});

export const memberLabelSchema = z.object({
  member_id: z.number().int().optional(),
  label: z.string().nullable().optional(),
});

export const inviteRequestResultSchema = z.object({
  detail: z.string().optional(),
});

export const dayItemSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int(),
  kind: z.string(),
  title: z.string(),
  icon: omittedString,
  detail: omittedString,
  routine_id: omittedInt,
  skill_id: omittedInt,
  days: z.array(z.string()).nullable().optional(),
  on_date: omittedDate,
  time_local: z.string(),
  timezone: z.string().optional(),
  remind: z.boolean().optional(),
  remind_before_min: omittedInt,
  location: omittedString,
  with_name: omittedString,
  notes: omittedString,
  who: z.array(z.number().int()).nullable().optional(),
  paused: z.boolean().optional(),
});

export const occurrenceSchema = z.object({
  id: z.number().int(),
  day_item_id: z.number().int(),
  child_id: z.number().int(),
  routine_id: omittedInt,
  on_date: z.string(),
  state: z.string(),
  help: omittedString,
  note: omittedString,
  win: z.boolean().optional(),
});

export const coinRequestSchema = z.object({
  id: z.string(),
  child_id: z.number().int(),
  routine_id: omittedInt,
  day_item_id: omittedInt,
  on_date: omittedDate,
  help_choice: z.string(),
  coins: z.number().int(),
  bonus: z.number().int(),
  earns: z.number().int(),
  status: z.string(),
  requested_at: omittedString,
});

export const jarSchema = z.object({
  coins: z.number().int(),
  goal_reward_id: omittedInt,
});

export const daySchema = z.object({
  date: z.string(),
  child_id: z.number().int().optional(),
  items: z.array(dayItemSchema),
  occurrences: z.array(occurrenceSchema),
  up_next_id: z.number().int().nullable(),
  pending: z.array(coinRequestSchema).optional(),
  jar: jarSchema.optional(),
});

export const weekSchema = z.object({
  child_id: z.number().int(),
  start: z.string(),
  days: z.array(daySchema),
  empty: z.boolean(),
});

export const historyNoteSchema = z.object({
  id: z.number().int(),
  body: z.string(),
  kind: z.string().optional(),
  happened_on: omittedDate,
});

export const historySchema = z.object({
  item: dayItemSchema,
  occurrences: z.array(occurrenceSchema),
  notes: z.array(historyNoteSchema),
  last_done: occurrenceSchema.nullable(),
});

export const routineStepSchema = z.object({
  id: z.number().int(),
  position: z.number().int(),
  text: z.string(),
  say: omittedString,
  pic: omittedString,
  photo_url: omittedString,
});

export const routineSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int(),
  name: z.string(),
  pic: omittedString,
  coins: z.number().int().optional(),
  bonus: z.number().int().optional(),
  help_level: omittedString,
  steps: z.array(routineStepSchema),
});

export const routineListSchema = z.object({
  child_id: z.number().int(),
  routines: z.array(routineSchema),
});

export const summaryRoutineSchema = z.object({
  routine_id: z.number().int(),
  name: z.string(),
  pic: omittedString,
  times_done: z.number().int(),
  days_lit: z.array(z.string()),
  on_his_own: z.number().int(),
  first_time_on_his_own: z.boolean(),
  first_time_on_his_own_date: omittedDate,
});

export const summaryMomentSchema = z.object({
  type: z.string(),
  date: z.string(),
  text: omittedString,
  note_id: omittedInt,
  day_item_id: omittedInt,
});

export const summarySchema = z.object({
  child_id: z.number().int(),
  range_kind: z.string(),
  start: z.string(),
  end: z.string(),
  totals: z.object({
    done: z.number().int(),
    on_his_own: z.number().int(),
    little_help: z.number().int(),
    together: z.number().int(),
  }),
  on_his_own_before: z.number().int(),
  more_on_his_own: z.boolean(),
  routines: z.array(summaryRoutineSchema),
  coins_earned: z.number().int(),
  moments: z.array(summaryMomentSchema),
});

export const coinRequestListSchema = z.object({
  child_id: z.number().int(),
  requests: z.array(coinRequestSchema),
  pending_coins: z.number().int(),
});

export const decideResultSchema = z.object({
  request: coinRequestSchema,
  jar: jarSchema,
});

export const approveAllResultSchema = z.object({
  requests: z.array(coinRequestSchema),
  jar: jarSchema,
});

export const prefsSchema = z.object({
  child_id: z.number().int(),
  coins: z.number().int(),
  goal_reward_id: omittedInt,
  auto_approve: z.boolean(),
  wear: omittedString,
});

export const rewardSchema = z.object({
  id: z.number().int(),
  child_id: omittedInt,
  name: z.string(),
  pic: omittedString,
  cost: z.number().int(),
  giver_label: omittedString,
  active: z.boolean().optional(),
});

export const rewardDeleteSchema = rewardSchema.extend({
  kept_for_history: z.boolean().optional(),
});

export const rewardListSchema = z.object({
  child_id: z.number().int(),
  rewards: z.array(rewardSchema),
  jar: z
    .object({
      coins: z.number().int().optional(),
      goal_reward_id: omittedInt,
    })
    .optional(),
});

export const jarReadSchema = z.object({
  child_id: z.number().int(),
  coins: z.number().int(),
  goal_reward_id: omittedInt,
  auto_approve: z.boolean(),
  wear: omittedString,
  goal: rewardSchema.nullable().optional(),
});

export const treatSchema = z.object({
  id: z.string(),
  child_id: z.number().int(),
  reward_id: z.number().int(),
  status: z.string(),
  reward: rewardSchema.nullable().optional(),
  asked_at: omittedString,
});

export const treatListSchema = z.object({
  child_id: z.number().int(),
  treats: z.array(treatSchema),
});

export const cheerFromSchema = z.object({
  user_id: omittedInt,
  name: omittedString,
  avatar_url: omittedString,
  avatar_art_id: omittedString,
});

export const cheerSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int(),
  text: omittedString,
  media_url: omittedString,
  media_kind: omittedString,
  media_type: omittedString,
  from: cheerFromSchema.optional(),
  created_at: omittedString,
  seen_at: omittedString,
});

export const cheerListSchema = z.object({
  child_id: z.number().int(),
  cheers: z.array(cheerSchema),
});

export const personSchema = z.object({
  user_id: omittedInt,
  name: omittedString,
  avatar_url: omittedString,
  role: omittedString,
  access: z.string().optional(),
});

export const peopleSchema = z.object({
  people: z.array(personSchema),
});

export const noteAuthorSchema = z.object({
  user_id: omittedInt,
  name: omittedString,
  avatar_url: omittedString,
  avatar_art_id: omittedString,
});

export const noteReadSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  kind: z.string(),
  body: z.string(),
  tag: omittedString,
  skill_id: omittedInt,
  skill_title: omittedString,
  day_item_id: omittedInt,
  happened_on: omittedDate,
  photo_url: omittedString,
  visible_to_family: z.boolean().optional(),
  author: noteAuthorSchema.nullable().optional(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const noteListSchema = z.object({
  child_id: z.number().int(),
  notes: z.array(noteReadSchema),
});

export const noteDeleteSchema = z.object({
  detail: z.string().optional(),
  id: z.number().int().optional(),
});

export const dayItemListSchema = z.object({
  child_id: z.number().int(),
  items: z.array(dayItemSchema),
});

export const invitationSchema = z.object({
  id: z.number().int(),
  profile_id: z.number().int().optional(),
  child_id: omittedInt,
  email: omittedString,
  role: omittedString,
  label: omittedString,
  is_accepted: z.boolean().optional(),
  created_at: omittedString,
  expires_at: omittedString,
  state: omittedString,
  code: omittedString,
  link: omittedString,
  detail: omittedString,
});

export const memberPermissionsSchema = z.object({
  day: z.boolean(),
  wins: z.boolean(),
  notes: z.boolean(),
  passport: z.boolean(),
  documents: z.boolean(),
});

export const familyMemberSchema = z.object({
  member_id: omittedInt,
  user_id: omittedInt,
  name: omittedString,
  email: omittedString,
  role: omittedString,
  label: omittedString,
  access: omittedString,
  child_id: omittedInt,
  is_owner: z.boolean().optional(),
  avatar_url: omittedString,
  avatar_art_id: omittedString,
  joined_at: omittedString,
  permissions: memberPermissionsSchema.optional(),
  has_custom_permissions: z.boolean().optional(),
});

export const familyChildSchema = z.object({
  id: z.number().int(),
  name: omittedString,
  avatar_url: omittedString,
  avatar_art_id: omittedString,
});

export const exportSchema = z.record(z.string(), z.unknown());

export const accountConsentSchema = z.object({
  current_policy_version: z.string(),
  privacy_policy_version: omittedString,
  terms_accepted_at: omittedString,
  privacy_accepted_at: omittedString,
  data_processing_agreed: z.boolean(),
  product_updates_agreed: z.boolean(),
  has_agreed: z.boolean(),
  updated_at: omittedString,
});

export const accountDeletionSchema = z.object({
  pending: z.boolean(),
  grace_days: z.number().int(),
  requested_at: omittedString,
  delete_after: omittedString,
  days_left: omittedInt,
  will_remove: z
    .object({
      children: z.number().int(),
      other_members: z.array(
        z.object({
          email: omittedString,
          role: omittedString,
          label: omittedString,
        }),
      ),
    })
    .optional(),
});

export const familySchema = z.object({
  profile_id: z.number().int(),
  my_role: omittedString,
  can_manage: z.boolean().optional(),
  members: z.array(familyMemberSchema),
  children: z.array(familyChildSchema).optional(),
  pending_invites: z.array(invitationSchema).optional(),
});

export const inviteRequestSchema = z.object({
  id: z.number().int(),
  requester_name: omittedString,
  requester_email: omittedString,
  created_at: omittedString,
  handled_at: omittedString,
  outcome: omittedString,
});

export const inviteRequestListSchema = z.object({
  requests: z.array(inviteRequestSchema),
});

export const inviteApproveSchema = z.object({
  request: inviteRequestSchema.optional(),
  invitation: invitationSchema,
  detail: omittedString,
});

export const memberRemovedSchema = z.object({
  detail: omittedString,
  member_id: omittedInt,
});

export const familyLeftSchema = z.object({
  detail: omittedString,
  profile_id: omittedInt,
});

export type Me = z.infer<typeof meSchema>;
export type AuthResult = z.infer<typeof authResultSchema>;
export type ChildRead = z.infer<typeof childReadSchema>;
export type EmailStartResult = z.infer<typeof emailStartResultSchema>;
export type SkillRead = z.infer<typeof skillReadSchema>;
export type FeedSkill = z.infer<typeof feedSkillSchema>;
export type FeedRead = z.infer<typeof feedSchema>;
export type SkillStep = z.infer<typeof skillStepSchema>;
export type CategoryRead = z.infer<typeof categoryReadSchema>;
export type ScheduleRead = z.infer<typeof scheduleReadSchema>;
export type ProgressLesson = z.infer<typeof progressLessonSchema>;
export type ProgressRead = z.infer<typeof progressSchema>;
export type GameRead = z.infer<typeof gameReadSchema>;
export type GameQuestion = z.infer<typeof gameQuestionSchema>;
export type GamePlay = z.infer<typeof gamePlaySchema>;
export type PlayScore = z.infer<typeof playScoreSchema>;
export type GameHint = z.infer<typeof gameHintSchema>;
export type GameSubmitResult = z.infer<typeof gameSubmitResultSchema>;
export type InvitePreviewRaw = z.infer<typeof invitePreviewSchema>;
export type InvitationAccepted = z.infer<typeof invitationAcceptedSchema>;
export type DayItem = z.infer<typeof dayItemSchema>;
export type Occurrence = z.infer<typeof occurrenceSchema>;
export type DayPlan = z.infer<typeof daySchema>;
export type WeekPlan = z.infer<typeof weekSchema>;
export type ItemHistory = z.infer<typeof historySchema>;
export type RoutineStep = z.infer<typeof routineStepSchema>;
export type Routine = z.infer<typeof routineSchema>;
export type Person = z.infer<typeof personSchema>;
export type CoinRequest = z.infer<typeof coinRequestSchema>;
export type Summary = z.infer<typeof summarySchema>;
export type SummaryRoutine = z.infer<typeof summaryRoutineSchema>;
export type TreatRead = z.infer<typeof treatSchema>;
export type CoinPrefs = z.infer<typeof prefsSchema>;
export type JarRead = z.infer<typeof jarReadSchema>;
export type RewardRead = z.infer<typeof rewardSchema>;
export type NoteRead = z.infer<typeof noteReadSchema>;
export type NoteList = z.infer<typeof noteListSchema>;
export type InvitationRead = z.infer<typeof invitationSchema>;
export type FamilyMember = z.infer<typeof familyMemberSchema>;
export type FamilyRead = z.infer<typeof familySchema>;
export type InviteRequestRead = z.infer<typeof inviteRequestSchema>;
export type DayItemList = z.infer<typeof dayItemListSchema>;

export const notificationSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().nullable().optional(),
  category: z.string(),
  kind: z.string(),
  title: z.string(),
  body: z.string(),
  href: z.string().nullable().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  read: z.boolean(),
  created_at: z.string().nullable().optional(),
});

export const notificationListSchema = z.object({
  notifications: z.array(notificationSchema),
  unread_count: z.number().int(),
});

export const unreadCountSchema = z.object({
  unread_count: z.number().int(),
});

export const notificationPrefsSchema = z.object({
  push_enabled: z.boolean(),
  in_app_enabled: z.boolean(),
  email_enabled: z.boolean().default(true),
  guardian: z.boolean(),
  learning: z.boolean(),
  calendar: z.boolean(),
  care: z.boolean(),
  safety: z.boolean(),
  activity: z.boolean(),
});

export const pushTokenSchema = z.object({
  id: z.number().int(),
  token: z.string(),
  device_id: z.string().nullable().optional(),
  platform: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  last_seen_at: z.string().nullable().optional(),
});

export type AppNotification = z.infer<typeof notificationSchema>;
export type NotificationList = z.infer<typeof notificationListSchema>;
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

export const medicalHistoryNoteSchema = z.object({
  source: z.enum(['condition', 'allergy']),
  id: z.number().int(),
  name: z.string(),
  detail: omittedString,
  kind: omittedString,
});

export const medicalHistoryVisitSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  date_iso: omittedString,
  outcome: omittedString,
  with_name: omittedString,
});

export const medicalHistoryDoctorSchema = z.object({
  id: omittedInt,
  name: z.string(),
  role: omittedString,
  clinic: omittedString,
  phone: omittedString,
});

export const medicalHistorySchema = z.object({
  child_id: z.number().int(),
  role: z.string(),
  permissions: z.object({ can_edit: z.boolean() }),
  conditions_and_notes: z.array(medicalHistoryNoteSchema),
  past_visits: z.array(medicalHistoryVisitSchema),
  doctors: z.array(medicalHistoryDoctorSchema),
});

export const careConditionSchema = z.object({
  id: z.number().int(),
  child_id: z.number().int().optional(),
  name: z.string(),
  note: omittedString,
  kind: omittedString,
  sort_order: z.number().int().optional(),
  created_at: omittedString,
  updated_at: omittedString,
});

export const seizureStepSchema = z.object({
  title: z.string(),
  detail: omittedString,
});

export const seizurePlanSchema = z.object({
  exists: z.boolean(),
  banner_title: z.string().optional(),
  banner_body: z.string().optional(),
  looks_like: z.array(z.string()).optional(),
  steps: z.array(seizureStepSchema).optional(),
  medicine_location: omittedString,
  rescue_medicine: z
    .object({
      id: z.number().int(),
      name: z.string(),
      dose: omittedString,
    })
    .nullable()
    .optional(),
  emergency_contacts: z
    .array(
      z.object({
        id: z.number().int(),
        name: z.string(),
        role: omittedString,
        phone: omittedString,
        clinic: omittedString,
      }),
    )
    .optional(),
  updated_at: omittedString,
  permissions: z.object({ can_edit: z.boolean() }).optional(),
});

export const accessHistoryShareSchema = z.object({
  type: z.literal('share'),
  id: z.number().int(),
  recipient: z.string(),
  status_label: omittedString,
  view_count: z.number().int().optional(),
  expires_at: omittedString,
  can_revoke: z.boolean().optional(),
});

export const accessHistoryMemberSchema = z.object({
  type: z.literal('member'),
  member_id: z.number().int(),
  name: omittedString,
  role: omittedString,
  label: omittedString,
  avatar_url: omittedString,
  avatar_art_id: omittedString,
  access_label: omittedString,
});

export const accessHistoryActivitySchema = z.object({
  id: z.union([z.number().int(), z.string()]),
  kind: z.string(),
  title: z.string(),
  detail: omittedString,
  actor_name: omittedString,
  actor_avatar: omittedString,
  created_at: omittedString,
});

export const accessHistorySchema = z.object({
  active_count: z.number().int(),
  active_links: z.array(z.union([accessHistoryShareSchema, accessHistoryMemberSchema])),
  recent_activity: z.array(accessHistoryActivitySchema),
});

export type MedicalHistoryRead = z.infer<typeof medicalHistorySchema>;
export type CareConditionRead = z.infer<typeof careConditionSchema>;
export type SeizurePlanRead = z.infer<typeof seizurePlanSchema>;
export type AccessHistoryRead = z.infer<typeof accessHistorySchema>;

// ---------------------------------------------------------------------------
// Games (Learn > Games). Strict schemas: unknown keys are rejected.
// ---------------------------------------------------------------------------

export const gamesStarsTodaySchema = z.strictObject({
  earned: z.number().int().nonnegative(),
  cap: z.number().int().positive(),
  /** The child's one Stars balance. */
  balance: z.number().int().nonnegative(),
});

export const gamesKindSchema = z.enum(['pick_one', 'order', 'pairs', 'look_learn']);
/** Live servers may still send old kinds. Unknown kinds play as pick_one. */
const gamesKindInputSchema = z.preprocess((value) => {
  if (value === 'pick_one' || value === 'order' || value === 'pairs' || value === 'look_learn') return value;
  return 'pick_one';
}, gamesKindSchema);
export const gamesStatusSchema = z.enum(['live', 'coming_soon', 'hidden']);
export const gamesChildStateSchema = z.enum(['new', 'played_today', 'played', 'sleeping']);

export const gamesCatalogGameSchema = z.strictObject({
  slug: z.string().min(1),
  name: z.string(),
  short_description: z.string(),
  kind: gamesKindInputSchema,
  tile_url: z.string().nullable(),
  status: gamesStatusSchema,
  uses_lessons: z.boolean(),
  is_path: z.boolean(),
  child_state: gamesChildStateSchema,
  progress_label: z.string().nullable(),
});

export const gamesCatalogTopicSchema = z.strictObject({
  slug: z.string().min(1),
  name: z.string(),
  icon_url: z.string().nullable(),
  games: z.array(gamesCatalogGameSchema),
});

export const gamesCatalogSchema = z.strictObject({
  stars_today: gamesStarsTodaySchema,
  topics: z.array(gamesCatalogTopicSchema),
});

export const gamesStopSchema = z.strictObject({
  index: z.number().int().positive(),
  slug: z.string(),
  title: z.string(),
  parent_description: z.string(),
  levels: z.number().int().positive(),
  rules: z.record(z.string(), z.unknown()),
});

export const gamesProgressSchema = z.strictObject({
  current_stop: z.number().int().nonnegative(),
  current_level: z.number().int().nonnegative(),
  completed_stops: z.array(z.number().int()),
});

export const gamesPackSchema = z.strictObject({
  id: z.number().int().positive(),
  kind: z.string().min(1),
  slug: z.string(),
  title: z.string(),
  parent_description: z.string(),
  scope: z.string(),
  payload: z.record(z.string(), z.unknown()),
});

export const gamesDetailSchema = z.strictObject({
  game: gamesCatalogGameSchema,
  stops: z.array(gamesStopSchema),
  packs: z.array(gamesPackSchema).optional().default([]),
  progress: gamesProgressSchema,
});

export const gamesPathStopSchema = z.strictObject({
  index: z.number().int().positive(),
  title: z.string(),
  state: z.enum(['done', 'current', 'next', 'later']),
});

export const gamesPathSchema = z.strictObject({
  game_name: z.string(),
  total_stops: z.number().int().nonnegative(),
  done_count: z.number().int().nonnegative(),
  stops: z.array(gamesPathStopSchema),
  current: z.strictObject({
    index: z.number().int().positive(),
    title: z.string(),
    learning_now: z.string(),
    how_doing: z.string(),
  }),
});

export const playSessionModeSchema = z.enum(['together', 'hand_to_child']);

export const playSessionStartSchema = z.strictObject({
  session_id: z.string().min(1),
  started_at: z.string(),
});

export const playSessionEventsResultSchema = z.strictObject({
  stars_awarded: z.number().int().nonnegative(),
  stars_today: gamesStarsTodaySchema,
  progress: gamesProgressSchema,
  level_changed: z.enum(['up', 'down']).nullable(),
  stop_opened: z.number().int().nullable(),
});

export const playSessionEndSchema = z.strictObject({
  game_name: z.string().nullable(),
  minutes_played: z.number().nonnegative(),
  stars_earned: z.number().int().nonnegative(),
  balance: z.number().int().nonnegative(),
  start_stop: z.number().int().nullable(),
  end_stop: z.number().int().nullable(),
  end_stop_title: z.string().nullable(),
});

export const learnSettingsSchema = z.strictObject({
  default_play_minutes: z.number().int().min(5).max(60),
});

export type GamesStarsToday = z.infer<typeof gamesStarsTodaySchema>;
export type GamesCatalogGame = z.infer<typeof gamesCatalogGameSchema>;
export type GamesCatalogTopic = z.infer<typeof gamesCatalogTopicSchema>;
export type GamesCatalog = z.infer<typeof gamesCatalogSchema>;
export type GamesDetail = z.infer<typeof gamesDetailSchema>;
export type GamesPath = z.infer<typeof gamesPathSchema>;
export type PlaySessionMode = z.infer<typeof playSessionModeSchema>;
export type PlaySessionStart = z.infer<typeof playSessionStartSchema>;
export type PlaySessionEventsResult = z.infer<typeof playSessionEventsResultSchema>;
export type PlaySessionEnd = z.infer<typeof playSessionEndSchema>;
export type LearnSettings = z.infer<typeof learnSettingsSchema>;

void apiRoles;

export const grownUpResetSentSchema = z.strictObject({
  sent: z.literal(true),
});

export const grownUpResetVerifySchema = z.strictObject({
  ok: z.boolean(),
});
