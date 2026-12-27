export * from "./schema";

export {
  type ContentSummary,
  type CourseOverview,
  type LectureDetail,
  type LectureOutline,
  type ResourceContentView,
  type ResourceSummary,
  type StoredMedia,
  type UserScope,
  type WeekOutline,
  createUserScope,
} from "./access/user-scope";
export { type Database, type DatabaseConnection, type Schema, connect } from "./client";
export {
  DatabaseConfigError,
  type DatabaseTarget,
  findWorkspaceRoot,
  loadLocalEnv,
  parseDatabaseUrl,
  postgresConnection,
} from "./config";
export { DatabaseInUseError } from "./lock";
export {
  DEVELOPMENT_USER,
  type DevelopmentSeedResult,
  FIXTURE_LECTURE_PREFIX,
  FIXTURE_WEEKS,
  type FixtureRemovalResult,
  type FixtureSeedResult,
  fixtureLectureTitle,
  isFixtureLecture,
  removeFixtureLectures,
  seedDevelopment,
  seedDevelopmentUser,
  seedFixtureLectures,
} from "./seed/development";
export { type SeededSemester, seedSemester } from "./seed/semester";
export {
  type CalendarImportResult,
  importUniversityCalendar,
  universityCalendarFor,
} from "./seed/calendar";
export { type EnsureWorkspaceOptions, ensureWorkspace } from "./seed/workspace";
export {
  type AnnotationInput,
  type AnnotationResult,
  type AnnotationView,
  MAX_NOTE_LENGTH,
  MAX_QUOTE_LENGTH,
  type ReadingProgressView,
  type StudyGuideView,
  percentOf,
  readingProgressView,
} from "./access/study-guides";
export {
  type OriginalLectureView,
  type PageAnnotationInput,
  type PageAnnotationResult,
  type PageAnnotationView,
  type StoredOriginal,
} from "./access/original-lectures";
export {
  type AnswerResult,
  type DraftResult,
  MAX_QUESTION_TIME_MS,
  type McqSessionView,
  type McqSetView,
  type StartInput,
  TIME_LIMIT_GRACE_SECONDS,
  isCorrect,
  sessionDeadline,
} from "./access/mcq";
export {
  type BankOverview,
  MAX_TYPED_ANSWER_LENGTH,
  type QuestionBankView,
  type RevealResult,
} from "./access/question-bank";
export {
  type CardResult,
  type CardText,
  DEFAULT_NEW_PER_DAY,
  type DeckSummary,
  MAX_CARD_TEXT,
  type ReviewQueue,
  UNDO_WINDOW_MS,
  type UndoRefusal,
} from "./access/flashcards";
export {
  type HubItem,
  type HubSource,
  type HubTarget,
  MAX_REVIEW_NOTE_LENGTH,
  type QuestionReviewView,
  type QuestionSource,
} from "./access/review";
export { type FlashcardPreferences } from "./access/flashcard-settings";
export {
  FORECAST_DAYS,
  type SmartQueueEntry,
  type SmartStudyCourse,
  type SmartStudyOverview,
  forecastDayStarts,
} from "./access/smart-study";
export { CATALOGUE_TEXT_LIMIT, type CatalogueItem } from "./access/study-catalog";
export {
  type StartTimerInput,
  type StartTimerResult,
  type StudySessionState,
  type StudySessionView,
  type StudyTimeFilter,
  type StudyTimeSummary,
} from "./access/study-sessions";
export {
  type CalendarItem,
  type CalendarResult,
  type EventInput,
  type ExamInput,
  type StudiedItem,
  USER_EVENT_TYPES,
  type UserEventType,
} from "./access/calendar";
export {
  MAX_EVENT_LOCATION,
  MAX_EVENT_NOTES,
  MAX_EVENT_TITLE,
  MAX_NOTEBOOK_BYTES,
  MAX_NOTEBOOK_TEXT,
} from "./limits";
export {
  EMPTY_NOTEBOOK,
  type NotebookListing,
  type NotebookSave,
  type NotebookSaveResult,
  type NotebookImageRecord,
  type NotebookView,
} from "./access/notebooks";
export {
  type DailyPlanView,
  MAX_ITEM_MINUTES,
  MAX_ITEM_TITLE,
  MIN_ITEM_MINUTES,
  type NewPlanItem,
  type PlanItemView,
} from "./access/planner";
export {
  type CourseRow,
  type CourseStatistics,
  type LectureRow,
  type LectureStatistics,
  MAX_CONCEPT_LABEL,
  type ScopeMetrics,
  type SemesterStatistics,
  type TopicRow,
  type WeeklyStudy,
} from "./access/statistics";
export { type ReadinessCourse, type ReadinessData, type ReadinessEvent } from "./access/readiness";
export {
  MAX_QUERY_LENGTH,
  SEARCH_KINDS,
  type SearchKind,
  type SearchResult,
} from "./access/search";
export { type ProgressSummary } from "./access/progress";
export { type StudyAnalytics } from "./access/analytics";
export {
  type CardImportInput,
  type CardImportResult,
  type CardRestoreResult,
  type DeckRestoreResult,
  type ReviewRestoreResult,
} from "./access/flashcard-transfer";
