import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// ---------- Users & Profiles ----------

export const users = pgTable('users', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull().default('کاربر'),
  photoUrl: text('photo_url').notNull().default(''),
  role: text('role').notNull().default('learner'),
  initials: text('initials').notNull().default('JD'),
  avatarColor: text('avatar_color').notNull().default('#4f46e5'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const admins = pgTable('admins', {
  uid: text('uid').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------- User Synced Learning State ----------

export const userState = pgTable('user_state', {
  uid: text('uid')
    .primaryKey()
    .references(() => users.uid, { onDelete: 'cascade' }),
  activeBookId: text('active_book_id').notNull().default(''),
  activeLessonId: text('active_lesson_id').notNull().default(''),
  theme: text('theme').notNull().default('dark'),
  dailyStreak: integer('daily_streak').notNull().default(0),
  totalXp: integer('total_xp').notNull().default(0),
  reviewedToday: integer('reviewed_today').notNull().default(0),
  lastStudyDate: text('last_study_date').notNull().default(''),
  settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
  grammarSeen: jsonb('grammar_seen').$type<Record<string, boolean>>().notNull().default({}),
  duolingoBookOrder: jsonb('duolingo_book_order')
    .$type<Array<{ bookId: string; enabled: boolean }>>()
    .notNull()
    .default([]),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userFolders = pgTable(
  'user_folders',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    name: text('name').notNull().default('پوشه'),
    color: text('color').notNull().default('#6366f1'),
    section: text('section').notNull().default('saved'),
    bookId: text('book_id').notNull().default(''),
    lessonId: text('lesson_id').notNull().default(''),
    items: jsonb('items').$type<unknown[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.id] }),
    index('idx_user_folders_section').on(table.uid, table.section),
  ]
);

export const userPlaylists = pgTable(
  'user_playlists',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    name: text('name').notNull().default('پلی‌لیست'),
    description: text('description').notNull().default(''),
    color: text('color').notNull().default('#4f46e5'),
    items: jsonb('items').$type<unknown[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.uid, table.id] })]
);

export const userQuizHistory = pgTable(
  'user_quiz_history',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    bookId: text('book_id').notNull().default(''),
    lessonId: text('lesson_id').notNull().default(''),
    mode: text('mode').notNull().default('quiz'),
    correct: integer('correct').notNull().default(0),
    total: integer('total').notNull().default(0),
    pct: integer('pct').notNull().default(0),
    dateMs: bigint('date_ms', { mode: 'number' }).notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.id] }),
    index('idx_user_quiz_date').on(table.uid, table.dateMs),
  ]
);

export const userSrs = pgTable(
  'user_srs',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    wordKey: text('word_key').notNull(),
    bookId: text('book_id').notNull(),
    lessonId: text('lesson_id').notNull(),
    wordId: text('word_id').notNull(),
    status: text('status').notNull().default('new'),
    box: integer('box').notNull().default(1),
    nextReview: bigint('next_review', { mode: 'number' }).notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    wrongCount: integer('wrong_count').notNull().default(0),
    streak: integer('streak').notNull().default(0),
    easeFactor: real('ease_factor').notNull().default(2.5),
    intervalDays: real('interval_days').notNull().default(0),
    lapses: integer('lapses').notNull().default(0),
    repetitions: integer('repetitions').notNull().default(0),
    lastRating: text('last_rating').notNull().default(''),
    lastReview: bigint('last_review', { mode: 'number' }).notNull().default(0),
    lastSource: text('last_source').notNull().default(''),
    practiceCount: integer('practice_count').notNull().default(0),
    lastPracticeAt: bigint('last_practice_at', { mode: 'number' }).notNull().default(0),
    heart: boolean('heart').notNull().default(false),
    star: boolean('star').notNull().default(false),
    fire: boolean('fire').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.wordKey] }),
    index('idx_user_srs_next_review').on(table.uid, table.nextReview),
  ]
);

export const userDuolingoProgress = pgTable(
  'user_duolingo_progress',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    stageId: text('stage_id').notNull(),
    bookId: text('book_id').notNull().default(''),
    lessonId: text('lesson_id').notNull().default(''),
    stars: integer('stars').notNull().default(1),
    bestAccuracy: integer('best_accuracy').notNull().default(0),
    completedAt: bigint('completed_at', { mode: 'number' }).notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.stageId] }),
    index('idx_user_duo_book').on(table.uid, table.bookId),
  ]
);

// ---------- Global Book Catalog ----------

export const catalogBooks = pgTable(
  'catalog_books',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    level: text('level').notNull().default('Other'),
    category: text('category').notNull().default('عمومی'),
    description: text('description').notNull().default(''),
    coverImage: text('cover_image').notNull().default(''),
    coverColor: text('cover_color').notNull().default('#4f46e5'),
    lessonCount: integer('lesson_count').notNull().default(0),
    wordCount: integer('word_count').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    authorUid: text('author_uid').notNull(),
    authorName: text('author_name').notNull().default('کاربر JD Deutsch'),
    accessTier: text('access_tier').notNull().default('free'),
    priceToman: bigint('price_toman', { mode: 'number' }).notNull().default(0),
    isOfficial: boolean('is_official').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_catalog_books_pub_name').on(table.isPublished, table.name),
    index('idx_catalog_books_level').on(table.level),
  ]
);

export const catalogLessons = pgTable(
  'catalog_lessons',
  {
    bookId: text('book_id')
      .notNull()
      .references(() => catalogBooks.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    title: text('title').notNull(),
    orderIndex: integer('order_index').notNull().default(0),
    isSample: boolean('is_sample').notNull().default(false),
    metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
    wordCount: integer('word_count').notNull().default(0),
    words: jsonb('words').$type<unknown[]>().notNull().default([]),
    stories: jsonb('stories').$type<unknown[]>().notNull().default([]),
    dialogues: jsonb('dialogues').$type<unknown[]>().notNull().default([]),
    chats: jsonb('chats').$type<unknown[]>().notNull().default([]),
    letters: jsonb('letters').$type<unknown[]>().notNull().default([]),
    grammar: jsonb('grammar').$type<unknown[]>().notNull().default([]),
    verbs: jsonb('verbs').$type<unknown[]>().notNull().default([]),
    exercises: jsonb('exercises').$type<unknown[]>().notNull().default([]),
    quiz: jsonb('quiz').$type<Record<string, unknown> | null>(),
    genderTest: jsonb('gender_test').$type<Record<string, unknown> | null>(),
    conjugationTest: jsonb('conjugation_test').$type<Record<string, unknown> | null>(),
    videos: jsonb('videos').$type<unknown[]>().notNull().default([]),
    audioCollections: jsonb('audio_collections').$type<unknown[]>().notNull().default([]),
    authorUid: text('author_uid').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bookId, table.id] }),
    index('idx_catalog_lessons_order').on(table.bookId, table.orderIndex),
  ]
);

export const bookReviews = pgTable(
  'book_reviews',
  {
    id: text('id').primaryKey(),
    bookId: text('book_id')
      .notNull()
      .references(() => catalogBooks.id, { onDelete: 'cascade' }),
    authorUid: text('author_uid').notNull(),
    authorName: text('author_name').notNull().default('کاربر JD Deutsch'),
    rating: integer('rating').notNull().default(5),
    comment: text('comment').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_book_reviews_book').on(table.bookId, table.createdAt)]
);

// ---------- Global Media Catalog ----------

export const catalogMedia = pgTable(
  'catalog_media',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull().default('video'),
    title: text('title').notNull(),
    level: text('level').notNull().default('All'),
    description: text('description').notNull().default(''),
    url: text('url').notNull().default(''),
    poster: text('poster').notNull().default(''),
    coverColor: text('cover_color').notNull().default('#4f46e5'),
    artist: text('artist').notNull().default(''),
    duration: text('duration').notNull().default(''),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    episodes: jsonb('episodes').$type<unknown[]>().notNull().default([]),
    subtitles: jsonb('subtitles').$type<unknown[]>().notNull().default([]),
    isPublished: boolean('is_published').notNull().default(true),
    authorUid: text('author_uid').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_catalog_media_pub_title').on(table.isPublished, table.title),
    index('idx_catalog_media_kind').on(table.kind),
  ]
);

// ---------- Subscriptions ----------

export const subscriptions = pgTable('subscriptions', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull().default(''),
  status: text('status').notNull().default('expired'),
  planName: text('plan_name').notNull().default('اشتراک ویژه'),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull().default(0),
  note: text('note').notNull().default(''),
  updatedBy: text('updated_by').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const subscriptionRequests = pgTable(
  'subscription_requests',
  {
    id: text('id').primaryKey(),
    uid: text('uid').notNull(),
    email: text('email').notNull().default(''),
    displayName: text('display_name').notNull().default('کاربر'),
    planName: text('plan_name').notNull().default('اشتراک ویژه'),
    message: text('message').notNull().default(''),
    status: text('status').notNull().default('pending'),
    adminNote: text('admin_note').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_sub_requests_uid').on(table.uid),
    index('idx_sub_requests_created').on(table.createdAt),
  ]
);

// ---------- Strictly Private Personal Books ----------

export const personalBooks = pgTable(
  'personal_books',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    name: text('name').notNull().default('کتاب شخصی'),
    level: text('level').notNull().default('Other'),
    category: text('category').notNull().default('کتاب درسی'),
    description: text('description').notNull().default(''),
    coverColor: text('cover_color').notNull().default('#4f46e5'),
    coverImage: text('cover_image').notNull().default(''),
    author: text('author').notNull().default(''),
    lessonCount: integer('lesson_count').notNull().default(0),
    wordCount: integer('word_count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.uid, table.id] })]
);

export const personalLessons = pgTable(
  'personal_lessons',
  {
    uid: text('uid')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    bookId: text('book_id').notNull(),
    id: text('id').notNull(),
    title: text('title').notNull(),
    orderIndex: integer('order_index').notNull().default(0),
    isSample: boolean('is_sample').notNull().default(false),
    metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
    words: jsonb('words').$type<unknown[]>().notNull().default([]),
    stories: jsonb('stories').$type<unknown[]>().notNull().default([]),
    dialogues: jsonb('dialogues').$type<unknown[]>().notNull().default([]),
    chats: jsonb('chats').$type<unknown[]>().notNull().default([]),
    letters: jsonb('letters').$type<unknown[]>().notNull().default([]),
    grammar: jsonb('grammar').$type<unknown[]>().notNull().default([]),
    verbs: jsonb('verbs').$type<unknown[]>().notNull().default([]),
    exercises: jsonb('exercises').$type<unknown[]>().notNull().default([]),
    quiz: jsonb('quiz').$type<Record<string, unknown> | null>(),
    genderTest: jsonb('gender_test').$type<Record<string, unknown> | null>(),
    conjugationTest: jsonb('conjugation_test').$type<Record<string, unknown> | null>(),
    videos: jsonb('videos').$type<unknown[]>().notNull().default([]),
    audioCollections: jsonb('audio_collections').$type<unknown[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.uid, table.bookId, table.id] }),
    index('idx_personal_lessons_order').on(table.uid, table.bookId, table.orderIndex),
  ]
);

// ---------- Shared Community & AI-Cached Dictionary ----------

export const dictionaryEntries = pgTable(
  'dictionary_entries',
  {
    wordKey: text('word_key').primaryKey(),
    de: text('de').notNull(),
    art: text('art').notNull().default('–'),
    plural: text('plural').notNull().default('–'),
    fa: text('fa').notNull().default(''),
    ipa: text('ipa').notNull().default(''),
    category: text('category').notNull().default(''),
    difficulty: text('difficulty').notNull().default(''),
    source: text('source').notNull().default('catalog'),
    usageCount: integer('usage_count').notNull().default(1),
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    createdBy: text('created_by').notNull().default('system'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_dictionary_de').on(table.de),
    index('idx_dictionary_art').on(table.art),
    index('idx_dictionary_difficulty').on(table.difficulty),
    index('idx_dictionary_usage').on(table.usageCount),
  ]
);
